---
name: aaa-combat-vfx
description: Research, design, build and review original anime ability VFX for Vesper in Three.js. Use for học chuyên sâu VFX, phân tích chiêu, sửa hiệu ứng rối, quy trình làm VFX từng bước, keyframe và video tham khảo, dựng lại real-time, hiệu ứng chiêu thức, vệt kiếm, va chạm, biến hình, tuyệt kỹ, VFX tool selection, VACE, EmberGen, particles, combat shaders, screen effects, VFX timing and performance. Exclude standalone rigging, moveset design and general site graphics.
---

# AAA Combat VFX

Respond in Vietnamese. Read AGENTS.md and SESSION-STATE.md. Preserve approved model and motion handoffs. Follow the [socket and playback rules](references/motion-vfx.md) and [effect review](references/effect-review.md). Use [combat animation](../aaa-combat-animation/SKILL.md) for action timing, rigging or choreography. For internet-only research use external evidence and avoid project analysis.

## Production contract

For production, revisions and handoff of an effect, read the [13-step workflow](references/workflow.md) first. Work on the current requested step and effect only. Inspect the actual result, fix defects, retest and send the selected preview in chat. **Stop and wait for explicit user approval before the next step.** Preserve approved inputs. A script that passes never grants approval. Use the [tool choices and consent rules](references/vfx-sources.md) for each effect. Before every upload, generation, quota use or paid operation, show the inputs, destination, quantity and cost, ask for explicit permission and stop. Never retry automatically. Apply this rule over any shorter examples below.

For skill maintenance, questions and research, deliver the requested material without starting effect production.

## Start with the player's decision

For a skill-only upgrade, change the requested skill and validate it in isolation. Keep implementation examples in its references. Leave external libraries, previews, gameplay and other agents' work untouched. If a previous request concerned a working effect, carry forward the lesson without resuming that implementation.

State what the player should see first, where it happens and when it stops being true. Identify one competing cue that must remain visible. Choose the kind of work matching the requested deliverable.

- **Produce one effect end to end**. Follow the [standard workflow](#standard-workflow), one approved step at a time.
- **Learn or continue research**. In this research context “Tiếp tục” resumes the [research cycle](#research-cycle). Use [artist studies](references/artist-studies.md) and [direction](references/direction.md). Keep the deliverable within the skill.
- **Match footage or adapt a screen-space study to 3D**. Use [reference matching](references/reference-matching.md). When the target must be original, make it from the clean take with [generated reference](references/generated-reference.md). Distinguish visible motion, inferred depth and confirmed gameplay. For procedural-only requests keep source imagery out of the render path. Report timing, silhouette and spatial errors separately.
- **Design**. Map the eye path and gameplay states before selecting techniques. Use the [worked example](references/critique.md#worked-example) as a reasoning pattern. Present only the requested stage.
- **Review or revise**. Use [visual diagnosis](references/critique.md) to locate the earliest failed cue. Change one cause, compare at speed and use [verification](references/verification.md) for timing and cost. When you have no frames and cannot capture any, describe hypotheses and tests only. For a change to an effect already in the game follow [revising an existing effect](references/workflow.md#revising-an-existing-effect).
- **Implement**. Confirm renderer, scene units, effect owner, phase, hit authority and anchors. An effects request does not authorize changes to damage, motion, audio defaults, character shading or playable asset replacement.

## Research cycle

1. Inspect only skill guidance for gaps. Select 3–5 connected techniques around one visible failure. Prefer unresolved tests over repeated topics. Search the Internet in English, Chinese, Japanese and Korean, including relevant gameplay or technical videos. Cross-check primary sources.
2. Label creator statements, artist practice, footage observations, hypotheses, original ports and test results. Metadata alone cannot support frame analysis. When frames are available follow [reference matching](references/reference-matching.md).
3. Translate into an original Three.js/WebGL2 exercise with controls, competing choices, failure tests and cost tradeoffs. Validate fragile parts outside the project when feasible. Record the test conditions, artistic unknowns and the next open question.
4. Correct conflicting guidance, link focused references here, validate only the skill and report the changed files, sources, results and limits in Vietnamese. Keep game files, runtime libraries and UI untouched.

## Standard workflow

Steps 00–12: brief, clean take, keyframes, reference clip, breakdown, blockout, material motion, particles, light and post, outcomes, compare, performance, integration. Choose the reference route in the brief: R1 generated reference, R2 supplied footage, R3 no reference. A change to an effect already in the game is a revision with one preview and one approval. The [workflow](references/workflow.md) lists each step's files and required preview.

- 00–03 settle the target cheaply. Fill the [brief](assets/brief.template.md), take the clean and effect passes with [capture](scripts/capture.mjs), paint the effect over its key poses and join the approved keyframes into a clip, per [generated reference](references/generated-reference.md). Generated frames never enter the game.
- 04 writes the [effect spec](references/effect-spec.md). [spec-check](scripts/spec-check.mjs) and [measure](scripts/measure.mjs) supply the checks and numbers.
- 05–09 build the effect as a function of the clip frame per [frame authoring](references/frame-authoring.md). [seek-check](scripts/seek-check.mjs) must pass, or the character's own VFX test when the effect uses the character's toolbox.
- 10–12 [compare](scripts/compare.mjs) with the target, measure cost and integrate per [verification](references/verification.md). Contact frames always come from the move's kit.

Within the steps:

1. At 00 and 04 mark anticipation, motion, confirmed impact, secondary detail and dissipation against the approved action. For each selected layer specify owner, trigger, clock, space, end condition and reduced-cost equivalent. Distinguish misses, blocks and cancels.
2. At 05 block an unlit silhouette at gameplay distance and confirm boundaries. Add material motion at 06, then particles at 07, then optional post effects at 08. Never hide weak targeting with a flash.
3. For an actual preview deliver a matched clean and VFX take plus a beat sheet. For timing traces run the [audit](scripts/audit.mjs) using the [sample format](assets/trace.json). For a plan only, describe the tests without claiming a render.
4. At 09 and 11 test interruptions, repeated casts, target loss, frame skips, crowded scenes and restoration. Report actual device, clocks, effect cost and untested conditions. Keep game tests silent and clean up opened tabs and servers.

## Look up techniques as needed

- If the silhouette changes with draw order, compare [crossing layers](references/crossing-layers.md) and [guarded refraction](references/refraction-guard.md). Disable temporal history first.
- For animated textures, check [tile isolation](references/atlas-isolation.md) before [motion interpolation](references/flipbook-warp.md). Add [six-way smoke lighting](references/six-way-smoke.md) only for directional response.
- For angular glyphs, forks, uneven ground or spinning shards, use [seal distances](references/seal-distance.md), [branch timing](references/branch-timing.md), [ground breaks](references/ground-breaks.md) or [rigid fracture](references/rigid-fragments.md).
- For unexplained frame spikes use [GPU cost attribution](references/gpu-attribution.md). Identify the limiting pass before lowering quality.

For flickering diagonal highlights, camera zoom or ghost trails, use [motion filtering](references/motion-filtering.md). Isolate spatial coverage, motion during exposure and stale history before choosing a filter.

For twisting energy ribbons, uneven spline spacing, closed-loop seams or disappearing thin highlights, use [swept ribbon geometry](references/swept-ribbons.md). Preserve authored weapon roll when two blade anchors already define the width.

For particles on animated skin, crystal breakage, uneven emission or recall toward moving targets, use [surface attachment and release](references/particle-release.md). Identify when ownership changes from the animated surface to independent world motion. Test a direction reversal and a paused release before adding particle count.

For moving weapon infusions, flow maps, cylindrical seams or looping energy, use [surface flow](references/surface-flow.md). Separate the single readable charge front from repeating interior pigment. Check the attachment, motion direction and UV seam independently.

For 3D vortices, hollow shields, effects that flatten during orbit or mist intersecting scenery, use [shape, parallax and soft contact](references/volume-contact.md). Choose geometry by the closest permitted camera view. Freeze the effect and orbit before changing shader detail. Keep gameplay boundaries independent of decorative depth fading.

For washed-out colors, lost silhouettes, emissive shaders or bloom, use [color and bloom](references/color-bloom.md). Compare a fixed pose over dark and light backgrounds with bloom disabled first. Check the colored body, perimeter and spill onto protected features separately.

For weight at contact, hit stop, parries, surface response or chained damage, use [impact direction](references/impact-direction.md). Separate the receiving surface, confirmed outcome and clock for each layer. Compare the same swing across outcomes before adjusting brightness.

For sword trails, combo overlap or strokes that feel weightless, start with [strike flow](references/strike-flow.md). Check the weapon path, pigment flow and decay separately. Compare the fastest follow-up before judging a single swing. Keep the active danger cue visible when retiring decorative layers.

The priorities describe study order. Use the cheapest option that preserves the intended cue. The list is not a layer count.

- [P0 · 01–15](references/foundation.md) — stylized materials, UV motion and distortion, dissolve, Fresnel, gradients, noise, slash geometry, ribbon, flipbook, particles, events, impact, timing and hierarchy.
- [P1 · 16–30](references/advanced.md) — GPU particles, curl, fields, SDF, refraction, distortion, depth, soft particles, decals, bloom, radial blur, ghosts, lightning, waves and camera.
- [P2 · 31–40](references/cinematic.md) — shafts, fog, raymarching, domains, fracture, disintegration, history, fluid simulation, grading and compositing.

- [Library](references/library.md), [six combat families](references/arts.md), [Eclipse](references/eclipse.md), [00GameDevs atlas](references/atlas.md). Check each export's license and manifest before reuse.
- [Shader and object studies](references/material-studies.md) for 00GameDevs materials, isolated shader comparisons, native Three.js equivalents, weapon pivots, creature events and environment props. Use the standalone lab before adapting a technique to the game.
- [Brush](references/brush.md) for arcs and impacts, [Tempest](references/tempest.md) for lightning and telegraphs, [Bloom](references/bloom.md) for deformation and auras, [Moon](references/moon.md) for VAT, ghosts and ribbons.
- [Wyrm](references/wyrm.md) for drawing, summons and compositing, [Trinity](references/trinity.md) for painted masks and variants, [Koi](references/koi.md) for flow, contact and pooling.

## Optional testing

Use [Studio](references/studio.md) only for requested tool work or a relevant isolated test. Export edits before switching rooms. Keep [lab](assets/library/lab.mjs) and [QA](assets/library/qa.mjs) dependencies outside gameplay. Verify VAT layout and skinned anchors on real assets before claiming compatibility. Keep screen accents opt-in. The host controls terrain, contact and camera. Report synthetic results separately from gameplay, GPU timing and visual approval.
