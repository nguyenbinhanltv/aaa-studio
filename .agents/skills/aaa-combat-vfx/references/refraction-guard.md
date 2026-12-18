# Refraction without stolen silhouettes

Use for a heat wake, shield or shock ring that drags a foreground face across the image. Separate surface tilt, high-frequency distortion and visibility. Inspect an undistorted opaque reference first.

[NVIDIA GPU Gems, Generic Refraction Simulation](https://developer.nvidia.com/gpugems/gpugems2/part-ii-shading-lighting-and-shadows/chapter-19-generic-refraction-simulation) tests displaced coordinates against a mask. [Epic's Japanese pixel normal offset guide](https://dev.epicgames.com/documentation/unreal-engine/refraction-using-pixel-normal-offset-in-unreal-engine?lang=ja) uses the geometric normal as a reference. The following combines those ideas with a conservative opaque-depth check.

1. In a Three.js render target capture the desired scene before the distortion. Use a separate output attachment. Render the refractor with opaque depth rejection. Keep UI and the authoritative danger contour outside the displaced pass.
2. Compute a signed offset in render pixels from the difference between perturbed and smooth normals in the same view space. Multiply by an authored envelope. Smooth surfaces should approach zero displacement. For a ring use a short outward wave followed by a smaller inward return. Keep the rim in place.
3. Before sampling color, test the candidate UV against the viewport, the same effect footprint and a nearer occluder. Use positive linear camera depths, following [soft contact](volume-contact.md). For a tilted refractor prefer its depth at the candidate position. A single center depth is only a local approximation.

~~~glsl
vec2 safeUV(vec2 uv, vec2 deltaPx, vec2 sizePx, float sameRegion,
            float surfaceZ, float candidateZ, float bias) {
  vec2 halfTexel = 0.5 / sizePx;
  vec2 q = uv + deltaPx / sizePx;
  bool inside = all(greaterThanEqual(q,halfTexel)) &&
                all(lessThanEqual(q,1.0-halfTexel));
  return inside && sameRegion > 0.5 && candidateZ > surfaceZ + bias ? q : uv;
}
~~~

The helper expects a full target and a precomputed sameRegion flag. Compute the candidate once in production, validate bounds before fetching and sample IDs with nearest filtering. A binary union mask permits jumps between neighboring shields. Use per-region IDs or isolate the important shield. Prevent bilinear color taps from crossing a foreground edge by checking a neighborhood or eroding the valid mask. Reduce amplitude near rejected pixels if the boundary pops. No screen-space method can recover hidden scenery.

**Exercise.** Pass an ivory staff in front of a transparent blue shock ring touching the screen edge. Compare unrestricted shift, region guard and region plus depth. The staff must stay unbroken and no stretched border should follow the ring. On constrained devices replace the displacement with a drawn double contour if capturing color and depth costs more than the cue warrants.

**Probe.** In a 32-unit viewport from U=0.5, +8 pixels produced 0.75 for depth 8 behind surface 5. Depth 2 and a +17 pixel out-of-bounds offset both returned 0.5. WebGL2 RGB8 readback was (191,127,127). This checks coordinate selection only. Open test: two overlapping tilted refractors with different owners.
