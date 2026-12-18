# P7 · Evidence, quality and improvement

Apply the relevant row to the active step. Use [verification](verification.md) and [effect review](effect-review.md). Run full comparison at 19, performance at 20 and delivery at 21.

| ID | Decision | Evidence | Failure and repair |
| --- | --- | --- | --- |
| P7-81 | Visual comparison | Register clean, target and candidate by camera, pose and clip time. Compare coverage, dominant span and centroid alongside frames. | Mask unrelated background changes for analysis only. Treat overlapping or absent signals as unknown. |
| P7-82 | Timing | Compare birth, area peak and end in frames and milliseconds. Check every confirmed contact separately against the kit. | A constant offset suggests mapping. Variable drift suggests time base or easing. Never move damage to improve a visual score. |
| P7-83 | Spatial QA | Freeze the hero pose. Inspect root, tip, near intersection, backdrop and crossing through the shell. | Detachment at all angles suggests a basis error. View-dependent loss suggests culling, sorting or near clipping. |
| P7-84 | Readability | Ask which target, direction and safe exit are readable during overlapping casts and fast cancels. Show reduced flash. | If the answer changes with post disabled, repair the unlit masses and protect the enemy cue. |
| P7-85 | Camera | Match gameplay and design cameras at release and peak. Add rear, elevated and grazing views. Record FOV, aspect and crop. | Reject silhouette fixes dependent on a single camera unless explicitly designed as screen accents. |
| P7-86 | GPU attribution | Run matched off, core, full and overlap passes. Record cold start separately, warm p95, frame count and device. Use [timer rules](gpu-attribution.md). | Discard disjoint timings. Without GPU evidence report frame time and counters separately. Change resolution or disable one pass to test a bottleneck. |
| P7-87 | Adaptive quality | Degrade peripheral sparks, smoke, expensive distortion and sampling density in that order only if measurements support it. Preview tiers at identical frames. | Keep timing, range and core. Use sustained over-budget windows and separate recovery thresholds. Avoid switching mid-strike. |
| P7-88 | Regression | Pin clip hash, palette, seed, version, camera, device, outcome and timestamps. Estimate repeat noise before comparing revisions. | If conditions differ capture again or mark incomparable. A missing take is never a pass. |
| P7-89 | Correction | Pick the earliest failing cue. State one cause and predicted change. Recheck on the same frames and adjacent beats. | Keep the previous best when improvement hides another cue. Stop for user direction on conflicting requirements or a new paid operation. |
| P7-90 | Retention | Log symptom, conditions, action, before/after evidence, user decision, exceptions and unresolved risk beside the active effect. | Promote reproducible findings to a skill reference only during authorized maintenance. Keep character-specific exceptions scoped. |

## Internal review rubric

Use only where the relevant evidence exists. Score each category from zero to its weight, cite a frame or test, and record unknowns separately. Identity and direction 15, silhouette 10, color 10, motion and force 15, depth 10, material 10, secondary motion 5, synchronization 10, readability 10, performance 5. Report earned points against observed weight. Do not extrapolate incomplete evidence or express similarity as a percentage.

For complete evidence only, below 60 reconsider design, 60–74 repair major issues, 75–84 polish, 85–94 candidate for review, 95–100 candidate for final checks. These are internal triage bands. Unapproved spend, missing rights, incorrect contact, concealed telegraph, unexpected flash, violated budget or missing required verification override the score. Show blockers honestly. No score authorizes advancement.

## Preview record

Give step, effect, revision, route, evidence type, preview itself, exact failing frames, correction and retest, retained defect, checks unavailable and decision requested. Example with synthetic data only: “Bước 14 · r2. Đuôi kiếm từng vượt tay ở khung 18. Đã chỉnh tốc độ trôi và kiểm tra lại khung 16–20. Chưa đo GPU. Bạn duyệt r2 để sang bước 15 chứ?” Attach the actual preview before asking. Stop and wait.
