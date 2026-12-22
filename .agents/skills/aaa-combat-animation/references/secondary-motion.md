# Secondary motion · diagnose before tuning

Use inside [workflow](workflow.md) 06, 17, 18 or 20. For outgoing pose offsets on a transition see [inertialization](continuity.md). For model-specific findings see the [HIYUKI study](../../../../docs/planning/animation-research.md).

## Find the owner and the frame of reference

1. Inspect the shipped clip, runtime update order, animated ancestors and mesh weights. A keyed transform can compensate for arm motion to preserve drape. A name containing “spring” does not prove that simulation is running. Give each channel one final owner. Keep experiments on a copy.
2. Follow the actual hierarchy from each first secondary joint through its terminal marker. Separate locks with different anchors, lengths and weights, as suggested by [Juni Kodama's hair groups](https://x.com/JuniKodama/status/1565025482315563008). Check laterality and the parent just outside the chain. An end marker can be far from the mesh. Pick a fixed, strongly weighted distal vertex in bind pose and track its skinned position, including morphs. Preserve mesh ID, vertex index, weight and source hash.
3. Sample the full motion in metres, in one world basis. Restore continuous root travel exactly once. Log the chain origin, parent world rotation and all joint positions at the same time. Do not use the first animated secondary joint's own rotation as the carrier. For a sleeve compare parent and chest orientation while keeping the **same moving origin**. Changing both at once confounds the comparison.

## Separate transported and relative motion

Import [secondary-trace.mjs](../scripts/secondary-trace.mjs) from Node with Three.js available. Supply equally spaced samples, no time jumps and a rigid unit-scale parent. Exclude zero-length markers. Split teleports and discontinuous seeks. In `loop` mode include the endpoint once at the full duration.

```js
import {traceSecondary, eventOffset, quietWindow} from './.agents/skills/aaa-combat-animation/scripts/secondary-trace.mjs'
// rows[i] = {parent: [qx,qy,qz,qw], joints: [[x,y,z], ..., [x,y,z]]}
const trace = traceSecondary({rows, hz:60, loop:false})
// steps[67] ends at frame 68 and measures the interval from frame 67 to 68.
const peaks = eventOffset(trace, 68, 8, 14)
const quiet = quietWindow(trace, {
  mark:68, end:104, holdSeconds:.1, carryMps:.6, relativeLengthsPerSec:.3
})
```

- Transport the previous tip by the change of carrier orientation about the moving origin. Record the displacement to this rigid prediction and the residual from it to the current tip. Add vectors before taking lengths. Rigid travel can be large with zero residual. Opposing terms can nearly cancel. Check the mesh witness with a separate two-point trace. Its distance to the anchor can change when a chain bends.
- Report world, carried and relative steps with units and interval, maximum link length error, event windows and viewpoint. Compare speeds across sample rates, never raw mm per sample. For loops inspect both position and one-sided velocity at the seam. Resample closer to the edge and compare with nearby reversals. Small endpoint gaps alone cannot establish smoothness.
- Treat the signed peak offset as a timing observation. A boundary, tie, weak signal or several distinct strokes makes a causal lag inference unreliable. Narrow to one action or report unknown. A negative offset can be anticipation or the wrong pair of peaks.
- Call a stop quiet only after **both** carrier speed and tip speed relative to the carrier remain below declared tolerances through a sustained window. Report first qualifying interval and confirmation frame separately. Use nearby thresholds to assess sensitivity. Null means the interval was not observed. The example values are study settings, not character quality limits.

## Inertia controls

For hair or cloth crossing another surface use the [collision review](cloth-collision.md). A stable tip path can coexist with a panel cutting through a leg.

[VRM spring bones](https://github.com/vrm-c/vrm-specification/blob/master/specification/VRMC_springBone-1.0/README.md) and [m_sigepon's account](https://x.com/m_sigepon/status/1260541960181280770) motivate comparing reference spaces. Distinguish a simulation centre from a measurement basis. A centre that removes all locomotion can also remove intentional acceleration response. Keep gravity consistent when rotating the simulation frame.

- Use the same anchor trajectory at each [fixed substep](https://gafferongames.com/post/fix_your_timestep/). Compare shared timestamps at several display rates. Specify whether a drag parameter is retention or loss per step. Recalibrate if the step changes.
- Inject a known translation of the coordinate origin in a control replay. Rebase current and previous state together. Compare in the original basis against uninterrupted playback. For a genuine teleport or arbitrary seek restore a valid state or reset and pre-roll. Never treat a real impact as a coordinate jump.
- [The point-chain control](../../../../projects/studio-demo/pipelines/hiyuki-iai/inertia-control.mjs) tests history and travel handling only. It lacks authored pose attraction, angular limits and colliders. For penetration, inspect swept links and actual fabric against the moving body. [Pafuhana's combined control and physics test](https://x.com/pafuhana1213/status/1300454762542817280) suggests testing constraints separately from damping. Preserve blade timing and foot contact.
- Present the clean clip, the residual overlay, the strongest counterexample and the untested conditions. Keep the approved bake when a simulation has no verified visual or functional benefit. Run [test-secondary-trace.mjs](../scripts/test-secondary-trace.mjs) after changing the analyzer.
