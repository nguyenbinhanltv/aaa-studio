# Character production and user review

## Routing and version control

Start at 00 for a full new build. For corrections resume at the affected step using approved inputs. For prompt-only work present the requested text and selection criteria, then stop. Respect a head-only or rest-pose-only deliverable. Skip optional LODs or static GLB when outside scope. End at model handoff.

The legacy column maps earlier project labels. In the former 16-step plan retain steps 00–09. Old 11, 13 (static only) and 15 correspond to 10, 11 and 12 here. Old 10, 12 and animated 13 belong to the animation skill. Old 14 belongs to the effects skill. Match work by name and source revision before interpreting a number. Preserve custom labels, accepted features and prior decisions. Never restart completed work solely due to renumbering.

## Loop for each decision

Use the [production tools](production-tools.md) for reproducible comparisons when inputs are available. Preserve the approved source for each feature. For visual variants compare the reference, best and candidate at the same cameras, including a held-out angle. Investigate protected-input changes and regressions before sending a decision preview. If comparable plates or tools are missing, perform the manual review and state which measurements are unavailable.

1. **Plan.** Read the current handoff and approval record. Identify the strongest reference per feature. State the test, the locked parts and what will be shown. Use fresh candidate paths without changing approved sources.
2. **Produce and inspect.** Check the actual deliverable against the brief. Open the images, inspect the rendered model or inspect the camera orbit. For documents test completeness, feasibility and contradictions. Match pose, camera, lighting, crop and scale for comparisons. Include the weakest region and a control view.
3. **Correct and verify.** Prioritize identity, silhouette, materials and user complaints. Test one plausible cause, render or regenerate the affected evidence, compare against the best version and revert regressions. Retest protected regions. Repeat while a concrete improvement is feasible within scope. If the first result passes, perform a second independent check and record that no correction was needed. Never invent fixes.
4. **Present and stop.** Send the best version with evidence in the same chat turn. Use the format below. Mark it awaiting review. Do not prepare the next deliverable, spend credits or queue work for later steps. If blocked, show only actual partial evidence, mark the missing checks and ask for the specific input needed. A blocker or a plateau cannot count as a pass.
5. **Resolve the reply.** Accept an unambiguous approval of the current preview, including “OK” when it directly answers one approval question. A question, silence, “tiếp tục” alone, partial praise or a request for edits leaves the current version pending. Clarify ambiguous replies. For edits, keep accepted parts, revise just the requested scope, repeat the checks and present a new version. On approval record the decision in the authorized work log per [review](review.md), then move to the next requested step only. If the job ends here, close the handoff. Respect explicit pauses.

On resume, reconstruct the last approved version and the pending request from chat and the work log. If a preview was already sent and is still pending, point to it and ask for that decision. Never infer approval from a filename or the latest modification date. If a locked feature would have to change, explain the dependency and get permission to reopen it. Repeat affected downstream reviews on changed outputs. Keep unrelated approvals.

## Step matrix

Every applicable row and lettered substep requires its own preview and explicit approval. Preserve finer user-defined splits. The assembled checks in [review](review.md) apply at 06, 07 and 09. Keep technical checks inside the current step.

| Step | Legacy | Work and self-review | Preview to send |
| --- | --- | --- | --- |
| 00 · Brief | 0 | Identify character, version, design intent, available art, clips or models, protected features, scope, ownership, output format and constraints. Resolve contradictory inputs. | Brief, reference index, unknowns and proposed in-scope steps. |
| 01 · Concept | 0 | 01a face → 01b whole figure. Establish attitude, palette, silhouette, hair and weapon. Specify the authoritative face and figure references. Carry the same identity through all sheets. | Current design beside its reference. Show each separately. |
| 02 · Reference views | 0 | 02a aligned front, side and back A-poses → 02b head angle and footage assessment → 02c detailed design sheets. Follow [intake](portrait-fit.md). Identify anatomical side, expression, occlusion, inferred areas, unreliable frames and a withheld view. Use stills when chosen. | Aligned sheet, then angle sheet with source frames or timestamps when available and a gap list. Never imply unseen views were observed. At 02c present each applicable sheet separately for hair, clothing, expression, accessories and weapon. |
| 03 · Model source | 0 / intake | Inspect supplied GLB, FBX or Blender files first. Compare local Blender, parametric head, VRoid, Tripo or Meshy routes as applicable. Audit topology, scale, orientation, UVs, textures, materials, bones, weights, morphs and clips. | Source inventory, baseline renders if a mesh exists, and keep/repair/rebuild decisions. Obtain job and upload authorization separately. Review any newly generated base before sculpting. |
| 04 · Face | 1 | 04a skull, jaw, ears and neck → 04b eyes, lids, lashes and brows → 04c nose → 04d lips → 04e assembled neutral face. Fit sections from front and profile and check oblique views. Protect approved features. | Show clay and shaded crops plus the assembled head at each substep. At 04e include a camera orbit and a held-out angle. Check static geometry with [portrait tools](portrait-tools.md) and each feature with [the checklist](face-details.md). |
| 05 · Hair | 2 | 05a scalp, part and mass → 05b major locks by group → 05c smaller locks, flyaways and ornaments. In 05b approve each applicable group separately, such as fringe, sides, nape, back and tails. Protect the face. Check root contact, gaps, taper and shoulder clearance. | Profile, rear and black silhouette first, then close-up and assembled views. Show a full turn at completion and verify the withheld angle. |
| 06 · Body | 3 | Match height, head ratio, shoulders, waist, hips, elbows, wrists, hands, knees, ankles and foot plane. Check A-pose against aligned art. | First whole-figure review with head, hair and body assembled. Include concept camera, front, side, rear, proportions and silhouette. |
| 07 · Outfit | 4 | Inventory garments, armor, ornaments and weapon. Check construction, inner faces, seams, cuffs, thickness, movement clearance and attachment. Preserve the approved body. | Second whole-figure review in full outfit with part list, detail crops and intersections checked from both sides. |
| 08 · Texture | 5 | For projection use [48-camera capture](texture-projection.md), register masks, isolate materials, bake to UV and repair seams or coverage gaps. Check direct coverage, color error, residual lighting and protected eye details. | UV and material sheets, before/after, worst view and repaired seam crops. Separate projected areas from fill. Capture cameras do not authorize image generation. |
| 09 · Shading | 6 | Test skin, iris, fringe shadow, hair ramp, rim, outlines, fabric, metal and emission under rotating light at close and play distances. Check neutral identity with finished hair in the held-out view. | Face-lock comparison, final-material turn and lighting variations. Identify the actual renderer. |
| 10 · Topology and LOD | 7b | Preserve the editable master. Check loops, part IDs, UV continuity, shading normals and silhouette on copies. Reduce detail only where the design survives. | Topology views, part inventory, per-level triangle counts and matched clay shots from eight angles for requested LODs. |
| 11 · Static export | 7d | If requested, export a separate rest-pose GLB. Reopen and compare units, orientation, geometry, materials, texture references and floor contact. | Same-camera Blender and reloaded GLB images, discrepancies and export inventory. |
| 12 · Model handoff | handoff | Reopen the best editable version, check dependencies, approvals and hashes. Inspect the weakest view again. | Present the final turn, comparison, editable master, part and material list, texture paths, optional GLB and outstanding limits. Ask for final visual acceptance and stop. |

## Preview message

Use the user's language. Include a readable inline preview or an accessible link to the actual deliverable. For planning and text work, show the document, table or complete prompt directly. A path to an unopened file or a promise to render later is insufficient. For 3D work include authentic renders from the selected revision. Label concepts, proxies, clay, Blender renders and in-engine captures accurately.

- **Current step and revision** — character, form, step, version, finished work and what remains.
- **Preview** — reference, best prior result when available, candidate, weakest angle and relevant close-up or turntable.
- **Self-review** — what passed, the worst defect, action taken, evidence after retest and protected features checked.
- **Limits** — unresolved differences, inferred areas and any checks not performed. Separate numeric tests from aesthetic judgment.
- **Decision** — ask one direct question naming the current step and revision. Explain what approval unlocks. End the turn.

Example decision for a face revision, translated into the user's language at delivery: “Do you approve the eyelids and gaze in 04b v03 so I can begin the nose in 04c, or should I revise this version?”
