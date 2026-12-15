"""Rin's sword arm within human range (studio notes n20261215-121703-4hk, n20261215-121715-hx1;
plan: work/rin-grip/PLAN.md).

    python tools/patches/rin-grip.py            put the changes in
    python tools/patches/rin-grip.py --remove   take them out again

Why: every clip keys a blade direction and Rig.solve held it at any cost: the forearm rolled up to
150-180 deg past neutral (a human forearm turns about -78..+90) and the elbow swung more than 100 deg
off its authored side in 51 of 60 clips, so the sword arm looked wrung, as if the sword were held
backwards. The sword itself sits right in the fist (thumb side, edge to the knuckles).

What (tools/blender/rin_rig.py, the one-handed sword arm in Rig.solve):
  - hold(): the forearm's roll from the neutral grip is clamped to GRIP_LO..GRIP_HI; past it the
    blade gives (it leaves the fist where the turned hand lets it) instead of the arm;
  - cost(): the elbow swivel is chosen for the blade's miss from its keyed direction plus a pull back
    to the authored elbow (GRIP_SWIVEL per rad^2), and never past GRIP_SWIVEL_MAX.
Then rebuild: RIN_OUT=<dir> blender -b --python tools/blender/rin_clips.py, pack hero-anim.glb with
gltf-transform meshopt --level medium, keep hero.glb, src/clips.json and anim-events.json together.

Backup before the first run: work/kit/backup-rin-grip/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

RIG = "tools/blender/rin_rig.py"

SWAPS = [
    (
        RIG,
        "# rin-grip: how far the sword arm may turn",
        """# Most the sword hand may roll about the blade in one frame, in degrees.
ROLL = 40.0
""",
        """# Most the sword hand may roll about the blade in one frame, in degrees.
ROLL = 40.0
# rin-grip: how far the sword arm may turn. The forearm rolls GRIP_LO..GRIP_HI degrees from the
# neutral grip (thumb toward the inside of the elbow), the elbow swivels at most GRIP_SWIVEL_MAX
# off its authored side; past that the blade gives, not the arm. GRIP_SWIVEL weighs a radian of
# swivel against a radian of blade miss (squared).
GRIP_LO, GRIP_HI = -78.0, 90.0
GRIP_SWIVEL, GRIP_SWIVEL_MAX = 0.12, 95.0
""",
    ),
    (
        RIG,
        "# rin-grip: the forearm turns no further",
        """                    if final and carry is not None:
                        carry["thumb"] = thumb.copy()
                    cone = min(math.radians(108), max(math.radians(22), ang))
""",
        """                    # rin-grip: the forearm turns no further than it can; past that the
                    # thumb (and the blade leaving the fist on its side) stops at the limit.
                    r_ = math.atan2(f.dot(thumb0.cross(thumb)), thumb0.dot(thumb))
                    lo_, hi_ = math.radians(GRIP_LO), math.radians(GRIP_HI)
                    if not lo_ <= r_ <= hi_:
                        lim = hi_ if (r_ - hi_) % turn < (lo_ - r_) % turn else lo_
                        thumb = Quaternion(f, lim) @ thumb0
                    if final and carry is not None:
                        carry["thumb"] = thumb.copy()
                    cone = min(math.radians(108), max(math.radians(22), ang))
""",
    ),
    (
        RIG,
        "# rin-grip: the blade's miss",
        """                def cost(phi):
                    # How far the forearm is asked to roll past its range, measured
                    # round the circle so both ways out of the range count alike,
                    # plus a light pull back to the authored elbow.
                    roll = hold(phi)[4]
                    miss = 0.0 if lo <= roll <= hi else min((roll - hi) % turn, (lo - roll) % turn)
                    return miss * miss + 0.03 * wrap(phi) ** 2
""",
        """                def cost(phi):
                    # rin-grip: the blade's miss from its keyed line (the forearm no longer
                    # rolls past its range, so that is what an elbow swivel can buy), plus
                    # a pull back to the authored elbow that turns into a wall past the limit.
                    miss = hold(phi)[3].angle(hold.aim, 0.0)
                    sw_ = abs(wrap(phi))
                    over = max(0.0, sw_ - math.radians(GRIP_SWIVEL_MAX))
                    return miss * miss + GRIP_SWIVEL * sw_ * sw_ + 40.0 * over * over
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-rin-grip")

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
