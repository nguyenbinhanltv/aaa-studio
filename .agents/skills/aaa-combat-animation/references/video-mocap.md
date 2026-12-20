# Local video mocap · one camera → rig

Turn a short private recording of one person into a cleaned joint track and a new action on a Vesper rig, on this machine, with no upload. Use it for a lunge, dodge, stagger, idle or acting beat that is faster to perform than to block. It produces reference motion for blocking, not finished animation: keep the approved beat sheet, hit frames and cancel windows authored. Rights and consent come first: only footage the user owns or is allowed to use, of a performer who agreed.

## One-time setup (asks first)

MediaPipe and its model are downloads. Ask the user before fetching them and state the files and sizes. Keep both outside the repo. MediaPipe wheels lag new Python releases, so use a separate 3.12 environment:

```powershell
uv venv --python 3.12 D:/METAGRIT/.venvs/mocap
uv pip install --python D:/METAGRIT/.venvs/mocap mediapipe numpy scipy pillow
```

Get `pose_landmarker_heavy.task` (or `_full`, which is faster and less precise) from the [MediaPipe pose landmarker page](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker). The estimator records the model's SHA-256 in landmarks.json. `clean`, `preview` and the Blender side need only the project Python and Blender.

## Filming that works

- One person, whole body in frame including both feet. A locked camera on a tripod, level, about 3–6 m away. A moving camera, a zoom or a cut ruins root travel. Reject such a take, or trim it into separate clips.
- 30–60 fps, 20 s or less, plain background, fitted clothing, even light. Note the lens field of view: phone main cameras are about 65–70° horizontal. Pass it as `hfov_deg`.
- Performer mostly facing the camera or at three-quarters. Depth along the camera axis is the weakest estimate. Film a move that travels sideways or toward the camera, not one that crosses behind the body.
- A stick or a taped dowel can stand in for the weapon, but it is not tracked. Rebuild grip and blade from the target socket afterwards.

## Run

From the project root. `$s` is the skill scripts folder, `$b` the Blender executable, `$py` the mocap environment's python. Every output folder must be new.

```powershell
$s = '.agents/skills/aaa-combat-animation/scripts'
& $py "$s/video_mocap.py" estimate estimate.json work/mocap/lunge-v01/est
python "$s/video_mocap.py" clean clean.json work/mocap/lunge-v01/clean
& $b -b --factory-startup --disable-autoexec --python-exit-code 11 -P "$s/mocap_blender.py" -- retarget retarget.json work/mocap/lunge-v01/rin
```

```json
{"source":"D:/footage/lunge.mp4","model":"D:/METAGRIT/.venvs/pose_landmarker_heavy.task","max_seconds":20}
{"landmarks":"work/mocap/lunge-v01/est/landmarks.json","hfov_deg":68,"cutoff_hz":6,"root":"camera"}
{"import":"src/rin04/Rin04.glb","map":"vrm","motion":"work/mocap/lunge-v01/clean/motion.json","action":"Mocap_Lunge_v01"}
```

The three spec files above are estimate.json, clean.json and retarget.json, in that order. Use `"map":"mixamo"` for Xiao (`public/assets/qingxiao-frostblade/qingxiao-frostblade.glb`). For another rig pass an explicit role dict with the keys pelvis, spine (list, root to chest), neck, head and per side `clavicle`, `upperarm`, `forearm`, `hand`, `index`, `little`, `thigh`, `shin`, `foot`, `toe` with `.L`/`.R`. `prefix` handles names like `mixamorig:`. With several armatures the preset's pelvis bone picks the body rig, or name it with `rig`.

Review the candidate with [blender_stage.py](../scripts/blender_stage.py) `preview` on `candidate.blend`, then `export` only after approval, as in [tool recipes](tool-recipes.md).

## What each stage does and what to read

| Stage | Does | Inspect before going on |
| --- | --- | --- |
| estimate | Decodes every frame with its timestamp. MediaPipe Pose Landmarker in video mode gives 33 image and world landmarks per frame. Writes landmarks.json and a silent overlay.mp4. | Watch overlay.mp4 entirely. Red dots are low visibility. Check left/right colours (yellow = left) and the frames where limbs cross, leave the frame or blur. |
| clean | Rotates out camera pitch per camera stretch and rejects implausible frames. Places the hips (see root modes below), resamples to uniform fps, fills gaps up to `max_gap` (0.2 s) and leaves longer ones unknown. Fixes left/right swaps with a Viterbi pass over limb continuity. Applies a zero-phase low-pass filter (`cutoff_hz` 6, root depth `root_cutoff_hz` 3) and fixes bone lengths to the median. Fits camera pitch from planted feet, sets the floor, detects foot contacts and locks planted feet with eased blends. | report.json: `warnings`, `swaps`, `unknown_output`, `tilt_deg`, `depth_m`, `foot_slide` before/after, `bone_length_cv` (above about 0.1 means a jittery segment). Watch preview.mp4 (front and side) and sheet.png. Red circles mark contacts. |
| retarget | Builds per-bone frames from joint pairs plus a twist reference: hip axis for the pelvis, shoulder axis for the torso, the limb's bend plane for arms and legs (held through straight phases), ears and nose for the head, index and pinky for the hand. Spine bones share pelvis to torso rotation, the neck takes half the head. Scales root travel by leg length, solves legs with two-bone IK to the source ankle, keys quaternions on a new action and saves candidate.blend. | retarget.json: `blender_matches_solver` should be about 1e-5 or less. `held_frames` lists bones held through unknown joints. `ik_out_of_reach` lists frames where the leg was too short. `joint_error` (armature units) separates proportion differences from solver faults. `muted_constraints` lists rig constraints switched off on solved bones. |

Clean options: `fps`, `min_visibility` (0.5), `max_gap`, `hfov_deg`, `root`, `cutoff_hz`, `root_cutoff_hz`, `ground_cutoff_hz` (3), `cuts`, `ignore`, `camera_pitch_deg`, `max_torso_tilt_deg` (45, `null` turns it off), `max_segment_error` (0.4), `swap_penalty_m` (0.1), `tilt_min_depth_m` (1), `max_tilt_deg` (20), `yaw_deg`, `contact_height` (0.07 m), `contact_speed` (0.5 m/s), `lock_feet`, `lock_blend_s` (0.08), `nose_pitch_deg` (15). Retarget options: `start` (1), `origin` (`first` puts the first hips position at the rig origin, `keep` keeps absolute travel), `fill` (`blend` interpolates unknown stretches, turning the heading about the vertical axis separately so a gap across a spin stays upright; `hold` keeps the last pose), `hands`, `clavicles`, `leg_ik`, `mute_constraints` (all default true).

Root modes: `camera` places the hips by pinhole depth, for a locked camera with the whole body clear. `screen` keeps sideways travel from the image at the clip's median depth and sets height by the lowest foot, for footage where depth jumps. `inplace` keeps the hips over the origin and sets height by the lowest foot.

## Messy footage: generated clips, effects, dresses, moving cameras

A generated or VFX-heavy reference breaks the filming rules above. It can still give blocking for the visible stretches. For the reference `crystal-prism-slash.mp4` (generated, high camera, long dress, two zooms), 135 of 192 frames were detected, and the walk-in, the landing and the end pose came out usable. The spin under the effects did not.

1. Find camera changes from the mean frame difference and pass them as `cuts`. Each stretch then gets its own pitch, and root travel joins across the cut. Pass a close-up or a stretch hidden by effects as `ignore`.
2. Use `"camera_pitch_deg":"torso"` when the camera looks down. It takes each stretch's median hips-to-shoulders direction as vertical, so it assumes the performer is mostly upright.
3. Use `"root":"screen"` and lower `min_visibility` to about 0.3 when clothing hides the legs. The estimator's guesses are better than gaps for blocking, but check them on the overlay.
4. Read `rejected_frames` and `filled_frames`. A long filled stretch is a guess and needs hand keys.
5. Compare the render side by side with the reference from a camera like the reference's, at the same frame numbers, before sending anything.

`mocap_blender.py sample` writes any existing action as motion.json in the same joint list. Use it to compare a capture against an approved clip with the same tools, or to move a clip between rigs.

## Known limits

- Depth comes from the model and a body-size heuristic. Travel toward or away from the camera is the least reliable. A jump's height and a crouch's depth need a side check against footage.
- MediaPipe gives no spine points. The torso bends as one piece between hips and shoulders, so lumbar curl and chest isolation are lost.
- Hands get one orientation from three landmarks. Fingers, grip and props are not captured. Twist and helper bones are not driven.
- `nose_pitch_deg` assumes a neutral head has the nose about 15° below the ear line. Tune it on a frame where the performer looks straight ahead.
- Contacts come from height and speed thresholds. Slides, pivots on the ball of the foot and knee drops need manual contact spans. Hand-plants are not detected.
- Fast swings blur. At 30 fps a frame spans 33 ms, so mark events between frames as uncertain. The low-pass filter softens impacts: compare peak frames with the overlay and re-key accents by hand.
- Only single-person clips. A second person in frame can steal the track.

When a take needs the spine, fingers, a moving camera or several people, see the proposed [RGB MoCap route](rgbmocap.md). It is not installed or tested yet. It feeds this same `sample` → `retarget` path.

## Maintenance test

[test_mocap.py](../scripts/test_mocap.py) builds a procedural walking rig with IK foot plants, samples it, makes noisy synthetic landmarks with a dropout, an occlusion and a left/right swap, then runs clean and retarget and checks error limits. It needs no pose model and no project asset. It does not test MediaPipe itself.

```powershell
python -B "$s/test_mocap.py" $b (Join-Path $env:TEMP ([guid]::NewGuid()))
```
