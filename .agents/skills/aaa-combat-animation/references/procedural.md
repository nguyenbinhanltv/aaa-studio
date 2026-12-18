# Procedural combat animation · controlled corrections

[Daniel Holden's two-joint IK](https://theorangeduck.com/page/simple-two-joint) derives a reach adjustment followed by aiming the chain. [Epic's IK rig solvers](https://dev.epicgames.com/documentation/unreal-engine/ik-rig-solvers-in-unreal-engine?lang=en-US) describe multiple effectors, limits, stiffness and preferred bend directions. Use these as design references for an independent implementation.

## Reproducible solve

Record incoming pose, target, parent transforms, ground contact, clock and per-layer influence. Replay with one layer enabled at a time. An example order is authored pose → root correction → pelvis and legs → chest aim → primary grip → support hand → secondary motion → final world transforms → visual sockets. Recompute dependent transforms between solves. The gameplay controller owns movement and hit confirmation. Keep the corrected output out of the next frame's base pose.

For lengths a and b, root A, target T and bend hint H, solve in a single metric space.

1. Reject degenerate segments. Normalize T−A to direction u. At coincidence reuse a valid previous direction or rest direction. Clamp distance d to [abs(a−b)+ε, a+b−ε] with ε smaller than both segments.
2. Remove the component of H−A along u to get a perpendicular. If nearly zero project the previous bend direction into the new plane, then fall back to a stable perpendicular rest axis. Normalize to v. Keep a consistent bend side across near-straight extensions.
3. Set x=(a²−b²+d²)/(2d) and y=sqrt(max(0,a²−x²)). Desired middle joint is A+xu+yv. End is A+du. Convert solved world rotations back through updated parents. Preserve authored axial twist and handle end orientation separately.
4. Apply limits and blend by authored phase. Measure final residual after limits. Do not scale bones to hide unreachable targets. When both grips conflict with planted feet, relax the secondary grip or revise the authored reach. Use multi-goal solving only if the simpler chain fails.

## Stress the boundaries

For two 0.5 m segments, root at origin, target (0.6,0,0) and positive Y pole, expect middle (0.3,0.4,0). Test unreachable, coincident, reversed and collinear cases. Move the target through maximum reach in both directions. Record wrist error, bend-side flips and speed near the transition.

For attack warping use the [window and contact procedure](mechanics.md). Compare static, moving, lost and behind-wall targets. Stop retargeting at the designed commitment point. During hitstop freeze or advance each correction on its declared clock. Clear historical poles and smoothing on teleport. Repeat at multiple playback rates and after a dropped frame. A cosmetic pass must not generate extra hits.
