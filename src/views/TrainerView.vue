<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import AppBar from '@/components/AppBar.vue';
import InputGlyphs from '@/components/glyphs/InputGlyphs.vue';
import LiveInput from '@/components/LiveInput.vue';
import RouteRail, { type RouteStepState } from '@/components/RouteRail.vue';
import { useInteractiveInputEngine } from '@/composables/useInteractiveInputEngine';
import { useSettingsDialog } from '@/composables/useSettingsDialog';
import { getExercise } from '@/data/catalog';
import { getFighter } from '@/data/fighters';
import type { CachedFrameDataMove } from '@/domain/frame-data/types';
import { TrainingEngine, type AttemptOutcome, type TrainingSnapshot } from '@/domain/training/training-engine';
import type { TrainingMode } from '@/domain/training/types';
import { getCachedMoves } from '@/services/local-frame-data.service';
import { useInputSettingsStore } from '@/stores/inputSettingsStore';
import { usePracticeStatsStore } from '@/stores/practiceStatsStore';

const props = defineProps<{ exerciseId: string }>();
const settings = useInputSettingsStore();
const stats = usePracticeStatsStore();
const settingsDialog = useSettingsDialog();

const exercise = computed(() => getExercise(props.exerciseId));
const fighter = computed(() => (exercise.value ? getFighter(exercise.value.characterId) : undefined));
const engine = shallowRef<TrainingEngine | null>(null);
const snapshot = shallowRef<TrainingSnapshot | null>(null);
const cachedMoves = ref<CachedFrameDataMove[]>([]);
const isResolving = ref(false);
let dropTimer = 0;
let resolveTimer = 0;

const modes: Array<{ id: TrainingMode; label: string; hint: string }> = [
  { id: 'learn', label: 'Steps', hint: 'One move at a time' },
  { id: 'practice', label: 'Segments', hint: 'Short chunks, in a row' },
  { id: 'challenge', label: 'Full combo', hint: 'The whole route' },
];

watch(
  exercise,
  (next) => {
    clearTimers();
    engine.value = next ? new TrainingEngine(next, { practice: settings.practice.segmentReps }) : null;
    snapshot.value = engine.value?.getSnapshot() ?? null;
    cachedMoves.value = [];
    if (next) {
      void getCachedMoves(next.characterId).then((moves) => {
        cachedMoves.value = moves;
      });
    }
  },
  { immediate: true },
);

watch(
  () => settings.practice.segmentReps,
  (reps) => {
    engine.value?.setRepsToAdvance({ practice: reps });
    sync();
  },
);

const input = useInteractiveInputEngine({
  enabled: () => !settingsDialog.isCapturingBinding.value && !settingsDialog.isOpen.value,
  onInput: onInput,
});

const mode = computed(() => snapshot.value?.mode ?? 'learn');
const phase = computed(() => snapshot.value?.phase ?? 'ready');
const targetSteps = computed(() => snapshot.value?.targetSteps ?? []);
const nextStep = computed(() => {
  if (!snapshot.value) return undefined;
  if (phase.value === 'drop' && snapshot.value.lastDrop) {
    return exercise.value?.steps.find((step) => step.id === snapshot.value?.lastDrop?.stepId);
  }
  return targetSteps.value[Math.min(snapshot.value.progress, targetSteps.value.length - 1)];
});
const focusStep = computed(() => (mode.value === 'learn' ? snapshot.value?.currentStep : nextStep.value));
const targetStats = computed(() =>
  exercise.value && snapshot.value ? stats.target(exercise.value.id, snapshot.value.targetKey) : { attempts: 0, clears: 0, bestStreak: 0 },
);
const drops = computed(() => (exercise.value ? (stats.forExercise(exercise.value.id)?.drops ?? {}) : {}));
const successRate = computed(() =>
  targetStats.value.attempts ? Math.round((targetStats.value.clears / targetStats.value.attempts) * 100) : null,
);
const deviceLabel = computed(() =>
  input.isGamepadConnected.value ? shortPadName(input.gamepadName.value) : 'Keyboard',
);
const frameData = computed(() => {
  const step = focusStep.value;
  if (!step) return null;
  return (
    cachedMoves.value.find((move) => move.command === step.command || move.command === step.inputCommand) ??
    step.frameData ??
    null
  );
});
const stanceNames: Record<string, string> = {
  STANDING: 'Standing',
  EXD: 'Extended Ducking',
  LNH: 'Lionheart',
  FLK: 'Flicker',
  ALB: 'Albatross',
  DCK: 'Ducking',
};

function stanceName(stance: string | null | undefined) {
  if (!stance) return 'Standing';
  return stanceNames[stance] ?? stance;
}

const stanceChange = computed(() => {
  const step = focusStep.value;
  if (!step || (!step.stanceBefore && !step.preconditions?.stance)) return null;
  const from = stanceName(step.preconditions?.stance ?? step.stanceBefore);
  const to = stanceName(step.stanceAfter ?? step.stanceBefore);
  return from === 'Standing' && to === 'Standing' ? null : { from, to };
});

const targetLabel = computed(() => {
  if (!snapshot.value || !exercise.value) return '';
  if (mode.value === 'challenge') return `Full combo, ${exercise.value.steps.length} steps`;
  if (mode.value === 'practice') return snapshot.value.currentSegment?.title ?? 'Segment';
  return `Step ${snapshot.value.currentStepIndex + 1} of ${exercise.value.steps.length}`;
});

const routeStates = computed<RouteStepState[]>(() => {
  const current = snapshot.value;
  if (!current || !exercise.value) return [];
  const targetIds = current.targetSteps.map((step) => step.id);
  const dropId = current.phase === 'drop' ? current.lastDrop?.stepId : undefined;

  return exercise.value.steps.map((step) => {
    const targetIndex = targetIds.indexOf(step.id);
    if (step.id === dropId) return 'dropped';
    if (targetIndex >= 0) {
      if (current.phase === 'success' || targetIndex < current.progress) return 'landed';
      if (targetIndex === current.progress) return 'next';
      return 'target';
    }
    return current.completedStepIds.has(step.id) ? 'done' : 'idle';
  });
});

function sync() {
  snapshot.value = engine.value?.getSnapshot() ?? null;
}

function clearTimers() {
  window.clearTimeout(dropTimer);
  window.clearTimeout(resolveTimer);
  dropTimer = 0;
  resolveTimer = 0;
  isResolving.value = false;
}

function record(outcome: AttemptOutcome | null) {
  if (outcome && exercise.value) stats.record(exercise.value.id, outcome);
}

function isHoldingInput() {
  const state = input.currentState.value;
  return state.direction !== 'N' || state.buttons.length > 0;
}

function scheduleDrop() {
  window.clearTimeout(dropTimer);
  dropTimer = window.setTimeout(() => {
    if (!engine.value || snapshot.value?.phase !== 'inProgress') return;
    if (isHoldingInput()) {
      scheduleDrop();
      return;
    }
    record(engine.value.drop());
    input.clear();
    sync();
  }, settings.practice.dropDelayMs);
}

function onInput() {
  if (!engine.value || isResolving.value) return;

  const evaluation = engine.value.evaluate(input.buffer.getStates());
  snapshot.value = evaluation.snapshot;

  if (!evaluation.matched) {
    if (evaluation.snapshot.phase === 'inProgress') scheduleDrop();
    return;
  }

  window.clearTimeout(dropTimer);
  record(evaluation.outcome);
  isResolving.value = true;
  resolveTimer = window.setTimeout(() => {
    if (evaluation.shouldAdvance) {
      engine.value?.next();
    } else {
      engine.value?.resetAttempt();
    }
    input.clear();
    isResolving.value = false;
    sync();
  }, evaluation.shouldAdvance ? 450 : 650);
}

function act(action: (target: TrainingEngine) => void) {
  if (!engine.value) return;
  clearTimers();
  action(engine.value);
  input.clear();
  sync();
}

const setMode = (next: TrainingMode) => act((target) => target.setMode(next));
const selectStep = (index: number) => act((target) => target.selectStep(index));
const selectSegment = (index: number) => act((target) => target.selectSegment(index));
const goNext = () => act((target) => target.next());
const goPrevious = () => act((target) => target.previous());
const retry = () => act((target) => target.resetAttempt());

function shortPadName(id: string) {
  if (!id) return 'Controller';
  const cleaned = id.replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
  return cleaned.length > 28 ? `${cleaned.slice(0, 28)}…` : cleaned || 'Controller';
}

// Shortcuts that never collide with a bound game input.
function onShortcut(event: KeyboardEvent) {
  if (settingsDialog.isOpen.value || settings.isKeyBound(event.code)) return;
  const target = event.target as HTMLElement | null;
  if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

  if (event.code === 'Backspace' || event.code === 'KeyR') {
    event.preventDefault();
    retry();
  } else if (event.code === 'BracketRight' || event.code === 'PageDown') {
    goNext();
  } else if (event.code === 'BracketLeft' || event.code === 'PageUp') {
    goPrevious();
  } else if (event.code === 'Digit1' || event.code === 'Digit2' || event.code === 'Digit3') {
    setMode(modes[Number(event.code.slice(-1)) - 1].id);
  }
}

// Controller Back/Select (button 8) retries, unless it is bound to a game input.
let padFrame = 0;
let padRetryHeld = false;
function pollPadShortcut() {
  const bound = Object.values(settings.bindings.gamepadButtons).some((buttons) => buttons.includes(8));
  const pressed = !bound && Array.from(navigator.getGamepads?.() ?? []).some((pad) => pad?.connected && pad.buttons[8]?.pressed);
  if (pressed && !padRetryHeld && !settingsDialog.isOpen.value) retry();
  padRetryHeld = Boolean(pressed);
  padFrame = window.requestAnimationFrame(pollPadShortcut);
}

onMounted(() => {
  window.addEventListener('keydown', onShortcut);
  padFrame = window.requestAnimationFrame(pollPadShortcut);
});

onBeforeUnmount(() => {
  clearTimers();
  window.removeEventListener('keydown', onShortcut);
  window.cancelAnimationFrame(padFrame);
});

const phaseLabel = computed(() => {
  switch (phase.value) {
    case 'success':
      return 'Clean';
    case 'drop':
      return 'Dropped';
    case 'inProgress':
      return 'In progress';
    default:
      return 'Ready';
  }
});
</script>

<template>
  <div v-if="exercise && snapshot" class="page trainer" :style="fighter ? { '--fighter': fighter.accent } : undefined">
    <AppBar :back-to="{ name: 'fighter', params: { fighterId: exercise.characterId } }" :back-label="fighter?.name ?? 'Back'">
      <div class="trainer-title">
        <h1>{{ exercise.title }}</h1>
        <span class="badge" :class="exercise.origin === 'curated' ? 'badge-verified' : 'badge-community'">
          {{ exercise.origin === 'curated' ? 'Stance-checked' : 'Community route' }}
        </span>
      </div>
    </AppBar>

    <main class="trainer-body">
      <nav class="mode-switch" aria-label="Practice mode">
        <button
          v-for="(item, index) in modes"
          :key="item.id"
          type="button"
          :aria-pressed="mode === item.id"
          @click="setMode(item.id)"
        >
          <span class="mode-label">{{ item.label }}</span>
          <span class="mode-hint">{{ item.hint }}</span>
          <kbd class="mode-key" aria-hidden="true">{{ index + 1 }}</kbd>
        </button>
      </nav>

      <RouteRail :steps="exercise.steps" :states="routeStates" :drops="drops" @select="selectStep" />

      <div v-if="mode === 'practice'" class="segment-tabs" role="tablist" aria-label="Segments">
        <button
          v-for="(segment, index) in snapshot.segments"
          :key="segment.id"
          type="button"
          role="tab"
          :aria-selected="snapshot.currentSegmentIndex === index"
          @click="selectSegment(index)"
        >
          {{ segment.title }}
          <span class="num muted">{{ stats.target(exercise.id, `practice:${segment.id}`).bestStreak }}</span>
        </button>
      </div>

      <div class="trainer-grid">
        <section class="stage" :class="`phase-${phase}`" aria-labelledby="stage-target">
          <header class="stage-head">
            <span id="stage-target" class="stage-target">{{ targetLabel }}</span>
            <span class="phase-pill" role="status">{{ phaseLabel }}</span>
          </header>

          <div v-if="focusStep" class="stage-command">
            <InputGlyphs
              :steps="focusStep.input.steps"
              size="xl"
            />
            <p class="stage-notation">
              <span>{{ focusStep.command }}</span>
              <span v-if="focusStep.name" class="muted">{{ focusStep.name }}</span>
            </p>
          </div>

          <p class="stage-feedback" aria-live="polite">{{ snapshot.feedback }}</p>

          <dl v-if="phase === 'drop' && snapshot.lastDrop?.expected" class="diagnostic">
            <div>
              <dt>Expected</dt>
              <dd>{{ snapshot.lastDrop.expected }}</dd>
            </div>
            <div>
              <dt>You input</dt>
              <dd>{{ snapshot.lastDrop.received }}</dd>
            </div>
            <p class="diagnostic-note">{{ snapshot.lastDrop.message }}</p>
          </dl>

          <div v-if="mode !== 'challenge' && snapshot.repsToAdvance > 1" class="rep-meter" :aria-label="`${snapshot.streak} of ${snapshot.repsToAdvance} clean reps`">
            <span class="rep-label">Clean reps</span>
            <span class="rep-pips">
              <span v-for="pip in snapshot.repsToAdvance" :key="pip" :class="{ on: pip <= snapshot.streak }" />
            </span>
          </div>

          <footer class="stage-actions">
            <button v-if="mode !== 'challenge'" class="button ghost" type="button" @click="goPrevious">
              Previous <kbd>[</kbd>
            </button>
            <button class="button" type="button" @click="retry">Retry <kbd>R</kbd></button>
            <button v-if="mode !== 'challenge'" class="button primary" type="button" @click="goNext">
              Skip ahead <kbd>]</kbd>
            </button>
          </footer>
        </section>

        <aside class="side">
          <section class="panel session" aria-labelledby="session-title">
            <header class="panel-head">
              <h2 id="session-title">This target</h2>
            </header>
            <dl class="stat-row">
              <div>
                <dt>Streak</dt>
                <dd class="num">{{ snapshot.streak }}</dd>
              </div>
              <div>
                <dt>Best</dt>
                <dd class="num">{{ targetStats.bestStreak }}</dd>
              </div>
              <div>
                <dt>Clears</dt>
                <dd class="num">{{ targetStats.clears }}<span class="muted">/{{ targetStats.attempts }}</span></dd>
              </div>
              <div>
                <dt>Rate</dt>
                <dd class="num">{{ successRate === null ? '–' : `${successRate}%` }}</dd>
              </div>
            </dl>
          </section>

          <LiveInput :state="input.currentState.value" :history="input.commandHistory.value" :device-label="deviceLabel" />
        </aside>
      </div>

      <section v-if="focusStep" class="details" aria-labelledby="details-title">
        <h2 id="details-title" class="section-title">About {{ focusStep.command }}</h2>
        <div class="details-grid">
          <div class="details-copy">
            <p v-if="focusStep.explanation">{{ focusStep.explanation }}</p>
            <ul v-if="focusStep.notes?.length || focusStep.tags?.length" class="chip-list">
              <li v-for="tag in focusStep.tags" :key="tag" class="chip">{{ tag }}</li>
              <li v-for="note in focusStep.notes" :key="note" class="chip chip-note">{{ note }}</li>
            </ul>
            <p v-if="stanceChange" class="stance-line">
              Starts in <strong>{{ stanceChange.from }}</strong>, ends in <strong>{{ stanceChange.to }}</strong>.
              Character is in <strong>{{ stanceName(snapshot.executionContext.stance) }}</strong> right now.
            </p>
            <p v-if="exercise.origin === 'community'" class="muted small">
              Converted from community notation<template v-if="exercise.source">
                (<a :href="exercise.source" target="_blank" rel="noreferrer">source</a>)</template>. Stance names and wall or tornado
              markers are shown but not checked, so only the button and direction inputs are validated.
            </p>
          </div>
          <div v-if="frameData" class="frame-data">
            <div class="frame-data-head">
              <h3>Frame data</h3>
              <a v-if="frameData.source" :href="frameData.source" target="_blank" rel="noreferrer">TekkenDocs</a>
            </div>
            <dl>
              <div><dt>Startup</dt><dd class="num">{{ frameData.startup || '–' }}</dd></div>
              <div><dt>Block</dt><dd class="num">{{ frameData.block || '–' }}</dd></div>
              <div><dt>Hit</dt><dd class="num">{{ frameData.hit || '–' }}</dd></div>
              <div><dt>Counter</dt><dd class="num">{{ frameData.counterHit || '–' }}</dd></div>
              <div><dt>Level</dt><dd>{{ frameData.hitLevel || '–' }}</dd></div>
              <div><dt>Damage</dt><dd class="num">{{ frameData.damage || '–' }}</dd></div>
            </dl>
            <p class="muted small">Move properties only. Startup is not the timing for the next input.</p>
          </div>
        </div>
      </section>
    </main>
  </div>

  <div v-else class="page">
    <AppBar :back-to="{ name: 'roster' }" back-label="Fighters" />
    <main class="page-body">
      <section class="empty-state">
        <h1>Combo not found</h1>
        <p>This link points to a combo that is not in the catalog anymore. <RouterLink to="/">Pick another one</RouterLink>.</p>
      </section>
    </main>
  </div>
</template>
