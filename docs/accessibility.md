# Accessibility

Target: WCAG 2.2 AA for everything the SDK renders.

## Structure and names
- The full canvas is a labelled `region` (`aria-roledescription="journey canvas"`), named by `ariaLabel` or the context title.
- Each stage card is a `button` with a complete name:
  - stage number and name
  - status, and "current" when it applies
  - lane and system
  - attempts and rework count
  - for replay, "not reached yet"
- Activities are a labelled list. Each item is a button with "Activity *n* of *m*: name, status".
- The lane rail, toolbar (`role="toolbar"`), legend and minimap are labelled. Decorative SVG is `aria-hidden`.
- The compact variant is a labelled list of stage buttons ("Stage *n*: name, status, lane"). The terminal note uses `role="note"`.
- The timeline uses a heading per day and `role="radiogroup"` for its filter. Insights render tables with captions, not chart images.
- Status is always text plus a glyph shape plus colour, never colour alone. See [design system](design-system.md#status-tones).

## Keyboard

| Where | Keys |
|---|---|
| Canvas (focused) | Arrows pan (Shift = faster) · `+`/`-` zoom · `0` fit · Space + drag pans |
| Stage or activity card | Arrows move to the previous/next card · Home/End jump to the first/last card · Enter/Space open details |
| Replay | The replay bar holds buttons and a native slider (arrows step) · Esc on the canvas stops replay |
| Details drawer | Tabs: Left/Right/Home/End · Esc closes · focus is trapped while open and returns to the card that opened it |
| Any dialog | Esc closes, focus is restored |

Focus rings use `--ljv-focus` with a 2 px offset and are never removed. When a card receives keyboard focus, the camera brings it into view.

## Screen-reader announcements
A polite live region reports replay progress, for example: "Step 4 of 11: Sent back for clarification. Credit underwriting. 24 Nov 2026, 14:15, Priya Nair". It also announces "Replay complete" and "Replay closed". Pan and zoom are not announced.

## Motion
- `motion="system"` (default) follows `prefers-reduced-motion`. `reduced` forces it; `full` ignores the OS setting.
- Reduced motion removes connector flows, pulses, camera tweens and dialog transitions. Replay keeps working step by step; only the motion between steps disappears.
- No content flashes more than three times a second.

## Contrast and colours
- Text and status tones meet 4.5:1 on every surface in both themes. `tests/contrast.test.ts` enforces this.
- In `forced-colors: active` (Windows High Contrast), borders, connectors and glyphs switch to system colours, and current/selected states use `Highlight` outlines.

## Zoom, reflow and touch
- The `auto` variant switches to the vertical compact layout in narrow containers, so content reflows instead of needing two-dimensional scrolling. A narrow viewport is covered by the Pixel 7 Playwright project; 400% browser zoom has not been tested separately.
- Toolbar and dialog buttons are 32 × 32 px, above the WCAG 2.2 minimum target size of 24 × 24 px.

## How it is verified
- Component tests (Testing Library, role/name queries): names, Escape and focus return, tab arrow keys, arrow-key card navigation, the replay slider's `aria-valuetext`, unique ids across instances.
- Playwright on the showcase: keyboard operation and dialogs in Chromium, plus a mobile (Pixel 7) project.
- **Not yet done:** an automated axe-core scan, and manual testing with NVDA, JAWS and VoiceOver. Run both before a 2.0 release.
