# Long Ấn | Studies 31–40

Use [art and shader tools](../../../../packages/vfx/library/wyrm-art.mjs), [3D stage](../../../../packages/vfx/library/wyrm-stage.mjs) and the Studio room Long Ấn ([rooms/wyrm.ts](../../../../apps/studio/vfx/rooms/wyrm.ts)) as separate references; since Studio v2 (loop V8, 2026-12-20) the room replaces the offline editor, and the two modules live in the project at packages/vfx/library. The dragon, vector paths, scene and timings are original. The links below document underlying techniques. No timings or assets were extracted from a commercial game.

## 31 | Slash shape

[Venom Slash artist breakdown](https://realtimevfx.com/t/venom-slash-breakdown-of-the-effect-included/18903) uses a ring surface and mask. In crescent(), build a 128 × 8 strip. U governs angle and age. V controls radius. Offset depth to avoid a flat silhouette. Keep one bright edge, a broken body and a thin detached gold line. Inspect at 1.90, 2.25 and 2.65 s. If the strip hides the face, adjust the inner radius before increasing exposure. This is a designed arc. For actual weapon motion use the two-socket sampler in study 26.

## 32 | Frame-by-frame animation

[Krita's animation manual](https://docs.krita.org/en/user_manual/animation.html) explains neighboring-frame reference and drawing poses. Select any tile to seek and pause. Six authored vector poses progress from compression to expanding spikes, hollow center, fragments and disappearance. Draw and erase inside a clipped 128 px cell. The previous pose is composited on the pad only. Restore affects one tile. Download the 768 × 128 transparent PNG before closing.

At 12 drawings per second compute floor((seconds − 2.25) × 12) only during the half-open hit interval [2.25, 2.75). Use texel centers and disable mipmaps to avoid neighbor bleeding. Keep the origin fixed while extending the leading spikes. Check a miss and a backward seek.

## 33 | A plasma core

[Pulse Cannon artist breakdown](https://realtimevfx.com/t/step-by-step-vfx-breakdown-pulse-cannon-effect/3161) discusses focusing noise and energy toward a center. The lab evaluates veins, radial rings or angular spirals on a sphere in object space, followed by a response curve, tint and a view-space rim. Apply contrast before increasing power. At 1.76 s compare all three patterns with the same color. Look for aliasing on small or distant cores. Reduce spatial frequency before adding samples.

## 34 | Build the spirit in 3D

[Three.js Curve](https://archive.threejs.org/docs/api/en/extras/core/Curve.html) describes tangents and tube frames. serpent() sweeps a Catmull–Rom spine, contracts vertices toward their arc-length centers near the tail and recomputes normals. UV bands suggest scales. Tangents orient 41 instanced dorsal fins. Horns and whiskers use smaller tapered tubes. A sinusoidal displacement has zero amplitude at the endpoints. The jaw and head use a separate transform.

Review the horn clearance at both aspect ratios. In a larger-motion rig drive fins and the head from the displaced spine to prevent separation. Here fin anchors follow the rest curve and small body offsets are a stylized approximation. The creature is a procedural prop with no exported skeleton.

## 35 | World transition

[RenderTransitionPass](https://threejs.org/docs/pages/RenderTransitionPass.html) illustrates mask-based scene transitions. landscape() evaluates two palettes, a sun and five depth layers in one background shader. A moving radial boundary blends the night sky into a warm mountain setting. Keep the foreground legible at the midpoint. This is a backdrop change. For separate 3D worlds, render both scenes to different targets, composite once, and release the outgoing target after the transition. Profile the overlap interval.

## 36 | Impact framing

[W3C G19](https://www.w3.org/WAI/WCAG21/Techniques/general/G19) gives guidance on limiting flashes. The screen accent defaults off. When enabled, one edge-weighted pulse decays within 140 ms after confirmed contact. It leaves the center clear. The editor plays once. Check cumulative flashes across simultaneous abilities and rapid replays. A single isolated effect cannot establish accessibility compliance. Review static frames with the effect disabled when appropriate.

## 37 | Material interaction

[Epic's parameter collection guide](https://dev.epicgames.com/documentation/en-us/unreal-engine/using-material-parameter-collections-in-unreal-engine) explains driving materials from shared values. The core position, tint and charge feed a separate clothing shader. Compare layer 37 on and off at 1.70 s with 33 enabled. This is an artistic response on a rigid garment, independent of scene lights and shadows. The garment normal and source direction must share a coordinate space. For an orbiting production camera, transform both into view space. For skinned characters compute the position and normal after morph and skeleton evaluation. Never overwrite approved character materials globally.

## 38 | Orchestrate the phases

[GDC Artistic Principles for VFX](https://media.gdcvault.com/gdc2017/Presentations/Chamberlin_Keyser_ArtisticPrinciplesVFX.pdf) connects anticipation and timing to perceived threat. Use a single absolute 0–4 second clock. At 0.32 s start opening the world, at 0.52 s summon the serpent, at 1.76 s start the cut and at 2.25 s gate the contact poses. The arc clears by 2.91 s and the environment recovers by 3.92 s. Toggle 38 to hold the main shapes open for art review. It leaves secondary movement active. Camera lock is independent.

The hit checkbox models a latched result. In gameplay use the actual event time and position. Never let time scrubbing trigger damage or audio. Give cancellation and camera ownership to the host.

## 39 | Small material graph

[Three.js TSL](https://threejs.org/docs/pages/TSL.html) documents composable shader expressions. The WebGL editor uses a fixed graph compiled into GLSL. Source A and B feed one operator, then a curve and tint. Solo ignores B. Addition uses a reduced contribution from B. Product preserves intersections. Absolute difference reveals boundaries. Each source has three choices and the response supports smooth, stepped and inverted values. The topology is fixed. This is not a freeform node canvas or a TSL importer.

Export and reload JSON. Only named operations from allowlists are inserted into GLSL. Reject unknown names, invalid colors and out-of-range power. Tint and intensity updates retain the compiled GPU program. Check that an invalid file leaves the last valid material intact.

## 40 | Quality budgets

[WebGLRenderer documentation](https://threejs.org/docs/pages/WebGLRenderer) covers drawing-buffer scale and renderer counters. Three presets select pixel ratio, sphere segments and fleck count.

| Preset | Ratio | Width segments | Flecks |
| --- | ---: | ---: | ---: |
| Low | 0.80 | 32 | 92 |
| Medium | 1.15 | 60 | 250 |
| High | 1.55 | 96 | 520 |

The room reports actual buffer dimensions, calls and triangles. Its tier sets sphere segments and flecks; the pixel ratio is the room's own (the screen's, at most 1.5). Two static batches retain separate lit and unlit head materials. The head remains animated as a unit. At 1.76 s in the desktop test, batching reduced the stage from 60 calls to 22 with the medium triangle count unchanged at 10,754. Visible components and counts vary by time. High consumes roughly 3.75 times the pixels of low at the same CSS size. Measure GPU frame time, memory and thermal behavior on target hardware before choosing defaults. The selector is manual.

## Integration and test

```js
import { shrine } from './wyrm-stage.mjs'
import { levels, graphDefault } from './wyrm-art.mjs'
const fx = shrine()
scene.add(fx.root)
fx.change({ ...graphDefault, source: 'storm', blend: 'difference' })
const quality = 'medium'
renderer.setPixelRatio(levels[quality][0])
fx.seek(seconds, { aspect: width / height, hit: confirmed, quality })
renderer.render(scene, camera)
fx.dispose()
```

The caller supplies light and framing. Passing camera to seek lets the demo director overwrite that camera. Omit it to retain the host view. Layer flags correspond to 31–38 in order. The stage owns its map including a supplied custom atlas. Remove the background for compositing over an existing level.

Open the room in the project Studio (`window.__studio.vfx.open("wyrm")` until the shell lists rooms). The eight studies are the source's layers, hit and miss its outcomes; Khóa máy, the tier, the six frames on the paint pad (one 128 × 128 frame at a time, the frame before faintly behind) and the core's graph form are the room's own controls. From the repository root run `node tests/vfxlib.mjs` (no browser: the timing's frames, graph validation) and `node tests/studio-vfx.mjs work/<build> wyrm` (muted headless Chrome: eight toggles, six frames, three patterns, four blend modes, three tiers, miss gating, rewind, painting, the sheet PNG, the graph JSON round-trip, an invalid graph refused, GL errors and no program linked while playing). Multisampling caused occasional one-unit channel variation in this environment. Compare raw byte buffers with a tolerance of two levels per channel and require more than 60 changed channels for a positive visual difference. This verifies visible changes, not aesthetic quality.
