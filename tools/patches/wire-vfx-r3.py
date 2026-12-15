"""VFX loop round 3 (work/vfx-loop/BACKLOG.md item 3): Rin's plunge and chain finisher keep the scene readable.

    python tools/patches/wire-vfx-r3.py            put the changes in
    python tools/patches/wire-vfx-r3.py --remove   take them out again

Why: the base plunge stacked a 0.5 m pure-white column, a large crater slam, panels and more columns, and the
chain's fourth stage a 0.32 m column under a 2.8 m dome at 0.7; on the D2 boards most of the screen went white
for several frames. The reference's plunge is a thin white line down into a square sigil with prism columns:
the scene stays readable and the light is a line, not a mass (Rin PLAN 2.3 rules 5-6).

What (src/dualform.ts):
  - plunge: the white column becomes a thin line (radius 0.5 -> 0.22, life 0.42 -> 0.34, white -> the palette's
    light); the crater slam is smaller (3 + 0.9n -> 2.3 + 0.6n m); the recall column is thinner (0.4 + 0.15n ->
    0.26 + 0.1n). Sigil, panels, fracture, ripple, streak, star and the three-blade burst are unchanged.
  - chain stage 4: the column is thinner and shorter-lived (0.32 -> 0.2 m, 0.55 -> 0.45 s); the dome is
    smaller and fades sooner (2.8 m 0.7 s -> 2.3 m 0.5 s).
Damage, reach, timings, audio and Qingxiao are untouched.

Backup of src/dualform.ts before the first run: work/kit/backup-vfx-r3/ (MANIFEST).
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
        "vfx-r3: a thin white line",
        """    vfx.pillar(a, 0.5, 9, 0.42, "#ffffff", 0, 0);
""",
        """    vfx.pillar(a, 0.22, 9, 0.34, theme.light, 0, 0); // vfx-r3: a thin white line, not a white mass
""",
    ),
    (
        DF,
        "kit.slam(a, 2.3 + n * 0.6); // vfx-r3",
        """    kit.slam(a, 3 + n * 0.9);
""",
        """    kit.slam(a, 2.3 + n * 0.6); // vfx-r3
""",
    ),
    (
        DF,
        "vfx.pillar(a, 0.26 + 0.1 * n, 4 + n, 0.6, theme.light); // vfx-r3",
        """    if (n > 0) vfx.pillar(a, 0.4 + 0.15 * n, 4 + n, 0.6, theme.light);
""",
        """    if (n > 0) vfx.pillar(a, 0.26 + 0.1 * n, 4 + n, 0.6, theme.light); // vfx-r3
""",
    ),
    (
        DF,
        "vfx.pillar(at(0), 0.2, 7.5, 0.45, theme.light, 0, 0.4); // vfx-r3",
        """      vfx.pillar(at(0), 0.32, 7.5, 0.55, theme.light, 0, 0.4);
""",
        """      vfx.pillar(at(0), 0.2, 7.5, 0.45, theme.light, 0, 0.4); // vfx-r3
""",
    ),
    (
        DF,
        "kit.dome(at(0, u2), 2.3, 0.5, theme.edge); // vfx-r3",
        """      kit.dome(at(0, u2), 2.8, 0.7, theme.edge);
""",
        """      kit.dome(at(0, u2), 2.3, 0.5, theme.edge); // vfx-r3
""",
    ),
]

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


for entry in (reversed(SWAPS) if REMOVE else SWAPS):
    swap(*entry)
print("\n".join(done) if done else ("nothing to remove" if REMOVE else "already wired"))
