# Customization

## Theme tokens
Override any `--ljv-*` token on a wrapper or on the component's `className`. Stay at or above the specificity of `.ljv-root[data-theme]`:

```css
.my-brand .ljv-root[data-theme] {
  --ljv-accent: #0f62fe;
  --ljv-focus: #78a9ff;
  --ljv-radius-lg: 8px;
}
.my-brand .ljv-root[data-theme='light'] {
  --ljv-canvas: #fafafa;
}
```

```tsx
<div className="my-brand"><LoanJourneyVisualizer data={data} theme="light" /></div>
```

When you change a text or status colour, keep it at 4.5:1 or more against `--ljv-surface-1`, `--ljv-surface-2` and `--ljv-canvas`. See [design system](design-system.md#contrast-verified).

## Statuses
Declare custom statuses in the definition. They are data, not code:

```json
"statuses": [
  { "id": "ON_HOLD", "label": "On hold", "tone": "warning", "description": "Paused by compliance" },
  { "id": "COMPLETED", "label": "Approved", "tone": "success", "terminal": true }
]
```

Redefining a built-in id overrides its label and tone.

## Lanes
`lane.accent` tints the lane badge and rail marker. Accepted values are hex, `rgb()`, `hsl()`, `oklch()` or `oklab()`; anything else is rejected at validation time. `shortLabel` sets the badge text (it defaults to initials).

## Fonts
The SDK requests no fonts. It uses Inter and JetBrains Mono when the page has them, and system fonts otherwise. To get the intended look, load them in the host, for example:

```ts
import '@fontsource-variable/inter';
import '@fontsource/jetbrains-mono/500.css';
```

Or point the tokens at your own fonts: `--ljv-font-sans`, `--ljv-font-mono`.

## Layout and sizing
- `height` sets the full canvas height. The width always follows the container.
- `variant="auto"` with `compactBelow` switches to the vertical layout in narrow containers.
- `showHeader`, `showMinimap`, `showLegend` and `replayEnabled` hide individual parts.
- `detailsMode="none"` plus `onStageSelect` / `onActivitySelect` lets you render your own details panel.

## What is not customizable (by design)
- Card and connector geometry come from the layout engine. You cannot position nodes manually.
- Custom React renderers for nodes are not supported in 2.0. Keeping node markup internal is what allows rendering and performance changes without breaking hosts.
