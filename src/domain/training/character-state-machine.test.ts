import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseCommand } from '@/domain/input/command-parser';
import { InputBuffer } from '@/domain/input/input-buffer';
import { TrainingEngine } from '@/domain/training/training-engine';
import type { ComboStep, InputState, TrainingExercise } from '@/domain/training/types';

function comboStep(input: Omit<ComboStep, 'input'>): ComboStep {
  return {
    ...input,
    input: parseCommand(input.inputCommand ?? input.command),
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

function exercise(steps: ComboStep[]): TrainingExercise {
  return {
    id: 'state-test',
    characterId: 'steve',
    kind: 'lesson',
    title: 'State Test',
    difficulty: 'beginner',
    tags: [],
    steps,
  };
}

describe('Character state validation', () => {
  it('accepts LNH.2 after a move transitions into LNH', () => {
    const engine = new TrainingEngine(
      exercise([
        comboStep({
          id: 'enter-lnh',
          role: 'transition',
          command: 'ub+2',
          transition: { trigger: { type: 'move', moveId: 'enter-lnh' }, to: { stance: 'LNH' } },
        }),
        comboStep({
          id: 'lnh-2',
          role: 'tornado',
          command: 'LNH.2',
          inputCommand: '2',
          preconditions: { stance: 'LNH' },
        }),
      ]),
    );

    assert.equal(engine.evaluate([state(0, 'ub', ['2'])]).matched, true);
    engine.next();

    assert.equal(engine.getSnapshot().executionContext.stance, 'LNH');
    assert.equal(engine.evaluate([state(10, 'N', ['2'])]).matched, true);
  });

  it('rejects LNH.2 from standing even when button 2 is correct', () => {
    const engine = new TrainingEngine(
      exercise([
        comboStep({
          id: 'lnh-2',
          role: 'tornado',
          command: 'LNH.2',
          inputCommand: '2',
          preconditions: { stance: 'LNH' },
        }),
      ]),
    );

    const evaluation = engine.evaluate([state(0, 'N', ['2'])]);

    assert.equal(evaluation.matched, false);
    assert.equal(evaluation.snapshot.validation?.preconditionDiagnostics[0].reason, 'invalid_stance');
  });

  it('applies transition after validating a move', () => {
    const engine = new TrainingEngine(
      exercise([
        comboStep({
          id: 'enter-lnh',
          role: 'transition',
          command: 'ub+2',
          transition: { trigger: { type: 'move', moveId: 'enter-lnh' }, to: { stance: 'LNH' } },
        }),
      ]),
    );

    engine.evaluate([state(0, 'ub', ['2'])]);

    assert.equal(engine.getSnapshot().executionContext.stance, 'LNH');
  });

  it('resets character state', () => {
    const engine = new TrainingEngine(
      exercise([
        comboStep({
          id: 'enter-lnh',
          role: 'transition',
          command: 'ub+2',
          transition: { trigger: { type: 'move', moveId: 'enter-lnh' }, to: { stance: 'LNH' } },
        }),
      ]),
    );

    engine.evaluate([state(0, 'ub', ['2'])]);
    engine.reset();

    assert.equal(engine.getSnapshot().executionContext.stance, null);
    assert.equal(engine.getSnapshot().executionContext.posture, 'standing');
  });

  it('validates FLK to ALB sequence by context', () => {
    const engine = new TrainingEngine(
      exercise([
        comboStep({
          id: 'enter-flk',
          role: 'transition',
          command: 'b+1~B',
          transition: { trigger: { type: 'move', moveId: 'enter-flk' }, to: { stance: 'FLK' } },
        }),
        comboStep({
          id: 'flk-11',
          role: 'transition',
          command: 'FLK.1,1',
          inputCommand: '1,1',
          preconditions: { stance: 'FLK' },
        }),
        comboStep({
          id: 'to-alb',
          role: 'transition',
          command: '3+4',
          preconditions: { stance: 'FLK' },
          transition: { trigger: { type: 'move', moveId: 'to-alb' }, to: { stance: 'ALB' } },
        }),
        comboStep({
          id: 'alb-2',
          role: 'ender',
          command: 'ALB.2',
          inputCommand: '2',
          preconditions: { stance: 'ALB' },
        }),
      ]),
    );

    assert.equal(engine.evaluate([state(0, 'b', ['1'])]).matched, true);
    engine.next();
    assert.equal(engine.evaluate([state(10, 'N', ['1']), state(20, 'N', ['1'])]).matched, true);
    engine.next();
    assert.equal(engine.evaluate([state(30, 'N', ['3', '4'])]).matched, true);
    engine.next();
    assert.equal(engine.evaluate([state(40, 'N', ['2'])]).matched, true);
  });

  it('rejects FC df+2 while standing', () => {
    const engine = new TrainingEngine(
      exercise([
        comboStep({
          id: 'fc-df2',
          role: 'filler',
          command: 'FC df+2',
          inputCommand: 'df+2',
          preconditions: { posture: 'crouching' },
        }),
      ]),
    );

    const evaluation = engine.evaluate([state(0, 'df', ['2'])]);

    assert.equal(evaluation.matched, false);
    assert.equal(evaluation.snapshot.validation?.preconditionDiagnostics[0].reason, 'invalid_posture');
  });
});

describe('InputBuffer remains hardware-only', () => {
  it('does not expose character state fields', () => {
    const buffer = new InputBuffer();
    const inputState = buffer.push({ timestamp: 0, type: 'buttonDown', input: '2' }) as InputState & {
      stance?: unknown;
      currentStance?: unknown;
    };

    assert.equal(inputState.stance, undefined);
    assert.equal(inputState.currentStance, undefined);
  });
});
