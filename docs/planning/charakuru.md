# Xưởng nhân vật: making Charakuru a Studio feature

**Plan · approved 2026-12-21.** Goal: the VRM character workshop becomes a real Studio workspace, **Xưởng nhân vật** (character workshop). The workflow stays exactly as in the Charakuru kit 2.0.0: seven steps, nine kinds of agent request, the same done-checks and the same way to remake. The interface is rebuilt on the Studio system. The data lives in the Studio project. A finished character becomes an item of the project and opens in Nhân vật and Hoạt ảnh.

**Rights to the kit.** On 2026-12-10 the author of Charakuru told the user by message that the user has full rights to customize the kit, bring it into the Studio and release it with the Studio, because the workshop will go its own way. So the code, the Blender scripts, the skills and the assets that come with the kit (the donor rig, the expression poses, the sample walk motion) are brought into the repo and changed like Studio code. Every copied file records its origin in [LICENSES/charakuru.md](../../LICENSES/charakuru.md). The user keeps the message as proof, outside Git.

## 1. Current state

- **The kit** (`D:\METAGRIT\charakuru`, version 2.0.0, no npm dependencies, libraries bundled in `charakuru/public/vendor`) has three parts:
  - a plain SPA interface in `charakuru/public/app` (about 4,000 lines);
  - a Node server in `charakuru/server*.mjs` (about 800 lines) that saves each character as a folder `c_xxxxxxxx` with a `project.json`;
  - an outside agent (Claude Code or Codex) that does every making and processing step: Tripo Studio MCP, image generation, Blender 5.2 with the VRM Add-on (about 5,800 lines of Python).

  The agent reports back to the server through `charakuru/scripts/agent-session.mjs`. The app never calls a paid service by itself.
- **The workshop in the Studio** (*apps/studio/vrm/*, about 9,000 lines including the 2,667 lines of *vrm.css*):
  - is a 1:1 copy of the kit's interface and runs only under `npm run dev`;
  - *tools/vite-vrm.ts* loads the kit's server modules from drive D at run time and takes the whole `/api` path of Vite;
  - keeps its data in `%APPDATA%\Charakuru`, with no link to SQLite, the catalog or the Studio project;
  - uses a second `WebGLRenderer`, its own `setInterval` and its own key listener, and does not follow the `studio-ui` skill (`check-ui.mjs` skips the `vrm/` folder);
  - has no way to bring a character into the Studio: HIYUKI was exported with an outside Blender pipeline and copied by hand into *public/assets*.
- **The interface comparison** of 2026-12-21 (`work/vrm-c9/parity.md`, outside Git): 63 rows the same, 110 different, 7 missing. By the user's decision only the three bugs that block use are fixed. Matching the kit's interface is not pursued further, because this plan rebuilds the interface.

## 2. The workflow to keep exactly

The order of the steps is fixed. Only two things change the current step: the agent reports `complete` when the done-check passes, or the user remakes from an earlier step. The test data of this section is [tests/fixtures/avatar-workflow.json](../../tests/fixtures/avatar-workflow.json), checked against the kit's code by [tests/avatar-workflow.mjs](../../tests/avatar-workflow.mjs).

| # | Step | What the user does on screen | Agent request that moves it on | Done-check |
|---|---|---|---|---|
| 1 | Nguồn | Uploads the source picture (PNG, JPEG, WebP ≤ 20 MB), writes the features to keep (≤ 2,000 characters) | `images`: draws 8 images (head and body, four views each) and 3 three-view images | all 8 images |
| 2 | Ảnh | Marks what to fix (pen, circle, arrow, pin, whole image) with a note | `image-fix`: redraws the marked images · `models`: builds grey head and body meshes with Tripo | one head mesh and one body mesh |
| 3 | Kiểm mesh | Turns the meshes to check them, chooses to remake the head or the body and may say what to change | `regenerate {part, note, picture}` · `materials`: splits into parts, UV, 4K textures, assembles with MToon | the assembly exists |
| 4 | Tỉ lệ | Sets the proportions and positions of head and body with the gizmo, places the three views | `rig`: VRM rig with Tripo, weights transferred from the donor rig, hair bones and springs | weights transferred, springs set, review VRM exists |
| 5 | Rig | Tries the joints, shakes the model to see the springs | `expressions`: builds 26 expressions in Blender and puts them on the VRM | expressions on the body, review VRM exists |
| 6 | Biểu cảm | Looks at the expressions, sets the gaze range (0.5–2.5), writes a note if a redo is needed | `expressions-redo {note, picture}`. The user moves to step 7 alone | — |
| 7 | Chạy thử | Plays the walk, the idle pose and their own VRMA; fills in the VRM information; presses Hoàn tất | — | review VRM exists |
| — | Đã xong | Previews; exports the VRM or a `.charakit` | `free {skill, text, screenshot}`: changes colour, shape, sway, face or anything else | review VRM exists |

**Agent requests.** Only one request at a time. Its states, in order:
- draft (`preview`) → copied (`copied`) → locked (`lock`) → running (`run`);
- it ends in one of three ways: completed, cancelled or dismissed; on an error the request stays failed (`failed`) until the user closes it.

While a request is locked or running, every write to that character is refused. The passed steps may be opened to look at (user, 2026-12-26, [HU8](humanoit.md#hu8--the-workshop-says-what-really-happened)). Pressing stop puts the character back to the save from before the agent started.

**Remake from step N.** Undoes the requests that come after step N, latest first; a copy can be made first. The previous state is kept in `project.prev.json`.

**Saving.** Write the files first, check sha256, then replace `project.json` in one step (atomic). Every write checks that `project.json` has not been changed by anyone since it was read. Files that `project.json` does not list are cleaned up.

## 3. Target design

Paths in italics are to be created; paths that start with `charakuru/` are files in the kit.

### 3.1 Where the code goes

| Part | New place | Taken from the kit |
|---|---|---|
| Domain shared by browser and Node: the `project.json` schema, progress, steps, review VRM, skeleton, MToon, springs, `.charakit` packing | *packages/avatar/* (TypeScript step by step, the repo's three r180 and `@pixiv/three-vrm`) | `charakuru/public/*.mjs` |
| Store, agent requests, the nine request kinds, remake, routes | *apps/api/avatar/* | `charakuru/scripts/store`, `charakuru/scripts/requests`, `charakuru/server*.mjs` |
| Agent CLI and Blender scripts | *pipelines/avatar/* | `charakuru/scripts/*.mjs`, `charakuru/scripts/*.py`, the skills' scripts |
| Engine assets: the donor rig `weighted-body.blend` 1.1 MB, expression poses, `elyth_base_walk_v1.vrma` | *packages/avatar/assets/* | `charakuru/assets/`, `charakuru/public/` |
| Eight skills (`tripo-agent-workflow`, `character-images`, `avatar-rigging`, `avatar-spring-setup`, `avatar-weight-transfer`, `avatar-expression-authoring`, `avatar-free-edit`, `charakit-project`) | `.agents/skills/` (now untracked in the main checkout, identical to the kit's) | `charakuru/skills/` |
| Interface | *apps/studio/avatar/* (replaces *apps/studio/vrm/*) | behaviour only, not the interface |

Once the move is done, the Studio reads nothing in `D:\METAGRIT\charakuru`. The kit on drive D is only a reference copy.

### 3.2 Data in the project

- Each project has its own character store: `AAA_HOME/projects/<project>/avatars/c_xxxxxxxx/`. The `project.json` format stays `charakit` version 6, so an exported `.charakit` still opens in the kit.
- SQLite keeps the index: each character is an asset of the project, with its state, step, running request and the finished VRM versions. Add a new migration; do not change old ones.
- Routes live under `/studio-api/v1/projects/<project>/avatars/...`, on the `apps/api` server and the Vite middleware (dev and preview), through `fromStudio`. They no longer take `/api`. The agent calls back to the address written in the request.
- **Importing old characters:** copy (do not move) from `%APPDATA%\Charakuru` as `.charakit`, only the characters the user picks. Do not touch the originals, above all `c_i34pcif2`.
- **Browser data** uses project keys (`apps/studio/project/storage.ts`).

### 3.3 New interface on the Studio system

The workshop uses the Studio's shared layout and does not cover the whole window. Vietnamese text, tokens, every action is a command, axe 0 errors. The `check-ui.mjs` tool checks the workshop folder too.

| Area | Contents |
|---|---|
| Browser cell | The project's characters: thumbnail, step, request state; create, duplicate, rename, delete, import `.charakit` |
| Step bar (top of the viewport) | The seven steps and Đã xong; a past step can be clicked to look back, also while the agent works; then nothing in it can be changed (HU8) |
| Viewport | The main renderer on the shared stage (the second renderer goes). By step: source picture, grid of 8 images, turning mesh, proportion gizmo with three frames, VRM with bones, expressions and motions |
| Properties | The panel of the current step: values, note box, the **Nhờ agent** (ask the agent) button, remake; tabs Thông tin VRM, Ghi chú |
| Dock | **Tiến trình** (Progress): the running request, the steps the agent reports, the log; **Hiệu năng** (Performance) |
| Dialogs | The agent request (view and edit the text, copy, waiting for the agent), stop, remake, agent settings and image mode |

- **Undo:** for edits on screen (features, marks, proportions, gaze, VRM information) through `ui/history.ts`.
- **Status polling:** only while the workshop is shown. Progress shows in `ui/tasks.ts`.
- **Commands:** every action is an `avatar.*` command, with a row in the command table, a key in `ui/keymap.ts`, a `data-*` hook and a member of `__studio.avatar`. `__studio.charakuru` stayed as an alias until round A9 removed it.

### 3.4 Bringing a character into the project

Hoàn tất at step 7, or finishing a change in Đã xong mode, makes a new VRM version of the asset in SQLite. One shared VRM loading module (gathered from *xueli.ts* and the VRM part of `vrm/view.ts`) opens every VRM character of the project in Nhân vật and Hoạt ảnh. The item list also takes characters from the catalog, not only the hard-coded `ALL` list. To go back to an earlier version, pick that version.

Done in round A8: the version in use is kept in SQLite (`avatar_current`, migration 006) and read with the versions on the project's routes ([Characters](../architecture/local.md#characters)); each finished character is the item `avatar:<id>` of Nhân vật and Hoạt ảnh, on the VRM stand of `apps/studio/vrm-stand.ts` (in *apps/studio/xueli.ts* until Tuyết Ly was removed on 2026-12-21), with the workshop's walk as its clip; Sổ nhân vật's **Phiên bản** row picks a version. The items are read only when the workshop uses the project's routes (the default since round A7), not on the mock (`?avatars=mock`).

### 3.5 The agent and paid services

- **Copying the request:** keep the way the request text is copied to Claude Code or Codex. The CLI *pipelines/avatar/agent-session.mjs* reports progress and results back to the Studio.
- **Starting from the Studio:** the Studio does not call Tripo or an image service. Every paid step is run by the agent, and the user approves each run. Handing work over directly through MCP belongs to P9 in the roadmap.
- **Time-out:** add a time limit for abandoned requests (the kit has none), with buttons to take it back or close it.

**Differences from the kit's request lifecycle (round A7, on purpose).** Everything else follows the kit (`tests/fixtures/avatar-workflow.json` `lifecycle`), its quirks included: `fail` does not restore the character, only `cancel` does; `complete` and `fail` are taken while `copied`; `image-fix` has no done-check; the `images` check does not verify the three views.

- **Time limit.** 30 minutes with no sign from the agent (the copy, begin, a resumed begin, progress) makes a waiting request `stale` (`seenAt`, `staleAt`, `stale` on the request and the list's job). It stays locked until the user chooses **Rút lại** (cancel: the character goes back) or **Đóng việc** (the new `close` action: ended as `expired`, what the agent saved stays). A later report is told to stop (code `cancelled`, exit 2). A resumed begin counts as a sign of life.
- **Closing the dialog keeps the request.** In the kit, closing the dialog while it waits takes the copied request back; here **Đóng** only closes the dialog, and **Rút lại** takes it back.
- **A failed clipboard does not lose the request.** The kit refuses when the copy fails; here the request is made and its text is shown selected to copy by hand.
- **Stop asks first only from the command.** The kit always asks; here Shift+X and the Bước pane's **Dừng việc** ask, while the task's **Dừng** in the bottom panel (already a deliberate stop button) stops at once.
- **Words.** The work list shows in Vietnamese (mapped by position from the store's English list, the server's list when the lengths differ); errors read by their code, including the local API's `{code}` refusals, never as a bare HTTP status. The free request's rules are not shown apart: they are in the request text.

## 4. Rounds

Each round has its own branch and worktree, passes the gate, and opens a PR into `main` for the user to merge.

| Round | Work | Done when |
|---|---|---|
| A0 · Nền (base) · **done 2026-12-21** | Write *LICENSES/charakuru.md* (the rights of 2026-12-10, the file list and sha256 from `charakuru/RELEASE-MANIFEST.json` of version 2.0.0). Turn the workflow table of section 2 into test data: for each request kind its input, output, done-check and how it is undone | The table covers all 7 steps, 9 request kinds, remake and saving |
| A1 · Bringing the engine into the repo | Copy the store, agent requests, CLI, Blender scripts, skills and assets to the places in section 3.1. Runs on Node 24 and three r180, behaviour unchanged. The old workshop points at the engine in the repo instead of drive D | The engine's Node tests pass: create, first-step edits, the request lifecycle, `complete` of each kind with a sample project, remake, `.charakit` out and back. The workshop's old tests still pass |
| A2 · Data per project · **done 2026-12-21** | Store in `AAA_HOME`, SQLite migration, `/studio-api/...` routes, refusing requests from the wrong origin; runs in dev, preview and the local API; import of old characters by copy | Two projects stay apart; reopening shows the right data; the build has the workshop; the extended `tests/studio-guard.mjs` passes |
| A3 · New workspace frame | Rename to Xưởng nhân vật, Vietnamese only, drop the kit's branding. Layout of section 3.3, browser cell, step bar, main renderer, commands, keys, notes, undo, `__studio.avatar` | Shell, a11y and key tests pass; `check-ui` 0 errors on the new folder; each window keeps only one WebGL context |
| A4 · Steps 1–3 · **done 2026-12-21** | Nguồn, Ảnh (marking tools), Kiểm mesh (`apps/studio/avatar/steps/`, test `tests/studio-avatar-steps13.mjs`) | Flow tests run on sample data, with no outside service |
| A5 · Step 4 · **done 2026-12-21** | Tỉ lệ: gizmo, ruler, three frames, three-view images, undo | The saved measurements and positions equal the kit's on the same data |
| A6 · Steps 5–7 and Đã xong · **done 2026-12-21** | Rig, Biểu cảm, Chạy thử, VRM information, VRMA, export of VRM and `.charakit` | The exported VRM opens in the kit and in the Studio |
| A7 · Agent requests · **done 2026-12-22** | Dialog, copy, lock, progress, stop, errors, remake, free request with screenshot, time limit (`apps/studio/avatar/requests.ts`, tests `tests/avatar-requests.mjs` and `tests/studio-avatar-requests.mjs`; the workspace uses the project's routes by default, the mock behind `?avatars=mock`) | Every state of the lifecycle is tested with a simulated agent |
| A8 · Into the project · **done 2026-12-22** | VRM versions in SQLite (migration `apps/api/006-avatar-current.sql`, the version in use), the shared VRM loading module (`apps/studio/characters/vrm.ts`), dynamic items in Nhân vật and Hoạt ảnh (`apps/studio/characters/project.ts`; tests `tests/avatar-versions.mjs`, `tests/studio-avatar-project.mjs`) | A sample character finished in the workshop opens in Nhân vật and Hoạt ảnh; going back to an earlier version works |
| A9 · Removing the old version · **done 2026-12-22** | Delete *apps/studio/vrm/*, *vrm.css*, *tools/vite-vrm.ts*, *tools/studio/charakuru-config.mjs* and the kit keys in `studio.local.json`, the unused CSS in `studio.css`; update tests and docs (guide, hooks, testing, architecture). Done: *apps/studio/charakuru.ts*, `vrm.legacy`, `__studio.vrm`, `__studio.charakuru` and every `/__vrm/` route went too; the avatar routes moved to `tools/vite-avatars.ts`; *tests/studio-charakuru.mjs* became `tests/studio-avatar-dev.mjs` and *tests/studio-stagekit-vrm.mjs* was removed (the workspace draws on the main stage) | Full gate green; reference images unchanged in the other workspaces; the workflow table passes 100% |

**Order.** A0 → A1 → A2. A3 starts after A0, on a simulated API. A4, A5 and A6 run in parallel after A3 because they share no files. A7 needs A2 and A3. A8 needs A2 and A6. A9 comes last.

## 5. Risks

- **Agent environment:** needs Blender 5.2 with the VRM Add-on, Tripo Studio MCP and an account. Tests in the gate use sample data and a simulated agent; real runs only when the user approves.
- **GPU memory:** one renderer means meshes and textures must be freed when the step changes; measure in round A3.
- **New kit versions:** when the kit has a new version, compare the workflow table before taking changes. The code in the repo belongs to the Studio and is not synced automatically.
- **`c_i34pcif2`:** copy only, never change the original.

## 6. Decisions made (user, 2026-12-21)

1. **Workspace name:** "Xưởng nhân vật". The id `charakuru` and the alias `vrm` stay for old links.
2. **Language:** Vietnamese only, like the rest of the Studio. Remove the English switch and the key `vesper_vrm_lang_v1`.
3. **Kit branding:** removed entirely. The workshop will grow in the Studio's own direction, so there is no Charakuru logo, no "Sponsored by Tripo" line and no "Made by Nano" signature, and the route `/__vrm/brand/` is removed. The origin of the code is still recorded in *LICENSES/charakuru.md*.
4. **Old characters:** copy `c_6omuh0o7` (the source of HIYUKI), `c_qels1j72` and a duplicate of `c_i34pcif2` into studio-demo. The originals in `%APPDATA%\Charakuru` stay as they are.
5. **Release:** the author has given permission, because the workshop is customized in its own direction. The Studio is released with the parts moved from the kit.

## Tests

Run Vite on loopback with temporary data and mute before interacting. Since round A9 the old workshop's tests are gone: [Xưởng nhân vật on the dev server](../../tests/studio-avatar-dev.mjs) (the project's real routes, the flow of step 1, the guard and the engine left unchanged) replaces the workshop flow, [refusing requests from the wrong origin](../../tests/studio-guard.mjs) stays, and the corners of the old 3D frame need no test because the workspace draws on the main stage. The gate also runs [the workflow test data](../../tests/avatar-workflow.mjs), with no browser, and the tests of each round named in the table above. Stop the server and close the browser after each run. Send no request to create resources to outside services.
