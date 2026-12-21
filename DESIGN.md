# Design

Operate surface: the visitor is in a task (drilling a combo), so the tool should disappear
into it. Familiar controls, no decoration that does not carry state.

## Scene

Dim room, monitor about a metre away, controller in hand. That scene picks a dark ground
and a big, high-contrast current command that reads at a glance.

## Palette (Restrained, state-rich)

Defined as tokens at the top of `src/styles.css`.

| Role | Token | Use |
| --- | --- | --- |
| Ground | `--ground` | Page background, blue-grey rather than black |
| Second layer | `--ground-2` | App bar, rail steps, side panels |
| Surface | `--surface`, `--surface-hi` | The stage, hovered and selected controls |
| Ink | `--ink`, `--ink-2`, `--ink-3` | Text, three steps |
| Signal (amber) | `--signal` | The next input, primary action, live pressed buttons, focus |
| Clean (green) | `--clean` | Landed inputs, clears, clean reps |
| Drop (red) | `--drop` | Where an attempt broke, drop counts |
| Fighter | `--fighter` | Per-fighter accent: roster mark and the fighter page header field |

Signal, clean and drop are only used for state. The fighter accent is the one place colour
owns a whole region (the fighter page header).

## Type

One family pair from the same design: Barlow for UI text, Barlow Condensed for notation,
numbers and the command on stage. Both are self-hosted through `@fontsource`. Tabular
numerals everywhere.

## Signature: the route rail and input glyphs

- Every combo is drawn as a rail of steps across the top of the trainer. Steps light up
  amber when they are next, green as they land during an attempt, and red where it dropped.
  Each step keeps a running drop count, so the weak link is visible at a glance.
- Inputs are drawn as glyphs, never as emoji: SVG arrows for the eight directions (thicker
  and amber when held), a hollow ring for neutral, and a 2x2 button pad (1 2 on top, 3 4
  below) with the pressed buttons filled. The same glyphs show the target and the live input.

## Motion

150 to 250 ms colour transitions on state changes only. The settings drawer slides in once.
Reduced motion is respected.

## Components

- Buttons: default, ghost, primary; all with hover, active, focus-visible and disabled.
- Segmented controls for exclusive options, using `role="radio"`.
- Controls live in a right-side `<dialog>` because key capture needs protected focus.

## Shortcuts

`1` `2` `3` switch modes, `R` or Backspace retries, `[` and `]` move between steps or
segments. Controller Back/Select retries. Shortcuts never fire on a key that is bound to a
game input.
