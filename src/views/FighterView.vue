<script setup lang="ts">
import { computed } from 'vue';
import AppBar from '@/components/AppBar.vue';
import { getExercisesForFighter } from '@/data/catalog';
import { getFighter } from '@/data/fighters';
import type { TrainingExercise } from '@/domain/training/types';
import { usePracticeStatsStore } from '@/stores/practiceStatsStore';

const props = defineProps<{ fighterId: string }>();
const stats = usePracticeStatsStore();
const fighter = computed(() => getFighter(props.fighterId));
const exercises = computed(() => {
  const list = getExercisesForFighter(props.fighterId);
  return [...list.filter((item) => item.origin === 'curated'), ...list.filter((item) => item.origin !== 'curated')];
});

const difficultyLabel: Record<TrainingExercise['difficulty'], string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
  mastery: 'Mastery',
};

function hardestStep(exercise: TrainingExercise) {
  const drops = stats.forExercise(exercise.id)?.drops ?? {};
  const [stepId, count] = Object.entries(drops).sort(([, left], [, right]) => right - left)[0] ?? [];
  if (!stepId || !count) return null;
  const index = exercise.steps.findIndex((step) => step.id === stepId);
  return index >= 0 ? { index: index + 1, command: exercise.steps[index].command, count } : null;
}
</script>

<template>
  <div class="page" :style="fighter ? { '--fighter': fighter.accent } : undefined">
    <AppBar :back-to="{ name: 'roster' }" back-label="Fighters" />
    <header v-if="fighter" class="fighter-hero">
      <div class="fighter-hero-inner">
        <h1>{{ fighter.name }}</h1>
        <p>{{ fighter.archetype }} · {{ exercises.length }} combo{{ exercises.length === 1 ? '' : 's' }}</p>
      </div>
    </header>
    <main v-if="fighter" class="page-body">

      <ul v-if="exercises.length" class="combo-list">
        <li v-for="exercise in exercises" :key="exercise.id">
          <RouterLink class="combo-row" :to="{ name: 'trainer', params: { exerciseId: exercise.id } }">
            <span class="combo-main">
              <strong>{{ exercise.title }}</strong>
              <span class="combo-route">
                <template v-for="(step, index) in exercise.steps" :key="step.id">
                  <span v-if="index > 0" class="route-sep" aria-hidden="true">›</span>
                  <span>{{ step.command }}</span>
                </template>
              </span>
            </span>
            <span class="combo-meta">
              <span class="badge" :class="exercise.origin === 'curated' ? 'badge-verified' : 'badge-community'">
                {{ exercise.origin === 'curated' ? 'Stance-checked' : 'Community route' }}
              </span>
              <span class="badge">{{ difficultyLabel[exercise.difficulty] }}</span>
              <span class="badge">{{ exercise.steps.length }} steps</span>
            </span>
            <span class="combo-stats">
              <template v-if="stats.forExercise(exercise.id)">
                <span><strong class="num">{{ stats.fullCombo(exercise.id).clears }}</strong> full clears</span>
                <span><strong class="num">{{ stats.fullCombo(exercise.id).bestStreak }}</strong> best streak</span>
                <span v-if="hardestStep(exercise)" class="drop-note">
                  Drops most at step {{ hardestStep(exercise)!.index }}, {{ hardestStep(exercise)!.command }}
                </span>
              </template>
              <span v-else class="muted">Not practiced yet</span>
            </span>
          </RouterLink>
        </li>
      </ul>
      <section v-else class="empty-state">
        <h2>No combos for {{ fighter.name }} yet</h2>
        <p>
          Combos come from <code>src/data/characterCombos.json</code> (community notation) and
          <code>src/data/training-exercises.ts</code> (hand-authored routes). Add one there and it shows up here.
        </p>
      </section>
    </main>
    <main v-else class="page-body">
      <section class="empty-state">
        <h1>Fighter not found</h1>
        <p><RouterLink to="/">Back to the roster</RouterLink></p>
      </section>
    </main>
  </div>
</template>
