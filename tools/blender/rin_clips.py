"""Rin's combat clips, authored as key poses (see rin_rig.py for the channel list).

Run:  blender -b --python tools/blender/rin_clips.py -- [--only A,B] [--sheet DIR] [--no-export]

Positions are metres in character space (x right, y forward, z up) on a stage where
Rin starts at the origin facing +y. Feet and hips are world positions, so a foot
that keeps its numbers between two keys is planted. `root` is the ground travel the
game applies to the character; every clip ends in the combat stance standing on its
final root, so it hands back to Idle_Graceful without a slide.
"""

import sys, os, math, json

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, rin_rig

importlib.reload(rin_rig)
from rin_rig import *

TAU = math.tau

# Combat stance (waki-gamae): body bladed to the right, left foot forward, the blade
# trailing low behind the rear hip and the free hand forward as a guard.
STANCE = dict(
    root=(0, 0),
    hips=(0.0, 0.0, -0.07),
    hrot=(-0.45, 0.06, 0.0),
    chest=(-0.15, 0.08, 0.0),
    look=(0.0,),
    head=(0, 0, 0),
    fl=(-0.14, 0.22, 0, 0.05, 0),
    fr=(0.17, -0.26, 0, -0.7, 0),
    kl=(0.12,),
    kr=(0.2,),
    hr=(0.3, 0.3, -0.9, 0.85),
    hl=(-0.45, 0.45, -0.75, 0.75),
    er=(0.35, -0.45, -0.8),
    el=(-0.35, -0.45, -0.8),
    sw=(-0.53, 0.6, -0.6),
    grip=(0.3,),
)


def ST(y=0.0, x=0.0, turns=0.0, **kw):
    """The stance standing on root (x, y), optionally after whole turns of spin."""
    p = dict(STANCE)
    p["root"] = (x, y)
    p["hips"] = (STANCE["hips"][0] + x, STANCE["hips"][1] + y, STANCE["hips"][2])
    for f in ("fl", "fr"):
        v = STANCE[f]
        p[f] = (v[0] + x, v[1] + y, v[2], v[3] + turns * TAU, v[4])
    h = STANCE["hrot"]
    p["hrot"] = (h[0] + turns * TAU, h[1], h[2])
    p.update(kw)
    return p


def rot2(v, a):
    c, s = math.cos(a), math.sin(a)
    return (v[0] * c - v[1] * s, v[0] * s + v[1] * c)


CLIPS = []


def clip(*a, **k):
    CLIPS.append(Clip(*a, **k))


def sample(name, t, y=0.0):
    """Key values of an earlier clip at time t, standing on root (0, y)."""
    c = next(c for c in CLIPS if c.name == name)
    out = {}
    for ch, (kind, _) in CHANNELS.items():
        v = c.value(ch, t)
        out[ch] = tuple(v[0]) + (v[1],) if kind == "arm" else tuple(v)
    out["root"] = (0.0, y)
    out["hips"] = (out["hips"][0], out["hips"][1] + y, out["hips"][2])
    for f in ("fl", "fr"):
        out[f] = (out[f][0], out[f][1] + y) + out[f][2:]
    return out


def settle(t0, t1, base, blade, off, land=0.45, dip=0.02):
    """Recovery tail from t0 to t1, ending in the stance `base`.

    The body arrives over its final footing `land` of the way through and only
    breathes out after that; the blade finishes its turn through the `blade`
    keys (u, hand, direction) and the guard hand floats back through `off`
    (u, hand, grip), both on their own clocks, so nothing stops on one frame."""
    d = t1 - t0
    body = {k: base[k] for k in ("root", "hips", "hrot", "chest", "fl", "fr", "kl", "kr", "look", "head")}
    x, y, z = base["hips"]
    keys = [K(t0 + d * land, "out2", **dict(body, hips=(x, y, z - dip)))]
    keys += [K(t0 + d * u, "inout", hr=hand, sw=sword) for u, hand, sword in blade]
    keys += [K(t0 + d * u, "inout", hl=hand, grip=(g,)) for u, hand, g in off]
    return keys + [K(t1, "inout", **base)]


# Blade keys for the flourishes: the wrist stays beside the right hip while the
# point travels a full turn. ROLL_BACK sends it up and over the shoulder, then
# under and forward into the stance; ROLL_FRONT is the same turn the other way.
ROLL_BACK = [
    (0.25, (0.45, 0.35, -0.8, 0.8), (0.15, 0.75, 0.6)),
    (0.5, (0.5, 0.15, -0.85, 0.78), (0.2, -0.55, 0.8)),
    (0.74, (0.45, 0.1, -0.88, 0.8), (0.25, -0.8, -0.55)),
]
ROLL_FRONT = [
    (0.2, (0.5, -0.1, -0.8, 0.85), (0.3, -0.8, -0.5)),
    (0.45, (0.5, 0.0, -0.7, 0.8), (0.2, -0.5, 0.85)),
    (0.7, (0.4, 0.35, -0.7, 0.8), (0.0, 0.8, 0.6)),
]


# ------------------------------------------------------------------ Idle_Graceful
# Two breaths to one slow shift of weight onto the rear hip and back, so the loop
# never reads as a metronome. The blade and the guard hand trail the chest.
# Rest carry (A2): the katana hangs low at her right side from a loose wrist,
# point trailing back past her heels; the free hand rests by the scabbard's
# mouth at the left hip. The body keeps the stance; only the arms change.
# rin-grip2: the katana points ahead, low and a little across her, the forearm turned as in the stance (was sw (0.25, -0.75, -0.6):
# point trailing back past her heels, which the forearm could only reach wrung round).
REST = dict(
    hr=(0.22, 0.3, -0.93, 0.85),
    er=(0.4, -0.3, -0.85),
    sw=(-0.25, 0.85, -0.46),
    hl=(0.06, 0.36, -0.93, 0.78),
    el=(-0.45, -0.3, -0.85),
    grip=(0.5,),
)
clip(
    "Idle_Graceful",
    4.8,
    [
        K(0, **dict(STANCE, **REST)),
        K(
            1.2,
            "inout",
            hips=(0.008, 0.002, -0.058),
            hrot=(-0.45, 0.045, 0.01),
            chest=(-0.17, 0.04, -0.008),
            head=(0.02, -0.03, 0.01),
            hr=(0.23, 0.29, -0.93, 0.845),
            sw=(-0.24, 0.85, -0.47),  # rin-grip2
            hl=(0.07, 0.38, -0.92, 0.785),
            grip=(0.54,),
        ),
        K(
            2.4,
            "inout",
            hips=(0.03, -0.012, -0.076),
            hrot=(-0.47, 0.06, 0.032),
            chest=(-0.13, 0.085, -0.026),
            head=(-0.03, 0.0, -0.016),
            hr=(0.21, 0.31, -0.93, 0.855),
            sw=(-0.27, 0.86, -0.44),  # rin-grip2
            hl=(0.05, 0.34, -0.94, 0.775),
            grip=(0.46,),
        ),
        K(
            3.6,
            "inout",
            hips=(0.024, -0.006, -0.06),
            hrot=(-0.46, 0.045, 0.022),
            chest=(-0.16, 0.045, -0.02),
            head=(0.0, -0.03, -0.005),
            hr=(0.22, 0.29, -0.93, 0.845),
            sw=(-0.25, 0.85, -0.47),  # rin-grip2
            hl=(0.07, 0.37, -0.93, 0.79),
            grip=(0.52,),
        ),
    ],
    loop=True,
    lag=dict(chest=0.12, head=0.22, armR=0.28, sword=0.42, armL=0.34),
)


# ------------------------------------------------------------------ locomotion
# Ball of each foot from its ankle at rest: metres ahead, metres below (the right
# foot is the shorter one on this model; see RIGHT_LEG in rin_rig.py).
BALL = dict(fl=(0.087, 0.073), fr=(0.071, 0.073))


def locomotion(name, period, front, back, stance, kick, lean, chest_lean, drop, bounce, sprint):
    """In-place run cycle. The planted foot travels back in a straight line, so the
    authored ground speed is (front + back) / (stance * period).

    What is planted changes through the stance: the heel on landing, then the
    ball of the foot as the heel lifts. A foot key places the ankle and pitches
    the foot about it, so while the heel lifts the ankle is carried forward round
    the ball (`roll`); left on the line, the ball scrubs back 7-8 cm a step."""
    keys = {}

    def put(t, ease="linear", **ch):
        t = round(t % period, 4)
        keys.setdefault(t, K(t, ease)).update(ch)

    line = lambda ph: front - (front + back) * ph / stance
    table = [  # phase, y, z, toe-down pitch
        (0.0, front, 0.0, -0.3),
        (0.07, line(0.07), 0.0, 0.0),
        (0.5 * (0.07 + stance), line(0.5 * (0.07 + stance)), 0.0, 0.4),
        (stance, -back, 0.0, 0.8),
        (stance + 0.13, -back - 0.1, kick, 1.25),
        (stance + 0.36, 0.02, kick * 0.8, 0.55),
        (0.93, front + 0.04, 0.11, -0.25),
    ]
    for foot, x, off, yaw in (("fl", -0.075, 0.0, 0.03), ("fr", 0.075, 0.5, -0.03)):
        ahead, below = BALL[foot]
        for ph, y, z, pitch in table:
            roll = ahead * (1 - math.cos(pitch)) + below * math.sin(pitch) if 0.07 < ph <= stance else 0.0
            put((ph + off) * period, **{foot: (x, y + roll, z, yaw, pitch)})
    n = 16
    for i in range(n):
        a = TAU * i / n  # a = 0: left foot strikes
        t = period * i / n
        twist = 0.16 if sprint else 0.13
        put(
            t,
            root=(0, 0),
            hips=(-0.018 * math.sin(a), 0.0, drop + bounce * math.cos(2 * a - 1.0)),
            hrot=(-twist * math.cos(a), lean, 0.03 * math.sin(a)),
            chest=(twist * 1.9 * math.cos(a), chest_lean, -0.04 * math.sin(a)),
            look=(0.0,),
            head=(0, 0.02, 0),
            kl=(0.05,),
            kr=(0.05,),
            er=(0.4, -0.5, -0.6),
            el=(-0.5, -0.6, -0.5),
            grip=(0.7,),
        )
        swing = math.cos(a)  # +1 when the left leg is forward, so the left arm is back
        if sprint:
            put(
                t,
                hl=(-0.3, -0.25 - 0.5 * swing, -0.85 + 0.2 * abs(swing), 0.62),
                hr=(0.42, -0.72 + 0.05 * swing, -0.5, 0.98),
                sw=(0.5, -0.85, -0.14 + 0.04 * swing),
            )
        else:
            put(
                t,
                hl=(-0.22, -0.1 - 0.55 * swing, -0.82 + 0.12 * abs(swing), 0.58),
                # rin-grip4: run carry, hand further back, blade level behind, palm down
                hr=(0.4, -0.62 + 0.08 * swing, -0.67, 0.88),
                sw=(0.21, -0.98, -0.06 + 0.04 * swing),
            )
    clip(
        name,
        period,
        [keys[t] for t in sorted(keys)],
        loop=True,
        lag=dict(chest=0.015, armR=0.03, sword=0.05, head=0.03),
        speed=(front + back) / (stance * period),
        events=[("step", 0.0, dict(foot="l")), ("step", period * 0.5, dict(foot="r"))],
    )


locomotion("Run_Loop", 0.66, 0.40, 0.50, 0.34, 0.34, 0.2, 0.13, -0.075, 0.03, False)
locomotion("Sprint_Loop", 0.52, 0.46, 0.56, 0.27, 0.5, 0.36, 0.2, -0.12, 0.035, True)

# ------------------------------------------------------------------ Combo_1
# Front-foot advance into a rising diagonal cut, low right to high left.
clip(
    "Combo_1",
    0.6,
    [
        K(0, **STANCE),
        K(
            0.09,
            "out",
            root=(0, 0),
            hips=(0.03, -0.05, -0.15),
            hrot=(-0.8, 0.16, 0.03),
            chest=(-0.3, 0.12, 0.04),
            fl=(-0.14, 0.22, 0, 0.05, 0),
            fr=(0.17, -0.26, 0, -0.7, 0.15),
            hr=(0.5, -0.3, -0.82, 0.88),
            sw=(0.85, -0.3, -0.45),
            hl=(-0.3, 0.8, -0.45, 0.85),
        ),
        K(
            0.13,
            "in",
            root=(0, 0.2),
            hips=(-0.02, 0.28, -0.12),
            hrot=(-0.15, 0.14, 0.0),
            chest=(0.15, 0.1, -0.04),
            fl=(-0.14, 0.5, 0.06, 0.05, -0.2),
            fr=(0.17, -0.24, 0, -0.7, 0.4),
            hr=(0.3, 0.85, -0.2, 1.0),
            sw=(0.25, 0.95, 0.15),
            hl=(-0.6, 0.0, -0.75, 0.8),
        ),
        K(
            0.165,
            "out",
            root=(0, 0.4),
            hips=(-0.03, 0.44, -0.1),
            hrot=(0.3, 0.1, -0.03),
            chest=(0.45, 0.03, -0.08),
            fl=(-0.14, 0.68, 0, 0.05, 0),
            fr=(0.17, -0.2, 0, -0.7, 0.55),
            hr=(-0.3, 0.6, 0.72, 0.97),
            sw=(-0.75, 0.05, 0.66),
            hl=(-0.75, -0.4, -0.5, 0.85),
        ),
        K(
            0.27,
            "out2",
            root=(0, 0.45),
            hips=(-0.03, 0.47, -0.09),
            hrot=(0.36, 0.08, -0.03),
            chest=(0.5, 0.02, -0.08),
            fl=(-0.14, 0.68, 0, 0.05, 0),
            fr=(0.17, 0.1, 0.0, -0.7, 0.3),
            hr=(-0.4, 0.5, 0.76, 0.95),
            sw=(-0.85, -0.15, 0.5),
            hl=(-0.7, -0.45, -0.55, 0.85),
        ),
        # Recovery: the cut carries on over the top and drops into the stance
        # while the guard hand, flung back as a counterweight, floats forward.
        *settle(
            0.27,
            0.6,
            ST(0.46),
            [(0.35, (0.2, 0.5, -0.3, 0.85), (-0.3, 0.1, 0.95)), (0.7, (0.32, 0.4, -0.75, 0.86), (0.1, 0.85, 0.2))],
            [(0.4, (-0.75, -0.3, -0.55, 0.85), 0.1), (0.8, (-0.5, 0.4, -0.72, 0.78), 0.2)],
        ),
    ],
    events=[("swing", 0.095), ("hit", ("peak", 0.1, 0.18)), ("step", 0.165), ("swingEnd", 0.24)],
    cancel=0.25,
)


# ------------------------------------------------------------------ Combo_2
# Wind to the left, then a full clockwise spin on the lead foot with the blade held
# out flat, landing in a crouch.
def combo2():
    keys = [
        K(0, **STANCE),
        K(
            0.07,
            "out",
            root=(0, 0),
            hips=(-0.02, 0.02, -0.13),
            hrot=(-0.15, 0.1, 0.0),
            chest=(0.4, 0.1, 0.0),
            fl=(-0.14, 0.22, 0, 0.05, 0.0),
            fr=(0.17, -0.26, 0.0, -0.7, 0.3),
            hr=(-0.55, 0.6, -0.25, 0.72),
            sw=(-0.75, 0.2, 0.6),
            hl=(-0.55, -0.35, -0.6, 0.7),
        ),
    ]
    t0, t1, n = 0.07, 0.3, 10
    yaw0, yaw1 = -0.15, -0.45 - TAU - 0.12
    rel = (0.31, -0.48)
    for i in range(1, n + 1):
        u = i / n
        yaw = yaw0 + (yaw1 - yaw0) * u
        bump = math.sin(math.pi * u)
        px, py = -0.14, 0.22 + 0.25 * u
        rx, ry = rot2(rel, -TAU * u)
        r = 1 - 0.3 * bump
        k = K(
            t0 + (t1 - t0) * u,
            "linear",
            root=(0, 0.25 * u),
            hips=(-0.02 + 0.02 * u, 0.02 + 0.23 * u, -0.13 - 0.05 * bump),
            hrot=(yaw, 0.1 + 0.05 * bump, -0.07 * bump),
            fl=(px, py, 0.02 * bump, 0.05 - TAU * u, 0.5 * bump),
            fr=(px + rx * r, py + ry * r, 0.16 * bump, -0.7 - TAU * u, 0.4),
        )
        keys.append(k)
    keys += [
        K(0.13, "out", chest=(-0.35, 0.1, 0.0), hr=(0.85, 0.45, -0.1, 1.0), sw=(0.95, 0.1, 0.25), hl=(-0.3, 0.5, -0.6, 0.45)),
        K(0.25, "linear", chest=(-0.3, 0.1, 0.0), hr=(0.9, 0.3, -0.12, 1.0), sw=(0.95, 0.05, 0.2), hl=(-0.3, 0.5, -0.6, 0.45)),
        K(0.3, "out", chest=(-0.25, 0.14, 0.02), hr=(0.8, -0.35, -0.3, 0.95), sw=(0.75, -0.6, 0.1), hl=(-0.4, 0.6, -0.5, 0.7)),
        K(
            0.38,
            "out2",
            root=(0, 0.25),
            hips=(0.0, 0.24, -0.27),
            hrot=(-0.45 - TAU - 0.22, 0.2, 0.0),
            chest=(-0.3, 0.2, 0.05),
            fl=(-0.14, 0.47, 0, 0.05 - TAU, 0),
            fr=(0.2, -0.05, 0, -0.7 - TAU, 0),
            hr=(0.65, -0.5, -0.45, 0.9),
            sw=(0.85, -0.3, -0.4),
            hl=(-0.35, 0.75, -0.35, 0.85),
        ),
        # Recovery: she rises out of the crouch as the blade rolls once over the
        # shoulder, the free hand opening to the side before it returns to guard.
        *settle(
            0.38,
            0.8,
            ST(0.25, turns=-1),
            ROLL_BACK,
            [(0.3, (-0.6, 0.2, -0.2, 0.9), 0.05), (0.75, (-0.5, 0.45, -0.7, 0.78), 0.25)],
        ),
    ]
    clip(
        "Combo_2",
        0.8,
        keys,
        events=[("swing", 0.08), ("hit", ("aim", 0.12, 0.3)), ("step", 0.3), ("swingEnd", 0.34)],
        cancel=0.34,
    )


combo2()

# ------------------------------------------------------------------ Combo_3
# Two descending diagonals drawn as a figure of eight while she leaves the ground:
# high right to low left on take-off, high left to low right at the top.
def entered(name, at):
    """The stance with the hips at the height clip `name` has them at `at` s, where
    the chain hands over (C1: the next stage starts at that height, no bob)."""
    c = next(c for c in CLIPS if c.name == name)
    h = STANCE["hips"]
    return dict(STANCE, hips=(h[0], h[1], c.value("hips", at)[2]))


clip(
    "Combo_3",
    0.95,
    [
        K(0, **entered("Combo_2", 0.34)),
        K(
            0.08,
            "out",
            root=(0, 0),
            hips=(0.0, 0.0, -0.24),
            hrot=(-0.6, 0.2, 0.0),
            chest=(-0.3, 0.1, 0.0),
            fl=(-0.14, 0.22, 0, 0.05, 0),
            fr=(0.17, -0.26, 0, -0.7, 0),
            hr=(0.55, 0.1, 0.8, 0.85),
            sw=(0.3, -0.5, 0.8),
            hl=(-0.4, 0.6, -0.6, 0.7),
        ),
        K(
            0.115,
            "in",
            root=(0, 0.08),
            hips=(0.0, 0.1, -0.08),
            hrot=(-0.1, 0.15, 0.0),
            chest=(0.2, 0.15, -0.1),
            fl=(-0.14, 0.22, 0.0, 0.05, 0.5),
            fr=(0.17, -0.26, 0, -0.7, 0.6),
            hr=(0.1, 0.9, 0.15, 1.0),
            sw=(0.05, 0.93, 0.36),
            hl=(-0.7, 0.1, -0.6, 0.75),
        ),
        K(
            0.15,
            "out",
            root=(0, 0.18),
            hips=(0.0, 0.2, 0.1),
            hrot=(0.4, 0.1, -0.05),
            chest=(0.5, 0.15, -0.1),
            fl=(-0.14, 0.3, 0.15, 0.05, 0.9),
            fr=(0.15, -0.1, 0.2, -0.4, 0.9),
            hr=(-0.45, 0.55, -0.6, 0.9),
            sw=(-0.85, 0.35, -0.4),
            hl=(-0.8, -0.3, -0.3, 0.8),
        ),
        K(
            0.21,
            "inout",
            root=(0, 0.3),
            hips=(0.0, 0.32, 0.28),
            hrot=(0.7, 0.0, 0.0),
            chest=(0.55, -0.1, 0.05),
            fl=(-0.13, 0.46, 0.66, 0.3, 0.7),
            fr=(0.12, 0.3, 0.82, 0.2, 0.9),
            hr=(-0.5, 0.3, 0.75, 0.8),
            sw=(-0.5, -0.45, 0.74),
            hl=(-0.6, 0.5, 0.3, 0.7),
        ),
        K(
            0.245,
            "in",
            root=(0, 0.36),
            hips=(0.0, 0.38, 0.33),
            hrot=(0.2, 0.1, 0.0),
            chest=(0.0, 0.15, 0.1),
            fl=(-0.13, 0.54, 0.7, 0.1, 0.7),
            fr=(0.13, 0.38, 0.86, -0.1, 0.9),
            hr=(0.0, 0.9, 0.2, 1.0),
            sw=(0.0, 0.92, 0.4),
            hl=(-0.75, 0.0, 0.1, 0.8),
        ),
        K(
            0.28,
            "out",
            root=(0, 0.42),
            hips=(0.0, 0.44, 0.33),
            hrot=(-0.5, 0.15, 0.05),
            chest=(-0.45, 0.2, 0.1),
            fl=(-0.14, 0.6, 0.6, -0.1, 0.6),
            fr=(0.16, 0.36, 0.74, -0.5, 0.8),
            hr=(0.6, 0.45, -0.6, 0.92),
            sw=(0.9, 0.2, -0.4),
            hl=(-0.6, -0.5, 0.2, 0.85),
        ),
        K(
            0.38,
            "in",
            root=(0, 0.5),
            hips=(0.0, 0.5, -0.1),
            hrot=(-0.55, 0.15, 0.0),
            chest=(-0.3, 0.15, 0.05),
            fl=(-0.14, 0.72, 0, 0.05, 0),
            fr=(0.17, 0.24, 0, -0.7, 0),
            hr=(0.5, 0.1, -0.8, 0.9),
            sw=(0.75, 0.3, -0.6),
            hl=(-0.5, 0.3, -0.6, 0.8),
        ),
        K(0.44, "out", hips=(0.0, 0.5, -0.25), hrot=(-0.5, 0.2, 0.0), chest=(-0.25, 0.16, 0.0)),
        # Recovery: the landing sinks through the knees, the point sweeps back,
        # up and round to the front, and the off hand holds her balance wide.
        *settle(
            0.44,
            0.95,
            ST(0.5),
            ROLL_FRONT,
            [(0.35, (-0.8, -0.2, -0.1, 0.95), 0.0), (0.8, (-0.48, 0.45, -0.72, 0.77), 0.25)],
            land=0.35,
        ),
    ],
    events=[
        ("swing", 0.085),
        ("leap", 0.12),
        ("hit", ("peak", 0.09, 0.16), dict(scale=0.45, n=0)),
        ("hit", ("peak", 0.22, 0.29), dict(scale=0.55, n=1)),
        ("land", 0.38),
        ("swingEnd", 0.33),
    ],
    cancel=0.4,
)

# ------------------------------------------------------------------ Combo_4
# Leap with the blade cocked down the back, whip forward and cleave into the floor.
LOW = dict(
    root=(0, 1.45),
    hips=(0.0, 1.42, -0.36),
    hrot=(0.1, 0.5, 0.0),
    chest=(0.1, 0.35, 0.0),
    fl=(-0.16, 1.72, 0, 0.1, 0),
    fr=(0.2, 1.12, 0, -0.75, 0.3),
    hr=(0.1, 0.7, -0.7, 1.0),
    sw=(0.0, 0.95, -0.33),
    hl=(-0.75, -0.45, -0.2, 0.85),
)
clip(
    "Combo_4",
    1.2,
    [
        K(0, **entered("Combo_3", 0.4)),
        K(
            0.12,
            "out",
            root=(0, 0),
            hips=(0.0, -0.03, -0.26),
            hrot=(-0.3, 0.25, 0.0),
            chest=(-0.1, 0.1, 0.0),
            fl=(-0.14, 0.22, 0, 0.05, 0),
            fr=(0.17, -0.26, 0, -0.7, 0.2),
            hr=(0.3, 0.2, 0.9, 0.75),
            sw=(0.1, -0.55, 0.83),
            hl=(-0.4, 0.7, -0.4, 0.8),
        ),
        K(
            0.2,
            "in",
            root=(0, 0.3),
            hips=(0.0, 0.3, 0.05),
            hrot=(-0.2, 0.0, 0.0),
            chest=(-0.1, -0.15, 0.0),
            fl=(-0.14, 0.3, 0.05, 0.05, 0.9),
            fr=(0.17, -0.1, 0.1, -0.4, 0.9),
            hr=(0.2, -0.1, 0.97, 0.9),
            sw=(0.0, -0.8, 0.6),
            hl=(-0.35, 0.8, 0.0, 0.85),
        ),
        K(
            0.29,
            "out",
            root=(0, 0.85),
            hips=(0.0, 0.85, 0.5),
            hrot=(-0.15, -0.25, 0.0),
            chest=(-0.05, -0.35, 0.0),
            fl=(-0.13, 0.7, 0.6, 0.0, 0.9),
            fr=(0.14, 0.45, 0.75, -0.2, 1.0),
            hr=(0.15, -0.35, 0.92, 0.85),
            sw=(0.0, -0.95, -0.3),
            hl=(-0.3, 0.85, 0.4, 0.9),
        ),
        K(
            0.335,
            "in",
            root=(0, 1.2),
            hips=(0.0, 1.2, 0.3),
            hrot=(0.0, 0.3, 0.0),
            chest=(0.0, 0.35, 0.0),
            fl=(-0.14, 1.3, 0.3, 0.0, -0.2),
            fr=(0.16, 0.95, 0.4, -0.4, 0.6),
            hr=(0.1, 0.75, 0.65, 1.0),
            sw=(0.0, 0.45, 0.9),
            hl=(-0.6, 0.1, -0.3, 0.8),
        ),
        K(0.365, "out", **LOW),
        K(0.5, "out2", **dict(LOW, hips=(0.0, 1.43, -0.4), hrot=(0.12, 0.52, 0.0), chest=(0.1, 0.38, 0.0))),
        # Recovery: she holds the low knee-bend over the buried blade for a
        # beat, then rises as it lifts clear and rolls back into the stance.
        K(0.62, "soft", **dict(LOW, hips=(0.0, 1.43, -0.39), hrot=(0.1, 0.48, 0.0), chest=(0.08, 0.33, 0.0))),
        *settle(
            0.62,
            1.2,
            ST(1.5),
            [
                (0.3, (0.25, 0.6, -0.5, 0.9), (0.0, 0.8, 0.6)),
                (0.55, (0.45, 0.2, -0.8, 0.8), (0.2, -0.5, 0.85)),
                (0.78, (0.45, 0.1, -0.88, 0.8), (0.25, -0.8, -0.55)),
            ],
            [(0.3, (-0.8, 0.0, -0.3, 0.9), 0.05), (0.8, (-0.5, 0.45, -0.72, 0.78), 0.25)],
            land=0.5,
            dip=0.04,
        ),
    ],
    events=[("swing", 0.29), ("leap", 0.2), ("hit", ("peak", 0.3, 0.375)), ("land", 0.365), ("swingEnd", 0.42)],
    cancel=0.5,
)

# ------------------------------------------------------------------ dodges
# B1: a glide on the balls of the feet instead of a hop. Upright body, soft knees,
# the free arm out for balance, the hips turning a quarter away from the travel and
# back, the blade held low behind. Root keys, length and events are the old ones.
def dodge(name, dx, dy):
    """Glide along (dx, dy) while she keeps facing the target."""
    D = 2.9
    back = dy < 0
    lead, trail = ("fr", "fl") if (dx > 0 or back) else ("fl", "fr")
    away = -1.0 if (dx < 0 or (dx == 0 and not back)) else 1.0
    bank = 0.12 * dx

    def foot(f, dist, z=0.0, pitch=0.0, turn=0.0):
        v = STANCE[f]
        return (v[0] + dx * dist, v[1] + dy * dist, z, v[3] + turn, pitch)

    def body(dist, drop, turn, lean=1.0):
        return dict(
            root=(dx * dist, dy * dist),
            hips=(dx * (dist - 0.04), dy * (dist - 0.04), drop),
            hrot=(-0.45 + turn, (0.08 if dy > 0 else -0.03 if back else 0.03) * lean, bank * lean),
            chest=(-0.4 * turn, 0.04 * lean, -0.5 * bank * lean),
            head=(0.35 * turn, -0.02, 0),
            kl=(0.15,),
            kr=(0.2,),
        )

    low = dict(hr=(0.35, -0.35, -0.86, 0.9), sw=(0.3, -0.85, -0.42), er=(0.4, -0.4, -0.8))
    arm = dict(hl=(-0.95, 0.15 + (0.25 if back else 0.0), -0.12, 0.95), el=(-0.3, -0.8, -0.5))
    clip(
        name,
        0.36,
        [
            K(0, **STANCE),
            K(0.015, "inout", **{lead: foot(lead, 0.04, 0.03, 0.35), trail: foot(trail, 0.02, 0.025, 0.35)}),
            K(
                0.04,
                "out",
                **body(0.5, -0.17, 0.45 * away, 0.6),
                **{lead: foot(lead, 0.62, 0.05, 0.6, 0.2 * away), trail: foot(trail, 0.36, 0.045, 0.65, 0.2 * away)},
            ),
            K(
                0.14,
                "out",
                eases=dict(hr="inout", sw="inout", er="inout", hl="inout", el="inout", grip="inout"),
                **body(2.0, -0.19, 1.05 * away),
                **{lead: foot(lead, 2.3, 0.06, 0.65, 0.5 * away), trail: foot(trail, 1.8, 0.055, 0.7, 0.5 * away)},
                **low,
                **arm,
                grip=(0.1,),
            ),
            K(
                0.24,
                "out",
                **body(2.7, -0.15, 0.35 * away, 0.5),
                **{lead: foot(lead, 2.9), trail: foot(trail, 2.65, 0.045, 0.5, 0.15 * away)},
                **dict(low, hl=(-0.75, 0.35, -0.45, 0.85)),
                grip=(0.25,),
            ),
            K(0.31, "inout", **{trail: foot(trail, D, 0.035, 0.3)}),
            K(0.36, "inout", **ST(dy * D, dx * D)),
        ],
        events=[("leap", 0.02), ("land", 0.24)],
        cancel=0.25,
    )


dodge("Dodge_Forward", 0, 1)

# ------------------------------------------------------------------ Dodge_Counter
# Chambered thrust, a blink of a lunge with the blade driven straight through, then
# a flick out to the side as she skids to a stop.
THRUST = dict(hr=(0.75, 0.66, 0.0, 1.0), sw=(0.7, 0.62, 0.35), hl=(-0.6, -0.7, 0.1, 0.95))
clip(
    "Dodge_Counter",
    0.5,
    [
        # B1: it starts on the glide's landing pose, so it can leave any dodge.
        K(0, **dict(sample("Dodge_Forward", 0.24, -2.7), root=(0, 0), fl=(-0.14, 0.22, 0, 0.05, 0), fr=(0.17, -0.3, 0, -0.7, 0.4))),
        K(0.05, "in", root=(0, 0), hips=(0.0, -0.08, -0.33), hrot=(-0.75, 0.38, 0.0), chest=(-0.32, 0.2, 0.0), fl=(-0.14, 0.22, 0, 0.05, 0), fr=(0.17, -0.3, 0, -0.7, 0.4)),
        K(
            0.12,
            "out",
            eases=dict(hr="inout", sw="inout", hl="inout"),
            root=(0, 3.2),
            hips=(0.0, 3.2, -0.25),
            hrot=(0.5, 0.5, 0.0),
            chest=(0.35, 0.2, 0.0),
            fl=(-0.12, 3.75, 0.05, 0.0, -0.2),
            fr=(0.15, 2.4, 0.3, -0.3, 1.2),
            **THRUST,
        ),
        K(
            0.2,
            "out",
            root=(0, 3.9),
            hips=(0.0, 3.85, -0.34),
            hrot=(0.45, 0.4, 0.0),
            chest=(0.3, 0.15, 0.0),
            fl=(-0.14, 4.3, 0, 0.05, 0),
            fr=(0.2, 3.3, 0, -0.8, 0.5),
            **THRUST,
        ),
        K(
            0.27,
            "out",
            hips=(0.0, 3.88, -0.3),
            hrot=(-0.1, 0.3, 0.0),
            chest=(-0.3, 0.15, 0.0),
            hr=(0.8, 0.3, -0.5, 0.95),
            sw=(0.95, -0.25, -0.2),
            hl=(-0.6, 0.3, -0.5, 0.85),
        ),
        K(0.5, "inout", **ST(4.0)),
    ],
    events=[("swing", 0.05), ("leap", 0.05), ("hit", 0.105), ("land", 0.2), ("swingEnd", 0.3)],
    cancel=0.3,
    calm=True,
)

# ------------------------------------------------------------------ Skill_Resonance
# Iai: coil over the hip, cut on the way through, hold, flick the blade clean and
# bring it back to the hip.
SHEATHED = dict(hr=(-0.75, 0.35, -0.55, 0.62), sw=(-0.35, -0.9, -0.25), hl=(-0.25, 0.2, -0.95, 0.6), grip=(0.9,))
clip(
    "Skill_Resonance",
    0.62,
    [
        K(0, **STANCE),
        K(
            0.11,
            "out",
            root=(0, 0),
            hips=(0.0, -0.05, -0.32),
            hrot=(0.25, 0.4, 0.0),
            chest=(0.45, 0.25, 0.0),
            head=(0, 0.12, 0),
            fl=(-0.16, 0.3, 0, 0.1, 0),
            fr=(0.2, -0.42, 0, -0.6, 0.5),
            **SHEATHED,
        ),
        K(
            0.17,
            "in2",
            root=(0, 3.0),
            hips=(0.0, 3.0, -0.36),
            hrot=(0.0, 0.55, 0.0),
            chest=(0.0, 0.2, 0.0),
            head=(0, 0, 0),
            fl=(-0.12, 3.5, 0.1, 0.0, -0.2),
            fr=(0.15, 2.2, 0.3, -0.4, 1.2),
            hr=(0.2, 0.9, -0.2, 1.0),
            sw=(-0.2, 0.97, 0.05),
            hl=(-0.5, -0.6, -0.5, 0.9),
            grip=(0.5,),
        ),
        K(
            0.2,
            "out",
            root=(0, 5.7),
            hips=(0.0, 5.65, -0.36),
            hrot=(-0.5, 0.4, 0.0),
            chest=(-0.45, 0.15, 0.0),
            fl=(-0.15, 6.22, 0, 0.05, 0),
            fr=(0.2, 5.3, 0, -0.8, 0.4),
            hr=(0.95, 0.2, 0.1, 1.0),
            sw=(0.9, -0.35, 0.25),
            hl=(-0.5, -0.3, -0.75, 0.85),
        ),
        K(
            0.33,
            "out2",
            root=(0, 6.0),
            hips=(0.0, 5.95, -0.34),
            hrot=(-0.55, 0.36, 0.0),
            chest=(-0.5, 0.12, 0.0),
            fl=(-0.15, 6.22, 0, 0.05, 0),
            fr=(0.2, 5.6, 0, -0.8, 0.2),
            hr=(0.95, 0.1, 0.18, 1.0),
            sw=(0.85, -0.4, 0.33),
            hl=(-0.5, -0.3, -0.75, 0.85),
        ),
        K(0.39, "snap", hr=(0.8, 0.1, -0.55, 0.95), sw=(0.75, 0.5, -0.42)),
        K(
            0.51,
            "inout",
            hips=(0.0, 5.97, -0.2),
            hrot=(-0.2, 0.15, 0.0),
            chest=(0.1, 0.1, 0.0),
            fl=(-0.15, 6.22, 0, 0.05, 0),
            fr=(0.2, 5.7, 0, -0.8, 0.0),
            hr=(-0.55, 0.45, -0.65, 0.6),
            sw=(-0.3, -0.9, -0.3),
            hl=(-0.25, 0.25, -0.93, 0.6),
            grip=(0.9,),
        ),
        K(0.62, "inout", **ST(6.0)),
    ],
    events=[
        ("coil", 0.0),
        ("leap", 0.115),
        ("swing", 0.12),
        ("hit", 0.17),
        ("pop", 0.29),
        ("land", 0.2),
        ("swingEnd", 0.26),
        ("flick", 0.375),
        ("sheathe", 0.51),
    ],
    cancel=0.42,
)

# ------------------------------------------------------------------ Skill_Echo
# Free-hand command gesture; only the upper body is used (layered over locomotion).
clip(
    "Skill_Echo",
    0.7,
    [
        K(0, **STANCE),
        K(0.1, "out", chest=(-0.38, 0.05, 0.0), head=(0, -0.05, 0), hl=(0.2, 0.6, 0.3, 0.6), el=(-0.6, -0.3, -0.6), grip=(0.7,)),
        K(0.2, "snap", chest=(0.02, 0.1, 0.0), head=(0, 0.05, 0), hl=(-0.55, 0.75, 0.25, 1.0), el=(-0.5, -0.2, -0.8), grip=(0.0,)),
        K(0.4, "out2", chest=(0.0, 0.09, 0.0), hl=(-0.5, 0.8, 0.15, 1.0), grip=(0.0,)),
        K(0.7, "inout", **STANCE),
    ],
    events=[("cast", 0.18)],
)


# ------------------------------------------------------------------ Skill_Forte
# Dash in on a rising cut, carry it into two anticlockwise turns that climb off the
# floor, hang with the blade overhead, then drive it straight down.
def forte():
    keys = [
        K(0, **STANCE),
        K(
            0.08,
            "out",
            root=(0, 0),
            hips=(0.03, -0.06, -0.28),
            hrot=(-0.85, 0.3, 0.03),
            chest=(-0.3, 0.15, 0.04),
            fl=(-0.14, 0.22, 0, 0.05, 0),
            fr=(0.17, -0.28, 0, -0.7, 0.3),
            hr=(0.5, -0.3, -0.82, 0.88),
            sw=(0.85, -0.3, -0.45),
            hl=(-0.3, 0.8, -0.45, 0.85),
            grip=(0.3,),
        ),
        K(
            0.16,
            "in",
            root=(0, 2.2),
            hips=(0.0, 2.2, -0.2),
            hrot=(-0.1, 0.3, 0.0),
            chest=(0.15, 0.12, -0.04),
            fl=(-0.13, 2.6, 0.08, 0.0, -0.2),
            fr=(0.16, 1.6, 0.2, -0.5, 1.0),
            hr=(0.3, 0.85, -0.2, 1.0),
            sw=(0.25, 0.95, 0.15),
            hl=(-0.6, 0.0, -0.75, 0.8),
        ),
        K(
            0.2,
            "out",
            root=(0, 3.0),
            hips=(0.0, 3.0, -0.08),
            hrot=(0.35, 0.1, -0.03),
            chest=(0.4, 0.03, -0.06),
            fl=(-0.14, 3.2, 0.02, 0.4, 0.6),
            fr=(0.16, 2.75, 0.1, -0.3, 0.9),
            hr=(-0.3, 0.6, 0.72, 0.97),
            sw=(-0.75, 0.05, 0.66),
            hl=(-0.7, -0.4, -0.4, 0.8),
        ),
    ]
    t0, t1, n = 0.2, 0.62, 16
    yaw0, yaw1 = 0.35, 2 * TAU - 0.6
    for i in range(1, n + 1):
        u = i / n
        yaw = yaw0 + (yaw1 - yaw0) * u
        z = -0.08 + 0.62 * (1 - (1 - u) ** 2)
        cx, cy = 0.0, 3.0 + 0.3 * u
        lx, ly = rot2((-0.12, 0.14), yaw)
        rx, ry = rot2((0.16, -0.12), yaw)
        tilt = 0.32 * math.sin(yaw * 1.5)
        k = K(
            t0 + (t1 - t0) * u,
            "linear",
            root=(0, 3.0 + 0.3 * u),
            hips=(cx, cy, z),
            hrot=(yaw, 0.08, 0.08 * math.sin(yaw)),
            chest=(0.3, 0.02, -0.1 * math.sin(yaw)),
            fl=(cx + lx, cy + ly, max(0.0, z + 0.32), yaw + 0.2, 0.9),
            fr=(cx + rx, cy + ry, max(0.0, z + 0.14), yaw - 0.3, 1.0),
            hr=(0.88, 0.4, 0.15 + tilt * 0.5, 1.0),
            sw=(0.95, -0.2, tilt),
            hl=(-0.35, 0.45, -0.55, 0.45),
        )
        keys.append(k)
    top = dict(
        root=(0, 3.3),
        hips=(0.0, 3.3, 0.6),
        hrot=(2 * TAU - 0.5, -0.2, 0.0),
        chest=(0.05, -0.3, 0.0),
        fl=(-0.13, 3.2, 0.62, 2 * TAU - 0.3, 0.9),
        fr=(0.15, 3.0, 0.86, 2 * TAU - 0.7, 1.0),
        hr=(0.1, -0.2, 0.97, 0.9),
        sw=(0.0, -0.6, 0.8),
        hl=(0.25, -0.1, 0.96, 0.85),
        el=(-0.8, -0.3, 0.3),
        grip=(0.9,),
    )
    low = dict(
        root=(0, 3.3),
        hips=(0.0, 3.26, -0.42),
        hrot=(2 * TAU - 0.4, 0.5, 0.0),
        chest=(0.1, 0.35, 0.0),
        fl=(-0.17, 3.55, 0, 2 * TAU + 0.1, 0),
        fr=(0.2, 2.98, 0, 2 * TAU - 0.75, 0.5),
        hr=(0.1, 0.7, -0.7, 1.0),
        sw=(0.0, 0.95, -0.33),
        hl=(0.35, 0.75, -0.55, 0.75),
        el=(-0.7, -0.3, -0.6),
        grip=(0.9,),
    )
    keys += [
        K(0.72, "out2", **top),
        K(0.8, "inout", **dict(top, hips=(0.0, 3.3, 0.63), hrot=(2 * TAU - 0.47, -0.26, 0.0), chest=(0.05, -0.36, 0.0))),
        K(0.87, "in", **low),
        K(1.03, "out2", **dict(low, hips=(0.0, 3.27, -0.45), hrot=(2 * TAU - 0.4, 0.54, 0.0))),
        K(1.25, "inout", **ST(3.3, turns=2)),
    ]
    clip(
        "Skill_Forte",
        1.25,
        keys,
        events=[
            ("burst", 0.0),
            ("swing", 0.1),
            ("leap", 0.09),
            ("hit", 0.165, dict(scale=0.5, n=0)),
            ("hit", 0.31, dict(scale=0.5, n=1)),
            ("hit", 0.45, dict(scale=0.5, n=2)),
            ("hit", 0.58, dict(scale=0.5, n=3)),
            ("swingEnd", 0.66),
            ("hang", 0.72),
            ("swing", 0.8),
            ("hit", 0.875, dict(scale=2.0, n=4, final=True)),
            ("land", 0.87),
            ("swingEnd", 0.93),
        ],
        cancel=1.03,
    )


forte()

# ------------------------------------------------------------------ Ultimate_Liberation
# Three beats: coil and surge, rise and hang while the blade charges, one sweeping
# cut across the whole arena, then a slow descent into the stance.
FLOAT = dict(
    root=(0, 0),
    hips=(0.0, 0.0, 1.15),
    hrot=(-0.5, -0.15, 0.0),
    chest=(-0.3, -0.2, 0.0),
    head=(0, 0.1, 0),
    fl=(-0.12, 0.08, 1.24, 0.1, 1.1),
    fr=(0.2, 0.22, 1.5, -0.4, 0.9),
    hr=(0.7, -0.3, 0.6, 0.95),
    sw=(0.3, -0.55, 0.78),
    hl=(-0.6, 0.3, 0.2, 0.8),
    grip=(0.1,),
)
clip(
    "Ultimate_Liberation",
    2.84,
    [
        K(0, **STANCE),
        K(
            0.22,
            "out",
            hips=(0.0, 0.0, -0.36),
            hrot=(-0.7, 0.3, 0.0),
            chest=(-0.25, 0.25, 0.0),
            head=(0, 0.18, 0),
            fl=(-0.18, 0.25, 0, 0.1, 0),
            fr=(0.22, -0.32, 0, -0.75, 0),
            hr=(0.5, -0.25, -0.8, 0.9),
            sw=(0.85, -0.2, -0.5),
            hl=(-0.2, 0.45, -0.2, 0.55),
            grip=(0.85,),
        ),
        K(
            0.48,
            "inout",
            hips=(0.0, 0.0, -0.43),
            hrot=(-0.78, 0.34, 0.0),
            chest=(-0.3, 0.28, 0.0),
            head=(0, -0.1, 0),
            fl=(-0.18, 0.25, 0, 0.1, 0),
            fr=(0.22, -0.32, 0, -0.75, 0),
            hr=(0.5, -0.3, -0.8, 0.92),
            sw=(0.85, -0.25, -0.47),
            hl=(-0.2, 0.45, -0.15, 0.5),
            grip=(1.0,),
        ),
        K(
            0.56,
            "in",
            hips=(0.0, 0.0, 0.15),
            hrot=(-0.3, 0.0, 0.0),
            chest=(-0.1, -0.1, 0.0),
            head=(0, -0.2, 0),
            fl=(-0.15, 0.2, 0.05, 0.05, 1.0),
            fr=(0.18, -0.25, 0.08, -0.7, 1.0),
            hr=(0.5, -0.1, -0.8, 1.0),
            sw=(0.8, 0.1, -0.6),
            hl=(-0.5, 0.1, -0.8, 1.0),
            grip=(0.2,),
        ),
        K(0.8, "out2", **FLOAT),
        K(
            1.5,
            "inout",
            **dict(
                FLOAT,
                hips=(0.0, 0.0, 1.24),
                hrot=(-0.9, -0.2, 0.05),
                chest=(-0.45, -0.25, 0.0),
                head=(0, 0.15, 0),
                fl=(-0.12, 0.04, 1.33, 0.0, 1.1),
                fr=(0.22, 0.2, 1.6, -0.6, 0.9),
                hr=(0.55, -0.45, 0.75, 0.95),
                sw=(0.15, -0.75, 0.64),
                hl=(-0.3, 0.6, 0.35, 0.9),
            ),
        ),
        K(
            1.6,
            "in",
            hips=(0.0, -0.03, 1.26),
            hrot=(-1.15, -0.25, 0.05),
            chest=(-0.6, -0.3, 0.0),
            hr=(0.5, -0.6, 0.65, 0.9),
            sw=(0.4, -0.9, 0.15),
            hl=(-0.2, 0.75, 0.2, 0.95),
        ),
        K(
            1.66,
            "in",
            hips=(0.0, 0.05, 1.15),
            hrot=(0.0, 0.2, 0.0),
            chest=(0.1, 0.2, -0.1),
            fl=(-0.14, -0.05, 1.24, 0.2, 1.1),
            fr=(0.2, 0.3, 1.4, -0.2, 0.9),
            hr=(0.2, 0.95, 0.0, 1.0),
            sw=(0.4, 0.9, 0.15),
            hl=(-0.7, -0.2, 0.0, 0.9),
        ),
        K(
            1.72,
            "out",
            hips=(0.0, 0.05, 1.1),
            hrot=(0.9, 0.35, -0.1),
            chest=(0.55, 0.25, -0.15),
            fl=(-0.2, -0.15, 1.2, 0.7, 1.1),
            fr=(0.1, 0.35, 1.36, 0.4, 0.9),
            hr=(-0.6, 0.5, -0.6, 0.95),
            sw=(-0.9, 0.1, -0.4),
            hl=(-0.7, -0.6, 0.1, 0.9),
        ),
        K(
            1.98,
            "out2",
            hips=(0.0, 0.03, 0.98),
            hrot=(1.1, 0.3, -0.1),
            chest=(0.6, 0.2, -0.12),
            fl=(-0.2, -0.12, 1.08, 0.8, 1.1),
            fr=(0.1, 0.3, 1.22, 0.5, 0.9),
            hr=(-0.65, 0.4, -0.65, 0.95),
            sw=(-0.9, -0.15, -0.4),
            hl=(-0.7, -0.6, 0.1, 0.9),
        ),
        K(
            2.28,
            "in",
            hips=(0.0, 0.0, -0.05),
            hrot=(0.1, 0.15, 0.0),
            chest=(0.1, 0.12, 0.0),
            head=(0, 0, 0),
            fl=(-0.15, 0.2, 0, 0.05, 0.3),
            fr=(0.18, -0.26, 0, -0.7, 0.3),
            hr=(0.3, 0.3, -0.85, 0.9),
            sw=(0.2, 0.75, -0.63),
            hl=(-0.6, -0.2, -0.6, 0.85),
            grip=(0.3,),
        ),
        K(
            2.42,
            "out",
            hips=(0.0, 0.0, -0.3),
            hrot=(-0.2, 0.25, 0.0),
            chest=(-0.1, 0.2, 0.0),
            fl=(-0.15, 0.2, 0, 0.05, 0),
            fr=(0.18, -0.26, 0, -0.7, 0),
            hr=(0.7, 0.0, -0.7, 0.95),
            sw=(0.9, 0.3, -0.3),
            hl=(-0.5, 0.2, -0.7, 0.8),
        ),
        K(2.84, "inout", **STANCE),
    ],
    lag=dict(chest=0.01, armR=0.015, sword=0.02),
    events=[
        ("coil", 0.0),
        ("surge", 0.5),
        ("leap", 0.55),
        ("charge", 0.82),
        ("swing", 1.58),
        ("hit", ("peak", 1.6, 1.74), dict(final=True)),
        ("swingEnd", 1.86),
        ("fall", 2.0),
        ("land", 2.28),
    ],
)

# ------------------------------------------------------------------ Parry_Deflect
# Starts on the clash. The blow drives her back and down, the knees take it, and
# she springs back up throwing the attack off to her right.
clip(
    "Parry_Deflect",
    0.5,
    [
        K(
            0,
            **dict(
                STANCE,
                hips=(0.0, 0.05, -0.16),
                hrot=(-0.3, 0.15, 0.0),
                chest=(0.0, 0.1, 0.0),
                hr=(0.15, 0.8, 0.45, 0.85),
                sw=(-0.6, 0.15, 0.78),
                hl=(-0.35, 0.8, 0.5, 0.8),
            ),
        ),
        K(
            0.05,
            "out",
            root=(0, -0.22),
            hips=(0.0, -0.26, -0.3),
            hrot=(-0.4, 0.05, 0.0),
            chest=(-0.05, -0.12, 0.0),
            fl=(-0.14, 0.1, 0, 0.05, 0),
            fr=(0.17, -0.55, 0, -0.7, 0),
            hr=(0.2, 0.55, 0.4, 0.6),
            sw=(-0.45, -0.1, 0.88),
            hl=(-0.4, 0.5, 0.4, 0.6),
        ),
        K(
            0.17,
            "out2",
            root=(0, -0.3),
            hips=(0.0, -0.33, -0.34),
            hrot=(-0.42, 0.08, 0.0),
            chest=(-0.05, -0.08, 0.0),
            fl=(-0.14, 0.02, 0, 0.05, 0),
            fr=(0.17, -0.6, 0, -0.7, 0),
            hr=(0.2, 0.55, 0.38, 0.62),
            sw=(-0.45, -0.1, 0.88),
            hl=(-0.4, 0.5, 0.38, 0.6),
        ),
        K(
            0.3,
            "back",
            root=(0, -0.2),
            hips=(0.0, -0.2, -0.12),
            hrot=(-0.6, 0.1, 0.0),
            chest=(-0.35, 0.05, 0.0),
            fl=(-0.14, 0.07, 0, 0.05, 0),
            fr=(0.17, -0.45, 0, -0.7, 0),
            hr=(0.75, 0.4, 0.1, 0.95),
            sw=(0.9, 0.1, 0.42),
            hl=(-0.5, 0.3, -0.6, 0.8),
        ),
        K(0.5, "inout", **ST(-0.15)),
    ],
    events=[("clash", 0.0), ("skid", 0.05), ("rebound", 0.2)],
    cancel=0.06,
)

# ------------------------------------------------------------------ Hit_React
clip(
    "Hit_React",
    0.34,
    [
        K(0, **STANCE),
        K(
            0.05,
            "snap",
            root=(0, -0.12),
            hips=(0.0, -0.16, -0.12),
            hrot=(-0.3, -0.2, 0.1),
            chest=(0.25, -0.3, 0.1),
            head=(0.2, -0.3, 0.1),
            fl=(-0.14, 0.16, 0, 0.05, 0),
            fr=(0.17, -0.42, 0, -0.7, 0),
            hr=(0.6, -0.1, -0.75, 0.85),
            sw=(0.9, 0.2, -0.4),
            hl=(-0.7, 0.2, -0.3, 0.7),
        ),
        K(
            0.15,
            "out",
            root=(0, -0.22),
            hips=(0.0, -0.25, -0.17),
            hrot=(-0.4, -0.05, 0.05),
            chest=(0.05, -0.1, 0.05),
            head=(0.1, -0.1, 0.0),
            fl=(-0.14, 0.0, 0, 0.05, 0),
            fr=(0.17, -0.5, 0, -0.7, 0),
        ),
        K(0.34, "inout", **ST(-0.25)),
    ],
)


# ------------------------------------------------------------------ Intro_Draw
# Boss intro: standing with the hand on the hilt, a breath, then a coiled draw cut
# out to the right, a held follow-through and a flick down into the stance.
REST = dict(
    STANCE,
    hips=(0.0, 0.0, -0.02),
    hrot=(-0.12, 0.02, 0.0),
    chest=(0.12, 0.04, 0.0),
    head=(0, 0.2, 0),
    fl=(-0.12, 0.05, 0, 0.1, 0),
    fr=(0.13, -0.08, 0, -0.35, 0),
    **SHEATHED,
)
clip(
    "Intro_Draw",
    2.4,
    [
        K(0, **REST),
        K(0.85, "inout", hips=(0.0, 0.0, -0.045), chest=(0.14, 0.02, 0.0), head=(0, -0.04, 0)),
        K(
            1.2,
            "in2",
            root=(0, 0),
            hips=(0.0, 0.04, -0.3),
            hrot=(0.25, 0.38, 0.0),
            chest=(0.45, 0.25, 0.0),
            head=(0, 0.1, 0),
            fl=(-0.16, 0.34, 0, 0.1, 0),
            fr=(0.2, -0.4, 0, -0.6, 0.5),
            **SHEATHED,
        ),
        K(
            1.33,
            "snap",
            hips=(0.02, 0.1, -0.2),
            hrot=(-0.55, 0.12, 0.0),
            chest=(-0.6, 0.02, 0.0),
            head=(0, 0, 0),
            fr=(0.2, -0.4, 0, -0.7, 0.2),
            hr=(0.9, 0.3, 0.3, 1.0),
            sw=(0.8, 0.3, 0.52),
            hl=(-0.45, -0.35, -0.7, 0.75),
            grip=(0.4,),
        ),
        K(
            1.62,
            "out2",
            hips=(0.02, 0.1, -0.17),
            hrot=(-0.6, 0.08, 0.0),
            chest=(-0.65, -0.02, 0.0),
            hr=(0.95, 0.12, 0.42, 1.0),
            sw=(0.62, -0.05, 0.78),
        ),
        K(
            1.95,
            "inout2",
            hrot=(-0.5, 0.06, 0.0),
            chest=(-0.3, 0.06, 0.0),
            hr=(0.75, 0.3, -0.45, 0.92),
            sw=(0.5, 0.45, -0.74),
            hl=(-0.5, 0.3, -0.6, 0.8),
        ),
        K(2.4, "inout", **STANCE),
    ],
    events=[("swing", 1.2), ("draw", 1.28), ("swingEnd", 1.5), ("flick", 1.9)],
)


# ------------------------------------------------------------------ Phase2_Brace
# Boss enrage: the blade comes up as a guard, the shockwave lands and drives her
# back across the paving in a deep stance, then she straightens into the stance.
GUARD = dict(
    hr=(0.15, 0.8, 0.45, 0.85),
    sw=(-0.6, 0.15, 0.78),
    hl=(-0.35, 0.8, 0.5, 0.8),
    grip=(0.3,),
)


def braced(y, drop=-0.38, lean=0.32):
    """Deep guard stance sliding on root y: feet wide, chest driven into the blast."""
    return dict(
        root=(0, y),
        hips=(0.0, y - 0.1, drop),
        hrot=(-0.35, 0.22, 0.0),
        chest=(-0.05, lean, 0.0),
        head=(0, 0.25, 0),
        fl=(-0.16, y + 0.3, 0, 0.05, 0),
        fr=(0.2, y - 0.72, 0, -0.75, 0),
        **GUARD,
    )


clip(
    "Phase2_Brace",
    3.0,
    [
        K(0, **STANCE),
        K(0.2, "out", hips=(0.0, 0.02, -0.2), hrot=(-0.35, 0.12, 0.0), chest=(-0.05, 0.12, 0.0), **GUARD),
        K(0.32, "out", **braced(-0.45, -0.3, 0.2)),
        K(1.35, "out2", **braced(-3.1)),
        K(1.75, "out", **braced(-3.4, -0.44, 0.38)),
        K(
            2.4,
            "inout",
            root=(0, -3.4),
            hips=(0.0, -3.42, -0.2),
            hrot=(-0.4, 0.1, 0.0),
            chest=(-0.1, 0.05, 0.0),
            head=(0, -0.12, 0),
            fl=(-0.15, -3.16, 0, 0.05, 0),
            fr=(0.18, -3.82, 0, -0.72, 0),
            hr=(0.55, 0.35, -0.4, 0.9),
            sw=(0.3, 0.5, -0.8),
            hl=(-0.5, 0.35, -0.5, 0.78),
        ),
        K(3.0, "inout", **ST(-3.4)),
    ],
    events=[("brace", 0.2), ("skid", 0.32), ("settle", 1.75)],
)

# ------------------------------------------------------------------ Clash_Finisher
# Starts blade-locked against the construct's gauntlet. She shoves it off, leaps,
# and brings the blade down through it from overhead, landing low in front of it.
LOCK = dict(
    STANCE,
    root=(0, 0),
    hips=(0.0, 0.14, -0.24),
    hrot=(-0.3, 0.22, 0.0),
    chest=(-0.1, 0.24, 0.0),
    head=(0, 0.05, 0),
    fl=(-0.15, 0.46, 0, 0.05, 0),
    fr=(0.2, -0.56, 0, -0.7, 0.35),
    hr=(0.2, 0.85, 0.3, 0.95),
    sw=(-0.72, 0.22, 0.66),
    hl=(-0.3, 0.85, 0.42, 0.85),
    grip=(0.3,),
)
STRUCK = dict(
    root=(0, 1.1),
    hips=(0.0, 1.07, -0.38),
    hrot=(0.1, 0.5, 0.0),
    chest=(0.1, 0.36, 0.0),
    head=(0, 0.1, 0),
    fl=(-0.16, 1.36, 0, 0.1, 0),
    fr=(0.2, 0.76, 0, -0.75, 0.3),
    hr=(0.1, 0.7, -0.7, 1.0),
    sw=(0.0, 0.95, -0.33),
    hl=(-0.75, -0.45, -0.2, 0.85),
)
clip(
    "Clash_Finisher",
    2.2,
    [
        K(0, **LOCK),
        K(0.2, "inout", hips=(0.0, 0.19, -0.27), chest=(-0.12, 0.28, 0.0), hr=(0.2, 0.87, 0.27, 0.97)),
        K(0.4, "inout", hips=(0.0, 0.16, -0.25), chest=(-0.1, 0.25, 0.0), hr=(0.2, 0.85, 0.3, 0.95)),
        K(
            0.52,
            "in2",
            hips=(0.0, 0.02, -0.42),
            hrot=(-0.5, 0.3, 0.0),
            chest=(-0.4, 0.25, 0.0),
            fl=(-0.15, 0.4, 0, 0.05, 0),
            fr=(0.2, -0.4, 0, -0.7, 0.2),
            hr=(0.7, 0.15, -0.6, 0.9),
            sw=(0.55, -0.45, -0.7),
            hl=(-0.5, 0.6, -0.2, 0.8),
        ),
        K(
            0.64,
            "out",
            root=(0, 0.3),
            hips=(0.0, 0.32, 0.55),
            hrot=(-0.2, -0.2, 0.0),
            chest=(-0.1, -0.3, 0.0),
            head=(0, 0.2, 0),
            fl=(-0.13, 0.38, 0.62, 0.0, 0.9),
            fr=(0.15, 0.1, 0.8, -0.2, 1.0),
            hr=(0.15, -0.35, 0.92, 0.85),
            sw=(0.0, -0.95, -0.3),
            hl=(-0.3, 0.85, 0.4, 0.9),
        ),
        K(
            0.88,
            "out2",
            root=(0, 0.75),
            hips=(0.0, 0.78, 1.2),
            hrot=(-0.1, -0.32, 0.0),
            chest=(-0.05, -0.42, 0.0),
            fl=(-0.13, 0.85, 1.3, 0.0, 1.0),
            fr=(0.16, 0.5, 1.55, -0.2, 1.1),
            hr=(0.12, -0.42, 0.9, 0.9),
            sw=(0.0, -0.97, -0.24),
            hl=(-0.25, 0.8, 0.55, 0.9),
        ),
        K(
            0.97,
            "in",
            root=(0, 1.0),
            hips=(0.0, 1.0, 0.75),
            hrot=(0.0, 0.3, 0.0),
            chest=(0.0, 0.35, 0.0),
            head=(0, 0.05, 0),
            fl=(-0.14, 1.15, 0.7, 0.0, -0.2),
            fr=(0.16, 0.8, 0.85, -0.4, 0.6),
            hr=(0.1, 0.75, 0.65, 1.0),
            sw=(0.0, 0.45, 0.9),
            hl=(-0.6, 0.1, -0.3, 0.8),
        ),
        K(1.04, "out", **STRUCK),
        K(1.55, "out2", **dict(STRUCK, hips=(0.0, 1.08, -0.42), hrot=(0.12, 0.53, 0.0), chest=(0.1, 0.39, 0.0))),
        K(2.2, "inout", **ST(1.1)),
    ],
    events=[
        ("clash", 0.0),
        ("shove", 0.5),
        ("leap", 0.6),
        ("swing", 0.9),
        ("hit", ("peak", 0.93, 1.06)),
        ("land", 1.04),
        ("swingEnd", 1.12),
    ],
)

# ------------------------------------------------------------------ Victory_Sheathe
# Boss defeated: she straightens, flicks the blade clean, guides it home at the
# left hip and stays there. The game holds the last frame under the victory card.
SHEATHING = dict(
    hr=(-0.3, 0.92, -0.25, 0.98),
    sw=(-0.35, -0.9, -0.25),
    hl=(-0.25, 0.2, -0.95, 0.6),
    grip=(0.9,),
)
clip(
    "Victory_Sheathe",
    3.0,
    [
        K(0, **STANCE),
        K(
            0.34,
            "inout",
            hips=(0.0, 0.0, -0.04),
            hrot=(-0.3, 0.03, 0.0),
            chest=(-0.3, 0.0, 0.0),
            head=(0, 0, 0),
            fl=(-0.12, 0.08, 0, 0.1, 0),
            fr=(0.14, -0.12, 0, -0.45, 0),
            hr=(0.92, 0.2, 0.3, 1.0),
            sw=(0.72, 0.1, 0.68),
            hl=(-0.45, 0.2, -0.85, 0.7),
        ),
        K(0.5, "snap", chest=(-0.2, 0.03, 0.0), hr=(0.8, 0.28, -0.5, 0.95), sw=(0.5, 0.42, -0.76)),
        K(0.78, "out2", chest=(-0.16, 0.04, 0.0), hr=(0.78, 0.3, -0.52, 0.94), sw=(0.48, 0.45, -0.75)),
        K(
            1.25,
            "inout2",
            hips=(0.0, 0.0, -0.03),
            hrot=(-0.14, 0.02, 0.0),
            chest=(0.16, 0.05, 0.0),
            head=(0, 0.16, 0),
            fl=(-0.12, 0.05, 0, 0.1, 0),
            fr=(0.13, -0.08, 0, -0.35, 0),
            **SHEATHING,
        ),
        K(1.75, "inout", head=(0, 0.26, 0), chest=(0.13, 0.06, 0.0), **SHEATHED),
        K(1.82, "snap", hips=(0.0, 0.0, -0.045), head=(0, 0.3, 0)),
        K(2.35, "inout", hips=(0.0, 0.0, -0.02), head=(0, 0.22, 0)),
        K(3.0, "inout", **dict(REST, head=(0, 0.02, 0))),
    ],
    events=[("swing", 0.36), ("flick", 0.5), ("swingEnd", 0.62), ("sheathe", 1.76)],
)

# ------------------------------------------------------------------ Run_Start
# Out of the stance: the weight drops onto the front foot, the rear leg drives
# through and she is in stride on the right-foot strike of the run cycle.
RUN = next(c for c in CLIPS if c.name == "Run_Loop")
clip(
    "Run_Start",
    0.3,
    [
        K(0, **STANCE),
        K(
            0.08,
            "out",
            root=(0, 0.04),
            hips=(0.0, 0.05, -0.16),
            hrot=(-0.3, 0.3, 0.0),
            chest=(-0.05, 0.2, 0.0),
            fl=(-0.14, 0.22, 0, 0.05, 0),
            fr=(0.15, -0.28, 0, -0.4, 0.5),
            hr=(0.41, -0.5, -0.76, 0.88),
            sw=(0.85, -0.5, -0.17),  # rin-grip4: swinging round her right side to the run carry
            hl=(-0.3, 0.5, -0.6, 0.6),
            grip=(0.5,),
        ),
        K(
            0.19,
            "linear",
            root=(0, 0.3),
            hips=(0.0, 0.34, -0.1),
            hrot=(0.1, 0.32, 0.0),
            chest=(-0.2, 0.2, 0.0),
            # The driving foot stays where it is planted and rolls onto its ball:
            # the ankle goes forward round it (see `locomotion`), not sideways.
            fl=(-0.14, 0.266, 0, 0.05, 0.5),
            fr=(0.09, 0.62, 0.2, -0.05, 0.3),
            hr=(0.41, -0.56, -0.72, 0.88),
            sw=(0.33, -0.94, -0.11),  # rin-grip4
            hl=(-0.22, -0.4, -0.8, 0.58),
            grip=(0.7,),
        ),
        K(0.3, "linear", **sample("Run_Loop", RUN.dur / 2, 0.69)),
    ],
    events=[("step", 0.2)],
    cancel=0.0,
)

# ------------------------------------------------------------------ Run_Stop
# A grounded half-step: the right foot she is already on becomes the rear foot of
# the stance, the left reaches past it heel first and takes the last of the speed.
clip(
    "Run_Stop",
    0.42,
    [
        K(0, **sample("Run_Loop", RUN.dur / 2)),
        K(
            0.1,
            "linear",
            root=(0, 0.36),
            hips=(0.0, 0.34, -0.14),
            hrot=(-0.15, 0.05, 0.0),
            chest=(0.05, 0.02, 0.0),
            fr=(0.13, 0.38, 0, -0.4, 0.3),
            fl=(-0.1, 0.3, 0.14, 0.04, 0.3),
            hr=(0.47, -0.61, -0.64, 0.9),
            sw=(0.7, -0.71, -0.01),  # rin-grip4: from the run carry round her right side
            hl=(-0.35, 0.3, -0.75, 0.7),
            grip=(0.5,),
        ),
        K(
            0.2,
            "out",
            root=(0, 0.56),
            hips=(0.0, 0.5, -0.2),
            hrot=(-0.35, -0.04, 0.0),
            chest=(-0.1, 0.0, 0.0),
            fl=(-0.14, 0.84, 0, 0.05, -0.2),
            fr=(0.17, 0.36, 0, -0.7, 0.35),
            hr=(0.36, 0.1, -0.9, 0.87),
            sw=(0.2, 0.3, -0.8),
            hl=(-0.5, 0.55, -0.55, 0.85),
            grip=(0.2,),
        ),
        K(
            0.3,
            "out2",
            root=(0, 0.62),
            hips=(0.0, 0.61, -0.13),
            hrot=(-0.45, 0.1, 0.0),
            chest=(-0.16, 0.11, 0.0),
            fl=(-0.14, 0.84, 0, 0.05, 0),
            fr=(0.17, 0.36, 0, -0.7, 0),
            hr=(0.3, 0.3, -0.9, 0.85),
            sw=(-0.45, 0.6, -0.65),
            hl=(-0.45, 0.47, -0.73, 0.76),
        ),
        K(0.42, "inout", **ST(0.62)),
    ],
    events=[("step", 0.2), ("skid", 0.21)],
    cancel=0.0,
)

# The same stop caught on the other foot: the left has just struck, so it digs in
# and slides out to become the front foot while the right drops in behind it.
clip(
    "Run_Stop_L",
    0.38,
    [
        K(0, **sample("Run_Loop", 0.0)),
        K(
            0.09,
            "linear",
            root=(0, 0.3),
            hips=(0.0, 0.26, -0.17),
            hrot=(-0.2, -0.02, 0.0),
            chest=(0.0, -0.03, 0.0),
            fl=(-0.11, 0.56, 0, 0.04, -0.15),
            fr=(0.12, -0.1, 0.2, -0.3, 0.6),
            hr=(0.47, -0.61, -0.64, 0.9),
            sw=(0.7, -0.71, -0.01),  # rin-grip4: from the run carry round her right side
            hl=(-0.4, 0.35, -0.7, 0.75),
            grip=(0.5,),
        ),
        K(
            0.19,
            "out",
            root=(0, 0.46),
            hips=(0.0, 0.42, -0.2),
            hrot=(-0.38, -0.03, 0.0),
            chest=(-0.1, 0.0, 0.0),
            fl=(-0.14, 0.7, 0, 0.05, 0),
            fr=(0.17, 0.22, 0, -0.7, 0.3),
            hr=(0.36, 0.1, -0.9, 0.87),
            sw=(0.2, 0.3, -0.8),
            hl=(-0.5, 0.55, -0.55, 0.85),
            grip=(0.2,),
        ),
        K(
            0.28,
            "out2",
            root=(0, 0.5),
            hips=(0.0, 0.49, -0.13),
            hrot=(-0.45, 0.1, 0.0),
            chest=(-0.16, 0.11, 0.0),
            fl=(-0.14, 0.72, 0, 0.05, 0),
            fr=(0.17, 0.24, 0, -0.7, 0),
            hr=(0.3, 0.3, -0.9, 0.85),
            sw=(-0.45, 0.6, -0.65),
            hl=(-0.45, 0.47, -0.73, 0.76),
        ),
        K(0.38, "inout", **ST(0.5)),
    ],
    events=[("skid", 0.02), ("step", 0.19)],
    cancel=0.0,
)

# ------------------------------------------------------------------ Turn_Pivot_180
# Authored in the body's own frame: the game turns Rin half a circle while this
# plays, so the planted foot sits under the root and spins on its ball. She sits
# back against the old momentum, sinks, then tips forward into the new direction.
clip(
    "Turn_Pivot_180",
    0.32,
    [
        K(0, **sample("Run_Loop", 0.0)),
        K(
            0.12,
            "out",
            root=(0, 0.26),
            hips=(0.0, 0.2, -0.3),
            hrot=(0.0, -0.2, 0.1),
            chest=(0.15, -0.05, 0.05),
            fl=(-0.04, 0.3, 0, 0.1, 0),
            fr=(0.14, 0.05, 0.2, -0.2, 0.7),
            hr=(0.54, -0.53, -0.66, 0.9),
            sw=(0.76, -0.06, -0.65),  # rin-grip4: Turn_Pivot_180, palm down as in the run
            hl=(-0.6, 0.3, -0.3, 0.9),
            grip=(0.1,),
        ),
        K(
            0.2,
            "inout",
            root=(0, 0.3),
            hips=(0.0, 0.3, -0.32),
            hrot=(0.0, 0.1, 0.0),
            chest=(-0.1, 0.1, -0.05),
            fl=(-0.04, 0.32, 0, 0.0, 0.3),
            fr=(0.12, 0.2, 0.1, -0.1, 0.4),
            hr=(0.53, -0.58, -0.61, 0.92),
            sw=(0.94, -0.3, -0.12),  # rin-grip4
            hl=(-0.5, 0.4, -0.5, 0.8),
            grip=(0.3,),
        ),
        K(0.32, "in", **sample("Run_Loop", RUN.dur / 2, 0.3)),
    ],
    events=[("skid", 0.04), ("step", 0.24)],
    cancel=0.0,
)


# ------------------------------------------------------------------ directional dodges
dodge("Dodge_Back", 0, -1)
dodge("Dodge_Left", -1, 0)
dodge("Dodge_Right", 1, 0)

# ------------------------------------------------------------------ dual-form kit
import rin_kit_clips

importlib.reload(rin_kit_clips)
rin_kit_clips.register(clip, K, ST, STANCE, sample)


# ------------------------------------------------------------------ build
def three(v):
    """Character space -> three.js hero-local (x left, y up, z forward)."""
    return [round(-v[0], 4), round(v[2], 4), round(v[1], 4)]


def analyse(c):
    """Resolve event times and describe each strike's blade sweep for the VFX."""
    S = c.samples
    n = len(S)
    speed = [0.0] + [(S[i]["tip"] - S[i - 1]["tip"]).length * FPS for i in range(1, n)]
    out = []
    for ev in c.events:
        name, when = ev[0], ev[1]
        params = dict(ev[2]) if len(ev) > 2 else {}
        if isinstance(when, tuple):
            mode, a, b = when
            fa, fb = max(1, round(a * FPS)), min(n - 1, round(b * FPS))
            if mode == "peak":
                # The first frame at full speed: two frames within a few percent
                # of each other must not trade places over a change elsewhere.
                top = max(speed[fa : fb + 1])
                f = next(i for i in range(fa, fb + 1) if speed[i] >= 0.92 * top)
                # A cut spread over its neighbouring frames (Rig.spread) can peak one
                # frame to either side: the hit stays on the frame the timing table names.
                from combat_timing import HITS
                for h in HITS.get(c.name, ([],))[0]:
                    if abs(round(h * FPS) - f) == 1:
                        f = round(h * FPS)
            else:  # blade pointing down the stage, at the target
                f = max(range(fa, fb + 1), key=lambda i: (S[i]["tip"] - S[i]["hilt"]).normalized().y)
            t = f / FPS
        else:
            t = when
            f = min(n - 1, round(t * FPS))
        if name == "hit":
            lo = hi = f
            peak = max(speed[max(1, f - 2) : f + 3])
            while lo > 1 and speed[lo - 1] > 0.3 * peak and f - lo < 9:
                lo -= 1
            while hi < n - 1 and speed[hi + 1] > 0.3 * peak and hi - f < 9:
                hi += 1
            # A two-frame snap still needs three samples to fit its plane.
            lo, hi = min(lo, f-1), max(hi, f+1)
            o = S[f]["root"]
            centre = sum((S[i]["hilt"] - o for i in range(lo, hi + 1)), Vector()) / (hi - lo + 1)
            arms = [S[i]["tip"] - o - centre for i in range(lo, hi + 1)]
            normal = Vector()
            for i in range(len(arms) - 1):
                normal += arms[i].cross(arms[i + 1])
            if normal.length > 1e-5 and len(arms) > 2:
                normal.normalize()
                flat = [(a - normal * a.dot(normal)) for a in arms]
                sweep = 0.0
                for i in range(len(flat) - 1):
                    x = flat[i].cross(flat[i + 1]).dot(normal)
                    sweep += math.atan2(x, flat[i].dot(flat[i + 1]))
                params["arc"] = dict(
                    c=three(centre),
                    n=three(normal),
                    a=three(flat[0].normalized()),
                    sweep=round(sweep, 3),
                    r=round(sum(a.length for a in arms) / len(arms), 3),
                    t0=round(lo / FPS / c.dur, 4),
                    t1=round(hi / FPS / c.dur, 4),
                )
        out.append(dict(params, name=name, t=round(t / c.dur, 6)))
    out.sort(key=lambda e: e["t"])
    info = dict(duration=c.dur, loop=c.loop, events=out)
    if "cancel" in c.meta:
        info["cancel"] = round(c.meta["cancel"] / c.dur, 4)
    if "speed" in c.meta:
        info["speed"] = round(c.meta["speed"], 3)
    if "fade" in c.meta:
        info["fade"] = c.meta["fade"]
    rf = [round(s["root"].y, 4) for s in S]
    rs = [round(-s["root"].x, 4) for s in S]
    if max(map(abs, rf)) > 1e-4 or max(map(abs, rs)) > 1e-4:
        info["root"] = dict(forward=rf, side=rs)
    tip_min = min(s["tip"].z for s in S)
    foot_min = min(min(s["feet"][0].z, s["feet"][1].z, s["toes"][0].z, s["toes"][1].z) for s in S)
    print(
        "CLIP %-20s %3d frames  travel %.2f  tip>=%.2f foot>=%.2f  %s  hits %s"
        % (
            c.name,
            c.frames,
            S[-1]["root"].y,
            tip_min,
            foot_min,
            {k: round(v, 1) for k, v in c.report.items() if k != "trace"},
            [(round(e["t"] * c.dur, 3), round(e.get("arc", {}).get("sweep", 0), 2)) for e in out if e["name"] == "hit"],
        )
    )
    if "--debug" in sys.argv:
        tr = c.report.get("trace", [])
        print("   roll/angle/tries per frame:", " ".join(f"{i}:{r}/{a}/{k}" for i, (r, a, k) in enumerate(tr)))
    return info


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    opt = lambda k: args[args.index(k) + 1] if k in args else None
    only = opt("--only")
    rig = Rig()
    data = {}
    done = []
    for c in CLIPS:
        if only and c.name not in only.split(","):
            continue
        rig.bake(c)
        data[c.name] = analyse(c)
        done.append(c)
    if os.environ.get("RIN_POLISH", "1") != "0":
        # C1: hand-over and one-frame-turn passes on the baked actions (Rin only;
        # rin_rig.py's solver is shared with Xiao's clips and stays as it is).
        import rin_polish

        importlib.reload(rin_polish)
        need = {"Idle_Graceful", "Sov_Idle", "Run_Loop", "Walk"} | {v[0] for v in rin_polish.NEXT.values()}
        need |= {h[0] for h in rin_polish.HEADS}
        for c in CLIPS:
            if c.name in need and getattr(c, "action", None) is None:
                rig.bake(c)
        notes = []
        baked = rin_polish.handover(rig, CLIPS, notes)
        rin_polish.despike(rig, [c for c in CLIPS if c in done], baked, notes)
        import rin_flow  # rin-flow: joints that start or stop dead are eased

        importlib.reload(rin_flow)
        rin_flow.limit_wrist(rig, [c for c in CLIPS if c in done], notes)
        rin_flow.depop(rig, [c for c in CLIPS if c in done], notes)
        for n in notes:
            print("POLISH", *n)
    if opt("--sheet"):
        rig.setup_preview()
        for c in done:
            frames = sorted({max(0, min(c.frames, round(t * FPS))) for tr in c.tracks.values() for (t, _, _) in tr})
            limit = int(opt("--count") or 12)
            while len(frames) > limit:
                gaps = [frames[i + 1] - frames[i - 1] for i in range(1, len(frames) - 1)]
                frames.pop(1 + gaps.index(min(gaps)))
            rig.sheet(c, opt("--sheet"), views=(opt("--views") or "front,side").split(","), frames=frames,
                      scale=float(opt("--scale") or 3.0),
                      size=tuple(int(n) for n in (opt("--px") or "300x360").split("x")))
    if "--no-export" not in args and not only:
        export(rig, done, os.path.join(OUT, "hero-anim.glb"), os.path.join(OUT, "rin_combat.blend"))
        aside = os.environ.get("RIN_OUT")
        with open(os.path.join(aside, "clips.json") if aside else os.path.join(PROJECT, "src", "clips.json"), "w") as f:
            json.dump(dict(fps=FPS, clips=data), f, separators=(",", ":"))
        from combat_timing import timeline
        with open(os.path.join(aside,"anim-events.json") if aside else os.path.join(PROJECT,"public","assets","anim-events.json"),"w") as f:
            json.dump({c.name:timeline(c,data[c.name]) for c in done},f,separators=(",",":"))
        print("WROTE", len(done), "clips")
