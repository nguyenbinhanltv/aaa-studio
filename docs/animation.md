# Animation

## How the game plays a clip

- Rin uses the 08G tracks in `src/golden/Rin08G.glb`. The gameplay clock drives the mixer in `src/golden/player.ts`, including hitstop and Studio seeking.
- `src/golden/motion.ts` maps the arena controls to native takes. It reads the 60 fps contact and cancel markers in `src/golden/motion.json`, scales the dash curve to the approach distance and derives gait speed from the authored travel.
- Qingxiao and Kaede have separate events in `qingxiao-events.json` and `kaede-events.json`.

Rules learned the hard way:

- Keep rotation tracks on one side of the quaternion sphere. `tools/glb-quats.mjs` counts the keys that are not, and `tests/combat-assets.mjs` fails on any. Pack with `--level medium`: the default level's filter undoes it.
- A foot plant is an offset that fades in and out. Dropping it in one frame shows as a jump.
- Scale start, stop and pivot clips in time, not distance, or the feet slide.

How each rig repair and clip was tuned, with before and after numbers, is in the headers of the scripts and in the README as it was until 2026-12-16: `git show beb0c4d:README.md`.

## Exporting

Export to a folder of your own first, look at it, then copy into `public/`. `B` is `"/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"`.

**Rin Golden Eclipse** uses `node tools/pack-rin08g.mjs` from the repository root. It checks the approved 08G LOD1 source hash and writes the game GLB and clock data to `src/golden/`. Run `node tests/combat-assets.mjs` and `node tests/golden-eclipse.mjs` to verify the result.

**Qingxiao** (`tools/blender/qingxiao.py`), then three passes on the uncompressed file, in this order:

```sh
QX_OUT="$PWD/work/qx-out" "$B" -b --python tools/blender/qingxiao.py
node tools/qx-despike.mjs work/qx-out/qingxiao-anim.glb work/qx-out/a.glb
node tools/qx-arms.mjs work/qx-out/a.glb work/qx-out/b.glb
node tools/qx-polish.mjs work/qx-out/b.glb work/qx-out/c.glb work/qx-out/qingxiao-events.json
npx -y @gltf-transform/cli meshopt work/qx-out/c.glb work/qx-out/qingxiao.glb --level medium
```

- Clips named in `KEYED` (`qingxiao_keyed.py`) are keyed by hand through Rin's solver, and `qingxiao_polish.py` keys `Walk`. Still motion capture: `Jump`, `Fall_Loop`, `Land_Soft`, `Sword_Flight_Takeoff`, `Sword_Flight_Land`, `Sword_Glide_Start`, `Sword_Glide_Stop`, `Victory_Sheathe`, `Outro_Depart`.
- `QX_KEYED=0` exports motion capture only, `QX_KEYED=A,B` keys only those, `QX_RAW=1` skips foot planting, `QX_FLYSWORD=0` puts the sword back in her hand.
- A retimed clip that can be cancelled later hits harder by its `power` in the events, so damage per second stays the same.
- Keep lengths, hit times, cancel points and `power` when only the look changes.

**Kaede**: the rig and clips come from `work/rig07/rebuild07.sh` (source `assets/raw/kaede-redux/Rig07.blend`), then `work/kaede08/events08.py`, `work/kaede08/pack08.mjs` and the check `work/kaede08/check08.mjs`. Do not run `tools/blender/kaede.py`: it is the first, replaced version, and on Windows it overwrites `kaede.glb`.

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
