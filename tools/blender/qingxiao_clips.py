"""Complete 29-clip 60 FPS Combat, Locomotion & Sword-Flight Animation Set for Female Qingxiao.

Authoring conventions (character space: +X = right, +Y = forward, +Z = up, metres):
  - Asymmetric Bezier timing curves (`coil` -> `whip` 2-3 frame snap -> `hold` -> `settle`)
  - S-curve spine flow via per-group phase lag (hips -> chest -> shoulders/arms -> blade & head)
    plus pose-space strike torsion warping (`shape_qingxiao`)
  - Grounded foot planting (`Q_PLANTS` + ball-of-foot roll) keeping minZ >= 0 with zero skate
  - Balanced aerial Sword-Flight posture cleanly aligned above `flight_sword_anchor`
  - Expressive xianxia two-finger sword-seal (*jianjue*) off-hand poise
  - Full event metadata analyzer exporting `lungeVelocity`, `smearWindow`, `hitboxWindow`,
    `vfxTrigger`, `stanceTag`, `swordFlightState`, `footLocks`, and baked 3D blade arcs.
"""

import math
from mathutils import Vector

from rin_rig import CHANNELS, EASES, FPS, K, ease, mix, prepare

TAU = math.tau

# Asymmetric anime action Bezier curves extending rin_rig.EASES
Q_EASES = {
    **EASES,
    "coil": (0.58, 0.0, 0.88, 0.45),    # coiled anticipation holding tension before release
    "whip": (0.28, 0.62, 0.42, 1.0),    # crisp asymmetric strike curve pairing cleanly with shape_qingxiao
    "hold": (0.24, 0.66, 0.40, 1.0),    # crisp impact hold before weighted release
    "settle": (0.16, 0.94, 0.30, 1.0),  # graceful weighted follow-through
}


def q_ease(kind, u):
    if kind in Q_EASES:
        p = Q_EASES[kind]
        return ease(p, u) if p is not None else max(0.0, min(1.0, u))
    return ease(kind, u)


# --------------------------------------------------------------------------- Core Xianxia Stances
# Grounded Sheathed Stance (Qin Heart): graceful bladed stance, right hand near scabbard/hilt,
# left hand in serene xianxia two-finger sword-seal (jianjue) poise.
SHEATHED = dict(
    root=(0.0, 0.0),
    hips=(0.0, 0.0, -0.036),
    hrot=(-0.34, 0.025, 0.0),
    chest=(-0.11, 0.035, 0.0),
    look=(0.0,),
    head=(0.0, -0.015, 0.0),
    fl=(-0.125, 0.175, 0.0, 0.10, 0.0),
    fr=(0.138, -0.185, 0.0, -0.50, 0.0),
    kl=(0.08,),
    kr=(0.15,),
    hr=(-0.18, 0.44, -0.32, 0.66),
    hl=(-0.38, 0.50, -0.08, 0.74),
    er=(0.36, -0.36, -0.82),
    el=(-0.48, -0.34, -0.78),
    sw=(-0.22, 0.74, -0.64),
    grip=(0.08,),
)

# Grounded Drawn Stance (Sword Cadence): Celestial Jian poised low-back on right flank,
# left sword-seal extended forward to guide Aero sword-strings.
DRAWN = dict(
    root=(0.0, 0.0),
    hips=(0.0, 0.0, -0.048),
    hrot=(-0.40, 0.035, 0.0),
    chest=(-0.13, 0.055, 0.0),
    look=(0.0,),
    head=(0.0, -0.01, 0.0),
    fl=(-0.125, 0.20, 0.0, 0.08, 0.0),
    fr=(0.145, -0.215, 0.0, -0.58, 0.0),
    kl=(0.10,),
    kr=(0.17,),
    hr=(0.42, 0.18, -0.74, 0.87),
    hl=(-0.38, 0.60, -0.04, 0.80),
    er=(0.42, -0.46, -0.78),
    el=(-0.48, -0.32, -0.80),
    sw=(0.44, -0.56, -0.70),
    grip=(0.05,),
)

# Aerial Sword-Flight Surfing Stance: poised, upright-yet-dynamic balance cleanly above
# flight_sword_anchor; front foot lightly angled, rear foot braced perpendicular along the blade.
FLIGHT_STANCE = dict(
    root=(0.0, 0.0),
    hips=(0.0, 0.0, -0.034),
    hrot=(-0.58, 0.02, 0.01),
    chest=(-0.05, 0.04, -0.01),
    look=(0.0,),
    head=(0.02, -0.03, 0.0),
    fl=(-0.085, 0.22, 0.024, 0.34, -0.05),
    fr=(0.088, -0.21, 0.024, -0.92, 0.04),
    kl=(0.11,),
    kr=(0.19,),
    hr=(0.50, 0.18, -0.58, 0.88),
    hl=(-0.54, 0.52, 0.14, 0.84),
    er=(0.44, -0.42, -0.74),
    el=(-0.58, -0.28, -0.66),
    sw=(0.32, -0.68, -0.64),
    grip=(0.04,),
)


def pose_from(base, y=0.0, x=0.0, turns=0.0, **kw):
    """Shift a base stance cleanly onto root (x, y) with optional full-turn wrap."""
    p = dict(base)
    p["root"] = (x, y)
    p["hips"] = (base["hips"][0] + x, base["hips"][1] + y, base["hips"][2])
    for fk in ("fl", "fr"):
        v = base[fk]
        p[fk] = (v[0] + x, v[1] + y, v[2], v[3] + turns * TAU, v[4])
    h = base["hrot"]
    p["hrot"] = (h[0] + turns * TAU, h[1], h[2])
    p.update(kw)
    return p


def rot2(v, a):
    c, s = math.cos(a), math.sin(a)
    return (v[0] * c - v[1] * s, v[0] * s + v[1] * c)


# --------------------------------------------------------------------------- Action Timing & Shaping Tables
# Per-clip strike timing centres (seconds), signed hip-lead yaw impulse (rad), anticipation lead (s),
# and default hitstop (ms). Drives asymmetric Bezier time-warping + S-curve spine counter-torsion.
Q_HITS = {
    "Stringblade_1": ([0.185], 0.19, 0.072, 52),
    "Stringblade_2": ([0.220], -0.22, 0.080, 54),
    "Stringblade_3": ([0.185, 0.340], 0.21, 0.068, 50),
    "Stringblade_4": ([0.305], -0.24, 0.088, 66),
    "MidAir_1": ([0.175], 0.18, 0.066, 50),
    "MidAir_2": ([0.195], -0.20, 0.070, 52),
    "MidAir_3": ([0.295], 0.16, 0.082, 72),
    "Plunge": ([0.310], 0.14, 0.085, 78),
    "Dodge_Counter": ([0.110, 0.195, 0.285, 0.375], 0.17, 0.056, 52),
    "Severing_Note_Judgement": ([0.225], 0.26, 0.085, 74),
    "Severing_Note_Ascendant": ([0.165, 0.285], -0.22, 0.068, 62),
    "Heavy_Stringblade": ([0.200, 0.335, 0.470, 0.605, 0.740], 0.19, 0.064, 56),
    "Ephemeral_1": ([0.145], 0.20, 0.058, 52),
    "Ephemeral_2": ([0.155], -0.21, 0.058, 52),
    "Ephemeral_3": ([0.170], 0.22, 0.062, 54),
    "Ephemeral_4": ([0.195], -0.24, 0.068, 66),
    "Ephemeral_Dodge_Counter": ([0.105, 0.180, 0.255, 0.335], 0.18, 0.052, 50),
    "Heavens_Reckoning": ([0.455], 0.26, 0.105, 88),
    "Intro_Tonality_Shift": ([0.165], 0.22, 0.066, 68),
    "Billows_Beneath_Heaven": (
        [0.86, 0.96, 1.06, 1.16, 1.26, 1.36, 1.46, 1.56, 1.66, 1.76, 1.94],
        0.24,
        0.062,
        50,
    ),
}

# Grounded foot-lock pinning windows: (foot_channel, start_s, end_s, sample_t_s)
Q_PLANTS = {
    "Idle_Graceful": [("fl", 0.0, 4.20, 0.0), ("fr", 0.0, 4.20, 0.0)],
    "Run_Start": [("fl", 0.0, 0.15, 0.0)],
    "Run_Stop": [("fl", 0.18, 0.40, 0.20), ("fr", 0.26, 0.40, 0.28)],
    "Turn_Pivot_180": [("fl", 0.04, 0.22, 0.12)],
    "Dodge_Ground": [("fl", 0.0, 0.05, 0.0), ("fl", 0.24, 0.36, 0.25), ("fr", 0.27, 0.36, 0.28)],
    "Dodge_Counter": [("fl", 0.0, 0.06, 0.0), ("fl", 0.36, 0.58, 0.38), ("fr", 0.42, 0.58, 0.44)],
    "Stringblade_1": [("fl", 0.0, 0.08, 0.0), ("fr", 0.0, 0.08, 0.0), ("fl", 0.18, 0.46, 0.20)],
    "Stringblade_2": [("fr", 0.0, 0.08, 0.0), ("fl", 0.22, 0.50, 0.24), ("fr", 0.30, 0.50, 0.32)],
    "Stringblade_3": [("fl", 0.0, 0.07, 0.0), ("fl", 0.36, 0.58, 0.38), ("fr", 0.40, 0.58, 0.42)],
    "Stringblade_4": [("fl", 0.0, 0.09, 0.0), ("fl", 0.30, 0.66, 0.32), ("fr", 0.34, 0.66, 0.36)],
    "MidAir_3": [("fl", 0.29, 0.56, 0.31), ("fr", 0.29, 0.56, 0.31)],
    "Plunge": [("fl", 0.30, 0.58, 0.32), ("fr", 0.30, 0.58, 0.32)],
    "Severing_Note_Judgement": [("fl", 0.0, 0.08, 0.0), ("fr", 0.0, 0.08, 0.0), ("fl", 0.23, 0.66, 0.25), ("fr", 0.28, 0.66, 0.30)],
    "Severing_Note_Ascendant": [("fl", 0.0, 0.09, 0.0), ("fr", 0.0, 0.09, 0.0)],
    "Heavy_Stringblade": [("fl", 0.0, 0.15, 0.0), ("fr", 0.0, 0.15, 0.0)],
    "Billows_Beneath_Heaven": [("fl", 0.0, 0.80, 0.0), ("fr", 0.0, 0.80, 0.0), ("fl", 1.92, 2.50, 1.96), ("fr", 1.96, 2.50, 2.00)],
}


def shape_qingxiao(clip, t, p):
    """Apply asymmetric Bezier strike warping, S-curve spine counter-torsion, and grounded foot pinning."""
    if clip.name in Q_HITS:
        hits, twist, lead, _ = Q_HITS[clip.name]
        idx = min(range(len(hits)), key=lambda j: abs(hits[j] - t))
        d = t - hits[idx]
        sign = -1.0 if (idx % 2 == 1 and len(hits) > 1) else 1.0
        tw = twist * sign
        hold_t = 0.068
        if -lead < d < hold_t:
            u = 1.0 + d / lead if d < 0.0 else d / hold_t
            if d < 0.0:
                # Asymmetric anticipation coil -> crisp 2-3 frame acceleration into impact
                warp = 0.52 * lead * (q_ease((0.58 + min(0.20, abs(tw) * 0.35), 0.02, 0.88, 0.48), u) - u)
            else:
                # Crisp impact hold -> weighted follow-through release
                warp = 0.65 * hold_t * (q_ease((0.22, 0.70, 0.38, 1.0), u) - u)
            for ch in ("sw", "hr", "er", "hl", "el", "chest", "hrot"):
                w_map = {"hrot": 0.14, "chest": 0.36, "hl": 0.68, "el": 0.66, "hr": 0.74, "er": 0.70, "sw": 0.82}
                p[ch] = clip.value(ch, t + warp * w_map[ch])
            # Pelvis/hips initiate ahead of chest (graceful S-curve counter-torsion)
            wind = math.sin(math.pi * u) ** 2
            imp = tw * wind * (0.85 if d < 0.0 else -0.34)
            hy, hp, hr_ = p["hrot"]
            cy, cp, cr_ = p["chest"]
            p["hrot"] = (hy + imp * 0.90, hp, hr_ - imp * 0.16)
            p["chest"] = (cy - imp * 1.18, cp, cr_ + imp * 0.20)
            hx, hy_p, hz = p["hips"]
            p["hips"] = (hx - imp * 0.08, hy_p, hz - wind * 0.024)

    for foot, a, b, sample_t in Q_PLANTS.get(clip.name, []):
        w_in = min(1.0, (t - a + 0.032) / 0.032) if a > 0.0 else 1.0
        w_out = min(1.0, (b + 0.048 - t) / 0.048) if b < clip.dur else 1.0
        w = q_ease("inout", max(0.0, min(w_in, w_out)))
        if w > 0.0:
            x, y, _, yaw, _ = clip.value(foot, sample_t)
            p[foot] = tuple(u + (v - u) * w for u, v in zip(p[foot], (x, y, 0.0, yaw, 0.0)))

    return p


Q_CHANNELS = {k: v for k, v in CHANNELS.items() if k in SHEATHED}


class QClip:
    """60 FPS animation clip with asymmetric Bezier curves, S-curve channel lag, and event metadata."""

    def __init__(
        self,
        name,
        dur,
        keys,
        loop=False,
        lag=None,
        stance="Drawn",
        flight="ground",
        events=None,
        **meta,
    ):
        self.name = name
        self.dur = dur
        self.loop = loop
        self.lag = lag or {}
        self.stance = stance
        self.flight = flight
        self.events = events or []
        self.meta = meta
        self.frames = round(dur * FPS)
        self.tracks = {}
        keys = sorted(keys, key=lambda k: k["t"])
        for c, (kind, _) in Q_CHANNELS.items():
            tr = []
            for k in keys:
                if c in k:
                    e = k.get("eases", {}).get(c, k.get("ease", "inout"))
                    tr.append((k["t"], prepare(kind, k[c]), e))
            assert tr, f"{name}: channel {c} is never keyed"
            if loop:
                first, last = tr[0], tr[-1]
                tr = [(last[0] - dur, last[1], last[2])] + tr + [(first[0] + dur, first[1], first[2])]
            else:
                assert abs(tr[0][0]) < 1e-9, f"{name}: channel {c} has no key at t=0"
            self.tracks[c] = tr

    def value(self, c, t):
        kind, group = Q_CHANNELS[c]
        t -= self.lag.get(group, 0.0)
        if self.loop:
            t %= self.dur
        tr = self.tracks[c]
        if t <= tr[0][0]:
            return tr[0][1]
        for i in range(1, len(tr)):
            if t < tr[i][0]:
                t0, v0, _ = tr[i - 1]
                t1, v1, e = tr[i]
                return mix(kind, v0, v1, q_ease(e, (t - t0) / (t1 - t0)))
        return tr[-1][1]

    def pose(self, t):
        raw = {c: self.value(c, t) for c in Q_CHANNELS}
        return shape_qingxiao(self, t, raw)


# --------------------------------------------------------------------------- Build All 29 60 FPS Clips
def build_qingxiao_clips():
    clips = []

    def add(name, dur, keys, loop=False, lag=None, stance="Drawn", flight="ground", events=None, **meta):
        c = QClip(name, dur, keys, loop=loop, lag=lag, stance=stance, flight=flight, events=events, **meta)
        clips.append(c)
        return c

    def sample_clip(name, t, y=0.0):
        c = next(x for x in clips if x.name == name)
        out = {}
        for ch, (kind, _) in Q_CHANNELS.items():
            v = c.value(ch, t)
            out[ch] = tuple(v[0]) + (v[1],) if kind == "arm" else tuple(v)
        out["root"] = (0.0, y)
        out["hips"] = (out["hips"][0], out["hips"][1] + y, out["hips"][2])
        for fk in ("fl", "fr"):
            out[fk] = (out[fk][0], out[fk][1] + y) + out[fk][2:]
        return out

    # Standard S-curve channel lags (pelvis/hips initiate -> chest -> arms -> sword & head)
    LAG_IDLE = dict(chest=0.14, head=0.24, armR=0.28, sword=0.38, armL=0.34)
    LAG_RUN = dict(chest=0.018, armR=0.032, sword=0.048, armL=0.034, head=0.028)
    LAG_STRIKE = dict(chest=0.024, armR=0.036, sword=0.052, armL=0.042, head=0.032)
    LAG_FLIGHT = dict(chest=0.08, head=0.14, armR=0.16, sword=0.22, armL=0.18)

    # ===================================================================== 1. LOCOMOTION & STANCE FLOW
    # 1.1 Idle_Graceful: Dual-breath xianxia poise with subtle hip weight shift & sword-seal hand flow
    add(
        "Idle_Graceful",
        4.20,
        [
            K(0.0, "inout", **SHEATHED),
            K(
                1.05,
                "inout",
                hips=(0.010, 0.004, -0.024),
                hrot=(-0.33, 0.012, 0.012),
                chest=(-0.13, 0.018, -0.012),
                head=(0.025, -0.030, 0.012),
                hr=(-0.16, 0.45, -0.29, 0.65),
                hl=(-0.36, 0.54, -0.03, 0.75),
                sw=(-0.20, 0.76, -0.62),
                grip=(0.05,),
            ),
            K(
                2.10,
                "inout",
                hips=(0.024, -0.008, -0.042),
                hrot=(-0.36, 0.028, 0.026),
                chest=(-0.09, 0.042, -0.022),
                head=(-0.025, -0.010, -0.015),
                hr=(-0.19, 0.43, -0.33, 0.66),
                hl=(-0.40, 0.48, -0.10, 0.73),
                sw=(-0.24, 0.72, -0.66),
                grip=(0.11,),
            ),
            K(
                3.15,
                "inout",
                hips=(0.016, -0.002, -0.026),
                hrot=(-0.35, 0.014, 0.018),
                chest=(-0.12, 0.020, -0.016),
                head=(0.010, -0.028, 0.006),
                hr=(-0.17, 0.45, -0.30, 0.65),
                hl=(-0.37, 0.53, -0.04, 0.74),
                sw=(-0.21, 0.75, -0.63),
                grip=(0.06,),
            ),
        ],
        loop=True,
        lag=LAG_IDLE,
        stance="Sheathed",
        flight="ground",
    )

    # 1.2 Run_Loop & 1.3 Sprint_Loop (ball-of-foot roll calibrated to Qingxiao's 1.72m heeled sandals)
    BALL = dict(fl=(0.072, 0.092), fr=(0.076, 0.090))

    def build_gait(name, period, front, back, stance_frac, kick, lean, chest_lean, drop, bounce, is_sprint):
        keys = {}

        def put(t, ease_k="linear", **ch):
            t = round(t % period, 4)
            keys.setdefault(t, K(t, ease_k)).update(ch)

        line = lambda ph: front - (front + back) * ph / stance_frac
        table = [
            (0.00, front, 0.0, -0.26),
            (0.07, line(0.07), 0.0, 0.0),
            (0.5 * (0.07 + stance_frac), line(0.5 * (0.07 + stance_frac)), 0.0, 0.36),
            (stance_frac, -back, 0.0, 0.72),
            (stance_frac + 0.13, -back - 0.08, kick, 1.12),
            (stance_frac + 0.36, 0.02, kick * 0.78, 0.48),
            (0.93, front + 0.03, 0.10, -0.22),
        ]
        for fk, fx, off, fyaw in (("fl", -0.072, 0.0, 0.03), ("fr", 0.072, 0.5, -0.03)):
            ahead, below = BALL[fk]
            for ph, y, z, pitch in table:
                roll = ahead * (1.0 - math.cos(pitch)) + below * math.sin(pitch) if 0.07 < ph <= stance_frac else 0.0
                put((ph + off) * period, **{fk: (fx, y + roll, z, fyaw, pitch)})

        n = 16
        for i in range(n):
            a = TAU * i / n
            t = period * i / n
            twist = 0.15 if is_sprint else 0.12
            put(
                t,
                root=(0.0, 0.0),
                hips=(-0.015 * math.sin(a), 0.0, drop + bounce * math.cos(2.0 * a - 1.0)),
                hrot=(-twist * math.cos(a), lean, 0.028 * math.sin(a)),
                chest=(twist * 1.85 * math.cos(a), chest_lean, -0.036 * math.sin(a)),
                look=(0.0,),
                head=(0.0, -0.02, 0.0),
                kl=(0.05,),
                kr=(0.05,),
                er=(0.42, -0.48, -0.62),
                el=(-0.50, -0.56, -0.52),
                grip=(0.14 if is_sprint else 0.10,),
            )
            swing = math.cos(a)
            if is_sprint:
                put(
                    t,
                    hl=(-0.34, -0.18 - 0.48 * swing, -0.78 + 0.18 * abs(swing), 0.68),
                    hr=(0.48, -0.66 + 0.06 * swing, -0.54, 0.94),
                    sw=(0.38, -0.88, -0.22 + 0.04 * swing),
                )
            else:
                put(
                    t,
                    hl=(-0.28, 0.02 - 0.48 * swing, -0.76 + 0.12 * abs(swing), 0.64),
                    hr=(0.42, -0.36 + 0.08 * swing, -0.78, 0.88),
                    sw=(0.40, -0.80, -0.42 + 0.04 * swing),
                )
        add(
            name,
            period,
            [keys[t] for t in sorted(keys)],
            loop=True,
            lag=LAG_RUN,
            stance="Drawn",
            flight="ground",
            speed=(front + back) / (stance_frac * period),
            events=[("step", 0.0, dict(foot="l")), ("step", period * 0.5, dict(foot="r"))],
        )

    build_gait("Run_Loop", 0.62, 0.37, 0.47, 0.34, 0.30, 0.18, 0.11, -0.068, 0.026, False)
    build_gait("Sprint_Loop", 0.48, 0.42, 0.52, 0.27, 0.44, 0.32, 0.18, -0.105, 0.032, True)
    RUN = next(c for c in clips if c.name == "Run_Loop")

    # 1.4 Run_Start: poised xianxia push-off joining Run_Loop at half-cycle seamlessly
    add(
        "Run_Start",
        0.30,
        [
            K(0.0, "inout", **SHEATHED),
            K(
                0.08,
                "coil",
                root=(0.0, 0.05),
                hips=(0.0, 0.06, -0.15),
                hrot=(-0.22, 0.24, 0.0),
                chest=(-0.04, 0.16, 0.0),
                fl=(-0.125, 0.175, 0.0, 0.08, 0.0),
                fr=(0.135, -0.18, 0.0, -0.36, 0.40),
                hr=(0.34, 0.12, -0.74, 0.82),
                sw=(0.50, 0.20, -0.78),
                hl=(-0.34, 0.48, -0.56, 0.66),
                grip=(0.12,),
            ),
            K(
                0.19,
                "linear",
                root=(0.0, 0.30),
                hips=(0.0, 0.33, -0.125),
                hrot=(0.08, 0.26, 0.0),
                chest=(-0.16, 0.16, 0.0),
                fl=(-0.125, 0.24, 0.0, 0.05, 0.44),
                fr=(0.085, 0.56, 0.16, -0.04, 0.26),
                hr=(0.42, -0.30, -0.78, 0.88),
                sw=(0.44, -0.68, -0.52),
                hl=(-0.26, -0.32, -0.74, 0.62),
                grip=(0.12,),
            ),
            K(0.30, "linear", **sample_clip("Run_Loop", RUN.dur * 0.5, 0.64)),
        ],
        lag=LAG_RUN,
        stance="Drawn",
        flight="ground",
        events=[("step", 0.19, dict(foot="r"))],
        cancel=0.0,
    )

    # 1.5 Run_Stop: graceful heel-plant braking with silk sleeve & off-hand counterbalance into Idle_Graceful
    add(
        "Run_Stop",
        0.40,
        [
            K(0.0, "linear", **sample_clip("Run_Loop", RUN.dur * 0.5, 0.0)),
            K(
                0.10,
                "out",
                root=(0.0, 0.32),
                hips=(0.0, 0.30, -0.145),
                hrot=(-0.14, 0.04, 0.0),
                chest=(0.04, 0.02, 0.0),
                fr=(0.125, 0.36, 0.0, -0.38, 0.28),
                fl=(-0.10, 0.28, 0.12, 0.04, 0.26),
                hr=(0.36, -0.16, -0.82, 0.86),
                sw=(0.48, -0.56, -0.52),
                hl=(-0.38, 0.36, -0.58, 0.74),
                grip=(0.10,),
            ),
            K(
                0.20,
                "out",
                root=(0.0, 0.50),
                hips=(0.0, 0.46, -0.16),
                hrot=(-0.30, -0.03, 0.0),
                chest=(-0.08, 0.0, 0.0),
                fl=(-0.125, 0.72, 0.0, 0.10, -0.14),
                fr=(0.138, 0.34, 0.0, -0.50, 0.26),
                hr=(0.16, 0.26, -0.66, 0.78),
                sw=(0.08, 0.45, -0.78),
                hl=(-0.48, 0.56, -0.22, 0.82),
                grip=(0.06,),
            ),
            K(
                0.29,
                "settle",
                root=(0.0, 0.58),
                hips=(0.0, 0.57, -0.09),
                hrot=(-0.34, 0.06, 0.0),
                chest=(-0.12, 0.06, 0.0),
                fl=(-0.125, 0.755, 0.0, 0.10, 0.0),
                fr=(0.138, 0.395, 0.0, -0.50, 0.0),
                hr=(-0.16, 0.42, -0.34, 0.68),
                sw=(-0.20, 0.72, -0.66),
                hl=(-0.38, 0.52, -0.06, 0.76),
            ),
            K(0.40, "inout", **pose_from(SHEATHED, y=0.58)),
        ],
        lag=LAG_RUN,
        stance="Sheathed",
        flight="ground",
        events=[("step", 0.20, dict(foot="l")), ("skid", 0.21)],
        cancel=0.0,
    )

    # 1.6 Turn_Pivot_180: crisp ball-of-foot pivot turn dropping into S-curve coil then driving out
    add(
        "Turn_Pivot_180",
        0.32,
        [
            K(0.0, "linear", **sample_clip("Run_Loop", 0.0, 0.0)),
            K(
                0.12,
                "out",
                root=(0.0, 0.24),
                hips=(0.0, 0.18, -0.22),
                hrot=(0.0, -0.16, 0.08),
                chest=(0.16, -0.04, 0.04),
                fl=(-0.04, 0.28, 0.0, 0.08, 0.0),
                fr=(0.13, 0.06, 0.18, -0.20, 0.60),
                hr=(0.50, -0.18, -0.74, 0.90),
                sw=(0.76, -0.32, -0.52),
                hl=(-0.56, 0.38, -0.20, 0.88),
                grip=(0.06,),
            ),
            K(
                0.20,
                "inout2",
                root=(0.0, 0.29),
                hips=(0.0, 0.29, -0.24),
                hrot=(0.0, 0.10, 0.0),
                chest=(-0.12, 0.10, -0.05),
                fl=(-0.04, 0.30, 0.0, 0.0, 0.28),
                fr=(0.11, 0.18, 0.10, -0.10, 0.36),
                hr=(0.52, -0.32, -0.66, 0.90),
                sw=(0.80, -0.44, -0.30),
                hl=(-0.48, 0.42, -0.42, 0.80),
                grip=(0.10,),
            ),
            K(0.32, "in", **sample_clip("Run_Loop", RUN.dur * 0.5, 0.30)),
        ],
        lag=LAG_RUN,
        stance="Drawn",
        flight="ground",
        events=[("skid", 0.05), ("step", 0.24, dict(foot="r"))],
        cancel=0.0,
    )

    # 1.7 Dodge_Ground: nimble wind-step ground evasion with sleek low glide and poised recovery
    add(
        "Dodge_Ground",
        0.36,
        [
            K(0.0, "inout", **DRAWN),
            K(
                0.05,
                "whip",
                root=(0.0, 0.46),
                hips=(0.0, 0.44, -0.22),
                hrot=(-0.46, 0.26, 0.08),
                chest=(-0.10, 0.22, 0.06),
                fl=(-0.11, 0.58, 0.08, 0.06, -0.15),
                fr=(0.13, -0.10, 0.0, -0.50, 0.65),
                hr=(0.52, -0.44, -0.66, 0.94),
                hl=(-0.46, 0.68, -0.22, 0.90),
                sw=(0.48, -0.78, -0.38),
                grip=(0.04,),
            ),
            K(
                0.15,
                "out",
                root=(0.0, 1.85),
                hips=(0.0, 1.82, -0.28),
                hrot=(-0.52, 0.34, 0.12),
                chest=(-0.14, 0.26, 0.08),
                fl=(-0.11, 2.15, 0.06, 0.04, -0.20),
                fr=(0.13, 1.38, 0.20, -0.46, 0.68),
                hr=(0.54, -0.60, -0.52, 0.96),
                hl=(-0.42, 0.78, -0.14, 0.94),
                sw=(0.40, -0.88, -0.22),
                grip=(0.04,),
            ),
            K(
                0.25,
                "settle",
                root=(0.0, 2.48),
                hips=(0.0, 2.45, -0.16),
                hrot=(-0.44, 0.14, 0.04),
                chest=(-0.14, 0.12, 0.03),
                fl=(-0.125, 2.74, 0.0, 0.08, 0.0),
                fr=(0.145, 2.26, 0.04, -0.58, 0.38),
                hr=(0.46, -0.16, -0.74, 0.90),
                hl=(-0.40, 0.62, -0.06, 0.84),
                sw=(0.46, -0.60, -0.64),
            ),
            K(0.36, "inout", **pose_from(DRAWN, y=2.60)),
        ],
        lag=LAG_STRIKE,
        stance="Drawn",
        flight="ground",
        events=[("wake", 0.03), ("land", 0.25)],
        cancel=0.23,
    )

    # 1.8 Dodge_Counter: nimble wind-pierce counter-thrust into 4 rapid Aero cross-slashes
    add(
        "Dodge_Counter",
        0.58,
        [
            K(0.0, "inout", **DRAWN),
            K(
                0.05,
                "coil",
                root=(0.0, 0.22),
                hips=(-0.03, 0.20, -0.14),
                hrot=(-0.62, 0.18, 0.04),
                chest=(-0.38, 0.14, 0.04),
                fl=(-0.14, 0.32, 0.04, 0.10, -0.10),
                fr=(0.16, -0.04, 0.0, -0.52, 0.45),
                hr=(-0.18, 0.46, -0.24, 0.78),
                hl=(-0.42, 0.60, -0.04, 0.82),
                sw=(-0.46, 0.64, -0.58),
                grip=(0.12,),
            ),
            K(
                0.11,
                "whip",
                root=(0.0, 0.86),
                hips=(0.04, 0.92, -0.12),
                hrot=(0.56, 0.14, -0.05),
                chest=(0.48, 0.10, -0.04),
                fl=(-0.16, 1.08, 0.0, 0.14, 0.0),
                fr=(0.18, 0.56, 0.05, -0.44, 0.32),
                hr=(0.78, 0.56, 0.18, 0.96),
                hl=(-0.56, 0.20, -0.14, 0.84),
                sw=(0.82, 0.46, 0.32),
                grip=(0.04,),
            ),
            K(
                0.195,
                "whip",
                root=(0.0, 1.12),
                hips=(-0.04, 1.18, -0.09),
                hrot=(-0.58, 0.08, 0.05),
                chest=(-0.48, 0.06, 0.04),
                fl=(-0.16, 1.32, 0.0, 0.08, 0.0),
                fr=(0.18, 0.88, 0.0, -0.54, 0.22),
                hr=(-0.40, 0.66, 0.50, 0.95),
                hl=(-0.52, -0.06, -0.12, 0.84),
                sw=(-0.74, 0.48, 0.46),
            ),
            K(
                0.285,
                "whip",
                root=(0.0, 1.36),
                hips=(0.05, 1.42, -0.11),
                hrot=(0.66, 0.14, -0.06),
                chest=(0.54, 0.10, -0.05),
                fl=(-0.17, 1.56, 0.0, 0.16, 0.0),
                fr=(0.20, 1.12, 0.0, -0.46, 0.24),
                hr=(0.84, 0.44, -0.08, 0.96),
                hl=(-0.58, 0.12, -0.16, 0.86),
                sw=(0.88, 0.30, -0.34),
            ),
            K(
                0.375,
                "whip",
                root=(0.0, 1.50),
                hips=(-0.03, 1.55, -0.08),
                hrot=(-0.52, 0.04, 0.04),
                chest=(-0.42, 0.02, 0.04),
                fl=(-0.15, 1.72, 0.0, 0.08, 0.0),
                fr=(0.17, 1.30, 0.0, -0.56, 0.0),
                hr=(-0.22, 0.72, 0.60, 0.96),
                hl=(-0.54, 0.26, 0.14, 0.86),
                sw=(-0.56, 0.56, 0.62),
            ),
            K(
                0.45,
                "hold",
                root=(0.0, 1.55),
                hips=(-0.02, 1.57, -0.07),
                hrot=(-0.48, 0.04, 0.03),
                chest=(-0.32, 0.03, 0.02),
                hr=(-0.10, 0.66, 0.50, 0.92),
                sw=(-0.42, 0.58, 0.56),
            ),
            K(0.58, "settle", **pose_from(DRAWN, y=1.55)),
        ],
        lag=LAG_STRIKE,
        stance="Drawn",
        flight="ground",
        events=[
            ("wake", 0.04),
            ("guqin", 0.09, dict(pitch=1.5)),
            ("hit", 0.110, dict(hitstopMs=48)),
            ("hit", 0.195, dict(hitstopMs=48)),
            ("hit", 0.285, dict(hitstopMs=50)),
            ("volley", 0.30, dict(count=4, spread=1.7)),
            ("hit", 0.375, dict(hitstopMs=62, heavy=True)),
        ],
        cancel=0.42,
    )

    # ===================================================================== 2. BASIC ATTACK — SWORD STRINGS TO STEEL
    # 2.1 Stringblade_1 (Sheathed Stance — Qin Heart): coiled iaijutsu / guqin-pluck draw-cut snap
    add(
        "Stringblade_1",
        0.46,
        [
            K(0.0, "inout", **SHEATHED),
            K(
                0.10,
                "coil",
                root=(0.0, 0.06),
                hips=(0.02, 0.03, -0.11),
                hrot=(-0.64, 0.14, 0.02),
                chest=(-0.38, 0.12, 0.03),
                fl=(-0.125, 0.175, 0.0, 0.10, 0.0),
                fr=(0.138, -0.185, 0.0, -0.50, 0.18),
                hr=(-0.26, 0.44, -0.32, 0.66),
                hl=(-0.36, 0.56, -0.06, 0.78),
                sw=(-0.48, 0.56, -0.66),
                grip=(0.24,),
            ),
            K(
                0.185,
                "whip",
                root=(0.0, 0.44),
                hips=(0.04, 0.50, -0.09),
                hrot=(0.50, 0.10, -0.05),
                chest=(0.46, 0.08, -0.04),
                fl=(-0.15, 0.68, 0.0, 0.14, 0.0),
                fr=(0.17, 0.18, 0.0, -0.42, 0.34),
                hr=(0.78, 0.56, 0.20, 0.95),
                hl=(-0.56, 0.16, -0.20, 0.84),
                sw=(0.82, 0.42, 0.36),
                grip=(0.04,),
            ),
            K(
                0.255,
                "hold",
                root=(0.0, 0.50),
                hips=(0.04, 0.53, -0.085),
                hrot=(0.48, 0.08, -0.04),
                chest=(0.42, 0.06, -0.03),
                fl=(-0.15, 0.70, 0.0, 0.14, 0.0),
                fr=(0.16, 0.24, 0.0, -0.46, 0.20),
                hr=(0.78, 0.44, 0.12, 0.94),
                hl=(-0.54, 0.18, -0.18, 0.84),
                sw=(0.78, 0.26, 0.22),
            ),
            K(
                0.33,
                "inout",
                root=(0.0, 0.52),
                hips=(0.02, 0.53, -0.065),
                hrot=(0.04, 0.05, -0.02),
                chest=(0.08, 0.05, -0.01),
                hr=(0.56, 0.28, -0.48, 0.90),
                hl=(-0.44, 0.46, -0.08, 0.82),
                sw=(0.60, -0.22, -0.58),
            ),
            K(0.46, "settle", **pose_from(DRAWN, y=0.52)),
        ],
        lag=LAG_STRIKE,
        stance="Sheathed",
        flight="ground",
        events=[
            ("guqin", 0.10, dict(pitch=1.0)),
            ("hit", 0.185, dict(hitstopMs=52)),
            ("step", 0.21, dict(foot="l")),
        ],
        cancel=0.30,
    )

    # 2.2 Stringblade_2 (Drawn Stance — Sword Cadence): flowing diagonal/crescent ascending blade sweep
    add(
        "Stringblade_2",
        0.50,
        [
            K(0.0, "inout", **DRAWN),
            K(
                0.115,
                "coil",
                root=(0.0, 0.10),
                hips=(0.04, 0.12, -0.11),
                hrot=(0.56, 0.12, -0.04),
                chest=(0.36, 0.10, -0.04),
                fl=(-0.14, 0.26, 0.04, 0.08, -0.10),
                fr=(0.145, -0.215, 0.0, -0.58, 0.18),
                hr=(0.66, 0.32, -0.62, 0.91),
                hl=(-0.26, 0.62, -0.02, 0.80),
                sw=(0.66, -0.28, -0.70),
                grip=(0.08,),
            ),
            K(
                0.220,
                "whip",
                root=(0.0, 0.48),
                hips=(-0.04, 0.56, -0.04),
                hrot=(-0.54, -0.02, 0.06),
                chest=(-0.48, -0.04, 0.05),
                fl=(-0.16, 0.72, 0.0, 0.04, 0.0),
                fr=(0.15, 0.38, 0.02, -0.22, 0.22),
                hr=(-0.38, 0.64, 0.66, 0.95),
                hl=(-0.60, -0.08, -0.14, 0.84),
                sw=(-0.64, 0.46, 0.62),
                grip=(0.04,),
            ),
            K(
                0.295,
                "hold",
                root=(0.0, 0.54),
                hips=(-0.04, 0.58, -0.04),
                hrot=(-0.58, -0.02, 0.05),
                chest=(-0.50, -0.03, 0.05),
                fl=(-0.16, 0.74, 0.0, 0.06, 0.0),
                fr=(0.15, 0.36, 0.0, -0.42, 0.0),
                hr=(-0.42, 0.58, 0.70, 0.94),
                sw=(-0.68, 0.38, 0.64),
            ),
            K(
                0.39,
                "inout",
                hr=(0.18, 0.54, -0.10, 0.86),
                sw=(0.48, 0.62, -0.42),
            ),
            K(0.50, "settle", **pose_from(DRAWN, y=0.56)),
        ],
        lag=LAG_STRIKE,
        stance="Drawn",
        flight="ground",
        events=[
            ("guqin", 0.12, dict(pitch=1.125)),
            ("hit", 0.220, dict(hitstopMs=54)),
            ("step", 0.24, dict(foot="l")),
        ],
        cancel=0.28,
    )

    # 2.3 Stringblade_3 (Drawn Stance — Sword Cadence): rapid multi-hit whirling 360-deg sword-dance arc
    add(
        "Stringblade_3",
        0.58,
        [
            K(0.0, "inout", **DRAWN),
            K(
                0.10,
                "coil",
                root=(0.0, 0.12),
                hips=(-0.04, 0.14, -0.12),
                hrot=(-0.82, 0.12, 0.05),
                chest=(-0.46, 0.10, 0.04),
                fl=(-0.125, 0.20, 0.0, 0.08, 0.0),
                fr=(0.16, -0.16, 0.05, -0.45, 0.28),
                hr=(-0.46, 0.54, 0.20, 0.88),
                hl=(-0.54, 0.30, -0.02, 0.80),
                sw=(-0.78, 0.45, 0.42),
                grip=(0.06,),
            ),
            K(
                0.185,
                "in",
                root=(0.0, 0.42),
                hips=(0.04, 0.46, -0.08),
                hrot=(0.82, 0.10, -0.06),
                chest=(0.56, 0.08, -0.05),
                fl=(-0.16, 0.58, 0.08, 0.60, 0.15),
                fr=(0.18, 0.28, 0.04, 0.15, 0.20),
                hr=(0.86, 0.42, 0.10, 0.96),
                hl=(-0.58, -0.08, -0.10, 0.86),
                sw=(0.88, -0.18, 0.42),
            ),
            K(
                0.265,
                "linear",
                root=(0.0, 0.58),
                hips=(0.0, 0.60, -0.06),
                hrot=(math.pi, 0.08, 0.0),
                chest=(0.40, 0.06, -0.03),
                fl=(0.12, 0.52, 0.12, math.pi, 0.22),
                fr=(-0.14, 0.68, 0.10, math.pi - 0.30, 0.20),
                hr=(0.74, 0.52, 0.34, 0.95),
                hl=(-0.54, 0.28, 0.12, 0.84),
                sw=(0.68, 0.62, 0.38),
            ),
            K(
                0.310,
                "linear",
                root=(0.0, 0.66),
                hips=(0.02, 0.68, -0.08),
                hrot=(math.pi + 1.85, 0.10, -0.03),
                chest=(0.44, 0.08, -0.04),
                fl=(-0.08, 0.78, 0.06, math.pi + 1.85, 0.10),
                fr=(0.10, 0.56, 0.05, math.pi + 1.35, 0.10),
                hr=(0.82, 0.46, 0.14, 0.95),
                hl=(-0.56, 0.06, -0.04, 0.85),
                sw=(0.84, 0.18, 0.46),
            ),
            K(
                0.350,
                "out",
                root=(0.0, 0.71),
                hips=(0.04, 0.75, -0.10),
                hrot=(TAU + 0.58, 0.12, -0.06),
                chest=(0.48, 0.08, -0.05),
                fl=(-0.16, 0.92, 0.0, TAU + 0.16, 0.0),
                fr=(0.20, 0.50, 0.0, TAU - 0.48, 0.0),
                hr=(0.88, 0.36, -0.06, 0.96),
                hl=(-0.58, -0.12, -0.16, 0.86),
                sw=(0.90, -0.26, 0.34),
            ),
            K(
                0.415,
                "hold",
                root=(0.0, 0.74),
                hips=(0.03, 0.76, -0.09),
                hrot=(TAU + 0.62, 0.10, -0.05),
                chest=(0.46, 0.07, -0.04),
                hr=(0.86, 0.28, -0.12, 0.94),
                sw=(0.86, -0.36, 0.26),
            ),
            K(0.58, "settle", **pose_from(DRAWN, y=0.74, turns=1.0)),
        ],
        lag=LAG_STRIKE,
        stance="Drawn",
        flight="ground",
        events=[
            ("guqin", 0.12, dict(pitch=1.5)),
            ("hit", 0.185, dict(hitstopMs=48)),
            ("volley", 0.26, dict(count=2, spread=1.5)),
            ("hit", 0.340, dict(hitstopMs=54)),
            ("step", 0.36, dict(foot="l")),
        ],
        cancel=0.38,
    )

    # 2.4 Stringblade_4 (Sheathed Stance — Qin Heart): elevated flourish -> resonant sheathe snap-cut
    add(
        "Stringblade_4",
        0.66,
        [
            K(0.0, "inout", **DRAWN),
            K(
                0.15,
                "coil",
                root=(0.0, 0.14),
                hips=(0.0, 0.16, -0.04),
                hrot=(0.64, 0.04, -0.03),
                chest=(0.46, 0.05, -0.03),
                fl=(-0.125, 0.20, 0.0, 0.08, 0.0),
                fr=(0.16, -0.06, 0.04, -0.42, 0.24),
                hr=(0.38, 0.54, 0.68, 0.92),
                hl=(-0.28, 0.66, 0.26, 0.82),
                sw=(0.18, 0.68, 0.70),
                grip=(0.24,),
            ),
            K(
                0.305,
                "whip",
                root=(0.0, 0.58),
                hips=(-0.02, 0.65, -0.12),
                hrot=(-0.74, 0.12, 0.05),
                chest=(-0.52, 0.10, 0.04),
                fl=(-0.16, 0.84, 0.0, 0.14, 0.0),
                fr=(0.19, 0.38, 0.0, -0.50, 0.0),
                hr=(-0.24, 0.50, -0.32, 0.76),
                hl=(-0.44, 0.50, -0.10, 0.78),
                sw=(-0.72, 0.56, -0.42),
                grip=(0.46,),
            ),
            K(
                0.40,
                "hold",
                root=(0.0, 0.64),
                hips=(-0.01, 0.66, -0.10),
                hrot=(-0.68, 0.10, 0.04),
                chest=(-0.44, 0.08, 0.03),
                hr=(-0.22, 0.48, -0.34, 0.72),
                hl=(-0.42, 0.52, -0.08, 0.76),
                sw=(-0.56, 0.64, -0.52),
                grip=(0.30,),
            ),
            K(0.66, "settle", **pose_from(SHEATHED, y=0.64)),
        ],
        lag=LAG_STRIKE,
        stance="Sheathed",
        flight="ground",
        events=[
            ("guqin", 0.16, dict(pitch=1.6875)),
            ("hit", 0.305, dict(hitstopMs=66, heavy=True)),
            ("volley", 0.31, dict(count=2, spread=1.55)),
            ("sheathe", 0.44),
        ],
        cancel=0.42,
    )

    # 2.5 MidAir_1 (Drawn Stance, maintains Sword Flight): graceful airborne crescent slash/twirl
    add(
        "MidAir_1",
        0.44,
        [
            K(0.0, "inout", **FLIGHT_STANCE),
            K(
                0.095,
                "coil",
                root=(0.0, 0.06),
                hips=(0.0, 0.06, -0.05),
                hrot=(-0.80, 0.08, 0.06),
                chest=(-0.44, 0.08, 0.05),
                fl=(-0.085, 0.28, 0.030, 0.34, -0.05),
                fr=(0.088, -0.15, 0.030, -0.92, 0.05),
                hr=(-0.38, 0.56, 0.24, 0.88),
                hl=(-0.56, 0.46, 0.20, 0.84),
                sw=(-0.72, 0.54, 0.42),
            ),
            K(
                0.175,
                "whip",
                root=(0.0, 0.34),
                hips=(0.02, 0.36, -0.04),
                hrot=(0.64, 0.12, -0.07),
                chest=(0.48, 0.08, -0.06),
                fl=(-0.09, 0.54, 0.032, 0.30, -0.05),
                fr=(0.09, 0.16, 0.030, -0.88, 0.05),
                hr=(0.86, 0.46, 0.16, 0.96),
                hl=(-0.60, 0.20, 0.18, 0.86),
                sw=(0.86, 0.32, 0.38),
            ),
            K(
                0.245,
                "hold",
                root=(0.0, 0.40),
                hips=(0.02, 0.42, -0.04),
                hrot=(0.66, 0.10, -0.06),
                chest=(0.48, 0.06, -0.05),
                fl=(-0.085, 0.62, 0.026, 0.34, -0.05),
                fr=(0.088, 0.20, 0.026, -0.92, 0.04),
                hr=(0.84, 0.40, 0.20, 0.94),
                sw=(0.84, 0.24, 0.44),
            ),
            K(0.44, "settle", **pose_from(FLIGHT_STANCE, y=0.42)),
        ],
        lag=LAG_STRIKE,
        stance="Drawn",
        flight="maintain",
        events=[
            ("guqin", 0.10, dict(pitch=1.5)),
            ("hit", 0.175, dict(hitstopMs=50)),
            ("volley", 0.18, dict(count=2, spread=1.7)),
        ],
        cancel=0.25,
    )

    # 2.6 MidAir_2 (Drawn Stance, maintains Sword Flight): flowing reverse rising airborne spiral slash
    add(
        "MidAir_2",
        0.46,
        [
            K(0.0, "inout", **FLIGHT_STANCE),
            K(
                0.10,
                "coil",
                root=(0.0, 0.08),
                hips=(0.02, 0.08, -0.06),
                hrot=(0.68, 0.10, -0.06),
                chest=(0.42, 0.08, -0.05),
                fl=(-0.085, 0.30, 0.028, 0.34, -0.05),
                fr=(0.088, -0.13, 0.028, -0.92, 0.04),
                hr=(0.72, 0.30, -0.46, 0.92),
                hl=(-0.48, 0.56, 0.08, 0.84),
                sw=(0.72, -0.22, -0.66),
            ),
            K(
                0.195,
                "whip",
                root=(0.0, 0.36),
                hips=(-0.02, 0.38, -0.03),
                hrot=(-0.66, -0.04, 0.08),
                chest=(-0.52, -0.06, 0.07),
                fl=(-0.09, 0.58, 0.040, 0.36, -0.06),
                fr=(0.09, 0.16, 0.040, -0.92, 0.05),
                hr=(-0.42, 0.62, 0.68, 0.96),
                hl=(-0.58, -0.14, 0.04, 0.86),
                sw=(-0.68, 0.42, 0.60),
            ),
            K(
                0.265,
                "hold",
                root=(0.0, 0.42),
                hips=(-0.02, 0.44, -0.03),
                hrot=(-0.68, -0.04, 0.07),
                chest=(-0.50, -0.05, 0.06),
                fl=(-0.085, 0.64, 0.032, 0.34, -0.05),
                fr=(0.088, 0.22, 0.032, -0.92, 0.04),
                hr=(-0.44, 0.56, 0.72, 0.94),
                sw=(-0.70, 0.34, 0.62),
            ),
            K(
                0.36,
                "inout",
                hr=(0.24, 0.50, -0.08, 0.88),
                sw=(0.56, 0.58, -0.34),
            ),
            K(0.46, "settle", **pose_from(FLIGHT_STANCE, y=0.44)),
        ],
        lag=LAG_STRIKE,
        stance="Drawn",
        flight="maintain",
        events=[
            ("guqin", 0.11, dict(pitch=1.6875)),
            ("hit", 0.195, dict(hitstopMs=52)),
            ("volley", 0.20, dict(count=2, spread=1.7)),
        ],
        cancel=0.26,
    )

    # 2.7 MidAir_3 (Drawn Stance, exits Sword Flight): descending aerial cleave landing cleanly at Y = 0
    add(
        "MidAir_3",
        0.56,
        [
            K(0.0, "inout", **FLIGHT_STANCE),
            K(
                0.14,
                "coil",
                root=(0.0, 0.10),
                hips=(0.0, 0.10, 0.08),
                hrot=(-0.18, -0.16, 0.0),
                chest=(-0.12, -0.15, 0.0),
                fl=(-0.12, 0.20, 0.20, 0.02, 0.24),
                fr=(0.12, -0.04, 0.16, -0.24, 0.30),
                hr=(0.24, 0.36, 0.88, 0.93),
                hl=(-0.28, 0.52, 0.72, 0.86),
                sw=(0.10, -0.48, 0.86),
            ),
            K(
                0.295,
                "whip",
                root=(0.0, 0.50),
                hips=(0.0, 0.60, -0.21),
                hrot=(0.28, 0.30, 0.0),
                chest=(0.22, 0.24, 0.0),
                fl=(-0.17, 0.78, 0.0, 0.10, 0.0),
                fr=(0.19, 0.32, 0.0, -0.42, 0.0),
                hr=(0.22, 0.78, -0.56, 0.96),
                hl=(-0.52, -0.10, -0.22, 0.84),
                sw=(0.12, 0.68, -0.72),
            ),
            K(
                0.365,
                "hold",
                root=(0.0, 0.56),
                hips=(0.0, 0.585, -0.145),
                hrot=(0.14, 0.18, 0.0),
                chest=(0.10, 0.14, 0.0),
                hr=(0.28, 0.68, -0.58, 0.93),
                sw=(0.24, 0.56, -0.76),
            ),
            K(
                0.435,
                "out",
                root=(0.0, 0.575),
                hips=(0.0, 0.582, -0.072),
                hrot=(-0.22, 0.07, 0.0),
                chest=(-0.06, 0.07, 0.0),
                hr=(0.44, 0.36, -0.68, 0.90),
                hl=(-0.42, 0.44, -0.10, 0.82),
                sw=(0.56, -0.12, -0.76),
            ),
            K(0.56, "settle", **pose_from(DRAWN, y=0.58)),
        ],
        lag=LAG_STRIKE,
        stance="Drawn",
        flight="exit",
        events=[
            ("guqin", 0.14, dict(pitch=1.125)),
            ("hit", 0.295, dict(hitstopMs=72, heavy=True)),
            ("land", 0.295),
            ("rune", 0.30, dict(radius=4.6, life=1.35)),
        ],
        cancel=0.42,
    )

    # 2.8 Plunge (Drawn Stance, exits Sword Flight): vertical meteor blade dive landing cleanly at Y = 0
    add(
        "Plunge",
        0.58,
        [
            K(0.0, "inout", **FLIGHT_STANCE),
            K(
                0.14,
                "coil",
                root=(0.0, 0.06),
                hips=(0.0, 0.06, 0.09),
                hrot=(0.0, 0.12, 0.0),
                chest=(0.0, 0.16, 0.0),
                fl=(-0.12, 0.18, 0.22, 0.0, 0.28),
                fr=(0.12, -0.10, 0.18, -0.18, 0.34),
                hr=(0.14, 0.62, -0.70, 0.94),
                hl=(-0.22, 0.60, -0.42, 0.85),
                sw=(0.0, 0.25, -0.96),
            ),
            K(
                0.310,
                "whip",
                root=(0.0, 0.38),
                hips=(0.0, 0.44, -0.24),
                hrot=(0.18, 0.34, 0.0),
                chest=(0.14, 0.26, 0.0),
                fl=(-0.19, 0.66, 0.0, 0.10, 0.0),
                fr=(0.19, 0.16, 0.0, -0.38, 0.0),
                hr=(0.18, 0.70, -0.68, 0.96),
                hl=(-0.54, -0.14, -0.18, 0.86),
                sw=(0.05, 0.32, -0.94),
            ),
            K(
                0.38,
                "hold",
                root=(0.0, 0.41),
                hips=(0.0, 0.43, -0.155),
                hrot=(0.08, 0.20, 0.0),
                chest=(0.04, 0.15, 0.0),
                hr=(0.26, 0.60, -0.68, 0.93),
                sw=(0.20, 0.18, -0.92),
            ),
            K(
                0.45,
                "out",
                root=(0.0, 0.42),
                hips=(0.0, 0.428, -0.074),
                hrot=(-0.24, 0.08, 0.0),
                chest=(-0.08, 0.07, 0.0),
                hr=(0.42, 0.30, -0.72, 0.90),
                hl=(-0.42, 0.48, -0.08, 0.82),
                sw=(0.48, -0.34, -0.78),
            ),
            K(0.58, "settle", **pose_from(DRAWN, y=0.42)),
        ],
        lag=LAG_STRIKE,
        stance="Drawn",
        flight="exit",
        events=[
            ("guqin", 0.14, dict(pitch=1.0)),
            ("hit", 0.310, dict(hitstopMs=78, heavy=True)),
            ("land", 0.310),
            ("rune", 0.315, dict(radius=4.8, life=1.40)),
        ],
        cancel=0.44,
    )

    # ===================================================================== 3. RESONANCE SKILL — SEVERING NOTE
    # 3.1 Severing_Note_Judgement (Sheathed Stance — +45 Qin Heart): poised string-severing dash strike
    add(
        "Severing_Note_Judgement",
        0.66,
        [
            K(0.0, "inout", **SHEATHED),
            K(
                0.115,
                "coil",
                root=(0.0, 0.05),
                hips=(0.0, 0.0, -0.15),
                hrot=(-0.74, 0.22, 0.0),
                chest=(-0.44, 0.18, 0.0),
                fl=(-0.125, 0.175, 0.0, 0.10, 0.0),
                fr=(0.138, -0.185, 0.0, -0.50, 0.24),
                hr=(-0.30, 0.44, -0.34, 0.66),
                hl=(-0.36, 0.58, -0.12, 0.78),
                sw=(-0.45, 0.60, -0.64),
                grip=(0.44,),
            ),
            K(
                0.225,
                "whip",
                root=(0.0, 1.55),
                hips=(0.05, 1.70, -0.12),
                hrot=(0.74, 0.16, -0.06),
                chest=(0.60, 0.12, -0.05),
                fl=(-0.19, 1.88, 0.0, 0.18, 0.0),
                fr=(0.21, 1.36, 0.0, -0.44, 0.0),
                hr=(0.88, 0.54, 0.18, 0.98),
                hl=(-0.58, 0.20, -0.08, 0.86),
                sw=(0.90, 0.34, 0.26),
                grip=(0.04,),
            ),
            K(
                0.34,
                "hold",
                root=(0.0, 1.72),
                hips=(0.04, 1.78, -0.10),
                hrot=(0.72, 0.12, -0.05),
                chest=(0.56, 0.10, -0.04),
                hr=(0.86, 0.46, 0.24, 0.95),
                hl=(-0.56, 0.16, -0.12, 0.84),
                sw=(0.88, 0.26, 0.34),
            ),
            K(0.47, "inout", **pose_from(SHEATHED, y=1.75, hips=(0.0, 1.78, -0.06), grip=(0.34,))),
            K(0.66, "settle", **pose_from(SHEATHED, y=1.75)),
        ],
        lag=LAG_STRIKE,
        stance="Sheathed",
        flight="ground",
        events=[
            ("guqin", 0.09, dict(pitch=1.0)),
            ("wake", 0.13),
            ("rune", 0.16, dict(radius=5.2, life=1.65)),
            ("hit", 0.225, dict(hitstopMs=74, heavy=True)),
            ("volley", 0.23, dict(count=4, spread=1.8)),
            ("sheathe", 0.46),
        ],
        cancel=0.42,
    )

    # 3.2 Severing_Note_Ascendant (Drawn Stance -> enters Sword Flight): rising skyward slash into Sword Flight
    add(
        "Severing_Note_Ascendant",
        0.54,
        [
            K(0.0, "inout", **DRAWN),
            K(
                0.10,
                "coil",
                root=(0.0, 0.12),
                hips=(0.02, 0.14, -0.14),
                hrot=(0.48, 0.18, 0.0),
                chest=(0.30, 0.15, 0.0),
                fl=(-0.125, 0.20, 0.0, 0.08, 0.0),
                fr=(0.145, -0.215, 0.0, -0.58, 0.18),
                hr=(0.56, 0.44, -0.70, 0.92),
                hl=(-0.34, 0.62, -0.06, 0.80),
                sw=(0.56, 0.20, -0.80),
            ),
            K(
                0.165,
                "whip",
                root=(0.0, 0.48),
                hips=(0.0, 0.54, 0.0),
                hrot=(-0.18, -0.04, 0.04),
                chest=(-0.22, -0.08, 0.04),
                fl=(-0.10, 0.66, 0.08, 0.20, 0.12),
                fr=(0.12, 0.26, 0.06, -0.68, 0.16),
                hr=(0.18, 0.72, 0.44, 0.96),
                hl=(-0.52, 0.42, 0.18, 0.86),
                sw=(0.12, 0.64, 0.76),
            ),
            K(
                0.285,
                "whip",
                root=(0.0, 0.80),
                hips=(-0.02, 0.84, 0.04),
                hrot=(-0.54, -0.10, 0.06),
                chest=(-0.44, -0.12, 0.05),
                fl=(-0.09, 1.02, 0.12, 0.26, 0.12),
                fr=(0.11, 0.62, 0.10, -0.80, 0.14),
                hr=(-0.18, 0.56, 0.84, 0.96),
                hl=(-0.58, 0.34, 0.30, 0.86),
                sw=(-0.40, 0.42, 0.82),
            ),
            K(0.54, "settle", **pose_from(FLIGHT_STANCE, y=0.85)),
        ],
        lag=LAG_STRIKE,
        stance="Drawn",
        flight="enter",
        events=[
            ("launch", 0.12),
            ("rune", 0.13, dict(radius=4.8, life=1.55)),
            ("hit", 0.165, dict(hitstopMs=52)),
            ("volley", 0.20, dict(count=4, spread=1.9)),
            ("hit", 0.285, dict(hitstopMs=64, heavy=True)),
        ],
        cancel=0.34,
    )

    # ===================================================================== 4. FORTE & EPHEMERAL TRANSCENDENCE
    # 4.1 Heavy_Stringblade: coiled dual-gauge gather -> 5-hit Aero surge into Ephemeral Transcendence + Flight
    add(
        "Heavy_Stringblade",
        0.96,
        [
            K(0.0, "inout", **SHEATHED),
            K(
                0.13,
                "coil",
                root=(0.0, 0.06),
                hips=(0.0, 0.03, -0.13),
                hrot=(-0.52, 0.16, 0.0),
                chest=(-0.34, 0.12, 0.0),
                fl=(-0.125, 0.175, 0.0, 0.10, 0.0),
                fr=(0.138, -0.185, 0.0, -0.50, 0.18),
                hr=(-0.06, 0.64, 0.16, 0.78),
                hl=(-0.24, 0.66, 0.20, 0.82),
                sw=(-0.46, 0.60, 0.66),
                grip=(0.36,),
            ),
            K(
                0.200,
                "whip",
                root=(0.0, 0.32),
                hips=(0.04, 0.38, -0.06),
                hrot=(0.64, 0.08, -0.05),
                chest=(0.50, 0.06, -0.04),
                fl=(-0.12, 0.54, 0.05, 0.24, 0.05),
                fr=(0.12, 0.14, 0.04, -0.68, 0.12),
                hr=(0.84, 0.50, 0.28, 0.96),
                hl=(-0.58, 0.28, 0.20, 0.86),
                sw=(0.86, 0.34, 0.36),
                grip=(0.05,),
            ),
            K(
                0.335,
                "whip",
                root=(0.0, 0.52),
                hips=(-0.04, 0.56, -0.04),
                hrot=(-0.64, -0.02, 0.06),
                chest=(-0.48, -0.04, 0.05),
                fl=(-0.10, 0.74, 0.04, 0.28, -0.02),
                fr=(0.10, 0.34, 0.04, -0.80, 0.06),
                hr=(-0.36, 0.62, 0.64, 0.96),
                hl=(-0.56, 0.02, 0.12, 0.86),
                sw=(-0.66, 0.44, 0.60),
            ),
            K(
                0.470,
                "whip",
                root=(0.0, 0.70),
                hips=(0.04, 0.74, -0.02),
                hrot=(0.70, 0.06, -0.06),
                chest=(0.54, 0.04, -0.05),
                fl=(-0.09, 0.92, 0.045, 0.30, -0.04),
                fr=(0.10, 0.52, 0.045, -0.84, 0.05),
                hr=(0.86, 0.40, 0.02, 0.96),
                hl=(-0.58, 0.26, 0.22, 0.86),
                sw=(0.88, -0.14, 0.44),
            ),
            K(
                0.605,
                "whip",
                root=(0.0, 0.84),
                hips=(-0.03, 0.88, 0.01),
                hrot=(-0.66, -0.06, 0.06),
                chest=(-0.50, -0.06, 0.05),
                fl=(-0.09, 1.06, 0.055, 0.30, -0.04),
                fr=(0.10, 0.66, 0.055, -0.88, 0.05),
                hr=(-0.32, 0.58, 0.76, 0.96),
                hl=(-0.56, 0.46, 0.18, 0.86),
                sw=(-0.56, 0.44, 0.70),
            ),
            K(
                0.740,
                "whip",
                root=(0.0, 0.92),
                hips=(0.03, 0.94, -0.01),
                hrot=(0.56, 0.04, -0.05),
                chest=(0.44, 0.04, -0.04),
                fl=(-0.09, 1.14, 0.04, 0.32, -0.04),
                fr=(0.09, 0.72, 0.04, -0.90, 0.04),
                hr=(0.76, 0.56, 0.36, 0.96),
                hl=(-0.60, 0.42, 0.22, 0.86),
                sw=(0.78, 0.46, 0.42),
            ),
            K(0.96, "settle", **pose_from(FLIGHT_STANCE, y=0.95)),
        ],
        lag=LAG_STRIKE,
        stance="Transcendence",
        flight="enter",
        events=[
            ("guqin", 0.08, dict(pitch=1.0, chord=True)),
            ("vortex", 0.10, dict(radius=2.1)),
            ("rune", 0.12, dict(radius=7.2, life=2.0)),
            ("launch", 0.14),
            ("volley", 0.16, dict(count=6, spread=2.4)),
            ("hit", 0.200, dict(hitstopMs=50)),
            ("hit", 0.335, dict(hitstopMs=50)),
            ("hit", 0.470, dict(hitstopMs=52)),
            ("hit", 0.605, dict(hitstopMs=54)),
            ("hit", 0.740, dict(hitstopMs=68, heavy=True)),
        ],
        cancel=0.76,
    )

    # 4.2 Ephemeral_1 .. Ephemeral_4: blistering rapid celestial sword-string combo (ground & aerial capable)
    ephemeral_specs = [
        ("Ephemeral_1", 0.38, 0.145, 0.48, (-0.74, 0.66), (0.86, 0.48, 0.24), (0.88, 0.32, 0.34), False),
        ("Ephemeral_2", 0.38, 0.155, 0.48, (0.72, -0.68), (-0.40, 0.64, 0.64), (-0.72, 0.40, 0.56), False),
        ("Ephemeral_3", 0.40, 0.170, 0.56, (-0.82, 0.76), (0.88, 0.38, -0.04), (0.90, -0.22, 0.36), False),
        ("Ephemeral_4", 0.44, 0.195, 0.58, (0.62, -0.72), (0.28, 0.76, 0.54), (0.34, 0.78, 0.52), True),
    ]
    for name, dur, hit_t, dist, (y0, y1), hr_hit, sw_hit, is_heavy in ephemeral_specs:
        add(
            name,
            dur,
            [
                K(0.0, "inout", **FLIGHT_STANCE),
                K(
                    hit_t * 0.56,
                    "coil",
                    root=(0.0, dist * 0.18),
                    hips=(0.0, dist * 0.18, -0.05),
                    hrot=(y0, 0.10, 0.05),
                    chest=(y0 * 0.54, 0.08, 0.04),
                    fl=(-0.085, dist * 0.18 + 0.22, 0.028, 0.34, -0.05),
                    fr=(0.088, dist * 0.18 - 0.21, 0.028, -0.92, 0.04),
                    hr=(-hr_hit[0] * 0.42, 0.52, -hr_hit[2] * 0.26, 0.86),
                    hl=(-0.50, 0.54, 0.18, 0.84),
                    sw=(-sw_hit[0] * 0.7, 0.50, -sw_hit[2] * 0.5),
                ),
                K(
                    hit_t,
                    "whip",
                    root=(0.0, dist * 0.84),
                    hips=(0.02 if y1 > 0 else -0.02, dist * 0.88, -0.04),
                    hrot=(y1, 0.12, -0.06),
                    chest=(y1 * 0.60, 0.08, -0.05),
                    fl=(-0.085, dist * 0.86 + 0.22, 0.032, 0.34, -0.05),
                    fr=(0.088, dist * 0.86 - 0.21, 0.030, -0.92, 0.05),
                    hr=(hr_hit[0], hr_hit[1], hr_hit[2], 0.96),
                    hl=(-0.58, 0.34, 0.20, 0.86),
                    sw=sw_hit,
                ),
                K(
                    hit_t + 0.065,
                    "hold",
                    root=(0.0, dist * 0.96),
                    hips=(0.02 if y1 > 0 else -0.02, dist * 0.97, -0.04),
                    hrot=(y1 * 1.04, 0.10, -0.05),
                    chest=(y1 * 0.58, 0.06, -0.04),
                    fl=(-0.085, dist * 0.96 + 0.22, 0.028, 0.34, -0.05),
                    fr=(0.088, dist * 0.96 - 0.21, 0.028, -0.92, 0.04),
                    hr=(hr_hit[0] * 0.96, hr_hit[1] * 0.94, hr_hit[2] + 0.04, 0.94),
                    sw=sw_hit,
                ),
                K(
                    hit_t + 0.065 + (dur - (hit_t + 0.065)) * 0.48,
                    "inout",
                    hr=(0.36, 0.48, -0.12, 0.90),
                    sw=(0.64, 0.44, -0.44),
                ),
                K(dur, "settle", **pose_from(FLIGHT_STANCE, y=dist)),
            ],
            lag=LAG_STRIKE,
            stance="Transcendence",
            flight="maintain",
            events=[
                ("guqin", hit_t * 0.5, dict(pitch=1.5)),
                ("hit", hit_t, dict(hitstopMs=64 if is_heavy else 52, heavy=is_heavy)),
                ("volley", hit_t + 0.01, dict(count=3, spread=2.0)),
            ],
            cancel=dur * 0.58,
        )

    # 4.3 Ephemeral_Dodge_Counter: ultra-agile mid-air celestial blink-evasion into 4-hit string flurry
    add(
        "Ephemeral_Dodge_Counter",
        0.52,
        [
            K(0.0, "inout", **FLIGHT_STANCE),
            K(
                0.055,
                "coil",
                root=(0.0, 0.28),
                hips=(-0.04, 0.26, -0.06),
                hrot=(-0.78, 0.16, 0.10),
                chest=(-0.44, 0.14, 0.08),
                fl=(-0.085, 0.48, 0.032, 0.34, -0.05),
                fr=(0.088, 0.06, 0.032, -0.92, 0.05),
                hr=(-0.34, 0.56, 0.22, 0.86),
                hl=(-0.52, 0.56, 0.20, 0.86),
                sw=(-0.68, 0.54, 0.46),
            ),
            K(
                0.105,
                "whip",
                root=(0.0, 0.72),
                hips=(0.04, 0.76, -0.04),
                hrot=(0.72, 0.12, -0.08),
                chest=(0.54, 0.08, -0.06),
                fl=(-0.09, 0.96, 0.04, 0.34, -0.05),
                fr=(0.09, 0.55, 0.04, -0.92, 0.05),
                hr=(0.86, 0.48, 0.22, 0.96),
                hl=(-0.60, 0.26, 0.18, 0.88),
                sw=(0.88, 0.34, 0.34),
            ),
            K(
                0.180,
                "whip",
                root=(0.0, 0.98),
                hips=(-0.04, 1.02, -0.03),
                hrot=(-0.72, -0.02, 0.08),
                chest=(-0.54, -0.04, 0.06),
                fl=(-0.09, 1.22, 0.04, 0.34, -0.05),
                fr=(0.09, 0.81, 0.04, -0.92, 0.05),
                hr=(-0.42, 0.64, 0.62, 0.96),
                hl=(-0.58, -0.08, 0.08, 0.86),
                sw=(-0.74, 0.44, 0.52),
            ),
            K(
                0.255,
                "whip",
                root=(0.0, 1.18),
                hips=(0.04, 1.22, -0.03),
                hrot=(0.76, 0.10, -0.08),
                chest=(0.56, 0.08, -0.06),
                fl=(-0.09, 1.42, 0.04, 0.34, -0.05),
                fr=(0.09, 1.01, 0.04, -0.92, 0.05),
                hr=(0.88, 0.36, -0.08, 0.96),
                hl=(-0.60, 0.24, 0.20, 0.86),
                sw=(0.90, -0.22, 0.38),
            ),
            K(
                0.335,
                "whip",
                root=(0.0, 1.32),
                hips=(-0.02, 1.34, -0.02),
                hrot=(-0.60, -0.06, 0.06),
                chest=(-0.48, -0.06, 0.05),
                fl=(-0.09, 1.54, 0.04, 0.34, -0.05),
                fr=(0.09, 1.13, 0.04, -0.92, 0.05),
                hr=(-0.22, 0.72, 0.72, 0.98),
                hl=(-0.58, 0.44, 0.24, 0.88),
                sw=(-0.48, 0.52, 0.72),
            ),
            K(
                0.425,
                "inout",
                hr=(0.30, 0.48, -0.10, 0.90),
                sw=(0.62, 0.46, -0.44),
            ),
            K(0.52, "settle", **pose_from(FLIGHT_STANCE, y=1.35)),
        ],
        lag=LAG_STRIKE,
        stance="Transcendence",
        flight="maintain",
        events=[
            ("wake", 0.04),
            ("guqin", 0.08, dict(pitch=1.875)),
            ("hit", 0.105, dict(hitstopMs=48)),
            ("hit", 0.180, dict(hitstopMs=48)),
            ("hit", 0.255, dict(hitstopMs=50)),
            ("volley", 0.26, dict(count=4, spread=2.1)),
            ("hit", 0.335, dict(hitstopMs=62, heavy=True)),
        ],
        cancel=0.37,
    )

    # 4.4 Heavens_Reckoning: dramatic apex poise -> commanding descending sword-string finisher -> re-hover
    add(
        "Heavens_Reckoning",
        0.82,
        [
            K(0.0, "inout", **FLIGHT_STANCE),
            K(
                0.23,
                "coil",
                root=(0.0, 0.14),
                hips=(0.0, 0.12, 0.06),
                hrot=(-0.24, -0.20, 0.0),
                chest=(-0.18, -0.18, 0.0),
                fl=(-0.10, 0.32, 0.12, 0.22, 0.10),
                fr=(0.10, -0.06, 0.11, -0.78, 0.14),
                hr=(0.24, 0.42, 0.94, 0.96),
                hl=(-0.34, 0.64, 0.74, 0.88),
                sw=(0.14, -0.45, 0.88),
                grip=(0.28,),
            ),
            K(
                0.33,
                "coil",
                root=(0.0, 0.22),
                hips=(0.0, 0.20, 0.07),
                hrot=(-0.30, -0.22, 0.02),
                chest=(-0.22, -0.20, 0.02),
                fl=(-0.10, 0.40, 0.14, 0.24, 0.10),
                fr=(0.10, 0.02, 0.13, -0.80, 0.14),
                hr=(0.28, 0.38, 0.96, 0.97),
                hl=(-0.38, 0.60, 0.78, 0.90),
                sw=(0.12, -0.52, 0.85),
                grip=(0.12,),
            ),
            K(
                0.455,
                "whip",
                root=(0.0, 0.64),
                hips=(0.04, 0.72, -0.15),
                hrot=(0.48, 0.28, -0.06),
                chest=(0.38, 0.22, -0.05),
                fl=(-0.11, 0.88, 0.032, 0.28, -0.04),
                fr=(0.11, 0.46, 0.030, -0.88, 0.05),
                hr=(0.42, 0.78, -0.56, 0.98),
                hl=(-0.62, -0.08, -0.18, 0.88),
                sw=(0.32, 0.68, -0.66),
                grip=(0.04,),
            ),
            K(
                0.56,
                "hold",
                root=(0.0, 0.70),
                hips=(0.03, 0.74, -0.10),
                hrot=(0.44, 0.22, -0.05),
                chest=(0.34, 0.18, -0.04),
                fl=(-0.09, 0.92, 0.030, 0.32, -0.04),
                fr=(0.09, 0.50, 0.028, -0.90, 0.04),
                hr=(0.44, 0.72, -0.58, 0.96),
                sw=(0.34, 0.64, -0.68),
            ),
            K(0.82, "settle", **pose_from(FLIGHT_STANCE, y=0.72)),
        ],
        lag=LAG_STRIKE,
        stance="Transcendence",
        flight="maintain",
        events=[
            ("rune", 0.12, dict(radius=8.6, life=2.1)),
            ("rain", 0.16, dict(count=11)),
            ("guqin", 0.24, dict(pitch=1.5, chord=True)),
            ("hit", 0.455, dict(hitstopMs=88, heavy=True, final=True)),
            ("ripple", 0.46, dict(life=1.95)),
            ("impact", 0.46, dict(kind=4)),
        ],
        cancel=0.62,
    )

    # ===================================================================== 5. AERIAL SWORD FLIGHT & SWORD GLIDE
    # 5.1 Sword_Flight_Loop: serene upright-yet-dynamic xianxia sword-surfing hover above flight_sword_anchor
    add(
        "Sword_Flight_Loop",
        1.60,
        [
            K(0.0, "inout", **FLIGHT_STANCE),
            K(
                0.40,
                "inout",
                hips=(0.014, 0.010, -0.022),
                hrot=(-0.56, 0.008, 0.024),
                chest=(-0.03, 0.022, -0.018),
                head=(0.035, -0.040, 0.012),
                hr=(0.52, 0.17, -0.55, 0.88),
                hl=(-0.56, 0.49, 0.18, 0.85),
                sw=(0.34, -0.66, -0.66),
                grip=(0.04,),
            ),
            K(
                0.80,
                "inout",
                hips=(0.004, 0.002, -0.012),
                hrot=(-0.60, 0.022, -0.012),
                chest=(-0.07, 0.038, 0.012),
                head=(0.010, -0.026, -0.008),
                hr=(0.48, 0.20, -0.60, 0.87),
                hl=(-0.52, 0.54, 0.12, 0.83),
                sw=(0.30, -0.70, -0.62),
                grip=(0.06,),
            ),
            K(
                1.20,
                "inout",
                hips=(-0.010, -0.006, -0.026),
                hrot=(-0.57, 0.028, 0.016),
                chest=(-0.05, 0.034, -0.014),
                head=(0.022, -0.034, 0.008),
                hr=(0.51, 0.16, -0.56, 0.88),
                hl=(-0.55, 0.50, 0.16, 0.84),
                sw=(0.33, -0.67, -0.65),
                grip=(0.04,),
            ),
        ],
        loop=True,
        lag=LAG_FLIGHT,
        stance="Drawn",
        flight="active",
    )

    # 5.2 Sword_Glide_Loop: sleek forward aerodynamic wind-gliding surf dash while airborne
    GLIDE_BASE = pose_from(
        FLIGHT_STANCE,
        hips=(0.0, 0.04, -0.105),
        hrot=(-0.64, 0.24, 0.09),
        chest=(-0.14, 0.22, 0.07),
        head=(0.06, -0.14, -0.05),
        fl=(-0.085, 0.25, 0.032, 0.34, -0.10),
        fr=(0.088, -0.24, 0.036, -0.92, 0.08),
        hr=(0.56, -0.34, -0.56, 0.93),
        hl=(-0.60, 0.44, -0.02, 0.88),
        sw=(0.24, -0.88, -0.40),
        grip=(0.04,),
    )
    add(
        "Sword_Glide_Loop",
        0.56,
        [
            K(0.0, "inout", **GLIDE_BASE),
            K(
                0.28,
                "inout",
                hips=(0.012, 0.05, -0.092),
                hrot=(-0.62, 0.26, 0.11),
                chest=(-0.12, 0.24, 0.09),
                hr=(0.58, -0.38, -0.53, 0.94),
                hl=(-0.62, 0.40, 0.04, 0.89),
                sw=(0.22, -0.90, -0.36),
            ),
        ],
        loop=True,
        lag=LAG_RUN,
        stance="Drawn",
        flight="glide",
        events=[("wake", 0.0)],
    )

    # ===================================================================== 6. INTRO & RESONANCE LIBERATION
    # 6.1 Intro_Tonality_Shift: dynamic resonant entry sweeping into Sword Flight seamlessly
    add(
        "Intro_Tonality_Shift",
        0.48,
        [
            K(
                0.0,
                "inout",
                **pose_from(
                    FLIGHT_STANCE,
                    hips=(0.0, -0.02, -0.03),
                    hrot=(-0.72, 0.14, 0.06),
                    chest=(-0.40, 0.10, 0.05),
                    hr=(-0.24, 0.56, 0.18, 0.82),
                    hl=(-0.34, 0.66, 0.26, 0.84),
                    sw=(-0.56, 0.56, 0.58),
                    grip=(0.30,),
                ),
            ),
            K(
                0.085,
                "coil",
                root=(0.0, 0.16),
                hips=(-0.02, 0.16, -0.04),
                hrot=(-0.78, 0.16, 0.08),
                chest=(-0.44, 0.12, 0.06),
                fl=(-0.085, 0.38, 0.028, 0.34, -0.05),
                fr=(0.088, -0.05, 0.028, -0.92, 0.04),
                hr=(-0.28, 0.54, 0.14, 0.84),
                hl=(-0.36, 0.64, 0.22, 0.84),
                sw=(-0.62, 0.54, 0.54),
                grip=(0.34,),
            ),
            K(
                0.165,
                "whip",
                root=(0.0, 0.62),
                hips=(0.02, 0.64, -0.05),
                hrot=(0.48, 0.10, -0.06),
                chest=(0.42, 0.06, -0.05),
                fl=(-0.085, 0.84, 0.030, 0.34, -0.05),
                fr=(0.088, 0.42, 0.030, -0.92, 0.05),
                hr=(0.84, 0.50, 0.22, 0.96),
                hl=(-0.58, 0.36, 0.20, 0.86),
                sw=(0.84, 0.36, 0.40),
                grip=(0.04,),
            ),
            K(
                0.25,
                "hold",
                root=(0.0, 0.72),
                hips=(0.02, 0.74, -0.04),
                hrot=(0.46, 0.08, -0.05),
                chest=(0.38, 0.06, -0.04),
                fl=(-0.085, 0.94, 0.026, 0.34, -0.05),
                fr=(0.088, 0.52, 0.026, -0.92, 0.04),
                hr=(0.82, 0.44, 0.24, 0.94),
                sw=(0.82, 0.30, 0.44),
            ),
            K(0.48, "settle", **pose_from(FLIGHT_STANCE, y=0.75)),
        ],
        lag=LAG_STRIKE,
        stance="Drawn",
        flight="enter",
        events=[
            ("launch", 0.02),
            ("guqin", 0.06, dict(pitch=1.0, chord=True)),
            ("rune", 0.08, dict(radius=6.4, life=1.85)),
            ("hit", 0.165, dict(hitstopMs=68, heavy=True)),
            ("volley", 0.17, dict(count=5, spread=2.1)),
        ],
        cancel=0.32,
    )

    # 6.2 Billows_Beneath_Heaven (Resonance Liberation): graceful guqin plucking & skyward conducting
    # -> 10 rapid converging sword-string slashes -> colossal sky-cleaving sweep + poised settle
    add(
        "Billows_Beneath_Heaven",
        2.50,
        [
            K(0.0, "inout", **SHEATHED),
            # Phase A (0.00 - 0.82s): Close-up graceful guqin-string plucking & skyward sword-conducting
            K(
                0.22,
                "settle",
                root=(0.0, 0.0),
                hips=(0.0, 0.0, -0.022),
                hrot=(-0.12, -0.02, 0.0),
                chest=(-0.06, -0.02, 0.0),
                look=(0.0,),
                head=(0.06, -0.03, 0.02),
                hr=(0.18, 0.68, 0.08, 0.72),
                hl=(-0.22, 0.70, 0.12, 0.76),
                sw=(0.24, 0.66, 0.72),
                grip=(0.14,),
            ),
            K(
                0.48,
                "inout",
                hips=(0.012, 0.0, -0.028),
                hrot=(-0.08, -0.01, 0.02),
                chest=(-0.03, -0.01, -0.01),
                head=(0.03, -0.025, 0.01),
                hr=(0.26, 0.68, 0.12, 0.75),
                hl=(-0.28, 0.72, 0.06, 0.78),
                sw=(0.30, 0.68, 0.68),
                grip=(0.06,),
            ),
            K(
                0.72,
                "coil",
                hips=(0.0, 0.0, -0.032),
                hrot=(-0.18, 0.02, 0.0),
                chest=(-0.12, 0.02, 0.0),
                head=(0.0, -0.02, 0.0),
                hr=(0.32, 0.66, 0.22, 0.80),
                hl=(-0.36, 0.70, 0.14, 0.82),
                sw=(0.34, 0.64, 0.68),
                grip=(0.04,),
            ),
            # Phase B (0.86 - 1.76s): Rapid multi-slash Aero sword-string conducting sweeps
            K(
                0.96,
                "whip",
                root=(0.0, 0.18),
                hips=(0.05, 0.24, -0.08),
                hrot=(0.72, 0.12, -0.06),
                chest=(0.54, 0.08, -0.05),
                fl=(-0.14, 0.34, 0.02, 0.12, 0.0),
                fr=(0.16, -0.02, 0.02, -0.46, 0.08),
                hr=(0.86, 0.48, 0.26, 0.96),
                hl=(-0.56, 0.26, 0.16, 0.86),
                sw=(0.88, 0.34, 0.32),
            ),
            K(
                1.20,
                "whip",
                root=(0.0, 0.32),
                hips=(-0.05, 0.36, -0.06),
                hrot=(-0.74, 0.04, 0.06),
                chest=(-0.56, 0.02, 0.05),
                fl=(-0.15, 0.52, 0.02, 0.10, 0.0),
                fr=(0.16, 0.14, 0.02, -0.48, 0.06),
                hr=(-0.42, 0.64, 0.58, 0.96),
                hl=(-0.58, 0.02, 0.12, 0.86),
                sw=(-0.74, 0.46, 0.48),
            ),
            K(
                1.46,
                "whip",
                root=(0.0, 0.44),
                hips=(0.05, 0.48, -0.08),
                hrot=(0.78, 0.14, -0.06),
                chest=(0.58, 0.10, -0.05),
                fl=(-0.16, 0.64, 0.02, 0.14, 0.0),
                fr=(0.18, 0.26, 0.02, -0.46, 0.06),
                hr=(0.88, 0.36, -0.10, 0.96),
                hl=(-0.58, 0.22, 0.18, 0.86),
                sw=(0.90, 0.24, -0.36),
            ),
            # Phase C (1.72 - 2.10s): Skyward zenith coil -> colossal final sky-cleaving sweep + impact hold
            K(
                1.74,
                "coil",
                root=(0.0, 0.48),
                hips=(0.0, 0.48, 0.02),
                hrot=(-0.24, -0.18, 0.0),
                chest=(-0.18, -0.16, 0.0),
                fl=(-0.16, 0.66, 0.08, 0.12, 0.05),
                fr=(0.18, 0.30, 0.07, -0.44, 0.08),
                hr=(0.24, 0.40, 0.94, 0.96),
                hl=(-0.34, 0.60, 0.74, 0.88),
                sw=(0.14, -0.44, 0.88),
            ),
            K(
                1.94,
                "whip",
                root=(0.0, 0.58),
                hips=(0.04, 0.70, -0.16),
                hrot=(0.62, 0.26, -0.06),
                chest=(0.48, 0.20, -0.05),
                fl=(-0.20, 0.88, 0.0, 0.16, 0.0),
                fr=(0.22, 0.36, 0.0, -0.46, 0.0),
                hr=(0.48, 0.76, -0.54, 0.98),
                hl=(-0.62, -0.14, -0.18, 0.88),
                sw=(0.44, 0.68, -0.58),
            ),
            K(
                2.12,
                "hold",
                root=(0.0, 0.62),
                hips=(0.03, 0.70, -0.12),
                hrot=(0.54, 0.20, -0.05),
                chest=(0.42, 0.16, -0.04),
                hr=(0.50, 0.70, -0.56, 0.96),
                sw=(0.44, 0.62, -0.62),
            ),
            K(2.50, "settle", **pose_from(DRAWN, y=0.62)),
        ],
        lag=LAG_STRIKE,
        stance="Transcendence",
        flight="ground",
        events=[
            ("rune", 0.04, dict(radius=12.8, life=2.75)),
            ("guqin", 0.18, dict(pitch=1.0, chord=True)),
            ("guqin", 0.44, dict(pitch=1.5)),
            ("guqin", 0.68, dict(pitch=2.0)),
            ("hit", 0.86, dict(hitstopMs=14)),
            ("volley", 0.88, dict(count=3, spread=2.6)),
            ("hit", 0.96, dict(hitstopMs=14)),
            ("hit", 1.06, dict(hitstopMs=14)),
            ("volley", 1.08, dict(count=3, spread=2.6)),
            ("hit", 1.16, dict(hitstopMs=14)),
            ("hit", 1.26, dict(hitstopMs=14)),
            ("volley", 1.28, dict(count=3, spread=2.6)),
            ("hit", 1.36, dict(hitstopMs=14)),
            ("hit", 1.46, dict(hitstopMs=14)),
            ("volley", 1.48, dict(count=3, spread=2.6)),
            ("hit", 1.56, dict(hitstopMs=14)),
            ("hit", 1.66, dict(hitstopMs=14)),
            ("volley", 1.68, dict(count=3, spread=2.6)),
            ("hit", 1.76, dict(hitstopMs=16)),
            ("hit", 1.94, dict(hitstopMs=92, heavy=True, final=True)),
            ("beam", 1.94),
            ("ripple", 1.95, dict(life=2.45)),
            ("impact", 1.95, dict(kind=4)),
        ],
        cancel=2.18,
    )

    return clips


# --------------------------------------------------------------------------- Event Metadata & QA Analyzer
def _three(v):
    """Character space (+X right, +Y forward, +Z up) -> Three.js local (+X left, +Y up, +Z forward)."""
    return [round(-float(v[0]), 4), round(float(v[2]), 4), round(float(v[1]), 4)]


def analyze_qingxiao_clip(clip):
    """Build complete runtime event metadata (`lungeVelocity`, `smearWindow`, `hitboxWindow`,
    `vfxTrigger`, `stanceTag`, `swordFlightState`, `footLocks`, `root`) from baked 60 FPS samples."""
    S = clip.samples
    n = len(S)
    dt = clip.dur / clip.frames
    norm = lambda t: round(max(0.0, min(1.0, t / clip.dur)), 6)

    # 1. Per-frame lungeVelocity curve: [normT, forwardMps, sideMps]
    lunge_velocity = []
    for i in range(clip.frames):
        dv = (S[i + 1]["root"] - S[i]["root"]) / dt
        lunge_velocity.append([norm(i * dt), round(float(dv.y), 5), round(float(-dv.x), 5)])
    lunge_velocity.append([1.0, 0.0, 0.0])

    rf = [round(float(s["root"].y), 4) for s in S]
    rs = [round(float(-s["root"].x), 4) for s in S]

    # 2. Blade tip speed & angular velocity for accurate 3D slash arcs and smearWindow detection
    tip_speed = [0.0] + [(S[i]["tip"] - S[i - 1]["tip"]).length * FPS for i in range(1, n)]
    blade_axis = [(S[i]["tip"] - S[i]["hilt"]).normalized() for i in range(n)]
    ang_speed = [0.0] + [blade_axis[i].angle(blade_axis[i - 1], 0.0) * FPS for i in range(1, n)]

    hitbox_window = []
    smear_window = []
    vfx_trigger = []

    for ev in clip.events:
        kind = ev[0]
        t_sec = float(ev[1])
        params = dict(ev[2]) if len(ev) > 2 else {}
        f = max(1, min(n - 1, round(t_sec * FPS)))

        if kind == "hit":
            # Measure actual blade sweep arc around strike peak
            lo = hi = f
            peak_spd = max(tip_speed[max(1, f - 2) : min(n, f + 3)])
            while lo > 1 and tip_speed[lo - 1] > 0.30 * peak_spd and f - lo < 8:
                lo -= 1
            while hi < n - 1 and tip_speed[hi + 1] > 0.30 * peak_spd and hi - f < 8:
                hi += 1
            lo, hi = max(0, min(lo, f - 1)), min(n - 1, max(hi, f + 1))

            o = S[f]["root"]
            centre = sum((S[i]["hilt"] - o for i in range(lo, hi + 1)), Vector()) / (hi - lo + 1)
            arms = [S[i]["tip"] - o - centre for i in range(lo, hi + 1)]
            normal = Vector()
            for i in range(len(arms) - 1):
                normal += arms[i].cross(arms[i + 1])

            arc = None
            if normal.length > 1e-5 and len(arms) > 2:
                normal.normalize()
                flat = [a - normal * a.dot(normal) for a in arms]
                sweep = 0.0
                for i in range(len(flat) - 1):
                    x = flat[i].cross(flat[i + 1]).dot(normal)
                    sweep += math.atan2(x, flat[i].dot(flat[i + 1]))
                if flat[0].length > 1e-5:
                    arc = dict(
                        c=_three(centre),
                        n=_three(normal),
                        a=_three(flat[0].normalized()),
                        sweep=round(max(0.45, abs(sweep)), 3),
                        r=round(max(0.85, sum(a.length for a in arms) / len(arms)), 3),
                        t0=norm(lo * dt),
                        t1=norm(hi * dt),
                    )

            # Smear window centred on peak blade angular acceleration (crisp 3-frame smear)
            peak_f = max(range(max(1, f - 2), min(n - 1, f + 2) + 1), key=lambda j: ang_speed[j])
            sm_start = norm(max(0, peak_f - 1) * dt)
            sm_end = norm(min(clip.frames, peak_f + 2) * dt)
            smear_window.append([sm_start, sm_end])

            hb = dict(
                start=norm(t_sec),
                end=norm(min(clip.dur, t_sec + 0.036)),
                hitstopMs=int(params.get("hitstopMs", Q_HITS.get(clip.name, (None, None, None, 52))[3])),
            )
            if params.get("heavy"):
                hb["heavy"] = True
            if params.get("final"):
                hb["final"] = True
            if arc is not None:
                hb["arc"] = arc
            hitbox_window.append(hb)

            # Automatic synchronized slash + smear VFX cues
            vfx_trigger.append(dict(t=sm_start, kind="smear"))
            vfx_trigger.append(dict(t=arc["t0"] if arc else norm(t_sec), kind="slash", params=dict(heavy=bool(params.get("heavy")))))
        else:
            entry = dict(t=norm(t_sec), kind=kind)
            if params:
                entry["params"] = params
            vfx_trigger.append(entry)

    vfx_trigger.sort(key=lambda e: e["t"])
    foot_locks = [[side, norm(a), norm(b)] for side, a, b, _ in Q_PLANTS.get(clip.name, []) if a < b]

    meta = dict(
        duration=round(clip.dur, 4),
        fps=FPS,
        loop=bool(clip.loop),
        stanceTag=clip.stance,
        swordFlightState=clip.flight,
        lungeVelocity=lunge_velocity,
        smearWindow=smear_window,
        hitboxWindow=hitbox_window,
        vfxTrigger=vfx_trigger,
        footLocks=foot_locks,
    )
    if "cancel" in clip.meta:
        meta["cancel"] = norm(clip.meta["cancel"])
    if "speed" in clip.meta:
        meta["speed"] = round(float(clip.meta["speed"]), 3)
    if max(map(abs, rf)) > 1e-4 or max(map(abs, rs)) > 1e-4:
        meta["root"] = dict(forward=rf, side=rs)

    tip_min = min(s["tip"].z for s in S)
    foot_min = min(min(s["feet"][0].z, s["feet"][1].z, s["toes"][0].z, s["toes"][1].z) for s in S)
    print(
        f"QCLIP {clip.name:<24s} {clip.frames:3d}f  {clip.stance:<13s} {clip.flight:<8s} "
        f"travel={S[-1]['root'].y:5.2f}m tip>={tip_min:4.2f} foot>={foot_min:4.2f} "
        f"hits={len(hitbox_window):2d} smears={len(smear_window):2d} { {k: round(v, 1) for k, v in clip.report.items() if k != 'trace'} }"
    )
    return meta
