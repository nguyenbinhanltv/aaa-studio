# Tam Ấn | Studies 41–50

Use [art tools](../../../../packages/vfx/library/trinity-art.mjs), [signature factory](../../../../packages/vfx/library/trinity-stage.mjs) and the Studio room Tam Ấn ([rooms/trinity.ts](../../../../apps/studio/vfx/rooms/trinity.ts)) independently; since Studio v2 (loop V8, 2026-12-20) the room replaces the offline review editor, and the two modules live in the project at packages/vfx/library. These are original studies. The sources inform artistic and engineering decisions. Timings, shapes and samples are specific to the lab.

## 41 | Establish a visual hierarchy

[Riot on gameplay clarity](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/) connects silhouette, hierarchy and perceived gameplay. Give each cast one contour, one timing cue and one material response. Use the same framing to compare the three examples at strike + 260 ms. Turn off bloom, use grayscale, then check dark, gray and light backgrounds. Confirm a viewer can name the motif without reading the labels. Check face separation, readable hand positions, clear leading edges and return to neutral. Grayscale is a CSS preview and does not change the source pixels or exported report.

## 42 | Paint for coverage and value separately

[Real Time VFX artists](https://realtimevfx.com/t/how-do-you-do-this-battlerite-ruh-kaan-fresnel-edge/3074) discuss building shapes with painted gradients and deliberate openings. Each 512² PNG uses alpha for coverage and red for the tint-to-highlight ramp. Keep data textures untagged. The six original masks use authored vector shapes. The editor adds direct freehand painting, adjustable value and size, erasing, five undo states per mask, reset and PNG import/export.

Draw a dark line into a wing. It should retain coverage. Erase next to it to cut a transparent slit. Keep gaps wide enough to remain visible at reduced resolution. The fire wings use wing and tail, the flames use flame, ice uses petal, storm uses feather and all share spark. The editor changes the shared mask. To restore a session, load the preset and import edited 512 × 512 PNG files into their corresponding slots. Preset JSON contains parameters only.

## 43 | Lightning as a directed gesture

[Ray Kiln's lightning study](https://www.raykiln.dev/lightning/) describes midpoint subdivision and branching. Each seeded trunk is divided six times. Seven side branches per trunk start at stored vertices. A child reveal is offset by the parent parameter so it cannot precede its attachment. A GLSL strip separates a narrow pale center from a colored falloff. Examine the leader 200 ms before contact, then toggle hit to suppress the return stroke. Width here follows local X. For arbitrary viewpoints generate camera-facing strip sides from tangent and view direction.

## 44 | Fracture planes and physical pieces

[Real Time VFX ground fissure discussion](https://realtimevfx.com/t/heres-how-to-open-cracks-fissures-or-holes-on-the-ground-in-unity-urp/15567) discusses depth-mask approaches to openings. The lab uses a flat additive ground plane. In each cell, compare the two nearest randomized feature distances. Their small difference traces an edge. Reveal edges by radius and add a separate traveling front. Trigger 28 instanced pieces only on confirmation. Compare age 0.10, 0.26 and 0.85 seconds. There is no terrain cut or physics query. Use terrain depth, normals and gameplay collision before adapting to slopes or destructible geometry.

## 45 | Water and ice

[GPU Gems on water caustics](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-2-rendering-water-caustics) describes concentrating light through water. Băng Liên uses a stylized approximation. Animate the distance field with two crossing sine components, widen the bright cells and keep the crystal edges still. Radially open the petals in sequence and place elongated octahedra on the returning wave. Inspect contact and recovery for sliding feet. No ray tracing, refraction or fluid solver is involved.

## 46 | Separate fire, smoke and embers

[80 Level's smoke study](https://80.lv/articles/how-to-achieve-a-2d-look-with-3d-smoke) illustrates controlling smoke separately. Hỏa Điệp combines flame-specific UV motion, rising seeded sparks and 22 expanding faceted puffs behind the wings. Keep the flame anchor stable and vary the tips. The smoke grows and dissipates in its own interval. Recheck the character with the particle layer disabled. For lower fill cost reduce transparent card overlap before reducing the readability of the silhouette.

## 47 | Character signatures

[Kuro Games on Wuthering Waves](https://www.unrealengine.com/developer-interviews/exploring-the-post-apocalyptic-charm-of-asg-open-worlds-in-wuthering-waves?lang=en-au) describes unifying the visual presentation across a combat loop. Here the crown, clothing, shape and attack rhythm repeat a motif. The three figures are rigid geometric variants sharing a base. They are independent of the user's approved character assets.

| Preset | Main read | Strike | Distinguishing detail |
| --- | --- | ---: | --- |
| Hỏa Điệp | Wide upper wings and trailing lower lobes | 1.32 s | Forked head ornaments and rising flame tips |
| Băng Liên | Upward opening petals | 1.62 s | Pale dress, crystal crown and moving floor light |
| Lôi Vũ | Swept angular feathers | 1.08 s | Side prongs, fast opening and twin leaders |

Use a matching hand or root anchor for each layer when moving to a rig. Keep hit ownership outside this visual library.

## 48 | Camera and light

[Three.js PerspectiveCamera](https://threejs.org/docs/pages/PerspectiveCamera.html) defines vertical field of view. [PointLight](https://threejs.org/docs/pages/PointLight.html) exposes decay and distance. The editor eases from 36° toward 33° during charge and releases over 440 ms. Narrow screens increase distance. Locking the camera retains the timeline. A colored point light with decay 2 follows the charge and confirmed pulse. Test light alone with bloom disabled. Omit the optional camera argument to retain the gameplay camera. The lab only changes its own camera.

## 49 | Presets and event time

[Epic's Niagara module reference](https://dev.epicgames.com/documentation/en-us/unreal-engine/system-and-emitter-module-reference-for-niagara-effects-in-unreal-engine) organizes reusable behavior at different scopes. Keep reusable texture resources separate from per-cast objects. The validated preset selects style, colors, strike, spread and seed. The title comes from the style registry. Rebuild after preset changes. Use seconds, and a latched hit flag only for the current cast. A miss retains the gesture but suppresses the contact pulse, fragments, floor and smoke. Remove the instance on interruption.

```js
import { library, presets, validate } from './trinity-art.mjs'
import { signature } from './trinity-stage.mjs'
const textures = library()
const cast = signature(validate(presets[1]), textures)
scene.add(cast.root)
cast.seek(seconds, {hit: confirmedForCast})
// Remove this cast on completion or cancellation.
cast.dispose()
// Release the shared kit after the last instance.
textures.dispose()
```

Provide scene lighting and a flat ground receiver at local Y = 0. The five factory switches are main form, elemental particles, ground, light and camera. Bloom belongs to the host composer. The lab uses RenderPass, UnrealBloomPass and OutputPass.

## 50 | Reproducible visual checks

[MDN on disjoint timer queries](https://developer.mozilla.org/en-US/docs/Web/API/EXT_disjoint_timer_query) explains GPU timing and disjoint samples. This portable lab instead reports wall time for render plus synchronous readback. It includes browser and driver costs. Do not convert it to expected device FPS. Run three warm-ups then 30 evenly spaced times over 3.8 s. Export the median, nearest-rank p95 and raw samples. The room adds each measure as a row of its table: preset, median, p95, the most draw calls and triangles of one frame. For GPU attribution use a supported asynchronous timer on target hardware and discard disjoint samples.

The three-frame review samples 65% of charge, strike + 260 ms and strike + 1.13 s. Weights 0.2126, 0.7152 and 0.0722 apply to display bytes. The mean and share at or above 245/255 describe output luma. They do not measure physical luminance or detect single-channel clipping. Compare at equal buffer size and background. The report records preset, hit, camera lock and layer states. Save edited masks separately. Export writes the most recent measurement. Rerun after adjustments.

Open the room in the project Studio (`window.__studio.vfx.open("trinity")` until the shell lists rooms). A preset is changed only through `validate()`: its buttons, its four settings and a preset file. From the repository root run `node tests/vfxlib.mjs` (no browser: presets, timeline, what `validate()` refuses) and `node tests/studio-vfx.mjs work/<build> trinity` (muted headless Chrome: preset round trips, an invalid preset refused, three moments reviewed, six different masks, the paint pad with undo and PNG reload, hit/miss, six switches, repeatability, GL status, the timing row and its export, no program linked while playing). Desktop reviews and the narrow timing sample have different buffer sizes. Never compare those timings directly. Require human review at full speed and on the final character before production signoff.
