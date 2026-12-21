# Product

## What it is

Combo Trainer is a practice tool for Tekken 8 combos. The player picks a fighter and a
combo, then drills it with their real controller or keyboard while the app checks every
input live and tells them where the combo broke.

## Who uses it

A player who already knows the notation (or is learning it) and wants a specific route
in their hands: a bread-and-butter, a wall route, a Heat route. They sit at a desk or on
a couch, controller in hand, often next to the game itself, and glance at the screen
between reps. They do not want to reach for the mouse mid-session.

## The job

1. Learn each move of a route in isolation (Steps mode).
2. Chain short pieces until they land consistently, several times in a row (Segments mode).
3. Run the full combo for streaks and see which step drops most (Full combo mode).

Success is consistency, not a single clear: streaks, clean reps, and drop counts per step
are the product's core numbers.

## Content

- Hand-authored routes in `src/data/training-exercises.ts` carry stance state
  (Lionheart, Flicker, ...) and are checked against it. They are labelled "Stance-checked".
- Community routes in `src/data/characterCombos.json` are converted from their notation.
  Only buttons and directions are validated; stance names and wall or tornado markers are
  shown as notes. They are labelled "Community route".

## Constraints

- Frame data (TekkenDocs) describes moves. It is never used as input timing.
- Physical input state and character state stay separate (see README).
- Nothing leaves the browser: bindings, preferences and practice stats live in localStorage.

## Out of scope for now

Just-frame windows, link timing between hits, strict "extra button" detection, accounts.
