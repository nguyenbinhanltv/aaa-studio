# Motion-aware flipbooks without double silhouettes

Choose stepped drawings for a graphic impact, plain crossfade for near-stationary haze and motion compensation when a coherent edge travels farther than its thickness between drawings. Keep the contact key on the event clock. No interpolation should preview a future hit.

[SideFX Labs Flipbook Textures](https://www.sidefx.com/docs/houdini/nodes/out/labs--flipbook_textures-1.0.html) describes texture-space motion for interpolation. [Artist discussion](https://realtimevfx.com/t/motion-vectors-for-animated-textures-how-do-you-generate-them/575?page=2) illustrates practical calibration difficulties. Confirm vector signs with a single translating dot before processing smoke.

**Asset contract.** Record whether the export is pixels per frame, UV per frame or units per second. Convert pixel displacement using the interior dimensions of one frame. Multiply velocities per second by the source frame interval. Flip Y exactly once if conventions differ. Decode signed RG as data in NoColorSpace. Verify neutral, maximum displacement and empty-region padding. A forward vector from A to B is not generally the negative of the backward vector sampled at the same coordinate.

~~~glsl
vec4 warpPair(vec2 uv, vec2 forwardUV, vec2 backwardUV, float f) {
  return vec4(uv - f*forwardUV, uv - (1.0-f)*backwardUV);
}
~~~

Compute f from the fractional source frame. Choose floor and next frame, clamping the last on a one-shot. Fetch forward displacement on A and backward displacement on B at the requested local UV. Use the returned xy and zw to sample the respective drawings with [tile isolation](atlas-isolation.md). Mix premultiplied linear colors and alpha by f. This is a first-order inverse warp. For rapidly changing velocity, compare a second lookup at the estimated origin against the added bandwidth.

Reject warped samples outside the frame. If forward and backward disagree after following the vector, a new contour may be appearing. Test the nearer authored key in the invalid region. A splitting spark or newly revealed hole cannot be inferred reliably from one displacement. Reset across cuts and rerun on a miss.

**Exercise.** Paint a crescent of smoke breaking into two curls behind a solid tip. Hold the tip crisp. Compare midpoint silhouettes and coverage at quarter speed. If crossfade gives two lips and warping gives one, retain warping on the smoke alone. If the curl tears or its inner hole fills, insert a drawing at the split. Two color reads and two vector reads per fragment are a starting cost before extra masks. Downgrade distant wisps to stepped or plain blends.

**Probe.** A dot moves from U=0.375 to 0.625 with forward +0.25 and backward −0.25. At U=0.5 and f=0.5 the helper returns the two original centers. WebGL2 encoded them as 96 and 159 in RGB8. This verifies sign for constant translation. Open test: occlusion confidence on a real splitting plume.
