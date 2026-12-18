# Free offline motion and VFX previews

Use this motion preview route when Dreamina is unavailable, quota is exhausted, or the user prefers a free or offline workflow. Work locally in Blender with built-in tools. No account, uploads, paid add-ons, model downloads, or external generation credits are required. A local preview is a blocking study. Distinguish it from a generated reference and from finished gameplay animation.

## Choose input and output

- **Brief only** — turn the action into a shot brief and beat sheet. If the user asked for planning, stop at these outputs.
- **No character rig yet** — use an original articulated proxy with the intended limb lengths, joint pivots, and a simple silhouette. Parent rigid proxy parts to bones. Add only the loose elements that change the read of the action. This lets combat previews precede detailed modeling.
- **Approved rig or clip available** — work on a copy. For VFX-only studies, preserve the approved action and timing. If the user supplies authorized footage, use it locally as a timing reference and keyframe the poses on the rig.
- **Blender unavailable** — deliver a timed pose sheet with camera notes and clean/VFX columns. Identify the missing renders. Keep the same action ID and timing for a later render.

## Shot brief

> Block [action ID] on [proxy or approved rig] in Blender. Use a locked [side or three-quarter] camera, neutral light, visible floor, and full-body framing. Keep [support foot] planted through [phase range]. Show [key poses] and [direction of travel]. Render the clean action, then enable only [VFX collection] and render the same frame range. Preserve camera, action, root motion, timing, and resolution in both passes.

## Build one action

1. Set the frame rate before keyframing. Choose a 3–5 second review range with lead-in and recovery holds for a short action. Mark the active start and end separately. For loops, show enough repeated cycles to expose a bad seam.
2. Add a ground plane, a scale reference, and a fixed camera. Place the root and foot markers. Block anticipation, weight transfer, the main pose, follow-through, and recovery with stepped keys. Check balance, line of action, and floor contact. Refine spacing and interpolation after the poses read clearly.
3. Add timeline markers and record exact phases in the [event metadata](../../aaa-combat-vfx/references/motion-vfx.md). For a clip starting at frame S and ending at frame E, place the nearest review marker at `S + round(phase * (E - S))`. Keep original phases for runtime. Exclude review padding from the gameplay clip.
4. Put effect guides in a separate collection, for example `PREVIS_FX`. Use animated curves for trails, simple emissive shapes for focal accents, and a few keyed fragments for direction and fade. Track effects to the intended anchors. Keep the clean pass free of effect lighting, shake, and postprocessing.
5. Render the same scene twice with the effect collection excluded and included. Prefer a low-resolution viewport preview or Eevee image sequence. Use separate output folders for each pass. If local video encoding is available, encode both at the scene frame rate. Otherwise deliver matched numbered PNG sequences.
6. Compare the two passes at the same frames. Check support-foot drift, prop continuity, pose readability, and effect timing at normal and slow speed. For a loop, check the transition back to the first frame and avoid displaying a duplicate end pose.

## Worked example · Cast_01

Use a 90-frame review shot at 30 fps, frames 1–90. The one-second action spans frames 31–61. A fixed three-quarter camera shows the full figure. The left foot stays planted during the cast.

| Phase | Frame | Clean motion | Effect guide |
| ---: | ---: | --- | --- |
| 0.00 | 31 | Settle into the stance | No emission |
| 0.20 | 37 | Shift weight left and raise the hand | Gather light at Socket_Hand_R |
| 0.50 | 46 | Reach the release pose | Pulse at Socket_Cast |
| 0.70 | 52 | Let the wrist follow through | Expand a ring and fade fragments |
| 1.00 | 61 | Return to a balanced pose | Clear the effect |

Deliver the editable preview scene, matched clean and VFX takes, and the beat sheet. Record the action ID, camera, frame rate, review range, active range, loop flag, root-motion policy, planted foot, anchors, event phases, and unresolved issues. Keep proxy geometry and effect guides out of the final GLB.
