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

const bOne = [state(0, 'b'), state(1, 'b', ['1'])];
const bOneDfTwo = [...bOne, state(2, 'N'), state(3, 'd'), state(4, 'df'), state(5, 'df', ['2'])];

describe('TrainingEngine attempts', () => {
  it('reports live progress without failing while inputs are still arriving', () => {
    const engine = new TrainingEngine(exercise);
    engine.setMode('challenge');

    const evaluation = engine.evaluate(bOne);

    assert.equal(evaluation.matched, false);
    assert.equal(evaluation.outcome, null);
    assert.equal(evaluation.snapshot.phase, 'inProgress');
    assert.equal(evaluation.snapshot.progress, 1);
    assert.equal(evaluation.snapshot.lastDrop, null);
  });

  it('records a drop at the first step that did not land', () => {
    const engine = new TrainingEngine(exercise);
    engine.setMode('challenge');
    engine.evaluate(bOne);

    const outcome = engine.drop();
    const snapshot = engine.getSnapshot();

    assert.equal(outcome?.result, 'drop');
    assert.equal(outcome?.dropStepId, 'two');
    assert.equal(snapshot.phase, 'drop');
    assert.equal(snapshot.lastDrop?.command, 'df+2');
    assert.equal(snapshot.streak, 0);
  });

  it('ignores drop when no attempt is in progress', () => {
    const engine = new TrainingEngine(exercise);
    assert.equal(engine.drop(), null);
  });

  it('builds a streak in challenge mode and resets it on a drop', () => {
    const engine = new TrainingEngine(exercise);
    engine.setMode('challenge');

    assert.equal(engine.evaluate(bOneDfTwo).outcome?.streak, 1);
    engine.resetAttempt();
    assert.equal(engine.evaluate(bOneDfTwo).outcome?.streak, 2);
    engine.resetAttempt();
    engine.evaluate(bOne);
    engine.drop();

    assert.equal(engine.getSnapshot().streak, 0);
  });

  it('requires consecutive clean reps before advancing a practice segment', () => {
    const twoSegments: TrainingExercise = {
      ...exercise,
      practiceSegments: [
        { id: 'a', title: 'A', stepIds: ['one'] },
        { id: 'full', title: 'Full combo', stepIds: ['one', 'two'] },
      ],
    };
    const engine = new TrainingEngine(twoSegments, { practice: 2 });
    engine.setMode('practice');

    const first = engine.evaluate(bOne);
    assert.equal(first.shouldAdvance, false);
    assert.equal(first.snapshot.streak, 1);

    engine.resetAttempt();
    const second = engine.evaluate(bOne);
    assert.equal(second.shouldAdvance, true);

    engine.next();
    assert.equal(engine.getSnapshot().currentSegment?.id, 'full');
    assert.equal(engine.getSnapshot().streak, 0);
  });
});
