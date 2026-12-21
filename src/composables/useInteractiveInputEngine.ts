import { computed, onBeforeUnmount, onMounted, ref, toValue, type MaybeRefOrGetter } from 'vue';
import { GamepadInputAdapter } from '@/domain/input/adapters/gamepad-input-adapter';
import { KeyboardInputAdapter } from '@/domain/input/adapters/keyboard-input-adapter';
import { buildCommandHistory } from '@/domain/input/command-history';
import { InputEngine } from '@/domain/input/input-engine';
import { useInputSettingsStore } from '@/stores/inputSettingsStore';
import type { InputState } from '@/domain/training/types';

export interface InteractiveInputOptions {
  enabled?: MaybeRefOrGetter<boolean>;
  onInput?: () => void;
}

export function useInteractiveInputEngine(options: InteractiveInputOptions = {}) {
  const inputSettings = useInputSettingsStore();
  const states = ref<InputState[]>([]);
  // History survives attempt resets so the player can see what they pressed after a drop.
  const historyStates = ref<InputState[]>([]);
  const currentState = ref<InputState>({
    timestamp: 0,
    direction: 'N',
    buttons: [],
    previousDirection: 'N',
  });
  const gamepadName = ref('');
  const isGamepadConnected = ref(false);

  const inputEnabled = () => (options.enabled === undefined ? true : toValue(options.enabled));
  const engine = new InputEngine(
    [
      new KeyboardInputAdapter({
        getBindings: () => inputSettings.bindings,
        getPlayerSide: () => inputSettings.playerSide,
        isEnabled: inputEnabled,
      }),
      new GamepadInputAdapter({
        getBindings: () => inputSettings.bindings,
        getPlayerSide: () => inputSettings.playerSide,
        isEnabled: inputEnabled,
        onConnectionChange: (gamepad) => {
          isGamepadConnected.value = Boolean(gamepad);
          gamepadName.value = gamepad?.id ?? '';
        },
      }),
    ],
    undefined,
    {
      onState: (state) => {
        currentState.value = state;
        states.value = [...states.value, state];
        historyStates.value = [...historyStates.value.slice(-199), state];
        options.onInput?.();
      },
    },
  );

  const commandHistory = computed(() => buildCommandHistory(historyStates.value).slice(-12).reverse());

  function clear() {
    engine.buffer.clear();
    states.value = [];
    currentState.value = {
      timestamp: 0,
      direction: 'N',
      buttons: [],
      previousDirection: 'N',
    };
  }

  onMounted(() => {
    engine.start();
  });

  onBeforeUnmount(() => {
    engine.stop();
  });

  return {
    buffer: engine.buffer,
    states,
    currentState,
    commandHistory,
    clear,
    isGamepadConnected,
    gamepadName,
  };
}
