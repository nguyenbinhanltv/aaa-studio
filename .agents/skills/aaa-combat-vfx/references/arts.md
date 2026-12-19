# Lục thức 04 · original Vesper studies

All six families use original geometry and procedural material code. No 00GameDevs imports or game models are required. The links below document external research. The timing, color, asset choices and recipes are studio exercises, not extracted game data.

## Reproduce

Use the repository root with the [lab dependencies](library.md). Choose a new file path. Pass an empty capture directory as an optional argument to the test. The existing lab still builds when the final arts argument is omitted.

```powershell
$lib = ".agents/skills/aaa-combat-vfx/assets/library"
node "$lib/build.mjs" "$env:TEMP/Luc-Thuc-04.html" arts
node "$lib/arts-test.mjs"
```

The [lab](../assets/library/arts-lab.mjs) opens paused at a designed sampling point. Use the family buttons, then the lower variant tabs. Compare hit, miss and cancel at the same playhead. Điểm chạm jumps to the proposed contact. Orbit to inspect the illusion from the side. Disable Glow to check primary shape without bloom. Space and cinematic effects favor a frontal view.

## Research, direction and transfer

### 01 · Sword Combat — cut / cross

[Sucker Punch](https://blog.playstation.com/2020/06/23/ghost-of-tsushima-mastering-the-katana/) describes the readability challenge of captured attack speeds. [Epic trail notifies](https://dev.epicgames.com/documentation/unreal-engine/animation-notifies-in-unreal-engine) use two sockets to define a trail. Separate a free energy crescent from an actual blade sweep. The example samples a curved centerline, a broad ink band and two displaced filaments. The second variant staggers two mirrored planes. Inspect the leading edge at 0.72 or 0.91 seconds. A production melee trail should take the evaluated grip and tip after posing. A two-cut visual does not grant two hits.

### 02 · Blood Eclipse — blood / crown

[NASA eclipse imagery](https://science.nasa.gov/feature/solar-eclipse-guide/) shows a dark occulting disk surrounded by a bright corona. Preserve the dark interior to make the rim legible. Vary the rim with angular noise, then cross it with three groups of 36 gold links. Each link shares geometry and rotates about the path tangent. The crown adds outward radial swords. The exercise approximates a decorative chain, not a constrained simulation. If the links appear detached, compare link length against local path spacing before increasing glow. For an attached chain sample from actual hand and endpoint transforms.

### 03 · Flying Sword — fan / rain

[Three.js Curve](https://threejs.org/docs/pages/Curve.html) distinguishes parameter steps from distance-aware samples. [InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html) reuses geometry while allowing independent transforms. Sample each spline into 129 positions once. Interpolate adjacent samples and use a nonzero direction at the endpoint. Eleven blades converge on a shared point or eighteen land across three rows. Each blade family uses four instanced parts. Review overlap from both flanks. The preview accents the final arrival only. Use explicit arrival IDs for real multi-target confirmation, never derive damage from the spline.

### 04 · Elemental Magic — fire / ice / bolt / wind

- Fire rises in tapering, uneven strands. Wind expands upward with regular helical spacing. [GPU Gems on fluids](https://developer.nvidia.com/gpugems/gpugems3/part-v-physics-simulation/chapter-30-real-time-simulation-and-rendering-3d-fluids) gives a more costly alternative. These presets use deterministic strips without a grid solver. Compare all four silhouettes in monochrome.
- Ice borrows sixfold structure from [NOAA's snow crystal reference](https://www.nesdis.noaa.gov/about/k-12-education/ice-snow/snowflake-simulator). Six spokes and a central spike share one instanced draw for 37 faceted shards. The geometry is stylized. Keep face contrast visible when lowering bloom.
- [Epic's beam tutorial](https://dev.epicgames.com/documentation/en-us/unreal-engine/how-to-create-a-beam-effect-in-niagara-for-unreal-engine) demonstrates jitter along a beam. Multiply displacement by a sine envelope so endpoints stay anchored. Time-quantized variation preserves deterministic scrubbing. Test a slower or static pattern for reduced motion.

### 05 · Gravity and Space — void / rift

[NASA's accretion disk visualization](https://science.nasa.gov/svs/black-hole-accretion-disk-visualization/) illustrates apparent light bending and repeated ring imagery. Use an opaque center, bright rim, compressed rotating bands and inward motes. The lab projects a local center into a second color pass for a masked radial and tangential offset. The rift compresses the disk and rotates its axis. This is a screen-space illusion. For integration reject centers behind the camera, transform through the owning group, account for depth and draw UI afterward. The standalone cast includes the disk, while lensing belongs to the host.

### 06 · Cinematic Ultimate — dawn / fall

[Epic's cinematic handoff](https://dev.epicgames.com/documentation/unreal-engine/blend-gameplay-animation-to-cinematic-animation-in-unreal-engine) motivates checking both entry and return. [Three.js post-processing](https://threejs.org/manual/pages/how-to-use-post-processing.html) places output conversion at the end. Dawn contracts a radial array. Fall lowers a giant blade between ranks of descending swords. Both return a bounded camera weight to the host. The lab applies FOV change and a soft letterbox before the final output. Restore the actual host FOV, active projection and bars on cancellation. A full game cutscene needs separate staging and approval.

## Runtime contract

[Factories](../assets/library/arts.mjs) use [geometry helpers](../assets/library/arts-primitives.mjs) and [shared textures](../../../../src/vfxlib/textures.mjs).

```js
import { cast } from './arts.mjs'
import { textures } from './textures.mjs'
const shared = textures()
const effect = cast('fan', shared)
scene.add(effect.group)
const cameraWeight = effect.seek(secondsSinceStart, {confirmed: hitConfirmed, cancelAt: cancelSeconds})
// On retirement, outside the frame loop
effect.dispose()
shared.dispose() // only after the last user of this texture set
```

Use absolute seconds. The preview defaults to no confirmation and no cancellation. Cancellation cuts the entire cast at the supplied seconds. The demo button cancels at 72% of the contact time. Pre-authored spell motion still plays on a miss. Confirmation adds only a primary impact at the proposed time. For delayed, multiple or independently located hits detach the accent and trigger it from gameplay records. Do not assign these timing values to existing attacks.

[Automated checks](../assets/library/arts-test.mjs) compare idle, end and cancelled frames, distinguish hit from miss, and sample visible pixels at the designed pose. This is a regression filter, not an art score. Validate screen clarity, GPU time and state ownership on the target hardware before integration.
