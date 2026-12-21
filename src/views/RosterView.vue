<script setup lang="ts">
import { computed, ref } from 'vue';
import AppBar from '@/components/AppBar.vue';
import { exerciseCountByFighter, getExercisesForFighter } from '@/data/catalog';
import { fighters } from '@/data/fighters';
import { usePracticeStatsStore } from '@/stores/practiceStatsStore';

const stats = usePracticeStatsStore();
const search = ref('');

const roster = computed(() => {
  const query = search.value.trim().toLowerCase();
  return fighters
    .filter((fighter) => !query || `${fighter.name} ${fighter.archetype}`.toLowerCase().includes(query))
    .map((fighter) => {
      const practiced = getExercisesForFighter(fighter.id).filter((exercise) => stats.forExercise(exercise.id)).length;
      return { ...fighter, comboCount: exerciseCountByFighter[fighter.id] ?? 0, practiced };
    });
});

const recent = computed(() => {
  return Object.entries(stats.byExercise)
    .sort(([, left], [, right]) => right.lastPlayedAt - left.lastPlayedAt)
    .slice(0, 3)
    .map(([exerciseId]) => {
      for (const fighter of fighters) {
        const exercise = getExercisesForFighter(fighter.id).find((item) => item.id === exerciseId);
        if (exercise) return { exercise, fighter };
      }
      return null;
    })
    .filter((item) => item !== null);
});

function initials(name: string) {
  return name
    .split(/[\s-]+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}
</script>

<template>
  <div class="page">
    <AppBar />
    <main class="page-body">
      <section v-if="recent.length" class="resume" aria-labelledby="resume-title">
        <h2 id="resume-title" class="section-title">Pick up where you left off</h2>
        <ul class="resume-list">
          <li v-for="item in recent" :key="item.exercise.id">
            <RouterLink
              class="resume-card"
              :to="{ name: 'trainer', params: { exerciseId: item.exercise.id } }"
              :style="{ '--fighter': item.fighter.accent }"
            >
              <span class="resume-fighter">{{ item.fighter.name }}</span>
              <strong>{{ item.exercise.title }}</strong>
              <span class="muted">
                {{ stats.fullCombo(item.exercise.id).clears }} full clears · best streak
                {{ stats.fullCombo(item.exercise.id).bestStreak }}
              </span>
            </RouterLink>
          </li>
        </ul>
      </section>

      <section aria-labelledby="roster-title">
        <div class="section-head">
          <h1 id="roster-title">Pick a fighter</h1>
          <label class="search">
            <span class="visually-hidden">Search fighters</span>
            <svg viewBox="0 0 24 24" aria-hidden="true" class="icon"><circle cx="11" cy="11" r="6" /><path d="m16 16 4 4" /></svg>
            <input v-model="search" type="search" placeholder="Search by name or style" />
          </label>
        </div>

        <ul v-if="roster.length" class="roster">
          <li v-for="fighter in roster" :key="fighter.id">
            <RouterLink
              class="fighter-row"
              :class="{ empty: fighter.comboCount === 0 }"
              :to="{ name: 'fighter', params: { fighterId: fighter.id } }"
              :style="{ '--fighter': fighter.accent }"
            >
              <span class="fighter-mark" aria-hidden="true">{{ initials(fighter.name) }}</span>
              <span class="fighter-text">
                <strong>{{ fighter.name }}</strong>
                <span>{{ fighter.archetype }}</span>
              </span>
              <span class="fighter-count">
                {{ fighter.comboCount }} <small>{{ fighter.comboCount === 1 ? 'combo' : 'combos' }}</small>
                <span v-if="fighter.practiced" class="practiced" :title="`${fighter.practiced} practiced`">
                  <span class="visually-hidden">{{ fighter.practiced }} practiced</span>
                </span>
              </span>
            </RouterLink>
          </li>
        </ul>
        <p v-else class="empty-state">
          No fighter matches “{{ search }}”. Try a style like <button class="link" type="button" @click="search = 'stance'">stance</button>.
        </p>
      </section>
    </main>
  </div>
</template>
