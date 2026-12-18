# Studio loop log

One entry per loop of [STUDIO_PLAN.md](STUDIO_PLAN.md): goal, what changed, how it was verified, the numbers, and what is left. Newest last.

## Loop 0: audit and plan (2026-12-18)

- **Goal:** audit the repository and write the Studio plan.
- **Changed:** `STUDIO_PLAN.md`, this log.
- **Verified:** paths and counts in the plan come from the tree at `4832ff7` (line counts, GLB contents read by loop 1's tool, `grep` of hooks and handles).
- **Found:** another session is active in the tree (commits every few minutes on Xiao's files; an untracked `tests/fixtures/ref-sync.webm` written at 23:24; Codex running). Plan items that touch those files are deferred (plan §3, "Deferred on purpose").
- **Status:** passed.

## Loop 1: asset manifest and budgets

- **Goal:** one command that says what every model holds and whether it is inside its budget.
- **Changed:** `tools/studio/manifest.mjs` (no dependency: reads the glTF JSON chunk and PNG, JPEG, WebP and KTX2 headers), `tools/studio/budgets.json`, `tools/studio/manifest-test.mjs`, `npm run studio:assets`, two lines in `tools/test/suite.sh`, a row in `docs/testing.md`.
- **Verified:** `node tools/studio/manifest-test.mjs` builds a one-triangle GLB with a 3-joint skin, 2 blendshapes, a 2 s clip and a PNG, and checks every field and every kind of broken budget, then that the tool exits 1 on a broken budget and 0 on the project's own.
- **Numbers:** 11 models, 0 over budget, 0.25 s. Rin04: 32.6 MB, 151,728 triangles, 183 joints, 45 clips, 36 blendshapes. Xiao (Frostblade): 31.3 MB, 336,540 triangles, 160 joints, 46 clips, 25 blendshapes, textures up to 4096 px. The old Xiao rig is still 2.0 MB with 47 clips.
- **Debt:** the manifest is written to `work/` (not in git), so it holds no history; versions are the sha256 per file. Budgets for the two big models allow 4096 px textures only on Xiao.
- **Status:** passed.
