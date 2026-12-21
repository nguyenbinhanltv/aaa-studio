"""Tile numbered frames (<name>_NN.jpg, as tools/capture.mjs writes them) into one contact sheet per clip.
Usage: python pipelines/blender/stitch.py <frames dir> [clip ...]"""
import sys, os, re, glob
from PIL import Image, ImageDraw

folder = sys.argv[1]
names = sys.argv[2:] or sorted({re.match(r"(.+)_(front|side|top|back)_", os.path.basename(p)).group(1)
                                for p in glob.glob(os.path.join(folder, "*_f*.png"))})
for name in names:
    rows = []
    for view in ("front", "side", "top", "back"):
        files = sorted(glob.glob(os.path.join(folder, f"{name}_{view}_*.png")))
        if files:
            rows.append(files)
    if not rows:
        continue
    w, h = Image.open(rows[0][0]).size
    sheet = Image.new("RGB", (w * max(len(r) for r in rows), h * len(rows)), (20, 20, 24))
    draw = ImageDraw.Draw(sheet)
    for j, row in enumerate(rows):
        for i, f in enumerate(row):
            sheet.paste(Image.open(f).convert("RGB"), (i * w, j * h))
            draw.text((i * w + 6, j * h + 4), re.search(r"_f(\d+)", f).group(1), fill=(255, 230, 120))
    out = os.path.join(folder, name + ".jpg")
    sheet.save(out, quality=88)
    print(out, sheet.size)
