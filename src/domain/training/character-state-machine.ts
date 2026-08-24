import type {
  CharacterPosture,
  CharacterStateTransition,
  ComboStep,
  ExecutionContext,
  MovePreconditions,
} from '@/domain/training/types';

export type PreconditionFailureReason =
  | 'invalid_stance'
  | 'invalid_posture'
  | 'invalid_heat'
  | 'invalid_rage'
  | 'invalid_counter_hit'
  | 'invalid_previous_move';

export interface PreconditionDiagnostic {
  reason: PreconditionFailureReason;
  expected: string;
  received: string;
  message: string;
}

export interface PreconditionValidationResult {
  matched: boolean;
  diagnostics: PreconditionDiagnostic[];
}

export function createInitialExecutionContext(): ExecutionContext {
  return {
    stance: null,
    previousStance: null,
    posture: 'standing',
    heat: false,
    rage: false,
  };
}

function postureLabel(posture: CharacterPosture) {
  if (posture === 'whileStanding') return 'while standing';
  return posture;
}

function contextStanceLabel(context: ExecutionContext) {
  return context.stance ?? 'Standing';
}

function validatePreconditions(
  preconditions: MovePreconditions | undefined,
  context: ExecutionContext,
): PreconditionDiagnostic[] {
  if (!preconditions) return [];

  const diagnostics: PreconditionDiagnostic[] = [];

  if (preconditions.stance !== undefined && context.stance !== preconditions.stance) {
    diagnostics.push({
      reason: 'invalid_stance',
      expected: preconditions.stance ?? 'Standing',
      received: contextStanceLabel(context),
      message: `Character state mismatch. Expected stance ${preconditions.stance ?? 'Standing'}, received ${contextStanceLabel(context)}.`,
    });
  }

  if (preconditions.posture !== undefined && context.posture !== preconditions.posture) {
    diagnostics.push({
      reason: 'invalid_posture',
      expected: postureLabel(preconditions.posture),
      received: postureLabel(context.posture),
      message: `Character posture mismatch. Expected ${postureLabel(preconditions.posture)}, received ${postureLabel(context.posture)}.`,
    });
  }

  if (preconditions.heat !== undefined && context.heat !== preconditions.heat) {
    diagnostics.push({
      reason: 'invalid_heat',
      expected: String(preconditions.heat),
      received: String(context.heat),
      message: `Heat state mismatch. Expected ${preconditions.heat}, received ${context.heat}.`,
    });
  }

  if (preconditions.rage !== undefined && context.rage !== preconditions.rage) {
    diagnostics.push({
      reason: 'invalid_rage',
      expected: String(preconditions.rage),
      received: String(context.rage),
      message: `Rage state mismatch. Expected ${preconditions.rage}, received ${context.rage}.`,
    });
  }

  if (preconditions.previousMoveId !== undefined && context.lastMoveId !== preconditions.previousMoveId) {
    diagnostics.push({
      reason: 'invalid_previous_move',
      expected: preconditions.previousMoveId,
      received: context.lastMoveId ?? 'none',
      message: `Previous move mismatch. Expected ${preconditions.previousMoveId}, received ${context.lastMoveId ?? 'none'}.`,
    });
  }

  return diagnostics;
}

export class CharacterStateMachine {
  private context: ExecutionContext;

  constructor(initialContext: ExecutionContext = createInitialExecutionContext()) {
    this.context = { ...initialContext };
  }

  getContext(): ExecutionContext {
    return { ...this.context };
  }

  reset() {
    this.context = createInitialExecutionContext();
  }

  validateStep(step: ComboStep): PreconditionValidationResult {
    const diagnostics = validatePreconditions(step.preconditions, this.context);
    return {
      matched: diagnostics.length === 0,
      diagnostics,
    };
  }

  applyStep(step: ComboStep, timestamp?: number) {
    const transition = step.transition;
    if (transition) {
      this.applyTransition(transition, timestamp);
    }

    this.context.lastMoveId = step.moveId ?? step.id;
  }

  private applyTransition(transition: CharacterStateTransition, timestamp?: number) {
    const previousStance = this.context.stance;
    const next = transition.to;

    this.context = {
      ...this.context,
      previousStance,
      stance: next.stance !== undefined ? next.stance : this.context.stance,
      posture: next.posture ?? this.context.posture,
      heat: next.heat ?? this.context.heat,
      rage: next.rage ?? this.context.rage,
      enteredStanceAt: next.stance !== undefined && next.stance !== previousStance ? timestamp : this.context.enteredStanceAt,
      lastTransition: transition,
    };
  }
}
