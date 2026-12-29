---
name: studio-ui
description: How to build and change the interface of AAA Studio (apps/studio, the Three.js studio of this game) so it stays one consistent tool - labels in English and Vietnamese from the glossary, the kit in apps/studio/ui written with Tailwind CSS v4, tokens instead of colours, every action a command with a key and a palette row, data-* hooks tests rely on, the window.__studio contract, accessibility (axe, keyboard only) and the studio-ui tests. Use this skill whenever you add or change anything a person sees or clicks in the Studio - a panel, tab, button, field, table, dialog, key, command, workspace, VFX room UI, label or message - or rename a hook or a __studio member, or fix an accessibility, contrast, focus or wording problem there, even if the request only says "add a slider", "show X in the inspector" or "the button is too small". Not for the game's own HUD (?qa), 3D content, animation or effects themselves.
---

# AAA Studio interface

## 1. What the Studio is

AAA Studio (`index.html`, `apps/studio/`) is the project's one desktop tool: a docked shell around a WebGL stage where
the user (a single game developer, Vietnamese speaking, working with keyboard and mouse at 1366x768 up to ultra-wide)
looks at characters, rigs, clips, skills, effects and sounds, measures them and writes notes for the agents that build
them. Agents (Claude, Codex) drive it too, through `window.__studio` and headless tests. So every piece of interface has
two users: a person who reads English or Vietnamese and an agent that needs stable hooks.

Eight workspaces on the rail, Alt+1..8: Nhân vật, Xưởng nhân vật, Hoạt ảnh, Kỹ năng VFX, Thư viện SFX, Thư viện VFX,
Phòng tập, Thư viện động tác. Each one names the browser parts, inspector tabs, dock tabs, stage mode and item kinds it shows, and
whether it has the transport row (`apps/studio/workspaces.ts`). The regions are top, rail, browser (Danh mục), viewport, transport, inspector
(Thuộc tính), dock (Công cụ đo) and status, laid as cards 8 px apart. The rail shows the workspaces in three groups
(`RAIL`); Alt+1..8 keep the order of `WORKSPACES`. `docs/studio/guide.md` is the user's guide; read the part you touch.

## 2. Hard rules

These come from the user's standing decisions and from rounds that had to undo the opposite.

- **Two languages, English by default** (user, 2026-12-22). Every label, title, toast, error and aria name is written in
  English through `t("…")` (`apps/studio/lang/index.ts`), with its Vietnamese in `apps/studio/lang/vi.json`; a project's own
  labels use `say(english, vietnamese)` (`packages/project-api/words.ts`). `node tools/test/words.mjs` fails on a text
  without its Vietnamese and on Vietnamese in the code. Whole sentences only: never join two `t()`. Both languages use
  sentence case and the words of the glossary (`references/terms.md`), and both must fit: `studio-ui.mjs screens` finds
  text that is cut off or left in the other language.
- **Names and ids.** Proper names stay as they are: HIYUKI, Tạ Hồi Yến, Tacet Construct, move names, clip codes; in English a
  Vietnamese move name carries its meaning, "Hồng Nguyệt (Crimson Moon)". Mark a clip code `translate="no"` and an English
  move name `lang="en"` (`langOf` in `apps/studio/words.ts`). Address a tab, a dock tab or a workspace by its id
  (`apps/studio/tabnames.ts`, `workspaces.ts`), never by the name on screen. An error in our own words is a `SaidError`.
- **Silent tests.** The user works beside these sessions. Browser tests run headless with `--mute-audio`
  (`launch()` in `tests/lib/studio-page.mjs`); never open a visible tab of the game unmuted, close what you open, stop
  the servers you start. Never change the default audio mix.
- **System fonts.** `--st-font` is the system stack with full Vietnamese marks; download no font.
- **Two themes, one accent.** Sáng and Tối are equals (user, 2026-12-22): look at every change in both. Neutral
  surfaces carry the layout; the red accent marks what is selected and the one main button of a region, other colours only mean something (a state, a
  tick, an error) and never alone. No colour written outside `apps/studio/styles/tokens.css`, no glass (`backdrop-filter`), no text under
  12 px, no uppercase or letter-spacing on Vietnamese.
- **No per-frame DOM writes.** Values that change every frame are written by the frame loop into one fixed text node,
  only when the string differs; everything else goes through the signal store (`apps/studio/ui/store.ts`: `signal`,
  `computed`, `effect`, `text`, `every`). A playing move makes 0 childList records in the panels.
- **No `setInterval`, `prompt()` or `confirm()`.** Poll with `every(shown, fn)` (runs only while the panel shows);
  ask with the kit's dialog (`apps/studio/ui/dialog.ts`).
- **Every action is a command.** A button runs a command from `apps/studio/ui/commands.ts`; its key and its palette
  row come from the same entry. No `onclick` doing work, no `keydown` listener of your own.
- **A component lands with its first use.** Do not add a kit component, token or helper nobody uses yet
  (`node tools/test/deadcode.mjs` fails on an unused export).
- **Docs land with the code.** Change `docs/studio/guide.md`, `docs/development/studio-hooks.md` or `docs/development/testing.md` in the same commit
  as the behaviour they describe; `node tools/test/docs.mjs` checks the paths and links.
- **Keep line endings.** Some files are CRLF or mixed (`apps/studio/timeline.ts`, `apps/studio/api.ts`,
  `apps/studio/studio.css`). Edit them as bytes; never let a tool rewrite a whole file's endings.

## 3. Tokens

Read `references/tokens.md` before styling anything. In short: every colour has a light and a dark value
(`--background`, `--card`, `--muted-foreground`, `--border`, `--ring`), Studio tokens `--st-surface-0..3`,
`--accent` for hover, `--st-accent` for the mark of what is selected, `--st-border-strong` for control borders (3:1), `--st-focus` 2 px rings on everything focusable, `--st-text-xs..xl`,
`--st-space-1..8`, `--st-control-sm|md|lg` (24 px is the smallest target), `--st-motion` (0 under reduced motion).

## 4. Components

The look is the Studio's own, in **Tailwind CSS v4** (user, 2026-12-22): `apps/studio/styles/tailwind.css` turns the tokens
into utilities (`bg-panel`, `bg-inset`, `bg-tint`, `text-fg`, `text-dim`, `text-accent`, `border-line`, `border-edge`,
`bg-fill`, `shadow-glow`, `shadow-float`, `rounded-pill`, `text-xs..xl`). Tailwind's own colours, sizes and fonts are off:
`bg-red-500` or `text-base` makes no rule.

- **New markup carries utilities** in its `class`, each written whole; the build reads the source, so a joined name
  (`"bg-" + x`) is never found. No arbitrary colours (`bg-[#…]`), no `dark:`: the tokens change with the theme.
- **A kit part that a screen sizes or places** has its look in `ui/ui.css` with `@apply`, under its `ui-*` class.
- **Every stylesheet's rules are in `@layer studio`** (`styles/tailwind.css` names the order), under the utilities: a class
  on an element wins over any rule there, with no `!important`. `check-ui.mjs` reports a rule outside it. When you move a
  part to utilities, delete its old rules.
- **What is chosen** is `bg-tint text-accent` with `shadow-glow` (a pill) or `--st-mark` (a row).

The kit is `apps/studio/ui/` (plain DOM; the keyboard and focus behaviour of the WAI-ARIA patterns). Build with it;
copy its patterns if you need a new one, and add the new one there.

| Need | Use | Notes |
|---|---|---|
| Any element | `h(tag, attrs, children)` from `dom.ts` | `data: {...}` sets `data-*`; `class`, `aria-*`, `hidden` |
| A button | `button({ cmd, label?, icon?, variant?, size? })` (`button.ts`) | sets `data-cmd`; icon-only needs `label` and a title. `default` is the main button: one a region; the rest `outline`, `secondary` or `ghost` |
| Nothing to show yet | `emptyState({ icon, say, actions })` (`bits.ts`) | one sentence that says what to do, at most two buttons; `compact` in a list or a table |
| On/off | `toggle`, `toggleGroup`, `switchControl`, `checkbox` (`toggle.ts`), `pressed(btn, on)` (`field.ts`) | `aria-pressed` / `role=switch` |
| Text, a number, a colour | `field`, `searchField`, `numberField`, `numbersField`, `colorField` (`field.ts`), `slider` (`slider.ts`) | Enter commits, arrows step, the edit goes into the history. A slider that only goes to a place (a scrub bar) says `seeks` |
| Something else to drag to a value | `drag(el, e, { move, end, cancel })` (`gesture.ts`) | Esc, a drag that is broken off and a locked control give the first value back; it is one step or none. `gone` (also of `slider` and `numberField`) says that what it moves was taken out meanwhile |
| A choice | `select` (`select.ts`), `selectField` (`field.ts`), `dropdown`, `contextMenu` (`menu.ts`) | the Radix keyboard model |
| Tabs | `tabs` (`tabs.ts`) | one Tab stop, arrows move, `data-value` is the id |
| A table | `dataTable({ id, columns })` (`table.ts`) | sortable headers, flags carry an icon and a reason |
| Marks on a time line | `timelineLanes` (`lanes.ts`) | the dock's Dòng thời gian |
| A grid of pictures | `thumbGrid` (`thumbgrid.ts`) | |
| A long job | `startTask(label, total)` (`tasks.ts`) | shows progress and a Dừng (`task.cancel`) |
| Ask or confirm | `dialog` (`dialog.ts`) | focus trapped, Esc closes, returns focus |
| A hint | `tooltip` (`tooltip.ts`) | never the only place a meaning lives |
| Something folded away | `h("details", { data: { fold } }, h("summary", …), …)` | `fold.ts` brings what the user opens into sight |
| Small pieces | `badge`, `kbd`, `card`, `separator`, `skeleton`, `scrollArea`, `progress` (`bits.ts`) | |
| A resizable split | `splitter` (`splitter.ts`), `resizable.ts` | 8 px a key, `aria-valuenow` |

The shell (`shell.ts`) owns the regions, panels, tab rows and F6 order. The palette (`palette.ts`) and the keymap
(`keymap.ts`) read the command table; the guide (`apps/studio/guide.ts`, key ?) is drawn from it too.

## 5. Regions and `data-ui`

Read `references/hooks.md` when you add something a test could select, and `docs/development/studio-hooks.md` before renaming or
removing one. The shell sets `data-ui="top|rail|browser|viewport|transport|inspector|dock|status"`,
`data-ui="ws:<id>"` on rail tabs, `tab:<name>` / `dock:<name>` on tabs, `panel:<id>` on panel switches and floating
layers. Rows carry a stable id (`data-item`, `data-clip`, `data-fx`, `data-uniform`), never just their words.
Classes are styling and are renamed freely.

## 6. Terms

`references/terms.md` is the glossary and the source of `scripts/check-ui.mjs`'s word check. Use its words for
workspaces, regions and actions (Hình nộm, Đấu thủ tạm, Danh mục, Thuộc tính, Công cụ đo, Đo tất cả, Dừng, Hủy).
A new word: add a row in the same commit. The old game's English labels (Combat Test, Reset Fight...) never show
inside `#studio`; `apps/studio/words.ts` translates the old buttons the Phòng tập reuses.

## 7. The `__studio` contract

`window.__studio` (`apps/studio/api.ts`, the v1 members in `apps/studio/mount/handle.ts` and `apps/studio/studio.ts`) is how
tests and agents drive the page: `commands`, `ui`, `choose`, `fx`, `tl`, `now`, `snapshot`/`restore`/`link`, `history`, `tasks`, `palette`.
`version` is `"3.0.0"`; the locked members are in `tests/contracts/studio-api.json`.

To drop or rename a member or hook: keep the old one as an alias for one round (comment which round removes it), move
every caller in `apps/`, `packages/`, `projects/`, `pipelines/`, `tests/`, `tools/` and the skills' scripts; then remove the alias, bump the major version in
`api.ts` and the version the `keys` part expects, and edit the contract file's `about`, all in one commit. Full steps:
`docs/development/studio-hooks.md`.

## 8. Keymap and scopes

One capture listener (`keymap.ts`) runs commands by their `keys` and `scope`:

- `global`: anywhere but text fields, `viewport`: the stage or the transport has focus, `list`: a list or tree has
  focus, `text`: also inside text fields (Esc, F6, Ctrl+Enter), `captured`: also while somebody else has the keys
  (`apps/studio/arenas/hands.ts`), the fight of the Phòng tập or a moveset (M, Ctrl+S). `room` and `set`: only while
  that one has them (Esc, by a command of each).
- What means "the page does not have the keys" asks `hands.who`, what means the fight itself asks `mode.captured`.
- Single-character keys (Space, R, N, M, J, ?, 1 2 3) can be turned off by the user (`keys.single`, the guide's switch,
  WCAG 2.1.4); every action must also be reachable from Ctrl+K. A command whose run takes an argument needs an
  `offer(id, choices)` in `palette.ts` terms, or it shows locked ("dùng từ nút") in the palette. A long list of names
  goes in with `find(id, …)` instead (`apps/studio/finder.ts`): listed only while something is typed.
- Before taking a key, list the existing ones: `node tools/studio/keys-doc.mjs <build>` compares the guide with the
  table in `docs/studio/guide.md`; `--write` rewrites that table after you add or change a key.
  The fight's own keys (W A S D E Q F X R T) are not in it: no new command takes one, since a hand that comes from the
  Phòng tập would press it (*tests/browser/practice.mjs* of Studio Demo, in its private repository).

## 9. Recipes

**A command.** `commands.add({ id: "area.verb", title: "Việc nó làm", group: "<nhóm của hướng dẫn>", keys?, scope?,
enabled?, run(args) })` next to the code it drives. Give it a button with `button({ cmd: id })` or `bind(el, id)`;
if it takes an argument, `offer(id, () => [{ args, label }])`. Run the `keys` part (every shown button names a command).

**A panel in an existing tab.** `sh.tabs.inspector.pane("<Tab>")` or `sh.tabs.dock.pane("<Tab>")` gives the pane;
`shownSection("<Tab>")` is a signal that is true only while it shows: compute and poll only then
(`every(shown, draw)`). Build rows with the kit; write text only when it changed.

**A dock or inspector tab.** Add the name to the `inspector` or `dock` list of each workspace that shows it in
`apps/studio/workspaces.ts` (that list is the order of the tab row), fill its pane as above, add the term if it is new,
and list it in `docs/studio/guide.md`. `__studio.ui.show("dock:<Tab>")` opens it; the `workspaces` part checks contracts.

**A workspace.** A new entry in `WORKSPACES` (`id`, `label`, `icon` from `icons.ts`, `browser` parts, `inspector`,
`dock`, `stage`, `items`); its command `ws.<id>` and Alt key come from its place in that list (`apps/studio/mount/commands.ts`).
Its parts go in a module of their own in `apps/studio/mount/`, called from `mount()` in `apps/studio/studio.ts`; what it puts on or takes off
the stage goes in `enter` and `leave` of `onWorkspace()` (`apps/studio/mount/router.ts`). Update `docs/studio/guide.md`, the
`workspaces` and `shell` parts' expectations and the a11y states (`WORKSPACE_IDS` in `tests/lib/studio-ui-a11y.mjs`).

**A VFX room through LabHost.** A room is a `LabHost` (`apps/studio/vfx/labhost.ts`): `mount(el, ctx)` builds in the
element it is given, dresses the shared stage with `ctx.stage.dress()` (no backdrop of its own), `unmount()` frees
everything; the project lists its rooms and loaders in its effects capability (`EffectsCapability.rooms`, `castRoom`;
[project API](../../../docs/architecture/overview.md#project-api)), each room its own chunk. Its
buttons and sliders go through `labShell` so they become `Phòng` commands. The effect itself belongs to the
`aaa-combat-vfx` skill; this skill covers only its controls.

## 10. Testing

Build into your own folder (`npx vite build --outDir work/<name>`), never `dist/`, then queue each browser test on its
own: `LOCK_NAME=<name> bash tools/test/queued.sh node tests/studio-ui.mjs work/<name> <part>` (frame-time tests
`tests/studio.mjs` and `tests/studio-lab.mjs` with `LOCK_EXCLUSIVE=1`). The helpers in `tests/lib/studio-page.mjs`:
`launch` (headless, muted), `show`/`toggle`/`has` through `__studio.ui`, `closeLayers`, `metrics`, `mutations`,
`requests`.

| Part of `tests/studio-ui.mjs` | Checks |
|---|---|
| `keys` | the `__studio` contract, `data-cmd` on every button, focus and Tab, the M key, no key conflicts |
| `tokens`, `tokens dark` | axe colour contrast on every tab and backdrop, focus rings, smallest font, theme pairs, in each theme |
| `theme` | first paint, the switch keeps state and picture, the rail's button, following the computer, canvases drawn again |
| `shell`, `viewport` | regions at 1024x768, 1366x768, 1920x1080, 2560x1080 (and 3440x1440): no overlap, no page scroll, splitters, F6 |
| `workspaces` | the eight contracts, Alt+1..8, links |
| `dock`, `fields`, `state` | tables and lanes, inspector controls and undo, snapshots and the palette |
| `a11y`, `a11y dark` | axe wcag2a/aa, 2.1 aa, 2.2 aa on 12 states (8 workspaces, dialog, palette, popover, direct control): 0 serious or critical; the old English words absent |
| `keyboard` | the main tasks with keys only, 0 mouse events, the key count; the docs key table equals the guide |
| `baseline` | DOM mutations, layouts and style recalcs per second while three moves play |

The mutation budget: 0 childList records in the panels while a move plays, the Perf HUD at most 40 records in 10 s
(`tests/studio-workshops.mjs`), and the `baseline` numbers should not rise. Also run `npx tsc --noEmit`,
`node tools/test/deadcode.mjs`, `node tools/test/docs.mjs`, `node tools/test/studio-hooks.mjs` and `node .agents/skills/studio-ui/scripts/check-ui.mjs`
(colours in CSS and in TypeScript, unknown tokens, backdrop-filter, small fonts, uppercase or letter-spacing, setInterval, prompt, confirm, glossary words; exit 1
on any).
The whole gate is `tools/test/suite.sh`.

## 11. Before you commit

- [ ] Words from `references/terms.md`; proper names and clip codes marked (`translate="no"`, `lang="en"`).
- [ ] Every new control runs a command; new keys have a scope, show in the guide, and `keys-doc.mjs --write` ran.
- [ ] A command with an argument has a palette offer.
- [ ] Tokens only; `check-ui.mjs` reports 0.
- [ ] Nothing written per frame; polls run only while their panel shows.
- [ ] New hooks are `data-*` with stable ids and are in `docs/development/studio-hooks.md` (`node tools/test/studio-hooks.mjs`); renamed ones keep an alias a round.
- [ ] `tsc`, `deadcode.mjs`, `docs.mjs` pass; the `studio-ui.mjs` parts you touched pass, plus `a11y` for anything visible.
- [ ] Docs changed with the code; each file's line endings kept; only your own files staged, by path.
