import { parseCommand } from '@/domain/input/command-parser';
import type { Character, ComboStep, TrainingExercise } from '@/domain/training/types';

function step(input: Omit<ComboStep, 'input'>): ComboStep {
  return {
    ...input,
    input: parseCommand(input.inputCommand ?? input.command),
  };
}

const steveSteps: ComboStep[] = [
  step({
    id: 'steve-ch-b1',
    role: 'launcher',
    command: 'b+1',
    name: 'Counter Hit b+1',
    explanation: 'Counter-hit launcher. Use this as the combo starter.',
    stanceBefore: 'STANDING',
    stanceAfter: 'STANDING',
    tags: ['Counter Hit', 'Launcher'],
  }),
  step({
    id: 'steve-exd-1',
    role: 'pickup',
    command: 'EXD.1',
    inputCommand: '1',
    name: 'Extended Ducking 1',
    explanation: 'Pickup after the launcher. This step depends on entering Extended Ducking first.',
    stanceBefore: 'EXD',
    stanceAfter: 'STANDING',
    tags: ['Stance', 'Pickup'],
  }),
  step({
    id: 'steve-df12-1',
    role: 'filler',
    command: 'df+1,2~1',
    name: 'df+1,2 into 1',
    explanation: 'String filler. The command is represented as internal steps instead of a single text label.',
    stanceBefore: 'STANDING',
    stanceAfter: 'STANDING',
    tags: ['String', 'Filler'],
  }),
  step({
    id: 'steve-f22',
    role: 'filler',
    command: 'f+2,2',
    name: 'f+2,2',
    explanation: 'Mid-combo filler before the Tornado step.',
    stanceBefore: 'STANDING',
    stanceAfter: 'LNH',
    transition: {
      trigger: { type: 'move', moveId: 'steve-f22' },
      to: { stance: 'LNH', posture: 'standing' },
    },
    tags: ['String', 'Transition'],
  }),
  step({
    id: 'steve-lnh-2',
    role: 'tornado',
    command: 'LNH.2',
    inputCommand: '2',
    name: 'Lionheart 2',
    explanation: 'Tornado step from Lionheart stance.',
    stanceBefore: 'LNH',
    stanceAfter: 'STANDING',
    preconditions: { stance: 'LNH' },
    transition: {
      trigger: { type: 'move', moveId: 'steve-lnh-2' },
      to: { stance: null, posture: 'standing' },
    },
    tags: ['Tornado', 'Stance'],
  }),
  step({
    id: 'steve-dash',
    role: 'movement',
    command: 'f,f',
    name: 'Dash',
    explanation: 'Forward, neutral, forward. The neutral is part of the required input state.',
    stanceBefore: 'STANDING',
    stanceAfter: 'STANDING',
    tags: ['Movement'],
  }),
  step({
    id: 'steve-flk-11',
    role: 'ender',
    command: 'FLK.1,1',
    inputCommand: '1,1',
    name: 'Flicker 1,1',
    explanation: 'Ender sequence from Flicker.',
    stanceBefore: 'FLK',
    stanceAfter: 'ALB',
    transition: {
      trigger: { type: 'move', moveId: 'steve-flk-11' },
      to: { stance: 'ALB', posture: 'standing' },
    },
    tags: ['Stance', 'Ender'],
  }),
  step({
    id: 'steve-alb-2',
    role: 'ender',
    command: 'ALB.2',
    inputCommand: '2',
    name: 'Albatross 2',
    explanation: 'Final hit from Albatross.',
    stanceBefore: 'ALB',
    stanceAfter: 'STANDING',
    transition: {
      trigger: { type: 'move', moveId: 'steve-alb-2' },
      to: { stance: null, posture: 'standing' },
    },
    tags: ['Stance', 'Ender'],
  }),
];

const steveStateLessonSteps: ComboStep[] = [
  step({
    id: 'steve-ub2-lnh',
    role: 'transition',
    command: 'ub+2',
    name: 'Bounty Hunter',
    explanation: 'This move enters Lionheart.',
    stanceBefore: 'STANDING',
    stanceAfter: 'LNH',
    transition: {
      trigger: { type: 'move', moveId: 'steve-ub2-lnh' },
      to: { stance: 'LNH', posture: 'standing' },
    },
    tags: ['Stance', 'Lionheart'],
  }),
  step({
    id: 'steve-lnh-2-lesson',
    role: 'tornado',
    command: 'LNH.2',
    inputCommand: '2',
    name: 'Lionheart 2',
    explanation: 'This is button 2, but only while Steve is in Lionheart.',
    stanceBefore: 'LNH',
    stanceAfter: 'STANDING',
    preconditions: { stance: 'LNH' },
    transition: {
      trigger: { type: 'move', moveId: 'steve-lnh-2-lesson' },
      to: { stance: null, posture: 'standing' },
    },
    tags: ['Stance', 'Tornado'],
  }),
  step({
    id: 'steve-b1-flk',
    role: 'transition',
    command: 'b+1~B',
    name: 'Quick Hook into Flicker',
    explanation: 'Hold back after b+1 to enter Flicker.',
    stanceBefore: 'STANDING',
    stanceAfter: 'FLK',
    transition: {
      trigger: { type: 'move', moveId: 'steve-b1-flk' },
      to: { stance: 'FLK', posture: 'standing' },
    },
    tags: ['Stance', 'Flicker'],
  }),
  step({
    id: 'steve-flk-11-lesson',
    role: 'transition',
    command: 'FLK.1,1',
    inputCommand: '1,1',
    name: 'Flicker 1,1',
    explanation: 'This string requires Flicker.',
    stanceBefore: 'FLK',
    stanceAfter: 'FLK',
    preconditions: { stance: 'FLK' },
    tags: ['Stance', 'String'],
  }),
  step({
    id: 'steve-flk-to-alb',
    role: 'transition',
    command: '3+4',
    name: 'Quick Spin',
    explanation: 'This transition enters Albatross.',
    stanceBefore: 'FLK',
    stanceAfter: 'ALB',
    preconditions: { stance: 'FLK' },
    transition: {
      trigger: { type: 'move', moveId: 'steve-flk-to-alb' },
      to: { stance: 'ALB', posture: 'standing' },
    },
    tags: ['Stance', 'Albatross'],
  }),
  step({
    id: 'steve-alb-2-lesson',
    role: 'ender',
    command: 'ALB.2',
    inputCommand: '2',
    name: 'Albatross 2',
    explanation: 'Button 2 is accepted as ALB.2 only from Albatross.',
    stanceBefore: 'ALB',
    stanceAfter: 'STANDING',
    preconditions: { stance: 'ALB' },
    transition: {
      trigger: { type: 'move', moveId: 'steve-alb-2-lesson' },
      to: { stance: null, posture: 'standing' },
    },
    tags: ['Stance', 'Ender'],
  }),
];

export const trainingExercises: TrainingExercise[] = [
  {
    id: 'steve-ch-b1-bnb-interactive',
    characterId: 'steve',
    kind: 'combo',
    origin: 'curated',
    title: 'CH b+1 B&B',
    difficulty: 'intermediate',
    tags: ['B&B', 'Counter Hit', 'Stance', 'Tornado'],
    description:
      'Pilot exercise for the new step-based trainer. Timing windows are intentionally configurable and not treated as official Tekken frame data.',
    steps: steveSteps,
    practiceSegments: [
      { id: 'starter', title: 'Starter', stepIds: ['steve-ch-b1', 'steve-exd-1'] },
      { id: 'filler', title: 'Filler to Tornado', stepIds: ['steve-df12-1', 'steve-f22', 'steve-lnh-2'] },
      { id: 'ender', title: 'Ender', stepIds: ['steve-dash', 'steve-flk-11', 'steve-alb-2'] },
      { id: 'full', title: 'Full Combo', stepIds: steveSteps.map((comboStep) => comboStep.id) },
    ],
  },
  {
    id: 'steve-stance-state-pilot',
    characterId: 'steve',
    kind: 'lesson',
    origin: 'curated',
    title: 'Stance transitions: Lionheart, Flicker, Albatross',
    difficulty: 'beginner',
    tags: ['Stance', 'Lionheart', 'Flicker', 'Albatross'],
    description: 'Pilot lesson for validating semantic character state separately from physical input.',
    steps: steveStateLessonSteps,
    practiceSegments: [
      { id: 'lnh', title: 'Lionheart', stepIds: ['steve-ub2-lnh', 'steve-lnh-2-lesson'] },
      {
        id: 'alb',
        title: 'Flicker to Albatross',
        stepIds: ['steve-b1-flk', 'steve-flk-11-lesson', 'steve-flk-to-alb', 'steve-alb-2-lesson'],
      },
    ],
  },
];

export const interactiveCharacters: Character[] = [
  {
    id: 'steve',
    name: 'Steve Fox',
    stances: [
      { id: 'STANDING', name: 'Standing', shortName: 'STANDING' },
      { id: 'EXD', name: 'Extended Ducking', shortName: 'EXD' },
      { id: 'LNH', name: 'Lionheart', shortName: 'LNH' },
      { id: 'FLK', name: 'Flicker', shortName: 'FLK' },
      { id: 'ALB', name: 'Albatross', shortName: 'ALB' },
    ],
    moves: [],
    techniques: [],
    combos: [],
    exercises: trainingExercises.filter((exercise) => exercise.characterId === 'steve'),
  },
];

export function getTrainingExerciseById(exerciseId: string) {
  return trainingExercises.find((exercise) => exercise.id === exerciseId);
}

export function getTrainingExercisesByCharacter(characterId: string) {
  return trainingExercises.filter((exercise) => exercise.characterId === characterId);
}
