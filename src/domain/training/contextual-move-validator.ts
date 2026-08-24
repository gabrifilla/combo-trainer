import { validateMoveFrom, type MoveValidationResult } from '@/domain/input/move-validator';
import {
  CharacterStateMachine,
  type PreconditionDiagnostic,
  type PreconditionValidationResult,
} from '@/domain/training/character-state-machine';
import type { ComboStep, ExecutionContext, InputState } from '@/domain/training/types';

export interface ContextualStepValidationResult {
  comboStep: ComboStep;
  preconditions: PreconditionValidationResult;
  input: MoveValidationResult | null;
  contextBefore: ExecutionContext;
  contextAfter: ExecutionContext;
  matched: boolean;
}

export interface ContextualComboValidationResult {
  matched: boolean;
  score: number;
  steps: ContextualStepValidationResult[];
  errors: string[];
  preconditionDiagnostics: PreconditionDiagnostic[];
  nextStateIndex: number;
  context: ExecutionContext;
}

function lastMatchedTimestamp(result: MoveValidationResult): number | undefined {
  return result.steps
    .filter((stepResult) => stepResult.matched)
    .map((stepResult) => stepResult.state?.timestamp)
    .filter((timestamp): timestamp is number => timestamp !== undefined)
    .at(-1);
}

export function validateComboStepsWithContext(
  comboSteps: ComboStep[],
  states: InputState[],
  stateMachine: CharacterStateMachine,
): ContextualComboValidationResult {
  const results: ContextualStepValidationResult[] = [];
  const errors: string[] = [];
  const preconditionDiagnostics: PreconditionDiagnostic[] = [];
  let searchFrom = 0;

  for (const comboStep of comboSteps) {
    const contextBefore = stateMachine.getContext();
    const preconditions = stateMachine.validateStep(comboStep);

    if (!preconditions.matched) {
      preconditionDiagnostics.push(...preconditions.diagnostics);
      errors.push(...preconditions.diagnostics.map((diagnostic) => `${comboStep.command}: ${diagnostic.message}`));
      results.push({
        comboStep,
        preconditions,
        input: null,
        contextBefore,
        contextAfter: stateMachine.getContext(),
        matched: false,
      });
      continue;
    }

    const input = validateMoveFrom(comboStep.input, states, searchFrom);

    if (!input.matched) {
      errors.push(...input.errors.map((error) => `${comboStep.command}: ${error}`));
      results.push({
        comboStep,
        preconditions,
        input,
        contextBefore,
        contextAfter: stateMachine.getContext(),
        matched: false,
      });
      continue;
    }

    searchFrom = input.nextStateIndex;
    stateMachine.applyStep(comboStep, lastMatchedTimestamp(input));

    results.push({
      comboStep,
      preconditions,
      input,
      contextBefore,
      contextAfter: stateMachine.getContext(),
      matched: true,
    });
  }

  const matchedCount = results.filter((result) => result.matched).length;

  return {
    matched: matchedCount === comboSteps.length,
    score: comboSteps.length === 0 ? 1 : matchedCount / comboSteps.length,
    steps: results,
    errors,
    preconditionDiagnostics,
    nextStateIndex: searchFrom,
    context: stateMachine.getContext(),
  };
}
