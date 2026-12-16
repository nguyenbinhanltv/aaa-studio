# Animation

Clips are authored in Blender 5.3 at 60 fps, exported to GLB, packed with meshopt and driven by the gameplay clock. What each model contains is in [assets.md](assets.md).

## How the game plays a clip

- **The gameplay clock owns the clip** (`src/actors.ts`): one-shots are scrubbed (`action.time = p * duration`), so hitstop freezes the pose with the game. Each one-shot has two instances, so it can blend into itself.
- **Events** sit at normalised time 0–1: `src/clips.json` and `public/assets/anim-events.json` for Rin, `qingxiao-events.json` and `kaede-events.json` for the others. They fire hits, effects, hitstop and sound on the frame the blade lands. `cancel` opens the window for the next move.
- **Root motion** is stripped from the skeleton at load and replayed onto the hero, scaled, so planted feet stay put.
- **Locomotion** (`src/locomotion.ts`): idle → start → loop → stop, a pivot above about 130°, walk on V. The loop's speed follows the clip's own ground speed.
- **Procedural layers** (`src/posture.ts`, `src/secondary.ts`), after the mixer: lean, look-at, foot plants and floor clamp, then spring chains for hair and cloth (`TIERS`) against body capsules. The bones these layers turn are put back to the mixer's pose first: the mixer writes only bones whose value changed, so on a held pose they would otherwise add up.

Rules learned the hard way:

- Keep rotation tracks on one side of the quaternion sphere. `tools/glb-quats.mjs` counts the keys that are not, and `tests/combat-assets.mjs` fails on any. Pack with `--level medium`: the default level's filter undoes it.
- A foot plant is an offset that fades in and out. Dropping it in one frame shows as a jump.
- Scale start, stop and pivot clips in time, not distance, or the feet slide.

How each rig repair and clip was tuned, with before and after numbers, is in the headers of the scripts and in the README as it was until 2026-12-16: `git show beb0c4d:README.md`.

## Exporting

Export to a folder of your own first, look at it, then copy into `public/`. `B` is `"/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"`.

**Rin** (`tools/blender/rin_clips.py`; solver `rin_rig.py`, kit clips `rin_kit_clips.py`, clean-up passes `rin_polish.py` and `rin_flow.py`):

```sh
RIN_OUT="$PWD/work/rin-out" "$B" -b --python tools/blender/rin_clips.py
npx -y @gltf-transform/cli meshopt work/rin-out/hero-anim.glb work/rin-out/hero.glb --level medium
```

Without `RIN_OUT` it overwrites `src/clips.json` and `public/assets/anim-events.json`. `RIN_RAW=1` bakes without the smoothing passes.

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
- `node tools/inspect-rin.mjs <dir>` and `node tools/capture.mjs <dir>` film moves in slow motion.
- `tests/rinview.html` through the dev server shows either of Rin's bodies in any pose of any clip.
