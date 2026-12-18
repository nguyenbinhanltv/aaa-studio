# Baked fracture without pivot drift

Use a rigid-piece animation texture when many vertices share a small number of piece transforms and the break is repeatable. Choose [live fragments](particle-release.md) for arbitrary contact, redirection or active collision. Keep hazard timing and collision outside the texture.

[SideFX Labs VAT 3.0](https://www.sidefx.com/docs/houdini/nodes/out/labs--vertex_animation_textures-3.0.html) explains pivot precision, limited interaction and angular-velocity-assisted rotation beyond a revolution per frame. This guide uses a simple custom data contract. It cannot decode an arbitrary Houdini export without the matching lookup, packing and coordinate transforms.

## Address, pivot and spin

- Record source units, handedness, sample rate, piece count, ID remap, row direction, pivot space and whether the last frame repeats the first. Apply the same basis conversion to rest positions and pivots. For rotations use basis conjugation, especially when changing handedness. A color texture conversion corrupts the data.
- In a minimal WebGL2 layout one row represents one frame and one column one piece. Assign a constant piece ID to all vertices on each shard. Duplicate shared vertices at boundaries. With a [DataTexture](https://threejs.org/docs/pages/DataTexture.html), set NoColorSpace, no mipmaps and nearest filtering. Fetch integer addresses with texelFetch in a GLSL3 vertex shader. Check MAX_TEXTURE_SIZE and vertex texture units before packing. If using two RGBA16F texels per piece per frame, 1024 pieces × 120 frames require 1.875 MiB before padding and pivot storage.
- If translation stores absolute animated pivot P, output P + R × (rest − restPivot). If translation stores displacement add restPivot once. Rotate normals and tangents with R. Test one isolated shard with its pivot off the origin before adding glow. A pivot error e becomes (I−R)e when the same offset contaminates both pivots, giving up to twice the error at 180 degrees.
- For adjacent orientations use normalized [quaternions](https://threejs.org/docs/pages/Quaternion.html) and a shortest arc only when the recorded motion warrants that choice. Orientations at 0° and 450° alone cannot distinguish a 90° turn from a full spin plus 90°. For a known constant axis use unwrapped angular travel. The helper below takes a unit axis and radians.

~~~glsl
vec3 turn(vec3 v, vec3 unitAxis, float radiansMoved) {
  float c=cos(radiansMoved), s=sin(radiansMoved);
  return v*c + cross(unitAxis,v)*s + unitAxis*dot(unitAxis,v)*(1.0-c);
}
~~~

**Exercise.** A shell splits into three large indigo crescents and fine gold flakes. Preserve one wide unbroken piece as the visual lead. Bake the repeatable separation, retain an event-driven contact point and detach fine flecks independently. Freeze before the cut, reverse playback and scrub the fastest spin. If the silhouette teleports, inspect IDs and row order. If edges wobble inspect pivot quantization. If only highlights drift inspect normals. Include animated bounds for culling. On a lower tier preserve the lead piece and skip small moving geometry before lowering spin sampling.

**Probe.** Halfway through 450° around +Z, a unit X vector should point toward (−0.7071,−0.7071,0). After mapping to [0,1], WebGL2 returned (37,37,127). A shortest 90° path would put the midpoint in the opposite quadrant. No VAT asset was read. Open test: measure screen drift at the closest camera using the actual export precision.
