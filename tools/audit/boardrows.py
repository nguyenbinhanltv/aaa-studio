import sys, glob
from PIL import Image, ImageDraw
src, out, names = sys.argv[1], sys.argv[2], sys.argv[3].split(",")
rows = []
for n in names:
    fs = sorted(glob.glob(f"{src}/{n}_[0-9][0-9]_f*.png"))
    ims = [Image.open(f).convert("RGB") for f in fs]
    row = Image.new("RGB", (sum(i.width for i in ims), ims[0].height))
    x = 0
    for f, i in zip(fs, ims):
        row.paste(i, (x, 0)); ImageDraw.Draw(row).text((x + 6, 4), f"{n} f{int(f[-7:-4])}", fill=(255, 230, 90)); x += i.width
    rows.append(row)
w = max(r.width for r in rows)
sheet = Image.new("RGB", (w, sum(r.height for r in rows)))
y = 0
for r in rows: sheet.paste(r, (0, y)); y += r.height
k = min(1.0, 2000 / w); sheet = sheet.resize((int(w * k), int(sheet.height * k))); sheet.save(out, quality=86); print(out, sheet.size)
