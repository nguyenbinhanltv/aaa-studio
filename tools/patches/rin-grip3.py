"""Rin's grip, pass 3: the sword arm solved for a whole clip at once (studio note
n20261215-123800-ior "khớp tay xoay như 360 độ"; the user's go-ahead "Yes, re-key them" and
"đánh giá nhân vật trong blender để rig và làm animation chuẩn hơn, mượt mà hơn"; measurements in
work/rin-eval/). Needs rin-grip.py and rin-grip2.py.

    python tools/patches/rin-grip3.py            put the changes in
    python tools/patches/rin-grip3.py --remove   take them out again (before rin-grip2.py --remove)

tools/blender/rin_rig.py only, and only for Rin's own Rig (QingxiaoRig has its own solve and keeps
the old bake path):
1. The elbow swivel and the forearm roll were chosen frame by frame, each frame from the last. When
   a keyed cut carried the blade round to the side the forearm cannot reach, the roll found out one
   frame too late and swung across its whole range (about 160 deg) in a few frames: the wrist spin.
   Now every frame scores a grid of swivels x forearm rolls by how far the blade misses its keyed
   line (_grip_path probes solve() with carry["probe"]), and the cheapest path through the clip is
   taken (dynamic programming), where each frame's turn costs GRIP_DP_W_* x angle^2 and may not pass
   GRIP_DP_*_RATE. The roll turns cost more than the swivel, so the elbow and shoulder take a
   turn first, and a turn the forearm must make starts early and is spread over more frames.
2. hold() takes the path's roll (carry["rollset"]) in the final pass.

Backup before the first run: work/kit/backup-rin-grip3/ (MANIFEST).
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
        "GRIP_DP = True",
        """GRIP_STEADY = 0.1  # rin-grip2: weight of a frame's forearm roll (rad^2) against the blade's miss
""",
        """GRIP_STEADY = 0.1  # rin-grip2: weight of a frame's forearm roll (rad^2) against the blade's miss
# rin-grip3: Rin's sword arm is solved for a whole clip at once (Rig._grip_path): swivel x roll grid,
# the cheapest path through the clip where each frame's turn costs W x angle^2 and stays under RATE.
GRIP_DP = True
GRIP_DP_PHI, GRIP_DP_ROLL = 2.5, 3.0  # grid steps, degrees
GRIP_DP_PHI_RATE, GRIP_DP_ROLL_RATE = 12.5, 15.0  # most a frame, degrees
GRIP_DP_W_PHI, GRIP_DP_W_ROLL = 0.5, 8.0  # weight of a frame's turn, per rad^2
GRIP_DP_END = 4.0  # first and last frames keep to their own best answer this much harder
""",
    ),
    (
        RIG,
        "# rin-grip3: the clip's path",
        """                        r_ = was_ + max(-step_, min(step_, r_ - was_))
                    thumb = Quaternion(f, r_) @ thumb0
""",
        """                        r_ = was_ + max(-step_, min(step_, r_ - was_))
                    if final and carry is not None and "rollset" in carry:
                        r_ = carry["rollset"]  # rin-grip3: the clip's path
                    thumb = Quaternion(f, r_) @ thumb0
""",
    ),
    (
        RIG,
        "# rin-grip3: every swivel x forearm roll",
        """                lo, hi = math.radians(-78), math.radians(90)

                def cost(phi):
""",
        """                lo, hi = math.radians(-78), math.radians(90)

                if carry is not None and carry.get("probe"):
                    # rin-grip3: every swivel x forearm roll on a grid, scored by how far the
                    # blade misses its keyed line; Rig._grip_path picks the path through a clip.
                    import numpy as np
                    rolls_ = np.radians(np.arange(GRIP_LO, GRIP_HI + 1e-6, GRIP_DP_ROLL))
                    cr_, sr_ = np.cos(rolls_), np.sin(rolls_)
                    phis_ = np.radians(np.arange(-GRIP_SWIVEL_MAX, GRIP_SWIVEL_MAX + 1e-6, GRIP_DP_PHI))
                    tab_ = np.empty((len(phis_), len(rolls_)))
                    for i_, ph_ in enumerate(phis_):
                        ph_ = float(ph_)
                        elbow, wrist, n, _ = self._ik(origin, target, l1, l2, Quaternion(axis, ph_) @ pole if ph_ else pole)
                        f = (wrist - elbow).normalized()
                        aim = want
                        floor = (0.05 - wrist.z) / 1.3
                        if aim.z < floor < 1:
                            flat = Vector((aim.x, aim.y, 0.0))
                            if flat.length < 1e-4:
                                flat = Vector((f.x, f.y, 0.0))
                            aim = flat.normalized() * math.sqrt(1 - floor * floor) + Vector((0, 0, floor))
                        t0 = origin + (wrist - origin) * 0.5 - elbow
                        t0 = t0 - f * t0.dot(f)
                        if t0.length < 1e-4:
                            t0 = -(pole - f * pole.dot(f))
                        t0.normalize()
                        b0 = f.cross(t0)
                        c_ = min(math.radians(108), max(math.radians(22), f.angle(aim, 0.0)))
                        cc, sc = math.cos(c_), math.sin(c_)
                        bl = [f[k] * cc + sc * (t0[k] * cr_ + b0[k] * sr_) for k in range(3)]
                        dot_ = np.clip(bl[0] * aim.x + bl[1] * aim.y + bl[2] * aim.z, -1.0, 1.0)
                        miss_ = np.arccos(dot_)
                        dips_ = (wrist.z + 1.3 * bl[2]) < 0.03
                        tab_[i_] = miss_ * miss_ + GRIP_SWIVEL * ph_ * ph_ + 4.0 * dips_
                    carry["table"] = tab_

                def cost(phi):
""",
    ),
    (
        RIG,
        "if GRIP_DP and type(self) is Rig:",
        """        ahead, back = [], []
        for run, seq in ((ahead, poses), (back, poses[::-1])):
            carry = {"steady": STEADY and not clip.loop, "calm": clip.meta.get("calm", False)}
            for p in seq:
                self.solve(p, None, carry)
                run.append(carry["phi"])
        swivel, gap = self._join(ahead, back[::-1])
        if gap > 0.5:
            report["rejoin"] = gap
        carry = {"steady": STEADY and not clip.loop, "calm": clip.meta.get("calm", False)}
        for f in range(clip.frames + 1):
            carry["set"] = swivel[f]
""",
        """        rolls = None
        if GRIP_DP and type(self) is Rig:
            # rin-grip3: Rin's sword arm, swivel and forearm roll, for the whole clip at once.
            swivel, rolls = self._grip_path(poses)
        else:
            ahead, back = [], []
            for run, seq in ((ahead, poses), (back, poses[::-1])):
                carry = {"steady": STEADY and not clip.loop, "calm": clip.meta.get("calm", False)}
                for p in seq:
                    self.solve(p, None, carry)
                    run.append(carry["phi"])
            swivel, gap = self._join(ahead, back[::-1])
            if gap > 0.5:
                report["rejoin"] = gap
        carry = {"steady": STEADY and not clip.loop, "calm": clip.meta.get("calm", False)}
        for f in range(clip.frames + 1):
            carry["set"] = swivel[f]
            if rolls is not None:
                carry["rollset"] = rolls[f]
""",
    ),
    (
        RIG,
        "def _grip_path(self, poses):",
        """    def bake(self, clip):
""",
        """    def _grip_path(self, poses):
        \"\"\"rin-grip3: the sword arm's elbow swivel and forearm roll for every frame of a clip,
        as the cheapest path through each frame's grid (solve() with carry["probe"]): the blade's
        miss from its keyed line, plus W x angle^2 for each frame's turn, under RATE a frame.\"\"\"
        import numpy as np
        tabs = []
        for p in poses:
            carry = {"steady": False, "probe": True, "set": 0.0}
            self.solve(p, None, carry)
            tabs.append(carry["table"])
        T = len(tabs)
        P, R = tabs[0].shape
        da = int(round(GRIP_DP_PHI_RATE / GRIP_DP_PHI))
        db = int(round(GRIP_DP_ROLL_RATE / GRIP_DP_ROLL))
        wp = GRIP_DP_W_PHI * math.radians(GRIP_DP_PHI) ** 2
        wr = GRIP_DP_W_ROLL * math.radians(GRIP_DP_ROLL) ** 2
        cost = tabs[0] * GRIP_DP_END
        back = []
        for t in range(1, T):
            best = np.full((P, R), np.inf)
            arg = np.zeros((P, R), dtype=np.int32)
            k = 0
            for a in range(-da, da + 1):
                for b in range(-db, db + 1):
                    sh = np.full((P, R), np.inf)
                    # sh[i, j] = cost[i - a, j - b]: arriving at (i, j) from a step (a, b) back
                    sh[max(0, a):P + min(0, a), max(0, b):R + min(0, b)] = \\
                        cost[max(0, -a):P - max(0, a), max(0, -b):R - max(0, b)]
                    c = sh + (wp * a * a + wr * b * b)
                    m = c < best
                    best[m] = c[m]
                    arg[m] = k
                    k += 1
            cost = best + tabs[t] * (GRIP_DP_END if t == T - 1 else 1.0)
            back.append(arg)
        i, j = (int(x) for x in np.unravel_index(int(np.argmin(cost)), cost.shape))
        path = [(i, j)]
        nb = 2 * db + 1
        for arg in reversed(back):
            k = int(arg[i, j])
            i, j = i - (k // nb - da), j - (k % nb - db)
            path.append((i, j))
        path.reverse()
        sw = [math.radians(-GRIP_SWIVEL_MAX + GRIP_DP_PHI * i) for i, _ in path]
        ro = [math.radians(GRIP_LO + GRIP_DP_ROLL * j) for _, j in path]
        # The grid's steps eased out: a 1-2-1 pass, twice; the ends stay.
        for seq in (sw, ro):
            for _ in range(2):
                seq[1:-1] = [0.25 * seq[i - 1] + 0.5 * seq[i] + 0.25 * seq[i + 1] for i in range(1, len(seq) - 1)]
        return sw, ro

    def bake(self, clip):
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-rin-grip3")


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
