<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useSettingsDialog } from '@/composables/useSettingsDialog';
import {
  controlDisplayLayouts,
  dropDelayOptions,
  formatGamepadButton,
  formatKeyboardCode,
  inputCommands,
  segmentRepOptions,
  useInputSettingsStore,
} from '@/stores/inputSettingsStore';
import type { ControlDisplayLayout } from '@/domain/training/types';
import type { LogicalInput } from '@/types/combo';

const settings = useInputSettingsStore();
const { isOpen, isCapturingBinding, close } = useSettingsDialog();
const dialog = ref<HTMLDialogElement | null>(null);
const captureMode = ref<'keyboard' | 'gamepad' | null>(null);
const captureInput = ref<LogicalInput | null>(null);
let gamepadFrame = 0;
let baselineButtons = new Set<number>();

const inputLabels: Record<LogicalInput, string> = {
  up: 'Up',
  down: 'Down',
  back: 'Back',
  forward: 'Forward',
  1: 'Button 1 (left punch)',
  2: 'Button 2 (right punch)',
  3: 'Button 3 (left kick)',
  4: 'Button 4 (right kick)',
};

const layoutLabels: Record<ControlDisplayLayout, string> = {
  tekken: 'Tekken 1–4',
  xbox: 'Xbox',
  playstation: 'PlayStation',
  arcade: 'Arcade LP/RP',
  keyboard: 'Keyboard keys',
};

const captureLabel = computed(() => {
  if (!captureMode.value || !captureInput.value) return '';
  return `${inputLabels[captureInput.value]}: ${captureMode.value === 'keyboard' ? 'press a key' : 'press a pad button'}. Esc cancels.`;
});

watch(isOpen, (open) => {
  if (open && dialog.value && !dialog.value.open) dialog.value.showModal();
  if (!open && dialog.value?.open) dialog.value.close();
  if (!open) stopCapture();
});

function onDialogClose() {
  stopCapture();
  close();
}

function stopGamepadCapture() {
  if (gamepadFrame) window.cancelAnimationFrame(gamepadFrame);
  gamepadFrame = 0;
}

function stopCapture() {
  window.removeEventListener('keydown', onKeyboardCapture, true);
  stopGamepadCapture();
  captureMode.value = null;
  captureInput.value = null;
  baselineButtons = new Set();
  isCapturingBinding.value = false;
}

function pressedGamepadButtons() {
  const buttons = new Set<number>();
  for (const gamepad of navigator.getGamepads?.() ?? []) {
    if (!gamepad?.connected) continue;
    gamepad.buttons.forEach((button, index) => {
      if (button.pressed) buttons.add(index);
    });
  }
  return buttons;
}

function pollGamepadCapture() {
  if (captureMode.value !== 'gamepad' || !captureInput.value) return;
  const selected = Array.from(pressedGamepadButtons()).find((button) => !baselineButtons.has(button));
  if (selected !== undefined) {
    settings.setGamepadButtonBinding(captureInput.value, selected);
    stopCapture();
    return;
  }
  gamepadFrame = window.requestAnimationFrame(pollGamepadCapture);
}

function onKeyboardCapture(event: KeyboardEvent) {
  if (captureMode.value !== 'keyboard' || !captureInput.value) return;
  event.preventDefault();
  event.stopPropagation();
  if (event.code !== 'Escape') settings.setKeyboardBinding(captureInput.value, event.code);
  stopCapture();
}

function startCapture(mode: 'keyboard' | 'gamepad', input: LogicalInput) {
  stopCapture();
  captureMode.value = mode;
  captureInput.value = input;
  isCapturingBinding.value = true;
  if (mode === 'keyboard') {
    window.addEventListener('keydown', onKeyboardCapture, true);
  } else {
    baselineButtons = pressedGamepadButtons();
    gamepadFrame = window.requestAnimationFrame(pollGamepadCapture);
  }
}

function isCapturing(mode: 'keyboard' | 'gamepad', input: LogicalInput) {
  return captureMode.value === mode && captureInput.value === input;
}

onBeforeUnmount(stopCapture);
</script>

<template>
  <dialog ref="dialog" class="settings-dialog" aria-labelledby="settings-title" @close="onDialogClose">
    <header class="settings-head">
      <h2 id="settings-title">Controls and practice</h2>
      <button class="button ghost" type="button" @click="close">Done</button>
    </header>

    <section class="settings-group">
      <h3>Side</h3>
      <p class="hint">P2 flips forward and back, so notation stays relative to your character.</p>
      <div class="segmented" role="radiogroup" aria-label="Player side">
        <button
          v-for="side in ['P1', 'P2'] as const"
          :key="side"
          type="button"
          role="radio"
          :aria-checked="settings.playerSide === side"
          @click="settings.setPlayerSide(side)"
        >
          {{ side }}
        </button>
      </div>
    </section>

    <section class="settings-group">
      <h3>Button labels</h3>
      <div class="segmented wrap" role="radiogroup" aria-label="Button labels">
        <button
          v-for="layout in controlDisplayLayouts"
          :key="layout"
          type="button"
          role="radio"
          :aria-checked="settings.controlDisplayLayout === layout"
          @click="settings.setControlDisplayLayout(layout)"
        >
          {{ layoutLabels[layout] }}
        </button>
      </div>
    </section>

    <section class="settings-group">
      <h3>Clean reps to move on</h3>
      <p class="hint">How many times in a row a segment must land before Segments mode moves to the next one.</p>
      <div class="segmented" role="radiogroup" aria-label="Clean reps to move on">
        <button
          v-for="reps in segmentRepOptions"
          :key="reps"
          type="button"
          role="radio"
          :aria-checked="settings.practice.segmentReps === reps"
          @click="settings.setPracticePreferences({ segmentReps: reps })"
        >
          {{ reps }}
        </button>
      </div>
    </section>

    <section class="settings-group">
      <h3>Drop timing</h3>
      <p class="hint">How long a pause between inputs counts as a dropped combo.</p>
      <div class="segmented" role="radiogroup" aria-label="Drop timing">
        <button
          v-for="option in dropDelayOptions"
          :key="option.ms"
          type="button"
          role="radio"
          :aria-checked="settings.practice.dropDelayMs === option.ms"
          @click="settings.setPracticePreferences({ dropDelayMs: option.ms })"
        >
          {{ option.label }} <span class="muted">{{ option.ms }}ms</span>
        </button>
      </div>
    </section>

    <section class="settings-group">
      <div class="settings-group-head">
        <h3>Bindings</h3>
        <button class="button ghost small" type="button" @click="settings.resetBindings">Reset to defaults</button>
      </div>
      <table class="binding-table">
        <thead>
          <tr>
            <th scope="col">Input</th>
            <th scope="col">Keyboard</th>
            <th scope="col">Pad</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="input in inputCommands" :key="input">
            <th scope="row">{{ inputLabels[input] }}</th>
            <td>
              <button
                class="binding-button"
                :class="{ capturing: isCapturing('keyboard', input) }"
                type="button"
                @click="startCapture('keyboard', input)"
              >
                {{ isCapturing('keyboard', input) ? 'Press a key' : formatKeyboardCode(settings.bindings.keyboard[input]) || 'Unbound' }}
              </button>
            </td>
            <td>
              <button
                class="binding-button"
                :class="{ capturing: isCapturing('gamepad', input) }"
                type="button"
                @click="startCapture('gamepad', input)"
              >
                {{ isCapturing('gamepad', input) ? 'Press a button' : formatGamepadButton(settings.bindings.gamepadButtons[input]) }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
      <p class="hint" aria-live="polite">{{ captureLabel }}</p>
    </section>
  </dialog>
</template>
