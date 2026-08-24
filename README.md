# Tekken Interactive Combo Trainer

A Vue 3 training tool for learning Tekken 8 execution step by step.

The project started as a rhythm-style combo trainer, but is being migrated toward an educational practice-mode experience. The current codebase keeps the legacy rhythm mode while adding a new interactive trainer built around semantic combo steps, input parsing, character state, and real frame data.

## Current Status

Implemented:

- Character and combo selection.
- Keyboard and Gamepad API input.
- Configurable keyboard/gamepad bindings.
- Control display layouts: Tekken, Xbox, PlayStation, Arcade, Keyboard.
- Command parser for Tekken notation.
- Central `InputEngine` and `InputBuffer`.
- Move validation with useful diagnostics.
- Character execution context for stance/posture validation.
- `Learn`, `Practice`, and `Challenge` training modes.
- Step-based interactive UI.
- Command history with frame durations.
- TekkenDocs frame data sync/cache for real move data.
- Automated tests for parser, input buffer, validator, character state, and training engine.

Still in progress:

- EWGF/PEWGF as structured techniques.
- Just-frame validation.
- Detailed stance/cancel timing windows.
- Difficulty as assistance profiles.
- Larger content migration.
- Full replacement of the legacy rhythm mode.

## Run Locally

```bash
npm install
npm run dev
```

Open the local Vite URL shown in the terminal.

## Scripts

```bash
npm run dev
```

Starts the Vite dev server.

```bash
npm test
```

Runs the Node test suite through `tsx`.

```bash
npm run build
```

Runs TypeScript/Vue type checking and builds the app.

```bash
npm run frame-data:sync -- --characters=steve,kazuya
```

Fetches real Tekken 8 frame data from TekkenDocs and writes local cache files under:

```text
src/data/frame-data/t8/
```

Use this to sync every character present in the legacy combo JSON:

```bash
npm run frame-data:sync -- --all
```

```bash
npm run combos:enrich-frame-data
```

Legacy utility for enriching the old rhythm combo database with TekkenDocs matches.

## Controls

Default keyboard bindings:

- Arrow keys: directions
- `Z`: 1
- `X`: 2
- `C`: 3
- `V`: 4

Default gamepad bindings:

- D-pad or left stick: directions
- Face buttons 0-3: buttons 1-4

The Controls panel can remap keyboard keys and gamepad buttons. The P1/P2 toggle flips forward/back. The display layout selector changes how commands are shown without changing internal notation.

Internally, commands stay device-independent:

```text
1 2 3 4
f b u d
df db uf ub
N
```

## Architecture

The new interactive trainer follows this flow:

```text
Keyboard / Gamepad
        |
        v
Input Adapter
        |
        v
Input Engine
        |
        v
Input Buffer
        |
        v
Move Validator
        |
        v
Character State Machine
        |
        v
Training Engine
        |
        v
UI
```

Important modules:

- `src/domain/input/command-parser.ts`
- `src/domain/input/input-engine.ts`
- `src/domain/input/input-buffer.ts`
- `src/domain/input/move-validator.ts`
- `src/domain/training/character-state-machine.ts`
- `src/domain/training/contextual-move-validator.ts`
- `src/domain/training/training-engine.ts`
- `src/domain/training/types.ts`

## Character State

Hardware input state is intentionally separate from character state.

`InputState` represents physical input only:

```text
direction
buttons
previousDirection
timestamps
```

Semantic state lives in `ExecutionContext`:

```text
stance
previousStance
posture
heat
rage
lastMoveId
lastTransition
```

This means the trainer can distinguish:

```text
2
```

from:

```text
LNH.2
```

even though both may use the same physical button.

## Frame Data

Frame data is fetched from TekkenDocs and cached locally. Cached files include source links and credits.

Current cached characters:

- Steve
- Kazuya

Frame data is displayed as move information only. It is not treated as combo execution timing. For example, `startup: i13` does not mean the next input should happen 13 frames later.

Sources:

- https://tekkendocs.com/
- https://github.com/pbruvoll/tekkendocs

## Content

The new interactive content currently includes Steve pilot exercises in:

```text
src/data/training-exercises.ts
```

The legacy rhythm combo data still lives in:

```text
src/data/characterCombos.json
```

The two systems coexist during migration.

## Testing

The current tests cover:

- Command parsing.
- Input buffering.
- Move validation.
- Simultaneous inputs.
- Holds.
- Neutral detection.
- Character state preconditions.
- Stance transitions.
- Training mode progression.

Run:

```bash
npm test
```

## Development Notes

Do not mix physical input state with character state. Stance, posture, Heat, Rage, and similar concepts belong in `ExecutionContext`, not `InputState`.

Do not use frame data startup values as rhythm timing. Execution windows should be configured explicitly when reliable data exists.

Prefer adding new exercises through `TrainingExercise` instead of hardcoding combos inside Vue components.
