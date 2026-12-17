---
name: vesper-combat-animation
description: Research, choreograph, implement and review original anime combat movesets for Vesper in Blender and Three.js. Use for bộ chiêu, combo, nhịp đánh, né phản công, aerial attacks, weapon paths, hit timing and cancels. Use vesper-character-vfx alone for modeling, noncombat acting or effects-only work.
---

# Vesper combat animation

Read AGENTS.md, SESSION-STATE.md and the [character skill](../vesper-character-vfx/SKILL.md). Work at the requested scope within its checkpoints 7c, 7d and 8. Respond in Vietnamese. Use repository-relative paths from the project root for commands.

## Select the deliverable

- **Research or design**. Use [reference analysis and choreography](references/choreography.md). Deliver a move graph or one beat sheet, distinguishing observed facts, measured project data and proposed choices. Keep design work separate from implementation.
- **Polish an existing move**. Capture a baseline first. Identify the exact clip, entry, exit, camera and symptom. Preserve gameplay for a visual revision. Change the smallest cause and compare the same frames.
- **Build a move**. Follow the character skill's clip approvals and [acting guidance](../vesper-character-vfx/references/acting.md). For a new set, pilot a representative attack and its transitions before scaling up. A suggested clip count is not a quota.
- **Integrate or diagnose**. Read [runtime and review](references/runtime.md) and the [event and socket rules](../vesper-character-vfx/references/motion-vfx.md). Check the requested branch of play, including interruption. Keep preview assets separate until authorized.

## Read the current combat clocks

Run only the relevant command. Omit the clip name for all attack records. Append a candidate JSON path after a clip name, or use * in quotes for the whole set. Comparison exits 1 on a changed contract, 2 on invalid input.

```sh
node .agents/skills/vesper-combat-animation/scripts/beats.mjs rin Held_Atk_01
node .agents/skills/vesper-combat-animation/scripts/beats.mjs xiao Stringblade_1
node .agents/skills/vesper-combat-animation/scripts/beats.mjs xiao "*" work/qx-out/qingxiao-events.json
```

The helper reads live metadata and checks selected fields only. It cannot verify contact geometry, pose quality, damage code or runtime responsiveness. For other rigs, locate their actual clock and controller first.

## Hand off and retain evidence

Use the [review format](../vesper-character-vfx/references/review.md). Include the tested branch, exact failing frames, missing checks and whether the playable asset changed. For iterative work keep a short record beside the versioned preview in work/ with source revision, clip, hypothesis, before/after measurement, camera, outcome and user decision. Consult previous records for that character before repeating a fix. Promote a finding into shared skill guidance only when maintaining the skill and evidence supports reuse. Keep character approvals distinct from technical findings.
