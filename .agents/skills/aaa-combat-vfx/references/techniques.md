# Technique lookup

For procedural GLSL, start with [Shader Skills for WebGL2](shader-lab.md). Use the module map to find a helper, its visual control and a failure test before changing a material.

- If the silhouette changes with draw order, compare [crossing layers](crossing-layers.md) and [guarded refraction](refraction-guard.md). Disable temporal history first.
- For animated textures, check [tile isolation](atlas-isolation.md) before [motion interpolation](flipbook-warp.md). Add [six-way smoke lighting](six-way-smoke.md) only for directional response.
- For angular glyphs, forks, uneven ground or spinning shards, use [seal distances](seal-distance.md), [branch timing](branch-timing.md), [ground breaks](ground-breaks.md) or [rigid fracture](rigid-fragments.md).
- For unexplained frame spikes use [GPU cost attribution](gpu-attribution.md). Identify the limiting pass before lowering quality.

For flickering diagonal highlights, camera zoom or ghost trails, use [motion filtering](motion-filtering.md). Isolate spatial coverage, motion during exposure and stale history before choosing a filter.

For twisting energy ribbons, uneven spline spacing, closed-loop seams or disappearing thin highlights, use [swept ribbon geometry](swept-ribbons.md). Preserve authored weapon roll when two blade anchors already define the width.

For particles on animated skin, crystal breakage, uneven emission or recall toward moving targets, use [surface attachment and release](particle-release.md). Identify when ownership changes from the animated surface to independent world motion. Test a direction reversal and a paused release before adding particle count.

For moving weapon infusions, flow maps, cylindrical seams or looping energy, use [surface flow](surface-flow.md). Separate the single readable charge front from repeating interior pigment. Check the attachment, motion direction and UV seam independently.

For 3D vortices, hollow shields, effects that flatten during orbit or mist intersecting scenery, use [shape, parallax and soft contact](volume-contact.md). Choose geometry by the closest permitted camera view. Freeze the effect and orbit before changing shader detail. Keep gameplay boundaries independent of decorative depth fading.

For washed-out colors, lost silhouettes, emissive shaders or bloom, use [color and bloom](color-bloom.md). Compare a fixed pose over dark and light backgrounds with bloom disabled first. Check the colored body, perimeter and spill onto protected features separately.

For weight at contact, hit stop, parries, surface response or chained damage, use [impact direction](impact-direction.md). Separate the receiving surface, confirmed outcome and clock for each layer. Compare the same swing across outcomes before adjusting brightness.

For sword trails, combo overlap or strokes that feel weightless, start with [strike flow](strike-flow.md). Check the weapon path, pigment flow and decay separately. Compare the fastest follow-up before judging a single swing. Keep the active danger cue visible when retiring decorative layers.

The priorities describe study order. Use the cheapest option that preserves the intended cue. The list is not a layer count.

- [P0 · 01–15](foundation.md) — stylized materials, UV motion and distortion, dissolve, Fresnel, gradients, noise, slash geometry, ribbon, flipbook, particles, events, impact, timing and hierarchy.
- [P1 · 16–30](advanced.md) — GPU particles, curl, fields, SDF, refraction, distortion, depth, soft particles, decals, bloom, radial blur, ghosts, lightning, waves and camera.
- [P2 · 31–40](cinematic.md) — shafts, fog, raymarching, domains, fracture, disintegration, history, fluid simulation, grading and compositing.

- [Library](library.md), [six combat families](arts.md), [Eclipse](eclipse.md), [00GameDevs atlas](atlas.md). Check each export's license and manifest before reuse.
- [Shader and object studies](material-studies.md) (room Mẫu vật liệu in the Studio's Thư viện VFX) for 00GameDevs materials, isolated shader comparisons, native Three.js equivalents, weapon pivots, creature events and environment props. Inspect assumptions and test the isolated math before adapting a technique.
- [Brush](brush.md) for arcs and impacts, [Tempest](tempest.md) for lightning and telegraphs, [Bloom](bloom.md) for deformation and auras, [Moon](moon.md) for VAT, ghosts and ribbons.
- [Wyrm](wyrm.md) for drawing, summons and compositing, [Trinity](trinity.md) for painted masks and variants, [Koi](koi.md) for flow, contact and pooling.
