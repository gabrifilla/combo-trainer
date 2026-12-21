import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { chunkSegments, convertRoute, convertSegment } from '@/domain/content/notation-converter';

function notations(segment: string) {
  return convertSegment(segment).input.steps.map((step) => step.notation);
}

describe('convertSegment', () => {
  it('keeps plain Tekken notation', () => {
    assert.deepEqual(notations('df+1,DF+2'), ['df+1', 'DF+2']);
  });

  it('normalizes slash directions', () => {
    assert.deepEqual(notations('d/f,1,D/F,2'), ['df', '1', 'DF', '2']);
  });

  it('expands motion shorthands', () => {
    assert.deepEqual(notations('qcf+2'), ['d', 'df', 'f+2']);
    assert.deepEqual(notations('ff+3'), ['f', 'N', 'f+3']);
    assert.deepEqual(notations('EWGF'), ['f', 'N', 'd', 'df+2']);
  });

  it('maps Heat Burst to its input and keeps the label', () => {
    const segment = convertSegment('Heat Burst');
    assert.equal(segment.inputCommand, '2+3');
    assert.deepEqual(segment.notes, ['Heat Burst']);
  });

  it('keeps stance names and markers out of the validated input', () => {
    const segment = convertSegment('LNH 2 T!');
    assert.deepEqual(segment.input.steps.map((step) => step.notation), ['2']);
    assert.deepEqual(segment.markers, ['Tornado']);
    assert.deepEqual(segment.notes, ['LNH']);
  });

  it('returns no input for segments that are only cues', () => {
    assert.equal(convertSegment('W!').inputCommand, '');
    assert.equal(convertSegment('Bad Jaguar').inputCommand, '');
  });
});

describe('convertRoute', () => {
  it('folds cue-only segments into the previous step', () => {
    const route = convertRoute('test', 'f+1,1,1 > T! > ff+2');
    assert.equal(route.steps.length, 2);
    assert.equal(route.cueCount, 1);
    assert.deepEqual(route.steps[0].notes, ['then T! Tornado']);
    assert.equal(route.steps[0].role, 'launcher');
    assert.equal(route.steps[1].role, 'ender');
  });

  it('labels movement-only steps', () => {
    const route = convertRoute('test', 'df+2 > dash > b+1');
    assert.equal(route.steps[1].role, 'movement');
  });
});

describe('chunkSegments', () => {
  it('creates overlapping drills plus the full combo', () => {
    const route = convertRoute('test', '1 > 2 > 3 > 4 > 1+2');
    const segments = chunkSegments(route.steps);
    assert.deepEqual(
      segments.map((segment) => segment.stepIds.length),
      [3, 3, 5],
    );
    assert.equal(segments.at(-1)?.id, 'full');
  });
});
