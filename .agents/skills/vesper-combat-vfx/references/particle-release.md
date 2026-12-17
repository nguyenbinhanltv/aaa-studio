# From animated skin to free fragments

Use when a crystal burst looks glued to a character, particles swim across cloth, a trail clumps during acceleration or a recall misses a moving hand. Decide which parts must remain readable with all secondary particles hidden.

## Production evidence and transfer

- [Kuro's WuWa 2.0 notes](https://wutheringwaves.kurogames.com/en/main/news/detail/1912) describe Carlotta through crystal breakage and reformation. This is a motif. Transfer the idea by keeping a recognizable fracture shape through separation and return.
- [Genshin 4.1](https://genshin.hoyoverse.com/en/news/detail/113142) describes Neuvillette changing facing and moving during charge while absorbing droplets. Test a moving receiver and distinguish decorative arrivals from confirmed gameplay absorption.
- [Sucker Punch on Ghost of Tsushima](https://blog.playstation.com/?p=345372) describes common wind direction across cloth, leaves, smoke and sparks, along with local wind from sword swings affecting candles. Share direction across layers while varying response by material.
- [Unity's inherit velocity reference](https://docs.unity3d.com/6000.0/Documentation/Manual/PartSysInheritVelocity.html) distinguishes the emitter velocity at birth from continuous influence. Make the choice explicit in Three.js. The examples below are original implementation proposals. The game sources do not specify these shaders.

## Four decisions before spawning

| Desired read | Position owner | Transition | Failure test |
| --- | --- | --- | --- |
| An etched mark cracks along armor | A rigid socket or stable triangle on the animated surface | Follow until release | Freeze the effect and bend the joint. The same crack should stay over the same detail. |
| A heavy sliver breaks loose | Snapshot world point and launch velocity once | Advance on effect time | Reverse the actor. A free piece must keep its own trajectory. |
| Fine dust hangs behind a dash | World emission samples along the swept path | Inherit part of the local motion, then respond to wind | Change movement speed. Check spacing and the initial gap. |
| A shard is called back | World start and a live receiver | Begin a new trajectory from the current state | Turn the receiver, lose the target and interrupt the cast. No false arrival flash. |

Use a socket for a rigid jewel. Reserve triangle evaluation for visible sliding errors on bending surfaces. For a decorative aura that must follow the body, keep a bound layer and let only the outer spray detach.

## Stable surface seeds

Choose a triangle once per cast and seed. Keep its three vertex IDs, normalized nonnegative barycentric weights and mesh revision. Resolve indexed geometry through its index buffer. In a nonindexed mesh use three consecutive vertices per triangle. Reject degenerate faces. If sampling uniform points on a selected face use independent uniform u,v in [0,1], r = sqrt(u), weights = (1−r, r(1−v), rv). For uniform rest-surface density choose faces by rest area multiplied by a painted eligibility weight. Reusing seeds preserves identity during stretching, so density changes with deformation. A new LOD or changed topology invalidates the IDs.

[MeshSurfaceSampler](https://threejs.org/docs/pages/MeshSurfaceSampler.html) is useful for weighted placement. For persistent attachments retain the face and weights explicitly. Evaluate after animation, morphs and world matrices update, including the skeleton hierarchy. [Mesh.getVertexPosition](https://threejs.org/docs/pages/Mesh.html) returns local animated positions. Transform once to world space. Custom displacement in a GPU-only material needs its own matching evaluation or an approved attachment proxy.

~~~js
function makeAnchorReader(T) {
  const a = new T.Vector3(), b = a.clone(), c = a.clone();
  const ab = a.clone(), ac = a.clone();
  return (mesh, ids, weights, point, normal) => {
    mesh.getVertexPosition(ids[0], a).applyMatrix4(mesh.matrixWorld);
    mesh.getVertexPosition(ids[1], b).applyMatrix4(mesh.matrixWorld);
    mesh.getVertexPosition(ids[2], c).applyMatrix4(mesh.matrixWorld);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    normal.crossVectors(ab, ac);
    if (normal.lengthSq() <= 1e-12 * ab.lengthSq() * ac.lengthSq()) return false;
    normal.normalize();
    point.copy(a).multiplyScalar(weights[0])
      .addScaledVector(b, weights[1]).addScaledVector(c, weights[2]);
    return true;
  };
}
~~~

The resulting normal follows world triangle winding. Check negative scale and two-sided cloth before choosing an outward direction. On failure skip the seed or use a validated socket. Copy the result at release. When many anchors share vertices, cache distinct posed vertex positions for that pose and discard the cache after the pose changes.

## Launch without a gap

1. Sample the **same** surface point at two pose times. Its world velocity is (current − previous) / elapsed pose seconds. A rotating sword tip can move quickly while the root is stationary. This difference already includes parent translation. Adding root velocity again exaggerates the launch.
2. For zero pose delta, paused animation or a broken history, do not divide. Suppress duplicate emission. Reset on a teleport, clip discontinuity, mesh swap or backward seek. Use a valid authored impulse when a fresh velocity cannot be estimated.
3. Choose v0 = inheritance × pointVelocity + outwardSpeed × normal + slideSpeed × tangent. An outward shard, an attached ember and a trailing wisp should differ in direction or retention before differing in color. A nonuniformly scaled parent must not stretch detached motion. Render the free pool under an identity world transform or convert explicitly.
4. For distance spacing d, retain previous remainder r in [0,d). On a segment of length L, emit floor((r+L)/d) points at distances d−r, 2d−r, … along it. Carry (r+L) mod d forward. Interpolate birth time per crossing and evaluate each particle at its actual age on the current frame. With d=0.1, r=0.03 and L=0.34, emit at 0.07, 0.17 and 0.27, leaving 0.07. Use pose substeps for fast curved motion. A chord joining two endpoints cannot recover a full revolution.

## GLSL motion with shared wind

For a wind velocity constant during a particle's lifetime, constant gravity and linear drag k ≥ 0 in inverse seconds, solve dv/dt = gravity + k(wind−v). The vertex helper evaluates world position directly from age in seconds. The small-x branch avoids cancellation. Gate visibility separately before birth and after expiry. Use high precision.

~~~glsl
vec3 drift(vec3 p0, vec3 v0, vec3 wind, vec3 gravity, float k, float age) {
  float t = max(0.0, age);
  float x = max(k, 0.0) * t;
  float A, B;
  if (x < 0.05) {
    A = t * (1.0 - x*0.5 + x*x/6.0 - x*x*x/24.0);
    B = t*t * (0.5 - x/6.0 + x*x/24.0 - x*x*x/120.0);
  } else {
    A = (1.0 - exp(-x)) / k;
    B = (t - A) / k;
  }
  return p0 + wind*t + (v0 - wind)*A + gravity*B;
}
~~~

Use viewMatrix and projectionMatrix for an already world-space position. Keep the shard's own rotation and scale around its local pivot. Do not apply the caster transform again. For a world pool using [InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html), account for shader displacement in the culling bounds. Use conservative lifetime bounds per cluster rather than one enormous global batch.

Larger k approaches the wind sooner. At k=0 the wind terms cancel and motion is ballistic. If wind changes mid-flight, substituting the latest wind into the whole lifetime solution rewrites the past. Snapshot wind per particle or advance in segments, carrying both position and velocity across each change. This helper has no collisions. Terrain contact or ricochet requires a separate query and a new segment.

## Worked study — Returning lacquer

A gauntlet opens along one diagonal seam. Keep a single large dark-backed shard, a smaller opposing shard and a sparse fringe of bright dust. Leave a clear sector around the weapon tip. The dust bends with the wind first, while the heavy shard travels far enough to preserve the direction of release. Test this in grayscale with bloom off.

On recall snapshot each current world position P and velocity V. For a short return lasting T, let u be clamped elapsed time / T and R(t) the current receiver position. Try P + V T u(1−u)² + smoothstep(0,1,u)(R(t)−P). It starts with V, ends at the live receiver and matches its velocity for smooth receiver motion. If V T produces a large detour, reduce the tangent and disclose the loss of velocity continuity. Rebase or terminate on teleport. On target loss fade the free shard at its last valid position. A visual arrival cannot award a resource or authorize damage.

When reducing cost, retain the seam and lead shard. Thin dust with a stable seed order. Compare one stationary and one reversing cast, a paused release, missed contact and a camera orbit. Track the first detached frame, gap to the surface, inter-particle spacing and endpoint error. Report uncertain attachment and untested cases. See [surface flow](surface-flow.md) for bound pigment and [impact direction](impact-direction.md) for confirmed contact.

## Isolated checks

In Three.js r180 a synthetic two-bone triangle with morph influence, translation and nonuniform scale passed four checks covering valid sampling, expected world point, normal and degenerate rejection. In headless WebGL, the vertex helper was tested at six k values (0, 0.0001, 0.049, 0.05, 0.8, 6) and four ages (0, 0.016, 1, 2). Compared with a double-precision CPU solution, the largest difference after encoding position as 0.5 + position / 40 into RGB8 was one code value. These tests cover numerical behavior. They do not assess character art, production skinning, wind changes or device throughput.
