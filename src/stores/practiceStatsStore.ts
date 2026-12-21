import { defineStore } from 'pinia';
import type { AttemptOutcome } from '@/domain/training/training-engine';

const storageKey = 'combo-trainer-practice-stats-v1';

export interface TargetStats {
  attempts: number;
  clears: number;
  bestStreak: number;
}

export interface ExerciseStats {
  lastPlayedAt: number;
  targets: Record<string, TargetStats>;
  /** Drops per combo step id, across every mode. */
  drops: Record<string, number>;
}

type StatsByExercise = Record<string, ExerciseStats>;

function load(): StatsByExercise {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as StatsByExercise;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function save(stats: StatsByExercise) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(stats));
  } catch {
    // Storage full or unavailable: stats stay in memory for this session.
  }
}

function emptyTarget(): TargetStats {
  return { attempts: 0, clears: 0, bestStreak: 0 };
}

export const usePracticeStatsStore = defineStore('practiceStats', {
  state: () => ({ byExercise: load() }),
  getters: {
    forExercise: (state) => (exerciseId: string) => state.byExercise[exerciseId],
    target: (state) => (exerciseId: string, targetKey: string) => state.byExercise[exerciseId]?.targets[targetKey] ?? emptyTarget(),
    fullCombo: (state) => (exerciseId: string) => state.byExercise[exerciseId]?.targets['challenge:full'] ?? emptyTarget(),
  },
  actions: {
    record(exerciseId: string, outcome: AttemptOutcome) {
      const exercise = this.byExercise[exerciseId] ?? { lastPlayedAt: 0, targets: {}, drops: {} };
      const target = exercise.targets[outcome.targetKey] ?? emptyTarget();

      target.attempts += 1;
      if (outcome.result === 'success') {
        target.clears += 1;
        target.bestStreak = Math.max(target.bestStreak, outcome.streak);
      }

      if (outcome.dropStepId) {
        exercise.drops[outcome.dropStepId] = (exercise.drops[outcome.dropStepId] ?? 0) + 1;
      }

      exercise.targets[outcome.targetKey] = target;
      exercise.lastPlayedAt = Date.now();
      this.byExercise = { ...this.byExercise, [exerciseId]: exercise };
      save(this.byExercise);
    },
    clearExercise(exerciseId: string) {
      const next = { ...this.byExercise };
      delete next[exerciseId];
      this.byExercise = next;
      save(this.byExercise);
    },
  },
});
