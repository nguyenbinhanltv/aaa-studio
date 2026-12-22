# VFX brief · [character] · [move]

Step 00 of the [workflow](../references/workflow.md). Write it in the user's language. One page.

- **Effect id / clip / revision:** include the move's name in the game and its input
- **Existing effect:** none, or where it lives in the game and whether this brief revises or rebuilds it
- **Route:** R1 generated or hand-painted reference · R2 supplied footage · R3 no reference
- **Scope:** what this assignment changes, and what it must not change (damage, motion, audio mix, shading, other effects)

For reference work, specify the output (review video, compositing layers, editable screen effect or spatial Three.js effect), what “1:1” covers, the adjustable parameters and one test that distinguishes the requested output from a playback mockup. See [reconstruction](../references/reconstruction.md).

## What the player reads

1. **First:** the one thing the player must see first, where it is, and when it stops being true.
2. **Protected cue:** the competing signal that must stay readable (enemy warning, the character's pose, the target's silhouette).
3. **Outcomes:** what differs on hit, miss and cancel, and on block when this character's stage has one. Name the outcomes that do not exist for this move.

## Frames from the kit

| Frame | Time | What happens | Source |
| ---: | ---: | --- | --- |
| | | clip starts | clip table |
| | | the swing starts | kit |
| | | each contact, with power and hit-stop | kit |
| | | the next move may start | kit |
| | | clip ends | clip table |

Use the fields of the kit the Studio runs (the character's kit in the project's content (`projects/<project>/content/practice/team.ts` for the fighters, the kit folder under `projects/<project>/content/characters/` for HIYUKI's moves), and its clip table) with their own meaning, and add rows for the fields this kit has. Search the project's code for the move's id as well: a window such as a guard or an untouchable span can live outside the kit. The clip table decides the clip's length. Copies of the kit under `work/` are background: where they disagree, the shipped values go in the table and the difference goes in the open questions. Give the clip frame rate, clip length and cancel window. Name any frame the brief wants that the kit does not define. Read it from the clip at step 01 or ask for it. Do not invent it.

## Shot description

Three to five sentences: what builds, what travels, what lands, what is left behind. Shape language taken from this character's own design. No reference to another game's characters or abilities.

## Palette roles

| Role | Theme key or constant | Used for |
| --- | --- | --- |
| core | | |
| body | | |
| rim | | |
| dark underlayer | | |

Use a key of the project's palette (Studio Demo: `projects/studio-demo/runtime/effects/theme.ts`), or the colour constant the character's effects already use when the theme has no palette for the character. Give the file and position of a constant that has no name. No new colour values here.

## Layers expected

| Layer | Beat | Space | Anchor | Ends when |
| --- | --- | --- | --- | --- |

## Budget

The targets known now: frame rate and the device it will be measured on. Draw calls, instances and peak screen coverage come from the baseline at step 01 unless the user sets them. Write "from baseline" until then.

## Key poses for step 01

The three to five clip frames to capture as stills, and the two cameras.

## Provisional tool choice, confirm at 04

Use the [source table](../references/vfx-sources.md). Name the live technique, procedural-only constraint if any, local alternative, primary failure and acceptance test. Mark unverified capabilities.

## Reference plan (R1 only)

The proposed still and clip tools, local or hosted, per [generated reference](../references/generated-reference.md), the number of outputs per round and the expected cost or quota. List files leaving the machine, provider, settings, unit rate, total and approval status. Wait for specific permission before each upload or generation.

## Open questions

Each one phrased so a single answer settles it.
