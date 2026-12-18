"""Create a review packet in a new folder. Never grants approval."""
import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def run(spec, out):
    data = json.loads(spec.read_text("utf-8-sig"))
    root = spec.parent
    if not data["revision"] or not data["step"] or not data["identity"]:
        raise ValueError("Specify revision, step and identity")
    previous = json.loads((root / data["lock"]).read_text("utf8")) if data.get("lock") else None
    if not data.get("views") and not data.get("text_only"):
        raise ValueError("Supply preview views or mark a text-only review")
    fingerprints = {key: digest(root / path) for key, path in data["identity"].items()}
    warnings = []
    if previous:
        for key, value in previous["fingerprints"].items():
            if fingerprints.get(key) != value:
                warnings.append("Changed or missing locked input: " + key)
    report = dict(step=data["step"], revision=data["revision"], fingerprints=fingerprints,
                  identity=data["identity"], warnings=warnings, views={}, status="pending")
    for field in ("self_review", "correction", "retest", "limits"):
        if not data[field].strip():
            raise ValueError(field)
        report[field] = data[field]
    tiles = []
    for label, row in data.get("views", {}).items():
        images = []
        for key in ("reference", "best", "candidate"):
            with Image.open(root / row[key]) as src:
                if "A" not in src.getbands() or src.size != (images[0].size if images else src.size):
                    raise ValueError("Use aligned equal-size RGBA plates")
                images.append(src.convert("RGBA"))
        masks = [np.asarray(im)[:, :, 3] >= 128 for im in images]
        if any(m.all() or not m.any() for m in masks):
            raise ValueError("Need foreground and transparent margins in " + label)
        ref, best, candidate = masks
        def score(mask):
            return float((ref & mask).sum() / (ref | mask).sum())
        loss = score(best) - score(candidate)
        if loss > data.get("max_iou_drop", 0.005):
            warnings.append("Silhouette regression: " + label)
        changed = np.abs(np.asarray(images[1], dtype=float) - np.asarray(images[2], dtype=float))
        visible = best | candidate
        rgb_mae = float(changed[visible, :3].mean())
        if "protected_mask" in row:
            with Image.open(root / row["protected_mask"]) as m:
                if m.size != images[0].size:
                    raise ValueError("Wrong protected mask dimensions")
                region = np.asarray(m.convert("L")) > 127
            if not region.any():
                raise ValueError("Empty protected mask")
            if changed[region].max() > row.get("max_channel_delta", 0):
                warnings.append("Protected pixels changed: " + label)
        report["views"][label] = dict(best_iou=score(best), candidate_iou=score(candidate),
                                      best_to_candidate_rgb_mae=rgb_mae,
                                      hashes={k: digest(root / row[k]) for k in ("reference","best","candidate")})
        delta = np.zeros((*ref.shape, 3), dtype=np.uint8)
        delta[ref & candidate] = [92, 103, 130]
        delta[ref & ~candidate] = [255, 96, 96]
        delta[candidate & ~ref] = [56, 225, 208]
        images.append(Image.fromarray(delta))
        tile = Image.new("RGB", (1280, 356), "#171d2c")
        draw = ImageDraw.Draw(tile)
        for i, (name, im) in enumerate(zip(("REF","BEST","NEW","MISSING red / EXTRA cyan"), images)):
            im.thumbnail((316, 316))
            x = i * 320
            draw.text((x+4, 8), label[:18] + " / " + name, fill="white")
            tile.paste(im, (x + (320-im.width)//2, 34+(316-im.height)//2),
                       im.getchannel("A") if im.mode == "RGBA" else None)
        tiles.append(tile)
    out.mkdir(parents=True, exist_ok=False)
    for index in range(0, len(tiles), 4):
        rows = tiles[index:index+4]
        sheet = Image.new("RGB", (1280, 356*len(rows)))
        for j, tile in enumerate(rows):
            sheet.paste(tile, (0, j*356))
        sheet.save(out / f"preview-{index//4+1}.png")
    (out / "report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), "utf8")
    print(json.dumps(warnings, ensure_ascii=True))
    return 2 if warnings else 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("spec", type=Path)
    parser.add_argument("out", type=Path)
    args = parser.parse_args()
    raise SystemExit(run(args.spec, args.out))
