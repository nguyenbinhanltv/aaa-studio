# Studio hooks

What tests, tools and agents hold on to in the Studio's page: the `data-*` attributes, the `window.__studio` contract and
the rules for changing either (Studio v3 F2, v2's L8). Class names (`.st-*`, `.sh-*`, `.ui-*`) are styling and may change;
a script that needs an element uses one of the hooks below or asks `__studio`. The skill
[studio-ui](../../.agents/skills/studio-ui/SKILL.md) tells agents how to build interface that keeps them.

## Regions and panels: `data-ui`

| Hook | What it is |
|---|---|
| `[data-ui="top"]`, `rail`, `browser`, `viewport`, `transport`, `inspector`, `dock`, `status` | The eight regions of the docked shell (`apps/studio/ui/shell.ts`). A region that shows has `data-open="true"`. |
| `[data-ui="ws:<id>"]` | A workspace's tab on the rail: `character`, `charakuru`, `animation`, `vfx`, `sfx`, `library`, `arena`. `#studio` carries the open one as `data-ws`. |
| `[data-ui="tab:<name>"]`, `[data-ui="dock:<name>"]` | A tab of the inspector or of the dock, by its Vietnamese name (`tab:Shader`, `dock:Hiệu năng`); `aria-selected="true"` on the open one. Its panel is `section[data-pane="<name>"]`. |
| `[data-ui="panel:<id>"]` | The top bar's panel switches (`browser`, `inspector`, `dock`) and the floating layers (`panel:scene`, `panel:audio`). |
| `[data-part="<part>"]` | A part of the browser that a workspace's contract shows (`tree`, `picker`, `clips`, `moves`, `rooms`, `charakuru`, `sfx`, `practice`; `apps/studio/workspaces.ts`). |
| `[data-ui="palette"]` | The Ctrl+K palette's content, inside its dialog. |

The ids are the same as `__studio.ui.show(id)` takes. The old drawers' hooks (the drawer and Lab attributes of the
first Studio, the inspector's old class and the old ids `tab:Lab`, `tab:Cảnh`, `dock:Rig`) went in Studio v3 F2.

## Controls and rows

| Hook | What it is |
|---|---|
| `[data-cmd="<id>"]` | Every button of the Studio runs one command of `apps/studio/ui/commands.ts`; the attribute is its id (`play.toggle`, `perf.measureAll`). `tests/studio-ui.mjs` part `keys` fails on a shown button without one. |
| `[data-act="<what>"]` | A control of a bar whose command takes no item: `play`, `back`, `fwd`, `loop`, `still`, `spin`, `dummy`, `again`, `hud`, `single-keys`. |
| `[data-item="<id>"]`, `[data-kind="<kind>"]` | A row of the item tree (`qing`, `suhsin`, `w:jian`…) and its kind. |
| `[data-clip="<name>"]` | A row of the clip list; its words are the clip code with `translate="no"`. |
| `[data-fx="<id>"]` | A row of the move list (`E`, `R`, `chain`); `[data-slow]`, `[data-loop]` its small buttons. |
| `[data-cmd="practice.fighter"]`, `[data-cmd="practice.hoiYen"]` | Bring Qingxiao or Tạ Hồi Yến onto the stage before taking direct control. |
| `[data-shot]`, `[data-speed]`, `[data-arena]`, `[data-ground]`, `[data-opponent]` | Camera shots, speeds, test backdrops, the shared stage's Sáng and Tối, the Phòng tập's opponents. |
| `[data-uniform="<name>"]` | A uniform's row in the Shader tab; its number box is `input[type=number]`. |
| `[data-table="<id>"]`, `th[data-col]` | A table of the kit (`apps/studio/ui/table.ts`): `perf`, `marks`, `compare`, `footlocks`…; sortable headers. |
| `[data-stat="<name>"]` | A number of the Sổ nhân vật (`triangles`, `bones`, `meshes`…), as written. |
| `[data-sfx="<id>"]` | A row of the Thư viện SFX. |
| `[data-value]` | A tab of the kit's Tabs component carries its id there (`apps/studio/ui/tabs.ts`). |
| `[data-state]` | The kit's open, closed, active and checked states (as Radix writes them). |
| `.st-guide section[data-src="keymap"]` | A section of the guide made from the command table (`apps/studio/guide.ts`); `data-src="other"` for the mouse and component keys. |

## Page state

- `canvas[data-ready]`: the first frame is drawn; then `await __studio.ready` (`{ item, set }`).
- `<html>` carries `data-studio-item`, `data-studio-shot`, and while a clip or move is on the bar `data-studio-clip`, `data-studio-fx`.
- `#mute` (top bar) and `localStorage.vesper_audio_mix_v1.muted`: tests mute before anything plays.

## `window.__studio`

`__studio.version` is `"3.0.0"`. The members tests and tools call are locked in `tests/contracts/studio-api.json` and
checked by `node tests/studio-ui.mjs <build> keys`. Version 2 added `version`, `commands`, `ui`, `tasks`, `history`,
`snapshot`, `restore`, `link` and `palette` (`apps/studio/api.ts`); version 3 dropped `safe` (the viewport cell is
`__studio.ui.viewport()`, a `DOMRect`).

The ones a new script needs most:

- `__studio.commands.list()`, `has(id)`, `run(id, args)`: every action of the Studio, the same a button or a key runs.
- `__studio.ui.list()`, `show(id)`, `toggle(id)`, `has(id)`, `viewport()`, `workspace()`.
- `__studio.choose(id)`, `fx(id)`, `tl` (the timeline: `pick`, `seek`, `step`, `clip`, `stopped`, `fps`), `now()`.
- `__studio.snapshot()`, `restore(s)`, `link()`; `__studio.palette.open()`, `find(text)`, `run(id)` (a row by the id `find` gives, Studio v3 F1).
- `__studio.history.undo()`, `redo()`, `list()`; `__studio.tasks.list()`, `cancel(id)`.

### Changing the contract

1. **Adding** a member or a hook: add it, name it here and in `docs/studio/guide.md`, and use it in the test that covers it.
2. **Renaming or dropping** one: keep the old name as an alias for one round, with a comment naming the round that takes
   it away; move every caller in `apps/`, `packages/`, `projects/`, `pipelines/`, `tests/`, `tools/` and the skills' scripts to the new name.
3. **Taking the alias away**: bump the major version of `__studio.version` in `apps/studio/api.ts`, edit
   `tests/contracts/studio-api.json` (its `about` says what went and when) and the version the `keys` part expects,
   in the same commit. `grep -rn "<old name>" src tests tools` gives 0 lines after it.
