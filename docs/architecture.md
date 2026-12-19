# Architecture

`src/main.ts` starts everything and owns the frame. Other modules receive what they need once, in a context object, and are called from there.

## The frame

- Two clocks. **Real time** drives hitstop, camera recovery and the pause menu. **Scaled time** drives movement, skills and effects, so hitstop and slow motion freeze the whole picture together. Cutscenes scale the hero and the world separately.
- Order: input → combat state → movement → mixer → procedural layers (lean, look, foot IK, spring chains) → effects that read the blade → camera → render. An effect spawned by a clip event waits until that frame's pose exists.
- Input pressed during a committed move is buffered for `BUFFER` and fires on the first legal frame. A parry needs a live press.

## Modules

| Area | Files |
|---|---|
| Fight | `main.ts` (loop, input, camera), `fightstate.ts` (the shared `S` object), `combat.ts` (hits, parries, being struck), `skills.ts` (the input attempt, melee chain, abilities) |
| Rin | `actors.ts`, `src/rin04/player.ts` (Rin04 rig, W04 sword and mixer), `src/rin04/shade.ts` |
| Rin’s motion | `src/rin04/motion.ts`, `src/rin04/clips.json`, `src/rin04/kit.ts` (gait, travel, hits and move numbers) |
| Qingxiao | `team.ts` (her controller and the squad), `stringblade.ts` (body and clips), `flysword.ts` (the jian), `qingswarm.ts` (small swords), `qingvfx.ts` |
| Bosses | `boss.ts` (Tacet Construct's four sequences), `foxboss.ts`, `foxchase.ts`, `foxarena.ts`, `crossing.ts` |
| World | `world.ts`, `sanctuary.ts`, `grove.ts`, `sky.ts`, `votives.ts`, `mapMaterials.ts` |
| Effects | `havoc.ts`, `impact.ts`, `curl.ts`, `fx.ts`, `parry.ts`, `src/rin04/presentation.ts`, `src/rin04/vfx/`, `surfaces.ts` (see [vfx.md](vfx.md)) |
| Picture | `render.ts` (shadows, bloom, distortion, SMAA, ACES, adaptive resolution), `theme.ts` (palettes) |
| HUD | `ui.ts`, `roster.ts`, `portrait.ts`, `style.css`, `roster.css` |
| Sound | `sound.ts`, `src/audio/` (see [audio.md](audio.md)) |
| Cutscenes | `cutscene.ts` (director), `cinematics.ts` (the sequences as data) |
| Other | `freelook.ts`, `src/studio/` |

The studio is the same page in studio mode at `/studio`. Its code is a separate chunk that the game at `/` never loads, and the developer panel and keys are off in the game. Rin is a separate chunk too (`src/rin04/player.ts` with her shaders and effects, `Rin04.glb`, `keys.bin`, `v2.json`): it loads only in the studio and under `?studio`, `?qa` and `?teamQA`, and the game stands `src/rin04/absent.ts` in her place.

## Camera

Lock-on slides the focus toward the target and lengthens the boom with distance, so the hero stays on the left third. Area attacks pull the camera back, dashes widen the lens for a moment. Shake is a directional spring along the hit, plus jitter that keeps running during hitstop. `freelook.ts` handles Alt.

## Bosses and arenas

**Tacet Construct** (default). One unskinned mesh: its performance is three sampled tracks (`boss_rig`, `boss_hands` in `cinematics.glb`) layered over a procedural hover in `actors.ts`, and the vertex shader moves the gauntlets. `boss.ts` stages its four sequences: the intro, phase two, the Clash Finisher and the victory. No fight event starts them (Studio v2 G3): they are the Studio items `s:intro`, `s:phase2`, `s:clash` and `s:victory`, and a defeated construct stands up again after 2 s.

**Suhsin, the Fox Incarnate** (`?boss=fox`). `foxboss.ts` performs the state `main.ts` owns: health, telegraph and damage stay there. At 50 % health the Torii arena gives way to a playable chase (`foxchase.ts`: the collapsing bridge, then a grapple across frost islands), which drops the hero onto the tile grid of `foxarena.ts`. There the colossal form attacks, then the lockdown duel. Every attack clip lands its strike `STRIKE` seconds after the telegraph starts.

**The sanctuary** is scenery around a playable circle. `sanctuary.ts` instances the Blender kit, `grove.ts` the leaves and grass, `sky.ts` the sky and weather. Reflections use one probe captured at load, so puddles do not mirror the fighters.

## Cutscenes

A sequence is data: shots with start times, curves (`bars`, `world`, `hero`, `domain`, `exposure` and named values), and a sorted list of beats (`hero` clip, `boss` track, `vfx`, `sfx`, `impact`, `ui`, `cue`). `cutscene.ts` plays it and hands the beats to the game.

- Points are `[right, up, forward]` metres from an anchor at the hero's feet, facing the target. `eyeGap` / `lookGap` stretch a path with the distance to the target, `lift` follows the hero off the ground, `mirror` flips a sequence.
- A shot either cuts or travels from where the last one ended. `track` plays a camera animation made in Blender (`tools/blender/cam_rig.py` → `cinematics.glb`; the lens is in `scale.x`).
- `stageAnchor()` moves the pair so the whole sequence fits inside the arena, under the opening impact frame. Sampled camera points are slid back inside the arena and above the floor.
- Skipping applies the same end state as playing to the end: both go through `finish()` in `boss.ts`.
- The studio plays and scrubs every sequence, and nothing else starts one; scrubbing re-runs the fight from the start of the scene without drawing. The Studio stops each on its last frame, so the victory never ends the fight there (`host.rematch()` clears it every frame in any case).


## Performance rules

The target is 60–120 FPS, with no frame over 17 ms in the tests.

- **Nothing compiles or uploads mid-fight.** Every material is compiled behind the loading screen: `warmup()` in `render.ts` also compiles hidden objects, and each character and effect module has `warm(on)`. Give a new effect one, and check with `tools/test/probe-frame.mjs`: it should report 0 programs linked.
- **Pools, not allocations.** Effects are built once and reused.
- **The DOM HUD is the usual cause of a stall, not WebGL.** Chrome rasters it on the GPU process. Animate opacity or transform, keep the layers that exist (`will-change`), write to the DOM only when a value changed, and fade `#hud` as one layer.
- **Lights exist all session** and are faded, never added: a new light recompiles every lit material.
- **Hidden objects** directly under the scene skip the matrix pass, so hide whole groups.
