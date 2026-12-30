# Studio feature deep dive

Reference findings from the deep dive described in [the upgrade plan](../planning/studio-upgrade.md), Part 1. They were taken on `main` at PR #11 (2026-12-22) by reading the code and docs, plus a build in `work/deepdive` and a `record shots` sweep (0 findings, 14 screenshots at 1366x768 and 1920x1080). Nothing was run beyond that sweep, so findings traced through code but not executed say so. Paths and line numbers refer to the PR #11 checkout. In particular, the old editor and audio plan are historical references. Use the [architecture](../architecture/overview.md), [production guide](../production/assets.md) and [upgrade follow-ups](../studio-loop-state.md) for current work.

## Scores at a glance

Maturity 1–5 per feature, logic / UI/UX.

| Area | Feature | Logic | UI/UX |
|---|---|---|---|
| A. Shell | Startup and loading screen | 4 | 4 |
| A. Shell | Project page and lifecycle | 3 | 2 |
| A. Shell | Region grid and panels | 4 | 4 |
| A. Shell | Rail and workspaces | 3 | 4 |
| A. Shell | Command palette and keys | 4 | 3 |
| A. Shell | Undo and redo | 3 | 3 |
| A. Shell | Deep links | 3 | 3 |
| A. Shell | Notes | 3 | 3 |
| A. Shell | Toasts and dialogs | 3 | 3 |
| A. Shell | Long tasks and jobs | 3 | 3 |
| A. Shell | `apps/studio/studio.ts` wiring | 2 | – |
| B. Characters | Item tree | 4 | 3 |
| B. Characters | Sổ nhân vật | 3 | 2 |
| B. Characters | Rig | 3 | 3 |
| B. Characters | Vật liệu and LOD | 4 | 3 |
| B. Characters | Hiệu năng | 4 | 2 |
| B. Characters | Local models | 3 | 2 |
| B. Characters | Tài nguyên | 2 | 1 |
| B. Characters | Xưởng nhân vật shell and steps | 3–4 | 3 |
| B. Characters | Agent requests | 3 | 3 |
| C. Animation | Picker and clip list | 3 | 2 |
| C. Animation | Transport row | 4 | 2 |
| C. Animation | Camera and Xoay | 4 | 3 |
| C. Animation | Dòng thời gian | 4 | 3 |
| C. Animation | Tham khảo | 3 | 3 |
| C. Animation | Soi clip | 2 | 3 |
| C. Animation | Chuyển động | 1 | 2 |
| C. Animation | Số đo | 3 | 2 |
| C. Animation | Stage, Sáng/Tối, Cảnh | 3 | 4 |
| D. Effects | Move list and source head | 3 | 2 |
| D. Effects | Live player and holds | 3 | 2 |
| D. Effects | Shader | 3 | 3 |
| D. Effects | Kỹ năng | 3 | 2 |
| D. Effects | So sánh | 4 | 3 |
| D. Effects | Hồ sơ and jobs | 3 | 2 |
| D. Effects | Thư viện VFX rooms | 3 | 2 |
| D. Effects | 98 reference effects | 3 | 3 |
| E. Sound and practice | SFX list and Âm đang chọn | 3 | 3 |
| E. Sound and practice | Đo âm | 4 | 3 |
| E. Sound and practice | Bảng âm lượng and mute | 3 | 2 |
| E. Sound and practice | Combat mixing and project levels | 2 | 2 |
| E. Sound and practice | Phòng tập panel | 3 | 2 |
| E. Sound and practice | Fighters and fight runtime | 2 | 2 |
| E. Sound and practice | Fight HUD | 3 | 2 |
| E. Sound and practice | Test backdrops | 4 | 4 |

## Findings checked by hand

These five were read again in the source before they went into the plan:

- The clip list draws a group header whenever the group changes, without grouping first, so "Biểu cảm" appears twice (`apps/studio/timeline.ts`, `drawList`).
- The Tham khảo readout multiplies clip time by 30, not the clip's frame rate (`apps/studio/refvideo.ts`).
- A room is recorded as open only after `room.mount` resolves, while the game rate, panel and view are set before it (`apps/studio/vfx/labhost.ts`), so a throwing mount leaves them behind.
- The motion host gets the fight's root (`host.pos`) and no clips for items apart from the fighter (`apps/studio/studio.ts`, `studioMotion`), and `clean()` lifts those items to 300 m on the shared stage.
- `notes.reload` is defined but nothing in `apps/studio` calls it.

## Screenshot review (all workspaces)

Sweep: record mode, 0 findings, 14 shots (7 workspaces x 1366x768, 1920x1080).

Global
- G1 Top bar right cluster is icon-only (⌘ palette, link, 3 panel toggles, undo, redo, volume, mixer, ?) — 9 unlabeled icons in a row; only tooltips explain them.
- G2 Breadcrumb "HIYUKI  Avatar VRM · Charakuru" on every workspace, even Phòng tập / Thư viện VFX where HIYUKI is not what you work on.
- G3 The stage keeps HIYUKI standing in every workspace: Thư viện VFX with no room chosen, Phòng tập with stand-in "Đấu thủ tạm" selected, Xưởng nhân vật... the "current item" leaks across workspaces.
- G4 Transport row (play, frame N/736, speed, loop, in-place) shows and keeps running a clip in workspaces that have nothing to play (Xưởng nhân vật empty: "4.50 s · frame 270/736").
- G5 At 1366x768 the bottom dock is closed (by design <1000 px tall), so Dòng thời gian / Chuyển động / Số đo are one hidden toggle away; no hint that they exist.
- G6 Inspector often has one short block and 80% empty space (Hoạt ảnh opens on Ghi chú; Thư viện VFX "Hiệu ứng" tab blank with no empty-state text).
- G7 Speed buttons "1x ½ ¼" mix x and fractions.

Hoạt ảnh (animation-1366)
- A1 Clip list has the group "Biểu cảm" twice (top, and again after "Tuyết Mai · Kiếm").
- A2 Long clip name "Đi bộ → Chạy nhẹ → Đi bộ" wraps and breaks the meta "6.53 s · 392f" across lines.
- A3 Default inspector tab is Ghi chú, not Soi clip / Tham khảo.

Kỹ năng VFX (vfx-1920)
- V1 Shader tab opens with an empty "Vật liệu" select and four action buttons (Quét, Trả hết, Lưu preset, Tải JSON) active before anything is scanned.
- V2 Timeline has a lane whose label is only a pink striped swatch, no name; five other lanes empty for an idle clip ("0 mốc").
- V3 Move list shows versions as separate moves (Hồng Nguyệt, Hồng Nguyệt · V02, · V03).

Thư viện VFX (library-1366)
- L1 Room meta column mixes kinds: "10 chiêu", "LAB", "ART", "05–08", "66 mẫu", "13s".
- L2 Room names mix Vietnamese and English (Eclipse 13s, Crystal Prism Slash, Crimson Starburst Leap).
- L3 "Mẫu hợp đồng khung hình" button label is opaque.
- L4 No room selected → inspector blank, stage shows the character.

Phòng tập (arena-1366)
- P1 "Tạ Hồi Yến" card: name wraps in a narrow column, "Lên sân" squeezed beside it.
- P2 "Điều khiển trực tiếp" appears twice (catalog button + viewport button).
- P3 "Đặt lại trận đấu" renders as plain text, looks like a label not a button.
- P4 The stage shows HIYUKI while the fighter card says "Đấu thủ tạm · Chưa có chiêu".
- P5 Opponent "Hình nộm" / "Tacet đánh trả" are toggles with weak pressed state.

Xưởng nhân vật (charakuru-1366, empty project store)
- C1 Same empty message three times (catalog, inspector, viewport card).
- C2 Disabled buttons (Nhân bản, Đổi tên, Xóa) wrap into two rows with Tạo mới / Nhập .charakit.
- C3 Transport row active with nothing on stage (see G4).

## Area A: Shell and platform

### Overview

Area A is everything around the stage: the project page (`index.html` + `apps/studio/home.ts`, 71 lines), the two editors that a project opens into (the packaged Studio, `apps/studio/boot.ts` → `boot-screen.ts` 184 → `studio.ts` 2,168; and the standalone editor for `local-*` projects, `editor.html` + `editor.ts` 431, gone since U4.8), the project session and **Tài nguyên** panel (`apps/studio/project/` 643 lines of TS), the docked shell (`ui/shell.ts` 429, `ui/splitter.ts` 84, `workspaces.ts` 77), the command layer (`ui/commands.ts` 64, `ui/keymap.ts` 175, `ui/palette.ts` 155, `ui/command.ts` 120), undo (`ui/history.ts` 99), deep links (`state.ts` 257), notes (`notes.ts` 460), toasts and dialogs (`toast.ts` 56, `ui/dialog.ts` 94), long tasks (`ui/tasks.ts` 47, `ui/progress.ts` 53), the signal store (`ui/store.ts` 148) and the `__studio` contract (`api.ts` 60). Roughly 6.6k lines of TS/CSS in `apps/studio` plus ~2.4k lines of local API (`apps/api/{editor,projects}.ts`, `tools/vite-project.ts`) that the Studio calls.

`studio.ts`'s single `mount(host)` closure builds the shell (`studio.ts:262`), creates every panel, owns the item/stand registry, playback routing, the move queue, the stage memory, the in-page loader, the notes host, the practice bridge, ~62 commands, the state read/apply table, palette offers, the startup sequence and the `__studio` object. Everything else in area A is a small, well-documented module; the coupling lives in `studio.ts`.

Screenshots used: `work/deepdive/shots/animation-1366x768.png`, `character-1920x1080.png` (no shots exist for the project page, the editor, the palette, the guide or dialogs: those are judged from code).

---

### Feature: Startup and loading screen

**Purpose and user flow.** `?project=studio-demo` paints a static Studio frame from *projects/studio-demo/index.html* (top bar, empty rail, five steps: "Khởi tạo đồ họa", "Tải nhân vật", "Dựng sân", "Làm nóng shader", "Mở Studio"), then the shell replaces it. On failure the card becomes "Không mở được Studio" with **Tải lại**, **Chép chi tiết**, a link to the light item and "Quay về danh sách dự án".

**How it works.** `boot.ts:9-26` resolves the integration and calls `project.start({boot, commands, button, pinnedModel, mount})`. `bootScreen()` wraps `window.fetch` to count bytes per step (`boot-screen.ts:74-92`), catches `error`/`unhandledrejection` until hand-over (`:94-97`), and hands over through a `MutationObserver` that waits for the shell's `#studio` (`:172-181`). Frame opacity is 0.996 on purpose (`:14-17`). Hooks: `.st-boot[data-boot]`, `[data-boot-state="error"]`, rows `li[data-step][data-state]`, `[data-bytes]`.

**Coverage.** `tests/studio-boot.mjs` (frame at 0.5 s, step order, 404 and uncaught error screens); `tests/project-lifecycle.mjs` (10 open/close rounds); the sweep's startup of `/` and `?item=hiyuki`. Not reached: the error screen of the standalone editor (it has none), a failure after hand-over.

**Logic findings.**
1. After hand-over nothing catches errors for the user: `done()` removes the listeners (`boot-screen.ts:164-170`) and the Studio adds no global handler. A command run from a button is `void commands.run(...)` (`ui/commands.ts:61`), so a throwing command is an unhandled rejection in the console with no toast; only the palette catches and toasts (`ui/palette.ts:103-105`). **med**
2. The standalone editor has no loading screen and no error screen: `void start().catch((e) => status(e.message))` (`editor.ts:431`) writes a raw code such as `PROJECT_LIST` into the footer, with no retry. **med**
3. The byte meter skips compressed responses (`boot-screen.ts:79`), so on a server with gzip/br the bar never shows. Documented, but it makes the bar absent on most real hosts. **low**
4. The `fetch` wrapper reads a clone of every body in parallel (`:81-89`); for the 29–73 MB GLB loads it doubles stream buffering during start-up. Unconfirmed cost. **low**

**UI/UX findings.**
1. Three product names: the project page says "AAA Studio" (`index.html:8,13`), the editor "AAA Studio · Biên tập" / "<name> · AAA Studio" (`editor.html:8`, `editor.ts:38`), the packaged Studio "Vesper Studio" (`projects/studio-demo/index.html:4`, `studio.ts:1004`, `boot-screen.ts:114`).
2. The error screen is good: the failing step named, details copyable, focus on **Tải lại** (`boot-screen.ts:161`).
3. The loading card does not say how long is left; the step bar only appears when the server gives `content-length` (finding 3).

**Score:** logic 4/5, UI/UX 4/5. Top fixes: (a) a post-boot error reporter: `window.onunhandledrejection` → error toast, and `bind()` catching like the palette (S); (b) give `editor.ts` the same boot/error screen (S); (c) one product name across the three pages (S).

---

### Feature: Project page and lifecycle (create, open, save, close, restore, conflicts)

**Purpose and user flow.** `/` lists installed packages and local projects; **Tạo dự án trống** creates `local-<uuid>` and opens `/editor.html?project=…`. Inside, **Dự án** (top bar) or **Tài nguyên** opens a modal `<dialog>`: rename assets, import GLB/VRM ≤ 22 MiB, notes, cue levels, **Lưu trên máy**, **Khôi phục dữ liệu** (**Đặt lại demo** + backups), **Đóng dự án** with **Bỏ thay đổi** / **Hủy đóng**.

**How it works.** `home.ts` clones a template row per project (`:70-95`), lists local projects via `GET /__studio/projects` (`:103-119`) and creates with `POST` (`:120-131`). Routing: `vite.config.ts:22-42` sends `/?project=<package>` to the package entry and `local-*` to `editor.html`. `project/session.ts` keeps one `current` document (`:188`), `connect()` dedupes the first GET (`:215-222`), `pinnedModel()` re-checks SHA-256 after download (`:234-247`), `resumeProject()` applies the saved view only when the URL holds nothing but `project` (`:263-275`). `project/panel.ts` builds the dialog with `innerHTML` (`:61-86`), tracks `dirty`/`busy` (`:101-103`), sends `{action, base, request}` with a UUID kept across retries (`:338-351`). Server: `apps/api/editor.ts` checks `head() === base` → `STALE_BASE` 412 (`:132`), replays an identical request id (`:128-131`), keeps backups as audit rows (`:106-111`, `:174`). Storage: SQLite in AAA_HOME; presets mirrored into localStorage on accept (`session.ts:194-213`).

**Coverage.** Strong at the protocol level: `tests/project.mjs` (two windows, import/removal, reset, failed backup, restore, close), `tests/project-lifecycle.mjs` (lost response written once, API restart mid-save, close while loading), `tests/project-server.mjs` (exactly one 200 and one 412), `tests/independent.mjs`, `tests/project-storage.mjs`. Not reached: the panel's accessibility (axe runs on 11 Studio states; the panel is not named among them, unconfirmed), large uploads near the 30 s timeout, a view larger than 16,000 chars.

**Logic findings.**
1. Studio state is never "dirty": the panel's `dirty` covers only its own fields (`panel.ts:160-164`); the stage view, selection and presets are captured only at save time (`:342`). **Đóng dự án**, closing the tab or `location.replace('/')` (`:122`) lose them silently, and `beforeunload` is armed only while the panel is open (`:107-117`). **high**
2. Conflicts are detected only at save: no `storage`/`BroadcastChannel` or poll tells window A that window B saved; A finds out with `STALE_BASE` and is told to "copy what you need, reload" (`panel.ts:17`). The document is a flat set of fields (`apps/api/editor.ts:16-28`), so a field-wise rebase is possible but not done. **high**
3. `resumeProject()` restores the saved view only if every URL key is `project` (`session.ts:273`), but the address bar is rewritten within 300 ms with `item=` (state.ts link always puts `item`, `state.ts:136`). So a plain reload of an opened project ignores the saved view; only opening from the project page restores it. **med**
4. Error mapping hides real causes: `UNKNOWN_MODEL`, `BAD_MODEL`, `PROJECT_CONFLICT`, `NOT_FOUND`, `STORE_UNAVAILABLE` are not in `messages` (`panel.ts:16-26`) and fall back to "Chưa kết nối được kho trên máy…", which is wrong when the store answered. `view` is capped at 16,000 chars (`apps/api/editor.ts:25`); a snapshot with `held` uniforms and room state over that returns `BAD_INPUT` → "Kiểm tra tệp và dữ liệu nhập." though the user entered nothing. **med**
5. Models travel as base64 inside JSON both ways (`panel.ts:47-54,348`; `session.ts:230-233`; `apps/api/editor.ts:122`): a 22 MiB GLB is ~29 MB of JSON under a 30 s `AbortSignal.timeout` (`session.ts:182`) and is decoded with `atob` + `charCodeAt` on the main thread. **med**
6. `home.ts:97` says "Không tìm thấy dự án trên máy" whenever `?project` is present, even if the local list fetched a moment later contains that id. **low**
7. Project lifecycle is create-only: no rename, delete, duplicate or "last opened" in `home.ts`/`apps/api/projects.ts` (`:12-35`). **med** (feature gap)

**UI/UX findings.**
1. The panel ignores the kit and the command rule: raw `innerHTML`, own `button()` with `onclick` (`panel.ts:40-46`), native `<dialog>`, no `data-cmd`, inline confirm row (`:64,315-332`), contrary to SKILL.md §2 "Every action is a command" and "ask with the kit's dialog".
2. "Đặt lại demo" and its copy are shown for every project, including user projects opened in `editor.ts` (`panel.ts:81`, used from `editor.ts:323`).
3. Backups are "Khôi phục bản lưu 3, 2, 1" with no date or size (`panel.ts:304-306`).
4. The top-bar button title is hard-coded "Dự án · Studio Demo" (`ui/shell.ts:88`), wrong for any other package.
5. Local project rows show the raw id `local-<uuid>` as their sub-line (`home.ts:75`).
6. "Lưu hoặc bỏ thay đổi trước khi khôi phục." (`panel.ts:312`) has no "Bỏ thay đổi" button in reach; that button only appears in the close flow (`:129`).

**Score:** logic 3/5, UI/UX 2/5. Top fixes: (a) a Studio-wide dirty model (view + presets changed since last save) with autosave or a close prompt (M); (b) cross-window notice + field-wise rebase on `STALE_BASE` (M); (c) rebuild the panel on the kit (`dialog`, commands, alert dialog for reset/restore, dated backups, project-aware labels) (M).

---

### Feature: Region grid, panel sizes and resizing

**Purpose and user flow.** Eight fixed regions; Danh mục, Thuộc tính and Công cụ đo can be resized by dragging or by keyboard on the edge, hidden with the three top-bar switches or **Ctrl+\\**; under 1280 px Danh mục floats.

**How it works.** `studioShell()` (`ui/shell.ts:46-429`): px tracks as CSS variables (`:257-260`), `layout()` applies window defaults, saved sizes and the 560×360 rule (`:236-274`), `report()` publishes the viewport box as `--vp-*` and `provideViewSize` (`:280-291`). Saved in `vesper_studio_layout_v2` (`:37`). Splitters follow the WAI-ARIA window splitter (`ui/splitter.ts:220-277`). Popovers (`:314-336`) and `closeFloating()` (`:338-349`). Hooks: `[data-ui=top|rail|…]`, `data-open`, `data-bp`, `data-rail`, `data-float`.

**Coverage.** `tests/studio-ui.mjs shell` (four sizes, no overlap, splitter, F6, Ctrl+\\, Esc), `viewport` (five sizes to 3440×1440, at most one resize per frame), `baseline`. Not reached: storage failures, the floating browser's outside click.

**Logic findings.**
1. `save()` is an unguarded `localStorage.setItem` (`ui/shell.ts:67`), called at the end of a splitter drag (`:297`) and from `open()` (`:357`): with storage full or blocked it throws inside the pointer handler. **low**
2. Panels squeezed away by a window resize disappear silently (only `openPanel` toasts, `studio.ts:1486-1489`); `saved.open` still says open, so they reappear later without the user knowing why. **low**
3. The inspector's two columns from 2400 px are just a doubled width (`:223,246`); unconfirmed whether the panes actually flow in two columns (CSS not traced). **low**

**UI/UX findings.**
1. No double-click to reset a splitter and no drag-to-collapse; a panel hidden by **Ctrl+\\** gives no visible hint how to bring it back except the status bar text "Ctrl+\\ ẩn hoặc hiện các bảng" (`studio.ts:600`).
2. At 1366×768 the dock is closed by default (`ui/shell.ts:214`), so **Dòng thời gian** and **Hiệu năng** are one click away; fine, but the top-bar switches are icon-only (`:92-96`; screenshot `animation-1366x768.png`, right of the ⌘ and link icons).
3. The popovers (**Cảnh**, **Âm thanh**) are `role="dialog"` but opening one does not move focus into it, and closing with Esc does not return focus to the anchor (`ui/shell.ts:325-332`).

**Score:** logic 4/5, UI/UX 4/5. Top fixes: (a) focus management for popovers (S); (b) double-click reset + snap-to-collapse on splitters (S); (c) guard layout storage writes (S).

---

### Feature: Rail and workspaces

**Purpose and user flow.** Seven workspaces (Alt+1…7); each shows its browser parts, tabs, stage mode and item kinds.

**How it works.** `WORKSPACES` contract (`workspaces.ts:33-52`), aliases (`:56`), `workspaceOf()` accent-blind (`:59-63`), `kindOf()` by id prefix (`:69-77`). The shell hides sections and tabs per contract (`ui/shell.ts:361-372`) and remembers the last tab per workspace in memory only (`:148,183-191`). `studio.ts` adds the behaviour: `setWorkspace()` (`:1419-1427`), `toWs()` with stage memory per workspace in `projectKey("stage")` (`:1079-1113`), and several `effect`s keyed on `sh.ws()` (tree filter `:304`, workshop enter/leave `:336-357`, SFX lazy load `:414-420`, fight preload `:1209-1220`, project list refresh `:1948-1951`).

**Coverage.** `tests/studio-ui.mjs workspaces` (order, contract parts, Alt+1..7, Ctrl+K, `?ws=library`, `?ws=vrm`), `tests/lib/studio-ui-workspaces.mjs`, the sweep over `__studio.ui.list()`.

**Logic findings.**
1. Workspace behaviour is spread across eight `effect`s and imperative calls in `studio.ts` instead of an enter/leave hook per workspace; the workshop's enter/leave runs one animation frame late because effects are batched on rAF (`ui/store.ts:358-366`), while `runFx` reads `inWorkshop` synchronously (`studio.ts:808`). **med**
2. `choose()` force-leaves Xưởng nhân vật (`studio.ts:1249`). Combined with the restore order ws → item (`state.ts:57`), a link or note written in Xưởng nhân vật with an item other than the one currently on stage (e.g. `?ws=charakuru&item=tacet`) lands in **Nhân vật** (`state.ts:101-121` → `studio.ts:1782-1796`). Confirmed by reading, not run. **med**
3. The tab list given to the shell (`studio.ts:263-285`) duplicates the contract; the shell already creates missing tabs from the contract (`ui/shell.ts:139-145`), so the two can drift (e.g. "Bước", "LOD" are not in the list but exist). **low**
4. Guide says "A workspace remembers the tab that was open last time" (`docs/studio/guide.md:43`); it does so only for the session (`ui/shell.ts:148`). **low**

**UI/UX findings.**
1. Rail labels wrap to two lines at both 1366 and 1920 ("Xưởng nhân vật", "Kỹ năng VFX", "Thư viện SFX/VFX"; screenshots), making the rail visually uneven.
2. In **Nhân vật** the transport row keeps playing the item's clip (screenshot `character-1920x1080.png`: "10.31 s · frame 618/736") although the workspace has no clip list; only playable fighters are rested (`studio.ts:1213-1216`).

**Score:** logic 3/5, UI/UX 4/5. Top fixes: (a) a `WorkspaceModule {enter, leave, panes}` registry that owns each workspace's effects (M); (b) do not force-leave the workshop on restore, or apply `ws` after `item` (S); (c) persist last tab per workspace in the layout key (S).

---

### Feature: Command palette and keymap

**Purpose and user flow.** Every action is a command; keys and Ctrl+K rows come from the same table; the **?** guide is generated from it; single-key shortcuts can be turned off.

**How it works.** Registry `ui/commands.ts:32-54` (duplicate ids throw). One capture-phase listener (`ui/keymap.ts:293-328`) resolves scope (`captured`, `text`, `list`, `viewport`, `control`, `:280-287`), honours `dialog` commands in cards and `.ui-portal`, and lets a focused treeitem keep its keys (`:261-268`). Palette (`ui/palette.ts`): rows per command, one row per `offer()` choice (`:63-66`), locked rows with "Khóa: …", recents in `projectKey("palette")` (`:13,102`). Guide card generated by `guide.ts:262-268`, key table in the guide written by `tools/studio/keys-doc.mjs`. `studio.ts` registers ~62 commands and 16 offers (`:1904-1930`).

**Coverage.** `tests/studio-ui.mjs keys` (contract, every button has `data-cmd`), `keyboard` (main tasks keyboard-only, single keys off, guide table = command table), `state` (Ctrl+K), the strict sweep runs every palette row. Not reached: key conflicts between commands, recents after the item list changes.

**Logic findings.**
1. Recents for choice rows are stored by index (`"item.choose#3"`, `ui/palette.ts:65,102`) and resolved by the same index later (`:79`). The item list changes at run time (local models `studio.ts:526`, project characters `:119`, removals `:128,532`), so "Vừa dùng" can run a different item, move or clip than the one shown before. **med**
2. No conflict check: the first command whose key and scope match wins (`ui/keymap.ts:316-323`); two commands registering the same key in overlapping scopes fail silently. A registration-time assertion would catch it. **low**
3. Stale references to a "C" palette key in `ui/keymap.ts:260,268` and `docs/development/testing.md:84` ("M and C from three focus positions"); no command binds C. **low**
4. `palette.run()` and `keys.single` write localStorage unguarded (`ui/palette.ts:102`, `ui/keymap.ts:346`); in the palette the write happens before the command runs, so a storage error drops the command. **low**
5. `buttonName()` labels a row with the text of the first `[data-cmd]` button found (`ui/palette.ts:43-49`), which may carry counts or change with state; labels are unstable. **low**

**UI/UX findings.**
1. No ranking: rows keep group order (`ui/command.ts:155-168`), so "ghi" or "san" give long lists with the best match buried; no fuzzy score, no highlighting.
2. Locked rows explain themselves ("Khóa: chưa có gì để hoàn tác"), and the empty state gives examples (`ui/palette.ts:110`): good.
3. Keys show Ctrl on macOS although `metaKey` is accepted (`ui/keymap.ts:212`).

**Score:** logic 4/5, UI/UX 3/5. Top fixes: (a) key recents by `cmd.id + JSON(args)`, not index (S); (b) ranked matching (prefix > word start > substring, recency boost) with highlighted matches (M); (c) assert key/scope conflicts in `commands.add` (S).

---

### Feature: Undo and redo

**Purpose and user flow.** Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y and two top-bar buttons walk a 100-step history; deletions offer **Hoàn tác** in a toast for 8 s.

**How it works.** `ui/history.ts`: two stacks, `mergeKey` merging an open gesture (`:195-210`), `seal()`, `take()` for the toast (`:234-242`). Commands `history.undo/redo` with toasts "Đã hoàn tác: …" (`studio.ts:696-723`); button titles name the next step (`:576-584`). 42 `history.push` sites in 12 files (inspect 6, shaderlab 6, skill 5, studio 6, avatar 7…).

**Coverage.** `tests/studio-ui.mjs fields` (undo and redo), avatar tests (gaze range, proportion, features undo).

**Logic findings.**
1. One global stack for every workspace and every item: Ctrl+Z in **Hoạt ảnh** can undo "Đặc điểm cần giữ" of Xưởng nhân vật, a server-saved field, without showing it (`avatar/workspace.ts:389-393`). Entries guarded by `chosenId.peek() === id` become silent no-ops, yet `undo()` pops them and the toast says "Đã hoàn tác" (`studio.ts:704-706`). **med**
2. Entries capture closures on the item on stage; nothing clears or scopes them when the item, the project character or the workspace changes (no `clear()` exists, `ui/history.ts:193-254`). **med**
3. An entry whose `undo()` throws is lost: it was popped before `replay` and never pushed to `undone` (`:216-223`). **low**
4. `take()` undoes an entry under newer ones and drops it (`:238-240`); entries above may depend on it (e.g. a preset applied after a delete). **low**
5. Scene undo works by pressing DOM buttons (`studio.ts:1686,1695`: "Độ nét" undone by pressing twice) and state is read back from button text (`qualityOf` regex on "đầy đủ|Full", `:1714-1718`). **med**

**UI/UX findings.**
1. No history panel; the only view of the stack is the button tooltip (`studio.ts:580-581`).
2. Undo/redo icons look the same enabled and disabled at small size (screenshot top bar); state is only in `disabled`.

**Score:** logic 3/5, UI/UX 3/5. Top fixes: (a) scope entries (`scope: {ws, item}`) and skip/drop entries whose scope is gone, with the toast saying what happened (M); (b) state-based scene entries instead of button presses (S); (c) keep an entry when its undo throws and report it (S).

---

### Feature: Deep links (`?ws`, `?item`, `?project`, …)

**Purpose and user flow.** The address follows the Studio (`replaceState`, ≤ 4/s); **Sao chép liên kết** copies it; opening it restores the same place.

**How it works.** `studioState()` (`state.ts:94-257`): `restore()` applies parts in `ORDER` (`:57`), reports `{applied, skipped}`, stops on `"reload"` (`:116-119`). `link()` drops values equal to `defaults` (`:129-168`) and keeps unknown params (`:165`). `follow()` runs on every animation frame, checks every 300 ms (`:226-235`). Apply table in `studio.ts:1774-1852`; `read()` `:1719-1768`.

**Coverage.** `tests/studio-ui.mjs state` (save and reload state, links, Ctrl+K), sweep startup. Not reached: links opened in a different browser profile.

**Logic findings.**
1. Links are not portable: `defaults` is read after `stage.set(stageFor(ws))` (`studio.ts:1937,1959`), and `stageFor` comes from this browser's localStorage (`:1080-1093`). If my browser remembers **Tối** for Hoạt ảnh, `arena` equals the default and is dropped (`state.ts:137`); another browser opens the link in its own mode. The same applies to anything whose default is persisted per browser (`q`, `bloom` if the game persists them: unconfirmed). Notes' `copyLink` uses the same `link()`. **med**
2. Unknown params are kept forever (`state.ts:165`): `manage=1` (set by `home.ts:86`) stays in the address, so every reload and every copied link reopens the **Tài nguyên** panel (`studio.ts:1970`). **med**
3. "Mở trang có mục này" builds `location.pathname + "?item=…"` without `project` (`studio.ts:1127`); on `/?project=studio-demo` that URL opens the project page, not the Studio (routing `vite.config.ts:33-39`, `docs/development/testing.md:154`). The boot screen's fallback link keeps `project` (`boot-screen.ts:156`). **med**
4. `follow()` re-arms `requestAnimationFrame` forever and builds a full snapshot (DOM reads, `shader.heldValues()`) every 300 ms even when nothing changed (`state.ts:226-235`, `studio.ts:1719`). Small but permanent. **low**
5. See Workspaces finding 2 (workshop links land in Nhân vật). **med**

**UI/UX findings.**
1. When the clipboard is refused, `copyLink` falls back to `toast("Liên kết: " + url)` (`studio.ts:1860`), which disappears after 1.8 s (`toast.ts:182`) and cannot be selected in time.
2. `restore()` reports skipped parts but the user is never told ("Không mở được clip X"); only the console sees it.

**Score:** logic 3/5, UI/UX 3/5. Top fixes: (a) compute link defaults from fixed constants, not per-browser memory, and always write `arena` when it differs from the workspace's contract mode (S); (b) whitelist kept params (`project`, `teamQA`, `rate`, `avatars`) and drop one-shot ones (`manage`, `model`) after use (S); (c) include `project` in every generated URL; show a toast listing skipped parts (S).

---

### Feature: Notes

**Purpose and user flow.** **N** freezes the frame, captures it, lets the user ring areas and type; the **Ghi chú** tab lists notes with filters; agents mark them fixed, the user accepts (**OK**) or reopens (**Chưa được**).

**How it works.** `studioNotes()` (`notes.ts:126-460`): server `projectTool("notes")` = `/__studio/projects/<id>/notes` (storage.ts `:40`), fallback localStorage `projectKey("notes")` with the JPEG data URL inline (`:160-166`). Host in `studio.ts:1307-1364` gives `where()`, `freeze()`, `restore()`. Commands `notes.*` (`notes.ts:400-442`). Timeline marks from notes (`studio.ts:1018-1023`), tree counts (`:243`).

**Coverage.** `tests/studio.mjs` (notes, temporary folder), `tests/independent.mjs` (scoped notes). Not reached: offline quota, agent status changes while the page is open.

**Logic findings.**
1. Notes are loaded once (`notes.ts:443`); `reload()` exists but nothing calls it (grep: 0 callers). An agent that marks a note "Đã sửa" is invisible until a page reload, which defeats the review loop. **high**
2. Offline notes keep each picture (≈100–300 KB JPEG data URL) in one localStorage key (`notes.ts:161-165`); after a few dozen notes `setItem` throws `QuotaExceededError`, shown raw in English as the hint (`:263-265`). **med**
3. In Xưởng nhân vật and the libraries, `where()` records the put-away item (`studio.ts:1317-1318`), so a note there is attached to the wrong subject. **med**
4. `Escape` and **Hủy** discard a typed note without asking (`studio.ts:733`, `notes.ts:229`). **med**
5. `notes.export` never revokes its object URL (`notes.ts:437`). **low**

**UI/UX findings.**
1. Note cards are clickable `div`s (`notes.ts:329-342`): not focusable, no role, so keyboard users cannot go back to a note's place.
2. The footer says "Lưu vào notes/studio/" (`notes.ts:362`; screenshot `animation-1366x768.png`), but notes live in `AAA_HOME/projects/<id>/annotations` (`tools/vite-studio-notes.ts:3`, guide `:212`).
3. Labels disagree: status "Đã sửa, chờ bạn xem" (`:69`), filter "Chờ bạn xem" (`:290`), guide "Đã sửa" (`docs/studio/guide.md:214`); the "Mục đang xem" filter is undocumented.
4. No delete or edit of a note's text, only status changes.

**Score:** logic 3/5, UI/UX 3/5. Top fixes: (a) poll notes with `every(shown, reload, 5000)` or server push, and toast "Ghi chú n đã sửa" (S); (b) note cards as buttons/listbox rows (S); (c) offline pictures in IndexedDB, and confirm before discarding a typed note (M).

---

### Feature: Toasts and dialogs

**Purpose and user flow.** Short messages at the top of the viewport (max 3, one action); modal dialogs from the kit for the guide, notes, the palette and confirmations.

**How it works.** `toast()` (`toast.ts:158-184`): `role=status` or `alert`, 1.8 s / 6 s / 8 s with action. `dialog()` (`ui/dialog.ts:27-94`): focus trap, inert siblings, Esc through `layer()`, focus restore.

**Coverage.** `tests/studio-kit.mjs` (keyboard per component, axe), `tests/studio-ui.mjs a11y`.

**Logic findings.**
1. Each toast is a newly inserted live region (`toast.ts:161-163`); screen readers often do not announce live regions added with their content. A persistent `aria-live` container would. **med**
2. Toasts do not pause on hover or focus; an action toast (**Hoàn tác**) expires after 8 s even while focused, and three quick messages push it out (`:181`). **med**
3. A dialog makes every `body` child inert, including the toast stack (`ui/dialog.ts:76-77`), so a **Hoàn tác** toast cannot be pressed while the palette is open. **low**

**UI/UX findings.**
1. 1.8 s is short for Vietnamese sentences of 8–15 words (WCAG 2.2.1 spirit); the link fallback (Deep links UI 1) is unusable.
2. Two dialog systems coexist: the kit and the project panel's native `<dialog>` (`project/panel.ts:58-99`), with different look, focus and Esc behaviour.

**Score:** logic 3/5, UI/UX 3/5. Top fixes: (a) one persistent live region, pause timers on hover/focus, never drop an action toast for a plain one (S); (b) length-based duration (≥ 4 s plain) and a "copy" action for long texts (S); (c) migrate the project panel onto `dialog()` (M, shared with Project fix c).

---

### Feature: Long tasks and jobs

**Purpose and user flow.** Long in-page jobs show a bar n / N with **Dừng** at the top of the dock; other long-task buttons lock with a reason; `__studio.tasks`.

**How it works.** `startTask()` (`ui/tasks.ts:120-135`), `taskPanel()` keyed bars (`ui/progress.ts:170-179`), `lockWhileBusy()` (`:181-194`). Starters: `studio.ts:840` (Đo tất cả), `motion.ts:270`, `compare.ts:147`, `inspect.ts:486` (Lấy mọi frame), `qa.ts:176` (Chuỗi frame), `avatar/workspace.ts:207` (the agent's request), `ui/kit.ts:296`. VFX skill jobs are a separate server mechanism (`tools/vite-studio-vfx.ts`, area D).

**Coverage.** `tests/studio-ui.mjs dock`, `tests/studio-avatar-requests.mjs` (agent task), sweep (`task.cancel` not run: needs a running task).

**Logic findings.**
1. "One task at a time" is not enforced: `startTask` accepts any number, and only four buttons opt into `lockWhileBusy` (`compare.ts:157`, `motion.ts:373`, `studio.ts:860`, `ui/kit.ts:311`). **Lấy mọi frame** and **Chuỗi frame** neither lock nor are locked, and both drive the same timeline/replay as Đo tất cả (`inspect.ts:489-493`, `qa.ts:185-190`). Contradicts `docs/studio/guide.md:350`. **med**
2. The agent request is a task for its whole life (`avatar/workspace.ts:203-218`), possibly tens of minutes; meanwhile `lockWhileBusy` disables **Đo tất cả**, **Quét tất cả** and So sánh in every workspace. **med**
3. No completion or failure feedback is standard: a task just disappears (`ui/tasks.ts:131`); each caller decides whether to toast. **low**

**UI/UX findings.**
1. The bar lives above the dock tabs (`studio.ts:497`); when the dock is closed (default under 1000 px height) a running task is invisible apart from locked buttons.
2. The agent task's **Dừng** stops at once while **Shift+X** asks first (guide `:327`): two behaviours for one action.

**Score:** logic 3/5, UI/UX 3/5. Top fixes: (a) a task kind (`exclusive` for timeline-driving jobs, `background` for the agent) with locking derived from it (S); (b) a top-bar task indicator visible when the dock is closed (S); (c) standard end toast ("Đo tất cả: xong 12/12" / "đã dừng") (S).

---

### Feature: Signal store

**Purpose.** Minimal signals/computed/effects with rAF batching, `text()` and `every()` (`ui/store.ts`), used for all panel DOM writes.

**How it works.** Effects are queued and flushed in one `requestAnimationFrame`, up to 10 rounds (`:348-356`). `every()` re-arms `setTimeout` while `on()` holds (`:391-401`).

**Coverage.** Indirect: "no DOM writes while idle/playing" checks in `tests/studio-ui.mjs baseline`, avatar tests.

**Logic findings.**
1. One throwing effect aborts the flush: the rest of `now` is dropped (queue already cleared, `:352-354`) and the thrower's deps were cleared before `fn` ran (`:369-370`), so it may never run again. No error is reported. **med**
2. If 10 rounds do not drain the queue, the remaining effects wait for an unrelated future `stale()` to schedule a frame (`frame` was reset to 0, `:349`). **low**
3. Effects never run in a background tab (rAF paused); a workspace switch or task end while hidden is applied only on return. Acceptable for a desktop tool, but `every()` keeps polling with `setTimeout` while hidden (avatar polling "only while the workspace shows" still polls when the tab is hidden). **low**
4. `effect()` runs its first time synchronously but later runs a frame late, so code mixing `sh.ws.peek()` and effect-driven flags (`inWorkshop`) sees two truths for one frame (Workspaces finding 1). **low**

**Score:** logic 4/5, UI/UX n/a (4/5 as an enabler). Top fixes: (a) try/catch per effect with a console error and re-queue (S); (b) reschedule when rounds run out (S); (c) pause `every()` on `document.hidden` (S).

---

### Feature: Accessibility

**What exists.** Landmarks and labels per region (`ui/shell.ts:71-81`), tabs pattern on rail and tab rows, splitters with `aria-value*`, F6 / Shift+F6 region cycling (`:374-380`), combobox palette (`ui/command.ts:93-131`), dialog focus trap, `aria-disabled` + description while busy (`ui/progress.ts:181-194`), single-key off switch (WCAG 2.1.4), `lang="en"` on English move names (`words.ts:105`), axe on 11 states, keyboard-only test.

**Findings (beyond those listed per feature).**
1. `#mute` has the English name "Mute" and no `aria-pressed` (`projects/studio-demo/index.html:38`; the glyph alone shows the state, `audio-ui.ts:11-16`); glossary says "Tắt tiếng, Bật tiếng". The Studio renames `#help` (`studio.ts:254-256`) but not `#mute`. **med**
2. Note cards not keyboard reachable (Notes UI 1); popovers without focus management (Region grid UI 3); toasts as late live regions (Toasts logic 1). **med**
3. Toasts and the loading cover sit outside `#studio`, so F6 never reaches a toast's action (`toast.ts:159`). **low**
4. No `prefers-reduced-motion` handling in `studio.css`; it exists in `styles/base.css`, `tokens.css`, `ui.css` (grep), so most motion is covered; unconfirmed for the stage's camera flights (`cam` is area C). **low**

**Score:** UI/UX 4/5. Top fixes: Vietnamese name + `aria-pressed` on `#mute` (S); keyboard note cards (S); popover focus (S).

---

### Feature: How `studio.ts` wires everything (split candidates)

`mount()` is one 2,080-line closure. Measured repetition: `own(` 33×, `isBoss(` 28×, `weaponOf(` 18×, `localOn(` 14×, `apart(` 11×, `fightFirst()` 11×, `press(` (clicking legacy DOM buttons) 14×. What it owns, by line range, and where it belongs:

| Lines | What | Proposed home |
|---|---|---|
| 86-191 | item → stand resolution (`own`, `apart`, `weaponOf`), `Subject` for the camera | `stage/subjects.ts`: one `Stand` interface per kind (fighter, boss, weapon, VRM, local, workshop) |
| 213-249 | frame tick `each()`: replay, skill curve, vfx, stands, timeline, notes marks | a new loop module with registered tickers |
| 259-298, 380-451, 572-600, 1931-1934 | shell construction, transport bar, scene/audio popovers, top-bar tools | a new shell-setup module |
| 305-357 | Xưởng nhân vật wiring and enter/leave | `workspaces/charakuru.ts` |
| 452-490, 1367-1441 | Phòng tập panel, HUD, practice bridge | `workspaces/arena.ts` |
| 603-686, 1929 | `nowOf` and the timeline adapter: the chain insp → vfx → own → boss → host is repeated in `clips`, `hidden`, `play`, `seek`, `rate` and the `clip.play` offer | `playback/router.ts` over the `Stand` interface |
| 762-918, 1551-1610 | move queue, loop, dummy, `runFx`, `measureAll`, move list rows, `fx.*` commands | `vfx/moves.ts` |
| 997-1118 | `sync`, `clean`, arena and per-workspace stage memory | `stage/controller.ts` |
| 1119-1242 | in-page slot loading, cover, `bring`/`needFight` | a new loading module |
| 1244-1303 | `choose()` | a new selection module (uses subjects + stage controller) |
| 1446-1550 | `panelOf`, `showTarget`, `ui.*`, `ws.*`, `panel.*` commands | `ui/targets.ts` (pure, testable) |
| 1711-1902 | `read()`, state apply table, `movePlan` | a new state-host module next to `state.ts` |
| 1903-1930 | palette offers | each owning module calls `offer()` itself |
| 1936-2093 | startup order and `__studio` assembly | a new startup module + `api.ts` |
| 2095-2168 | QA, perf HUD and test handles | `qa.ts` / a new testing module |

**Logic findings.**
1. Legacy DOM as the source of truth: Bloom and Độ nét are read from button text/attributes (`studio.ts:1714-1718`) and set by clicking hidden buttons (`:1685-1697,1800-1804`); `words.ts:92-101` translates them with `MutationObserver`s. Any wording change breaks state and links. **med**
2. `ITEMS.splice(ITEMS.findIndex(…), 1)` in `made.removed` and `dropping` (`studio.ts:128,532`): when the id is absent, `findIndex` is −1 and the last item is removed. **med**
3. Two editors with two shells: `editor.ts` has its own layout (`editor.html`), no palette, no guide, no undo, no notes, toasts written into the footer (`editor.ts:73`); the guide's first section describes this editor while the rest describes the packaged Studio. Every shell feature in this area exists twice or not at all. **high** (architecture)
4. `__studio` is assembled from v1 members plus objects patched later (`studio.ts:2129-2130,2167`), so its shape depends on timing. **low**

**Score:** logic 2/5 (maintainability), UI/UX n/a. Top fixes: (a) extract `ui/targets.ts`, the new loading and state-host modules first: pure, low risk, gate unchanged (M); (b) introduce the `Stand` interface and collapse the dispatch chains (L); (c) move Bloom/Độ nét into a typed settings signal and retire `press()`/`words.ts` live translation (M).

---

### Cross-cutting findings for this area

1. **No user-visible error channel after start-up.** Button commands reject into the console (`ui/commands.ts:61`), effects swallow (`ui/store.ts:354`), restore skips silently (`state.ts:112-113`), many `.catch(() => {})` (`studio.ts:1207,1218,1247`). The strict sweep catches console errors in CI, the user sees nothing.
2. **State that should be per-project/per-scope is global, and per-browser memory leaks into shared artefacts.** One undo stack across workspaces and items; link defaults from local stage memory; notes `where()` in workspaces with no item.
3. **Two shells, two dialog systems, two naming schemes.** `editor.ts` vs `studio.ts`; kit `dialog()` vs native `<dialog>`; "AAA Studio" vs "Vesper Studio"; hard-coded "Studio Demo" and "Đặt lại demo".
4. **Polling and freshness.** Notes never refresh, the project document never refreshes, conflicts appear only at save time. Area B's workshop polls every 2 s; the rest of the shell has no freshness model.
5. **Unguarded localStorage writes** in shell, keymap, palette, notes (`ui/shell.ts:67`, `ui/keymap.ts:346`, `ui/palette.ts:102`, `notes.ts:165`) while reads are all guarded.
6. **Doc drift**: notes folder, "C" key, task exclusivity, tab memory, note status labels (cited above).

### Upgrade ideas (logic and UI/UX), ranked by value/effort

| # | Idea | Value | Effort | Fixes |
|---|---|---|---|---|
| 1 | **Error channel**: global `unhandledrejection` → error toast with "Chép chi tiết"; `bind()` catches like the palette; `restore()` skipped parts toasted; per-effect try/catch | high | S | Startup L1, Store L1, Deep links UI 2, Cross 1 |
| 2 | **Notes freshness and keyboard**: `every(shown, reload, 5 s)`, toast on status change, cards as focusable rows, confirm before discarding text, fix footer path | high | S | Notes L1, L4, UI 1-2 |
| 3 | **Link hygiene**: fixed defaults (not per-browser), param whitelist (drop `manage`/`model` after use), `project` in every URL incl. `refuse()`, restore `item` before `ws` or stop `choose()` leaving the workshop on restore | high | S | Deep links L1-3, Workspaces L2 |
| 4 | **Toast rework**: one persistent live region, hover/focus pause, length-based duration, action toasts never evicted by plain ones, copyable long text | med | S | Toasts L1-2, UI 1, Deep links UI 1 |
| 5 | **Task model**: `exclusive` vs `background` tasks, locking derived from kind, top-bar indicator when dock closed, standard end toast | med | S | Tasks L1-3, UI 1 |
| 6 | **Palette quality**: recents keyed by id+args, ranked fuzzy match with highlights, key-conflict assertion | med | S–M | Palette L1-2, UI 1 |
| 7 | **Scoped undo**: entries carry `{ws, item, project}`; Ctrl+Z acts on the current scope first, out-of-scope entries are skipped with a notice; typed scene settings replace `press()` | med | M | Undo L1-2, L5; studio.ts L1 |
| 8 | **Project lifecycle v2**: Studio-wide dirty model (view, presets, selection) with autosave draft or close prompt; cross-window notice via `BroadcastChannel`; field-wise rebase on `STALE_BASE`; precise error messages; binary upload/download instead of base64 JSON; rename/delete/duplicate projects on the home page | high | M–L | Project L1-5, L7 |
| 9 | **Project panel on the kit**: `dialog()`/alert dialog, commands with `data-cmd`, dated backups, project-aware wording ("Đặt lại dự án"), project name in the top-bar title | med | M | Project UI 1-6 |
| 10 | **Split `studio.ts`** in the order of the table above: pure modules first (`ui/targets.ts`, the new loading and state-host modules, palette offers moved to owners), then the `Stand` interface and `playback/router.ts`, then workspace modules with enter/leave | high (long-term) | L | studio.ts L1-4, Workspaces L1, L3 |
| 11 | **One shell for both editors**: make `editor.ts` a "data-only" mode of the docked shell (same top bar, palette, guide, notes, undo, toasts), so area A exists once | high (long-term) | L | studio.ts L3, Startup L2, Cross 3 |
| 12 | **A11y polish**: `#mute` Vietnamese name + `aria-pressed`, popover focus in/out, splitter double-click reset, rail labels on one line (shorter labels or two-line layout by design) | med | S | Accessibility 1-3, Region grid UI 1, 3, Workspaces UI 1 |

## Area B: Characters

### Overview

Area B is everything about looking at, importing and making characters: the **Nhân vật** workspace (item tree, **Sổ nhân vật**, **Rig**, **Vật liệu**, **LOD**, **Hiệu năng**), the models a person adds (the transient **Mở model từ máy…** and the persistent **Tài nguyên** panel), the finished characters of **Xưởng nhân vật** that come back as `avatar:<id>` items with versions, and **Xưởng nhân vật** itself (seven steps plus **Đã xong**, agent requests, VRM versions in SQLite).

Size, counted with `wc -l`: about 4.9k lines in `apps/studio/{tree,inspect,rig,perf,perfhud,weapons,vrm-stand}.ts`, 1.3k in `apps/studio/characters/`, 8.4k in `apps/studio/avatar/` (proportion.ts alone is 1,061), 0.37k in `apps/studio/project/panel.ts`, and the engine copy in `packages/avatar/` (about 2.9k lines of `.mjs`, plus assets and PROVENANCE.json). Total in scope: about 17k lines.

How it is wired: everything is built inside `mount()` in `apps/studio/studio.ts`.
- `:95-140` builds the stands: weapon, HIYUKI, VRM fighters, project characters, local models.
- `:103-135` holds the `projectCharacters` callbacks that change `ITEMS` and the tree.
- `:300` builds the tree. `:310-354` builds the workshop and its enter/leave effect.
- `:498-536` builds the Rig, Vật liệu, LOD and Sổ panels.
- `:1244-1300` is `choose()`, which shows and hides every stand.
- `:1947-1951` refreshes the project characters when Nhân vật or Hoạt ảnh opens.
- `:2040` exposes `__studio.characters`, `:2052` exposes `__studio.avatar`.
- The data-only project editor (`editor.ts`, 431 lines, gone since U4.8) hosts the same workshop and a second, separate model viewer. That viewer belongs to Area A, but it matters here because **Xem 3D** behaves differently in the two hosts.

Screenshots used: `work/deepdive/shots/character-{1366x768,1920x1080}.png` and `charakuru-{1366x768,1920x1080}.png`. The Xưởng shots show an empty project ("0 nhân vật"), so the steps' UI is judged from code. No shot exists for the Tài nguyên panel.

---

### Feature: Item tree (Danh mục of Nhân vật)

- **Purpose and user flow.** The user finds an item (characters, bosses, weapons, local models, `avatar:` characters) and clicks it to put it on stage. Groups fold. **Tìm mục…** searches without diacritics: Enter picks the first match, Esc clears. A red count shows open notes.
- **How it works.** `apps/studio/tree.ts` (217 lines) builds a WAI-ARIA tree with roving tabindex (`:91-100`) and type-ahead (`:124-134`). `only(kinds)` filters rows by workspace (`studio.ts:304`, `workspaces.ts:35`). Folded groups are saved in `projectKey("tree")` (`tree.ts:21,83`). Commands: `item.choose` (palette offer at `studio.ts:1910`) and `tree.fold`. Hooks: `[data-item]`, `[data-kind]`. Rows are added and removed at runtime for local and project items (`tree.ts:175-192`).
- **Coverage.** `tests/studio-ui.mjs keyboard` and `workspaces` (the tree contract, Alt keys); `tests/studio-character.mjs` (opens *dummy.glb*, which adds a row). Not reached: rename of a project item, which calls `tree.remove` then `tree.add` (`studio.ts:115-119`), and removal of a project item.
- **Logic findings.**
  1. *Med.* `removed(id)` in `studio.ts:128` runs `ITEMS.splice(ITEMS.findIndex(...), 1)` with no `-1` guard. In `characters/project.ts:72-77`, `keep()` puts a character into `list` *before* it checks that the version in use has a URL, and it only calls `added()` when that URL exists. A character whose `current` matches none of its versions is therefore in `list` but never in `ITEMS`. If such a character is later removed, the splice removes the **last** item of `ITEMS`. The same character also shows as a dead chip in Sổ nhân vật, because `item.choose` refuses ids that are not tree rows (`tree.ts:69`). Unconfirmed whether the server can ever send `current: null` with versions.
  2. *Low.* `none` ("Không có mục nào khớp.", `tree.ts:30,159`) also shows when the workspace filter alone hides everything, for example an empty project with no search. The text then blames the search.
  3. *Low.* `localStorage.setItem` at `tree.ts:83` has no try/catch; other modules guard this, for example `perfhud.ts:65-69`.
- **UI/UX findings.**
  1. The tree's group is called "Vũ khí" (`projects/studio-demo/studio/characters.ts:72`), but Sổ nhân vật calls the same group "Trang bị" (`characters/panel.ts:52-57`). The screenshot shows both side by side. The guide uses "Trang bị" for Sổ and "Weapons" for the tree.
  2. The tree's `aria-label` is always "Nhân vật, boss và vũ khí" (`tree.ts:27`), including in Kỹ năng VFX, where it also lists "Skill của tôi".
  3. Rows show a sub-line ("Avatar VRM · Charakuru", "VRM · Kiếm tu") but no status: loading, missing file, or which version is in use for an `avatar:` item. A missing GLB only shows up after the click, as a toast.
- **Score.** Logic 4/5, UI/UX 3/5. Top fixes:
  - Guard the splice and only put a character into `list` once it has a file (S).
  - Use one group name for weapons (S).
  - Add a status badge on each row: missing, loading, "Bản n" (M).

### Feature: Sổ nhân vật (character register, "Model trên sân", "Ngân sách model", "Phiên bản")

- **Purpose and user flow.** The user reads the item's book entry (name, kind, source, rig root, attachment points, look-at bones, equipment, files, notes, Spine notes) and the live numbers of what is drawn. On the dev server there is also a budget table. For an `avatar:` character, the user switches versions here.
- **How it works.** `characters/panel.ts` (331 lines, of which registry.ts is 10) has these parts:
  - `drawIndex`, `drawAbout`, `drawStats`, `drawTable`, `drawLocal` (`panel.ts:121-261`).
  - Redraw comes from an effect on `shown`, `stage` and `project.rev` (`:305-311`). `every(o.shown, drawStats)` re-reads once per second (`:314`).
  - The numbers come from `readModel()` (`characters/model.ts:89-171`) through `modelNow` (`studio.ts:508-512`).
  - The budget table fetches `projectTool("assets")` on dev only (`panel.ts:101-113`).
  - Commands: `char.open`, `char.drop`, `char.assets` (`:299-303`), `char.version` (`project.ts:129-145`).
  - Hooks: `[data-stat]`, `[data-versions] [data-version]`, `[data-local]`.
- **Coverage.** `tests/studio-character.mjs`: numbers match the file, labels do not wrap, Vật liệu, LOD, dummy.glb. `tests/studio-workshops.mjs character`. `tests/studio-avatar-project.mjs`: Phiên bản on the preview server. Not reached: the budget table with a manifest (it needs dev), `char.version` failing, and numbers while a Rig mode is on (finding 1).
- **Logic findings.**
  1. *Med.* Rig modes pollute "Model trên sân", Vật liệu and LOD. `rig.ts:253-256` adds a weight overlay `SkinnedMesh` as a *child* of every body mesh, and wireframe adds a sibling (`:239-248`). Both are visible and on layer 0. `readModel()` counts every visible mesh on a layer (`model.ts:95-96`), and only the floor discs are skipped (`studio.ts:511`). So with **Trọng số** or **Xương chi phối** on, Sổ shows double meshes and triangles, and Vật liệu lists an extra `ShaderMaterial "(không tên)"` card. The mode stays on when the user switches tab, because `setMode` is only reset on a new item (`rig.ts:676-686`).
  2. *Med.* `characters/project.ts:63-68` is a second HTTP client with no error words. A failed `char.version` toasts the raw code, for example "Không đổi được bản của X: not_found" or "HTTP 500" (`project.ts:122-123`). `avatar/api.ts` already maps every code to Vietnamese (`api.ts:90-156`).
  3. *Med.* `refresh()` failures only reach `console.warn` (`project.ts:105-108`). If the project's routes are down, finished characters silently disappear from the book and the tree, and the user gets no notice.
  4. *Low.* The budget table covers only `CHARACTERS` (`panel.ts:215`): not weapons, not `avatar:` characters, not local models. Local models are checked only against the `default` budget, in a separate code path (`local.ts:127-130`), with different cells (bytes and texture only).
  5. *Low.* Three panels each call `modelNow()` (a full traversal) once per second while shown (`panel.ts:314`, `materials.ts:38`). At 1920x1080, Sổ and LOD both show by default, so that is 2 traversals a second. The cost is small, but the results could be shared.
  6. *Low.* `vertices` counts `position.count` per mesh, so geometries shared by several meshes are counted twice (`model.ts:138`).
- **UI/UX findings.**
  1. **"Trong sổ" repeats the item tree.** The chips duplicate the Danh mục rows next to them (both visible in `character-1366x768.png`) and take about 120 px of a 304 px column at 1366x768.
  2. Developer text shows to the user: raw paths ("public/assets/hiyuki/HIYUKI.glb · …", `panel.ts:167`), notes naming *projects/studio-demo/studio/avatar.ts* and `docs/production/assets.md`, "chạy npm run studio:assets" in a build (`panel.ts:203-204`), and the "Chưa có model trên sân" hint pointing to a doc (`:180`).
  3. The Spine note is a 3-row read-only `textarea` (`panel.ts:84`). In the 1920 shot its text is cut mid-sentence and needs scrolling. It is reference-only text that takes space on every item.
  4. **Phiên bản** buttons say only "Bản 2", "Bản 1". The date is only in a tooltip, and nothing says what changed or the file size. "Phiên bản" also means the VRM version *string* in Thông tin VRM (`avatar/workspace.ts:65`): one word, two meanings.
  5. A file over 40 MB gets an error-styled toast (`panel.ts:273`, `{error:true}`) but the load goes on. That is a warning shown as an error.
  6. The 1366x768 shot shows the column is long. Sổ stacks Trong sổ, entry, Model trên sân, Spine, Ngân sách model and Model từ máy in one scroll, with no collapsing and no in-page anchors.
- **Score.** Logic 3/5, UI/UX 2/5. Top fixes:
  - Leave Rig overlays out of `readModel`, by tagging them `userData.studioOverlay` and skipping them (S).
  - Use `avatar/api.ts` for `char.version` and toast when `refresh()` fails (S).
  - Restructure Sổ: drop "Trong sổ", turn file paths into a "Tệp" detail, fold Spine and the budget into a collapsible "Kỹ thuật" section (M).

### Feature: Rig tab

- **Purpose and user flow.** The user inspects skins and bones, toggles **Khung xương**, **Điểm gắn** and **Hướng nhìn**, switches material mode (**Gốc**, **Wireframe**, **Trọng số**, **Xương chi phối**), and holds blendshape sliders over the game's values (with undo).
- **How it works.** `apps/studio/rig.ts` (688 lines):
  - `find()` takes the skins nearest the subject, within 12 m (`:139-153`). `refresh()` re-reads per item key (`:154-172`).
  - Overlays share the body's skeleton (`:208-219`) and are compiled up front with `compileAsync` (`warm`, `:403-433`).
  - Blendshape holds are applied in `scene.onBeforeRender` (`:478-486`).
  - The gaze handle is a DOM div on `document.body` (`:346,359`).
  - Commands: `rig.skeleton`, `rig.sockets`, `rig.gaze`, `rig.mode`, `rig.weights`, `rig.reread`, `rig.release`.
  - `__studio.rig` exposes `info`, `mode`, `gaze`, `hold`, `ready`, `reset`.
- **Coverage.** `tests/studio-lab.mjs` (rig part), `tests/studio-workshops.mjs character` (rig mode), `tests/studio-ui.mjs fields` (inspector controls and undo). Not reached: gaze dragging, and a mode left on across tabs.
- **Logic findings.**
  1. *Med.* See Sổ finding 1: overlays are not marked as Studio objects, so every scene reader counts them. That includes `readModel` and `perf.memory()`, which counts geometries once each, so the GPU memory estimate is fine there.
  2. *Med.* The weight bone index is the first skeleton's (`pickBone`, `:559-564`), but the overlay goes on *every* skin (`:253-256`). On items with several skeletons (a character plus weapon skins), other skins highlight whatever bone happens to share that index.
  3. *Low.* `refresh()` clears `held` but not `orig` (`:163`). When the same item is re-read (`rig.reread`, or skins that load late), values that were held stay written into `morphTargetInfluences` with no row holding them. For an undriven VRM morph this sticks until the item changes.
  4. *Low.* The gaze ray and handle live on `scene` and `document.body`. They are only removed by `reset()` (on `choose`) or the toggle. Switching workspace without choosing an item leaves the handle over another workspace's panels. Unconfirmed: depends on whether `choose` runs on workspace change.
- **UI/UX findings.**
  1. Every toggle calls `draw()`, which rebuilds the whole blendshape list (`:591,596`). Any `<details>` the user opened (Mắt, Miệng…) closes when they press **Khung xương** or change mode. HIYUKI and Tạ Hồi Yến have 26 morphs each.
  2. Numbers are formatted with `toLocaleString("vi")` (`:575-576`, "122.588"). Sổ, Vật liệu and Hiệu năng use the kit's `int()` thin space ("122 588"), which is the guide's rule.
  3. The gaze handle is pointer-only and `aria-hidden` (`:359`), and the angle readout has no keyboard alternative. `rig.mode` and `rig.release` have no palette offer, so Ctrl+K shows them locked (the audit lists `rig.mode`).
  4. Choosing a mode on an item with no skin (a weapon) presses the button and draws nothing. Only the summary's "không có" hints at why.
- **Score.** Logic 3/5, UI/UX 3/5. Top fixes:
  - Tag overlays and skip them in readers (S, shared with Sổ).
  - Rebuild blendshape rows only when the skin set changes, and keep `open` state (S).
  - Use `int()` and add a palette offer for `rig.mode`, plus arrow-key nudging for the gaze target (S).

### Feature: Vật liệu and LOD

- **Purpose and user flow.** Read-only. Vật liệu shows material cards with type, meshes and texture slots, plus a sortable texture table with GPU estimates. LOD shows `T.LOD` levels, or one "Gốc · LOD0" row.
- **How it works.** `characters/materials.ts` (132 lines). `follow()` redraws when the item or the key numbers change (`materials.ts:23-39`). It uses `dataTable` with ids `char-textures` and `char-lod`. Hooks: `[data-material]`, `[data-type]`, `[data-stat=textureBytes]`.
- **Coverage.** `tests/studio-character.mjs`. Not reached: compressed textures (KTX2), multi-material meshes.
- **Logic findings.**
  1. *Low.* A mesh with several materials gives all its triangles to the first material (`model.ts:159-160`, documented).
  2. *Low.* Texture bytes assume RGBA8 (`model.ts:109`), while `perf.ts:264-271` already has a format-aware `textureBytes`. The two estimates disagree on compressed or float textures.
  3. *Low.* Material cards are keyed by name only (`data-material`), and VRM exports often repeat names.
- **UI/UX findings.**
  1. Cards show a type badge ("MToonMaterial") but no preview colour or texture swatch. For a look-dev check that is the first thing wanted.
  2. LOD is a dock tab for a table that today always has one row "Gốc · LOD0". At 1366x768 the dock is closed by default, so it is hidden. It could be one line in Sổ until a model has LODs.
- **Score.** Logic 4/5, UI/UX 3/5. Top fixes:
  - Share `textureBytes` with perf.ts (S).
  - Add swatches and thumbnails on the material cards (M).
  - Fold LOD into Sổ while no model has LODs (S).

### Feature: Hiệu năng panel and the status-bar strip (as seen from Nhân vật and Xưởng)

- **Purpose and user flow.** Live FPS, p95, draw calls, triangles, shaders, geometries and textures. A per-move cost table with **Đo tất cả**, **Xóa** and **Tải JSON**. **Dải ở thanh trạng thái** toggles the HUD.
- **How it works.**
  - `apps/studio/perf.ts` (432 lines) samples in `scene.onAfterRender` (`:84-111`). Meters are signals with fixed text nodes (`:369-385`). `memory()` walks the scene and the render targets it tracks (`:229-327`).
  - `perfhud.ts` (85 lines) writes one text node at most 4 times a second. Its key is `vesper_studio_perfhud_v1`.
  - **Đo tất cả**, **Xóa** and **Tải JSON** are added in `studio.ts:854-896`.
- **Coverage.** `tests/studio-ui.mjs dock`, `baseline`; `tests/studio-workshops.mjs qa` (Perf HUD, GPU memory).
- **Logic findings.**
  1. *Low.* `measureAll()` on an item with no moves starts a 0-step task and ends immediately (`studio.ts:837-849`). There is no `enabled` or `why` on `perf.measureAll`.
- **UI/UX findings.**
  1. In **Nhân vật** and **Xưởng nhân vật**, the tab is move-centric: **Đo tất cả**, a "Chiêu" table, and the empty text "Bấm một chiêu trong danh sách chiêu (workspace Kỹ năng VFX)…" (`perf.ts:352,366`). These workspaces have no move list (1920 shot). What a character view needs is the item's own static cost: its draw calls, triangles, texture memory and shader count against the budget.
  2. FPS appears twice: top bar "99 FPS" and the panel's FPS.
  3. "Dải ở thanh trạng thái" is an unclear label for a toggle. "Hiện số ở thanh trạng thái" with a pressed state would say what it does.
- **Score.** Logic 4/5, UI/UX 2/5. Top fixes:
  - Disable **Đo tất cả** with a reason when the item has no moves (S).
  - Show an "item cost" block in Nhân vật: calls, triangles and texture MB of `modelNow()` against the budget (M).
  - Drop the duplicate FPS (S).

### Feature: Local models (Mở model từ máy…)

- **Purpose and user flow.** Open a self-contained `.glb` or `.gltf` from disk without copying it. It is compiled, then shown on its own spot as a "Model từ máy" item. **Bỏ** frees it. It is gone on reload.
- **How it works.**
  - `characters/local.ts` (203 lines) loads through an object URL (`:88-96`). It scales to 1.8 m when far off a person's size (`:116-119`).
  - It checks the `default` budget (`:127-130`) and compiles with `compileAsync` (`:77-85`). `drop()` disposes geometries, textures and skeletons (`:156-181`).
  - The wiring is `opened` and `dropping` (`studio.ts:525-535`).
- **Coverage.** `tests/studio-character.mjs` (dummy.glb open and remove), `tests/studio-workshops.mjs character`.
- **Logic findings.**
  1. *Med.* VRM is refused (`local.ts:89` regex, `panel.ts:87` accept). The Tài nguyên panel takes `.vrm` but this path does not. Also, the loader has no VRM plugin, so a VRM read here (the Tài nguyên → Xem 3D route, see below) is drawn as plain glTF: MToon is lost and a VRM 0.x faces the wrong way.
  2. *Low.* If `budget()` (a dynamic import) fails, the root is already in `holder` and leaks (`local.ts:124,127`).
  3. *Low.* Opening the same file twice makes two items (`local:1`, `local:2`), with no dedupe by name and size.
  4. *Low.* `show(null)` never resets `key.intensity`. It relies on `weaponStand.show` running first in `choose()` (`studio.ts:1256-1259`). That order coupling is undocumented.
- **UI/UX findings.**
  1. Two import paths with different rules:

     | | Formats | Size rule | Persistence | Where it shows |
     |---|---|---|---|---|
     | Sổ → Mở model từ máy… | GLB, glTF | warning over 40 MB | transient | the tree |
     | Tài nguyên → Nhập | GLB, VRM | hard limit 22 MiB | saved | not in the tree of the packaged Studio (next feature) |

     Nothing explains when to use which.
  2. Loader errors are shown raw and in English ("Không mở được x.gltf: <GLTFLoader message>", `panel.ts:281`). An external-buffer `.gltf` fails with a technical message, not "gói mọi dữ liệu trong một tệp".
- **Score.** Logic 3/5, UI/UX 2/5. Top fixes:
  - Accept `.vrm` and route it through `characters/vrm.ts` (S).
  - Merge both entry points into one "Thêm model" flow: open now (transient) or keep in the project, with the same limits (M).
  - Translate loader errors (S).

### Feature: Tài nguyên (project asset panel)

- **Purpose and user flow.** Search assets, rename them, import a GLB or VRM (at most 22 MiB), **Xem 3D**, **Thay tệp**, **Xóa** a model, **Gỡ khỏi catalog** and **Đưa lại** a sample, add a project note, set the playback level per sound cue, **Lưu trên máy**, use backups and **Đặt lại demo**.
- **How it works.**
  - `apps/studio/project/panel.ts` (367 lines) builds a native `<dialog>` with `innerHTML` (`:59-85`) and plain buttons with `onclick` (`:40-46`).
  - The upload is sent as base64 inside the JSON body (`:47-54,343-347`). A retry keeps its request id (`:309-358`).
  - **Xem 3D** calls `session.showModel()` (`session.ts:106-119`).
- **Coverage.** `tests/project-server.mjs` (routes, revisions, 412), *projects/studio-demo/tests/browser/items.mjs* (Tạ Hồi Yến import with `AAA_HOI_YEN_VRM`). The sweep does not open file pickers (audit "Not yet swept"). No browser test drives **Thay tệp**, **Xóa** or Gỡ/Đưa lại through the panel. Unconfirmed: none was found by grep.
- **Logic findings.**
  1. *High (UX-visible).* In the packaged Studio (Studio Demo), saved project models never become tree items. `studio.ts` never reads `state.models`; grep finds only `editor.ts:213` and `session.ts`. **Xem 3D** then falls to `api.characters.open(new File(..., ".glb"))` (`session.ts:117-119`), because `__studio.characters` has no `show` member (`studio.ts:2040`, while `editor.ts:381-385` has one). The saved model therefore appears as a *transient* "Model từ máy · Trên máy này" item, which Sổ says is "mất khi tải lại trang". A saved VRM is renamed `.glb` and loaded without the VRM plugin. Only models pinned by SHA-256 (Tạ Hồi Yến) open properly (`session.ts:111-115`).
  2. *Med.* The panel holds one pending upload. Choosing a second file before saving silently replaces the first (`:271-284`). **Thay tệp** and an import share the same `<input>`.
  3. *Low.* `message()` maps any unknown error to "Chưa kết nối được kho trên máy…" (`:27-32`). A bad file or a server bug reads as "not connected".
  4. *Low.* A base64 JSON upload adds 33 % to a 22 MiB file. The limit is enforced only by the client (`:277`); the server-side limit is unconfirmed.
- **UI/UX findings.**
  1. It is the one panel outside the kit. It has no `data-cmd` (its actions are not commands, not in Ctrl+K, have no keys), and it has its own `<dialog>` instead of `ui/dialog.ts`. Its `<small>DỰ ÁN TRÊN MÁY</small>` is all caps (`:61`), against "no uppercase on Vietnamese". Its CSS uses `px` fonts (`panel.css:100,126`) instead of tokens.
  2. The confirm step is an inline row of "Xác nhận" / "Hủy" (`:64,315-330`), not the kit's alert dialog, and the work area goes `inert` with no visible reason other than the status line.
  3. **Đặt lại demo** is labelled "demo" in every project, including user projects (`:81`).
  4. Rows mix very different things (models, clips, sounds, VFX) with only a small category label. There is no filter by category and no thumbnail.
- **Score.** Logic 2/5, UI/UX 1/5. Top fixes:
  - Implement `__studio.characters.show(model)` in `studio.ts`: load a saved model as a project item through the VRM-aware loader, and list saved models in the tree (M).
  - Rebuild the panel with the kit (`dialog`, `button({cmd})`, `dataTable`, `searchField`), with commands and category tabs (M/L).
  - Allow queued uploads, or one upload per row (M).

### Feature: Finished characters in Nhân vật and Hoạt ảnh (`avatar:<id>`, Phiên bản)

- **Purpose and user flow.** Each character with a finished VRM version is an item on the shared VRM spot, playing the kit's walk. The user picks another version in Sổ (or with `char.version` from Ctrl+K), and the stand swaps the file.
- **How it works.**
  - `characters/project.ts` (183 lines) calls `GET …/avatars/versions` (`:91-110`). `keep()` creates or swaps a `vrmStand` (`:72-86`). `pick()` posts `…/pick` (`:113-126`).
  - `vrm-stand.ts` (405 lines) loads with `characters/vrm.ts` (`loadVrm`, `:31-51`), with `trim` and `stage`. It **dims MToon by 0.55** (`vrm-stand.ts:81-88`).
  - The list refreshes on each entry into Nhân vật or Hoạt ảnh (`studio.ts:1948-1951`). A link to an item that is not loaded waits in `wantedItem` (`:1947`).
- **Coverage.** `tests/studio-avatar-project.mjs` and `tests/avatar-versions.mjs`. Not reached: pick failure, a character deleted while on stage, rename.
- **Logic findings.**
  1. *Med.* The same VRM looks different in the workshop and in Nhân vật. `vrm-stand.ts` halves MToon lit and shade colours for the Studio light rig. The workshop's `vrm-view.ts` plays the VRM through `packages/avatar/preview-avatar.mjs` without that dim (grep finds no dim in `apps/studio/avatar`). The user approves a look in Đã xong and sees another one in Nhân vật. There are three VRM paths in total: `characters/vrm.ts` (whose header claims "the Studio's one way to open a VRM"), `preview-avatar.mjs`, and `editor.ts`.
  2. *Med.* Race: `refresh()` and `pick()` are not serialized. A GET that started before a POST `pick` can land after it, and `keep()` swaps back to the old version until the next refresh (`project.ts:91-126`). Unconfirmed in practice.
  3. *Low.* On removal, `stands.get(item)?.unload()` runs but the stand stays in `stands`, in `vrmStands` and in `floors` (`project.ts:95-101`, `studio.ts:109-111`). Stands of deleted characters are ticked (they return early) for the page's life.
  4. *Low.* `wantedItem` is only resolved when Nhân vật or Hoạt ảnh opens. `?ws=vfx&item=avatar:…` and a link to a trashed character fall back to the default item with no toast.
  5. *Low.* `swap(() => file)` always gets a new closure, so `next === source` (`vrm-stand.ts:317`) never matches. Correctness depends on `shown` in project.ts.
- **UI/UX findings.**
  1. A load failure toasts the raw `o.error` (`studio.ts:1282`), for example the GLTFLoader's English text.
  2. Version switching is only in Sổ. The Hoạt ảnh picker shows no version, so a user in Hoạt ảnh cannot tell which version is playing.
- **Score.** Logic 3/5, UI/UX 3/5. Top fixes:
  - One VRM look: move the dim into `characters/vrm.ts` (or a stage lighting profile) and use it in the workshop too (M).
  - Serialize pick and refresh (S).
  - Show "Bản n" in the tree and picker sub-line (S).

### Feature: Xưởng nhân vật shell (list, strip, Bước, Thông tin VRM, Tiến trình)

- **Purpose and user flow.**
  - Danh mục lists the project's characters (create, duplicate, rename, delete, import `.charakit`).
  - The strip shows Nguồn → … → Đã xong. Passed steps open for review; steps ahead are closed.
  - Bước gives what the step does, the agent buttons, Làm lại từ bước này, and Sang Chạy thử, Hoàn tất or Xuất.
  - Thông tin VRM edits the VRM's metadata. Tiến trình shows the current request and Nhật ký.
- **How it works.**
  - `avatar/workspace.ts` (805 lines) keeps its state in signals: `list`, `chosenId`, `viewing`, `request`, `info`, `features`. It polls `listCharacters` and `currentRequest` every 2 s while shown (`:136-183`), with a ticket guard (`:137-140`).
  - It defines 17 `avatar.*` commands with Shift-keys (`:476-493`); the steps add about 14 more.
  - It talks to `avatar/api.ts` (308 lines, codes to Vietnamese at `:90-156`). The stage spot is `avatar/stage.ts` (191 lines).
  - Workflow constants are in `avatar/steps.ts` (108 lines).
- **Coverage.** `tests/studio-avatar.mjs` (shell, CRUD, one WebGL context, no GPU leak), `tests/studio-avatar-dev.mjs`, `tests/avatar-workflow.mjs`, `tests/studio-ui.mjs workspaces`. Not reached: polling under a slow server, broken characters (`Character.error`).
- **Logic findings.**
  1. *Med.* **Xuất VRM** is not gated on an author. `avatar.exportVrm` is enabled whenever `place() === "finished"` (`workspace.ts:492`). Without a **Tác giả**, Shift+E still fires an anchor download (`:370-376`), and the server writes `authors: [""]` (`apps/api/avatar/server-late.mjs:49-51`). That server's own comment says "the screen asks for one before exporting". Only a hint line warns (`steps/finish.ts:188-191`).
  2. *Med.* The chosen character is not remembered: `chosenId` starts `null` and falls to `items[0]` (`:101,174`). `__studio.snapshot()` has no workshop fields (`studio.ts:1719-1767`). So a note written in Xưởng (N), or a copied link, cannot return to the character and step. That breaks the guide's promise that a note returns to the exact place.
  3. *Low.* `Character.error` (a character whose project.json is unreadable) is never shown. `fill()` ignores it (`:534-557`), so a broken character looks normal until a step fails.
  4. *Low.* Polls are not single-flight. `every()` fires every 2 s even while the last pair of fetches is pending, so a slow server piles up requests. The ticket guard fixes order, not load.
  5. *Low.* Nhật ký is built by diffing polls and kept in memory only (`LOG_KEEP` 40, `:39,119`). It is lost on reload, and agent steps faster than 2 s are skipped.
  6. *Low.* `loadDetail()` swallows errors to `null` (`:169-170`). Thông tin VRM then sits at "Đang tải thông tin…" forever.
  7. *Low.* `stage.ts` placeholders for Nguồn and Ảnh (`:57-64`) are still built and drawn behind the full-width 2D frame. They are dead visuals, and their canvas textures are made on every step entry.
- **UI/UX findings.**
  1. **The transport row is live in the workshop.** Toàn thân, Chân dung, Phía sau, Xoay, play, step, the scrubber of the hidden item's clip ("frame 628/736"), 1x ½ ¼, Lặp and Tại chỗ all show and run (`charakuru-1920x1080.png`). Steps 5–7 have their own **Tạm dừng/Chạy** (Shift+U), and Kiểm mesh has its own **Xoay chậm** (Shift+Space). So there are two sets of controls with different meanings.
  2. The empty state is weak. The viewport is an empty stage, the call to action sits in a small frame card at the bottom left, and the browser toolbar wraps to two rows at 232 px ("Xóa" alone on the second row at 1366).
  3. There are about 31 Shift-letter keys (Shift+N, D, I, A, R, C, F, E, K, O, W, S, G, L, P, H, B, T, J, V, Q, U, M, X, Space, PageUp/Down, arrows). They respect `keys.single` (`ui/keymap.ts:43-46`), but they are arbitrary and close to undiscoverable. **Shift+F Hoàn tất** runs with no confirm (`:361-368`) and makes a new project version.
  4. Delete says "chuyển vào thùng rác của dự án" (`:262`), but no route or UI restores from the trash (`api.ts` has no restore; `server-characters.mjs:102` only `trashCharacter`).
  5. **Phiên bản** in Thông tin VRM (`:65`) clashes with **Phiên bản** in Sổ nhân vật.
- **Score.** Logic 4/5, UI/UX 3/5. Top fixes:
  - Hide the transport row (or make it drive the step's VRM) in `charakuru` (S/M).
  - Gate export on an author, and confirm Hoàn tất (S).
  - Persist the chosen character and step in the snapshot or link, and add a trash view with **Khôi phục** (M).

### Feature: Steps 1–3 (Nguồn, Ảnh, Kiểm mesh)

Lightly reviewed: `steps13.ts`, `source.ts`, `images.ts` and `marks.ts` were only skimmed; `mesh.ts` was read in part.

- **Purpose and user flow.** Drop a source picture. Mark fixes on the 8 images (pen, ring, arrow, pin, whole image) with numbered notes. Inspect the head and body FBX meshes on a turntable.
- **How it works.**
  - `steps/steps13.ts` (230 lines) debounces mark saves (0.4 s) and overlay PNGs (0.9 s) (`:132-161`). `flush()` runs before a request (`:144-150,202`).
  - `steps/mesh.ts` (340 lines) parses FBX and keeps it on the CPU. Its turntable uses its own `requestAnimationFrame` loop (`:229-247`).
- **Coverage.** `tests/studio-avatar-steps13.mjs` (thorough: uploads, every mark tool, meshes) on the mock.
- **Logic findings.**
  1. *Low.* `mesh.ts` runs a second rAF loop instead of `stage.tick()` (`stage.ts:173-178`), which exists for exactly this.
  2. *Low.* Pending mark saves are lost if the tab closes within 0.4 s: there is no `pagehide` flush.
- **UI/UX findings.**
  1. Kiểm mesh's **Xoay chậm** sits beside the transport's **Xoay**. Two spin buttons, two meanings.
  2. FBX and Tripo errors are shown via `errorWords`, which passes non-AvatarError messages through raw, in English (`mesh.ts:190-193`).
- **Score.** Logic 4/5, UI/UX 3/5. Top fixes:
  - Use `stage.tick` for the turntable (S).
  - Add a `pagehide` flush of marks (S).
  - Remove or retarget the transport's Xoay in this step (S, with the shell fix).

### Feature: Step 4 Tỉ lệ

- **Purpose and user flow.** Size and place the head and body with a 3D gizmo, read measurements in Tự do, Chính diện and Bên phải views, and fit the three-view pictures. Typed values are an alternative.
- **How it works.** `steps/proportion.ts` (1,061 lines) plus `proportion-data.ts` (498):
  - The extra views are drawn by the main renderer with scissor viewports inside `scene.onBeforeRender` (`:830-923`).
  - Saves are serialized in a promise queue (`:493-512`), one history entry per gesture (`:540,560`).
  - Window-level capture pointer listeners are guarded by `own` (`:959-1022`).
- **Coverage.** `tests/studio-avatar-step4.mjs` (gizmo drag, typed values, undo/redo, saves) and `tests/avatar-proportion.mjs` (parity with the kit's code).
- **Logic findings.**
  1. *Low.* Four window-level capture listeners stay installed for the page's life, in every workspace. Their guards are cheap, but this is more coupling through `scene.onBeforeRender`. There are now at least four wrappers chained by module-init order: rig, local, perf, proportion.
- **UI/UX findings.**
  1. The gizmo is mouse-only; **Nhập số** covers the keyboard. That is acceptable, but the gizmo's handle names show only on hover (`tip`).
  2. This is the densest Bước pane (part, Số đo, Nhập số, Ảnh ba mặt with 6 fields). It is not split into collapsible groups.
- **Score.** Logic 4/5, UI/UX 3/5. Top fixes:
  - Make a single ordered render-hook registry instead of chained `onBeforeRender` (M, cross-cutting).
  - Fold the Bước pane into sections (S).
  - Show a persistent legend for the gizmo axes (S).

### Feature: Steps 5–7 and Đã xong (Rig, Biểu cảm, Chạy thử, finished)

- **Purpose and user flow.** Check the agent's rig with joint sliders and a shake test, check expressions (strength, mouth shapes, blink, gaze, gaze range), play the walk, idle, rest pose or added VRMA motions, read Tệp VRM, then Hoàn tất and export.
- **How it works.**
  - `steps/late.ts` (137 lines) registers a `vrmStepView` per place (`:21-33`) and refetches detail on `updatedAt` (`:38-64`).
  - `vrm-view.ts` (396 lines) caches fetched bytes per URL (6 entries, `:23-35`).
  - The gaze range save is debounced 300 ms and goes into history (`expressions.ts:40-69`).
- **Coverage.** `tests/studio-avatar-steps57.mjs` and `tests/avatar-export.mjs` (exported VRM meta, humanoid, lookAt).
- **Logic findings.**
  1. *Med (unconfirmed).* `bytesOf()` caches by URL for the module's life (`vrm-view.ts:23-35`), and `files.vrm` has no version query (`apps/api/avatar/server-characters.mjs:90`, `fileURL(id, path)` without `version`). If an `expressions-redo` or free request rewrites the VRM at the same `path`, the step view keeps showing the cached old bytes until five other files push it out. Whether document paths change per revision was not confirmed.
  2. *Low.* The free request's text (`requests.ts:80,302`) is one signal shared by all characters and never cleared after a request is made.
- **UI/UX findings.**
  1. The export blocker (no author) shows as a hint line while the **Xuất VRM** button stays enabled (`finish.ts:188-191` against `workspace.ts:492`).
  2. Agent failure text shows verbatim ("Agent báo lỗi: …", `requests.ts:274`), in whatever language the engine or agent wrote.
- **Score.** Logic 3/5, UI/UX 3/5. Top fixes:
  - Cache-bust the VRM by `updatedAt` or a version (S).
  - Keep the free text per character and clear it once the request is made (S).
  - Gate export (S, shared).

### Feature: Agent requests (Nhờ agent, Tiến trình, time limit, free request)

- **Purpose and user flow.**
  1. **Nhờ agent** opens a dialog with the route and editable text.
  2. **Chép lời nhờ** copies the text and creates the request.
  3. The user pastes it into Claude or Codex.
  4. The agent's begin, progress and complete calls lock the character, show a task with **Dừng**, and move the step.
  5. Then **Rút lại**, **Đóng lỗi**, the 30-minute **Quá hạn** state and **Đóng việc**.
- **How it works.** `avatar/requests.ts` (381 lines):
  - `copyText` tries the Clipboard API, then `execCommand` (`:52-74`). `open()` runs the dialog (`:103-192`).
  - `stop`, `closeStale` and `recopy` are at `:202-250`. `notice()` is shared by Bước and Tiến trình (`:253-292`).
  - The running request is a `ui/tasks.ts` task (`workspace.ts:197-218`).
- **Coverage.** `tests/avatar-requests.mjs` (every state with a simulated agent), `tests/studio-avatar-requests.mjs` (the dialog on real routes), `tests/avatar-engine.mjs`.
- **Logic findings.**
  1. *Med.* `copy()` writes the clipboard **before** the server accepts the request (`requests.ts:147-150`). If `requestJob` fails (409 locked, another request live), the clipboard already holds a request whose id the server never kept. A user who pastes anyway gives the agent a dead request. The dialog does show "Chưa nhờ được", but the clipboard is not cleared or marked.
  2. *Low.* `recopy()` falls back to `api.currentRequest().text`. After a reload with the copied stage, the text depends on the server keeping it (unconfirmed).
- **UI/UX findings.**
  1. The core loop is manual copy/paste between the Studio and a chat session. That is the biggest friction in the area. The dialog explains it clearly, but every step costs a context switch.
  2. Progress depends on 2 s polling. There is no push and no "last heard N s ago" clock until the 30-minute stale state.
  3. There is good error wording by code (`api.ts:90-156`), and the notice is consistent across Bước and Tiến trình.
- **Score.** Logic 3/5, UI/UX 3/5. Top fixes:
  - Create the request first, then copy (S).
  - Show the time since the agent's last sign live in the notice (S).
  - Longer term, dispatch directly: start an agent session from the Studio (dev server endpoint), or use an MCP/session hand-off instead of the clipboard (L).

### Feature: Soi clip quick attach (inspect.ts, only the part touching characters)

- **Logic findings.**
  1. *Low.* Dead path: `RATE_SOURCE` is empty since 2026-12-21 (`inspect.ts:93`), so `ratesOf()` (`:165-175`) never loads anything.
  2. *Low.* Attach sources are only `CHARACTERS`' `public/*.glb` files (`inspect.ts:81-90`). For HIYUKI that includes *katana.glb* and *saya.glb*, which are weapon files listed as clip sources. VRMA motions, `avatar:` characters and Tài nguyên models are not offered. Area C owns the tab's UI.
- **Score.** Logic 3/5, UI/UX 3/5. Fixes:
  - Remove `RATE_SOURCE` (S).
  - Build sources from the book, project items and VRMA (M).

### Cross-cutting findings for this area

1. **Three ways a character gets onto the Nhân vật stage, with three persistence rules.**
   - Catalog or pinned items: hard-coded, *projects/studio-demo/studio/characters.ts*.
   - Workshop versions: `avatar:<id>`, from SQLite.
   - Local models: `local:<n>`, transient.
   - Tài nguyên imports have no first-class home in the packaged Studio (Tài nguyên finding 1). One "project model" item kind, loaded by one VRM-aware loader, would unify this.
2. **VRM loading and look are forked.** `characters/vrm.ts` with its 0.55 MToon dim in `vrm-stand.ts`, `packages/avatar/preview-avatar.mjs` (workshop), and `editor.ts` (data-only editor). The same file renders differently by workspace.
3. **Two HTTP clients for the same `/avatars` routes.** `avatar/api.ts` (error words, codes) and `characters/project.ts` (raw codes, console only).
4. **`scene.onBeforeRender` and `onAfterRender` are monkey-patched by at least five modules** (`rig.ts:478`, `local.ts:70`, `perf.ts:84`, `proportion.ts:830`, plus `vrm-stand`'s host tick). Order is module-init order. A render-hook registry with explicit phases ("after pose", "overlay", "measure") would remove hidden coupling.
5. **Studio overlays are not marked.** Rig overlays, gaze lines and helpers are indistinguishable from content for `readModel`, `find()` in rig.ts and any future reader. One `userData.studio = true` convention would fix several findings at once.
6. **`studio.ts` owns the character lifecycle.** `ITEMS` mutation, tree add and remove, and the `choose()` stand switching (`:1256-1259`, five stands set one after another with shared-light side effects) live in the 2,168-line file. A `characterHost` module, which owns the stands and the item list, would cut that file and make the light ownership explicit.
7. **Developer-facing text in the user UI.** Doc paths, `npm run …`, file paths and engine or agent errors in English or Japanese all reach the screen.
8. **Workspace-agnostic panels.** Hiệu năng and the transport row show controls that do nothing in Nhân vật or Xưởng nhân vật. The workspace contract (`workspaces.ts`) lists tabs but not which controls inside them apply.
9. **Guide drift.** The guide calls the tree group "Weapons", but the screen says "Vũ khí" in the tree and "Trang bị" in Sổ. The guide says Tài nguyên imports a "GLB model", but the code takes GLB or VRM (`guide.md` "Opening a project" bullet against `panel.ts:71`). The guide says imported models are picked "in Nhân vật và vật thể", which is only true for the data-only editor.

### Upgrade ideas, ranked by value/effort

| # | Idea | Value | Effort | Fixes |
|---|---|---|---|---|
| 1 | Mark Studio overlays (`userData.studio`) and skip them in `readModel`, rig `find()` and perf readers | High: wrong numbers today | S | Sổ L1, Rig L1, Vật liệu |
| 2 | Gate **Xuất VRM** on an author, confirm **Hoàn tất**, make the request before copying | High: data integrity | S | Shell L1, UI3; Requests L1 |
| 3 | Hide or retarget the transport row in Xưởng nhân vật; give Hiệu năng an "item cost" mode in Nhân vật and disable Đo tất cả without moves | High: removes dead controls | S/M | Shell UI1; Hiệu năng UI1, L1 |
| 4 | `__studio.characters.show()` plus saved project models as tree items in the packaged Studio, loaded through `characters/vrm.ts` for `.vrm` | High: imports currently "evaporate" | M | Tài nguyên L1, Local L1 |
| 5 | One VRM module and one look: put the MToon compensation (or a lighting profile) in `characters/vrm.ts` and use it in the workshop too | High: what was approved is what is shown | M | Project chars L1, cross-cutting 2 |
| 6 | Use `avatar/api.ts` in `characters/project.ts`; toast when refresh fails; serialize pick and refresh; guard the `ITEMS` splice | Med | S | Sổ L2–L3, Project L2, Tree L1 |
| 7 | Restructure Sổ nhân vật: drop "Trong sổ", collapse Spine, budget and files into "Kỹ thuật", show the version and date on Phiên bản, rename the VRM-meta "Phiên bản" to "Số phiên bản VRM" | Med | M | Sổ UI1–UI4, Shell UI5 |
| 8 | Rebuild Tài nguyên with the kit: commands, `dialog`, `dataTable`, category tabs, queued uploads, thumbnails, "Đặt lại dự án" wording | Med | M/L | Tài nguyên UI1–UI4, L2–L3 |
| 9 | Merge "Mở model từ máy" and "Nhập" into one **Thêm model** flow (transient or keep), with the same formats and limits, and translated loader errors | Med | M | Local UI1–UI2 |
| 10 | Persist the workshop's chosen character and step in snapshots and links (notes return there); show `Character.error`; add a trash view with Khôi phục | Med | M | Shell L2–L3, UI4 |
| 11 | Rig tab polish: keep the blendshape `<details>` state, `int()` formatting, a palette offer for `rig.mode`, keyboard nudging of the gaze target, per-skeleton weight bone | Med | S/M | Rig UI1–UI3, L2 |
| 12 | Cache-bust the workshop VRM fetch by version; keep the free-request text per character | Med (unconfirmed risk) | S | Steps 5–7 L1–L2 |
| 13 | Tree row status badges (missing file, loading, "Bản n"), one weapons group name, workspace-aware tree `aria-label` | Low/Med | S/M | Tree UI1–UI3 |
| 14 | A render-hook registry instead of chained `onBeforeRender` and `onAfterRender`; extract a `characterHost` from `studio.ts` | Med (maintainability) | M/L | cross-cutting 4, 6 |
| 15 | Single-flight workshop polling (or SSE from the dev server) with a live "agent last heard N s ago" | Med | M | Shell L4, Requests UI2 |
| 16 | Direct agent dispatch from **Nhờ agent** (dev endpoint starts or attaches a session), keeping copy/paste as the fallback | High for the workflow | L | Requests UI1 |
| 17 | Remove dead code: `RATE_SOURCE` and `ratesOf`, the stage placeholders for steps that have their own tools; move the mesh turntable onto `stage.tick` | Low | S | Soi clip L1, Shell L7, Steps 1–3 L1 |

## Area C: Animation (Hoạt ảnh)

### Overview

**Hoạt ảnh** is the workspace the Studio opens in (`apps/studio/workspaces.ts:41`). Its Danh mục shows a one-row **Nhân vật** picker and the clip list. Its Thuộc tính tabs are **Ghi chú**, **Tham khảo** and **Soi clip**. Its bottom panel has **Dòng thời gian**, **Hiệu năng**, **Chuyển động** and **Số đo**. The transport row under the viewport holds the camera angle, **Xoay**, the timeline and the **Cảnh** button. Every workspace draws on the shared stage (`apps/studio/stagekit/`).

Size: about 4,700 lines of the area's own TS. That is timeline 396, camera 206, refvideo 386, motion 460, measure 520, replay 240, compare 373, inspect 805, stage 61, picker 55, `ui/lanes.ts` 240, stagekit about 500, `packages/renderer` 418 and `packages/animation` 41. CSS adds about 650 lines (`styles/dock.css` 361, `lab.css` 216, and 78 for the clip tools and the picker, which are utilities since UX15). About 600 lines of `apps/studio/studio.ts` (2,168 in total) wire it all together.

How it hooks in: `studio.ts` builds every tool inside `mount()` and hands each one closures that branch on the kind of item on stage.
- `nowOf()` (`studio.ts:603-615`) checks, in this order: an attached clip, a VFX source, a weapon or local model, a VRM stand ("own"), a boss, then the fighter.
- The timeline host repeats the same branching six times, in `clips`, `hidden`, `play`, `seek`, `rate` and `inPlace` (`studio.ts:629-676`).
- The frame loop `each()` (`studio.ts:213-247`) ticks `insp`, `tl`, `lanes` and `ref` every frame.
- Motion, inspect and measure add their per-frame work by wrapping `scene.onBeforeRender` and `scene.onAfterRender` in turn (`motion.ts:194-196`, `inspect.ts:692-702`, `measure.ts:294-295`).

Since 2026-12-21 the only items with clips are VRM stands: HIYUKI, Tạ Hồi Yến and `avatar:*`. Many tools still assume the removed fighter (`host.pos`, `host.clips()`, `host.inPlace`). That assumption is behind this area's most serious defect (see C-X1).

Screens judged: `work/deepdive/shots/animation-1366x768.png` and `animation-1920x1080.png`.

---

### Feature: Nhân vật picker and clip list

**Purpose and user flow**
- Pick an item in the single-row **Nhân vật** select.
- The clip list below it is grouped, has a **Tìm clip…** search box, and shows each clip's length and frame count ("12.27 s · 736f").
- Clicking a row plays the clip from frame 0 on the transport bar.
- The guide's description (`docs/studio/guide.md:233`) matches the code, apart from the findings below.

**How it works**
- `apps/studio/picker.ts` (55 lines) is a `selectField` built by a store `effect`. It groups rows by `Row.group` and adds an "Đang mở" group when the item on stage is of a kind the workspace does not list. Choosing runs `item.choose`.
- The clip list lives in `apps/studio/timeline.ts:42-69`: an `<input class="st-search">` and `div.st-clips` of kit buttons, each running `clip.play` with the clip name. The list is rebuilt with `replaceChildren` on every pick or filter, and the clip on the bar gets `aria-current`.
- Clips come from the timeline host (`studio.ts:631-636`): `own().clips()` for a VRM stand (`vrm-stand.ts:355-357`), `STRIKES` for the boss, `insp.rated(host.clips())` for the fighter, and `[]` for a weapon or local model.
- Keys: PageUp and PageDown move to the previous and next clip (`timeline.ts:179-180`). The arrow keys move through the list when it has focus (`keymap` lists `.st-clips`, `studio.ts:691`).
- Hooks: `[data-part="picker"]` and `[data-part="clips"]`, `[data-clip]`, `.st-clipgroup`. The picker root also carries `data-item` and `data-count`, which `docs/development/studio-hooks.md` does not list.
- Persistence: none; the clip is saved only through the address bar (`clip=`) and the project's stage state.

**Coverage**
- `tests/studio.mjs:199-215` reads `.st-clip` and `.st-clipgroup`, the hit ticks and the keys.
- *projects/studio-demo/tests/browser/hiyuki-combat.mjs:43* uses the search box.
- Not reached: matching with or without diacritics, group ordering, the empty states, a local model in Hoạt ảnh.

**Logic findings**
1. **Group headers repeat** (med). `drawList()` writes a header whenever `c.group` differs from the previous row's group (`timeline.ts:55-57`). Rows are never grouped first, so a group whose clips are not contiguous appears twice. The screenshot shows **Biểu cảm** twice, once above "Đứng chờ" and again above "Chào đón" (both 1366 and 1920).
2. **The search does not ignore diacritics** (med). It uses `toLowerCase().includes` (`timeline.ts:46,52`), so typing "di bo" does not find "Đi bộ". The tree and the palette ignore diacritics through `fold` (`apps/studio/ui/command.ts:25`), and the guide says item search does too.
3. **Local models show no clips in the packaged Studio** (med). They return `[]` (`studio.ts:632`) even when the GLB has animations; `characters/local.ts:98` counts them as `clips`. The standalone editor plays those same clips with the same `timeline()` (`apps/studio/editor.ts:141-163`). The picker still lists `local` items in Hoạt ảnh (`workspaces.ts:41`).
4. **The palette's `clip.play` rows use clip codes** (low). The offer labels each row with `c.name` instead of `c.label` (`studio.ts:1929`), so rows read "walk_jog" or "HYK_A1" instead of "Đi bộ → Chạy nhẹ → Đi bộ". It also skips `insp.rated`.
5. **Raw handlers** (low). The search box is a bare `h("input")` with an inline `onkeydown = stopPropagation` (`timeline.ts:43-49`), not the kit's `searchField`. **Esc** does not clear it (`ui.escape` only clears the tree, `studio.ts:735`).

**UI/UX findings**
1. **No empty state.** A weapon, a local model or a clip-less character leaves the list blank. The only hint is the transport time label's tooltip, "Chọn một clip ở ngăn Hoạt ảnh" (`timeline.ts:245`), which names a pane that no longer exists.
2. **Long labels wrap** and push their length onto two lines ("Đi bộ → Chạy nhẹ → Đi bộ … 6.53 s · 392f" at 1366, screenshot).
3. **The picker is labelled "Nhân vật"** but lists Boss and Model từ máy as well (`picker.ts:25`). Its header comment still mentions the Cutscene group (`picker.ts:3`).
4. **Rows carry no badges.** Nothing shows loop or one-shot, root travel (the guide quotes "14.92 m" for Đi bộ, `guide.md:233`), marks or notes. You open a clip to find out.
5. **The search box has only a placeholder** for its name, and no `type="search"`.

**Score:** logic 3/5, UI/UX 2/5.
Top fixes:
- (a) Group with a `Map` in first-seen order and fold the search (S).
- (b) Add empty-state lines that say why there are no clips (S).
- (c) Play local GLB clips in Hoạt ảnh through the editor's mixer path (M).

---

### Feature: Transport row (timeline, speed, Lặp, Tại chỗ)

**Purpose and user flow**
- Play or stop, step one frame, drag to scrub, choose speed **1x ½ ¼**, toggle **Lặp** and **Tại chỗ**.
- Ticks under the bar mark hits, swings, hit-stops, the cancel window, camera cuts, beats and notes; click a tick to jump to it.
- The readout says "1.51 s · frame 91/736".

**How it works**
- `timeline.ts` (396 lines) holds the state: `clip`, `speed`, `stopped`, `loop` (default on), `still` (Tại chỗ, default on).
- It drives the host through `play`, `seek`, `rate` and `inPlace`. Speed is the game clock's rate (`host.rate`). Stopping sets the rate to 0.
- `frame()` runs every frame: it restarts a clip that has ended when **Lặp** is on, then calls `sync()` (`timeline.ts:322-333`). `sync()` writes only when values change (guarded `attr`, `setIcon` and `pressed`; `slider.range` is guarded in `ui/slider.ts:66-70`). `drawTime()` writes the frame box at most once per animation frame (`timeline.ts:260-284`).
- Commands: `play.toggle` (Space), `time.back` and `time.forward` (← →), `time.back10` and `time.forward10` ([ ] , .), `time.start` and `time.end` (Home End), `clip.prev` and `clip.next`, `clip.play`, `play.speed`, `play.loop`, `play.still`. Speed, Lặp and Tại chỗ go through the history (`timeline.ts:191-231`). The R key runs `play.replay` (`studio.ts:745-753`).
- Hooks: `[data-act=play|back|fwd|loop|still]`, `[data-speed]`, `.st-scrub`, `.st-tl-time`, `.st-tl-tick` and its variants, `.st-tl-mark`. `<html data-studio-clip>` names the clip.
- `__studio.tl` (pick, seek, step, clip, stopped, fps) and `__studio.now()`.

**Coverage**
- `tests/studio.mjs` (keys, frame steps, hit ticks, Space, R, PageUp and PageDown).
- `tests/studio-workshops.mjs` `inspect`: a 60 or 30 fps step, and a scrub drag writing the box at most once per frame.
- `tests/studio-ui.mjs` `keyboard` and `baseline`.
- Not reached: what happens at the end of a clip with **Lặp** off, and the transport layout at 1366.

**Logic findings**
1. **With Lặp off, the bar jumps back to frame 0 when the clip ends** (low-med). Once `host.now().name` no longer equals the clip, `drawTime` uses `t = 0` (`timeline.ts:264-266`). `stopped` stays false, so the button still shows "Dừng" (pause) while nothing plays.
2. **Off-by-one frame count** (low). The total is `round(dur*fps)` (`timeline.ts:62,282`), but `seek` clamps to `dur-1e-3`, which still rounds to N. The readout reaches "736/736", so there are N+1 frame positions. Notes and lanes share the same convention.
3. **Bar ticks are bare `<i>` elements with `onclick`** (`timeline.ts:286-295`). They are not commands, cannot be focused, and duplicate the lane buttons. Their `left: calc(var(--at)*100%)` (`studio.css:330-335`) ignores the range thumb's inset, which the lanes do allow for (`dock.css:195`), so ticks near either end sit off the thumb (unconfirmed by eye).
4. **Speed is the global game clock** (`timeline.ts:107,149`). The attached-clip path (`inspect.ts:729-733`) and VFX sources have their own `rate()`, so the meaning of "speed" depends on which branch of the host answers (`studio.ts:667`).

**UI/UX findings**
1. **The scrub bar is about 115 px wide at 1366x768** (screenshot: x≈555-670). That is 6+ frames per pixel on the 736-frame idle. It is the main animation control and the narrowest thing in the row, squeezed by three shot buttons, Xoay, two steps, the 142 px readout (`studio.css:517-519`), three speeds, Lặp, Tại chỗ and Cảnh. At 1920 it is about 330 px.
2. **No marks on the bar for non-combat clips.** Every HIYUKI locomotion or expression clip has an empty track, which is fine, but there is also no start/end or loop hint.
3. **The readout mixes words:** "frame" (English) and "s", next to the clip list's "f".
4. **No per-key feedback** for the 10-frame step and no frame entry field: you cannot jump to frame 300 except with `__studio.inspect.frame(300)`.

**Score:** logic 4/5, UI/UX 2/5.
Top fixes:
- (a) Give the scrub at least 40% of the row: move speed, Lặp and Tại chỗ into a compact group or a "⋯" menu below 1500 px, and turn the three shot buttons into one select (S-M).
- (b) A typed frame field in the readout (Enter to go) (S).
- (c) Hold the last frame and show the play icon when a clip ends with Lặp off (S).

---

### Feature: Camera and Xoay

**Purpose and user flow**
- Three preset shots: **Toàn thân**, **Chân dung**, **Phía sau** (Thân, Mặt, Sau below 860 px).
- Drag to orbit, scroll to zoom; **Xoay** spins automatically (a weapon's turntable turns instead).

**How it works**
- `camera.ts` (206 lines) eases yaw, pitch, distance and height every frame.
- `framing()` fits the subject's `box()` to the view (`camera.ts:64-78`). `closeUp()` supplies the cuts a stand authored (`camera.ts:181-188`).
- Pointer and wheel listeners sit on `window` in the capture phase and act only on the canvas (`camera.ts:88-127`). The Phòng tập detaches and re-attaches them.
- The shots and spin rate are in `stagekit/shots.ts`. Commands are `camera.shot` (with a palette offer, `studio.ts:1906`) and `camera.spin`. Neither goes into the history.
- State: `cam.state()` is saved in notes, links (`cam=yaw,pitch,zoom`) and snapshots.
- Hooks: `[data-shot]`, `[data-act="spin"]`. `__studio.view()`, `shot()`, `spin()`.

**Coverage:** `tests/studio.mjs` checks framing. The `viewport` part checks centring at five sizes.

**Logic findings**
1. **No pan and no focus point** (med). The look-at point is always the middle of the subject's box (`camera.ts:189`), and zoom only changes distance (`camera.ts:114,178`). You cannot zoom in on the feet to inspect foot contact, which is the core animation check. Chân dung is fixed on the head.
2. **Choosing an item resets the user's view** (low). `choose()` calls `cam.setShot(cam.shot)`, which also resets zoom, yaw and pitch (`studio.ts:1260`, `camera.ts:80-84`). It is a defensible default, but you cannot keep an angle while comparing two characters.
3. **Dead code** (low): `tall = 1` in `framing()` (`camera.ts:66`).

**UI/UX findings**
1. **No keyboard orbit, zoom or reset.** Keyboard-only users get the three presets only. "Click the shot you are on to reset the view" works, but nothing tells you so.
2. **Xoay has a fixed speed** (0.45 rad/s, `stagekit/shots.ts:22`) and no direction control.
3. **The status bar hints** ("Kéo để xoay", "Cuộn để zoom") are good. They are not updated while **Đo đoạn** takes over the drag (see Số đo).

**Score:** logic 4/5, UI/UX 3/5.
Top fixes:
- (a) Commands for orbit, zoom and **Đặt lại góc**, with keys in viewport scope (S).
- (b) Focus presets: feet, hips, head; or Shift-drag to pan (M).
- (c) Keep the orbit when switching items of the same kind (S).

---

### Feature: Dòng thời gian (dock) and markers

**Purpose and user flow**
- The dock tab shows a ruler in seconds and frames over named lanes: Trúng đòn, Vung, Hit-stop, Hủy đòn, Cắt máy, Ghi chú. Three more lanes appear only when they have marks: Nhịp, Khóa chân, Khóa khai báo.
- Below the lanes is the mark table. Click a mark to go to it; **Ctrl+→** and **Ctrl+←** step through the marks.
- Notes add a red tick on the bar and in the Ghi chú lane.

**How it works**
- `apps/studio/ui/lanes.ts` (240 lines). `draw()` runs when the clip, its notes or the measured foot locks change. Per frame only the playhead's `--at` variable is written, and only while the tab shows (`lanes.ts:176-189`).
- `marksOf()` merges the clip's `hits`, `swings`, `stops`, `cancel`, `cuts`, `phases` and `footLocks`, plus notes and measured locks (`lanes.ts:54-68`).
- Commands: `time.markNext` and `time.markPrev` (Ctrl+→ / Ctrl+←, viewport scope), `time.mark` (index).
- The notes feed comes from `marks()` in `studio.ts:1018-1023`, triggered by a string key built each frame (`studio.ts:239`).
- Hooks: `.ui-lane-mark[data-kind]`, `[data-foot]`, `[data-table="marks"]`, `section[data-pane="Dòng thời gian"][data-state]`.

**Coverage:** `tests/studio-ui.mjs` `dock` (six lanes, Ctrl+→ through every mark) and `tests/studio-workshops.mjs` `inspect` (the Khóa chân lane count equals the spans, which today is 0 = 0).

**Logic findings**
1. **The ruler and lanes cannot scrub** (med). Only mark buttons respond (`lanes.ts:156-170`). The dock's wide timeline (≈1350 px at 1920) is display-only, while the transport scrub is 115-330 px.
2. **Each mark is two Tab stops**: a button in its lane and another in the table (`lanes.ts:115,157`). A clip with dozens of foot locks and beats means a long tab walk (low).
3. **The notes key string is rebuilt every frame** (`studio.ts:239`, O(notes) allocations per frame; low).

**UI/UX findings**
1. **The Hit-stop lane label is hidden by its own key** (bug, visible in `animation-1920x1080.png`, row 3: a hatched bar and no "Hit-stop" text). The rule `#studio [data-kind="stop"]:is(.ui-lane-mark)::before, #studio .ui-lane-key[data-kind="stop"] { width: 100% }` (`styles/dock.css:248-253`) also applies to the key swatch and overrides its 10 px width (`dock.css:224-228`). The swatch fills the label column.
2. **Six empty combat lanes always show** (`lanes.ts:153-155`). They fill the 260 px dock for every HIYUKI locomotion or expression clip ("0 mốc"), and the mark table is pushed below the fold.
3. **The ruler's last label is cut off** at the right edge ("12.00" with no "s", screenshot).
4. **The dock is closed by default** under 1000 px of window height (`guide.md:31`). At 1366x768 nothing on screen hints that Dòng thời gian, Chuyển động and Số đo exist (screenshot).

**Score:** logic 4/5, UI/UX 3/5.
Top fixes:
- (a) Fix the stop-key CSS (S).
- (b) Make the ruler and lanes scrub with pointer and keyboard; collapse empty lanes into one "Clip này không có mốc" line (S-M).
- (c) Drop the duplicate tab stops: lanes `tabindex=-1`, the table keeps the focus (S).

---

### Feature: Tham khảo (reference video sync)

**Purpose and user flow**
1. **Nạp video…** loads a local file.
2. With **Theo clip** on, the video follows the clip's frame.
3. Find the start frame (**◀ Video**, **Video ▶**, **Tua video**), then **Khớp frame này**, then adjust with **−1f / +1f**.
4. Layout: **Cạnh** (a frame in the corner, **Cỡ khung**), **Chồng** (overlay, **Độ mờ**, **Hiệu số** for difference), **Ẩn**.
5. The offset and **FPS video** are remembered by file name.

The guide (`guide.md:239-243`) matches.

**How it works**
- `apps/studio/refvideo.ts` (386 lines). A fixed `<video>` is prepended into the shell and placed in the viewport box (`place()`, `refvideo.ts:254-264`).
- `frame()` runs every frame (`refvideo.ts:301-332`):
  - when the clip is stopped, it seeks to the middle of the matching video frame;
  - while the clip plays, it sets `playbackRate` to the clip speed and re-seeks when the video drifts more than 2 frames (`DRIFT`).
- Saved state: `projectKey("refVideo")` in localStorage holds `{mode, opacity, size, diff, files: {name: {offset, fps, tall}}}` (`refvideo.ts:23-46`).
- Commands: `ref.open`, `ref.mode`, `ref.diff`, `ref.follow`, `ref.match`, `ref.nudge`, `ref.step`. Only `ref.mode`, `ref.nudge` and `ref.step` take an argument, and none has a palette offer.
- Hooks: `[data-act=ref-file|ref-follow|ref-match|ref-diff]` and `[data-ref-mode]`; the last is not in `studio-hooks.md`.
- `__studio.ref` (open, mode, follow, match, nudge, step, info, setTall, setFps, state, video).

**Coverage:** `tests/studio-lab.mjs` `ref` (`:316-380`) is thorough. A fixture webm encodes its own frame numbers; the test checks held frames, timeline steps, offset, free steps, match, ½ speed drift ≤ 2, and the side, over and off boxes. Not reached: the per-frame mutation budget with a video loaded; the readout text.

**Logic findings**
1. **The readout's "clip frame" assumes 30 fps** (med): `Math.round(t * 30)` (`refvideo.ts:294`). HIYUKI's clips run at 60 fps, so the number shown is half the real clip frame and disagrees with the transport readout.
2. **Per-frame DOM writes while a video is loaded** (med; breaks the studio-ui rule "No per-frame DOM writes").
   - `frame()` calls `say()` every frame, and `say()` assigns `readout.textContent` and `ownOut.textContent` (`refvideo.ts:284-297,306,312,331`). Each assignment replaces the text node, which is a childList record in the inspector.
   - In **Cạnh** mode `place()` also rewrites four style properties every frame (`refvideo.ts:303`). Whether Chrome records unchanged style writes as mutations is unconfirmed.
3. **The offset is kept per file name only** (`refvideo.ts:179`). One reference file compared against two clips shares one offset, and switching clips silently applies the other clip's alignment (low).
4. **`keep()` writes localStorage without try/catch and on every slider input event** (`refvideo.ts:46,91`). A storage error throws inside an input handler (low).
5. **FPS video is a raw `<input type=number>`** with its own `onkeydown` and `onchange` (`refvideo.ts:154-167`). It bypasses the kit's `numberField`, so it has no history, and its `<label>` is not associated with it (it relies on `title`).

**UI/UX findings**
1. **Controls stay live with no video.** Cạnh, Chồng, Ẩn and both sliders stay enabled; only match, nudge and step are disabled (`refvideo.ts:273`).
2. **There is no way to unload a video**, only Ẩn. Drag and drop onto the viewport is not supported.
3. **Chồng cannot be aligned.** The video is laid over the whole canvas with `object-fit: contain` (`lab.css:176-187`), and there is no scale or offset for the video and no camera-match aid. Comparing by overlay only works if the camera happens to match the source framing.
4. **The wording is VFX-centred** in the animation workspace: "so kích thước, độ phủ và thời lượng hiệu ứng 1:1" (`refvideo.ts:286`).
5. **The main view goes through the game grade, vignette and bloom** (`stagekit/look.ts:1-10`, `packages/renderer/render.ts`). **Hiệu số** therefore lights up colour differences the video never had (a design note; unconfirmed in size).

**Score:** logic 3/5, UI/UX 3/5.
Top fixes:
- (a) Use `tl.fps` in the readout and write the readout only when its string changes (S).
- (b) Key the offset by (file, clip), with "dùng cho mọi clip" as an option (S).
- (c) Add video scale and offset handles for Chồng, plus a **Bỏ video** button (M).

---

### Feature: Soi clip (clip inspector)

**Purpose and user flow**
- **Dấu xương**: traces of up to 6 bones, with a cross on every frame.
- **Khóa chân**: rings at each ground contact, coloured by slip (green under 1 cm, amber under 3 cm, red from 3 cm). **Lấy mọi frame** scrubs every frame and fills the contact table.
- **Gắn nhanh**: attach a clip from a character-sheet GLB or a local file, matched by bone name. It is refused under 90% match or without the root bone. **Bỏ gắn** or Ctrl+Z restores.

**How it works**
- `apps/studio/inspect.ts` (805 lines).
- Frame rates: `keyRate()` takes the median key gap (`inspect.ts:112-119`) through `RATE_SOURCE` and `rated()`.
- Markers: `motion.watch()` samples each drawn frame into a per-frame `Map`. One `LineSegments` is rebuilt only when a new frame arrives (`inspect.ts:424-474`). The table and lane are published once every frame is in (`complete()`, `inspect.ts:414-422`).
- Attach: a Studio `AnimationMixer` on the topmost bone, posed in `onBeforeRender` after the game's update, with the game's clock held at rate 0 (`inspect.ts:279-316,692-702`).
- Commands: `anim.markers.bones`, `.feet`, `.add`, `.remove`, `.bake`, `anim.attach`, `anim.detach`. Marker changes and attach go through the history.
- Hooks: `[data-table="footlocks"]`; the pane carries `data-attached`; `input[data-attach-file]` (neither is documented).
- `__studio.inspect` (clips, ready, sources, load, play, pause, frame, markers, bake, locks, drawn, attach, detach, attached, report).

**Coverage:** `tests/studio-workshops.mjs` `inspect` (`:439-560`) checks per-clip fps, the frame step, the bone markers drawn, 0 childList records while playing, the scrub-write budget, and attaching HIYUKI.glb's idle (refusing it on Tacet).
- The foot-lock check only asserts that the lane, the table and `locks()` agree, so 0 = 0 passes (`:526-529`). The test's own header admits the motion lab "finds no feet" on HIYUKI (`:38-39`).
- Not reached: the file picker path, attaching to a VRM stand, the bone list UI.

**Logic findings**
1. **Foot locks can never be found on any current character** (high; see C-X1 for the cause). The rings, the table and the Khóa chân lane are all empty for HIYUKI, Tạ Hồi Yến and `avatar:*`.
2. **The frame-rate machinery is dead code** (low). `RATE_SOURCE` has been empty since 2026-12-21 (`inspect.ts:91-93`), so `ratesOf`, `rated` and `ratesIn` (`inspect.ts:161-190,708`) never do anything. VRM stands already bring their fps.
3. **Picking the same source twice does nothing** (low-med). The **Nguồn** select does its work in a raw `onChange` (`inspect.ts:525-530,567-570`), not through a command. After choosing "Tệp trên máy này…" the select stays on that value, so choosing it again fires no `change` and you cannot pick a second file without switching away first.
4. **The attached clip runs on wall time** (`inspect.ts:736-747`) and ignores fixed steps (`replay.fixed`), so frame pictures of attached clips are not reproducible (low).
5. **After an item switch, undo and redo of "Gắn" behave oddly** (low). `tick()` detaches without a history entry when the item changes (`inspect.ts:742`). Undoing a later "Gắn" entry is then a no-op, and redo shows the refusal "Chỉ gắn được vào mục đang ở trên sân".

**UI/UX findings**
1. **The Xương box is a native select** of every joint (HIYUKI has 138) in rig order, with no search or grouping (`inspect.ts:507,585-590`).
2. **Slip is shown by colour alone in the viewport**, as green, amber and red rings (`inspect.ts:456`). That pair is the hardest for red-green colour blindness, and the table only flags rows from 3 cm.
3. **Soi clip is the last of three inspector tabs** (`workspaces.ts:41`), behind Ghi chú, although it is the workspace's main tool. The tab is remembered, but first-time users start on Ghi chú.
4. **The empty text of the contact table** ("Bật Khóa chân rồi phát hết clip một vòng…") asks the user to do something that can never produce rows today.

**Score:** logic 2/5, UI/UX 3/5.
Top fixes:
- (a) Fix C-X1 so the rings, table and lane fill on VRM stands, and assert non-zero spans on HIYUKI's jog in the test (M).
- (b) A bone picker with search and humanoid groups (S-M).
- (c) Shape plus colour for slip (filled, half or hollow rings, or a number label) and the kit's `select` with a command for Nguồn (S).

---

### Feature: Chuyển động (motion lab)

**Purpose and user flow**
- **● Đo clip này** plays the clip once with travel and measures foot slip per foot (cm, with the shared "carry" speed taken out). **▶ Quét tất cả** measures every clip.
- A graph shows foot heights, the table lists the results, **Vết** draws the root path and contacts, and **Xóa** has an 8 s **Hoàn tác**.

**How it works**
- `apps/studio/motion.ts` (460 lines). `footLocks()` (`motion.ts:89-137`) is the one rule shared with the inspector. A foot counts as planted when it is within 2.5 cm of its lowest point, within 0.2 m of the root's height, and moving vertically under 0.3 m/s. The median planted velocity is the carry.
- Recording happens in `scene.onBeforeRender` (`motion.ts:194-232`). The table is the kit's `dataTable` (`motion.ts:322-346`). The graph is a fixed 600x240 canvas.
- Commands: `motion.record`, `motion.scanAll`, `motion.trail`, `motion.clear`. Long jobs run through `startTask` with **Dừng**.
- Its host (`studio.ts:536-549`) passes `pos: host.pos`, `inPlace: host.inPlace`, `clips: () => isBoss() || apart() ? [] : host.clips()` and `bones: rig.bones()`.

**Coverage:** `tests/studio-lab.mjs` `motion` (`:141-149`) only checks that the section exists and logs what it reads on HIYUKI, "recorded, not judged". `tests/studio-ui.mjs` `dock` checks the table's columns.

**Logic findings**
1. **The lab returns nothing for every character that has clips** (high; root cause C-X1).
   - **Quét tất cả** scans an empty list, because `apart()` is true for every VRM stand (`studio.ts:543`).
   - **Đo clip này** samples the root from `host.pos`, the hidden fighter's position (`motion.ts:203,228`), and toggles travel on the fighter instead of the stand (`studio.ts:540`). Travel, path and carry are therefore wrong and **Vết** draws at the fighter's spot.
   - The planted test `p[1] - root[1] < FLOOR` (`motion.ts:94`) compares the stand's feet against the fighter's root, so it fails when the stand is lifted (C-X1).
2. **The duration fallback uses the fighter's clip list** (low). `dur = n.dur ?? host.clips().find(...)` (`motion.ts:212`) returns `[]` for stands, so it relies on `own().now().dur`. The 4×dur+3 s cap falls back to 43 s when `dur` is undefined.
3. **Hex colours are hard-coded** (`motion.ts:21,290-291,410,420,428`) and so is the font (`motion.ts:429`). The rule "No hex outside `tokens.css`" is broken in canvas and three.js code (low; `check-ui.mjs` probably scans CSS only, unconfirmed).

**UI/UX findings**
1. **The graph canvas is a fixed 600x240**, scaled by CSS, so it blurs on HiDPI. Its title and legend are text drawn inside the canvas, invisible to assistive technology (`motion.ts:319,428-430`).
2. **No visible state for a failed run.** When `record()` returns null (no feet found, or `feetOf` failed) the user gets no message (`motion.ts:252-255`).
3. **The long explanatory paragraph** (`motion.ts:347-351`) uses a decimal comma ("2,5 cm"), while the tables beside it use a point.

**Score:** logic 1/5 (today), UI/UX 2/5.
Top fixes:
- (a) A subject adapter with `root()`, `clips()` and `inPlace()` taken from the stand (C-X1) (M).
- (b) A toast or table row when a recording finds no feet or no samples (S).
- (c) A DPR-aware graph with an HTML legend (S).

---

### Feature: Số đo (measurements)

**Purpose and user flow**
- **Thước H**: a ruler in character heights. **Đo đoạn**: drag on the view to get H and metres, or drag on the video to get pixels, then **Đặt làm 1 H của video**.
- **Độ phủ**: live effect coverage, which needs **Nền tối**. **▶ Đo chiêu**: replay the move and read coverage, peaks, rise, fade and lifetime, with a 1:1 check against the video.

**How it works**
- `apps/studio/measure.ts` (520 lines) draws a full-window 2D overlay canvas (`lab-overlay`) placed after the video. It redraws in a microtask after `scene.onAfterRender` whenever any tool is on (`measure.ts:294-332`).
- H is the posed skinned-mesh bounding box of the skins nearest the subject, computed on the CPU and cached per item key (`measure.ts:138-164`).
- Coverage downsamples the WebGL canvas to 320 px and applies measure.py's masks (`measure.ts:70-87,272-282`).
- Commands: `measure.ruler`, `.line`, `.live`, `.dark`, `.setTall`, `.run`.
- `__studio.measure`. Hooks: `[data-act=measure-ruler|measure-line|measure-live|measure-set-tall|measure-run]`.

**Coverage:** `tests/studio-lab.mjs` `measure` (`:390-446`) checks the ruler, a line of 1 H, live coverage, a move with the video, and the video's H. Not reached: the mouse drag itself, the H cache after a pose change, Esc.

**Logic findings**
1. **1 H depends on the pose at the first measure** (med). It is cached per item for the whole session (`measure.ts:139-163`). Measuring first during a crouch, a jump or a raised katana fixes a wrong H, and nothing can clear it. Hair and weapon skins within 1 m are included too (`measure.ts:155`).
2. **Layout reads every frame** (med perf). `toScreen()` calls `canvas.getBoundingClientRect()` for every projected point, and the overlay clears a full-window canvas at DPR ≤ 2 every frame while a tool is on (`measure.ts:167-171,184-194,321-322`). **Độ phủ** also does a GPU→CPU `getImageData` every frame (`measure.ts:280-281`).
3. **`scene.backdrop` and `measure.goDark` disagree on the arena** (low; see C-X3). `dark()` counts the old arena as dark (`studio.ts:567`). `measure.goDark` switches to the shared stage's Tối, but `scene.backdrop("arena")` can still put Đấu trường cũ under Hoạt ảnh.

**UI/UX findings**
1. **Decimal comma here, point elsewhere.** Labels use a comma ("0,75 H", "1 H = 1,62 m", `measure.ts:225-242`), while the guide's table rule (`guide.md:346`), the time readout and every data table use a point.
2. **The result table is a raw `<table>`** (`measure.ts:455,476-497`): no sticky header, no flags with reasons, and **LỆCH** in capitals breaks "no uppercase on Vietnamese".
3. **Wrong wording for Hoạt ảnh.** The status says "Chọn một chiêu ở ngăn VFX hoặc một clip" (`measure.ts:454`), but Hoạt ảnh has no VFX pane. Coverage and **Đo chiêu** are VFX tools that clutter the animation tab.
4. **Đo đoạn takes over the drag with no clear way out.** The only sign is the cursor (`measure.ts:421-425`); **Esc** does not turn it off, and the status bar still says "Kéo để xoay". Pixel labels are drawn in a hard-coded "Segoe UI" font (`measure.ts:196`).

**Score:** logic 3/5, UI/UX 2/5.
Top fixes:
- (a) Measure H in the rest pose (bind-pose bounds or the VRM humanoid height), with **Đo lại H** (S-M).
- (b) Read the canvas rect once per frame, and let Esc and the status bar know about Đo đoạn (S).
- (c) Use `dataTable` and the decimal point; show coverage and Đo chiêu only in Kỹ năng VFX, or fold them away in Hoạt ảnh (S).

---

### Feature: Replay and compare (fixed steps, So sánh)

**Purpose and user flow**
- Fixed 1/60 s steps with a seeded `Math.random`, inside a 1280x720 frame, give deterministic pictures. They are used for links with `step`, **Chuỗi frame**, the Kỹ năng speed curve and **So sánh** in Kỹ năng VFX.
- So sánh offers **Lưu mốc**, **So với mốc**, **Phát hai lần** and **Thêm frame này**.

**How it works**
- `apps/studio/replay.ts` (240 lines): `step(raw)` replaces the frame time while `left !== null`. `fixFrame` resizes the canvas to 1280x720 while active (`replay.ts:97-110`). `camera(dt)` gives the camera a fixed time so the eases match on every run.
- `apps/studio/compare.ts` (373 lines) keeps baselines in IndexedDB `projectDatabase("baselines")` with `rev` 4. Steps come from `movePlan()` in `studio.ts:1866-1902`: hits, phases, and 4-8 evenly spaced steps. Overwriting goes through a dialog that keeps the old baseline as `key|trước`.
- `__studio.replay` and `__studio.compare`.

**Coverage:** `tests/studio-lab.mjs` `replay` and `compare` (on Tacet; recorded, not judged, because the construct's strikes do not replay pixel for pixel, `testing.md:80`). `tools/studio/golden.mjs` is outside the gate.

**Logic findings**
1. **Only Tacet has moves** (med for this area). `fxOf()` is the only source of compare entries, and the only `FX` key is `tacet` (`projects/studio-demo/studio/effects/moves.ts:4`). So sánh, Đo tất cả and Phát hai lần are therefore unusable for every character, and none of them works on a clip.
2. **`Math.random` is replaced globally for the whole async run** (`replay.ts:38-46`), which can last several seconds of `await frames(...)`. Any other code that calls `Math.random` meanwhile (UI, toasts, other effects) is seeded too, and steals values from the sequence (low).
3. **The previous baseline `|trước` is saved but can never be compared or restored** from the UI (`compare.ts:294`) (low).

**UI/UX findings**
1. **The canvas jumps** to a 1280x720 frame whenever fixed steps run (`replay.ts:99`), with no visual note of why (the guide explains it).
2. **So sánh reports by colour.** The difference thumbnail is tinted red (`compare.ts:354-363`), and only the table's flag gives the 2% threshold in words.

**Score:** logic 4/5, UI/UX 3/5 (as engines). For animation clips the value is 1/5, because the feature is unavailable for them.
Top fixes:
- (a) **Clip baselines**: capture at `tl.seek(markFrames)` and evenly spaced frames (clips are already deterministic when seeked) (M).
- (b) Scope the seeded random to the stepped frames only (S).
- (c) **Mốc trước** as a compare target (S).

---

### Feature: Shared stage, Sáng/Tối and the Cảnh overlay

**Purpose and user flow**
- Every item stands on **Sân chung**: a grey or near-black backdrop, a dark floor disc with a 0.5 m / 1 m grid, shadows and fixed lights.
- The **Cảnh** layer (the image button at the end of the transport row) holds **Sáng / Tối**, **Bloom**, **Độ nét** and **Giảm chớp**. Each workspace remembers its mode.

**How it works**
- `apps/studio/stagekit/`:
  - `backdrop.ts` is a 4x512 gradient `CanvasTexture` used as `scene.background`;
  - `floor.ts` has three discs: a 40 m unlit floor, a 7 m grid shader and a 14 m shadow catcher;
  - `turntable.ts`; `palette.ts` holds the colours, mirrored by the `--st-stage-*` tokens;
  - `look.ts` (188 lines) re-creates the main post chain for VFX rooms with their own renderer.
- `apps/studio/stage.ts` maps the old keys "studio" and "arena".
- `studio.ts:1079-1117` remembers each workspace's stage in `projectKey("stage")`. `arena.ground` goes through the history (`studio.ts:1635-1648`).
- The Cảnh popover is built from the legacy game buttons moved in by id (`#mapBloom`, `#mapQuality`, `#reduceFlash`, `studio.ts:446-451`). They are wired to commands by clicking them (`press()`, `studio.ts:1679-1707`).
- Hooks: `[data-ground]`, `[data-ui="panel:scene"]`. `__studio.stage()` and `arena()`.

**Coverage:** `tests/studio-stagekit.mjs` (tokens equal the palette, every item on the same ground in both modes, no shader link on switch, rooms through `look`) and `tests/studio-workshops.mjs` `arena`.

**Logic findings**
1. **The grid and shadow do not follow travel** (med). The floor is re-centred only in `clean()`, when an item is chosen or the stage changes (`studio.ts:1053`, `stagekit/index.ts:148-151`). The camera follows the stand's `at` (`vrm-stand.ts:199-200,245-246`), but the grid fades out between 3.85 and 7 m from the start spot (`floor.ts:34,40`), and the shadow catcher ends at 14 m. With **Tại chỗ** off, Đi bộ travels 14.92 m, so the character walks off the grid, where foot sliding can no longer be judged against the floor (by code; not seen on screen).
2. **`scene.backdrop` gets around the Phòng tập-only rule** (med; C-X3). It accepts `"arena"` and is offered in the palette as "Đấu trường cũ" (`studio.ts:1632,1925`). It calls `pickArena`, which does not go through `allowedKey()`, so Đấu trường cũ can appear in Hoạt ảnh. The `arena.*` commands, by contrast, are locked outside Phòng tập ("phông thử chỉ chọn trong Phòng tập", `studio.ts:1634`), and the guide says only the shared stage is accepted outside it (`guide.md:155`).
3. **Bloom and Độ nét state is read from legacy DOM text** (med). The quality level is parsed with `/75/` and `/đầy đủ|Full/` (`studio.ts:1714-1718`). Undoing Độ nét means pressing a three-way cycle twice (`studio.ts:1686`). If the legacy element is missing, every command does nothing with no message.
4. **Wording and dead code** (low). The guide calls the backdrop "a neutral grey curved backdrop" (`guide.md:205`), but it is a screen-space gradient, not geometry (`backdrop.ts:1-3`). *projects/studio-demo/runtime/effects/theme.ts* (in `packages/renderer/` until 2026-12-22) keeps two unused palettes (Glacio, Spectro).

**UI/UX findings**
1. **Cảnh is tidy and stage-only** (audit #8 is closed). Sáng and Tối look clear at both sizes.
2. **Nothing on screen says which mode is active** without opening Cảnh. Tối is often what Độ phủ needs, which is why Số đo has its own **Nền tối** button.
3. **The Cảnh button title lists everything inside it.** That is useful, but the layer has no headings: Bloom and Độ nét show as bare chips.

**Score:** logic 3/5, UI/UX 4/5.
Top fixes:
- (a) Re-centre the floor and grid under the moving subject, or on loop wrap (S).
- (b) Route `scene.backdrop` through `allowedKey` and drop the "arena" palette row outside Phòng tập (S).
- (c) Hold Bloom and Độ nét in signals owned by the Studio, with the legacy buttons following them (M).

---

### Cross-cutting findings for this area

- **C-X1 · Tools still built around the removed fighter (high).** The Studio-side subject for measurement is `host`, which is the fight's hidden fighter. Three pieces of wiring follow from that:
  - `motion` gets `pos: host.pos`, `inPlace: host.inPlace`, and `clips` set to `[]` for `apart()` items (`studio.ts:536-549`);
  - the inspector's markers sample through `motion.watch` with the same root (`motion.ts:199-206`);
  - `clean()` lifts every apart stand, HIYUKI and `avatar:*` included, to y = 300 m on the shared stage (`studio.ts:1040-1048`; `bare` is true for the shared stage, `stage.ts:18`).

  As a result the planted test `p[1] - root[1] < FLOOR` (`motion.ts:94`) can never pass: the feet are near y = 300 and the root near y = 0. Foot locks, the Khóa chân lane, **Vết**, Đo clip này and Quét tất cả are dead for every character in the Studio. The tests were relaxed to "recorded, not judged" (`tests/studio-lab.mjs:5-10,141-149`; `tests/studio-workshops.mjs:38-39,526-529`), so the gate cannot catch it. The guide still describes these features as working (`guide.md:237,244`). I did not run code to confirm this, but every link in the chain is in the cited lines.
- **C-X2 · studio.ts as the router (med).** The same item-kind if-chain (attached clip, VFX, weapon or local, own stand, boss, fighter) appears in `nowOf`, `clips`, `hidden`, `play`, `seek`, `rate` and `inPlace` (`studio.ts:603-676`), and again in the motion and measure hosts. Adding a kind, or removing the fighter, means changing about ten closures; C-X1 is exactly that kind of miss.
- **C-X3 · Two paths per action (med).** Stage keys are set through `setArena`, `pickArena`, `allowedKey` and `scene.backdrop`, which apply different rules. Tick clicks exist both as `<i onclick>` on the bar and as buttons in the lanes. Speed lives in `host.rate`, `insp.rate` and `vfx.rate`.
- **C-X4 · Monkey-patched render hooks (low-med).** `motion`, `inspect` and `measure` each wrap `scene.onBeforeRender` or `scene.onAfterRender` (`motion.ts:194`, `inspect.ts:692`, `measure.ts:294`). Their order depends on construction order in `studio.ts`. The inspector's attached pose must run before the motion sampler, which works only because `insp` is built after `motion`.
- **C-X5 · Per-frame rule breaches.** The reference video readout (`refvideo.ts:301-332`), measure's layout reads and full-window clears, and the per-frame notes key string (`studio.ts:239`).
- **C-X6 · Inconsistent number format and wording.** A decimal comma in Số đo, Chuyển động and the ruler; a point in tables and the time readout. Labels mix "frame", "f" and "khung". VFX words ("chiêu", "ngăn VFX", "hiệu ứng 1:1") appear in the animation workspace.
- **C-X7 · Undocumented hooks.** `data-ref-mode`, `data-attached`, `data-attach-file`, `data-phase` (transport beats), and the picker's `data-item` and `data-count` are not in `docs/development/studio-hooks.md`.
- **C-X8 · Hex colours in TS** (`motion.ts`, `inspect.ts:71,456,576`, `measure.ts:199-259`). Canvas and three.js code cannot read the tokens, so the theme and contrast checks never see these colours.
- **C-X9 · Discoverability at 1366x768.** The dock is closed by default, so three of the four animation tools are invisible. Soi clip is the last tab. The scrub bar is about 115 px.
- **C-X10 · Misleading package names.** `packages/animation` is only two spring classes used by the game camera and practice actors (`packages/animation/motion.ts`). Clip playback for the Studio's characters lives in `apps/studio/vrm-stand.ts` and the project extension.

---

### Upgrade ideas (logic and UI/UX), ranked by value/effort

1. **Revive the measurement tools on VRM stands (value: very high, M).** Introduce a `Subject` adapter per item kind with `root()`, `feet()`, `clips()`, `inPlace()`, `now()`, `play()` and `seek()`, and give it to the timeline, motion, inspect and measure hosts. Remove the fighter fallbacks. Add test assertions: non-zero foot-lock spans and a finite carry on HIYUKI's `jog` and `walk`, and Quét tất cả returning N > 0. Fixes C-X1, C-X2, Chuyển động logic 1-2, Soi clip logic 1.
2. **Transport layout with the scrub first (high, S-M).** The scrub should take at least 40% of the row at 1366: one select for the shots, speed, Lặp and Tại chỗ in a compact group or overflow, and a frame field (typed frame, Enter). Fixes Transport UI 1 and 4, and C-X9.
3. **Clip list pass (high, S).** Group with a stable Map, fold the search, add empty states, badges for loop, travel in metres and marks, Esc to clear the search, and Vietnamese labels in the `clip.play` palette offer. Fixes Picker logic 1, 2, 4 and 5, UI 1 and 4.
4. **Dòng thời gian that scrubs (high, S-M).** Fix the Hit-stop key CSS (`dock.css:248-253`). Make the ruler and lanes scrub with pointer and arrow keys. Collapse empty lanes, and remove the lane buttons' duplicate Tab stops. Fixes Lanes UI 1 and 2, logic 1 and 2.
5. **Floor that follows the subject (med-high, S).** Re-centre the grid and shadow under `subject.at` while travel is on, or on loop wrap. Fixes Stage logic 1.
6. **Reference video correctness and budget (med, S).** Use `tl.fps` in the readout, write text only when it changes, key the offset by (file, clip), add **Bỏ video**, and disable the sliders with no video. Fixes Tham khảo logic 1-4 and UI 1-2.
7. **Camera for animation review (med, M).** Focus presets (feet, hips, head), pan, keyboard orbit and zoom, and an **Đặt lại góc** command; optionally keep the orbit across items. Fixes Camera logic 1-2 and UI 1.
8. **Số đo for animation (med, S-M).** H from the rest pose or the VRM humanoid height with **Đo lại H**; one rect read per frame; Esc ends Đo đoạn; `dataTable`; decimal point; coverage tools folded away in Hoạt ảnh. Fixes Số đo logic 1-2, UI 1-4, and C-X6.
9. **One stage-key path (med, S).** `scene.backdrop` goes through `allowedKey`. Bloom and Độ nét become Studio signals instead of being read from legacy button text. Fixes Stage logic 2-3 and C-X3.
10. **Local GLB clips in the packaged Studio (med, M).** Reuse the editor's mixer timeline host (`editor.ts:141-163`) for `local:` items, so Hoạt ảnh lists their clips. Fixes Picker logic 3.
11. **Clip baselines in So sánh (med, M-L).** Seek-based captures at mark and evenly spaced frames for clips, shown in Hoạt ảnh (dock) as well as Kỹ năng VFX. Fixes Replay logic 1.
12. **Frame-hook registry and extraction (structural, L).** Replace the `onBeforeRender` and `onAfterRender` monkey patches with an ordered hook list. Move the timeline host, subject and stage wiring out of `studio.ts` into a new animation folder under apps/studio. Document the missing `data-*` hooks. Fixes C-X2, C-X4 and C-X7.
13. **Accessibility polish (low-med, S).** Shape plus colour for slip rings, a DPR-aware motion graph with an HTML legend, `aria-valuetext` ("frame 91 / 736") on the scrub, a labelled search field, and palette offers for `ref.mode`, `ref.nudge` and `ref.step`. Fixes Soi clip UI 2, Chuyển động UI 1 and C-X8.

## Area D: Effects (Kỹ năng VFX and Thư viện VFX)

### Overview

Area D is the two effect workspaces. **Kỹ năng VFX** (`vfx`) is where a move's effect is studied: the item tree and move list in Danh mục, the Shader and Kỹ năng tabs in Thuộc tính, and So sánh, Số đo and Hồ sơ in the bottom panel. **Thư viện VFX** (`library`) holds test rooms with their own renderer, the frame-contract test source, three cast builds and the 98 reference effects of 00GameDevs.

Size: `apps/studio/vfx/` is 39 files and 9,307 lines (12 rooms in `rooms/` are about 3.4k of them). On top of that come `apps/studio/shaderlab.ts` (435), `apps/studio/skill-viewer.ts` (99), `apps/studio/compare.ts` (373, So sánh), `packages/vfx/` (6,337 lines, mostly the frozen `library/*.mjs` the rooms import), the dossier server `tools/vite-studio-vfx.ts` (660) and about 300 lines of wiring in `apps/studio/studio.ts`.

The core is the effect player `studioVfx` (`apps/studio/vfx/player.ts:109`). It puts every kind of effect behind one `EffectSource` contract (`packages/project-api/effects.ts:28`): live game moves (`adapters/game.ts`), clip-time takes (`adapters/clip.ts`), the frame-contract sample (`adapters/frame.ts`), room sources and vendor sources. The room host `labShell` (`labhost.ts:183`) mounts rooms into the viewport with a second WebGL renderer (`viewport.ts:14`) and dresses them in the shared stage.

How it hooks into `studio.ts`: `each()` ticks `replay.step` → `skill.each` (the speed curve) → `vfx.tick` (`studio.ts:213-217`). `runFx` (`studio.ts:805`) plays a move row. A large host object hands `studioVfx` some 25 callbacks (`studio.ts:929-963`). The Kỹ năng tab is built at `studio.ts:966-983`, the library and dossier are lazy-loaded at `studio.ts:984-994`, and the commands are at `studio.ts:1552-1631`.

**Context that colours every finding below.** Since 2026-12-21 the only game moves are Tacet Construct's two strikes (`projects/studio-demo/studio/effects/moves.ts:4-9`). Much of the Kỹ năng VFX machinery was built for the removed fighter: the blade layer, Hình nộm, the speed curve, So sánh and "Về khung". Today it either has nothing to act on or acts only on those two strikes. HIYUKI, the showcase character, reaches Kỹ năng VFX only as clip sources, and several tools do not accept those.

Screenshots used: `work/deepdive/shots/vfx-{1366x768,1920x1080}.png` and `library-{1366x768,1920x1080}.png`.

---

### Feature: Move list and effect source head (Kỹ năng VFX, Danh mục)

- **Purpose and user flow.** Pick an item in the tree, then click a move row to play it. ½ and ¼ play it slowly, the loop button repeats it, and **Phát lại**, **Hình nộm**, **Hit-stop** and **Rung** sit at the top. For HIYUKI the "Chiêu hoàn chỉnh" groups of takes appear, with a search box "Tìm chiêu HIYUKI…".
- **How it works.**
  - Order in the section (`studio.ts:405,421-427,964`): first `vfx.root`, which is the source head plus `swordBrowser` (`browser.ts:13-68`). Then `fxHead`: Phát lại and Hình nộm, Hit-stop and Rung added by `qa.ts:375` through `beside: fxHead` (`studio.ts:2124`), and **Skill của tôi** on dev. Then `fxList`.
  - `drawFx()` (`studio.ts:898-918`) rebuilds every row on each call. It is called from `runFx`, from speed changes in `each()` (`studio.ts:233-236`) and elsewhere.
  - Commands: `fx.play`, `fx.slow`, `fx.loop`, `fx.again`, `fx.dummy` (`studio.ts:1552-1610`), with palette offers at `studio.ts:1922-1924`. The source head has `vfx.goto`, `vfx.resume`, `vfx.outcome`, `vfx.layer` and `vfx.pick` (`player.ts:173-179`).
  - Hooks: `data-fx`, `data-slow`, `data-loop`, `data-act="again|dummy"`, `data-src` on takes, and `aria-current` on the take playing (`browser.ts:60-66`).
- **Coverage.** `tests/studio-vfx.mjs` part `sources` (tacet strikes and clip sources), `tests/studio-lab.mjs`, *projects/studio-demo/tests/browser/studio-vfx-catalog.mjs* (HIYUKI takes, outside the gate) and the sweep's command run. Not covered: the order of the Danh mục parts, the disabled Hình nộm, and a search with no results in `swordBrowser`.
- **Logic findings.**
  1. **Med.** The fighter path is dead with today's content. `fx.dummy` is enabled only when `!isBoss() && !apart()` (`studio.ts:1599`). HIYUKI is `apart` through `own()` (`studio.ts:146-148`), Tạ Hồi Yến is `apart` as a `playable` stand, and Tacet is a boss. So the button is disabled for every item (`studio.ts:917`). `setDummy`, `wanted`, `f.target` and the `!isBoss() && !weaponOf()` settle branch in `runFx` (`studio.ts:817-821`) never run.
  2. **Low.** `drawFx()` rebuilds the whole list with `replaceChildren` (`studio.ts:899`) every time the timeline speed changes. That is a burst of childList mutations from the frame loop path. It stays within budget only because the list is two rows long.
  3. **Low.** `runFx` calls `skill?.start(...)` (`studio.ts:815`) before it knows whether the move will play, and nothing cancels the curve run when the item changes, a room opens or a HIYUKI take is picked. A curve started on a Tacet strike can scale the time of whatever plays next until it ends (`skill.ts:61-73`, and `each()` scales `raw` for the whole frame, `studio.ts:216`).
  4. **Low.** `swordBrowser` and `roomBrowser` stop key events themselves (`browser.ts:20,89`: `onkeydown = e => e.stopPropagation()`), even though the keymap already ignores text fields. This works against the rule "no keydown listener of your own".
- **UI/UX findings.**
  1. **Guide and code disagree.** The guide puts Phát lại, Hình nộm, Hit-stop and Rung "at the top of the list" (`docs/studio/guide.md:253`). For HIYUKI, `fxHead` comes after every take group, below the fold at 1366x768: the screenshot shows only the takes, with no move-head chips visible (`vfx-1366x768.png`).
  2. **Hình nộm** shows as a disabled button for every item (finding L1). Its reason, "chỉ đặt được trước nhân vật", is also wrong for HIYUKI, who is a character.
  3. Take groups use bare `<details>` and `<summary>`. Only the first group opens when nothing is searched (`browser.ts:30`), so 3 of the 4 HIYUKI groups stay collapsed with no count.
  4. Tacet's rows show "Đòn đỡ được · Báo trước vàng" as text only. There is no hint that these rows are the only things that drive Về khung, So sánh and the speed curve.
- **Score.** Logic 3/5, UI/UX 2/5.
- **Top 3 fixes.**
  - Move `fxHead` above `vfx.root` and give the take groups counts (S).
  - Hide or remove Hình nộm and the dead fighter branches until a fighter has moves (S).
  - Make `drawFx` patch `aria-pressed` and the `on` class in place instead of rebuilding (S).

### Feature: Live VFX player and "back to frame N" holds

- **Purpose and user flow.** A live source (a game move) cannot be scrubbed. The user types N into the box and clicks **Về khung**: the move replays in fixed 1/60 s steps and holds at step N. **▶ Tiếp** lets it go. Pure sources, clip sources and room sources scrub with the timeline. Outcome chips (Trúng, Trượt, Hủy, Đỡ) and layer checkboxes sit under the source name.
- **How it works.**
  - `seek()` (`player.ts:345-366`): for a live source it calls `active.seek`, which reaches `host.hold` and then `replay.holdAt` (`adapters/game.ts:34-37`, `studio.ts:940`, `replay.ts:163-170`). It then counts down through `host.holding()`, which reads `replay.remaining`, writing the count into an `<output>` on every rAF.
  - The hold is released only by `player.release()`: from `vfx.resume`, `activate`, `seek`, `play()` and `ran()` when nothing is holding (`player.ts:142-145,513,556`).
  - The scrub bar is marked `data-scrub` through `document.querySelector("#studio .st-scrub")` (`player.ts:190-198`). It is struck through for live sources (`vfx.css:66-71`).
  - Global `pointerdown` and `pointerup` listeners detect dragging by the class `st-scrub` (`player.ts:127-139`).
  - Long resim sources draw only when the scrub bar is released (`player.ts:533`).
- **Coverage.** `tests/studio-vfx.mjs` `sources` (seek, outcomes, layers, resim), the deep link `step=` (`studio.ts:1835-1836`) through `tests/studio-ui.mjs state`, and commit fa1f1b6's hold during a strike clip. Not covered: releasing the hold when the workspace changes, or the countdown when the fight is not loaded yet.
- **Logic findings.**
  1. **Med, unconfirmed.** A hold survives leaving the workspace. Nothing in `setWorkspace` or `choose` calls `replay.release()` (grep: the only callers are `studio.ts:942,2164` and `qa.ts`). While held, `replay.step` returns 0 and keeps the fixed 16:9 frame (`replay.ts:97-110`). Switching to Nhân vật with a strike held would leave the game frozen and letterboxed, with **▶ Tiếp** out of sight in another workspace.
  2. **Low.** The countdown ends at once if `host.holding()` is still `null` at the first rAF (`player.ts:356-359`). `hold` is `fightFirst().then(...)` (`studio.ts:940`), so on a page where the fight still has to load, "N/N" shows and `seek()` resolves before the hold has even started.
  3. **Low.** Coupling through class names: `.st-scrub` is selected and tested by class (`player.ts:127,191`), although `docs/development/studio-hooks.md` says classes are styling only.
  4. **Low.** `tick()` always wraps own-clock sources: `time = (time + raw) % duration` (`player.ts:493`). `EffectSource.loop` is ignored, so a non-looping source loops in the room clock.
  5. **Low.** `vfx.resume` has no `enabled` (`player.ts:175`), so the palette always offers "Thôi giữ khung, chạy tiếp".
  6. **Low.** The countdown writes `progress.textContent` once per frame (`player.ts:357`). It does change each frame, but the rules route per-frame text through one fixed text node.
- **UI/UX findings.**
  1. The goto box is a raw `input type=number` with only a `title` as its name (`player.ts:154,162-166`). It is not the kit's `numberField`: no label, no arrow-key step into the history, no `max` tied to `active.frames`. **Về khung** and **▶ Tiếp** are raw `h("button")` with `bind` (`player.ts:155-156`), without the kit's button variants.
  2. Outcome chips and layer checkboxes are hand-built (`player.ts:211-235`), not `toggleGroup` or `checkbox`. They look different from the Kỹ năng tab's checkboxes for the same layers.
  3. A live source's whole scrub bar is struck through (`vfx.css:66-71`) and nothing says where to go instead. The goto box sits in Danh mục, far from the transport.
- **Score.** Logic 3/5, UI/UX 2/5.
- **Top 3 fixes.**
  - Release the hold, or show a persistent "Đang giữ khung N · Tiếp" chip in the transport, when the workspace or item changes (S).
  - Rebuild the goto row with `numberField`, with `max` set to `active.frames - 1` and the field placed next to the scrub bar (M).
  - Add `enabled: () => held` to `vfx.resume` and start the countdown from `holdAt`'s own promise, not by polling (S).

### Feature: Shader tab (Thuộc tính)

- **Purpose and user flow.** Freeze mid-move, click **Quét** and pick a material. Each uniform has a row (a slider and number for numbers, a colour well, or vector fields). A held value overrides the game every frame; **↺** or **Trả hết** gives it back. **Lưu preset**, a click on a name to apply it, the trash icon to delete it, and **Tải JSON**.
- **How it works.**
  - `studioShaderLab` (`shaderlab.ts:48`). `scan()` walks `host.scene` (`shaderlab.ts:54-89`). Held values are applied in a wrapped `scene.onBeforeRender` (`shaderlab.ts:162-166`).
  - Every change goes through `history` with a merge key per uniform (`shaderlab.ts:132-147`).
  - Presets live in localStorage under `projectKey("shaderPresets")` (`shaderlab.ts:21`).
  - Held values reach links and state as `held={"<key>|<uniform>": v}` (`studio.ts:1763,1848`).
  - `__studio.shader` is the whole object (`studio.ts:2044`). Rows carry `data-uniform` (`shaderlab.ts:384`).
- **Coverage.** `tests/studio-lab.mjs` (shader lab), `tests/lib/studio-ui-fields.mjs` (number, colour, undo), *projects/studio-demo/tests/browser/practice.mjs* (visible scan). Note that `tests/studio-ui.mjs:94` still special-cases the removed id `dock:Shader`.
- **Logic findings.**
  1. **Med-high.** Material keys are positional and unstable. A key is `name|owner|type:uniform`, plus `#n` in sort order, and the sort puts visible materials first (`shaderlab.ts:79-86`). The same material gets another `#n` when visibility changes (a pool slot shows or hides, another item is on stage). Presets (`save`, `shaderlab.ts:178-189`), links (`heldValues`, `shaderlab.ts:401-408`) and skill presets (`preset.ts:24`) all store these keys. Applying them later can hold a different material, or none, without a word: `holdValues` returns `false` but `draw()` hides it.
  2. **Med.** `held` and `orig` are maps keyed by material object and are never pruned (`shaderlab.ts:50-51`). When an item's materials are disposed, their entries stay. `apply()` keeps writing into dead materials every frame (`shaderlab.ts:148-150,165`), the memory stays referenced, and `heldValues()` silently drops entries whose material is no longer in `entries`, so the link and the actual hold disagree.
  3. **Low.** Rows show a snapshot taken at draw time (`shaderlab.ts:352-387`). A uniform the game animates, like `uProgress`, shows a stale number unless it is held.
  4. **Low.** `localStorage.setItem` has no guard (`shaderlab.ts:186,207`): a full quota throws inside the command. `shader.savePreset` saves an empty preset when nothing is held.
  5. **Low.** Rooms render their own scenes, so their materials never show in Quét (`scan` walks `host.scene` only). The guide does not say this.
- **UI/UX findings.**
  1. Before the first Quét, **Vật liệu** is an empty, disabled select with no placeholder (`vfx-1366x768.png`, `shaderlab.ts:236,317-318`). The tab does not scan when it opens, although audit row 14 claims "opens on the item's currently shown material". That only holds after a scan.
  2. A preset chip does not show which preset is applied, and there is no rename. Deleting is undoable through a toast, which is good.
  3. There is no filter on long uniform lists, and no grouping by type. The help paragraph at the foot (`shaderlab.ts:240-244`) is the only guidance.
- **Score.** Logic 3/5, UI/UX 3/5.
- **Top 3 fixes.**
  - Give materials stable keys (object path plus material name and uuid fallback, not visibility order) and report unmatched keys in a toast (M).
  - Prune `held` and `orig` when materials leave the scene, for example on `choose()` or the dispose events (S).
  - Auto-scan when the tab first shows, and refresh row values while visible with `every(shown, …)` (S).

### Feature: Kỹ năng tab (layers, blade, seed, speed curve, presets)

- **Purpose and user flow.** For the move on stage, the user switches layers (Kiếm, Vệt, Sóng xung kích, Rung camera, held uniforms), sets the shake gain, the blade's ink, qi, erosion and `uProgress`, the seed, and a 2–8 point speed curve (drag on a plot or type `t:rate`). Presets go to the browser or a JSON file, which is validated.
- **How it works.**
  - `skillWorkshop` (`skill.ts:47`), `skillLayers` (`layers.ts:40`), `preset.ts`.
  - Layers hide objects only for the draw, in a second `scene.onBeforeRender` and `onAfterRender` wrapper (`layers.ts:83-102`).
  - The curve applies in `each()` and turns into whole steps in fixed mode (`preset.ts:56-76`).
  - Presets live in `projectKey("skillPresets")`, and Shader presets are read as "<name> (shader)" (`preset.ts:157-168`).
  - Commands `skill.*` (`skill.ts:406-459`). `__studio.skill` (`studio.ts:2167`).
- **Coverage.** `tests/studio-workshops.mjs skill` (`tests/lib/studio-workshops-skill.mjs`): layers, no blade, seed runs, the exact curve step count, preset file round trip, refusing version 2, undo. A solid test, all of it on `game:tacet:parry`.
- **Logic findings.**
  1. **Med.** The tab misleads on HIYUKI. `source()` accepts any active source with `origin === "game"` (`studio.ts:975-978`), and clip sources are `origin: "game"` (`adapters/clip.ts:20`). So "Nguồn: Thủy Trảm" and "Thủy Trảm: N khung cho M bước" show (`skill.ts:336-338`). But the curve starts only from `runFx` (`studio.ts:815`), so it never applies to a take. Layers (blade, trail, shockwave) do not exist for HIYUKI either.
  2. **Med.** The **Kiếm** section is permanently inert, because no `BladeStyleConfig` is left in the scene (`layers.ts:5-6`). ink, qi and erosion are disabled, but **uProgress rig kiếm** is not disabled in `sync()` (`skill.ts:345-353`) and silently holds nothing (`layers.ts:130-133`).
  3. **Low.** The shake gain has three controls writing the same `host.tuning.shake`: Kỹ năng's "Hệ số rung" (`skill.ts:141-151`), the Kiểm thử field and the **Rung** chip (`qa.ts:200-210`). Each keeps its own history labels.
  4. **Low.** `history.watch(() => sync())` (`skill.ts:460`) repaints the curve canvas on every undo anywhere in the Studio.
  5. **Low.** Doc drift: the header names `studio_skill_presets_v1` and `studio_shader_presets_v1` (`preset.ts:3-5`), while the keys are `projectKey("skillPresets")` and `projectKey("shaderPresets")` (`preset.ts:29-31`).
- **UI/UX findings.**
  1. For every current item the tab shows five sections of mostly inactive controls. There is no empty state saying "Chỉ hai đòn của Tacet Construct dùng được tab này".
  2. The curve plot is `aria-hidden` with `tabIndex=-1` (`skill.ts:201`). The text field is the keyboard path, which is fine. The plot reads colours with `getComputedStyle` and hex fallbacks in TypeScript (`skill.ts:255-266`) and does not repaint on theme change.
  3. Layer hints expose repository paths in tooltips, for example "Dải vệt lưỡi kiếm của effects() (projects/studio-demo/…)" (`projects/studio-demo/studio/effects/catalog.ts:31-34`).
- **Score.** Logic 3/5, UI/UX 2/5.
- **Top 3 fixes.**
  - Scope the tab to sources it can drive: show a clear empty state for clip, room and spec sources, or extend the curve to clip sources (M).
  - Collapse the Kiếm section to a single "Không có kiếm trong cảnh" line and disable the uProgress field (S).
  - Make the shake gain one control: keep it in Kiểm thử and mirror it read-only here (S).

### Feature: So sánh (bottom panel)

- **Purpose and user flow.** Pick a move under **Chiêu**, **Lưu mốc**, edit, then **So với mốc**: baseline, now and the difference image per step, plus a table. **Phát hai lần** checks determinism, and **Thêm frame này** adds the held frame to the baseline. An overwrite asks first.
- **How it works.**
  - `studioCompare` (`compare.ts:107`) stores raw frames in IndexedDB per project (`compare.ts:25-29`).
  - Steps come from scouting the move (`movePlan`, `studio.ts:1864`). The table is `dataTable` with `data-table="compare"`.
  - Entries come from `fxOf()` (`studio.ts:882-884`).
  - Commands `compare.save`, `against`, `twice`, `addFrame` and `zoom` (`compare.ts:301-304,341`) run as tasks with **Dừng**.
- **Coverage.** `tests/studio-lab.mjs` compare part (on `parry`), `tests/studio-ui.mjs dock` (full-size images) and `tools/studio/golden.mjs` (outside the gate).
- **Logic findings.**
  1. **Med.** Only `fxOf()` entries can be baselined, which today means Tacet's two strikes. HIYUKI's takes and the room and spec sources, whose pure or resim scrubbing makes them ideal for baselines, cannot be compared.
  2. **Low.** The commands have no `enabled`. With an empty picker, `run` returns at once (`compare.ts:139`), so the buttons look active and do nothing.
  3. **Low.** Errors land as `String(e)` in the status line (`compare.ts:149`), for example "Error: …" in English.
- **UI/UX findings.**
  1. Glossary clash: **Mốc** means a timeline marker in the glossary (`references/terms.md:50`, "0 mốc" in Dòng thời gian, the "Mốc" lane in Hồ sơ, `dossier.ts:469`). So sánh uses it for a baseline ("Lưu mốc", "So với mốc", "Mốc cũ").
  2. The status text still says "Về khung ở bảng VFX" (`compare.ts:239`). "bảng VFX" is the old drawer's name.
  3. On HIYUKI the tab is an empty select with four active-looking buttons and no explanation.
- **Score.** Logic 4/5, UI/UX 3/5.
- **Top 3 fixes.**
  - Accept every scrubbable `EffectSource` (clip, spec, room) as an entry, keyed by source id (M).
  - Add `enabled` with a `why` to the four commands (S).
  - Rename the baseline to a distinct term, for example "Ảnh gốc" or "Bản chuẩn", and add it to the glossary (S).

### Feature: Số đo (bottom panel, shared with Hoạt ảnh)

- Covered under area C (`apps/studio/measure.ts`, 520 lines). The only VFX-specific link is `measure.again()`, which replays `lastFx` (`studio.ts:551-560`). For HIYUKI takes `lastFx` is null, so "again" falls back to the clip path. No separate score here.

### Feature: Hồ sơ (dossier) and VFX jobs

- **Purpose and user flow.** On dev and preview, the user picks a dossier `work/vfx-ref/<c>/<e>`, edits the dossier brief, reads the 22 steps and their approval state from `log.md`, and runs skill scripts at steps 01, 10, 18 and 19 through the Vite server. Step 20 measures performance in the page. The user also edits the dossier spec field by field with spec-check messages, sees the layer lanes and the budget, takes stills, and can create a dossier from the open source.
- **How it works.**
  - `dossier.ts` (706 lines) and `dossier-jobs.ts` (516 lines) are lazy-loaded the first time the tab shows (`studio.ts:986-994`).
  - The server is `tools/vite-studio-vfx.ts`, local only through `fromStudio` (`tools/vite-studio-vfx.ts:301,573`), with paths checked under `work/vfx-ref/`.
  - Jobs are polled every 400 ms (`dossier-jobs.ts:205-218`). Spec-check runs the skill's own `spec-core.mjs` in the page (`dossier.ts:21,419`).
  - Commands `dossier.*` (`dossier.ts:634-686`, `dossier-jobs.ts:481-498`).
- **Coverage.** `tests/studio-vfx.mjs` parts `dossier` and `jobs` on a sample dossier, and `tests/vfx-job.mjs` (the server's refusals). The sweep skips `dossier.*` (`docs/research/studio-audit.md:13`).
- **Logic findings.**
  1. **Med.** Unsaved edits can be lost. **Thêm lớp** and **Bỏ** rebuild the editor from `assemble()` (`dossier.ts:651-672`), and `assemble()` leaves out every field whose JSON does not parse (`dossier.ts:381-387`). A half-typed field disappears when a layer is added or removed.
  2. **Med.** Step 20 (`runPerf`, `dossier-jobs.ts:326-387`) is not wrapped in the dossier's `once()` mutex (`dossier.ts:621-632`). `dossier.stills` and `dossier.measure` can run at the same time, and both drive `player.seek` and the layer switches. Its 20 s timeout rejection (`dossier-jobs.ts:324`) escapes to the command runner without setting `last` or a status line.
  3. **Low.** With today's content most of the tab cannot run. `capture.json` has no characters, so 01 and 19 are off. Step 20 refuses live sources (Tacet) and sources with no layers (HIYUKI takes, `adapters/clip.ts:31`). Only `spec:sample` and room sources work.
  4. **Low.** The `offline` error string is English and is shown as-is if the server drops in the middle of a session (`dossier.ts:241,627`).
  5. **Low.** Job polling uses `setTimeout` and keeps going while the tab is hidden (`dossier-jobs.ts:213`), rather than `every(shown, …)`. Defensible for a job, but undocumented. `table()` parses JSON without a guard (`dossier-jobs.ts:439`).
  6. **Low.** Every `draw()` reloads all stills and media with `&t=Date.now()` (`dossier.ts:327`, `dossier-jobs.ts:53`).
  7. **Low.** The root carries `data-ui="tab:dossier"` (`dossier.ts:233`), which misuses the `tab:<name>` hook namespace (a tab button by its Vietnamese name).
- **UI/UX findings.**
  1. A whole application (brief, 22-row table, five job rows with logs and videos, a field-by-field JSON editor, lanes, budget, stills) is stacked in the bottom dock, about 250 px tall at 1920x1080 (`vfx-1920x1080.png`). It scrolls far, with no sub-tabs or anchors.
  2. The spec editor is a raw JSON `textarea` per field (`dossier.ts:340-347`). Arrays and objects such as `layers`, `beats` and `palette` are typed by hand.
  3. **Bloom** and **Giảm chớp** buttons sit inside Ảnh tĩnh (`dossier.ts:218-219`), duplicating the Cảnh panel.
  4. Disabled job buttons use `aria-disabled` and show a reason beside them (`dossier-jobs.ts:403-420`). This is good and should become the pattern elsewhere.
- **Score.** Logic 3/5, UI/UX 2/5.
- **Top 3 fixes.**
  - Keep invalid field text when rebuilding the editor; only refuse to save (S).
  - Put step 20, stills and measure behind one mutex, and catch and report the timeout (S).
  - Split the tab into sub-tabs (Brief · Bước · Chạy · Spec · Ảnh), or move it to a wider place such as the inspector at 2-column widths (M).

### Feature: Skill của tôi (dev only)

- **Purpose and user flow.** Videos of movesets run on the machine, opened from tree rows `skill:<id>` or the button in the move head. Frame step −1 and +1, speed, loop, Esc.
- **How it works.** `skillViewer` (`skill-viewer.ts:10-99`) is a native `<dialog>` built with `innerHTML`. It sets the game rate to 0 while open and restores it on close. A rAF loop writes the frame label (`skill-viewer.ts:72-77`).
- **Coverage.** *projects/studio-demo/tests/browser/studio-skills.mjs* only (needs imported media, outside the gate). The `keys` and `a11y` parts never see it, because it exists only under `npm run dev`.
- **Logic findings.**
  1. **Low.** The rAF loop runs for as long as the dialog is open, even while paused (`skill-viewer.ts:57,76`).
- **UI/UX findings.**
  1. It breaks most kit rules at once: raw `<button onclick>` without commands or `data-cmd` (`skill-viewer.ts:43-46,85-90`), not the kit dialog, decimal commas "0,25×" against the guide's decimal point (`skill-viewer.ts:22`, `docs/studio/guide.md:346`), and nothing for the palette.
  2. The "Có SFX" label shows while the video is forced muted (`skill-viewer.ts:54,62`). That is correct for silent testing but confusing as a label.
- **Score.** Logic 3/5, UI/UX 2/5.
- **Top 3 fixes.**
  - Rebuild it on `dialog.ts`, `button({cmd})` and `select` (M).
  - Register `skill.step`, `skill.speed` and `skill.loop` commands (S).
  - Drive the frame label from `requestVideoFrameCallback` instead of a rAF loop (S).

### Feature: Thư viện VFX rooms (browser, LabHost, room panels)

- **Purpose and user flow.** Danh mục lists the rooms with a search. Clicking one opens it in the viewport, its controls appear above the list, and **Đóng phòng** closes it. Each room offers the **Sân** choice (Tối or Sáng).
- **How it works.**
  - `roomBrowser` (`browser.ts:72-94`) runs `vfx.room.open` or `vfx.cast.<id>` (`studio.ts:1611-1629`).
  - `labShell.open` (`labhost.ts:208-455`): import `rooms.ts` and `viewport.ts`, create the room viewport, `room.mount(box, ctx)`. The ctx builds controls as `Phòng` commands (`labhost.ts:300-398`).
  - The game rate is set to 0 while a room is open (`labhost.ts:295-296`). Opens and closes are queued (`labhost.ts:473-477`).
  - Room sources are handed to the player. The stage mode is kept in `vesper_room_stage_v1` (`labhost.ts:174`).
  - 12 rooms in `apps/studio/vfx/rooms/`, plus `castRoom` from the project (`rooms.ts:17-18`).
- **Coverage.** `tests/studio-vfx.mjs` (each room part, `tour`), `tests/vfx-prism.mjs` (every room in turn, 1024x768), `tests/studio-stagekit.mjs` part 7, `tests/vfx-rooms-frozen.mjs` (outside the gate) and *projects/studio-demo/tests/browser/studio-casts.mjs*. Not covered: a room whose `mount` throws, or opening a room while another is mounting from a different entry point.
- **Logic findings.**
  1. **High.** A failed mount leaves the Studio broken. `openRoom` appends the panel, sets `host.rate(0)` and creates the viewport, then awaits `room.mount` (`labhost.ts:291-299`). `open` is assigned only after mount (`labhost.ts:449`). If `mount` throws (a vendor file 404, a shader error, a lost context), `closeRoom` sees `open === null`. The panel, the second canvas, the room commands and **rate 0** (the game frozen) stay. Only the viewport creation has a `try` (`labhost.ts:215-221`).
  2. **Med.** `closeRoom` sets `open = null` first, then calls `room.unmount()` and the dressings' `dispose()` with no `try` (`labhost.ts:456-471`). One throw skips `view.dispose()`, `panel.remove()` and `host.rate(o.rate)`.
  3. **Med.** Room commands accumulate. `roomCommand` adds a command once and never removes it (`labhost.ts:36-38`). After touring the rooms, the palette holds every room's commands (group "Phòng"), disabled. The title is whichever room registered the id first, so a shared id like `room.prev` keeps the first title. `command()` also keys runs by label (`labhost.ts:303-304`), so two buttons with the same label in one room overwrite each other.
  4. **Low.** The legacy `.vx-stage` and `safe()` path (`labhost.ts:192-206`) and the per-frame `follow()` rAF (`labhost.ts:444-450`) still run, although the docked shell always provides `[data-ui="viewport"]`. `follow` reschedules every frame for the whole time a room is open.
  5. **Low.** Per-frame DOM writes in room panels. Bàn phối writes `stats.value` on every redraw with no change check (`rooms/prism.ts:173`). Its `toLocaleString("vi")` gives "1.234" rather than the guide's thin-space grouping.
- **UI/UX findings.**
  1. Room rows show internal lab codes as their only description: "LAB", "ART", "05–08", "09–13" (`projects/studio-demo/studio/effects/catalog.ts:5-16`, `library-1366x768.png`). The readable topics are only in the tooltip (`browser.ts:78`).
  2. The open room is not marked in the list: there is no `aria-current` or `on` style on `.vx-room` (`browser.css:14-24`). Takes do have one (`browser.css:36-39`).
  3. Room controls go into the 232 px Danh mục above the room list (`browser.ts:91`, `vfx.css:96-129`). The label column is 30 %, about 64 px, and the list is pushed below the fold. Meanwhile Thuộc tính shows **Hiệu ứng**, which is blank for rooms.
  4. With no room open, Thư viện VFX shows HIYUKI on the stage, the transport scrubbing her clip, and the title "Thư viện VFX › HIYUKI" (`library-1366x768.png`). There is no viewport empty state like "Chọn một phòng".
  5. Mẫu vật liệu prints English uppercase labels "SHADER / …" and "OBJECT / …" (`rooms/materials.ts:301`), against the Vietnamese and no-uppercase rules.
  6. The vendor room gets no **Đóng phòng** button (`labhost.ts:293`). The way out is a card or "Về Kỹ năng VFX".
- **Score.** Logic 3/5, UI/UX 2/5.
- **Top 3 fixes.**
  - Make `openRoom` transactional: on any throw, unwind the panel, view, dressings and rate, and toast the reason. Wrap `closeRoom`'s steps in `try/finally` (S).
  - Move the room panel to Thuộc tính, as a "Phòng" tab or inside Hiệu ứng, and mark the open room in the list (M).
  - Replace the lab codes with topics or a duration, and add a viewport empty state for the library (S).

### Feature: Test sources (Mẫu hợp đồng khung hình)

- **Purpose and user flow.** The skill's frame-contract sample is a pure source with ring and sparks layers and hit, miss and cancel outcomes. It is listed as a chip at the top of the library browser.
- **How it works.** `frameSource` (`adapters/frame.ts:19-71`) imports `.agents/skills/aaa-combat-vfx/assets/effect.sample.mjs`. It is created eagerly by `all()` when the player is built (`player.ts:276,475`), so it is in the first chunk on every page. `seekCheck` runs the skill's `seek-core`.
- **Coverage.** `tests/studio-vfx.mjs sample`.
- **Logic findings.**
  1. **Low.** It is built at boot on every page, even though only Thư viện VFX lists it. It could be made on first `vfx.pick` or when the library opens.
- **UI/UX findings.**
  1. A lone outline chip "Mẫu hợp đồng khung hình" sits above the room search with no heading or explanation (`library-1920x1080.png`). It reads like a button of unknown purpose.
- **Score.** Logic 4/5, UI/UX 2/5.
- **Top 3 fixes.**
  - Group it under a small heading "Nguồn thử" with a one-line hint (S).
  - Create it lazily (S).
  - Show its markers and outcomes in the timeline lanes when it is active (M).

### Feature: 98 reference effects (Thư viện tab, Hiệu ứng inspector, Đặt vào cảnh)

- **Purpose and user flow.** A virtualised card grid in the dock: search without diacritics, ten group filters, keyboard navigation. Picking a card loads that one file into the reference room. Hiệu ứng shows the licence, source page, sha256, the three.js version and the measured cost. **Đặt vào cảnh** is offered for effects in `vfx-scene-ok.json`, with anchor, bone, offset and scale.
- **How it works.**
  - `libraryPanel` (`library.ts:170-412`), `vendorRoom` (`library.ts:42-130`), `placeEffect` (`place.ts:69`).
  - The grid is built the first time the dock tab shows (`player.ts:585-608`). Picking calls `shelf()`, which opens or switches the vendor room (`player.ts:468-473`), then polls `roomCost()` for up to 20 frames (`library.ts:321-324`).
  - Commands `lib.*` (`library.ts:370-378`).
- **Coverage.** `tests/vfx-library.mjs` (98 cards, atlas, no load before a pick, search, the place-tip test within 5 cm), `tests/vfx-vendor.mjs` (bytes, licence) and `tests/vfx-vendor-all.mjs` (all 98, outside the gate).
- **Logic findings.**
  1. **Med.** Picking cards quickly can show the wrong effect. `select` captures `old = source` only after its `await import(...)` (`library.ts:97-98`). If B's import resolves before A's, B shows, then A disposes B and shows itself. The last click loses. `shelf()` calls `r.select` directly, outside `labShell`'s queue (`player.ts:470`).
  2. **Med, unconfirmed for static builds.** If the import fails, `ctx.progress("Đang tải …")` is never cleared and the rejection reaches `lib.pick` (`library.ts:96-97`). Vendor files are served only by dev and preview (`docs/studio/guide.md:291`). In a static build the grid still renders and every card click would hang on "Đang tải".
  3. **Low.** The lazy load has no error path: `import("./library").then(...)` with no `catch`, and `asked = true` is set first (`player.ts:588-606`). A failed chunk leaves the dock tab empty for the rest of the session. The dossier loader has the same pattern (`studio.ts:991`).
  4. **Low.** The "Mũi kiếm" and "Chuôi" anchors read the fight's weapon point and hilt (`studio.ts:956-957`). With the stand-in fighter and HIYUKI on stage, whether the tip anchor lands on anything visible is unconfirmed.
- **UI/UX findings.**
  1. **Guide and code disagree.** The guide promises "a Vietnamese name, the original name" on each card (`docs/studio/guide.md:286`). The card shows `c.label` only (`library.ts:197`), and `label` is Vietnamese only for the 17 effects in `SHOTS` (`shots.ts:6-24`). 81 of 98 cards show just the English name ("Blazing Fireball", `library-1920x1080.png`).
  2. At 1366x768 the dock is closed, so the grid has never been built, and the **Hiệu ứng** inspector tab is completely blank, without even its placeholder (`library-1366x768.png`). The placeholder exists (`library.ts:269`) but is created only with the grid.
  3. The anchor offsets are raw `input type=number` with their own keydown stop (`library.ts:252-255`), not `numbersField`. Anchor changes do not enter the history.
  4. One row of 160x90 cards fits the 1920 dock (audit row 12), so browsing 98 effects means scrolling a strip eight cards wide.
- **Score.** Logic 3/5, UI/UX 3/5.
- **Top 3 fixes.**
  - Give the vendor `select` a sequence token so only the latest pick applies, and clear the progress line on error with a toast (S).
  - Build the Hiệu ứng placeholder with the workspace rather than the dock, and on static builds show "Chỉ có khi chạy vite dev/preview" in place of clickable cards (S).
  - Add Vietnamese labels for all 98, or show `name` as the secondary line as the guide says; rebuild the offsets with `numbersField` (M).

### Feature: Room stage, colour grading and frozen rooms

- **Purpose and user flow.** Every room stands on the shared stage, drawn through stagekit's `look` (grade, vignette, ACES baked into the backdrop and floor). The **Sân** select switches between Tối and Sáng and is remembered across rooms. Tests turn on `frozen` to dress a room in its sealed lab's backdrop for pixel comparison.
- **How it works.**
  - `stageOf.dress` (`labhost.ts:229-290`) picks `ownStage` ("look"), a plain colour ("floorless") or the lab backdrop from `frozen.ts` (188 lines, loaded only in the comparison, `labhost.ts:223`).
  - The mode lives in `vesper_room_stage_v1` (`labhost.ts:174-181,421-429`), and `hold()` lets the ink reference force Sáng (`library.ts:102-104`).
  - `__studio.vfx.roomStage()`, `stageMode()`, `frozen()` and `labBackground()` (`player.ts:676-684`).
- **Coverage.** `tests/studio-stagekit.mjs` part 7 (12 rooms within 0–2 levels of the main scene in both modes), `tests/vfx-rooms-frozen.mjs` (one room against the tag `vfx-library-frozen`, outside the gate), `tests/studio-ui.mjs tokens` (contrast on backdrops).
- **Logic findings.**
  1. **Low.** The room mode is a module-level `let` (`labhost.ts:175`), separate from the main stage's per-workspace mode. Thư viện VFX's main stage and its rooms can show different modes, and two sources of truth exist for one "Sân".
  2. **Low.** `frozen` and `labBackground` are test-only paths shipped in the player API (`player.ts:676-678`). They are fine, but they should be named as test-only in `docs/development/studio-hooks.md`.
- **UI/UX findings.**
  1. **Sân** is offered inside each room panel (`labhost.ts:437-440`), while the main stage's Sáng/Tối lives in the Cảnh panel. The same concept is in two places with two stores.
  2. Tứ Linh, Nhật thực and the three cast rooms are off the shared stage by design (`docs/research/studio-audit.md` row 18), but nothing in the UI says why their Sân choice does nothing or looks different.
- **Score.** Logic 4/5, UI/UX 3/5.
- **Top 3 fixes.**
  - Make the room Sân follow and write the library workspace's stage mode, so one store holds it (S).
  - Grey out Sân, with a reason, for rooms with their own set (S).
  - Document the frozen and lab members as test-only in the hooks doc (S).

---

### Cross-cutting findings for this area

1. **Three patches on `scene.onBeforeRender`.** `shaderlab.ts:162-166`, `layers.ts:83-102` and `place.ts:53+` each wrap the previous hook, in construction order. Whether held uniforms are written before or after layer hiding depends on the order in `studio.ts`, and nothing can unhook cleanly. One render-hook registry (a `Set` of before and after callbacks) would make the order explicit.
2. **A host object of about 25 callbacks.** `studioVfx` receives `run`, `hold`, `holding`, `release`, `playClip`, `seekClip`, `timeline`, `device`, `grab`, `compare`, `rate`, `safe`, `watch`, `tip`, `hilt`, `bones`, `now`, `cost`, `layers`, `setLayer`, `toRoom` and more (`studio.ts:929-963`). Several are legacy (`safe` exists only for the pre-shell `.vx-stage`). This is the main coupling point between area D and `studio.ts`. It should split into a narrow `PlayerHost` and a separate `RoomHost`.
3. **Content drift since 2026-12-21.** Blade, Hình nộm, speed curve, So sánh, Về khung and step 20 are fitted to game moves or blade styles that are mostly gone. The showcase (HIYUKI takes) and the rooms run as `clip`, `spec` and `room` sources, and most tools refuse those (Kỹ năng L1, So sánh L1, Hồ sơ L3). The tools should key on `EffectSource.scrub` (pure, resim, live) and not on `fxOf()`.
4. **Lazy chunks fail silently.** The library (`player.ts:590`), the dossier (`studio.ts:991`) and rooms (`labhost.ts:210-211`) have no `catch` and no "Không mở được …" state. The SFX loader does it right (`studio.ts:418`).
5. **Kit drift in area D.** Raw `h("button")`, `input` and `details` (`player.ts:154-156,214,224`, `library.ts:252`, `browser.ts:47`), `innerHTML` (`skill-viewer.ts:14`), keydown stops of their own (`player.ts:166`, `browser.ts:20,89`, `library.ts:208,255`) and uppercase English labels (`rooms/materials.ts:301`, room codes "LAB" and "ART"). The skill's `check-ui.mjs` evidently does not flag these patterns.
6. **Tests select by class.** `.vx-roompanel`, `.vx-view` and `.vx-dz-*` are used in `tests/vfx-prism.mjs:384-496`, `tests/studio-vfx.mjs:1424-1480` and `tests/studio-stagekit.mjs:330`, against the hooks rule that classes are styling only. Stable hooks are missing for the room panel (`data-room` exists, `labhost.ts:292`), the room view and the dossier parts (`data-part` exists).
7. **Glossary gaps.** "Mốc" means two things (So sánh). "Nguồn hiệu ứng", "Lớp lõi", "Hồ sơ", "Seed", "Đường tốc độ", "Phòng thử" and "Khung chính" are not in `references/terms.md` (74 lines).
8. **Per-frame DOM writes in panels.** The player countdown (`player.ts:357`), Bàn phối stats (`rooms/prism.ts:173`) and the skill viewer label (guarded) are the places where the "write only when it changed, one text node" rule is broken or bent.

### Upgrade ideas (ranked by value/effort)

| # | Idea | Value | Effort | Fixes findings |
|---|---|---|---|---|
| 1 | **Transactional room open and close**: unwind panel, view, dressings and rate on any throw, and toast the reason; `try/finally` in `closeRoom` | High | S | Rooms L1, L2 |
| 2 | **Error states for lazy chunks and vendor loads**: "Không mở được …" with a retry for library, dossier and room imports; a sequence token for vendor `select`; static-build notice on the card grid | High | S | Library L1–L3, cross 4 |
| 3 | **Tools key on source kind, not `fxOf()`**: So sánh, Kỹ năng (curve, seed) and step 20 accept every pure or resim `EffectSource` (HIYUKI takes, spec, room), with clear empty states for live-only features | High | M | Kỹ năng L1, So sánh L1, Hồ sơ L3, cross 3 |
| 4 | **Stable shader material keys** (scene path, material name, uuid fallback) with a report of unmatched keys when presets or links apply; prune `held` and `orig` on dispose | High | M | Shader L1, L2 |
| 5 | **Retire the dead fighter UI**: hide Hình nộm, the Kiếm section and the uProgress hold until a fighter or blade exists; move `fxHead` above the takes | Med | S | Move list L1, UI1–2; Kỹ năng L2 |
| 6 | **Hold safety**: release the "back to frame N" hold on workspace or item change, or show a persistent transport chip "Đang giữ khung N · Tiếp"; add `enabled` to `vfx.resume`; move the goto field next to the scrub bar as a `numberField` | Med | S–M | Player L1, L2, L5, UI1 |
| 7 | **Library workspace layout**: room controls into Thuộc tính (a "Phòng" tab), the open room marked in the list, topics in place of lab codes, a viewport empty state, a Hiệu ứng placeholder built with the workspace | Med | M | Rooms UI1–4; Library UI2 |
| 8 | **Hồ sơ restructure**: sub-tabs Brief · Bước · Chạy · Spec · Ảnh; keep invalid field text; one mutex for perf, stills and measure; structured editors for `layers` and `beats` | Med | M–L | Hồ sơ L1, L2, UI1, UI2 |
| 9 | **One render-hook registry** in place of three `onBeforeRender` monkey patches; split the `VfxHost` into `PlayerHost` and `RoomHost`, dropping `safe` and the `.vx-stage` path and the per-frame `follow` | Med | M | Cross 1, 2; Rooms L4 |
| 10 | **Kit and glossary pass on area D**: kit components for the goto row, outcomes, layer boxes, offsets and the skill viewer; remove keydown stops; Vietnamese labels for 81 cards and the materials room; a new baseline term; glossary rows; extend `check-ui.mjs` to flag `innerHTML` and raw `h("button")` | Med | M | Player UI1–2, Library UI1/3, Skill của tôi UI1, cross 5, 7 |
| 11 | **Stable `data-*` hooks** for the room panel, room view and dossier parts; move tests off class selectors; fix `data-ui="tab:dossier"`; drop the stale `dock:Shader` in `tests/studio-ui.mjs:94` | Low-Med | S | Cross 6; Hồ sơ L7 |
| 12 | **Live uniform readout** in the Shader tab (`every(shown)`) and auto-scan on first show | Low-Med | S | Shader L3, UI1 |
| 13 | **One Sân store** for the library's main stage and its rooms; Sân greyed out with a reason for rooms that have their own set | Low | S | Stage L1, UI1–2 |
| 14 | **One shake gain control** (Kiểm thử), mirrored elsewhere | Low | S | Kỹ năng L3 |

## Area E: Sound and practice

### Overview

Area E covers how the Studio makes and judges sound, and the one place where you play the game: **Thư viện SFX** (`ws=sfx`), the **Bảng âm lượng** layer with `#mute`, the per-project sound levels, and **Phòng tập** (`ws=arena`). That includes the fight runtime, the fight HUD, the test backdrops, the **Kiểm thử** tab, `?qa` and `?teamQA`.

- **Size.** About 7.1k lines of TS/CSS in the core modules, plus about 2.2k lines of arena scenery (`projects/studio-demo/studio/arena/{sanctuary,grove,ink,sky,world,warm,…}.ts`):
  - SFX UI: `apps/studio/sfx/` 783 lines (`panel.ts` 366, `measure.ts` 226, `sfx.css` 191)
  - DSP: `packages/audio/` 600 lines (`dsp.ts` 538, `foley.ts` 62)
  - Audio runtime: *projects/studio-demo/studio/audio/* 1,123 lines (*combatAudioEngine.ts* 575, *catalogue.ts* 180, *recordings.ts* 154, *audio-ui.ts* 99, the uses table 39, gone since U4.7)
  - Sound content: *projects/studio-demo/content/audio/* 829 lines (*sfxSynth.ts* 575, the slot table 253, now `registry.ts`)
  - Practice shell: `apps/studio/arenas/` 576 lines
  - Practice content: *projects/studio-demo/content/practice/* 886 lines
  - Fight runtime: *projects/studio-demo/studio/arena/fight/* 1,103 lines (`frame.ts` 393, *studio-host.ts* 239, *runtime.ts* 167, *input.ts* 136)
  - HUD: `arena/hud/` 626 lines
  - QA tools: `apps/studio/qa.ts` 416 lines
- **The brief's path is stale.** There is no legacy-game-arena folder under apps/studio/arenas. The fight lives in *projects/studio-demo/studio/arena/fight/*, but `fightstate.ts:1` and the glossary (`.agents/skills/studio-ui/references/terms.md:62`) still name the old folder.
- **How it hooks into `apps/studio/studio.ts`:**
  - `411-419`: lazy-loads `sfx/panel.ts` on the first visit to `ws=sfx`.
  - `452-490`: builds the Phòng tập panel and moves the game's `#audioMix` `<details>` into the "Âm thanh" layer.
  - `594-599`: puts the **Bảng âm lượng** button beside `#mute`.
  - `694` and `1708`: `audio.mute`, `audio.mixMute`.
  - `1367-1440`: `practiceLoad`, `prepareFighter`, `practiceApi`.
  - `1507-1514`: stamps `data-cmd` onto the game's own buttons by id.
  - `1634`, `1649-1678`: `arena.*`, `practice.*`, `fight.*`.
  - `1961-1964`: `?practice`.
- **Project side.** Sounds reach the Studio through `sceneTools().sounds()` (`projects/studio-demo/studio/scene.ts:65-69`). The fighters and opponents come from `projects/studio-demo/studio/characters.ts:82-110`.

---

### Feature: Thư viện SFX: the sound list (Danh mục)

**Purpose and user flow.** Open Alt+5. Danh mục lists every procedural slot, the extra sounds, the 53 Foley regions and the HIYUKI katana cues. You search without diacritics, group by **Nguồn** or **Ai dùng**, and click a row (or arrow to it and press Enter) to pick it (`docs/studio/guide.md:273-279`).

**How it works.**
- `panel.ts:30-113` builds the list with `keyed()` over groups. The haystack is folded once per sound (`:42`).
- The rows come from `catalogue()` (`catalogue.ts:127-129`): `slots()` + `extras()` + `foley()` + `cues()`. "Ai dùng" comes from the hand-kept table `uses.ts:21-33`.
- Rows carry `data-sfx`, `data-source` and `data-cmd="sfx.pick"`. The list is in the keymap's list scope (`studio.ts:691`).
- Nothing is persisted: neither the picked sound nor the search goes into `snapshot()`, `link()` or localStorage (`state.ts` has no SFX field).

**Coverage.** `tests/studio-sfx.mjs` checks:
- `list`: rows match the sources exactly.
- `uses`: each the uses table (gone since U4.7) row names a file that still calls its sound.
- `lazy`: the chunk loads only when the workspace opens.
- `search`/`groups`.

The sweep only opens the workspace. Nothing checks that the uses table (gone since U4.7) is complete.

**Logic findings**
1. **The "Ai dùng" grouping can be wrong without any test failing (med).** the hand-kept uses table (gone since U4.7) is typed by hand. The test only checks the rows that exist (`tests/studio-sfx.mjs:63-80`). Example: the Echo (Q) plays `sound("warn")` → `sfx_boss_telegraph_dodge` (`projects/studio-demo/content/practice/skills.ts:57`, the slot table, gone since U4.7), yet the uses table (gone since U4.7) lists that slot only as the boss's dodge warning.
2. **"Every sound" is not every sound (med).** HIYUKI's recorded takes and voice lines are absent: `hiyuki-combat/sound.ts:65`, `hiyuki-combat/voice.ts:69`, `hiyuki-performance/index.ts:141`, `hiyuki-katana/sfx.ts:107`. So are the clip soundtracks (`hiyuki-r1/index.ts:42`, `hiyuki-twin/index.ts:150`) and `sora-freeze.wav`. They all play through the same engine, but none can be browsed or measured.
3. **Five slots are listed, baked at start-up and offered in project levels, but nothing plays them (low):** `sfx_perfect_dodge_slowmo`, `sfx_quick_swap_burst`, `sfx_env_tile_shift`, `sfx_env_grapple_hook`, `sfx_ui_skill_ready`. A grep for `playSlot`/`sound(` finds no caller. They remain in the slot table (now `registry.ts`) and `sfxSynth.ts:105,354,430,461,497`.
4. **Dead leftovers (low).** `SLOT_NAMES.sfx_cutscene_whoosh` has no slot (`combatAudioSlots.ts:38`). The Rin category check is dead, since `AudioCategory` no longer has "rin" (`catalogue.ts:48-49`).
5. **The HIYUKI cue label is written twice (low).** It is hard-coded in `catalogue.ts:20` ("Cue HIYUKI · Kiếm Iai") and passed again as `cueOwner`/`cueGroup` (`scene.ts:68`). A second character's cues would need both changed.

**UI/UX findings**
1. **Names are cut off at 1366x768** (`work/deepdive/shots/sfx-1366x768.png`): "Báo hiệu: …" appears twice and cannot be told apart, and "Né hoàn hảo …" is truncated. The monospace key column (`panel.ts:74`) takes about 45% of a 232 px row.
2. **The guide and audit disagree with the screen.** The audit says 146 sounds (`docs/research/studio-audit.md:36`); the screen shows "134 / 134 âm".
3. **No deep link.** `?ws=sfx` cannot open a given sound, and a note written here does not bring the sound back.
4. **Not reachable from the command palette.** `sfx.pick` has no `offer()` in `studio.ts:1916-1927`, so its Ctrl+K row is locked.
5. **The viewport is wasted.** At both resolutions it shows HIYUKI playing a 736-frame clip with the transport row (`sfx-1920x1080.png`). For this workspace the stage adds nothing; about 60% of the screen is unrelated.

**Score.** Logic 3/5, UI/UX 3/5. Top fixes:
- (a) Derive "who uses it" from a single cue registry instead of the uses table (gone since U4.7) (M).
- (b) Add the recorded, voice and soundtrack assets as a fifth source (M).
- (c) Add an `sfx=` deep-link and snapshot field plus an `offer("sfx.pick")` (S).

---

### Feature: Âm đang chọn and listening (Nghe / Dừng / Biến thể)

**Purpose and user flow.** After you pick a row, the inspector shows:
- the label, source and group badges and the key
- a variant select
- **Nghe**, **Dừng** and **Đo**
- "Tham số (chỉ xem)" (read-only parameters)
- "Chiêu dùng âm này" or "Âm dùng mẫu này"
- "Mẫu foley trộn vào"
- a "Làn SFX" note

**How it works.**
- `panel.ts:115-193` builds the inspector. `sfx.play` (`:321-344`) renders the take on the main thread with `renderSound()`, caches an `AudioBuffer` per id and variant (`:330-338`), and plays it through `combatAudio.playBuffer(b, 1, gain, 2, "sfx-library")` (`:341`).
- While muted it returns `false` and shows the mute note (`:133`, `:329`).
- `foleyOf()` finds the Foley regions with a Proxy that records which samples `mixFoley` reads (`catalogue.ts:152-180`). This is clever, and stays in step with *recordings.ts*.
- Commands: `sfx.pick`, `sfx.variant`, `sfx.play`, `sfx.stop`, `sfx.measure` (`:291-365`).

**Coverage.** `studio-sfx.mjs` `mute` (Nghe returns false and the note shows) and `measure` (the inspector lists the uses and regions of `sfx_hit_heavy`).

**Logic findings**
1. **What Nghe plays is not what the game plays (med).** `playBuffer` (`combatAudioEngine.ts:410-413`) skips everything `play()` applies:
   - the per-project level (`:357`)
   - the slot's reverb send (`REVERB`, `:74-90`; the library always uses send 1)
   - pitch and gain spread (`:371-379`)
   - ducking (`:383-389`)
   - distance and direction

   The file header promises listening "through the game's mixer" (`panel.ts:9`). It goes through the buses, but not as the game would trigger the sound.
2. **The playback gain is read from a translated display label (med).** It parses `Number(s.params.find(([k]) => k === "Âm lượng")?.[1] ?? 1)` (`panel.ts:340`); cues use a magic `0.9`. Renaming the label silently changes playback gain. In the same way, a cue's frame comes from `s.params[0][1].split(" ")[0]` (`:181`, `:191`).
3. **Rendering is synchronous and on the main thread (low–med).** `renderSound` (`panel.ts:333`, `:278`) evaluates per-sample closures for takes of up to about 2 s at 48 kHz stereo. The engine itself uses a worker (`combatAudioEngine.ts:306-339`). The size of the hitch is unconfirmed: it was not measured.
4. **Invalid input is handled two ways (low).** `sfx.variant` with a bad index returns silently (`:315`), while `sfx.pick` and `sfx.measure` throw (`:298`, `:287`). Also, `sfx.variant` run from `__studio` does not update the select, which keeps `variant.peek()` from when it was built (`:165-171`).
5. **A failed Foley load gives silently different sounds (med).** `loadBank()` aborts after 2.2 s and caches `null` for the session (`recordings.ts:20-34`). `mixFoley` then returns the dry synthesis (`:39-40`). The inspector still lists "Mẫu foley trộn vào" regions that were not mixed, and Foley rows throw "kho foley chưa tải được" (`catalogue.ts:143`). The only trace is a console warning and the English "Procedural · N slots" line in the volume layer.

**UI/UX findings**
1. **Auditioning is slow.** There is no key for Nghe or Dừng (Space belongs to the timeline), no "play on pick" option and no loop, so each sound needs two clicks.
2. **The parameters are shown as a flat read-only `<dl>`.** There is no editing; the guide calls that a later step (`panel.ts:10`).
3. **The "Làn SFX" heading always says it has nothing yet** (`panel.ts:189-192`). That costs a section of space in every pick.
4. **The mute note is good.** It names the fix (M or the speaker button) (`panel.ts:133`).

**Score.** Logic 3/5, UI/UX 3/5. Top fixes:
- (a) Add a "Nghe như trong trận" path through `play()` with the project level and the slot's reverb, next to a dry "Nghe mẫu" (S).
- (b) Read gain and frame from typed fields on `Sound`, not from labels (S).
- (c) Add an `sfx.play` key plus auto-play on pick (S).

---

### Feature: Đo âm (offline meter)

**Purpose and user flow.** Picking a sound measures it. The bottom panel shows a waveform, a 64-band log spectrum and 11 numbers: duration, peak, RMS, loudest 100 ms, integrated LUFS, max momentary, crest, L/R correlation, centroid, dominant Hz and 85 % rolloff (`docs/studio/guide.md:278`).

**How it works.**
- `measure.ts:125-226` makes three offline renders in sequence: plain, K-weighted and the spectrum (`:132`).
- The K-weighting uses the exact BS.1770 IIR coefficients at 48 kHz, with a biquad fallback at other rates (`:57-67`).
- Gating follows BS.1770 (`:106-123`).
- The spectrum comes from an AnalyserNode read through `suspend()` every 1024 samples (`:86-98`).
- Drawing happens on two canvases sized to devicePixelRatio, redrawn by a ResizeObserver (`panel.ts:204-249`).
- A token drops stale results (`panel.ts:275-281`). Table rows carry `data-m`.

**Coverage.** `studio-sfx.mjs` `measure` checks:
- determinism: twice gives identical numbers
- finiteness and plausibility: peak ≤ 0.5 dBFS, 64 bands, 480 columns
- that the canvases are drawn
- that the plots stay inside the dock

Nothing checks accuracy against a reference (for example a 1 kHz sine at −20 dBFS reading −20 LUFS ± 0.1), and the non-48 kHz fallback is never exercised.

**Logic findings**
1. **No true peak (med).** The project's own rule for choosing samples is "matched within ±0.5 LU per scene, true peak ≤ −1 dBTP" (`docs/planning/audio.md:21-24`). The meter shows sample peak only (`measure.ts:143`), so the Studio cannot check the gate the audio plan uses.
2. **The meter measures the asset, not the mix (low, by design but unlabelled).** It is dry: no reverb, no compressor (`combatAudioEngine.ts:164-170`), no master headroom of 0.42 (`:15`), no project level. The numbers will not match what plays in Phòng tập, and the panel does not say so.
3. **Every pick costs three offline renders, even when the dock is hidden (low).** That happens at 1366x768 (below). Measurement could wait until the dock shows (`every(shown, …)` pattern).
4. **The spectrum uses `suspend()` scheduling (low).** It works because 1024 is a multiple of the 128-sample render quantum. For long sounds it schedules about n/1024 suspends; acceptable today.

**UI/UX findings**
1. **At 1366x768 the bottom panel is closed by default.** Under 1000 px tall (`docs/studio/guide.md:13`), so picking a sound measures into an invisible dock (`sfx-1366x768.png`). Nothing points the user to it.
2. **The plots have no axes.** The waveform has no time axis or dBFS grid. The spectrum has frequency labels but no dB scale (`panel.ts:231-247`), and its 60 dB floor (`:236`) is implicit.
3. **No compare mode.** There is no A/B, no overlay of two takes and no history. Yet the project runs A/B ballots on separate HTML pages in `work/sfx-pilot/` (`docs/planning/audio.md:9-15`).
4. **The numbers table is clear Vietnamese with units** (`panel.ts:254-266`).

**Score.** Logic 4/5, UI/UX 3/5. Top fixes:
- (a) Add true peak (4× oversampled) and a "khớp độ to" LU target (S).
- (b) Add axes and dB/time grids (S).
- (c) Add A/B compare: two picks overlaid, loudness-matched, with a ballot (L).

---

### Feature: Bảng âm lượng and mute (`#mute`, `vesper_audio_mix_v1`)

**Purpose and user flow.**
- The speaker button `#mute` (top bar, key **M**, also while the Phòng tập holds the controls) toggles mute.
- The sliders button opens the "Âm thanh" layer with **Tổng** and **Hiệu ứng** sliders and a **Tắt tiếng** button (`docs/studio/guide.md:204`).
- The mix is saved per origin.

**How it works.**
- The layer is not a Studio component. It is the game's old `<details id="audioMix">` markup (`projects/studio-demo/studio/arena/hud/page.ts:21-35`), built in code, moved whole into the layer (`studio.ts:485-486`) and forced open (`:570`).
- It is translated after the fact by text replacement and a MutationObserver (`apps/studio/words.ts:37-46`) and restyled by id (`apps/studio/studio.css:113-130`).
- Wiring is in `audio-ui.ts:25-85`. The engine saves `{master, sfx, muted}` (`combatAudioEngine.ts:17, 122-143`).
- Two commands toggle the same state: `audio.mute` (`studio.ts:694`, presses `#mute`) and `audio.mixMute` (`:1708`, presses `#audioMuteBtn`).

**Coverage.**
- `tests/no-game.mjs`: `#mute` is in the top bar and clicking it changes the saved state.
- *projects/studio-demo/tests/browser/practice.mjs*: M flips `vesper_audio_mix_v1.muted`.
- The sweep opens `panel:audio` (`tests/lib/studio-sweep.mjs`).
- No test moves a slider or checks the engine gain.

**Logic findings**
1. **Dragging Tổng above 0 while muted unmutes (med).** `setVolume('master', >0)` clears `muted` (`combatAudioEngine.ts:253`). This works against the standing "silent while testing" rule (AGENTS.md): touching the slider of a muted session makes it audible.
2. **"Bật tiếng" in the layer plays a click (low).** It calls `sfx_ui_click_confirm` right after unmuting (`audio-ui.ts:84`); `#mute` does not. The two mute paths behave differently.
3. **M ignores the single-key switch while the Phòng tập holds the controls (low).** The fight's own listener does `if (e.code === "KeyM") $("mute").click()` (`projects/studio-demo/studio/arena/fight/input.ts:57`). With **Tắt phím tắt một ký tự** on, the keymap skips M (`apps/studio/ui/keymap.ts:105`), but the fight still mutes on M.
4. **Music, voice and soundtracks all ride the Hiệu ứng fader.** Media soundtracks and dialogue go through `sfxBus` (`combatAudioEngine.ts:216-219`, `:416-419`). There is no voice or music bus, so the user cannot turn effects down and keep voice lines.
5. **`muted` is mirrored in two places (low):** `sound.ts:14-18` and `combatAudio.isMuted`.

**UI/UX findings**
1. **English is visible.** "Hybrid · 15 slots" / "Procedural · …" (`audio-ui.ts:68-72`) is never translated. The markup's initial "Procedural · 41 slots" is also stale.
2. **The speaker button announces English and no state.** `#mute` has `aria-label="Mute"`: English (a banned glossary word), static, with no `aria-pressed` and no title (`projects/studio-demo/index.html:38`). A screen reader says "Mute" whether the sound is on or off.
3. **One layer, four names:** "Bảng âm lượng" (button, `studio.ts:594`), "Âm thanh" (layer, `:599`), "Âm lượng" (summary, `words.ts:38`), "Lớp Âm thanh" (palette, `studio.ts:1916`).
4. **The sliders are native `<input type=range>`, not the kit's `slider`** (`apps/studio/ui/slider.ts`). They have no number field, no undo entry and no `data-*` hooks other than their ids.
5. **The layer has a fold inside a floating layer** (a `<details>` forced open). Clicking its summary collapses the layer's only content.

**Score.** Logic 3/5, UI/UX 2/5. Top fixes:
- (a) Rebuild the layer with the kit (`slider`, `switchControl`), Vietnamese labels, and `#mute` with `aria-pressed` plus a Vietnamese label; drop the `words.ts` translation (M).
- (b) Make master changes never unmute (S).
- (c) Add Lời thoại/Nhạc buses with their own faders (M).

---

### Feature: combat sound mixing and per-project levels

**Purpose and user flow.** The game's fixed mix goes per voice → `sfx`/`loop`/`detail` bus → lowpass → compressor → master × 0.42 headroom (`combatAudioEngine.ts:157-209`). Per project, the user sets a level (0–200 %) for each slot in **Dự án**, under "Âm thanh dự án / Mức phát" (`apps/studio/project/panel.ts:76-77, 165-178`). It is saved in the project's editor revision.

**How it works.**
- `state.cues: Record<slotId, 0..2>` is validated by zod (`apps/api/editor.ts:21`) and stored as a workspace JSON file in a private catalog revision (`editor.ts:48-60`).
- On `accept()` (after load or save) and on `resumeProject()`, `resources().levels(cues)` calls `setProjectLevels` (`apps/studio/project/session.ts:68, 127`; `projects/studio-demo/studio/index.ts:11`).
- `play()` multiplies the level in before anything else (`combatAudioEngine.ts:357`).

**Coverage.** `tests/project.mjs` covers "editing … an SFX cue" (save and reload of the value) and `apps/api/tests/editor.test.ts:36,82`. Nothing checks that a level changes what is heard.

**Logic findings**
1. **The levels reach only one playback path (med).** Only `play(slot)` applies them. `playExtra` (footsteps, `:398`), `playBuffer` (HIYUKI combat and katana cues, the SFX library, `:410`) and `playDialogue` (`:416`) ignore them. Most of what HIYUKI plays cannot be levelled per project.
2. **A level is only heard after Save (med).** The slider edits local `state` (`project/panel.ts:176-178`); the level applies only after save through `accept()`. There is no audition, so you cannot hear a level before committing a revision.
3. **The picker offers slots nothing plays (low).** It lists all 15 slots, including the five unused ones (Logic 3 under the sound list), keyed by raw slot id (`projects/studio-demo/studio/index.ts:12`).
4. **Adding a sound means editing five places in code (med).** A new fighter's sound needs edits in the slot table (type, spec, `SLOT_NAMES`), *sfxSynth.ts* (recipe and loudness table), `combatAudioEngine.ts:74-90` (`REVERB`, a `Record<SfxSlot,…>` so the compiler forces it), *recordings.ts* `mixFoley` (an id switch) and the uses table (gone since U4.7). There is no data file per sound or per move.
5. **The levels are not shown where sounds are judged (med).** Thư viện SFX neither shows nor applies the project's level (Logic 1 under Âm đang chọn), so the library and the project dialog disagree about how loud a slot is.
6. **`dilate()` is never called (low).** The master muffle for slow-motion (`combatAudioEngine.ts:543-558`, `sound.ts:60-62`) is dead since the perfect dodge went.

**UI/UX findings**
1. **The level control sits in the wrong place.** It lives in the Dự án dialog (a project-settings modal), not in Thư viện SFX where sounds are judged. The user has to know to look there.
2. **One select plus one slider.** You see a single slot at a time and cannot tell which slots are not at 100 %.

**Score.** Logic 2/5, UI/UX 2/5. Top fixes:
- (a) Move "Mức phát dự án" into Âm đang chọn with live audition, and apply it in every play path (M).
- (b) Use a per-project sound table, data not code, for slots, cues, reverb send and Foley map (L).
- (c) List only sounds that something plays, and flag levels that are not 100 % (S).

---

### Feature: Phòng tập control panel and direct control

**Purpose and user flow.** Alt+7. Danh mục is a control panel (`apps/studio/arenas/practice-panel.ts`):
- **Đấu sĩ**: the "Đấu thủ tạm / Chưa có chiêu" card, Tạ Hồi Yến's card with **Lên sân**, and **Điều khiển trực tiếp**.
- **Đối thủ**: **Hình nộm** and **Tacet đánh trả** chips.
- **Trận đấu**: **Cho boss đánh**, **Đặt lại trận đấu** and the **HUD trận đấu** switch.
- **Phông thử**: 1 2 3.

Taking control folds the panels. Esc gives back the exact item, clip, time, speed and camera (`docs/studio/guide.md:293-311`).

**How it works.**
- `practice.ts:162-186` (`enter`): it awaits `prepareFighter()` (`studio.ts:1396-1406`; loads the VRM and builds Tạ Hồi Yến), then checks that the item did not change meanwhile. It saves `snapshot()`, the looped VFX row and the position, resets the timeline, hands over the camera (`host.view(null)`), sets the opponent through `face()`, sets `mode.captured`, attaches the fight's input (`sceneTools().capture(true)`) and shows its own bar.
- `leave()` (`:188-210`) restores, with "Tại chỗ" last.
- `practiceApi.enter` (`studio.ts:1431-1435`) wraps it in `needFight()`, so the fight chunk loads under the cover.
- `control.on` switches the workspace in and out (`:1410-1417`).
- State: `against` is an in-memory signal (`studio.ts:460`). `hudShown` is saved per project under `projectKey("practice")` (`:462-469`, `:1663-1673`).
- Hooks: `data-act="practice"`, `data-act="leave"`, `data-opponent`, `data-act="hud"`, `data-cmd="practice.hoiYen"`, `data-arena`.

**Coverage.** *projects/studio-demo/tests/browser/practice.mjs* (493 lines):
- keys work only while captured
- Esc returns the clip time to within 1 frame and the tip to within 0.06 m
- 0 model bytes and 0 shaders on entry
- chunk under 8 KB
- the opponent picked before entry is kept
- the HUD switch puts `#hud` in and out of the page

With `AAA_HOI_YEN_VRM` set it also covers her three hits, dash, misses and hand-back. The sweep does not run `practice.enter` (`docs/research/studio-audit.md:13`).

**Logic findings**
1. **Two controls own one boss-attack flag (med).** "Cho boss đánh" (`fight.test` → `#test`, key T) and the **Tacet đánh trả** chip both drive `S.test`. The chip sets it (`studio-host.ts:77`); T and the button toggle it (`frame.ts:163-170`). Pressing T while **Hình nộm** is pressed makes the boss attack while the chip still says Hình nộm. Choosing Hình nộm after T turns the attacks off again. The two states drift.
2. **The opponent choice is lost on reload (low).** It is not saved, linked or put in a QA bundle (`studio.ts:460`), while the HUD switch is saved. The guide's "the choice is kept" (`docs/studio/guide.md:301`) holds only within one page load.
3. **"Tacet đánh trả" asks for a parry nobody can do (med).** The tooltip promises "báo trước vàng thì đỡ, đỏ thì né" (`characters.ts:84`), and the construct alternates PARRY and DODGE warnings (`runtime.ts:121-124`). Neither fighter can parry: the parry went with Qingxiao (*skills.ts* header), Tạ Hồi Yến can only dash, and the stand-in cannot avoid anything. Every warning against the stand-in lands, 1,320 damage every 3.14 s, until "Recovered".
4. **`enter()` only re-checks the item after its await (low).** If the user switches workspace during `prepareFighter()` (`practice.ts:165-166`), control is still taken and the workspace snaps back to `arena` (`studio.ts:1413`). A `prepareFighter` rejection is not caught there either: it rejects the command run with no toast. Unconfirmed in a live run.
5. **Coupling.** About 140 lines of `studio.ts` (`452-490`, `1367-1440`, `1649-1678`) hold practice logic: the opponent signal, the HUD key, `prepareFighter`, workspace hand-off. `practice-panel.ts` takes DOM made elsewhere (`fight: HTMLElement[]`, `backdrop`) and moves it in.

**UI/UX findings**
1. **What is on stage and who will fight do not match.** HIYUKI stands on stage in Phòng tập (`work/deepdive/shots/arena-1366x768.png`), but "Điều khiển trực tiếp" hands the fight to a grey mannequin. The panel never says "HIYUKI không vào trận; đấu thủ tạm sẽ đánh". Nothing marks the active fighter.
2. **Cramped at 1366.** Tạ Hồi Yến's card wraps to "Tạ Hồi / Yến", "Kiếm / Xuyên Vũ" beside **Lên sân** in a 232 px panel.
3. **The fight controls look inconsistent.**
   - "Cho boss đánh" is the old `#test` button with a fake switch (`studio.css:131-139`), right beside the kit's real `switchControl` for HUD.
   - "Đặt lại trận đấu" renders as plain text with no button affordance (screenshot).
   - The chip row and the T switch duplicate each other (Logic 1).
4. **"Điều khiển trực tiếp" appears twice** (panel and viewport, `studio.ts:592`). That is acceptable, but the viewport one covers the stage centre-bottom.
5. **The hint is good.** "Phím 1 2 3 khi khung hình đang chọn. Rời Phòng tập thì về sân chung." (`practice-panel.ts:85`).

**Score.** Logic 3/5, UI/UX 2/5. Top fixes:
- (a) Make the opponent the single owner of `S.test`. Remove "Cho boss đánh" as a separate toggle, or make T switch the chip (S).
- (b) Add an explicit "Đấu sĩ vào trận" radio list with the stand-in, Tạ Hồi Yến and future fighters, showing what will fight (M).
- (c) Save the opponent per project and put it in `snapshot()` (S).

---

### Feature: fighters and the fight runtime (stand-in, Tạ Hồi Yến, Tacet Construct)

**Purpose and user flow.** Inside direct control:
- **The stand-in**: WASD walks it at 1.6 m/s and Shift runs it at 4.5 m/s. Q summons the Echo; every other key shows "Chưa có đấu thủ: đấu thủ tạm không có chiêu" (`stand-in.ts:17, 87-90`).
- **Tạ Hồi Yến**: runs, dashes, and makes a 1–3-cut combo with measured blade contact (*ta-hoi-yen.ts*).
- **Tacet Construct**: a dummy, or a boss that telegraphs and hits (`combat.ts:130-174`).

**How it works.**
- One frame loop owns both fighters (`frame.ts:234-349`). Two clocks: the fighter `dt` and the world `wdt` (`:256-258`). Hit-stop and slow come from `S`.
- The fighter contract is split in two:
  - The stand-in is the legacy `party` object, about 40 members, most of them Qingxiao leftovers that do nothing or stay 0: `energy`, `heart`, `cadence`, `qi`, `flight`, `ascendant`, `multiplier`, `launch`, `takeoff`, `parry`, `victory`, `lens`… (`stand-in.ts:19-33, 108-152`).
  - Tạ Hồi Yến implements the clean `PracticeFighter` (`packages/project-api/scene.ts:116-146`): `reset`, `hurt`, `press`, `tick(dt, move, held, S, strike, sound)`, `tip`, `base`, `head`, `dummyGap`, `speed`, `label`, `damage`, `total`, `now`.
  - `frame.ts:298-306` branches on `activeFighter`, and the stand-in stays wired underneath (`combat.ts:69-70` calls `party.multiplier` and `party.reward()`).
- Data that is code:
  - Tạ Hồi Yến's attack table `{power, shred, stop}` (`ta-hoi-yen.ts:7-11`)
  - cooldowns (`fightstate.ts:6`)
  - the closed `Action` union `"attack"|"Shift"|"Q"|"E"|"F"|"R"` (`fightstate.ts:10`) and hard-coded key codes (`input.ts:44-57`)
  - boss life 100,000 and HP 12,000, repeated in `fightstate.ts:55,69`, `frame.ts:137-139`, `studio-host.ts:75`, `studio-ctl.ts:58,61` and `hud.ts:88-93`
  - a 24 % random crit (`combat.ts:67`)
- Sound for a `PracticeFighter` is a three-word union `'dash'|'swing'|'heavy'` (`scene.ts:128`). The stage frame maps it, not the fighter: both swing and dash play `sfx_dodge_whoosh` at different pitch (`frame.ts:302-305`).

**Coverage.** *projects/studio-demo/tests/browser/practice.mjs* checks the stand-in's walk, run, Echo and refusals and the construct's DODGE/PARRY text. Tạ Hồi Yến's checks run only with the private VRM (`AAA_HOI_YEN_VRM`), so the default gate does not exercise the only real fighter.

**What a real fighter needs from this layer (stand-in judged as a placeholder)**
- A single typed fighter contract. `PracticeFighter` should replace `party`, and the stand-in should implement it too.
- An action map from data instead of `Action` and *input.ts* key codes (skills, ultimate, guard, jump).
- A move table from data: power, shred, hit-stop, cancel windows, i-frames, cooldowns, cues. This is what the Kiểm thử tab could show and tune.
- A per-move sound cue table: the HIYUKI katana `CUES` already has the shape (`sfx-cues.ts:8`). Thư viện SFX would list it and project levels would reach it.
- Gauges the HUD reads from the contract, not from hard-coded maxima.
- A defence verb (parry or perfect dodge) so "Tacet đánh trả" has a counter.

**Logic findings**
1. **Two fighter models side by side (high, as a blocker for the next fighter).** The legacy `party` and `PracticeFighter`, with the stand-in always alive underneath. A new fighter would have to meet both or keep the branches growing (`frame.ts:288-307`, `runtime.ts:105,110`, `combat.ts:69-70`, `fight.ts:21-25`).
2. **The same magic numbers in six files (med).** Boss life 100,000 and HP 12,000 (see above). Changing the boss's health means six edits, and the HUD bars would go wrong if any one is missed.
3. **Tạ Hồi Yến's swing has no sound of its own (med).** It reuses the dodge whoosh pitched up (`frame.ts:304`). Both fighters' hits share `sfx_hit_*` from `combat.ts:118-122`, and the sound choice lives in the stage frame. This blocks per-fighter sound design.
4. **Random crits make runs hard to reproduce (low).** The Echo and stand-in hits can crit 24 % at random (`combat.ts:67`); Tạ Hồi Yến's measured contacts skip it. **Chuỗi frame** promises "two runs give the same sequence" (`docs/studio/guide.md:309`); that breaks if an Echo is in frame.
5. **Stray global listener (low).** `window.addEventListener("pointerdown", unlock, true)` is added once and never removed (`frame.ts:198`). It unlocks audio on every click in the Studio, even outside Phòng tập.

**UI/UX findings**
1. **The fight speaks English.** "Dodge the red flash" / "Free training" / "Reset" (`frame.ts:169,177`); "Vibration break", "Target defeated", "Recovered" (`combat.ts:80,125,168`). *projects/studio-demo/tests/browser/practice.mjs:24* even asserts "Reset", which locks the English in.
2. **The stand-in's refusal is honest and clear** ("Chưa có đấu thủ: …"), but it fires on every key, including E, F, R and Space. A help overlay of which keys do something would read better.

**Score.** Logic 2/5 (for a real fighter; it works for what is there), UI/UX 2/5. Top fixes:
- (a) Make `PracticeFighter` the only contract, the stand-in implementing it, and remove `party` (L).
- (b) Move constants and move tables into data with one source for boss life and HP (M).
- (c) Give fighters their own cue tables, played through the engine with project levels (M).

---

### Feature: the fight HUD

**Purpose and user flow.** In Phòng tập with **HUD trận đấu** on: the target's life and "vibration" bars with its name, a warning label, the lock-on mark, the fighter's HP bar with name and cut line, notices and damage numbers.

**How it works.**
- The markup is built in code (`hud/page.ts:13-55`) and moved into the page by `hudOnPage` (`studio.ts:490`, `:1110`).
- `hud.ts:17-111` draws it, writing styles only on change.
- Placement uses `--vp-*` (`apps/studio/styles/shell.css:553-559`).
- CSS hides the target, lock and player bars whenever the stage is not the old arena, unless Tạ Hồi Yến fights (`hud.css:413-418` keyed on `html.studio-backdrop` from `apps/studio/stage.ts:21`).

**Coverage.** *practice.mjs* checks that `#hud` enters and leaves the page with the switch, that the caption names "Đấu thủ tạm", and that `#target` text says DODGE or PARRY. These are text checks, not visibility checks.

**Logic findings**
1. **The HUD switch shows almost nothing for the stand-in (med).** On the default backdrop (Sân chung) and on Sân thủy mặc, the CSS rule hides `#target`, `#lock` and `#player` when the fighter is the stand-in. **HUD trận đấu** then shows only notices and numbers, so the switch looks broken (`hud.css:413-418`). The test reads `textContent` and passes anyway. The runtime visibility is unconfirmed: no captured-control screenshot.
2. **The maxima are hard-coded** (`/100000`, `/12000`, `" / 12,000"`) (`hud.ts:88-93`), apart from the fight state (Fighters Logic 2).

**UI/UX findings**
1. **English and old labels in the Studio:**
   - "BREAK", "PARRY", "DODGE" (`runtime.ts:150-154`)
   - "Lv. 80", "Lv. 90" (`page.ts:42,53`; audit row 3 says they are allowed only in `?qa` and Phòng tập, but they are game text)
   - HP formatted `en-US` with a comma, "12,000" (`hud.ts:93`), against the glossary's thin-space rule (`docs/studio/guide.md:346`)
   - "Tổng 3500" without a separator (`hud.ts:106`)
2. **The HUD is not the Studio's.** It is the game's look (`--accent:#ff3054`, text shadows, `hud.css:4-13`) inside a neutral-grey tool. That is acceptable for "play it as the game", but the switch's hint "thanh máu, chiêu, thông báo" lists "chiêu" (moves), which the stand-in HUD does not have.

**Score.** Logic 3/5, UI/UX 2/5. Top fixes:
- (a) Translate the HUD strings (BREAK/PARRY/DODGE, notices, "Lv.") into the glossary and format numbers with the Studio formatter (S).
- (b) Show the bars on every backdrop, or say why not (S).
- (c) Read the maxima from the fight state (S).

---

### Feature: test backdrops (Phông thử 1 2 3)

**Purpose and user flow.**
- 1: **Sân chung**
- 2: **Sân thủy mặc** (ink-wash, canvas-drawn)
- 3: **Đấu trường cũ** (Torii)

Only in Phòng tập, and only before taking control. Leaving Phòng tập returns to the shared stage.

**How it works.**
- `apps/studio/arenas/index.ts` builds all three hidden and pre-compiles them with `compileAsync` plus one warm-up render per background (`:93-155`), so a switch links no shader.
- The lights fade over 160 ms (`:18`, `:65`).
- The stage key is remembered per workspace (`studio.ts:1078-1112`). Commands `arena.*` with keys 1/2/3 are enabled only in `ws=arena` (`:1634`).
- `draws()` counts draw calls by patching `renderBufferDirect` (`index.ts:159-178`).

**Coverage.** *practice.mjs* (the arena row picks the ink stage; 1 2 3 do nothing while captured); `tests/studio-stagekit.mjs` for the shared stage.

**Logic findings**
1. **`draws()` can leave the renderer patched (low).** It patches `renderBufferDirect` and awaits the next frame. If no frame comes (hidden tab, paused loop), the promise never resolves and the patch stays (`index.ts:164-177`).
2. **The arena list is fixed at three (low).** Keys come from the arena list, but `arenaNames` (`scene.ts:70`) and the guide hard-code three; a fourth project backdrop is not planned for.

**UI/UX findings**
1. **The chips show their key as a kbd badge** (`arena-1366x768.png`). This is clear. The hint line explains the focus condition.

**Score.** Logic 4/5, UI/UX 4/5. Top fix: none urgent. Optionally add a timeout to `draws()` (S).

---

### Feature: Kiểm thử, `?qa` and `?teamQA`

**Purpose and user flow.**
- **Kiểm thử** (Phòng tập inspector): hit-stop on/off, Rung camera 0–1, **Chụp ảnh** (P), **Chuỗi frame** (≤ 240 steps), **Xuất gói QA** / **Nhập gói**.
- `?qa`: the bare fight with `window.__qa`, used by the VFX capture scripts.
- `?teamQA`: Tạ Hồi Yến's fight as JSON on `canvas.dataset.team`.

**How it works.**
- `apps/studio/qa.ts` (416 lines): the `QaBundle` schema v1 (`:28-40`), `arena.hitstop` and `arena.shake` with undo (`:144`, `:367-373`).
- `projects/studio-demo/studio/arena/qa.ts:39-64`: `__qa` with 12 frozen keys. `frame()` reads the stand-in only (`:53-61`).
- `frame.ts:336-340` writes `canvas.dataset.team` every frame under `?teamQA`.

**Coverage.** `tests/studio-workshops.mjs qa`; *practice.mjs* uses `?teamQA` when the VRM is present.

**Logic findings**
1. **The hit-stop check measures nothing today (med).** The "attack" path is a no-op with the stand-in, by its own comment (`apps/studio/qa.ts:57-59`). It could run with Tạ Hồi Yến when she is loaded, but does not pick her.
2. **The QA bundle omits the practice state (low):** opponent, fighter, HUD switch, boss life, HP. A bundle cannot reproduce a fight situation.
3. **`__qa.frame()` reports the stand-in's clip only (low).** It ignores `activeFighter` (`arena/qa.ts:53-55`). That is fine on `?qa` today, but becomes wrong the day a real fighter is the default.
4. **`?teamQA` writes JSON to a DOM attribute every frame (low, test-only)** (`frame.ts:338-339`). This goes against the "no per-frame DOM writes" rule, but only behind the flag.

**UI/UX findings**
1. **The tab is generic QA, not practice tools.** It lists capture and bundles but nothing about the fight: no move table, no frame data, no DPS, no hit log. Its first heading, "Trận đấu", holds a single Hit-stop button (`arena-1366x768.png`).
2. **The frame-count box is a raw `<input type=number>`** (`qa.ts:376`), not the kit's `numberField`.

**Score.** Logic 3/5, UI/UX 3/5. Top fixes:
- (a) Add a hit log and frame data per strike (time, damage, hit-stop, cancel) from the fighter contract (M).
- (b) Run the hit-stop check on the active fighter (S).
- (c) Put the practice state in the bundle (S).

---

### Cross-cutting findings for this area

1. **The game's old DOM still lives inside the Studio.** `#audioMix`, `#test`, `#reset`, `#mapBloom` and `#reduceFlash` are game markup moved by id (`studio.ts:446-451, 457-458, 486`), translated by a MutationObserver (`words.ts`), bound to commands by stamping `data-cmd` (`studio.ts:1507-1514`) and driven by `press(id)` (`:692`). Every English string visible in this area comes through that path: "Hybrid · 15 slots", aria "Mute", "Reset", "Free training", "BREAK". The kit rules (`.agents/skills/studio-ui/SKILL.md` §2, §4) are bypassed.
2. **Sound data is spread across code.** A sound is defined in about five places (slot type and spec, names, synth recipe and loudness, reverb send, Foley map), and who plays it in a sixth (the uses table (gone since U4.7)). Nothing ties the project levels, the library and the engine paths together. That makes per-project mixing partial (levels reach only `play()`) and leaves "Ai dùng" unchecked.
3. **The fight's contract is not designed for a next fighter.** The stand-in keeps Qingxiao's interface alive (`party`). Tạ Hồi Yến uses a cleaner side door (`PracticeFighter`). The HUD, the hit-stop probe and `__qa` read the stand-in. Data such as attacks, cooldowns, keys and boss stats is constants in code, repeated across files.
4. **Practice logic sits in `studio.ts`.** Opponent, HUD key, `prepareFighter`, workspace hand-off and fight-button wiring add about 140 lines there. `practice-panel.ts` is a view that receives foreign DOM.
5. **Tests check text, not what is shown.** *practice.mjs* asserts `#target` text and the English "Reset"; `studio-sfx.mjs` asserts determinism, not accuracy. The volume layer has no functional test.
6. **The docs drift.** "146 sounds" against 134 on screen. The `legacy-game-arena` path appears in `fightstate.ts:1`, `audio-ui.ts:5` and the glossary. The guide promises a parry ("vàng thì đỡ") that no fighter has.

### Upgrade ideas, ranked by value/effort

| # | Idea | Value | Effort | Fixes |
|---|---|---|---|---|
| 1 | **Translate and kit-ify the leftover game strings.** Glossary text for BREAK/PARRY/DODGE, the fight notices, "Lv.", the HUD numbers and `audioMeta`; a Vietnamese `aria-label` plus `aria-pressed` on `#mute`; fix the *practice.mjs* "Reset" assertion. | High: visible on every Phòng tập visit, and an accessibility fix | S | Volume UI 1–2, HUD UI 1, Fighters UI 1, Cross 1 |
| 2 | **Make the opponent the only switch for boss attacks.** Drop the separate "Cho boss đánh" toggle or make T switch the chip; save the opponent per project and in `snapshot()`; make the Tacet tooltip match the fighters' verbs. | High: removes a state bug | S | Practice Logic 1–3 |
| 3 | **Rebuild Bảng âm lượng with the kit.** One name; `slider` with a number field; never unmute on drag; Lời thoại and Nhạc buses. | High: fits the silent-testing rule | M | Volume Logic 1–4, UI 3–5 |
| 4 | **Turn Âm đang chọn into a real audition and mix panel.** "Nghe mẫu" (dry) and "Nghe như trong trận" (through `play()` with reverb send, spread and project level); a key for Nghe/Dừng and auto-play on pick; the project's **Mức phát** slider in place, with live audition and save through the project session; typed gain and frame fields. | High: one place to judge and set a sound | M | Âm đang chọn Logic 1–2, UI 1; Per-project Logic 1–2, 5, UI 1 |
| 5 | **Make Đo âm meet the project's own audio rules.** True peak (dBTP, 4× oversampled), axes and grids, a "measure when shown" gate; A/B of two takes, loudness-matched to ±0.5 LU, with a ballot. This brings `work/sfx-pilot` into the Studio. | High for audio decisions | M (A/B: L) | Đo âm Logic 1, 3, UI 1–3 |
| 6 | **One fighter contract.** `PracticeFighter` for everyone (the stand-in implements it); remove `party`; boss stats and move tables in data; an action map from data; per-move cue tables played through the engine. The HUD, `__qa`, the hit-stop probe and Kiểm thử read the contract. | Very high: the prerequisite for building the next fighter | L | Fighters Logic 1–3, HUD Logic 2, Kiểm thử Logic 1, 3, Cross 3 |
| 7 | **A sound registry per project.** One table per sound: source, recipe or file, reverb send, Foley map, level, owner and move. the uses table (gone since U4.7), the five dead slots and the label parsing go away. The library lists recorded, voice and soundtrack assets too. | High | L | List Logic 1–5, Per-project Logic 3–4, Cross 2 |
| 8 | **Phòng tập panel UX.** An "Đấu sĩ vào trận" radio list that shows what will fight when a non-fighter is on stage; wider cards; real button styling for Đặt lại; HUD bars visible on every backdrop. | Med | M | Practice UI 1–3, HUD Logic 1 |
| 9 | **Kiểm thử as practice tools.** A hit log table (`dataTable`) with time, move, damage, hit-stop, cancel and combo; practice state in the QA bundle. | Med | M | Kiểm thử Logic 1–2, UI 1 |
| 10 | **Use the SFX workspace's viewport.** A large waveform or spectrogram in place of the 3D stage, or at least stop the clip playing there. | Med | M | List UI 5, Đo âm UI 1 |
| 11 | **Housekeeping.** Remove `dilate`, `SLOT_NAMES.sfx_cutscene_whoosh` and the Rin check; fix the `legacy-game-arena` paths in comments and the glossary; update the "146 sounds" count; add a `sfx=` deep link and `offer("sfx.pick")`; remove the stray `pointerdown` unlock listener when idle. | Low | S | List Logic 4–5, UI 2–4; Per-project Logic 6; Fighters Logic 5; Cross 6 |
