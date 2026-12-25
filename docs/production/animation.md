# Animation

This document covers Tạ Hồi Yến and the fight's stand-in. HIYUKI's clips are on [the HIYUKI page](character/hiyuki.md).

## How the fight plays clips

- Tạ Hồi Yến's [Xuyên Vũ motion](../../projects/studio-demo/content/characters/ta-hoi-yen-motion.ts) uses the approved v2 VRM. Idle and Run loop. Run covers 1.92 m in 36 frames and Dash covers 2.35 m in 42 frames. The three attacks share the 120-frame combo, split at frames 30 and 58. All clips use 60 fps.
- The [practice controller](../../projects/studio-demo/content/practice/fighters/ta-hoi-yen/fighter.ts) checks the segment between the weapon base and tip against the opponent on frames 17, 43 and 82. Each contact deals 900, 1,100 or 1,800 base damage with 50, 55 or 80 ms of hit-stop respectively. The shared break bonus applies. The preview timeline deals no damage. Dash grants 340 ms of invulnerability and can chain into an attack after frame 31. A hit from an opponent interrupts the chain.
- Any other item fights as a stand-in (`projects/studio-demo/content/practice/stand-in.ts`): a grey mannequin that walks, runs and flinches procedurally, with no clips and no moves, until a new fighter is chosen. Qingxiao, the default fighter until then, was removed on 2026-12-21 with her controller, rig and events (git tag `before-xiao-removal`).

Rules learned so far:

- Keep rotation channels on the same quaternion hemisphere. `tools/glb-quats.mjs` counts the keys on the wrong hemisphere; compare the number before and after a conversion, it must not grow. Compress with `--level medium`: the filter at the default level breaks this.
- A foot lock is an offset that ramps up and then ramps down. Dropping the lock in one frame looks like a jerk.
- Scale clip starts, stops and turns by time, not by distance, or the feet slide.

How each rig fix and each clip was tuned, with before and after measurements, is in the headers of the scripts and in git.

## Export

**Tạ Hồi Yến** stays local. Set `AAA_HOI_YEN_VRM` to the approved VRM path and run `node projects/studio-demo/pipelines/ta-hoi-yen/bake.mjs`. The [baker](../../projects/studio-demo/pipelines/ta-hoi-yen/bake.mjs) checks the source hash, bakes the character, sword, travel and seven clips, then reloads the GLB to compare feet and blade tip at every frame. Keep `work/ta-hoi-yen/motion/Ta-Hoi-Yen.glb` and `work/ta-hoi-yen/motion/clips.json` local.

### Public models

Export to a separate folder, look at the result, and only then copy it into `public/`. `B` is `"/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"`.

Pack an animated GLB with `npx -y @gltf-transform/cli meshopt <in.glb> <out.glb> --level medium`. `node tools/glb-tiny-images.mjs <in.glb> <out.glb>` replaces a hidden rig's images with one pixel each (`--magenta` makes them dark pink, to check on screen).

Qingxiao's export (pipelines/blender/qingxiao.py and the tools/qx-*.mjs passes) and Suhsin's (pipelines/blender/fox_boss.py) were removed on 2026-12-21 with the characters; they are at git tag `before-xiao-removal`. Rules from that work that still hold:

- A retimed clip that can be cancelled later hits harder through `power` in its events, so damage per second stays the same.
- When you only change the pose, keep the length, hit timing, cancel windows and `power` unchanged.

## Measuring motion

```sh
"$B" -b --python tools/audit/rigaudit.py -- <file.glb> <out.json>
python tools/audit/auditdiff.py before.json after.json plantedPct,slideSpeed,popDeg,lockedFrames
"$B" -b --python tools/audit/popcheck.py -- <file.glb> Clip,Clip
bash tools/audit/board.sh <file.glb> <out.jpg> "ClipA,ClipB" 8
```

- `rigaudit` reports for each clip: how long the lower foot stays still, how fast a foot on the floor slides, the largest rotation of one joint in one frame, locked knees and elbows, and the seam of the loop.
- `board.sh` draws a strip of frames for each clip.
- To step through a character's clips frame by frame in the Studio: workspace **Hoạt ảnh** (animation) → the character, the **Soi clip** (inspect clip) tab in the **Thuộc tính** (properties) panel.
