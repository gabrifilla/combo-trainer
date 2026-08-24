import { InputBuffer } from '@/domain/input/input-buffer';
import type { Direction, InputDeviceType, InputEvent, InputEventType, TekkenButton } from '@/domain/training/types';

export interface InputAdapterEvent {
  timestamp?: number;
  frame?: number;
  type: InputEventType;
  input: Direction | TekkenButton;
  device?: InputDeviceType;
}

export interface InputAdapter {
  id: string;
  device: InputDeviceType;
  start(emit: (event: InputAdapterEvent) => void): void;
  stop(): void;
}

export interface InputEngineOptions {
  onState?: (state: ReturnType<InputBuffer['push']>) => void;
}

export class InputEngine {
  readonly buffer: InputBuffer;
  private readonly adapters: InputAdapter[];
  private running = false;

  constructor(adapters: InputAdapter[] = [], buffer = new InputBuffer(), private readonly options: InputEngineOptions = {}) {
    this.adapters = adapters;
    this.buffer = buffer;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.adapters.forEach((adapter) => {
      adapter.start((event) => this.record(event));
    });
  }

  stop() {
    if (!this.running) return;
    this.running = false;
    this.adapters.forEach((adapter) => adapter.stop());
  }

  record(event: InputAdapterEvent) {
    const inputEvent: InputEvent = {
      ...event,
      timestamp: event.timestamp ?? performance.now(),
    };

    const state = this.buffer.push(inputEvent);
    this.options.onState?.(state);
    return state;
  }
}
