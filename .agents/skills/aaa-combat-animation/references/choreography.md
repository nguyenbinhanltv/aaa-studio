# From reference to a playable move

## Research one question at a time

Choose a source for a specific question. Starting points include the official [WuWa combat showcase](https://www.youtube.com/watch?v=CXiEM43zR6M) for ground-to-air continuity, [Genshin Collected Miscellany](https://www.youtube.com/watch?v=bpgZ5oDTztY) for weapon readability and [GDC Animation Bootcamp](https://gdcvault.com/play/1020575/) for strong poses in a short anticipation. These are study prompts. A page description alone gives no frame evidence.

Prefer continuous gameplay with a stable camera. Log URL, timestamp range, source fps if known, cuts, slow motion and occlusion. When frames are accessible, mark first visible intent, planted foot, maximum coil, weapon crossing, visible reaction and return to guard. Convert frame deltas by source fps only for constant-rate footage. Otherwise use presentation timestamps. Treat input, hitboxes and cancel rules as unknown unless independently demonstrated. Keep apparent screen speed separate from world travel. Avoid wiki downloads and asset extraction.

Extract one principle and test it in original choreography. For example, test whether a quiet torso before a fast weapon release makes direction easier to read. Design a different stance, path, rhythm and finish for the project rig.

## Design the branches

For each input specify entry state, range, tactical purpose, lead side, contact count, exit stance and permitted next inputs. Sketch tap, queued continuation, no input, dodge, skill and miss paths as relevant. Mark existing rules separately from proposed changes. Compare neighboring attacks by line of action, height, rhythm and ending support foot. A heavy finisher needs a readable change in momentum.

## Block the poses

1. Fix target, camera, facing and contact plane. Work backward from contact. Place the weapon edge and grip, solve the shoulder and pelvis, then check balance against the support foot.
2. Block anticipation, release, contact, overshoot and recovery with stepped keys. Use a contrasting line of action before release. Check the negative space between weapon, head and torso at gameplay scale.
3. For a grounded cut, test push from the support leg, pelvic turn, chest, elbow and wrist in sequence. For a flying sword, direct the eye with a gesture and let the blade travel independently. Keep the hand clear of the returning path.
4. Plot wrist, base and tip positions at 60 Hz. Look for an unintended reversal, a kink from IK pole switching or an early speed peak. Inspect the swept blade segment across contact, including the frame before and after. Tip speed alone cannot prove a hit.
5. Read the inside of each stroke from the same rows with `stroke` in [stroke.mjs](../scripts/stroke.mjs): frames held before the release, frames to the peak, frames from the peak to rest and how the travel is spaced. [ねこまたや](https://x.com/info_nekomataya/status/1362304602415067136) separates a hold between motions from the way travel is divided. [Richmond Lee](https://x.com/Richmond_Lee/status/1389662252005937154) times a 2D attack whose wind-up pose is held longest. [Black Beard Design Studio](https://x.com/BlackBeardDS/status/1933404874299093497) notes that a shortened wind-up is paid for with stronger key poses and a longer follow-through. None gives frame counts for a 3D sword, so use them as questions. Which strokes have no held pose before release? Does the fastest frame sit on the hit frame? Compare against a reference performance on the same rig before proposing a retime, and keep the hit frame and gates. Read the path of the swing with `arc`: how often it bends the other way, the largest step, and the frames where the tip moves more than half the blade length. [Avery Adams](https://x.com/Adams_Animator/status/1783843473465991434) lets a trail carry such frames, so check each one lies inside the trail window, and hand the effects work the distance a straight join between two frames cuts inside the arc (20 to 48 mm on HIYUKI). `arc` also shows whether steps come in pairs: [Robert Morrison](https://x.com/RobertAnim8er/status/1652780167671033856) notes that 60 frames a second is often 30 keyed, and HIYUKI's iai reference is, which leaves its peak frames known to within a frame. On HIYUKI's kit only the two heaviest moves held before release (15 and 10 frames, the others 0 or 1) ([research record](../../../../docs/planning/animation-research.md)). [stroke-study.mjs](../../../../projects/studio-demo/pipelines/hiyuki-combat/stroke-study.mjs) is the worked study.
6. Read how each stroke ends with `settle` from the same file. A count of frames from the peak to "rest" depends on its threshold: one HIYUKI stroke read 3 or 18 frames with the reference point moved. Report four things.
   - **The speed after the peak**, frame by frame, as shares of the peak.
   - **The stop**: how many frames the tip stays slow, how many of them are dead, how far it drifts and runs past, and whether it then turns back or carries on. [Richmond Lee](https://x.com/Richmond_Lee/status/1389663024584151043) describes a fastest frame right before a held extension, slower settle frames, then a held reversal. [He also shows](https://x.com/Richmond_Lee/status/1431687391601778689) a controlled strike that barely overshoots, where [Yudou](https://x.com/Yudou/status/1492213645530521600) has quick moves pass the end and come back. Overshoot is a choice about the character.
   - **Hair and cloth during the stop.** A short stop reads as control when something still moves and as a freeze when everything stops together.
   - **The tip speed at the earliest cut.** [Jason de Heras](https://x.com/jasondeheras/status/1358654467898417152) sets cancels against hit frames and [Takahisa Taura](https://x.com/GameAnim/status/983012396166856704) tunes response with cancel timing and start-up. A longer end costs response only where the game locks the player through it. Read these frames; do not move them.

   On HIYUKI three strokes had a one-frame stop, none had a dead frame, the cape was still at 13 to 91 % of its peak three frames later in eight of nine, and every cut came 4 to 17 frames after the swing ended. [stroke-end.mjs](../../../../projects/studio-demo/pipelines/hiyuki-combat/stroke-end.mjs) is the worked study.
7. Animate through the cancel pose to a satisfying unqueued finish. Preview the earliest legal branch from that pose as well as the complete recovery. Then add gaze, fingers, chain, hair and cloth with separate settling times.

## Worked example for a visual revision

An example clip on a 60 Hz source clock. Verify live markers with the helper. The following staging ideas are proposals for the recorded markers.

| Frame | Recorded meaning | Proposed pose or test |
|---|---|---|
| 0 | Clip start | Match guard and check entry from a run |
| 8 | Swing event | Load the support foot and separate the blade silhouette |
| 21 | Second authored beat | Test a tight coil before release |
| 26 | Hit event | Check crossing at the intended target distance |
| 43 | Swing end and normal chain cancel | Test the handoff to Held_Atk_02 |
| 66 | Duration boundary | Check idle recovery without queued input |

Frame 66 denotes 1.1 seconds from zero. The second beat has no separate gameplay event in golden/motion.ts. For multi-hit moves give each window a row and record its own recovery or continuation. Add root distance, foot locks, camera, effect anchors and sound cues when in scope.
