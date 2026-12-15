"""Rin's grip, pass 2 (studio notes n20261215-123709-s1t "cầm thẳng kiếm về phía trước" and
n20261215-123800-ior "khớp tay xoay như 360 độ"; plan: work/rin-grip/PLAN.md). Needs rin-grip.py.

    python tools/patches/rin-grip2.py            put the changes in
    python tools/patches/rin-grip2.py --remove   take them out again (before rin-grip.py --remove)

1. tools/blender/rin_rig.py, hold(): pass 1 stopped the forearm at the nearer end of its range, so
   when the keyed blade swung through the side the hand cannot reach, the roll jumped from one end to
   the other (+90 to -78 deg) in a frame; the export's smoothing spread that into a fast spin of the
   wrist over ~8 frames (the "360 deg" turn, Combo_1 and 40 other clips; it was there before pass 1
   too, from 140-170 deg jumps). Now the forearm keeps the end it is at while the blade is out of
   reach, and turns at most GRIP_RATE degrees a frame, always through its own range.
2. tools/blender/rin_clips.py (Idle_Graceful) and rin_kit_clips.py (Walk): the base form carries the
   katana pointing ahead, low (tip a little below the hand), forearm in the neutral grip; it used to
   trail back past her heels. The Sovereign carry and the run keep their trailing blade.

Backup before the first run: work/kit/backup-rin-grip2/ (MANIFEST).
Each entry is an exact text swap: (file, marker, old, new). `old` must occur exactly once. Line endings are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

RIG, CLIPS, KIT = "tools/blender/rin_rig.py", "tools/blender/rin_clips.py", "tools/blender/rin_kit_clips.py"

SWAPS = [
    (
        RIG,
        "GRIP_RATE = ",
        """GRIP_SWIVEL, GRIP_SWIVEL_MAX = 0.12, 95.0
""",
        """GRIP_SWIVEL, GRIP_SWIVEL_MAX = 0.12, 95.0
GRIP_RATE = 25.0  # rin-grip2: most the forearm may roll in a frame, degrees
GRIP_STEADY = 0.1  # rin-grip2: weight of a frame's forearm roll (rad^2) against the blade's miss
""",
    ),
    (
        RIG,
        "# rin-grip2: and keeps the end it is at",
        """                    r_ = math.atan2(f.dot(thumb0.cross(thumb)), thumb0.dot(thumb))
                    lo_, hi_ = math.radians(GRIP_LO), math.radians(GRIP_HI)
                    if not lo_ <= r_ <= hi_:
                        lim = hi_ if (r_ - hi_) % turn < (lo_ - r_) % turn else lo_
                        thumb = Quaternion(f, lim) @ thumb0
""",
        """                    r_ = math.atan2(f.dot(thumb0.cross(thumb)), thumb0.dot(thumb))
                    lo_, hi_ = math.radians(GRIP_LO), math.radians(GRIP_HI)
                    # rin-grip2: and keeps the end it is at while the blade is out of reach,
                    # turning at most GRIP_RATE a frame, through its own range only.
                    held_ = carry.get("thumb") if carry is not None and carry.get("steady") else None
                    was_ = None
                    if held_ is not None:
                        h_ = held_ - f * held_.dot(f)
                        if h_.length > 1e-4:
                            h_.normalize()
                            was_ = math.atan2(f.dot(thumb0.cross(h_)), thumb0.dot(h_))
                    if not lo_ <= r_ <= hi_:
                        to_hi, to_lo = (r_ - hi_) % turn, (lo_ - r_) % turn
                        lim = hi_ if to_hi < to_lo else lo_
                        if was_ is not None:
                            # the other end only when it is clearly nearer the keyed blade
                            at_ = hi_ if abs(was_ - hi_) < abs(was_ - lo_) else lo_
                            if at_ != lim and abs(to_hi - to_lo) < math.radians(20):
                                lim = at_
                        r_ = lim
                    hold.was = None if was_ is None else min(hi_, max(lo_, was_))
                    if was_ is not None and final:
                        was_ = min(hi_, max(lo_, was_))
                        step_ = math.radians(GRIP_RATE)
                        r_ = was_ + max(-step_, min(step_, r_ - was_))
                    thumb = Quaternion(f, r_) @ thumb0
""",
    ),
    (
        CLIPS,
        "# rin-grip2: the katana points ahead",
        """REST = dict(
    hr=(0.2, 0.14, -0.97, 0.88),
    er=(0.4, -0.3, -0.85),
    sw=(0.25, -0.75, -0.6),
""",
        """# rin-grip2: the katana points ahead, low and a little across her, the forearm turned as in the stance (was sw (0.25, -0.75, -0.6):
# point trailing back past her heels, which the forearm could only reach wrung round).
REST = dict(
    hr=(0.22, 0.3, -0.93, 0.85),
    er=(0.4, -0.3, -0.85),
    sw=(-0.25, 0.85, -0.46),
""",
    ),
    (
        CLIPS,
        "sw=(-0.24, 0.85, -0.47),  # rin-grip2",
        """            hr=(0.21, 0.13, -0.968, 0.875),
            sw=(0.27, -0.74, -0.61),
""",
        """            hr=(0.23, 0.29, -0.93, 0.845),
            sw=(-0.24, 0.85, -0.47),  # rin-grip2
""",
    ),
    (
        CLIPS,
        "sw=(-0.27, 0.86, -0.44),  # rin-grip2",
        """            hr=(0.19, 0.16, -0.97, 0.885),
            sw=(0.22, -0.77, -0.58),
""",
        """            hr=(0.21, 0.31, -0.93, 0.855),
            sw=(-0.27, 0.86, -0.44),  # rin-grip2
""",
    ),
    (
        CLIPS,
        "sw=(-0.25, 0.85, -0.47),  # rin-grip2",
        """            hr=(0.2, 0.13, -0.97, 0.87),
            sw=(0.26, -0.74, -0.6),
""",
        """            hr=(0.22, 0.29, -0.93, 0.845),
            sw=(-0.25, 0.85, -0.47),  # rin-grip2
""",
    ),
    (
        KIT,
        "# rin-grip2: katana ahead",
        """                hr=(0.32, -0.16 + 0.07 * swing, -0.92, 0.9),
                sw=(0.42, -0.8, -0.42 + 0.03 * swing),
""",
        """                # rin-grip2: katana ahead, low (was hr (0.32, -0.16 ..), sw (0.42, -0.8, -0.42 ..): trailing)
                hr=(0.26, 0.12 + 0.07 * swing, -0.94, 0.86),
                sw=(-0.2, 0.86, -0.47 + 0.03 * swing),
""",
    ),
]

SWAPS.append((
    RIG,
    "# rin-grip2: and the forearm's roll since last frame",
    '                    miss = hold(phi)[3].angle(hold.aim, 0.0)\n                    sw_ = abs(wrap(phi))\n                    over = max(0.0, sw_ - math.radians(GRIP_SWIVEL_MAX))\n                    return miss * miss + GRIP_SWIVEL * sw_ * sw_ + 40.0 * over * over\n',
    "                    e_ = hold(phi)\n                    miss = e_[3].angle(hold.aim, 0.0)\n                    sw_ = abs(wrap(phi))\n                    over = max(0.0, sw_ - math.radians(GRIP_SWIVEL_MAX))\n                    # rin-grip2: and the forearm's roll since last frame, so the shoulder and\n                    # elbow take a turn of the blade before the forearm spins end to end.\n                    steady_ = 0.0 if hold.was is None else GRIP_STEADY * (e_[4] - hold.was) ** 2\n                    return miss * miss + GRIP_SWIVEL * sw_ * sw_ + 40.0 * over * over + steady_\n",
))

BACKUP = os.path.join(ROOT, "work", "kit", "backup-rin-grip2")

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
