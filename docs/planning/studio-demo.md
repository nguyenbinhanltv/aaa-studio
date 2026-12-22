# Empty Studio and the studio-demo sample project

The **Dự án** screen lists installed packages and projects created on this machine. A blank project opens the same Studio on a neutral stage, with the character workshop, model imports, statistics and a timeline. Studio Demo supplies its own playable scene. See the [guide](../studio/guide.md), [demo contents](../../projects/studio-demo/README.md), [state and backups](../architecture/local.md) and [acceptance](../operations/verification.md).

## Ownership boundary

Rules in force when adding or moving content:

| Belongs to the Studio | Belongs to the project (studio-demo) |
|---|---|
| Project screen, seven workspaces, timeline, inspector, commands, undo and checks | Item list, character names, weapon tree, clips, sockets, markers, rule for choosing the first item |
| GLB, VRM, animation and material loaders, renderer, camera, neutral stage, memory management | HIYUKI, Tạ Hồi Yến, the stand-in fighter, dummies, props, environments, sample stages and their own lighting |
| Effect emitters, parameter tools, library viewer, image checker | Sample moves, specific VFX recipes, own shaders, textures, meshes, presets, room catalog, previews |
| Mixer, DSP, playback clock, measuring tools, decoding, volume control | Foley and its index, cues, per-move sound builders, recordings, voice lines, sound-to-motion link table |
| **Phòng tập** (practice room) interface, shared input, reusable simulation | Combat rules, team setup, opponent AI, hit tables, balance and the demo's own feedback |
| SQLite, object store, permissions, history, approvals, backups | Content records, dependencies, source permissions and the demo's editing data |

- **Split by behavior, not by file.** An emitter that takes time and parameters belongs to the Studio; a character's sword chain, with its colors, timing and meshes, belongs to the project. Keep shared technical modules in `packages/`. Until a second project uses it, do not put character configuration into the SDK.
- **Data and rights keep their current owner.** Outside download sources, the 98 reference effects, the 66 material samples, the Charakuru kit, skills, API keys and other game data do not belong to the demo. The demo only references the parts it is allowed to. Do not ship user notes or the `work/` folder.
- **Tu Tiên** is an optional integration: not preinstalled, no card shown, loaded only when the user chooses to connect it or when the integration test runs in its own test store ([contract](../../integrations/tutien3d/README.md)).
- **Stable IDs** such as `character-xiao`; do not use paths as keys, and do not tag v2, final or latest.

## Boundary audit after PR #10

At `2a5f175` the TypeScript scan found 61 Studio-to-project references across 20 files, eight packages-to-project references across five files and ten project-to-UI references across five files. The previous scan at `c45007a` found 75, 15 and ten. The new check also follows HTML, including the project's script tag, bringing the starting total to 80. The catalog contains 59 installed sources (45 inside the project and 14 under public), down from 89. Removed cast members must stay removed.

With demo modules blocked in Vite, the old standalone build emitted HTML and CSS with no JS. Home, shell, boot, the resource panel, session and mixer failed as individual entries. Stagekit built alone but inherited the environment at runtime. The new character workshop already passed a project ID to its HTTP client and stored versions per project, but the browser always supplied the demo ID. The same assumption affected notes, editor revisions, QA and backups. These paths, DOM controls, worker startup and lighting need checks beyond the import graph.

## Implementation and checks

| Stage | Result | Verification |
|---|---|---|
| 1. Registration | `packages/project-api` defines a small base contract and optional capabilities (characters, practice, effects, audio, environment; [Project API](../architecture/overview.md#project-api)); a project with none opens the shared shell on the Studio's neutral stage. `tools/project-packages.ts` discovers trusted manifests and generates lazy imports. | `tools/test/project-boundary.mjs` checks imports in both directions, including type imports, workers, HTML and asset paths. The 80 original references are gone. |
| 2. Sessions | The browser chooses one project per page. SQLite migration 007 records the local directory. A separate owner key handles each project. The local writer can also create a new project. | `tests/project-storage.mjs`, `tests/project-lifecycle.mjs` and `apps/api/tests/editor.test.ts` cover isolated edits, retries, reset, recovery and migration from a 006 snapshot. |
| 3. Empty projects | A project made in the Studio runs without a game, in the one shell on the neutral stage (`editor.html`, [startup](../architecture/overview.md#home-page-and-routing)). | `tests/studio-one-shell.mjs`; `tests/independent.mjs` creates two projects, imports a GLB, seeks, saves, returns home, opens the workshop, checks annotations and reloads the first project. It runs both with the sample installed and without it. |
| 4. Practice | `projects/studio-demo/studio/characters.ts` registers the pinned VRM, its props (Xuyên Vũ on the normalized right hand while a take plays, the fitting copy on the raw right hand at rest), clips, opponents and the fighter factory; `projects/studio-demo/studio/arena/fight/studio-host.ts` owns entering, leaving and the hit-stop probe (`practice.enter`, `leave`, `probe`) and builds the fighter on the character the Studio lends. The Studio only enters and leaves, hands over keys, mouse and camera, and shows what the project reports. | `tests/practice.mjs` checks the three contacts and input with `AAA_HOI_YEN_VRM` set to the approved local file. `tests/attachments.mjs` checks props in Node: none, either hand, two weapons, raw bones, a rig with no humanoid and her sword's rest and play cycle. |
| 5. Content | The package supplies the arena, combat state, controls, HUD, effects, room catalog, sound engine and cues. Its own code is in three layers: `runtime/` (sound engine, fight state, Torii world, shared in-fight effects), `content/` (characters, moves, practice rules, data) and `studio/` (registration, the fight's Studio host, panels and commands). `studio/` composes the other two, and they never import it. Studio hosts shared interfaces and the neutral stage. | The demo gate exercises practice, all seven workspaces, the sound browser, effects, workshop and stage switching. `projects/studio-demo/tests/boundary.mjs` fails on any reference from `runtime/` or `content/` into `studio/`, type-only included, and runs the HIYUKI combat take table in Node with no DOM. |
| 6. Assets | `projects/studio-demo/catalog` declares the sources, their hashes, private scope and load budgets. Project production scripts live in `projects/studio-demo/pipelines`. | The catalog checks 59 sources. Vite copies only authorized public paths and rejects mismatched hashes. The editor-only build copies none. |

## Remaining limits

The 14 public sources keep the existing URLs and physical paths under the standing rule for changes to `public/`. Large models remain external. Annotations and their screenshots stay in the selected project's private folder. Full editable workshop folders still need their own backup. A project closes by navigation, which releases the page. Process-wide GPU memory remains outside the browser checks. The asset library's thumbnails, dependency editing and rights UI remain on the [roadmap](../roadmap.md).

## Required test suite

Eight tests (cold start, standalone editor build, open the demo, edit and save locally, save failure and recovery, close and quick switch, isolation, upgrade and rollback) and the automatic test for each part are in the table [P6 test suite](../operations/verification.md). Every test uses a temporary AAA_HOME, headless Chrome with audio muted, and blocks requests leaving the machine. Add new parts to that table when doing the open items above.
