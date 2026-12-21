# Combo Trainer

A Vue 3 practice tool for Tekken 8 combos. Pick a fighter and a combo, then drill it with a
controller or keyboard while every input is checked live.

See `PRODUCT.md` for what the product is for and `DESIGN.md` for the visual system.

## How practice works

- **Steps**: one move at a time. A clean input moves you to the next step.
- **Segments**: short overlapping chunks of the route. Each one has to land a number of
  times in a row (1, 3 or 5, set in Controls) before the next one starts.
- **Full combo**: the whole route, repeated for streaks.

An attempt starts with your first input. Steps light up on the route rail as they land.
If you stop inputting for longer than the drop timing (Tight 500 ms, Normal 800 ms,
Relaxed 1.3 s) before the target is complete, the attempt counts as a drop at the step that
did not land, and the app shows what it expected next to what you pressed.

Attempts, clears, best streaks and drops per step are stored in localStorage per combo.

## Content

- `src/data/training-exercises.ts`: hand-authored routes with explicit stance state
  (shown as "Stance-checked").
- `src/data/characterCombos.json`: community routes. `src/domain/content/notation-converter.ts`
  turns their notation into validated steps (shown as "Community route"). Stance names and
  wall or tornado markers are kept as notes; only buttons and directions are checked.
- `src/data/catalog.ts` merges both.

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

Use this to sync every character present in the community combo JSON:

```bash
npm run frame-data:sync -- --all
```

```bash
npm run combos:enrich-frame-data
```

Utility that enriches the community combo database with TekkenDocs matches.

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

Do not use frame data startup values as input timing. Execution windows should be configured explicitly when reliable data exists.

Prefer adding new exercises through `TrainingExercise` instead of hardcoding combos inside Vue components.
