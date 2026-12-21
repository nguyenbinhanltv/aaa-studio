# P0 · Build one reliable exchange

The experiments below are proposed tests for Blender and Three.js. The references document specific practices, not Vesper measurements.

## 1. Body mechanics

[Animation Mentor's turnaround](https://www.animationmentor.com/blog/animate-a-character-turnaround/) demonstrates transferring weight before lifting the free leg. Mark heel, ball, pelvis and chest at load, push, crossing and braking. For a grounded pivot, play only pelvis and legs. Check whether the free foot lifts before support arrives. In a falling lunge the body may leave support intentionally. Show where the next step catches it. Pelvis position is only a proxy for center of mass.

[Richmond Lee's pose comparison](https://x.com/Richmond_Lee/status/1225886892320641024) motivates a landing check. Without effects, predict which foot receives the load, the trunk direction and the weapon line independently from two views. Then compare skinned sole heights, pelvis travel, shoulder axis and tip path in the same stage space. Separate observed proximity, intended support and actual load. A pose or height sample cannot measure force. If the evidence disagrees only in one view, check occlusion and [projection](visual-loop.md) before editing the rig.

## 2. Combat choreography

[HoYoverse on Gaming](https://blog.playstation.com/2024/01/19/genshin-impact-version-4-4-brings-new-friends-and-visual-enhancements-jan-31/) describes adapting lion dance. [Kuro's Famitsu interview](https://www.gcores.com/articles/215077) relates changes of attack style to different character identities. Pick one movement principle from a performance tradition and one tactical verb. Invent the attack line, spacing and recovery independently. Compare two forms using the same camera and no effects. Can a reviewer distinguish intent before contact?

## 3. Pose to pose

[Arc System Works at GDC](https://media.gdcvault.com/gdc2015/presentations/Motomura_Junya_GuiltyGearXrd.pdf) deliberately removed interpolation for a specific aesthetic. Try stepped blocking on guard, coil, release, crossing, overshoot and exit. Compare silhouettes at gameplay size. Restore smooth curves selectively and check for extra wrist loops. Keep gameplay time continuous even when a drawing-like pose holds. Test the hold during movement and cancellation.

## 4. IK/FK rigging

[Blender Rigify](https://docs.blender.org/manual/en/4.5/addons/rigging/rigify/rig_features.html) documents limb controls, snapping and poles. Try FK for a free swing and IK for a fixed grip. At a switch, evaluate the outgoing pose, match the incoming controls in their parent spaces, key both and then change influence. Check wrist orientation as well as position on both sides. Place the elbow pole along the elbow's offset from the shoulder–wrist line. Near full extension reuse the last stable bend plane. For two hands let one drive the weapon and constrain the other to a grip marker to avoid cycles. Bake evaluated deformation and recheck the exported result.

## 5. Weapon trajectory

[Epic's trails](https://dev.epicgames.com/documentation/unreal-engine/animation-notifies-in-unreal-engine) use two attachment points. Record base and tip after applying root, pose, IK and [Three.js world transforms](https://threejs.org/manual/pages/matrix-transformations.html). Draw the blade segment each sample. Look for a reversal, an implausible length change or a gap in the sweep. Subsample the actual animation during fast rotation rather than joining distant endpoints through a chord. Compare the blade crossing to the target volume and confirmed event. Treat ranged energy and deliberately extensible weapons separately.

## 6. Animation cancel

[PlatinumGames on NieR](https://www.platinumgames.com/official-blog/article/8997) describes tuning cancel points separately from playback speed. For attack, dodge and skill independently, send one input just before, exactly at and just after each gate, plus one outside the buffer. Log press, queue expiry, accepted action, first changed pose and hit IDs. Repeat on hit, whiff and hitstop with a frame skipping over the gate. Check that a buffered input fires once, interrupted attacks cannot emit stale impacts and an unqueued finish still reads. Preserve each branch's existing priority.

## 7. Motion warping

[Epic's motion warping](https://dev.epicgames.com/documentation/en-us/unreal-engine/motion-warping-in-unreal-engine) targets an end transform over a window. Prototype a fixed target first. In one world space compute the difference between desired stopping point and authored root at window end. Add that difference times smoothstep of window progress to the original absolute path. Retain the final offset after the window. Integrate consecutive differences only once. Cap distance and yaw by the move's reach, respect walls and allow a miss. Keep correction off firm plants when possible. Test near, far, lateral and lost targets before tracking moving targets.

## 8. Foot planting

For cyclic motion, use the [gait beat sheet and measurement contract](gait.md).

[Kovar, Schreiner and Gleicher](https://research.cs.wisc.edu/graphics/Gallery/kovar.vol/Cleanup/) explain heel/ball transitions and knee pops near extension. Label each support interval deliberately. Anchor the contact point, ease correction in and out and adjust pelvis reach before straightening a knee. For a turn track the pivot, not the whole rotating shoe. On a moving floor measure relative to its frame.

## Trace contract

Run `node .agents/skills/aaa-combat-animation/scripts/trace.mjs <take>.json`. Supply a JSON array sampled from one continuous take. Example synthetic input follows.

```json
[
  {"t":0,"base":[0,1,0],"tip":[1,1,0],"plants":{"Lheel":[0,0,0]}},
  {"t":0.02,"base":[0,1,0.1],"tip":[1,1,0.1],"plants":{"Lheel":[0.003,0,0]}}
]
```

Use strictly increasing seconds, Y up, meters, common coordinates after travel. Include both blade points or neither throughout. Include only active contact labels in plants. Omission releases a contact. Split at teleports and label the clock and sampling rate in the report. The example yields 3 mm horizontal drift and 5 m/s average tip speed over the interval. Output uses zero-based sample indices. Drift is maximum horizontal distance from each plant's first sample. A one-sample plant has unknown drift. Speed is a chord estimate. Neither metric establishes collision, intent or visual quality.
