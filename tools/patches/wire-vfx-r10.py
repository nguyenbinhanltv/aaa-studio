"""VFX loop round 10 (work/vfx-loop/BACKLOG.md item 10): Qingxiao's normal hits get a small four-point star
and a few cyan sparks on the target, on the hit frame.

    python tools/patches/wire-vfx-r10.py            put the changes in
    python tools/patches/wire-vfx-r10.py --remove   take them out again

Why: in the reference (PLAN-video C3, ref-01/02) every basic hit is punctuated by a small sharp glint and
a short spray of cyan sparks where the blade meets the target. Ours draws the long thin cut (qxvfx step C)
and the target's hit flash, with no point of light at the contact.

What (src/team.ts, the hit handler, after round 2's Judgement star):
  - ground (Stringblade_1-4) and air (MidAir_N) hits in reach: xianxia.spawnPierce (the star already used
    by round 2) at 0.55, 0.75 on the fourth hit; and 8 cyan sparks (14 on the fourth) from Havoc's SPARK
    emitter, in jade.edge, in a wide cone.
  - one import line for SPARK from ./havoc (the existing `type Havoc` import is left as it is).

Backup before the first run: work/kit/backup-vfx-r10/ (MANIFEST).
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
        "import { SPARK as QX_SPARK } from './havoc' // vfx-r10",
        """import { type Havoc } from './havoc'
""",
        """import { type Havoc } from './havoc'
import { SPARK as QX_SPARK } from './havoc' // vfx-r10
""",
    ),
    (
        TM,
        "// vfx-r10: a small star and a few sparks",
        """    if (a.kind === 'judgement' && near) xianxia.spawnPierce(center, 0.8) // vfx-r2: a small star where Judgement lands
""",
        """    if (a.kind === 'judgement' && near) xianxia.spawnPierce(center, 0.8) // vfx-r2: a small star where Judgement lands
    // vfx-r10: a small star and a few sparks on the target on every basic hit (ref-01/02).
    if ((a.kind === 'ground' || a.kind === 'air') && near) {
      const big = a.stage === 4
      xianxia.spawnPierce(center, big ? 0.75 : 0.55)
      vfx.emit(QX_SPARK, big ? 14 : 8, center, { cone: 1.8, speed: [3, 8], color: jade.edge })
    }
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r10")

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
