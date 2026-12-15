"""VFX loop round 11 (work/vfx-loop/BACKLOG.md item 11): Rin's Sovereign air finisher (Sov_Air_2) draws a
deep-blue X of two wide bands with bright edges, turned to the camera.

    python tools/patches/wire-vfx-r11.py            put the changes in
    python tools/patches/wire-vfx-r11.py --remove   take them out again

Why: in the reference (ref-19) the two crossing cuts leave a large X of deep-blue bands with white-hot
edges across the lower half of the frame. Ours fired crossWaves along her facing, so from her camera
(behind her) they were two thin lines flying away.

What (src/dualform.ts, the air hit, stage 2): two camera-facing bands in round 9's deep-blue wave mode,
5 m radius and 1.4 rad sweep each, tilted about 32 degrees either side of level so they cross in an X
between her and the target, the second 50 ms after the first, 0.36 s each. The flying crossWaves stay.
Needs round 9 (arcFacing's `wave`, arc mode 2) and round 1: apply wire-vfx-r1.py and wire-vfx-r9.py first.

Backup before the first run: work/kit/backup-vfx-r11/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

DF = "src/dualform.ts"

SWAPS = [
    (
        DF,
        "// vfx-r11: a deep-blue X",
        """        shapes.crossWaves(u2, fwd, 15, 3);
""",
        """        shapes.crossWaves(u2, fwd, 15, 3);
        // vfx-r11: a deep-blue X of two wide bands facing the camera, crossing between her and the target (ref-19).
        const reachX = Math.min(Math.max(d, 1.5), 4),
          hX = 0.45 + s.alt * 0.4;
        arcFacing(5, Math.PI / 2 + 0.56, 1.4, 0.36, 1.1, hX, reachX, true);
        later(0.05, () => arcFacing(5, Math.PI / 2 - 0.56, 1.4, 0.36, 1.1, hX, reachX, true));
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r11")

def backup():
    if REMOVE or os.path.isdir(BACKUP):
        return
    import hashlib, shutil
    os.makedirs(BACKUP)
    lines = []
    for f in sorted({e[0] for e in SWAPS}):
        src = os.path.join(ROOT, f)
        shutil.copy2(src, os.path.join(BACKUP, os.path.basename(f)))
        lines.append("%s  %s" % (hashlib.md5(open(src, "rb").read()).hexdigest(), f))
    open(os.path.join(BACKUP, "MANIFEST"), "w").write("\n".join(lines) + "\n")

def swap(path, marker, old, new):
    full = os.path.join(ROOT, path)
    raw = io.open(full, encoding="utf-8", newline="").read()
    nl = "\r\n" if "\r\n" in raw else "\n"
    s = raw.replace("\r\n", "\n")
    if REMOVE:
        if new not in s:
            return
        old, new = new, old
    elif marker in s:
        return
    if s.count(old) != 1:
        sys.exit("%s: expected one %r, found %d" % (path, old, s.count(old)))
    io.open(full, "w", encoding="utf-8", newline="").write(s.replace(old, new).replace("\n", nl))
    done.append(path + ": " + marker.splitlines()[0])

backup()
for entry in (reversed(SWAPS) if REMOVE else SWAPS):
    swap(*entry)
print("\n".join(done) if done else ("nothing to remove" if REMOVE else "already wired"))
