"""Qingxiao: the walk keyed by hand, and the skirt weighted off the thighs
(work/xiao-ref/PLAN-anymove-eval.md, steps 5 and 6; the user, 15/12/2026: "Có sửa", "làm lại").

walk(rig, fs, SH)
    The mocap Walk (feet sliding 3-4 cm a step, both arms through her sides) is replaced by a keyed walk in
    the way of Run_Loop: the same length (1.05 s), speed (1.266 m/s) and step events, so the game's blend of
    walk, run and sprint keeps its phase. Each foot is down 62% of the stride and moves back at exactly the
    walking speed while it is down; the heel lifts over the ball, the foot swings through on a smooth arc and
    lands heel first. The hips sway over the standing foot and are highest over it, the pelvis turns with the
    swinging leg and the chest against it. The left hand stays behind the back (the user's choice for the
    stances), the right arm swings a little against the left leg, palm to her side.

skirt(rig)
    The dress panels hanging around the thighs were skinned to the thigh bones up to 79 cm from them, so a
    lifted knee stretched them five times over and tore them apart. Weight a thigh holds on skin farther than
    NEAR from its bone goes over to the hips, all of it beyond FAR, smoothly between: what lies on the leg
    still follows the leg.

install(fs) is called by qingxiao_arms.install; QX_POLISH=0 leaves both out.
"""
import math
import os

from mathutils import Vector

import qingxiao_clips as QC
from rig_kit import K

ON = os.environ.get("QX_POLISH") != "0"
TAU = math.tau
FPS = 60

# ------------------------------------------------------------------ the walk
PERIOD, STANCE, SPEED = 1.05, 0.62, 1.266
FRONT = 0.40
BACK = SPEED * STANCE * PERIOD - FRONT
# The ball of each foot from its ankle (ahead, below) with the foot flat, measured on the rig: the left
# shoe stands almost upright over its ball. HEEL is where the heel meets the ground (behind, below).
BALL = dict(fl=(0.029, 0.128), fr=(0.094, 0.094))
HEEL = (0.05, 0.10)
FEET_X = dict(fl=-0.070, fr=0.070)
# The right wrist from the shoulder (out, ahead, up), at the front and back of its swing.
WALK_ARM = dict(front=(0.12, 0.12, -0.47), back=(0.13, -0.10, -0.48), pole=(0.22, -0.95, -0.10),
                palm=(-1.0, 0.10, 0.0), grip=0.30)
LAG_WALK = dict(chest=0.020, armR=0.034, armL=0.034, head=0.030)


def _smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3.0 - 2.0 * t)


def _foot_keys(fk, off):
    """[(phase, (x, y, z, yaw, pitch))] of one foot over a stride; phase 0 is its heel strike."""
    ahead, below = BALL[fk]
    x, yaw = FEET_X[fk], (0.02 if fk == "fl" else -0.02)
    out = []
    v = -(FRONT + BACK) / (STANCE * PERIOD)  # m/s in her frame while the foot is down
    # Down: back at the walking speed; flat from 7%, the heel rises over the ball from 40%.
    for ph, pitch in ((0.0, -0.10), (0.07, 0.0), (0.22, 0.0), (0.40, 0.0), (0.50, 0.16), (STANCE, 0.55)):
        y = FRONT + v * ph * PERIOD
        if pitch >= 0.0:  # turning over the ball
            roll = ahead * (1.0 - math.cos(pitch)) + below * math.sin(pitch)
        else:  # the toe comes down about the heel
            roll = -HEEL[0] * (1.0 - math.cos(pitch)) + HEEL[1] * math.sin(pitch)
        out.append((ph, (x, y + roll, 0.0, yaw, pitch)))
    # Up: a Hermite arc from where it left to where it lands. It lands already moving back at the
    # ground's speed, so the foot does not skid forward as it touches down.
    y0 = -BACK + BALL[fk][0] * (1.0 - math.cos(0.55)) + BALL[fk][1] * math.sin(0.55)
    y1 = FRONT
    span = (1.0 - STANCE) * PERIOD
    n = 18
    for i in range(1, n):
        s = i / n
        h00, h10, h01, h11 = 2 * s**3 - 3 * s**2 + 1, s**3 - 2 * s**2 + s, -2 * s**3 + 3 * s**2, s**3 - s**2
        y = h00 * y0 + h10 * span * v * 0.6 + h01 * y1 + h11 * span * v * 1.0
        z = 0.078 * math.sin(math.pi * s) ** 1.3 + 0.025 * _smooth(0.0, 0.25, s) * (1.0 - _smooth(0.25, 0.6, s))
        pitch = (0.55 + 0.35 * _smooth(0.0, 0.18, s)) * (1.0 - _smooth(0.18, 0.75, s)) - 0.10 * _smooth(0.75, 1.0, s)
        out.append((STANCE + (1.0 - STANCE) * s, (x, y, z, yaw, pitch)))
    return [((ph + off) % 1.0, val) for ph, val in out]


def walk(rig, fs, SH, arms_mod):
    keys = {}

    def put(ph, **ch):
        t = round((ph % 1.0) * PERIOD, 4)
        keys.setdefault(t, K(t, "linear")).update(ch)

    for fk, off in (("fl", 0.0), ("fr", 0.5)):
        for ph, val in _foot_keys(fk, off):
            put(ph, **{fk: val})
    n = 16
    stance = {k: v for k, v in SH.items() if k not in ("fl", "fr")}
    for i in range(n):
        ph = i / n
        a = TAU * ph
        put(ph, **stance)
        put(ph, root=(0.0, 0.0),
            hips=(-0.016 * math.sin(a - 0.377), 0.0, -0.030 + 0.011 * math.cos(2.0 * a - 3.896)),
            hrot=(-0.07 * math.cos(a), 0.03, 0.022 * math.sin(a)),
            chest=(0.10 * math.cos(a), 0.02, -0.018 * math.sin(a)),
            look=(0.0,), head=(0.0, -0.015, 0.0), kl=(0.06,), kr=(0.06,))
    walk_events = [("step", 0.0, dict(foot="l")), ("step", PERIOD * 0.5, dict(foot="r"))]
    c = fs.FlyClip("Walk", PERIOD, [keys[t] for t in sorted(keys)], loop=True, stance="Sheathed", plants=[],
                   events=walk_events, speed=SPEED, lag=LAG_WALK)
    # Arms: the left behind the back as in the stance, the right swinging against the left leg.
    sh = arms_mod._stance_arms(SH)
    akeys = []
    for i in range(n):
        t = PERIOD * i / n
        raw = arms_mod.swing(rig, c, t, (i / n) % 1.0, WALK_ARM)
        v = dict(raw)
        for ch in ("hl", "el", "pl"):
            v[ch] = sh[ch]
        v["grip"], v["gr"] = sh["grip"], (WALK_ARM["grip"],)
        akeys.append((t, v, "linear"))
    arms_mod._set(fs, c, akeys, WALK_ARM["grip"])
    return c


# The parts of a stride each foot is down, for the game's foot locks (share of the clip).
WALK_LOCKS = [["fl", 0.03, round(STANCE - 0.02, 4)], ["fr", 0.53, 1.0], ["fr", 0.0, round(STANCE - 0.52, 4)]]


# ------------------------------------------------------------------ the skirt
NEAR, FAR = 0.08, 0.30
SHARE = 0.7  # how much of the far thigh weight goes to the hips: 0.7 stretched the fewest edges in the clips (0, .5, .7, .8, .9, 1 tried)
if os.environ.get("QX_SKIRT"):  # tuning runs: "near,far,share"
    NEAR, FAR, SHARE = (float(x) for x in os.environ["QX_SKIRT"].split(","))


def _seg(p, a, b):
    ab = b - a
    u = max(0.0, min(1.0, (p - a).dot(ab) / max(1e-9, ab.length_squared)))
    return (p - (a + ab * u)).length


def skirt(rig):
    ob, me, arm = rig.mesh, rig.mesh.data, rig.arm
    M = arm.matrix_world
    B = arm.data.bones
    legs = {s + "UpLeg": (M @ B[s + "UpLeg"].head_local, M @ B[s + "Leg"].head_local) for s in ("Left", "Right")}
    names = {g.index: g.name for g in ob.vertex_groups}
    groups = {g.name: g for g in ob.vertex_groups}
    moved_v, moved_w, far_before = 0, 0.0, 0
    for v in me.vertices:
        w = {names[g.group]: g.weight for g in v.groups if g.weight > 1e-5}
        if not any(n in w for n in legs):
            continue
        p = ob.matrix_world @ v.co
        take = 0.0
        for n, (h, k) in legs.items():
            if n not in w:
                continue
            d = _seg(p, h, k)
            if d > 0.25 and w[n] > 0.1:
                far_before += 1
            f = _smooth(NEAR, FAR, d) * SHARE
            if f <= 0.0:
                continue
            take += w[n] * f
            w[n] *= 1.0 - f
        if take <= 1e-4:
            continue
        w["Hips"] = w.get("Hips", 0.0) + take
        top = sorted(w.items(), key=lambda x: -x[1])[:4]
        total = sum(x for _, x in top)
        new = {n: x / total for n, x in top if x / total > 0.004}
        total = sum(new.values())
        new = {n: x / total for n, x in new.items()}
        for g in list(v.groups):
            n = names[g.group]
            if n not in new:
                groups[n].remove([v.index])
        for n, x in new.items():
            groups[n].add([v.index], x, "REPLACE")
        moved_v += 1
        moved_w += take
    print(f"QXSKIRT thigh weight moved to the hips on {moved_v} vertices ({moved_w:.0f} in all); "
          f"{far_before} had a thigh weight > 0.1 more than 25 cm from the bone")


# ------------------------------------------------------------------ hooks
def install(fs, arms_mod):
    if not ON or getattr(fs, "_qx_polish", False):
        return
    fs._qx_polish = True
    build = fs.build

    def build_with_walk(rig, prev):
        clips = build(rig, prev)
        SH = fs.free_stance(rig, QC.SHEATHED, False)
        clips.append(walk(rig, fs, SH, arms_mod))
        print("QXPOLISH Walk keyed by hand")
        return clips

    fs.build = build_with_walk
    replace = fs.replace

    def replace_and_skirt(rig, clips, payload, only=None):
        skirt(rig)
        clips, payload = replace(rig, clips, payload, only)
        if "Walk" in payload:
            payload["Walk"]["footLocks"] = WALK_LOCKS
            payload["Walk"]["speed"] = SPEED
        return clips, payload

    fs.replace = replace_and_skirt
