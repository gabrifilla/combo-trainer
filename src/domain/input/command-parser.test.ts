import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseCommand } from '@/domain/input/command-parser';

describe('parseCommand', () => {
  it('parses direction plus button', () => {
    const sequence = parseCommand('df+1');

    assert.equal(sequence.steps.length, 1);
    assert.equal(sequence.steps[0].direction, 'df');
    assert.deepEqual(sequence.steps[0].buttons, ['1']);
  });

  it('parses simultaneous buttons', () => {
    const sequence = parseCommand('1+2');

    assert.equal(sequence.steps.length, 1);
    assert.deepEqual(sequence.steps[0].buttons, ['1', '2']);
    assert.equal(sequence.steps[0].timing?.type, 'simultaneous');
  });

  it('requires neutral between repeated direction taps', () => {
    const sequence = parseCommand('f,f');

    assert.deepEqual(
      sequence.steps.map((step) => step.direction),
      ['f', 'N', 'f'],
    );
  });

  it('keeps explicit neutral as a real input state', () => {
    const sequence = parseCommand('f,N,d,df+2');

    assert.deepEqual(
      sequence.steps.map((step) => step.direction),
      ['f', 'N', 'd', 'df'],
    );
    assert.deepEqual(sequence.steps.at(-1)?.buttons, ['2']);
  });

  it('recognizes hold notation', () => {
    const sequence = parseCommand('b+1~B');

    assert.equal(sequence.steps[0].direction, 'b');
    assert.deepEqual(sequence.steps[0].buttons, ['1']);
    assert.equal(sequence.steps[0].hold, 'b');
  });

  it('parses strings as ordered input steps', () => {
    const sequence = parseCommand('df+1,2~1');

    assert.equal(sequence.steps.length, 2);
    assert.equal(sequence.steps[0].direction, 'df');
    assert.deepEqual(sequence.steps[0].buttons, ['1']);
    assert.deepEqual(sequence.steps[1].buttons, ['2']);
    assert.equal(sequence.steps[1].hold, '1');
  });

  it('parses multiple hold tokens', () => {
    const sequence = parseCommand('df+1,2~1~B');

    assert.deepEqual(sequence.steps[1].holds, ['1', 'b']);
  });

  it('parses running as taps followed by held forward', () => {
    const sequence = parseCommand('f,f,F');

    assert.deepEqual(
      sequence.steps.map((step) => step.direction),
      ['f', 'N', 'f', 'N', 'f'],
    );
    assert.equal(sequence.steps.at(-1)?.hold, 'f');
    assert.equal(sequence.steps.at(-1)?.movement, 'running');
  });

  it('parses named running and sidestep movement', () => {
    const running = parseCommand('iWR');
    const sidestep = parseCommand('SSR');

    assert.equal(running.steps.at(-1)?.movement, 'running');
    assert.equal(running.steps.at(-1)?.hold, 'f');
    assert.equal(sidestep.steps[0].movement, 'sidestepRight');
  });

  it('parses stance-only and system tokens', () => {
    assert.equal(parseCommand('LNH').steps[0].transitionToStance, 'LNH');
    assert.equal(parseCommand('T!').steps[0].system, 'tornado');
    assert.equal(parseCommand('W!').steps[0].system, 'wallSplat');
  });

  it('expands quarter circle commands for beginner presentation', () => {
    const sequence = parseCommand('qcf');

    assert.deepEqual(
      sequence.steps.map((step) => step.direction),
      ['d', 'df', 'f'],
    );
  });

  it('parses while-standing and full-crouch conditions', () => {
    assert.equal(parseCommand('ws1').steps[0].condition, 'whileStanding');
    assert.equal(parseCommand('FC df+2').steps[0].condition, 'fullCrouch');
  });

  it('parses stance-qualified commands', () => {
    const sequence = parseCommand('LNH.2');

    assert.equal(sequence.steps[0].stance, 'LNH');
    assert.deepEqual(sequence.steps[0].buttons, ['2']);
  });
});
