import type { InputAdapter, InputAdapterEvent } from '@/domain/input/input-engine';
import {
  logicalToButton,
  logicalToDirection,
  sideAdjustedLogicalInput,
} from '@/domain/input/input-mapping';
import type { InputBindings, LogicalInput, PlayerSide } from '@/types/combo';

export interface KeyboardInputAdapterOptions {
  getBindings: () => InputBindings;
  getPlayerSide: () => PlayerSide;
  isEnabled?: () => boolean;
}

export class KeyboardInputAdapter implements InputAdapter {
  readonly id = 'keyboard';
  readonly device = 'keyboard';
  private emit: ((event: InputAdapterEvent) => void) | null = null;
  private readonly pressedCodes = new Set<string>();

  constructor(private readonly options: KeyboardInputAdapterOptions) {}

  start(emit: (event: InputAdapterEvent) => void): void {
    this.emit = emit;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  stop(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.emit = null;
    this.pressedCodes.clear();
  }

  private mapCode(code: string): LogicalInput | null {
    const bindings = this.options.getBindings();

    for (const [input, mappedCode] of Object.entries(bindings.keyboard) as Array<[LogicalInput, string]>) {
      if (mappedCode === code) {
        return sideAdjustedLogicalInput(input, this.options.getPlayerSide());
      }
    }

    return null;
  }

  private emitLogicalInput(input: LogicalInput, type: 'down' | 'up') {
    const direction = logicalToDirection(input);
    if (direction) {
      this.emit?.({
        type: type === 'down' ? 'directionDown' : 'directionUp',
        input: direction,
        device: 'keyboard',
      });
      return;
    }

    const button = logicalToButton(input);
    if (button) {
      this.emit?.({
        type: type === 'down' ? 'buttonDown' : 'buttonUp',
        input: button,
        device: 'keyboard',
      });
    }
  }

  private readonly onKeyDown = (event: KeyboardEvent) => {
    if (this.options.isEnabled && !this.options.isEnabled()) return;

    const input = this.mapCode(event.code);
    if (!input) return;

    event.preventDefault();
    if (event.repeat || this.pressedCodes.has(event.code)) return;

    this.pressedCodes.add(event.code);
    this.emitLogicalInput(input, 'down');
  };

  private readonly onKeyUp = (event: KeyboardEvent) => {
    const input = this.mapCode(event.code);
    if (!input) return;

    event.preventDefault();
    this.pressedCodes.delete(event.code);
    this.emitLogicalInput(input, 'up');
  };
}
