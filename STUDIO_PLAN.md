# Studio plan: from game prototype to character, animation and VFX workbench

Written 2026-12-18 from an audit at commit `4832ff7`. The loop log is [STUDIO_LOOP_LOG.md](STUDIO_LOOP_LOG.md). The earlier Studio plan, whose part A is done, is `work/studio/PLAN-4.md`; this plan carries its parts B, C and D forward.

## 0. Ground rules that bind every loop

These come from `SESSION-STATE.md` and `AGENTS.md` and outrank anything below.

- `dist/` is built only when the user asks. Loops build into `work/<name>`.
- Writing or deleting files in `public/` needs the user's approval per change.
- No paid generation (Tripo, Dreamina, fal.ai). Tripo is not used at all.
- The game is silent while testing: tests run headless with `--mute-audio`; any visible tab is muted with `M` first and closed afterwards.
- 60–120 FPS, no frame over 17 ms in the game's tests.
- Other sessions (Claude and Codex) edit Xiao's files and `src/main.ts` in this same tree, often within the hour. New Studio work goes into new files under `src/studio/` and `tools/studio/`; edits to shared files are small, targeted and byte-exact (`src/main.ts` is CRLF); each commit holds only this plan's files.

## 1. Current state (audit)

### Modules

| Area | Where | Size |
|---|---|---|
| Game loop, input, camera, studio host | `src/main.ts` | 2,060 lines; 80 lines mention the studio, 29 tagged `studio-N` hooks |
| Fight state and rules | `fightstate.ts`, `combat.ts`, `skills.ts` | |
| Rin04 (Studio only since `ed0f902`) | `src/rin04/` (rig, motion, kit, shade, VFX `v2.json` + `keys.bin`) | separate chunk |
| Xiao | `team.ts`, `stringblade.ts`, `swordplay.ts`, `flysword.ts`, `spirit-jian.ts`, `sword-rig.ts`, `tsvk/`, `xiao-*.ts` | 1,476 + 1,687 lines in the two largest |
| Bosses and arenas | `boss.ts`, `foxboss.ts`, `foxchase.ts`, `foxarena.ts` | |
| Effects | `havoc.ts`, `impact.ts`, `fx.ts`, `qingvfx.ts`, `qingswarm.ts`, `blade-style.ts`, `src/rin04/vfx/` | 36 files with custom shaders |
| Picture | `render.ts`: WebGL2, composer, bloom, distortion field, SMAA, ACES, adaptive resolution | |
| Studio shell | `src/studio/` (12 files, 2,438 lines): item tree, camera presets, timeline with hit/swing ticks, VFX list, notes with screenshots, weapon stand, guide | separate chunk, `/studio` only |

### Assets

| Asset | Format | Size |
|---|---|---|
| Rin04 + W04 blade | `src/rin04/Rin04.glb`, meshopt, 183 bones, 45 clips | 33.4 MB, not in git |
| Xiao (Frostblade) | `public/assets/qingxiao-frostblade/qingxiao-frostblade.glb` | 32.1 MB, not in git |
| Xiao performances | `src/xiao-performance.glb`, `src/xiao-ultimate.glb` | 0.6 + 0.8 MB |
| Bosses | `boss_fox.glb`, `boss_fox_colossal.glb`, `dummy.glb` | 1.2 + 0.9 + 0.6 MB |
| Scenery, cameras, effect meshes | `env/sanctuary.glb`, `cinematics.glb`, `vfx/vfx_meshes.glb` | |
| Rin VFX data | `src/rin04/vfx/data/keys.bin`, `v2.json` | |

There are no Spine 4.1 assets in the repository and no runtime for them; the renderer is WebGL2 only (no WebGPU path). Both stay out of scope until an asset or a target exists; the manifest (loop 1) has a `kind` field ready for them.

### Coupling and risks

- **Studio ↔ game:** the studio drives the game only through the `StudioHost` interface (`src/studio/studio.ts`), built inline in `main.ts` (lines ~1874–2050), plus window handles (`__fox`, `__qa`, `__qingQA`, `__flySword`, `__qingSwarm`). The hooks themselves (`studio-1` … `studio-9`) are spread through the frame in `main.ts`. Good boundary on the studio side, scattered on the game side.
- **UI ↔ loop:** the game's dev panel is DOM moved wholesale into the studio's drawers by element id, so renaming an id in `index.html` silently empties a drawer.
- **Memory:** 202 allocations of meshes, geometries and shader materials in `src/`, 3 `dispose()` calls. That is by design (pools built once, see `docs/architecture.md`), so the risk is anything built per use. The studio builds per use in two places: the weapon stand and note screenshots. No measured leak.
- **Missing measurements in the studio:** no frame cost, draw calls or program count per move (plan C6); no view of the skeleton, weights or blendshapes (C5); no foot-slide or root-motion read-out; cancel windows and hit-stop are in the data (`src/rin04/kit.ts`, Xiao's clip meta) but not on the timeline (C4).
- **No asset manifest:** sizes, bone counts and clip lists are checked piecemeal (`tools/test/docs.mjs` counts clips and triangles for the docs, `tests/combat-assets.mjs` checks clip names). Nothing records a version or a budget per asset.

## 2. Target architecture

```
                         +-------------------- Studio shell (src/studio/studio.ts) ------------------+
 game engine (main.ts) --| StudioHost (existing)  + scene.onBeforeRender/onAfterRender taps (new) |
                         +--------+------------------+-------------------+-----------------------------+
                                  |                  |                   |
                     Character Workbench     Animation Lab          VFX Studio
                     camera.ts (presets)     timeline.ts (scrub,    fxlist.ts (moves)
                     stage.ts (lookdev bg)     speeds, ticks)       perf.ts   (new: cost per move)
                     rig.ts (new: bones,     motion.ts (new: root   shaderlab.ts (new: uniforms,
                       weights, blendshapes,   trail, foot lock,      presets, uProgress scrub)
                       sockets)                skate metric)        replay check (new: fixed-step
                     weapons.ts (stand)      gameplay ticks (new:     determinism)
                                               cancel, hit-stop)
                                  \__________________|___________________/
                                           window.__studio (tests, tools)
 tools/studio/manifest.mjs (new) --> work/studio/asset-manifest.json, budgets in tools/studio/budgets.json
```

### Contracts

- **StudioHost** stays the only way the studio changes game state. New read-only tools take what they need from the scene graph (visible `SkinnedMesh`, materials) and from two render taps on `host.scene` (`onBeforeRender` to apply overrides after the game has posed the frame, `onAfterRender` to read `renderer.info`), so they need no new hooks in `main.ts`.
- **`window.__studio`** is the test and tool surface. Each new tool adds one namespaced object (`perf`, `rig`, `motion`, `shader`) with plain-data results, so Playwright tests can assert numbers.
- **Asset manifest** (`work/studio/asset-manifest.json`, schema `studio-manifest/1`): per asset path, kind, bytes, sha256, glTF extensions, meshes, triangles, skins and joint counts, morph targets by mesh, clips (name, seconds, channels), textures and their sizes. Budgets in `tools/studio/budgets.json` (bytes, joints, triangles, required clips); the tool exits 1 when one is broken.
- **`uProgress`**: effects that expose a `uProgress` uniform (`blade-style.ts`, `sword-rig.ts`, `tsvk/heaven.ts`) are scrubbable by the shader lab; that is the shared contract for "where in its life is this effect".

## 3. Loop roadmap

Every loop: type-check (`npx tsc --noEmit`), `tools/test/docs.mjs`, `tools/test/deadcode.mjs`, then its own check below. Browser checks run on a build in `work/studio-lab` with `tests/studio-lab.mjs` (new, headless, muted, port 14207). The full `tests/studio.mjs` runs at the end of the core plan.

| Loop | Pillar | Scope | Files | Risk | Pass when |
|---|---|---|---|---|---|
| 1 | Asset pipeline | GLB manifest and budget validator (pure Node, no dependency) | `tools/studio/manifest.mjs`, `tools/studio/budgets.json` | none (reads only) | parses every GLB in `public/` and `src/`; Rin04 reports 183 joints and 45 clips; exits 0 on the tree and 1 on a broken budget; runs under 10 s |
| 2 | VFX Studio | Cost profiler: frame ms, draw calls, triangles, programs, geometries and textures, live and per move; "Hiệu năng" drawer | `src/studio/perf.ts`, wiring in `studio.ts`, CSS | low | every Rin and Xiao move reports a record; 0 shader programs linked during any move after one warm pass; game at `/` loads no studio code |
| 3 | Character Workbench | Rig inspector: skeleton overlay, joint, skin and blendshape counts, bone weight heat map, blendshape override sliders, sockets | `src/studio/rig.ts` | medium (a skinned overlay shares the skeleton) | joint counts equal the manifest's; weight view on and off leaves no extra object; blendshape override reads back |
| 4 | Animation Lab | Motion lab: root trail, foot height and foot-slide graph, foot-skate metric per clip, batch scan | `src/studio/motion.ts` | medium (reads bones by name) | a metric for every clip of Rin and Xiao; idle clips slide under 2 cm/s |
| 5 | Animation Lab | Gameplay ticks on the timeline: cancel (next) frame and hit-stop for Rin04 and Xiao | `timeline.ts`, `studio.ts`, one line in `main.ts` | low | tick counts equal the kit data |
| 6 | VFX Studio | Shader lab: uniforms of visible shader materials, live edit, presets in localStorage and as JSON, `uProgress` scrub | `src/studio/shaderlab.ts` | low | an edit reads back, reset restores, a preset round-trips |
| 7 | VFX Studio | Deterministic replay: fixed-step mode and a two-run frame comparison of one move | `src/studio/perf.ts` or new file, test | medium (game clocks outside the step) | two runs of a Rin move differ by less than a set pixel budget at the same frame |
| 8 | Integration | "Vào trận" button (plan B3), docs (`docs/studio.md`), full `tests/studio.mjs` and `tests/cutscenes.mjs` on the final build | `studio.ts`, docs | low | both tests green |

After loop 8 come self-proposed loops, logged with their rationale in the loop log.

### Deferred on purpose

| Item | Why not now |
|---|---|
| C1 reference video beside the timeline | An untracked `tests/fixtures/ref-sync.webm` appeared at 23:24 today: another session may be building it. Revisit once it lands or the folder goes quiet. **Done as part C1** (2026-12-19), once the folder had been quiet for eight hours and no code used that file: the "Tham khảo" drawer, `src/studio/refvideo.ts`, with its own fixture `tests/fixtures/studio-ref.webm`. |
| B1, B2 Xiao's blades and full move list | Another session is changing Xiao's swords (`flysword.ts`, `spirit-jian.ts`, `sword-rig.ts`) right now; plan B1 already says to wait. **Done as parts B1 and B2** (2026-12-19), the sword files quiet since 23:06: her spirit jian and the R's great sword on the stand; the air string, Plunge and Heaven's Reckoning in the VFX list; the R's four beats on the timeline. Not yet: a parry entry (needs an enemy's gold attack) and the departure (needs someone to swap in). |
| D1 load per item | Needs the fight loop to start without both fighters: large change to `main.ts` while others edit it. **Done as part D1** (2026-12-19), narrower: a Studio opened on Qingxiao's own items loads no Rin (56 MB instead of 108) and opens again with Rin when a Rin item is chosen. Qingxiao still loads on every page: the fight is built round her party. |
| D2 the 35.6 MB 00GameDevs page | Lives in `public/`, which needs approval. |
| D3 gather the 29 `studio-N` hooks behind one object | Same file contention as D1. The new tools avoid adding hooks instead. **Done as part D3** (2026-12-19): the Studio's state in `src/main.ts` is one object, `studioCtl`, and the fight's frame calls four hooks (`studioBefore`, `studioTick`, `studioHold`, `studioHide`) defined beside it. |
| Spine 4.1, WebGPU | No assets and no renderer path in the repository (see the audit). |
