<script setup lang="ts">
import { computed } from 'vue';
import type { Direction } from '@/domain/training/types';

const props = withDefaults(defineProps<{ direction: Direction; held?: boolean; active?: boolean }>(), {
  held: false,
  active: false,
});

const rotation: Record<Exclude<Direction, 'N'>, number> = {
  f: 0,
  df: 45,
  d: 90,
  db: 135,
  b: 180,
  ub: 225,
  u: 270,
  uf: 315,
};

const angle = computed(() => (props.direction === 'N' ? 0 : rotation[props.direction]));
const label = computed(() => {
  const names: Record<Direction, string> = {
    N: 'neutral',
    f: 'forward',
    b: 'back',
    u: 'up',
    d: 'down',
    uf: 'up-forward',
    ub: 'up-back',
    df: 'down-forward',
    db: 'down-back',
  };
  return `${props.held ? 'hold ' : ''}${names[props.direction]}`;
});
</script>

<template>
  <svg
    class="direction-glyph"
    :class="{ held, active, neutral: direction === 'N' }"
    viewBox="0 0 24 24"
    role="img"
    :aria-label="label"
  >
    <title>{{ label }}</title>
    <circle v-if="direction === 'N'" cx="12" cy="12" r="5.5" />
    <g v-else :transform="`rotate(${angle} 12 12)`">
      <path class="shaft" d="M4.5 12h11" />
      <path class="head" d="M13 6.5 19.5 12 13 17.5Z" />
    </g>
  </svg>
</template>
