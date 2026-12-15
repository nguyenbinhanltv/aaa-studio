"""Suhsin's clips as key poses (pure Python, no bpy).

Angles are degrees about the armature's axes at rest, in "character terms":
  x > 0  pitches forward (spine, head) / swings a leg or arm backward... see below
  y > 0  leans to the character's left; for an arm: lowers it toward the side
  z > 0  turns to the character's left; for an arm: swings it backward
Right-side bones take the SAME meaning as their left twins (the baker mirrors
y and z), so a symmetric pose writes equal numbers on both sides.
For arms and legs: x < 0 swings the limb forward, x > 0 back. For a forearm
(elbow) and shin (knee) bend: forearm z < 0 folds the hand forward, shin x > 0
folds the foot back.

Special channels:
  "hips_loc": (right, forward, up) metres
  "tails":    (spread, lift, curl) degrees for the six tails
  "clawL"/"clawR": finger curl 0 open .. 1 claw
  "orb":      orb scale (colossal only)
"""
import math

FPS = 60


def lerp(a, b, t):
    return a + (b - a) * t


def ease(u):
    u = max(0.0, min(1.0, u))
    return u * u * (3 - 2 * u)


BASE = {
    "Hips": (0, 0, 0),
    "Spine": (0, 0, 0),
    "Spine1": (0, 0, 0),
    "Spine2": (0, 0, 0),
    "Neck": (0, 0, 0),
    "Head": (0, 0, 0),
    "LeftShoulder": (0, 0, 0),
    "RightShoulder": (0, 0, 0),
    "LeftArm": (0, 0, 0),
    "RightArm": (0, 0, 0),
    "LeftForeArm": (0, 0, 0),
    "RightForeArm": (0, 0, 0),
    "LeftHand": (0, 0, 0),
    "RightHand": (0, 0, 0),
    "LeftUpLeg": (0, 0, 0),
    "RightUpLeg": (0, 0, 0),
    "LeftLeg": (0, 0, 0),
    "RightLeg": (0, 0, 0),
    "LeftFoot": (0, 0, 0),
    "RightFoot": (0, 0, 0),
    "hips_loc": (0, 0, 0),
    "tails": (0, 0, 0),
    "clawL": (0.15, 0, 0),
    "clawR": (0.15, 0, 0),
    "orb": (1, 0, 0),
}


def P(**kw):
    """A full pose: BASE overridden by the given channels (tuples of 3)."""
    p = dict(BASE)
    for k, v in kw.items():
        if not isinstance(v, tuple):
            v = (v, 0, 0)
        p[k] = v
    return p


def merge(a, **kw):
    p = dict(a)
    for k, v in kw.items():
        if not isinstance(v, tuple):
            v = (v, 0, 0)
        p[k] = v
    return p


# Floating stance: arms relaxed low and a little forward, elbows soft, one leg
# trailing (toes pointed), head slightly down toward the opponent.
FLOAT = P(
    Spine=(3, 0, 0),
    Spine2=(-2, 0, 0),
    Head=(6, 0, 0),
    LeftArm=(-12, 26, 0),
    RightArm=(-12, 26, 0),
    LeftForeArm=(0, 0, -22),
    RightForeArm=(0, 0, -22),
    LeftHand=(0, -8, 0),
    RightHand=(0, -8, 0),
    LeftUpLeg=(-6, 0, 2),
    RightUpLeg=(10, 0, -2),
    LeftLeg=(10, 0, 0),
    RightLeg=(26, 0, 0),
    LeftFoot=(28, 0, 0),
    RightFoot=(32, 0, 0),
    hips_loc=(0, 0, 0.05),
    tails=(12, 6, 10),
)


class Clip:
    def __init__(self, name, dur, keys, loop=False, overlay=None, strike=None):
        self.name, self.dur, self.keys, self.loop = name, dur, keys, loop
        self.overlay = overlay
        self.strike = strike
        self.frames = int(round(dur * FPS))

    def pose(self, t):
        keys = self.keys
        if self.loop:
            t = t % self.dur
        # Find the segment, Catmull-Rom between key poses.
        n = len(keys)
        i = 0
        while i < n - 1 and keys[i + 1][0] <= t:
            i += 1
        if i >= n - 1:
            out = dict(keys[-1][1])
        else:
            t0, p1 = keys[i][0], keys[i][1]
            t1, p2 = keys[i + 1][0], keys[i + 1][1]
            p0 = keys[i - 1][1] if i > 0 else (keys[-2][1] if self.loop and n > 2 else p1)
            p3 = keys[i + 2][1] if i + 2 < n else (keys[1][1] if self.loop and n > 2 else p2)
            ease_kind = keys[i + 1][2] if len(keys[i + 1]) > 2 else "smooth"
            u = (t - t0) / max(1e-6, t1 - t0)
            if ease_kind == "smooth":
                u = ease(u)
            elif ease_kind == "fast":  # snappy strike
                u = 1 - (1 - max(0, min(1, u))) ** 3
            elif ease_kind == "slow":  # late acceleration
                u = max(0, min(1, u)) ** 2.2
            out = {}
            for k in p1:
                a, b = p1[k], p2[k]
                c0, c3 = p0.get(k, a), p3.get(k, b)
                out[k] = tuple(cr(c0[j], a[j], b[j], c3[j], u) for j in range(3))
        if self.overlay:
            self.overlay(t, out)
        return out


def cr(p0, p1, p2, p3, u):
    # Centripetal-ish Catmull-Rom with tension 0.5, clamped tangents so keys hold.
    m1 = 0.5 * (p2 - p0) * 0.6
    m2 = 0.5 * (p3 - p1) * 0.6
    u2, u3 = u * u, u * u * u
    return (2 * u3 - 3 * u2 + 1) * p1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2 + (u3 - u2) * m2


def add(out, k, v):
    a = out.get(k, (0, 0, 0))
    out[k] = (a[0] + v[0], a[1] + v[1], a[2] + v[2])


def breathe(period, amp=1.0):
    def f(t, out):
        w = 2 * math.pi * t / period
        add(out, "hips_loc", (0, 0, 0.035 * amp * math.sin(w)))
        add(out, "Spine1", (1.2 * amp * math.sin(w + 0.6), 0, 0))
        add(out, "Spine2", (-1.5 * amp * math.sin(w + 1.0), 0, 0.8 * amp * math.sin(w * 0.5)))
        add(out, "Head", (1.0 * amp * math.sin(w + 1.6), 1.5 * amp * math.sin(w * 0.5 + 0.4), 0))
        add(out, "LeftArm", (2 * amp * math.sin(w + 0.9), 2.5 * amp * math.sin(w + 0.3), 0))
        add(out, "RightArm", (2 * amp * math.sin(w + 1.3), 2.5 * amp * math.sin(w + 0.8), 0))
        add(out, "LeftForeArm", (0, 0, -3 * amp * math.sin(w + 1.4)))
        add(out, "RightForeArm", (0, 0, -3 * amp * math.sin(w + 1.9)))
        add(out, "LeftUpLeg", (3 * amp * math.sin(w * 0.5), 0, 0))
        add(out, "RightUpLeg", (-3 * amp * math.sin(w * 0.5), 0, 0))
        add(out, "tails", (3 * amp * math.sin(w * 0.5), 4 * amp * math.sin(w + 0.5), 0))

    return f


# ------------------------------------------------------------------ duel clips
def duel_clips():
    S = 0.89  # strike time, matches the game's telegraph (2.25 s .. 3.14 s)
    clips = []
    clips.append(Clip("Fox_Idle_Float", 4.0, [(0, FLOAT), (4.0, FLOAT)], loop=True, overlay=breathe(4.0)))

    # Acrobatic dash: coil, a forward flip across the gap, the heel/claw lands on
    # the strike, then she glides back to her place.
    coil = merge(FLOAT, Spine=(14, 0, 0), Spine1=(8, 0, 0), Head=(-6, 0, 0), LeftArm=(30, 30, 8), RightArm=(30, 30, 8),
                 LeftForeArm=(0, 0, -40), RightForeArm=(0, 0, -40), LeftUpLeg=(-50, 0, 0), RightUpLeg=(-30, 0, 0),
                 LeftLeg=(80, 0, 0), RightLeg=(60, 0, 0), hips_loc=(0, -0.35, -0.2), tails=(30, 20, 30), clawL=0.6, clawR=0.6)
    tuck = merge(coil, Hips=(180, 0, 0), Spine=(30, 0, 0), LeftUpLeg=(-95, 0, 0), RightUpLeg=(-95, 0, 0),
                 LeftLeg=(120, 0, 0), RightLeg=(120, 0, 0), LeftArm=(-40, 40, 0), RightArm=(-40, 40, 0),
                 hips_loc=(0, 1.3, 0.7), tails=(-10, -20, 40))
    land = merge(FLOAT, Hips=(360, 0, 0), Spine=(26, 0, -10), Spine2=(10, 0, -14), Head=(-10, 0, 10),
                 RightArm=(-80, 10, -20), RightForeArm=(0, 0, -6), LeftArm=(30, 40, 20), LeftForeArm=(0, 0, -30),
                 LeftUpLeg=(-70, 0, 0), RightUpLeg=(20, 0, 0), LeftLeg=(30, 0, 0), RightLeg=(60, 0, 0),
                 hips_loc=(0, 2.2, -0.1), tails=(40, 30, -10), clawR=1, clawL=0.4)
    back = merge(FLOAT, Hips=(360, 0, 0), hips_loc=(0, 0.6, 0.15), tails=(20, 10, 20))
    home = merge(FLOAT, Hips=(360, 0, 0))
    clips.append(Clip("Fox_Acrobatic_Dash", 1.8, [(0, FLOAT), (0.42, coil), (0.66, tuck, "smooth"), (S, land, "fast"),
                                                  (1.25, back), (1.8, home)], strike=S))

    # Claw arc: right hand drawn high and back (gold telegraph), torso coiled;
    # a diagonal tearing sweep across her body on the strike.
    wind = merge(FLOAT, Spine=(-4, 0, -18), Spine1=(-4, 0, -12), Spine2=(-6, -6, -14), Head=(4, 0, 22),
                 RightShoulder=(0, -10, 10), RightArm=(20, -55, 40), RightForeArm=(0, 0, -50), RightHand=(0, 20, 0),
                 LeftArm=(-50, 30, -20), LeftForeArm=(0, 0, -20), LeftUpLeg=(10, 0, 0), RightUpLeg=(-20, 0, 0),
                 hips_loc=(0, -0.25, 0.12), tails=(30, 25, 20), clawR=1, clawL=0.3)
    tense = merge(wind, RightArm=(26, -62, 48), Spine2=(-8, -8, -18), hips_loc=(0, -0.3, 0.16), tails=(36, 32, 26))
    sweep = merge(FLOAT, Spine=(16, 0, 20), Spine1=(8, 0, 14), Spine2=(10, 6, 16), Head=(8, 0, -12),
                  RightShoulder=(0, 8, -8), RightArm=(-70, 30, -60), RightForeArm=(0, 0, -8), RightHand=(0, -10, 0),
                  LeftArm=(30, 40, 30), LeftForeArm=(0, 0, -40), LeftUpLeg=(-30, 0, 0), RightUpLeg=(14, 0, 0),
                  hips_loc=(0, 0.55, -0.05), tails=(44, 10, -20), clawR=1, clawL=0.3)
    follow = merge(sweep, RightArm=(-50, 50, -75), Spine=(18, 0, 26), hips_loc=(0, 0.62, -0.06))
    clips.append(Clip("Fox_Claw_Arc", 1.7, [(0, FLOAT), (0.55, wind), (0.8, tense, "slow"), (S, sweep, "fast"),
                                            (1.06, follow), (1.7, FLOAT)], strike=S))

    # Summon burst: both hands rise overhead gathering fox-fire, then drive down.
    raise_ = merge(FLOAT, Spine=(-8, 0, 0), Spine2=(-10, 0, 0), Head=(-14, 0, 0), LeftArm=(-150, 30, 0),
                   RightArm=(-150, 30, 0), LeftForeArm=(0, 0, -30), RightForeArm=(0, 0, -30), LeftHand=(0, 10, 0),
                   RightHand=(0, 10, 0), hips_loc=(0, -0.1, 0.35), tails=(50, 40, 10), clawL=0, clawR=0)
    peak = merge(raise_, Spine2=(-14, 0, 0), Head=(-20, 0, 0), hips_loc=(0, -0.15, 0.45), tails=(60, 50, 0))
    drive = merge(FLOAT, Spine=(22, 0, 0), Spine1=(10, 0, 0), Spine2=(8, 0, 0), Head=(10, 0, 0),
                  LeftArm=(-60, 10, -10), RightArm=(-60, 10, -10), LeftForeArm=(0, 0, -6), RightForeArm=(0, 0, -6),
                  LeftHand=(0, -30, 0), RightHand=(0, -30, 0), hips_loc=(0, 0.2, 0.1), tails=(70, 10, -20),
                  clawL=0.1, clawR=0.1)
    clips.append(Clip("Fox_Summon_Burst", 1.9, [(0, FLOAT), (0.5, raise_), (0.8, peak, "slow"), (S, drive, "fast"),
                                                (1.2, drive), (1.9, FLOAT)], strike=S))

    # Spirit unleash: gather (arms crossed), then everything opens at once.
    gather = merge(FLOAT, Spine=(16, 0, 0), Spine1=(10, 0, 0), Head=(14, 0, 0), LeftArm=(-40, 10, -60),
                   RightArm=(-40, 10, -60), LeftForeArm=(0, 0, -70), RightForeArm=(0, 0, -70),
                   LeftUpLeg=(-30, 0, 0), RightUpLeg=(-20, 0, 0), LeftLeg=(50, 0, 0), RightLeg=(60, 0, 0),
                   hips_loc=(0, 0, -0.05), tails=(-20, -20, 40), clawL=0.8, clawR=0.8)
    burst = merge(FLOAT, Spine=(-14, 0, 0), Spine1=(-8, 0, 0), Spine2=(-12, 0, 0), Head=(-18, 0, 0),
                  LeftArm=(-30, -10, 20), RightArm=(-30, -10, 20), LeftForeArm=(0, 0, -4), RightForeArm=(0, 0, -4),
                  LeftHand=(0, -20, 0), RightHand=(0, -20, 0), LeftUpLeg=(4, 0, 0), RightUpLeg=(4, 0, 0),
                  LeftLeg=(6, 0, 0), RightLeg=(6, 0, 0), hips_loc=(0, -0.05, 0.6), tails=(80, 60, -10),
                  clawL=0, clawR=0)
    clips.append(Clip("Fox_Spirit_Unleash", 2.4, [(0, FLOAT), (0.6, gather), (0.8, gather), (S, burst, "fast"),
                                                  (1.6, merge(burst, hips_loc=(0, -0.05, 0.55))), (2.4, FLOAT)], strike=S))

    # Stagger: knocked back, then a slump she holds while broken.
    reel = merge(FLOAT, Spine=(-20, 6, 0), Spine1=(-10, 0, 0), Head=(-24, 0, 8), LeftArm=(30, 0, 30),
                 RightArm=(20, 10, 40), LeftForeArm=(0, 0, -50), RightForeArm=(0, 0, -30),
                 hips_loc=(0, -0.45, 0.05), tails=(-10, -10, 20), clawL=0.5, clawR=0.5)
    slump = merge(FLOAT, Spine=(26, 0, 0), Spine1=(14, 0, 0), Spine2=(8, 0, 0), Head=(26, 0, 0),
                  LeftArm=(0, 40, 0), RightArm=(0, 40, 0), LeftForeArm=(0, 0, -10), RightForeArm=(0, 0, -10),
                  LeftUpLeg=(-40, 0, 0), RightUpLeg=(-20, 0, 0), LeftLeg=(70, 0, 0), RightLeg=(80, 0, 0),
                  hips_loc=(0, -0.25, -0.3), tails=(-20, -40, 10), clawL=0.3, clawR=0.3)
    clips.append(Clip("Fox_Stagger", 1.4, [(0, FLOAT), (0.18, reel, "fast"), (0.7, slump), (1.4, slump)]))

    # Defeat: falls out of the air onto her knees, then folds forward.
    drop = merge(slump, hips_loc=(0, -0.2, -0.55), Head=(-10, 0, 0), Spine=(-6, 0, 0))
    kneel = merge(FLOAT, Spine=(30, 0, 0), Spine1=(16, 0, 0), Spine2=(8, 0, 0), Head=(30, 0, 8),
                  LeftArm=(-10, 50, 0), RightArm=(-10, 50, 0), LeftForeArm=(0, 0, -20), RightForeArm=(0, 0, -20),
                  LeftUpLeg=(-90, 0, 4), RightUpLeg=(-90, 0, -4), LeftLeg=(150, 0, 0), RightLeg=(150, 0, 0),
                  LeftFoot=(30, 0, 0), RightFoot=(30, 0, 0), hips_loc=(0, -0.05, -0.72), tails=(-30, -60, 0),
                  clawL=0.2, clawR=0.2)
    fold = merge(kneel, Spine=(50, 0, 0), Spine1=(26, 0, 0), Head=(30, 0, 10), LeftArm=(-30, 60, 0),
                 RightArm=(-30, 60, 0), tails=(-30, -70, -10))
    clips.append(Clip("Fox_Defeat", 2.6, [(0, FLOAT), (0.25, merge(reel, hips_loc=(0, -0.4, 0.15)), "fast"),
                                          (0.9, drop), (1.4, kneel), (2.2, fold), (2.6, fold)]))
    return clips


# ------------------------------------------------------------------ colossal clips
CRADLE = P(
    Spine=(8, 0, 0),
    Spine1=(4, 0, 0),
    Head=(18, 0, 0),
    LeftArm=(-40, 26, -40),
    RightArm=(-40, 26, -40),
    LeftForeArm=(0, 0, -62),
    RightForeArm=(0, 0, -62),
    LeftHand=(0, -40, 0),
    RightHand=(0, -40, 0),
    tails=(0, 0, 0),
    clawL=0.35,
    clawR=0.35,
    orb=1,
)


def colossal_clips():
    clips = []
    clips.append(Clip("Colossal_Cradle_Orb", 6.0, [(0, CRADLE), (6.0, CRADLE)], loop=True, overlay=breathe(6.0, 1.5)))

    reach = merge(CRADLE, Spine=(14, 0, 12), Head=(10, 0, -10), RightArm=(-70, 10, -20), RightForeArm=(0, 0, -20),
                  RightHand=(0, 20, 0), clawR=0.0, orb=0.6)
    curl = merge(reach, RightForeArm=(0, 0, -40), clawR=0.9)

    def beckon(t, out):
        breathe(5.0, 1.2)(t, out)

    clips.append(Clip("Colossal_Beckon_Vortex", 5.0, [(0, CRADLE), (1.2, reach), (1.9, curl), (2.5, reach), (3.2, curl),
                                                      (3.8, reach), (5.0, CRADLE)], overlay=beckon))

    rise = merge(CRADLE, Spine=(-12, 0, 0), Spine2=(-10, 0, 0), Head=(-20, 0, 0), LeftArm=(-160, 20, 0),
                 RightArm=(-160, 20, 0), LeftForeArm=(0, 0, -20), RightForeArm=(0, 0, -20), LeftHand=(0, 0, 0),
                 RightHand=(0, 0, 0), clawL=0.7, clawR=0.7, orb=1.3)
    slam = merge(CRADLE, Spine=(34, 0, 0), Spine1=(16, 0, 0), Spine2=(10, 0, 0), Head=(16, 0, 0),
                 LeftArm=(-75, 10, -10), RightArm=(-75, 10, -10), LeftForeArm=(0, 0, -4), RightForeArm=(0, 0, -4),
                 LeftHand=(0, -20, 0), RightHand=(0, -20, 0), clawL=1, clawR=1, orb=0.0)
    clips.append(Clip("Colossal_Cataclysm_Slam", 5.5, [(0, CRADLE), (2.5, rise), (3.0, merge(rise, Spine=(-16, 0, 0))),
                                                       (3.41, slam, "fast"), (4.4, slam), (5.5, CRADLE)], strike=3.41))
    return clips
