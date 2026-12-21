# Vesper playback and review

## Establish what actually plays

Read docs/production/characters.md and docs/production/animation.md. Trace input through the controller, clip alias, time scaling, root travel, pose evaluation and hit confirmation. Use the current checkout when examples differ.

- **Xiao**. Trace projects/studio-demo/content/practice/team.ts and projects/studio-demo/content/vfx/stringblade.ts against public/assets/qingxiao-frostblade/qingxiao-frostblade-events.json. For visual changes preserve duration, hit windows, cancel and power. The helper compares these plus per-hit hitstopMs, heavy and final flags, using exact values before rounding. Inspect arcs, travel, visibility and sword_ctrl separately. The controller consumes window starts. The end marker alone cannot establish a confirmed hit. Check the independent sword against gestures, transitions into flight and the return to ground. Follow the current restrictions in docs/overview/current-state.md.

Times printed in milliseconds are nominal clip time. A hitstop, playback speed change or branch can change elapsed wall time. For input response record press, first changed pose, contact, confirmation and next legal input on the same trace. Compare against the existing buffer and gate in code before adjusting playback.

## Diagnose with controlled comparisons

| Symptom | Isolate | Verify |
|---|---|---|
| Sliding on approach | Add runtime travel to the local foot path. Measure horizontal drift over each planted interval at near and far targets. | Check each heel or toe pivot separately. Fade the correction at both ends. |
| Weak cut | Hide trails, lock camera, inspect pelvis rotation, blade spacing and the target crossing. | Compare normal speed and silhouette before adding shake or hitstop. |
| Pop at cancel | Sample the last outgoing pose and first blended poses at the earliest legal input. Record how fast each side moves there and check for [joints close to opposite](continuity.md). | Compare joint angles, wrist velocity and support foot across queued and delayed chains. |
| Phantom impact | Trace event cursor, hit ID, target test and confirmation during a miss or interruption. | A miss keeps the swing and suppresses contact feedback. A held phase must not refire. |
| Late trail | Compare the sampled base and tip with the posed weapon on the same tick. | Update world matrices after posing. Clear trail history on discontinuities. |

For Blender and GLB measurements reuse tools/audit/rigaudit.py, auditdiff.py and popcheck.py as described in docs/production/animation.md. Preserve source and candidate separately. Reopen the exported GLB and compare contact, cancel and boundary poses. Check quaternion continuity after packing. Packing scripts can overwrite game assets.

For a preview use [offline previs](free-previs.md). Match clean and effects takes by camera, time and target. For runtime work exercise hit, miss, repeated input, interruption, held hitstop and a dropped frame. Check multiple frame rates and report target-machine performance separately from headless results. Follow AGENTS.md for silent testing and cleanup. Select tests/team.mjs for Qingxiao's clips or tests/combat-assets.mjs for the effect meshes, according to the changed path. A test that depends on a stale build cannot validate a new revision.
