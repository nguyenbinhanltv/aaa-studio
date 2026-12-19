"""Read-only diagnostics. No network, rendering, approval or asset extraction."""
import argparse
import json
import math
from pathlib import Path


def silhouette(clean, target, take, threshold, protected=None, roi=None, gap=None):
    import numpy as np
    from PIL import Image
    if not 1 <= threshold <= 255:
        raise ValueError("threshold must be 1..255")

    def load(path, mode):
        with Image.open(path) as im:
            if im.format != "PNG" or getattr(im, "n_frames", 1) != 1:
                raise ValueError("Expected single-frame PNG")
            if "transparency" in im.info or ("A" in im.getbands() and im.getchannel("A").getextrema() != (255, 255)):
                raise ValueError("Composite over the same background before measuring")
            return np.asarray(im.convert(mode), dtype=np.int16)

    base = load(clean, "RGB")
    def changed(path):
        rgb = load(path, "RGB")
        if rgb.shape != base.shape:
            raise ValueError("Mismatched frame dimensions")
        return np.max(np.abs(rgb - base), axis=2) >= threshold

    def mask(path, name):
        region = load(path, "L") >= 128
        if region.shape != base.shape[:2] or not region.any():
            raise ValueError(f"Expected a non-empty {name} region matching the frame")
        return region

    a, b = changed(target), changed(take)
    # Protected gameplay cues can sit outside the effect ROI.
    protected_fraction = float(b[mask(protected, "protected")].mean()) if protected else None
    valid = mask(roi, "comparison") if roi else np.ones_like(a)
    a &= valid
    b &= valid
    union = int((a | b).sum())
    offset = None
    if a.any() and b.any():
        offset = (np.argwhere(b).mean(0) - np.argwhere(a).mean(0))[::-1].tolist()
    result = dict(width=base.shape[1], height=base.shape[0], threshold=threshold,
                  compared_pixels=int(valid.sum()), target_pixels=int(a.sum()), take_pixels=int(b.sum()),
                  missing_pixels=int((a & ~b).sum()), extra_pixels=int((b & ~a).sum()),
                  intersection_over_union=int((a & b).sum()) / union if union else None,
                  centroid_shift_xy_px=offset)
    if protected:
        result["protected_changed_fraction"] = protected_fraction
    if gap:
        region = mask(gap, "gap") & valid
        if not region.any():
            raise ValueError("Gap does not intersect the comparison region")
        result["gap"] = dict(pixels=int(region.sum()), target_fraction=float(a[region].mean()),
                             take_fraction=float(b[region].mean()),
                             newly_filled_fraction=float((b & ~a)[region].mean()))
    return result


def timing(before, after, fps):
    if not math.isfinite(fps) or fps <= 0:
        raise ValueError("Expected positive finite clip fps")
    if not all(isinstance(x, dict) and x for x in (before, after)):
        raise ValueError("Expected two non-empty measure reports")
    rows = {}
    fields = ("birth", "peak", "end")
    for layer in sorted(before.keys() | after.keys()):
        pair = [r.get(layer) for r in (before, after)]
        if any(m is None or (isinstance(m, dict) and m.get("missing")) for m in pair):
            rows[layer] = dict(unknown="missing")
            continue
        for m in pair:
            if not isinstance(m, dict) or type(m.get("shared")) is not bool:
                raise ValueError("Expected measure.mjs records")
            times = [m.get(k) for k in fields]
            if any(type(t) is not int or t < 0 for t in times) or times != sorted(times):
                raise ValueError("Expected ordered nonnegative clip frames")
        if any(m["shared"] for m in pair):
            rows[layer] = dict(unknown="shared")
            continue
        delta = {k: pair[1][k] - pair[0][k] for k in fields}
        rows[layer] = dict(frames=delta, ms={k: round(v*1000/fps, 3) for k, v in delta.items()})
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="mode", required=True)
    image = commands.add_parser("image")
    for name in ("clean", "target", "take"):
        image.add_argument(name, type=Path)
    image.add_argument("--threshold", type=int, required=True)
    image.add_argument("--protected", type=Path)
    image.add_argument("--roi", type=Path, help="White pixels define the common comparison area")
    image.add_argument("--gap", type=Path, help="White pixels identify a deliberate opening")
    time = commands.add_parser("time")
    time.add_argument("before", type=Path)
    time.add_argument("after", type=Path)
    time.add_argument("--fps", type=float, required=True)
    args = parser.parse_args()
    if args.mode == "image":
        result = silhouette(args.clean, args.target, args.take, args.threshold, args.protected,
                            args.roi, args.gap)
    else:
        result = timing(json.loads(args.before.read_text("utf-8-sig")),
                        json.loads(args.after.read_text("utf-8-sig")), args.fps)
    print(json.dumps(result, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
