export type TrainingDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'mastery';

export type TrainingMode = 'learn' | 'practice' | 'challenge';

export type Direction = 'N' | 'u' | 'd' | 'b' | 'f' | 'ub' | 'uf' | 'db' | 'df';

export type AttackButton = '1' | '2' | '3' | '4';

export type TekkenButton = AttackButton;

export type InputToken = Direction | TekkenButton;

export type InputEventType = 'directionDown' | 'directionUp' | 'buttonDown' | 'buttonUp';

export type InputDeviceType = 'keyboard' | 'gamepad' | 'arcadeStick' | 'leverless' | 'unknown';

export type StanceState = 'STANDING' | 'CROUCHING' | 'WHILE_STANDING' | string;

export type ControlDisplayLayout = 'tekken' | 'xbox' | 'playstation' | 'arcade' | 'keyboard';

export type CharacterPosture = 'standing' | 'crouching' | 'whileStanding';

export type ExerciseKind = 'move' | 'string' | 'technique' | 'combo' | 'punishment' | 'movement' | 'lesson';

export type ComboStepRole =
  | 'launcher'
  | 'pickup'
  | 'filler'
  | 'tornado'
  | 'ender'
  | 'wallCarry'
  | 'wallCombo'
  | 'punish'
  | 'movement'
  | 'transition';

export interface FrameTiming {
  frames: number;
  fps?: number;
}

export interface SimultaneousTimingRequirement {
  type: 'simultaneous';
  toleranceFrames?: number;
  toleranceMs?: number;
}

export interface SequenceTimingRequirement {
  type: 'sequence';
  maxDurationFrames?: number;
  maxDurationMs?: number;
  justFrame?: {
    inputs: InputToken[];
    toleranceFrames?: number;
    toleranceMs?: number;
  };
}

export type InputTimingRequirement = SimultaneousTimingRequirement | SequenceTimingRequirement;

export interface InputEvent {
  timestamp: number;
  frame?: number;
  type: InputEventType;
  input: Direction | TekkenButton;
  device?: InputDeviceType;
}

export interface InputState {
  timestamp: number;
  frame?: number;
  direction: Direction;
  buttons: TekkenButton[];
  previousDirection: Direction;
  directionChangedAt?: number;
  buttonPressedAt?: Partial<Record<TekkenButton, number>>;
}

export interface InputStep {
  id: string;
  notation: string;
  direction?: Direction;
  buttons: TekkenButton[];
  hold?: Direction | TekkenButton;
  holds?: Array<Direction | TekkenButton>;
  condition?: 'whileStanding' | 'fullCrouch';
  stance?: string;
  transitionToStance?: string;
  movement?: 'dash' | 'running' | 'sidestepLeft' | 'sidestepRight' | 'quarterCircleForward' | 'quarterCircleBack';
  system?: 'tornado' | 'wallSplat' | 'floorBreak' | 'balconyBreak' | 'heat' | 'heatBurst' | 'heatSmash' | 'rageArt';
  timing?: InputTimingRequirement;
}

export interface InputSequence {
  notation: string;
  steps: InputStep[];
}

export interface InputRequirement {
  sequence: InputSequence;
  timing?: InputTimingRequirement;
  requiresNeutral?: boolean;
  requiresHold?: boolean;
  requiredStance?: string;
  transitionToStance?: string;
}

export interface MovePreconditions {
  stance?: string | null;
  posture?: CharacterPosture;
  heat?: boolean;
  rage?: boolean;
  counterHit?: boolean;
  previousMoveId?: string;
}

export interface CharacterStateUpdate {
  stance?: string | null;
  posture?: CharacterPosture;
  heat?: boolean;
  rage?: boolean;
}

export interface CharacterStateTransition {
  to: CharacterStateUpdate;
  trigger:
    | {
        type: 'move';
        moveId: string;
      }
    | {
        type: 'input';
        command: string;
      }
    | {
        type: 'cancel';
        command: string;
      };
}

export interface ExecutionContext {
  stance: string | null;
  previousStance: string | null;
  posture: CharacterPosture;
  heat: boolean;
  rage: boolean;
  lastMoveId?: string;
  enteredStanceAt?: number;
  lastTransition?: CharacterStateTransition;
}

export interface Move {
  id: string;
  name: string;
  shortName?: string;
  command: string;
  input: InputSequence;
  frameData?: {
    startup?: string;
    block?: string;
    hit?: string;
    counterHit?: string;
  };
  explanation?: string;
  tips?: string[];
  commonMistakes?: string[];
}

export interface Technique extends Move {
  baseMoveId?: string;
  requirements: InputRequirement[];
  difficulty: TrainingDifficulty;
}

export interface Stance {
  id: string;
  name: string;
  shortName: string;
  description?: string;
}

export interface ComboStep {
  id: string;
  role: ComboStepRole;
  moveId?: string;
  techniqueId?: string;
  command: string;
  displayNotation?: string;
  inputCommand?: string;
  input: InputSequence;
  name?: string;
  explanation?: string;
  requirements?: InputRequirement[];
  preconditions?: MovePreconditions;
  transition?: CharacterStateTransition;
  stanceBefore?: string;
  stanceAfter?: string;
  tags?: string[];
  /** Free-text cues from the source notation that are not validated as input (stance names, follow-ups). */
  notes?: string[];
  timing?: InputTimingRequirement;
  frameData?: {
    hitLevel: string;
    damage: string;
    startup: string;
    block: string;
    hit: string;
    counterHit: string;
    notes: string;
    source: string;
  };
}

export interface Combo {
  id: string;
  name: string;
  difficulty: TrainingDifficulty;
  launcher?: string;
  steps: ComboStep[];
  tags: string[];
  explanation?: string;
}

export interface PracticeSegment {
  id: string;
  title: string;
  stepIds: string[];
}

export type ExerciseOrigin = 'curated' | 'community';

export interface TrainingExercise {
  id: string;
  characterId: string;
  kind: ExerciseKind;
  /** curated: hand-authored with explicit stance state. community: converted from community notation. */
  origin?: ExerciseOrigin;
  source?: string;
  notation?: string;
  category?: string;
  title: string;
  difficulty: TrainingDifficulty;
  tags: string[];
  steps: ComboStep[];
  description?: string;
  practiceSegments?: PracticeSegment[];
}

export interface Character {
  id: string;
  name: string;
  moves: Move[];
  stances: Stance[];
  techniques: Technique[];
  combos: Combo[];
  exercises: TrainingExercise[];
}
