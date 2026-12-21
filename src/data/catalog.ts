import rawCombos from '@/data/characterCombos.json';
import { fighters } from '@/data/fighters';
import { trainingExercises as curatedExercises } from '@/data/training-exercises';
import { convertRoute, normalizeDifficulty } from '@/domain/content/notation-converter';
import type { TrainingExercise } from '@/domain/training/types';

interface CommunityCombo {
  id: string;
  name: string;
  difficulty?: string;
  category?: string;
  notation?: string;
  source?: string;
}

const minimumSteps = 2;

function convertCommunityCombo(characterId: string, combo: CommunityCombo): TrainingExercise | null {
  if (!combo.notation) return null;
  const route = convertRoute(combo.id, combo.notation);
  if (route.steps.length < minimumSteps) return null;

  return {
    id: combo.id,
    characterId,
    kind: 'combo',
    origin: 'community',
    source: combo.source,
    notation: combo.notation,
    category: combo.category,
    title: combo.name,
    difficulty: normalizeDifficulty(combo.difficulty),
    tags: combo.category ? [combo.category] : [],
    steps: route.steps,
    practiceSegments: route.practiceSegments,
  };
}

const communityExercises = Object.entries(rawCombos as Record<string, CommunityCombo[]>).flatMap(([characterId, combos]) =>
  combos.map((combo) => convertCommunityCombo(characterId, combo)).filter((exercise): exercise is TrainingExercise => exercise !== null),
);

export const exercises: TrainingExercise[] = [...curatedExercises, ...communityExercises];

export function getExercise(exerciseId: string) {
  return exercises.find((exercise) => exercise.id === exerciseId);
}

export function getExercisesForFighter(fighterId: string) {
  return exercises.filter((exercise) => exercise.characterId === fighterId);
}

export const exerciseCountByFighter: Record<string, number> = Object.fromEntries(
  fighters.map((fighter) => [fighter.id, getExercisesForFighter(fighter.id).length]),
);
