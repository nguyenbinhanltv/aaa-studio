# Studio v2: how the loops are run

How the loops of `STUDIO_PLAN_V2.md` were run on 2026-12-19, so another machine or account can carry on the same way.
Where things stand is in `SESSION-STATE.md` section 2; each loop's record is in `STUDIO_LOOP_LOG.md`.

## The main session

- Starts background agents, one per loop, each in its own git worktree under `.claude/worktrees/` on a branch
  `studio-v2-<loop>`. At most 4–5 agents at a time: the machine hung with 6.
- Hands each agent the rules below plus its loop's name. Two agents never edit the same files; a loop waits for the
  loops it depends on to be in `main` (see the plan's dependency notes).
- Merges finished branches in batches with `bash tools/studio/merge-batch.sh <branch>...`. The script merges with
  `--no-ff`, resolves `STUDIO_LOOP_LOG.md` by keeping both entries, and stops on any other conflict. If a branch
  conflicts, abort the merge and send the agent back to merge `main` itself.
- After a batch: `npx tsc --noEmit`, `node tools/test/deadcode.mjs`, `node tools/test/docs.mjs`, then one full gate:
  `LOCK_NAME=studio-loops bash tools/test/locked.sh bash tools/test/suite.sh batch<N>` (log in `work/logs/`).
  Green: log the batch in `STUDIO_LOOP_LOG.md` and commit. Red: rerun the failing test alone to tell a flake from a
  fault, then fix or send it back to the agent.
- The user allowed merging into `main` without asking once the gate is green.
- Do not edit `src/` or the gate's tests while a gate runs: the dev-server tests read the live tree.
- G7, G8 and G10 (splitting `src/main.ts`, moving files) only run in a quiet window the user names.
- Removing a worktree: first list its links (`powershell -NoProfile -Command "Get-ChildItem -Force <path> | ? Attributes -match ReparsePoint"`)
  and remove each with `cmd //c rmdir <link>`. `git worktree remove --force` follows junctions and deletes what they
  point to in the main checkout.
- The remote `origin` is the GitHub repo. Auto mode refuses `git push … main`; the user pushes.

## Rules handed to each agent

1. You are in your own worktree cut from `main`. First `git branch -m studio-v2-<loop>`.
2. Setup: link `node_modules` and `work` to the main checkout (`cmd //c mklink /J node_modules <main>\node_modules`, same
   for `work`; remove an untracked `work` folder first). Copy, not link, the large ignored files the build needs: list them
   with `git -C <main> ls-files --others --ignored --exclude-standard | grep -iE '\.(glb|ogg|png|jpg|webp|ktx2)$'`, skipping
   `work/`, `node_modules/`, `.claude/`.
3. Read your loop's section of `STUDIO_PLAN_V2.md`, its sections 3 and 4 ("Quy tắc cho mọi vòng", "File dùng chung"),
   `AGENTS.md`, `SESSION-STATE.md`, `docs/studio.md` and the tail of `STUDIO_LOOP_LOG.md` (entry: files changed, legacy
   debt left, verification commands with results, status).
4. Keep each file's line endings. CRLF files include `src/main.ts`, `src/studio/studio.ts`, `src/studio/timeline.ts`,
   `vite.config.ts`, `index.html`, `SESSION-STATE.md`. Git Bash `sed -i` and Python `write_text` turn CRLF into LF; repair
   with `perl -pi -e 's/\r?\n/\r\n/'`.
5. Never touch `public/`, `notes/studio/*`, `tests/fixtures/*`. No paid generation services. Do not force-add GLBs.
6. Browser tests run headless with `--mute-audio`, always inside the shared lock because ports are fixed:
   `LOCK_NAME=<branch> bash tools/test/locked.sh <cmd>`. Build only into `work/<name>`, never `dist/`.
7. Do not run the full gate (batch gates). Verify with tsc, deadcode, docs, a build into `work/<branch-short>`, and your
   loop's own tests plus the tests your change touches, each inside the lock.
8. Commit on your branch only; append your own `STUDIO_LOOP_LOG.md` entry. Do not merge into `main`, do not push. Keep
   edits to shared files (`src/studio/studio.ts`, `src/main.ts`, `tools/test/suite.sh`, `docs/testing.md`,
   `docs/studio.md`) small and local.
9. Before your report: `git merge main`, resolve keeping both sides, keep CRLF files CRLF, rerun your checks on the merged
   tree.
10. At the end remove the links with `cmd //c rmdir node_modules` and `cmd //c rmdir work` (never `rm -rf` them), close
    every browser and server you started.
11. Report in under 250 words: worktree, branch, commits, results with numbers, what you deferred and why, expected
    merge conflicts.
