"""Rin's flow passes from the Blender audit (work/rin-eval/audit.py), the user's "automated
review-and-fix loop on the character in Blender". Needs rin-grip3.py. The passes live in
tools/blender/rin_flow.py (new file, Rin only); this wires them in.

    python tools/patches/rin-flow.py            put the changes in
    python tools/patches/rin-flow.py --remove   take them out again

1. tools/blender/rin_rig.py, Rig.bake (Rin's own Rig only): rin_flow.step lifts a foot that is keyed
   to travel along the floor without a step.
2. tools/blender/rin_clips.py, after rin_polish.despike: rin_flow.limit_wrist holds the sword wrist
   to 88 deg off the forearm, then rin_flow.depop eases velocity jumps.
3. rin_rig.py: the forearm rolls at most 10 deg a frame (was 15), and the blade leaves the forearm line
   at most GRIP_CONE = 100 deg (was 108: the wrist bent 98 deg in Sov_Air_2).
5. rin_rig.py Rig._grip_path/bake: the sword arm's path starts where the clip handed on to it ended
   and ends where the next clip starts (rin_flow.joins), so the hand-over ease needs no wrist spin.
6. rin_kit_clips.py Sov_Air_2: the blade crosses the body a little more forward and the hand
   reaches further left with it (the wrist bent 98 deg).
4. rin_kit_clips.py Katana_Skill: the left hand stays free until 0.22 s, then takes the hilt (it was
   half way to the hilt from the first frame, and the elbow folded 159 deg reaching up for it).

Backup before the first run: work/kit/backup-rin-flow/ (MANIFEST).
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

RIG, CLIPS = "tools/blender/rin_rig.py", "tools/blender/rin_clips.py"

SWAPS = [
    (
        RIG,
        "rin_flow.step(poses, report)",
        """        rolls = None
        if GRIP_DP and type(self) is Rig:
""",
        """        if type(self) is Rig:
            import rin_flow  # rin-flow: a foot keyed to shuffle along the floor takes a step

            if not clip.loop:
                rin_flow.step(poses, report)
        rolls = None
        if GRIP_DP and type(self) is Rig:
""",
    ),
    (
        CLIPS,
        "rin_flow.depop(",
        """        rin_polish.despike(rig, [c for c in CLIPS if c in done], baked, notes)
""",
        """        rin_polish.despike(rig, [c for c in CLIPS if c in done], baked, notes)
        import rin_flow  # rin-flow: joints that start or stop dead are eased

        importlib.reload(rin_flow)
        rin_flow.limit_wrist(rig, [c for c in CLIPS if c in done], notes)
        rin_flow.depop(rig, [c for c in CLIPS if c in done], notes)
""",
    ),
]

KIT = "tools/blender/rin_kit_clips.py"
SWAPS += [
    (
        RIG,
        "(rin-flow: was 15)",
        """GRIP_DP_PHI_RATE, GRIP_DP_ROLL_RATE = 12.5, 15.0  # most a frame, degrees
""",
        """GRIP_DP_PHI_RATE, GRIP_DP_ROLL_RATE = 12.5, 10.0  # most a frame, degrees (rin-flow: was 15)
""",
    ),
    (
        RIG,
        "c_ = min(math.radians(GRIP_CONE)",
        """                            c_ = min(math.radians(108), max(math.radians(22), ang))
""",
        """                            c_ = min(math.radians(GRIP_CONE), max(math.radians(22), ang))
""",
    ),
    (
        RIG,
        "cone = min(math.radians(GRIP_CONE)",
        """                    cone = min(math.radians(108), max(math.radians(22), ang))
""",
        """                    cone = min(math.radians(GRIP_CONE), max(math.radians(22), ang))
""",
    ),
    (
        RIG,
        "c_ = min(math.radians(GRIP_CONE), max(math.radians(22), f.angle",
        """                        c_ = min(math.radians(108), max(math.radians(22), f.angle(aim, 0.0)))
""",
        """                        c_ = min(math.radians(GRIP_CONE), max(math.radians(22), f.angle(aim, 0.0)))
""",
    ),
    (
        RIG,
        "GRIP_CONE = 100.0",
        """GRIP_DP_END = 4.0""",
        """GRIP_CONE = 100.0  # rin-flow: most the blade leaves the forearm line, degrees (was 108: wrist bent 98)
GRIP_DP_END = 4.0""",
    ),
    (
        KIT,
        "two=(0.0,)),  # rin-flow",
        """            K(0.22, "snap", **P(in1, chest=(0.2, 0.3, 0.0), hr=(-0.08, 0.75, -0.6, 1.0), sw=(-0.25, 0.6, -0.76),
                                hl=(-0.75, -0.2, -0.5, 0.8)),
              er=(0.5, -0.3, -0.8), head=(0, -0.15, 0), **feet_in),
""",
        """            K(0.22, "snap", **P(in1, chest=(0.2, 0.3, 0.0), hr=(-0.08, 0.75, -0.6, 1.0), sw=(-0.25, 0.6, -0.76),
                                hl=(-0.75, -0.2, -0.5, 0.8)),
              er=(0.5, -0.3, -0.8), head=(0, -0.15, 0), **feet_in,
              two=(0.0,)),  # rin-flow: the left hand reaches for the hilt from here, not from the start
""",
    ),
]

SWAPS += [
    (
        RIG,
        "def _grip_path(self, poses, start=None, end=None):",
        """    def _grip_path(self, poses):
""",
        """    def _grip_path(self, poses, start=None, end=None):
""",
    ),
    (
        RIG,
        "# rin-flow: meet the clips before and after",
        """        P, R = tabs[0].shape
""",
        """        P, R = tabs[0].shape
        # rin-flow: meet the clips before and after (rin_flow.joins): their (swivel, roll) as targets
        ph_ = np.radians(-GRIP_SWIVEL_MAX + GRIP_DP_PHI * np.arange(P))[:, None]
        rl_ = np.radians(GRIP_LO + GRIP_DP_ROLL * np.arange(R))[None, :]
        for k_, tgt in ((0, start), (T - 1, end)):
            if tgt is not None:
                tabs[k_] = tabs[k_] + GRIP_DP_JOIN * ((ph_ - tgt[0]) ** 2 + (rl_ - tgt[1]) ** 2)
""",
    ),
    (
        RIG,
        "start_, end_ = rin_flow.joins(self, clip)",
        """            swivel, rolls = self._grip_path(poses)
""",
        """            start_, end_ = rin_flow.joins(self, clip)
            swivel, rolls = self._grip_path(poses, start_, end_)
            if not hasattr(self, "grip_ends"):
                self.grip_ends = {}
            self.grip_ends[clip.name] = (swivel[0], rolls[0], swivel[-1], rolls[-1])
""",
    ),
    (
        RIG,
        "GRIP_DP_JOIN = 3.0",
        """GRIP_DP_END = 4.0""",
        """GRIP_DP_END = 4.0
GRIP_DP_JOIN = 3.0  # rin-flow: pull of the clip before's last and the next clip's first (per rad^2)""",
    ),
]

SWAPS += [
    (
        KIT,
        "# rin-flow: blade more forward",
        """    across = dict(hr=(-0.2, 0.6, 0.2, 0.6), sw=(-0.97, 0.2, 0.1), hl=(-0.75, 0.1, 0.35, 0.85), two=(0.0,), grip=(0.3,))
""",
        """    # rin-flow: blade more forward, hand further left (was hr=(-0.2, 0.6, 0.2, 0.6), sw=(-0.97, 0.2, 0.1): the wrist bent 98 deg)
    across = dict(hr=(-0.42, 0.55, 0.2, 0.66), sw=(-0.91, 0.38, 0.15), hl=(-0.75, 0.1, 0.35, 0.85), two=(0.0,), grip=(0.3,))
""",
    ),
]

BACKUP = os.path.join(ROOT, "work", "kit", "backup-rin-flow")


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
