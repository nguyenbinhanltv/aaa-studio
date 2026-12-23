# Studio interface hooks

What tests, tools and agents hold on to in the Studio page: `data-*` attributes, the `window.__studio` contract and the rules for changing them. Class names (`.st-*`, `.sh-*`, `.ui-*`) are for styling only and may change; a script that needs an element uses one of the hooks below or asks `__studio`. `node tools/test/studio-hooks.mjs` (in `npm run check:layout`) keeps this page and the tests together: it fails on a test that looks for a class, on a `data-*` attribute a test uses that this page does not name, and on a [named part](#named-parts-data-hook) that is only here or only in the source. The [studio-ui](../../.agents/skills/studio-ui/SKILL.md) skill guides agents doing interface work to keep these hooks. How to use the interface: [Studio guide](../studio/guide.md).

## Regions and panels: `data-ui`

| Hook | What it is |
|---|---|
| `[data-ui="top"]`, `rail`, `browser`, `viewport`, `transport`, `inspector`, `dock`, `status` | The eight regions of the fixed shell (`apps/studio/ui/shell.ts`). A visible region has `data-open="true"`. UX5: `transport` is `hidden` where the workspace has nothing to play (`transport` in `apps/studio/workspaces.ts`: `always`, `effect`, `never`); `<html data-studio-bar="on|off">` says it. |
| `[data-ui="ws:<id>"]` | A workspace tab on the rail: `character`, `charakuru`, `animation`, `vfx`, `sfx`, `library`, `arena`. `#studio` carries the open workspace in `data-ws`. |
| `[data-ui="tab:<id>"]`, `[data-ui="dock:<id>"]` | A tab of the **Thuộc tính** (Properties) panel or of the bottom panel, by its id in `apps/studio/tabnames.ts` (`tab:shader`, `dock:performance`; its old Vietnamese name still opens it from a link or a note); the open tab has `aria-selected="true"`. Its content is `section[data-pane="<id>"]`. A tool button of the closed bottom panel carries `data-tab="<id>"`. |
| `[data-ui="panel:<id>"]` | The show/hide switch of a panel (`browser`, `inspector`, `dock`), in the **Bố cục bảng** layer (`panel:layout`) of the top bar, and the floating layers themselves (`panel:scene`, `panel:audio`, `panel:layout`). |
| `[data-part="<phần>"]` | A part of the **Danh mục** (Catalog) panel that the workspace contract shows (`tree`, `picker`, `clips`, `moves`, `rooms`, `charakuru`, `sfx`, `practice`; `apps/studio/workspaces.ts`). |
| `[data-ui="palette"]` | The content of the search (Ctrl+K), inside its dialog. A thing found by name has `data-id="find.open#{"kind":…,"id":…}"` (UX4). |
| `[data-ui="tasks-top"]` | U1.4 (`apps/studio/ui/progress.ts` `taskBadge`): the running task in the top bar, shown only while the bottom panel is closed; `data-task` is the task's id; inside, the label and n / N (`data-cmd="ui.show"`, opens `panel:dock`) and **Dừng** (`data-cmd="task.cancel"`). |
| `[data-ui="hold"]` | U1.7 (`apps/studio/vfx/player.ts`): the chip **Đang giữ khung N** · **Tiếp** in the transport row while "back to frame N" holds the fight (**Đang về khung N** while the steps still run); `data-hold` is N; hidden otherwise. **Tiếp** is `data-cmd="vfx.resume"`. |
| `section[data-ui="toasts"]` | The messages' live region (U1.3, `apps/studio/toast.ts`): outside `#studio`, `aria-live="polite"`, named "Thông báo", made at start-up and kept; never inert under a dialog. `[data-paused]` while the mouse is over it or the focus is in it. Each message is `[data-hook="toast"]` with `data-ms` (how long it stays, ms), `data-kind="error"` and `role="alert"` for an error, and at most one button. |
| `[data-lazy="loading\|failed"]` | U1.2 (`apps/studio/ui/lazy.ts`): in a pane whose part comes in its own chunk (the **Thư viện VFX** grid, **Hồ sơ**, **Thư viện SFX**), the line while it loads, and the `role="alert"` block "Không mở được …" with **Thử lại** (`data-cmd` `lib.load`, `dossier.load`, `sfx.load`) when it did not. |
| `[data-main="<page>"]` | UX11 (`apps/studio/ui/shell.ts` `main`): a workspace's own page over the picture, by its contract's `main` (`library`, `sfx`); hidden while an effect or a room plays, or after `ui.stage(true)`. `#studio[data-main]` names the one on screen, empty for the picture. In the library its cards are `[data-hook="card"][data-fx]` and `[data-hook="card"][data-room]`; `data-cmd="lib.grid"` is **Về lưới**. |
| `[data-fail="<id>"]` | U1.2: in **Hiệu ứng**, the `role="alert"` block of a reference card whose file did not load, with **Thử lại** (`data-cmd="lib.room"`). |
| `[data-ui="avatar-steps"]`, `[data-ui="avatar-frame"]` | **Xưởng nhân vật**: the strip of steps at the top of the viewport cell and the frame at its foot (`apps/studio/avatar/workspace.ts`). On steps Nguồn and Ảnh the frame fills the viewport under the strip (`data-wide`) and the camera bar goes. |
| `[data-ui="stage-empty"]` | U4.8 (`apps/studio/mount/emptystage.ts`): the card over the picture of **Nhân vật** and **Hoạt ảnh** while the project's stage stands empty (item `stage`), with **Mở Tài nguyên**; hidden otherwise. |
| `[data-ui="stage-missing"]` | `apps/studio/mount/character.ts`: the card over the picture while the file of the item chosen did not come (a character not on this computer), with the next step (**Mở Tài nguyên**, or **Thử lại**); hidden otherwise, and in **Thư viện VFX**. |
| `[data-ui="avatar-start"]` | **Xưởng nhân vật** with no character: the two cards on the viewport (`apps/studio/avatar/start.ts`); `[data-hook="avatar-road"]` is the seven steps in the Bước tab. |
| `[data-ui="avatar-action"]` | The foot of the Bước tab: the step's main button, `[data-why="step-action"]` the line that says why it is off, and the agent's progress while it works. |
| `[data-ui="avatar-sheet"]` | The tools of steps 1 to 3 inside the frame (`apps/studio/avatar/steps/`); each step's part is `[data-pane="source"]`, `"images"` or `"candidates"`, here and in the Bước pane. |

These ids are exactly the ids that `__studio.ui.show(id)` accepts. The hooks of the old drawers (the drawer and Lab attributes, the old class of the **Thuộc tính** panel, the ids `tab:Lab`, `tab:Cảnh`, `dock:Rig`) have been removed; use `panel:dock`, `panel:scene`, `tab:rig`.

## Buttons and rows

| Hook | What it is |
|---|---|
| `[data-cmd="<id>"]` | Every Studio button that runs a command from `apps/studio/ui/commands.ts`; the attribute is the command id (`play.toggle`, `perf.measureAll`). The `keys` part of `tests/studio-ui.mjs` reports an error when a visible button lacks it. |
| `[data-act="<việc>"]` | A bar button whose command takes no item: `play`, `back`, `fwd`, `loop`, `still`, `spin`, `frame` (the transport's readout, command `time.goto`; U3.2), `dummy`, `again`, `hud`, `single-keys`, `practice` (enter **Phòng tập**, the practice room), `leave` (leave control), `place` (**Đặt vào cảnh**, place in scene), `measure-run`, `measure-set-tall`, `ref-file`, `ref-follow`, `ref-match`, `ref-diff`. |
| `[data-item="<id>"]`, `[data-kind="<loại>"]` | A row of the item tree (`hiyuki`, `tacet`, `w:xuyen-vu`…) and its kind. A character finished in **Xưởng nhân vật** is `avatar:<c_id>` (round A8), of kind `character`. |
| `[data-hook="tree"][data-view]` | The tree's look (UX7): `grid` or `list` in **Nhân vật** (switched by `tree.view`), `rows` over another list. `[data-hook="item-picture"]` is the item's picture, `[data-ui="rig"]` the rig switches on the stage, `[data-hook="item-cost"] dd[data-cost]` the item's cost in Hiệu năng (`calls`, `triangles`, `programs`, `bytes`); `__studio.perf.item()` measures it again. |
| `[data-versions="<item>"] [data-version="<n>"]` | **Sổ nhân vật**, the **Phiên bản** row of a character finished in Xưởng nhân vật (round A8): one button per finished VRM version, newest first, running `char.version` with `{item, version}`; `aria-pressed="true"` the version in use. |
| `[data-clip="<tên>"]` | A row of the clip list; the text is the clip id, with `translate="no"`. |
| `[data-fx="<id>"]` | A row of the move list (`E`, `R`, `chain`); `[data-slow]`, `[data-loop]` are the row's small buttons. |
| `[data-cmd="practice.hoiYen"]`, `[data-cmd="practice.standIn"]` | The fighter cards of **Phòng tập** (`[data-fighter]`, `aria-pressed` on the one who fights): Tạ Hồi Yến, or the stand-in, who also fights for any other item. |
| `#hud[data-boss]` | `fights` while the opponent fights back, `still` when it does not. |
| `[data-cmd="arena.follow"]` | UX14, in **Cảnh**: **Theo giao diện**, the stage takes the theme's mode (`aria-pressed`). |
| `[data-shot]`, `[data-speed]`, `[data-arena]`, `[data-ground]`, `[data-opponent]` | Camera angle, speed, test backdrop, **Sáng** and **Tối** (light and dark) of the shared stage, the **Phòng tập** opponent. Since U3.2 `[data-shot]` is on the `<option>`s of the one shot select, `select[data-act="shot"]` (choose with `selectOption`, read its `value`); since UX5 it lies on the picture, in `[data-ui="viewport"] > [data-ui="camera"]` with `[data-act="spin"]` and **Cảnh**, and `[data-speed]` is on the `<option>`s of `select[data-act="speed"]`, in the group `[data-hook="rate"]` with `[data-act="loop"]` and `[data-act="still"]`. |
| `[data-act="frame-field"]` | U3.2: the typed frame field that takes the readout's place (Enter holds the clip on that frame). |
| `[data-act="lane-scrub"]` | U3.3: the range input in frames over the ruler and the lanes of **Dòng thời gian** (a press or drag seeks, arrows step). |
| `[data-uniform="<tên>"]` | A uniform row in the Shader tab; its number field is `input[type=number]`. A setting few effects share is inside `details[data-fold="uniforms"]` (UX10). |
| `[data-hook="take"][data-src]`, `[data-move="<clip>"]`, `[data-cmd="vfx.parts"]` | UX10, `apps/studio/vfx/browser.ts`: a take of the item; its move's block, with `move-versions` (the other versions) and `move-parts` (the folded parts); the button that opens the parts. |
| `[data-hook="skill-pane"] details[data-fold="advanced"]` | UX10: **Nâng cao** of the Kỹ năng tab (seed, points, blade, file). |
| `[data-hook="room-panel"] details[data-fold]` | A section of a room's panel that folds (`fold()` in `apps/studio/vfx/labhost.ts`): `frames`, `core` (Long Ấn), `brushes`, `measures` (Tam Ấn), `flow`, `sockets` (Cẩm Lý), `figures`, `mask`, `pattern`, `copies` (Bàn phối). |
| `[data-hook="compare-steps"] [data-step]`, `[data-compare]`, `[data-act="split"]` | UX10, `apps/studio/compare.ts`, the comparison (`compare`): a step (`aria-pressed` on the one shown); its picture (`split`, `diff`, or `one` with a baseline alone); the divider, a range input. |
| `[data-cmd="dossier.part"]`, `[role="tab"][data-value]` | UX10: the parts of **Hồ sơ** (`brief`, `steps`, `run`, `spec`, `stills`). |
| `[data-table="<id>"]`, `th[data-col]` | A table of the component set (`apps/studio/ui/table.ts`): `perf`, `marks`, `compare`, `footlocks`…; sortable column headers. |
| `[data-stat="<tên>"]` | A number in the **Sổ nhân vật** (character sheet) (`triangles`, `bones`, `meshes`…), exactly as shown. |
| `[data-sfx="<id>"]` | A row of the **Thư viện SFX** (SFX library). |
| `[data-project="<id>"]`, `[data-about]`, `[data-twin]` | A card of the project page, its line of counts and times, and the start of its id, shown only when another project has the same name (`apps/studio/home.ts`). |
| `[data-page-theme]` | The theme button of a page outside the editor (`apps/studio/ui/page-theme.ts`): the project list and the landing page, which has one in its bar and one in its foot for narrow windows. |
| `[data-page-lang]` | The language button beside it (`apps/studio/lang/`): a press changes between English and Vietnamese and opens the page again. |
| `[data-l="en"]`, `[data-l="vi"]` | A text of the landing page in one language; the other language's is hidden by `<html lang>`. |
| `[data-screen="<id>"]`, `[data-shown="<id>"]` | The landing page (`projects/studio-demo/landing/`): a link of the seven screens, and the picture shown for the one pointed at (the others are `hidden`). |
| `[data-dialog="project"] [data-*]` | The panel **Tài nguyên** (UX6, `apps/studio/project/panel.ts`): `data-list` holds the cards (`[data-asset][data-kind]`, `aria-selected`; a model's has the SHA-256 of its file in `data-hash`), each with `data-picture`, `drawn` or `icon` (`data-shows`: the file it shows), as the chosen one's `data-detail` (`data-of`, its id) has for a model; its versions are in `data-versions`: a radio button each (`data-version`, its number), the figures side by side in `data-compare`, and `data-use`; what it may be used for in `data-rights`: `data-scope` says it, a radio button each (`data-right`), `data-author`, `data-source`, `data-licence`, and `data-leaving` while its file waits to be replaced; `data-name` is its name (a card's is in `data-label`); `data-uses` names what in the project uses it; `data-view`, `data-replace`, `data-remove` act on the chosen one, `data-workshop` opens a character finished in Xưởng nhân vật there (an older version of it has `data-elsewhere` in place of `data-use`), `data-by-rights` narrows the list, `data-purge` deletes a deleted model for good (`data-gone` says what is kept), `data-bin` is the tab **Đã gỡ**, `data-file` the file input, `data-upload` the files waiting for `data-save`, `data-status` the line that says what was saved or went wrong; `data-note`, `data-slot`, `data-gain`, `data-reset`, `data-restore`, `data-done` (its close button), `data-home`, `data-discard`, `data-cancel`, `data-proceed`, `data-stay` (the two answers to a question, in `data-confirm`) keep their names. |
| `[data-dialog="project-conflicts"] [data-conflict="<field>"]` | U4.5, `apps/studio/project/conflicts.ts`: a field two windows changed (`note`, `view`, `labels.<asset>`, `models.<id>`, `extensions.<part>`, `extensions.<part>.<entry>`), with its two choices `[data-value="mine"]` and `[data-value="theirs"]`; `[data-keep]` saves (off until every field has a choice), `[data-cancel]` stops. |
| `[data-pane="notes"] [data-note="<id>"]` | A card of the **Ghi chú** tab (U1.5, `apps/studio/notes.ts`), `data-status` its state (`new`, `working`, `fixed`, `done`, `reopened`). Its first button is the row (`[data-cmd="notes.go"]`, **Về chỗ ghi chú**); then `notes.accept`, `notes.reopen`, `notes.link` or `notes.dismiss` as the state allows. The filters are `[data-filter="<filter>"]`. |
| `[data-rows="<selector>"]` | On a list the arrows move in (`apps/studio/ui/keymap.ts`): the rows they step between when a row holds more than one button (Ghi chú sets it). |
| `[data-value]` | A tab of the Tabs component carries its id here (`apps/studio/ui/tabs.ts`). |
| `[data-state]` | The open, closed, selected or checked state of the component set (the way Radix writes it). |
| `[data-avatar="<id>"]` | A character in **Xưởng nhân vật**'s Danh mục; `data-step` is its step, `data-job` the agent's stage while it has a request (`copied`, `lock`, `run`, `failed`), `aria-pressed="true"` the chosen one. |
| `[data-dialog="request"][data-stage]` | The **Nhờ agent** dialog (round A7, `apps/studio/avatar/requests.ts`, outside `#studio` like every dialog): `data-stage` is `preview` before the copy and `copied` while it waits. Inside: `[data-field="request-text"]` the editable text, `[data-act="reset-request"]` **Đặt lại**, `[data-act="copy-request"]` **Chép lời nhờ**, `request-error` the refusal, `[data-field="request-copy"]` the text to copy by hand when the clipboard failed; while waiting `[data-act="recopy"]`, `[data-act="withdraw"]` **Rút lại**, `[data-act="hide"]` **Đóng**. |
| `[data-notice]` | The request's state in the Bước pane and in Tiến trình (`request-now`): `copied`, `working`, `failed`, `stale` (past the time limit); `notice-text` its line, `request-fault` the agent's reason; buttons `[data-act="recopy"]`, `[data-act="stop"]` (**Rút lại**, **Dừng việc** or **Đóng lỗi**), `[data-act="close"]` (**Đóng việc**, only when stale). `[data-field="request-copied"]` is the copied text in Tiến trình. |
| `[data-slot="free-request"]` | The free request on **Đã xong**: `button[data-skill="color\|shape\|sway\|face\|other"]` the kind of change (`aria-pressed`), `[data-field="free-text"]` its words, the switch **Gửi kèm ảnh màn hình hiện tại**. |
| `[data-ui="avatar-steps"] [data-step="<bước>"]` | A step of the strip: `source`, `images`, `candidates`, `proportion`, `rig`, `expressions`, `review`, `finished`. `data-state` is `current`, `done` or `ahead`; the step on view has `aria-pressed="true"`, the character's step `aria-current="step"`. |
| `[data-ask="<việc>"]` | A **Nhờ agent** button in the Bước tab, by request kind: `images`, `image-fix`, `models`, `regenerate`, `materials`, `rig`, `expressions`, `expressions-redo`, `free`. |
| `[data-act="source-drop"]`, `[data-source="size"]` | Step Nguồn: the drop zone (click to choose a file) and the picture's size in the Bước pane. |
| `[data-pane="mesh-source"]`, `[data-source="tripo"\|"agent"\|"file"]`, `[data-mesh-file="head"\|"body"]`, `[data-pick="head"\|"body"]` | Step Ảnh, **Nguồn mesh**: the section, its three choices (`aria-pressed`), the name of each file given and its button. |
| `button[data-image="<key>"]`, `[data-image="<key>"][data-empty]` | Step Ảnh: an image of the sheet (`source`, `head-front` … `body-back`) and the empty frame of one not drawn yet. |
| `[data-tool="<id>"]`, `[data-color="#rrggbb"]`, `[data-hook="avatar-ink"][data-tool]` | Step Ảnh, one image open: the marking tools (`select`, `pen`, `ring`, `arrow`, `pin`, `erase`), the three colours, and the drawing layer with the tool in use (`none` when read-only). |
| `[data-hook="avatar-note"][data-mark="<id>"]`, `textarea[data-note="<id>"]`, `[data-hook="avatar-mark"][data-mark="<id>"]` | Step Ảnh: a mark's note in **Chỗ cần sửa**, its text box, and the mark drawn over the image. |
| `[data-mesh="status"]`, `[data-part="head"\|"body"]`, `[data-stat="v"\|"t"\|"m"]` | Step Kiểm mesh: the line under the mesh tools, the part buttons (and the two **Dựng lại** buttons, with `data-ask="regenerate"`), the vertex, triangle and material counts. |
| `[data-field="features"]`, `[data-info="<khóa>"]` | **Đặc điểm cần giữ** and the fields of **Thông tin VRM** (`name`, `author`, `version`, `contact`, `avatar`, `commercial`, `modify`, `credit`). |
| `[data-slot="step-tools"]` | Where a step's own tools go in the Bước tab (rounds A4 to A6). |
| `[data-ui="avatar-proportion"]` | Step 4 **Tỉ lệ** in the Bước tab (round A5): `[data-part="head\|body"]` the part buttons, `[data-dim="h\|head\|sh\|leg"]` the four measurements as shown, `[data-num="h\|s\|x\|z\|y"]` the **Nhập số** fields, `[data-guides]` **Hiện ảnh ba mặt**, `[data-fit="front\|side"]` the picture being fitted, `[data-guide="opacity\|scale\|y\|x"]` its fields. |
| `[data-ui="avatar-views"]`, `figure[data-view="front\|side"]` | The **Chính diện** and **Bên phải** frames of step 4 on the right of the viewport; the renderer draws into their boxes. |
| `[data-ui="avatar-late"]`, `[data-late="<phần>"]` | The tools of steps 5 to 7 and **Đã xong** in the Bước tab (`apps/studio/avatar/steps/`): groups `rig`, `face`, `motion`, `file`; sections `rig-show`, `rig-test`, `face-list`, `face-strength`, `face-mouth`, `face-blink`, `face-gaze`, `motion-list`, `file-facts`; `export-ready` the line about export, `frame` the line in the viewport's frame, `no-vrm` the line while there is no VRM. |
| `[data-joint="<khớp>"]`, `[data-face="<tên>"]`, `[data-gaze="<hướng>"]`, `[data-motion="<id>"]`, `[data-fact="<khóa>"]` | A joint slider of **Thử khớp** (`arm`, `elbow`, `knee`, `twist`, `tilt`); an expression button (its VRM name, `""` for **Không biểu cảm**; `aria-pressed` the one on view); a gaze direction (`front`, `up`, `down`, `left`, `right`); a motion (`walk`, `idle`, `pose` or an added VRMA's id); a value of **Tệp VRM** (`spec`, `bones`, `springs`, `chains`, `expressions`, `gaze`, `size`). |
| `[data-dialog="request"] [data-act="copy-request"]` | **Chép lời nhờ** in the request dialog: copies the text and makes the request. |
| `[data-dialog="guide"] section[data-src="keymap"]` | A part of the guide card built from the command table (`apps/studio/guide.ts`); `data-src="other"` for the mouse and the components' keys. Its `dt[data-key]` holds the key as this repository writes it (`Ctrl+Z`); the text is the computer's own name (⌘Z on a Mac). |
| `[data-hook="picker"][data-item][data-count]` | The one-row item picker over the lists of Hoạt ảnh and Kỹ năng VFX (`apps/studio/picker.ts`): the item on stage and how many it offers. `[data-count]` on the inspector's Ghi chú tab is the number of open notes. |
| `[data-ref-mode="<m>"]` | **Tham khảo**, how the clip shows (`apps/studio/refvideo.ts`), command `ref.mode`; `aria-pressed` on the one in use. |
| `[data-attached]`, `input[data-attach-file]` | **Soi clip** (`apps/studio/inspect.ts`): on its pane, the id of the clip attached from another file (empty: none), and the input that takes a file with a clip. |
| `tr[data-flag="<reason>"]` | A table's row that is out of its limits, with the reason (`apps/studio/ui/table.ts`); its `[data-hook="flag"]` says it in the row. |
| `[data-group="<id>"]` | One group of a list: a filter of Thư viện VFX (`[data-cmd="lib.group"]`: `all`, `rooms`, a group's id), the takes of a group, the blendshapes of a kind, the sounds of a source. |
| `[data-hook="scrub"][data-scrub]`, `[data-hook="source"][data-scrub][data-src]` | What the effect on the bar can do (`pure`, `resim`, `live`; absent on the scrub without an effect), and the source's head with its id. |
| `[data-hook="layer-row"][data-layer="<id>"]`, `[data-cmd="skill.layer"][data-layer]` | A layer of the effect in Hiệu ứng, and of the move in Kỹ năng. |
| `[data-cmd="vfx.outcome"][data-outcome]` | An outcome of the effect (`hit`, `miss`, `cancel`, `block`); `aria-pressed` on the one it plays. |
| `[data-material="<name>"][data-type]` | A material's card in **Vật liệu**, with its three.js type. |
| `[data-cmd="rig.mode"][data-mode="<mode>"]` | A material mode in the tab **Rig**: `base`, `wire`, `weight`, `segment`. |
| `[data-hook="skeleton-table"][data-from]` | The skeletons in Sổ nhân vật, read from the `scene` or from the `manifest`. |
| `input[data-local]` | The file input in Sổ nhân vật that opens a model of this computer (`char.open`). |
| `[data-shape="<blendshape>"]` | A blendshape's slider in **Rig**, inside its mesh's `[data-mesh]`. |
| `[data-shader="missed"]` | The line under the Shader tab's list that names what a preset or a link did not find. |
| `button[data-variant]`, `[data-icon="<name>"]` | A kit button's look (`default` is the main one of its region), and the icon a button shows now (`apps/studio/ui/icons.ts`). |
| `[data-cancel]` | The button of a question that changes nothing; an alert gives it the focus (`apps/studio/ui/dialog.ts`). |
| `[data-stop]` | **Dừng** of a running task (`apps/studio/ui/progress.ts`). |
| `[data-cmd="room.brush"][data-brush]`, `[data-cmd="room.sheet"][data-sheet]`, `[data-cmd="room.element"][data-element]`, `[data-cmd="room.variant"][data-variant]`, `[data-scene]` | The choices of the VFX rooms (`apps/studio/vfx/rooms/`): the ink and its flipbook, the element, the eclipse's variant and scene; `aria-pressed` on the one in use. |
| `[data-hook="bench"] tr[data-preset]`, `[data-hook="sockets"] tr[data-ms][data-tip]` | The rows of a room's measurements: the preset measured; a moment of the koi sweep in ms, with the blade's tip as `x,y,z`. |
| `[data-hook="dossier-job"] [data-file="<name>"]` | A picture, a clip or a table a job of Hồ sơ wrote. |
| `[data-hook="hiyuki-tools"]`, `[data-r1]`, `[data-to="<clip>"]` | The demo project's own tools for HIYUKI (`projects/studio-demo/studio/hiyuki/`): the combat panel, the R1 panel, and the move a combo step goes to. |
| `[data-kit-page]`, `[data-kit="<part>"]`, `[data-kit-*]` | The kit's own page (`apps/studio/ui/kit.ts`, for `tests/studio-kit.mjs`): the page, a part's section and its controls: `data-kit-btn`, `data-kit-field`, `data-kit-group`, `data-kit-menu`, `data-kit-context`, `data-kit-open`, `data-kit-tip`, `data-kit-run`, `data-kit-runs`, `data-kit-locked`, `data-kit-store`, `data-kit-background`, `data-kit-out` (what the part last did). |

## Dialogs: `data-dialog`

Every dialog of the kit has `data-dialog` on its content (`dialog({ name })`, `apps/studio/ui/dialog.ts`); one without a name has it empty. A dialog lies outside `#studio`.

| Name | What it is |
|---|---|
| `palette` | The search (Ctrl+K). |
| `guide` | **Hướng dẫn studio** (`?`). |
| `note`, `note-discard` | The note being written, and the question before it is thrown away. |
| `shader-preset`, `skill-preset` | The name asked for by **Lưu preset** in the Shader tab and in the Kỹ năng tab. |
| `request`, `request-discard` | **Nhờ agent** in Xưởng nhân vật, and the question before an edited request is thrown away. |
| `project`, `project-conflicts` | **Tài nguyên**, and the question which window's change to keep. |
| `baseline-overwrite`, `compare-zoom` | So sánh: the question before a saved baseline is replaced; one step's picture, large. |
| `skill` | The project's skill videos (`apps/studio/skill-viewer.ts`, dev pages only). |

## Marks on the transport's bar: `data-tick`

A mark over the scrub (`apps/studio/timeline.ts`); a click goes there. The same marks lie in **Dòng thời gian** as `[data-hook="lane-mark"][data-kind]`.

| Kind | What it marks |
|---|---|
| `hit`, `swing`, `cut`, `stop`, `cancel` | A hit, a weapon's swing, a camera cut, a hit-stop, the first frame the move can be cancelled. |
| `phase` | A beat of the move, its number in `data-phase`. |
| `note` | A note written on this clip. |

## Named parts: `data-hook`

A part of the interface with no id or attribute of its own to find it by. The name says what the part is, wherever it stands; search inside the region, panel or dialog that holds it. An element has one name.

| Name | What it is |
|---|---|
| `title`, `crumb`, `search`, `rail-label`, `shortcuts`, `pop`, `browser-column`, `splitter` | The shell (`apps/studio/ui/shell.ts`): the stage's title line and the workspace's name in it, the search box of the top bar, the words of a rail row, the measuring buttons of the top bar, a floating layer (with its `data-ui="panel:<id>"`), the column that holds the parts of Danh mục, the handle between two regions. |
| `load-cover`, `backdrop` | The cover while an item loads; the test backdrops of the Phòng tập (`[data-arena]`). |
| `boot-top`, `boot-rail`, `boot-view`, `boot-steps`, `boot-copy` | The loading screen (`apps/studio/boot-screen.ts`): its bar, rail and middle, the list of steps (`li[data-step][data-state]`, `data-bytes` while the character loads), **Chép chi tiết** on its error. |
| `tree`, `tree-find`, `tree-item`, `tree-none`, `item-picture`, `open-notes` | The item tree (`apps/studio/tree.ts`): the tree, its search box, a row (`[data-item]`, `aria-selected`), the line when nothing matches, a row's picture and its number of open notes. |
| `picture` | The picture for the keyboard and a screen reader (`apps/studio/ui/shell.ts`): an empty canvas over the viewport cell that takes the focus (F6), its item and its keys as its description; the commands `camera.left`, `right`, `up`, `down`, `closer` and `away` (`apps/studio/mount/staging.ts`) turn and zoom while it shows. Hidden wherever the camera's bar is. |
| `rig-missing` | Rig: what the same item is missing, in place of its numbers. |
| `model-drop` | Over the picture while a file is dragged over the Studio: what can be dropped (`apps/studio/characters/drop.ts`). |
| `picker` | The one-row item picker. |
| `clip-group` | A group's heading in the clip list. |
| `timeline`, `scrub`, `rate` | The transport: the bar, its range input, the group of Tốc độ, Lặp and Tại chỗ. |
| `lane`, `lane-label`, `lane-key`, `lane-track`, `lane-mark`, `lane-ruler`, `ruler`, `ruler-tick`, `lanes-none` | **Dòng thời gian** and the plan of Hồ sơ (`apps/studio/ui/lanes.ts`): a lane (`data-kind`), its name, colour key, track and a mark on it; the ruler's own row, the ruler, a tick; the line of a clip without marks. |
| `table-empty`, `flag`, `badge` | A table's row when it has none, the reason on a flagged row, a kit badge. |
| `toast` | A message. |
| `tasks` | The list of running tasks. |
| `dialog-title`, `dialog-footer`, `dialog-close` | The parts of a dialog. |
| `assets-empty` | **Tài nguyên** of a project with no model yet: what to do, and its **Thêm model**. |
| `field-error` | The reason under a labelled field (`field()` in `apps/studio/ui/field.ts`), `role="alert"`; hidden while there is none. |
| `command-input`, `command-list`, `command-group`, `command-heading`, `command-item`, `command-label`, `command-match`, `command-empty` | A command list (`apps/studio/ui/command.ts`), as in the search: the box, the list, a group and its heading, a row (`data-id`, `aria-disabled`), its name, the matched letters, the line when nothing matches. |
| `control-check`, `control-range` | A project's own control (`apps/studio/controls.ts`): a checkbox, a slider (`data-ctl`). |
| `no-bones` | **Soi clip** on an item without a skeleton: the line that stands in for its two bone parts. |
| `clip-none` | The clip list's words when no clip matches the search, with **Xóa ô tìm**. |
| `note-picture`, `note-saving`, `note-problem`, `note-actions`, `note-reply`, `note-group` | Ghi chú: the picture one draws on, the line that says it is being saved, why a save failed, a card's buttons, the agent's answer, a heading in the list. |
| `item-facts`, `item-figures`, `item-hint`, `item-cost`, `model-card`, `skeleton-table`, `spine-note` | Sổ nhân vật and Hiệu năng: name and value rows, the large numbers, a line of explanation, the item's cost, a model opened from this computer (`data-id`), the skeletons, the Spine note. |
| `gaze-ring` | The ring of **Hướng nhìn** on the picture (`apps/studio/rig.ts`), dragged to move the point the eyes look at. |
| `rig-actions`, `rig-modes`, `rig-group` | Rig: its switches, the material modes, a kind of blendshape. |
| `perf-now`, `perf-hud`, `perf-hud-row` | Hiệu năng: the live numbers; the strip of numbers over the stage and its row. |
| `measure-overlay` | The canvas Đo trên màn draws on. |
| `ref-readout`, `ref-fps` | Tham khảo: the clip's frame and time; the video's frame rate. |
| `qa` | Kiểm thử's part. |
| `compare`, `compare-view`, `compare-steps` | So sánh: the whole, the picture shown, the steps. |
| `moves-head`, `move-list`, `move-row` | Kỹ năng VFX: the tools over the moves, the move list, a move with its small buttons. |
| `takes-panel`, `takes`, `take`, `move-parts`, `move-versions` | The takes of an item: the panel, the list, a take (`data-src`), a move's folded parts, its other versions. |
| `source-panel`, `source`, `source-live`, `scrub-note`, `hold-text`, `progress`, `layer-row`, `resim` | Hiệu ứng (`apps/studio/vfx/player.ts`): the panel, the source's head, the controls of a live source, what its scrub can do, the frame being held, how far a replay has come (a room has one too), a layer, the badge of a layer that is simulated again. |
| `skill-pane`, `skill-source`, `skill-section`, `skill-fight-note`, `skill-presets` | Kỹ năng: the pane, the source's name, a section, the line that says layers and shake belong to the fight, the presets of one move (its first line says which). |
| `library-search`, `count`, `thumb-grid`, `card`, `card-name`, `card-meta`, `card-facts` | Thư viện VFX: the search, the number of results (and of samples in the materials room), the grid, a card with its name and its line, the facts of the chosen card. |
| `room-panel`, `room-source`, `room-moves`, `room-head`, `room-note`, `room-stats`, `room-event`, `reference`, `view`, `paint-pad`, `bench`, `sockets` | A VFX room (`apps/studio/vfx/labhost.ts`, `apps/studio/vfx/rooms/`): its panel, the outcomes and layers of its effect, the moves of a room that holds more than one (`data-src`), a heading, a note, the drawing numbers, the last event of the effect, the line that says it is a reference, its own canvas, the paint pad, the table of measurements, the table of sockets. |
| `dossier-status`, `dossier-empty`, `dossier-brief`, `dossier-spec`, `dossier-check`, `dossier-step`, `dossier-job`, `dossier-result`, `dossier-table`, `dossier-budget`, `dossier-still` | Hồ sơ (`apps/studio/vfx/dossier.ts`): its state, the line when there is none, `brief.md`, what the check says of the whole spec, a field's faults (`data-field`), a step, a job (`data-step`), its result, a table read from a report (`data-rows`), the frame budget, a picture. |
| `sfx-search`, `sfx-groupby`, `sfx-group`, `sfx-stage`, `sfx-title`, `sfx-plots`, `sfx-canvas`, `sfx-playhead`, `sfx-measured`, `sfx-numbers`, `sfx-facts`, `sfx-uses`, `sfx-link`, `sfx-note`, `sfx-level` | Thư viện SFX (`apps/studio/sfx/panel.ts`): the search, the grouping, a group's heading, the sound's page with its title, the two plots and their canvases, the play head, what the measuring says, every number, the facts in the inspector, where the sound is used with its links, a note, the level row. |
| `status-hints`, `status-keys` | The status bar: what the pointer does on the picture, with the fight's own buttons during a fight; the shell's keys. |
| `practice-bar`, `practice-keys` | The Phòng tập's bar in the transport row, and in it the keys of who fights. |
| `avatar-tools`, `avatar-thumb`, `avatar-name`, `avatar-step`, `avatar-twin`, `avatar-state`, `avatar-step-label` | Xưởng nhân vật, Danh mục: its tools, a character's picture, name, step, what tells it from another of the same name, and state; the words of a step in the strip. |
| `avatar-pane`, `avatar-road`, `avatar-frame-note` | The Bước tab, the seven steps before there is a character, the line in the step's frame. |
| `avatar-source`, `avatar-tips` | Step Nguồn: the source picture, what makes a good one. |
| `avatar-images`, `avatar-image-count`, `avatar-redo`, `avatar-reference`, `avatar-art`, `avatar-ink`, `avatar-mark`, `avatar-note`, `avatar-note-image` | Step Ảnh: the sheet, an image's number of marks and its **Làm lại cả ảnh**, the source beside the open image, the open image, the drawing layer, a mark, its note and the note's image. |
| `mesh-source`, `mesh-change`, `mesh-turn` | **Nguồn mesh**: what the choice means. Step Kiểm mesh with the user's own files: **Đổi FBX** and **Xoay 90°**, with `data-part`. |
| `request-route`, `request-skills`, `request-error`, `request-fault`, `notice-text` | The request to the agent: the step it is for, the kinds of free request, why it was refused, the agent's reason when it failed, the notice's line. |
| `request-now`, `request-head`, `request-stage`, `request-steps`, `request-line` | The request in Tiến trình: the block, its head and state, the steps of the work, the agent's last line. |
| `hiyuki-tools` | The demo project's tools for HIYUKI (`projects/studio-demo/studio/hiyuki/`). |

## Page state

- `canvas[data-ready]`: the first frame has been drawn; after that, `await __studio.ready` (`{ item, set }`).
- `#studio[data-boot]`: the loading screen, its value the step (`gpu`, `cast`, `stage`, `warm`, `studio`); `data-boot-state="error"` when opening failed.
- `<html>` carries `data-studio-ws` (the open workspace), `data-studio-item`, `data-studio-shot`, and, when a clip or move is on the timeline, `data-studio-clip`, `data-studio-fx`.
- `<html data-theme>` is `light` or `dark`, the interface theme on the page now, set by the script `vite.config.ts` puts first in every page's head. `localStorage.aaa_studio_theme_v1` holds the choice (none: follow the computer). Playwright's computer is light unless `colorScheme: 'dark'` is asked for.
- `canvas[data-scene]` stays empty: the old game named its scene there, and tests check that no page starts one. `?teamQA` writes the fight to `canvas[data-team]` as JSON.
- `#mute` (top bar) and `localStorage.vesper_audio_mix_v1.muted`: tests mute before playing anything.
- `avatar.finish` asks first; `__studio.commands.run('avatar.finish', true)` skips the question, as `avatar.delete` does.
- Scene objects: what the Studio draws on a model (the Rig tab's overlays, skeleton, socket and gaze helpers) carries `userData.studio = true` (`markStudio` in `apps/studio/characters/model.ts`), and a body hidden in an overlay's place carries `userData.studioHidden`. `__studio.characters.model()`, the rig's skins and `__studio.perf.memory()` leave the first out, with all it holds, and still count the second; mark any new helper put on a model the same way.

## `window.__studio`

`__studio.version` is `"3.0.0"`. The members that tests and tools call are locked in `tests/contracts/studio-api.json` and checked with `node tests/studio-ui.mjs <build> keys`. Version 2 added `version`, `commands`, `ui`, `tasks`, `history`, `snapshot`, `restore`, `link` and `palette` (`apps/studio/api.ts`); version 3 dropped `safe` (the viewport box is `__studio.ui.viewport()`, a `DOMRect`).

Members new scripts often need:

- `__studio.commands.list()`, `has(id)`, `run(id, args)`: everything the Studio does, exactly what a button or key runs. `conflicts(list?)` (U3.12, not locked): the pairs of commands one key press could both reach, `{ key, ids, where }`; empty, or the `keys` part fails; given rows shaped like `list()`'s, it checks those.
- `__studio.ui.list()`, `show(id)`, `toggle(id)`, `has(id)`, `viewport()`, `workspace()`.
- `__studio.choose(id)`, `fx(id)`, `tl` (the timeline: `pick`, `seek`, `step`, `clip`, `stopped`, `fps`), `now()`.
- `__studio.project` (round 5): the open project's id; `__studio.timeline`: the timeline object itself.
- A project made in the Studio (data only, `editor.html?project=local-<uuid>`) has the same shell and the same hooks (U4.8). With nothing on its stage the item is `stage` and `[data-ui="stage-empty"]` lies over the picture in **Nhân vật** and **Hoạt ảnh**. Its saved models are `[data-item="model:<id>"]`, its finished characters `[data-item="avatar:<id>"]`. The old page's own ids went with it (`#entries`, `#selection`, `#stats`, `#workshop`, `#view`, `#project-title`). Its three commands still run for one round, shown nowhere (`old` in `apps/studio/ui/commands.ts`): `editor.workshop` (use `ws.charakuru`), `stage.mode` (`arena.ground`) and `stage.frame` (`camera.shot` with `full`). `tests/studio-one-shell.mjs`.
- A project without a capability keeps every locked member (`docs/architecture/overview.md#project-api`): `practice.enter()` rejects without `practice`, `lens()` and `tip()` give `[]`, `state().pos` is `[0, 0]`. Hidden workspaces keep their rail button (`[data-ui="ws:<id>"][hidden]`) and their command, which is off with the reason.
- `__studio.snapshot()`, `restore(s)`, `link()`; `__studio.palette.open()`, `find(text)`, `run(id)` (runs a row by the id that `find` returns). Since U3.12 `find` lists the rows best match first, its `label` is the row's name alone, and a choice's id ends in its argument (`camera.shot#portrait`, `fx.slow#{"id":"parry","rate":0.5}`), no longer its place in the list (`camera.shot#1`). Vừa dùng is kept under the project's `vesper_studio_palette_v1` as `{ v: 2, rows }`; the old plain array is not read.
- `__studio.history.undo()`, `redo()`, `list()`, all three on the scope now (U4.4: project, workspace, item or the workshop's character), and `rows()` (every step of both stacks with `project`, `ws`, `item`, `by` and `here`; a change of the workshop that cannot be taken back now has the words of the place it waits in as `ws`, `apps/studio/avatar/scope.ts`); `__studio.tasks.list()` (`id`, `label`, `kind`: `exclusive` for the jobs that drive the stage, one at a time, or `background` for the agent's request, which locks nothing; `done`, `total`), `cancel(id)`.
- `__studio.vfx.held()` (U1.7, not locked): the frame "back to frame N" holds or is counting to, `null` while the game runs. `vfx.seek(n)` on a live source resolves once the hold has landed.
- `__studio.avatar` (round A3, **Xưởng nhân vật**): `shown`, `state()`, `refresh()`, `api` (the data client of `apps/studio/avatar/api.ts`: the project's routes since A7, the mock with `?avatars=mock`), `stage()` (the step on the shared stage, its geometries and textures), `figure()` (where its meshes lie on the page, in px), `slots` (`frame`, `stepTools`: where A4 to A6 put their tools), `early` (round A4, steps 1 to 3: `state()` gives the source size, the images there are, the marks in order with their numbers, the open image, the tool and colour, the meshes read with their counts, the part, turn and wireframe, and whether the steps are read-only; `flush()` sends the marks waiting to be saved), `agent` (the mock's agent: `begin(rid)`, `progress(rid, {step, line})`, `complete(rid)`, `fail(rid, reason)`, `overlays(id)`: the marked pictures the screen sent, key and size, `idle(rid)`: the request goes past its time limit; only with `?avatars=mock`, null on the project's routes), `free` (round A7: `{ skill, text, attach }` of the free request), `late` (round A6, steps 5 to 7 and Đã xong: `state()` the tools' values and what the VRM file holds, `probe()` the figure on the stage in numbers: the clip time, joint, eye and hair turns in degrees, the largest morph weight, the bones drawn, the lookAt range; null while no VRM shows), `show()`, `hide()`. `stage()` also says `loading` while a step's VRM loads. Its commands are `avatar.*`. Round A9 removed the alias `__studio.charakuru` and the old VRM workshop's `__studio.vrm` with its command `vrm.legacy`.
- `__studio.characters.project` (round A8, `apps/studio/characters/project.ts`): the characters finished in Xưởng nhân vật. `refresh()` reads the project's index again (false when its routes do not answer, as on the mock); `list()` the characters with `current` and their `versions` (newest first, each with `url`); `pick(item, version)` makes another version the one in use (the command `char.version`, `{item, version}`); `stand(item)` the VRM stand on the stage (`vrm`, `ready`, `error`); `probe(item)` what it shows: `current`, `versions`, `url`, `version` (of the file shown), `loaded`, `error`, `name` (the VRM's meta name).
- `__studio.errors` (U1.1, not locked): `list()` what the error channel (`apps/studio/ui/errors.ts`) showed as messages, the last 20 (`title`, `message`, `at`); `failCommand(id)` makes the next run of command `id` throw before it starts, so pressing its button or key shows the message; `failEffect()` runs two effects in one frame, the first throwing, and resolves `{ beside }` (whether the second ran). `tests/studio-ui.mjs` part `errors`.
- `__studio.renderHooks()` (U4.1, not locked): the stage scene's render hooks (`apps/studio/renderhooks.ts`) as `{ intact, rows }`. `rows` lists every declared id in the order they run (`when`: `before` or `after`, `phase`, `id`, `count`: how many are registered under it). `intact` is false once something assigned over the scene's `onBeforeRender` or `onAfterRender`. `tests/studio-render-hooks.mjs <build>`.
- `__studio.toast(text, { error, action, ms })` (U1.3, not locked): shows a message as the Studio does; `action` is the label of a button that only closes it.
- `__studio.avatar.proportion` (round A5, step 4 **Tỉ lệ**): `state()` (status, read-only, the chosen part, the picture being fitted, `proportion`, `threeView`, `dims`, the stored `placements`, saves in flight, the three-view pictures loaded, `views` (frames drawn, their boxes as shares of the canvas), `gizmo` (on, the handle under the mouse, dragging)), `settled()` (resolves when every save has its answer), `handles()` (each gizmo handle's page position: `x`, `y`, `z`, `s`, `free`; null while the gizmo is off), `parts()` (the page position of the head and the body, for a click). Its commands: `avatar.part`, `avatar.propSet` (`{part, key: h\|s\|x\|y\|z, value}` in cm or %), `avatar.propReset`, `avatar.guides`, `avatar.guideView`, `avatar.guideSet` (`{key: scale\|y\|x\|opacity, value, view}`), `avatar.guideReset`.

### Changing the contract
- `__studio.vfx` rooms (`apps/studio/vfx/player.ts`): `open(id, state)`, `close()`, `room()`, `roomStage()`, `left()` (the room closed last and what its renderer still held), and `gameRate()` (U0.4, read only: the game's own playback rate, 0 while a room is open and back once none is, also after a room that failed to open; `tests/vfx-prism.mjs` part `fail`). A room that fails to open, at any step, leaves no panel, canvas, room command or rate 0 behind, toasts the reason as an error (`role="alert"`) with **Thử lại** (U1.2: the same open again) and `open()` rejects with it.

1. **Add** a member or a hook: add it, record its name here (a member in `docs/studio/guide.md` too), and use it in the test that covers that part. A part a test needs gets `data: { hook: "<name>" }` (`hook: "<name>"` on a kit field or an empty state, `name: "<name>"` on a dialog) and its name in the table.
2. **Rename or remove** one: keep the old name as an alias for one round, with a comment saying which round will remove it; move every call site in `apps/`, `packages/`, `projects/`, `pipelines/`, `tests/`, `tools/` and the skills' scripts to the new name.
3. **Remove the alias**: bump the major version of `__studio.version` in `apps/studio/api.ts`, update `tests/contracts/studio-api.json` (the `about` field records what was removed and when) and the version the `keys` part expects, in the same commit. After that, `grep -rn "<tên cũ>" apps packages projects pipelines tests tools` returns 0 lines.
