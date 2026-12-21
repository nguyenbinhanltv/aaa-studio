# Animation

This document covers Qingxiao and the boss Suhsin. HIYUKI's clips are on [the HIYUKI page](character/hiyuki.md), Tuyết Ly's in [assets.md](assets.md#tuyết-ly).

## How the fight plays clips

- Qingxiao is the default fighter. `projects/studio-demo/content/practice/team.ts` binds the control keys to clips and runs her action clock (including hitstop and Studio scrubbing). `projects/studio-demo/content/vfx/stringblade.ts` plays the clips on the old hidden rig, and that rig drives the Frostblade body.
- Qingxiao's events (hit windows, cancel windows, `power`, foot locks) are in `qingxiao-frostblade-events.json`.
- Tạ Hồi Yến's [Xuyên Vũ motion](../../projects/studio-demo/content/characters/ta-hoi-yen-motion.ts) plays in Studio on the pinned v2 VRM. Idle and Run loop. Run covers 1.92 m in 36 frames and Dash covers 2.35 m in 42 frames. The three attack clips split the same 120-frame combo at frames 30 and 58. The [practice controller](../../projects/studio-demo/content/practice/ta-hoi-yen.ts) samples the blade from base to tip at frames 17, 43 and 82 (60 fps). Only contact with the opponent at a marker deals damage. Base damage is 900, 1100 and 1800 with 50, 55 and 80 ms of hit-stop respectively. The shared break bonus applies. The timeline alone deals no damage.

Rules learned so far:

- Keep rotation channels on the same quaternion hemisphere. `tools/glb-quats.mjs` counts keys on the wrong hemisphere, and `tests/combat-assets.mjs` fails if there are any. Compress with `--level medium`: the filter at the default level breaks this.
- A foot lock is an offset that ramps up and then ramps down. Dropping the lock in one frame looks like a jerk.
- Scale clip starts, stops and turns by time, not by distance, or the feet slide.

How each rig fix and each clip was tuned, with before and after measurements, is in the headers of the scripts and in git.

## Export

**Tạ Hồi Yến** stays local. Set `AAA_HOI_YEN_VRM` to the approved VRM path and run `node pipelines/ta-hoi-yen/bake.mjs`. The [baker](../../pipelines/ta-hoi-yen/bake.mjs) checks the source hash, bakes the character, sword, root travel and seven clips, then reloads the GLB to compare the feet and blade tip at every frame. Keep both outputs local, `work/ta-hoi-yen/motion/Ta-Hoi-Yen.glb` and `work/ta-hoi-yen/motion/clips.json`.

### Public models

Export to a separate folder, look at the result, and only then copy it into `public/`. `B` is `"/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"`.

**Qingxiao** (`pipelines/blender/qingxiao.py`), then three passes on the uncompressed file, in this order:

```sh
QX_OUT="$PWD/work/qx-out" "$B" -b --python pipelines/blender/qingxiao.py
node tools/qx-despike.mjs work/qx-out/qingxiao-anim.glb work/qx-out/a.glb
node tools/qx-arms.mjs work/qx-out/a.glb work/qx-out/b.glb
node tools/qx-polish.mjs work/qx-out/b.glb work/qx-out/c.glb work/qx-out/qingxiao-events.json
npx -y @gltf-transform/cli meshopt work/qx-out/c.glb work/qx-out/d.glb --level medium
node tools/glb-tiny-images.mjs work/qx-out/d.glb work/qx-out/qingxiao.glb
```

The last line replaces the rig's six images with one-pixel images: this rig runs hidden, every layer is off (`projects/studio-demo/content/vfx/frostblade.ts`), and nothing draws them. Add `--magenta` to make the pixels dark pink, for when you need to check on screen.

- Clips named in `KEYED` (`pipelines/blender/qingxiao_keyed.py`) are hand-keyed through the shared pose solver; `pipelines/blender/qingxiao_polish.py` keys `Walk`. Still motion capture: `Jump`, `Fall_Loop`, `Land_Soft`, `Sword_Flight_Takeoff`, `Sword_Flight_Land`, `Sword_Glide_Start`, `Sword_Glide_Stop`, `Victory_Sheathe`, `Outro_Depart`.
- `QX_KEYED=0` exports only motion capture, `QX_KEYED=A,B` keys only those clips, `QX_RAW=1` drops the foot locks, `QX_FLYSWORD=0` puts the sword back in her hand.
- A retimed clip that can be cancelled later hits harder through `power` in its events, so damage per second stays the same.
- When you only change the pose, keep the length, hit timing, cancel windows and `power` unchanged.

**Suhsin**: `pipelines/blender/fox_boss.py -- duel` or `-- colossal` (clips in `pipelines/blender/fox_clips.py`) writes to `tools/blender/out/`; compress with meshopt.

## Measuring motion

```sh
"$B" -b --python tools/audit/rigaudit.py -- <file.glb> <out.json>
python tools/audit/auditdiff.py before.json after.json plantedPct,slideSpeed,popDeg,lockedFrames
"$B" -b --python tools/audit/popcheck.py -- <file.glb> Clip,Clip
bash tools/audit/board.sh <file.glb> <out.jpg> "ClipA,ClipB" 8
bash tools/audit/look.sh "Stringblade_1,Stringblade_2" side name
```

- `rigaudit` reports for each clip: how long the lower foot stays still, how fast a foot on the floor slides, the largest rotation of one joint in one frame, locked knees and elbows, and the seam of the loop.
- `board.sh` draws a strip of frames for each clip. `look.sh` bakes only the named Qingxiao clips and takes a few seconds.
- To step through Qingxiao's clips frame by frame in the Studio: workspace **Hoạt ảnh** (animation) → Qingxiao, the **Soi clip** (inspect clip) tab in the **Thuộc tính** (properties) panel.
