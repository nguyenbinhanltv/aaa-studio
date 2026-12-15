"""VFX loop round 63: a denser middle layer of stars on the galaxy suit.

    python tools/patches/wire-vfx-r63.py            put the changes in
    python tools/patches/wire-vfx-r63.py --remove   take them out again

r62's 11 and 28 cm stars finally read at the floating shot, but sparse; the clip's figure is thick with points. A third
layer at 6.5 cm cells, a quarter of them lit, fills in between.
Backup before the first run: work/kit/backup-vfx-r63/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

RF = "src/rinforms.ts"
SWAPS = [
    (RF,
     'gStars(gp,15.,.75,gt*1.3)*2.5 // vfx-r63',
     '(gStars(gp,9.,.72,gt)*3.+gStars(gp,3.6,.86,gt*.7)*5.);',
     '(gStars(gp,9.,.72,gt)*3.+gStars(gp,3.6,.86,gt*.7)*5.\n   +gStars(gp,15.,.75,gt*1.3)*2.5 // vfx-r63: a denser middle layer\n  );'),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r63")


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
        sys.exit("%s: expected one %r, found %d" % (path, old[:90], s.count(old)))
    io.open(full, "w", encoding="utf-8", newline="").write(s.replace(old, new).replace("\n", nl))
    done.append(path + ": " + marker.splitlines()[0])


backup()
for entry in (reversed(SWAPS) if REMOVE else SWAPS):
    swap(*entry)
print("\n".join(done) if done else ("nothing to remove" if REMOVE else "already wired"))
