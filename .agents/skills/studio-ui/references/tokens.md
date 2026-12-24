# Tokens

Every colour, size and timing of the Studio's interface is a CSS variable of `apps/studio/styles/tokens.css`. Read that
file for the values; this page says which one to reach for. A colour written there in any way (hex, `rgb()`, `oklch()`, `white`), a `backdrop-filter`, a font under 12 px or
uppercase or letter-spaced text anywhere else under `apps/studio` fails `scripts/check-ui.mjs` (the old game page is left out, see
the script).

## The theme

Two themes, light and dark, each a whole set of values under the same names. `apps/studio/ui/theme.ts` puts
`data-theme="light"` or `"dark"` on `<html>` (Giao diện: Sáng, Tối, Theo máy) before the first paint. New markup uses
their Tailwind names (`styles/tailwind.css`: `bg-panel` is `--st-surface-1`, `text-dim` is `--muted-foreground`, `border-edge`
is `--st-border-strong`); a stylesheet reads the variables themselves.

- A colour token stands in **both** blocks, also when it is only another token (`var(--card)`): it is worked out where it
  is declared. So any part can stay dark in a light Studio with `data-theme="dark"` on it.
- The theme is not the stage. "Phông" (Sáng, Tối) is the 3D ground's own setting, unless the user turns on **Theo giao diện** there (UX14); `--st-stage-*` does not change.
- Over the 3D picture or under an effect's thumbnail use `--st-gaze` and `--st-picture`: one value, whatever the theme.
- A canvas has no CSS, nor has a three.js material: read the token with `tokenColour("--…")` (`apps/studio/ui/token-colour.ts`)
  each time it draws, and draw again with `onTheme(draw)`. A canvas drawn every frame needs only the first half. No colour is
  written in TypeScript; what is content (a scene's lights and materials, an effect, a mark's ink) is listed in `CONTENT` of
  `scripts/check-ui.mjs` with its reason.
- Mix a colour with `transparent` in **oklab**. In oklch the hue drifts towards pink.

Neutral surfaces do the work; colour carries meaning. The red accent, `--st-accent`, is the bar and the words of what is
selected; `--st-accent-fill` with `--st-accent-fill-text` is the one main button of a region. Nothing else is red. `--st-highlight` is for range thumbs, the play head and a sound's wave, never for text.
`--destructive` is crimson, apart from the accent, and marks errors; `--st-ok` and `--st-warn` are states. Never use
colour alone: a tick, a flag or a state also has a shape, an icon or words.

## Which token

| Need | Token |
|---|---|
| Page and rail, status bar | `--st-surface-0` (= `--background`) |
| A panel's body | `--st-surface-1` (= `--card`) |
| Inputs, panel heads | `--st-surface-2` (= `--secondary`) |
| Hover | `--accent` |
| The selected row | `--st-surface-3` with `--st-mark` (a hairline of the accent); a pill, a chip or a tab takes `--st-glow` instead; a button that is on (`aria-pressed`) takes `--st-mark-hover` under the pointer |
| The main button (one a region) | `--st-accent-fill`, `--st-accent-fill-hover`, words `--st-accent-fill-text` |
| Under white words (delete, an error badge) | `--st-danger-fill` |
| Error, passed, warning | `--destructive`, `--st-ok`, `--st-warn` (4.5:1 as words) |
| Note states | `--st-note-working`, `--st-note-fixed`, `--st-note-reopened` |
| A shadow | `color-mix(in oklab, var(--st-shadow) 10%, transparent)` |
| Dim a layer under a dialog | `--st-overlay` |
| Body text, secondary text | `--foreground`, `--muted-foreground` (4.5:1 on every surface) |
| Disabled text | `--st-text-disabled` (with the reason in the control's name or title) |
| A control's border (needs 3:1) | `--st-border-strong`; `--border` and `--input` are decoration only |
| Focus | `--st-focus` (= `--ring`), `--st-focus-width` 2 px, `--st-focus-offset` 1 px: every focusable control shows it |
| Timeline marks | `--st-tick-hit`, `-swing`, `-cut`, `-stop`, `-cancel`, `-note`, `-phase` (3:1 on `--st-surface-2`) |
| Foot-lock lanes | `--st-foot-l` (solid), `--st-foot-r` (dashed) |
| Drawn by a tool on the 3D picture: a measured line, a bone's trail, a wireframe, the gizmo, the red pen | `--st-ink-*`: one value whatever the theme, in hex (three.js reads no `oklch()`) |
| The shared stage | `--st-stage-light-*`, `--st-stage-dark-*` (`-top`, `-mid`, `-bottom`, `-floor`, `-grid`, `-turntable`): the same values as `apps/studio/stagekit/palette.ts` (tests/studio-stagekit.mjs checks they agree); the interface never paints the stage itself |
| Type | `--st-font` (system fonts with full Vietnamese marks, nothing downloaded), `--st-mono` |
| Sizes of text | `--st-text-xs` 12 / `--st-leading-xs` 16 … `--st-text-xl` 20 / 26; 12 px is the floor |
| Space | `--st-space-1` 2 px … `--st-space-8` 32 px |
| Control heights | `--st-control-sm` 24, `-md` 28, `-lg` 32 (24 px is the smallest click target, WCAG 2.5.8) |
| Corners | `--st-radius-sm`, `-md`, `-lg` (from `--radius`); `--st-radius-pill` for chips and tabs |
| Motion | `--st-motion-fast` 80 ms, `--st-motion` 160 ms; both 0 under `prefers-reduced-motion` |

## Rules

- No `text-transform: uppercase` and no letter-spacing on Vietnamese labels: stacked marks (ệ, ữ) collide and read badly.
  A 24 px button and a table row must fit those marks (`tests/studio-ui.mjs` part `tokens` measures it).
- Solid surfaces: no `backdrop-filter`, no glass. A floating layer is `--popover` with a border.
- Windows' high contrast drops every ground and shadow. What is on or chosen shows there by its ARIA state
  (`aria-pressed`, `aria-selected`, `aria-checked`, `aria-current`; `styles/base.css`), so a state drawn by a class alone
  is lost. `tests/studio-ui.mjs <build> theme` checks it.
- A new token goes into `tokens.css` with a comment saying what it is for and what contrast it meets, a colour in both
  blocks; then use it.
- Check: `node .agents/skills/studio-ui/scripts/check-ui.mjs`, then `node tests/studio-ui.mjs <build> tokens` and `tokens dark`
  (axe `color-contrast` on every tab and backdrop, focus rings, the smallest font).
