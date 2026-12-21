<script setup lang="ts">
import { computed } from 'vue';
import type { TekkenButton } from '@/domain/training/types';

const props = withDefaults(defineProps<{ buttons: readonly TekkenButton[]; live?: boolean }>(), { live: false });

// Arcade layout: 1 2 on the top row (punches), 3 4 below (kicks).
const positions: Array<{ button: TekkenButton; cx: number; cy: number }> = [
  { button: '1', cx: 7, cy: 7 },
  { button: '2', cx: 17, cy: 7 },
  { button: '3', cx: 7, cy: 17 },
  { button: '4', cx: 17, cy: 17 },
];

const label = computed(() => (props.buttons.length ? props.buttons.join('+') : 'no buttons'));
</script>

<template>
  <svg class="button-pad" :class="{ live }" viewBox="0 0 24 24" role="img" :aria-label="label">
    <title>{{ label }}</title>
    <circle
      v-for="position in positions"
      :key="position.button"
      :cx="position.cx"
      :cy="position.cy"
      r="4.2"
      :class="{ on: buttons.includes(position.button) }"
    />
  </svg>
</template>
