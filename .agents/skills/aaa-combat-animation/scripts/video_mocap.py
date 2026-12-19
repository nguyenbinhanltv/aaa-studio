"""Local single-camera video -> cleaned 3D joint motion. Python + NumPy, SciPy, Pillow, FFmpeg.

estimate task.json out   video -> landmarks.json + overlay.mp4 (needs mediapipe and a pose_landmarker .task model)
clean    task.json out   landmarks.json -> motion.json + report.json + preview.mp4 + sheet.png
preview  motion.json out stick-figure review of any motion.json

landmarks.json (estimator-neutral): names, size [w,h], fps, frames [{pts, image [[x_px,y_px,vis]]|null,
world [[x,y,z,vis]]|null}]. world is camera-aligned metres, x right, y down, z away from camera, origin
between the hips. motion.json: Blender world, Z up, front -Y, left +X, metres, uniform fps, null = unknown.
"""
from pathlib import Path
import hashlib
import json
import subprocess
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.signal import butter, filtfilt

SIDE = ["shoulder", "elbow", "wrist", "index", "pinky", "thumb", "hip", "knee", "ankle", "heel", "toe"]
NAMES = ["nose", "ear.L", "ear.R"] + [f"{k}.{s}" for s in "LR" for k in SIDE]
JOINTS = ["hips", "neck"] + NAMES
MEDIAPIPE = dict(nose=0, ear=(7, 8), shoulder=(11, 12), elbow=(13, 14), wrist=(15, 16), pinky=(17, 18),
                 index=(19, 20), thumb=(21, 22), hip=(23, 24), knee=(25, 26), ankle=(27, 28), heel=(29, 30),
                 toe=(31, 32))
EDGES = [("hips", "hip.L"), ("hips", "hip.R"), ("hips", "neck"), ("neck", "nose"), ("neck", "ear.L"),
         ("neck", "ear.R")] + [e for s in "LR" for e in [
         ("neck", f"shoulder.{s}"), (f"shoulder.{s}", f"elbow.{s}"), (f"elbow.{s}", f"wrist.{s}"),
         (f"wrist.{s}", f"index.{s}"), (f"wrist.{s}", f"pinky.{s}"), (f"wrist.{s}", f"thumb.{s}"),
         (f"hip.{s}", f"knee.{s}"), (f"knee.{s}", f"ankle.{s}"), (f"ankle.{s}", f"heel.{s}"),
         (f"ankle.{s}", f"toe.{s}")]]
SWAPS = [["elbow", "wrist", "index", "pinky", "thumb"], ["knee", "ankle", "heel", "toe"]]
DRAW = [e for e in EDGES if e[0] != "neck" or e[1].startswith("shoulder")] + [("neck", "nose")]
IMAGE_EDGES = [e for e in EDGES if e[0] in NAMES] + [("shoulder.L", "shoulder.R"), ("hip.L", "hip.R"),
               ("shoulder.L", "hip.L"), ("shoulder.R", "hip.R")]


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def probe(src):
    info = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
        "stream=width,height,r_frame_rate:frame=best_effort_timestamp_time", "-of", "json", str(src)]))
    st = info["streams"][0]
    times = [float(f["best_effort_timestamp_time"]) for f in info["frames"]]
    if not times or any(b <= a for a, b in zip(times, times[1:])):
        raise ValueError("Missing or nonmonotonic presentation times")
    num, den = map(float, st["r_frame_rate"].split("/"))
    return int(st["width"]), int(st["height"]), num / den, times


def encoder(path, w, h, fps):
    return subprocess.Popen(["ffmpeg", "-v", "error", "-n", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}",
        "-r", f"{fps:.6f}", "-i", "-", "-an", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        str(path)], stdin=subprocess.PIPE)


def estimate(cfg, out):
    import mediapipe as mp
    from mediapipe.tasks import python as mpt
    from mediapipe.tasks.python import vision
    src, model = Path(cfg["source"]).resolve(strict=True), Path(cfg["model"]).resolve(strict=True)
    w, h, fps, times = probe(src)
    limit = float(cfg.get("max_seconds", 20))
    if times[-1] - times[0] > limit:
        raise ValueError(f"Clip longer than max_seconds={limit}; trim it first")
    opts = vision.PoseLandmarkerOptions(base_options=mpt.BaseOptions(model_asset_path=str(model)),
        running_mode=vision.RunningMode.VIDEO, num_poses=1,
        min_pose_detection_confidence=float(cfg.get("detect", .5)),
        min_pose_presence_confidence=float(cfg.get("presence", .5)),
        min_tracking_confidence=float(cfg.get("track", .5)))
    dec = subprocess.Popen(["ffmpeg", "-v", "error", "-i", str(src), "-map", "0:v:0", "-fps_mode", "passthrough",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    enc = encoder(out / "overlay.mp4", w, h, fps)
    order = [(n, MEDIAPIPE[n] if n == "nose" else MEDIAPIPE[n.split(".")[0]]["LR".index(n[-1])]) for n in NAMES]
    rows, last = [], -1
    with vision.PoseLandmarker.create_from_options(opts) as marker:
        for t in times:
            buf = dec.stdout.read(w * h * 3)
            if len(buf) != w * h * 3:
                raise ValueError("Decoded frame count is lower than the timestamp count")
            rgb = np.frombuffer(buf, np.uint8).reshape(h, w, 3)
            ms = max(last + 1, int(round((t - times[0]) * 1000)))
            last = ms
            res = marker.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb.copy()), ms)
            row = dict(pts=t, image=None, world=None)
            if res.pose_landmarks:
                im, wl = res.pose_landmarks[0], res.pose_world_landmarks[0]
                row["image"] = [[im[i].x * w, im[i].y * h, float(im[i].visibility)] for _, i in order]
                row["world"] = [[wl[i].x, wl[i].y, wl[i].z, float(im[i].visibility)] for _, i in order]
            rows.append(row)
            frame = Image.fromarray(rgb)
            if row["image"]:
                draw_image(ImageDraw.Draw(frame), dict(zip(NAMES, row["image"])), max(2, w // 320))
            enc.stdin.write(frame.tobytes())
    dec.wait()
    enc.stdin.close()
    if enc.wait() or dec.returncode:
        raise RuntimeError("FFmpeg failed")
    meta = dict(source=str(src), source_sha256=sha(src), size=[w, h], fps=fps, names=NAMES,
                estimator=dict(name="mediapipe-pose-landmarker", version=getattr(mp, "__version__", "?"),
                               model=str(model), model_sha256=sha(model)), frames=rows)
    (out / "landmarks.json").write_text(json.dumps(meta), "utf8")
    found = sum(r["world"] is not None for r in rows)
    print(json.dumps(dict(frames=len(rows), detected=found, overlay=str(out / "overlay.mp4"))))


def draw_image(d, pts, r):
    for a, b in IMAGE_EDGES:
        if a in pts and b in pts and min(pts[a][2], pts[b][2]) > .5:
            d.line([tuple(pts[a][:2]), tuple(pts[b][:2])], fill=(255, 220, 60) if a[-1] == "L" else (60, 200, 255),
                   width=r)
    for n, (x, y, v) in pts.items():
        d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 80, 80) if v < .5 else (255, 255, 255))


def cols(*names):
    return [JOINTS.index(n) for n in names]


def resample(times, data, fps, max_gap, step):
    """Uniform-rate linear resample; gaps longer than max_gap stay NaN."""
    grid = np.arange(times[0], times[-1] + 1e-9, 1 / fps)
    out = np.full((len(grid),) + data.shape[1:], np.nan)
    flat, res = data.reshape(len(times), -1), out.reshape(len(grid), -1)
    for c in range(flat.shape[1]):
        ok = np.isfinite(flat[:, c])
        if ok.sum() < 2:
            continue
        t, v = times[ok], flat[ok, c]
        k = np.clip(np.searchsorted(t, grid), 1, len(t) - 1)
        span = t[k] - t[k - 1]
        exact = np.isclose(grid, t[k - 1], atol=1e-6) | np.isclose(grid, t[k], atol=1e-6)
        good = (grid >= t[0] - 1e-6) & (grid <= t[-1] + 1e-6) & ((span <= max_gap + step * 1.01) | exact)
        a = np.where(span > 0, (grid - t[k - 1]) / np.where(span > 0, span, 1), 0)
        res[good, c] = (v[k - 1] + a * (v[k] - v[k - 1]))[good]
    return grid, out


def lowpass(x, fps, cutoff):
    if cutoff <= 0 or cutoff >= fps / 2:
        return x
    b, a = butter(2, cutoff / (fps / 2))
    y = x.copy()
    for c in range(x.shape[1]):
        ok = np.isfinite(x[:, c])
        edges = np.flatnonzero(np.diff(np.r_[0, ok.astype(int), 0]))
        for s, e in zip(edges[::2], edges[1::2]):
            if e - s > 3 * max(len(a), len(b)):
                y[s:e, c] = filtfilt(b, a, x[s:e, c])
    return y


def runs(mask):
    edges = np.flatnonzero(np.diff(np.r_[0, mask.astype(int), 0]))
    return [(int(s), int(e)) for s, e in zip(edges[::2], edges[1::2])]


def level(raw, cfg):
    """Per camera segment (split at cfg cuts): rotate camera pitch out, then join root travel across cuts."""
    n = len(raw)
    cuts = sorted(int(c) for c in cfg.get("cuts", []) if 0 < int(c) < n)
    pitch = cfg.get("camera_pitch_deg", 0)
    out, last = [], None
    for k, (a, b) in enumerate(zip([0] + cuts, cuts + [n])):
        seg = [i for i in range(a, b) if np.isfinite(raw[i, 0]).all()]
        value = pitch[k] if isinstance(pitch, list) else pitch
        if value == "torso" and seg:
            up = np.nanmedian([(raw[i, 1] - raw[i, 0]) / np.linalg.norm(raw[i, 1] - raw[i, 0]) for i in seg], 0)
            phi = float(np.arctan2(up[1], up[2]))
        else:
            phi = 0. if value == "torso" else -np.radians(float(value or 0))
        c, s = np.cos(phi), np.sin(phi)
        rot = np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
        raw[a:b] = raw[a:b] @ rot.T
        if seg and last is not None:
            raw[a:b] += last - raw[seg[0], 0]
        if seg:
            last = raw[seg[-1], 0].copy()
        out.append(dict(frames=[a, b], pitch_deg=round(float(-np.degrees(phi)), 2), detected=len(seg)))
    return out


def reject(raw, cfg):
    """Drop frames whose torso leans past max_torso_tilt_deg or whose limb lengths stray from the clip median."""
    tilt_max, seg_max = cfg.get("max_torso_tilt_deg", 45), float(cfg.get("max_segment_error", .4))
    pairs = [("hip.L", "knee.L"), ("hip.R", "knee.R"), ("knee.L", "ankle.L"), ("knee.R", "ankle.R"),
             ("shoulder.L", "elbow.L"), ("shoulder.R", "elbow.R"), ("hips", "neck")]
    seg = np.stack([np.linalg.norm(raw[:, JOINTS.index(a)] - raw[:, JOINTS.index(b)], axis=1) for a, b in pairs], 1)
    err = np.nanmedian(np.abs(seg / np.nanmedian(seg, 0) - 1), 1)
    up = raw[:, 1] - raw[:, 0]
    tilt = np.degrees(np.arccos(np.clip(up[:, 2] / np.linalg.norm(up, axis=1), -1, 1)))
    bad = np.isfinite(raw[:, 0, 0]) & ((err > seg_max) | (tilt > float(tilt_max) if tilt_max is not None else False))
    raw[bad] = np.nan
    return [int(i) for i in np.flatnonzero(bad)]


def unswap(raw, penalty):
    """Viterbi over keep/swap per limb group: least total joint travel, penalty per swapped frame."""
    seq = [i for i in range(len(raw)) if np.isfinite(raw[i, 0]).all()]
    fixed = []
    for group in SWAPS:
        L, R = cols(*[g + ".L" for g in group]), cols(*[g + ".R" for g in group])

        def at(i, state):
            return raw[i, R + L] if state else raw[i, L + R]
        if len(seq) < 2:
            continue
        cost, back = np.array([0., penalty]), []
        for a, b in zip(seq, seq[1:]):
            both = np.isfinite(raw[[a, b]][:, L + R, 0]).all(0)
            use = np.r_[both[:len(L)] & both[len(L):], both[:len(L)] & both[len(L):]]
            step = np.empty((2, 2))
            for x in (0, 1):
                for y in (0, 1):
                    d = np.linalg.norm(at(b, y) - at(a, x), axis=1)
                    step[x, y] = cost[x] + d[use].sum() + penalty * y
            back.append(step.argmin(0))
            cost = step.min(0)
        state = [int(cost.argmin())]
        for ptr in reversed(back):
            state.append(int(ptr[state[-1]]))
        state.reverse()
        for i, st in zip(seq, state):
            if st:
                raw[i, L], raw[i, R] = raw[i, R].copy(), raw[i, L].copy()
                fixed.append(dict(frame=i, group=group[0]))
    return fixed


def clean(cfg, out):
    src = json.loads(Path(cfg["landmarks"]).read_text("utf-8-sig"))
    if src["names"] != NAMES:
        raise ValueError("Unexpected landmark names; write an adapter to the documented schema")
    w, h = src["size"]
    fps = float(cfg.get("fps", min(60, round(src["fps"]))))
    vis_min, max_gap = float(cfg.get("min_visibility", .5)), float(cfg.get("max_gap", .2))
    hfov = np.radians(float(cfg.get("hfov_deg", 60)))
    f = w / 2 / np.tan(hfov / 2)
    times = np.array([r["pts"] for r in src["frames"]])
    times -= times[0]
    n = len(times)
    raw = np.full((n, len(JOINTS), 3), np.nan)
    root_mode = cfg.get("root", "camera")
    if root_mode not in ("camera", "screen", "inplace"):
        raise ValueError("root must be camera, screen or inplace")
    depth, across = np.full(n, np.nan), np.full(n, np.nan)
    pairs = [("shoulder.L", "hip.L"), ("shoulder.R", "hip.R"), ("hip.L", "knee.L"), ("hip.R", "knee.R"),
             ("knee.L", "ankle.L"), ("knee.R", "ankle.R"), ("shoulder.L", "shoulder.R"), ("hip.L", "hip.R")]
    for i, r in enumerate(src["frames"]):
        if not r["world"] or not r["image"]:
            continue
        wl, im = np.array(r["world"], float), np.array(r["image"], float)
        world = np.stack([wl[:, 0], wl[:, 2], -wl[:, 1]], 1)
        world[wl[:, 3] < vis_min] = np.nan
        mid = (world[NAMES.index("hip.L")] + world[NAMES.index("hip.R")]) / 2
        if not np.isfinite(mid).all():
            continue
        world -= mid
        num = den = 0.
        for a, b in pairs:
            ia, ib = NAMES.index(a), NAMES.index(b)
            if min(im[ia, 2], im[ib, 2]) < vis_min:
                continue
            perp = np.hypot(wl[ia, 0] - wl[ib, 0], wl[ia, 1] - wl[ib, 1])
            num, den = num + perp, den + np.hypot(*(im[ia, :2] - im[ib, :2]))
        root = np.zeros(3)
        u, v = (im[NAMES.index("hip.L"), :2] + im[NAMES.index("hip.R"), :2]) / 2
        across[i] = u - w / 2
        if den >= 20:
            depth[i] = f * num / den
        if root_mode == "camera":
            if den < 20:
                continue
            z = depth[i]
            root = np.array([(u - w / 2) * z / f, z, -(v - h / 2) * z / f])
        raw[i, 2:] = world + root
        raw[i, 0] = root
        raw[i, 1] = (raw[i, JOINTS.index("shoulder.L")] + raw[i, JOINTS.index("shoulder.R")]) / 2
    if root_mode == "screen":
        z = float(np.nanmedian(depth)) if np.isfinite(depth).any() else 4.
        ok = np.isfinite(raw[:, 0, 0])
        raw[ok, :, 0] += (across[ok] * z / f)[:, None]
    for a, b in cfg.get("ignore", []):
        raw[int(a):int(b)] = np.nan
    pitches = level(raw, cfg)
    rejected = reject(raw, cfg)
    swapped = unswap(raw, float(cfg.get("swap_penalty_m", .1)))
    step = float(np.median(np.diff(times))) if n > 1 else 1 / fps
    grid, pos = resample(times, raw, fps, max_gap, step)
    m = len(grid)
    unknown_before = np.isnan(raw[..., 0]).sum(0)
    flat = pos.reshape(m, -1)
    body = lowpass(flat, fps, float(cfg.get("cutoff_hz", 6))).reshape(m, len(JOINTS), 3)
    rel = body - body[:, :1]
    root = body[:, 0].copy()
    rc = float(cfg.get("root_cutoff_hz", 3))
    root[:, 1:2] = lowpass(pos[:, 0, 1:2], fps, rc)
    pos = rel + root[:, None]
    lengths, spread = {}, {}
    for a, b in EDGES:
        d = np.linalg.norm(pos[:, JOINTS.index(b)] - pos[:, JOINTS.index(a)], axis=1)
        d = d[np.isfinite(d)]
        lengths[(a, b)] = float(np.median(d)) if len(d) else np.nan
        spread[f"{a}>{b}"] = round(float(np.std(d) / np.median(d)), 3) if len(d) else None
    for a, b in EDGES:
        if b.endswith(".L"):
            mirror = (a.replace(".L", ".R"), b.replace(".L", ".R"))
            lengths[(a, b)] = lengths[mirror] = float(np.nanmean([lengths[(a, b)], lengths[mirror]]))
    fixed = pos.copy()
    for a, b in EDGES:
        ia, ib = JOINTS.index(a), JOINTS.index(b)
        d = pos[:, ib] - pos[:, ia]
        fixed[:, ib] = fixed[:, ia] + d / np.linalg.norm(d, axis=1, keepdims=True) * lengths[(a, b)]
    pos = fixed
    if root_mode != "camera":
        sole = np.nanmin(pos[:, cols("ankle.L", "ankle.R", "heel.L", "heel.R", "toe.L", "toe.R"), 2], axis=1)
        known = np.isfinite(sole) & np.isfinite(pos[:, 0, 0])
        if known.any():
            t = np.arange(m)
            lift = np.interp(t, t[known], -sole[known])
            lift = lowpass(lift[:, None], fps, float(cfg.get("ground_cutoff_hz", 3)))[:, 0]
            pos[..., 2] += lift[:, None]
    feet = {s: cols(f"heel.{s}", f"toe.{s}") for s in "LR"}
    low = {s: np.nanmin(pos[:, feet[s], 2], axis=1) for s in "LR"}
    lowpt = {s: pos[np.arange(m), np.array(feet[s])[np.argmin(np.nan_to_num(pos[:, feet[s], 2], nan=1e9), axis=1)]]
             for s in "LR"}
    speed = {s: np.r_[np.nan, np.linalg.norm(np.diff(lowpt[s], axis=0), axis=1) * fps] for s in "LR"}
    cand = np.concatenate([lowpt[s][(speed[s] < .3) & np.isfinite(speed[s])] for s in "LR"])
    tilt, plane = 0., None
    if len(cand) >= 10 and np.ptp(cand[:, 1]) >= float(cfg.get("tilt_min_depth_m", 1)):
        slope, icept = np.polyfit(cand[:, 1], cand[:, 2], 1)
        angle = float(np.degrees(np.arctan(slope)))
        resid = cand[:, 2] - (slope * cand[:, 1] + icept)
        if abs(angle) <= float(cfg.get("max_tilt_deg", 20)):
            c, si = np.cos(np.radians(angle)), np.sin(np.radians(angle))
            rot = np.array([[1, 0, 0], [0, c, si], [0, -si, c]])
            pos, cand = pos @ rot.T, cand @ rot.T
            tilt, plane = angle, dict(points=len(cand), depth_span_m=round(float(np.ptp(cand[:, 1])), 3),
                                      residual_m=round(float(np.std(resid)), 4))
    ground = float(np.median(cand[:, 2])) if len(cand) >= 10 else float(np.nanpercentile(
        np.minimum(low["L"], low["R"]), 5))
    pos[..., 2] -= ground
    if cfg.get("yaw_deg"):
        a = np.radians(float(cfg["yaw_deg"]))
        pos = pos @ np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]]).T
    contacts, slides = {}, {}
    hmax, vmax = float(cfg.get("contact_height", .07)), float(cfg.get("contact_speed", .5))
    blend = max(1, round(float(cfg.get("lock_blend_s", .08)) * fps))
    for s in "LR":
        ia, foot = JOINTS.index(f"ankle.{s}"), cols(f"ankle.{s}", f"heel.{s}", f"toe.{s}")
        lowz = np.nanmin(pos[:, feet[s], 2], axis=1)
        hv = np.r_[np.nan, np.linalg.norm(np.diff(pos[:, ia, :2], axis=0), axis=1) * fps]
        mask = (lowz < hmax) & (hv < vmax)
        for a, b in runs(~mask):
            if 0 < a and b < m and b - a <= 2:
                mask[a:b] = True
        spans = [(a, b) for a, b in runs(mask) if b - a >= max(2, round(.08 * fps))]
        contacts[s] = spans
        before = [float(np.nanmax(np.linalg.norm(pos[a:b, ia, :2] - np.nanmedian(pos[a:b, ia, :2], 0), axis=1)))
                  for a, b in spans]
        if cfg.get("lock_feet", True) and spans:
            weight, anchor = np.zeros(m), np.zeros((m, 2))
            for a, b in spans:
                lo, hi = max(0, a - blend), min(m, b + blend)
                ramp = np.ones(hi - lo)
                for k in range(lo, hi):
                    gap = (a - k) if k < a else (k - b + 1) if k >= b else 0
                    ramp[k - lo] = .5 + .5 * np.cos(np.pi * min(1, gap / (blend + 1))) if gap > 0 else 1
                take = ramp > weight[lo:hi]
                weight[lo:hi] = np.maximum(weight[lo:hi], ramp)
                anchor[lo:hi][take] = np.nanmedian(pos[a:b, ia, :2], 0)
            off = (anchor - pos[:, ia, :2]) * weight[:, None]
            pos[:, foot, :2] += np.nan_to_num(off)[:, None]
        after = [float(np.nanmax(np.linalg.norm(pos[a:b, ia, :2] - np.nanmedian(pos[a:b, ia, :2], 0), axis=1)))
                 for a, b in spans]
        slides[s] = dict(before_m=[round(x, 4) for x in before], after_m=[round(x, 4) for x in after])
        under = np.nanmin(pos[:, foot, 2], axis=1)
        pos[:, foot, 2] -= np.minimum(np.nan_to_num(under, nan=0), 0)[:, None]
    unknown = {j: [list(r) for r in runs(np.isnan(pos[:, i, 0]))] for i, j in enumerate(JOINTS)}
    warnings = []
    if np.isnan(pos[:, 0, 0]).mean() > .1:
        warnings.append("More than 10% of frames have no body; inspect overlay.mp4")
    if rejected:
        warnings.append(f"{len(rejected)} frames rejected as implausible (torso tilt or limb lengths)")
    if swapped:
        warnings.append(f"{len(swapped)} left/right swaps corrected; check those frames on the overlay")
    if root_mode == "camera" and np.isfinite(depth).any():
        d = depth[np.isfinite(depth)]
        if np.ptp(d) > .5 * np.median(d):
            warnings.append("Large depth change: camera-based root travel along Y is least reliable")
    if not plane:
        warnings.append("Camera pitch not fitted (planted feet span under tilt_min_depth_m in depth); camera assumed level")
    motion = dict(version=1, fps=fps, space="Blender world: Z up, front -Y, left +X, metres", joints=JOINTS,
                  frames=[[None if not np.isfinite(p).all() else [round(float(c), 5) for c in p] for p in fr]
                          for fr in pos], contacts=contacts, nose_pitch_deg=float(cfg.get("nose_pitch_deg", 15)),
                  source=dict(landmarks=str(Path(cfg["landmarks"]).resolve()), video=src.get("source"),
                              video_sha256=src.get("source_sha256"), estimator=src.get("estimator")))
    report = dict(frames_in=n, frames_out=m, fps=fps, root=root_mode, hfov_deg=float(np.degrees(hfov)),
                  cutoff_hz=float(cfg.get("cutoff_hz", 6)), root_cutoff_hz=rc, unknown_input=dict(
                      zip(JOINTS, map(int, unknown_before))), unknown_output={k: v for k, v in unknown.items() if v},
                  camera_segments=pitches, rejected_frames=rejected, swaps=swapped, bone_length_cv=spread, tilt_deg=round(tilt, 2), plane=plane,
                  ground_offset_m=round(ground, 4), contacts=contacts, foot_slide=slides,
                  depth_m=None if not np.isfinite(depth).any() else dict(
                      median=round(float(np.nanmedian(depth)), 3), min=round(float(np.nanmin(depth)), 3),
                      max=round(float(np.nanmax(depth)), 3)), warnings=warnings)
    (out / "motion.json").write_text(json.dumps(motion), "utf8")
    (out / "report.json").write_text(json.dumps(report, indent=1), "utf8")
    preview_motion(motion, out)
    print(json.dumps(dict(frames=m, warnings=warnings, contacts={k: len(v) for k, v in contacts.items()})))


def preview_motion(motion, out, size=(960, 540)):
    pos = np.array([[[np.nan] * 3 if p is None else p for p in fr] for fr in motion["frames"]], float)
    names = motion["joints"]
    ok = np.isfinite(pos).all(-1)
    if not ok.any():
        raise ValueError("No known joints to preview")
    rel = pos - pos[:, :1]
    w, h = size
    reach = np.nanmax(np.abs(rel[..., :2])) if np.isfinite(rel).any() else .5
    span = max(2 * reach, np.nanmax(pos[..., 2]), 1.) * 1.2
    scale = min(w / 2, h) / span
    contact = {s: np.zeros(len(pos), bool) for s in "LR"}
    for s, spans in motion.get("contacts", {}).items():
        for a, b in spans:
            contact[s][a:b] = True
    centre = pos[:, 0].copy()
    for i in range(len(centre)):
        if not np.isfinite(centre[i]).all():
            centre[i] = centre[i - 1] if i else np.nanmean(pos[:, 0], 0)

    def project(p, view, i):
        x = p[0] - centre[i][0] if view == 0 else -(p[1] - centre[i][1])
        return (w / 4 + view * w / 2 + x * scale, h * .92 - p[2] * scale)

    frames = []
    enc = encoder(out / "preview.mp4", w, h, motion["fps"])
    for i, fr in enumerate(pos):
        im = Image.new("RGB", size, (21, 25, 38))
        d = ImageDraw.Draw(im)
        for view in (0, 1):
            d.line([(view * w / 2, h * .92), ((view + 1) * w / 2, h * .92)], fill=(70, 80, 100), width=2)
            c = centre[i][view]
            for g in np.arange(np.floor((c - span) * 2) / 2, c + span, .5):
                x = w / 4 + view * w / 2 + (g - c) * scale * (1 if view == 0 else -1)
                if view * w / 2 < x < (view + 1) * w / 2:
                    d.line([(x, h * .92), (x, h * .92 + 8)], fill=(110, 120, 140), width=2)
            d.text((view * w / 2 + 8, 8), ["front view", "side view, front to the right"][view] + f"  frame {i}", fill=(200, 200, 210))
            for a, b in DRAW:
                ia, ib = names.index(a), names.index(b)
                if np.isfinite(fr[ia]).all() and np.isfinite(fr[ib]).all():
                    col = (255, 220, 60) if b.endswith(".L") else (60, 200, 255) if b.endswith(".R") else (230, 230, 230)
                    d.line([project(fr[ia], view, i), project(fr[ib], view, i)], fill=col, width=3)
            for s in "LR":
                ia = names.index(f"ankle.{s}")
                if contact[s][i] and np.isfinite(fr[ia]).all():
                    x, y = project(fr[ia], view, i)
                    d.ellipse([x - 6, y - 6, x + 6, y + 6], outline=(255, 70, 70), width=2)
        d.line([(w / 2, 0), (w / 2, h)], fill=(60, 60, 70))
        enc.stdin.write(im.tobytes())
        frames.append(im)
    enc.stdin.close()
    if enc.wait():
        raise RuntimeError("FFmpeg failed")
    pick = sorted(set(np.linspace(0, len(frames) - 1, 6).round().astype(int)))
    sheet = Image.new("RGB", (320 * len(pick), 180))
    for j, k in enumerate(pick):
        sheet.paste(frames[k].resize((320, 180)), (320 * j, 0))
    sheet.save(out / "sheet.png")


if __name__ == "__main__":
    op, source, folder = sys.argv[1:]
    dest = Path(folder).resolve()
    dest.mkdir(parents=True, exist_ok=False)
    data = json.loads(Path(source).read_text("utf-8-sig"))
    {"estimate": estimate, "clean": clean, "preview": preview_motion}[op](data, dest)
