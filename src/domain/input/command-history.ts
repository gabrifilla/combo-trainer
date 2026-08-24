import type { Direction, InputState, TekkenButton } from '@/domain/training/types';

export interface CommandHistoryEntry {
  id: string;
  direction: Direction;
  buttons: TekkenButton[];
  durationMs: number;
  durationFrames: number;
}

function sameState(left: InputState, right: InputState) {
  return left.direction === right.direction && left.buttons.join('+') === right.buttons.join('+');
}

export function buildCommandHistory(states: InputState[], fps = 60): CommandHistoryEntry[] {
  if (states.length === 0) return [];

  const entries: CommandHistoryEntry[] = [];
  let startState = states[0];

  for (let index = 1; index <= states.length; index += 1) {
    const state = states[index];
    if (state && sameState(startState, state)) continue;

    const endState = states[index - 1];
    const durationMs = Math.max(endState.timestamp - startState.timestamp, 0);
    entries.push({
      id: `${startState.timestamp}-${entries.length}`,
      direction: startState.direction,
      buttons: startState.buttons,
      durationMs,
      durationFrames: Math.max(Math.round((durationMs / 1000) * fps), 1),
    });

    if (state) startState = state;
  }

  return entries;
}

export function formatCommandState(entry: Pick<CommandHistoryEntry, 'direction' | 'buttons'>) {
  const parts: string[] = entry.direction === 'N' ? [] : [entry.direction];
  parts.push(...entry.buttons);
  return parts.length > 0 ? parts.join('+') : 'N';
}
