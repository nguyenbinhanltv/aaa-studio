# Choose tools for one combat effect

At [step 04](workflow.md) decide two things separately. What evidence will define the look? What will generate the live pixels? Preserve a source the user already picked. Otherwise show up to three viable combinations in Vietnamese, including a no-upload path. Recommend one by the hardest constraint. Record the decision in the [brief](../assets/brief.template.md). For a scoped revision retain the approved route and change only the failing layer.

## Reference options for 01 and 07–08

R1 needs an edited still and a timed clip. A manually painted sequence over the approved clean take counts. R2 uses approved footage. R3 uses the brief and event table, with no target movie. Never invent a reference map for R3.

| Tool | Proposed input and output | Reject or change approach when |
| --- | --- | --- |
| [Krita](https://docs.krita.org/en/reference_manual/dockers/onion_skin.html) · local | Paint on transparent layers over locked poses. Onion-skin the leading edge, then composite at the clean take's frame rate for a manual R1 animatic. | A hold hides the contact or a smear bridges a cancel. Add breakdowns around the event. |
| [Adobe Firefly](https://helpx.adobe.com/africa/firefly/web/work-with-images/edit-images/generative-fill.html) · cloud | Select only the intended effect region on one approved pose. Review a masked fill as a silhouette proposal. | Any changed grip, face or background outside the selection. Compare to the clean still at equal scale. |
| [VACE](https://github.com/ali-vilab/VACE) · local weights if available | Use masked video editing with the clean motion and a moving effect region. Check mask polarity on a still and inspect the graph for remote calls. | Occlusion order flips, a mask leaks onto the blade or temporal drift starts. Narrow the region or paint the affected beats. |
| [Runway Aleph](https://docs.dev.runwayml.com/guides/models/) · cloud | Use video editing with the approved take. Check current model support before supplying any extra images. | A first-frame-only mode discards the approved motion. The animation skill's Gen-4 Turbo client cannot perform this edit. |
| [Luma Modify Video](https://docs.lumalabs.ai/docs/modify-video) · cloud | Clean clip plus an edited first frame if supported. Prefer this when the opening already shows the effect. | A neutral first frame fails to constrain a late impact. Review the intervening poses, including onset. Check hosting requirements separately. |
| Dreamina · account dependent | Use the [available modes](generated-reference.md) only after confirming the actual video and image inputs, duration and quota. | A model only accepts text or a still. Use it for an approved concept only, or choose a different route. |

These are operator recipes. Check actual access, licenses, versions, hardware and export rights. Treat fal.ai as an optional host only after checking the specific model and input contract. Do not infer a video-editing API from the existence of image generation. No automatic service integration is implied.

## Build options for 09–18

Keep generated clips, light extractions and the clean plate outside rendering. For procedural-only work use native geometry, analytic fields and procedural noise. Keep other tools as studies. For separately authorized authored assets, record original source, rights, units, color interpretation, channel layout, memory and fallback in the spec.

| Tool | Best use and handoff | First failure test |
| --- | --- | --- |
| [Three.js ShaderMaterial](https://threejs.org/docs/pages/ShaderMaterial) + GLSL | Default live path. Use blade anchors for [ribbons](swept-ribbons.md), confirmed events for [impacts](impact-direction.md), seeded age for sparks. | Seek directly to contact, rewind and orbit. Shape and phase must survive. Compare bloom off. |
| [Blender Curve to Mesh](https://docs.blender.org/manual/en/5.0/modeling/geometry_nodes/curve/operations/curve_to_mesh.html) | Study a tapered scythe arc or hollow helix with an asymmetric profile. Transfer the spine, roll and width into the procedural sweep. | Check profile flips, end caps and edge-on collapse from behind. |
| [Substance 3D Designer](https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/nodes-reference-for-substance-graphs/node-library/filters/effects/vector-warp) | Design interior warp for an infusion. Rebuild the vector field in [surface flow](surface-flow.md) or use an approved linear data map. | Test a neutral vector and each axis before adding noise. Keep the charge front independent of interior flow. |
| [EmberGen](https://docs.jangafx.com/embergen/pages/getting_started.html) | Study burst expansion and smoke breakup. An authorized original RGBA flipbook can serve distant secondary smoke. | Orbit near the source. Use volumetric geometry for visible parallax. Check alpha fringes and atlas bleeding. |
| [Houdini Labs Flipbook Textures](https://www.sidefx.com/docs/houdini/nodes/out/labs--flipbook_textures-1.0.html) | Study normal and motion-vector passes for relighting or interpolation. Start with a known translating shape. | Verify vector scale, sign, frame interval and occlusion gaps. Drop auxiliary channels if their gain disappears at gameplay scale. |

## Three proposed decisions

- **Fast katana cut, exact grip.** R3 and native ribbon if timing and shape are already specified. For uncertain silhouette propose R1 Krita over the same swing. Compare negative space at the wrist, tip lead and the last visible tail on cancel. A wider glow cannot repair an incorrect socket.
- **Fire impact behind a moving enemy.** Compare manual R1, masked VACE R1 or R2 if an approved clip exists. Build a world-space wedge and confirmed spark burst. Use smoke only after the contact is readable. Compare hit and miss at the same swing frame.
- **Orbiting ultimate.** Prefer a Blender profile study and native shell. A cloud edit may explore color rhythm after approval. Freeze at maximum radius and orbit 90 degrees. If the center looks solid, correct the back surface and opening before adding distortion.

## Decision and consent

Show for each proposal the route, tool per stage, input leaving the machine, expected artifact, estimated units, primary risk and acceptance test. Mark unavailable or unverified choices. A local installation may still call a remote node. Check before passing private inputs.

Before each upload, generation, quota draw, paid export, retry or rental, preview exact files and prompt, name the destination and model, state settings, quantity, duration, unit rate, total, extras and whether a hard cap exists. Use a verified zero only where applicable. Stop if paid terms are unknown. Ask for explicit permission covering the transfer and the exact operation, then end the turn. A route choice, an approved picture or “tiếp tục” cannot authorize spend.

Record the reply, input revision, quote and job ID privately. Never request keys in chat. On timeout reconcile the existing job. Never retry, change provider or upload to a staging host silently. At each step inspect the result, fix locally, retest, show the selected preview and remaining defects, then wait for approval. A new generation to fix a defect needs fresh permission.
