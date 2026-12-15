"""Rin only (C1): motion passes run on the baked actions, after rin_rig's solver.

rin_rig.py is shared with Xiao's clips and is left as it is; these passes work on
the 60 fps local rotations the bake wrote, so they change no key, no event time
and no root travel.

1. Hand-over (`handover`). Where the game moves from one clip to the next, the
   last frames of the earlier clip ease into the later clip's entry pose (its
   first frame, or the frame of a loop the game joins at), or the first frames
   of the later clip ease out of the earlier clip's leaving pose. Only the upper
   body is eased (spine, neck, head, shoulders, arms): the legs and hips keep
   their own motion, so planted feet stay planted. Tail windows lie after the
   clip's last blade event and its cancel point, head windows before its first
   event; foot events (step, land...) do not move with the upper body.

2. One-frame turns (`despike`). Where a bone's local rotation steps more than
   LIMIT degrees between two frames, the frames around the step share the turn
   at an even rate along the same path; a step that flips out and comes back
   (the path is more than twice as long as the gap it closes) is bridged
   directly. The ends of a loop are left alone. Arm bones are not touched on
   frames where both hands hold the handle (the left hand would leave it), and
   leg bones only past LEG_LIMIT, so a planted foot moves as little as can be.

Both passes read and write through pose bones and keyframe_insert, like the bake.
"""

import math

import bpy
from mathutils import Quaternion, Vector

FPS = 60
LIMIT = 40.0  # degrees per frame after the pass (the audit's limit is 45)
LEG_LIMIT = 44.0
UPPER = ["Spine", "Spine1", "Spine2", "Neck", "Head"] + [
    s + n for s in ("Left", "Right") for n in ("Shoulder", "Arm", "ForeArm", "Hand")]
ARMS = [s + n for s in ("Left", "Right") for n in ("Shoulder", "Arm", "ForeArm", "Hand")]
LEGS = [s + n for s in ("Left", "Right") for n in ("UpLeg", "Leg", "Foot", "ToeBase")]
FOOT_EVENTS = {"step", "skid", "land", "leap", "tread", "plant"}
WINDOW = 14  # frames a despike window may grow to on each side

# The clip the game shows after each one-shot, where it is not the idle of its
# form (src/locomotion.ts, src/dualform.ts after()). Run_Loop is joined at half
# its cycle.
NEXT = {
    "Run_Start": ("Run_Loop", 0.5),
    "Turn_Pivot_180": ("Run_Loop", 0.5),
    "Katana_Combo_4": ("Katana_Flourish", 0.0),
    "Sov_Combo_5": ("Sov_Flourish", 0.0),
    "Sov_Glide_Start": ("Sov_Glide", 0.0),
    "Walk_Start": ("Walk", 0.0),
}
SOV = ("Sov_", "Skyrend", "Transform_In", "Shift_In")
# The later clip eases out of the earlier one's leaving pose: (earlier, its phase
# or None for its cancel point, later).
HEADS = [
    ("Combo_1", None, "Combo_2"),
    ("Combo_2", None, "Combo_3"),
    ("Combo_3", None, "Combo_4"),
    ("Run_Loop", 0.5, "Run_Stop"),
    ("Walk", 0.0, "Walk_Stop"),
]
# Clips that are not handed on to the idle: the victory clip ends the fight, the
# cutscene brace is cut away from.
NO_TAIL = {"Victory_Sheathe", "Phase2_Brace"}
TAIL_MAX = 0.42  # seconds
HEAD_MAX = 0.3


def smoother(u):
    u = min(1.0, max(0.0, u))
    return u * u * u * (u * (u * 6 - 15) + 10)


class Baked:
    """A clip's baked body: per frame, local rotations and the hips' offset."""

    def __init__(self, rig, clip, bones):
        self.rig, self.clip, self.bones = rig, clip, bones
        arm = rig.arm
        use(arm, clip.action)
        scene = bpy.context.scene
        self.rot = []
        self.hips = []
        for f in range(clip.frames + 1):
            scene.frame_set(f)
            self.rot.append({b: arm.pose.bones[b].rotation_quaternion.copy() for b in bones})
            self.hips.append(arm.pose.bones["Hips"].location.copy())
        arm.animation_data.action = None

    def at(self, phase):
        f = round(phase * self.clip.frames)
        return self.rot[f], self.hips[f]

    def write(self):
        arm = self.rig.arm
        use(arm, self.clip.action)
        prev = {}
        for f in range(self.clip.frames + 1):
            for b in self.bones:
                q = self.rot[f][b].copy()
                if b in prev and prev[b].dot(q) < 0:
                    q.negate()
                prev[b] = q
                pb = arm.pose.bones[b]
                pb.rotation_quaternion = q
                pb.keyframe_insert("rotation_quaternion", frame=f, group=b)
            pb = arm.pose.bones["Hips"]
            pb.location = self.hips[f]
            pb.keyframe_insert("location", frame=f, group="Hips")
        arm.animation_data.action = None


def use(arm, act):
    arm.animation_data.action = act
    if hasattr(arm.animation_data, "action_slot") and getattr(act, "slots", None):
        arm.animation_data.action_slot = act.slots[0]


def events(clip, feet=True):
    """Event times in seconds; a hit found between two times counts as the later.
    feet=False leaves out the events that mark the feet."""
    out = []
    for e in clip.events:
        if not feet and e[0] in FOOT_EVENTS:
            continue
        v = e[1]
        if isinstance(v, (tuple, list)):
            v = max(x for x in v if isinstance(x, (int, float)))
        out.append(float(v))
    return out


def ease_to(b, frames, target, toward_end):
    """Ease the upper body on the frames (ascending) of baked clip b toward target."""
    if len(frames) < 2:
        return
    n = len(frames) - 1
    for k in UPPER:
        # The turn still to go, q -> target, is followed from frame to frame so it
        # keeps its way round: near half a turn the short way swaps sides at a
        # touch, and the bone would flip.
        kept = None
        for i, f in enumerate(frames if toward_end else frames[::-1]):
            # Walked from the window's free end to the end that meets the
            # other clip, the weight rises from 0 to 1 either way.
            w = smoother(i / n)
            q = b.rot[f][k]
            rel = q.conjugated() @ target[k]
            if rel.w < 0:
                rel.negate()
            axis, ang = rel.to_axis_angle()
            if kept is not None and ang > math.radians(90) and axis.dot(kept) < 0:
                axis, ang = -axis, 2 * math.pi - ang
            if ang > 1e-6:
                kept = axis.copy()
            if w > 0:
                b.rot[f][k] = q @ Quaternion(axis, ang * w)


def handover(rig, clips, report):
    by = {c.name: c for c in clips}
    body, _ = rig.animated()
    bones = [n for n in body if n != "Root"]
    baked = {}

    def get(name):
        if name not in baked:
            baked[name] = Baked(rig, by[name], bones)
        return baked[name]

    touched = set()
    for c in clips:
        if getattr(c, "action", None) is None or c.loop or c.name in NO_TAIL or c.name in ("Idle_Graceful", "Sov_Idle"):
            continue
        nxt, phase = NEXT.get(c.name, ("Sov_Idle" if c.name.startswith(SOV) else "Idle_Graceful", 0.0))
        if nxt not in by or getattr(by[nxt], "action", None) is None:
            continue
        t0 = max(events(c, feet=False) + [c.meta.get("cancel") or 0.0, 0.0])
        # At most TAIL_MAX, and never the first 40% of a clip with no blade event.
        t0 = max(t0, c.dur - TAIL_MAX, 0.4 * c.dur)
        f0 = math.ceil(t0 * FPS)
        frames = list(range(f0, c.frames + 1))
        if len(frames) < 3:
            report.append((c.name, "tail too short", len(frames)))
            continue
        target, _ = get(nxt).at(phase)
        ease_to(get(c.name), frames, target, True)
        touched.add(c.name)
        report.append((c.name, "tail ->", nxt, "frames", len(frames)))
    for a, phase, later in HEADS:
        if a not in by or later not in by or getattr(by[a], "action", None) is None or getattr(by[later], "action", None) is None:
            continue
        ca = by[a]
        if phase is None:
            phase = (ca.meta.get("cancel") or ca.dur) / ca.dur
        src_rot, _ = get(a).at(phase)
        cl = by[later]
        first = min([m for m in events(cl) if m and m > 0] + [HEAD_MAX])
        f1 = max(2, math.floor(min(first, HEAD_MAX) * FPS) - 1)
        frames = list(range(0, f1 + 1))
        ease_to(get(later), frames, src_rot, False)
        touched.add(later)
        report.append((later, "head <-", a, "frames", len(frames)))
    for name in touched:
        baked[name].write()
    return baked


def angle(a, b):
    return 2 * math.acos(min(1.0, abs(a.dot(b))))


def despike_track(qs, lo, hi, limit, frozen=frozenset()):
    """Even out steps above `limit` (radians) in qs[lo..hi] in place, changing no
    frame in `frozen`; returns the number of windows changed."""
    changed = 0
    skip = set()
    for _ in range(200):
        steps = [(angle(qs[f - 1], qs[f]), f) for f in range(lo + 1, hi + 1) if f not in skip]
        if not steps:
            return changed
        size, f = max(steps)
        if size <= limit:
            return changed
        a, b = f - 1, f
        grow = 0
        ok = True
        while True:
            arc = sum(angle(qs[i - 1], qs[i]) for i in range(a + 1, b + 1))
            gap = angle(qs[a], qs[b])
            span = b - a
            if (gap if arc > 2 * gap else arc) / span <= limit * 0.9 or grow >= WINDOW:
                break
            grow += 1
            na, nb = max(lo, a - 1), min(hi, b + 1)
            if na in frozen and nb in frozen:
                break
            a = a if a in frozen else na
            b = b if b in frozen else nb
        if any(i in frozen for i in range(a + 1, b)) or b - a < 2:
            skip.add(f)
            continue
        arc = sum(angle(qs[i - 1], qs[i]) for i in range(a + 1, b + 1))
        gap = angle(qs[a], qs[b])
        span = b - a
        old = [q.copy() for q in qs[a : b + 1]]
        if arc > 2 * gap:
            # A flip that comes back: bridge it.
            qa, qb = old[0], old[-1]
            if qa.dot(qb) < 0:
                qb = -qb
            for i in range(1, span):
                qs[a + i] = qa.slerp(qb, i / span)
        else:
            cum = [0.0]
            for i in range(1, span + 1):
                cum.append(cum[-1] + angle(old[i - 1], old[i]))
            total = cum[-1]
            j = 0
            for i in range(1, span):
                L = total * i / span
                while j < span - 1 and cum[j + 1] < L:
                    j += 1
                seg = cum[j + 1] - cum[j]
                u = 0.0 if seg < 1e-9 else (L - cum[j]) / seg
                p, q = old[j], old[j + 1]
                if p.dot(q) < 0:
                    q = -q
                qs[a + i] = p.slerp(q, u)
        changed += 1
        if span >= 2 * WINDOW + 1 and changed > 50:
            return changed
    return changed


def despike_group(tracks, lo, hi, limit, frames):
    """Like despike_track, for bones that must move together (both arms while
    both hands hold the handle): one time warp for the group, every bone taken
    at the same moment between the same two frames. Only steps landing on
    `frames` are treated. Returns the number of windows changed."""
    n_ = len(tracks[0])

    def step(i):
        return max(angle(tr[i - 1], tr[i]) for tr in tracks)

    changed = 0
    skip = set()
    for _ in range(200):
        steps = [(step(f), f) for f in range(lo + 1, hi + 1) if f not in skip and (f in frames or f - 1 in frames)]
        if not steps:
            return changed
        size, f = max(steps)
        if size <= limit:
            return changed
        a, b = f - 1, f
        for _g in range(WINDOW):
            arc = sum(step(i) for i in range(a + 1, b + 1))
            if arc / (b - a) <= limit * 0.9:
                break
            a, b = max(lo, a - 1), min(hi, b + 1)
        span = b - a
        if span < 2:
            skip.add(f)
            continue
        old = [[q.copy() for q in tr[a : b + 1]] for tr in tracks]
        cum = [0.0]
        for i in range(1, span + 1):
            cum.append(cum[-1] + max(angle(o[i - 1], o[i]) for o in old))
        total = cum[-1]
        j = 0
        for i in range(1, span):
            L = total * i / span
            while j < span - 1 and cum[j + 1] < L:
                j += 1
            seg = cum[j + 1] - cum[j]
            u = 0.0 if seg < 1e-9 else (L - cum[j]) / seg
            for tr, o in zip(tracks, old):
                p, q = o[j], o[j + 1]
                if p.dot(q) < 0:
                    q = -q
                tr[a + i] = p.slerp(q, u)
        changed += 1
    return changed


def despike(rig, clips, baked, report):
    body, _ = rig.animated()
    bones = [n for n in body if n != "Root"]
    limit = math.radians(LIMIT)
    for c in clips:
        if getattr(c, "action", None) is None:
            continue
        b = baked.get(c.name) or Baked(rig, c, bones)
        n = c.frames
        lo, hi = (1, n - 1) if c.loop else (0, n)
        both = frozenset(f for f in range(n + 1)
                         if c.value("two", min(f / FPS, c.dur))[0] >= 0.05) if "two" in c.tracks else frozenset()
        # A leg is left alone on frames where its toe is down and still (under a
        # centimetre a frame either side): a planted foot stays where it is.
        down = {}
        for side, i in (("Left", 0), ("Right", 1)):
            P = [s["toes"][i] for s in c.samples]
            floor = min(p.z for p in P)

            def still(f):
                near = [P[g] for g in (f - 1, f + 1) if 0 <= g < len(P)]
                return all(((p - P[f]) * Vector((1, 1, 0))).length < 0.01 for p in near)

            down[side] = frozenset(f for f, p in enumerate(P) if p.z < floor + 0.02 and still(f))
        total = 0
        if both:
            arms = [[b.rot[f][k] for f in range(n + 1)] for k in ARMS]
            done = despike_group(arms, lo, hi, limit, both)
            if done:
                for k, qs in zip(ARMS, arms):
                    for f in range(n + 1):
                        b.rot[f][k] = qs[f]
                total += done
        for k in bones:
            qs = [b.rot[f][k] for f in range(n + 1)]
            if k in LEGS:
                done = despike_track(qs, lo, hi, math.radians(LEG_LIMIT), down["Left" if k.startswith("Left") else "Right"])
            else:
                done = despike_track(qs, lo, hi, limit, both if k in ARMS else frozenset())
            if done:
                for f in range(n + 1):
                    b.rot[f][k] = qs[f]
                total += done
        if total:
            b.write()
            report.append((c.name, "despiked windows", total))
