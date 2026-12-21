export type DirectionInput = 'forward' | 'back' | 'up' | 'down';
export type AttackInput = '1' | '2' | '3' | '4';
export type LogicalInput = DirectionInput | AttackInput;
export type InputBindings = {
  keyboard: Record<LogicalInput, string>;
  gamepadButtons: Record<LogicalInput, number[]>;
};
export type PlayerSide = 'P1' | 'P2';
export interface Fighter {
  id: string;
  name: string;
  archetype: string;
  accent: string;
}
