# AAA Studio roadmap

This page records only upcoming work. What exists and the decisions still in force are in the [status](overview/current-state.md). The history of finished loops is in Git.

## Done

Studio v3 is complete (startup and the error screen, the game removed from the page, the shared stage, seven workspaces, no errors on a sweep, Vietnamese text and accessibility, the move to the `apps/`, `packages/`, `projects/` structure). P6 is also done: the Studio opens empty, ships only studio-demo, and stores data in SQLite per project.

## Next

### 1. Pay down open debt

| Task | Done when |
|---|---|
| Studio Demo without `item` opens on the shared stage without loading the fight or Suhsin | Opening `?project=studio-demo` does not load the fight chunk; the **Phòng tập** (training room) still loads it when needed; `load-budget` records the new numbers |
| A VFX preset saved right after the Studio is ready is not overwritten by `resumeProject` | A test saves a preset right after `__studio.ready`, reopens, and the preset is still there |
| `merge-batch.sh` follows the PR-only rule | Merges the branches into a batch branch and runs the gate; does not touch `main`; prints the push and open-PR commands |
| Code matches the docs | `pack-foley.py` writes the Foley store to `projects/studio-demo/content/audio/`; `compare.ps1` drops `-b:a` with AAC; file header comments no longer point to old loops |
| **Xóa** (delete) on the **Hiệu năng** (performance) panel can be undone | Ctrl+Z after **Xóa** brings the rows back |
| The VFX test room uses the main scene's color grading | The test room's frame corners match the main stage within the image-compare threshold |
| The sweeper reaches the missing parts | It sweeps commands with parameters, actions inside tabs and direct controls; 0 errors |

### 2. Xưởng nhân vật

Turn Charakuru into a real Studio workspace: the kit's workflow kept exactly, the interface built on the Studio's system, data kept per project, and a finished character becoming an item of the project. Ten rounds A0–A9 in the [plan](planning/charakuru.md), approved on 2026-12-21.

### 3. Projects and data

| Milestone | Output |
|---|---|
| P7 | Create empty projects, per-project asset library, thumbnails, dependencies, rights, history and restore |
| P8 | A standalone worker for licensed pipelines, with reports and step-by-step review |
| P9 | Grant MCP write access when approved, separate creating from publishing |
| P10 | Deliver licensed production packages to Tu Tiên, offline tests, revocation and rollback |
| P11 | Move data in groups with reconciliation, drop redundant sources once nothing depends on them |

### 4. Code structure

| Task | Done when |
|---|---|
| Check import direction | `layout.mjs` blocks reverse imports by the rules in the [architecture](architecture/overview.md); the existing count of reverse imports goes to 0 |
| Split `apps/studio/studio.ts` (2,243 lines) | One module per workspace or function; golden images and the gate unchanged |
| Stop using `packages/core` as a catch-all | Its code moves to the right packages; no import cycles between packages |
| One shared GPU lock | `queued.sh` and `work/.perf-lock` share one lock |
| Organize `work/` | Each pipeline has one input folder with an owner; folders nobody reads any more are listed for the user to decide |

Suggested order: debt first, then P7. P8 and P9 come after P7. P10 needs P7–P9. P11 comes last.

## Shared constraints

- Do each task on its own branch and worktree, pass the gate (`bash tools/test/suite.sh <tên>`) and compare golden images when it touches visuals, then open a PR into `main`. See [coordinating work](development/studio-agents.md).
- Do not move production data to SQLite yet. Do not turn on remote services or change cluster configuration. [Cloud](planning/cloud.md) is on hold.
