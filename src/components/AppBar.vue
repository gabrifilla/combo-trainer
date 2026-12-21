<script setup lang="ts">
import { useSettingsDialog } from '@/composables/useSettingsDialog';

defineProps<{ backTo?: { name: string; params?: Record<string, string> }; backLabel?: string }>();

const { open } = useSettingsDialog();
</script>

<template>
  <header class="app-bar">
    <div class="app-bar-lead">
      <RouterLink v-if="backTo" class="back-link" :to="backTo">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6" /></svg>
        {{ backLabel ?? 'Back' }}
      </RouterLink>
      <RouterLink v-else class="wordmark" to="/">Combo Trainer</RouterLink>
    </div>
    <div class="app-bar-center"><slot /></div>
    <button class="button ghost" type="button" @click="open">
      <svg viewBox="0 0 24 24" aria-hidden="true" class="icon">
        <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
        <circle cx="16" cy="7" r="2" />
        <circle cx="10" cy="17" r="2" />
      </svg>
      Controls
    </button>
  </header>
</template>
