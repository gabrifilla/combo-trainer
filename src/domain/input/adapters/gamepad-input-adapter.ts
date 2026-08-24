import type { InputAdapter, InputAdapterEvent } from '@/domain/input/input-engine';
import {
  logicalToButton,
  logicalToDirection,
  sideAdjustedLogicalInput,
} from '@/domain/input/input-mapping';
import type { InputBindings, LogicalInput, PlayerSide } from '@/types/combo';

export interface GamepadInputAdapterOptions {
  getBindings: () => InputBindings;
  getPlayerSide: () => PlayerSide;
  isEnabled?: () => boolean;
  onConnectionChange?: (gamepad: Gamepad | null) => void;
}

const stickThreshold = 0.45;
const pollOrder: LogicalInput[] = ['up', 'down', 'back', 'forward', '1', '2', '3', '4'];

export class GamepadInputAdapter implements InputAdapter {
  readonly id = 'gamepad';
  readonly device = 'gamepad';
  private emit: ((event: InputAdapterEvent) => void) | null = null;
  private frame = 0;
  private activeGamepadIndex: number | null = null;
  private readonly previousInputs = new Set<LogicalInput>();

  constructor(private readonly options: GamepadInputAdapterOptions) {}

  start(emit: (event: InputAdapterEvent) => void): void {
    this.emit = emit;
    window.addEventListener('gamepadconnected', this.onGamepadConnected);
    window.addEventListener('gamepaddisconnected', this.onGamepadDisconnected);
    this.frame = window.requestAnimationFrame(this.poll);
  }

  stop(): void {
    window.removeEventListener('gamepadconnected', this.onGamepadConnected);
    window.removeEventListener('gamepaddisconnected', this.onGamepadDisconnected);
    window.cancelAnimationFrame(this.frame);
    this.emit = null;
    this.activeGamepadIndex = null;
    this.previousInputs.clear();
    this.options.onConnectionChange?.(null);
  }

  private selectGamepad(gamepad: Gamepad | null) {
    this.activeGamepadIndex = gamepad?.index ?? null;
    this.options.onConnectionChange?.(gamepad);
  }

  private findActiveGamepad() {
    const gamepads = navigator.getGamepads();
    if (this.activeGamepadIndex !== null) {
      const current = gamepads[this.activeGamepadIndex];
      if (current?.connected) return current;
    }

    return Array.from(gamepads).find((gamepad): gamepad is Gamepad => Boolean(gamepad?.connected)) ?? null;
  }

  private horizontalInput(value: number): LogicalInput | null {
    const side = this.options.getPlayerSide();
    if (value > stickThreshold) return side === 'P1' ? 'forward' : 'back';
    if (value < -stickThreshold) return side === 'P1' ? 'back' : 'forward';
    return null;
  }

  private readPressedInputs(gamepad: Gamepad): Set<LogicalInput> {
    const bindings = this.options.getBindings();
    const pressed = new Set<LogicalInput>();
    const horizontal = this.horizontalInput(gamepad.axes[0] ?? 0);
    const vertical = gamepad.axes[1] ?? 0;

    if (horizontal) pressed.add(horizontal);
    if (vertical > stickThreshold) pressed.add('down');
    if (vertical < -stickThreshold) pressed.add('up');

    for (const input of pollOrder) {
      const isPressed = bindings.gamepadButtons[input].some((buttonIndex) => {
        return gamepad.buttons[buttonIndex]?.pressed;
      });

      if (isPressed) {
        pressed.add(sideAdjustedLogicalInput(input, this.options.getPlayerSide()));
      }
    }

    return pressed;
  }

  private emitLogicalInput(input: LogicalInput, type: 'down' | 'up') {
    const direction = logicalToDirection(input);
    if (direction) {
      this.emit?.({
        type: type === 'down' ? 'directionDown' : 'directionUp',
        input: direction,
        device: 'gamepad',
      });
      return;
    }

    const button = logicalToButton(input);
    if (button) {
      this.emit?.({
        type: type === 'down' ? 'buttonDown' : 'buttonUp',
        input: button,
        device: 'gamepad',
      });
    }
  }

  private syncInputs(nextInputs: Set<LogicalInput>) {
    for (const input of pollOrder) {
      if (nextInputs.has(input) && !this.previousInputs.has(input)) {
        this.emitLogicalInput(input, 'down');
      }

      if (!nextInputs.has(input) && this.previousInputs.has(input)) {
        this.emitLogicalInput(input, 'up');
      }
    }

    this.previousInputs.clear();
    nextInputs.forEach((input) => this.previousInputs.add(input));
  }

  private readonly poll = () => {
    const gamepad = this.findActiveGamepad();

    if (!gamepad) {
      if (this.activeGamepadIndex !== null || this.previousInputs.size > 0) {
        this.previousInputs.clear();
        this.selectGamepad(null);
      }
      this.frame = window.requestAnimationFrame(this.poll);
      return;
    }

    this.selectGamepad(gamepad);

    if (this.options.isEnabled && !this.options.isEnabled()) {
      this.syncInputs(new Set());
      this.frame = window.requestAnimationFrame(this.poll);
      return;
    }

    this.syncInputs(this.readPressedInputs(gamepad));
    this.frame = window.requestAnimationFrame(this.poll);
  };

  private readonly onGamepadConnected = (event: GamepadEvent) => {
    this.selectGamepad(event.gamepad);
  };

  private readonly onGamepadDisconnected = (event: GamepadEvent) => {
    if (event.gamepad.index !== this.activeGamepadIndex) return;
    this.selectGamepad(null);
    this.previousInputs.clear();
  };
}
