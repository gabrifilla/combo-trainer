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

export interface TrainingSnapshot {
  mode: TrainingMode;
  currentStepIndex: number;
  currentSegmentIndex: number;
  currentStep?: ComboStep;
  currentSegment?: PracticeSegment;
  targetSteps: ComboStep[];
  completedStepIds: Set<string>;
  executionContext: ExecutionContext;
  feedback: string;
  validation: ContextualComboValidationResult | null;
  report: TrainingReport | null;
}

export interface TrainingEvaluation {
  matched: boolean;
  shouldClearInput: boolean;
  shouldAdvance: boolean;
  snapshot: TrainingSnapshot;
}

export class TrainingEngine {
  private mode: TrainingMode = 'learn';
  private currentStepIndex = 0;
  private currentSegmentIndex = 0;
  private completedStepIds = new Set<string>();
  private validation: ContextualComboValidationResult | null = null;
  private report: TrainingReport | null = null;
  private feedback = 'Execute the current step.';
  private stateMachine = new CharacterStateMachine();

  constructor(private readonly exercise: TrainingExercise) {}

  setMode(mode: TrainingMode) {
    this.mode = mode;
    this.currentStepIndex = 0;
    this.currentSegmentIndex = 0;
    this.validation = null;
    this.report = null;
    this.stateMachine.reset();
    this.feedback =
      mode === 'learn'
        ? 'Execute the current step.'
        : mode === 'practice'
          ? 'Execute the current practice segment.'
          : 'Execute the full combo.';
  }

  selectStep(index: number) {
    this.currentStepIndex = this.clampStepIndex(index);
    this.validation = null;
    this.report = null;
    this.stateMachine.reset();
    this.feedback = 'Execute the selected step.';
  }

  next() {
    if (this.mode === 'practice') {
      this.currentSegmentIndex = Math.min(this.currentSegmentIndex + 1, this.practiceSegments.length - 1);
      this.focusFirstSegmentStep();
    } else {
      this.currentStepIndex = this.clampStepIndex(this.currentStepIndex + 1);
    }

    this.validation = null;
    this.feedback = this.isComplete() ? 'Exercise complete.' : this.defaultFeedback();
  }

  previous() {
    if (this.mode === 'practice') {
      this.currentSegmentIndex = Math.max(this.currentSegmentIndex - 1, 0);
      this.focusFirstSegmentStep();
    } else {
      this.currentStepIndex = this.clampStepIndex(this.currentStepIndex - 1);
    }

    this.validation = null;
    this.feedback = this.defaultFeedback();
  }

  reset() {
    this.currentStepIndex = 0;
    this.currentSegmentIndex = 0;
    this.completedStepIds = new Set();
    this.validation = null;
    this.report = null;
    this.stateMachine.reset();
    this.feedback = this.defaultFeedback();
  }

  evaluate(states: InputState[]): TrainingEvaluation {
    const targetSteps = this.getTargetSteps();
    const trialStateMachine = new CharacterStateMachine(this.stateMachine.getContext());
    const validation = validateComboStepsWithContext(targetSteps, states, trialStateMachine);
    this.validation = validation;

    if (!validation.matched) {
      this.feedback =
        validation.preconditionDiagnostics.at(0)?.message ??
        validation.steps.flatMap((step) => step.input?.steps ?? []).find((step) => step.diagnostic)?.diagnostic?.message ??
        validation.errors.at(0) ??
        `Expected ${targetSteps[0]?.command ?? 'input'}.`;
      return {
        matched: false,
        shouldClearInput: false,
        shouldAdvance: false,
        snapshot: this.getSnapshot(),
      };
    }

    targetSteps.forEach((step) => this.completedStepIds.add(step.id));
    this.stateMachine = trialStateMachine;
    this.report = this.createReport(validation);
    this.feedback =
      this.mode === 'learn'
        ? 'Correct. Moving to the next step.'
        : this.mode === 'practice'
          ? 'Segment complete. Moving to the next segment.'
          : 'Challenge complete.';

    return {
      matched: true,
      shouldClearInput: true,
      shouldAdvance: this.mode !== 'challenge',
      snapshot: this.getSnapshot(),
    };
  }

  getSnapshot(): TrainingSnapshot {
    const currentStep = this.exercise.steps[this.currentStepIndex];
    const currentSegment = this.mode === 'practice' ? this.practiceSegments[this.currentSegmentIndex] : undefined;

    return {
      mode: this.mode,
      currentStepIndex: this.currentStepIndex,
      currentSegmentIndex: this.currentSegmentIndex,
      currentStep,
      currentSegment,
      targetSteps: this.getTargetSteps(),
      completedStepIds: new Set(this.completedStepIds),
      executionContext: this.stateMachine.getContext(),
      feedback: this.feedback,
      validation: this.validation,
      report: this.report,
    };
  }

  private get practiceSegments() {
    return this.exercise.practiceSegments?.length
      ? this.exercise.practiceSegments
      : [{ id: 'full', title: 'Full Combo', stepIds: this.exercise.steps.map((step) => step.id) }];
  }

  private getTargetSteps(): ComboStep[] {
    if (this.mode === 'challenge') return this.exercise.steps;
    if (this.mode === 'learn') return this.exercise.steps[this.currentStepIndex] ? [this.exercise.steps[this.currentStepIndex]] : [];

    const segment = this.practiceSegments[this.currentSegmentIndex];
    return segment.stepIds
      .map((stepId) => this.exercise.steps.find((step) => step.id === stepId))
      .filter((step): step is ComboStep => Boolean(step));
  }

  private focusFirstSegmentStep() {
    const firstStepId = this.practiceSegments[this.currentSegmentIndex]?.stepIds[0];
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
    if (this.mode === 'practice') return 'Execute the current practice segment.';
    if (this.mode === 'challenge') return 'Execute the full combo.';
    return 'Execute the current step.';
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
