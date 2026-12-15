"""VFX loop round 40 (the user, 2026-12-15: particle/VFX plan approved; steps 3 and 4 of 5): Rin's kit, fewer
particles where they pile up, and sparks with a direction. Needs wire-vfx-r38.py.

    python tools/patches/wire-vfx-r40.py            put the changes in
    python tools/patches/wire-vfx-r40.py --remove   take them out again

1. The ultimate's colour return fired, within a tenth of a second, 150 sparks, 40 embers, 3x9 splinters, 50 glass
   shards and 420 curl particles on top of the water, star and cyan lift, and washed out. Now: one spray of 70
   sparks thrown up and out (dir up, cone 1.4; were 60 + 90 in every direction), 24 embers, 2x8 splinters, 30 glass
   shards, 160 curl particles. Water, star, flare and the cyan lift stay.
2. Sparks with no direction: the sigil blade's landing sparks now rise (dir up, cone 0.8). The hit sparks already
   followed each cut (`b`, `side`, up for the launchers); the transform's burst stays all-round on purpose.

Backup before the first run: work/kit/backup-vfx-r40/ (MANIFEST).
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
        "vfx.emit(SPARK, 14, a.setY(1.2), { dir: UP, cone: 0.8, speed: [2, 6] }); // vfx-r40",
        """    vfx.emit(SPARK, 14, a.setY(1.2), { cone: 1.2, speed: [2, 6] });
""",
        """    vfx.emit(SPARK, 14, a.setY(1.2), { dir: UP, cone: 0.8, speed: [2, 6] }); // vfx-r40: they rise (were all-round)
""",
    ),
    (
        DF,
        "for (let i = 0; i < 2; i++) // vfx-r40",
        """    for (let i = 0; i < 3; i++)
      vfx.shatter(at(1.2 + i * 0.5), 9, tones[i], 5 + i * 2, 0.2 - i * 0.03);
    vfx.emit(SPARK, 60, at(1.2), {
      cone: 3.1,
      speed: [5, 18],
      color: theme.edge, // vfx-r30: cyan, not the near-white light
    });
    vfx.emit(EMBER, 40, at(1.4), {
""",
        """    for (let i = 0; i < 2; i++) // vfx-r40: 2x8 splinters (were 3x9); the 60 all-round sparks folded into the spray below
      vfx.shatter(at(1.2 + i * 0.5), 8, tones[i], 5 + i * 2, 0.2 - i * 0.03);
    vfx.emit(EMBER, 24, at(1.4), { // vfx-r40: 24 (were 40)
""",
    ),
    (
        DF,
        "kit.particles.emit(at(1.2), 6, 1.1, 160, true, undefined, theme.edge); // vfx-r40",
        """    kit.particles.emit(at(1.2), 6, 1.1, 420, true, undefined, theme.edge);
""",
        """    kit.particles.emit(at(1.2), 6, 1.1, 160, true, undefined, theme.edge); // vfx-r40: 160 (were 420)
""",
    ),
    (
        DF,
        "vfx.emit(SPARK, 70, at(1.3), { dir: UP, cone: 1.4, speed: [8, 22], color: theme.edge }); // vfx-r40",
        """    vfx.emit(SPARK, 90, at(1.3), { cone: 3.1, speed: [8, 24], color: theme.edge });
""",
        """    vfx.emit(SPARK, 70, at(1.3), { dir: UP, cone: 1.4, speed: [8, 22], color: theme.edge }); // vfx-r40: up and out (were 90 + 60 all-round)
""",
    ),
    (
        DF,
        "shapes.shards(at(1.3, u1), 30, 9, 0.9, 0.3); // vfx-r40",
        """    shapes.shards(at(1.3, u1), 50, 9, 0.9, 0.3);
""",
        """    shapes.shards(at(1.3, u1), 30, 9, 0.9, 0.3); // vfx-r40: 30 (were 50)
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-vfx-r40")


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
