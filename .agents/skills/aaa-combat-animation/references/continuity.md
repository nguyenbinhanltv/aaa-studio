# P1 · Deformation and continuity

[Kuro Games' Unreal interview](https://www.unrealengine.com/developer-interviews/exploring-the-post-apocalyptic-charm-of-asg-open-worlds-in-wuthering-waves?lang=en-au) confirms RBF for difficult joint regions and a blendshape library for expressions. The following prototypes are independent adaptations. The interview does not establish an exact solver, sample count or runtime budget.

## 1. Corrective blendshapes

Freeze a failing pose and compare neutral, raised, crossed and twisted arm silhouettes. Check joint center, weights and parent transforms first. Sculpt a corrective delta for the remaining local collapse. Convert a posed sculpt back to the mesh's bind space before applying skinning, or use a corrective workflow that performs the inversion. Directly adding posed vertex positions can deform the surface twice. Test zero, half, full and combined activations. Inspect the exported mesh with its intended clothing and normals.

## 2. RBF pose solver

[Epic's Pose Driver](https://dev.epicgames.com/documentation/en-us/unreal-engine/pose-driver?application_version=4.27) maps bone orientation to pose or curve outputs. For one hinge start with an angle curve. Try RBF when multiple axes or joints interact.

- Sample neutral plus representative extremes in the same anatomical reference space. Use relative rotations so world heading cannot drive a shoulder correction.
- For unit quaternions use angular distance 2 acos(clamp(abs(dot(q,p)),0,1)). Combine joint distances by weighted sum of squares. Reject duplicate centers, including opposite quaternion signs.
- For an interpolating prototype use Gaussian kernel exp(-d²/(2σ²)). Solve (K + λI)W = Y offline for target weights Y. Evaluate k(q)W at playback. Choose width and regularization on held-out poses. Inspect overshoot, attenuation far from samples and neutral leakage. Respect the authored range per channel.
- Compare single clip baking with evaluation after blending. Blended rotations can need a different corrective than blended weights. Recheck overhead reach, arm crossing and intermediate poses through a slow continuous sweep. Measure cost before enabling multiple characters.

## 3. Facial acting

[Animation Mentor's acting notes](https://content.animationmentor.com/pdfs/TipsAndTricks_Volume1.pdf#page=23) discuss eyes leading a performance. In [Three.js](https://threejs.org/manual/pages/animation-system.html), test separate face tracks against body animation. Give each channel an owner. Compose gaze, blink and expression explicitly when lids overlap. Compare a gaze-led attack and a deliberately delayed glance. Check camera readability, iris clipping and neutral return on an interrupted action. Avoid imposing a fixed lag across all characters.

Measure a face before judging it. [face-study.mjs](../../../../projects/studio-demo/pipelines/hiyuki-iai/face-study.mjs) is the worked study on HIYUKI's 20 clips ([research record](../../../../docs/planning/animation-research.md)).

- **Lid closing.** Adding the weights of eye shapes does not measure it. Pair each upper-lid vertex with the lower-lid vertex it meets in the full blink and measure the gap between them: 0 is rest, 1 is the blink, above 1 the lids pass each other. Each shape then has one closing value per eye, and a frame is their weighted sum. On HIYUKI the weight sum flagged 6 clips and the mesh 3; a relaxed eye closed 7 % of the gap, a surprised eye opened it by 32 %, and the smiling blink closed fully by raising the lower lid.
- **Blinks.** Time closing, hold and reopening on the lid's own travel, between a tenth and nine tenths of it. Timing from the first frame the lid moves counts an expression easing in. Set apart smiles that close the eyes. Look at how the lid arrives at open: [a master class by Michal Makarewicz, as noted by an attendee](https://inopoa.com/animation-master-class-01/), keeps the closed pose to one or two film frames and eases into the open pose. List the gaps. [平松禎史](https://x.com/Hiramatz/status/1817468189451960410) treats the blink as performance that should vary. A baked loop repeats one schedule; say how long it is.
- **Eye movements.** List each one by size, length, peak speed over mean speed, and how far it runs past its end. The same notes give one film frame for a tiny dart, two or three for a larger one and five or six for a large move, moving directly; [TOAnimate](https://x.com/TOAnimate_/status/1515909810834837507) gives about one. Read length against size. On HIYUKI length rose with size (rank correlation 0.81) and only the smallest movements were slow: a median 100 ms under 4.3°.
- **Lids with the eyes.** [紬](https://x.com/tsubaki995/status/1934554884197797889) copies the gaze keys onto the lid and scales them, and [Mike Safianoff](https://x.com/mslackinoff/status/1340002629586460673) moves the whole socket. Measure the lid gap across each up or down movement. If no control links lid and gaze, report a gap in the rig before judging the acting. HIYUKI has none.
- **Blinks and changes of gaze.** For each turn record whether the eyes started first and whether a blink falls inside it. [PT_CROW](https://x.com/PT_CROW/status/1482333361037524992) describes eyes first with one blink mid-turn. Count the blinks that touch an eye movement and compare with blinks of the same length placed anywhere in the clip. HIYUKI's eyes lead in 3 of 8 turns and 11 of her 30 blinks touch a movement, against 6 by chance. Treat both as choices to make on purpose.

## 4. Secondary motion

Use the [secondary motion diagnostic](secondary-motion.md) to verify baked or simulated ownership and measure relative tip motion before changing damping.

[Epic AnimDynamics](https://dev.epicgames.com/documentation/unreal-engine/animation-blueprint-animdynamics-in-unreal-engine) describes lightweight constrained simulation. Try one lock of hair before a full chain. Define rest direction, swing limits, damping and body proxies. Advance fixed substeps with a bounded catch-up budget. Reset history on teleport or seek. Decide whether hitstop freezes the chain with the body. Never drive the same bone fully from both simulation and a baked track. Compare tip paths at 30, 60 and 120 Hz playback and after an interrupted spin.

## 5. Switching clips mid-motion

[Epic's blend documentation](https://dev.epicgames.com/documentation/unreal-engine/animation-blueprint-blend-nodes-in-unreal-engine) warns that outgoing events stop when their source stops being evaluated. Keep event ownership in gameplay. Find what the rig does today before proposing another method.

**Measure both sides at the switch first.** At the earliest and latest legal frame of each switch, record how fast the outgoing move still is, how fast the incoming move starts and the widest joint gap. Each method loses a different side:

| Method | Outgoing rate | Incoming first frames | Watch for |
|---|---|---|---|
| Frozen fade: the outgoing pose stops and fades out | Dropped. The fastest joint stops for a frame. | Eased in | The shown pose trails the incoming wind-up. |
| Crossfade: both clips keep playing | Faded | Eased in | The source needs frames past the switch, and its events. |
| Inertialization: only the incoming clip plays, plus a decaying offset | Carried | Shown at full rate from the first frame | The offset can grow before it decays. |
| [Dead blending](https://theorangeduck.com/page/dead-blending): the outgoing pose coasts on a decaying rate, then fades | Carried | Eased in | Needs only the shown pose and rate. Long windows coast into extreme poses. |

Import `transition` from [blend.mjs](../scripts/blend.mjs) to run `hold`, `crossfade`, `inertial`, `guarded` and `dead` on the same sampled poses. Compare the rate change across the switch, the peak kick afterwards and planted-foot travel. [cancel-blend.mjs](../../../../projects/studio-demo/pipelines/hiyuki-combat/cancel-blend.mjs) is a worked study over every reachable switch of one kit.

Measured on HIYUKI's 226 reachable combat switches with a six-frame window ([research record](../../../../docs/planning/animation-research.md)): where the outgoing move was still faster than 200 deg/s the median rate change was 325 deg/s for the frozen fade, 183 for inertialization and 149 for dead blending. Where it was slower than 60 deg/s they were 30, 111 and 26. No render was reviewed, so these numbers rank candidates for a paired render. They do not prove a visible pop.

- **Inertialization.** Capture the shown position and rate relative to the incoming sample and add a decaying offset. `inertial` is a cubic Hermite from offset and rate difference to rest. For orientation use shortest-path relative rotations in tangent space, fixed once at the switch. On another interruption recapture the shown result. Reset on discontinuous seeks. A guard that forbids any offset growth (`guarded`) brought the rate change back to the frozen fade's level on the same switches: most of the growth is the incoming move departing, so do not clamp it away.
- **Joints close to opposite.** A blend that takes the shortest arc on every frame, as `Quaternion.slerp` does, changes side when the two poses pass 180° apart inside the window, and the joint snaps. `opposed` lists joints at least 150° from the pose they blend into. On raw HIYUKI clips 32 of 328 crossfades snapped the right upper arm this way. Keep each joint on the side it took on the frame before (`steady: true`, the fix Holden describes), fix the arc once at the switch, or move the switch frame. The option removed all 32.
- **Baked hair and cloth.** Switch them on the same schedule as the body. Their keys fit the body pose they were baked with: HIYUKI's cape hangs from the upper arms and its keys cancel arm motion. Giving only the chains a longer window or a carried rate raised the switches with an added cape jump from 8 of 226 to between 43 and 132.
- **Feet and grips.** The blend method does not decide them: toe travel was within 20 mm across methods in 223 of 328 cases. Apply foot and grip constraints after the blend and judge them on the constrained result.
- **Entry frames.** Holden's [transition cost](https://theorangeduck.com/page/inertialization-transition-cost) (`cost`) is cheap to compute. On HIYUKI its rank correlation with the measured result reached 0.6 in 7 of 68 comparisons. Use it to shortlist and measure the shortlist.

Compare hand velocity, shortest angular step, foot drift and event counts against what plays today. Reject a smoother transition if it displaces the strike or delays controls.
