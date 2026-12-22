# Data and ownership

| Kind | Primary source | Rule |
|---|---|---|
| Code, configuration, docs and contracts | Git | Edit in place. Use Git to look up old versions |
| Distributed files | `public/assets` | Change only on a release decision; keep the GLB limits and licenses. Models of 5 MB or more are not in Git (`.gitignore`); rebuild them from their pipeline as the [asset catalog](../production/assets.md) says. Each file belongs to the project whose sources manifest declares it ([public sources](#public-sources)) |
| Production sources | `D:\METAGRIT\AAAStudio-Data\production`, outside the repo | Preserve raw sources, motion and recovery points. Do not collect files by extension |
| Project list | `projects/<id>/project.json` (installed), `editor_projects` in AAA_HOME (local), `AAA_PROJECTS` (the owner's allow list) | One registry decides for every server and tool ([projects](../architecture/local.md#projects)). A folder copied into `projects/` or AAA_HOME grants nothing by itself; AAA_HOME never supplies code |
| Studio store | AAA_HOME | DB, objects and releases per project. See [backup and restore](local.md) |
| Working document | The workspace file of the `studio-editor` asset in AAA_HOME, one private revision per save | Format 1 fields (`note`, `removed`, `labels`, `cues`, `presets`, `shaders`, `prism`, `view`, `models`, in that order), then `extensions` only when a tool's part needs it: `{ "<id>": { "version": n, "data": … } }`. A document with no other part is byte for byte format 1, so older builds open it; one with `extensions` opens only in builds that know parts. Parts of tools that are not installed are kept untouched. Never edit the file by hand: each save is a new revision and resets keep copies in `backups/` ([document extensions](../architecture/local.md#document-extensions)) |
| Frame notes | `AAA_HOME/projects/<id>/annotations` | Per project (`studio-demo` for the demo). Data in notes.json, images in shots; notes.md is regenerated from the data. The local backup includes both notes and images. `node tools/studio-note.mjs` reads the project in `AAA_PROJECT` (the legacy package when unset, said on stderr) |
| Tool output per project | `work/<id>/` | Written by the Studio's servers and tools only under the project's id: `work/<id>/qa/` (Studio QA files), `work/<id>/vfx-ref/` (VFX dossiers of a non-legacy project; the legacy one keeps `work/vfx-ref/`), `work/<id>/asset-manifest.json` (`tools/studio/manifest.mjs`), `work/<id>/capture/` (`tools/capture.mjs`). Golden frames: `work/<build>/golden/` for the legacy package, `work/<build>/<id>/golden/` for another |
| Project browser data | The page's localStorage and IndexedDB | Notes, trees, presets and reference images are keyed per project (`<id>:<tên>`, `studio-demo:<tên>` for the demo) through `apps/studio/project/storage.ts`; golden baselines are the IndexedDB database `<id>:studio-baselines`, which `tools/studio/golden.mjs` reads for the project it was given. App-wide options (layout, keys, audio mix and mute, display) keep shared keys |
| Old notes | `notes/studio` | Owner not assigned: see [old notes](#old-notes). Kept as they are in the main checkout. Do not move, import or delete them |
| Running work | `work` | Test cells, trial builds, logs, measurements, pipeline data. Worktrees link `work` to the main checkout. Delete only classified output: `node tools/work-prune.mjs <folder>` lists first; add `--apply` to actually delete. `--builds` takes whole old builds. See the [cleanup record](../planning/work-cleanup.md) |
| Third-party tools | `vendor` and `LICENSES` | Keep bytes, names and licenses unchanged. Do not merge them into released assets |
| Optional connectors | `integrations/<id>` (code and contract, in Git); its pilot's test stores in `pilot/run-*` next to AAA_HOME | See [connectors](#connectors) |

## Public sources

A project owns its sources manifest, `projects/<id>/catalog/sources.json`, and its catalog, `projects/<id>/catalog/assets.json`. The Studio and the shared tools read them; they name no file of a project themselves.

| Key of sources.json | What it says |
|---|---|
| `public` | The files under `public/assets/` the project ships. The build copies only these, and only when the catalog's size and SHA-256 match |
| `optional` | Those of them that are outside Git (5 MB or more) and may be missing on a fresh clone |
| `urls` | The URLs the build serves for them, pinned: `/assets/...` for `public/assets/...`. Old links keep working because a file cannot be renamed or removed without editing its pin |
| `local` | URL folders the dev server answers from the repository's own `assets/` (local media outside Git and every build), e.g. `/assets/studio-skills/` |
| `rights` | For each public file: `origin`, `license` (`project-made`, `third-party`, `user-private` or `unrecorded`), and `record` (the file in the repository that holds the terms, required for `third-party` and `user-private`) or `pipeline` (the script that makes it) |
| `pages` | The pages the load budget measures (`tools/studio/load-budget.mjs`) |

`node tools/studio/project-catalog.mjs --project <id>` checks all of it and never writes: each file's size and hash against the catalog, every public file with rights and a pin, every pin still backed by a declared file, and every `/assets/...` string in the project's `studio/`, `runtime/` and `content/` code served by a pin or a local folder. `npm run check:layout` runs it for each installed project (`tools/test/projects.mjs`); `node tests/e-sources.mjs` proves each kind of break is caught. Writing under `public/` still needs the user's approval each time: the check only reads.

Studio Demo declares 14 public files. Eleven are made by its own pipelines (the arena, the effect meshes, the flipbooks), HIYUKI.glb is the user's private avatar (`LICENSES/charakuru.md`), and three are `unrecorded`: `dummy.glb` (tracked since the stage-0 baseline, origin not recorded) and the katana and saya from a Meshy output whose terms are not in the repository. Only the user can record those three.

## Old notes

`notes/studio` holds 9 tracked files: `notes/studio/notes.json`, `notes/studio/notes.md` and 7 shots in `notes/studio/shots/`, committed on 2026-12-18 when the notes left the ignored `work/` folder. They were written before projects existed and mention items of several eras, some of them removed characters, so no project can claim them yet. The owner is not assigned: the user decides. Nothing reads them: the notes server writes `AAA_HOME/projects/<id>/annotations` (frame notes, above) and the tests use a temporary folder. The main checkout has uncommitted edits of the user's in them. Do not move, import, rewrite or delete them until the user names the project.

## Connectors

An optional connector (`integrations/<id>/`, today only Tu Tiên) is trusted code in Git: its contract, its `validate()` and its pilot. The backend loads it from one registration point, `apps/api/packages.ts` `connector()`, only when the folder is there, so removing it changes no build. A connector imports nothing of `apps/`: it is handed the validation helpers by the backend and typed by the backend's one documented surface for connectors, `tools/connector-host.ts`, which also runs its pilot (`node tools/connector-host.ts <id> [--verify]`) on a new test store in `pilot/run-*` next to AAA_HOME. Game sources, private files and tokens stay in the game's own repository.

## On this Windows machine

`assets/raw` and `assets/studio-skills` are junctions to the two folders of the same name in **D:\METAGRIT\AAAStudio-Data\production**: there is only one physical copy. The production.csv table in `D:\METAGRIT\AAAStudio-Data` records the relative path, size and SHA-256 of 45 files.

After moving machines or restoring, run:

```sh
node tools/test/layout.mjs --data D:/METAGRIT/AAAStudio-Data
```

The command only reads: it checks that each file is in the right place through the junction and still has the right size and hash ("45 production files verified"). When a source changes legitimately, compare first, then update the table. Back up the data folder and AAA_HOME separately, preferably on another drive. Git does not hold the data behind the junctions. Do not delete recursively, and do not run automatic cleanup across a junction.

To return to normal folders: stop every task that uses the data, and verify the table and the real target of each junction. Rename only the junction to clear the way, then move each real folder back to its old place while the target is still empty. Compare SHA-256 after the move. Do not overwrite if a location has changed.

## Before cleaning up a group of files

1. Look up the [asset catalog](../production/assets.md). Find the paths that Blender, dynamic imports, published builds, scripts and unmerged branches are using.
2. Keep files that are still referenced, sources with their own license, pinned versions, QA evidence and data not yet in Git. Files with the same hash can belong to two different pipelines.
3. Check absolute paths, locks, hardlinks, junctions and hashes right before acting. Clean up only the exact list you verified. Do not clean `dist` or `public` by name.
4. Run the docs check, deadcode, manifest, a separate build and the affected loading tests. Report disk savings only after measuring them on the real drive.
