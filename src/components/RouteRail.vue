<script setup lang="ts">
import InputGlyphs from '@/components/glyphs/InputGlyphs.vue';
import type { ComboStep } from '@/domain/training/types';

export type RouteStepState = 'idle' | 'done' | 'target' | 'landed' | 'next' | 'dropped';

defineProps<{
  steps: ComboStep[];
  states: RouteStepState[];
  drops: Record<string, number>;
}>();

const emit = defineEmits<{ select: [index: number] }>();

const stateLabel: Record<RouteStepState, string> = {
  idle: '',
  done: 'cleared',
  target: 'in target',
  landed: 'landed',
  next: 'next input',
  dropped: 'dropped here',
};
</script>

<template>
  <ol class="route-rail" aria-label="Combo route">
    <li v-for="(step, index) in steps" :key="step.id">
      <button
        type="button"
        class="route-step"
        :class="`is-${states[index]}`"
        :aria-current="states[index] === 'next' ? 'step' : undefined"
        @click="emit('select', index)"
      >
        <span class="route-step-head">
          <span class="route-index">{{ index + 1 }}</span>
          <span class="route-role">{{ step.role }}</span>
          <span v-if="drops[step.id]" class="route-drops" :title="`${drops[step.id]} drops recorded on this step`">
            {{ drops[step.id] }} drop{{ drops[step.id] === 1 ? '' : 's' }}
          </span>
        </span>
        <InputGlyphs :steps="step.input.steps" size="sm" />
        <span class="route-command">{{ step.command }}</span>
        <span class="visually-hidden">{{ stateLabel[states[index]] }}</span>
      </button>
    </li>
  </ol>
</template>
