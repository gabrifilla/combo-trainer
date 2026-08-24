<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useInteractiveInputEngine } from '@/composables/useInteractiveInputEngine';
import { getTrainingExerciseById } from '@/data/training-exercises';
import { displayCommandParts } from '@/domain/input/control-display';
import type { CachedFrameDataMove } from '@/domain/frame-data/types';
import { TrainingEngine, type TrainingSnapshot } from '@/domain/training/training-engine';
import { useInputSettingsStore } from '@/stores/inputSettingsStore';
import { getCachedMoves } from '@/services/local-frame-data.service';
import type { ComboStep, TrainingMode } from '@/domain/training/types';

const props = defineProps<{ exerciseId: string }>();
const router = useRouter();
const inputSettings = useInputSettingsStore();
const exercise = computed(() => getTrainingExerciseById(props.exerciseId));
const trainingEngine = ref<TrainingEngine | null>(exercise.value ? new TrainingEngine(exercise.value) : null);
const snapshot = ref<TrainingSnapshot | null>(trainingEngine.value?.getSnapshot() ?? null);
const isAdvancing = ref(false);
const cachedMoves = ref<CachedFrameDataMove[]>([]);

watch(exercise, (nextExercise) => {
  trainingEngine.value = nextExercise ? new TrainingEngine(nextExercise) : null;
  snapshot.value = trainingEngine.value?.getSnapshot() ?? null;
  cachedMoves.value = [];

  if (nextExercise) {
    void getCachedMoves(nextExercise.characterId).then((moves) => {
      cachedMoves.value = moves;
    });
  }
}, { immediate: true });

const input = useInteractiveInputEngine({
  onInput: evaluateInput,
});

const currentStep = computed(() => snapshot.value?.currentStep);
const currentSegment = computed(() => snapshot.value?.currentSegment);
const mode = computed(() => snapshot.value?.mode ?? 'learn');
const feedback = computed(() => snapshot.value?.feedback ?? 'Select an exercise.');
const validation = computed(() => snapshot.value?.validation ?? null);
const report = computed(() => snapshot.value?.report ?? null);
const targetSteps = computed(() => snapshot.value?.targetSteps ?? []);
const completedCount = computed(() => snapshot.value?.completedStepIds.size ?? 0);
const stepPosition = computed(() => {
  if (!exercise.value || !snapshot.value) return '0/0';
  return `${snapshot.value.currentStepIndex + 1}/${exercise.value.steps.length}`;
});
const activeInputDiagnostic = computed(() =>
  validation.value?.steps.flatMap((step) => step.input?.steps ?? []).find((step) => step.diagnostic)?.diagnostic ?? null,
);
const activePreconditionDiagnostic = computed(() => validation.value?.preconditionDiagnostics.at(0) ?? null);
const currentFrameData = computed(() => {
  if (!currentStep.value) return null;
  return cachedMoves.value.find((move) => move.command === currentStep.value?.command) ?? currentStep.value.frameData ?? null;
});

function syncSnapshot() {
  snapshot.value = trainingEngine.value?.getSnapshot() ?? null;
}

function evaluateInput() {
  if (!trainingEngine.value || isAdvancing.value) return;

  const evaluation = trainingEngine.value.evaluate(input.buffer.getStates());
  snapshot.value = evaluation.snapshot;

  if (!evaluation.matched) return;

  if (evaluation.shouldClearInput) {
    input.clear();
  }

  if (evaluation.shouldAdvance) {
    isAdvancing.value = true;
    window.setTimeout(() => {
      trainingEngine.value?.next();
      syncSnapshot();
      isAdvancing.value = false;
    }, 260);
  }
}

function stepStatus(index: number) {
  const step = exercise.value?.steps[index];
  if (step && snapshot.value?.completedStepIds.has(step.id)) return 'done';
  if (index === snapshot.value?.currentStepIndex) return 'active';
  if (step && targetSteps.value.some((targetStep) => targetStep.id === step.id)) return 'target';
  return 'pending';
}

function setMode(nextMode: TrainingMode) {
  trainingEngine.value?.setMode(nextMode);
  syncSnapshot();
  input.clear();
}

function selectStep(index: number) {
  trainingEngine.value?.selectStep(index);
  syncSnapshot();
  input.clear();
}

function nextStep() {
  trainingEngine.value?.next();
  syncSnapshot();
  input.clear();
}

function previousStep() {
  trainingEngine.value?.previous();
  syncSnapshot();
  input.clear();
}

function formatParsedInput(step: ComboStep) {
  return step.input.steps.map((inputStep) => inputStep.notation).join(' -> ');
}

function formatInputStepDisplay(step: ComboStep['input']['steps'][number]) {
  return displayCommandParts(step.direction, step.buttons, inputSettings.controlDisplayLayout, inputSettings.bindings);
}

function formatCurrentInput() {
  return displayCommandParts(
    input.currentState.value.direction,
    input.currentState.value.buttons,
    inputSettings.controlDisplayLayout,
    inputSettings.bindings,
  );
}

function formatContextStance() {
  return snapshot.value?.executionContext.stance ?? 'Standing';
}

function formatContextPosture() {
  const posture = snapshot.value?.executionContext.posture ?? 'standing';
  return posture === 'whileStanding' ? 'While Standing' : posture;
}

function backToSteve() {
  router.push({ name: 'combos', params: { character: 'Steve' } });
}

const currentInputLabel = computed(formatCurrentInput);
</script>

<template>
  <main v-if="exercise" class="interactive-layout">
    <header class="trainer-topbar">
      <button class="ghost-button" type="button" @click="backToSteve">Back</button>
      <section class="trainer-title">
        <p class="eyebrow">{{ exercise.characterId }} / {{ exercise.kind }}</p>
        <h1>{{ exercise.title }}</h1>
        <div class="trainer-meta">
          <span>{{ exercise.difficulty }}</span>
          <span>{{ completedCount }} complete</span>
          <span>Step {{ stepPosition }}</span>
        </div>
      </section>
      <div class="mode-tabs" aria-label="Training mode">
        <button type="button" :class="{ active: mode === 'learn' }" @click="setMode('learn')">Learn</button>
        <button type="button" :class="{ active: mode === 'practice' }" @click="setMode('practice')">Practice</button>
        <button type="button" :class="{ active: mode === 'challenge' }" @click="setMode('challenge')">Challenge</button>
      </div>
    </header>

    <section class="exercise-shell">
      <aside class="step-flow" aria-label="Combo steps">
        <div class="rail-header">
          <span class="panel-label">Route</span>
          <strong>{{ exercise.steps.length }} steps</strong>
        </div>
        <button
          v-for="(step, index) in exercise.steps"
          :key="step.id"
          class="step-card"
          :class="`status-${stepStatus(index)}`"
          type="button"
          @click="selectStep(index)"
        >
          <span class="step-index">{{ stepStatus(index) === 'done' ? 'OK' : index + 1 }}</span>
          <span class="step-copy">
            <strong>{{ step.command }}</strong>
            <small>{{ step.role }} - {{ step.name }}</small>
          </span>
        </button>
      </aside>

      <section v-if="currentStep" class="step-detail" aria-label="Current step">
        <section class="command-hero">
          <div class="detail-header">
            <span class="panel-label">{{ mode }}</span>
            <strong>{{ currentStep.command }}</strong>
            <p>{{ currentStep.name }}</p>
          </div>

          <section class="feedback-panel" :class="{ success: validation?.matched }">
            <span class="panel-label">Feedback</span>
            <strong>{{ feedback }}</strong>
            <div v-if="activePreconditionDiagnostic" class="diagnostic-grid">
              <span>State needed</span>
              <code>{{ activePreconditionDiagnostic.expected }}</code>
              <span>State now</span>
              <code>{{ activePreconditionDiagnostic.received }}</code>
            </div>
            <div v-else-if="activeInputDiagnostic" class="diagnostic-grid">
              <span>Expected</span>
              <code>{{ activeInputDiagnostic.expected }}</code>
              <span>Received</span>
              <code>{{ activeInputDiagnostic.received }}</code>
            </div>
            <small v-if="!validation?.matched && validation?.errors.length">
              Target: {{ targetSteps.map((step) => step.command).join(' -> ') }}
            </small>
          </section>
        </section>

        <div v-if="currentSegment" class="segment-strip">
          <span class="panel-label">Practice segment</span>
          <strong>{{ currentSegment.title }}</strong>
        </div>

        <section v-if="targetSteps.length > 1" class="target-panel">
          <span class="panel-label">{{ mode === 'challenge' ? 'Challenge route' : 'Segment route' }}</span>
          <div class="target-list">
            <span v-for="step in targetSteps" :key="step.id">{{ step.command }}</span>
          </div>
        </section>

        <div class="stance-flow">
          <span>{{ currentStep.stanceBefore ?? 'STANDING' }}</span>
          <span>-></span>
          <span>{{ currentStep.stanceAfter ?? currentStep.stanceBefore ?? 'STANDING' }}</span>
        </div>

        <section class="context-panel">
          <span class="panel-label">Current character state</span>
          <div class="context-grid">
            <div>
              <span>Stance</span>
              <strong>{{ formatContextStance() }}</strong>
            </div>
            <div>
              <span>Posture</span>
              <strong>{{ formatContextPosture() }}</strong>
            </div>
          </div>
        </section>

        <section class="parsed-command">
          <span class="panel-label">Input sequence</span>
          <strong>{{ formatParsedInput(currentStep) }}</strong>
          <div class="input-steps">
            <div v-for="inputStep in currentStep.input.steps" :key="inputStep.id">
              <span>{{ inputStep.notation }}</span>
              <small>
                {{ formatInputStepDisplay(inputStep) }}
                <template v-if="inputStep.hold"> - hold {{ inputStep.hold }}</template>
                <template v-if="inputStep.stance"> - {{ inputStep.stance }}</template>
                <template v-if="inputStep.condition"> - {{ inputStep.condition }}</template>
              </small>
            </div>
          </div>
        </section>

        <p class="step-explanation">{{ currentStep.explanation }}</p>

        <section v-if="currentFrameData" class="frame-data-panel">
          <div class="frame-data-header">
            <span class="panel-label">Frame data</span>
            <a :href="currentFrameData.source" target="_blank" rel="noreferrer">TekkenDocs</a>
          </div>
          <div class="frame-data-grid">
            <div>
              <span>Hit level</span>
              <strong>{{ currentFrameData.hitLevel || '-' }}</strong>
            </div>
            <div>
              <span>Damage</span>
              <strong>{{ currentFrameData.damage || '-' }}</strong>
            </div>
            <div>
              <span>Startup</span>
              <strong>{{ currentFrameData.startup || '-' }}</strong>
            </div>
            <div>
              <span>Block</span>
              <strong>{{ currentFrameData.block || '-' }}</strong>
            </div>
            <div>
              <span>Hit</span>
              <strong>{{ currentFrameData.hit || '-' }}</strong>
            </div>
            <div>
              <span>CH</span>
              <strong>{{ currentFrameData.counterHit || '-' }}</strong>
            </div>
          </div>
          <p v-if="currentFrameData.notes" class="frame-data-notes">{{ currentFrameData.notes }}</p>
        </section>

        <section v-if="report" class="report-panel">
          <span class="panel-label">Report</span>
          <strong>{{ report.score }}%</strong>
          <div class="report-list">
            <div v-for="item in report.items" :key="item.stepId">
              <span>{{ item.matched ? 'OK' : 'MISS' }}</span>
              <small>
                {{ item.command }}
                <template v-if="item.diagnostics.length">
                  - expected {{ item.diagnostics[0].expected }}, received {{ item.diagnostics[0].received }}
                </template>
              </small>
            </div>
          </div>
        </section>

        <div class="tag-row">
          <span v-for="tag in currentStep.tags" :key="tag">{{ tag }}</span>
        </div>

        <footer class="step-actions">
          <button class="ghost-button" type="button" @click="previousStep">Previous</button>
          <button class="primary-button" type="button" @click="nextStep">Next</button>
        </footer>
      </section>

      <aside class="command-history-panel" aria-label="Command history">
        <section class="current-input-panel">
          <span class="panel-label">Current input</span>
          <strong>{{ currentInputLabel }}</strong>
          <small>{{ input.isGamepadConnected.value ? input.gamepadName.value || 'Gamepad connected' : 'Keyboard active' }}</small>
        </section>

        <section>
          <span class="panel-label">Command history</span>
          <div class="history-list">
            <div v-for="entry in input.commandHistory.value" :key="entry.id">
              <span>{{ displayCommandParts(entry.direction, entry.buttons, inputSettings.controlDisplayLayout, inputSettings.bindings) }}</span>
              <small>{{ entry.durationFrames }}f</small>
            </div>
          </div>
        </section>
      </aside>
    </section>
  </main>
</template>
