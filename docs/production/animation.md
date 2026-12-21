# Animation

## How the game plays a clip

- Qingxiao is the default fighter. `projects/studio-demo/content/practice/team.ts` maps the arena controls to her clips and runs her action clock (hitstop and Studio seeking included); `projects/studio-demo/content/vfx/stringblade.ts` plays them on the hidden old rig, which drives her Frostblade body.
- Qingxiao's events (hit windows, cancel, power, foot locks) are in `qingxiao-frostblade-events.json`.
- Tạ Hồi Yến's [Xuyên Vũ motion](../../projects/studio-demo/content/characters/ta-hoi-yen-motion.ts) plays in Studio on the pinned v2 VRM. Idle and Run loop. Run covers 1.92 m in 36 frames and Dash covers 2.35 m in 42 frames. The three attack clips split the same 120-frame combo at frames 30 and 58. The [practice controller](../../projects/studio-demo/content/practice/ta-hoi-yen.ts) samples the blade from base to tip at frames 17, 43 and 82 (60 fps). Only contact with the opponent at a marker deals damage. Base damage is 900, 1100 and 1800 with 50, 55 and 80 ms of hit-stop respectively. The shared break bonus applies. The timeline alone deals no damage.

Rules learned the hard way:

- Keep rotation tracks on one side of the quaternion sphere. `tools/glb-quats.mjs` counts the keys that are not, and `tests/combat-assets.mjs` fails on any. Pack with `--level medium`: the default level's filter undoes it.
- A foot plant is an offset that fades in and out. Dropping it in one frame shows as a jump.
- Scale start, stop and pivot clips in time, not distance, or the feet slide.

How each rig repair and clip was tuned, with before and after numbers, is in the headers of the scripts and in the README as it was until 2026-12-16: `git show beb0c4d:README.md`.

## Exporting

**Tạ Hồi Yến** stays local. Set `AAA_HOI_YEN_VRM` to the approved VRM path and run `node pipelines/ta-hoi-yen/bake.mjs`. The [baker](../../pipelines/ta-hoi-yen/bake.mjs) checks the source hash, bakes the character, sword, root travel and seven clips, then reloads the GLB to compare the feet and blade tip at every frame. Keep both outputs local, `work/ta-hoi-yen/motion/Ta-Hoi-Yen.glb` and `work/ta-hoi-yen/motion/clips.json`.

### Public models

Export to a folder of your own first, look at it, then copy into `public/`. `B` is `"/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"`.

**Qingxiao** (`pipelines/blender/qingxiao.py`), then three passes on the uncompressed file, in this order:

```sh
QX_OUT="$PWD/work/qx-out" "$B" -b --python pipelines/blender/qingxiao.py
node tools/qx-despike.mjs work/qx-out/qingxiao-anim.glb work/qx-out/a.glb
node tools/qx-arms.mjs work/qx-out/a.glb work/qx-out/b.glb
node tools/qx-polish.mjs work/qx-out/b.glb work/qx-out/c.glb work/qx-out/qingxiao-events.json
npx -y @gltf-transform/cli meshopt work/qx-out/c.glb work/qx-out/d.glb --level medium
node tools/glb-tiny-images.mjs work/qx-out/d.glb work/qx-out/qingxiao.glb
```

The last line replaces the rig's six images with one pixel each: this rig runs hidden, with every layer off (`projects/studio-demo/content/vfx/frostblade.ts`), and nothing draws them. With `--magenta` the pixels are magenta, to check that on screen.

- Clips named in `KEYED` (`qingxiao_keyed.py`) are keyed by hand through the shared pose solver, and `qingxiao_polish.py` keys `Walk`. Still motion capture: `Jump`, `Fall_Loop`, `Land_Soft`, `Sword_Flight_Takeoff`, `Sword_Flight_Land`, `Sword_Glide_Start`, `Sword_Glide_Stop`, `Victory_Sheathe`, `Outro_Depart`.
- `QX_KEYED=0` exports motion capture only, `QX_KEYED=A,B` keys only those, `QX_RAW=1` skips foot planting, `QX_FLYSWORD=0` puts the sword back in her hand.
- A retimed clip that can be cancelled later hits harder by its `power` in the events, so damage per second stays the same.
- Keep lengths, hit times, cancel points and `power` when only the look changes.

**Fox**: `pipelines/blender/fox_boss.py -- duel` or `-- colossal` (clips in `fox_clips.py`) writes to `tools/blender/out/`; pack with meshopt.

## Measuring motion

```sh
"$B" -b --python tools/audit/rigaudit.py -- <file.glb> <out.json>
python tools/audit/auditdiff.py before.json after.json plantedPct,slideSpeed,popDeg,lockedFrames
"$B" -b --python tools/audit/popcheck.py -- <file.glb> Clip,Clip
bash tools/audit/board.sh <file.glb> <out.jpg> "ClipA,ClipB" 8
bash tools/audit/look.sh "Stringblade_1,Stringblade_2" side name
```

- `rigaudit` gives, per clip: how long low feet stand still, how fast a foot on the floor slides, the largest turn of a joint in one frame, locked knees and elbows, and the seam of a loop.
- `board.sh` renders a strip of frames per clip. `look.sh` bakes only the named Qingxiao clips first, in seconds.
- Open `/studio` to inspect Qingxiao's clips frame by frame.
