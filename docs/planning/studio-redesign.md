# Studio interface redesign: light and dark

The plan for the Studio's new look: two themes, a roomier shell and one redesigned screen per feature. The layout ideas come from niji・journey (user, 2026-12-22); its name, logo and pictures are not used. **Status: approved by the user on 2026-12-22. UX1 to UX13 and UX15 are built; UX14, the light floor, is on `feat/studio-light-floor` and waits for the user to approve its pictures.**

The rounds below replace section U3 of the [upgrade plan](studio-upgrade.md). U1, U2 and U4 (logic and structure) stay as they are.

## What was measured

On `main` at `4549272`, every workspace at 1366x768 and 1920x1080, 2026-12-22.

- **Dark only.** `tokens.css` sets one theme on `:root`; `index.html` and `editor.html` declare `color-scheme: dark`, as do `ui/ui.css`, `project/panel.css` and `skill-viewer.css`.
- **Fixed colours outside the tokens.** 13 places in CSS: `ui/ui.css` (4 shadows, 1 overlay), `vfx/vfx.css` (3), `characters/characters.css` (2), `project/panel.css`, `skill-viewer.css`, `styles/home.css` (1 each). `check-ui.mjs` looks for hex only, so it reports none of them.
- **Fixed colours drawn on canvases** in `motion.ts`, `measure.ts`, `notes.ts`, `avatar/stage.ts` and `avatar/steps/{marks,proportion,sample}.ts`. `sfx/panel.ts` and `vfx/skill.ts` read the tokens, but only when they next draw.
- **The old game's bare selectors leak.** `apps/studio/style.css` styles every `small` (gold, 1.3 px letter spacing) and `kbd` (white on dark). The spacing shows in the command palette and the guide; the white `kbd` text would be unreadable on a light surface.
- **The scrub bar was about 110 px wide at 1366x768** (314 px since PR #23, which built U3.2 and U3.3). The palette lists 230 commands, with locked ones among the first rows.
- **The largest region is wasted in the libraries.** Thư viện SFX and Thư viện VFX show a character who has nothing to do with the work, while the waveform and the 98 effects sit in the bottom panel.

## Concept

| From niji | In the Studio |
|---|---|
| One large prompt bar | One search bar at the top: clips, moves, sounds, effects, characters and commands |
| A labelled side bar in groups | Seven workspaces in three groups: Tạo hình, Diễn và đánh, Thư viện |
| Pictures fill the page | Thư viện VFX and the project list become picture grids in the main region |
| A nearly flat ground, one accent | Neutral surfaces; the accent marks only the chosen item and the one main button of a region |
| Two large cards on an empty Edit page | One empty-state pattern: a picture, a sentence, one or two actions |

Not taken: 16 px body text and wide spacing (the Studio stays at 13 px for tables and lanes); DM Sans (Google Fonts serves it without a Vietnamese set; the Studio keeps system fonts); upper-case labels; controls that appear only on hover.

## Theme

### Values

The names in `tokens.css` stay; each gets a light and a dark value. Text is at least 4.5:1 on all three surfaces and on the selected tint; control borders and timeline marks are at least 3:1.

| Role | Token | Light | Dark |
|---|---|---|---|
| Page, rail | `--st-surface-0` | `#fcfcfd` | `#0d0e12` |
| Panel | `--st-surface-1` | `#ffffff` | `#16171d` |
| Input, inset | `--st-surface-2` | `#eeeff3` | `#21232b` |
| Selected row | `--st-surface-3` | `#fdeae4` | `#3a1a11` |
| Text | `--foreground` | `#22242b` | `#ebecef` |
| Secondary text | `--muted-foreground` | `#5b6070` | `#a3a8b8` |
| Control border | `--st-border-strong` | `#7d8292` | `#747a8c` |
| Accent text | `--st-accent` (new) | `#c42a08` | `#ff7a57` |
| Accent fill, white text | `--st-accent-fill` (new, comes with the main button in UX3) | `#d3300b` | `#cf3a14` |
| Play head, ranges | `--st-highlight` | `#2563c9` | `#7fb0ff` |
| Error | `--destructive` | `#a80f4c` | `#ff86a8` |
| Passed | `--st-ok` (new) | `#0b6e4f` | `#4fd1a1` |
| Warning | `--st-warn` (new) | `#8a5200` | `#f0b354` |
| Marks: hit, swing, cut | `--st-tick-*` | `#c2520a` `#0a78b5` `#666b78` | unchanged |
| Marks: stop, cancel, note, phase | `--st-tick-*` | `#c4265a` `#137a45` `#cf1f45` `#7a4fd6` | unchanged |
| Foot lanes | `--st-foot-l`, `-r` | `#2f66d0` `#b35c00` | unchanged |

Other accents that pass the same checks: Chàm (light `#3a49bd` on `#e9ebfb`, fill `#4656cf`; dark `#a3aeff` on `#1f2349`, fill `#4f5fd8`) and Ngọc (light `#0b6660` on `#ddf2f0`, fill `#0d7670`; dark `#4fd0c6` on `#0f302e`, fill `#0f7a73`).

The vermilion accent is close to a usual error red. Errors therefore use crimson and always carry an icon and words.

### How the look is written

The look is the Studio's own, written with **Tailwind CSS v4** (user, 2026-12-22). It replaces the look of shadcn/ui, which was never a library here: only its variable names, sizes and keyboard patterns were copied into `ui/`.

- **One entry, `styles/tailwind.css`.** Utilities only, without Tailwind's reset, because the game's pages share the document. Tailwind's own palette, sizes and fonts are switched off; the theme names (`bg-panel`, `text-dim`, `bg-fill`, `shadow-glow`…) point at the tokens, so both themes work without `dark:` classes.
- **No framework.** The parts stay plain TypeScript and DOM. The keyboard and focus behaviour stays: it is what makes the Studio usable without a mouse.
- **Part by part.** UX3 moves the kit (`ui/*.ts`); each screen round moves its own stylesheet and deletes what it replaced. Since UX15 every stylesheet's rules are in the layer `studio`, under the utilities, so a class wins over them with no `!important`. What is laid out as one piece (the shell's grid, the timeline's lanes, the kit's parts, the boot screen) stays in stylesheets; small screens' sheets are gone.
- **After niji・journey:** what is chosen is a tinted pill with a hairline and a soft glow of the accent; few border lines; one large rounded input; picture grids with small gaps and rounded outer corners.

### Rules

- **Three settings:** Sáng, Tối, Theo máy. Kept per browser (`aaa_studio_theme_v1`), never in a link, a project or a snapshot.
- **A new module, `ui/theme.ts`,** owns the setting, tells its listeners, and sets `data-theme` on `<html>`. A script that `vite.config.ts` puts first in the head of every page sets it before the first paint. The local API's Content-Security-Policy must allow that script if it ever serves these pages.
- **Commands** `theme.set` (with palette offers) and `theme.next`; a button at the foot of the rail. No new single-letter key.
- **Dark islands.** The dark values hang on `:root[data-theme="dark"], [data-theme="dark"]`, so a part that must stay dark can carry `data-theme="dark"`. None needs it yet: the fight HUD has its own colours, and the layers over the picture are solid cards.
- **Canvases** that belong to a panel take their colours from the tokens and draw again when the theme changes. Marks over the 3D picture (measuring, notes, workshop) keep one set of colours, since the picture does not change.
- **The 3D stage is separate.** Changing the theme does not change the stage, so image comparisons hold. Words: **Giao diện** is the interface theme; **Phông** is the stage's Sáng or Tối.

## Shell

- Regions become rounded cards 8 px apart on the page ground instead of a ruled grid. No region covers another and the page still does not scroll.
- **Rail:** 176 px with labels from 1600 px, 56 px with icons and tooltips below; the user's choice is remembered. Foot: Hướng dẫn, Giao diện.
- **Top bar:** search in the middle; undo, redo, volume, **Bố cục bảng** (replaces three buttons) and Ghi chú on the right. The project button moves to the head of the rail; FPS moves to the status bar; copy link moves to the browser's head.
- **Item name** shows in the browser's head only, and only in workspaces that use an item.
- **Closed bottom panel** keeps its row of tabs visible, so its tools stay one click away.
- **Existing hooks stay.** `data-ui`, `data-cmd` and the `__studio` contract keep their names; what moves keeps an alias for one round.

## Rounds

One branch and one PR per round. Every round: the `studio-ui.mjs` parts it touches plus `a11y` in both themes, screenshots before and after at 1366x768 and 1920x1080 in both themes, the guide, glossary and hooks page in the same PR, and the full gate.

| Round | Scope | Main files | Done when | Needs | Effort |
|---|---|---|---|---|---|
| UX1 | **Two sets of tokens.** Light and dark values; the 13 fixed colours become tokens; the old game's `small` and `kbd` rules are scoped to its own page; `check-ui.mjs` also catches `oklch()`, `rgb()`, `hsl()` and named colours | `styles/tokens.css`, `style.css`, `ui/ui.css`, the skill's `check-ui.mjs`, `tokens.md` | `tokens` part passes with either theme forced; the dark theme has no unintended change | | M |
| UX2 | **Theme switch.** `ui/theme.ts`, first paint, commands, dark islands, canvases | `index.html`, `editor.html`, `vite.config.ts`, `ui/theme.ts`, `ui/theme-switch.ts`, `motion.ts`, `sfx/panel.ts`, `vfx/skill.ts` | Switching keeps the item, clip and playhead, reloads nothing and leaves no old colour on a canvas; no flash on load; the sweep has 0 errors in both themes | UX1 | M |
| UX3 | **Kit, in Tailwind CSS v4.** `styles/tailwind.css`; button levels (one main button per region), pill tabs, chips, cards, sections that fold, one empty state | `styles/tailwind.css`, `vite.config.ts`, `ui/*.ts`, `ui/ui.css`, `ui/kit.css` | No kit part keeps the shadcn look; every empty panel uses the pattern; targets stay at least 24 px; Vietnamese marks fit every control | UX1 | M |
| UX4 | **Shell and search.** The section above; the palette becomes the search bar, grouped by kind, recents first, locked commands last with the reason; sounds and effects load with the first letter typed (U3.1, U3.12) | `ui/shell.ts`, `styles/shell.css`, `ui/palette.ts`, `finder.ts`, `workspaces.ts` | "hong nguyet" lists the move first and opens Kỹ năng VFX; at 1366 the stage is at most 5% smaller than today; F6 reaches every region | UX2, UX3 | L |
| UX5 | **Transport and timeline.** What PR #23 left: camera shots move onto the stage; one speed select (1x, 0,5x, 0,25x); the row hides where nothing plays: the workspace contract says whether it has a transport (`always`, `effect`, `never`) | `workspaces.ts`, `timeline.ts`, `studio.ts`, `ui/shell.ts`, `styles/shell.css` | The scrub is no narrower than the 314 px it has now at 1366x768; no transport shows in a workspace with nothing to play | UX4 | M |
| UX6 | **Dự án and Tài nguyên** (U3.9). Project cards with a picture, asset count and last opened; assets as a filtered grid; drop a GLB or VRM to import; dated backups | `index.html`, `home.ts`, `styles/home.css`, `styles/theme.css`, `project/` | Create, open, import and restore work by keyboard; no raw control left | UX4 | M–L |
| UX7 | **Nhân vật** (U3.10). Picture grid with a list option; four key figures first; rig, sockets and files fold into Kỹ thuật; Khung xương and Wireframe on the stage | `tree.ts`, `characters/`, `rig.ts`, `inspect.ts` | Key figures need no scrolling at 1366x768; no inert button | UX4 | M |
| UX8 | **Xưởng nhân vật.** Two start cards; the strip of seven steps with done, current and locked states; Nhờ agent as each step's main button with progress beside it | `avatar/` | A first character can be created without the guide; the empty message appears once | UX4 | M |
| UX9 | **Hoạt ảnh** (U3.4). Soi clip opens first; the list shows duration only; Chuyển động and Số đo one click away | `inspect.ts`, `motion.ts`, `measure.ts`, `refvideo.ts` | All four tools open in one action from the default layout at 1366x768 | UX5, U2.1 | M |
| UX10 | **Kỹ năng VFX** (with U2.5). A one-row character picker; versions of a move grouped; materials scanned when the picture is held; common settings first, JSON under Nâng cao; So sánh as two pictures with a divider | `shaderlab.ts`, `vfx/player.ts`, `vfx/skill.ts`, `compare.ts`, `vfx/dossier.ts` | From choosing a move to moving its first setting takes at most three clicks | UX5, U2.2 | L |
| UX11 | **Thư viện VFX** (U3.8). The grid in the main region (a field of the workspace contract, shared with UX12); test rooms as a group in it; Thử trên sân opens the 3D view; Vietnamese names with the original in the details | `vfx/library.ts`, `vfx/browser.ts`, `ui/thumbgrid.ts` | At least 12 cards at 1366x768; scrolling holds 60 FPS | UX4 | M |
| UX12 | **Thư viện SFX and volume** (U3.6, U3.11). Waveform and spectrum in the main region; Nghe and Nghe như trong trận; Space plays; the volume layer on the kit | `sfx/`, the volume layer | Pick and hear a sound by keyboard; dragging a level while muted stays muted | UX4 | M |
| UX13 | **Phòng tập and HUD** (U3.5, U3.7). Fighter and opponent cards; one Vào trận button; the stage shows the chosen fighter; Vietnamese HUD in a dark island | `arenas/`, `projects/studio-demo/studio/arena/hud/` | No English text in Phòng tập; stage and card always agree; `tests/practice.mjs` checks both | UX4 | M |
| UX14 | **Light floor.** A light grey floor that blends into the light stage; Phông gains Theo giao diện, off by default | `stagekit/` | The user approves pictures before and after; golden images are retaken in the same PR | UX2, approval | M |
| UX15 | **Everything around.** The last old stylesheets move to utilities and `important` goes; the guide shows the current workspace's keys, searchable, with Mac or Windows names; dialogs, toasts, start-up and error screens in both themes | `guide.ts`, `toast.ts`, `boot-screen.*`, `notes.ts` | The full sweep has 0 errors and no clipped text in both themes at three sizes | all | M |

### Order

1. UX1, then UX2 and UX3, then UX4. Every screen depends on these.
2. UX5.
3. UX6 to UX13 side by side, 4 or 5 sessions at a time. UX9 also waits for U2.1 and UX10 for U2.2. UX7 and UX9 both touch `inspect.ts`: run them one after the other.
4. UX14 after approval, then UX15.

### Risks

- **A light surface beside the picture changes how colours look.** Dark stays complete, and colour work can keep the dark theme with any stage.
- **Tests that know the layout.** The `shell`, `viewport`, `workspaces` and `baseline` parts hold sizes and regions; UX4 updates their expectations and must not loosen them.
- **More checks.** Running `tokens` and `a11y` twice lengthens the gate; run the two themes as separate queued steps.
- **The rules change with the code.** UX1 and UX2 updated `$studio-ui` and `studio-loop-state.md`, which asked for one dark theme; later rounds keep them current.

## Decisions (user, 2026-12-22)

1. **Accent:** Đỏ son.
2. **First start:** follow the computer.
3. **Light floor (UX14):** a light one for the light stage, beside the dark floor approved on 2026-12-20. The user still approves the pictures before it lands.
4. **Thư viện SFX without the 3D stage.** This answers the same question in the upgrade plan.
5. **No shadcn/ui; the Studio's own look in Tailwind CSS v4**, as good as or better than niji・journey.
