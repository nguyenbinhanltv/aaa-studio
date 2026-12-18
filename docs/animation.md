# Animation

## How the game plays a clip

- Rin plays the clips in `src/rin04/Rin04.glb`. The gameplay clock drives the mixer in `src/rin04/player.ts`, including hitstop and Studio seeking.
- `src/rin04/motion.ts` maps the arena controls to clips. It reads frames, hits and root travel from `src/rin04/clips.json` and the move numbers from `src/rin04/kit.ts`; takes without a root track move on the 08G travel curves kept in `src/rin04/legacy-motion.json`.
- Qingxiao's events are in `qingxiao-frostblade-events.json`.

Rules learned the hard way:

- Keep rotation tracks on one side of the quaternion sphere. `tools/glb-quats.mjs` counts the keys that are not, and `tests/combat-assets.mjs` fails on any. Pack with `--level medium`: the default level's filter undoes it.
- A foot plant is an offset that fades in and out. Dropping it in one frame shows as a jump.
- Scale start, stop and pivot clips in time, not distance, or the feet slide.

How each rig repair and clip was tuned, with before and after numbers, is in the headers of the scripts and in the README as it was until 2026-12-16: `git show beb0c4d:README.md`.

## Exporting

Export to a folder of your own first, look at it, then copy into `public/`. `B` is `"/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"`.

**Rin** is exported by `work/rin-kit04/game/export.py` and packed by `work/rin-kit04/game/pack.py`, which write `src/rin04/Rin04.glb` and `src/rin04/clips.json`. Run `node tests/combat-assets.mjs` and `node tests/golden-eclipse.mjs` to verify the result.

**Qingxiao** (`tools/blender/qingxiao.py`), then three passes on the uncompressed file, in this order:

```sh
QX_OUT="$PWD/work/qx-out" "$B" -b --python tools/blender/qingxiao.py
node tools/qx-despike.mjs work/qx-out/qingxiao-anim.glb work/qx-out/a.glb
node tools/qx-arms.mjs work/qx-out/a.glb work/qx-out/b.glb
node tools/qx-polish.mjs work/qx-out/b.glb work/qx-out/c.glb work/qx-out/qingxiao-events.json
npx -y @gltf-transform/cli meshopt work/qx-out/c.glb work/qx-out/d.glb --level medium
node tools/glb-tiny-images.mjs work/qx-out/d.glb work/qx-out/qingxiao.glb
```

The last line replaces the rig's six images with one pixel each: this rig runs hidden, with every layer off (`src/frostblade.ts`), and nothing draws them. With `--magenta` the pixels are magenta, to check that on screen.

- Clips named in `KEYED` (`qingxiao_keyed.py`) are keyed by hand through Rin's solver, and `qingxiao_polish.py` keys `Walk`. Still motion capture: `Jump`, `Fall_Loop`, `Land_Soft`, `Sword_Flight_Takeoff`, `Sword_Flight_Land`, `Sword_Glide_Start`, `Sword_Glide_Stop`, `Victory_Sheathe`, `Outro_Depart`.
- `QX_KEYED=0` exports motion capture only, `QX_KEYED=A,B` keys only those, `QX_RAW=1` skips foot planting, `QX_FLYSWORD=0` puts the sword back in her hand.
- A retimed clip that can be cancelled later hits harder by its `power` in the events, so damage per second stays the same.
- Keep lengths, hit times, cancel points and `power` when only the look changes.

**Fox**: `tools/blender/fox_boss.py -- duel` or `-- colossal` (clips in `fox_clips.py`) writes to `tools/blender/out/`; pack with meshopt.

**Cameras and the construct**: `tools/blender/cam_rig.py` writes `public/assets/cinematics.glb` directly. `node tools/tracks.mjs` prints what is in it.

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
- `node tools/rig-qa.mjs [scenario,…|all] [fps,…]` (after a build) steps the real game through `?qa` at fixed frame rates and reports pops, drift during hitstop, blend weights, foot slide and cloth inside the body. Read pops at 240.
- Open `/studio` to inspect Rin’s native takes frame by frame.
