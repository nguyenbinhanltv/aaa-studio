# Cloth collision and hair penetration review

Use with [secondary motion](secondary-motion.md) and [visual review](visual-loop.md) when identifying clipping on existing takes. Preserve the approved bake during diagnosis.

## Establish the surfaces

- Identify both rendered primitives and the animation owner. Record hashes, bind pose, morphs, skinning, active layers, draw ranges, visibility and post-mixer adjustments. Check clip identity on every switch, especially for JSON takes stripped of UUIDs. Replay a known frame in another clip order. Match final bone matrices to the intended shot before making visibility claims.
- Define pairs explicitly. Hair against a shoulder, hair against loose fabric and fabric against a leg are separate questions. A torso mesh may include armour and clothing. Distinguish that surface from bare skin. Keep secondary roots, seams and attachment islands in a separate report. Document the mask. Review the same source faces at rest. Never subtract unrelated totals or suppress a whole pair because part of it already intersects.
- Bone tips and colliders are leads. A thin panel can cross between two samples along a link. [Magica Cloth on edge tests](https://magicasoft.jp/en/mc2_collision_setup/) motivates checking the actual surfaces. Use a shared rigid basis. Any common translation can be dropped if neither object is a stationary environment.

## Test at a pose

The offline [surface-crossings helper](../scripts/surface-crossings.mjs) accepts two different Three.js meshes, complete triangles, fixed topology, metres and CPU-evaluable deformation. Include only participating faces. Material opacity, shader displacement, clipping planes, layers and draw groups are outside this helper. Rebuild surfaces after a topology change.

```js
import {surface, crossings} from './.agents/skills/aaa-combat-animation/scripts/surface-crossings.mjs'
scene.updateMatrixWorld(true)
const a = surface(hair), b = surface(coat)
function inspect() { // after animation, constraints and morphs for this sample
  scene.updateMatrixWorld(true)
  a.update()
  b.update()
  const hits = []
  crossings(a,b,(p,q,h)=>hits.push([p.id,q.id,h.from,h.to,h.mm]),1e-7)
  return hits
}
```

Each hit is a strict transverse intersection segment. Both triangles must straddle the other's plane beyond epsilon in metres and the shared segment must be longer than epsilon. IDs are zero-based triangle ordinals. Compare a second epsilon near borderline cuts. Summed lengths count each face pair, including stacked or repeated layers. Never read that sum as penetration depth, contact area or a count of visible glitches. A body can contain a whole panel without an intersecting boundary. Coplanar overlap, touching edges, tangencies and grazing cuts within tolerance require other tests. For signed depth first establish a valid inside and outside on an oriented closed target, or explicitly name the proxy used.

## Review over time

1. Log named pairs, face IDs, a segment in world space and the first, peak and last sampled times. Keep the endpoint convention explicit on loops. Group adjacent frames before prioritizing a repair. Avoid comparing raw totals across different topologies.
2. Inspect intervals at a finer rate by seeking the actual rig. Include both moving surfaces. A discrete rescan can still miss tunnelling. For assurance across continuous time use swept vertex–face and edge–edge tests with declared motion assumptions, as in [Bridson, Fedkiw and Anderson](https://www.cs.ubc.ca/~rbridson/docs/cloth2002.pdf).
3. Compare the clean shot, a second angle and the intersection overlay. Identify marks visible only through occluders. Separate an actual surface crossing from visible clipping and an intentional overlap. Retain negative examples.
4. For a verified problem isolate its cause. Check weights and anchor motion near a seam. For a moving limb try a localized pose correction on a copy or a constrained follower as in [Sync Bone](https://pafuhana1213.github.io/KawaiiPhysics-Portal/docs/features/sync-bone). For simulation check collider coverage, step size and resets. Avoid global damping changes for one misbound panel. Recheck neighbour frames and other pairs, silhouette, grip, foot contact and approved action timing before proposing any change.

Run [geometry tests](../scripts/test-surface-crossings.mjs) after editing the helper. Record the pair list, the exclusions and the commands to repeat the run with the rig they belong to. Studio Demo's animation research holds HIYUKI's.
