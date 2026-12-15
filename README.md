# Vesper • Resonance Training

A single-opponent WebGL2 training arena. Use Node 22.12+ and a current desktop browser with hardware acceleration. Run `npm install` then `npm run dev`. The game loads its GLBs, shaders, and mesh decoder locally. No Tripo credentials or Blender installation are needed for play.

## First drill

1. Tab locks the camera. E closes the initial gap. Click in rhythm for the four-hit sequence. Q summons a second attacker without locking movement.
2. Fill the five red segments with hits and timed defenses. Use F or hold left click for 320 ms at full charge. R triggers the three-wave Liberation.
3. Press T for alternating attacks. Dodge in the last third of a second before the red pulse, then click to counter. Attack as the two golden circles meet. A depleted gold vibration bar gives a 3.6-second break and increased damage.

| Input | Action |
|---|---|
| WASD | Move relative to camera |
| Shift / right mouse | Dodge, hold Shift to sprint afterward |
| Alt + mouse | Orbit without attacking |
| Tab / middle mouse | Toggle target lock |
| Left click | Melee, counter, parry |
| E / Q / F / R | Dash / Echo / Forte / Liberation |
| T / X | Combat test / reset the fight (replays the boss intro) |
| C / M / H | Palette / mute / pause and controls |
| B / 2 / 3 / 4 | Preview a boss cutscene: Intro / Phase 2 / Clash Finisher / Victory |
| Space / Esc | Skip the running cutscene (not the 2.2 s finisher) |
| F or E after a vibration break | Blade Clash finisher, while the `F · FINISHER` prompt shows |
| Enter | Rematch from the Victory card |

## Implementation

- `src/main.ts` handles combat states, queued attacks, hit timings, the dummy cycle, input, and spring-arm framing. Real time drives hitstop and camera recovery. Scaled time drives movement, skills and effects. Parts of `start()` are split out into modules that receive what they use once, in a context object: `src/combat.ts` (hits on the enemy, parries, the hero being struck, defence), `src/skills.ts` (the input attempt, the melee chain and the E/Q/F/R abilities) and `src/rinclassic.ts` (Rin's classic moves: strike, fire, cleave, flurry, shatter burst, the Echo summon and its channel). The fight state they share with `main.ts` is the `S` object, typed `FightState` in `src/fightstate.ts` with the shared constants; per-clip timing read from the clip events (last hit, blade windows, chain cancel) is in `src/cliptiming.ts`. The Sovereign form (`src/dualform.ts`) is split the same way: its attack moves are in `src/formstrike.ts`, Skyrend's finale in `src/formfinale.ts`, and the state they share is the `F` object (`FormState`, `src/formstate.ts`, with the form's constants and `freshCore`). `work/cleanup/split-group.mjs` does such a split (TypeScript language service, symbol-based renames).
- `src/actors.ts` loads the models, patches lit materials for cel shading, and plays the 19 clips baked into `hero.glb` through a `THREE.AnimationMixer` (see "Combat animation" below). `src/clips.json` holds each clip's event timeline and root-motion curve.
- `src/world.ts` builds the arena and sky with seeded geometry, merged batches, procedural paving and shader weathering. `src/render.ts` owns shadow mapping, bloom, lens effects, ACES output and adaptive resolution.
- `src/fx.ts` pools wave layers, spark instances and damage labels, and samples the moving blade endpoints. `src/havoc.ts` holds the skill VFX building blocks (see "Havoc VFX" below). `src/theme.ts` defines Havoc, Glacio and Spectro. `src/ui.ts` and `src/sound.ts` handle HUD state and audio (see "Audio: synthesized effects, file music").

## Asset pipeline

Original Tripo Smart Mesh P1 outputs were decoded for Blender 5.3, normalized to meters, aligned to local +Z forward, then repacked using Meshopt. The requested A-pose was converted to a T-pose by the auto-rig. The rig retains its T bind pose and starts the game in a relaxed combat pose.

| Local asset | Triangles | Albedo | Notes |
|---|---:|---:|---|
| public/assets/hero.glb | 18,285 | 2048² | 1.70 m, Mixamo-style biped with a `Root` bone, `weapon_socket` → `blade_hilt` / `blade_tip`, 19 clips sampled at 60 fps |
| public/assets/blade.glb | 2,922 | 1024² | Separate prop, blade_hilt and blade_tip |
| public/assets/dummy.glb | 11,708 | 1024² | Hover and flinch driven by scene transforms |

## Checks

`npm run build` type-checks and bundles to dist. `node tests/stress.mjs` (after a build) fires Echo, Forte and Liberation on top of each other three times and fails on any frame over 17 ms. `node tools/capture.mjs <dir> [combo,run,dodge,resonance,echo,forte,liberation,intro,counter]` films each move at 20 % speed for review; `?rate=0.2` in the URL does the same by hand. `npm test` builds, launches a temporary Vite preview and runs the combat smoke test in installed Chrome via Playwright Core. The test reports animation-frame intervals, verifies defense outcomes and cooldowns, and checks for browser and HTTP errors. Performance depends on GPU, display refresh and resolution.

## Maintenance

- **History:** a local git repository (no remote) holds `src/`, `tools/`, `tests/`, `public/` and the docs. `work/`, `dist/`, `exports/`, `/assets/` and `*.blend` stay out of it (`.gitignore`).
- **Changes and undo:** edit files directly and commit each change on its own; undo with git. The older `tools/patches/wire-*.py` scripts (exact text swaps with `--remove`) are frozen at tag `patches-frozen`: see `tools/patches/FROZEN.md`.
- **Full test gate:** `bash work/cleanup/suite.sh <name> [build|nobuild]` type-checks, builds into `work/<name>` (not `dist/`), then runs combat-assets, smoke, team, dualform, kaede, kaede-step6, cutscenes and studio (the character studio at `/studio`) headless and muted. The log goes to `work/cleanup/<name>.log`. Wrap perf runs in `bash work/studio/locked.sh …`. One test run at a time on this machine.
- **Load and frame probes:** `node work/cleanup/loadtime.mjs work/<name> [runs] [mbps]` (throttled cold load), `node work/cleanup/probe-frame.mjs [devUrl]` (shader programs linked mid-fight, texture uploads per frame; it should report 0 programs), `node work/cleanup/profile.mjs [devUrl]` (CPU self time per frame by file and function).
- **Asset compression** (`node tools/optimize-assets.mjs`, `--check`, `--remove`): only colour textures become WebP. Do not quantize positions or run gltfpack/meshopt on the character, weapon or VFX models: shaders read `position` in metres and the custom `_CORE`/`_FINISH` attributes, and those tools break them without any error. `index.html` preloads the big GLBs.
- **Warm-up:** every material is compiled under the loading screen (`render.ts warmup()` also compiles hidden objects; each character and effect module has `warm(on)`). Give a new effect or character a `warm()` and check it with `probe-frame.mjs`.
- **Where work stands:** `SESSION-STATE.md` (decisions, what shipped, what is open) and `work/cleanup/PLAN.md` (the clean-up plan and its progress).

## Visual and motion overhaul

- `grove.ts` builds instanced leaf clusters, shadow casters, wind-driven grass, and falling leaves. Dashes and shockwaves feed a four-event disturbance buffer. `world.ts` handles atmospheric depth, stone wear, sunlight and the engraved floor.
- `surfaces.ts` handles character shading and contact shadows. Cloth, hair and hand movement use weighted vertex displacement on the existing meshes. `motion.ts` provides the closed-form spring used by the camera and secondary animation.
- `parry.ts` draws the converging ring. The blade trail in `fx.ts` samples 140 ms of hilt/tip history and reconstructs a 64-segment Catmull-Rom ribbon. Bloom uses HDR brightness selection. SMAA smooths the final image before ACES output.
- Audio is rendered to reusable buffers offline at startup. Live playback starts on interaction. A hidden warm-up render covers the trail, shockwaves, sparks, afterimage, Echo and parry.
- Run `npm test` without screenshots for timing. The smoke test reports browser animation-frame intervals (not GPU timings), including the slowest frame, and records HUD state for intervals longer than 17 ms. Set SCREENSHOTS=1 to save gameplay stills in work/ during a separate run.

## Combat feel pass

- **Camera** (`view` in `src/main.ts`): lock-on slides the focus toward the construct and lengthens the boom with spacing, so Rin stays on the left third and the target on the right third. Echo, Forte and the area waves pull the camera back. The Resonance Skill dash and the Dodge Counter lunge widen the FOV briefly. Liberation follows a seven-key Catmull-Rom path: a low close-up, a side sweep, an over-the-shoulder reveal, two wide crane orbits, then back to gameplay. Every key and every sampled point is kept above the floor and inside the parapet ring (`ARENA`, `FLOOR`).
- **Impact**: per-contact hitstop is authored in `anim-events.json`, from 50 ms for Combo 1 to 98 ms for Liberation. Camera trauma is a directional screen-space spring along the hit and swing direction, plus trauma² jitter and roll that keep running during hitstop. The construct gets a rim flash that holds through the freeze and an under-damped knockback/sway spring (`Recoil` in `motion.ts`). `fx.kick` throws pooled dust puffs and maple leaves (two instanced draws) on dashes, dodges, slams, the Echo landing and the Liberation touchdown.
- **Input**: presses that arrive during a committed move are buffered for `BUFFER` (180 ms; hitstop does not count) and fire on the first legal frame. This covers attacks, dodge and skills, including cooldowns that are about to end. Parry still needs a live press. The first attack after a Perfect Dodge skips its wind-up and lunges immediately.
- **Audio** (`src/sound.ts`): slashes and hits pick from pre-rendered variants without repeating the previous one, with random pitch and gain. Perfect Dodge runs a resonant low-pass sweep for the duration of the slow-down (`dilate`). Parry layers inharmonic metallic partials with detuned twins, a clang transient and a sub-bass thump. Liberation plays a 1.1 s build-up that is cut into a drop on the first wave. A bus compressor keeps stacked layers from clipping.
- **HUD cost**: Chrome rasters and composites the DOM HUD on the GPU process (Skia Graphite), so HUD changes can stall frames even when WebGL is idle. The skill "ready" cue is now a paint-only outline ring, because the old scale bounce caused a reproducible ~80 ms stall. Damage labels, gauge fills, `#notice`, `#target` and `#lock` each keep a compositor layer for the whole session. Labels are hidden with opacity, and lock/target with visibility instead of `display: none`. The HUD only writes styles that changed. The warm-up shows labels partly faded, and the loading screen is 99 % opaque so the HUD under it is still composited and its pipelines compile during loading. Together these cut HUD raster time during combat from about 82 ms to 20–27 ms per second, and the largest raster task from about 20 ms to under 3 ms.

## Combat animation

- **Authoring** (`tools/blender/`): `rin_rig.py` adds `Root`, `weapon_socket`, `blade_hilt` and `blade_tip` to the rig and solves poses from a compact description (hips, spine twist, foot and hand targets, one blade direction) with analytic leg and arm IK and wrist limits. `rin_clips.py` keys the clips and exports them. Run it headless: `blender -b --python tools/blender/rin_clips.py` writes `tools/blender/out/hero-anim.glb`, `rin_combat.blend` and `src/clips.json`; pack the GLB with `gltf-transform meshopt` into `public/assets/hero.glb`. `sheets.sh` renders contact sheets of any clip.
- **Clips** (26): `Idle_Graceful`, `Run_Start`, `Run_Loop`, `Sprint_Loop`, `Run_Stop`, `Run_Stop_L`, `Turn_Pivot_180`, `Combo_1`–`Combo_4`, `Dodge_Forward`/`Back`/`Left`/`Right`, `Dodge_Counter`, `Skill_Resonance`, `Skill_Echo`, `Skill_Forte`, `Ultimate_Liberation`, `Parry_Deflect`, `Hit_React`, `Intro_Draw`, and the three paired cutscene clips `Phase2_Brace`, `Clash_Finisher`, `Victory_Sheathe`. Rin has no cloth or hair bones, so coat and hair stay on the vertex-shader displacement in `surfaces.ts` and never fight the keyed torso.
- **Playback** (`src/actors.ts`): the run and sprint loops play in phase and are mixed by ground speed, at the stride rate that covers that much ground per cycle, so feet match ground speed. One-shot clips are scrubbed by the gameplay clock (`action.time = p * duration`), so hitstop and slow motion freeze the pose with the game. Each one-shot has two action instances so a clip can blend into itself. Blends are short weight fades (45–160 ms) normalised to sum to one; this is cross-fading done by hand with `setEffectiveWeight` rather than `crossFadeTo`, because chained cancels otherwise leak the bind pose. `Skill_Echo` is an additive upper-body layer, so Q never interrupts movement or attacks.
- **Timeline** (`src/clips.json`, `fire` and `step` in `src/main.ts`): every clip carries events at normalised time 0–1 (`swing`, `hit`, `leap`, `land`, `coil`, `surge`, `charge`, `cancel`, …). They trigger hitboxes, VFX, hitstop and sound on the frame the blade lands. `cancel` opens the dodge/skill/next-attack window. The `Root` translation track is stripped at load and replayed onto the character from the clip's forward-travel curve, scaled to the gap, so lunges match the footwork.

## Rin: character craft and fluid motion

Rin is one generated skinned mesh with a Mixamo-style skeleton: no shape keys, no separate head, eye or hair mesh, no cloth bones. Everything below works within that.

- **Right leg** (`RIGHT_LEG`, `Rig._repair_leg` in `rin_rig.py`): the mesh stands with the right foot a step ahead of the left, but the auto-rig left the right knee, ankle and toe straight under the hip, about 18 cm behind the leg, and smeared that leg's weights from thigh to toe, so it bent like a hose. The rig now moves those three joints to where the leg is in the mesh and deals each vertex's leg weight out again along the corrected chain: thigh, shin, foot, toe tip, with short blends at the knee and ankle. The left leg is untouched. Clips are baked from foot targets, so they did not need re-keying.
- **Skin weights** (`Rig._smooth_weights` in `rin_rig.py`): at load the rig relaxes the weights around the shoulders, clavicles, waist, hips, upper thighs, elbows and knees. Each pass moves a point's weights toward its neighbours' mean, fading with distance from the joint. Vertices split by UV seams are solved as one point, and every vertex keeps at most four normalised influences. About 1,340 of 9,343 points change. `RIN_RAW_WEIGHTS=1` skips the pass, for before/after contact sheets.
- **Clavicles and hands** (`Rig.solve`): the clavicle takes a share of the arm's direction that grows as the arm rises above the shoulder line or reaches across the chest (14 % at rest, up to 42 %). Fingers are posed per digit. The sword hand clamps with the last two fingers and rides the index slightly open. The guard hand is open, graded from index to little finger and fanned; the `grip` channel closes it.
- **Clips** (`rin_clips.py`, 60 fps): `Idle_Graceful` is two breaths over one slow weight shift onto the rear hip, with the blade and guard hand trailing the chest. `Run_Start` drives off the rear leg into the run cycle's right-foot strike. `Run_Stop` (caught on the right foot) is a grounded half-step into the stance; `Run_Stop_L` (caught on the left) digs that foot in and slides. `Turn_Pivot_180` sits back against the old momentum and turns over the planted foot. `Dodge_Back`, `Dodge_Left` and `Dodge_Right` are the glide of `Dodge_Forward` along another line while she keeps facing the target.
- **Combo recoveries**: each `Combo_N` keeps its strike timing in seconds and gains a tail built by `settle()`: the body arrives over its final footing first, the blade finishes a full turn (`ROLL_BACK` over the shoulder, `ROLL_FRONT` under and round) and the guard hand floats back on its own clock. The next attack still cancels from the clip's cancel point (about 0.42 of the clip); movement cancels the tail from `TAIL` (0.65) in `main.ts`; doing nothing plays it out.
- **Locomotion** (`src/locomotion.ts`): idle → `Run_Start` → loop → `Run_Stop`/`Run_Stop_L`, with `Turn_Pivot_180` when the stick reverses by more than about 130° at speed. Start, stop and pivot move her by their baked root curves, scaled to her speed, so planted feet stay put. The loop moves her at a critically damped speed (`Spring`, ω 7.5) between 4.6 m/s and 7.9 m/s. The stop is chosen by which foot is about to carry her weight (`stride()` in `actors.ts`). A dodge hands back to the loop at run speed.
- **Dodges**: with lock-on she keeps facing the construct and the input picks forward, back, left or right (back with no input); the clip's root distance is applied along the exact input direction. Without lock-on she turns and dashes forward, as before.
- **Procedural layers** (`src/posture.ts`, applied after the mixer and before foot IK and the spring chains, about world axes): banking leans the whole figure from her feet into a turn in proportion to yaw rate, the torso further, the pelvis leading and the chest lagging, with the head levelled; drive pitches her forward while gaining speed, back while braking and on the first frames of a forward dodge; look-at shares a clamped (±63° yaw, −20°/+24° pitch), damped turn between upper spine, neck and head toward the locked target, and lets go when it is behind her or the lock is off.
- **Feet** (`footLocks` in `src/secondary.ts`): after those layers, any ankle below the floor height is lifted back with the same two-bone solve that holds the planted feet.
- **Spring chains** (`TIERS` in `src/secondary.ts`): coat tails are heavy (stiff, slow, little wind), hair is light (high drag, floats on gusts), ribbons are long and under-damped. Colliders are five capsules: lower torso, ribcage, pelvis (hip to hip) and both thighs. The chains are pushed by her real ground velocity as a vector, so a backstep throws them forward and a side slip sideways, and by an arena breeze with slow swells and occasional gusts.
- **Face** (`src/surfaces.ts`): the vertex positions are quantized, so `headRest` takes them to her rest pose in metres and `headTurn` carries head-space directions to the world. Skin on the head is lit from a smooth, front-flattened ellipsoid instead of the mesh's own lumpy normals, which gives one clean cel step. The eyes are paint on that surface, so the lids are drawn in the shader: `face.x` shuts them (a blink every 2.4–5.8 s, sometimes double), `face.y` narrows and slants them as a strike commits (0.5 for attacks, 0.9 for Forte, 1 for Liberation), and `face.z` lights the irises.
- **Hair and rim**: two soft anisotropic bands (Kajiya-Kay, tangent down the head, shifted per strand) replace the fixed ring highlight, and the rim light gains one crisp Fresnel line on the sun side.
- **Anim Inspector** (debug panel, `I`): a close orbit camera on Rin (drag to orbit, wheel to move in, `Face` for a portrait), playback at 1.0×, 0.5× or 0.25×, and one-click previews: idle, run/stop, sprint, pivot, figure of eight, the full chain, each combo, the four dodges in turn, counter, parry and the four skills. `node tools/inspect-rin.mjs <dir> [run,sprint,pivot,eight,chain,dodge,skills,cancel,look,face]` films them at quarter speed.

## Rig QA

`npm run build && node tools/rig-qa.mjs [scenario,…|all] [fps,…] [--verbose] [--trace=t0-t1] [--bones=A,B]` steps the real game at a fixed frame time (60, 120 and 240 by default) through `?qa`, which hands the page's own `tick` to the test instead of starting the frame loop. Scenarios: `loco` (idle, run, 180° turn, stop), `sprint`, `stutter` (run and stop tapped), `mash` (attack spammed), `cancel` (a dodge cutting into each strike and skill), `skills` (E, Q, F, parry, R) and `stall` (a 0.6 s frame, as after a tab switch). It reports:

- **pops**: a bone whose turn in one frame stands out from the frames either side of it. Read it at 240, where a clip's own keys are spread over four frames and what is left is blending; at 60 it also counts every fast authored key.
- **freeze drift**: how far any bone moves while hit-stop holds time at zero.
- **blend**: the weight sum, how many clips are mixed at once, and the longest a part-weight is held.
- **feet, root, blade**: slide of a planted foot, jumps of the root, and the distance between the tip the effects read and the tip bone.
- **cloth**: how deep coat, hair and ribbons go into her body, and how often they reverse.

`node tools/glb-quats.mjs <file.glb>` counts rotation keys that are not on their neighbour's side of the sphere, in packed files too; `tests/combat-assets.mjs` fails on any.

What the audit changed:

- **Export**: every rotation track is made hemisphere-continuous after export, and the pack no longer undoes it. Toes spring straight over a few keys instead of in one. The ball of the foot, not the ankle, is what a running stride keeps still, and `Run_Start` pushes off at the speed the root moves.
- **Blending** (`src/actors.ts`): a clip replayed while its last instance is still fading takes the instance with the least weight, never the one in use. The bones the procedural layer turns are put back to the mixer's pose before each update: the mixer only writes a bone whose value changed, so on a held pose (hit-stop, the end of a clamped one-shot) the lean and look-at were being added to their own result.
- **Foot plants** (`src/secondary.ts`): a plant is an offset from the clip's foot that fades in and out, where it used to be dropped in one frame at 36 cm. It follows her while she whips round to face a target, lets go as the clip lifts the foot, and a straight leg keeps its knee pointing where it last did.
- **Locomotion** (`src/locomotion.ts`): start, stop and pivot clips are scaled in time, not distance, so the feet still match the ground when she starts from a different speed.
- **Blade** (`src/main.ts`): effects spawned on the blade by a clip event wait until that frame's pose exists; they were being placed where the previous frame drew the tip (45 cm behind on the Resonance skill's coil).
- **Cloth** (`src/secondary.ts`): shins, upper arms, forearms and the skull are colliders too, and each drawn vertex of a strip, not only its centre line, is kept out of her.

Left as authored: the sword hand turns 140° to 175° in one key where the blade crosses the line of the forearm (`Combo_2` f33, `Combo_4` f55, `Skill_Resonance` f10, the first key of each dodge), and a dodge that cuts into a strike blends two sword-arm poses about 180° apart, which shows as a one-frame turn of the hand at 240. Limiting either bends the blade off its keyed path.

## Havoc VFX

### Combat asset pipeline

- Run `blender -b --python tools/blender/rin_clips.py` from the project root with `work/hero-clean.glb` available. The rig evaluates `combat_timing.py` before the analytic two-link IK bake. Pack with `gltf-transform meshopt tools/blender/out/hero-anim.glb public/assets/hero.glb --level medium`: the default level's quaternion filter stores every key with its largest part positive, which undoes the hemisphere pass the export ends with (110 keys in the last pack). Keep `src/clips.json`, the GLB and `public/assets/anim-events.json` together.
- The velocity curve uses rows of normalized time, forward m/s and lateral m/s. Each interval uses its left sample. Hit windows have a single contact on entry. Motion blur uses two rendered frames, including during hitstop. Null smear windows indicate independent effects such as Echo. Resonance shatters 120 ms after the dash contact on the presentation clock.
- `src/secondary.ts` applies residual foot IK when the runtime changes the lunge distance. Six 12-link chains drive the ribbons, split tails and hair, with capsule projection and motion fed back into the skinned mesh and shadows. The solver releases unreachable plants instead of stretching legs.
- Run `blender -b --python tools/blender/vfx_kit.py` and `python tools/bake_flipbooks.py` with NumPy and Pillow. The seven meshes use UV0 for flow and COLOR_0 for edge coverage. Each 1024×1024 atlas contains sixteen 256×256 tiles, ordered left to right from the top. RGB stores energy, opacity and erosion. The separate ripple normal drives a signed half-resolution displacement buffer on layer 7.
- `src/impact.ts` pools 38 sets of ink, light and refraction meshes. `src/curl.ts` shares static random seeds across six GPU emitters of up to 3,072 instances each. The composer's post shader reads the displacement buffer only when the layer is active. Bloom threshold is 1.77 in linear HDR.
- `FlipbookVFXMaterial` picks its look per effect with the `mode` uniform, so every pooled mesh shares one program: 1 smoke puff, 2 pressure dome, 3 obsidian splinters (black body, lit only on glancing facets and where an arc crosses), 4 floor decal, 5 frequency bolt, 6 funnel (three thin strokes per blade instead of one broad band). `kit.wake` throws a low crescent behind a dodge; the two-frame `kit.smear` is kept for blade strikes, where the tip has an arc to follow. The Liberation funnel opens upward from the blade tip so the cut-in close-up stays readable. The Echo's mist is emitted per second, not per frame.
- Both generators are deterministic: re-running `vfx_kit.py`, `bake_flipbooks.py` and `rin_clips.py` reproduces the shipped files byte for byte. Review a change with `node tools/capture.mjs <dir> [scenario,…]`, which films each move at 20 % speed.
- `node tests/combat-assets.mjs` checks the clip and event names, integrated travel, time bounds, contact and smear windows, mesh attributes and atlas sizes. The live browser suites also load the assets and compile the materials.

The remaining pooled shader layers in `src/havoc.ts` support the baked kit.

| Shader | Used for |
|---|---|
| Flipbook arc pair in `impact.ts` | Twisted blade sweeps, two-frame smears and erosion |
| Cut | Camera-facing light-lines and jagged spatial tears with a void interior and Fresnel-bright lips |
| Decal | Tacet sigils, radial floor fractures, linear ground splits, sky sound-wave halos, anticipation glow; noise-threshold dissolve |
| Pillar | Havoc columns and the Forte eruption |
| Sphere | Perfect Dodge time-dilation ripple, aura bursts |
| Shard | Obsidian/crystal fragments and the Forte wing shards at Rin's back |
| Mote | Spark streaks, embers, ink droplets, maple petals (1,200 instances, with attractors and swirl) |

`src/actors.ts` adds a skinned "spirit" shader for the ink afterimages (E), the crystalline dodge hologram and the spectral Echo. `src/render.ts` adds two screen-space shockwave distortions, a 1–2 frame monochrome or crimson impact flash and the eclipse grade; `src/world.ts` adds the eclipsed sky. Recipes per move live in `strike`, `flurry`, `cleave`, `fire` and `summon` in `src/main.ts`.

## Boss cutscenes

`bossCutsceneDirector` in `src/boss.ts` owns the fight's story: staging, triggers, the phase, and what each timeline beat does. The four sequences are plain data in `src/cinematics.ts` and play in-engine on the live rigs.

| Sequence | Trigger | Length | Shots | Actor tracks |
| --- | --- | --- | --- | --- |
| `BOSS_INTRO` — Boss Awakening | Start, Reset Fight, rematch, B | 4.5 s, skippable | `Intro_Dolly` Blender camera track low across the floor toward the torii → orbit that follows the construct, 40°→34°, with the title card → CUT to a 24° telephoto of Rin with rim light → swing behind her into the gameplay rig | Rin `Intro_Draw`, construct `Boss_Awaken` |
| `PHASE2` — Enrage | Once, when the construct's health reaches 50 % (2) | 4.0 s, skippable | Low angle under the construct as it rises → wide for the shockwave → CUT to a low angle on Rin bracing and sliding → wide reveal of the eclipse arena | Rin `Phase2_Brace`, construct `Boss_Enrage` |
| `CLASH` — Blade Clash Finisher | F or E within 3 s of a vibration break (3) | 2.2 s, not skippable | Side-profile lock at 30°→27° → CUT to a low aerial at 56°→62° with a 10°–14° Dutch roll → impact frame → wide knock-back | Rin `Clash_Finisher`, construct `Boss_Clash` |
| `VICTORY` — Defeat | Health reaches 0 (4) | 3.6 s, skippable | 0.15× on the killing blow → orbit that follows the construct while it dissolves → slow 27°→24° telephoto orbit of Rin's flick and sheathe against the torii → Victory card | Rin `Victory_Sheathe`, construct `Boss_Fall` |

- **One timeline, many tracks**: besides shots, a sequence has curves (`bars`, `world`, `hero`, `domain`, `exposure`, and named `values` such as `eclipse` and `dissolve`) and a sorted list of `beats`: `hero` clip, `boss` rig track, `vfx`, `sfx`, `impact` frame, `ui` overlay, `cue`. The director dispatches beats to the game; `shot.follow` keeps a shot anchored on an actor that the sequence itself is moving; `shot.light` raises the two-point hero lights and `shot.tint` colours the rim.
- **The construct's performance**: its model is one unskinned mesh, so `cam_rig.py` keys two more Empties, `boss_rig` (body position, rotation, scale) and `boss_hands` (each gauntlet's reach, their spread, and core power in `scale.x`). `actors.ts` layers the sampled pose over the procedural hover; the vertex shader moves the gauntlets. Tracks: `Boss_Awaken`, `Boss_Enrage`, `Boss_Clash`, `Boss_Fall`.
- **Safe staging**: `stageAnchor()` in `cutscene.ts` places the pair facing each other at the sequence's spacing, keeping the line between them, and slides the whole strip (including the room each actor travels during the sequence) inside the 10.6 m inner ring, clear of the rocks and the torii pillars. The move happens under the opening impact frame.
- **Hand-over and skip**: while a boss sequence runs Rin is invulnerable, the construct's telegraphs are cleared and its attack timer is frozen, hits still in flight do not land, the letterbox closes and the HUD fades. Space or Esc drops the remaining beats and applies the sequence's end state (positions, phase, lighting, health, overlays) in one place, `finish()`, the same function a full playthrough ends in. The camera then blends into the gameplay rig on a critically damped spring.
- **Phase 2**: `eclipse` (0..1) drives the `phase2` uniform shared by the sky, fog, ember, masonry and floor shaders (crimson-amber horizon, faster embers, pulsing floor runes), the sun and ambient colours in `world.ts`, and the construct's `aura` uniform (wider, hotter cracks). Its attack tempo is 1.4×. The state stays until the fight is reset.
- **Dissolve**: the construct's material in `surfaces.ts` discards fragments against a noise field as `aura.x` rises, with a hot rim at the edge and an upward vertex drift; particles are emitted from the body while it goes. The Clash deals 15,000 execution damage.
- **Warm-up**: behind the loading screen the title card, Victory card and skip hint are shown once, and the construct is rendered half-dissolved under the phase-two sky, so every shader variant and compositor pipeline exists before the first trigger.
- **Preview and testing**: the Cutscenes section of the top-left panel (and B / 2 / 3 / 4) plays any sequence at once. `?story=0` turns the automatic triggers off (the other tests use it); `?hp=0.515` and `?vib=15` start the construct at that health fraction or vibration value. `node tests/cutscenes.mjs` (after `npm run build`) plays and skips all four, then reaches Phase 2, the finisher and the victory through real hits, checks the resulting state and fails on any frame over 50 ms or any browser error; `SHOTS=<dir>` films them, `TRACE=1` lists pipelines compiled during the run.

## Cutscene director

`src/cutscene.ts` is a reusable director; `src/cinematics.ts` holds the five sequences as data, and `src/boss.ts` is the boss-fight controller that stages and triggers four of them (see Boss cutscenes below).

- **Timeline**: a cutscene is a list of shots with start times. A shot either `cut`s or travels (Catmull-Rom spline, eased) from wherever the previous shot ended; the first shot of a sequence that does not open on a cut starts from the live gameplay camera. Each shot sets eye and look-at paths, FOV, Dutch roll and trauma shake.
- **Anchor space**: every point is `[right, up, forward]` metres from an anchor, a matrix built at the character's feet facing the target. `eyeGap` / `lookGap` push a path forward by a fraction of the distance to the target, `lift` makes the framing follow the character off the ground, and `mirror` flips a whole sequence (Liberation uses it so its wide shots orbit on the arena-centre side).
- **Blender camera tracks**: `tools/blender/cam_rig.py` writes `public/assets/cinematics.glb`, one animation per track on an Empty named `cam_rig`. The Empty looks along its local +Y with +Z up and carries the FOV in `scale.x` (× 50°). A shot plays one with `track: "Intro_Dolly"`; the boss intro's opening floor dolly is such a track. The same file carries the construct's performance (`boss_rig`, `boss_hands`), described below.
- **Two clocks**: the frame's game time is scaled separately for Rin (`cut.hero`) and for the world (`cut.world`): the construct, its attack timer, the Echo summon, the grove and the arena dust. Liberation holds the world at 3 % speed until the cleave lands while Rin, her cloth and her VFX run at full speed.
- **Lighting**: `heroLights` is a warm key and a tinted rim placed from the camera around Rin's head, raised only by shots with `light`. Both lights exist all session, so nothing recompiles. The `domain` curve drives the eclipse sky, fog, sun and grade; `exposure` drives tone-mapping exposure.
- **Framing**: the `bars` curve slides a 2.39:1 letterbox in and out, and the HUD fades with it as one compositor layer that exists all session (`#hud` keeps `will-change: opacity`; fading its children one by one creates layers mid-fight and stalls Chrome's GPU process on a first-time pipeline compile). Impact frames stay the existing 2-frame monochrome/crimson flash, fired by the clip's `hit` event or by a cue.
- **Safety and hand-over**: every sampled camera point is slid back toward its subject until it is inside the arena ring and above the floor. When the timeline ends the camera pose is blended into the gameplay rig with a critically damped spring.
- **Sequences**: `LIBERATION` (2.4 s on Rin's clock, five shots, 26°–62° lenses) plays on R. The four boss sequences are listed under Boss cutscenes.
- **First-trigger cost**: loading renders the arena from eight extra viewpoints so every mesh is on the GPU before a cutscene camera looks at it, and builds the audio graph (suspended) so the first key press does not open the audio device. `node tools/probe.mjs` prints per-action frame times (`FIRST=ult` or `FIRST=intro` makes that cutscene the first input of the session); `node tools/trace.mjs` records a Chrome trace of one key press and names any Skia/Dawn pipeline compiled inside a stall. Both need a production build (`npm run build`).

## Showcase trailer

`npm run trailer` records a 35-second, 60 fps trailer with no screen recorder and writes it to `exports/`:

| File | What |
| --- | --- |
| `wuwa_threejs_16x9_clean.mp4` | 2560x1440 master |
| `wuwa_threejs_16x9_hook.mp4` | the same, with an intro badge for the first 3.5 s |
| `wuwa_threejs_9x16_reels.mp4` | 1080x1920, rendered natively in portrait (not a crop), with safe-zone typography |
| `showcase_audio.wav` | the soundtrack: 48 kHz stereo, rendered offline |

It needs `ffmpeg` and `ffprobe` on PATH and Google Chrome (Playwright drives it with GPU WebGL). All videos are H.264 High, yuv420p, AAC 320k, `+faststart`.

- **Showcase mode** (`?showcase=1&ratio=16x9|9x16`, `src/showcase.ts`): the debug panel, footer and cursor are hidden and the page does not run itself. `await window.__showcaseReady`, then each `window.__stepFrame(1 / 60)` advances the fight by exactly one frame and renders it. Nothing reads the wall clock: `Math.random` is seeded, CSS animations are held and stepped by hand, and the renderer uses the exact device pixel ratio, so two runs give the same film.
- **Auto-pilot**: a timed list of inputs (the same `press()` the keyboard uses) plays the fight: parry, combo, perfect dodge and counter, Resonance Skill, Echo into the Phase 2 cutscene, Forte Circuit, Liberation, and the killing blow into the victory cutscene. The boss's strikes are cued by the script, and its health is held above a floor so each beat lands on its mark. Edit the `steps` list in `src/showcase.ts` to change the choreography.
- **Sound**: in showcase mode `sound()` plays nothing; it logs each cue with its frame time (`window.__getAudioCueLog()`). `renderCues()` in `src/sound.ts` replays the log through the same synthesiser and master bus in an `OfflineAudioContext`, and adds a wind bed that exists only in this render.
- **Capture** (`scripts/render-trailer.mjs`): builds, serves, steps 2100 frames per format, screenshots each (canvas and HUD together) and pipes the PNGs straight into ffmpeg. The HUD is laid out in CSS pixels, so the page opens at half size with `deviceScaleFactor: 2`: WebGL still renders every output pixel natively and the HUD comes out at a readable size (`--ui-scale 1` for a literal full-size viewport).

Useful options: `--only 16x9|9x16`, `--frames N`, `--dry` (no capture, prints what the auto-pilot did and when), `--stills DIR --every N` (review JPEGs instead of video), `--badge "text"`, `--size WxH`, `--crf N`, `--maxrate N` (Mbit/s ceiling of the 1440p files, default 36; the vertical file gets half).

## Highland sanctuary

The playable radius, input bindings, HUD and combat timelines remain unchanged. The steps, cliff terraces and distant pagodas are scenery outside the playable boundary.

- `tools/blender/sanctuary.py` builds 18 reusable meshes. It bakes short-range occlusion into vertex colors, exports branch-tip sockets and produces tiled linear normal and weather maps. The UV layout repeats in meters. Each weather texture repeat spans 2 m in the authored module.
- `src/sanctuary.ts` reconstructs the Meshopt pivots, instances stonework, gates, trunks, lanterns, rubble and broken halos, and animates fabric, flame cores and floating debris.
- `src/grove.ts` transfers spherical normals from crown centers in the leaf shader. Gusts and interaction bend curved grass. Combat events reuse the dust and leaf pools in `src/fx.ts`.
- `src/sky.ts` draws the moving clouds, mountain layers, frequency rain, shafts, pollen, mist and the Liberation eclipse. The low-altitude haze uses distance, height and a forward scattering term.
- `src/world.ts` captures a 256-pixel cubemap per face with PMREM at load time, before adding the floor or actors. Clouds and banners animate in the scene. Reflections use the initial probe, so puddles do not mirror passing characters. The Ultimate dims the environment contribution.

### Rebuilding assets

The compressed runtime kit already ships in `public/assets/env/`. To regenerate it, run these commands at the project root with Blender 5.3 and glTF Transform CLI 4 installed.

```sh
blender -b --python-exit-code 1 -P tools/blender/sanctuary.py
gltf-transform meshopt work/sanctuary.glb public/assets/env/sanctuary.glb
gltf-transform validate public/assets/env/sanctuary.glb
```

### Verification

Run `npm run build` then `node tests/vistas.mjs` for six views under work/vistas. Run `npm test` for combat and cutscenes. Set the FULL_HD environment variable to 1 for a 1920×1080 test. Leave SCREENSHOTS unset for frame timing. Both tests use temporary production servers that close after the run.

## Rin's dual-form kit

`src/dualform.ts` (with `src/dualform.css` and `src/formsfx.ts`) gives Rin two forms. It is on by default; `?kit=classic` and the showcase capture keep the moveset it replaces.

| Input | Base form | Sovereign form |
| --- | --- | --- |
| `LMB` | Four-hit chain. Hit four: 1 Gale Scar stack, plants the **Vow** blade | Five-stage chain that builds Zeal. Stage four raises the Stillwater dome (if held), stage five spends one Gale Scar stack as a burst |
| Hold `LMB` or `F` | Heavy, 20 STA: plants the **Rift** blade | Tidal lunge; tap `LMB` inside the window for the rising cleave |
| `E` | Skill, 14 s: 2 stacks, plants the **Tide** blade | Maelstrom, then `E` or `R` again for Tidefall (burst and 40 Zeal) |
| `Space` | Hop. `LMB` in the air plunges and, for 30 STA, recalls every standing blade (three tiers) | Glide, draining STA. `LMB` in the air: two sweeps, the second lands |
| `R` | At 100 Resonance Energy: transform for 12 s (health drops to half) | Below 120 Zeal: shift to base and hold the clock, `R` again to return. At 120: **Skyrend**, which ends the form |

- **Gale Scar** ticks every 3 s (shown as a badge on the target's bar). It cannot land the killing blow.
- Each recalled blade leaves a buff until the form ends: **Covenant** (Vow): Gale Scar deals half again as much, twice as often. **Sunder** (Rift): the listed hits carry the highest stack count to nearby targets; with one target in the arena it only renews the mark. **Stillwater** (Tide): the dome slows the target's attack clock to a quarter, and hits no longer stagger Rin.
- The debug panel's **Rin Dual-Form Kit** section plants all three blades, fills the energy bar, fills Zeal, and toggles the palette between Azure Tempest (the default for Rin) and the palette chosen with `C`.
- All of its sounds are computed in `src/formsfx.ts` when the game loads. There are no audio files and no voice lines.
- `tools/patches/wire-dualform.py` re-applies the kit's inserts in `src/main.ts`, `index.html` and `src/style.css` if another edit removes them.

Test it with a build of its own, so another build cannot replace `dist/` under it:

```sh
npx vite build --outDir work/dist-form --emptyOutDir
DIST=work/dist-form node tests/dualform.mjs
```

`?formQA` publishes the kit's state on `canvas.dataset.form` and exposes `window.__form` (`press`, `space`, `qa.stretch` to hold the impact frames for a capture).

## Rin's two bodies

Rin's look in both forms comes from four text-to-3D models (Tripo, Smart Mesh, PBR textures): the base character, the Sovereign character, a katana with its scabbard, and a greatsword. The two characters were auto-rigged to the Mixamo bone names the game's rig already uses.

- **Sources**: `assets/raw/rin/*.glb`, as downloaded.
- **Cleanup** (`tools/blender/rin_forms.py`, Blender 5.3): turns each character to face glTF +Z, scales it to the rig's 1.665 m head height, puts the soles on y = 0 and the hips over the origin. The Sovereign halo becomes a mesh of its own (`Halo`) parented to the head bone. The katana export is split into `Katana` and `Scabbard`; both weapons are turned into the weapon socket's frame (+Y from the grip to the tip, +X the edge, origin at the grip centre) and scaled so the katana's guard and point sit on the rig's `blade_hilt` and `blade_tip`. Output: `public/assets/rin/{base,sovereign,katana,greatsword}.glb`. Add `-- --sheet` for flat-lit check renders in `work/rinforms/`.

  ```sh
  blender -b --python tools/blender/rin_forms.py -- --sheet
  ```

- **In the game** (`src/rinforms.ts`): neither body has clips of its own. The existing rig (`hero.glb`) still plays every clip, blend and foot plant with its mesh hidden, and the body on show copies its pose each frame. Each bone takes the rig bone's rotation away from rest; arms and legs are first lined up with the rig's; the hips ride at the rig's height scaled by leg length; a two-bone solve then puts each ankle over the rig's ankle, so feet do not slide whatever the proportions. The weapon takes the socket's rotation and hangs off the new hand. The scabbard rides the base body's hip bone.
- **Shading**: cel step and rim over the models' own PBR maps, the game's hit flash, a glow on the textures' saturated cyan, and a dissolve that climbs the body when the form changes (`dualForm` calls `wear`).
- `?rin=classic` (and the showcase capture) keep the original body, sword and cloth. Afterimages still use the original silhouette.
- `tools/patches/wire-rinforms.py` re-applies the hooks in `src/actors.ts` and `src/main.ts`.
- **Rig QA**: `tests/rinview.html` (through the dev server) shows either body in any pose of any clip, for example `/tests/rinview.html?clip=Combo_3&t=0.45&form=1&yaw=-50&dist=6&scale=1.18`; `old=1` overlays the rig's own mesh. `tests/dualform.mjs` checks which body is on show in each form and that its ankles stay within 4 mm of the rig's.

## Rin: rig, kit clips and skill effects

The dual-form kit now has a clip of its own for every move, both bodies have secondary chains and sockets, and each move has effects built from its real blade path.

- **Rig** (`tools/blender/rin_forms.py`): repairs the auto-rig's weights (at most four influences, legs no longer share points, rigid armour pieces), adds hair and cloth chains (`HairBack/L/R`, base `CoatL/R/BackR`, Sovereign `CapeL/R` and `SkirtL/R`) and four non-deforming sockets (`weapon_socket`, `offhand_socket`, `sheath_socket`, `halo_socket`). It writes the chain list to `public/assets/rin/chains.json`. Rebuild into a scratch folder first and look at the check renders before copying over `public/assets/rin/`:

  ```sh
  blender -b --python tools/blender/rin_forms.py -- --sheet --check --out work/rinrig
  ```

- **In the game** (`src/rinforms.ts`): the chains swing on the spring solver of `src/secondary.ts` (hair stays close to the head, cloth trails her travel and is pushed off the leg capsules), and when the rig has both hands on the grip the body's left wrist keeps the rig's wrist-to-wrist offset by two-bone IK. The weapon still rides the animated rig's own socket; the sockets in the bodies are there for attachments.
- **Clips** (`tools/blender/rin_kit_clips.py`, registered from `rin_clips.py`): 26 new clips next to the original 26, which are unchanged. `Walk`, `Sov_Idle`, `Sov_Glide`, `Sov_Glide_Start/Stop`, `Sov_Flinch`, `Transform_In/Out`, `Shift_In/Out`, `Jump`, `Katana_Heavy`, `Katana_Skill`, `Katana_Plunge`, `Sov_Combo_1..5`, `Sov_Air_1/2`, `Sov_Lunge`, `Sov_Rise`, `Sov_Maelstrom`, `Sov_Tidefall`, `Skyrend`. Blade and hand directions are authored in stage space (`P()`), and the rig solver has a `two` channel that puts the left hand on the grip. Rebuild and pack:

  ```sh
  blender -b --python tools/blender/rin_clips.py
  npx @gltf-transform/cli meshopt tools/blender/out/hero-anim.glb public/assets/hero.glb --level medium
  ```

  Contact sheets: `bash tools/blender/sheets.sh <absolute out dir> "Sov_Combo_3,Skyrend" --count 8 --px 280x340`.
- **Walk**: `V` toggles it. The gait (`src/locomotion.ts`) has a `walk` mode that moves her at the `Walk` clip's own ground speed (`speed` in `clips.json`), so the feet do not slide; Shift still sprints.
- **Base skill**: within 3.2 m `E` plays `Katana_Skill` (a falling cut, then the point driven into the floor, where the Tide blade rises); from farther away it is still the classic dash, which closes the distance.
- **Glide**: `Sov_Glide_Start` and `Sov_Glide_Stop` play over the game's own idle and run when Space toggles the glide (`form.dress`), so she can still steer while they play.
- **Kit** (`src/dualform.ts`): every move starts its own clip; while she wears the form the game's idle, run and flinch are shown as `Sov_Idle`, `Sov_Glide` and `Sov_Flinch` (`form.dress`). A clip can set its own cross-fade (`fade` in `clips.json`).
- **Effects** (`src/formvfx.ts`): pooled shapes drawn dark under light: a ribbon laid along the real blade for as long as a clip's `swing`…`swingEnd` lasts, wind rings, floor ripples and fractures, glints, streaks, and one orbiting glyph per recalled buff. Each move has an anticipation (`gather`), a hit and a residue; they share the renderer's existing refraction pass. At most 40 meshes exist; 21 were on screen at the busiest moment of a full rotation.
- **Hooks**: `python tools/patches/wire-kitclips.py` re-applies the hooks in `src/main.ts`, `src/actors.ts`, `src/locomotion.ts` and `index.html`.
- **Checks**: `tests/dualform.mjs`, `tests/combat-assets.mjs` (now 52 clips). `work/kit/shots.mjs` captures every move across its peak and residue (`PALETTE=azure|crimson`), `work/kit/board.py` stitches them.
- **Not done**: the base run, dodge and hit reactions are still the original clips; the walk has no start or stop clip of its own (it cross-fades); while she glides without moving she shows the hover idle; afterimages still use the original silhouette; pauldrons clip the upper arms with arms overhead; thin straps on the base body stretch in a high leg raise.

## Motion clean-up

Both characters' clips are measured by one audit and corrected in their own Blender pipelines. No clip changed its length, its events or its hit times.

- **Audit** (`work/kit/rigaudit.py`): `blender -b --python work/kit/rigaudit.py -- <file.glb> <out.json>` samples every clip at 60 fps and writes, per clip, the share of low-foot frames that stand still (`plantedPct`), the speed of a foot on the floor (`slideSpeed`), the largest turn any joint makes in one frame (`popDeg`, `popBone`, `pops` over 40°), frames with a knee or elbow past 177° (`lockedFrames`) and the seam of a loop. `python work/kit/auditdiff.py before.json after.json plantedPct,popDeg` compares two runs; `work/kit/popcheck.py` lists the frames and joints behind a number. Results are kept in `work/kit/audit/`.
- **Rin** (`tools/blender/rin_rig.py`, one-shot clips only):
  - a limb eases into full reach from 97.5% (`SOFT`) instead of locking straight;
  - where the blade, a hand or the body would sweep more than 62° in a frame (`SNAP`), `Rig.spread` shares the turn with the frames beside it by sampling the upper body's channels a little early or late; feet, hips and root keep their own time;
  - the sword hand's roll about the blade follows the frame before at no more than 40° a frame (`ROLL`) where the forearm lines up with the blade, and the guard arm's elbow and grip keep their side through two-handed moves.
  - `RIN_RAW=1` bakes without these, `RIN_OUT=<dir>` sends a whole export to another folder; both are for comparing. `rin_clips.py` snaps a hit that lands one frame beside its `HITS` frame back onto it.
  - Result: frames with a locked knee or elbow 35 → 0; clips with a joint turning over 150° in one frame 16 → 2, over 120° 26 → 7; feet as planted as before.
- **Qingxiao** (`tools/blender/qingxiao_plant.py`, called from `qingxiao_mocap.build_clip`): her clips are in-place Tripo motions with the travel laid on the Root afterwards, so planted feet rode along with the body. The pass holds a foot where it stands and has it step (6 frames, 5.5 cm lift, one foot at a time) once the body has left it 13 cm behind, ending on the pose the clip had; legs are re-solved to the new ankles with the knee kept on its source side. It runs on `Stringblade_1`, `_2`, `_4`, `Severing_Note_Judgement`, `Billows_Beneath_Heaven`, `Dodge_Counter`, `Parry_Deflect`, `Victory_Sheathe` and `Outro_Depart`; a clip opts in or out with `plant` in its spec. `footLocks` in `qingxiao-events.json` follow from the new feet.
  - Around a hit (four frames before to two after) the sword arm may turn 72° a frame instead of 48°, so the blade reaches the pose the hit was timed for. Flurries with hits under 0.1 s apart keep the cap.
  - `QX_RAW=1` skips both, `QX_OUT=<dir>` exports aside. Pack with `npx -y @gltf-transform/cli meshopt tools/blender/out/qingxiao-anim.glb public/assets/qingxiao/qingxiao.glb --level medium`.
  - Result on those nine clips: planted share 0–66% → 71–97%, floor slide 1.0–4.1 m → 0–0.7 m per clip. The only event data that changed besides `footLocks` is the baked blade arc of six clips.
- **Hooks**: `python tools/patches/wire-qxmotion.py` re-applies the hooks in `qingxiao_mocap.py` and `qingxiao.py`. `work/kit/backup-motion/` holds every file as it was before this pass.
- **Not done**: Rin's dodges and a few skills still start with a one-frame wrist turn of 120–157°; Qingxiao's `Stringblade_3`, `Hit_React`, `Jump` and `Land_Soft` still slide (the first steps for real in its source, the second is a knock-back, the last two leave the floor); `Severing_Note_Judgement` and `Billows_Beneath_Heaven` keep 0.6–0.7 m of slide where a foot is carried by the lunge; her `Walk` and `Air_Hit_React` still lock a knee for a few frames. Rin still plays on a separate hidden rig, and neither body file is compressed further.

## Qingxiao: hand-keyed clips

37 of Qingxiao's 47 clips are now keyed by hand through the same solver Rin uses (`qingxiao.QingxiaoRig`), in place of the Tripo mocap. The other 10 stay mocap: `Walk`, `Jump`, `Fall_Loop`, `Land_Soft`, `Sword_Flight_Takeoff`, `Sword_Flight_Land`, `Sword_Glide_Start`, `Sword_Glide_Stop`, `Victory_Sheathe`, `Outro_Depart`.

- **Source switch** (`tools/blender/qingxiao_keyed.py`, called from `qingxiao.main`): for every clip named in `KEYED` the mocap action is dropped and the keyed one baked in its place, with its events analysed again. `QX_KEYED=0` exports mocap only, `QX_KEYED=Stringblade_1,Heavy_Stringblade` keys only those.
- **Clips**: 29 come from `qingxiao_clips.py`; `qingxiao_keyed_clips.py` adds the eight that had no keyed version: `Dodge_Back`, `Dodge_Left`, `Dodge_Right`, `Sword_Dodge`, `Hit_React`, `Air_Hit_React`, `Parry_Deflect` and `Idle_Drawn`. Those eight keep the length, travel, events and cancel point of the mocap clips they replace.
- **Timing** (`retime`): the 20 attacks are stretched toward Rin's rhythm. The wind-up is 1.2× as long, the cut itself keeps its speed, the pose after the last hit is held 1.5× as long, and the rest of the added time goes to the settle. Median length 0.53 s → 0.81 s, and the time left after the last hit 0.26 s → 0.51 s (Rin: 0.53 s); the ground combo is 0.70 / 0.82 / 0.95 / 1.20 s (was 0.46 / 0.50 / 0.58 / 0.66), with hits at 0.20–0.34 s and the cancel point 0.02–0.09 s later than before (0.23 s for the 2.9 s liberation).
- **Poses** (`LUNGES`, `POSES`): the four ground cuts, the dodge counter and `Severing_Note_Judgement` land in a lunge: the trailing foot stays behind on its toe and the hips drop while the blade is out, then the foot steps up during the settle. `POSES` takes per-key overrides for a clip.
- **Damage** (`power` in `qingxiao-events.json`, read in `src/team.ts`): a retimed clip can be cancelled later, so its hits deal that much more (1.04–1.15×, cancel time after ÷ before) and a chained combo keeps its damage per second. `python tools/patches/wire-qxkeyed.py` re-applies that hook; `wire-qxmotion.py` re-applies the one in `qingxiao.py`.
- **Looking at a clip**: `bash work/kit/look.sh "Stringblade_1,Stringblade_2" side name` bakes only those clips and writes `work/kit/look-name.jpg` in about ten seconds; `work/kit/board.sh <glb> <out.jpg> "Clips" 8 <events.json> side|front` does the same for an exported file.
- **Result** (audit, all 47 clips, against the foot-planted mocap build): summed planted share 1508 → 2810, summed slide speed of planted feet 111.6 → 52.2, frames with a locked joint 10 → 5 (the five left are in `Walk` and `Sword_Flight_Takeoff`), largest turn in one frame 72° → 61°. Hit counts are the same in every clip.
- **Shared file**: `rin_rig.py` `Rig.bake` skips arm channels a clip does not key; Rin's export is byte-identical with it.
- **Backups**: `work/kit/backup-keyed/` holds the mocap `qingxiao.glb`, its events and the game files as they were before this pass.
- **Not done**: the 10 clips above are still mocap, so going from a keyed run into `Jump` or a flight take-off cross-fades between two styles; the idle the game shows between attacks was not checked frame by frame against each attack's first key; `Sprint_Loop` moves the feet at 7.25 m/s where the mocap one did 6.09, and the game matches its play rate to that number.

## Qingxiao: flying sword

Qingxiao no longer holds her jian. It flies on a bone of its own and her hands direct it with the two-finger seal; small swords gather round her in formations. Plan and progress: `work/xiao-ref/PLAN.md`.

- **Swords** (`public/assets/weapons/qingxiao_jian.glb`, built by `tools/blender/jian_v2.py`): `Qingxiao_Sword`, all crystal, 5,948 triangles, one material; `Qingxiao_Sword_Small`, 264 triangles, same material and texture strips. The scabbard is still in the file for old code and is hidden in the game.
- **Rig and clips** (`tools/blender/qingxiao_flysword.py`, hooked into `qingxiao.py` by `tools/patches/wire-flysword.py`): bone `sword_ctrl` (child of Root) carries the sword and `blade_hilt` / `blade_tip`; `halo_anchor` under Spine2 is where the small swords gather. 37 clips key the flight of the sword with the body; `QX_FLYSWORD=0` exports the hand-held version. Length, hit times, cancel points and `power` of all 47 clips are unchanged (`work/kit/flyevents.py`).
- **Events** (`qingxiao-events.json`, only added fields): `fly`, `swordShow` (shares of the clip the sword is seen in), `swordAim` (the point the flight was keyed at and how far, per frame, it is moved onto the real target), `swordSmall` (a small sword flies in place of the jian), `shape: "pierce"` on a thrust's hitbox.
- **Game, the jian** (`src/flysword.ts`): shown only inside `swordShow`, gathering in 0.15 s and dissolving in 0.25 s (0.12 s when cut short); aimed at the near side of the target, within 6.3 m; drawn up to 1.6× larger far from her. In `swordSmall` clips the bone carries the small sword at 1.9× instead (the lead sword while she rides the jian). Its trail is sampled four times a frame from the pose interpolated between frames, so a spinning sword leaves an arc; only a fast blade leaves one. Qingxiao stops 3.6 m from her target when she attacks (`Q_STANDOFF` in `team.ts`), except `Severing_Note_Judgement` and the intro.
- **Game, small swords** (`src/qingswarm.ts`): one `InstancedMesh` of 48 small swords and one trail mesh, two draw calls in all, in place of the 12 + 18 spectral swords of `src/qingvfx.ts` (old sword mesh, 5,483 triangles each, up to 30 + 36 draw calls). Formations held while their state lasts: a fan of six behind her back in Transcendence, a halo of 24 in Billows Beneath Heaven, four short swords round her hips in Sword Flight, a V of four behind her in a glide. Moves: volleys (taken from the fan first; Ephemeral 4 sends all of it), the rain of Heaven's Reckoning (the fan joins it), the streaks of Billows (taken from the halo), six swords circling her wide with curved glass ribbons when she rises onto the sword (Ascendant), swords falling in a ring round a planted sword with a column of light (Stringblade 4, plunges), a ring trail round her on air attacks, and a straight line of light through the target for a `pierce` hit in place of the curved sweep.
- **Hooks**: `python tools/patches/wire-flysword.py` (re-runnable, `--remove` takes them out) wires `qingxiao.py`, `stringblade.ts`, `team.ts` and `qingvfx.ts`; afterwards `wire-qxmotion.py` and `wire-qxkeyed.py` must still say "already wired".
- **Checks**: `bash work/kit/flybuild.sh [nobuild]` exports into `work/kit/fly-out` and builds `work/dist-flysword`; `bash work/kit/fly-run6.sh` runs the test suite, a sample fight, frame times of her heaviest sword scenes (`work/kit/swarmperf.mjs`) and pictures; `work/kit/swarmroom.mjs` shows each formation and move on its own through `?teamQA` (`window.__qingSwarm`).
- **Backups**: `work/kit/backup-flysword/` (before the flying sword; `step4-pilot/` the seven approved test clips; `step6/` the game files before the small swords).
- **Not done**: `Victory_Sheathe` still has the sword in her hand; `Walk`, `Jump`, `Fall_Loop`, `Land_Soft`, the four take-off / landing clips and `Outro_Depart` are mocap with only the right hand opened. In Heaven's Reckoning the jian under her feet and the one that strikes are both seen.

## Audio: synthesized effects, file music

Every sound effect is computed from code; the only audio files the game loads are the four music tracks in `public/assets/bgm`. (For a few hours on 14-12 the effects were recordings in `public/assets/sfx`; the user asked for synthesis back. Those files are still on disk but are neither loaded nor copied into a build.)

- **Where**: `src/audio/dsp.ts` is the toolkit, `src/audio/sfxSynth.ts` holds the 37 slots plus `step` and `rise`, `src/audio/sfxSynth.worker.ts` runs them in a worker while the game loads (about 2 s, in parallel with everything else; if a worker cannot start, the engine does the same work on the main thread in slices). `src/audio/combatAudioEngine.ts` plays them; `src/sound.ts` and `src/formsfx.ts` are the old call sites' API on top of it.
- **How a sound is built**: stereo, 48 kHz, in layers: a transient, a body, a tail, and sub weight. Metal, glass and stone are banks of decaying resonators (`modal`, `metalModes`, `grainModes`) with detuned twins so they shimmer; air is band-passed noise whose frequency follows the blade; the guqin is a plucked-string loop with a movable delay (the note slides and trembles) through a wooden soundboard; the roar is a growl pushed through three moving formants. The two channels differ in noise seeds, mode panning and body resonances, so a sound is wide but folds to mono cleanly.
- **Levels**: the `LOUD` table at the top of `sfxSynth.ts` sets the RMS of each sound's loudest 100 ms. That table is the mix; slot gains in `combatAudioSlots.ts` apply on top at play time.
- **Reverb**: one convolver for all effects, with an impulse response generated at the context's sample rate. `REVERB` in the engine picks one of four send levels per slot (UI sounds stay dry). It returns into the SFX bus, so the SFX slider scales it.
- **Music**: a BGM slot plays its file from `public/assets/bgm`; decoding starts at load, not at the first key press. A slot without a file gets a small synthesized loop.
- **Listening without the game**: `node tools/audio/render-sfx.mjs` writes every sound to `work/audio-preview/*.wav` with an `index.html` to play them, and prints length, synthesis time, peak, loudness and left/right correlation. `python tools/audio/spectro.py` draws spectrogram sheets of those files. `node tools/audio/check-runtime.mjs <dist dir>` checks in headless muted Chrome that the worker runs, that only BGM files are fetched, and that a played sound reaches the master bus and the reverb.
- **Not changed**: `renderCues` (the trailer's offline soundtrack) plays the new buffers but has no reverb send; the trailer was not re-rendered.
