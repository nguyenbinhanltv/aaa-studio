# Animation

This document covers Tạ Hồi Yến and the fight's stand-in. HIYUKI's clips are on [the HIYUKI page](character/hiyuki.md).

## How the fight plays clips

- Tạ Hồi Yến's [Xuyên Vũ motion](../../projects/studio-demo/content/characters/ta-hoi-yen-motion.ts) uses the approved v2 VRM. Idle and Run loop. Run covers 1.92 m in 36 frames and Dash covers 2.35 m in 42 frames. The three attacks share the 120-frame combo, split at frames 30 and 58. All clips use 60 fps.
- The [practice controller](../../projects/studio-demo/content/practice/fighters/ta-hoi-yen/fighter.ts) checks the segment between the weapon base and tip against the opponent on frames 17, 43 and 82. Each contact deals 900, 1,100 or 1,800 base damage with 50, 55 or 80 ms of hit-stop respectively. The shared break bonus applies. The preview timeline deals no damage. Dash grants 340 ms of invulnerability and can chain into an attack after frame 31. A hit from an opponent interrupts the chain.
- Any other item fights as a stand-in (`projects/studio-demo/content/practice/stand-in.ts`): a grey mannequin that walks, runs and flinches procedurally, with no clips and no moves, until a new fighter is chosen. Qingxiao, the default fighter until then, was removed on 2026-12-21 with her controller, rig and events (git tag `before-xiao-removal`).

The rules for clips, and the tools that measure them, are in [measuring motion](assets.md#measuring-motion). How each rig fix and each clip was tuned, with before and after measurements, is in the headers of the scripts and in git.

## Export

**Tạ Hồi Yến** stays local. Set `AAA_HOI_YEN_VRM` to the approved VRM path and run `node projects/studio-demo/pipelines/ta-hoi-yen/bake.mjs`. The [baker](../../projects/studio-demo/pipelines/ta-hoi-yen/bake.mjs) checks the source hash, bakes the character, sword, travel and seven clips, then reloads the GLB to compare feet and blade tip at every frame. Keep `work/ta-hoi-yen/motion/Ta-Hoi-Yen.glb` and `work/ta-hoi-yen/motion/clips.json` local.

### Public models

Export to a separate folder, look at the result, and only then copy it into `public/`. How to pack it is in [packing a model](assets.md#packing-a-model).

Qingxiao's export (pipelines/blender/qingxiao.py and the tools/qx-*.mjs passes) and Suhsin's (pipelines/blender/fox_boss.py) were removed on 2026-12-21 with the characters; they are at git tag `before-xiao-removal`.
