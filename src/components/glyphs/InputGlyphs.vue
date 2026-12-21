<script setup lang="ts">
import ButtonPad from '@/components/glyphs/ButtonPad.vue';
import DirectionGlyph from '@/components/glyphs/DirectionGlyph.vue';
import { displayButton } from '@/domain/input/control-display';
import type { Direction, InputStep } from '@/domain/training/types';
import { useInputSettingsStore } from '@/stores/inputSettingsStore';

withDefaults(defineProps<{ steps: InputStep[]; size?: 'sm' | 'md' | 'lg' | 'xl'; landed?: number }>(), {
  size: 'md',
  landed: 0,
});

const settings = useInputSettingsStore();

function isDirection(value: string): value is Direction {
  return ['u', 'd', 'b', 'f', 'ub', 'uf', 'db', 'df', 'N'].includes(value);
}

function heldDirection(step: InputStep): Direction | undefined {
  const holds = step.holds ?? (step.hold ? [step.hold] : []);
  return holds.find((hold): hold is Direction => isDirection(hold) && hold !== step.direction);
}

function isHeld(step: InputStep) {
  const holds = step.holds ?? (step.hold ? [step.hold] : []);
  return step.direction !== undefined && holds.includes(step.direction);
}

function heldButtons(step: InputStep) {
  const holds = step.holds ?? (step.hold ? [step.hold] : []);
  return holds.filter((hold) => !isDirection(hold));
}
</script>

<template>
  <span class="input-glyphs" :class="`size-${size}`">
    <span
      v-for="(step, index) in steps"
      :key="step.id"
      class="input-glyph"
      :class="{ landed: index < landed }"
    >
      <span v-if="step.condition === 'whileStanding'" class="glyph-tag">WS</span>
      <span v-else-if="step.condition === 'fullCrouch'" class="glyph-tag">FC</span>
      <span v-if="step.movement === 'sidestepLeft' || step.movement === 'sidestepRight'" class="glyph-tag">
        {{ step.movement === 'sidestepLeft' ? 'SSL' : 'SSR' }}
      </span>
      <DirectionGlyph v-else-if="step.direction" :direction="step.direction" :held="isHeld(step)" />
      <template v-if="step.buttons.length">
        <ButtonPad v-if="settings.controlDisplayLayout === 'tekken'" :buttons="step.buttons" />
        <span v-else class="button-labels">
          <span v-for="button in step.buttons" :key="button" class="button-label">
            {{ displayButton(button, settings.controlDisplayLayout, settings.bindings) }}
          </span>
        </span>
      </template>
      <template v-if="heldDirection(step) || heldButtons(step).length">
        <span class="glyph-hold">hold</span>
        <DirectionGlyph v-if="heldDirection(step)" :direction="heldDirection(step)!" held />
        <ButtonPad v-if="heldButtons(step).length" :buttons="heldButtons(step) as any" />
      </template>
    </span>
  </span>
</template>
