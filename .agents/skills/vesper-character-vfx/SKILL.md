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

## Checkpoints

Use this sequence by default. Keep approved stage names and numbering for ongoing work. Map combined stages to the same checks without repeating work. A locked feature stays locked at later reviews unless the user reopens it.

| No. | Work | Question to answer at review |
| --- | --- | --- |
| 0. Brief and concept | Agree on mood, appeal, hair, weapon, and a reference image or clip. Approve the face, full figure, aligned front, side, and back A-poses, and detail sheets. | Does it have the right attitude? |
| 1. Face and expressions | Preserve or build the neutral face, then add controls, expressions, and visemes. | Does the face return to the approved neutral form from every angle? |
| 2. Hair and head accessories | Audit the existing volume before adding locks. Review profile and back first. | Do the silhouette and lock separation match? |
| 3. Body | Set real-world scale and proportions. | **Whole figure, first look** |
| 4. Clothing and accessories | Build layers by construction and motion. Write the part list. | **Whole figure, second look** |
| 5. Textures and materials | Build color and material maps without baked light. | Do colors agree between views? |
| 6. Shaders and lighting | Test the approved materials, hair shadow, rim and outlines under target lighting. | **Face lock** under final hair and light |
| 7a. Rig | Build weights, joint limits, and sockets. | **Range of motion** |
| 7b. Retopology and LODs | Optimize copies that share one skeleton. | Is every listed part present? |
| 7c. Animation and acting | Build locomotion, expressions, interactions, and secondary motion. | Is it in character and free of jumps? |
| 7d. GLB export | Export, reload, and compare with Blender. | Does it look like the approved version? |
| 8. Three.js and VFX | Synchronize states, clips, events, and anchors. Build the five effect layers. Test hits, misses, interruptions, and performance on target hardware. | Has the user separately approved replacing the playable character? |

The four bold gates are defined in [quality checks](references/review.md). Do not pass one on part approvals alone.

At 1, 2 and face lock, check both sides and an angle withheld from fitting. Keep the best editable candidate and compare the weakest view again after each change. Recheck affected views after skinning and export. Separate visual acceptance from technical results.

For requested motion or VFX previews, use the available clip and renderer when possible. Produce one clean take and one matching VFX take per action, plus a beat sheet. If motion is missing, use Dreamina when available and requested or the [free Blender fallback](references/free-previs.md). Test facial controls early and check full-body acting after 7a.

Open each report with the current checkpoint, what is finished, and what remains.

## Select references by task

- Checkpoint 0 · [Concept, turnaround, and Dreamina prompts](references/prompts.md)
- Motion previews · [Free offline motion and VFX previews](references/free-previs.md)
- Checkpoints 1–4, 6, 7a, 7b, and 7d · [Modeling, budgets, shading, rigging, and export](references/model-export.md)
- Checkpoint 5 or a combined paint stage such as Xiao 4c–4e · [Painted-view texture projection](references/texture-projection.md)
- Checkpoint 7c · [Acting, clip sets, and secondary motion](references/acting.md)
- Motion previews, 7c, and 8 · [Timing, sockets, effects, and playback](references/motion-vfx.md)
- Every review and handoff · [Gates, feedback, measurements, and handoff](references/review.md)

Respect the user's review checkpoints. If approval is required, finish checking the current checkpoint and stop there. Label references, proxy previews, actual 3D renders, and in-game results accurately. Report only work performed.
