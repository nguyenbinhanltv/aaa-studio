# Lightning that keeps its target

Separate a connection, a traveling pulse and a confirmed strike. A continuous tether needs stable endpoints. A short graphic flash may use a drawing. A fork that deals damage must terminate at a host-authorized target.

[Niagara's beam tutorial](https://dev.epicgames.com/documentation/en-us/unreal-engine/how-to-create-a-beam-effect-in-niagara-for-unreal-engine) separates start and end controls. [Dmitrii Sokolov's breakdown](https://80.lv/articles/how-to-set-up-lightning-effects-with-unreal-engine-5) describes authored bolt variations, noise, width and emissive timing. The following seeded graph is a separate Three.js proposal.

## Build the fork once

Candidate studies include the [WuWa Suoming combat showcase](https://www.youtube.com/watch?v=UBnxmZINwic) and [Genshin Raiden Shogun demo](https://www.youtube.com/watch?v=mvrW4aKwAXw). Only listing information was available. If footage is accessible, select an uninterrupted exchange and check whether the first visible connection coincides with the brightest frame. Mark a missing branch or cut as unknown. No frame timings or game internals are inferred here.

- Give the trunk a cast ID. Generate a small hierarchy of midpoint displacements in the plane perpendicular to its direction. Pin both endpoints. Use a hash of cast, branch and subdivision index for signed offsets. Move coarse bends slowly, refresh only the short tips at a chosen rate using simulation time. Do not reshuffle the entire graph per render.
- Save a fork by parent segment and interpolation parameter, or normalized parent arc length when segment counts change. Re-evaluate its attachment on the current parent. Use [transported sides](swept-ribbons.md) to prevent a bend flipping when a target crosses world up. Collapse near-zero length into a contact speck. Split on teleport.
- Store cumulative distance along each branch as a vertex attribute. Build two rails in one BufferGeometry with discontinuous indices between branches. Keep a narrow pale spine over a quieter violet body. Let the longest negative space point to the designated target. Cull tertiary branches before the primary link.

~~~glsl
float pulse(float s, float head, float lengthBehind) {
  float q = (head-s)/max(lengthBehind,1e-5);
  return step(0.0,q)*(1.0-smoothstep(0.0,1.0,q));
}
~~~

For distance s along the child and speed v, head = v × (time − childBirth). Begin the child only when the parent head reaches the fork. For constant speed and fixed geometry, childBirth = parentBirth + forkDistance / v. For moving targets use a latched crossing or an authored event. Recomputing the birth every frame can pull a lit child back into darkness. If the host confirms instant chain damage, show all required marks immediately and reserve travel for decoration. Never delay a gameplay signal to match a decorative bolt.

**Exercise.** Two blue tethers cross behind a moving enemy. Hold the main trunk through a brief discharge, then collapse its width while the contact mark decays. Remove the secondary fork on target loss. Test a miss, a teleport and reversed draw order. If repeated random bends resemble multiple attacks, lock the trunk longer and shorten the fork lifetime. If a disappearing child leaves a ghost, check [both footprints](crossing-layers.md).

**Probe.** At head 0.5 and tail length 0.2, samples at 0.51, 0.5 and 0.4 yielded RGB8 (0,255,127). This checks direction and profile, not moving-parent continuity. Open test: whether a latched fork remains joined through a rapid target reversal.
