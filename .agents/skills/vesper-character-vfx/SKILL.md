---
name: vesper-character-vfx
description: Design, build, and review anime action RPG characters and ability VFX for Vesper. Use for Niji 7 concepts, Astra 6.3 turnarounds, Dreamina motion references or free offline Blender previews, VRoid faces, hair, painted-view texture projection, Blender rigs, expression and interaction acting, GLB exports, animation timing, and Three.js or GLSL effects. Also supports prompt-only requests, individual checkpoints, and targeted revisions.
---

# Vesper Character & VFX

## Choose the scope

- Read the latest request, project rules, and relevant handoff. Identify the character, form, concept revision, approved checkpoints, and requested deliverable. Preserve earlier versions when the design changes. Reassess which approvals still apply. Keep paused work paused.
- Design new characters independently of legacy clip names, rigs, geometry budgets, and architecture. Check existing assets and APIs when integration is in scope.
- For prompts, return filled-in prompts and selection criteria. For VFX alone, start from the available motion beats and anchors. For a revision, preserve approved work and retest affected parts.
- Keep editable sources and separate previews per character and version. Wait for final visual approval and authorization to integrate before replacing a playable character. A prompt request does not authorize uploads, paid generation, or credit use.
- Keep skill documentation and generation prompts in English. Communicate with the user in their preferred language unless they request otherwise.

## Checkpoints

Use this one sequence for file names, reports, and approvals. Number revisions of one checkpoint as 2.1, 2.2, or 7a.1. Keep existing file names for work already in progress.

| No. | Work | Question to answer at review |
| --- | --- | --- |
| 0. Brief and concept | Agree on mood, appeal, hair, weapon, and a reference image or clip. Approve the face, full figure, aligned front, side, and back A-poses, and detail sheets. | Does it have the right attitude? |
| 1. Face and expressions | Build face shape, controls, expressions, and visemes. | Are the form and controls usable from every angle? Proportions stay open until 6. |
| 2. Hair and head accessories | Build layered, tapered locks. Review profile and back first. | Do the silhouette and lock separation match? |
| 3. Body | Set real-world scale and proportions. | **Whole figure, first look** |
| 4. Clothing and accessories | Build layers by construction and motion. Write the part list. | **Whole figure, second look** |
| 5. Textures and materials | Build color and material maps without baked light. | Do colors agree between views? |
| 6. Shaders and lighting | Add NPR shading, face shadow, rim, and outlines. | **Face lock** under final hair and light |
| 7a. Rig | Build weights, joint limits, and sockets. | **Range of motion** |
| 7b. Retopology and LODs | Optimize copies that share one skeleton. | Is every listed part present? |
| 7c. Animation and acting | Build locomotion, expressions, interactions, and secondary motion. | Is it in character and free of jumps? |
| 7d. GLB export | Export, reload, and compare with Blender. | Does it look like the approved version? |
| 8. Three.js and VFX | Synchronize states, clips, events, and anchors. Build the five effect layers. Test hits, misses, interruptions, and performance on target hardware. | Has the user separately approved replacing the playable character? |

The four bold gates are defined in [quality checks](references/review.md). Do not pass one on part approvals alone.

Preview combat motion and VFX at any point after checkpoint 0, with a proxy if no rig exists. Produce one clean take and one matching VFX take per action, plus a beat sheet. Use Dreamina when available and requested. Otherwise use the [free Blender fallback](references/free-previs.md). Plan expressions and interactions after 7a, when real poses can be tested.

Open each report with the current checkpoint, what is finished, and what remains.

## Select references by task

- Checkpoint 0 · [Concept, turnaround, and Dreamina prompts](references/prompts.md)
- Motion previews · [Free offline motion and VFX previews](references/free-previs.md)
- Checkpoints 1–4, 6, 7a, 7b, and 7d · [Modeling, budgets, shading, rigging, and export](references/model-export.md)
- Checkpoint 5 · [Painted-view texture projection](references/texture-projection.md)
- Checkpoint 7c · [Acting, clip sets, and secondary motion](references/acting.md)
- Motion previews, 7c, and 8 · [Timing, sockets, effects, and playback](references/motion-vfx.md)
- Every review and handoff · [Gates, feedback, measurements, and handoff](references/review.md)

Respect the user's review checkpoints. If approval is required, finish checking the current checkpoint and stop there. Label references, proxy previews, actual 3D renders, and in-game results accurately. Report only work performed.
