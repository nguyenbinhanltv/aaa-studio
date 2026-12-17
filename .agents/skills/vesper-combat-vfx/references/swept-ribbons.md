# Swept ribbons that keep their orientation

Start with one question. When the path bends through an S and the viewer orbits, which edge must stay recognizable? Paint the two rails different colors, switch off glow and freeze the action. A color swap indicates a frame or topology problem. A thin edge fading smoothly at a grazing angle may be physically correct.

## Choose the width owner

- **Weapon with base and tip samples.** Use the actual pair as the rails. Follow [strike flow](strike-flow.md). Preserve deliberate wrist roll. Smoothing a single centerline cannot recover that roll.
- **Beam, moving seal or free energy strand.** A centerline gives position and tangent. Supply an initial side, propagate it along the curve, then add authored roll separately. Use this route for an asymmetric spine or a colored lip.
- **Distant cosmetic filament.** A camera-facing strip can improve visibility. Compare with a world-oriented strip in an orbit. If looking along the tangent makes the side undefined, retain a projected previous side or replace the last section with a compact tip accent. Never let camera rotation change an attack footprint.

[Effekseer's Japanese ribbon guide](https://effekseer.github.io/Help_Tool/ja/ToolReference/rendererRibbon.html) distinguishes viewpoint following from spline subdivision. [Epic's Korean Niagara reference](https://dev.epicgames.com/documentation/ko-kr/unreal-engine/niagara-renderers?application_version=4.27) separates custom side, facing and travel-based tiling, with a twist restriction in that engine version. [A Chinese Unity trail walkthrough](https://developer.aliyun.com/article/1381495) distinguishes minimum vertex distance, width curve and corner rounding. Transfer these as independent controls. Do not assume another renderer's exact behavior.

## 1. Sample for shape and preserve time

[Yuksel, Schaefer and Keyser](https://www.cemyuksel.com/research/catmullrom_param/catmullrom_cad.pdf) analyze how centripetal Catmull–Rom parameterization avoids cusps and self-intersections within individual regular segments. A wide offset strip or two remote segments can still intersect. Merge redundant geometric controls, keeping held times in a separate time map. Split at teleports and intentional discontinuities.

Use [CatmullRomCurve3](https://threejs.org/docs/pages/CatmullRomCurve3.html) with explicit centripetal parameterization. After changing control points refresh the [arc-length cache](https://threejs.org/docs/pages/Curve.html) once per changed curve. Use getPointAt(u) and getTangentAt(u) together. Increase arcLengthDivisions until the landmarks converge. Uniform distance improves mesh spacing. It does not give the desired attack speed. Store the approved distance versus time separately, especially when the blade pauses or accelerates.

For a coarse interval compare the projected curve at 1/4, 1/2 and 3/4 with the chord. A symmetric S can pass a midpoint-only test. Subdivide where the silhouette error, turn or width change matters. Use the worst permitted camera when baking a static strip. For adaptive runtime sampling use hysteresis and keep UVs tied to physical distance to avoid popping. If the inner rail folds, compare half-width with local curvature radius. Reduce width, bevel the corner or split the strip before increasing subdivisions.

## 2. Transport the side through inflections

A curvature-derived normal loses its direction on straight spans. [Wang et al., Computation of Rotation Minimizing Frames](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/12/Computation-of-rotation-minimizing-frames.pdf) describe transporting a frame with two reflections. The following Three.js adaptation reflects the previous side and tangent in the plane perpendicular to the chord. The second reflection aligns the reflected tangent with the next tangent.

Use distinct points, unit tangents, an initial unit side perpendicular to the first tangent and a positive minStep in the same distance units as the points. Seed by projecting an authored axis into the tangent's normal plane and normalizing. If that projection is tiny, choose the least parallel coordinate axis. Keep the seed tied to the same material point across frames. When dropping the oldest trail sample retain the next sample's previous side and reproject it on its updated tangent.

~~~js
function transport(p0, p1, t0, t1, side, minStep) {
  const v = p1.clone().sub(p0);
  if (v.lengthSq() <= minStep * minStep || t0.dot(t1) < -0.9999) return null;
  v.normalize();
  const reflected = side.clone().reflect(v);
  const b = t1.clone().sub(t0.clone().reflect(v));
  if (b.lengthSq() < 1e-12) return null;
  reflected.reflect(b.normalize());
  reflected.addScaledVector(t1, -reflected.dot(t1));
  return reflected.lengthSq() > 1e-12 ? reflected.normalize() : null;
}
~~~

A null result asks the caller to merge duplicates, resample a poorly resolved turn or split at a genuine reversal. The threshold is a conservative example. Do not connect across a break with one long triangle. For live use reuse scratch vectors and write results into distinct output slots. Propagate the **unrolled** frame. Rotate a copy around the tangent by the desired absolute roll at each station. Feeding absolute roll back into transport accumulates twist.

## 3. Close a loop without a sudden change of edge

Parallel transport around a closed spatial curve can leave a residual rotation even when endpoints and tangents match. Close only a smooth periodic path. Duplicate the first station at total length L with the same tangent. Let S0 be the first side and Sn the transported final side. Compute the signed correction in radians:

~~~js
const theta = Math.atan2(t0.dot(sn.clone().cross(s0)), sn.dot(s0));
const corrected = side.clone().applyAxisAngle(tangent, theta * distance / L);
~~~

This spreads a small intentional twist across the loop. It sacrifices exact local rotation minimization for continuity. For a moving loop unwrap theta around the previous value to avoid a jump across ±π. Add whole turns only when designed. At a deliberate open gap omit closure. If a signature motif must stay aligned, reserve a quiet arc for correction and blend the weight continuously there.

Build paired vertices P ± halfWidth × corrected. Give the duplicated seam distinct longitudinal UVs. Set the repeat count around a closed loop to an integer or conceal the texture reset in the gap. Test geometry and pigment independently. For N intervals, two rails require 2(N+1) vertices and 6N indices. Preallocate [BufferGeometry](https://threejs.org/docs/pages/BufferGeometry.html), update the indexed draw range in indices and specify [attribute update ranges](https://threejs.org/docs/pages/BufferAttribute.html) in scalar components. Include width and shader displacement in bounds.

## 4. Preserve a thin drawn highlight

[NVIDIA's prefiltered line chapter](https://developer.nvidia.com/gpugems/gpugems2/part-iii-high-quality-rendering/chapter-22-fast-prefiltered-lines) treats the line as a filtered area. The following original approximation uses [GLSL ES fwidth](https://docs.gl/el3/fwidth) to estimate one pixel's width in the signed transverse coordinate. Intersect the pixel interval with the desired band. Compute derivatives before divergent branches or discard.

~~~glsl
float bandCoverage(float d, float halfWidth) {
  float w = max(fwidth(d), 1e-6);
  float h = max(halfWidth, 0.0);
  float lo = max(-h, d - 0.5*w);
  float hi = min( h, d + 0.5*w);
  return clamp((hi - lo) / w, 0.0, 1.0);
}
~~~

In ShaderMaterial interpolate signed lateral distance across the strip, shift it by the intended lip center and pass that signed offset as d. Use the same units for halfWidth. Include geometry beyond both band edges so fragments exist across the filter footprint. An idealized one-pixel margin is a starting test. Moving the highlight inward is often cheaper than widening an entire transparent strip. For straight alpha scale opacity once. For premultiplied blending scale opacity and premultiplied RGB together. For additive light attenuate the emitted energy once.

The box estimate is exact for a locally linear axis-aligned band under a one-dimensional box filter. Diagonal, tapered or tightly curved bands require comparison with supersampling. Derivatives cannot restore a missing triangle or correct temporal undersampling. If shimmer survives a paused orbit, inspect mesh coverage and filtering. If it only occurs during playback, inspect motion per frame and phase stability. Measure screen coverage before adding a second full-width pass.

## Original exercise — Split compass

A narrow indigo ribbon curls into a tilted seal, then opens toward the outgoing projectile. Place a pale accent along only the outer third of the front curl. Keep a broad empty wedge around the outgoing direction. This is a proposal for an original effect.

1. During gather, reveal the open strand by traveled distance. Keep its dim underside visible during the S bend. If the bright rail swaps sides, stop and inspect the transported basis.
2. During the held charge, close only the decorative inner orbit. Keep the directional outer gap. A stable moving bead can expose a UV seam even when geometry is continuous.
3. At release, remove the inner orbit, send the leading accent along the approved path and age the wake in world space. A miss produces no target splash. A cancel clears pending accents. At reduced quality remove the bead and secondary strand before simplifying the readable turn.
4. Compare the same pose from front, overhead, behind and along the tangent. Ask where the next strike travels. Test without bloom, then restore the full material. If the effect reads as an area warning, enlarge the opening or remove the closed inner orbit.

Potential comparison footage includes [WuWa combat showcase](https://www.bilibili.com/video/BV1PTbL6REMT/) and [Genshin's Kazuha showcase](https://www.youtube.com/watch?v=zif0Lmhrivc). Only listings and descriptions were available in this study. No frame observations, timings or engine attributions are made. With accessible frames apply [reference matching](reference-matching.md) and compare leading-edge visibility through the turn.

## Isolated checks and open issue

Three.js r180 outside the game, with synthetic geometry and headless Chrome WebGL2:

- For 64 intervals on controls (0,0), (.04,.02), (1,1), (2,−1), (3,−1.03), (5,0) at z=0 and 2048 arc cache divisions, chord length standard deviation divided by mean was 0.6324 with getPoints and 0.00339 with getSpacedPoints. This measures spacing on one path.
- Across that S and 256 intervals on (cos u, sin u, 0.8 sin u + 0.4 sin 2u) with analytic unit tangents, maximum absolute side–tangent dot product and unit-length error were below 1e−12. Duplicate and reversed inputs returned null. A loop seeded along +X required −0.38123 radians of correction. Final side mismatch was below 1e−12. These tests check orthogonality and closure, not artistic roll or convergence order.
- In a 64 × 4 RGBA8 target, summed coverage over a row was tested at 16 subpixel offsets for widths 0.25, 0.75, 1.5 and 3.2 pixels. The 0.25-pixel vertical stripe alternated between 0 and 1 under hard thresholding. Filtered coverage stayed at 64/255. Across all 64 trials the maximum absolute integrated error was below 0.004 pixel.

For diagonal motion and a deforming loop under simulated zoom, see the [supersampled comparison](motion-filtering.md). The interval above is a cheap option for axis-aligned details. For a dominant diagonal accent test directional coverage first. Target-device performance and visual approval remain open.
