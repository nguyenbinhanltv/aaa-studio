"""VFX loop round 15 (work/vfx-loop/BACKLOG.md item 16): Rin's plunge keeps its prisms to the sides, off the
camera's line, so the column and the landing read.

    python tools/patches/wire-vfx-r15.py            put the changes in
    python tools/patches/wire-vfx-r15.py --remove   take them out again

Why: the plunge stood two pairs of 2.8 m-high prisms on a cross through the landing point: one pair on
the line along her facing, which from her camera (behind her) puts a pane between the camera and Rin
and fills the frame (round 3 board). In the reference (ref-06) the prisms stand to either side and the
middle is one crisp column.

What (src/dualform.ts, plunge()): both pairs on her left and right, 1.8-3.2 m from the landing point and
0.8 m ahead of it, at 1.9 m (was 2.8 m). Column, squares, slam, star and damage unchanged.

Backup before the first run: work/kit/backup-vfx-r15/ (MANIFEST).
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
        "// vfx-r15: prisms to her sides",
        """    shapes.panels(u2.copy(a).addScaledVector(fwd, -1.5), u3.copy(a).addScaledVector(fwd, 1.5), 2, 2.8);
    shapes.panels(u2.copy(a).addScaledVector(side, -1.5), u3.copy(a).addScaledVector(side, 1.5), 2, 2.8);
""",
        """    // vfx-r15: prisms to her sides, off the camera's line and lower, so the column reads (ref-06).
    u1.copy(a).addScaledVector(fwd, 0.8);
    shapes.panels(u2.copy(u1).addScaledVector(side, -3.2), u3.copy(u1).addScaledVector(side, -1.8), 2, 1.9);
    shapes.panels(u2.copy(u1).addScaledVector(side, 1.8), u3.copy(u1).addScaledVector(side, 3.2), 2, 1.9);
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r15")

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
