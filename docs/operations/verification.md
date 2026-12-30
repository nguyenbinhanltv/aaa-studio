# Verification and handoff

A piece of work is handed off only when the commands below have run on the exact branch that will be merged and the results are in the report. The history of past acceptance runs is in Git; this page keeps only the method and the latest evidence.

## Commands to run

| When you change | Run |
|---|---|
| Docs or paths | `node tools/test/docs.mjs` and `node tools/test/layout.mjs` (or `npm run check:layout`, which adds project-boundary, the interface check, the hooks check, deadcode, the render-hook check and each installed project's manifest and catalog) |
| Studio code, runtime, demo content | `npm test` (`npm run test:studio`, then `npm run test:project` for each installed project), then the full gate `bash tools/test/suite.sh <name>`; see [testing](../development/testing.md) |
| Project registry, project-api, what a project may depend on, the build's optional services | `node tests/project-registry.mjs` and `npm run local:check` (the registry and its policy on every route), `node tools/test/project-boundary.mjs --report` and `--self-test`, then `npm run test:matrix` (no project, the minimal fixture, alpha and beta, each in its own copy); see [project boundaries](../development/testing.md#project-boundaries) |
| Move or VFX behavior | Add golden images: `node tools/studio/golden.mjs work/<name> --compare work/<base>`, where `<base>` is a build of main from before the change that has already been compared with itself once to measure noise |
| API, MCP, worker, backup | `npm run local:check` with a temporary AAA_HOME; see [local operations](local.md) |
| Production sources outside the repo | `node tools/test/layout.mjs --data D:/METAGRIT/AAAStudio-Data`; see [data](data.md) |

Every browser test runs headless, muted, through the queue. Build into `work/<name>`, not into `dist/`. Do not use the real store as AAA_HOME when testing.

## Handoff report

- Scope, branch, last commit and base commit on main.
- Commands run, the result of each, the log path (`work/logs/<name>.log`). Logs stay on the machine that ran the tests; they are not committed or released.
- Criteria not met or not checkable, limits of the tests, how to roll back.
- Do not write session keys, real store paths or machine-private data.

After the merge: replace the evidence block below with the new results, move open debt into [current state](../overview/current-state.md), and remove finished plan items from [the roadmap](../roadmap.md).

## Merging parallel branches

1. Merge main into the branch (`git merge main`); do not rebase a shared branch. Also check uncommitted changes in the main checkout.
2. For each file changed on both sides, apply the new work in the right place. Check dynamic imports, URLs, globs and branch names in use separately. Do not copy a whole tree over, and do not replace a file with one side's `git diff` output.
3. Branches cut before the move to the `apps/`, `packages/`, `projects/` structure: the layout.csv table in `D:\METAGRIT\AAAStudio-Data` records the before and after path with the SHA-256 of each moved file. Rename paths by the table on both sides before the three-way merge, so files that differ only in path match on their own.
4. Run the full gate and the golden images again on the merge result before opening the PR.

## Verifying the API and MCP documentation

Run the following from the repository root. The first two commands compare generated pages with the route table and tool definitions. Use `--write` on those generators only after changing their sources. The API and connection tests use disposable projects and settings.

```sh
node tools/studio/api-doc.mjs
node tools/studio/mcp-doc.mjs
node tests/api-calls.mjs
node tests/mcp.mjs
node tests/connect.mjs
npm --prefix apps/docs run check
node tests/docs-site.mjs links
node tests/docs-contracts.mjs
```

Record skipped checks explicitly. In particular, the connection test needs Claude Code and Codex on the same machine. For changes to a document capability, check the disabled case, the owner, an invited writer and a public link. For an MCP setting, check both a repository launch and a connection created by the CLI.

## Contract check on 2026-12-30

On Windows with Node 24.22.3, the editor and MCP changes passed the following checks using disposable storage. The project list for Team copies was set only inside tests.

| Check | Result |
|---|---|
| Local API | 235 passed. Four server-only cases run separately in `tests/server-store.mjs`. The full local run passed with temporary storage on SSD after the first run hit transfer failures on a busy disk. |
| HTTP examples and compatibility | All 139 examples and the introductory script ran. The 507 recorded calls kept their answers and 167 additional calls agreed with the route table. |
| MCP | The local server listed 33 default tools. The connection test passed all nine parts with Claude Code and Codex. |
| Published documentation | 196 pages, including 36 English and Vietnamese pairs. Nine schemas accepted 57 valid files and examples and rejected 153 invalid inputs. |

## Release evidence

The [main workflow for PR #234](https://github.com/nguyenbinhanltv/aaa-studio/actions/runs/52699765670) passed `check` and `server-store` on 2026-12-30 at `b9068843`. The [pull request workflow](https://github.com/nguyenbinhanltv/aaa-studio/actions/runs/52686434721) also covered the image build and Animation on macOS. Each later pull request records its results against its own commit.

## Demo project test suite

These are historical results from the 2026-12-21 checkout. Studio Demo moved to its own repository. A fresh checkout uses the [harbour fixture](../development/testing.md) for project checks.

Each required test in the [demo plan](../planning/studio-demo.md), part by part, with the automated test that proves it. Every test uses a temporary AAA_HOME and headless Chrome, muted, with requests leaving the machine blocked.

| Required test | Part | Test | Result |
|---|---|---|---|
| Cold start | New context; watch requests and imports until the card is ready, plus 5 seconds; exactly one card; 0 bytes of demo content; no WebGL, AudioContext, worker or RAF | `tests/project.mjs` (cold launch) | Passed |
| | Retry when the model is missing and when the API is off | `tests/project-lifecycle.mjs` (model returns 404 and API off at the same time, **Thử lại** (Retry)); `tests/project.mjs` (API off) | Passed |
| Standalone editor build | Build `VITE_EDITOR_ONLY=1` into its own folder. Reject project modules and public files. Create two projects, open a model, test the timeline and reopen. Repeat in the standard build. | `tests/project-server.mjs` and `tests/independent.mjs` | Passed |
| One shell | A project made in the Studio in the docked shell, beside an installed package: every address, one of each part, what it offers, nothing of the package loaded, models, old views, the workshop | `tests/studio-one-shell.mjs` | Passed |
| | The default build still has exactly one card; files copied from public/ equal their source in the catalog, same SHA-256 | `tests/project.mjs`; `tests/project-lifecycle.mjs` (42 files) | Passed |
| Opening the demo | Catalog | `tools/studio/project-catalog.mjs` (59 assets) | Passed |
| | Clips, sound by cue | `tests/studio-workshops.mjs` inspect, `tests/studio-character.mjs`, `tests/studio-sfx.mjs` | Passed |
| | Eight workspaces, **Phòng tập** (Practice room) | `tests/studio-ui.mjs` workspaces, `tests/studio-sweep.mjs`, *projects/studio-demo/tests/browser/practice.mjs* | Passed |
| | Golden images | `tools/studio/golden.mjs --compare work/f3-base` (run by hand, outside the gate): 114 frames, 56 identical, 0 over the noise threshold | Passed |
| | Demo opening measured separately from the first screen | `tests/studio-boot.mjs` and `tools/studio/load-budget.mjs`. The default avatar and session resolve before ready (42.01 MB). Tacet loads 9.81 MB. The default route excludes the fight runtime. | Passed |
| Edit and save on the machine | Outside traffic blocked; edit a VFX preset, an SFX cue, import a model, remove and delete items; save, reload | `tests/project.mjs` | Passed |
| | Restart both the app and the API and reopen: changes remain, deleted items do not come back, one card, nothing sent out | `tests/project-lifecycle.mjs` | Passed |
| Save errors and recovery | Request does not reach the API | `tests/project.mjs` | Passed |
| | API wrote but the response was lost; API stopped while a save was pending, then restarted; changes stay pending, retry writes exactly once | `tests/project-lifecycle.mjs`; `apps/api/tests/editor.test.ts` (repeated request) | Passed after fix `4b4e8e5` |
| | Two windows on the same revision: one after the other and at the same time | `tests/project.mjs`; `tests/project-server.mjs` (exactly one 200, one 412); `apps/api/tests/editor.test.ts` | Passed |
| | Two windows with edits of their own: told at once, joined by field, asked where both changed one | `tests/project-windows.mjs`; `tests/project-rebase.mjs` | Passed |
| | Studio update keeps data | `apps/api/tests/core.test.ts` (schema 1 up to current, with a copy from before the upgrade); `tests/project-lifecycle.mjs` (restart) | Passed |
| | Cancel reset, failed backup, reset, restore from backup | `tests/project.mjs`; `apps/api/tests/editor.test.ts` (BACKUP_FAILED leaves the project unchanged) | Passed |
| Close and switch fast | 10 rounds of opening to ready then closing from the **Dự án** menu; no RAF, worker, canvas or `__studio` on the home page within 3 s; after GC, document, listener and heap counts return to the home page level | `tests/project-lifecycle.mjs` | Passed |
| | Close while the model is loading, then open an empty test project; no stale callbacks, no errors | `tests/project-lifecycle.mjs`; `tests/project.mjs` (10 cancelled loads) | Passed |
| Isolation | Two projects with the same asset id; wrong-project key; cross-project notes, blobs, jobs and leases are refused; a new project has an empty catalog | `apps/api/tests/core.test.ts`, `apps/api/tests/api.test.ts`, `apps/api/tests/editor.test.ts` | Passed |
| One project registry | Two non-legacy packages, a folder with only `project.json`, a wrong id and a package left out of `AAA_PROJECTS`: the Vite editor, character, notes and VFX routes and the API give the same answer with the API off, on by default and on with an allow list; open, save and reopen keep each project's data; the API opens exactly what Vite opens | `tests/project-registry.mjs` endpoints (59 checks); `apps/api/tests/registry.test.ts` | Passed |
| | A tree with three packages builds, and a package without its own page gets the Studio's page (build and dev); the build stops when the manifest in `vendor/` is missing or a SHA-256 is wrong | `tests/project-registry.mjs` build (10 checks) | Passed |
| | No test project in a normal install | `apps/api/tests/editor.test.ts` (default `configuredProjects`), `tests/project.mjs` (one card) | Passed |
| Upgrade and rollback | Back up SQLite, objects, manifests, notes and images; restore into an empty folder, refuse a folder that has data | `apps/api/tests/core.test.ts`, `apps/api/tests/editor.test.ts` | Passed |
| | Mismatched rights, hash or data stops the write | `apps/api/tests/core.test.ts` (RIGHTS, BACKUP_CHECKSUM, STALE_CANDIDATE) | Passed |
