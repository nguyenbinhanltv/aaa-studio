# Nguyệt Môn | Studies 21–30

[Motion and texture tools](../../../../packages/vfx/library/moon-motion.mjs) and [field effects](../../../../packages/vfx/library/moon-field.mjs) work independently. [Stage](../../../../packages/vfx/library/moon-stage.mjs) combines them on an original faceted figure. The Studio room Nguyệt Môn ([rooms/moon.ts](../../../../apps/studio/vfx/rooms/moon.ts)) owns the preview camera and exports; since Studio v2 (loop V8, 2026-12-20) it replaces the offline editor, and the three modules live in the project at packages/vfx/library. Keep the demo separate from gameplay. All numerical settings, timing curves and artwork are exercise choices.

## 21 | Paint independent channels

[Epic on texture masks](https://dev.epicgames.com/documentation/en-us/unreal-engine/using-texture-masks-in-unreal-engine) explains packing separate masks. [Real Time VFX artists](https://realtimevfx.com/t/how-do-you-do-this-battlerite-ruh-kaan-fresnel-edge/3074) discuss authoring erosion pockets. Here R defines the broad silhouette, G adds warm filaments and B carries narrow highlights. The initial mask uses authored vector paths. Canvas screen blending adds a selected primary and multiply with its complement erases that channel. A 512 × 128 data texture has flipY false, with V inverted once in GLSL. Avoid sRGB decoding.

At 1.42 s enable 26. Break the blue core in two places, then compare the silhouette with 21 off. Preserve gaps when shrinking the view. Save as PNG before closing. The black background encodes zero in every channel.

## 22 | Vertex animation textures

[SideFX Labs VAT](https://www.sidefx.com/docs/houdini/nodes/out/labs--vertex_animation_textures-3.0.html) describes baking several types of simulation into textures. This implementation focuses on constant-topology positions. bakeVAT uses one column per geometry vertex and one row per frame. scarf() fetches by gl_VertexID and blends consecutive rows with a looping 36 fps clock. There are 270 vertices and 48 frames. GPU position storage is 207,360 bytes before driver overhead. The JSON export stores float values and reconstruction metadata.

unpackVAT accepts decoded RGB or RGBA arrays with equal rows per frame, explicit vertex-to-texel indices, optional vertical flip and optional min/max reconstruction from [0,1]. Test the first and last frame, seam vertices and negative coordinates. When using external data, resolve coordinate axes, units, UV lookup, unpacked precision and frame padding first. Verify the largest output dimension against MAX_TEXTURE_SIZE. Do not reorder vertices after baking. Normals, rigid pivots, split position textures, compression and changing topology need matching decoders. No Houdini export was used for validation. This decoder does not parse EXR or implement the full SideFX format.

## 23 | GPU state and scrub determinism

[GPUComputationRenderer](https://threejs.org/docs/pages/GPUComputationRenderer.html) stores variables in float textures and alternates render targets. embers uses 32 × 32 RGBA texels with XYZ position and a persistent per-particle coefficient. The fragment kernel integrates swirl, upward motion and a confirmed impulse. The point shader reads the current texture directly. A fixed 30 Hz tick avoids dependence on display rate. Rewind or a changed outcome restores the seed image and replays at most 96 steps. The short replay is deliberately bounded. Long sequences should cache checkpoints or use analytic motion. At 1.52 s compare the initial image against a backward seek from 1.92 s. Cross-device bit equality is not assumed. The room leaves this layer out without EXT_color_buffer_float and says "Đã tắt hạt GPU"; with it, the layer is labelled "mô phỏng lại" (resimulated).

## 24 | Light shafts from occlusion

[NVIDIA GPU Gems 3, chapter 13](https://developer.nvidia.com/gpugems/gpugems3/part-ii-light-and-shadows/chapter-13-volumetric-light-scattering-post-process) explains radial integration and occlusion. Store the moon visibility in alpha of the portal render target. Mountain ridges write zero. The portal shader takes 22 weighted samples toward the moon, decreasing weight by 0.958 per sample. This keeps foreground sword highlights out of the source mask. Toggle 24 with 28 enabled. Watch the ridgelines. Lower samples or disable the loop on constrained devices. The result approximates shafts within the window and does not integrate 3D participating media.

## 25 | Stylized smoke and impact

[Brais' mesh explosion breakdown](https://realtimevfx.com/t/brais-sketchbook/31406) separates initial blast and animated cloud forms. smoke() shades 32 instanced faceted puffs with stepped lighting. A warm flash transitions to three cool values. Radial growth, lift and dissipation use independent seeded offsets. Inspect 1.52 and 1.92 s. Preserve readable gaps around the blade. When hit is false all puffs and the contact light stay off. This is kinematic animation without fluid simulation.

## 26 | Two-point weapon ribbons

[Epic animation notifies](https://dev.epicgames.com/documentation/unreal-engine/animation-notifies-in-unreal-engine?lang=en-US) describe paired attachment points and controllable trail width. ribbon(texture, 54) samples 55 pairs over a window capped at 520 ms. The stage uses the outer part of the blade to preserve the face. U runs from old to current. V spans the two points. The pair callback writes both endpoints into supplied vectors in ribbon-local coordinates. Avoid updating a live character repeatedly inside this callback. Use recorded transforms sampled after the final pose and socket update. Clear history at teleports, cancels or ownership changes. Inspect the arc at slow and fast playback for folds, jumps and gaps.

## 27 | Frozen poses

[Three.js Mesh.getVertexPosition](https://threejs.org/docs/pages/Mesh.html) includes current morph and skin deformation. [SkeletonUtils](https://threejs.org/docs/pages/module-SkeletonUtils) is useful for clones that must keep animating. snapshot(root) captures evaluated vertices in world coordinates, copies indices and shares one ghost material per snapshot. Keep results under an identity parent. For a transformed parent, convert vertices to its local space. Update skeleton matrices and the complete bone hierarchy before capture. GPU-only deformations such as the scarf require their own evaluated data and are skipped here. This exercise uses three rigid snapshots. Cache them and call dispose on removal. Budget CPU cost by vertex count and draw cost by submesh. Test imported skinned assets separately.

## 28 | A second scene inside a portal

[Three.js render targets](https://threejs.org/manual/pages/rendertargets.html) enable rendering one scene into another material. gateway() uses an orthographic background, layered ridges and a 512² RGBA target. Restore the prior render target in finally. The outer material distorts UVs near the boundary, adds a broken golden dial and discards exterior pixels. Avoid sampling the active output target. This is an animated window. A traversable portal requires linked camera transforms, clipping and separate gameplay logic.

## 29 | Ground response

[GPU Gems on waving grass](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-7-rendering-countless-blades-waving-grass) motivates vertex-based motion. The 2,400 blades share one buffer. UV height keeps roots fixed. A traveling Gaussian wave at six units per second pushes tips away from the contact and lowers them temporarily. Compare 1.92 s with hit on and off. Background wind continues in both. Replace the fixed contact with an authoritative local-space anchor and supply real terrain heights before integration.

## 30 | Shot and event sequencing

[Epic's camera cut track](https://dev.epicgames.com/documentation/en-us/unreal-engine/camera-cut-track?application_version=4.27) separates shot timing from scene content. The exercise uses continuous camera interpolation with four sorted keys. Each row is seconds, vertical FOV in degrees, X and Y. shotAt smooths each segment and holds the endpoints. Choose a key, change its FOV and export JSON. Z adapts to viewport width. Locking the camera retains effect timing.

The 3.2 s cue opens the gate, swings from 0.96 to 1.48 s and recovers. Confirmed effects start at 1.48 s. Scrubbing is side-effect free with respect to gameplay. Keep one-shot damage, audio and spawning outside seek. Camera input is optional and overwritten when provided. Use a separate camera for previews.

## Integration and checks

```js
import { moonStage } from './moon-stage.mjs'
const fx = moonStage(renderer)
scene.add(fx.root)
// Before drawing, with seconds relative to this cast
fx.seek(seconds, { hit: confirmedForCast, camera: previewCamera, aspect: width / height })
composer.render()
// At teardown
fx.dispose()
```

Use an identity stage root for the exercise. Layers map to 21–30 in order. The brush needs the trail, shafts need the portal, and shot keys need an unlocked camera. The GPU and portal modules own extra targets. Standalone users should call release() on these two modules and dispose each mesh geometry, material and owned textures. The stage handles these together.

Open the room in the project Studio (`window.__studio.vfx.open("moon")` until the shell lists rooms). The ten studies are the source's layers, hit and miss its outcomes, and Khóa máy is the room's own switch; the paint pad paints the mask one channel at a time, and the room writes the mask (PNG), the VAT and the shot keys (JSON). From the repository root run `node tests/vfxlib.mjs` (no browser: VAT unpacking, shot keys, the scarf's frame, miss gating, snapshots) and `node tests/studio-vfx.mjs work/<build> moon` (muted headless Chrome: ten toggles, repeatability, a seek back and forth to the same picture, miss suppression, the embers' label or the "Đã tắt hạt GPU" branch, exports, painting, WebGL errors and no program linked while playing). Inspect the face, blade separation, shadow bands and placement at gameplay camera distance. Measure actual GPU frame time and memory separately. The room draws at the screen's pixel ratio, at most 1.5 (the lab used 1.35); software WebGL checks are not a mobile performance benchmark.
