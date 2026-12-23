# AAA Studio roadmap

This page records only upcoming work. What exists and the decisions still in force are in the [status](overview/current-state.md). The history of finished loops is in Git.

## Done

Studio v3 is complete (startup and the error screen, the game removed from the page, the shared stage, seven workspaces, no errors on a sweep, Vietnamese text and accessibility, the move to the `apps/`, `packages/`, `projects/` structure). The standalone editor now creates local projects with a neutral stage, import, playback, the character workshop, save and restore. The optional Studio Demo package supplies the arena and game content. See the [ownership checks](planning/studio-demo.md).

## Next

### 1. Pay down open debt

| Task | Done when |
|---|---|
| `merge-batch.sh` follows the PR-only rule | Merges the branches into a batch branch and runs the gate; does not touch `main`; prints the push and open-PR commands |
| Code matches the docs | `compare.ps1` drops `-b:a` with AAC; file header comments no longer point to old loops |
| **Xóa** (delete) on the **Hiệu năng** (performance) panel can be undone | Ctrl+Z after **Xóa** brings the rows back |
| The VFX test room uses the main scene's color grading | The test room's frame corners match the main stage within the image-compare threshold |
| The sweeper reaches the missing parts | It sweeps commands with parameters, actions inside tabs and direct controls; 0 errors |

### 2. Xưởng nhân vật

Turn Charakuru into a real Studio workspace: the kit's workflow kept exactly, the interface built on the Studio's system, data kept per project, and a finished character becoming an item of the project. Ten rounds A0–A9 in the [plan](planning/charakuru.md), approved on 2026-12-21.

### 3. Projects and data

| Milestone | Output |
|---|---|
| P7 | Extend the local model library with thumbnails, dependency editing, rights controls and a browsable revision history ([plan](planning/model-library.md), approved 2026-12-23) |
| P8 | A standalone worker for licensed pipelines, with reports and step-by-step review |
| P9 | Grant MCP write access when approved, separate creating from publishing |
| P10 | Deliver licensed production packages to Tu Tiên, offline tests, revocation and rollback |
| P11 | Move data in groups with reconciliation, drop redundant sources once nothing depends on them |

### 4. Code structure

| Task | Done when |
|---|---|
| Check import direction | `layout.mjs` blocks reverse imports by the rules in the [architecture](architecture/overview.md); the existing count of reverse imports goes to 0 |
| Stop using `packages/core` as a catch-all | Its code moves to the right packages; no import cycles between packages |
| One shared GPU lock | `queued.sh` and `work/.perf-lock` share one lock |
| Organize `work/` | Each pipeline has one input folder with an owner; the cleanup of 2026-12-22 and what is left are in the [record](planning/work-cleanup.md) |

### 5. Studio upgrade

The deep dive of every Studio feature (2026-12-22, [findings](research/studio-features.md)) produced the [upgrade plan](planning/studio-upgrade.md): U0 correctness quick wins, U1 feedback and safety, U2 tools that work on today's content, U3 an interface pass per workspace, U4 structure. A [redesign with light and dark themes](planning/studio-redesign.md) replaced U3 (approved 2026-12-22). Both are merged (2026-12-23), but for a music volume (U3.6); the rounds and what they left open are in the [loop state](studio-loop-state.md).

The VFX library gets two effects 00GameDevs published since and up to 120 from a second source, Eteru: [plan](planning/vfx-library.md). Rounds V1 and V2, approved 2026-12-23, are built: 100 effects of the first source, five of Eteru's on trial. V3 to V7 wait for the user.

Suggested order: debt first, then U0 and U1 of the Studio upgrade, then P7. P8 and P9 come after P7. P10 needs P7–P9. P11 comes last.

## Shared constraints

- Do each task on its own branch and worktree, pass the gate (`bash tools/test/suite.sh <tên>`) and compare golden images when it touches visuals, then open a PR into `main`. See [coordinating work](development/studio-agents.md).
- Do not move production data to SQLite yet. Do not turn on remote services or change cluster configuration, except as [the deployment plan](planning/deploy.md) says. [Cloud](planning/cloud.md) is on hold.
