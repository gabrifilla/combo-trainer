import { parseCommand } from '@/domain/input/command-parser';
import type { ComboStep, ComboStepRole, InputSequence, PracticeSegment, TrainingDifficulty } from '@/domain/training/types';

/**
 * Converts community combo notation (the "notation" field of the combo database,
 * e.g. "EWGF > b+2,2 > dash > SSR 4,1 > WGS 1+2") into validated combo steps.
 *
 * Community notation mixes real inputs with stance names, wall/tornado markers and
 * prose. Only the parts that map to a physical input are validated; everything else
 * is kept as notes or tags so the player still sees it.
 */

export interface ConvertedSegment {
  /** Original text of the segment, cleaned up for display. */
  command: string;
  /** Input notation the parser understands. Empty when nothing in the segment is an input. */
  inputCommand: string;
  input: InputSequence;
  markers: string[];
  notes: string[];
}

const markerLabels: Record<string, string> = {
  'T!': 'Tornado',
  'S!': 'Screw',
  'W!': 'Wall splat',
  'WB!': 'Wall bound',
  'WBL!': 'Wall blast',
  'WBR!': 'Wall break',
  'FB!': 'Floor break',
  'BB!': 'Balcony break',
};

const phraseAliases: Array<[RegExp, string, string?]> = [
  [/\bP?EWGF\b/g, 'f,N,d,df+2', 'Electric (just frame)'],
  [/\bHeat Burst\b/gi, '2+3', 'Heat Burst'],
  [/\bHeat Smash\b/gi, '2+3', 'Heat Smash'],
];

const directionToken = '(?:[uUdD][bBfF]?|[bBfF]|N)';
const buttonToken = '[1-4]';
const pressToken = `(?:${directionToken}|${buttonToken})`;
const commandPattern = new RegExp(`^${pressToken}(?:\\+${pressToken})*(?:~${pressToken})*$`);
const movementPattern = /^(?:dash|ff|fff|iWR|SSL|SSR|qcf|qcb)$/i;
const prefixedPattern = /^(ws|fc)\+?(.+)$/i;
const motionPrefixPattern = /^(fff|ff|bf|qcf|qcb)\+(.+)$/i;
const stanceDotPattern = /^([A-Z]{2,5})\.(.+)$/;

function expandMotionPrefix(motion: string, rest: string): string {
  switch (motion.toLowerCase()) {
    case 'ff':
      return `f,N,f+${rest}`;
    case 'fff':
      return `f,N,f,N,f+${rest}`;
    case 'bf':
      return `b,f+${rest}`;
    case 'qcf':
      return `d,df,f+${rest}`;
    case 'qcb':
      return `d,db,b+${rest}`;
    default:
      return rest;
  }
}

function isPlainCommand(token: string) {
  return commandPattern.test(token);
}

/** Returns the parser-ready notation for one whitespace token, or null when it is not an input. */
function tokenToInput(token: string): string | null {
  if (!token) return null;
  if (isPlainCommand(token)) return token;
  if (movementPattern.test(token)) return token;

  if (/^SS$/i.test(token)) return 'SSL';
  const sidestepAttack = /^SS\+(.+)$/i.exec(token);
  if (sidestepAttack && isPlainCommand(sidestepAttack[1])) return `SSL,${sidestepAttack[1]}`;

  const motion = motionPrefixPattern.exec(token);
  if (motion && isPlainCommand(motion[2])) return expandMotionPrefix(motion[1], motion[2]);

  const prefixed = prefixedPattern.exec(token);
  if (prefixed && isPlainCommand(prefixed[2])) return `${prefixed[1].toUpperCase()}+${prefixed[2]}`;

  const stanceDot = stanceDotPattern.exec(token);
  if (stanceDot) return tokenToInput(stanceDot[2]);

  return null;
}

function hasPhysicalInput(sequence: InputSequence) {
  return sequence.steps.some((step) => step.direction !== undefined || step.buttons.length > 0 || (step.holds?.length ?? 0) > 0);
}

function stripEmptySteps(sequence: InputSequence): InputSequence {
  const steps = sequence.steps
    .filter((step) => step.direction !== undefined || step.buttons.length > 0 || (step.holds?.length ?? 0) > 0)
    .map((step, index) => ({ ...step, id: `step-${index + 1}` }));
  return { notation: sequence.notation, steps };
}

export function convertSegment(rawSegment: string): ConvertedSegment {
  const markers: string[] = [];
  const notes: string[] = [];
  let text = rawSegment.trim();

  if (/During Heat/i.test(text)) {
    markers.push('Heat');
    text = text.replace(/During Heat/gi, ' ');
  }

  if (/max/i.test(text)) {
    markers.push('Max charge');
    text = text.replace(/\*?\(?max\)?/gi, ' ');
  }

  if (/\bCH\b/.test(text)) {
    markers.push('Counter hit');
    text = text.replace(/\bCH\b/g, ' ');
  }

  for (const [pattern, replacement, label] of phraseAliases) {
    if (pattern.test(text)) {
      if (label) notes.push(label);
      text = text.replace(pattern, ` ${replacement} `);
    }
    pattern.lastIndex = 0;
  }

  text = text
    .replace(/[()[\]*]/g, ' ')
    .replace(/\b([uUdD])\/([fFbB])\b/g, '$1$2')
    .replace(/:/g, ',');

  const inputs: string[] = [];
  for (const part of text.split(',')) {
    for (const rawToken of part.trim().split(/\s+/)) {
      const token = rawToken.replace(/^~/, '').trim();
      if (!token) continue;

      const marker = markerLabels[token.toUpperCase()];
      if (marker) {
        markers.push(marker);
        continue;
      }

      const input = tokenToInput(token);
      if (input) {
        inputs.push(input);
      } else {
        notes.push(token);
      }
    }
  }

  const inputCommand = inputs.join(',');
  const input = inputCommand ? stripEmptySteps(parseCommand(inputCommand)) : { notation: '', steps: [] };

  return {
    command: rawSegment.replace(/\s+/g, ' ').trim(),
    inputCommand: hasPhysicalInput(input) ? inputCommand : '',
    input,
    markers: Array.from(new Set(markers)),
    notes: mergeWords(notes),
  };
}

/** Joins consecutive non-input words back into readable phrases ("Left", "Flamingo" -> "Left Flamingo"). */
function mergeWords(words: string[]) {
  return words.length > 0 ? [words.join(' ')] : [];
}

export function splitRoute(notation: string): string[] {
  return notation
    .split('>')
    .map((segment) => segment.trim())
    .filter(Boolean);
}

function inferRole(segment: ConvertedSegment, index: number, total: number): ComboStepRole {
  if (index === 0) return 'launcher';
  if (segment.markers.includes('Tornado') || segment.markers.includes('Screw')) return 'tornado';
  if (segment.markers.some((marker) => marker.startsWith('Wall'))) return 'wallCombo';
  if (segment.input.steps.every((step) => step.movement !== undefined)) return 'movement';
  if (index === total - 1) return 'ender';
  return 'filler';
}

export interface ConvertedRoute {
  steps: ComboStep[];
  practiceSegments: PracticeSegment[];
  /** Segments that held no validatable input and were folded into a neighbour's notes. */
  cueCount: number;
}

export function convertRoute(idPrefix: string, notation: string): ConvertedRoute {
  const segments = splitRoute(notation).map(convertSegment);
  const steps: ComboStep[] = [];
  const pendingNotes: string[] = [];
  let cueCount = 0;

  segments.forEach((segment) => {
    if (!segment.inputCommand) {
      cueCount += 1;
      const cue = [segment.command, ...segment.markers].join(' ').trim();
      const previous = steps.at(-1);
      if (previous) {
        previous.notes = [...(previous.notes ?? []), `then ${cue}`];
      } else {
        pendingNotes.push(cue);
      }
      return;
    }

    steps.push({
      id: `${idPrefix}-s${steps.length + 1}`,
      role: 'filler',
      command: segment.command,
      inputCommand: segment.inputCommand,
      input: segment.input,
      name: segment.notes.length > 0 ? segment.notes.join(' ') : undefined,
      tags: segment.markers,
      notes: pendingNotes.splice(0).map((note) => `from ${note}`),
    });
  });

  steps.forEach((step, index) => {
    const segment = { input: step.input, markers: step.tags ?? [] } as ConvertedSegment;
    step.role = inferRole(segment, index, steps.length);
  });

  return { steps, practiceSegments: chunkSegments(steps), cueCount };
}

/** Splits a route into overlapping drill segments of up to three steps, plus the full route. */
export function chunkSegments(steps: ComboStep[], size = 3): PracticeSegment[] {
  if (steps.length <= size) {
    return [{ id: 'full', title: 'Full combo', stepIds: steps.map((step) => step.id) }];
  }

  const segments: PracticeSegment[] = [];
  for (let start = 0; start < steps.length; start += size - 1) {
    const slice = steps.slice(start, start + size);
    if (slice.length < 2) break;
    segments.push({
      id: `seg-${segments.length + 1}`,
      title: `Steps ${start + 1}–${start + slice.length}`,
      stepIds: slice.map((step) => step.id),
    });
    if (start + size >= steps.length) break;
  }

  segments.push({ id: 'full', title: 'Full combo', stepIds: steps.map((step) => step.id) });
  return segments;
}

export function normalizeDifficulty(value: string | undefined): TrainingDifficulty {
  if (value === 'beginner' || value === 'intermediate' || value === 'advanced' || value === 'mastery') return value;
  return 'intermediate';
}
