"""Foot planting for Qingxiao's one-shot ground clips.

Her clips are slices of Tripo motions that stand in place; the travel a move
needs is laid on the Root afterwards (qingxiao_mocap.build_clip). The feet then
ride along with the body while they are on the floor: she slides.

This pass, run on the finished frames, keeps a foot where it stands and has it
step when the body has left it behind:

  - a foot the source lifts follows the source and plants again where it lands;
  - a planted foot holds its place until its own source position has drifted
    DRIFT away (or the body is about to leave), then takes one STEP-frame step
    to where the source foot will be a few frames after it lands;
  - one foot steps at a time, the leading one first;
  - a foot's last step lands on its final source position, so the clip still
    ends in the pose it had and meets the next clip as before.

The legs are re-solved to the new ankles (two-bone IK, knee kept in its plane,
foot keeps its world rotation). Nothing above the hips changes.

Called from qingxiao_mocap.build_clip; hooks kept by the removed tools/patches/wire-qxmotion.py (tag patches-frozen).
"""
import math
import os

from mathutils import Vector

# Ground clips whose travel is laid on after the fact. Dashes and dodges slide
# on purpose, loops and gait transitions keep their source steps, and the
# flight clips never touch the floor.
PLANT = {
    "Stringblade_1",
    "Stringblade_2",
    # Not Stringblade_3: its source turns and steps for real, and stepping the
    # feet a second time on top of that fights it.
    "Stringblade_4",
    "Severing_Note_Judgement",
    "Billows_Beneath_Heaven",
    "Dodge_Counter",
    "Parry_Deflect",
    "Victory_Sheathe",
    "Outro_Depart",
}
DRIFT = 0.13  # metres a planted foot may fall behind before it steps
STEP = 6  # frames a step takes
LOOK = 4  # frames past its landing a step aims at
LIFT = 0.055  # height of a step, metres
AIR = 0.045  # a source foot this far above its lowest point is in the air
REACH = 0.995  # share of the leg's length it may stretch to
SOFT = 0.96  # past this share a leg eases into full reach instead of snapping straight

LEGS = (("fl", "LeftUpLeg", "LeftLeg", "LeftFoot"), ("fr", "RightUpLeg", "RightLeg", "RightFoot"))


def _flat(v):
    return Vector((v.x, v.y))


def _turned(base3, delta, q):
    """`q` after the world-space turn `delta`, for a bone whose parent-and-rest
    rotation is `base3`."""
    m = base3.to_quaternion()
    return (m.conjugated() @ delta @ m @ q).normalized()


def _plan(ankle, heading, n):
    """Where each ankle goes, frame by frame: (x, y, extra height)."""
    tags = list(ankle)
    low = {t: min(p.z for p in ankle[t]) for t in tags}
    pin = {t: _flat(ankle[t][0]) for t in tags}
    step = {t: None for t in tags}
    done = {t: False for t in tags}
    # How far a lifted foot still is from where the source has it.
    off = {t: Vector((0.0, 0.0)) for t in tags}
    out = {t: [] for t in tags}
    count = 0
    for i in range(n):
        left = n - 1 - i
        air = {t: ankle[t][i].z - low[t] > AIR for t in tags}
        for t in tags:
            s = step[t]
            if s and i >= s["end"]:
                pin[t], step[t] = s["to"], None
            if air[t] and not step[t]:
                # The source's own step: follow it, giving up over a few frames
                # whatever the foot had fallen behind by when it left the floor.
                here = _flat(ankle[t][i])
                off[t] = (pin[t] - here) * 0.6 if (pin[t] - here).length > 1e-4 else Vector((0.0, 0.0))
                pin[t] = here + off[t]
        if not any(step.values()) and left >= 3:
            best = None
            for t in tags:
                if air[t] or done[t]:
                    continue
                here, last = _flat(ankle[t][i]), _flat(ankle[t][-1])
                drift = (here - pin[t]).length
                soon = (_flat(ankle[t][min(n - 1, i + STEP + LOOK)]) - pin[t]).length
                if drift > DRIFT or (drift > 0.4 * DRIFT and soon > 1.5 * DRIFT) or (
                    (last - here).length < 0.02 and (last - pin[t]).length > 0.025
                ):
                    key = (round(drift, 2), pin[t].dot(heading))
                    if best is None or key > best[0]:
                        best = (key, t)
            if best:
                t = best[1]
                span = max(3, min(STEP, left))
                land = i + span
                aim = _flat(ankle[t][min(n - 1, land + LOOK)])
                last = _flat(ankle[t][-1])
                # The last step this foot needs lands on its final place.
                if (last - aim).length < 0.9 * DRIFT or land + LOOK >= n - 1:
                    aim, done[t] = last, True
                step[t] = dict(start=i, end=land, frm=pin[t].copy(), to=aim)
                count += 1
        for t in tags:
            s = step[t]
            if s:
                u = (i - s["start"]) / (s["end"] - s["start"])
                e = u * u * (3 - 2 * u)
                p = s["frm"].lerp(s["to"], e)
                out[t].append((p.x, p.y, LIFT * math.sin(math.pi * u)))
            else:
                out[t].append((pin[t].x, pin[t].y, 0.0))
    # What is still owed at the very end is taken up over the last frames.
    for t in tags:
        last = _flat(ankle[t][-1])
        owed = last - Vector(out[t][-1][:2])
        if owed.length > 1e-4:
            for k in range(4):
                i = n - 1 - k
                if i < 0:
                    break
                w = 1 - k / 4
                x, y, z = out[t][i]
                out[t][i] = (x + owed.x * w, y + owed.y * w, z)
    return out, count


def plant_feet(pipe, frames, clip, spec):
    """Re-solve the legs of `frames` in place. Returns a short report, or None
    where the clip is not one this pass handles."""
    if clip.loop or not spec.get("plant", clip.name in PLANT):
        return None
    n = len(frames)
    if n < 8:
        return None
    FK = [pipe.eval_fk(fr["root_pos"], fr["hips_pos"], fr["quats"]) for fr in frames]
    ankle = {tag: [W[foot].translation.copy() for W in FK] for tag, _, _, foot in LEGS}
    heading = _flat(frames[-1]["root_pos"]) - _flat(frames[0]["root_pos"])
    plan, count = _plan(ankle, heading, n)

    def slide(path):
        return sum((_flat(path[i]) - _flat(path[i - 1])).length for i in range(1, n))

    before = sum(slide(ankle[t]) for t in ankle)
    after = sum(
        sum((Vector(plan[t][i][:2]) - Vector(plan[t][i - 1][:2])).length for i in range(1, n) if plan[t][i][2] == 0.0 == plan[t][i - 1][2])
        for t in plan
    )
    stretched = 0
    knees = {}
    for i, fr in enumerate(frames):
        W, q = FK[i], fr["quats"]
        for tag, up, leg, foot in LEGS:
            x, y, lift = plan[tag][i]
            src = ankle[tag][i]
            goal = Vector((x, y, src.z + lift))
            if (goal - src).length < 1e-4:
                continue
            hip, knee = W[up].translation, W[leg].translation
            thigh, shin = knee - hip, src - knee
            l1, l2 = thigh.length, shin.length
            line = goal - hip
            dist = line.length
            full = l1 + l2
            # A leg the source already holds straighter than SOFT may stay that
            # straight; beyond that it eases toward REACH, and the foot gives.
            was = src - hip
            base = max(full * SOFT, min(was.length, full * REACH))
            if dist > base:
                room = full * REACH - base
                dist = base + room * (1 - math.exp(-(dist - base) / room)) if room > 1e-5 else base
                stretched += 1
            dist = max(dist, abs(l1 - l2) + 0.02)
            line.normalize()
            # The knee keeps the side it bends to in the source: that direction,
            # taken off the source's own hip-ankle line and carried over to the new
            # one. (Read off the new line it flips wherever the two lines cross.)
            was.normalize()
            pole = thigh - was * thigh.dot(was)
            if pole.length > 0.03 * l1:
                pole = was.rotation_difference(line) @ pole
            else:
                pole = knees.get(tag) or Vector((0.0, -1.0, 0.0))
            pole = pole - line * pole.dot(line)
            pole.normalize()
            knees[tag] = pole
            ca = max(-1.0, min(1.0, (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)))
            knee2 = hip + line * (l1 * ca) + pole * (l1 * math.sqrt(1 - ca * ca))
            if os.environ.get("QX_PLANT_TRACE") == clip.name:
                print(f"TRACE {clip.name} f{i:02d} {tag} reach {(src - hip).length / full:.3f} -> {dist / full:.3f}  moved {(goal - src).length:.3f} lift {lift:.3f}")
            ankle2 = hip + line * dist
            d1 = thigh.rotation_difference(knee2 - hip)
            d2 = (d1 @ shin).rotation_difference(ankle2 - knee2)
            both = d2 @ d1
            up3 = (W[pipe.parent[up]] @ pipe.local_rest[up]).to_3x3()
            leg3 = d1.to_matrix() @ (W[up] @ pipe.local_rest[leg]).to_3x3()
            foot3 = both.to_matrix() @ (W[leg] @ pipe.local_rest[foot]).to_3x3()
            q[up] = _turned(up3, d1, q[up])
            q[leg] = _turned(leg3, d2, q[leg])
            # The foot keeps the world rotation the source gave it.
            q[foot] = _turned(foot3, both.conjugated(), q[foot])
    report = dict(steps=count, slide_before=round(before, 3), slide_after=round(after, 3), stretched=stretched)
    print(f"PLANT {clip.name:24s} steps {count}  floor slide {before:.2f} m -> {after:.2f} m  leg eased short of its goal on {stretched} frames")
    return report
