# Combat animation production · 00–21

## Entry and decision rule

For a complete playable character, start with the approved rest model at 00. For a revision locate the affected step, the approved input and prior decision. For example, inspect an approved sword clip at 14 to repair a blade kink. Preserve its damage, duration and cancels. Avoid replaying unrelated stages. For a design-only assignment deliver the requested graph or beat sheet and stop. Preserve narrower user checkpoints and paused work. No changes to the playable game without separate authorization.

**At every row below, every agreed substep and each individual clip, run this loop.**

1. Identify character, form, source hash, step, clip or branch, revision and accepted constraints. Check the approved reference and previous best. Choose a repeatable test for this decision. Work only inside this decision.
2. Make an editable candidate on a copy. For plans verify the actual table, feasibility and conflicts. For motion render the real candidate and inspect playback, silhouettes and event frames. Record camera, clock, input and target distance. Repeat the unchanged capture to detect nondeterminism.
3. Diagnose the largest remaining defect. Change one cause, repeat matched tests and inspect protected parts, neighboring frames and entry/exit branches. Keep the best version, revert regressions on your own candidate and try a different cause. Continue feasible repairs before presenting. If clean, perform a second check and record why no change was needed. Never invent a fix or treat a numerical pass as visual acceptance. From step 09 on, once the Studio plays the candidate, run the [motion check](../SKILL.md#before-a-clip-is-called-done) and look at every place it lists before you present the clip.
4. Send the actual preview in chat in the user's language. Include the requested evidence below, before/after, weakest frame, correction, retest, open issues and untested conditions. Provide readable images or working video links. For planning show the actual document inline. Label proxies, generated references, Blender renders and runtime captures. When blocked, send partial evidence and specify the missing input. Never present an incomplete check as passed.
5. Mark the exact revision pending. Ask one direct question naming the version and the next decision it would unlock. **End the turn. Do not build, batch, render, queue or delegate any next step or clip.** A request for edits keeps this step open. Revise and resend, then wait again. Accept an unambiguous approval of the shown revision, including a direct yes to its approval question. Silence, a status question, general “tiếp tục”, test results or file existence cannot release the gate.
6. After approval record the decision and reference to the user's reply in the authorized work log or chat. Advance one applicable decision. A changed version needs a fresh review. Preserve unrelated approvals. When resuming, check the log against the actual files and latest user decision. If uncertain, link the last preview and clarify. Never overwrite approved assets.

For new movesets approve the plan first. Take one representative attack through 11–18, one decision at a time. Use approved adjacent poses or labeled placeholders for a missing partner. After pilot acceptance repeat for each approved move, then replace placeholders and review each real transition. Never call a proxy branch complete. For 09 or 12–18, one clip approval never approves the remaining list. For mixed tasks stop at the requested scope. External VFX work belongs to the effects skill.

## Step matrix

For AI-assisted production, use [P3](p3-anymove.md) as separate substeps of the active row. A paid operation has its own permission gate after its input preview. Approval of an action list, prompt, pose, take or previous charge cannot pay for another job. A source change invalidates dependent evidence. Work through one pilot, one take and one gate at a time.

| Step | Work and self-check | Required preview before waiting |
| --- | --- | --- |
| 00 · Model analysis | Inventory meshes, topology, units, axes, rest/bind, weights, controls, existing actions, accessories and ownership. Flag model defects for the design skill. | Original model views, audit, protected inputs, risks and proposed scope. |
| 01 · Rig design | Separate authoring controls and export skeleton. Decide deform chains, face, secondary bones, weapon spaces, socket ownership and budget. Verify reach and naming. | Annotated hierarchy and control plan. |
| 02 · Skeleton | Place joints in matched front and side views. Check pivots, symmetry exceptions, roll, chain lengths and rest transforms. | Front, profile, rear and joint-overlay close-ups with axes. |
| 03 · Skinning | Normalize weights, isolate unrelated limbs, test bends and twist. Inspect shoulders, hips, wrists, knee, hand and garment boundaries. | Weight maps and severe bends before/after. |
| 04 · IK/FK | Define poles, spaces, limits, hand grips and planted feet. Test near extension, crossing poles, FK matching and switching both ways. | Controller overlay and switch playback with endpoint error. |
| 05 · Facial rig | Map lids, gaze, brows, lips and visemes. Check mixed poses and neutral recovery against the approved face. | Expression sheet, transition and neutral comparison for each requested control group. |
| 06 · Secondary setup | Build hair, cloth and ornament chains or simulation. Check pins, collisions, settling, reversal and reset. | Drape and stop tests. Then separately present the complete [range-of-motion gate](delivery.md) for approval before 07. |
| 07 · Motion direction | Define 4–6 acting rules, 2–3 signature gestures, weight, rhythm, gaze and weapon language. Test silhouette against character design. | Direction sheet, key poses and rejected alternatives. |
| 08 · Clip plan | Specify IDs, timing, loop, root mode, beats, entry, exit, contacts, interruptibility and purpose. Resolve missing branches. | Clip table, transition graph and proposed pilot. Obtain list approval before production. |
| 09 · Locomotion | Build each requested idle, start, stride, turn, dodge or stop. Check support foot, travel, blend speed and loop seam. | Single clip in side and gameplay views with foot trace and transitions. |
| 10 · Moveset | Map range, weapon, action identity, costs, options, counterplay and existing gameplay constraints. | Move graph, legal and illegal exits, selected pilot and limits. |
| 11 · Choreography | Plan attacker and receiver. Separate observed beats, authored events and proposed staging. Check anticipation, weight transfer, acceleration, contact, follow-through, recovery and cancel. | Frame and millisecond beat sheet, spacing, hit/miss plan and force direction. |
| 12 · Blocking | Pose guard, load, maximum coil, release, contact, overshoot, cancel and recovery. Check balance and blade readability. | Key-pose strip plus stepped blocking video. |
| 13 · Animation | Refine breakdowns, timing, spacing, arcs, rotation continuity and overlap. Check normal and slow playback at source clock. | Clean clip at 1× and 0.5× with event strip. |
| 14 · Weapon | Check grip changes, base/tip sweeps, release and recall, closest approach and accidental reversal. | Clean take and matched trajectory overlay, contact ±2 frames. |
| 15 · Combo | Test earliest legal input, boundary ±1 tick, buffered chain, no input, dodge, interruption and return. | Per-branch clip and event comparison, including unqueued recovery. |
| 16 · Reaction | Separate contact, confirmed hit, hit-stop and reaction. Test block, miss, counter and recovery at intended spacing. | Paired attacker/receiver takes plus event and socket notes for VFX. |
| 17 · Secondary polish | Layer gaze, fingers, hair, cloth and props over the approved body. Check lag, damping, collision, loop seam and restart. | Primary-only versus layered replay, worst tip jump and settling strip. |
| 18 · Polish | Diagnose pops, sliding, clipping, stiffness, weak silhouettes and camera issues. Bring the [motion check](../SKILL.md#before-a-clip-is-called-done) to no place that is not meant. Protect clocks and earlier approvals. | Matched before/after, slow motion, worst frames and regression decision. Approve the pilot before scaling up. |
| 19 · Animated export | Bake on a copy. Export, reopen and check names, transforms, weights, morphs, sockets, durations and sampled motion. | Blender versus reloaded asset at matched poses, track inventory and measured differences. |
| 20 · Three.js playback | Use isolated playback unless integration was authorized. Test mixer, layers, movement ownership, hit-stop, events, interruption, LOD and performance across frame rates. | Runtime capture, clock and event log, measured conditions and limits. Keep integration authorization separate. |
| 21 · Handoff | Reopen the selected deliverables. Reconcile clip list, versions, approval history, open defects and handoff dependencies. | Source, animated GLB, preview index, event and socket table, test report and outstanding work. Ask for final acceptance and stop. |

## Decision record

Use this compact review card for the current decision, translated into the user's language.

| Field | Required evidence |
| --- | --- |
| Current | Step, character, clip, revision and scope completed |
| Preview | Real links for the current step, source time or frame and camera |
| Self-review | Weakest moment, suspected cause and protected constraints |
| Correction | Actual change, discarded attempts and matched retest result |
| Limits | Outstanding differences, blocked checks and what is still unverified |
| Decision | Pending. Ask whether the user approves this version for the named next step or wants a revision. |

Use one entry per revision. Keep source and candidate hashes, step, clip, camera, affected frames, symptom, attempted fix, before/after measurement, protected checks, preview links, unanswered questions, status and user decision. A pending record remains pending until the matching explicit reply. For visual comparisons use [visual loop](visual-loop.md). For tools and failure cases read [capabilities](capabilities.md).
