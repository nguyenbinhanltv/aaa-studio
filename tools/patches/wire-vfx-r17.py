"""VFX loop round 17 (work/vfx-loop/BACKLOG.md item 19): Rin's dodge tile a step ahead of her foot, so it
sits in the frame instead of at the bottom edge under the HUD.

    python tools/patches/wire-vfx-r17.py            put the changes in
    python tools/patches/wire-vfx-r17.py --remove   take them out again

Why: round 7's tile is laid where she leaves from; her camera is low behind her, so that spot is at the
bottom of the screen, half under the energy bar (round 7 board). The camera is main.ts's, so the tile
moves instead: 0.9 m along her facing, toward the middle of the frame. Size, life and the squares sigil
unchanged; the squares follow the tile.
Needs round 7: apply wire-vfx-r7.py first; remove this round before removing round 7.

Backup before the first run: work/kit/backup-vfx-r17/ (MANIFEST).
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
        "// vfx-r17: a step ahead",
        """    u3.copy(pos).setY(0.04);
    sigilAt("squares", u3, 0.8, 0.5);
""",
        """    u3.copy(pos).addScaledVector(fwd, 0.9).setY(0.04); // vfx-r17: a step ahead, clear of the HUD at the bottom edge
    sigilAt("squares", u3, 0.8, 0.5);
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r17")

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
