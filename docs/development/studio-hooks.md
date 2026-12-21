# Studio interface hooks

What tests, tools and agents hold on to in the Studio page: `data-*` attributes, the `window.__studio` contract and the rules for changing them. Class names (`.st-*`, `.sh-*`, `.ui-*`) are for styling only and may change; a script that needs an element uses one of the hooks below or asks `__studio`. The [studio-ui](../../.agents/skills/studio-ui/SKILL.md) skill guides agents doing interface work to keep these hooks. How to use the interface: [Studio guide](../studio/guide.md).

## Regions and panels: `data-ui`

| Hook | What it is |
|---|---|
| `[data-ui="top"]`, `rail`, `browser`, `viewport`, `transport`, `inspector`, `dock`, `status` | The eight regions of the fixed shell (`apps/studio/ui/shell.ts`). A visible region has `data-open="true"`. |
| `[data-ui="ws:<id>"]` | A workspace tab on the rail: `character`, `charakuru`, `animation`, `vfx`, `sfx`, `library`, `arena`. `#studio` carries the open workspace in `data-ws`. |
| `[data-ui="tab:<tên>"]`, `[data-ui="dock:<tên>"]` | A tab of the **Thuộc tính** (Properties) panel or of the bottom panel, by its Vietnamese name (`tab:Shader`, `dock:Hiệu năng`); the open tab has `aria-selected="true"`. Its content is `section[data-pane="<tên>"]`. |
| `[data-ui="panel:<id>"]` | The show/hide button of a panel in the top bar (`browser`, `inspector`, `dock`) and the floating layers (`panel:scene`, `panel:audio`). |
| `[data-part="<phần>"]` | A part of the **Danh mục** (Catalog) panel that the workspace contract shows (`tree`, `picker`, `clips`, `moves`, `rooms`, `charakuru`, `sfx`, `practice`; `apps/studio/workspaces.ts`). |
| `[data-ui="palette"]` | The content of the Ctrl+K command palette, inside its dialog. |

These ids are exactly the ids that `__studio.ui.show(id)` accepts. The hooks of the old drawers (the drawer and Lab attributes, the old class of the **Thuộc tính** panel, the ids `tab:Lab`, `tab:Cảnh`, `dock:Rig`) have been removed; use `panel:dock`, `panel:scene`, `tab:Rig`.

## Buttons and rows

| Hook | What it is |
|---|---|
| `[data-cmd="<id>"]` | Every Studio button that runs a command from `apps/studio/ui/commands.ts`; the attribute is the command id (`play.toggle`, `perf.measureAll`). The `keys` part of `tests/studio-ui.mjs` reports an error when a visible button lacks it. |
| `[data-act="<việc>"]` | A bar button whose command takes no item: `play`, `back`, `fwd`, `loop`, `still`, `spin`, `dummy`, `again`, `hud`, `single-keys`, `practice` (enter **Phòng tập**, the practice room), `leave` (leave control), `place` (**Đặt vào cảnh**, place in scene), `measure-run`, `measure-set-tall`, `ref-file`, `ref-follow`, `ref-match`, `ref-diff`. |
| `[data-item="<id>"]`, `[data-kind="<loại>"]` | A row of the item tree (`hiyuki`, `tacet`, `w:xuyen-vu`…) and its kind. |
| `[data-clip="<tên>"]` | A row of the clip list; the text is the clip id, with `translate="no"`. |
| `[data-fx="<id>"]` | A row of the move list (`E`, `R`, `chain`); `[data-slow]`, `[data-loop]` are the row's small buttons. |
| `[data-cmd="practice.hoiYen"]` | Bring Tạ Hồi Yến onto the stage before taking direct control (any other item fights as the stand-in). |
| `[data-shot]`, `[data-speed]`, `[data-arena]`, `[data-ground]`, `[data-opponent]` | Camera angle, speed, test backdrop, **Sáng** and **Tối** (light and dark) of the shared stage, the **Phòng tập** opponent. |
| `[data-uniform="<tên>"]` | A uniform row in the Shader tab; its number field is `input[type=number]`. |
| `[data-table="<id>"]`, `th[data-col]` | A table of the component set (`apps/studio/ui/table.ts`): `perf`, `marks`, `compare`, `footlocks`…; sortable column headers. |
| `[data-stat="<tên>"]` | A number in the **Sổ nhân vật** (character sheet) (`triangles`, `bones`, `meshes`…), exactly as shown. |
| `[data-sfx="<id>"]` | A row of the **Thư viện SFX** (SFX library). |
| `[data-value]` | A tab of the Tabs component carries its id here (`apps/studio/ui/tabs.ts`). |
| `[data-state]` | The open, closed, selected or checked state of the component set (the way Radix writes it). |
| `.st-guide section[data-src="keymap"]` | A part of the guide card built from the command table (`apps/studio/guide.ts`); `data-src="other"` for the mouse and the components' keys. |

## Page state

- `canvas[data-ready]`: the first frame has been drawn; after that, `await __studio.ready` (`{ item, set }`).
- `<html>` carries `data-studio-item`, `data-studio-shot`, and, when a clip or move is on the timeline, `data-studio-clip`, `data-studio-fx`.
- `#mute` (top bar) and `localStorage.vesper_audio_mix_v1.muted`: tests mute before playing anything.

## `window.__studio`

`__studio.version` is `"3.0.0"`. The members that tests and tools call are locked in `tests/contracts/studio-api.json` and checked with `node tests/studio-ui.mjs <build> keys`. Version 2 added `version`, `commands`, `ui`, `tasks`, `history`, `snapshot`, `restore`, `link` and `palette` (`apps/studio/api.ts`); version 3 dropped `safe` (the viewport box is `__studio.ui.viewport()`, a `DOMRect`).

Members new scripts often need:

- `__studio.commands.list()`, `has(id)`, `run(id, args)`: everything the Studio does, exactly what a button or key runs.
- `__studio.ui.list()`, `show(id)`, `toggle(id)`, `has(id)`, `viewport()`, `workspace()`.
- `__studio.choose(id)`, `fx(id)`, `tl` (the timeline: `pick`, `seek`, `step`, `clip`, `stopped`, `fps`), `now()`.
- `__studio.snapshot()`, `restore(s)`, `link()`; `__studio.palette.open()`, `find(text)`, `run(id)` (runs a row by the id that `find` returns).
- `__studio.history.undo()`, `redo()`, `list()`; `__studio.tasks.list()`, `cancel(id)`.

### Changing the contract

1. **Add** a member or a hook: add it, record its name here and in `docs/studio/guide.md`, and use it in the test that covers that part.
2. **Rename or remove** one: keep the old name as an alias for one round, with a comment saying which round will remove it; move every call site in `apps/`, `packages/`, `projects/`, `pipelines/`, `tests/`, `tools/` and the skills' scripts to the new name.
3. **Remove the alias**: bump the major version of `__studio.version` in `apps/studio/api.ts`, update `tests/contracts/studio-api.json` (the `about` field records what was removed and when) and the version the `keys` part expects, in the same commit. After that, `grep -rn "<tên cũ>" apps packages projects pipelines tests tools` returns 0 lines.
