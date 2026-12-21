<script setup lang="ts">
import ButtonPad from '@/components/glyphs/ButtonPad.vue';
import DirectionGlyph from '@/components/glyphs/DirectionGlyph.vue';
import type { CommandHistoryEntry } from '@/domain/input/command-history';
import { displayCommandParts } from '@/domain/input/control-display';
import type { Direction, InputState } from '@/domain/training/types';
import { useInputSettingsStore } from '@/stores/inputSettingsStore';

defineProps<{
  state: InputState;
  history: CommandHistoryEntry[];
  deviceLabel: string;
}>();

const settings = useInputSettingsStore();
const grid: Direction[] = ['ub', 'u', 'uf', 'b', 'N', 'f', 'db', 'd', 'df'];
</script>

<template>
  <section class="panel live-input" aria-label="Live input">
    <header class="panel-head">
      <h2>Your input</h2>
      <span class="device">{{ deviceLabel }}</span>
    </header>
    <div class="live-pad">
      <div class="direction-grid" aria-hidden="true">
        <span v-for="cell in grid" :key="cell" :class="{ on: state.direction === cell }">
          <DirectionGlyph :direction="cell" :active="state.direction === cell" />
        </span>
      </div>
      <ButtonPad :buttons="state.buttons" live />
    </div>
    <p class="live-readout" aria-live="off">
      {{ displayCommandParts(state.direction, state.buttons, settings.controlDisplayLayout, settings.bindings) }}
    </p>
    <h3 class="subhead">History</h3>
    <ol v-if="history.length" class="history-list">
      <li v-for="entry in history" :key="entry.id">
        <span>{{ displayCommandParts(entry.direction, entry.buttons, settings.controlDisplayLayout, settings.bindings) }}</span>
        <span class="frames">{{ entry.durationFrames }}f</span>
      </li>
    </ol>
    <p v-else class="empty-hint">Inputs show here with how many frames you held each one.</p>
  </section>
</template>
