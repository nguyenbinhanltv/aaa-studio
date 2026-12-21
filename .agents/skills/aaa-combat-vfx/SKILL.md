---
name: aaa-combat-vfx
description: Research, design, reconstruct and review editable Three.js combat VFX from footage, frame sequences or images. Use for học chuyên sâu VFX, phân tích chiêu, sửa hiệu ứng rối, quy trình làm VFX từng bước, dựng lại hiệu ứng từ video, khớp VFX 1:1, hiệu ứng chiêu thức, vệt kiếm, va chạm, biến hình, tuyệt kỹ, VFX tool selection, VACE, EmberGen, particles, combat shaders, procedural GLSL, Shader Skills, shader băng, screen effects, VFX timing and performance. Exclude standalone rigging, moveset design and general site graphics.
---

# AAA Combat VFX

Respond in Vietnamese. Read AGENTS.md and docs/overview/current-state.md. Preserve approved model and motion handoffs. Follow the [socket and playback rules](references/motion-vfx.md) and [effect review](references/effect-review.md). Use [combat animation](../aaa-combat-animation/SKILL.md) for action timing, rigging or choreography. For internet-only research use external evidence and avoid project analysis.

## Production contract

For production, revisions and handoff of an effect, read the [22-step workflow](references/workflow.md) first. Work on the current requested step and effect only. Inspect the actual result, fix defects, retest and send the selected preview in chat. **Stop and wait for explicit user approval before the next step.** Preserve approved inputs. A script that passes never grants approval. Use the [tool choices and consent rules](references/vfx-sources.md) for each effect. Before every upload, generation, quota use or paid operation, show the inputs, destination, quantity and cost, ask for explicit permission and stop. Never retry automatically. Apply this rule over any shorter examples below.

For skill maintenance, questions and research, deliver the requested material without starting effect production. For isolated maintenance checks use [verification](references/verification.md).

## Start with the player's decision

For a skill-only upgrade, change the requested skill and validate it in isolation. Keep implementation examples in its references. Leave external libraries, previews, gameplay and other agents' work untouched. If a previous request concerned a working effect, carry forward the lesson without resuming that implementation.

State what the player should see first, where it happens and when it stops being true. Identify one competing cue that must remain visible. Choose the kind of work matching the requested deliverable.

- **Produce one effect end to end**. Follow the [standard workflow](#standard-workflow), one approved step at a time.
- **Learn or continue research**. In this research context “Tiếp tục” resumes the [research cycle](#research-cycle). Use [artist studies](references/artist-studies.md) and [direction](references/direction.md). Keep the deliverable within the skill.
- **Match footage or adapt a screen-space study to 3D**. Use [editable reconstruction](references/reconstruction.md) to establish the deliverable, then [reference matching](references/reference-matching.md) for evidence and depth. For a new original target use [generated reference](references/generated-reference.md). A video preview or keyed plate cannot establish a working Three.js effect. Verify the editable implementation with reference media disconnected. Report timing, silhouette and spatial errors separately.
- **Design**. Map the eye path and gameplay states before selecting techniques. Use the [worked example](references/critique.md#worked-example) as a reasoning pattern. Present only the requested stage.
- **Review or revise**. Use [visual diagnosis](references/critique.md) to locate the earliest failed cue. Change one cause, compare at speed and use [verification](references/verification.md) for timing and cost. When you have no frames and cannot capture any, describe hypotheses and tests only. For a change to an effect already in the game follow [revising an existing effect](references/workflow.md#revising-an-existing-effect).
- **Implement**. Confirm renderer, scene units, effect owner, phase, hit authority and anchors. An effects request does not authorize changes to damage, motion, audio defaults, character shading or playable asset replacement.

## Research cycle

1. Inspect only skill guidance for gaps. Select 3–5 connected techniques around one visible failure. Prefer unresolved tests over repeated topics. Search the Internet in English, Chinese, Japanese and Korean, including relevant gameplay or technical videos. Cross-check primary sources.
2. Label creator statements, artist practice, footage observations, hypotheses, original ports and test results. Metadata alone cannot support frame analysis. When frames are available follow [reference matching](references/reference-matching.md).
3. Translate into an original Three.js/WebGL2 exercise with controls, competing choices, failure tests and cost tradeoffs. Validate fragile parts outside the project when feasible. Record the test conditions, artistic unknowns and the next open question.
4. Correct conflicting guidance, link focused references here, validate only the skill and report the changed files, sources, results and limits in Vietnamese. Keep game files, runtime libraries and UI untouched.

## Standard workflow

Use [the matrix](references/workflow.md) for the active decision. A narrow revision uses its single-preview path. Keep the kit authoritative throughout.

- 00–04 approve [brief](assets/brief.template.md), [clean take](scripts/capture.mjs), evidence, identity and tools. Choose R1 new reference, R2 supplied footage or R3 no reference.
- 05–10 approve silhouette and color, [keyframes and clip](references/generated-reference.md) for R1 only, then layers and [timeline](references/effect-spec.md). Validate with [spec-check](scripts/spec-check.mjs).
- 11–18 use [frame authoring](references/frame-authoring.md) for geometry, masks, shader, motion, particles, environment, light and outcomes. Check seek, interruption, target loss and overlap with [event audit](scripts/audit.mjs).
- 19–21 [compare](scripts/compare.mjs), profile and integrate with separate permission per [verification](references/verification.md). Keep game tests silent and close all started tabs and servers.

## Production modules

Read the row matching the immediate decision. IDs are capabilities, distinct from workflow steps and historical Studio exercises. Start with [P0–P2 techniques 01–40 and library index](references/techniques.md) for a specific rendering symptom.

- [P3 · 41–50](references/p3-production.md) for reference evidence, camera uncertainty, shape and timing analysis.
- [P4 · 51–60](references/p4-production.md) for visual identity, color, rhythm and critique.
- [P5 · 61–70](references/p5-production.md) for Three.js geometry, GLSL, simulation and controlled composition.
- [Shader Skills for WebGL2](references/shader-lab.md) for extracting tested GLSL functions, debugging Three.js materials, comparing quality tiers and measuring GPU cost on five isolated HIYUKI effects.
- [P6 · 71–80](references/p6-production.md) for assisted authoring, provider selection, licensing and per-operation consent.
- [P7 · 81–90](references/p7-production.md) for visual comparison, performance, correction and retention. Use [offline diagnostics](references/verification.md) for matched evidence only. The internal rubric never substitutes for user approval.

## Studio and library

Follow the [library boundary](references/archive-policy.md). Every room, the reference effects and the material samples play in the project Studio's "Thư viện VFX" workspace (`docs/studio/guide.md`); the old offline pages are only in git tag `vfx-library-frozen`. Retain the technical library for selective reading. Use the production evidence tools for reviews.
