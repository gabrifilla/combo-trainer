import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseCommand } from '@/domain/input/command-parser';
import { TrainingEngine } from '@/domain/training/training-engine';
import type { ComboStep, InputState, TrainingExercise } from '@/domain/training/types';

function comboStep(id: string, command: string): ComboStep {
  return {
    id,
    role: 'filler',
    command,
    input: parseCommand(command),
  };
}

function state(timestamp: number, direction: InputState['direction'], buttons: InputState['buttons'] = []): InputState {
  return {
    timestamp,
    direction,
    buttons,
    previousDirection: 'N',
  };
}

const steps = [comboStep('one', 'b+1'), comboStep('two', 'df+2')];
const exercise: TrainingExercise = {
  id: 'test-exercise',
  characterId: 'test',
  kind: 'combo',
  title: 'Test Exercise',
  difficulty: 'beginner',
  tags: [],
  steps,
  practiceSegments: [{ id: 'starter', title: 'Starter', stepIds: ['one', 'two'] }],
};

describe('TrainingEngine', () => {
  it('validates and advances one step in learn mode', () => {
    const engine = new TrainingEngine(exercise);
    const evaluation = engine.evaluate([state(0, 'b'), state(1, 'b', ['1'])]);

    assert.equal(evaluation.matched, true);
    assert.equal(evaluation.shouldAdvance, true);
    assert.equal(evaluation.snapshot.completedStepIds.has('one'), true);

    engine.next();

    assert.equal(engine.getSnapshot().currentStep?.id, 'two');
  });

  it('validates a full practice segment in order', () => {
    const engine = new TrainingEngine(exercise);
    engine.setMode('practice');

    const evaluation = engine.evaluate([
      state(0, 'b'),
      state(1, 'b', ['1']),
      state(2, 'N'),
      state(3, 'd'),
      state(4, 'df'),
      state(5, 'df', ['2']),
    ]);

    assert.equal(evaluation.matched, true);
    assert.equal(evaluation.snapshot.report?.score, 100);
    assert.equal(evaluation.snapshot.completedStepIds.has('one'), true);
    assert.equal(evaluation.snapshot.completedStepIds.has('two'), true);
  });

  it('keeps challenge on the same target and creates a report', () => {
    const engine = new TrainingEngine(exercise);
    engine.setMode('challenge');

    const evaluation = engine.evaluate([
      state(0, 'b'),
      state(1, 'b', ['1']),
      state(2, 'N'),
      state(3, 'd'),
      state(4, 'df'),
      state(5, 'df', ['2']),
    ]);

    assert.equal(evaluation.matched, true);
    assert.equal(evaluation.shouldAdvance, false);
    assert.equal(evaluation.snapshot.report?.items.length, 2);
  });
});
