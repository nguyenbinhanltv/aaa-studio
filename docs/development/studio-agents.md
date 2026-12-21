# Phối hợp công việc trên Studio

Đọc [trạng thái](../overview/current-state.md), [quy tắc](../../AGENTS.md) và [lộ trình](../roadmap.md). Các lệnh tạo worktree giữ tương thích với tên nhánh hiện có. Chỉ tạo nhánh, commit, gộp hoặc push trong phạm vi được phép.

## The loop

The main session does this; the agents do not.

1. **Pick rounds.** A round opens only when every round it builds on is in main, and no two open rounds edit the same file. New branches use the codex/studio- prefix. Existing rounds retain their original branch names. Use the roadmap to determine dependencies and assign a single owner per shared file. At most four agents at a time (the Windows machine hung with six).
2. **One worktree per round:** `bash tools/studio/worktree.sh add <round>` makes `.claude/worktrees/<round>` on branch `codex/studio-<round>`, cut from main, with links to the main checkout's `node_modules` and `work` and copies of the models that are outside git. A session the desktop app starts gets its worktree from the app: its first command there is `bash tools/studio/worktree.sh link`, which adds the same links and models.
3. **Brief the agent** with the rules below and the name of its round. Nothing else: the plan holds the rest.
4. **When the agents report,** read each branch's diff and gate log before trusting the report.
5. **Merge the batch:** `bash tools/studio/merge-batch.sh <name> <branch>...` merges the branches into a batch branch, runs one full gate on it, and moves main only on green. Only merge when the task authorizes integration.
6. **Report the batch** with branches, gate name, result and incidents. Record unresolved work in the current state.
7. **Clean up:** `bash tools/studio/worktree.sh remove <round>`, then `git branch -d codex/studio-<round>`.

Standing limits:

- **Nobody edits `apps/studio/` and `packages/` in the main checkout while a gate runs there.** The dev-server tests read `apps/studio/` and `packages/` as it is on disk.
- **Test slots, not one lock.** Every browser test runs in a test slot through `tools/test/queued.sh` (up to six at once while memory allows, first come first served); the queue uses the primary checkout even when build files are local to a worktree.
- **Move shared files separately.** Compare baselines before and after a relocation. Inspect pending merges first.
- **Round sessions never push.** Only publish with explicit authorization for the destination. Keep local work local when requested.

## The Windows machine

The first machine (`D:\METAGRIT\aaa-game-threejs`) has every file outside git, but other sessions (HIYUKI, the VRM workshop) work in its main checkout at the same time and leave files uncommitted there.

- **The main checkout never switches branch.** Make a batch worktree, `bash tools/studio/worktree.sh add batch-<name>`, and run `bash tools/studio/merge-batch.sh <name> <branch>...` inside it. The gate then builds and serves that worktree's `apps/studio/` and `packages/`, and on green main takes the batch with `git merge`, which leaves other sessions' files alone.
- **Links are junctions.** `tools/studio/worktree.sh` makes them with PowerShell's `New-Item -ItemType Junction` and `remove` takes each out with `rmdir` before git touches the folder. Never run `git worktree remove --force` or `rm -rf` on a worktree that still has its links: both follow a junction and empty the main checkout's folder (it took `node_modules/.bin` once, 2026-12-19). For a worktree the desktop app made, take its links out with `cmd //c rmdir <path>` one by one.
- **Line endings:** several files are CRLF (`apps/studio/boot.ts`, `apps/studio/studio.ts`, `apps/studio/timeline.ts`, `vite.config.ts`, `index.html`, `docs/overview/current-state.md`). Edit them as bytes, or with a tool that keeps the ending.

## A machine without the files outside git

A clone has no `work/`, no `assets/`, no `tools/blender/out/` and none of the models of 5 MB or more.

- **The two Qingxiao models** come from their pipeline ([assets.md](../production/assets.md)) or, with the user's word, from git history: the copies last committed at `9947b1c^`, then `node tools/glb-tiny-images.mjs` on Qingxiao's old rig. `node tools/test/docs.mjs` checks their clip and triangle counts.
- **`tests/team.mjs`** reads `tools/blender/out/qingxiao-anim.glb`, which only Blender writes. Without it the test stops at its first lines. `DIST=work/<name> node tools/studio/team-noraw.mjs` runs every other check of that test, and a gate whose only failure is `tests/team.mjs` then counts as green (user, 2026-12-19). `tools/studio/merge-batch.sh` does this by itself.
- **The tags** `vfx-library-frozen` and `game-final` are not on `origin` unless someone pushed them. `tests/vfxlib.mjs` and `tests/vfx-vendor.mjs` need the first one; `docs/overview/current-state.md` records both commits.

## Rules handed to each agent

Give the agent these rules and the name of its round, for example "L5".

1. **Read first** — `AGENTS.md`, `docs/overview/current-state.md`, the relevant design, round and dependencies in `docs/roadmap.md`, and `docs/operations/verification.md`.
2. **Stay in your worktree,** on branch `codex/studio-<round>`. If it has no `node_modules`, run `bash tools/studio/worktree.sh link` in it first. Do not switch branch, do not touch the main checkout or another worktree, do not push. `node_modules` and `work` there are links into the main checkout: never delete them or what they point to.
3. **Do the round and no more.** "Việc làm" is the work and "Đạt khi" is the bar. Edit the round's "File chính" and what that work forces; coordinate ownership before touching a shared file. Add your test to `tools/test/suite.sh` as one line. Where the plan gives line numbers, find the code by what it does: the numbers date from before later rounds.
4. **Small commits that compile.** Each one passes `npx tsc --noEmit`, `node tools/test/deadcode.mjs`, `node tools/test/docs.mjs` and the round's own check. Add files by path, never with `git add -A`. Keep each file's line endings (`git ls-files --eol <file>`: several are CRLF or mixed). A new file under `apps/studio/` and `packages/` goes in with the commit that first uses it, or `deadcode.mjs` fails.
5. **Test silent and under the lock.** Every `chromium.launch` is headless with `--mute-audio`. Each browser test runs on its own as `LOCK_NAME=<round> bash tools/test/queued.sh <command>` from the worktree root; a test that measures frame times adds `LOCK_EXCLUSIVE=1`. Type-check, `deadcode.mjs`, `docs.mjs` and the build run outside the queue. A test takes its address from the server it started, since its port moves in another slot. Build into `work/<round>`, never into `dist/`. Stop every server and close every page you opened.
6. **Ask before these, by stopping and reporting:** writing or deleting under `public/`; any paid service; deleting something the plan does not name; a file another open round owns; a bar in "Đạt khi" that cannot be met as written.
7. **Before you report:** `git merge main` into your branch and resolve; then type-check, `deadcode.mjs`, `docs.mjs`, a build into `work/<round>` and the round's own tests, each in the queue. The main session runs the full gate, `bash tools/test/suite.sh <name>`, once per batch. Frame times are recorded and compared, not gated. If `tests/team.mjs` is the only failure and `tools/blender/out/qingxiao-anim.glb` is absent, run `LOCK_EXCLUSIVE=1 LOCK_NAME=<round> bash tools/test/queued.sh env DIST=work/<round> node tools/studio/team-noraw.mjs` and report both results.
8. **Do not edit `docs/operations/verification.md` or `docs/overview/current-state.md`.** Two branches adding to the end of one file collide. Put your log entry in your report instead, in the form of the entries already there: files changed, numbers, legacy debt left, what was verified with the commands and their results, status.
9. **Report** the branch and its last commit, the commits you made, the gate's result with the path of its log, anything in "Đạt khi" you did not reach or could not check, and the log entry. Say plainly what failed; a red result with its output is worth more than a green claim.
