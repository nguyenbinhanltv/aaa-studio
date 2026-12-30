# Building identity through a turn

For steps 00–05 and 09. Apply the [approval loop](workflow.md) before advancing. Apply only the affected checks to edits. Keep existing locks, including asymmetric details. The [Blender helpers](portrait-tools.md) are optional. This workflow adapts [Anime Character Studio](https://github.com/ycwdjb599-hub/anime-character-studio/tree/3aa91990d03097249467a0c4fd301e08d36badee/skills/anime-character-studio) to Vesper's approval gates.

## Choose evidence before modeling

1. Open the actual art and clip. Identify the approved face, expression, hairstyle, costume version and camera. Treat multiple studies on a sheet as one identity unless specified. A distant body view can establish hair volume while hiding the eyelid shape. If no usable source exists for a likeness request, ask for one clear image or a file path. For original design follow [concept approval](prompts.md).
2. Record each useful view as `file/frame | timestamp | anatomical side | yaw range | elevation | confidence | visible anchors | exclusions | fit or holdout`. Distinguish observed, generated and inferred details. Never silently mirror pins, fringe, ear exposure or scars. Identify the strongest gap and explain the consequence in the user's language.
3. For a new likeness with stills and unresolved reference choice, offer A existing orbit, B user-generated orbit, C stills with inferred surfaces. Provide the prompt below alongside the options. Respect an existing choice, including a direct request to work from stills. If the choice affects the requested build, settle it before committing the shape. Skip this menu for ongoing revisions, prompt-only work or usable footage. Extra generated views require authorization.
4. For a missing sheet, request equal-scale drawings of the same head at front, 30°, 45°, 60°, profile and rear oblique, replacing redundant angles with missing views. Align pupils, crown, chin and hairline. Check ornament counts before using the result. For a body add neutral front, side and back when needed.

Set 8–10 seconds in the video tool. Substitute the actual source in the first sentence. Supply the prompt alone when that is the request.

> Interpret the supplied head studies as different views of a single subject. Frame one entire head with clear space above the hair and below the jaw. Preserve facial proportions, drawing technique, colors, ornament placement and hair masses. Freeze expression, open eyes, gaze and every strand. Move only the camera in one level clockwise revolution at uniform speed. Begin face-on, pass the left profile, reveal the back, continue past the right profile and meet the opening view. Keep focal length, camera height, radius and crop fixed. Avoid cuts, tiled views, duplicate faces, blinks, pauses and changes of direction.

Inspect decoded frames for false backs, repeated views, changing facial proportions, scale drift, blinking, zoom and ornament swaps. Split reversals. Retain valid intervals and flag contaminated features individually. Estimate yaw from ear visibility, far eye occlusion and nose overlap. Time alone cannot establish angle. A level orbit leaves crown and underside uncertain. Resolve contradictions in favor of approved art unless the user chooses a revision.

## Fit the neutral head

Match projection, aspect, focal length or ortho scale, pose, crop, expression and lighting first. For perspective, solve distance and lens together using several anchors. Compare both clay and finish. Set aside one diagonal or adjacent frame for independent inspection. If all angles are needed, disclose that there is no independent comparison.

- Front fixes widths, feature heights and expression. Side fixes brow, nose, lips, chin, neck and rear cranium depth. Draw horizontal sections at brow, eyelids, cheekbone, mouth and jaw. For each section constrain midline, widest point, temple and occiput. Adjust the arc between these controls in oblique views. Fade changes across heights and restrict depth so the rear skull stays intact.
- Example for a custom mesh. Interpolate from the front point to the temple using a cubic Bézier with a horizontal tangent at the center and a depth tangent at the temple. Vary handle lengths per height to change the diagonal without moving either endpoint. Preserve the profile with a narrow relief for nose and lips. Check normals and triangle folds at the transition. For locked meshes use a local cage on a copy and propagate the same mapping to every associated shape key.
- For large hair volumes, constrain roots, hairline, part and tie first. Adjust a shared smooth displacement field with lower weights on unreliable outlines. Clamp offsets, halve the strength if knots flatten, and inspect the rear. Transport accessory mounts with the surface while keeping rigid ornaments rigid. Check helix, ear bowl, rear thickness, strands behind ears and contacts from both sides.

## Diagnose the first failing frame

| Symptom | Controlled test and correction |
| --- | --- |
| Far eye meets cheek edge at 45° | Compare 35°, 45°, 55° and opposite side. Inspect the distance from outer canthus to silhouette. Adjust temple wrap behind the corner before moving the eye or widening the cheek. |
| Blank stare or sliding iris | Compare lid overlap, iris center, visible sclera and eyelash contact on the neutral face. Match the approved gaze from both sides. Protect supplied eye pivots. |
| Dark groove beside mouth | If visible in clay, inspect overlapping faces, normals and relief width. Otherwise isolate edge strokes, occlusion and specular masks one at a time. Check cheek, nostril, lower lip and chin in profile. |
| Style changes on rotation | Check shadow under fringe, ear and chin separately. Anchor blush, warm sclera, iris gradient and hair sheen to the intended surfaces. Restrict chin shadow to its receiver. Check line width at play distance and close up. |
| Only the moving camera causes deformation | Lock frame and expression. Run the static mesh check. Isolate constraints, drivers and adaptive modifiers. Repeat with a moving head and fixed camera to expose neck or binding faults. |

For a bad diagonal, adjust the static temple and cheek sections on a candidate. Repeat the same angle with an unchanging head and fixed lighting. Flag any dependence on camera-driven deformation for separate review. Avoid view-specific face swaps.

For single features (eyeball, lid, lash, brow, mouth, lines of the fringe) go on with [the face, feature by feature](face-details.md).

## Choose a candidate and hand off

- Capture front, bilateral 30/45/60/90°, back, gentle high/low and source-specific angles. Compare reference, current best and candidate at identical framing. Front protects expression, diagonals protect gaze and cheek transition, profiles protect silhouette. Inspect at actual display size and magnified. No average compensates for a broken view.
- Record one row per real edit in the working notes. Use `best file | protected area | worst angle and first bad frame | hypothesis | change | before/after paths | keep/revert | next test`. Reject regressions at front, adjacent, opposite or held-out angles. Try a different cause when a correction fails. Continue while a feasible improvement remains within the checkpoint. Resume from the best saved file.
- For a full build, transfer head scale to aligned shoulder, wrist, pelvis, knee, ankle and floor landmarks. Keep volume beneath garments, articulated finger forms and independent rigid accessories. Inspect cuffs, collar, hem and embroidery at rest. Apply [model and export checks](model-export.md) and [review gates](review.md).
- Reopen the selected model. Inspect a constant-speed camera turn through the loop seam. State when only stills were inspected. Report the weakest pair, inferred views, visual gaps and unresolved dependencies. Preserve the best candidate and leave aesthetic approval to the user.
