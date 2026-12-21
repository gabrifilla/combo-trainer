import type { ComboStep, InputSequence, InputState, InputStep } from '@/domain/training/types';
import { toleranceToMs } from '@/domain/training/timing';

export type InputDiagnosticReason =
  | 'missingInput'
  | 'wrongDirection'
  | 'wrongButtons'
  | 'missingNeutral'
  | 'missingHold'
  | 'timing';

export interface InputDiagnostic {
  expected: string;
  received: string;
  reason: InputDiagnosticReason;
  message: string;
}

export interface StepValidationResult {
  step: InputStep;
  matched: boolean;
  state?: InputState;
  message?: string;
  diagnostic?: InputDiagnostic;
}

export interface MoveValidationResult {
  matched: boolean;
  score: number;
  steps: StepValidationResult[];
  errors: string[];
  nextStateIndex: number;
}

function stateMatchesStep(state: InputState, step: InputStep): boolean {
  const directionMatches = step.direction === undefined || state.direction === step.direction;
  const buttonsMatch = step.buttons.every((button) => state.buttons.includes(button));
  const holdsMatch = (step.holds ?? []).every((hold) => {
    if (hold === '1' || hold === '2' || hold === '3' || hold === '4') return state.buttons.includes(hold);
    return state.direction.includes(hold) || state.direction === hold;
  });
  return directionMatches && buttonsMatch && holdsMatch;
}

function formatExpectedStep(step: InputStep) {
  const parts: string[] = [];
  if (step.direction) parts.push(step.direction);
  parts.push(...step.buttons);
  for (const hold of step.holds ?? (step.hold ? [step.hold] : [])) {
    parts.push(`hold ${hold}`);
  }
  if (step.condition) parts.push(step.condition);
  if (step.stance) parts.push(step.stance);
  return parts.length > 0 ? parts.join('+') : step.notation;
}

function formatReceivedState(state?: InputState) {
  if (!state) return 'no input';
  const parts: string[] = state.direction === 'N' ? [] : [state.direction];
  parts.push(...state.buttons);
  return parts.length > 0 ? parts.join('+') : 'N';
}

/** The most telling input after startIndex: the last one that pressed something, else the last state. */
function nearestState(states: InputState[], startIndex: number) {
  const candidates = states.slice(startIndex).reverse();
  return (
    candidates.find((state) => state.buttons.length > 0) ??
    candidates.find((state) => state.direction !== 'N') ??
    candidates[0] ??
    states.at(-1)
  );
}

function createMismatchDiagnostic(step: InputStep, state?: InputState): InputDiagnostic {
  const expected = formatExpectedStep(step);
  const received = formatReceivedState(state);

  if (!state) {
    return {
      expected,
      received,
      reason: 'missingInput',
      message: `Expected ${expected}, but no input was detected.`,
    };
  }

  if (step.direction === 'N' && state.direction !== 'N') {
    return {
      expected,
      received,
      reason: 'missingNeutral',
      message: `Neutral was not detected. Expected N, received ${received}.`,
    };
  }

  if (step.direction && state.direction !== step.direction) {
    return {
      expected,
      received,
      reason: 'wrongDirection',
      message: `Expected direction ${step.direction}, received ${state.direction}.`,
    };
  }

  const missingButtons = step.buttons.filter((button) => !state.buttons.includes(button));
  if (missingButtons.length > 0) {
    return {
      expected,
      received,
      reason: 'wrongButtons',
      message: `Expected button ${missingButtons.join('+')}, received ${received}.`,
    };
  }

  const missingHolds = (step.holds ?? []).filter((hold) => {
    if (hold === '1' || hold === '2' || hold === '3' || hold === '4') return !state.buttons.includes(hold);
    return !state.direction.includes(hold) && state.direction !== hold;
  });

  if (missingHolds.length > 0) {
    return {
      expected,
      received,
      reason: 'missingHold',
      message: `Expected hold ${missingHolds.join('+')}, received ${received}.`,
    };
  }

  return {
    expected,
    received,
    reason: 'missingInput',
    message: `Expected ${expected}, received ${received}.`,
  };
}

function inputTimestamps(step: InputStep, state: InputState): number[] {
  const timestamps: number[] = [];

  if (step.direction && step.direction !== 'N' && state.directionChangedAt !== undefined) {
    timestamps.push(state.directionChangedAt);
  }

  for (const button of step.buttons) {
    const pressedAt = state.buttonPressedAt?.[button];
    if (pressedAt !== undefined) timestamps.push(pressedAt);
  }

  return timestamps;
}

function validateStepTiming(step: InputStep, state: InputState): InputDiagnostic | null {
  if (!step.timing || step.timing.type !== 'simultaneous') return null;

  const toleranceMs = toleranceToMs(step.timing);
  const timestamps = inputTimestamps(step, state);
  if (timestamps.length < 2) return null;

  const delta = Math.max(...timestamps) - Math.min(...timestamps);

  return delta <= toleranceMs
    ? null
    : {
        expected: formatExpectedStep(step),
        received: formatReceivedState(state),
        reason: 'timing',
        message: `Expected ${step.notation} within ${Math.round(toleranceMs)}ms, received ${Math.round(delta)}ms.`,
      };
}

export function validateMove(sequence: InputSequence, states: InputState[]): MoveValidationResult {
  return validateMoveFrom(sequence, states, 0);
}

export function validateMoveFrom(sequence: InputSequence, states: InputState[], startIndex: number): MoveValidationResult {
  const results: StepValidationResult[] = [];
  const errors: string[] = [];
  let searchFrom = startIndex;

  for (const step of sequence.steps) {
    const matchIndex = states.findIndex((state, index) => index >= searchFrom && stateMatchesStep(state, step));

    if (matchIndex === -1) {
      const diagnostic = createMismatchDiagnostic(step, nearestState(states, searchFrom));
      results.push({ step, matched: false, message: diagnostic.message, diagnostic });
      errors.push(diagnostic.message);
      continue;
    }

    const state = states[matchIndex];
    const timingDiagnostic = validateStepTiming(step, state);

    if (timingDiagnostic) {
      results.push({ step, matched: false, state, message: timingDiagnostic.message, diagnostic: timingDiagnostic });
      errors.push(timingDiagnostic.message);
      searchFrom = matchIndex + 1;
      continue;
    }

    results.push({ step, matched: true, state });
    searchFrom = matchIndex + 1;
  }

  const matchedCount = results.filter((result) => result.matched).length;

  return {
    matched: matchedCount === sequence.steps.length,
    score: sequence.steps.length === 0 ? 1 : matchedCount / sequence.steps.length,
    steps: results,
    errors,
    nextStateIndex: searchFrom,
  };
}

export interface ComboStepValidationResult {
  comboStep: ComboStep;
  result: MoveValidationResult;
}

export interface ComboSequenceValidationResult {
  matched: boolean;
  score: number;
  steps: ComboStepValidationResult[];
  errors: string[];
  diagnostics: InputDiagnostic[];
}

export function validateComboSteps(comboSteps: ComboStep[], states: InputState[]): ComboSequenceValidationResult {
  const results: ComboStepValidationResult[] = [];
  const errors: string[] = [];
  const diagnostics: InputDiagnostic[] = [];
  let searchFrom = 0;

  for (const comboStep of comboSteps) {
    const result = validateMoveFrom(comboStep.input, states, searchFrom);
    results.push({ comboStep, result });
    errors.push(...result.errors.map((error) => `${comboStep.command}: ${error}`));
    diagnostics.push(...result.steps.flatMap((stepResult) => (stepResult.diagnostic ? [stepResult.diagnostic] : [])));

    if (result.matched) {
      searchFrom = result.nextStateIndex;
    }
  }

  const matchedCount = results.filter((result) => result.result.matched).length;

  return {
    matched: matchedCount === comboSteps.length,
    score: comboSteps.length === 0 ? 1 : matchedCount / comboSteps.length,
    steps: results,
    errors,
    diagnostics,
  };
}
