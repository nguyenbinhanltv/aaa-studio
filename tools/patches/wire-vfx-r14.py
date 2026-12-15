"""VFX loop round 14 (work/vfx-loop/BACKLOG.md item 20): fewer and smaller shock rings on the last hit of
Qingxiao's ultimate, where the near-white share still peaks at 17% for about 0.3 s.

    python tools/patches/wire-vfx-r14.py            put the changes in
    python tools/patches/wire-vfx-r14.py --remove   take them out again

Why: after round 8 the peak frames show thick white concentric rings on the floor round the target and
Xiao. They are the shock rings (impact.ts `shockwave_ring`, energy_slash texture): the last hit fires
three of them (the slam's own at 1.25x its radius, one at 6 m and a gold one at 8.5 m); tinted or not,
the texture saturates to white where they overlap. The full-screen flash (`impact` kind 4) is main.ts's
and is not touched.

What (src/team.ts, round 8's last-hit block): the 6 m ring dropped; the slam 3.6 m (its own ring 4.5 m,
was 4.4 m / 5.5 m); the gold ring 7 m for 0.6 s (was 8.5 m, 0.86 s). Dome, pulse, bolts, particles and
sounds unchanged.
Needs round 8: apply wire-vfx-r8.py first; remove this round before removing round 8.

Backup before the first run: work/kit/backup-vfx-r14/ (MANIFEST).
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
        "// vfx-r14: one ring fewer",
        """      kit.slam(target, 4.4, jade.edge)
      kit.dome(target, 5.6, 0.72, jade.edge)
      kit.shock(target, 6.0, 0.62, jade.edge)
      kit.shock(target, 8.5, 0.86, '#ffd478', 0.07)
""",
        """      // vfx-r14: one ring fewer and the others smaller; overlapping rings saturated to white.
      kit.slam(target, 3.6, jade.edge)
      kit.dome(target, 5.6, 0.72, jade.edge)
      kit.shock(target, 7.0, 0.6, '#ffd478', 0.07)
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r14")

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
