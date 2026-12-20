# Architecture

`src/boot.ts` loads the stage and starts the fight; `src/studio/arenas/legacy-game-arena/fight/runtime.ts` builds the fight and owns the frame. Other modules receive what they need once, in a context object, and are called from there.

## The frame

- Two clocks. **Real time** drives hitstop and camera recovery. **Scaled time** drives movement, skills and effects, so hitstop and slow motion freeze the whole picture together. Cutscenes scale the hero and the world separately.
- Order: input → combat state → movement → mixer → procedural layers (lean, look, foot IK, spring chains) → effects that read the blade → camera → render. An effect spawned by a clip event waits until that frame's pose exists.
- Input pressed during a committed move is buffered for `BUFFER` and fires on the first legal frame. A parry needs a live press.

## Modules

| Area | Files |
|---|---|
| Fight | `src/boot.ts` (the entry: page switches, the stage load, the start-up tail), `fightstate.ts` (the shared `S` object, `fightState()`), `combat.ts` (hits, parries, being struck), `skills.ts` (the input attempt, melee chain, abilities) |
| Fight, carved out of the old main.ts (Studio v2 G7, G8) | `src/core/camera-rig.ts` (the camera's springs, shake and angles, and `fightView()`, the camera's frame), `src/core/warm.ts` (the start-up warm-up), and in `src/studio/arenas/legacy-game-arena/`: `fight/runtime.ts` (`practiceRoom()`: the fight's wiring, `reset()`, `swap()`, `loop()`, `tick()`), `fight/rin.ts` (Rin's moves: `begin()`, clip events, the Echo, free movement), `fight/fight.ts` (the boss's host, `preview()`, the screen helpers), `fight/input.ts` (keys, mouse and free-look, attached only while the Phòng tập holds the controls), `fight/flags.ts` (the key and motion variables, `In` and `Mv`), `fight/studio-ctl.ts` (what the Studio holds of the fight, and the four hooks the frame calls), `fight/studio-host.ts` (the `StudioHost` object, the cutscenes as items), `qa.ts` (`window.__qa` and `window.__qingQA`) |
| Rin | `actors.ts`, `src/rin04/player.ts` (Rin04 rig, W04 sword and mixer), `src/rin04/shade.ts` |
| Rin’s motion | `src/rin04/motion.ts`, `src/rin04/clips.json`, `src/rin04/kit.ts` (gait, travel, hits and move numbers) |
| Qingxiao | `team.ts` (her controller and the squad), `stringblade.ts` (body and clips), `flysword.ts` (the jian), `qingswarm.ts` (small swords), `qingvfx.ts` |
| Bosses | `boss.ts` (Tacet Construct's four sequences), `foxboss.ts` (Suhsin) |
| World | `world.ts`, `sanctuary.ts`, `grove.ts`, `sky.ts`, `votives.ts`, `mapMaterials.ts` |
| Effects | `havoc.ts`, `impact.ts`, `curl.ts`, `fx.ts`, `parry.ts`, `src/rin04/presentation.ts`, `src/rin04/vfx/`, `surfaces.ts` (see [vfx.md](vfx.md)) |
| Picture | `render.ts` (shadows, bloom, distortion, SMAA, ACES, adaptive resolution), `theme.ts` (palettes), `src/core/view-size.ts` (Studio v2 L9: the picture's size, the Studio's viewport cell or the window; the only module that reads the window's size) |
| HUD | `src/studio/arenas/legacy-game-arena/hud/hud.ts` (gauges, cooldowns, the target's mark and lock, the party's cards; built by `hud()`, nothing at load), `src/core/dom.ts` (`$`, the notice line, the palette's accent), `portrait.ts`, `style.css`, `roster.css`; the top bar's `#mute` in `src/core/audio-ui.ts` |
| Sound | `sound.ts`, `src/audio/` (see [audio.md](audio.md)) |
| Cutscenes | `cutscene.ts` (director), `cinematics.ts` (the sequences as data) |
| Other | `freelook.ts`, `src/studio/` |

There is no game page any more (Studio v2 G6): `/` is the Studio and `/studio` the same page. `src/boot.ts` builds the scene and the fight, wires the top bar's speaker, Audio Mix and "Giảm chớp" at start-up (`src/core/audio-ui.ts`), then loads the Studio's code (a separate chunk) on every page except the test hook `?qa`, which keeps the bare fight with its free keys and the old panel. On the Studio the fight's keys and mouse listen only while the Phòng tập holds them (`src/studio/arenas/mode.ts`): `fight/input.ts` attaches its listeners when the Phòng tập takes the controls and removes them when it gives them back. Rin is a separate chunk too (`src/rin04/player.ts` with her shaders and effects, `Rin04.glb`, `keys.bin`, `v2.json`). Since Studio v2 G9b a page loads only the item set its `?item=` needs (`src/core/items.ts`): Rin for her own items (`rin`, the cutscenes, `w:eclipse`), Suhsin's two GLBs for `suhsin` and `colossus`, neither for Qingxiao's items, the construct, HIYUKI and Tuyết Ly; a page without `?item` loads both. Without Rin `src/rin04/absent.ts` stands in her place; without Suhsin her slot is empty. Choosing an item outside the set loads it in the page (Studio v2 G9c), never reloading it: each of Suhsin and Rin has an `ItemSlot` (`src/core/items.ts`), a group put in the scene at start-up before the cast, so `scene.children` keeps one order whenever they load. `load()` makes the item hidden (Suhsin's colossal form in her slot, her duel form in the construct's group; Rin's model and effects in the hero's group in the stand-in's place, `src/actors.ts` `bringRin`, her afterimages and swap double in her slot), then runs the warm gate, `warmObject` in `src/core/warm.ts`: `compileAsync` into the target the game draws to, `initTexture` for every texture, one real frame with it shown under the Studio's cover (the shadow pass builds a skinned mesh's depth variant only there), `gpuFence`. Only then does it count as loaded (`host.items`), so no move links a program afterwards. On a page that opened without Rin the joints the fight reads (`hilt`, `tip`, chest, head) are stand-ins whose world matrix is always the current joint's, the stand-in's first and hers once she loads. The fight reads Suhsin through her slot, never a value kept from start-up.

## Camera

Lock-on slides the focus toward the target and lengthens the boom with distance, so the hero stays on the left third. Area attacks pull the camera back, dashes widen the lens for a moment. Shake is a directional spring along the hit, plus jitter that keeps running during hitstop. `freelook.ts` handles Alt.

## Bosses and arenas

**Tacet Construct** (default). One unskinned mesh: its performance is three sampled tracks (`boss_rig`, `boss_hands` in `cinematics.glb`) layered over a procedural hover in `actors.ts`, and the vertex shader moves the gauntlets. `boss.ts` stages its four sequences: the intro, phase two, the Clash Finisher and the victory. No fight event starts them (Studio v2 G3): they are the Studio items `s:intro`, `s:phase2`, `s:clash` and `s:victory`, and a defeated construct stands up again after 2 s.

**Suhsin, the Fox Incarnate** (`?boss=fox`). `foxboss.ts` performs the state `fight/runtime.ts` owns: health, telegraph and damage stay there. She fights one phase in the Torii arena: her phase two (the bridge chase, the grapple islands, the tile arena, the colossal attacks and the lockdown) was removed in Studio v2 G4. The colossal form only stands in the open for the Studio item `colossus`. Every attack clip lands its strike `STRIKE` seconds after the telegraph starts.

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
