# Thiên Lôi | Studies 09–13

Use [tempest.mjs](../../../../packages/vfx/library/tempest.mjs) for modular Three.js effects and the Studio room Thiên Lôi ([rooms/tempest.ts](../../../../apps/studio/vfx/rooms/tempest.ts)) for the complete exercise. Since Studio v2 (loop V7, 2026-12-19) the room replaces the offline lab and the module lives in the project at packages/vfx/library. The curve values, motifs, GLSL and timing below are original choices. None are measurements of commercial games.

## Research and art direction

[Kuro Games on Wuthering Waves](https://www.unrealengine.com/developer-interviews/exploring-the-post-apocalyptic-charm-of-asg-open-worlds-in-wuthering-waves?lang=en-au) describes carrying a spiral, gold and shared material controls through Echo states. [Haoyu Cai on Genshin Impact at GDC](https://www.gdcvault.com/play/1027539) discusses art pillars and the relationship between visual choices and game design. Apply both at the design level. Repeat the eight-point motif in the charge dial and suspended crown. Reserve amber for targeting and violet for energy. Give the discharge the strongest contrast. Judge the shot at small scale before adding bloom.

## 09 | Directed particle motion

[Bridson, Hourihan and Nordenstam](https://doi.org/10.1145/1275808.1276435) construct procedural velocity fields from curls. This exercise uses a simpler analytic stream function in the horizontal plane. With ψ = 0.62(x² + z²) + 0.28 sin(2x) sin(2z), take velocity (∂ψ/∂z, −∂ψ/∂x). The continuous planar divergence cancels by equality of mixed partials. The discrete integration, inward envelope and vertical lift intentionally change the resulting density.

flow(count, seed) precomputes 81 positions per track. Sample by absolute seconds, align each shard to the neighboring segment, shrink at wrap and reuse one instance buffer. The default caches 36,450 vectors. Pool across casts. For many simultaneous emitters measure CPU matrix uploads and memory first. Lower count before changing the trajectory. Compare 0.65 s to the same frame after scrubbing backward. Watch for visible births, sharp turns and a dense center obscuring the target.

## 10 | Lightning that grows from its parent

[Ray Kiln's lightning study](https://www.raykiln.dev/lightning/) illustrates recursive midpoint displacement and branching. Keep both endpoints fixed. Perturb interior points in XZ and multiply amplitude by 0.57 each subdivision. A seven-level trunk produces 128 segments. Fourteen limbs and fourteen forks add 448 and 112 segments. Index all ribbons in one mesh. Give every fork the parent reveal time at its attachment. Use a narrow white core and broader violet falloff.

Freeze at 1.10 s. A branch should have a lit parent. At 1.20 s gate the return stroke on confirmed contact. Change seed per cast, never per display frame. The ribbon width is along local X for this front shot. For arbitrary views construct a camera-facing side vector perpendicular to the local tangent, retaining the previous side near parallel views. Test the edge-on case before binding to a moving actor.

## 11 | Distortion with a protected boundary

[GPU Gems 2, chapter 19](https://developer.nvidia.com/gpugems/gpugems2/part-ii-shading-lighting-and-shadows/chapter-19-generic-refraction-simulation) describes perturbing scene texture coordinates. [Three.js post-processing](https://threejs.org/manual/pages/post-processing.html) supplies the preceding image via tDiffuse. Use RenderPass → ripple → optional bloom → [OutputPass](https://threejs.org/docs/pages/OutputPass.html). Draw HUD afterward.

Project the strike after camera updates. Scale horizontal UV distances by the aspect ratio. The signed pulse x exp(−x²) compresses one band and expands the adjoining one. Fade at screen edges and disable the pass outside 1.20–1.86 s, on miss, offscreen or with reduced motion. For the optional radius, unproject the viewing ray, intersect the horizontal anchor plane and attenuate offsets near the outer circle. At 1.36 s toggle the pass and check both rim and petals. The approximation also affects foreground pixels. For actor exclusion use a depth or object mask. A projected ring on sloped terrain needs a different mask.

## 12 | Ground readability

[Riot on gameplay clarity](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/) emphasizes visual hierarchy and correspondence with hitboxes. Keep the perimeter stationary and advance an inner sweep. Build petals and diamonds from radius and angle. [GLSL fwidth](https://docs.gl/el3/fwidth) estimates fragment variation. Use it to soften thin contours, keep smoothstep edges ordered and inspect grazing angles. The nominal radius is 3.7 local units. The contour sits just inside it. In production obtain the actual gameplay radius and validate the projection against collision debug views. This plane assumes flat ground and unit scale. Test stairs and ledges separately.

## 13 | Shot direction and lifecycle

[Epic's camera guide](https://dev.epicgames.com/documentation/unreal-engine/cinematic-cameras-in-unreal-engine?lang=en-US) explains framing controls. Three.js PerspectiveCamera uses vertical FOV. The lab eases from 37° to 33° by 1.18 s, then releases by 1.64 s. The charge begins at zero, leader at 0.93 s, contact at 1.20 s and recovery ends at 2.50 s. Keep one time source. On cancellation detach the effect and remove its pass. Reduced motion disables camera travel, halo rotation and UV displacement. Particle and bolt animation remain.

```js
import { ultimate } from './tempest.mjs'
const fx = ultimate({ seed: 23, count: 450, radius: 3.7 })
scene.add(fx.group)
composer.insertPass(fx.pass, 1) // immediately after RenderPass
// Each frame after camera matrices have been updated
fx.seek(elapsedSeconds, camera, camera.aspect, {
  hit: confirmedForThisCast,
  motion: !reduceMotion,
  controlCamera: false,
  layers: [true, true, true, true, true]
})
composer.render()
// On completion or cancellation
composer.removePass(fx.pass)
fx.dispose()
```

Use a dedicated perspective camera for controlCamera true. The director assumes a world-origin stage and overwrites framing. Keep it false for a gameplay camera. The room's hit outcome simulates a latched hit at 1.20 s. Adapt to authoritative timing before integration. Individual flow, lightning and sigil objects expose seek and require disposal of geometry, material and instance buffers. ripple is a separate ShaderPass.

## Reproduction

Open the room in the project Studio (`window.__studio.vfx.open("tempest")` until the shell lists rooms). The five studies are the source's layers, hit and miss its outcomes, and Giảm chuyển động is the room's own switch. From the repository root run `node tests/vfxlib.mjs` (no browser: repeatable flow, miss gating, offscreen suppression, the layers and switches of ultimate) and `node tests/studio-vfx.mjs work/<build> tempest` (muted headless Chrome: five toggles, six times, repeatability, miss gating, reduced motion, GL error state and no program linked while playing). Image differences only establish rendering changes. Inspect silhouette, rim stability and occlusion separately. Profile actual GPU time at target resolution with bloom disabled and enabled. The room draws at the screen's pixel ratio, at most 1.5×, which costs 2.25× as many pixels as 1×.
