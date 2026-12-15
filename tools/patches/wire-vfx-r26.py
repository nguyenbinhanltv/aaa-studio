"""VFX loop round 26 (work/vfx-loop/BACKLOG.md item 26): the swirl round Xiao on Heavy_Stringblade reads as
a teal glass vortex, not white dashed rings round her and the target.

    python tools/patches/wire-vfx-r26.py            put the changes in
    python tools/patches/wire-vfx-r26.py --remove   take them out again

Why: the white dashed rings in the heavy frames are Heavy_Stringblade's 'vortex' event: kit.vortex
(impact.ts, the energy_slash texture on a 2.1 m cone, 5 m high, spinning) tinted theme.core, which is
near white. A first try on the swarm's glass ribbon rims (work/vfx-loop/tried-r26-ribbon-rims.py) changed
nothing and was removed.

What (src/team.ts, the 'vortex' event only): tinted jade.core (#24edba, the form's saturated teal) for
theme.core, gain 0.3 (was 0.4). Radius, height and life unchanged.

Backup before the first run: work/kit/backup-vfx-r26/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

TM = "src/team.ts"

SWAPS = [
    (
        TM,
        "// vfx-r26: a teal swirl",
        """        kit.vortex(pos, Number(p.radius ?? 2.1), 5, 0.85, theme.core, 0.4) // qxvfx: a fainter swirl (gain 0.9 before)
""",
        """        kit.vortex(pos, Number(p.radius ?? 2.1), 5, 0.85, jade.core, 0.3) // vfx-r26: a teal swirl (was theme.core 0.4: white dashed rings; qxvfx: 0.9 before)
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r26")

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
