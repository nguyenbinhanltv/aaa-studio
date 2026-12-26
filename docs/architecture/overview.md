# AAA Studio architecture

The Studio is a Three.js application that runs in the browser, with a Node backend that writes SQLite on the machine. Local data and API: [local architecture](local.md). Naming conventions: [project organization](../decisions/organization.md). Files of the bundled project: [Studio Demo](../../projects/studio-demo/README.md).

## Folders and what each one owns

| Folder | Owns |
|---|---|
| `apps/studio` | Browser interface, project launcher, standalone editor, project host and workspaces |
| `apps/api` | The local backend: the Store (its two ports in `apps/api/db.ts`, SQLite and folders in `apps/api/local.ts`; for the server PostgreSQL in `apps/api/postgres.ts` and S3 in `apps/api/bucket.ts`, with the characters in `apps/api/avatar/store/rows.mjs` and the notes in `apps/api/notes-rows.ts`, not in use yet) with seven migrations `001`–`007`, catalog, release, jobs, editor (the project's working document), the character index (`avatars.ts`), backup, the loopback HTTP server and the admin page (`index.html`, `app.js`, `style.css`). `apps/api/client.ts` is the shared Node HTTP client. |
| `apps/api/avatar` | The avatar (Charakuru) engine's backend, brought in from kit 2.0.0: the character folder store `store/` (atomic save with SHA-256 stamp and conflict check, `.charakit` export and import), the requests `requests/` (the request store, the 9 kinds, remake, request text), and the route handlers `server-*.mjs`. `server.mjs` serves the API only, on loopback, with `CHARAKURU_DATA_DIR` for the data folder. `studio.mjs` mounts the handlers per project under `/studio-api/v1/projects/<project>/avatars`, with the store in `AAA_HOME/projects/<project>/avatars`, for the Vite plugin (`tools/vite-avatars.ts`) and `server.ts` ([local architecture](local.md#characters)). Where each file came from: `packages/avatar/PROVENANCE.json` |
| `apps/host` | The Studio on a server: `apps/host/server.ts` runs the public front page or the Studio with its store behind a login proxy, `apps/host/files.ts` serves a build. `tools/host-image.mjs`, `Dockerfile`, `k8s/` and `.github/workflows/studio.yml` bring it to the cluster. See [the deployment plan](../planning/deploy.md) |
| `apps/landing` | The site's front page, built alone (`VITE_FRONT_ONLY=1`): its words in `apps/landing/page.html`, its story in `apps/landing/scene`, drawn live with Three.js and without a picture file; see [its plan](../planning/landing.md) |
| `apps/mcp` | The MCP server: what an agent sees of a project, reading only. See [MCP](local.md#mcp) |
| `apps/worker` | Worker that takes file-check jobs over HTTP |
| `apps/package.json` | The separate Node package for the three processes above (Node 24, `zod`, MCP SDK; `pg` and `aws4fetch` for the server's store). How to run: [AAA Studio local](../operations/local.md) |
| `packages/project-api` | Project registration, services, scene, audio and effect types shared by the editor and integrations |
| `packages/renderer` | Shared WebGL renderer: composer, bloom, the refraction field and screen waves, a neutral screen pass a project may replace (`ScreenPass`), the quality preset and bloom switch (`look`), free camera |
| `packages/animation` | `motion.ts` |
| `packages/audio` | DSP, decoding and shared audio processing. See [audio](../production/audio.md). |
| `packages/vfx` | Curl noise and the reusable effect library. See [effects](../production/vfx.md). |
| `packages/avatar` | The avatar engine's shared domain, used by the backend, the pipelines and the workshop: the project schema and validation (`project.mjs`, `schema.mjs`), the journey and step data (`journey.mjs`, `steps/`), production, review VRM, MToon, spring physics and expression authoring. `assets/` holds the engine's inputs: the donor body `packages/avatar/assets/donor/weighted-body.blend`, the expression poses and the sample walk `packages/avatar/assets/elyth-base-walk.vrma`. `PROVENANCE.json` maps every copied file to its kit path with both SHA-256 |
| `packages/core` | Lighting, scene lens and the viewport size provider |
| `projects/studio-demo` | The bundled sample and its `studio/` integration, content, catalog and production scripts |
| `pipelines` | Shared external tools for avatar processing, Blender and voice services |
| `pipelines/avatar` | The avatar engine's agent side: the CLIs a coding agent runs inside a character folder (`agent-session.mjs`, `register-images.mjs`, `expressions.mjs`, the `late/` steps), the Blender and Python scripts, and the scripts of the avatar skills (one folder per skill). `layout.mjs` names the repo folders the engine uses (scripts, skills, assets, agent docs), in place of the kit's own root |
| `tools` | Vite plugins (`tools/vite-*.ts`), Studio tools in `tools/studio` (manifest, load budgets, golden images), checkers in `tools/test` (docs, layout, deadcode, suite, GPU queue), `tools/audit` and the GLB scripts |
| `tests` | Node and Playwright tests. `tests/lib` holds shared helpers, `tests/contracts` and `tests/fixtures` hold reference data. How to run: [Studio testing](../development/testing.md) |

Besides the folders above: `public/assets` holds prebuilt models and data, served at the URL `/assets/...`. `vendor/` and `LICENSES/` keep third-party inputs and their credits. `.agents/skills` holds the agent workflows, among them the 8 avatar skills. `.agents/avatar` holds the agent instructions the avatar engine gives a coding agent (`AGENTS.md`, the character folder's `project-AGENTS.md`).

## Dependency direction

| Caller | May import | Must not import |
|---|---|---|
| `apps/studio` | `packages/*`, a generated registry | `projects/*`, `apps/api`, Node modules, `pipelines` |
| `projects/<id>/studio` and `content` | `packages/*` | The Studio UI, other projects |
| `packages/*` | Other packages in `packages` | `apps`, `projects`, `pipelines`, `tools` |
| `apps/mcp`, `apps/worker` | `apps/api/client.ts`, that is, HTTP to the backend | SQLite, files in AAA_HOME |
| `apps/api` | Its own modules and trusted server connectors | Vite, browser code |
| `apps/host` | The Vite plugins of `tools` whose routes it mounts, bundled into one file; `apps/api` at run time through them | Vite itself, browser code |
| `pipelines` | Project content, `packages/*` | `apps/studio` |
| `packages/avatar` | npm packages (`three`, `@pixiv/three-vrm`) | Every repo folder outside it |
| `apps/api/avatar`, `pipelines/avatar` | `packages/avatar`, and each other: the routes start the agent CLIs, the CLIs write through the backend's store. `apps/api/avatar/studio.mjs` also uses the Store (`apps/api/db.ts`) and the character index (`apps/api/avatars.ts`) | `apps/studio`, the rest of `apps/api` |
| `tests`, `tools` | Every other folder | — |

The Studio does not import the backend. The browser only reads and writes project data through Vite's HTTP route `/__studio/...`.

`tools/test/project-boundary.mjs` checks imports between packages, Studio and projects. `tools/test/layout.mjs` checks file names and link targets. Shared reference material includes the VFX skill's sample and validators, the approved thumbnail atlas and the shared model limits. The browser receives a build-time list of trusted entries. It cannot register a path from a query string or a local data folder.

## Startup

### Home page and routing

1. The launcher reads installed metadata and calls `GET /__studio/projects` for local entries. Creating a project assigns a random local ID. Opening another project navigates to its entry page.
2. Vite discovers `projects/<id>/project.json` and registers the package's `studio/index.ts`. Only the selected package loads. `apps/studio/boot.ts` makes the canvas and the loading frame, then runs the project session (see [Project API](#project-api)). Legacy QA links resolve to the one package marked `legacy`.
   One rule says which page an address opens, `tools/project-route.ts`, for Vite's servers and the hosted one.
3. `VITE_EDITOR_ONLY=1` disables package registration and public copying. The same two HTML pages and JS bundles run when the projects directory is absent.
4. A project made in the Studio (`local-<uuid>`) opens at `editor.html`, a page that holds nothing but `apps/studio/boot.ts`: the same boot, session and shell as an installed project (U4.8). `/?project=<id>` and `/studio?project=<id>` lead there. `localProject()` in `apps/studio/project/installed.ts` finds it in the local store and says what the Studio lends it: `avatar`. It has no integration, so `start()` is skipped and the shell mounts on the neutral stage. What it shows comes from its data: the saved models and the characters finished in **Xưởng nhân vật** as items, the effects placed on them, its notes and its working document. The rail has **Nhân vật**, **Xưởng nhân vật**, **Hoạt ảnh** and **Thư viện VFX**. The library's code, its catalogue and the effects load when that workspace opens, or when an effect is placed on the item on stage; the import map that lets an effect share the page's three is on `editor.html` as on a package's page (`tools/vite-vfx-vendor.ts`). Somebody who only looks at the project gets the library for the placed effects alone: its workspace stays closed (`apps/studio/project/capabilities.ts`). `editor.html?project=<installed id>` leads to that package's own page.

### Opening a project

The Studio owns the page: `apps/studio/boot.ts` makes the viewport's `canvas#field` and `apps/studio/boot-screen.ts` builds the loading frame, so a package page needs none of the Studio's HTML (`projects/studio-demo/index.html` brings only its frame-rate readout and `#mute`; a package without a page gets one from the registry). Studio Demo's entry then runs `projects/studio-demo/studio/scene.ts`. Each step below reports progress to the loading screen. A startup error becomes an error screen, whose links keep the project (`apps/studio/project/links.ts`).

1. `startSet()` in `projects/studio-demo/content/items.ts` defers the fight on the default page and on the individual character pages. Tacet, practice and QA use the fight immediately.
2. Preload models, build the HUD in code (it only enters the page with `?qa`), build the audio button, bake the sounds and create the renderer.
3. Create the fight slot before the character cast, preserving the draw order when the fight loads on demand.
4. Load the cast, the Torii arena, the effect pools and the collision set.
5. `stageFrame()` in `projects/studio-demo/studio/arena/fight/frame.ts` builds the frame: shared state, the stand-in fighter (`projects/studio-demo/content/practice/stand-in.ts`), camera, loop and `StudioHost`. Tạ Hồi Yến's fighter takes its place in the **Phòng tập** when she is on stage. If the set has the fight, the fight goes into its slot right away.
6. The warm-up compiles every material under the loading screen.
7. `?qa` stops at the bare fight for tests (`window.__qa`) and calls `services.standalone()`: no shell. Every other page runs the loop, then `projects/studio-demo/studio/arena/fight/studio-host.ts` hands its stage and contributions to `services.mount()`, which loads `apps/studio/studio.ts` as a separate chunk. The loading screen stays until the Studio enters the page.
8. `__studio.ready` waits for the opening avatar, URL state and saved workspace to settle. A preset written after that promise resolves survives initialization. The load budget counts the avatar's animation downloads through this point.

### Fight chunk and late-loaded objects

The fight (`projects/studio-demo/studio/arena/fight/runtime.ts`: combat, moves, HUD, keys, parry ring, test hooks) is a separate chunk in its own slot. When the page opens without the fight, the Studio loads the fight the first time it is needed, through `fightFirst()` in `apps/studio/mount/loading.ts`: entering the **Phòng tập** (training room), playing a fighter's move or selecting the construct.

Every in-page load goes through the warm gate `warmObject` in `projects/studio-demo/studio/arena/warm.ts`: `compileAsync` into the game's target, `initTexture` for every texture, one real frame under a cover, then `gpuFence`. Only after that does the object count as loaded, so the first move links no shaders. The fight is never unloaded. (Suhsin's slot, the one that unloaded and reported what remained, went with her on 2026-12-21.)

The fight's keys and mouse only listen while the Phòng tập holds control (`apps/studio/arenas/mode.ts`). `projects/studio-demo/studio/arena/fight/input.ts` attaches the listeners when the Phòng tập takes control and removes them when it gives control back. The fight knows only its own keys (`FIGHT_KEYS` in `fight/flags.ts`: walking, the lock-on, T, X, M, Esc, Alt). Every other key and mouse button is looked up in the action map of the fighter on stage (`FighterData.actions`: each action's `keys`) and reaches its module by the action's name, as a press (`press(action)`) and while held (`FighterInput.held(action)`). An action may name an ability of the fight itself instead (`fight: "echo"`, the stand-in's Q).

The fighter's group (`projects/studio-demo/content/practice/actors.ts`) owns ground travel and facing. Every fighter is one `PracticeFighter` (`packages/project-api/practice.ts`), and the fight, its HUD, `window.__qa` and the hit-stop check read the fighter on stage only through it. A fighter is its data file (`FighterData`: health, the dummy's distance, how long a blow holds it, its action map, its move table, speeds, and how the Phòng tập offers it; an action or a move names its sound by key of the project's sound registry) and its module: Studio Demo finds each folder of `projects/studio-demo/content/practice/fighters/` (`data.ts` and `fighter.ts`) and lists nothing by hand. The stand-in fighter (`projects/studio-demo/content/practice/stand-in.ts`, its numbers in `stand-in.data.ts`) fights for every item but Tạ Hồi Yến. Tacet Construct's life, stagger gauge, strike and hurt volume are written once, in `projects/studio-demo/content/practice/tacet.data.ts`. Tạ Hồi Yến borrows the loaded preview VRM while the Phòng tập holds the controls and returns it on exit: the Studio's stand lends it (`lend()` in `apps/studio/vrm-stand.ts`, a `LentRig`), and the project's fighter builder parents it under its own fighter root (`projects/studio-demo/studio/arena/fight/studio-host.ts`). The active rig supplies the blade and head anchors.

## Project API

`packages/project-api` is the whole contract between an installed project and the Studio. It is split into a small base that every project uses and optional capabilities; a project supplies only what it has, and the Studio shows a workspace, a tab or a command only when the part it needs is there.

**Base** (`index.ts`, `scene.ts`):

- `Project`: the registry's metadata (`id`, `name`, `entry`, `ownPage`, `capabilities`, `qa`), safe to read before anything starts.
- `Integration`: `resources()` (assets, cue names, pins) and `start(services)`.
- `StudioServices`: `project`, `canvas` (made by the Studio), `boot` (`step`, `handOver`; `done` is kept for old integrations and does nothing), `commands`, `button`, `pinnedModel`, `lacks` (a file the signed-in account of a hosted Studio does not have, so that the project leaves its item out; on a person's own computer never true), and the two ways to end `start()`: `mount(stage)` hands the Studio a stage of the project's own, `standalone()` keeps the page the project's (a test page). If `start()` returns having called neither, the Studio opens its neutral stage (`apps/studio/project/neutral.ts`: the shared renderer, a lit empty scene, no capability).
- `ProjectStage`: `scene`, `canvas`, `lights` (`packages/core/lights.ts`), `view(frame, each)` (the Studio's camera and clocks, once a frame), `rate()`, and optional `suspend`, `resume`, `dispose`. It also carries the contributions below.
- `Clip`, `SceneItem`, `CameraFrame`.

**Capabilities**, each optional on `ProjectStage`:

| Capability | Module | What it gives | What the Studio shows with it |
|---|---|---|---|
| `characters` | `characters.ts` | tree rows, the book, equipment and their models, VRM characters (`VrmCharacter`, `Rig`, `MotionPlayer`), their props (`Attachment`: none, either hand, a weapon in each, or any named node of a rig with no humanoid; `MotionPlayer.held` while a take plays, `Rig.fitted` at rest), a showcase stand | the rows and stands; without it one row for the stage |
| `practice` | `practice.ts` | `PracticeHost` (fighter, target, clips, stance, tuning), the fight slot, fighters (built from a `LentRig`; every fighter, the stand-in included, is a `PracticeFighter` with its `FighterData`: the action map with its keys, the move table, their sounds), opponents and the default one, the fight's own keys (`keys`: shown in the guide and on the fight's bar), a boss (`PracticeBoss`: its attack clock as clips), the rules of entering and leaving (`enter`, `leave`), the hit-stop check's move (`probe`), the input capture and HUD switches | **Phòng tập**, fighters' and bosses' clips, `practice.*` commands |
| `effects` | `effects.ts` | moves per item (`Fx`, whose steps may only `play(clip)`), rooms and casts, move layers (`MoveLayer`: objects, named objects or pool shapes, uniforms, or the camera shake) and the shader the Kỹ năng tab tunes (`ShaderTune`: its fields and held uniform), items whose takes the take list shows, skill videos | **Kỹ năng VFX** (with moves; its layer and shader sections only from what is declared), **Thư viện VFX** (in every project; rooms and casts add to it) |
| `audio` | `audio.ts` | `sounds()`: the sound library: `SOURCES`, `catalogue()` (a `Sound` may be a `sample` others mix in, a `cue` on a clip with its frame, and carry its `gain`), `usesOf`, `samplesOf`, `render(sound, take)` and `output` (the project's own mixer: mute, unlock, `play(buffer, gain)`) | **Thư viện SFX** |
| `environment` | `environment.ts` | arenas, the environment's objects, their names in notes | the arena row; without it the shared stage only |
| `controls` | `controls.ts` | the project's settings and buttons as typed controls (`action`, `toggle`, `choice`, `range`), each with a place (`scene`, `practice`, `audio`), an element id, a command id and title, an optional undo name and link field (`bloom`, `q`); `watch()` says when values change | elements the Studio builds in the Cảnh layer, the Phòng tập's "Trận đấu" row and the Âm thanh layer, and their commands (`apps/studio/controls.ts`); without it none of these and the link fields keep their defaults |

Studio Demo's controls (`projects/studio-demo/studio/arena/hud/controls.ts`) are Bloom, Độ nét and Giảm chớp (`scene.bloom`, `scene.quality`, `scene.reduceFlash`), Đặt lại trận đấu (`fight.reset`; whether the boss attacks is the opponent picked in the Phòng tập), the two volumes and the mixer's mute (`audio.mixMute`); they act on its own HUD and renderer, and the Studio never reads the project's page for them. The fight's palette (`runtime/effects/theme.ts`) and its screen pass (grade, flashes and impact frames, `runtime/effects/screen.ts`) are the project's too: the shared renderer takes the pass as `renderer({ canvas, screen })`, and the neutral stage draws without one.

`practice` and `audio` must also be declared in `project.json` `capabilities`; a contribution that is not declared is dropped at mount with a warning. **Xưởng nhân vật** needs `avatar` declared. Which workspaces show is decided in `apps/studio/project/capabilities.ts`; a hidden workspace keeps its `Alt+<n>` number, and its command says why it is off.

**Session.** `apps/studio/project/lifecycle.ts` holds the one project a page opened: registered → active (`start()` runs) → mounted (the shell is in) → suspended (back-forward cache, `stage.suspend()`) → disposed (page leaves: every cleanup the session took, then `stage.dispose()`). The shell (`apps/studio/studio.ts` `mount(session)`) and the modules it builds read the contributions from the session and receive them as parameters; there is no global scene registry. `mount()` puts the parts together: each part is a factory in `apps/studio/mount/` (the items and their stands in `cast.ts`, the camera subject and the floor in `staging.ts`, the playback kinds in `playback.ts`, in-page loading in `loading.ts`, the state in `statehost.ts`, and so on) that names what it needs of the others as arguments, keeps its own state and returns what others use. `apps/studio/project/host.ts` gives the shell quiet stand-ins when `practice` is missing, so the shell keeps one code path. Once the project is open the session also owns its view (what counts as unsaved) and the channel other windows announce their saves on ([two windows](local.md#two-windows)).

**Links.** Every address the Studio writes (the address bar, a copied link, a refused item, the error screen) goes through `projectLink()` in `apps/studio/project/links.ts`: it always names the project. The address bar and `link()` (`apps/studio/state.ts`) keep, besides a link's own keys, only the parameters in `KEPT` (`project`, `qa`, `teamQA`, `rate`, `avatars`, `iai`, `equip`); the one-time flags `manage`, `model` and `practice` are read as the page opens and then dropped. A link leaves out only fixed defaults, never what one browser remembers (the stage mode per workspace: `fixedArena()`).

## Frame

`loop()` in `projects/studio-demo/studio/arena/fight/frame.ts` runs on `requestAnimationFrame` and calls `tick()`. Tests at `?qa` call `tick()` themselves with their own time step.

- **Fighter selection.** When the player takes control of Tạ Hồi Yến, the Phòng tập borrows her loaded preview rig, attaches it to the fighter group and drives movement, contact and hit reactions through the practice clock. On exit the rig returns to its stand and the previous Studio state is restored.
- **Two clocks.** Real time, clamped at 1/24 s, drives hitstop, slow motion, shake and camera recovery. Scaled time drives motion, moves and effects. Hitstop brings scaled time to 0, so the whole picture freezes at once. The world clock (opponents, arena) slows to 4% when a fighter's move freezes time (none does since Qingxiao's ultimate left).
- **Order.** Input → fight state → movement → mixer → procedural layers (lean, look-at, foot IK, spring chains) → effects that read the blade → camera → render. Effects spawned by clip events wait until that frame's pose exists.
- **Studio render hooks.** Inside render, what the Studio does each time a scene is drawn goes through one registry per scene, `apps/studio/renderhooks.ts` (U4.1). A module registers under an id declared in its `ORDER`, and the hooks run in that order whatever order the modules were built in. Before the draw come the phases `pose` (Soi clip's attached clip), `afterPose` (the frame's renderer and camera noted, held blendshapes, uniforms and the gaze, the pose sampled) and `overlay` (layers hidden for this draw, placed effects following their anchors). After the draw come `close` (hidden layers shown again, the arena's draw count ended), `overlay` (Tỉ lệ's front and side views drawn into the frame) and `measure` (Hiệu năng, Số đo and Kiểm thử read the frame). `quiet()` silences them for warm-up draws. The registry leaves with the project session. No other module assigns a scene's `onBeforeRender` or `onAfterRender`; `tests/studio-render-hooks.mjs` fails if one does. A mesh's own hook is still allowed where the test lists it.
- **The VFX player's hosts.** `studioVfx` (`apps/studio/vfx/player.ts`) knows the Studio through two hosts of at most 10 members each (U4.3). `PlayerHost` is the stage an effect is put on, the item with its moves and clips, the fixed-step replay and the bar. `RoomHost` (`apps/studio/vfx/labhost.ts`) is what the test rooms need: the viewport cell, the project's rooms, the game's rate, the cost meter and the messages. The panes of the Thư viện VFX page come apart from both, with `library()`. A group inside a host is one concern and has the type of the module that uses it (`PlaceHost`, `GameHost`, `ClipHost`, the player's slice of the replay). `tests/studio-vfx-hosts.mjs` fails when a host outgrows this.
- **Input buffer.** A key pressed during a committed attack is held for `BUFFER` (0.18 s, in `projects/studio-demo/runtime/combat/fightstate.ts`) and fires on the first valid frame. A parry needs a direct press.

**Camera.** With a target locked, the focus slides toward the target and the boom lengthens with distance, keeping the character in the left third. Wide-area attacks pull the camera back and briefly widen the lens. Shake is a spring along the attack direction, plus noise that keeps running during hitstop. `packages/renderer/freelook.ts` handles the Alt key.

**Opponents and arena.** Tacet Construct is the default opponent: an unskinned mesh that flies and recoils procedurally in `projects/studio-demo/content/practice/actors.ts` and gets up 2 s after being knocked down. It is the only opponent since Suhsin left on 2026-12-21. Sanctuary is the scenery around the play ring, in `projects/studio-demo/runtime/world/`: `sanctuary.ts` builds the Blender set, `grove.ts` the leaves and grass, `sky.ts` the sky and weather. Reflections use a probe captured at load time, so puddles do not reflect the fighters.

## Project data

| Data | Where it is stored | Who writes it |
|---|---|---|
| Bundled content | `projects/studio-demo` and `public/assets` | Changed only through Git and pipelines. The Studio does not write it |
| Working document: notes, labels, cue levels, presets, views, uploaded GLB models | SQLite in AAA_HOME; each save is a private revision | `apps/api/editor.ts`, see below |
| Notes with images | `AAA_HOME/projects/<id>/annotations` | `apps/api/notes.ts` |
| Per-project browser data | localStorage and IndexedDB, keys with a project prefix | `apps/studio/project/storage.ts` |

**Saving the working document.** `apps/studio/project/session.ts` calls `/__studio/projects/<id>/editor`. The `tools/vite-project.ts` plugin takes this route in dev and preview, from the Studio page or a program on this computer, never from another site, and only with the header `X-Studio: 1`. The plugin calls `localEditor()` in `apps/api/editor.ts`: the function opens the Store directly, or calls the backend over HTTP with the owner key if `npm run local` holds the write lock. Each save names its base revision. A mismatched base returns 412. A repeated request id returns the revision already written. A reset first backs up the current document to `backups/`. Restore only accepts a revision that has a backup. A model's file goes first, as it is, to `/__studio/projects/<id>/models` (`apps/api/uploads.ts`), and the save names it by its SHA-256; it is up to 90 MB and must not point to external URIs.

**Browser.** `projectKey(name)` returns the key `<dự án>:<tên>` (project:name) for all of a project's content: notes, tree, reference videos, presets, arenas, profiles, the command palette, the Phòng tập. `projectDatabase(name)` names the IndexedDB databases for golden images and for the kept versions of clips the same way. App-wide options keep shared keys: layout, keys, perf HUD, mix and mute (`vesper_audio_mix_v1`), display, VRM language, the VFX room's stage tone. Old data without a prefix is copied to `studio-demo` once, and the old keys stay as they are. Each page opens exactly one project. `activeProject()` returns the ID selected at launch.

## Performance rules

The target is 60–120 FPS, with no frame over 17 ms in the tests.

- **No compiling or uploading mid-fight.** Every material is compiled under the loading screen: `warmup()` in `packages/renderer/render.ts` compiles hidden objects too, and every character and effect module has `warm(on)`. A new effect needs such a function too. Check with `tools/test/probe-frame.mjs`: it must report 0 programs linked.
- **Use pools, do not allocate.** Effects are built once and reused.
- **Stalls usually come from the DOM HUD, not WebGL.** Chrome rasters the HUD on the GPU process. Animate only opacity or transform, keep the existing layers (`will-change`), write to the DOM only when a value changes, and fade `#hud` as one layer.
- **Lights live for the whole session**; only dim them, never add new ones: a new light recompiles every lit material.
- **Hidden objects** directly under the scene skip the matrix update, so hide whole groups.
