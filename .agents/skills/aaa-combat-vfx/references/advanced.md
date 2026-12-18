# P1 · Motion, depth and impact

Treat shader recipes as adaptations. Verify the renderer, extensions, depth convention and pass order before selecting an approach. Keep a cheaper route for each costly layer.

## 16 · GPU particles

[Three.js GPUComputationRenderer](https://threejs.org/docs/pages/GPUComputationRenderer.html)

Pack position and age in one texture, velocity and lifetime in another. Read the previous state, write the next and swap. Address texel centers with nearest filtering. Use fixed steps with bounded catch-up. Check initialization and renderable float support before use.

**Check.** Compare a seeded short run to a CPU reference. Reset both targets on reuse. If bandwidth dominates, lower simulation dimensions or use analytic trajectories on instanced quads.

## 17 · Curl noise

[Bridson, Hourihan and Nordenstam](https://scispace.com/pdf/curl-noise-for-procedural-fluid-flow-2nkf6ymzwi.pdf#page=1)

In 2D rotate a scalar potential gradient to (∂ψ/∂y,−∂ψ/∂x). In 3D take the curl of a vector potential. With central differences choose step size relative to field frequency. Modulate the potential before differentiating when preserving low divergence matters.

**Check.** Advect a uniform test grid and inspect clustering. Normalizing each velocity or clipping after the curl changes divergence. Bake a field for repeated paths.

## 18 · Vector fields

[Epic vector fields](https://dev.epicgames.com/documentation/unreal-engine/vector-fields?application_version=4.27)

Map world positions into a bounded local volume. Decode signed vectors and rotate directions back to world space. Choose acceleration or relaxation toward field velocity. For relaxation use weight 1−exp(−kΔt). Fade at boundaries and document local scaling.

**Check.** Rotate and resize the emitter, then compare travel at two frame rates. Use a 2D slice or analytic vortex when 3D sampling is costly.

## 19 · SDF effects

[The Book of Shaders shapes](https://thebookofshaders.com/07/)

Center and aspect-correct UVs. A circle uses length(p)−r. A thin contour uses abs(distance)−halfWidth. Combine motifs with min for union and max for intersection. Smooth edges with a positive pixel footprint from fwidth.

**Check.** Test zoom, rotation and non-square targets. Thin symbols need a minimum visible width or a simpler distant variant. A decorative distance mask need not be safe for sphere tracing.

## 20 · Refraction

[Three.js MeshPhysicalMaterial](https://threejs.org/docs/pages/MeshPhysicalMaterial.html)

For an actual transparent solid test transmission, thickness and IOR with suitable environment lighting. For a brief energy lens approximate bending with a masked normal offset into a scene copy. Keep physical transmission and screen warping separate in cost reports.

**Check.** Test objects behind glass, screen borders and grazing angles. Off-screen or excluded layers cannot be recovered from a color buffer. Offer a tinted rim fallback.

## 21 · Screen distortion

[Three.js render targets](https://threejs.org/manual/pages/rendertargets.html)

Render scene color once. Accumulate signed XY offsets and coverage in a separate buffer. Normalize overlapping contributions, cap the result in pixels and convert by physical target size. Sample an independent scene texture and fade near edges. Composite UI afterward.

**Check.** Never sample the active output attachment. Disable the pass at zero weight. Check resizing, high pixel ratios and stacked casts. Try a half-resolution vector buffer.

## 22 · Depth fade

[Three.js DepthTexture](https://threejs.org/docs/pages/DepthTexture.html)

Reconstruct positive view distances for opaque surface and effect with the same camera and depth convention. Fade by clamp((surface−effect)/softness,0,1) with positive softness. Inverse-project conventional depth using the actual projection. Handle reversed or logarithmic depth separately.

**Check.** Visualize reconstructed distance at known near and far planes. Test perspective and orthographic views. A raw depth subtraction can change appearance with distance.

## 23 · Soft particles

[Unity particle shaders](https://docs.unity3d.com/ru/2018.4/Manual/shader-StandardParticleShaders.html)

Reuse the opaque depth fade for billboards intersecting geometry. Match screen UVs to the depth viewport. Multiply alpha once and also scale RGB for premultiplied output. For additive effects attenuate emitted energy explicitly. Keep normal depth testing.

**Check.** Move smoke through a wall, water plane and near camera. Transparent surfaces absent from the depth pass need a proxy or separate treatment. Skip depth reads for tiny sparks.

## 24 · Dynamic decals

[Three.js DecalGeometry](https://threejs.org/docs/pages/DecalGeometry.html)

Use hit normal plus a stable tangent to orient a shallow projection box. Restrict receivers, cap active decals and retire old geometry. Store rigid receiver-relative transforms for moving props. A projected static mesh will not track deforming skin automatically.

**Check.** Inspect corners, thin walls, z-fighting and moving targets. Use a conforming ring or short-lived attached sprite where projection stretches.

## 25 · Selective bloom

[Three.js UnrealBloomPass](https://threejs.org/docs/pages/UnrealBloomPass)

Bloom threshold is luminance selection. For explicit object selection render an emissive mask preserving opaque occlusion, blur its mip chain and add in linear HDR before output. Avoid double addition of the unblurred core.

**Check.** Place an emissive object behind a wall and a bright unrelated surface beside it. Compare bloom off. Reduce blur resolution before sacrificing the readable core.

## 26 · Radial blur

[NVIDIA radial sampling](https://developer.nvidia.com/gpugems/gpugems3/part-ii-light-and-shadows/chapter-13-volumetric-light-scattering-post-process)

Project the focal point to screen space. Sample along the pixel-to-focus vector with normalized weights and a short envelope. Protect the center and HUD. Clamp valid UVs and disable if the focus passes behind the camera.

**Check.** Check for dark borders, streaked warnings and off-axis smearing. Use sparse samples or directional mesh streaks under load.

## 27 · Afterimage

[Three.js AfterimagePass](https://threejs.org/docs/pages/AfterimagePass.html)

For full-screen persistence, decay history by exp(−ln(2)Δt/halfLife) when implementing a custom pass. For isolated character ghosts capture a small ring of pose snapshots with independent bone transforms or a masked actor buffer. Keep ghost count bounded.

**Check.** Pan the camera and check whether the background trails. Reset on cuts, seek and resize. Reusing a live skeleton makes every ghost follow the current pose.

## 28 · Procedural lightning

[RPI lightning project](https://www.cs.rpi.edu/~cutler/classes/advancedgraphics/S09/final_projects/lapointe_stiert.pdf#page=2)

Build a seeded polyline between confirmed anchors. Perturb interior points perpendicular to the main direction with amplitude decaying by subdivision level. Keep a branch budget and taper by depth. Update endpoints continuously but refresh the seed on a separate cadence.

**Check.** Test coincident endpoints and rapidly turning targets. The bright core must remain connected. Reduce branch depth before lowering anchor accuracy.

## 29 · Shockwave shader

[Distance contours](https://thebookofshaders.com/07/)

Use distance from center minus animated radius in ground meters for a world wave. Shape a narrow leading band and a softer trailing wake. A screen-space ring distorts the image only. Obtain gameplay radius from simulation for damaging waves.

**Check.** Check crossing time at several distances and inclines. Keep residual rings distinct from active danger. Replace refraction with an unlit contour on low tiers.

## 30 · Camera impulse

[Cinemachine impulse envelope](https://docs.unity3d.com/ja/Packages/com.unity.cinemachine%402.6/api/Cinemachine.CinemachineImpulseManager.EnvelopeDefinition.html)

Trigger from confirmed events. Transform the strike direction to camera space and layer a bounded attack, sustain and return over the base camera. Sum active impulses with a shared limit and restore the base every frame. Keep FOV and translation separately controllable.

**Check.** Test rapid multi-hit, pause, cuts and reduced-motion settings. Check for drift after the last impulse. Maintain visible contact feedback with shake disabled.
