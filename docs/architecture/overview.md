# AAA Studio architecture

The Studio is a Three.js application that runs in the browser, with a Node backend that writes SQLite on the machine. Local data and API: [local architecture](local.md). Naming conventions: [project organization](../decisions/organization.md). What a project package owns, and what the Studio owns: [the boundary](../planning/studio-demo.md).

## Folders and what each one owns

| Folder | Owns |
|---|---|
| `apps/studio` | Browser interface, project launcher, standalone editor, project host and workspaces |
| `apps/api` | The local backend: the Store (its two ports in `apps/api/db.ts`, SQLite and folders in `apps/api/local.ts`; for the server PostgreSQL in `apps/api/postgres.ts` and S3 in `apps/api/bucket.ts`, with the characters in `apps/api/avatar/store/rows.mjs` and the notes in `apps/api/notes-rows.ts`, not in use yet) with seven migrations `001`–`007`, catalog, release, jobs, editor (the project's working document), the character index (`avatars.ts`), backup, the loopback HTTP server and the admin page (`index.html`, `app.js`, `style.css`). `apps/api/client.ts` is the shared Node HTTP client. |
| `apps/api/avatar` | The avatar (Charakuru) engine's backend, brought in from kit 2.0.0: the character folder store `store/` (atomic save with SHA-256 stamp and conflict check, `.charakit` export and import), the requests `requests/` (the request store, the 9 kinds, remake, request text), and the route handlers `server-*.mjs`. `server.mjs` serves the API only, on loopback, with `CHARAKURU_DATA_DIR` for the data folder. `studio.mjs` mounts the handlers per project under `/studio-api/v1/projects/<project>/avatars`, with the store in `AAA_HOME/projects/<project>/avatars`, for the Vite plugin (`tools/vite-avatars.ts`) and `server.ts` ([local architecture](local.md#characters)). Where each file came from: `packages/avatar/PROVENANCE.json` |
| `apps/host` | The Studio on a server: `apps/host/server.ts` runs the public front page or the Studio with its store behind a login proxy, `apps/host/files.ts` serves a build. `tools/host-image.mjs`, `Dockerfile` and `k8s/` bring it to the cluster, by [a release](../operations/hosted.md#a-new-version) in the private repository of Studio Demo. See [the deployment plan](../planning/deploy.md) |
| `apps/landing` | The site's front page, built alone (`VITE_FRONT_ONLY=1`): its words in `apps/landing/page.html`, its story in `apps/landing/scene`, drawn live with Three.js and without a picture file; see [its plan](../planning/landing.md) |
| `apps/mcp` | The MCP server: what an agent sees of a project, reading only. See [MCP](local.md#mcp) |
| `apps/worker` | Worker that takes file-check jobs over HTTP |
| `apps/package.json` | The separate Node package for the three processes above (Node 24.14–26.x, `zod`, MCP SDK; `pg` and `aws4fetch` for the server's store). How to run: [AAA Studio local](../operations/local.md) |
| `packages/project-api` | Project registration, services, scene, audio and effect types shared by the editor and integrations |
| `packages/renderer` | Shared WebGL renderer: composer, bloom, the refraction field and screen waves, a neutral screen pass a project may replace (`ScreenPass`), the quality preset and bloom switch (`look`), free camera |
| `packages/animation` | `motion.ts`, and the Motion library: motions written as text, solved on the body they play on, with the rules they are judged by. See [base motions](#base-motions) |
| `packages/audio` | DSP, decoding and shared audio processing. See [the files and tools for sound](../production/assets.md) |
| `packages/vfx` | Curl noise and the reusable effect library. See [effects](../production/vfx.md). |
| `packages/avatar` | The avatar engine's shared domain, used by the backend, the pipelines and the workshop: the project schema and validation (`project.mjs`, `schema.mjs`), the journey and step data (`journey.mjs`, `steps/`), production, review VRM, MToon, spring physics and expression authoring. `assets/` holds the engine's inputs: the donor body `packages/avatar/assets/donor/weighted-body.blend`, the expression poses and the sample walk `packages/avatar/assets/elyth-base-walk.vrma`. `PROVENANCE.json` maps every copied file to its kit path with both SHA-256 |
| `packages/core` | Lighting, scene lens and the viewport size provider |
| `projects/<id>` | One installed package each: its `studio/` integration, content, catalog, public files and production scripts |
| `pipelines` | Shared external tools for avatar processing, Blender and voice services |
| `pipelines/avatar` | The avatar engine's agent side: the CLIs a coding agent runs inside a character folder (`agent-session.mjs`, `register-images.mjs`, `expressions.mjs`, the `late/` steps), the Blender and Python scripts, and the scripts of the avatar skills (one folder per skill). `layout.mjs` names the repo folders the engine uses (scripts, skills, assets, agent docs), in place of the kit's own root |
| `tools` | Vite plugins (`tools/vite-*.ts`), Studio tools in `tools/studio` (manifest, load budgets, golden images), checkers in `tools/test` (docs, layout, deadcode, suite, GPU queue), `tools/audit` and the GLB scripts |
| `tests` | Node and Playwright tests. `tests/lib` holds shared helpers, `tests/contracts` and `tests/fixtures` hold reference data. How to run: [Studio testing](../development/testing.md) |

`projects/` is what is installed on this computer, each package from a repository of its own; Git leaves the folder out, and a clone has none. A package's prebuilt models and data are served at the URL `/assets/...`, from its `projects/<id>/public/assets` (`sourceFile` in `apps/api/registry.ts`). `vendor/` and `LICENSES/` keep third-party inputs and their credits. `.agents/skills` holds the agent workflows, among them the 8 avatar skills. `.agents/avatar` holds the agent instructions the avatar engine gives a coding agent (`AGENTS.md`, the character folder's `project-AGENTS.md`).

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

The Studio owns the page: `apps/studio/boot.ts` makes the viewport's `canvas#field` and `apps/studio/boot-screen.ts` builds the loading frame, so a package page needs none of the Studio's HTML, and a package without a page gets one from the registry. Then the package's `start(services)` builds its scene. Each step it names with `boot.step` shows on the loading screen. A startup error becomes an error screen, whose links keep the project (`apps/studio/project/links.ts`).

1. The package loads what its first page shows and leaves the rest for later. One with a fight can open the pages of its items without it.
2. It makes the renderer (`packages/renderer`), then its cast, arena, effect pools and collision set in the order they are drawn. What loads later has its slot from the start, so the order stays.
3. The warm-up compiles every material under the loading screen.
4. It hands its stage and contributions to `services.mount()`, which loads `apps/studio/studio.ts` as a separate chunk. The loading screen stays until the Studio enters the page. A test page of the package calls `services.standalone()` instead and gets no shell.
5. `__studio.ready` waits for the opening avatar, URL state and saved workspace to settle. A preset written after that promise resolves survives initialization. The load budget counts the avatar's animation downloads through this point.

### A package's fight and what loads late

A fight can be a separate chunk. When the page opens without it, the Studio loads it the first time it is needed, through `fightFirst()` in `apps/studio/mount/loading.ts`: entering the **Phòng tập** (training room), playing a fighter's move or selecting the opponent.

What loads into an open page counts as loaded only when it can be drawn without a stall: compiled into the target it is drawn to (`compileAsync`), its textures uploaded, one real frame drawn under a cover, and the GPU done with it. So the first move links no shaders.

The fight's keys and mouse listen only while the Phòng tập holds control (`apps/studio/arenas/mode.ts`): the package attaches its listeners when it gets control and removes them when it gives it back. Whether the page has its own keys is another question, asked of `apps/studio/arenas/hands.ts`: a moveset can have them as well, on the stage of any workspace. The fight declares its own few keys. Every other key and mouse button is looked up in the action map of the fighter on stage (`FighterData.actions`: each action's `keys`) and reaches its module by the action's name, as a press (`press(action)`) and while held (`FighterInput.held(action)`). An action may name an ability of the fight itself instead (`fight: "…"`).

Every fighter is one `PracticeFighter` (`packages/project-api/practice.ts`), and the fight, its HUD and the hit-stop check read the fighter on stage only through it. A fighter is its data file (`FighterData`: health, the dummy's distance, how long a blow holds it, its action map, its move table, speeds, and how the Phòng tập offers it; an action or a move names its sound by key of the project's sound registry) and its module. A fighter made from a VRM on stage borrows it while the Phòng tập holds the controls and returns it on exit: the Studio's stand lends it (`lend()` in `apps/studio/vrm-stand.ts`, a `LentRig`), and the package parents it under its own fighter root.

## Project API

`packages/project-api` is the whole contract between an installed project and the Studio. It is split into a small base that every project uses and optional capabilities; a project supplies only what it has, and the Studio shows a workspace, a tab or a command only when the part it needs is there.

**Base** (`index.ts`, `scene.ts`):

- `Project`: the registry's metadata (`id`, `name`, `entry`, `ownPage`, `capabilities`, `qa`), safe to read before anything starts.
- `Integration`: `resources()` (assets, cue names, pins) and `start(services)`.
- `StudioServices`: `project`, `canvas` (made by the Studio), `boot` (`step`, `handOver`; `done` is kept for old integrations and does nothing), `commands`, `button`, `pinnedModel`, `lacks` (a file the signed-in account of a hosted Studio does not have, so that the project leaves its item out; on a person's own computer never true), and the two ways to end `start()`: `mount(stage)` hands the Studio a stage of the project's own, `standalone()` keeps the page the project's (a test page). If `start()` returns having called neither, the Studio opens its neutral stage (`apps/studio/project/neutral.ts`: the shared renderer, a lit empty scene, no capability).
- `ProjectStage`: `scene`, `canvas`, `lights` (`packages/core/lights.ts`), `view(frame, each)` (the Studio's camera and clocks, once a frame), `rate()`, and optional `zooms` (its camera also takes `zoom`, `near` and `far` of the frame's lens and gives its own planes back when they are left out, as `apps/studio/project/neutral.ts` does; without it the view without perspective stays off there), `suspend`, `resume`, `dispose`. It also carries the contributions below.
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

A control acts on the package's own HUD and renderer, and the Studio never reads the package's page for it. A package's palette and its screen pass (grade, flashes, impact frames) are its own too: the shared renderer takes the pass as `renderer({ canvas, screen })`, and the neutral stage draws without one.

`practice` and `audio` must also be declared in `project.json` `capabilities`; a contribution that is not declared is dropped at mount with a warning. **Xưởng nhân vật** needs `avatar` declared. Which workspaces show is decided in `apps/studio/project/capabilities.ts`; a hidden workspace keeps its `Alt+<n>` number, and its command says why it is off.

**Session.** `apps/studio/project/lifecycle.ts` holds the one project a page opened: registered → active (`start()` runs) → mounted (the shell is in) → suspended (back-forward cache, `stage.suspend()`) → disposed (page leaves: every cleanup the session took, then `stage.dispose()`). The shell (`apps/studio/studio.ts` `mount(session)`) and the modules it builds read the contributions from the session and receive them as parameters; there is no global scene registry. `mount()` puts the parts together: each part is a factory in `apps/studio/mount/` (the items and their stands in `cast.ts`, the camera subject and the floor in `staging.ts`, the playback kinds in `playback.ts`, in-page loading in `loading.ts`, the state in `statehost.ts`, and so on) that names what it needs of the others as arguments, keeps its own state and returns what others use. `apps/studio/project/host.ts` gives the shell quiet stand-ins when `practice` is missing, so the shell keeps one code path. Once the project is open the session also owns its view (what counts as unsaved) and the channel other windows announce their saves on ([two windows](local.md#two-windows)).

**Links.** Every address the Studio writes (the address bar, a copied link, a refused item, the error screen) goes through `projectLink()` in `apps/studio/project/links.ts`: it always names the project. The address bar and `link()` (`apps/studio/state.ts`) keep, besides a link's own keys, only the parameters in `KEPT` (`project`, `qa`, `teamQA`, `rate`, `avatars`, `iai`, `equip`); the one-time flags `manage`, `model` and `practice` are read as the page opens and then dropped. A link leaves out only fixed defaults, never what one browser remembers (the stage mode per workspace: `fixedArena()`).

## Frame

Whoever owns the stage runs its loop: the package, or `apps/studio/project/neutral.ts` for a project without a scene of its own. The Studio gives it two functions through `view(frame, each)`, and the loop calls both once a frame: `each` for the Studio's clocks, `frame` for the Studio's camera. A null `frame` gives the camera back to the package, as in the Phòng tập. How a fight orders its frame, its clocks, its camera and its input is the package's own.

- **Studio render hooks.** Inside render, what the Studio does each time a scene is drawn goes through one registry per scene, `apps/studio/renderhooks.ts` (U4.1). A module registers under an id declared in its `ORDER`, and the hooks run in that order whatever order the modules were built in. Before the draw come the phases `pose` (Soi clip's attached clip), `afterPose` (the frame's renderer and camera noted, held blendshapes, uniforms and the gaze, the pose sampled) and `overlay` (layers hidden for this draw, placed effects following their anchors). After the draw come `close` (hidden layers shown again, the arena's draw count ended), `overlay` (Tỉ lệ's front and side views drawn into the frame) and `measure` (Hiệu năng, Số đo and Kiểm thử read the frame). `quiet()` silences them for warm-up draws. The registry leaves with the project session. No other module assigns a scene's `onBeforeRender` or `onAfterRender`; `tests/studio-render-hooks.mjs` fails if one does. A mesh's own hook is still allowed where the test lists it.
- **The VFX player's hosts.** `studioVfx` (`apps/studio/vfx/player.ts`) knows the Studio through two hosts of at most 10 members each (U4.3). `PlayerHost` is the stage an effect is put on, the item with its moves and clips, the fixed-step replay and the bar. `RoomHost` (`apps/studio/vfx/labhost.ts`) is what the test rooms need: the viewport cell, the project's rooms, the game's rate, the cost meter and the messages. The panes of the Thư viện VFX page come apart from both, with `library()`. A group inside a host is one concern and has the type of the module that uses it (`PlaceHost`, `GameHost`, `ClipHost`, the player's slice of the replay). `tests/studio-vfx-hosts.mjs` fails when a host outgrows this.

## Base motions

The motions of the Motion library ([its plan](../planning/motion-library.md)) on the characters a project made or saved. `packages/animation/shelf` holds them as texts (`base.ts`, `poses.ts`, and `sword.ts` with its set), and the package solves a text on a body and judges the clip that comes out. The stage's part of it is `apps/studio/motions`, a chunk that loads with the first character that has them:

- **`onbody.ts`** reads the body once, at rest, and gives a stand its rows. Their names, lengths and planted feet are known from the text. A motion is solved in the call that first plays it (`play()` returns with the pose on stage) and kept until the file goes. Then the rules of the gate read it on the character itself, a few frames at a time while the page is idle; a mixer of its own poses the body and puts it back before the next picture. The list of entries is asked for anew each time, so entries may come and go.
- **`seat.ts`** makes the seat of a motion that sits, as high as the solver says. It hangs on the stand beside the model and is marked as ground (`userData.floor`), so parts, clay and materials pass it over (`isGround` in `apps/studio/characters/model.ts`). The springs of hair and clothes lie on it.
- **`eyes.ts`** makes the blink and the looks as tracks of the clip, from the frame alone. **`words.ts`** says what a rule found.

- **`given.ts`** holds what the user changed: a file of the project's shelf given to an item, the place of a row, the way to stand, the arms' number. It is the part `motion.given` of the document, kept in the browser as the user goes (`apps/studio/project/laid.ts`, which writes all of a change or, in a full store, nothing). A base motion with nothing said of it has no entry. **`shelf.ts`** reads the project's motion files, their names once and the bytes of one when a character needs it.
- **`sword.ts`** hangs the grey sword on the bone of the hand while a motion with one plays, and finds out whether the character has a weapon of its own there. The chain of a set is a clip that says what it is put together from (`Clip.parts` in `packages/project-api/scene.ts`); `apps/studio/project/starts.ts` says for the effects, the sounds and the timeline at which frames of it something laid on a cut begins.
- **`trying.ts`** is the motion that is only tried, with the clip before it. Nothing can be laid on it: the try ends where an effect or a sound is chosen. **`chooser.ts`** is the window, and `apps/studio/mount/motions.ts` joins them: the bar over the picture, the card in **Clip inspector**, the menu of a row and the commands. While something is tried, `apps/studio/mount/statehost.ts` gives links and the saved view the clip before.
- **`take/`** is **Take control**, a chunk of its own that `apps/studio/mount/take.ts` loads with the button: `keys.ts` hears keyboard and mouse, `drive.ts` plays the set on the stand, `post.ts` is the post, `bar.ts` the row under the picture, `index.ts` joins them and puts everything back. **`last.ts`** keeps what was pressed as the last run of each item, on the page alone; it is a row like the others, whose clip is made between pictures (`steps.ts`).
- **`passing.ts`** in `apps/studio/motions` reads a clip off whoever stands on the stage, posed frame by frame (`apps/studio/posed.ts`), and writes it as a file of our own (`packages/animation/file.ts`). So it does not matter whether tracks, a rig's program or a project's own stand plays it. **`held.ts`** has the files that are only on this page and are called `new:<n>` until **Keep** puts them on the shelf. **`give.ts`** holds the two commands, and **`takers.ts`** is the window. **`opening.ts`** reads files of this computer: `packages/animation/open.ts` tells by the bytes whether one is a VRM animation, a glTF or an FBX and gives its clips free of their skeleton, which lie in `held.ts` too, on a shelf of their own, until another file is opened. A `.vrma` is kept as it came, anything else as a file of our own. The curves of an FBX are read by `packages/animation/fbx.ts` and not by three.js, which pairs the keys of the three angles of a joint by their number and not by their time. **`asking.ts`** asks for author, source and licence at **Keep**. What a project alone knows of a clip it says in `Clip` (`packages/project-api/scene.ts`): `blade` for how the weapon is held and when it is drawn, `stays` for a clip that is never given on.

`apps/studio/vrm-stand.ts` plays them. A file comes in by itself after the character: its row shows when it plays, or says why it does not, and a character waits only for the file it opens in. Before a VRMA is read, `packages/avatar/preview-gltf.mjs` refuses one that points outside itself; the server refuses it at the upload. `apps/studio/mount/cast.ts` gives the list to the stands of `avatar:` and `model:` items only; a VRM that a package brings has its own rows and nothing else. The entry with `as: "stand"` is the clip such a character opens in, and by itself it is no unsaved view (`apps/studio/project/place.ts`). These stands also have a plane under the springs of the hair and the clothes (`layFloor` in `packages/animation/springs.ts`), which goes with the stand and not with the body.

## Project data

| Data | Where it is stored | Who writes it |
|---|---|---|
| A package's content | `projects/<id>` and its public files | Changed only through Git and pipelines. The Studio does not write it |
| Working document: notes, labels, cue levels, presets, views, uploaded GLB models | SQLite in AAA_HOME; each save is a private revision | `apps/api/editor.ts`, see below |
| Notes with images | `AAA_HOME/projects/<id>/annotations` | `apps/api/notes.ts` |
| Per-project browser data | localStorage and IndexedDB, keys with a project prefix | `apps/studio/project/storage.ts` |

**Saving the working document.** `apps/studio/project/session.ts` calls `/__studio/projects/<id>/editor`. The `tools/vite-project.ts` plugin takes this route in dev and preview, from the Studio page or a program on this computer, never from another site, and only with the header `X-Studio: 1`. The plugin calls `localEditor()` in `apps/api/editor.ts`: the function opens the Store directly, or calls the backend over HTTP with the owner key if `npm run local` holds the write lock. Each save names its base revision. A mismatched base returns 412. A repeated request id returns the revision already written. A reset first backs up the current document to `backups/`. Restore takes any revision that is still kept, and makes a new one of it. A model's file goes first, as it is, to `/__studio/projects/<id>/models` (`apps/api/uploads.ts`), and the save names it by its SHA-256; it is up to 90 MB and must not point to external URIs.

**Browser.** `projectKey(name)` returns the key `<dự án>:<tên>` (project:name) for all of a project's content: notes, tree, reference videos, presets, arenas, profiles, the command palette, the Phòng tập. `projectDatabase(name)` names the IndexedDB databases for golden images and for the kept versions of clips the same way. App-wide options keep shared keys: layout, keys, perf HUD, mix and mute (`vesper_audio_mix_v1`), display, VRM language, the VFX room's stage tone. Old data without a prefix is copied once to the package marked `legacy`, and the old keys stay as they are. Each page opens exactly one project. `activeProject()` returns the ID selected at launch.

## Performance rules

The target is 60–120 FPS, with no frame over 17 ms in the tests.

- **No compiling or uploading mid-fight.** Every material is compiled under the loading screen: `warmup()` in `packages/renderer/render.ts` compiles hidden objects too, and every character and effect module has `warm(on)`. A new effect needs such a function too. Check with `tools/test/probe-frame.mjs`: it must report 0 programs linked.
- **Use pools, do not allocate.** Effects are built once and reused.
- **Stalls usually come from the DOM HUD, not WebGL.** Chrome rasters the HUD on the GPU process. Animate only opacity or transform, keep the existing layers (`will-change`), write to the DOM only when a value changes, and fade `#hud` as one layer.
- **A covered stage is not drawn.** `render()` leaves before it draws while something lies over the whole picture and nobody needs it (`packages/renderer/covered.ts`; `apps/studio/mount/cover.ts` says when). A project's own loop changes nothing for it. Code that waits for a drawn frame or reads the canvas holds `needPicture()` for as long as it does, or it would wait for ever.
- **Lights live for the whole session**; only dim them, never add new ones: a new light recompiles every lit material.
- **Hidden objects** directly under the scene skip the matrix update, so hide whole groups.
