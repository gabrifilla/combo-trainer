import type { AttackButton, Direction, InputSequence, InputStep, TekkenButton } from '@/domain/training/types';

const attackButtons = new Set<string>(['1', '2', '3', '4']);
const directions = new Set<string>(['N', 'u', 'd', 'b', 'f', 'ub', 'uf', 'db', 'df']);
const stanceTokens = new Set([
  'ALB',
  'BT',
  'CAT',
  'DCK',
  'DEN',
  'EXD',
  'FC',
  'FLK',
  'HBS',
  'HMS',
  'HRS',
  'LFS',
  'LNH',
  'LWV',
  'PAB',
  'RFF',
  'RWV',
  'SCR',
  'SEN',
  'SWY',
  'SWS',
  'TGK',
  'WGK',
  'WGS',
  'WS',
]);
const quarterCircleExpansions: Record<string, Direction[]> = {
  qcf: ['d', 'df', 'f'],
  qcb: ['d', 'db', 'b'],
};

export interface CommandParserOptions {
  simultaneousToleranceFrames?: number;
}

function isAttackButton(value: string): value is AttackButton {
  return attackButtons.has(value);
}

function isDirection(value: string): value is Direction {
  return directions.has(value);
}

function normalizeToken(token: string): string {
  const trimmed = token.trim();
  if (trimmed === '') return trimmed;
  if (trimmed.toUpperCase() === 'N') return 'N';
  if (/^[UDBF]{1,2}$/.test(trimmed)) return trimmed.toLowerCase();
  return trimmed;
}

function splitCommand(notation: string): string[] {
  return notation
    .replace(/\s*>\s*/g, ',')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

function stepId(index: number): string {
  return `step-${index + 1}`;
}

function parseCompoundStep(rawPart: string, index: number, options: CommandParserOptions): InputStep {
  const part = rawPart.trim();
  const [pressPart, ...holdParts] = part.split('~').map((item) => item.trim());
  const dotParts = pressPart.split('.');
  const stance = dotParts.length > 1 ? dotParts[0].trim() : undefined;
  const commandPart = dotParts.length > 1 ? dotParts.slice(1).join('.') : pressPart;
  const normalizedCommand = normalizeToken(commandPart);
  const isHeldDirectionNotation = /^[UDBF]{1,2}$/.test(commandPart.trim()) && commandPart.trim() !== commandPart.trim().toLowerCase();
  const pieces = normalizedCommand.split('+').map(normalizeToken).filter(Boolean);
  const buttons: TekkenButton[] = [];
  let direction: Direction | undefined;
  let condition: InputStep['condition'];

  for (const piece of pieces) {
    const lower = piece.toLowerCase();
    if (lower === 'ws') {
      condition = 'whileStanding';
      continue;
    }

    if (lower === 'fc') {
      condition = 'fullCrouch';
      continue;
    }

    if (isDirection(piece)) {
      direction = piece;
      continue;
    }

    if (isAttackButton(piece)) {
      buttons.push(piece);
    }
  }

  const holds = holdParts
    .map(normalizeToken)
    .filter((hold): hold is Direction | TekkenButton => isDirection(hold) || isAttackButton(hold));
  if (isHeldDirectionNotation && direction) holds.push(direction);
  const hold = holds[0];

  return {
    id: stepId(index),
    notation: part,
    direction,
    buttons,
    hold,
    holds,
    condition,
    stance,
    timing:
      buttons.length + (direction ? 1 : 0) > 1
        ? { type: 'simultaneous', toleranceFrames: options.simultaneousToleranceFrames ?? 2 }
        : undefined,
  };
}

function parsePart(rawPart: string, index: number, options: CommandParserOptions): InputStep[] {
  const part = rawPart.trim();
  const normalized = normalizeToken(part);
  const lower = normalized.toLowerCase();

  if (lower in quarterCircleExpansions) {
    return quarterCircleExpansions[lower].map((direction, expansionIndex) => ({
      id: stepId(index + expansionIndex),
      notation: expansionIndex === 0 ? part : direction,
      direction,
      buttons: [],
      movement: lower === 'qcf' ? 'quarterCircleForward' : 'quarterCircleBack',
    }));
  }

  if (/^(T!|S!)$/i.test(part)) {
    return [{ id: stepId(index), notation: part, buttons: [], system: 'tornado' }];
  }

  if (/^W!$/i.test(part)) {
    return [{ id: stepId(index), notation: part, buttons: [], system: 'wallSplat' }];
  }

  if (/^Heat Burst$/i.test(part)) {
    return [{ id: stepId(index), notation: part, buttons: [], system: 'heatBurst' }];
  }

  if (/^Heat Smash$/i.test(part)) {
    return [{ id: stepId(index), notation: part, buttons: [], system: 'heatSmash' }];
  }

  if (/^Rage Art$/i.test(part)) {
    return [{ id: stepId(index), notation: part, buttons: [], system: 'rageArt' }];
  }

  if (/^(SSL|SS\+L|sidestep left)$/i.test(part)) {
    return [{ id: stepId(index), notation: part, direction: 'u', buttons: [], movement: 'sidestepLeft' }];
  }

  if (/^(SSR|SS\+R|sidestep right)$/i.test(part)) {
    return [{ id: stepId(index), notation: part, direction: 'd', buttons: [], movement: 'sidestepRight' }];
  }

  if (/^(dash|ff)$/i.test(part)) {
    return [
      { id: stepId(index), notation: 'f', direction: 'f', buttons: [], movement: 'dash' },
      { id: stepId(index + 1), notation: 'N', direction: 'N', buttons: [], movement: 'dash' },
      { id: stepId(index + 2), notation: 'f', direction: 'f', buttons: [], movement: 'dash' },
    ];
  }

  if (/^(running|fff|iWR)$/i.test(part)) {
    return [
      { id: stepId(index), notation: 'f', direction: 'f', buttons: [], movement: 'running' },
      { id: stepId(index + 1), notation: 'N', direction: 'N', buttons: [], movement: 'running' },
      { id: stepId(index + 2), notation: 'f', direction: 'f', buttons: [], movement: 'running' },
      { id: stepId(index + 3), notation: 'F', direction: 'f', buttons: [], hold: 'f', holds: ['f'], movement: 'running' },
    ];
  }

  if (stanceTokens.has(part)) {
    return [{ id: stepId(index), notation: part, buttons: [], stance: part, transitionToStance: part }];
  }

  const wsMatch = /^ws\s*(.+)$/i.exec(part);
  if (wsMatch) {
    const parsed = parseCompoundStep(wsMatch[1], index, options);
    return [{ ...parsed, notation: part, condition: 'whileStanding' }];
  }

  const fcMatch = /^FC\s+(.+)$/i.exec(part);
  if (fcMatch) {
    const parsed = parseCompoundStep(fcMatch[1], index, options);
    return [{ ...parsed, notation: part, condition: 'fullCrouch' }];
  }

  return [parseCompoundStep(part, index, options)];
}

export function parseCommand(notation: string, options: CommandParserOptions = {}): InputSequence {
  const parts = splitCommand(notation);
  const parsedSteps = parts.flatMap((part, index) => parsePart(part, index, options));
  const steps: InputStep[] = [];
  const explicitRunning = /^f\s*,\s*f\s*,\s*F$/.test(notation.trim());

  parsedSteps.forEach((step) => {
    const previous = steps.at(-1);
    const repeatedDirectionTap =
      previous?.direction === step.direction &&
      previous?.buttons.length === 0 &&
      step.buttons.length === 0 &&
      step.direction !== undefined &&
      step.direction !== 'N';

    if (repeatedDirectionTap) {
      steps.push({
        id: stepId(steps.length),
        notation: 'N',
        direction: 'N',
        buttons: [],
      });
    }

    steps.push(explicitRunning ? { ...step, movement: 'running' } : step);
  });

  return {
    notation,
    steps: steps.map((step, index) => ({ ...step, id: stepId(index) })),
  };
}
