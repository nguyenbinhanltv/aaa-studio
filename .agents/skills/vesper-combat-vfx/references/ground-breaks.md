# Ground marks across ledges and stairs

Separate the host's warning footprint, a decorative projected stain and free impact dust. A stain may fade at a cliff. The last valid warning boundary must remain intelligible. Obtain the intended receiver set and gameplay distance rule first. A horizontal radius and distance traveled over terrain describe different areas.

[Three.js DecalGeometry](https://threejs.org/docs/pages/DecalGeometry.html) warns of distortion around corners. [Epic's Korean decal guide](https://dev.epicgames.com/documentation/unreal-engine/decal-materials-in-unreal-engine?lang=ko) links cost to coverage and material complexity and discusses mesh decals. Choose a short projection volume on one flat receiver, an explicit sampled strip for a warning border or an authored surface for a persistent detailed marking.

1. Construct the warning in its authoritative plane. For a circular border sample paired inner and outer rails. Cast along the agreed projection axis with [Raycaster](https://threejs.org/docs/pages/Raycaster). Filter by eligible receiver, height range and side. Choose the supported floor under the cast, since the first hit from the sky may be a roof.
2. Compare adjacent hit heights, normal angles and support continuity. Refine suspicious spans using midpoints. Split triangle indices where a rail misses, hits another floor or crosses an unsupported gap. Never bridge adjacent array entries automatically. Preserve ring closure only across a valid final pair. An offset along the receiver normal can reduce fighting. Excess offset makes a floating ring at low camera angles.
3. Transform normals into the same space as a unit vector pointing back toward the projector. For decoration attenuate steep stretches where the projected area grows roughly as 1/abs(dot(N,P)). Keep the gameplay border separate.

~~~glsl
float receiveMask(vec3 unitNormal, vec3 towardProjector, float enabled) {
  return enabled * smoothstep(0.25,0.65,dot(unitNormal,towardProjector));
}
~~~

Here enabled is a receiver eligibility flag, and thresholds are art controls. A wall at dot=0.25 would stretch a planar mark roughly fourfold. A normal test alone cannot reject the underside of a different eligible floor. Do not fade the only warning at a slope. Request a separate boundary cue or explicit host treatment if projection cannot communicate reach.

**Exercise.** Let an indigo fissure pass from a terrace to two stairs. Draw a continuous moving pulse in the cast coordinate so separate pieces share timing. End the thin cracks at each lip, let dust travel beyond only after confirmed impact. Check from below a bridge and near a step. For static terrain cache receivers until the cast transform or terrain changes. Reduce sampling on flat spans before dropping the edge checks. A full-screen transparent projector may cost more than a narrow strip.

**Probe.** Eligible top, eligible wall and disabled top gave RGB8 (255,0,0). This verifies the angular gate only. Open test: compare the last supported boundary against an actual multi-floor targeting rule. See [reference matching](reference-matching.md) for the single-plane fallback.
