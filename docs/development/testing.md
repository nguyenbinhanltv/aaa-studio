# Testing the Studio

Set `AAA_HOI_YEN_VRM` to the approved private `Xie-Huiyan-v2.vrm` for the optional Tạ Hồi Yến case in `tests/studio-character.mjs`. It imports the model into an isolated Studio Demo store under another label, checks the stage geometry and 26 morphs, and leaves the live project untouched.

The tests open a build in headless Chrome, muted (`--mute-audio`). They neither need nor write `dist/`: build into `work/<name>` and point the test at it. The tests open the project with `?project=studio-demo` through `tests/lib/demo-url.mjs`; that function also sets a temporary `AAA_HOME`, so the real store is not touched.

## The full gate

```sh
bash tools/test/suite.sh <name> [build|nobuild] [--failed] [--only <text>]... [--keep]
```

Run it from the worktree root; you do not need to hold a lock. The command type-checks, builds into `work/<name>` (skipped with `nobuild`), then runs every step in the table below in order. It takes more than ten minutes. The log is at `work/logs/<name>.log`, the sweep report at `work/logs/<name>-sweep.json`. It exits 1 and lists the failed steps if any step does not pass. Making the gate faster is planned in [testing speed](../planning/testing.md).

- **Step times.** Each step runs through `tools/test/step.mjs`. Its `--- exit` line gives the run time and the time spent waiting for a test slot, and `work/logs/<name>.times.tsv` keeps one row per step (start, kind, run s, wait s, exit, step). At the end the log shows the ten slowest steps. `node tools/test/times.mjs <name>... [--top n] [--by kind]` adds up one or more runs, slowest first.
- **Time limits.** A step that runs longer than `STEP_TIMEOUT` (900 s) is stopped with every process it started, its browsers included, and fails with exit 124. The frame-time steps (exclusive) have `QX_TIMEOUT` (1200 s). The time waited for a slot does not count. `0` turns a limit off.
- **Running failed steps again.** The failed steps are listed in `work/logs/<name>.failed`. `bash tools/test/suite.sh <name> nobuild --failed` runs only those on the build already there; `--only <text>` runs only the steps whose command contains the text (repeatable). Both add to the log and keep the earlier failures they did not run in the list. Without `nobuild` they build again first, which is what a code fix needs.
- **The build goes when the gate passes.** Once every step has passed, the build in `work/<name>` is deleted; the reports and screenshots beside it stay. Use `--keep` when you need the build afterwards, for a golden baseline or a look in the browser. A run with `--only`, or with `nobuild` and no `--failed`, leaves the build alone.

`npm test` runs everything that needs no build and applies to this checkout: `npm run test:studio`, then `npm run test:project`. The API, MCP and worker part runs with `npm run local:check`; see [local operations](../operations/local.md).

| Command | Runs | Needs |
|---|---|---|
| `npm run test:studio` | `tsc --noEmit`, `tools/test/docs.mjs`, `tools/test/layout.mjs`, `tools/test/project-boundary.mjs` and its `--self-test`, `tools/test/deadcode.mjs` | Nothing but the Studio: it passes with no `projects/`, `integrations/` or `public/` |
| `npm run test:project` | `tools/test/projects.mjs`: for each package the registry finds, its manifest, its catalog (`tools/studio/project-catalog.mjs --project <id>`), its own `projects/<id>/tests/*.mjs`, and the root tests written for it (for studio-demo: `tests/project-server.mjs`, `tests/combat-assets.mjs`, `tests/huyet-hoa.mjs`) | The installed projects; with none it passes and says so |
| `npm run check:layout` | docs, layout, project-boundary, deadcode, and `tools/test/projects.mjs --no-tests` (per project: manifest, catalog and its own `projects/<id>/tests/boundary*.mjs`, which run in Node with no browser) | — |
| `npm run test:matrix` | `tests/projects-matrix.mjs`: the checks above, a production build and the editor in three physical copies (no project, the minimal fixture, alpha and beta); see [the project matrix](#the-project-matrix) | A few minutes, one headless Chrome |

## Project boundaries

`tools/test/project-boundary.mjs` decides which way every dependency points. It reads imports (type-only ones too), workers, `new URL`, globs, HTML and CSS references, path strings, DOM lookups and `packages/project-api`'s interfaces, in `apps/`, `packages/`, `projects/`, `integrations/`, `tools/` (not `tools/test`) and the root pages. `--report` prints a count per rule and class, `--json` the whole result, `--root <dir>` checks another tree.

| Rule | A violation |
|---|---|
| `studio-to-project` | Studio, backend, build or a shared tool imports or names a file of one project |
| `package-to-project`, `package-to-app` | A shared package imports a project, or `apps/` |
| `project-to-studio`, `project-to-app` | A project or connector imports `apps/studio`, or the backend's internals |
| `content-to-studio`, `runtime-to-studio` | `projects/<id>/content` or `runtime` reaches `projects/<id>/studio` (CSS included) |
| `cross-project` | One project (or connector) reaches another |
| `to-skills` | Code imports `.agents/skills`; Studio, packages or a project's page code read a path in it; a build plugin runs skill scripts without a declared capability switching it on. A project's `pipelines/` may use the skills |
| `shared-literal` | A string (not a comment) in shared code names an installed project: its id or name, its public asset files, its characters, weapons or effects. A single word counts only as a whole string or between code separators, so a project called alpha does not flag "kênh alpha" |
| `optional-extension` | Studio imports `vendor/` or `integrations/`, or `vite.config.ts` switches on a plugin that needs them by anything but a declared capability (`apps/api/registry.ts` `CAPABILITIES`) |
| `studio-dom` | Page code of a project uses an id or class that the Studio's CSS or shell HTML owns and the project does not |
| `game-dom` | The Studio looks up an id or class only a project creates |
| `optional-api` | `packages/project-api` requires a combat member (hero, fighter, boss, sword, combatAudio…) outside a combat interface, or a fixture project in `tests/fixtures/projects/` does not type-check against it |
| `manifest` | The registry refuses a `project.json` (installed or fixture), or an integration registers a capability its `project.json` does not declare |

Each hit is classed runtime, type-only or fixture (backend tests). Runtime and type-only fail. `tools/test/boundary-exceptions.json` may reclass one hit as compatibility-migration or registration: each entry names the rule, the file and a text the hit contains, with the reason, the owner and how it goes away. An entry that matches nothing fails. Do not add one for a coupling that is still being removed. Comments that name a project are counted as doc and do not fail.

`--self-test` runs the seeded trees in `tests/fixtures/boundary/`: a wrong import (code and CSS), a project using the Studio's DOM, a project without combat against a contract that requires a fighter, a manifest missing a capability, one hit for every other rule, and two clean trees that must report nothing.

**Dead code and the public API.** `tools/test/deadcode.mjs` starts from the real entry points (home, editor, host, each installed project's `studio/index.ts`, the avatar engine's Node users) and scans `apps/studio`, `packages` and each project's `studio/`, `runtime/` and `content/`. Package files and exports that only projects use are the packages' public API, listed in `tools/test/public-api.json`. In the git checkout that list must equal what the installed projects alone keep alive, both ways; a copy without those projects trusts it. After moving code between a project and a package, run `node tools/test/deadcode.mjs --write-api` and review the diff.

## The project matrix

```sh
LOCK_NAME=matrix bash tools/test/queued.sh node tests/projects-matrix.mjs [A] [B] [C] [--keep] [--no-browser]
```

Each configuration is a physical copy of the checkout's tracked and unignored files without `projects/`, `integrations/` and `public/`, with `node_modules` linked, a fresh `AAA_HOME` outside the copy, and only the fixtures it names from `tests/fixtures/projects/` installed. Copies go to `MATRIX_TMP` (default the system temp folder) and are deleted unless `--keep`. The result is in `work/logs/projects-matrix.json`.

| Config | Projects | Checks |
|---|---|---|
| A | none | type-check, docs, layout, deadcode, per-project checks, boundary and self-test, production build, no project name in the output; `tests/independent.mjs` on that build: launcher, empty project, GLB import, inspector figures, camera drag, playback, timeline, save, workshop, notes per project, reopen |
| B | `minimal`: a manifest, an integration and one model; no combat, HUD, avatar, audio, VFX or page of its own | The same static checks and build; the registry accepts it, it opens to ready with timeline and state hooks, shows no project control and registers none of their commands (bloom and q at their defaults), has a working document and asks for nothing of another project |
| C | `alpha` and `beta` | The editor document and avatar list of each with the local API off, on by default, on with `AAA_PROJECTS=alpha,beta` and with `AAA_PROJECTS=alpha` (beta 403); with the API off and on, each saves a note, presets, settings and a model, then a revision, a reset (backup) and a restore (recovery), reads its model back and keeps a Studio note; every route of each (editor, notes, QA, assets, avatars) holds nothing of the other; files under `AAA_HOME/projects/<id>/` and database rows with `project=<id>` hold only that project's data; two tabs at once, each running its own integration and asking for nothing of the other; localStorage and IndexedDB keep each project's data under its own key; one tab switching between them |

It prints what it does not cover yet (worker jobs and their outputs, QA bundles from a run, VFX jobs, presets edited in the panels). Each failure says what leaked or broke and where.

## The browser test queue

Each browser test runs in a test slot, first come first served:

```sh
LOCK_NAME=<name> bash tools/test/queued.sh node tests/project.mjs work/<name>
LOCK_EXCLUSIVE=1 LOCK_NAME=<name> bash tools/test/queued.sh node tests/studio.mjs work/<name>
```

- There are 6 slots (`PERF_SLOTS`, at most 8). Slots 0–2 are always open; slots 3 and up open only when the machine has `PERF_MIN_FREE_MB` (4000 MB) of free memory.
- `LOCK_EXCLUSIVE=1` waits to hold every slot; it is for frame-time tests.
- The slots live in `work/` of the main checkout, even when called from a worktree. Slot 0 is `work/.perf-lock`, which is also the file `tools/test/locked.sh` uses. Only the slot's owner may delete it.
- From slot 1 up, every fixed port of a test moves to the slot's own range, above 20000 (`tests/lib/slot-ports.mjs`). A test takes its address from the server it starts and does not hard-code ports.
- Do not put type-check, docs, deadcode or build in the queue. Queue one test at a time; do not wrap a whole long script.

## Running one test

```sh
npx vite build --outDir work/<name> --emptyOutDir
LOCK_NAME=<name> bash tools/test/queued.sh node tests/studio-sfx.mjs work/<name>
```

A test takes the build folder as an argument or through the `DIST` variable (default `dist`; do not use it). A multi-part test takes the part name after the folder, for example `node tests/studio-ui.mjs work/<name> a11y`.

## Gate steps

In the exact order of `tools/test/suite.sh`. Slot column: "—" runs outside the queue, "slot" holds one slot, "exclusive" holds every slot.

| Step | Slot | Proves |
|---|---|---|
| `npx tsc --noEmit` | — | The whole repo passes type-check |
| `npx vite build --outDir work/<name>` | — | The build used by the later steps. Without a build the gate stops |
| `tools/test/docs.mjs` | — | Every path, link, URL switch, npm run command and clip and triangle count written in the docs (README, AGENTS, `docs/`, skills, pipelines, projects, integrations, LICENSES) is real |
| `tools/test/layout.mjs` | — | The tree follows the standard: no stray docs at the root, no old folders, no names with version suffixes, no docs duplicated or missing from the index, no broken links, no relative imports of files that do not exist. `--data <thư mục>` also checks the production sources; see [data](../operations/data.md) |
| `tools/test/deadcode.mjs` | — | Reachability from the home page, editor, host, registered package entries and avatar tools, including type-only modules and Vite assets; the packages' public API for projects (`tools/test/public-api.json`) proven both ways |
| `tools/test/project-boundary.mjs` | — | Every dependency points the allowed way: the rules in [project boundaries](#project-boundaries) |
| `tools/test/project-boundary.mjs --self-test` | — | The seeded cases in `tests/fixtures/boundary/` are each caught, and the clean ones report nothing |
| `projects/studio-demo/tests/boundary.mjs` | — | Studio Demo's own layers: nothing in `runtime/` or `content/` reaches `studio/` (imports, type imports, workers, CSS), names `__studio`, `#studio`, a Studio command or a Studio control; the HIYUKI combat take table and the fight state run in Node with no DOM |
| `tests/independent.mjs` | slot | Creates two projects in a temporary store. Checks a real GLB, the inspector's figures, a camera drag, timeline, workshop, scoped notes, save and reopen in both a standalone and a package-enabled build |
| `tools/test/projects.mjs` | — | Per installed project: the registry accepts its manifest; its catalog matches the files on disk (studio-demo: 59 assets, `tools/studio/project-catalog.mjs --project <id>`, which never rewrites the catalog); `projects/<id>/tests/*.mjs`; its root integration tests. For studio-demo these are `projects/studio-demo/tests/boundary.mjs`, `tests/project-server.mjs` (no browser: local dev routes, the owner-key bridge, stale state, two windows saving the same revision, exactly one 200 and one 412, an unknown Origin refused, the `VITE_EDITOR_ONLY=1` build holds editor JS and copies nothing from `public/`), `tests/combat-assets.mjs` and `tests/huyet-hoa.mjs` (below) |
| `tests/projects-matrix.mjs` | slot | [The project matrix](#the-project-matrix): no project, the minimal fixture, alpha and beta, each in its own copy |
| `tests/avatar-workflow.mjs` | — | The **Xưởng nhân vật** (character workshop) workflow in `tests/fixtures/avatar-workflow.json`: 7 steps and **Đã xong** (Finished), 9 request kinds, the request lifecycle, remake and the save rules, each with its kit source. Every source is a release file of [LICENSES/charakuru.md](../../LICENSES/charakuru.md) and every step and kind is in the [plan](../planning/charakuru.md). When the Charakuru kit is on the machine (`CHARAKURU_KIT`, default `D:\METAGRIT\charakuru`), also checks the quoted code, the kit's own tables and limits, and runs its request store, remake and save in a temporary data root; without the kit those checks are skipped |
| `tests/project-registry.mjs` | slot | The one project registry (`apps/api/registry.ts`): `endpoints` runs alpha, beta, a plain folder, a wrong and a bad id with the API off, default, `AAA_PROJECTS=alpha` and `alpha,plain`; `build` builds packages without `vendor/`, a pageless package, and stops on a missing or wrong VFX vendor manifest |
| `tests/project-session.mjs` | Node | The project session (`apps/studio/project/lifecycle.ts`): register, activate, mount, suspend and dispose; a project with no stage gets the neutral stage; commands and listeners are released on dispose |
| `tests/e-sources.mjs` | Node | `tools/studio/sources-check.mjs` catches 14 seeded breaks of a project's sources manifest: rights, pins and `/assets/` strings in page code |
| `tests/attachments.mjs` | Node | Project-declared attachments (`apps/studio/characters/attach.ts`): none, left hand, right hand, two weapons, raw and normalized bones, a rig with no humanoid, several fitted props, and Ta Hoi Yen's rest-to-play cycle holding one sword at a time |
| `tests/studio-effects-contract.mjs` | Node | The effects capability on the Studio's side: with no layers declared the Kỹ năng tab lists none; a made-up project's layers (object names, uniforms, pool shapes, a shake) hide exactly what they declare and its tuned fields are read and written; Studio Demo's declaration keeps its ids; a reference-library room opens only when listed or with `vfx-library` |
| `tests/e-vfx-shared.mjs` | Node | `packages/vfx` runs copied away from `.agents/`, imports nothing, the skill's old paths re-export the same functions, and `virtual:vfx-vendor` serves `sceneOk` |
| `tests/project.mjs` | slot | The project page and studio-demo: a 5-second cold start that loads no game, WebGL or audio; exactly one card; offline, API off, two windows, GLB import and removal, editing a VFX preset and an SFX cue, reset, failed backup, restore, closing the session, 10 cancelled loads |
| `tests/project-extensions.mjs` | Node | Document extensions (`apps/studio/project/extensions.ts`, `apps/api/editor.ts`), no build or browser: a format 1 document is stored, opened and saved again byte for byte, and one stored before `shaders` and `prism` opens with them empty; a tool's part is saved, the tool removed, the document saved by a new and an old client, the tool reinstalled and given its data back exactly, then at version 2 through its upgrade; a too-large and an invalid part are refused with a Vietnamese message while the rest is saved, the server refuses bad ids, shapes, sizes and counts and changes nothing, a part from a newer build is kept; reset backs every part up and restore brings them back byte for byte; migrations 001 to 007 keep their order and checksums |
| `tests/project-storage.mjs` | slot | Per-project browser data (`apps/studio/project/storage.ts`): keys carry the project prefix; old data is copied into studio-demo exactly once, existing keys win; app-wide options are not copied; the old reference-image IndexedDB is copied over, no empty DB is created |
| `tests/project-lifecycle.mjs` | slot | Project lifecycle: files copied from `public/` match the catalog byte for byte; model 404 and API off at the same time, then **Thử lại** (Retry); a save that was written but lost its response writes only once; the API stops and restarts while a save is pending; 10 rounds of opening to ready then closing, the home page is clean, memory returns to its old level; closing while the model is loading; restarting both app and API keeps the changes intact |
| `tests/vfxlib.mjs` | — | The library modules in `packages/vfx/library` match the frozen library byte for byte, have type files, and the part that needs no browser still runs |
| `tests/vfx-vendor.mjs` | — | 98 reference effects and 66 third-party material samples: byte-identical, licensed, not leaking into the build |
| `tests/combat-assets.mjs` | — | Effect meshes and flipbook atlases are readable, with the right format and size |
| `tests/huyet-hoa.mjs` | — | The Huyết Hoa VFX module: 10 presets, unknown ids refused, finite draw data, pool not exceeded |
| `tests/avatar-proportion.mjs` | — | No browser: step 4 **Tỉ lệ** of **Xưởng nhân vật** against the Charakuru kit's own code (`CHARAKURU_KIT`, default `D:\METAGRIT\charakuru`; skipped with a note without it). On the sample parts and pictures (`apps/studio/avatar/steps/proportion-sample.ts`) and extra cases, the kit's functions and the Studio's (`proportion-data.ts`, `proportion-mock.ts`) give the same placements, measurements, rulers, front and side cameras, three-view guides, gizmo drags, typed values, resets, three-view settings and stored data within 1e-9 |
| `tests/avatar-engine.mjs` | — | No browser, no network: the avatar engine's API server (`apps/api/avatar/server.mjs`) on a temporary data folder. Create a character and edit step 1; a request from draft through copied, locked and running to done, cancelled (the base comes back, the agent's state goes to `project.prev.json`), dismissed and failed; `complete` of each of the 9 kinds against the sample project (`tests/lib/avatar-sample.mjs`); remake from a step; atomic save with the SHA-256 stamp and conflict check; `.charakit` export and import round trip |
| `tests/avatar-export.mjs` | — | Round A6, no browser, no network: a character taken through Rig and Biểu cảm on the engine's API server with a VRM made in code (`packages/avatar/sample-vrm.mjs`), gaze range and **Thông tin VRM** set, finished; the exported VRM parsed by three-vrm (meta matching Thông tin VRM, humanoid bones, 13 expressions, lookAt, springs), loaded by the preview player with the walk VRMA, passing the engine's validators and, when the Charakuru kit is on the machine (`AVATAR_KIT`, default `D:\METAGRIT\charakuru`), the kit's own; the `.charakit` imported back with the same files (SHA-256) and exported again the same |
| `tests/avatar-store.mjs` | — | No browser: each project's characters (round A2). `pipelines/avatar/import-legacy.mjs` copies three fixture characters of a temporary kit folder through `.charakit` (new ids, the same files, the kit folder unchanged byte for byte, a second run copies nothing); two projects stay apart on the dev server, the preview server and the local API (lists, creates, each project's request, file URLs and the agent's callback on the project's routes, `agent-session.mjs` reporting back); the preview server forwards to the local API while it holds the store; the SQLite index (`avatars`, a finished VRM as version 1). When the kit's reference copy is on the machine, an exported `.charakit` is opened by the kit's own reader |
| `tests/avatar-versions.mjs` | — | No browser: the finished VRM versions of a character (round A8) on the local API with a temporary AAA_HOME. Migration 006 applied; Hoàn tất keeps version 1 (`GET <base>/versions`, the file at `<base>/<id>/versions/1.vrm` equal to `export.vrm`, ETag and 304); Thông tin VRM changed and a free request completed by `agent-session.mjs` keep version 2, in use, with the new meta name; the same bytes add nothing; picking version 1 is kept in `avatar_current` and after the Store opens again; 404, 405 and the read key refused; a later change is version 3 in use; a deleted character keeps its versions as `trashed` |
| `tests/avatar-requests.mjs` | — | No browser, no paid service: round A7, every state of an agent request on the project's real routes (the Vite preview server's middleware) on a temporary AAA_HOME, with a simulated agent (`pipelines/avatar/agent-session.mjs` run as a process, `register-images.mjs` for its work): draft, copied, begin and the lock (screen writes refused, one request at a time), progress, complete refused until the work is there, fail (what the agent saved stays) and dismiss, the kit's quirks (fail and complete while copied, image-fix without a check, cancel closing a failure), stop with the character put back, take back, remake (refused on a locked character, allowed on a copy), the free request's picture (PNG kept, other bytes refused, listed by begin), the 30-minute time limit (stale, take back, close keeping the agent's save, a report clearing it, the agent told to stop), and errors: a wrong or malformed request id, a wrong state, an unknown project, the server down, the local API's `{code}` refusal as the agent prints it |
| `tools/studio/manifest-test.mjs` | — | The manifest tool itself: budgets that must pass, must fail, image headers read correctly |
| `tools/studio/manifest.mjs --quiet` | — | Bytes, triangles, joints, blendshapes, clips and textures of every model against `projects/studio-demo/catalog/budgets.json`; writes `work/studio/asset-manifest.json` |
| `tests/vfx-job.mjs` | slot | The VFX job endpoint (`tools/vite-studio-vfx.ts`), no browser: refuses unknown tools, characters, moves and flags, `--out` outside `work/vfx-ref/`, a second job; `measure` returns 409 while the lock is held; `audit` and `compare --dry-run` run to the end |
| `tests/no-game.mjs` | slot | No game left: the old switches open the Studio, no more `#controls` or old key panel, no background music request; `#mute` is in the top bar, muted, and clicking it changes the saved state; `?qa` loads no Studio code |
| `tests/studio-boot.mjs` | slot | Startup: the page's static frame shows at 0.5 s, the five loading steps come in the right order, the frame disappears on ready; a model 404 or an uncaught error shows an error screen with the step, the message, and the **Tải lại** (Reload) and **Chép chi tiết** (Copy details) buttons |
| `tests/studio.mjs` | exclusive | Every item, every VFX, the timeline, notes (temporary folder), keys, camera framing; about 5 minutes |
| `tests/studio-lab.mjs` | exclusive | The Lab drawer: per-move cost, rig, motion lab, hit-stop, shader lab, replay, reference video and measuring rule; the `load` part (a page loads only its item set; the fight loads behind the cover from a HIYUKI page). Its in-page load and `dispose` rounds ran on Suhsin's slot and Qingxiao's moves; both left on 2026-12-21, so those rounds need a new subject. The construct's strikes do not replay pixel for pixel, so their replay comparisons are recorded, not judged. Figures in `<build>/studio-lab.json` |
| `tests/practice.mjs` | slot | **Phòng tập** (Practice room): fight keys work only while holding control, R replays the selected clip, Esc gives back the clip and the sword tip; inside it the stand-in fighter (since 2026-12-21) walks, runs, brings out the Echo on Q and refuses every other move key with a notice; 0 model bytes and 0 shaders on entry; chunk under 8 KB, loaded only on entry. Writes `<build>/practice.json`. Set `AAA_HOI_YEN_VRM` to exercise Tạ Hồi Yến in an isolated store, including the three hits, dash travel, misses, cancellation, recovery, return to a paused clip and handing the controls back to the stand-in on another item. |
| `tools/studio/load-budget.mjs` | slot | Loaded bytes by type and the file list each page loads up to ready (studio-demo with no item selected, with `?item=qing` and `?item=suhsin`), cold cache, against the `load` block in `projects/studio-demo/catalog/budgets.json`. A new file, a forbidden file or bytes over budget fail. `--write` updates the budget, `--timed` measures seconds (outside the gate) |
| `tests/studio-ui.mjs` `baseline` | slot | The interface as numbers: region boxes at four window sizes, a11y figures, mutation and layout counts per second while playing three moves. Writes `<build>/studio-ui.json` |
| `tests/studio-ui.mjs` `keys` | slot | `__studio` members against `tests/contracts/studio-api.json`, version 3.0.0; every button has `data-cmd`; M from three focus positions and no C key, no key conflicts (`__studio.commands.conflicts()`, and a planted pair is caught), the Tab cycle, Space; the project's controls (Giảm chớp, Bloom, Độ nét, the mixer's mute) as commands with the HUD out of the page, their undo and their link fields |
| `tests/studio-ui.mjs` `tokens` | slot | Interface tokens (`tests/lib/studio-ui-tokens.mjs`) |
| `tests/studio-ui.mjs` `shell` | slot | The dock frame at four sizes: regions do not overlap, they cover the window, viewport at least 560x360, no page scrolling; splitter, F6, Ctrl+\\, Alt+1..7, Esc; the first page does not request the VFX library; p95 frame time is recorded, not blocking |
| `tests/studio-ui.mjs` `dock` | slot | The **Hiệu năng** (Performance) and **Chuyển động** (Motion) tables have all columns, sticky headers, sorting with `aria-sort`; six **Dòng thời gian** (Timeline) lanes, each name readable beside its small key, Ctrl+→ through every mark; at 1366x768 the transport scrub is 300 px and 40% of the row or more, one shot select, speed, Lặp and Tại chỗ in one group, the typed frame field (U3.2); a click on the lanes' ruler seeks, a drag on a lane scrubs, ← and Shift+← step, no lane mark is a Tab stop, an idle clip shows no empty lane (U3.3); Compare images at full size |
| `tests/studio-ui.mjs` `fields` | slot | Inspector controls, ARIA roles of the tree, undo and redo |
| `tests/studio-ui.mjs` `state` | slot | Saving and reloading state, links, reference images, **Phòng tập**, Ctrl+K |
| `tests/studio-ui.mjs` `viewport` | slot | The canvas fills the viewport box at five sizes up to 3440x1440, resizes at most once per frame, compiles no shaders; two-column inspector from 2400 px |
| `tests/studio-ui.mjs` `workspaces` | slot | Seven workspaces in the right order, each showing only the parts in its contract; Alt+1..7, Ctrl+K, `?ws=library`, `?ws=vrm`; **Xưởng nhân vật** lists its characters and shows its strip and frame; nothing of the old VRM workshop is left (no `vrm.legacy`) |
| `tests/studio-ui.mjs` `a11y` | slot | axe-core (WCAG 2.2 AA) on 11 states: 0 serious or critical errors; no English labels from the old game left |
| `tests/studio-ui.mjs` `keyboard` | slot | The main tasks by keyboard only, 0 mouse events; with single-key shortcuts off, R does nothing but Ctrl+K still works; the key table in the [guide](../studio/guide.md) matches the command table |
| `tests/studio-ui.mjs` `tasks` | slot | U1.4 and U1.7 (`tests/lib/studio-ui-tasks.mjs`), at 1366x768 with the bottom panel closed: Đo tất cả on Tacet Construct is an `exclusive` task; while it runs Lấy mọi frame, Chuỗi frame, Quét tất cả, Đo clip này, the So sánh buttons and Đo tất cả are off in the command table, the buttons of Lấy mọi frame and Chuỗi frame are locked naming the job, and `qa.sequence` starts nothing; the top bar shows the task (`[data-ui="tasks-top"]`) only while the bottom panel is closed, and its **Dừng** ends the job and every lock. "Back to frame 30" holds the fight with the transport chip **Đang giữ khung 30** (`[data-ui="hold"]`); leaving Kỹ năng VFX, **Tiếp** in the chip and another item each end the hold. Writes `<build>/studio-ui-tasks.json` |
| `tests/studio-ui.mjs` `palette` | slot | U3.12 (`tests/lib/studio-ui-palette.mjs`), at 1366x768 on Tacet Construct: typing ranks the Ctrl+K rows in one **Khớp nhất** group ("do tat ca" gives Đo tất cả first, "dtc" finds it, locked rows last) and marks the matched letters; **Vừa dùng** hides while typing; the same words with a space move no row; a choice run with Enter comes back in **Vừa dùng** as `recent:camera.shot#portrait`, saved as `{ v: 2, rows }`; a recent whose item went is dropped, the old list by place is not read; with `localStorage.setItem` throwing the command still runs; Esc returns the focus. Writes `<build>/studio-ui-palette.json` |
| `tests/studio-ui.mjs` `errors` | slot | U1.1 and U1.3 (`tests/lib/studio-ui-errors.mjs`): the messages' live region is there before any message and stays the same element; durations by length; timers pause on hover and on focus; a plain message never pushes out one with an action; with the palette open an action can be pressed; axe with three messages: 0 serious or critical. A forced throw in a top-bar button's command, in a key's command, in an effect (the one beside it still runs) and in a restore part each shows an error message with **Chép chi tiết** (its copied text checked); a refused part is named; an unhandled rejection shows "Có lỗi". The forced errors are still uncaught page errors, and there are no others. Writes `<build>/studio-ui-errors.json` |
| `tests/studio-notes.mjs` | slot | U1.5, the **Ghi chú** tab on a temporary notes folder (`STUDIO_NOTES_DIR`): while it shows the list is read again (2 or more reads in 9 s), an unchanged answer writes 0 mutations; hidden, 0 reads; a note `tools/studio-note.mjs set` moves to fixed shows within 5 s with "Đã sửa, chờ bạn xem" and **Xem**, one moved to done is told, a change made while hidden shows at once on return. Keys only (0 mouse events): Tab reaches the first row (`notes.go`), ↓ ↑ step between rows and skip the actions, Enter goes back to the note's item, Enter on OK closes it on disk, the focus stays on its note through a redraw. Esc on a typed note asks (**Viết tiếp**, **Bỏ ghi chú**), an empty one closes. axe on the pane: 0 serious or critical. Offline: an old note's picture moves from localStorage to IndexedDB and shows, a new note's picture goes there too. Writes `<build>/studio-notes.json` |
| `tests/studio-vfx.mjs` | exclusive | Effect sources: one contract, one frame clock; the VFX rooms, the reference shelf, the **Hồ sơ** (Profile) tab on a sample profile, skill scripts run from the tab |
| `tests/studio-sfx.mjs` | slot | **Thư viện SFX** (SFX library): every slot, extra sound, Foley zone and cue has a row; measuring twice gives the same numbers; the chunk loads only when opened; when muted, **Nghe** (Listen) plays nothing; writes nothing, only GET |
| `tests/vfx-library.mjs` | slot | The **Thư viện VFX** (VFX library) card grid: 98 cards, one atlas image, no effect loaded before selection; search without diacritics; **Đặt vào cảnh** (Place in scene) follows the sword tip within 5 cm, the second round links no shaders. U1.2, on a page of its own: the grid's, **Hồ sơ**'s and the rooms' chunks and one card's file blocked once each show "Không mở được …" with **Thử lại**, and Thử lại opens them; two cards picked at once, the first one's file 1.5 s late, end on the second |
| `tests/vfx-prism.mjs` | slot | The mixing desk, three material samples, opening and closing every room in turn, a room whose mount throws leaving nothing behind (part `fail`), layout at 1024x768; image comparison by threshold, not by hash |
| `tests/studio-kit.mjs` | slot | The `apps/studio/ui/` component set: the kit page loads only when called, keyboard checks for each component, axe with no severe errors. Writes `<build>/studio-kit.json` |
| `tests/studio-workshops.mjs` `arena` | slot | Three test stages: lights and shader count do not change when switching stages, draw call counts of the empty stage and **Sân thủy mặc** (ink-wash stage) |
| `tests/studio-stagekit.mjs` | slot | The shared stage (`apps/studio/stagekit/`): stage tokens match the palette, every item stands on the same ground in **Sáng** and **Tối** (Light and Dark), no shader links when switching items, every VFX room draws the stage through `look` |
| `tests/studio-avatar-dev.mjs` | slot | Round A9: **Xưởng nhân vật** on the dev server with the project's real routes (`tools/vite-avatars.ts`) in a temporary AAA_HOME: `/app` names the engine in the repo, a character made through the route is listed and picked, a source PNG and **Đặc điểm cần giữ** save to its early data, Nhân vật brings the stage back; nothing of the old workshop is left (`vrm.legacy`, `__studio.vrm`, `__studio.charakuru`, `/__vrm/`); writes from another origin, cross-site, without `X-Studio` or with a foreign Host are refused; the engine's files are as before |
| `tests/studio-guard.mjs` | slot | The Vite server endpoint (`tools/vite-local-guard.ts`) refuses unknown Origin, Host, Sec-Fetch-Site and POST without preflight; the character routes (`/studio-api/v1/projects/<project>/avatars`) also refuse a write without `X-Studio` (POST, PUT, PATCH, DELETE) and an unknown project, and a forged form POST makes no character |
| `tests/studio-avatar-steps57.mjs` | slot | Round A6: **Xưởng nhân vật** steps 5 to 7 and **Đã xong** on the mock: the VRM on the stage walks; Tệp VRM; Rig's bones (Shift+B), joint sliders, rest pose and shake test; expressions at a strength, gaze and blink; remake, the agent's expressions request, the gaze range saved, undone and redone; walk paused (Shift+P), idle, pose, a VRMA added and a bad file refused; Hoàn tất; no geometry or texture left behind, one WebGL context, no DOM writes while the walk plays |
| `tests/studio-avatar-project.mjs` | slot | Round A8: a character finished in **Xưởng nhân vật** goes into the project, on the preview server with the project's routes (the default since A7; the test still passes `?avatars=http`, which changes nothing) and a temporary AAA_HOME: a sample character (real VRM from `packages/avatar/sample-vrm.mjs`) finished with **Hoàn tất** (version 1) and changed in **Đã xong** by the agent's free request through `agent-session.mjs` (version 2); in **Nhân vật** the item `avatar:<id>` is in the tree and Sổ nhân vật, version 2 on stage with **Phiên bản** Bản 2 pressed; in **Hoạt ảnh** the walk plays (clock and legs); a click on Bản 1 goes back: the index and the stage show version 1, version 2's geometries given back, the walk plays on it; a new page with `?item=avatar:<id>` opens on version 1; no page error |
| `tests/studio-avatar.mjs` | slot | **Xưởng nhân vật** on its in-browser mock API (`?avatars=mock`; the project's routes are the default since A7): the shell, the strip and its steps, one WebGL context in the window, no geometry or texture left behind going through the steps, create, duplicate, rename, delete and import, a request from the draft to locked, progress, stopped, done and failed, undo of its fields, remake, polling only while it shows and no DOM writes when idle |
| `tests/studio-avatar-step4.mjs` | slot | Step 4 **Tỉ lệ** of **Xưởng nhân vật** on the mock: a character the agent assembled opens with its parts, measurements and frames; the gizmo dragged with the mouse (arrow, ring, ball) and a click on the body; typed values, Về mặc định, Ctrl+Z and redo, each saved; the three-view settings and Shift+G, Shift+P; read-only on a step already passed; axe 0 serious; one WebGL context; no geometry or texture left after entering and leaving three times |
| `tests/studio-avatar-steps13.mjs` | slot | **Xưởng nhân vật** steps 1 to 3 on the mock API and its sample pictures and FBX meshes, no outside service: the drop zone and tips, three refused uploads and a PNG taken, zoom, the features in the images request; the sheet, pen, ring, arrow and pin drawn with the mouse, numbered notes, a note saved, Làm lại cả ảnh once, undo, erase, round navigation, the marked picture sent and removed, image-fix and models gated by the marks; the head and body read from FBX on the turntable with their counts, part, wireframe, turn, Dựng lại thân; read-only while reviewing; one WebGL context, no geometry or texture left behind, no DOM writes when idle, axe on each step |
| `tests/studio-avatar-requests.mjs` | slot | Round A7: the agent request in **Xưởng nhân vật** on the project's real routes (no mock) with a simulated agent: the **Nhờ agent** dialog (route, edited text, **Đặt lại**, the clipboard, waiting, closed and kept, **Chép lại**), begin locking the character, progress in Vietnamese in Tiến trình and the task, **Dừng việc** asked first, complete, a failure until **Đóng lỗi**, **Rút lại** from the dialog, the time limit (**Quá hạn**, **Đóng việc** and **Rút lại**), remake, the free request on Đã xong with the view's picture sent and listed by begin, error words (request_busy, the local API's code, a server that does not answer, a non-JSON 502, an unknown request, a wrong state) never a bare HTTP status, axe on the dialog and notices |
| `tests/studio-avatar-client.mjs` | slot | U4.9: the one client of the `/avatars` routes. Routed answers (the kit's, the local API's and the project registry's codes in both cases, an unknown code, a non-JSON 500, an English message with no code, no answer) each toast Vietnamese words and never a code, an HTTP status or English; on the mock, thrown plain errors (`HTTP 404`, a fetch `TypeError`, an English parse error) are worded too; the poll is single-flight under a slow server (one read at a time, `refresh()` calls coalesce and resolve after a fresh read), leaving the workspace aborts the read in flight and asks nothing more |
| `tests/studio-workshops.mjs` `character` | slot | **Sổ nhân vật** (Character sheet), rig mode, models from the machine |
| `tests/studio-character.mjs` | slot | The **Nhân vật** (Character) workspace: each item has a model, and triangles, bones and textures match the file; **Vật liệu** (Materials), LOD; labels do not wrap; opens `dummy.glb` from the machine, then removes it |
| `tests/studio-workshops.mjs` `inspect` | slot | Per-clip fps, single-frame step, foot locks, quick attach of rig-compatible clips and refusal of clips with missing bones |
| `tests/studio-workshops.mjs` `skill` | slot | Move layers, holding `uProgress`, seed, speed curve, saving and opening a preset file |
| `tests/studio-workshops.mjs` `qa` | exclusive | Hit-stop and shake, Perf HUD, estimated GPU memory, the P key, step capture, QA bundle; `/__studio/qa` refuses unknown sources |
| `tests/studio-sweep.mjs` `strict` | slot | The blocking sweep: every `__studio.ui.list()` target, floating layer, item, Ctrl+K command and option, startup of `/` and `?item=hiyuki`, the dev server. Fails on a page error, a console error, HTTP 400 or above, a command hanging over 25 s, a dialog, a file download or old-game text. Findings go in the [audit](../research/studio-audit.md) |

The `<build>/*.json` results and images sit next to the build and are not committed.

## Tests outside the gate

Run them by hand when you touch the related part, in the queue as above.

| Test | Use when |
|---|---|
| `tests/stress.mjs` | Frame time when wide-area moves overlap |
| `tests/vistas.mjs`, `tests/studio-casts.mjs` | Stage images and clips of each item, for checking by eye |
| `tests/studio-skills.mjs` | **Skill của tôi** (My skills); import the media first with `tools/studio/import-skills.mjs` |
| `tests/studio-vfx-catalog.mjs`, `tests/vfx-materials.mjs` | The VFX catalog and the 66 material samples, one by one |
| `tests/vfx-vendor-all.mjs` | All 98 reference effects in the reference room, when vendor files change |
| `tests/vfx-rooms-frozen.mjs` | One library room against the old lab at tag `vfx-library-frozen` |
| `tests/audio-clock.mjs`, `tests/audio-foley.mjs` | The clip scheduler and the PCM mixer, no audio device needed |
| `tests/hiyuki-r1.mjs`, `tests/hiyuki-twin.mjs`, `tests/hiyuki-combat.mjs`, `tests/hiyuki-contacts.mjs`, `tests/hiyuki-kohaku.mjs`, `tests/hiyuki-performance.mjs` | HIYUKI's moveset, contacts and acting |

## Reading frame times

- Run nothing else at the same time: no game in a visible browser, no second test, no build. A busy machine makes measurements fail at random. Measurement tests always run with `LOCK_EXCLUSIVE=1`.
- Before concluding that something got slower, run the old and new builds alternately, several times.
- Screenshots slow the page. Leave `SCREENSHOTS` and `SHOTS` empty when measuring.

## Probing tools

| Command | Tells you |
|---|---|
| `node tools/test/loadtime.mjs work/<name> [runs] [mbps]` | Cold load time over a throttled connection and the MB loaded |
| `node tools/test/probe-load.mjs work/<name>` | Failed requests and console errors during load |
| `node tools/test/probe-frame.mjs [devUrl]` | Shader links mid-fight (must be 0), texture uploads per frame |
| `node tools/test/profile.mjs [devUrl]` | CPU time per frame by file and function |
| `node tools/studio/golden.mjs work/<name> [--compare work/<old>]` | Golden images: every VFX move of every item at fixed steps, written to `work/<name>/golden/`. `--compare` reports the share of changed pixels per frame and exits 1 above 2% (or above twice the frame's noise when the old build has been compared with itself). Runs inside `tools/test/locked.sh`, outside the gate; use it before merging changes that touch the runtime |
| `node tools/studio/keys-doc.mjs work/<name> [--write]` | The key table from the command table against the table between the `keys:start` and `keys:end` markers in the [guide](../studio/guide.md); `--write` rewrites the table |
| `node projects/studio-demo/pipelines/runtime-inventory/main-inventory.mjs --at <commit> [--statements]` | The parts of the old src/main.ts at that commit and what they read and write of each other. The old inventory: git show f7107d9:docs/research/runtime-inventory.md |
| `node tools/probe.mjs`, `node tools/trace.mjs` | Frame time per action; a Chrome trace of one key press. Both read `dist/` |

## URL switches

`/` and `/studio` without `?project` open the project page (one studio-demo card, no game loaded). `?project=studio-demo` opens the project's Studio. `?qa` and `?teamQA` without a project also open studio-demo.

| Switch | Effect |
|---|---|
| `?project=studio-demo` | Opens the Studio with that project. Another project id reports not found on the project page |
| `?item=hiyuki` | Opens at that item (`hiyuki`, `ta-hoi-yen`, `tacet`, `w:xuyen-vu`, ...) and loads only the set the item needs (`projects/studio-demo/content/items.ts`). Tests wait for `await __studio.ready`; `__studio.choose(id)` loads an item outside the set right in the page, without navigating |
| `?ws=library` | Opens at that workspace (id, label or old name) |
| `?practice` | Opens straight into **Phòng tập**; the fight holds the keyboard and mouse |
| `?rate=0.2` | The fight runs slowly |
| `?qa` | Frame-step hook for the VFX skill's capture scripts: bare fight, free keys, old panels, no Studio code |
| `?teamQA` | Tạ Hồi Yến's fight in the **Phòng tập** as JSON on `canvas.dataset.team` (clip, time, damage, total, life, hp); Qingxiao's `window.__qingQA` went with her on 2026-12-21 |

The old switches story=0, story=1, intro, studio, kit=classic no longer have any effect; the page opens as if they were absent, so old scripts still run.
