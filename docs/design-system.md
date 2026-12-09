# Design system

The SDK ships one stylesheet (`style.css`). Every selector sits under `.ljv-root`, and all colour, type, radius and motion values are custom properties. Nothing leaks to the host page, and the host can override any token.

## Themes
`theme="dark" | "light" | "auto"` sets `data-theme` on the component root. Token blocks:

- `.ljv-root[data-theme='dark']`
- `.ljv-root[data-theme='light']`
- `@media (prefers-color-scheme: light) { .ljv-root[data-theme='auto'] }`. `auto` uses dark tokens otherwise.

Dark is not an inverted light theme. Each theme has its own steps, checked separately.

## Colour tokens

| Token | Role | Dark | Light |
|---|---|---|---|
| `--ljv-bg` / `--ljv-canvas` | page and canvas backgrounds | `#080b12` / `#0a0e17` | `#ffffff` / `#f5f7fb` |
| `--ljv-surface-1..3` | cards, raised panels, wells | `#0f1420` `#151b2a` `#1c2436` | `#ffffff` `#f3f5fa` `#e9edf5` |
| `--ljv-text-1..3` | primary, secondary, tertiary text | `#e6eaf2` `#9aa4b8` `#808ba3` | see stylesheet |
| `--ljv-accent`, `--ljv-accent-2` | interactive accent, replay/progress accent | `#7c8cff`, `#22d3ee` | |
| `--ljv-focus` | focus ring | `#a5b4fc` | |
| `--ljv-border`, `--ljv-border-strong` | hairlines | | |

### Status tones
Built-in and custom statuses map to a **tone**. The tone sets the colour, the glyph shape and the label. Colour is never the only signal.

| Tone | Token | Built-in status | Glyph |
|---|---|---|---|
| success | `--ljv-success` | `COMPLETED` | filled circle with check |
| active | `--ljv-active` | `IN_PROGRESS` | ring with a pulsing core |
| pending | `--ljv-pending` | `PENDING` | dashed ring |
| rework | `--ljv-rework` | `SENT_BACK` | return arrow |
| danger | `--ljv-danger` | `REJECTED` | cross |
| neutral | `--ljv-neutral` | `SKIPPED` | skip mark |
| info / warning | `--ljv-info` / `--ljv-warning` | custom statuses | dot / exclamation |

Tinted backgrounds are mixes of the tone with the surface: `color-mix(in oklab, var(--tone) var(--ljv-tone-mix), var(--ljv-surface-1))`.

### Contrast (verified)
`tests/contrast.test.ts` reads the shipped stylesheet. In both themes, every text token, the accent and every status tone must reach **≥ 4.5:1** against `surface-1`, `surface-2` and `canvas`. That is 72 assertions, and they run with `npm test`. The test caught and fixed these v2 values:
- dark `text-3` and `pending`
- light `text-3`, `success`, `active`, `danger`, `pending` and `neutral`

## Type
- `--ljv-font-sans`: Inter, then system UI fonts.
- `--ljv-font-mono`: JetBrains Mono, then system monospace. Used for identifiers, codes and figures.

| Use | Size / weight |
|---|---|
| Header title | 22 px / 650 |
| Card and panel titles | 15–17 px / 600 |
| Stage name | 13 px / 600 |
| Meta text | 11.5–12 px / 500, tabular numerals for figures |
| Eyebrow labels | 10.5–11 px uppercase, letter-spaced |

## Shape and elevation
- Radii: `--ljv-radius-sm` 6 · `md` 10 · `lg` 14 · `xl` 18 px.
- Shadows: `--ljv-shadow-1` resting, `-2` floating overlays, `-3` dialogs.
- Glass overlays use `--ljv-surface-glass` with `backdrop-filter` where supported.

## Motion
- Easing: `--ljv-ease` (standard) and `--ljv-ease-spring` (small overshoot for selection).
- Durations: `--ljv-dur-1` 120 ms (hover), `-2` 200 ms (state changes), `-3` 360 ms (dialogs and the camera).
- When motion is reduced (`motion="reduced"`, or `system` plus the OS setting), animations and transitions collapse to ~0 ms. Camera moves become jumps. See [animation and replay](animation-and-replay.md).

## Canvas anatomy
- **Lane band:** alternating `--ljv-lane-odd` tint and hairline separators. The rail on the left holds the lane name, role and progress pips.
- **Stage card:** a coloured status edge on the left, and a header row with index, short code and status chip. Then the name, system and owner, and a footer with activity progress, attempts and duration. Current: accent ring plus a "Now" tag. Selected: focus-coloured ring. Ghost (replay, not reached yet): dimmed.
- **Connectors:**
  - traversed: solid tone, with a flowing dash while the next stage is active
  - pending: dashed muted
  - conditional: dotted, with a label
  - rework: amber loop with a count badge
  - deviation: violet dashed
  - cancelled after rejection: faint
- **Rework excursion:** an amber card in the target lane, linked by a loop, listing cycle, reason and outcome.

## Forced colours and print
- In Windows High Contrast (`forced-colors: active`), cards, links and glyphs use system colours. The current and selected states use `Highlight` outlines.
- Print hides the toolbar, minimap, legend and replay bar.
