"""VFX loop round 12 (work/vfx-loop/BACKLOG.md item 18): Qingxiao's small swords' flight streaks in cyan
with a hairline of white, faint right behind the sword, so the sword body reads ahead of its streak.

    python tools/patches/wire-vfx-r12.py            put the changes in
    python tools/patches/wire-vfx-r12.py --remove   take them out again

Why: round 6 made the small swords' bodies brighter cyan glass, but in the captures they still read as
white lines: each sword drags a streak whose core is white (core * 1.5) from the sword's own position
back, over the sword. In the reference (ref-09) the swords are cyan glass with thin cyan trails.

What (src/qingswarm.ts, trail shader, streak kind only; glass ribbons unchanged): cyan body
(0.12, 0.78, 0.86), white only in a hairline at the centre (pow 9), overall light about 0.6 of before,
and the first part of the streak (behind the sword) dimmed to 45% so the sword stands clear of it.

Backup before the first run: work/kit/backup-vfx-r12/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

QS = "src/qingswarm.ts"

SWAPS = [
    (
        QS,
        "// vfx-r12: a cyan streak",
        """          float core = pow(1. - x, 2.6);
          col = mix(vec3(.16, .9, .86), vec3(.95, 1., 1.), core) * (core * 1.5 + pow(1. - x, 1.2) * .35) * life;
""",
        """          // vfx-r12: a cyan streak with a hairline of white, faint right behind the sword so the sword reads.
          float core = pow(1. - x, 2.6), hair = pow(1. - x, 9.);
          col = mix(vec3(.12, .78, .86), vec3(.95, 1., 1.), hair) * (core * .85 + pow(1. - x, 1.2) * .3 + hair * .5) * life * (.45 + .55 * smoothstep(0., .35, vAge));
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r12")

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
