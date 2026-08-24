import type { Direction, InputEvent, InputState, TekkenButton } from '@/domain/training/types';

const verticalDirections = new Set<Direction>(['u', 'd']);
const horizontalDirections = new Set<Direction>(['b', 'f']);

function deriveDirection(pressedDirections: Set<Direction>): Direction {
  const vertical = Array.from(pressedDirections).find((direction) => verticalDirections.has(direction));
  const horizontal = Array.from(pressedDirections).find((direction) => horizontalDirections.has(direction));

  if (vertical && horizontal) return `${vertical}${horizontal}` as Direction;
  return vertical ?? horizontal ?? 'N';
}

function sortedButtons(buttons: Set<TekkenButton>): TekkenButton[] {
  return ['1', '2', '3', '4'].filter((button): button is TekkenButton => buttons.has(button as TekkenButton));
}

export class InputBuffer {
  private readonly events: InputEvent[] = [];
  private readonly states: InputState[] = [];
  private readonly pressedDirections = new Set<Direction>();
  private readonly pressedButtons = new Set<TekkenButton>();
  private readonly buttonPressedAt = new Map<TekkenButton, number>();
  private previousDirection: Direction = 'N';
  private currentDirection: Direction = 'N';
  private directionChangedAt = 0;

  push(event: InputEvent): InputState {
    this.events.push(event);

    if (event.type === 'directionDown' && event.input !== 'N') {
      this.addDirection(event.input as Direction);
    }

    if (event.type === 'directionUp') {
      this.removeDirection(event.input as Direction);
    }

    if (event.type === 'buttonDown') {
      this.pressedButtons.add(event.input as TekkenButton);
      this.buttonPressedAt.set(event.input as TekkenButton, event.timestamp);
    }

    if (event.type === 'buttonUp') {
      this.pressedButtons.delete(event.input as TekkenButton);
      this.buttonPressedAt.delete(event.input as TekkenButton);
    }

    const direction = deriveDirection(this.pressedDirections);
    if (direction !== this.currentDirection) {
      this.previousDirection = this.currentDirection;
      this.currentDirection = direction;
      this.directionChangedAt = event.timestamp;
    }

    const state: InputState = {
      timestamp: event.timestamp,
      frame: event.frame,
      direction,
      buttons: sortedButtons(this.pressedButtons),
      previousDirection: this.previousDirection,
      directionChangedAt: this.directionChangedAt,
      buttonPressedAt: Object.fromEntries(this.buttonPressedAt) as Partial<Record<TekkenButton, number>>,
    };

    this.states.push(state);
    return state;
  }

  private addDirection(direction: Direction) {
    if (direction === 'N') return;

    if (direction.includes('u')) this.pressedDirections.add('u');
    if (direction.includes('d')) this.pressedDirections.add('d');
    if (direction.includes('b')) this.pressedDirections.add('b');
    if (direction.includes('f')) this.pressedDirections.add('f');
  }

  private removeDirection(direction: Direction) {
    if (direction === 'N') return;

    if (direction.includes('u')) this.pressedDirections.delete('u');
    if (direction.includes('d')) this.pressedDirections.delete('d');
    if (direction.includes('b')) this.pressedDirections.delete('b');
    if (direction.includes('f')) this.pressedDirections.delete('f');
  }

  clear() {
    this.events.length = 0;
    this.states.length = 0;
    this.pressedDirections.clear();
    this.pressedButtons.clear();
    this.buttonPressedAt.clear();
    this.previousDirection = 'N';
    this.currentDirection = 'N';
    this.directionChangedAt = 0;
  }

  getEvents(): InputEvent[] {
    return [...this.events];
  }

  getStates(): InputState[] {
    return [...this.states];
  }

  getCurrentState(): InputState {
    return (
      this.states.at(-1) ?? {
        timestamp: 0,
        direction: 'N',
        buttons: [],
        previousDirection: 'N',
        directionChangedAt: 0,
        buttonPressedAt: {},
      }
    );
  }
}
