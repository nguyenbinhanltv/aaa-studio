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
| `section[data-ui="toasts"]` | The messages' live region (U1.3, `apps/studio/toast.ts`): outside `#studio`, `aria-live="polite"`, named "Thông báo", made at start-up and kept; never inert under a dialog. `[data-paused]` while the mouse is over it or the focus is in it. Each message is `.st-flash` with `data-ms` (how long it stays, ms), `data-kind="error"` and `role="alert"` for an error, and at most one button. |
| `[data-lazy="loading\|failed"]` | U1.2 (`apps/studio/ui/lazy.ts`): in a pane whose part comes in its own chunk (the **Thư viện** grid, **Hồ sơ**, **Thư viện SFX**), the line while it loads, and the `role="alert"` block "Không mở được …" with **Thử lại** (`data-cmd` `lib.load`, `dossier.load`, `sfx.load`) when it did not. |
| `[data-fail="<id>"]` | U1.2: in **Hiệu ứng**, the `role="alert"` block of a reference card whose file did not load, with **Thử lại** (`data-cmd="lib.pick"`). |
| `[data-ui="avatar-steps"]`, `[data-ui="avatar-frame"]` | **Xưởng nhân vật**: the strip of steps at the top of the viewport cell and the frame at its foot (`apps/studio/avatar/workspace.ts`). On steps Nguồn and Ảnh the frame fills the viewport under the strip (`data-wide`). |
| `[data-ui="avatar-sheet"]` | The tools of steps 1 to 3 inside the frame (`apps/studio/avatar/steps/`); each step's part is `[data-pane="source"]`, `"images"` or `"candidates"`, here and in the Bước pane (`.av-s13-pane`). |

These ids are exactly the ids that `__studio.ui.show(id)` accepts. The hooks of the old drawers (the drawer and Lab attributes, the old class of the **Thuộc tính** panel, the ids `tab:Lab`, `tab:Cảnh`, `dock:Rig`) have been removed; use `panel:dock`, `panel:scene`, `tab:Rig`.

## Buttons and rows

| Hook | What it is |
|---|---|
| `[data-cmd="<id>"]` | Every Studio button that runs a command from `apps/studio/ui/commands.ts`; the attribute is the command id (`play.toggle`, `perf.measureAll`). The `keys` part of `tests/studio-ui.mjs` reports an error when a visible button lacks it. |
| `[data-act="<việc>"]` | A bar button whose command takes no item: `play`, `back`, `fwd`, `loop`, `still`, `spin`, `dummy`, `again`, `hud`, `single-keys`, `practice` (enter **Phòng tập**, the practice room), `leave` (leave control), `place` (**Đặt vào cảnh**, place in scene), `measure-run`, `measure-set-tall`, `ref-file`, `ref-follow`, `ref-match`, `ref-diff`. |
| `[data-item="<id>"]`, `[data-kind="<loại>"]` | A row of the item tree (`hiyuki`, `tacet`, `w:xuyen-vu`…) and its kind. A character finished in **Xưởng nhân vật** is `avatar:<c_id>` (round A8), of kind `character`. |
| `[data-versions="<item>"] [data-version="<n>"]` | **Sổ nhân vật**, the **Phiên bản** row of a character finished in Xưởng nhân vật (round A8): one button per finished VRM version, newest first, running `char.version` with `{item, version}`; `aria-pressed="true"` the version in use. |
| `[data-clip="<tên>"]` | A row of the clip list; the text is the clip id, with `translate="no"`. |
| `[data-fx="<id>"]` | A row of the move list (`E`, `R`, `chain`); `[data-slow]`, `[data-loop]` are the row's small buttons. |
| `[data-cmd="practice.hoiYen"]` | Bring Tạ Hồi Yến onto the stage before taking direct control (any other item fights as the stand-in). |
| `[data-shot]`, `[data-speed]`, `[data-arena]`, `[data-ground]`, `[data-opponent]` | Camera angle, speed, test backdrop, **Sáng** and **Tối** (light and dark) of the shared stage, the **Phòng tập** opponent. |
| `[data-act="lane-scrub"]` | U3.3: the range input in frames over the ruler and the lanes of **Dòng thời gian** (`.ui-lanes-scrub`; a press or drag seeks, arrows step). |
| `[data-uniform="<tên>"]` | A uniform row in the Shader tab; its number field is `input[type=number]`. |
| `[data-table="<id>"]`, `th[data-col]` | A table of the component set (`apps/studio/ui/table.ts`): `perf`, `marks`, `compare`, `footlocks`…; sortable column headers. |
| `[data-stat="<tên>"]` | A number in the **Sổ nhân vật** (character sheet) (`triangles`, `bones`, `meshes`…), exactly as shown. |
| `[data-sfx="<id>"]` | A row of the **Thư viện SFX** (SFX library). |
| `.st-notes [data-note="<id>"]` | A card of the **Ghi chú** tab (U1.5, `apps/studio/notes.ts`), `data-status` its state (`new`, `working`, `fixed`, `done`, `reopened`). Its first button is the row (`[data-cmd="notes.go"]`, **Về chỗ ghi chú**); then `notes.accept`, `notes.reopen`, `notes.link` or `notes.dismiss` as the state allows. The filters are `[data-filter="<filter>"]`. |
| `[data-rows="<selector>"]` | On a list the arrows move in (`apps/studio/ui/keymap.ts`): the rows they step between when a row holds more than one button (`.st-notes` sets `.st-notecard-go`). |
| `[data-value]` | A tab of the Tabs component carries its id here (`apps/studio/ui/tabs.ts`). |
| `[data-state]` | The open, closed, selected or checked state of the component set (the way Radix writes it). |
| `.av-row[data-avatar="<id>"]` | A character in **Xưởng nhân vật**'s Danh mục; `data-step` is its step, `data-job` the agent's stage while it has a request (`copied`, `lock`, `run`, `failed`), `aria-pressed="true"` the chosen one. |
| `.av-request[data-stage]` | The **Nhờ agent** dialog (round A7, `apps/studio/avatar/requests.ts`, outside `#studio` like every dialog): `data-stage` is `preview` before the copy and `copied` while it waits. Inside: `[data-field="request-text"]` the editable text, `[data-act="reset-request"]` **Đặt lại**, `[data-act="copy-request"]` **Chép lời nhờ**, `.av-request-error` the refusal, `[data-field="request-copy"]` the text to copy by hand when the clipboard failed; while waiting `[data-act="recopy"]`, `[data-act="withdraw"]` **Rút lại**, `[data-act="hide"]` **Đóng**. |
| `.av-notice[data-notice]` | The request's state in the Bước pane and in Tiến trình (`.av-current`): `copied`, `working`, `failed`, `stale` (past the time limit); `.av-notice-text` its line, `.av-error` the agent's reason; buttons `[data-act="recopy"]`, `[data-act="stop"]` (**Rút lại**, **Dừng việc** or **Đóng lỗi**), `[data-act="close"]` (**Đóng việc**, only when stale). `[data-field="request-copied"]` is the copied text in Tiến trình. |
| `[data-slot="free-request"]` | The free request on **Đã xong**: `button[data-skill="color\|shape\|sway\|face\|other"]` the kind of change (`aria-pressed`), `[data-field="free-text"]` its words, the switch **Gửi kèm ảnh màn hình hiện tại**. |
| `.av-stepbtn[data-step="<bước>"]` | A step of the strip: `source`, `images`, `candidates`, `proportion`, `rig`, `expressions`, `review`, `finished`. `data-state` is `current`, `done` or `ahead`; the step on view has `aria-pressed="true"`, the character's step `aria-current="step"`. |
| `[data-ask="<việc>"]` | A **Nhờ agent** button in the Bước tab, by request kind: `images`, `image-fix`, `models`, `regenerate`, `materials`, `rig`, `expressions`, `expressions-redo`, `free`. |
| `[data-act="source-drop"]`, `[data-source="size"]` | Step Nguồn: the drop zone (click to choose a file) and the picture's size in the Bước pane. |
| `.av-fig[data-image="<key>"]`, `.av-ghost[data-image="<key>"]` | Step Ảnh: an image of the sheet (`source`, `head-front` … `body-back`) and the empty frame of one not drawn yet. |
| `[data-tool="<id>"]`, `[data-color="#rrggbb"]`, `.av-svg[data-tool]` | Step Ảnh, one image open: the marking tools (`select`, `pen`, `ring`, `arrow`, `pin`, `erase`), the three colours, and the drawing layer with the tool in use (`none` when read-only). |
| `.av-note[data-mark="<id>"]`, `textarea[data-note="<id>"]`, `.av-mk[data-mark="<id>"]` | Step Ảnh: a mark's note in **Chỗ cần sửa**, its text box, and the mark drawn over the image. |
| `[data-mesh="status"]`, `[data-part="head"\|"body"]`, `[data-stat="v"\|"t"\|"m"]` | Step Kiểm mesh: the line under the mesh tools, the part buttons (and the two **Dựng lại** buttons, with `data-ask="regenerate"`), the vertex, triangle and material counts. |
| `[data-field="features"]`, `[data-info="<khóa>"]` | **Đặc điểm cần giữ** and the fields of **Thông tin VRM** (`name`, `author`, `version`, `contact`, `avatar`, `commercial`, `modify`, `credit`). |
| `[data-slot="step-tools"]` | Where a step's own tools go in the Bước tab (rounds A4 to A6). |
| `[data-ui="avatar-proportion"]` | Step 4 **Tỉ lệ** in the Bước tab (round A5): `[data-part="head\|body"]` the part buttons, `[data-dim="h\|head\|sh\|leg"]` the four measurements as shown, `[data-num="h\|s\|x\|z\|y"]` the **Nhập số** fields, `[data-guides]` **Hiện ảnh ba mặt**, `[data-fit="front\|side"]` the picture being fitted, `[data-guide="opacity\|scale\|y\|x"]` its fields. |
| `[data-ui="avatar-views"]`, `figure[data-view="front\|side"]` | The **Chính diện** and **Bên phải** frames of step 4 on the right of the viewport; the renderer draws into their boxes. |
| `[data-ui="avatar-late"]`, `[data-late="<phần>"]` | The tools of steps 5 to 7 and **Đã xong** in the Bước tab (`apps/studio/avatar/steps/`): groups `rig`, `face`, `motion`, `file`; sections `rig-show`, `rig-test`, `face-list`, `face-strength`, `face-mouth`, `face-blink`, `face-gaze`, `motion-list`, `file-facts`; `export-ready` the line about export, `frame` the line in the viewport's frame, `no-vrm` the line while there is no VRM. |
| `[data-joint="<khớp>"]`, `[data-face="<tên>"]`, `[data-gaze="<hướng>"]`, `[data-motion="<id>"]`, `[data-fact="<khóa>"]` | A joint slider of **Thử khớp** (`arm`, `elbow`, `knee`, `twist`, `tilt`); an expression button (its VRM name, `""` for **Không biểu cảm**; `aria-pressed` the one on view); a gaze direction (`front`, `up`, `down`, `left`, `right`); a motion (`walk`, `idle`, `pose` or an added VRMA's id); a value of **Tệp VRM** (`spec`, `bones`, `springs`, `chains`, `expressions`, `gaze`, `size`). |
| `.av-request [data-act="copy-request"]` | **Chép lời nhờ** in the request dialog: copies the text and makes the request. |
| `.st-guide section[data-src="keymap"]` | A part of the guide card built from the command table (`apps/studio/guide.ts`); `data-src="other"` for the mouse and the components' keys. |

## Page state

- `canvas[data-ready]`: the first frame has been drawn; after that, `await __studio.ready` (`{ item, set }`).
- `<html>` carries `data-studio-item`, `data-studio-shot`, and, when a clip or move is on the timeline, `data-studio-clip`, `data-studio-fx`.
- `#mute` (top bar) and `localStorage.vesper_audio_mix_v1.muted`: tests mute before playing anything.
- `avatar.finish` asks first; `__studio.commands.run('avatar.finish', true)` skips the question, as `avatar.delete` does.
- Scene objects: what the Studio draws on a model (the Rig tab's overlays, skeleton, socket and gaze helpers) carries `userData.studio = true` (`markStudio` in `apps/studio/characters/model.ts`), and a body hidden in an overlay's place carries `userData.studioHidden`. `__studio.characters.model()`, the rig's skins and `__studio.perf.memory()` leave the first out, with all it holds, and still count the second; mark any new helper put on a model the same way.

## `window.__studio`

`__studio.version` is `"3.0.0"`. The members that tests and tools call are locked in `tests/contracts/studio-api.json` and checked with `node tests/studio-ui.mjs <build> keys`. Version 2 added `version`, `commands`, `ui`, `tasks`, `history`, `snapshot`, `restore`, `link` and `palette` (`apps/studio/api.ts`); version 3 dropped `safe` (the viewport box is `__studio.ui.viewport()`, a `DOMRect`).

Members new scripts often need:

- `__studio.commands.list()`, `has(id)`, `run(id, args)`: everything the Studio does, exactly what a button or key runs.
- `__studio.ui.list()`, `show(id)`, `toggle(id)`, `has(id)`, `viewport()`, `workspace()`.
- `__studio.choose(id)`, `fx(id)`, `tl` (the timeline: `pick`, `seek`, `step`, `clip`, `stopped`, `fps`), `now()`.
- `__studio.snapshot()`, `restore(s)`, `link()`; `__studio.palette.open()`, `find(text)`, `run(id)` (runs a row by the id that `find` returns).
- `__studio.history.undo()`, `redo()`, `list()`; `__studio.tasks.list()`, `cancel(id)`.
- `__studio.avatar` (round A3, **Xưởng nhân vật**): `shown`, `state()`, `refresh()`, `api` (the data client of `apps/studio/avatar/api.ts`: the project's routes since A7, the mock with `?avatars=mock`), `stage()` (the step on the shared stage, its geometries and textures), `slots` (`frame`, `stepTools`: where A4 to A6 put their tools), `early` (round A4, steps 1 to 3: `state()` gives the source size, the images there are, the marks in order with their numbers, the open image, the tool and colour, the meshes read with their counts, the part, turn and wireframe, and whether the steps are read-only; `flush()` sends the marks waiting to be saved), `agent` (the mock's agent: `begin(rid)`, `progress(rid, {step, line})`, `complete(rid)`, `fail(rid, reason)`, `overlays(id)`: the marked pictures the screen sent, key and size, `idle(rid)`: the request goes past its time limit; only with `?avatars=mock`, null on the project's routes), `free` (round A7: `{ skill, text, attach }` of the free request), `late` (round A6, steps 5 to 7 and Đã xong: `state()` the tools' values and what the VRM file holds, `probe()` the figure on the stage in numbers: the clip time, joint, eye and hair turns in degrees, the largest morph weight, the bones drawn, the lookAt range; null while no VRM shows), `show()`, `hide()`. `stage()` also says `loading` while a step's VRM loads. Its commands are `avatar.*`. Round A9 removed the alias `__studio.charakuru` and the old VRM workshop's `__studio.vrm` with its command `vrm.legacy`.
- `__studio.characters.project` (round A8, `apps/studio/characters/project.ts`): the characters finished in Xưởng nhân vật. `refresh()` reads the project's index again (false when its routes do not answer, as on the mock); `list()` the characters with `current` and their `versions` (newest first, each with `url`); `pick(item, version)` makes another version the one in use (the command `char.version`, `{item, version}`); `stand(item)` the VRM stand on the stage (`vrm`, `ready`, `error`); `probe(item)` what it shows: `current`, `versions`, `url`, `version` (of the file shown), `loaded`, `error`, `name` (the VRM's meta name).
- `__studio.errors` (U1.1, not locked): `list()` what the error channel (`apps/studio/ui/errors.ts`) showed as messages, the last 20 (`title`, `message`, `at`); `failCommand(id)` makes the next run of command `id` throw before it starts, so pressing its button or key shows the message; `failEffect()` runs two effects in one frame, the first throwing, and resolves `{ beside }` (whether the second ran). `tests/studio-ui.mjs` part `errors`.
- `__studio.toast(text, { error, action, ms })` (U1.3, not locked): shows a message as the Studio does; `action` is the label of a button that only closes it.
- `__studio.avatar.proportion` (round A5, step 4 **Tỉ lệ**): `state()` (status, read-only, the chosen part, the picture being fitted, `proportion`, `threeView`, `dims`, the stored `placements`, saves in flight, the three-view pictures loaded, `views` (frames drawn, their boxes as shares of the canvas), `gizmo` (on, the handle under the mouse, dragging)), `settled()` (resolves when every save has its answer), `handles()` (each gizmo handle's page position: `x`, `y`, `z`, `s`, `free`; null while the gizmo is off), `parts()` (the page position of the head and the body, for a click). Its commands: `avatar.part`, `avatar.propSet` (`{part, key: h\|s\|x\|y\|z, value}` in cm or %), `avatar.propReset`, `avatar.guides`, `avatar.guideView`, `avatar.guideSet` (`{key: scale\|y\|x\|opacity, value, view}`), `avatar.guideReset`.

### Changing the contract
- `__studio.vfx` rooms (`apps/studio/vfx/player.ts`): `open(id, state)`, `close()`, `room()`, `roomStage()`, `left()` (the room closed last and what its renderer still held), and `gameRate()` (U0.4, read only: the game's own playback rate, 0 while a room is open and back once none is, also after a room that failed to open; `tests/vfx-prism.mjs` part `fail`). A room that fails to open, at any step, leaves no panel, canvas, room command or rate 0 behind, toasts the reason as an error (`role="alert"`) with **Thử lại** (U1.2: the same open again) and `open()` rejects with it.

1. **Add** a member or a hook: add it, record its name here and in `docs/studio/guide.md`, and use it in the test that covers that part.
2. **Rename or remove** one: keep the old name as an alias for one round, with a comment saying which round will remove it; move every call site in `apps/`, `packages/`, `projects/`, `pipelines/`, `tests/`, `tools/` and the skills' scripts to the new name.
3. **Remove the alias**: bump the major version of `__studio.version` in `apps/studio/api.ts`, update `tests/contracts/studio-api.json` (the `about` field records what was removed and when) and the version the `keys` part expects, in the same commit. After that, `grep -rn "<tên cũ>" apps packages projects pipelines tests tools` returns 0 lines.
