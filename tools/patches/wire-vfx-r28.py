"""VFX loop round 28 (work/vfx-loop/BACKLOG.md item 13, approved by the user 2026-12-15): the boss's hit
rim flash is softer, so hits stop turning the construct white.

    python tools/patches/wire-vfx-r28.py            put the changes in
    python tools/patches/wire-vfx-r28.py --remove   take them out again

Why: on each hit `knock()` sets the construct's rim flash to the hit's colour (most hits pass the theme's
near-white core) at 0.75 + 0.9 * weight, up to 1.6; the surface shader (src/surfaces.ts) adds it at
0.16 + 2.6 * edge^1.6, so the whole silhouette glares white through the hitstop. It covered the hit
glints and sparks (round 10 was removed because of it) and is most of the white left on Xiao's hits.

What (src/actors.ts):
  - knock(): the rim 0.42 + 0.5 * weight, up to 0.95 (was 0.75 + 0.9 * weight, up to 1.6);
  - the warm body lift (`hitFlash`, added at (1.48, 0.48, 0.21) * flinch^2 over the whole body) at 40%:
    pass 1 (rim only) cut peak white 5-18% but the construct still read cream-white on hits.
Colours, decay, the shove and sway and Rin's own hurt rim are unchanged. src/actors.ts is outside the brief's file list; the user approved this item.

Backup before the first run: work/kit/backup-vfx-r28/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

AC = "src/actors.ts"

SWAPS = [
    (
        AC,
        "// vfx-r28: a softer rim",
        """    rimAmount = Math.min(1.6, 0.75 + weight * 0.9);
""",
        """    rimAmount = Math.min(0.95, 0.42 + weight * 0.5); // vfx-r28: a softer rim (was min(1.6, 0.75 + 0.9 w): the construct glared white)
""",
    ),
    (
        AC,
        "// vfx-r28: the warm body lift",
        """    hitFlash.value = flinch * flinch;
""",
        """    hitFlash.value = flinch * flinch * 0.4; // vfx-r28: the warm body lift at 40%: at full it washed the construct to cream
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r28")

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
