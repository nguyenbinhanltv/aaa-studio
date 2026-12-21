# Tokens

Every colour, size and timing of the Studio's interface is a CSS variable of `apps/studio/styles/tokens.css`. Read that
file for the values; this page says which one to reach for. A hex colour, a `backdrop-filter`, a font under 12 px or
uppercase or letter-spaced text anywhere else under `apps/studio` fails `scripts/check-ui.mjs` (the VRM workshop and the old game page are left out, see
the script).

## The theme

One neutral dark theme, shadcn/ui v4 "neutral" (`.dark` block) in oklch, set on `:root`. The names are shadcn's
(`--background`, `--foreground`, `--card`, `--muted-foreground`, `--border`, `--ring`, `--destructive`, `--chart-1..5`),
so a shadcn recipe maps one to one. Studio-only tokens carry `--st-` and are written in terms of those where they can.

Grey does the work; colour carries meaning. The one cool accent, `--st-highlight`, is for range thumbs and the play head,
never for text. Chart colours mark states (notes: `--st-note-working`, `--st-note-fixed`, `--st-note-reopened`) and
`--destructive` marks errors. Never use colour alone: a tick, a flag or a state also has a shape, an icon or words.

## Which token

| Need | Token |
|---|---|
| Page and rail, status bar | `--st-surface-0` (= `--background`) |
| A panel's body | `--st-surface-1` (= `--card`) |
| Inputs, panel heads, hover | `--st-surface-2` (= `--secondary`) |
| The selected row | `--st-surface-3` (= `--accent`) |
| Dim a layer under a dialog | `--st-overlay` |
| Body text, secondary text | `--foreground`, `--muted-foreground` (4.5:1 on every surface) |
| Disabled text | `--st-text-disabled` (with the reason in the control's name or title) |
| A control's border (needs 3:1) | `--st-border-strong`; `--border` and `--input` are decoration only |
| Focus | `--st-focus` (= `--ring`), `--st-focus-width` 2 px, `--st-focus-offset` 1 px: every focusable control shows it |
| Timeline marks | `--st-tick-hit`, `-swing`, `-cut`, `-stop`, `-cancel`, `-note`, `-phase` (3:1 on `--st-surface-2`) |
| Foot-lock lanes | `--st-foot-l` (solid), `--st-foot-r` (dashed) |
| The shared stage | `--st-stage-light-*`, `--st-stage-dark-*`, `--st-stage-floor`, `-grid`, `-turntable`: the same values as `apps/studio/stagekit/palette.ts` (tests/studio-stagekit.mjs checks they agree); the interface never paints the stage itself |
| Type | `--st-font` (system fonts with full Vietnamese marks, nothing downloaded), `--st-mono` |
| Sizes of text | `--st-text-xs` 12 / `--st-leading-xs` 16 … `--st-text-xl` 20 / 26; 12 px is the floor |
| Space | `--st-space-1` 2 px … `--st-space-8` 32 px |
| Control heights | `--st-control-sm` 24, `-md` 28, `-lg` 32 (24 px is the smallest click target, WCAG 2.5.8) |
| Corners | `--st-radius-sm`, `-md`, `-lg` (from `--radius`) |
| Motion | `--st-motion-fast` 80 ms, `--st-motion` 160 ms; both 0 under `prefers-reduced-motion` |

## Rules

- No `text-transform: uppercase` and no letter-spacing on Vietnamese labels: stacked marks (ệ, ữ) collide and read badly.
  A 24 px button and a table row must fit those marks (`tests/studio-ui.mjs` part `tokens` measures it).
- Solid surfaces: no `backdrop-filter`, no glass. A floating layer is `--popover` with a border.
- A new token goes into `tokens.css` with a comment saying what it is for and what contrast it meets; then use it.
- Check: `node .agents/skills/studio-ui/scripts/check-ui.mjs`, then `node tests/studio-ui.mjs <build> tokens`
  (axe `color-contrast` on every tab and backdrop, focus rings, the smallest font).
