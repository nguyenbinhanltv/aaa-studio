# Tứ Linh · Khai Ấn | Studies 14–20

Use [bloom.mjs](../../../../packages/vfx/library/bloom.mjs) for individual effects and [bloom-stage.mjs](../../../../packages/vfx/library/bloom-stage.mjs) for the original geometric guardian and orchestration. The Studio room Tứ Linh ([rooms/bloom.ts](../../../../apps/studio/vfx/rooms/bloom.ts)) demonstrates brush input, renderer configuration and camera ownership; since Studio v2 (loop V7, 2026-12-19) it replaces the offline lab, and the two modules live in the project at packages/vfx/library. All numerical settings and equations below describe this exercise. The sources inform design decisions without implying identical implementations in commercial games.

## 14 | Deforming a 3D silhouette

[80 Level's tornado breakdown](https://80.lv/articles/neat-stylized-tornado-vfx-set-up-in-unreal-engine-s-niagara) shows layered geometry carrying a shader. [The Unity breakdown](https://80.lv/articles/making-zelda-like-vfx-with-unity) separates shockwave geometry, fragments and timing. Apply that separation by making shape, erosion and particle motion independently switchable.

mantle(map) submits twelve mirrored strips as instances. One plane has 68 by 12 cells. Across the draw this yields 19,584 triangles before clipping. The vertex shader uses the instance index for side and layer, U for reach and V for width. A sine envelope with zero endpoints localizes bends. Z displacement provides parallax. Keep the root dark enough to preserve the hands. At 1.34 s compare layer 14 on and off, then orbit the camera in an integration test. Inspect gaps, ribbon inversion and excessive additive overlap. Shader displacement extends past CPU bounds, so this sample disables frustum culling. Supply conservative effect bounds for many emitters.

## 15 | Paint time into the texture

[Real Time VFX artists](https://realtimevfx.com/t/how-do-you-do-this-battlerite-ruh-kaan-fresnel-edge/3074) describe hand-painted erosion pockets. [Cyanilux](https://www.cyanilux.com/tutorials/dissolve-shader-breakdown/) explains separating alpha cutout and edge bands. In the room the original mask uses authored vector paths. Edit it directly with the pointer on the paint pad: set brush size and gray value, erase, undo up to five steps, restore, export or import. Edits live in memory until saved as PNG.

The 512 × 256 image stores a grayscale scalar in red. Keep NoColorSpace, flipY false and invert V once in GLSL. Coverage uses smoothstep around m − threshold + wave. A narrow band near zero colors the receding edge. The width uses fwidth to damp shimmer. At 2.20 s paint three neighboring strokes at 80, 160 and 255. Increase the threshold. Dark strokes disappear first. Preserve black gaps to prevent one luminous sheet. A gray value is a survival order, not a linear lifetime in seconds. Ice additionally remaps coverage by facet.

## 16 | Four elemental motion studies

[Fire Lightning Spell](https://80.lv/articles/vfx-breakdown-fire-lightning-spell-in-ue4) connects mask motion and particle age. [GPU Gems on water](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models) explains layered waves. [Greg Tapper's ice study](https://realtimevfx.com/t/greg-tapper-sketch-27-ice/10536) explores crystal growth and prismatic surfaces. The lab abstracts these into inexpensive silhouettes and paths. The tornado example above informs the wind motion.

| Mode | Surface cue | Particle cue | Review at half speed |
| --- | --- | --- | --- |
| Fire | Rising tips and high-frequency edge modulation | Elongated sparks rising with lateral drift | Keep interleaved gaps at the tips |
| Water | Two traveling sine terms and depth swing | Parabolic droplets with height proportional to 4f(1−f) | Follow the crest and return |
| Ice | Tapered facets and a stepped value split | Short crystalline shards with seeded orientations | Read straight cuts at thumbnail size |
| Wind | Thin displaced curves with depth oscillation | Tangential streaks with rising helical paths | Verify the orbit crosses depth |

Switch at equal time. Layer 16 isolates the 195 particles. The element buttons also change the surface, palette and light. These are stylized kinematics. They do not compute fluid pressure, physical reflection or crystal growth.

## 17 | Aura and transformation

[Epic's Fresnel material guide](https://dev.epicgames.com/documentation/unreal-engine/using-fresnel-in-your-unreal-engine-materials) describes angle-dependent rim control. The guardian duplicates its rigid shapes with a shared front-facing shell. Use a normalized view-space normal and eye direction, square the grazing term and add a moving Gaussian band. Review at 0.6, 1.1 and 1.5 s. A face that washes out needs less shell energy before more bloom.

The sweep currently reads world Y on an upright demonstration figure. For a moving rig compute height relative to the evaluated root. Apply morph targets and skinning before extrusion and normal evaluation. Never attach the rigid duplicate directly to an animated skeleton. Validate hair, cloth, mirrored scale and self-occlusion with the actual character.

## 18 | Environmental breakup

[SideFX Labs VAT](https://www.sidefx.com/docs/houdini/nodes/out/labs--vertex_animation_textures-3.1.html) describes exporting rigid-body and other simulation data to textures. Reserve baked destruction for assets requiring authored collision and settling. This portable exercise uses 44 instanced fragments arranged around the feet. After a confirmed strike each fragment has a seeded delay and initial speed. Height is 0.05 + vy·t − 5t². Clamp at 2vy/10 and shrink after landing. Recompute transforms from time to support backward scrubbing.

At 1.34 s uncheck hit and verify the ring remains intact. At 2.8 s scrub backward and confirm repeatability. The sample assumes a flat plane. It never cuts terrain, queries physics or changes collision. For a destructible prop evaluate support, pivots, bounds and offscreen cleanup separately.

## 19 | Compositing and grading

[Three.js color management](https://threejs.org/manual/pages/color-management.html) distinguishes color and data textures. [OutputPass](https://threejs.org/docs/pages/OutputPass.html) handles final tone mapping and output conversion. Use RenderPass → UnrealBloomPass → grade() → OutputPass with ACESFilmicToneMapping in the lab. Keep the grade in linear space. Use luminance to separate cooler shadows from tinted highlights. The vignette affects the scene. Render HUD afterward.

Disable 19 to compare grading with bloom held constant. If a white patch survives both views, reduce additive overlap and emitter strength before adjusting the output curve. Inspect the bright water crest and the eyes against both dark and light backgrounds. The pass is global, so scope or mask it in multiplayer.

## 20 | Direct the ultimate

[GDC artistic principles for VFX](https://media.gdcvault.com/gdc2017/Presentations/Chamberlin_Keyser_ArtisticPrinciplesVFX.pdf) links timing and perceived threat. [Kuro Games](https://www.unrealengine.com/developer-interviews/exploring-the-post-apocalyptic-charm-of-asg-open-worlds-in-wuthering-waves?lang=en-au) describes unifying the visual presentation of combat. [Genshin Impact's GDC presentation](https://www.gdcvault.com/play/1027539) discusses art pillars and gameplay. Here a repeated pointed silhouette ties together the mask, robe and elemental fan.

Use one 2.8 s clock. Begin with a compact shape. At 1.12 s release the framing and gate the larger wing opening and fracture on confirmation. At 1.34 s compare all four elements. From 1.88 s recover the silhouette and clear the wings. Layer 20 disables the camera move and hover. The fixed-camera option keeps particles active. No simulated hit is authoritative. On cancellation remove the effect and restore any host-owned presentation.

## Integration and verification

```js
import { ink } from './bloom.mjs'
import { regalia } from './bloom-stage.mjs'
const mask = ink()
const fx = regalia(mask)
scene.add(fx.group)
composer.insertPass(fx.pass, composer.passes.indexOf(outputPass))
// Update before composer.render(). Omit camera to preserve host framing.
fx.seek(seconds, { element: 'water', hit: confirmedForCast, motion: false })
// At teardown
composer.removePass(fx.pass)
fx.dispose()
mask.dispose()
```

Use a separate perspective camera if passing camera and aspect. This director overwrites its projection and pose. When using the mask independently call mantle(mask).seek(seconds, element, open, cut, warp) on a retained instance. Dispose its geometry, material, instance buffers and caller-owned map after use.

Open the room in the project Studio (`window.__studio.vfx.open("bloom")` until the shell lists rooms). The seven studies are the source's layers, hit and miss its outcomes; the element, the threshold and the fixed camera are the room's own controls. From the repository root run `node tests/vfxlib.mjs` (no browser: miss gating of the stones, the cue, the layers and shot of regalia) and `node tests/studio-vfx.mjs work/<build> bloom` (muted headless Chrome: toggles, elements, timestamps, repeatability, the threshold, the fixed camera, brush input, undo, reset, PNG export and import, WebGL errors and no program linked while playing). Pixel differences do not certify artistic quality. Measure frame times, translucent overdraw, shell draw calls and device thermal behavior separately. The room draws at the screen's pixel ratio, at most 1.5; the lab used 1.45.
