# Cẩm Lý | Studies 51–60

Use the [runtime](../../../../packages/vfx/library/koi-runtime.mjs) for isolated components, [stage](../../../../packages/vfx/library/koi-stage.mjs) for the original sword and fish exercise, and the Studio room Cẩm Lý ([rooms/koi.ts](../../../../apps/studio/vfx/rooms/koi.ts)) for the preset workbench; since Studio v2 (loop V8, 2026-12-20) the room replaces the offline page, and the two modules live in the project at packages/vfx/library. This is a synthetic 2.4 s test clip. No timings, assets or shaders were extracted from commercial games.

## 51 | Vector field authoring

[Catlike Coding on texture distortion](https://catlikecoding.com/unity/tutorials/flow/texture-distortion/) explains two phases separated by half a period. The editor stores brush direction in RG. Decode (byte − 128) / 127, invert Y for the texture orientation, and sample the ribbon pattern twice with phase offsets 0 and 0.5. A triangular blend gives each phase zero weight at its own wrap. Avoid sRGB conversion. B is reserved.

At 1.13 s drag a stroke perpendicular to the long axis. Check the bend in the internal filaments. Set flow to zero for a control. Export 512 × 128 PNG while editing. JSON records the scalar gain separately. A neutral spot has R and G at 128. The eight-entry undo history and drawn texture are shared by the presets.

## 52 | Geometry from blade sockets

[Epic's Animation Notifies](https://dev.epicgames.com/documentation/unreal-engine/animation-notifies-in-unreal-engine) describes two attachment points and trail width. In this fixture the strip covers the outer 1.48 units of a 3.07-unit blade. trace() writes 81 pairs into reusable buffers. Compute U from cumulative tip distance so slow poses consume less texture length. Clamp the sampling window to 0.54–1.06 s. Check reversals, repeated samples and discontinuities at low speed. Reset history on discontinuity. Transform both endpoints to the same local space before using a moving parent.

## 53 | Animation and events

[Three.js AnimationMixer](https://threejs.org/docs/pages/AnimationMixer.html) exposes time control for sampling clips. recordSockets uses a dedicated mixer with a single enabled action, identity parent and normal speed. It is intended for an isolated clip. Avoid seeking a live blended controller. For IK or physics, capture socket matrices after all pose corrections each frame.

The fixture records 481 samples over 2.4 s. A 180 Hz bake missed the tight contact tolerance because 1.06 × 180 falls between samples. At 200 Hz the marker lands at index 212. For arbitrary animation times insert the actual authored markers into the sample sequence. Do not move the gameplay event to match a convenient sample.

| Time | Visual rule |
| --- | --- |
| 0–0.54 | Wind-up, material charge and approach |
| 0.54–0.83 | Open the trail and begin the stroke |
| 0.83 | Optional cancellation freezes the ribbon, then eases the arm toward rest |
| 1.06 | Stop adding samples and gate contact on confirmation |
| 1.72–2.40 | Clear trail and return to the initial pose |

phase is reversible. eventCursor is separate. advance delivers markers crossed in (previous, now] including skipped ticks. A backward seek re-arms future markers. For purely visual scrubbing use reset(time) or omit the cursor. Never connect preview events directly to damage, inventory or audio.

## 54 | Impact layers

[Epic's sparks tutorial](https://dev.epicgames.com/documentation/en-us/unreal-engine/how-to-create-a-sparks-effect-in-niagara-for-unreal-engine?lang=en-US) separates spark emitters. The demo combines an expanding ring, a short pointed flare and 82 instanced shards with independent seeded velocities. Bias part of the fan along a preferred direction. For a real weapon orient it using measured blade velocity and surface normal. At 1.13 s compare hit, miss and cancel. Only the confirmed hit may keep an active contact lease. The contact is simulated at the sampled tip. Replace it with the host's actual contact point and timestamp for integration.

## 55 | Localized refraction

[NVIDIA GPU Gems 2](https://developer.nvidia.com/gpugems/gpugems2/part-ii-shading-lighting-and-shadows/chapter-19-generic-refraction-simulation) explains perturbing a rendered scene texture. Insert refraction after scene render and before bloom and output conversion. Project the contact after camera updates. Correct for aspect ratio, attenuate near screen edges and vary channel offsets slightly. The pass disables offscreen, after 550 ms, on miss and when force is zero. It is screen-space distortion with no depth exclusion. Render HUD afterward and add a mask before exposing foreground characters to it.

## 56 | Shot sequencing

[Epic's camera cut workflow](https://dev.epicgames.com/documentation/unreal-engine/creating-camera-cuts-using-sequencer-in-unreal-engine) separates shot direction from animation. This exercise blends one dedicated camera across anticipation, release and recovery. It changes vertical FOV from 36° toward 32° before release. Lock layer 56 to compare the exact contact frame. The editor initially disables layers 55 and 56 for reduced motion. A camera provided to tide.seek is overwritten. Use a dedicated preview camera. Omit it for host-controlled framing and call the distortion pass separately with updated camera matrices and world-space contact.

## 57 | Skeletal spirit

[Three.js SkinnedMesh](https://threejs.org/docs/pages/SkinnedMesh.html) requires a skeleton plus per-vertex bone indices and weights. The procedural koi has seven bones and a tapered ring body. Each vertex blends adjacent joints. The tail and fins share skinning data and the eyes and barbels are attached to the head. Offsetting yaw and roll by joint index propagates the swim cycle. Inspect the tail at extreme angles, check the weight sum and ensure culling accounts for the displaced mesh. This small fixture disables frustum culling on the fish. The sword user is a separate rigid assembly animated by a clip.

## 58 | Transformation

[MeshStandardMaterial](https://threejs.org/docs/pages/MeshStandardMaterial.html) supplies emissive color and intensity. Use an instance-owned material for each mutable component. The body uses a restrained tint and the blade a brighter edge. Both follow the same summon envelope and return to zero. Avoid mutating shared GLB materials. Clone the affected slots and restore their original references when ownership ends.

## 59 | Bounded lifetime

[Game Programming Patterns, Object Pool](https://aghardeshir.github.io/game-programming-patterns/html/object-pool.html) describes reuse and capacity tradeoffs. createPool preallocates visual resources. Each acquisition has its own token. A stale release cannot invalidate a newer lease. Exhaustion returns null. Drop a cosmetic request or select an explicit replacement policy. Never suppress gameplay because a pool is full. Clear hides the contact. The next seek rewrites transforms, colors and timing. Do not retain or mutate a released value.

The lab reserves three contacts but its single-target cast requests at most one at a time. The lease wrapper itself is allocated per acquisition. Tests cover exhaustion, stale release, repeated casts and shutdown. Pooling does not bound translucent fill rate.

## 60 | Preset workbench

[Niagara key concepts](https://dev.epicgames.com/documentation/en-us/unreal-engine/key-concepts-in-niagara-effects-for-unreal-engine) describe reusable emitters combined into systems. The local editor filters three named variants of the same stroke. Previews indicate color and approximate ribbon shape. Validate IDs, colors, history, flow and refraction on import. Reimport updates the matching slot. Save a preset and its shared PNG before leaving. There is no project-wide scan, database or permanent asset registration.

```js
import { catalog } from './koi-runtime.mjs'
import { tide } from './koi-stage.mjs'
const fx = tide()
scene.add(fx.root)
composer.insertPass(fx.distort, 1)
fx.seek(seconds, catalog[0], {
  mode: confirmed ? 'hit' : 'miss',
  camera: previewCamera, aspect: width / height
})
composer.render()
// On teardown
composer.removePass(fx.distort)
fx.dispose()
```

Layer order is ribbon, impact, distortion, camera, spirit and transformation. For this fixture use an identity parent. The factory owns its flow texture including a supplied one. For a real game use the individual runtime modules with your own rig and authority.

Open the room in the project Studio (`window.__studio.vfx.open("koi")` until the shell lists rooms). The refraction pass goes into the room's composer between the scene and the bloom; the flow map is painted on the paint pad (the ink is the stroke's direction, scaled by the shade); a socket table records the blade's base and tip with recordSockets() at the six moments. From the repository root run `node tests/vfxlib.mjs` (no browser: the pool, the event cursor, validation, the koi's seven bones and skin weights, 100 lifecycle iterations, the trace's end at the contact) and `node tests/studio-vfx.mjs work/<build> koi` (muted headless Chrome: six switches, three outcomes at 1.12 s, repeatability, preset and PNG transfers, an invalid preset refused, editing, search, the socket table, the paint pad, GL errors and no program linked while playing). At 1.13 s the desktop preview went from 116 to 32 calls after static batching and eye edits. The count includes post-processing. It is not a hardware timing result.
