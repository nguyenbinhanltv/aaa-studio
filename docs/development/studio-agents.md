# Coordinating work on the Studio

Read [current state](../overview/current-state.md), [the rules](../../AGENTS.md) and [the roadmap](../roadmap.md) before splitting up work. Each task has its own branch and worktree. Work reaches main only after the gate passes, through a pull request on GitHub (`origin`, repo nguyenbinhanltv/aaa-studio). The user merges PRs. Agents do not push main and do not force-push.

## Process

The main session does these steps, not the agents.

1. **Split the work.** A task opens only when everything it depends on is already in main, and no two open tasks edit the same file. Each shared file has one owner. At most four agents at a time: the Windows machine has hung when running six.
2. **One worktree per task.** `bash tools/studio/worktree.sh add <task>` creates `.claude/worktrees/<task>` on branch `codex/studio-<task>`, cut from main, links `node_modules`, `apps/node_modules`, `work`, `assets`, `tools/blender/out` to the main checkout and copies the models that are outside Git. A session created by the desktop app already has its own worktree and branch (`claude/...`): the first command in it is `bash tools/studio/worktree.sh link`.
3. **Hand out the task** with the task name, the file scope and the rules at the end of this page.
4. **When an agent reports,** read the branch's diff and gate log before trusting the report.
5. **Run the gate before merging.** One branch: `bash tools/test/suite.sh <name>` in the branch's worktree. Several branches at once: `bash tools/studio/merge-batch.sh <name> <branch>...` in a batch worktree (`bash tools/studio/worktree.sh add batch-<name>`). The command merges the branches into `codex/studio-batch-<name>` and runs one full gate. The current version also moves local main to the batch when it is green: do not use that part, because changes reach main only through a PR the user merges. Push the batch branch and open a PR instead of that step.
6. **Put it on GitHub.** Push the task branch or batch branch (not main) and open a PR into main, with the gate name, log and results. The user reviews and merges. Record what is unfinished in [current state](../overview/current-state.md).
7. **Clean up.** `bash tools/studio/worktree.sh remove <task>`, then `git branch -d codex/studio-<task>`.

Limits that always apply:

- **Do not edit `apps/studio/` and `packages/` in a checkout that is running the gate.** The dev server tests read the tree on disk.
- **Test cells, not one lock.** Browser tests run through `tools/test/queued.sh`; see [testing](testing.md). The queue lives in the main checkout even when the build is in a worktree.
- **Make moving shared files a task of its own.** Compare golden images before and after the move. Check the branches waiting to be merged first.

## The Windows machine

The main checkout (`D:\METAGRIT\aaa-game-threejs`) has every file outside Git, and other sessions (HIYUKI, the VRM workshop) work right inside it and leave uncommitted files.

- **The main checkout never switches branches.** Merge batches in a batch worktree as in step 5. When green, main takes the batch with `git merge`, without touching other sessions' uncommitted files.
- **Links are junctions.** `tools/studio/worktree.sh` creates them with PowerShell's `New-Item -ItemType Junction`, and `remove` takes each junction down with `rmdir` before git touches the folder. Do not run `git worktree remove --force` or `rm -rf` on a worktree that still has links: both follow the junctions and wipe the main checkout's folders (this lost `node_modules/.bin` once). For a worktree created by the desktop app, remove each link with `cmd //c rmdir <path>`.
- **Line endings:** many files are CRLF, for example `apps/studio/boot.ts`, `apps/studio/timeline.ts`, `vite.config.ts`, `index.html`. Check with `git ls-files --eol <file>`. Edit by bytes or with a tool that keeps line endings. Python `write_text` on this machine turns LF into CRLF.

## Machines without the files outside Git

A clone has no `work/`, `assets/`, `tools/blender/out/` and no models of 5 MB or more.

- **The two Qingxiao models** are rebuilt from their pipeline ([assets](../production/assets.md)) or, when the user agrees, taken from Git history: the last committed version is at `9947b1c^`; then run `node tools/glb-tiny-images.mjs` on Qingxiao's old rig. `node tools/test/docs.mjs` checks their clip and triangle counts.
- **`tests/team.mjs`** reads `tools/blender/out/qingxiao-anim.glb`, which only Blender writes. Without the file the test stops at once. `DIST=work/<name> node tools/studio/team-noraw.mjs` runs every other part of the test; a gate that fails only at `tests/team.mjs` counts as green when this test passes (the user decided on 2026-12-19). `tools/studio/merge-batch.sh` does this by itself.
- **The tags** `vfx-library-frozen` and `game-final` exist on `origin` only if they have been pushed. `tests/vfxlib.mjs` and `tests/vfx-vendor.mjs` need the first one.

## Rules to give an agent

Give these rules together with the task name.

1. **Read first** `AGENTS.md`, [current state](../overview/current-state.md), the relevant part of [the roadmap](../roadmap.md) and [verification and handoff](../operations/verification.md).
2. **Stay in your own worktree,** on the task's branch. If there is no `node_modules` yet, run `bash tools/studio/worktree.sh link` first. Do not switch branches, do not touch the main checkout or other worktrees, do not push. `node_modules` and `work` are links into the main checkout: do not delete them or what they point to.
3. **Stay within the task's scope.** Edit the task's files and whatever the task forces you to edit; ask the owner before touching a shared file. A new test is added to `tools/test/suite.sh` as one line. Find code by what it does, not by line numbers in the plan.
4. **Small commits that compile.** Each commit passes `npx tsc --noEmit`, `node tools/test/deadcode.mjs`, `node tools/test/docs.mjs` and the task's tests. Add files by path; do not use `git add -A`. Keep each file's line endings. A new file under `apps/studio/` and `packages/` goes into the same commit as the first use of it, otherwise `deadcode.mjs` fails.
5. **Test silently and through the queue.** Every `chromium.launch` is headless with `--mute-audio`. Each browser test runs on its own with `LOCK_NAME=<task> bash tools/test/queued.sh <command>` from the worktree root; frame-time tests add `LOCK_EXCLUSIVE=1`. Type-check, deadcode, docs and build run outside the queue. Build into `work/<task>`, not into `dist/`. Stop every server and close every page you opened.
6. **Stop and ask before:** writing or deleting in `public/`; using a paid service; deleting something the task does not name; editing files of another open task; meeting a criterion that cannot be met as written.
7. **Before reporting:** `git merge main` into the branch and resolve conflicts; then type-check, deadcode, docs, build into `work/<task>` and the task's tests, each test in the queue. The main session runs the full gate. Frame times are recorded and compared, not blocking. If only `tests/team.mjs` fails because `tools/blender/out/qingxiao-anim.glb` is missing, run `LOCK_EXCLUSIVE=1 LOCK_NAME=<task> bash tools/test/queued.sh env DIST=work/<task> node tools/studio/team-noraw.mjs` and report both results.
8. **Do not edit `docs/operations/verification.md` or `docs/overview/current-state.md`.** Two branches appending to the end of one file will conflict. Put the results in the report: files changed, measurements, remaining debt, commands run and results.
9. **Report** the branch and last commit, the commits made, the gate results with log paths, and the criteria not met or not checkable. Say plainly what is broken; a red result with output is worth more than a green claim.
