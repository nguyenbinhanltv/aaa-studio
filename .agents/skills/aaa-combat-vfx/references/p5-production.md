# P5 · Original Three.js and GLSL authoring

Use at 11–18. Follow [frame authoring](frame-authoring.md) and [ownership](motion-vfx.md). Build the cheapest readable body first. The examples are proposed WebGL2 ports using [BufferGeometry](https://threejs.org/docs/pages/BufferGeometry.html) and [ShaderMaterial](https://threejs.org/docs/pages/ShaderMaterial.html). Verify against the installed revision.

| ID | Decision | Construction and evidence | Failure and fallback |
| --- | --- | --- | --- |
| P5-61 | Mesh | Resample the spine by length. Sweep a tapered asymmetric profile with UV.x by accumulated length and color.r for displacement. Show wireframe and orbit. | Skip degenerate spans, split discontinuities, expand bounds for displacement and reduce tessellation on straight spans. |
| P5-62 | Slash | Join evaluated edge pairs with [indexed strips](swept-ribbons.md). Give the return stroke a shorter lifetime and offset erosion. | On teleport or cancel end the strip. For flipped normals check pair order and roll before enabling double-sided rendering. |
| P5-63 | Shader composition | Debug silhouette, field, erosion, rim and emission separately. Composite in linear space with one final display transform. | If straight-alpha edges darken twice, align blend state and texture alpha convention. Remove extra samples before reducing silhouette quality. |
| P5-64 | Texture | Pack coverage, ridge and erosion into independent linear channels only when sampler settings match. Inspect tiny mips and atlas gutters. | Separate repeating noise from clamped strokes. Check [tile isolation](atlas-isolation.md) for contamination. |
| P5-65 | Flow | Move pigment with a signed vector in UV units per second. Advance the primary front by clip age independently. | Inspect neutral and unit vectors. Use [phase blending](surface-flow.md) for accumulating stretch or use a directed scroll on short cuts. |
| P5-66 | GPU particles | Instance a quad with immutable origin, launch velocity, seed, birth and life. Evaluate ballistic position by age in the vertex stage. | Test cold seek versus replay. For feedback forces restore fixed-step checkpoints or prefer a closed form. Cull expired instances and pool buffers. |
| P5-67 | Volume | Intersect a bounded shell, clamp exit by opaque depth and integrate front to back with early exit. Test inside and grazing views. | If steps band, shorten the interval and inspect depth units. Replace distant mist with crossed meshes before increasing samples. |
| P5-68 | Simulation | Rotate radial offsets around the vortex axis by integrated angular speed. Add axial drift. Use ping-pong fields only for persistent interactions. | Clamp singular radii, never sample the active attachment, check framebuffer completeness and restore on seek. Fall back to analytic spirals. |
| P5-69 | Destruction | Release seeded shards at the same local erosion crossing as the parent. Freeze world transform at release and inherit velocity once. | Test a moving and paused emitter. For detached pieces following the owner, remove subsequent parent transforms. See [fragments](rigid-fragments.md). |
| P5-70 | Hybrid | Share anchor, seed, outcome and phase across mesh, pigment, fragments and environment. Toggle each family at matched frames. | Remove layers with no visible purpose. On miss suppress confirmed impacts, including reflected light and camera response. |

## Implementation fragments

For preallocated indexed ribbon buffers with two vertices per pair and six indices per segment, write only the live prefix. Derive pairs from the approved pose history on each seek. Update conservative bounds separately.

```js
function showPairs(geometry, pairs) {
  const p = geometry.getAttribute('position')
  const n = 6 * Math.max(0, pairs - 1)
  if (!Number.isInteger(pairs) || pairs < 0 || pairs * 2 > p.count ||
      !geometry.index || n > geometry.index.count) throw RangeError('strip capacity')
  p.needsUpdate = true
  geometry.setDrawRange(0, n)
}
```

Fragment coverage for a signed interior field. Keep derivatives outside divergent branches. Use the same raw field for release timing, independent of pixel footprint.

```glsl
float coverage(float field, float cut) {
    float d = field - cut;
    float w = max(fwidth(d), 1e-5);
    return smoothstep(-w, w, d);
}
vec3 ballistic(vec3 origin, vec3 velocity, vec3 gravity, float age) {
    return origin + velocity * age + 0.5 * gravity * age * age;
}
```

Hide particles outside [birth, birth + life). For constant extinction sigma in inverse world units, segment opacity is 1 − exp(−sigma × stepLength). Multiply incoming transmittance by one minus segment opacity after accumulating premultiplied segment color. Halving the step at constant path length should preserve integrated uniform opacity. Inspect colored smoke on both backgrounds. Mathematical invariance alone cannot establish visual quality.
