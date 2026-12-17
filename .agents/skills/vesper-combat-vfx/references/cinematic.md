# P2 · Cinematic effects under a frame budget

Choose these when a measured or visible need survives a simpler prototype. Keep gameplay cues intact. Distinguish the sourced technique from the experiments below.

## 31 · Volumetric light

[GPU Gems 3 light scattering](https://developer.nvidia.com/gpugems/gpugems3/part-ii-light-and-shadows/chapter-13-volumetric-light-scattering-post-process)

For a visible source accumulate a low-resolution occlusion mask along rays toward the projected light with sample decay and exposure. Composite shafts before grading. This is a screen-space approximation. For local beams that must stay stable off-screen use a bounded cone with depth-tested scattering samples.

**Check.** Move the source beyond the viewport and occlude it. Fade shafts before edge artifacts appear. Compare against a tapered mesh beam at matched brightness.

## 32 · Volumetric fog

[Epic volumetric fog](https://dev.epicgames.com/documentation/unreal-engine/volumetric-fog?application_version=4.27)

For a small domain integrate density in a bounded volume front to back. For step length ds and extinction σ, transmittance multiplies by exp(−σ ds). Weight each scattering contribution by remaining transmittance and one minus step transmittance. Stop at opaque depth.

**Check.** Compare half and full step sizes. Temporal reuse can smear fast lights. Reject incompatible history and keep short flashes separate. Fall back to depth fog and layered cards.

## 33 · Raymarching

[Jamie Wong sphere tracing](https://jamie-wong.com/2016/07/15/ray-marching-signed-distance-functions/)

Intersect a proxy box before tracing. Use conservative distance bounds for surface steps, a positive hit tolerance, finite travel and iteration caps. Account for nonuniform transforms. A noisy density field requires integration, not unconstrained distance stepping.

**Check.** Render iteration count as color. Probe grazing rays, inside-camera starts and thin geometry. If the effect fills the screen, compare half resolution or an impostor.

## 34 · Domain transformation

[Kuro Games interview via Famitsu and GCORES](https://www.gcores.com/articles/215077)

Give a cast one ownership token for sky, fog, ground, lighting and grade. Animate a shared phase with separate local envelopes. Resolve overlapping casts by explicit priority. On exit remove only that owner's contribution and recompose remaining layers from current base state.

**Check.** Interrupt entry, overlap two domains and end them in both orders. Inspect the next scene for leaked exposure or fog. Retain a cheap sky tint and ground boundary on low tiers.

## 35 · Procedural fracture

[SideFX RBD Material Fracture](https://www.sidefx.com/docs/houdini/nodes/sop/rbdmaterialfracture.html)

Generate an original fracture pattern offline by material. Store piece pivots, interior faces and start delays. Select fragments near confirmed impact. Animate rigid transforms from rest with bounded spin, gravity and lifetime. Instance repeated shards, batch distinct geometry when practical.

**Check.** Scrub to zero to detect seams. Verify normals at exposed faces and pool cleanup after repeated bursts. Use crack masks plus a few hero shards at distance.

## 36 · Mesh disintegration

[Three.js MeshSurfaceSampler](https://threejs.org/docs/pages/MeshSurfaceSampler.html)

Sample the original surface with stable triangle identifiers and barycentric coordinates when attachment matters. For skinned emission evaluate deformed vertices at release before interpolation. Drive both dissolve threshold and particle birth from the same scalar field. Detach particles into world space once.

**Check.** A static sampler alone cannot follow a posed mesh. Test moving limbs, nonuniform scale and cancellation. Compare a precomputed sample set against fresh sampling for shimmer.

## 37 · Temporal effects

[Three.js TAARenderPass](https://threejs.org/docs/pages/TAARenderPass.html)

Static jitter accumulation needs a stationary scene. For moving imagery use a separate history design with previous transforms, reprojection, depth rejection, neighborhood clamping and reduced weights for reactive emission. Treat new pixels as having no history.

**Check.** Test a bright slash against black, a sudden cut and a camera orbit. Clear history on discontinuities. Disable accumulation for the transient layer when reliable motion data is absent.

## 38 · GPU flow simulation

[GPU Gems fluid simulation](https://developer.nvidia.com/gpugems/gpugems/part-vi-beyond-triangles/chapter-38-fast-fluid-dynamics-simulation-gpu)

Prototype a bounded 2D grid. Inject velocity and dye, advect, enforce boundary conditions, compute divergence, solve pressure iteratively and subtract its gradient before transporting dye with projected velocity. Ping-pong read/write textures. Use a fixed simulation clock.

**Check.** Visualize divergence before and after projection. Record passes per step, target dimensions and bandwidth. Compare a baked flow map or curl field for short-lived casts.

## 39 · Cinematic color grading

[Three.js LUTPass](https://threejs.org/docs/pages/LUTPass.html)

Record the LUT's expected primaries, transfer curve and input range. Place scene-referred and display-referred LUTs at the appropriate stages. Blend from identity by cast weight. Keep UI outside the grade and use one owner for exposure.

**Check.** Verify an identity LUT against bypass, then check neutral gray, skin and saturated warnings. Reject unexpected clipping and confirm baseline restoration on cancellation.

## 40 · Multi-pass compositing

[Three.js post-processing manual](https://threejs.org/manual/pages/how-to-use-post-processing.html)

Sketch reads, writes, resolution, format and lifetime for each pass. Example order for a scene-linear look is opaque color and depth → transparent effects → distortion composite → bloom → scene grade → output transform → display UI. Adapt to the LUT contract. Avoid feedback and accidental double tone mapping.

**Check.** Bypass each pass with identical inputs. Resize all dependent targets and dispose them when ownership ends. Compare idle frame cost with all casts inactive. Fuse compatible color operations only after equivalence checks.
