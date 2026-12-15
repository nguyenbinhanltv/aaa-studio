"""VFX loop round 25 (work/vfx-loop/BACKLOG.md item 23, "17b"): Rin's entry chain uses three larger glass
vortices instead of five small ones, closer to the reference (ref-21).

    python tools/patches/wire-vfx-r25.py            put the changes in
    python tools/patches/wire-vfx-r25.py --remove   take them out again

Why: round 21 made the rings spiral glass discs, but at 1.35 m and five in a row they stay small next to
the reference's few large vortices.

What (src/dualform.ts, the entry / swap-in; src/formvfx2.ts, ringChain's burst): ringChain(.., 3, span / 3, 2.1) for (.., 5, span / 5, 1.35).
Each ring's burst star is capped at 2.1 m (it was 1.5x the ring: 3.2 m at the new size, and the first
pass read whiter at the burst, 4.0 -> 5.2%). The rings' shader, timing, crescents, star and damage are
unchanged; the sprites are pooled, so draw calls do not change.

Backup before the first run: work/kit/backup-vfx-r25/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

DF = "src/dualform.ts"
V2 = "src/formvfx2.ts"

SWAPS = [
    (
        DF,
        "// vfx-r25: three larger",
        """        shapes.ringChain(u1, u2.normalize(), 5, span / 5, 1.35);
""",
        """        shapes.ringChain(u1, u2.normalize(), 3, span / 3, 2.1); // vfx-r25: three larger vortices (ref-21)
""",
    ),
    (
        V2,
        "// vfx-r25: the burst capped",
        """      sprite(p, size * 1.5, 0, 0.1 * slow.value, at + 0.2 * slow.value);
""",
        """      sprite(p, Math.min(size * 1.5, 2.1), 0, 0.1 * slow.value, at + 0.2 * slow.value); // vfx-r25: the burst capped, the rings grew
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r25")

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
