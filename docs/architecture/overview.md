# AAA Studio architecture

The Studio is a Three.js application that runs in the browser, with a Node backend that writes SQLite on the machine. Local data and API: [local architecture](local.md). Naming conventions: [project organization](../decisions/organization.md). Files of the bundled project: [Studio Demo](../../projects/studio-demo/README.md).

## Folders and what each one owns

| Folder | Owns |
|---|---|
| `apps/studio` | The browser interface. `apps/studio/home.ts` is the home page, `apps/studio/boot.ts` starts a project, `apps/studio/studio.ts` assembles the shell. `ui/` holds reusable controls, `styles/` the tokens and shared CSS, `stagekit/` the background, floor, lighting and camera angles. Each workspace has its own folder: `characters/`, `vfx/`, `sfx/`, `avatar/` (Xưởng nhân vật). `arenas/` holds the arenas and the fight, `project/` holds the project session and browser storage |
| `apps/api` | The local backend: the SQLite Store in `apps/api/db.ts` with five migrations `001`–`005`, catalog, release, jobs, editor (the project's working document), the character index (`avatars.ts`), backup, the loopback HTTP server and the admin page (`index.html`, `app.js`, `style.css`). `apps/api/client.ts` is the shared Node HTTP client. `apps/api/demo.ts` and `apps/api/verify.ts` run the integration with Tu Tiên |
| `apps/api/avatar` | The avatar (Charakuru) engine's backend, brought in from kit 2.0.0: the character folder store `store/` (atomic save with SHA-256 stamp and conflict check, `.charakit` export and import), the requests `requests/` (the request store, the 9 kinds, remake, request text), and the route handlers `server-*.mjs`. `server.mjs` serves the API only, on loopback, with `CHARAKURU_DATA_DIR` for the data folder. `studio.mjs` mounts the handlers per project under `/studio-api/v1/projects/<project>/avatars`, with the store in `AAA_HOME/projects/<project>/avatars`, for the Vite plugin (`tools/vite-avatars.ts`) and `server.ts` ([local architecture](local.md#characters)). Where each file came from: `packages/avatar/PROVENANCE.json` |
| `apps/mcp` | Read-only MCP adapter over stdio |
| `apps/worker` | Worker that takes file-check jobs over HTTP |
| `apps/package.json` | The separate Node package for the three processes above (Node 24, `zod`, MCP SDK). How to run: [AAA Studio local](../operations/local.md) |
| `packages/runtime` | Shared fight state `packages/runtime/fightstate.ts`: the `S` object, timing constants, cooldowns |
| `packages/renderer` | Rendering and environment: `render.ts` (shadows, bloom, distortion, SMAA, ACES, adaptive resolution), `theme.ts`, `portrait.ts`, `freelook.ts`, `world.ts`, `sanctuary.ts`, `grove.ts`, `sky.ts`, `votives.ts`, `mapMaterials.ts`, `surfaces.ts` |
| `packages/animation` | `motion.ts`, `secondary.ts`, `sword-rig.ts` |
| `packages/audio` | `sound.ts`, the combat mixer `combatAudioEngine.ts`, Foley, recordings, DSP and the SFX synthesis worker. Workflow: [audio](../production/audio.md) |
| `packages/vfx` | `fx.ts`, `impact.ts`, `curl.ts`, `blade-style.ts`, the effect library `library/` and the sets `tsvk/`, `huyet-hoa/`, `thien-quang/`. Workflow: [effects](../production/vfx.md) |
| `packages/avatar` | The avatar engine's shared domain, used by the backend, the pipelines and the workshop: the project schema and validation (`project.mjs`, `schema.mjs`), the journey and step data (`journey.mjs`, `steps/`), production, review VRM, MToon, spring physics and expression authoring. `assets/` holds the engine's inputs: the donor body `packages/avatar/assets/donor/weighted-body.blend`, the expression poses and the sample walk `packages/avatar/assets/elyth-base-walk.vrma`. `PROVENANCE.json` maps every copied file to its kit path with both SHA-256 |
| `packages/core` | The glue between the fight and the page: `dom.ts`, `audio-ui.ts` (the `#mute` button, Audio Mix, **Giảm chớp** (reduce flashes)), `camera-rig.ts`, `hero-lights.ts`, `lights.ts`, `sceneLens.ts`, `view-size.ts` (the only module that reads the window size), `warm.ts` |
| `projects/studio-demo` | The only bundled project. `project.json` declares the id and entry page. `index.html` is the project's page. `catalog/assets.json` lists the prebuilt files in `public/` with SHA-256. `content/` is the content used at play time: `practice/` (Qingxiao, Tạ Hồi Yến, the fight, the boss), `vfx/`, `animation/`, `audio/`, `characters/`, `effects/` and `items.ts` |
| `integrations/tutien3d` | The motion contract `integrations/tutien3d/motion.json` for the Tu Tiên game. Used only when you connect it on purpose: [Tu Tiên](../../integrations/tutien3d/README.md) |
| `pipelines` | Production workflows that run outside the Studio: `blender/`, `audio/`, `voice/`, the `hiyuki-*` sets, `eclipse-three/`, `twin-casts/`. Each set has its own README |
| `pipelines/avatar` | The avatar engine's agent side: the CLIs a coding agent runs inside a character folder (`agent-session.mjs`, `register-images.mjs`, `expressions.mjs`, the `late/` steps), the Blender and Python scripts, and the scripts of the avatar skills (one folder per skill). `layout.mjs` names the repo folders the engine uses (scripts, skills, assets, agent docs), in place of the kit's own root |
| `tools` | Vite plugins (`tools/vite-*.ts`), Studio tools in `tools/studio` (manifest, load budgets, golden images), checkers in `tools/test` (docs, layout, deadcode, suite, GPU queue), `tools/audit`, `tools/blender` and the GLB scripts |
| `tests` | Node and Playwright tests. `tests/lib` holds shared helpers, `tests/contracts` and `tests/fixtures` hold reference data. How to run: [Studio testing](../development/testing.md) |

Besides the folders above: `public/assets` holds prebuilt models and data, served at the URL `/assets/...`. `vendor/` and `LICENSES/` keep third-party inputs and their credits. `.agents/skills` holds the agent workflows, among them the 8 avatar skills. `.agents/avatar` holds the agent instructions the avatar engine gives a coding agent (`AGENTS.md`, the character folder's `project-AGENTS.md`).

## Dependency direction

| Caller | May import | Must not import |
|---|---|---|
| `apps/studio` | `packages/*`, the content of the open project, `project.json` | `apps/api`, Node modules, `pipelines` |
| `projects/studio-demo/content` | `packages/*` | The Studio UI, other projects |
| `packages/*` | Other packages in `packages` | `apps`, `projects`, `pipelines`, `tools` |
| `apps/mcp`, `apps/worker` | `apps/api/client.ts`, that is, HTTP to the backend | SQLite, files in AAA_HOME |
| `apps/api` | Its own modules, `integrations/tutien3d/motion.json` | Vite, browser code |
| `pipelines` | Project content, `packages/*` | `apps/studio` |
| `packages/avatar` | npm packages (`three`, `@pixiv/three-vrm`) | Every repo folder outside it |
| `apps/api/avatar`, `pipelines/avatar` | `packages/avatar`, and each other: the routes start the agent CLIs, the CLIs write through the backend's store. `apps/api/avatar/studio.mjs` also uses the Store (`apps/api/db.ts`) and the character index (`apps/api/avatars.ts`) | `apps/studio`, the rest of `apps/api` |
| `tests`, `tools` | Every other folder | — |

The Studio does not import the backend. The browser only reads and writes project data through Vite's HTTP route `/__studio/...`.

There are no imports from `packages` into `apps`. The places that still point the wrong way, counted by relative imports:

- `packages` into the demo content: `packages/animation/sword-rig.ts` (3), `packages/audio/combatAudioEngine.ts` and the audio files (6), `packages/vfx/tsvk` (3), `packages/core/camera-rig.ts` (2, type imports only).
- Content into the Studio UI: 10 imports, for example `projects/studio-demo/content/characters/hiyuki-combat/panel.ts` uses `apps/studio/ui/dom.ts`.
- `apps/studio` into `.agents` (4, from `apps/studio/vfx/adapters/frame.ts`), into `tools/studio/budgets.json` (2) and `vendor/thumbs/thumbs.json` (1).
- Inside `packages`: `core` imports `renderer`, `animation`, `audio` and `runtime`, while `renderer` and `vfx` import back into `core`.

When you edit a file on this list, do not add new wrong-way imports. `tools/test/layout.mjs` does not check import direction yet. It checks that every relative import points to a real file, that nothing imports the old `src/` folder anymore, that no file name carries a version suffix, and that every `.md` file is listed in [the index](../README.md).

## Startup

### Home page and routing

1. `/` opens `index.html` and runs `apps/studio/home.ts`. The home page reads `projects/studio-demo/project.json` and shows one project row. The open button points to the project's `entry` with `?project=studio-demo` and keeps the link's other parameters. A `?project=` with a different id makes the page report that the project was not found. The manage button loads `apps/studio/project/panel.ts` as a separate chunk.
2. The `studio-route` plugin in `vite.config.ts` routes in both dev and preview. `/` or `/studio` with `?project=studio-demo` opens `projects/studio-demo/index.html`. `?qa` and `?teamQA` without a project also open this page. Every other address goes to the home page. Tests add `?project=studio-demo` through `tests/lib/demo-url.mjs`.
3. A build with `VITE_EDITOR_ONLY=1` leaves out the demo entirely: no `public/`, no project page, and the home page says "Máy này chưa có dự án" (this machine has no projects yet). A normal build has two entry pages (`home` and `index`) and copies the catalog's files from `public/` after checking their SHA-256.

### Opening a project

`projects/studio-demo/index.html` draws the loading screen frame before any script, then runs `apps/studio/boot.ts`. Each step below reports progress to `apps/studio/boot-screen.ts`. A startup error becomes an error screen.

1. `startSet()` in `projects/studio-demo/content/items.ts` picks the set to load from the address. `?item=` is the opening object. Suhsin loads only for `suhsin` and `colossus`. The fight loads for Tacet Construct, `?boss=fox`, `?qa`, `?teamQA` and `?practice`. Without `?item`, everything loads.
2. Preload models, build the HUD in code (it only enters the page with `?qa`), build the audio button, bake the sounds and create the renderer.
3. Create the two object slots, `fox` and `fight`, before the character cast, so the order of `scene.children` stays the same no matter when objects load.
4. Load the cast and Qingxiao, the Torii arena, the effect pools, Suhsin if the set includes Suhsin, and the collision set.
5. `stageFrame()` in `apps/studio/arenas/legacy-game-arena/fight/frame.ts` builds the frame: shared state, Qingxiao, camera, loop and `StudioHost`. If the set has the fight, the fight goes into its slot right away.
6. The warm-up compiles every material under the loading screen.
7. `?qa` stops at the bare fight for tests (`window.__qa`). Every other page runs the loop, then `apps/studio/arenas/legacy-game-arena/fight/studio-host.ts` loads `apps/studio/studio.ts` as a separate chunk. The loading screen stays until the Studio enters the page.
8. The Studio loads `apps/studio/project/session.ts` and restores the session: it reads the saved working document and applies audio levels and presets. `?model=` opens a saved model. If the address only has `?project`, the Studio restores the previous view.

### Fight chunk and late-loaded objects

The fight (`apps/studio/arenas/legacy-game-arena/fight/runtime.ts`: combat, moves, HUD, keys, parry ring, test hooks) and Suhsin (`projects/studio-demo/content/practice/foxboss.ts`) are two separate chunks, each in its own slot. When the page opens without the fight, the Studio loads the fight the first time it is needed, through `fightFirst()` in `apps/studio/studio.ts`: entering the **Phòng tập** (training room), playing a fighter's move or selecting the boss.

Every in-page load goes through the warm gate `warmObject` in `packages/core/warm.ts`: `compileAsync` into the game's target, `initTexture` for every texture, one real frame under a cover, then `gpuFence`. Only after that does the object count as loaded, so the first move links no shaders. The fight is never unloaded. Suhsin is unloaded when switching to an object that does not need her: the slot frees exactly the geometry, materials, textures and skeletons that the load created, then reports what remains (it must be 0).

The fight's keys and mouse only listen while the Phòng tập holds control (`apps/studio/arenas/mode.ts`). `apps/studio/arenas/legacy-game-arena/fight/input.ts` attaches the listeners when the Phòng tập takes control and removes them when it gives control back.

The fighter's group (`projects/studio-demo/content/practice/actors.ts`) owns ground travel and facing. Qingxiao uses her own rig (`projects/studio-demo/content/vfx/stringblade.ts`). Tạ Hồi Yến borrows the loaded preview VRM while the Phòng tập holds the controls and returns it on exit. The active rig supplies the blade and head anchors.

## Frame

`loop()` in `apps/studio/arenas/legacy-game-arena/fight/frame.ts` runs on `requestAnimationFrame` and calls `tick()`. Tests at `?qa` call `tick()` themselves with their own time step.

- **Fighter selection.** When the player takes control of Tạ Hồi Yến, the Phòng tập borrows her loaded preview rig, attaches it to the fighter group and drives movement, contact and hit reactions through the practice clock. On exit the rig returns to its stand and the previous Studio state is restored.
- **Two clocks.** Real time, clamped at 1/24 s, drives hitstop, slow motion, shake and camera recovery. Scaled time drives motion, moves and effects. Hitstop brings scaled time to 0, so the whole picture freezes at once. The world clock (opponents, arena) slows to 4% when Qingxiao's ultimate freezes time.
- **Order.** Input → fight state → movement → mixer → procedural layers (lean, look-at, foot IK, spring chains) → effects that read the blade → camera → render. Effects spawned by clip events wait until that frame's pose exists.
- **Input buffer.** A key pressed during a committed attack is held for `BUFFER` (0.18 s, in `packages/runtime/fightstate.ts`) and fires on the first valid frame. A parry needs a direct press.

**Camera.** With a target locked, the focus slides toward the target and the boom lengthens with distance, keeping the character in the left third. Wide-area attacks pull the camera back and briefly widen the lens. Shake is a spring along the attack direction, plus noise that keeps running during hitstop. `packages/renderer/freelook.ts` handles the Alt key.

**Opponents and arena.** Tacet Construct is the default opponent: an unskinned mesh that flies and recoils procedurally in `projects/studio-demo/content/practice/actors.ts` and gets up 2 s after being knocked down. Suhsin (`?boss=fox`) fights one phase in the Torii arena. `projects/studio-demo/content/practice/foxboss.ts` acts out the state that the fight owns: health, telegraphs and damage stay in the fight. Each of her attacks lands `STRIKE` seconds after the telegraph. The giant form only stands outside the arena for the `colossus` object. Sanctuary is the scenery around the play ring: `sanctuary.ts` builds the Blender set, `grove.ts` the leaves and grass, `sky.ts` the sky and weather. Reflections use a probe captured at load time, so puddles do not reflect the fighters.

## Project data

| Data | Where it is stored | Who writes it |
|---|---|---|
| Bundled content | `projects/studio-demo` and `public/assets` | Changed only through Git and pipelines. The Studio does not write it |
| Working document: notes, labels, cue levels, presets, views, uploaded GLB models | SQLite in AAA_HOME; each save is a private revision | `apps/api/editor.ts`, see below |
| Notes with images | `AAA_HOME/projects/studio-demo/annotations` | `tools/vite-studio-notes.ts` |
| Per-project browser data | localStorage and IndexedDB, keys with a project prefix | `apps/studio/project/storage.ts` |

**Saving the working document.** `apps/studio/project/session.ts` calls `/__studio/projects/studio-demo/editor`. The `tools/vite-project.ts` plugin takes this route in dev and preview, only from the Studio page, with the `X-Studio` header. The plugin calls `localEditor()` in `apps/api/editor.ts`: the function opens the Store directly, or calls the backend over HTTP with the owner key if `npm run local` holds the write lock. Each save names its base revision. A mismatched base returns 412. A repeated request id returns the revision already written. A reset first backs up the current document to `backups/`. Restore only accepts a revision that has a backup. Uploaded models are up to 22 MB and must not point to external URIs.

**Browser.** `projectKey(name)` returns the key `<dự án>:<tên>` (project:name) for all of a project's content: notes, tree, reference videos, presets, arenas, profiles, the command palette, the Phòng tập. `projectDatabase(name)` names the IndexedDB database for golden images the same way. App-wide options keep shared keys: layout, keys, perf HUD, mix and mute (`vesper_audio_mix_v1`), display, VRM language, the VFX room's stage tone. Old data without a prefix is copied to `studio-demo` once, and the old keys stay as they are. Each page opens exactly one project. Today `activeProject()` is always `studio-demo`.

## Performance rules

The target is 60–120 FPS, with no frame over 17 ms in the tests.

- **No compiling or uploading mid-fight.** Every material is compiled under the loading screen: `warmup()` in `packages/renderer/render.ts` compiles hidden objects too, and every character and effect module has `warm(on)`. A new effect needs such a function too. Check with `tools/test/probe-frame.mjs`: it must report 0 programs linked.
- **Use pools, do not allocate.** Effects are built once and reused.
- **Stalls usually come from the DOM HUD, not WebGL.** Chrome rasters the HUD on the GPU process. Animate only opacity or transform, keep the existing layers (`will-change`), write to the DOM only when a value changes, and fade `#hud` as one layer.
- **Lights live for the whole session**; only dim them, never add new ones: a new light recompiles every lit material.
- **Hidden objects** directly under the scene skip the matrix update, so hide whole groups.
