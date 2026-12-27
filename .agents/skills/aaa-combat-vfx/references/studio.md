# Vesper VFX Studio | Studies 61–70

Use the Bàn phối room of the project Studio ([rooms/prism.ts](../../../../apps/studio/vfx/rooms/prism.ts), "Thư viện VFX") and [the reusable module](../../../../packages/vfx/library/prism.mjs). Since Studio v2 loop V9 (2026-12-20) the offline shell, its builder, the composition editor page and its test are gone from HEAD; they stay in git tag `vfx-library-frozen`. The sources describe principles and public APIs. The scenes, presets and numeric choices are local exercises. Do not attribute them to the internals of a commercial game.

**In the project Studio.** [The library boundary](archive-policy.md) overrides all historical build, launch and edit instructions here. Open the room with `window.__studio.vfx.open("prism")` or from the "Thư viện VFX" area.

## 61 | Shape language

[Riot on clarity](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/) describes how silhouettes and ability hierarchy aid recognition. Compare Thiên Hồ, Xích Diệm and Nguyệt Ảnh at normalized time 1.34. Identify the continuous arc, curling flame and broken facets in grayscale. Keep the leading sweep distinct from the returning upper stroke and the face visible between them. Disable bloom before judging the contour. Grayscale is a preview filter. Captured PNGs retain color.

## 62 | Slash painting

[Venom Slash breakdown](https://realtimevfx.com/t/venom-slash-breakdown-of-the-effect-included/18903) motivates mapping coverage onto a curved surface. The studio reuses the four authored vector masks from exercise 05 and adds pointer strokes with five undo states. Ink and erase change alpha. A black opaque PNG will still cover the whole strip. Use transparent 1024 × 256 PNG files. The horizontal axis runs tail to tip. The fragment shader flips V once. Leave negative space wider than a few output pixels. Check the cropped tip and interior gaps at playback speed. Export before replacing a working stroke.

## 63 | Elemental fields

[The Book of Shaders on fBM](https://thebookofshaders.com/13/) explains adding frequencies at decreasing amplitudes and warping the sampling domain. element(seed) generates a repeatable 256² texture. Two wrapped value-noise samples perturb coordinates. Five octaves from 4 to 64 cells contribute to the field. Red shifts the contour, green isolates ridges and blue gates emission. Keep this texture in data space. Change the seed while paused and export the PNG to inspect the channels. It is regenerated from the preset seed on import.

## 64 | HDR highlight selection

[UnrealBloomPass](https://threejs.org/docs/pages/UnrealBloomPass.html) provides threshold, radius and strength. Use a linear HDR intermediate, RenderPass, bloom and OutputPass. The environment clamps its output below 0.94. The threshold is 1.01 so sufficiently bright emissive details receive the glow. This is luminance selection. Any bright surface crossing the threshold participates. For strict per-object isolation use an additional masked render with occluders. Compare enabled and disabled at the same time before increasing emission.

## 65 | Coupled dissolve and fragments

[Cyanilux on dissolve](https://www.cyanilux.com/tutorials/dissolve-shader-breakdown/) describes thresholding and outlining a surviving edge. Use one GLSL gate for both the opaque surface and particle vertex shader. The threshold advances through local height plus sampled red noise. The surface discards negative signed distance. Fragments begin moving when the same distance crosses zero at their sampled anchors. Inspect normalized seconds 1.34, 1.64 and 2.10. Disable 65 to suppress both linked layers. The rigid sample is an unindexed triangle list. A live skeleton requires posed positions and matching deformation in both passes.

## 66 | Instanced GPU motion

[Three.js InstancedBufferGeometry](https://threejs.org/docs/pages/InstancedBufferGeometry.html) and [InstancedBufferAttribute](https://threejs.org/docs/pages/InstancedBufferAttribute.html) separate mesh data from per-instance values. The CPU generates 1,400 anchors and seeds per caster once. The vertex shader derives age, orbit, travel and scale from absolute time. Scrubbing needs no simulation history. Triangle choice is uniform by index and biases dense geometry. Use area-weighted selection on production models. Zero-sized instances still incur vertex work. The displayed particle counter measures submitted instances.

## 67 | Character energy network

[Three.js curve sampling](https://archive.threejs.org/docs/api/en/extras/core/Curve.html) provides tangents and arc-length sampling for tubular geometry. The two paths connect chest, shoulders, hands and crown on the primary rigid figure. A moving UV pulse preserves a readable energy direction. For a posed actor evaluate sockets after the pose, convert to effect-local coordinates and update a retained strip or tube. Do not bind the hardcoded points to a different skeleton.

## 68 | Ultimate environment

[Three.js fog guidance](https://threejs.org/manual/pages/fog.html) explains continuity between scene depth and background. The exercise instead draws four procedural ridge layers with progressively darker depth values, radial shafts and an eclipse. One envelope controls their transition and recovery. Turn off 68 to inspect the isolated subject. This is a screen-space environment study. Replacing real terrain, lighting and weather requires separate ownership and restoration.

## 69 | Party budgets

[Epic's Niagara performance budgeting](https://dev.epicgames.com/documentation/unreal-engine/performance-budgeting-using-effect-types-in-niagara-for-unreal-engine) motivates prioritizing important emitters. The editor switches between one, three and seven figures. With multiple figures the primary receives the ceiling of 55% of the requested quota. Split the remainder evenly and distribute leftovers deterministically. Secondary figures use lower emission and omit the second sweep and energy paths. Seven casters are preallocated. The quota limits submission, not allocation. At 1.64 seconds with seven figures, Thiên Hồ, 1,000 instances and bloom enabled, the muted desktop test recorded 39 draw calls and 28,912 triangles including postprocessing. These counters are not GPU frame timing. Profile device cost and overlapping translucent coverage separately.

## 70 | Studio and preset exchange

The offline shell that embedded 11 editors in iframes is gone (loop V9); every room now mounts in the project Studio's own viewport. User JSON is validated data. Build only from reviewed local modules.

The room keeps up to 24 snapshots in this browser (localStorage `vesper_prism_presets_v1`, as the Studio's shader presets). Each entry stores validated recipe fields, six layer flags and the painted mask as a PNG data URL. Select Lưu bản after editing; Xóa bản removes the selected one. Xuất bộ exports saved snapshots, or the current recipe if no snapshots exist. JSON import appends after validation. Actor count, budget, time and grayscale stay local to the preview. The editor also accepts colors from Cẩm Lý, Tam Ấn or Long Ấn JSON. It does not convert their full scene logic. Other labs retain native exports. The gallery builder checks downloaded file hashes and preserves the embedded MIT notices.

## Reuse and checks

```js
import * as THREE from 'three'
import {paintBrush} from './brushes.mjs' // packages/vfx/library/
import {recipes, caster, element} from './prism.mjs' // packages/vfx/library/
const preset = recipes[0]
const ink = new THREE.CanvasTexture(paintBrush(preset.shape))
ink.flipY = false
const field = element(preset.seed)
const fx = caster(ink)
scene.add(fx.group)
fx.seek(seconds, preset, field, 1000, [true,true,true,true,true,true])
// Release the instance, then shared textures after their last consumer.
fx.dispose()
ink.dispose()
field.dispose()
```

The host controls bloom and horizon. Use 0–1,400 instances per caster. From the repository root, `node tests/vfxlib.mjs` checks the quota invariants, validation and palette adaptation without a browser; `node tests/vfx-prism.mjs work/<build> prism` checks the room on a build: six switches, three rendered themes, the seven-caster budget, the paint pad, PNG and preset transfer, palette adaptation, snapshots kept in the browser and WebGL errors; part `tour` opens every room in turn. `node tests/vfx-rooms-frozen.mjs work/<build> prism` compares the room with the old editor, built from its sealed files in `tests/fixtures/vfx-labs/`. Visual signoff on the intended character and device remains separate.
