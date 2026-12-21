import { ref } from 'vue';

const isOpen = ref(false);
const isCapturingBinding = ref(false);

/** Shared state for the global controls dialog. Game input pauses while a binding is being captured. */
export function useSettingsDialog() {
  return {
    isOpen,
    isCapturingBinding,
    open: () => {
      isOpen.value = true;
    },
    close: () => {
      isOpen.value = false;
    },
  };
}
