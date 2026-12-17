# Light a smoke drawing from six directions

For a plume crossed by a weapon flash, ask if moving the light must visibly change the internal lobes. If only hue changes, a painted ramp is cheaper. A six-direction bake gives a flat drawing directional response. It cannot reveal a hidden side during an orbit through the volume.

[Unity's VFX team](https://unity.com/blog/engine-platform/realistic-smoke-with-6-way-lighting-in-vfx-graph) describes six directional responses packed into two textures with opacity and optional emission. [Artist implementation discussion](https://realtimevfx.com/t/solved-6-way-lightmap-smoke-in-unreal/13844) motivates explicit axis checks. The layout and interpolation below are a proposed portable contract.

## Bake and shade

1. Freeze simulation, framing, crop, exposure and density per drawing. Illuminate separately from the six signed axes. Bake linear grayscale responses using identical gain. Remove ambient and emission from each directional bake. Never normalize each frame independently or the pulse will breathe.
2. Pack positive X,Y,Z into RGB of map A, negative X,Y,Z into RGB of B. Store opacity once in A.a and emission in B.a. Treat both as noncolor data. Check the exporter for alternate axis order and whether RGB already contains coverage.
3. Define orthonormal right, up and front in world space for the actual card **after** its roll. Project the normalized direction toward the light onto those axes using three dot products. Preserve handedness across mirrored cards. A camera-aligned basis and a world-fixed bake can disagree during orbit. Compare against a stationary light.

~~~glsl
float sixWay(vec3 positive, vec3 negative, vec3 localLight) {
  vec3 l = localLight * inversesqrt(max(dot(localLight,localLight),1e-8));
  vec3 response = mix(negative, positive, step(vec3(0.0),l));
  return dot(response, l*l);
}
~~~

The squared direction components sum to one for a unit vector. This provides a bounded interpolation, not physical volumetric scattering. Use the response to tint the body, add a separately timed emission mask once, then apply coverage according to the blend convention. For multiple lights reuse the two texture reads and accumulate per-light contributions in linear space. Test one key light first. Two interpolated animation frames need four lightmap reads before optical flow. Verify [frame correspondence](flipbook-warp.md) on both textures.

**Original study.** A pale ceramic spear strikes charcoal dust. Its warm key briefly picks out two forward lobes, then a cool side light reveals the receding curl. Leave the leading edge of the spear readable. Move light alone, rotate card alone, then disable emission. If brightness reverses on a mirrored card inspect the local X basis. If everything brightens uniformly compare the six bakes before changing post effects. At distance use an authored unlit fallback. For interior views consult [volume and contact](volume-contact.md).

**Probe.** With positive (1,0.4,0.2) and negative (0.2,0.1,0.3), +X, −X and normalized X+Y yield 1, 0.2 and 0.7. WebGL2 returned (255,51,178) in RGB8. Open test: whether a real plume preserves its dominant lobe after compression and a 90-degree orbit.
