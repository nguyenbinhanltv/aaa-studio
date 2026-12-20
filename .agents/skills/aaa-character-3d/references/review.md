# Quality checks and handoff

## Evidence by task

- **Concept** — Present the main design, views, body landmarks, palette, and unresolved inconsistencies. For prompt-only requests, deliver the prompts and selection criteria.
- **3D checkpoint** — Render actual geometry from the front, side, back, and three-quarter angle, plus close-ups of the current work. Compare at the same scale as the concept. Overlay only matching views. Record discrepancies, correct them, and render again with the same camera. Identify the master, LODs, and provisional materials.

## Gates

Apply the [preview and approval loop](workflow.md) at every step and named substep. These three additional checks require the assembled model. Part approvals alone cannot satisfy them.

- **Whole figure, first look · 06.** Assemble face, hair, and body. Render from the concept's own camera beside the concept. Ask directly whether the build matches the intended one, such as slim or broad, and whether the face and hair have the intended quality. Measure widths at shoulders, waist, hips, and knees at matching heights.
- **Whole figure, second look · 07.** Repeat with the real outfit. For a locked body, overlay the current build against the approved base and isolate additions before changing any silhouette.
- **Face lock · 09, final appearance.** Review again with final hair, fringe shadow, and target lighting from the front, three-quarter, profile, and concept camera. Rotate the key light. Preserve any earlier neutral shape lock. Flag any shape change that invalidates an existing downstream asset.

## Feedback and approvals

- Compare three images at one camera: concept, previous version, new version.
- When a proportion is rejected, do not guess in 3D twice. Make or request one 2D target that changes only that region, keep every other pixel identical, and get it approved. Fit the mesh to its traced contour and report the deviation in pixels. A front contour proves nothing about depth, so check the other angles separately.
- For clay reviews, disable outlines and toon normals in memory. Edited normals can hide the nose and flatten gem facets.
- Never overwrite an approved version. Record each approval in the character's authorized `APPROVED.md` with step, revision, preview link, decision, scope, open items and file SHA-256 when applicable. For chat-only work keep the decision in chat. Pending previews must never be recorded as approved. Visual approval does not authorize integration.
- Track the active source per feature when decisions diverge. A request to restore one earlier detail keeps later unrelated corrections. For Xiao this meant the original Meshy hair volume, the added second tail, earlier brow and lash tips and later collar fixes. Mark superseded variants as comparison only.
- State which checks were not run. Good numbers do not replace visual review.

Use the user's explicit approvals for the relevant design revision. The existence of an asset or proxy preview does not imply approval.

## Starting thresholds

These starting points come from an earlier character's texture work and the Xiao texture tests. Use the current brief for acceptance. Record what was measured and compare equivalent cameras and resolutions.

| Measure | Target |
| --- | --- |
| Jaw contour against the approved target | Mean under 1 px at 1024 px |
| Registered plate outline against the model | At least 97% IoU using independent masks. Check internal landmarks separately. |
| Color of the same surface points across views | Median ΔE76 under 1. Inspect P95 and seams. |
| Direct paint coverage after projection | At least 85% in the worst view, excluding fill from the numerator |
| Static export against master | Compare corresponding rest positions only when topology and scale match. Inspect silhouette after any reduction. |

## Brief handoff

- **Version** — Character, form, source concept, and requested scope.
- **Status** — Approved checkpoints, pending review, and paused work.
- **Evidence** — Version-matched source paths, images, static-model turns and test results.
- **Differences** — Corrections, assumptions, remaining limits, and untested items.
- **Next step** — Remaining model work or the current visual decision.

For a full model delivery verify the packed Blender project, VRoid source if used, part IDs, UV layout, texture set, material notes, scale, forward axis, neutral pose, comparison sheets and requested static GLB. Provide only relevant outputs. Leave any subsequent work to its assigned owner.

## Parallel agents

- If parallel work is authorized, restrict it to the current step. Give each agent its own output folder and read-only access to the others.
- Hand over source hashes, approved design details, known defects and a reproducible camera setup.
- When copying another agent's code, record its hash. When shared code is fixed, tell everyone who copied it and name the outputs to rebuild. A copied simulation that missed a later fix once put jumps of up to 562 mm into five clips.
- Ask before each paid or quota-limited generation batch. Make the most important images first.
