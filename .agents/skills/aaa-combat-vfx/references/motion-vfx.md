# Timing, sockets, and VFX in Three.js

## Matching an approved reference

- When the rig is pending, use the authorized current character or proxy for isolated VFX tests. Record the clip revision, camera and target distance. Map the actual sockets after the animation owner delivers the new rig. Recheck trajectories and contact on that revision.
- Use the project's hit events as the shared clock. Preserve clip duration, hit-stop, cancel windows, weapon path and camera. Flag conflicting pose notes for the animation owner. Distinguish hit frame, light peak and fade. An extra visual burst does not add a hit.
- When no footage exists or the target must be original, make it from the clean take per [generated reference](generated-reference.md) and record it in the [effect spec](effect-spec.md).
- Pair the reference on the left with the test on the right at a shared frame rate. Keep clean and effect takes with identical poses, framing and timing. Align the intended event, such as the gold cut, even when another layer dominates total coverage. Log the reference frame, any offset, lead-in and measurement window. If layers come from different moments, show separate comparisons and a combined timing proposal.
- Xiao's measuring kit (measure.py, measure_ult.py, kit.json with `hits`, `sizes_H`, `screen`, `screen_fx` and tolerances) left with her on 2026-12-21 and is archived in D:\claude-archive\xiao-removed; the Studio's Số đo tab keeps its masks and tolerances (apps/studio/measure.ts). For a new character, write its kit the same way and measure the HUD-free 1080p60 game take with it. Check length and thickness in world units separately (1 H is the character's height). Distinguish core, halo and a lower bound caused by cropping. Check layer count, shape, lens effects and readability visually. Report isolated scene FPS separately from combat tests.

## Anchors

Use Blender empties or bones attached to their parent nodes. For new assets, choose the relevant names from `Socket_Head`, `Socket_Chest`, `Socket_Hand_L`, `Socket_Hand_R`, `Socket_Foot_L`, `Socket_Foot_R`, `Socket_Weapon_Base`, `Socket_Weapon_Tip`, `Socket_Ground_Center`, `Socket_Aura`, and `Socket_Cast`. Record each parent, axis, offset, consuming clips, and fallback. Project the ground anchor onto the current surface when appropriate.

Check for unique names and missing sockets after compression. Cache references at load time. Read world transforms after applying the pose, IK, relevant secondary motion, and matrix updates. If gameplay resolves a hit earlier, queue the visual event and sample its position after posing in the same tick.

## Timing and clocks

Use AnimationMixer with a state machine. Start with 100–150 ms locomotion blends and 30–80 ms attack or dodge transitions. Tune for weight transfer, ground contact, and input response. Synchronize foot phases across speed changes. Check for pose pops and delayed controls.

Use the active motion range from the approved take, whether it came from Dreamina or the [free Blender preview](../../aaa-combat-animation/references/free-previs.md). Exclude the lead-in and trailing holds. In the example below, duration is in seconds, time is normalized to 0–1, and hitstopMs is in milliseconds. Substitute approved timing and adapt to the target schema during integration.

```json
{
  "clip": "Attack_01",
  "duration": 0.65,
  "timeUnit": "normalized",
  "loop": false,
  "hitstopMs": 60,
  "events": [
    { "time": 0.08, "type": "energy_charge" },
    { "time": 0.22, "type": "trail_start" },
    { "time": 0.35, "type": "impact_window_open" },
    { "time": 0.42, "type": "impact_window_close" },
    { "time": 0.48, "type": "trail_end" },
    { "time": 0.65, "type": "combo_window_open" },
    { "time": 0.85, "type": "combo_window_close" },
    { "time": 0.85, "type": "recovery" }
  ]
}
```

- Use the same clip phase for animation, movement-driven effects, and associated sound cues. Fire phase-zero markers on entry. Consume all events in (previous phase, current phase] in order, including multiple events crossed during a dropped frame. Split the interval at loop boundaries. Track each playback instance to prevent duplicates during holds, blends, and cancellations.
- An impact window defines when contact can occur. Trigger hit-stop, impact feedback, and contact sounds on gameplay confirmation. Give each hit its own ID in multi-hit actions. Close active windows and invalidate pending events on cancellation or state changes.
- Give one system ownership of hit-stop. Try 50–80 ms on primary hits and tune by rhythm and weight. If testing a 0.05 time scale, avoid slowing the gameplay clock, mixer, or effects twice. Count down the hold in real time. Decide which effects freeze with the pose and which flashes or camera motions continue.

- Start and end each one-shot on frame 1 of the shared idle, including hair and cloth, so clips join in any order. Split held actions into in, loop, and out. Record each exception with its blend time. See [acting](../../aaa-combat-animation/references/acting.md) for secondary-motion checks.

## Five visual layers

| Layer | Implementation and review |
| --- | --- |
| Anticipation | Use the origin and direction of motion to signal the upcoming action. |
| Motion | Store ribbon endpoint pairs in a ring buffer. Interpolate fast motion. Use GLSL noise and alpha erosion. Break the strip on teleport, cancellation, or form change. |
| Impact | Place flashes, sparks, and expanding rings at confirmed contact points. Test misses too. |
| Secondary detail | Choose Points, InstancedMesh, flipbooks, or GPU particles according to load. Cap particles and prioritize the primary layers under pressure. |
| Dissipation | Control dissolve, Fresnel, and fade timing. Return resources to their pools at the end of their lifetime. |

Use selective bloom, distortion, subtle shake, and chromatic aberration where useful. Keep the face, target, and gameplay cues legible. Reuse vectors, matrices, typed arrays, geometry, and materials. Avoid allocations in hot update loops. Track draw calls, fill rate, overdraw, and memory across repeated activations. Follow the [effect review](effect-review.md).
