# Design

## Visual language

BundleScope uses an "observatory" metaphor: a dark, starfield-like canvas with a treemap
as the central instrument. Accent colors are cyan/violet; package identity is encoded by
stable HSL hashing so the same package keeps its color across analyses.

Themes: dark (default) and light via `data-theme`. Motion: 180-320ms ease transitions,
staggered stat cards, hover brightening. `prefers-reduced-motion` disables all animation.

## Interaction

- Paste or drop a snapshot; analyze.
- Treemap rectangles: hover for tooltip, click to inspect module.
- Keyboard: D demo, A analyze, T theme, Esc clear selection.
- Compare two builds by pasting a base snapshot and clicking Diff.
- Select a module and estimate removal impact.

## Responsiveness

Grid collapses to one column under 1100px and stats to one column under 520px. No
horizontal overflow at 360px.

## Accessibility

Semantic buttons, focusable controls, dialog for help, ARIA labels, reduced-motion support.