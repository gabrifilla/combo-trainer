import type { AttackButton, Direction, TekkenButton } from '@/domain/training/types';
import type { LogicalInput, PlayerSide } from '@/types/combo';

export function sideAdjustedLogicalInput(input: LogicalInput, side: PlayerSide): LogicalInput {
  if (input === 'forward') return side === 'P1' ? 'forward' : 'back';
  if (input === 'back') return side === 'P1' ? 'back' : 'forward';
  return input;
}

export function logicalToDirection(input: LogicalInput): Direction | null {
  if (input === 'up') return 'u';
  if (input === 'down') return 'd';
  if (input === 'back') return 'b';
  if (input === 'forward') return 'f';
  return null;
}

export function logicalToButton(input: LogicalInput): TekkenButton | null {
  return input === '1' || input === '2' || input === '3' || input === '4' ? input : null;
}

export function isAttackButton(input: LogicalInput): input is AttackButton {
  return input === '1' || input === '2' || input === '3' || input === '4';
}
