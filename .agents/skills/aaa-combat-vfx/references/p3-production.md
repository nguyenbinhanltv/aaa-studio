# P3 · Reading evidence

Use at 02 and 09–10, then repeat at 19. Attach findings to the active artifact. Follow [mapping](reference-matching.md) and [spec conventions](effect-spec.md). Each observation carries a source ID, frame or timestamp, camera and confidence. Label observed, computed, inferred and kit-confirmed separately.

| ID | Decision | Action and evidence | Repair or reject |
| --- | --- | --- | --- |
| P3-41 | Reference intake | Record rights, crop, time base, compression, cuts and available views. Show one labelled frame per uninterrupted shot. | If only a thumbnail exists, restrict claims to its visible composition. Request missing motion evidence or propose R3. |
| P3-42 | Frame decomposition | Find change points around onset, release, contact and decay. Scrub adjacent frames and retain presentation timestamps. | Repeated frames may be hit-stop or encoding. Check the clean actor and background clocks before deduplicating. |
| P3-43 | Layer reconstruction | Group connected features by common anchor, direction, lifetime and occlusion. Draw contours on a review copy. | If edge and body disappear together test one mesh with two masks. Mark unresolved overlaps shared. |
| P3-44 | Silhouette | Align clean and effect poses, threshold contrast at several levels, compare bounding span and holes in grayscale. | If a shape exists only at one threshold, inspect the raw edge and bloom-off version before tracing it. |
| P3-45 | Color evidence | Sample core, transition, rim, lit ground and neutral control patches at fixed exposure. Report medians and clipped pixels. | An SDR white plateau cannot recover HDR intensity. Match body hue before retuning peaks. |
| P3-46 | Motion | Track tip, wrist and leading edge in character heights using actual elapsed seconds. Overlay velocity arrows. | Subtract a stable reference for camera translation. For orbit or zoom use tracked camera reprojection or label screen motion only. |
| P3-47 | Depth | Test socket, surface and world-path hypotheses against occlusion order and a second view. | If several fit one view keep alternatives. Orbit a proxy and flag invented back surfaces. |
| P3-48 | Lifecycle | Mark first visible, fastest expansion, maximum area, brightest frame, confirmed contact and disappearance separately. | Map clip frames through adjacent anchors. If accents reorder, reject the mapping instead of averaging offsets. |
| P3-49 | Material inference | Track one ridge relative to both mesh boundary and camera. Test moving UVs versus displaced vertices with fixed lighting. | A fixed contour with sliding ridges favors flow. Remove distortion and camera motion before claiming geometry changes. |
| P3-50 | Review | Present the earliest mismatch with adjacent frames, confidence and one discriminating experiment. | Prioritize contact and occlusion over particle counts. Retest the same window and check the next attack. |

## Exercise and numerical checks

At an apparent height of 200 px, a stable-camera tip moving 30 px over 25 ms travels 6 character heights/s in projection. For unequal intervals estimate acceleration by dividing adjacent velocity differences by the separation of interval midpoints. Avoid differentiating noisy one-pixel jitter. Report motion blur as an interval.

For registered, nonempty binary silhouettes A and B report intersection area divided by union area alongside centroid drift. Empty union is unknown. Check edge gaps visually even at high overlap. Only compare matching camera, crop and pose. Use masks for analysis only. No reference pixels enter a runtime material.
