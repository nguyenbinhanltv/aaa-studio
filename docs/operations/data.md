# Data and ownership

| Kind | Primary source | Rule |
|---|---|---|
| Code, configuration, docs and contracts | Git | Edit in place. Use Git to look up old versions |
| Distributed files | `public/assets` | Change only on a release decision; keep the GLB limits and licenses. Models of 5 MB or more are not in Git (`.gitignore`); rebuild them from their pipeline as the [asset catalog](../production/assets.md) says |
| Production sources | `D:\METAGRIT\AAAStudio-Data\production`, outside the repo | Preserve raw sources, motion and recovery points. Do not collect files by extension |
| Project list | `projects/<id>/project.json` (installed), `editor_projects` in AAA_HOME (local), `AAA_PROJECTS` (the owner's allow list) | One registry decides for every server and tool ([projects](../architecture/local.md#projects)). A folder copied into `projects/` or AAA_HOME grants nothing by itself; AAA_HOME never supplies code |
| Studio store | AAA_HOME | DB, objects and releases per project. See [backup and restore](local.md) |
| Frame notes | `AAA_HOME/projects/<id>/annotations` | Per project (`studio-demo` for the demo). Data in notes.json, images in shots; notes.md is regenerated from the data. The local backup includes both notes and images. `node tools/studio-note.mjs` reads the project in `AAA_PROJECT` (the legacy package when unset, said on stderr) |
| Tool output per project | `work/<id>/` | Written by the Studio's servers and tools only under the project's id: `work/<id>/qa/` (Studio QA files), `work/<id>/vfx-ref/` (VFX dossiers of a non-legacy project; the legacy one keeps `work/vfx-ref/`), `work/<id>/asset-manifest.json` (`tools/studio/manifest.mjs`), `work/<id>/capture/` (`tools/capture.mjs`). Golden frames: `work/<build>/golden/` for the legacy package, `work/<build>/<id>/golden/` for another |
| Project browser data | The page's localStorage and IndexedDB | Notes, trees, presets and reference images are keyed per project (`<id>:<tên>`, `studio-demo:<tên>` for the demo) through `apps/studio/project/storage.ts`; golden baselines are the IndexedDB database `<id>:studio-baselines`, which `tools/studio/golden.mjs` reads for the project it was given. App-wide options (layout, keys, audio mix and mute, display) keep shared keys |
| Old notes | `notes/studio` | Kept as they are in the main checkout. Do not import notes automatically when it is unclear which project they belong to |
| Running work | `work` | Test cells, trial builds, logs, measurements, pipeline data. Worktrees link `work` to the main checkout. Delete only classified output: `node tools/work-prune.mjs <folder>` lists first; add `--apply` to actually delete. `--builds` takes whole old builds. See the [cleanup record](../planning/work-cleanup.md) |
| Third-party tools | `vendor` and `LICENSES` | Keep bytes, names and licenses unchanged. Do not merge them into released assets |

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
