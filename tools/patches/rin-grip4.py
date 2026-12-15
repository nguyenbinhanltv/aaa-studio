"""Rin's grip, pass 4: carries that keep the forearm on one side of its turn (the user's
"Yes, re-key run/glide"). Needs rin-grip3.py. Searched with work/rin-grip/carry_search.py.

    python tools/patches/rin-grip4.py            put the changes in
    python tools/patches/rin-grip4.py --remove   take them out again (before rin-grip3.py --remove)

The base form stands, walks and sprints with the forearm turned palm-down (-45..-69 deg), but the run
held the katana at the far palm-up end (+90 deg, elbow swivelled 95 deg); the Sovereign's moves and
glide sit palm-up (+90) while her idle sat at the far palm-down end (-78, elbow -88). Each change
between them turned the wrist about 160 deg in a fraction of a second (Run_Start, Sov_Flinch,
Sov_Lunge, Sov_Maelstrom, Sov_Glide_Stop). Now:
1. rin_clips.py Run_Loop: the hand a little further back, the blade trailing level behind it; the
   forearm palm-down like the stance (-69, elbow -5, blade within 2 deg of its line).
2. rin_kit_clips.py Sov_Idle (SOV_REST and the 2 s key): the hand a little further back, the
   greatsword trailing low behind; palm-up like her moves (+69, elbow -8, within 3 deg).
3. rin_clips.py Run_Start, Run_Stop, Run_Stop_L, Turn_Pivot_180: their in-between keys swing the blade round her
   right side on the palm-down turn, from and to the new run carry.
4. rin_kit_clips.py Sov_Glide: the blade level behind, the elbow back at its own side (+78, 0, 1 deg;
   was +90, elbow 82 deg, 19 deg off its line).

Backup before the first run: work/kit/backup-rin-grip4/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

CLIPS, KIT = "tools/blender/rin_clips.py", "tools/blender/rin_kit_clips.py"

SWAPS = [
    (
        CLIPS,
        "# rin-grip4: run carry",
        """                hr=(0.36, -0.42 + 0.1 * swing, -0.82, 0.88),
                sw=(0.5, -0.78, -0.38 + 0.05 * swing),
""",
        """                # rin-grip4: run carry, hand further back, blade level behind, palm down
                hr=(0.4, -0.62 + 0.08 * swing, -0.67, 0.88),
                sw=(0.21, -0.98, -0.06 + 0.04 * swing),
""",
    ),
    (
        KIT,
        "# rin-grip4: Sovereign rest",
        """    SOV_REST = dict(SOV, chest=(0.12, -0.02, 0.0), hr=(0.3, -0.06, -0.95, 0.9), er=(0.45, -0.4, -0.8),
                    sw=(0.28, -0.8, -0.53), hl=""",
        """    # rin-grip4: Sovereign rest, hand further back, blade trailing low, palm up like her moves
    SOV_REST = dict(SOV, chest=(0.12, -0.02, 0.0), hr=(0.45, -0.43, -0.78, 0.9), er=(0.45, -0.4, -0.8),
                    sw=(0.16, -0.91, -0.38), hl=""",
    ),
    (
        KIT,
        "sw=(0.19, -0.9, -0.37), hl=(-0.33, 0.02, -0.94, 0.88)),  # rin-grip4",
        """              hr=(0.32, -0.08, -0.94, 0.89), sw=(0.31, -0.79, -0.52), hl=(-0.33, 0.02, -0.94, 0.88)),
""",
        """              hr=(0.47, -0.45, -0.77, 0.89), sw=(0.19, -0.9, -0.37), hl=(-0.33, 0.02, -0.94, 0.88)),  # rin-grip4
""",
    ),
    (
        KIT,
        "sw=(0.41, -0.91, 0.03), hl=(-0.6, -0.45, -0.65, 0.86))),  # rin-grip4",
        """                        hr=(0.5, -0.5, -0.7, 0.9), sw=(0.3, -0.9, -0.28), hl=(-0.6, -0.45, -0.65, 0.86))),
""",
        """                        hr=(0.46, -0.66, -0.6, 0.9), sw=(0.41, -0.91, 0.03), hl=(-0.6, -0.45, -0.65, 0.86))),  # rin-grip4
""",
    ),
    (
        KIT,
        "sw=(0.44, -0.9, 0.06), hl=(-0.56, -0.5, -0.66, 0.86)),  # rin-grip4",
        """              hr=(0.54, -0.46, -0.7, 0.9), sw=(0.34, -0.9, -0.2), hl=(-0.56, -0.5, -0.66, 0.86)),
""",
        """              hr=(0.5, -0.62, -0.61, 0.9), sw=(0.44, -0.9, 0.06), hl=(-0.56, -0.5, -0.66, 0.86)),  # rin-grip4
""",
    ),
]

SWAPS += [
    (
        CLIPS,
        "sw=(0.85, -0.5, -0.17),  # rin-grip4",
        """            hr=(0.4, -0.2, -0.85, 0.88),
            sw=(0.5, -0.6, -0.5),
""",
        """            hr=(0.41, -0.5, -0.76, 0.88),
            sw=(0.85, -0.5, -0.17),  # rin-grip4: swinging round her right side to the run carry
""",
    ),
    (
        CLIPS,
        "sw=(0.33, -0.94, -0.11),  # rin-grip4",
        """            hr=(0.36, -0.4, -0.8, 0.88),
            sw=(0.5, -0.75, -0.4),
""",
        """            hr=(0.41, -0.56, -0.72, 0.88),
            sw=(0.33, -0.94, -0.11),  # rin-grip4
""",
    ),
    (
        CLIPS,
        "fl=(-0.1, 0.3, 0.14, 0.04, 0.3),\n            hr=(0.47",
        """            fl=(-0.1, 0.3, 0.14, 0.04, 0.3),
            hr=(0.4, -0.25, -0.85, 0.9),
            sw=(0.55, -0.6, -0.45),
""",
        """            fl=(-0.1, 0.3, 0.14, 0.04, 0.3),
            hr=(0.47, -0.61, -0.64, 0.9),
            sw=(0.7, -0.71, -0.01),  # rin-grip4: from the run carry round her right side
""",
    ),
    (
        CLIPS,
        "fr=(0.12, -0.1, 0.2, -0.3, 0.6),\n            hr=(0.47",
        """            fr=(0.12, -0.1, 0.2, -0.3, 0.6),
            hr=(0.4, -0.25, -0.85, 0.9),
            sw=(0.55, -0.6, -0.45),
""",
        """            fr=(0.12, -0.1, 0.2, -0.3, 0.6),
            hr=(0.47, -0.61, -0.64, 0.9),
            sw=(0.7, -0.71, -0.01),  # rin-grip4: from the run carry round her right side
""",
    ),
]

SWAPS += [
    (
        CLIPS,
        "sw=(0.76, -0.06, -0.65),  # rin-grip4",
        """            hr=(0.5, -0.2, -0.75, 0.9),
            sw=(0.8, -0.3, -0.5),
""",
        """            hr=(0.54, -0.53, -0.66, 0.9),
            sw=(0.76, -0.06, -0.65),  # rin-grip4: Turn_Pivot_180, palm down as in the run
""",
    ),
    (
        CLIPS,
        "sw=(0.94, -0.3, -0.12),  # rin-grip4",
        """            hr=(0.55, -0.35, -0.65, 0.92),
            sw=(0.85, -0.45, -0.25),
""",
        """            hr=(0.53, -0.58, -0.61, 0.92),
            sw=(0.94, -0.3, -0.12),  # rin-grip4
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-rin-grip4")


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
        sys.exit("%s: expected one %r, found %d" % (path, old[:80], s.count(old)))
    io.open(full, "w", encoding="utf-8", newline="").write(s.replace(old, new).replace("\n", nl))
    done.append(path + ": " + marker.splitlines()[0])


backup()
for entry in (reversed(SWAPS) if REMOVE else SWAPS):
    swap(*entry)
print("\n".join(done) if done else ("nothing to remove" if REMOVE else "already wired"))
