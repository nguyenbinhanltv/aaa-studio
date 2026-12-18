---
name: vesper-character-vfx
description: Design, build, and review anime action RPG characters and ability VFX for Vesper. Use for Niji 7 concepts, Astra 6.3 turnarounds, editable Blender heads or full figures from drawings and orbit videos, multi-angle likeness and expression checks, Tripo or Meshy base models, refining imported GLBs, VRoid faces, hair, multi-view texture baking, rigs, acting, GLB export, Dreamina or offline motion previews, and Three.js or GLSL effects. Supports prompt-only requests, individual checkpoints, and targeted revisions.
---

# Vesper Character & VFX

## Choose the scope

- Read the latest request, project rules, and relevant handoff. Identify the character, form, concept revision, approved checkpoints, and requested deliverable. Preserve earlier versions when the design changes. Reassess which approvals still apply. Keep paused work paused.
- Design new characters independently of legacy clip names, rigs, geometry budgets, and architecture. Check existing assets and APIs when integration is in scope.
- For prompts, return filled-in prompts and selection criteria. For VFX alone, start from the available motion beats and anchors. For a revision, preserve approved work and retest affected parts.
- Keep editable sources and separate previews per character and version. Wait for final visual approval and authorization to integrate before replacing a playable character. A prompt request does not authorize uploads, paid generation, or credit use.
- Keep skill documentation and generation prompts in English. Communicate with the user in their preferred language unless they request otherwise.

## Choose the model source

- For a new head or full figure from illustrations or turn video, start with [reference intake and multi-angle fitting](references/portrait-fit.md). Use the relevant diagnosis directly on revisions. For clip sampling, a procedural head study, Blender renders, overlays or camera-dependency tests use [portrait tools](references/portrait-tools.md).
- For an existing character file or a request to start with Tripo or Meshy, use [Generated base to Blender master](references/generated-base.md). Start with the supplied file when available. Separate what the mesh controls from what the concept controls. Preserve approved proportions through expression edits, accessory work and texture projection.
- For an original Blender build use [Modeling and export](references/model-export.md). When only a region needs replacement, work on that region and check it on the assembled figure.
- Reuse existing approvals and the project's current division of work. A model handoff can end at a checked, editable rest pose. Leave assigned rig, animation and camera work to its owner.

## Mandatory approval at every step

Read the [16-step workflow and preview requirements](references/workflow.md) and [review rules](references/review.md) before production or resuming. Apply this loop to every in-scope step and separately named review substep, including planning, approvals of design details, and handoff.

1. Identify the current step, version, agreed inputs, deliverable, protected features and acceptance checks. Work only on this step.
2. Produce a candidate, inspect the actual output, diagnose the worst issue, correct it and repeat the same checks. Preserve the best result. Record what changed or why no correction was needed.
3. Deliver the current preview in chat with the self-review, remaining limitations and a specific request for approval. End the turn. Never start, batch, delegate or generate the next step while waiting.
4. Advance one applicable step only after the user explicitly accepts the shown version. Record that decision. On feedback revise, recheck and resubmit the same step. Silence, successful tests and a general request to continue do not approve unseen work.

Use 00–15 for new work. Retain existing project labels and prior approvals using the mapping in the workflow. Use the requested subset for targeted tasks. Keep any user-requested finer checkpoints. Technical subroutines within a step are internal to its self-review.

## Select references by task

- Every step · [Identity locks, preview sheets and regression checks](references/production-tools.md). Check protected inputs and compare aligned views before presenting changes. A clean report still requires user approval.
- 04–14 · [Production tools](references/production-tools.md) for landmark fitting, expression loops, hair guides, body and garment studies, evaluated mesh intersections, directional face shading and screen-size LOD selection. Use the relevant section only within the current approved scope.
- 00–03 · [Concept, turnaround and Dreamina prompts](references/prompts.md), [portrait intake](references/portrait-fit.md), [imported base](references/generated-base.md)
- 04–07, 09–11 and 13 · [Modeling, budgets, shading, rigging and export](references/model-export.md), [portrait tools](references/portrait-tools.md)
- 08 · [Painted-view texture projection](references/texture-projection.md)
- 12 · [Acting, clip sets and secondary motion](references/acting.md)
- 12 and 14 · [Free offline previews](references/free-previs.md), [timing, sockets, effects and playback](references/motion-vfx.md)
- 00–15 · [Approval, measurements and handoff](references/review.md)
