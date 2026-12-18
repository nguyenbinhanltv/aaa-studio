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

## Loop 2: cost per move (VFX Studio)

- **Goal:** see what a move costs while it plays: frame time, draw calls, triangles, and whether anything compiles.
- **Changed:** `src/studio/perf.ts` (taps `scene.onAfterRender`, so `src/main.ts` is untouched), `src/studio/lab.css`, a "Hiệu năng" drawer with "▶ Đo tất cả" (plays every entry of the item in turn), "Xóa" and "Tải JSON"; `runFx` in `src/studio/studio.ts` now returns the move's record; `window.__studio.perf`. New test `tests/studio-lab.mjs` (port 14207).
- **Verified:** `npx tsc --noEmit`, `tools/test/deadcode.mjs`, `tools/test/docs.mjs`; `node tests/studio-lab.mjs work/studio-lab perf` on a build of the tree: every Rin and Xiao entry measured twice, each record has frames and draw calls, 0 programs linked on the second pass, the drawer shows 7 live numbers and the table. 114 s.
- **Numbers (headless, second pass):** frame p95 8.8–10.5 ms on every move. Draw calls 41–151, highest on the two Concerto entrances. Rin's dodge draws 1.02 M triangles (140 calls): its after-images redraw the 150 k-triangle body.
- **Found:**
  - On the first pass, moves link shader programs mid-move: Rin's dodge 13, chain 8, Echo Slam 2, entrance 2, Huyết nhật 1; Xiao's entrance 5, chain, E and Ephemeral 1 each. Xiao is in the game, so hers may be game hitches, unless the studio's own stage changes the light set. To check with `tools/test/probe-frame.mjs` in the game.
  - On the warm pass Xiao still has single frames of 34.8 ms (Ephemeral chain), 38.2 ms (entrance) and 33.9 ms (R). Rin has none over 10.8 ms.
- **Debt:** frame time is the interval between scene renders, so it includes everything in the frame; the per-move window ends on "nothing queued and no clip", which a looping effect after the clip would outlive.
- **Status:** passed.

## Loop 3: rig inspector (Character Workbench)

- **Goal:** look inside the subject's rig: skins, joints, blendshapes, sockets, and where each bone's weight lands.
- **Changed:** `src/studio/rig.ts`: skeleton overlay, sockets (hand, grip, weapon and socket bones, fingers left out), a bone weight heat map and a "dominant bone" segment view drawn by a second `SkinnedMesh` on the same skeleton (the game's materials are never swapped), and blendshape sliders whose values are held in `scene.onBeforeRender`, after the game has posed the frame. The tab bar was full, so the new tools share one "Lab" drawer with a row of sections (Hiệu năng, Rig). `choose()` resets the inspector. `window.__studio.rig`.
- **Verified:** type-check, dead code, docs; `node tests/studio-lab.mjs work/studio-lab` (perf and rig, 120 s): Rin's skeletons 183 and 84 joints and Xiao's 160, each equal to a skin in the asset manifest; Suhsin 115; all three overlays on, then off with 0 objects left; a blendshape held at 0.77 reads 0.77 after the game's frame. Screenshots in `work/studio-lab/shots/` (`rig-*.jpg`).
- **Found:** the first run listed Xiao's old 114-joint rig as visible: it is hidden with `layers.disableAll()` (`src/frostblade.ts`), not `.visible`. The inspector now skips meshes on no layer.
- **Numbers:** Rin: 35 skinned meshes, 36 blendshapes over 11 meshes, 6 sockets. Xiao: 78 skinned meshes, 25 blendshapes on `LFace`, 4 sockets.
- **Debt:** the heat map ignores custom vertex shaders (cloth or wind displacement in a body material), so a few panels of Rin's cloak show through. A held blendshape is let go when the item changes.
- **Status:** passed.
