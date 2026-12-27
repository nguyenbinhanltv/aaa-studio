---
name: aaa-combat-animation
description: Create and review Vesper character rigging, skin weights, facial controls, acting, locomotion, cloth and hair dynamics, animation and animated GLB delivery in Blender and Three.js. Use for bộ chiêu, combo, nhịp đánh, né phản công, combat IK/FK, RBF correctives, weapon trajectories, foot planting, Gait Motion Lab, trọng tâm và tiếp đất, cancels, motion warping, inertialization, AI movesets, AnyMove, Runway, Wan2.2, HY-Motion, local video mocap (mocap từ video), MediaPipe, FlowHMR, DeepMotion, Rokoko, fal.ai, dual-view capture, DINOv2 joint readers and motion retargeting.
---

# AAA Combat Animation

## Production contract

For production, revisions and handoff, read the [22-step workflow](references/workflow.md) first. Work on the current requested step and clip only. Inspect the actual result, fix defects, retest and send the selected preview in chat. **Stop and wait for explicit user approval before the next step or clip.** Preserve approved inputs. A technical pass never grants approval. Apply this rule over any shorter examples below.

Use [P0–P2 capabilities 01–30](references/capabilities.md) or [P3 motion sources, AnyMove and Blender 31–40](references/p3-anymove.md) within the current decision. Module numbers are independent of production steps. For skill maintenance, questions and research, deliver the requested material without starting character production.

To turn a private one-camera recording of a person into a rig action on this machine, follow [local video mocap](references/video-mocap.md). For AI movesets, dual-view capture, DINOv2, generated motion or a supplied AnyMove take, choose a [motion source per move](references/motion-sources.md) and follow [P3 tool recipes](references/p3-tools.md). Use local inputs first. **Before every upload or credit-bearing operation, show the exact inputs, destination, quantity, rate, estimate and limits, ask the user and end the turn.** Approval of a preview or a budget does not authorize spending. Require fresh explicit permission for each submission, paid retry, alternative seed, model, training run or rented GPU. No unattended batch generation.

Read AGENTS.md and docs/overview/current-state.md. Use [rig, acting and export review](references/delivery.md) and the latest approved character handoff. Own rigging and all character motion, including noncombat acting. Use [motion prompts](references/motion-prompts.md) for requested previews. Route design or mesh changes to [character modeling](../aaa-character-3d/SKILL.md) and effects to [combat VFX](../aaa-combat-vfx/SKILL.md). Respond in Vietnamese. Run commands from the project root.

## Specialist workflows

- [Gait Motion and locomotion](references/gait.md) for walking, jogging, support phases, rolling contacts, shoe slip, flight and transitions between gaits.
- [Gait Motion Lab](references/gait-lab.md) for the 29-joint reference, whole-body centre, support versus load, ground reaction forces, pressure centres and airborne arcs.
- [Secondary motion and inertia](references/secondary-motion.md) for hair, cloth and accessories. Separate carrier motion from tip motion, check seams, settling and history resets.
- [Cloth collision and hair penetration](references/cloth-collision.md) for clipping. Compare deformed surfaces, attachment regions, sample timing and camera visibility.
- [Transition coverage](references/selection.md) for commands arriving at different stride phases. For fast sword sequences compare [beat timing](references/direction.md) with [camera and contact evidence](references/visual-loop.md).
- [Advanced character rigging](references/advanced-rig.md) for bind-space mismatch, twist, joint collapse and grip changes.
- [Procedural combat](references/procedural.md) for constrained two-joint IK, competing goals and correction order.
- [Anime combat direction](references/direction.md) for attacker and receiver staging, legibility and counterplay.
- [Automatic GLB animation QA](references/audit.md) for sampling a self-contained candidate into a weapon and foot trace with [sample-glb.mjs](scripts/sample-glb.mjs).
- [Visual feedback loop](references/visual-loop.md) for matched renders, diagnostic overlays and regression decisions.

## Choose a technique by symptom

Use only the relevant section. Priorities guide investigation, not mandatory production steps.

- **P0 — weightless attacks, missed contacts, sliding or delayed input**. Use [mechanics and controls](references/mechanics.md) for body mechanics, choreography, pose blocking, IK/FK, blade paths, cancel gates, motion warping and foot plants. Use the [trace analyzer](scripts/trace.mjs) with the documented world samples.
- **P1 — joint collapse, flat expressions, unstable cloth or abrupt transitions**. Use [deformation and continuity](references/continuity.md) for correctives, RBF, facial acting, secondary motion and inertialization.
- **P2 — locomotion coverage or database cost**. Use [motion selection](references/selection.md) to compare authored transitions, motion matching and learned motion matching. Preserve authored attack events.

For external research, cite the studio or paper next to the finding. Separate observed practice from proposed Three.js adaptations. Do not infer a game's solver from its visuals. For an internet-only request use external sources for evidence and skip project inspection beyond required instructions and any requested skill edits.

## Select the deliverable

- **Research or design**. Use [reference analysis and choreography](references/choreography.md). Deliver a move graph or one beat sheet, distinguishing observed facts, measured project data and proposed choices. Keep design work separate from implementation.
- **Polish an existing move**. Capture a baseline first. Identify the exact clip, entry, exit, camera and symptom. Preserve gameplay for a visual revision. Change the smallest cause and compare the same frames.
- **Build a move**. Follow the approved clip list and [acting guidance](references/acting.md). For a new set, pilot a representative attack and its transitions before scaling up. A suggested clip count is not a quota.
- **Integrate or diagnose**. Read [runtime and review](references/runtime.md) and the [event and socket rules](../aaa-combat-vfx/references/motion-vfx.md). Check the requested branch of play, including interruption. Keep preview assets separate until authorized.

## Read the current combat clocks

Pass the character's combat events file (a `clips` object whose entries have `duration`, `cancel`, `power` and `hitboxWindow`). Omit the clip name for all attack records. Append a candidate JSON path after a clip name, or use * in quotes for the whole set. Comparison exits 1 on a changed contract, 2 on invalid input. Since Qingxiao was removed (2026-12-21) no character in the tree has such a file; the stand-in fighter has no clips.

```sh
node .agents/skills/aaa-combat-animation/scripts/beats.mjs <events.json> <clip>
node .agents/skills/aaa-combat-animation/scripts/beats.mjs <events.json> "*" <candidate.json>
```

The helper reads the metadata it is given and checks selected fields only. It cannot verify contact geometry, pose quality, damage code or runtime responsiveness. For other rigs, locate their actual clock and controller first.

## Before a clip is called done

Run the motion check on the character in the Studio and look at every place it lists, for a new clip and for a repair alike. It poses each clip frame by frame and lists hands folded back at the wrist (over 130°) and arms inside the body (over 1 cm): 21 of HIYUKI's 47 own clips had been delivered with a folded wrist before there was such a check.

1. `check_motion` of the MCP server `aaa-studio`, with the item and the clips you touched. For the user it is **Check for faults** (**Animation**, bottom panel, **Motion**). Without the tools use the command in [agents: find faults in motion](../../../docs/studio/agents/motion.md).
2. Look at the picture that comes with the list: its first 8 places. Then `take_picture` of the others, and of each place you repair, at its `worst` frame with the camera at `left_arm` or `right_arm`. Keep the `spot` of the answer: the same frame from there shows what a repair changed. Repair the source of the clip, not a copy or a chain that contains it, and export again.
3. Check again. Report the count before and after with the pictures. A place stays only when the user said that it is meant.

A folded wrist usually comes from an arm that does not follow the weapon: solve the arm again, with the hand still on the hilt; one turn of the wrist moves the blade. The check sees nothing of cloth, hair, blade or feet, so an empty list replaces none of the checks above.

## Hand off and retain evidence

Use the [review format](references/delivery.md). Include the tested branch, exact failing frames, missing checks and whether the playable asset changed. For iterative work keep a short record beside the versioned preview in work/ with source revision, clip, hypothesis, before/after measurement, camera, outcome and user decision. Consult previous records for that character before repeating a fix. Promote a finding into shared skill guidance only when maintaining the skill and evidence supports reuse. Keep character approvals distinct from technical findings.
