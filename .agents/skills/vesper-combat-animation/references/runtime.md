# Vesper playback and review

## Establish what actually plays

Read docs/characters.md and docs/animation.md. Trace input through the controller, clip alias, time scaling, root travel, pose evaluation and hit confirmation. Use the current checkout when examples differ.

- **Rin 08G**. Inspect src/golden/motion.ts, motion.json, player.ts, src/skills.ts and src/main.ts. The helper compares duration and all four beat frames. Native takes may serve several roles. Check normal attack, parry and counter aliases before editing a shared take. Skill commitment and normal chain cancellation have different gates. The gameplay phase drives a paused action sampled via mixer.update(0). Advancing a second clock causes drift during hitstop. The grip comes from Held_Ready on J_Bip_R_Hand. Check the in-game grip and scaled approach even if the Studio pose looks correct.
- **Xiao**. Trace src/team.ts and src/stringblade.ts against public/assets/qingxiao/qingxiao-events.json. For visual changes preserve duration, hit windows, cancel and power. The helper compares these plus per-hit hitstopMs, heavy and final flags, using exact values before rounding. Inspect arcs, travel, visibility and sword_ctrl separately. The controller consumes window starts. The end marker alone cannot establish a confirmed hit. Check the independent sword against gestures, transitions into flight and the return to ground. Follow the current restrictions in SESSION-STATE.md.

Times printed in milliseconds are nominal clip time. A hitstop, playback speed change or branch can change elapsed wall time. For input response record press, first changed pose, contact, confirmation and next legal input on the same trace. Compare against the existing buffer and gate in code before adjusting playback.

## Diagnose with controlled comparisons

| Symptom | Isolate | Verify |
|---|---|---|
| Sliding on approach | Add runtime travel to the local foot path. Measure horizontal drift over each planted interval at near and far targets. | Check each heel or toe pivot separately. Fade the correction at both ends. |
| Weak cut | Hide trails, lock camera, inspect pelvis rotation, blade spacing and the target crossing. | Compare normal speed and silhouette before adding shake or hitstop. |
| Pop at cancel | Sample the last outgoing pose and first blended poses at the earliest legal input. | Compare joint angles, wrist velocity and support foot across queued and delayed chains. |
| Phantom impact | Trace event cursor, hit ID, target test and confirmation during a miss or interruption. | A miss keeps the swing and suppresses contact feedback. A held phase must not refire. |
| Late trail | Compare the sampled base and tip with the posed weapon on the same tick. | Update world matrices after posing. Clear trail history on discontinuities. |

For Blender and GLB measurements reuse tools/audit/rigaudit.py, auditdiff.py and popcheck.py as described in docs/animation.md. Preserve source and candidate separately. Reopen the exported GLB and compare contact, cancel and boundary poses. Check quaternion continuity after packing. Packing scripts can overwrite game assets.

For a preview use [offline previs](../../vesper-character-vfx/references/free-previs.md). Match clean and effects takes by camera, time and target. For runtime work exercise hit, miss, repeated input, interruption, held hitstop and a dropped frame. Check multiple frame rates and report target-machine performance separately from headless results. Follow AGENTS.md for silent testing and cleanup. Select tests/golden-eclipse.mjs, tests/combat-assets.mjs or tests/team.mjs according to the changed path. A test that depends on a stale build cannot validate a new revision.
