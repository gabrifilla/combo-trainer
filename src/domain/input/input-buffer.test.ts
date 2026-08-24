import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { InputBuffer } from '@/domain/input/input-buffer';
import { parseCommand } from '@/domain/input/command-parser';
import { validateMove } from '@/domain/input/move-validator';

describe('InputBuffer', () => {
  it('derives diagonals and neutral from direction events', () => {
    const buffer = new InputBuffer();

    buffer.push({ timestamp: 0, type: 'directionDown', input: 'd' });
    buffer.push({ timestamp: 10, type: 'directionDown', input: 'f' });
    buffer.push({ timestamp: 20, type: 'directionUp', input: 'd' });
    const neutral = buffer.push({ timestamp: 30, type: 'directionUp', input: 'f' });

    assert.deepEqual(
      buffer.getStates().map((state) => state.direction),
      ['d', 'df', 'f', 'N'],
    );
    assert.equal(neutral.previousDirection, 'f');
  });
});

describe('validateMove', () => {
  it('accepts df+1 from derived down-forward plus button state', () => {
    const buffer = new InputBuffer();

    buffer.push({ timestamp: 0, type: 'directionDown', input: 'd' });
    buffer.push({ timestamp: 5, type: 'directionDown', input: 'f' });
    buffer.push({ timestamp: 6, type: 'buttonDown', input: '1' });

    const result = validateMove(parseCommand('df+1'), buffer.getStates());

    assert.equal(result.matched, true);
  });

  it('requires neutral for f,N,d,df+2', () => {
    const buffer = new InputBuffer();

    buffer.push({ timestamp: 0, type: 'directionDown', input: 'f' });
    buffer.push({ timestamp: 20, type: 'directionUp', input: 'f' });
    buffer.push({ timestamp: 40, type: 'directionDown', input: 'd' });
    buffer.push({ timestamp: 50, type: 'directionDown', input: 'f' });
    buffer.push({ timestamp: 51, type: 'buttonDown', input: '2' });

    const result = validateMove(parseCommand('f,N,d,df+2'), buffer.getStates());

    assert.equal(result.matched, true);
  });

  it('rejects dash when forward is held without returning to neutral', () => {
    const buffer = new InputBuffer();

    buffer.push({ timestamp: 0, type: 'directionDown', input: 'f' });
    buffer.push({ timestamp: 40, type: 'buttonDown', input: '1' });

    const result = validateMove(parseCommand('f,f'), buffer.getStates());

    assert.equal(result.matched, false);
    assert.match(result.errors.join('\n'), /Expected N/);
  });

  it('reports expected and received input for a wrong direction', () => {
    const result = validateMove(parseCommand('df+2'), [
      { timestamp: 0, direction: 'd', buttons: ['2'], previousDirection: 'N' },
    ]);

    assert.equal(result.matched, false);
    assert.equal(result.steps[0].diagnostic?.reason, 'wrongDirection');
    assert.equal(result.steps[0].diagnostic?.expected, 'df+2');
    assert.equal(result.steps[0].diagnostic?.received, 'd+2');
  });

  it('reports missing neutral explicitly', () => {
    const result = validateMove(parseCommand('f,N,d'), [
      { timestamp: 0, direction: 'f', buttons: [], previousDirection: 'N' },
      { timestamp: 1, direction: 'd', buttons: [], previousDirection: 'f' },
    ]);

    assert.equal(result.matched, false);
    assert.equal(result.steps[1].diagnostic?.reason, 'missingNeutral');
    assert.match(result.steps[1].diagnostic?.message ?? '', /Neutral was not detected/);
  });

  it('reports missing buttons', () => {
    const result = validateMove(parseCommand('1+2'), [
      { timestamp: 0, direction: 'N', buttons: ['1'], previousDirection: 'N' },
    ]);

    assert.equal(result.matched, false);
    assert.equal(result.steps[0].diagnostic?.reason, 'wrongButtons');
    assert.equal(result.steps[0].diagnostic?.expected, '1+2');
    assert.equal(result.steps[0].diagnostic?.received, '1');
  });

  it('validates held buttons inside strings', () => {
    const result = validateMove(parseCommand('df+1,2~1'), [
      { timestamp: 0, direction: 'df', buttons: ['1'], previousDirection: 'N' },
      { timestamp: 10, direction: 'df', buttons: ['1', '2'], previousDirection: 'df' },
    ]);

    assert.equal(result.matched, true);
  });

  it('reports missing hold requirements', () => {
    const result = validateMove(parseCommand('df+1,2~1'), [
      { timestamp: 0, direction: 'df', buttons: ['1'], previousDirection: 'N' },
      { timestamp: 10, direction: 'df', buttons: ['2'], previousDirection: 'df' },
    ]);

    assert.equal(result.matched, false);
    assert.equal(result.steps[1].diagnostic?.reason, 'missingHold');
  });

  it('validates simultaneous buttons by press timestamps', () => {
    const buffer = new InputBuffer();

    buffer.push({ timestamp: 0, type: 'buttonDown', input: '1' });
    buffer.push({ timestamp: 10, type: 'buttonDown', input: '2' });

    const result = validateMove(parseCommand('1+2', { simultaneousToleranceFrames: 1 }), buffer.getStates());

    assert.equal(result.matched, true);
  });

  it('rejects simultaneous buttons outside configured tolerance', () => {
    const buffer = new InputBuffer();

    buffer.push({ timestamp: 0, type: 'buttonDown', input: '1' });
    buffer.push({ timestamp: 40, type: 'buttonDown', input: '2' });

    const result = validateMove(parseCommand('1+2', { simultaneousToleranceFrames: 1 }), buffer.getStates());

    assert.equal(result.matched, false);
    assert.equal(result.steps[0].diagnostic?.reason, 'timing');
  });
});
