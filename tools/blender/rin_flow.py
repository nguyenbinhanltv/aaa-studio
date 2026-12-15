"""Rin only: flow passes from the Blender audit (work/rin-eval/audit.py; tools/patches/rin-flow.py
wires them in). rin_rig.py's solver is shared with Xiao's clips; these run only for Rin's Rig.

1. `step(poses)`, before the solve. A foot keyed to move across the floor while it stays down (no
   lift between two keys: a stance change, a turn, a settle) shuffles along the ground. Where a
   foot travels more than STEP_MIN on the floor, against both the floor and the body's root (moving
   with the root is a keyed skid or pushback and is left alone), it is lifted over that travel on
   a low arc (the ankle's travel or the ball of the foot's, whichever is more: a foot turned on the
   floor about its ankle drags its toes), STEP_RISE of the distance, at least STEP_LO, at most STEP_HI; travel longer than
   STEP_FRAMES is taken in several steps.

2. `depop(rig, clips, report)`, after rin_polish. Where a bone's turn speed changes by more than
   POP degrees a frame from one frame to the next (the joint starts or stops dead), the frames
   around it are eased (each pulled half way toward the mean of its neighbours, a few rounds over
   a window that grows until the jump is under POP). Leg bones are left alone on frames where their
   toe is down and the hips while either is (planted feet stay put), and arms on frames where both hands hold the handle.

4. `limit_wrist(rig, clips, report)`, before depop: the sword hand bends at most WRIST off the
   forearm line (a joint limit); a frame past it has the hand's turn eased back just far enough.

3. `joins(rig, clip)`: start and end targets for rin_rig's sword-arm path (Rig._grip_path), so a
   clip's sword arm begins where the clip before it left off and ends where the next one begins.
"""

import math

from mathutils import Vector

STEP_MIN = 0.03  # metres of shuffle before a foot is lifted
STEP_RISE, STEP_LO, STEP_HI = 0.3, 0.02, 0.06
STEP_FRAMES = 18
TOE = 0.13  # ankle to the ball of the foot, metres
POP = 27.0  # degrees a frame per frame (the audit's limit is 30)
POP_WINDOW = 6


def step(poses, report=None):
    n = len(poses)
    lifted = 0
    for key in ("fl", "fr"):
        P = [Vector((p[key][0], p[key][1])) for p in poses]
        # the ball of the foot too: a foot turning on the floor about its ankle drags its toes
        T = [P[i] + TOE * Vector((-math.sin(p[key][3]), math.cos(p[key][3]))) for i, p in enumerate(poses)]
        R = [Vector((p["root"][0], p["root"][1])) for p in poses]
        Z = [p[key][2] for p in poses]

        def moved(Q, i):
            return min((Q[i] - Q[i - 1]).length, ((Q[i] - R[i]) - (Q[i - 1] - R[i - 1])).length)

        mv = [0.0] + [max(moved(P, i), moved(T, i)) for i in range(1, n)]
        moving = [i > 0 and mv[i] > 0.002 and Z[i] < 0.01 and Z[i - 1] < 0.01 for i in range(n)]
        runs, s, gap = [], None, 0
        for i in range(n + 1):
            m = i < n and moving[i]
            if m:
                if s is None:
                    s = i
                gap = 0
                e = i
            elif s is not None:
                gap += 1
                if gap > 2 or i == n:
                    runs.append((s, e))
                    s, gap = None, 0
        for s, e in runs:
            if sum(mv[s:e + 1]) < STEP_MIN:
                continue
            a = s - 1  # the foot leaves the floor here and is down again at e
            parts = max(1, math.ceil((e - a) / STEP_FRAMES))
            edges = [a + round((e - a) * k / parts) for k in range(parts + 1)]
            for a_, b_ in zip(edges, edges[1:]):
                D = sum(mv[a_ + 1:b_ + 1])
                if D < 0.01 or b_ - a_ < 2:
                    continue
                h = min(STEP_HI, max(STEP_LO, STEP_RISE * D))
                for i in range(a_ + 1, b_):
                    u = (i - a_) / (b_ - a_)
                    x, y, z, yaw, pitch = poses[i][key]
                    poses[i][key] = (x, y, z + h * math.sin(math.pi * u), yaw, pitch)
                lifted += 1
    if report is not None and lifted:
        report["stepped"] = report.get("stepped", 0) + lifted
    return lifted


def _turns(qs):
    return [qs[i - 1].rotation_difference(qs[i]).angle for i in range(1, len(qs))]


def depop_track(qs, lo, hi, limit, frozen=frozenset()):
    """Ease velocity jumps above `limit` (radians/frame per frame) in qs[lo..hi] in place,
    changing no frame in `frozen`. Returns the number of windows eased."""
    for i in range(1, len(qs)):
        if qs[i - 1].dot(qs[i]) < 0:
            qs[i] = -qs[i]
    eased = 0
    skip = set()
    for _ in range(120):
        v = _turns(qs)
        jumps = [(abs(v[i] - v[i - 1]), i) for i in range(1, len(v)) if lo + 1 <= i <= hi - 1 and i not in skip]
        if not jumps:
            return eased
        size, i = max(jumps)
        if size <= limit:
            return eased
        # v[i] is the turn from frame i to i+1, v[i-1] from i-1 to i: the jump sits on frame i
        done = False
        for w in range(1, POP_WINDOW + 1):
            a, b = max(lo, i - w), min(hi, i + w)
            free = [k for k in range(a + 1, b) if k not in frozen]
            if not free:
                continue
            for _r in range(3):
                for k in free:
                    mid = qs[k - 1].slerp(qs[k + 1], 0.5)
                    qs[k] = qs[k].slerp(mid, 0.5)
            v = _turns(qs)
            if all(abs(v[j] - v[j - 1]) <= limit for j in range(max(1, a), min(len(v), b + 1))):
                done = True
                break
        eased += 1
        if not done:
            skip.add(i)
    return eased


def depop(rig, clips, report):
    import rin_polish as P

    body, _ = rig.animated()
    bones = [n for n in body if n not in ("Root",)]
    limit = math.radians(POP)
    for c in clips:
        if getattr(c, "action", None) is None:
            continue
        b = P.Baked(rig, c, bones)
        n = c.frames
        lo, hi = (1, n - 1) if c.loop else (0, n)
        both = frozenset(f for f in range(n + 1)
                         if c.value("two", min(f / P.FPS, c.dur))[0] >= 0.05) if "two" in c.tracks else frozenset()
        down = {}
        for side, i in (("Left", 0), ("Right", 1)):
            T = [s["toes"][i] for s in c.samples]
            floor = min(p.z for p in T)
            down[side] = frozenset(f for f, p in enumerate(T) if p.z < floor + 0.02)
        total = 0
        for k in bones:
            qs = [b.rot[f][k] for f in range(n + 1)]
            if k in P.LEGS:
                frozen = down["Left" if k.startswith("Left") else "Right"]
            elif k == "Hips":
                frozen = down["Left"] | down["Right"]
            elif k in P.ARMS:
                frozen = both
            else:
                frozen = frozenset()
            done = depop_track(qs, lo, hi, limit, frozen)
            if done:
                for f in range(n + 1):
                    b.rot[f][k] = qs[f]
                total += done
        if total:
            b.write()
            report.append((c.name, "depopped windows", total))


def joins(rig, clip):
    """The sword arm's (swivel, roll) this clip should start from and end on: the clip handed on
    to it (rin_polish.HEADS) and the clip it is handed to (NEXT, else the form's idle), as baked
    before it. The polish hand-over eases the upper body between the two; when the sword arm
    already meets, the forearm need not spin through the ease."""
    import rin_polish as P

    ends = getattr(rig, "grip_ends", {})
    start = end = None
    for prev, _phase, nxt in P.HEADS:
        if nxt == clip.name and prev in ends:
            e = ends[prev]
            start = (e[2], e[3])
    if clip.loop or clip.name in P.NO_TAIL:
        return start, None
    if clip.name in P.NEXT:
        tgt = P.NEXT[clip.name][0]
    else:
        tgt = "Sov_Idle" if clip.name.startswith(P.SOV) else "Idle_Graceful"
    if tgt in ends and tgt != clip.name:
        end = (ends[tgt][0], ends[tgt][1])
    return start, end


WRIST = 88.0  # most the sword hand bends off the forearm line, degrees


def wrist_bend(rest, q):
    """The hand's bend off the forearm line (radians) for local rotation q, with `rest` the
    hand's rest rotation in its forearm's frame."""
    y = Vector((0, 1, 0))
    return y.angle((rest @ q.to_matrix()) @ y)


def limit_wrist(rig, clips, report, bone="RightHand", parent="RightForeArm"):
    """Where the sword hand bends more than WRIST off the forearm, ease that frame's hand turn
    back toward rest just far enough (the blade moves a few degrees for a frame or two)."""
    import rin_polish as P
    from mathutils import Quaternion

    bones_ = rig.arm.data.bones
    rest = (bones_[parent].matrix_local.inverted() @ bones_[bone].matrix_local).to_3x3()
    cap = math.radians(WRIST)
    one = Quaternion()
    for c in clips:
        if getattr(c, "action", None) is None:
            continue
        b = P.Baked(rig, c, [bone])
        fixed = 0
        for f in range(c.frames + 1):
            q = b.rot[f][bone]
            if wrist_bend(rest, q) <= cap:
                continue
            lo, hi = 0.0, 1.0  # slerp weight from rest toward q
            for _ in range(24):
                mid = 0.5 * (lo + hi)
                if wrist_bend(rest, one.slerp(q, mid)) <= cap:
                    lo = mid
                else:
                    hi = mid
            b.rot[f][bone] = one.slerp(q, lo)
            fixed += 1
        if fixed:
            b.write()
            report.append((c.name, "wrist eased frames", fixed))
