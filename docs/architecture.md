# Architecture

`src/boot.ts` loads the stage and starts the frame; `src/studio/arenas/legacy-game-arena/fight/frame.ts` owns the frame, and `fight/runtime.ts` is the fight, a chunk the frame loads when it is needed (Studio v3 B2). Other modules receive what they need once, in a context object, and are called from there.

## The frame

- Two clocks. **Real time** drives hitstop and camera recovery. **Scaled time** drives movement, skills and effects, so hitstop and slow motion freeze the whole picture together.
- Order: input → combat state → movement → mixer → procedural layers (lean, look, foot IK, spring chains) → effects that read the blade → camera → render. An effect spawned by a clip event waits until that frame's pose exists.
- Input pressed during a committed move is buffered for `BUFFER` and fires on the first legal frame. A parry needs a live press.

## Modules

| Area | Files |
|---|---|
| Fight | `src/boot.ts` (the entry: page switches, the stage load, the start-up tail), `fightstate.ts` (the shared `S` object, `fightState()`), `combat.ts` (hits, parries, being struck), `skills.ts` (the input attempt and the party's Echo) |
| Fight, carved out of the old main.ts (Studio v2 G7, G8) | `src/core/camera-rig.ts` (the camera's springs, shake and angles, and `fightView()`, the camera's frame), `src/core/warm.ts` (the start-up warm-up), and in `src/studio/arenas/legacy-game-arena/`: `fight/frame.ts` (`stageFrame()`, Studio v3 B2: the shared state, Qingxiao's party, `reset()`, `loop()`, `tick()`, the Studio's host and the fight's slot), `fight/runtime.ts` (`practiceRoom()`: the fight itself, a chunk of its own: the parry ring, `combat.ts` and `skills.ts`, the HUD, the keys and mouse, the test hooks; the frame calls it at the points of `tick()` its statements had), `fight/fight.ts` (`preview()`, the screen helpers), `fight/input.ts` (keys, mouse and free-look, attached only while the Phòng tập holds the controls), `fight/flags.ts` (the key and motion variables, `In` and `Mv`), `fight/studio-ctl.ts` (what the Studio holds of the fight, and the four hooks the frame calls), `fight/studio-host.ts` (the `StudioHost` object), `qa.ts` (`window.__qa` and `window.__qingQA`) |
| Cast | `actors.ts` (the hero's group with the fight's fixed anchor points, the Tacet Construct, afterimages and the Echo's spectre) |
| Qingxiao | `team.ts` (her controller), `stringblade.ts` (body and clips), `flysword.ts` (the jian), `qingswarm.ts` (small swords), `qingvfx.ts` |
| Bosses | `actors.ts` (the Tacet Construct), `foxboss.ts` (Suhsin) |
| World | `world.ts`, `sanctuary.ts`, `grove.ts`, `sky.ts`, `votives.ts`, `mapMaterials.ts` |
| Effects | `havoc.ts`, `impact.ts`, `curl.ts`, `fx.ts`, `parry.ts`, `surfaces.ts` (see [vfx.md](vfx.md)) |
| Picture | `render.ts` (shadows, bloom, distortion, SMAA, ACES, adaptive resolution), `theme.ts` (palettes), `src/core/view-size.ts` (Studio v2 L9: the picture's size, the Studio's viewport cell or the window; the only module that reads the window's size) |
| HUD | `src/studio/arenas/legacy-game-arena/hud/hud.ts` (gauges, cooldowns, the target's mark and lock, Qingxiao's gauges; built by `hud()`, nothing at load), `src/core/dom.ts` (`$`, the notice line, the palette's accent), `portrait.ts`, `style.css`, `roster.css` (Qingxiao's gauges); the top bar's `#mute` in `src/core/audio-ui.ts` |
| Sound | `sound.ts`, `src/audio/` (see [audio.md](audio.md)) |
| Other | `freelook.ts`, `src/studio/` |

There is no game page any more (Studio v2 G6): `/` is the Studio and `/studio` the same page. `src/boot.ts` builds the scene and the fight, wires the top bar's speaker, Audio Mix and "Giảm chớp" at start-up (`src/core/audio-ui.ts`), then loads the Studio's code (a separate chunk) on every page except the test hook `?qa`, which keeps the bare fight with its free keys and the old panel. On the Studio the fight's keys and mouse listen only while the Phòng tập holds them (`src/studio/arenas/mode.ts`): `fight/input.ts` attaches its listeners when the Phòng tập takes the controls and removes them when it gives them back. Since Studio v2 G9b a page loads only the item set its `?item=` needs (`src/core/items.ts`): Suhsin's two GLBs for `suhsin` and `colossus`, not for Qingxiao's items, the construct, HIYUKI and Tuyết Ly; a page without `?item` loads her. Without Suhsin her slot is empty. Choosing her on a page that did not load her loads her in the page (Studio v2 G9c), never reloading it: she has an `ItemSlot` (`src/core/items.ts`), a group put in the scene at start-up before the cast, so `scene.children` keeps one order whenever she loads. `load()` makes the item hidden (her colossal form in her slot, her duel form in the construct's group), then runs the warm gate, `warmObject` in `src/core/warm.ts`: `compileAsync` into the target the game draws to, `initTexture` for every texture, one real frame with it shown under the Studio's cover (the shadow pass builds a skinned mesh's depth variant only there), `gpuFence`. Only then does it count as loaded (`host.items`), so no move links a program afterwards. Moving to an item that does not need her gives back what the page loaded in the page (Studio v2 G9d, `dispose()`): as the slot made her it wrote down the geometries, materials, textures and skeletons under her two forms that the scene did not hold before, so the effect pools' shared materials are never among them; `dispose()` hands the construct back (`fox.release()`), stops and uncaches her two mixers, takes her out of the scene and frees exactly that set (bone textures, textures in uniforms and the image bitmaps nothing else shares included), and says what is left: pieces the renderer still holds or the scene still uses, and programs only her materials used that are still linked, all zero. Choosing her again loads her again through the warm gate, her files from the HTTP cache. What the page loaded at start-up stays, as do Qingxiao, the construct, the Torii arena and the effect pools; `fight/frame.ts` tells the slot how to give her back (`owns()`). Studio v3 B2: the fight is a slot of the same kind and a chunk of its own (`fight/runtime.ts`, with `src/combat.ts`, `src/skills.ts`, the HUD and the keys; Suhsin's `src/foxboss.ts` is a chunk too). A page builds it at start-up when the item it opens on needs it (the construct and Suhsin, whose attacks run on its clock), without `?item`, and on `?qa`, `?teamQA`, `?practice` and `?boss=fox`; `/?item=qing` and the other items open without it, and the Studio loads it in the page the first time the Phòng tập, a fighter's move or a boss needs it (`fightFirst()` in `src/studio/studio.ts`), behind the same cover and through the same warm gate (its parry ring compiled and drawn once), so the first strike links no program. The construct's warning light is made with the stage, as a light added later would recompile every lit program. The fight is never given back. Qingxiao's clips, her impact kit (her clip events fire it), the construct and the Torii arena (its environment probe lights every arena) stay part of the start-up. Qingxiao is the only fighter: the fight's trail and feet shadows read fixed anchor points in the hero's group (`src/actors.ts`), while her blade's hilt and tip, and her head, come from her own rig (`src/stringblade.ts`). The fight reads Suhsin through her slot, never a value kept from start-up.

## Camera

Lock-on slides the focus toward the target and lengthens the boom with distance, so the hero stays on the left third. Area attacks pull the camera back, dashes widen the lens for a moment. Shake is a directional spring along the hit, plus jitter that keeps running during hitstop. `freelook.ts` handles Alt.

## Bosses and arenas

**Tacet Construct** (default). One unskinned mesh: it hovers and recoils procedurally in `actors.ts`, and the vertex shader moves the gauntlets. A defeated construct stands up again after 2 s. Its four boss cutscenes were removed on 2026-12-20 (round R0).

**Suhsin, the Fox Incarnate** (`?boss=fox`). `foxboss.ts` performs the state `fight/runtime.ts` owns: health, telegraph and damage stay there. She fights one phase in the Torii arena: her phase two (the bridge chase, the grapple islands, the tile arena, the colossal attacks and the lockdown) was removed in Studio v2 G4. The colossal form only stands in the open for the Studio item `colossus`. Every attack clip lands its strike `STRIKE` seconds after the telegraph starts.

**The sanctuary** is scenery around a playable circle. `sanctuary.ts` instances the Blender kit, `grove.ts` the leaves and grass, `sky.ts` the sky and weather. Reflections use one probe captured at load, so puddles do not mirror the fighters.

## Performance rules

The target is 60–120 FPS, with no frame over 17 ms in the tests.

- **Nothing compiles or uploads mid-fight.** Every material is compiled behind the loading screen: `warmup()` in `render.ts` also compiles hidden objects, and each character and effect module has `warm(on)`. Give a new effect one, and check with `tools/test/probe-frame.mjs`: it should report 0 programs linked.
- **Pools, not allocations.** Effects are built once and reused.
- **The DOM HUD is the usual cause of a stall, not WebGL.** Chrome rasters it on the GPU process. Animate opacity or transform, keep the layers that exist (`will-change`), write to the DOM only when a value changed, and fade `#hud` as one layer.
- **Lights exist all session** and are faded, never added: a new light recompiles every lit material.
- **Hidden objects** directly under the scene skip the matrix pass, so hide whole groups.
