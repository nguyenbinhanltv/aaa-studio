# RGB MoCap · heavy local solver → Vesper rig

**Status (2026-12-20): proposed route, not installed or tested on this machine.** Phases 1–2 below need the user's approval for the downloads. Until a real export has been inspected, every bone name and axis in this file is a hypothesis.

[toyxyz/toyxyz_RGBMocap](https://github.com/toyxyz/toyxyz_RGBMocap) (MIT, Windows app with a PySide6 GUI and a CLI) runs state-of-the-art human-mesh-recovery models on ordinary RGB video and exports FBX, BVH or a `.blend`. Compared with [local video mocap](video-mocap.md) (MediaPipe, 33 points), it adds a real spine, fingers, a solved moving camera, multiple people, multi-camera capture, contact correction and ARKit face curves. It does not track props (upstream issue #123), so the weapon is still rebuilt from the grip.

## Where it fits

| Need | Route |
| --- | --- |
| Quick blocking from a phone clip, nothing to install | [local video mocap](video-mocap.md) |
| Spine curl, finger grip, moving camera, two people, longer takes | **RGB MoCap → this pipeline** |
| Synchronised multi-camera shoot | RGB MoCap with MAMMA |
| VFX-heavy or generated clip | Neither. Mocap from the crystal-prism VFX video was rejected for Xiao; author by hand. |

It stays reference motion for blocking. The approved beat sheet, hit frames, cancel windows and blade path stay authored.

## Models, by what the take needs

| Model | Body | Fingers | Notes |
| --- | --- | --- | --- |
| ExMR | SMPL-X | yes | Best quality in upstream tests. **Default here.** |
| FlowHMR | SMPL-H or SOMA-X | yes (HaMeR optional) | Weights are licensed for non-commercial use only. Generated motion may be used commercially. Commercial path: SOMA-X + VGGT-1B-Commercial (gated) + HaMeR off. |
| GVHMR | SMPL-X | with HandFlow | Good world-space root on a moving camera. |
| MAMMA | SMPL-X | yes | Multi-view. Needs CUDA 12.8 and VS 2022 build tools. |
| PromptHMR, GEM-X | SMPL-X, SOMA77 | no, yes | Lower quality upstream. Skip. |

**Licence gate.** Vesper is a commercial game. Before any run, record the body-model (SMPL-X/SMPL-H/MANO registration) and model-weight terms for the chosen model in the take folder, and get the user's decision. Upstream issue #73 is still open on this.

## This machine

- RTX 3060 Ti, 8 GB VRAM. ExMR, GVHMR and FlowHMR should fit. Confirm MAMMA and SAM 3.1 tracking on the first run.
- **C: has about 15 GB free and the full set is about 78 GB.** Install on D:, at a short path (`D:\RGBMoCap`), to avoid long-path errors (WinError 3/206). Install one model first, not all six.
- Smart App Control (Windows 11, On mode) can block the bundled Python.
- Keep the install, weights and footage outside the repo, the same as `D:/METAGRIT/.venvs/mocap`.

## Pipeline

```
video ─► RGBMoCapCLI reconstruct ─► correct (foot lock, flat ground) ─► export FBX (A/T ref pose, 30 or source fps)
      ─► mocap_blender.py sample  map:"smplx"   ─► motion.json  (the existing joint schema)
      ─► [optional] video_mocap.py clean, with the filters off ─► report.json
      ─► mocap_blender.py retarget  map:vrm|mixamo|dict ─► candidate.blend   (body, legs IK, root)
      ─► finger_transfer.py  (new)  ─► finger keys on the same action
      ─► weapon pass from the target grip (as in work/xueli/v01/16/combat/retarget.py blade())
      ─► blender_stage.py preview ─► user approval ─► export
```

### 1. Reconstruct (CLI, desktop app closed)

The CLI shares a lock with the desktop app. Close the app before any write command. Exit codes: 0 ok, 1 processing failure, 2 bad arguments.

```powershell
$r = 'D:\RGBMoCap\RGBMoCapCLI.cmd'
& $r check --json
& $r reconstruct 'D:\footage\lunge.mp4' --model exmr --project 'D:\mocap\lunge-v01' --camera static --person 0
& $r correct --project 'D:\mocap\lunge-v01' --preset strong --mode flat --auto-floor --foot-lock
& $r export  --project 'D:\mocap\lunge-v01' --format fbx --output 'D:\mocap\lunge-v01\out'
```

Before running anything, check the exact subcommand flags with `docs/CLI.md` in the installed copy and `--dry-run`. The flags above come from the upstream CLI documentation, which has not been run here. Use `batch QUEUE.json --keep-going` for several takes. Run it headless. The app makes no sound, but the mute rule still applies to any game preview afterwards.

### 2. Bridge into the existing pipeline: an `smplx` preset

Add a `smplx` entry to `PRESETS` in [mocap_blender.py](../scripts/mocap_blender.py), so `sample` turns the imported RGB MoCap armature into `motion.json`, and `retarget` can then drive Rin (vrm), Xiao (mixamo), Xueli (vrm) or any role dict with no new solver. Expected SMPL-X joint names (`pelvis`, `spine1–3`, `neck`, `head`, `left_collar`, `left_shoulder`, `left_elbow`, `left_wrist`, `left_hip`, `left_knee`, `left_ankle`, `left_foot`, `left_index1`, `left_pinky1`) must be read from the first real export with `scan-rig.mjs` or a Blender dump. Exporters rename and prefix them. Set `prefix` if needed.

Call `sample` with `source_action` set to the imported action. Its heuristic ears, nose and heel are good enough for `retarget`. The spine is the gain: `motion.json` keeps only hips and neck, so to keep the real spine curl add an optional `spine_from` path to `retarget`. It copies world-delta rotations of `spine1–3` onto the target spine chain, in proportion. This is the same method as the torso in the Xueli HIYUKI retarget.

### 3. Fingers: `finger_transfer.py` (new)

`motion.json` has no fingers. Transfer them as rotations, not positions:

- Per finger bone, delta from rest `D = R_src_rest⁻¹ · R_src_pose`, mapped into the target bone's rest frame with the minimal rotation between the two rests (`A_b`), the same formula as `retarget.py`: `W_t = W_s · Rs⁻¹ · A_b · Rt`.
- Curl-only clamp on joints 2–3, spread only on joint 1. Thumb gets full 3-axis.
- On a weapon hand, blend toward the target's grip preset by a contact weight (the handle distance, smoothed over 7 frames, as in the Xueli retarget). Mocap fingers around an imaginary hilt are never trusted as the grip.
- Report: per-finger maximum angle, frames clamped, and mean grip blend.

### 4. Weapon and props

Film with a dowel the length of the real blade. RGB MoCap ignores it. Rebuild the blade from the target socket with the `blade()` pass (axis and edge from the source wrist direction, tip-floor clamp), then check penetration and tip speed with `work/xueli/v01/16/combat/qa.py`, or the [GLB audit](audit.md) for Rin and Xiao.

### 5. Face (optional)

`face track` and `export --face livelink_csv` give ARKit-style curves. Map them to VRM expressions (`aa ih ou ee oh blink happy angry sad`) only on request. The map table goes beside the take. Facial acting otherwise follows [continuity](continuity.md).

## Acceptance checks per take

1. RGB MoCap Export Preview MP4 watched end to end: no identity swap, feet visible, no camera-drift spin.
2. `retarget.json`: `blender_matches_solver` ≤ 1e-5, `ik_out_of_reach` empty or explained, `held_frames` short.
3. Planted-foot slide ≤ 1 cm after contact lock, measured with `sample` on the result.
4. Side-by-side render, source preview against the candidate, same camera, same frame numbers, at guard, extension, contact and recovery ([visual loop](visual-loop.md)).
5. For a weapon: 0 blade penetration frames, tip path and contact frame compared with the beat sheet.

## Roll-out

1. **Install (ask first).** State repo size, runtime and weights per model, licence terms and the D: path. The user runs `install.cmd`, accepts the body-model terms and registers for the weights themselves.
2. **Probe one export.** One 5–10 s locked-camera clip, ExMR, FBX and BVH. Dump the skeleton (names, rest axes, units, fps, root vs pelvis) into `work/mocap/rgbmocap-probe/`. Fill in the `smplx` preset from this dump, not from this file.
3. **Bridge.** `smplx` preset plus `spine_from`, then `finger_transfer.py`. Extend [test_mocap.py](../scripts/test_mocap.py) with a synthetic SMPL-X-named rig, so the test needs no model.
4. **Pilot one move** on one character, compared against the same move from local video mocap. Keep this route only if spine and fingers measurably improve.
5. Add a row to [motion sources](motion-sources.md) and a link in SKILL.md only after step 4 passes.
