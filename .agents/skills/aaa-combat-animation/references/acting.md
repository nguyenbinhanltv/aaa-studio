# Acting, clip sets, and secondary motion

Use this for character acting, after the rig passes the range-of-motion gate. For combat timing and events, see [motion and VFX](../../aaa-combat-vfx/references/motion-vfx.md).

## Write performance rules first

Write 4–6 rules that make this character recognizable before keying any clip.

- Which part moves first, and by how long. For example: the eyes lead, the head follows after 0.08 s, and the mouth after 0.2 s.
- The resting lid opening, and when it may change.
- Which side of the face or body reveals and which hides.
- What is never shown, such as teeth, and the single exception.
- Which expression is saved for one special moment.

Add 2–3 signature gestures that depend on this design's own parts, such as a collar, earring, glove, or weapon.

## Plan the clips

1. For each clip, list an ID, length, loop flag, four timed beats, its use in the game, and any external object such as a seat.
2. Pose the real rig first. Check reach, clipping, and whether the camera can see the idea. A high collar, for example, may hide the mouth only from 20–35° to one side.
3. If concept boards are wanted, use those pose renders as construction guides. Keep sides, accessories, and camera fixed across panels.
4. Get the list approved before building.

A full set for one playable character can contain about 8 locomotion and transition clips, 12 expressions, and 6–9 interactions such as a greeting, a reaction to touch, a sit, and a dance. Scale it to the request.

## Build

- Put face and body in separate actions so they can be recombined. In combat, play only the face layer.
- Sample at 60 fps. Keep one shared idle as the start and end of one-shots, including hair and cloth.
- Stop the body first and let hair and cloth settle afterwards, about 0.3–0.6 s later.
- Record travel distance and planted-foot intervals with each in-place locomotion clip.
- Widen a joint limit for floor contact only if needed. Store the original limit and keep using it in the air.

### Baked hair and cloth

- Settle the simulation before the first frame.
- Keep quaternions normalized and on one hemisphere.
- Use hysteresis when a hem switches between lying on the floor and hanging. Without it, the hem flickers and sinks.
- Limit velocity after contact correction. Do not let a contact push add a jump.
- After repairing a loop seam, blend the frames that follow it too.
- Blend baked chains on the same schedule as the body. Their rotations fit the body pose they were baked with. On HIYUKI's 226 combat switches a longer window or a carried rate for the chains alone raised the switches with an added cape jump from 8 to between 43 and 132 ([research record](../../../../docs/planning/animation-research.md)).

Use [secondary motion and continuity](continuity.md) for diagnosis. When reusing an authorized existing solver, record its source revision and test its assumptions on the current character.

## Check

- **Jump test.** For every secondary bone tip, take the length of the second difference of position over three consecutive frames at 60 fps. List the worst frame per clip and look at it. Foot and loop checks do not catch this fault. An earlier character's first locomotion set had nearly perfect feet and jumps of up to 562 mm. Read each value against a control: the same tip with its chain joints frozen, carried rigidly by the body. A fast body moves a long chain by itself, and a good bake jumps less than the control. HIYUKI's worst cape tip in each of her 15 combat moves is 14 to 181 mm baked and 55 to 484 mm carried rigidly. Across a switch, compare with what the two clips do alone. [chain-switch.mjs](../../../../pipelines/hiyuki-combat/chain-switch.mjs) is the worked study.
- Measure foot slide after adding travel, floor depth of hems, hands against face and torso, cloth against legs, and forearm twist. Rank frames by these numbers, then review them by eye. Vertex counts depend on mesh density.
- Check every LOD. Dense meshes can show contacts that light ones miss.
- Compare the first and last frames of loops and one-shots, then play real transitions.
- Watch at normal speed, at quarter speed, and as a black silhouette.
- Report known contacts with clip and frame. Say which pairs were not tested.
