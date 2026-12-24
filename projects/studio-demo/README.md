# Studio demo

[Ownership boundaries and open work](../../docs/planning/studio-demo.md). This is the only project that ships with the Studio. Its content opens only after the project is chosen. The demo owns its characters, models, clips, arenas, moves, VFX, SFX, cues and sample data. No personal notes ship with it.

You can edit and save straight into studio-demo itself on your machine, without making a copy. The next time it opens, it uses the saved content. Changes stay in the local store and are not synced or published anywhere. Resetting to the original sample is a separate action with a confirmation and a backup.

## Tạ Hồi Yến

The [project entry](content/characters/ta-hoi-yen.ts) uses the private VRM saved in Studio Demo. Follow [model setup](../../docs/production/assets.md) once on each machine. The project supplies [Xuyên Vũ](content/weapons/xuyen-vu.ts), [seven clips](content/characters/ta-hoi-yen-motion.ts) and [practice combat](content/practice/fighters/ta-hoi-yen/fighter.ts). Open `?project=studio-demo&practice&item=ta-hoi-yen` for direct control or see the [guide](../../docs/studio/guide.md) for the character and animation views.

## Integration

[studio/index.ts](studio/index.ts) is the only registration entry. It exposes resources separately from the scene. [studio/characters.ts](studio/characters.ts) supplies the cast and practice definitions. The [arena](studio/arena) (fight loop, HUD, Studio host), [effect rooms](studio/effects), [sound browser](studio/audio) and [HIYUKI's tool panels](studio/hiyuki) use shared services from the host. Run scripts in [pipelines](pipelines) from the repository root. [Source declarations](catalog/sources.json) identify the public paths this package uses and the optional external model.

Dependencies point one way: `studio/` composes `runtime/` and `content/`, and neither of those imports `studio/`, not even for a type ([test](tests/boundary.mjs)).

- [runtime](runtime) is the game's own code: the [audio engine](runtime/audio) (playback, recordings, the synthesis worker), the [fight state](runtime/combat/fightstate.ts), the Torii [world](runtime/world) and the shared in-fight [effects](runtime/effects). It reads the project's data in `content/` (slot table, Foley index, synthesis recipes).
- Character code takes its controls from the integration. The HIYUKI combat kit and R1 receive the panels that [studio/hiyuki](studio/hiyuki) builds, loaded with them as one chunk. The Iai audition (`studio/hiyuki/audition.ts`) reaches the katana sound only through the `Audition` type. None of them run a Studio command.

## Project data

- [project.json](project.json) gives the metadata for the start screen. [index.html](index.html) starts the session when the project opens.
- [catalog/assets.json](catalog/assets.json) tracks the ID, type, location, size and SHA-256 of 59 files. 14 files are in public/assets, following the [production process](../../docs/production/assets.md). The build copies only the public files listed in the catalog. Large files are still built outside Git.
- [content](content) holds characters, animation, audio, practice, vfx, effects and the item tables. It includes 38 runtime modules and shaders split out of pipelines, together with their type declarations. The production tools import them from the project.
- [catalog/examples.json](catalog/examples.json) names what stands in this project for the names in the API's examples; the [pages of the API](../../docs/reference/http-api.md) print them.
- Edited data lives in AAA_HOME. Each save writes an internal record with the project ID, used to detect conflicts and to recover. Do not put a version number in a folder name. Removing a sample item changes only the catalog and does not break the moves that depend on it.
- Check with `node tools/studio/project-catalog.mjs`. Add --write only when all sources are present and the change has been confirmed. The [budgets](catalog/budgets.json) check the demo's load separately, and the [project test](../../tests/project.mjs) measures the page before a project is opened.
