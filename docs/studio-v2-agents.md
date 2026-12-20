# Running the Studio v2 rounds with background agents

How the rounds of `STUDIO_PLAN_V2.md` are run: one background agent per round, each in its own worktree, merged in batches behind one full gate. Rewritten on 2026-12-19 on the macOS machine from `SESSION-STATE.md` and section 4 of the plan; the Windows workflow and its original merge helper are preserved in the local history at `40432da`. The current helper requires a batch name before the branch names.

## The loop

The main session does this; the agents do not.

1. **Pick rounds.** A round opens only when every round it builds on is in main, and no two open rounds edit the same file. The order is in `SESSION-STATE.md` section 2; each round's section in the plan names its files ("File chính") and section 4 of the plan names the one owner of each shared file. At most four agents at a time (the Windows machine hung with six).
2. **One worktree per round:** `bash tools/studio/worktree.sh add <round>` makes `.claude/worktrees/<round>` on branch `studio-v2-<round>`, cut from main, with links to the main checkout's `node_modules` and `work` and copies of the models that are outside git. A session the desktop app starts gets its worktree from the app: its first command there is `bash tools/studio/worktree.sh link`, which adds the same links and models.
3. **Brief the agent** with the rules below and the name of its round. Nothing else: the plan holds the rest.
4. **When the agents report,** read each branch's diff and gate log before trusting the report.
5. **Merge the batch:** `bash tools/studio/merge-batch.sh <name> <branch>...` merges the branches into a batch branch, runs one full gate on it, and moves main only on green. The user allows the merge into main without asking when the gate is green (2026-12-19).
6. **Log the batch** in `STUDIO_LOOP_LOG.md`: each round's entry as its agent wrote it, then the batch entry (branches merged, gate name and result, incidents).
7. **Clean up:** `bash tools/studio/worktree.sh remove <round>`, then `git branch -d studio-v2-<round>`.

Standing limits:

- **Nobody edits `src/` in the main checkout while a gate runs there.** The dev-server tests read `src/` as it is on disk.
- **Test slots, not one lock.** Every browser test runs in a test slot through `tools/test/queued.sh` (up to six at once while memory allows, first come first served); every worktree shares the slots through its `work` link.
- **G7 and G8 carve src/main.ts (gone since G8: `src/boot.ts` and the modules in `src/studio/arenas/legacy-game-arena/`); G10 moves files.** G7 then G8, one after the other. On the macOS machine the user lets them run beside rounds that do not edit src/main.ts (2026-12-19), so no other open round touches that file meanwhile, and a round that needs a line there waits for G8 or says so in its report. G10 runs alone, last, with no other round open. Before G7, run `node tools/studio/main-inventory.mjs` again and take golden frames with `tools/studio/golden.mjs` on the build before; each of the three ends with a full gate and a comparison of the golden frames before and after.
- **Round sessions never push.** The main session pushes local main to the branch `studio-v2` on `origin`, which has a pull request into main; the user merges it (user, 2026-12-20). The user's permission settings deny the main session a push to the `main` branch and any forced push.

## The Windows machine

The first machine (`D:\METAGRIT\aaa-game-threejs`) has every file outside git, but other sessions (HIYUKI, the VRM workshop) work in its main checkout at the same time and leave files uncommitted there.

- **The main checkout never switches branch.** Make a batch worktree, `bash tools/studio/worktree.sh add batch-<name>`, and run `bash tools/studio/merge-batch.sh <name> <branch>...` inside it. The gate then builds and serves that worktree's `src/`, and on green main takes the batch with `git merge`, which leaves other sessions' files alone.
- **Links are junctions.** `tools/studio/worktree.sh` makes them with PowerShell's `New-Item -ItemType Junction` and `remove` takes each out with `rmdir` before git touches the folder. Never run `git worktree remove --force` or `rm -rf` on a worktree that still has its links: both follow a junction and empty the main checkout's folder (it took `node_modules/.bin` once, 2026-12-19). For a worktree the desktop app made, take its links out with `cmd //c rmdir <path>` one by one.
- **Line endings:** several files are CRLF (`src/boot.ts`, `src/studio/studio.ts`, `src/studio/timeline.ts`, `vite.config.ts`, `index.html`, `SESSION-STATE.md`). Edit them as bytes, or with a tool that keeps the ending.

## A machine without the files outside git

A clone has no `work/`, no `assets/`, no `tools/blender/out/` and none of the models of 5 MB or more.

- **The three models** come from their pipeline ([assets.md](assets.md)) or, with the user's word, from git history: the copies last committed at `9947b1c^`, then `node tools/glb-meshopt-lossless.mjs` on `src/rin04/Rin04.glb` and `node tools/glb-tiny-images.mjs` on Qingxiao's old rig. `node tools/test/docs.mjs` checks their clip and triangle counts.
- **`tests/team.mjs`** reads `tools/blender/out/qingxiao-anim.glb`, which only Blender writes. Without it the test stops at its first lines. `DIST=work/<name> node tools/studio/team-noraw.mjs` runs every other check of that test, and a gate whose only failure is `tests/team.mjs` then counts as green (user, 2026-12-19). `tools/studio/merge-batch.sh` does this by itself.
- **The tags** `vfx-library-frozen` and `game-final` are not on `origin` unless someone pushed them. `tests/vfxlib.mjs` and `tests/vfx-vendor.mjs` need the first one; `SESSION-STATE.md` records both commits.

## Rules handed to each agent

Give the agent these rules and the name of its round, for example "L5".

1. **Read first:** `AGENTS.md`; `SESSION-STATE.md`; in `STUDIO_PLAN_V2.md` section 4 ("Quy tắc cho mọi vòng" and "File dùng chung, mỗi file một chủ"), your round's own section, and the "Thiết kế" part of the chapter it sits in; in `STUDIO_LOOP_LOG.md` the entries of the rounds yours builds on.
2. **Stay in your worktree,** on branch `studio-v2-<round>`. If it has no `node_modules`, run `bash tools/studio/worktree.sh link` in it first. Do not switch branch, do not touch the main checkout or another worktree, do not push. `node_modules` and `work` there are links into the main checkout: never delete them or what they point to.
3. **Do the round and no more.** "Việc làm" is the work and "Đạt khi" is the bar. Edit the round's "File chính" and what that work forces; a shared file belongs to the round the table in section 4 names, and you change only your own part of it. Add your test to `tools/test/suite.sh` as one line. Where the plan gives line numbers, find the code by what it does: the numbers date from before later rounds.
4. **Small commits that compile.** Each one passes `npx tsc --noEmit`, `node tools/test/deadcode.mjs`, `node tools/test/docs.mjs` and the round's own check. Add files by path, never with `git add -A`. Keep each file's line endings (`git ls-files --eol <file>`: several are CRLF or mixed). A new file under `src/` goes in with the commit that first uses it, or `deadcode.mjs` fails.
5. **Test silent and under the lock.** Every `chromium.launch` is headless with `--mute-audio`. Each browser test runs on its own as `LOCK_NAME=<round> bash /d/METAGRIT/aaa-game-threejs/tools/test/queued.sh <command>` from the worktree root; a test that measures frame times adds `LOCK_EXCLUSIVE=1`. Type-check, `deadcode.mjs`, `docs.mjs` and the build run outside the queue. A test takes its address from the server it started, since its port moves in another slot. Build into `work/<round>`, never into `dist/`. Stop every server and close every page you opened.
6. **Ask before these, by stopping and reporting:** writing or deleting under `public/`; any paid service; deleting something the plan does not name; a file another open round owns; a bar in "Đạt khi" that cannot be met as written.
7. **Before you report:** `git merge main` into your branch and resolve; then type-check, `deadcode.mjs`, `docs.mjs`, a build into `work/<round>` and the round's own tests, each in the queue. The main session runs the full gate, `bash tools/test/suite.sh <name>`, once per batch. Frame times are recorded and compared, not gated. If `tests/team.mjs` is the only failure and `tools/blender/out/qingxiao-anim.glb` is absent, run `LOCK_EXCLUSIVE=1 LOCK_NAME=<round> bash tools/test/queued.sh env DIST=work/<round> node tools/studio/team-noraw.mjs` and report both results.
8. **Do not edit `STUDIO_LOOP_LOG.md` or `SESSION-STATE.md`.** Two branches adding to the end of one file collide. Put your log entry in your report instead, in the form of the entries already there: files changed, numbers, legacy debt left, what was verified with the commands and their results, status.
9. **Report** the branch and its last commit, the commits you made, the gate's result with the path of its log, anything in "Đạt khi" you did not reach or could not check, and the log entry. Say plainly what failed; a red result with its output is worth more than a green claim.
