import type { InputDiagnostic } from '@/domain/input/move-validator';
import { CharacterStateMachine } from '@/domain/training/character-state-machine';
import { validateComboStepsWithContext, type ContextualComboValidationResult } from '@/domain/training/contextual-move-validator';
import type { ComboStep, ExecutionContext, InputState, PracticeSegment, TrainingExercise, TrainingMode } from '@/domain/training/types';

export interface TrainingReportItem {
  stepId: string;
  command: string;
  matched: boolean;
  errors: string[];
  diagnostics: InputDiagnostic[];
}

export interface TrainingReport {
  score: number;
  items: TrainingReportItem[];
}

/**
 * ready: waiting for the first input of an attempt.
 * inProgress: inputs are arriving, the target is not complete yet.
 * success: the whole target landed.
 * drop: the attempt stalled or broke before the target completed.
 */
export type AttemptPhase = 'ready' | 'inProgress' | 'success' | 'drop';

export interface DropInfo {
  stepId: string;
  command: string;
  message: string;
  expected?: string;
  received?: string;
}

export interface AttemptOutcome {
  result: 'success' | 'drop';
  mode: TrainingMode;
  targetKey: string;
  stepIds: string[];
  dropStepId?: string;
  streak: number;
}

export interface TrainingSnapshot {
  mode: TrainingMode;
  currentStepIndex: number;
  currentSegmentIndex: number;
  currentStep?: ComboStep;
  currentSegment?: PracticeSegment;
  segments: PracticeSegment[];
  targetSteps: ComboStep[];
  targetKey: string;
  completedStepIds: Set<string>;
  executionContext: ExecutionContext;
  feedback: string;
  validation: ContextualComboValidationResult | null;
  report: TrainingReport | null;
  phase: AttemptPhase;
  /** Number of target steps that landed in order during the current attempt. */
  progress: number;
  streak: number;
  repsToAdvance: number;
  lastDrop: DropInfo | null;
  isComplete: boolean;
}

export interface TrainingEvaluation {
  matched: boolean;
  shouldClearInput: boolean;
  shouldAdvance: boolean;
  outcome: AttemptOutcome | null;
  snapshot: TrainingSnapshot;
}

export type RepsToAdvance = Record<Exclude<TrainingMode, 'challenge'>, number>;

export const defaultRepsToAdvance: RepsToAdvance = { learn: 1, practice: 3 };

export class TrainingEngine {
  private mode: TrainingMode = 'learn';
  private currentStepIndex = 0;
  private currentSegmentIndex = 0;
  private completedStepIds = new Set<string>();
  private validation: ContextualComboValidationResult | null = null;
  private report: TrainingReport | null = null;
  private feedback = '';
  private stateMachine = new CharacterStateMachine();
  private phase: AttemptPhase = 'ready';
  private progress = 0;
  private streak = 0;
  private lastDrop: DropInfo | null = null;
  private reps: RepsToAdvance;

  constructor(
    private readonly exercise: TrainingExercise,
    reps: Partial<RepsToAdvance> = {},
  ) {
    this.reps = { ...defaultRepsToAdvance, ...reps };
    this.feedback = this.defaultFeedback();
  }

  setRepsToAdvance(reps: Partial<RepsToAdvance>) {
    this.reps = { ...this.reps, ...reps };
  }

  setMode(mode: TrainingMode) {
    this.mode = mode;
    this.currentStepIndex = 0;
    this.currentSegmentIndex = 0;
    this.report = null;
    this.resetTarget();
  }

  selectStep(index: number) {
    this.currentStepIndex = this.clampStepIndex(index);
    if (this.mode === 'practice') {
      const stepId = this.exercise.steps[this.currentStepIndex]?.id;
      const segmentIndex = this.segments.findIndex((segment) => segment.id !== 'full' && stepId && segment.stepIds.includes(stepId));
      if (segmentIndex >= 0) this.currentSegmentIndex = segmentIndex;
      this.focusFirstSegmentStep();
    }
    this.report = null;
    this.resetTarget();
  }

  selectSegment(index: number) {
    this.currentSegmentIndex = Math.min(Math.max(index, 0), this.segments.length - 1);
    this.focusFirstSegmentStep();
    this.report = null;
    this.resetTarget();
  }

  next() {
    if (this.mode === 'practice') {
      this.currentSegmentIndex = Math.min(this.currentSegmentIndex + 1, this.segments.length - 1);
      this.focusFirstSegmentStep();
    } else if (this.mode === 'learn') {
      this.currentStepIndex = this.clampStepIndex(this.currentStepIndex + 1);
    }

    this.resetTarget();
    if (this.isComplete()) this.feedback = this.completeFeedback();
  }

  previous() {
    if (this.mode === 'practice') {
      this.currentSegmentIndex = Math.max(this.currentSegmentIndex - 1, 0);
      this.focusFirstSegmentStep();
    } else if (this.mode === 'learn') {
      this.currentStepIndex = this.clampStepIndex(this.currentStepIndex - 1);
    }

    this.resetTarget();
  }

  reset() {
    this.currentStepIndex = 0;
    this.currentSegmentIndex = 0;
    this.completedStepIds = new Set();
    this.report = null;
    this.resetTarget();
  }

  /** Starts a fresh attempt on the same target, keeping the streak. */
  resetAttempt() {
    this.validation = null;
    this.phase = 'ready';
    this.progress = 0;
    this.stateMachine = this.stateMachineAtTargetStart();
    this.feedback = this.defaultFeedback();
  }

  evaluate(states: InputState[]): TrainingEvaluation {
    const targetSteps = this.getTargetSteps();
    const trialStateMachine = new CharacterStateMachine(this.stateMachine.getContext());
    const validation = validateComboStepsWithContext(targetSteps, states, trialStateMachine);
    this.validation = validation;
    this.progress = leadingMatches(validation);

    if (!validation.matched) {
      this.phase = states.length > 0 ? 'inProgress' : 'ready';
      if (this.phase === 'inProgress') {
        this.lastDrop = null;
        this.feedback =
          targetSteps.length > 1 ? `${this.progress} of ${targetSteps.length} landed.` : `Waiting for ${targetSteps[0]?.command ?? 'input'}.`;
      }
      return { matched: false, shouldClearInput: false, shouldAdvance: false, outcome: null, snapshot: this.getSnapshot() };
    }

    targetSteps.forEach((step) => this.completedStepIds.add(step.id));
    this.stateMachine = trialStateMachine;
    this.report = this.createReport(validation);
    this.phase = 'success';
    this.lastDrop = null;
    this.streak += 1;

    const shouldAdvance = this.mode !== 'challenge' && this.streak >= this.reps[this.mode];
    this.feedback = this.successFeedback(shouldAdvance);

    const outcome: AttemptOutcome = {
      result: 'success',
      mode: this.mode,
      targetKey: this.targetKey(),
      stepIds: targetSteps.map((step) => step.id),
      streak: this.streak,
    };

    return { matched: true, shouldClearInput: true, shouldAdvance, outcome, snapshot: this.getSnapshot() };
  }

  /**
   * Ends the current attempt as a drop. Call it when inputs stop arriving before the
   * target completed. Returns null when there is no attempt in progress.
   */
  drop(): AttemptOutcome | null {
    if (this.phase !== 'inProgress' || !this.validation) return null;

    const targetSteps = this.getTargetSteps();
    const failedIndex = Math.min(this.progress, targetSteps.length - 1);
    const failedStep = targetSteps[failedIndex];
    const failedResult = this.validation.steps[failedIndex];
    const precondition = failedResult?.preconditions.diagnostics.at(0);
    const inputDiagnostic = failedResult?.input?.steps.find((step) => step.diagnostic)?.diagnostic;
    const diagnostic = precondition ?? inputDiagnostic;

    this.lastDrop = {
      stepId: failedStep.id,
      command: failedStep.command,
      message: diagnostic?.message ?? `Dropped at ${failedStep.command}.`,
      expected: diagnostic?.expected,
      received: diagnostic?.received,
    };
    this.phase = 'drop';
    this.streak = 0;
    this.feedback =
      targetSteps.length > 1 ? `Dropped at step ${failedIndex + 1}, ${failedStep.command}.` : `Missed ${failedStep.command}.`;
    this.validation = null;
    this.progress = 0;
    this.stateMachine = this.stateMachineAtTargetStart();

    return {
      result: 'drop',
      mode: this.mode,
      targetKey: this.targetKey(),
      stepIds: targetSteps.map((step) => step.id),
      dropStepId: failedStep.id,
      streak: 0,
    };
  }

  getSnapshot(): TrainingSnapshot {
    const currentStep = this.exercise.steps[this.currentStepIndex];
    const currentSegment = this.mode === 'practice' ? this.segments[this.currentSegmentIndex] : undefined;

    return {
      mode: this.mode,
      currentStepIndex: this.currentStepIndex,
      currentSegmentIndex: this.currentSegmentIndex,
      currentStep,
      currentSegment,
      segments: this.segments,
      targetSteps: this.getTargetSteps(),
      targetKey: this.targetKey(),
      completedStepIds: new Set(this.completedStepIds),
      executionContext: this.stateMachine.getContext(),
      feedback: this.feedback,
      validation: this.validation,
      report: this.report,
      phase: this.phase,
      progress: this.progress,
      streak: this.streak,
      repsToAdvance: this.mode === 'challenge' ? 0 : this.reps[this.mode],
      lastDrop: this.lastDrop,
      isComplete: this.isComplete(),
    };
  }

  private get segments(): PracticeSegment[] {
    return this.exercise.practiceSegments?.length
      ? this.exercise.practiceSegments
      : [{ id: 'full', title: 'Full combo', stepIds: this.exercise.steps.map((step) => step.id) }];
  }

  private targetKey() {
    if (this.mode === 'challenge') return 'challenge:full';
    if (this.mode === 'practice') return `practice:${this.segments[this.currentSegmentIndex]?.id ?? 'full'}`;
    return `learn:${this.exercise.steps[this.currentStepIndex]?.id ?? 'none'}`;
  }

  private getTargetSteps(): ComboStep[] {
    if (this.mode === 'challenge') return this.exercise.steps;
    if (this.mode === 'learn') return this.exercise.steps[this.currentStepIndex] ? [this.exercise.steps[this.currentStepIndex]] : [];

    const segment = this.segments[this.currentSegmentIndex];
    return segment.stepIds
      .map((stepId) => this.exercise.steps.find((step) => step.id === stepId))
      .filter((step): step is ComboStep => Boolean(step));
  }

  /** Character state right before the first step of the current target, as if every earlier step had landed. */
  private stateMachineAtTargetStart() {
    const machine = new CharacterStateMachine();
    const firstTargetId = this.getTargetSteps()[0]?.id;
    for (const step of this.exercise.steps) {
      if (step.id === firstTargetId) break;
      machine.applyStep(step);
    }
    return machine;
  }

  private resetTarget() {
    this.streak = 0;
    this.lastDrop = null;
    this.resetAttempt();
  }

  private focusFirstSegmentStep() {
    const firstStepId = this.segments[this.currentSegmentIndex]?.stepIds[0];
    const stepIndex = this.exercise.steps.findIndex((step) => step.id === firstStepId);
    if (stepIndex >= 0) this.currentStepIndex = stepIndex;
  }

  private clampStepIndex(index: number) {
    return Math.min(Math.max(index, 0), Math.max(this.exercise.steps.length - 1, 0));
  }

  private isComplete() {
    return this.completedStepIds.size >= this.exercise.steps.length;
  }

  private defaultFeedback() {
    if (this.mode === 'practice') return 'Run the highlighted segment.';
    if (this.mode === 'challenge') return 'Run the full combo.';
    return 'Input the highlighted step.';
  }

  private completeFeedback() {
    if (this.mode === 'learn') return 'Every step cleared. Move on to Segments.';
    if (this.mode === 'practice') return 'Every segment cleared. Take it to Full combo.';
    return this.defaultFeedback();
  }

  private successFeedback(shouldAdvance: boolean) {
    if (this.mode === 'challenge') return this.streak > 1 ? `Clean. ${this.streak} in a row.` : 'Clean. Go again.';
    if (shouldAdvance) return this.mode === 'learn' ? 'Clean. Next step.' : 'Consistent. Next segment.';
    return `Clean. ${this.streak} of ${this.reps[this.mode]} in a row.`;
  }

  private createReport(validation: ContextualComboValidationResult): TrainingReport {
    return {
      score: Math.round(validation.score * 100),
      items: validation.steps.map(({ comboStep, input, preconditions }) => ({
        stepId: comboStep.id,
        command: comboStep.command,
        matched: Boolean(input?.matched && preconditions.matched),
        errors: [...preconditions.diagnostics.map((diagnostic) => diagnostic.message), ...(input?.errors ?? [])],
        diagnostics: input?.steps.flatMap((stepResult) => (stepResult.diagnostic ? [stepResult.diagnostic] : [])) ?? [],
      })),
    };
  }
}

function leadingMatches(validation: ContextualComboValidationResult) {
  const firstMiss = validation.steps.findIndex((step) => !step.matched);
  return firstMiss === -1 ? validation.steps.length : firstMiss;
}
