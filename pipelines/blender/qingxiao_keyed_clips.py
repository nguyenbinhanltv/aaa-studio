"""Hand-keyed clips Qingxiao had only as Tripo mocap: the three directional
dodges, the air dodge, both hit reactions, the parry and the drawn idle.

Same channels and stances as qingxiao_clips.py (x: her left is negative, y:
forward, lengths in metres, angles in radians). Lengths, travel, events and
cancel points are the ones the game already used for the mocap versions, so
nothing on the game side moves.
"""
from qingxiao_clips import DRAWN, FLIGHT_STANCE, QClip, pose_from
from rig_kit import K

LAG = dict(chest=0.024, armR=0.036, sword=0.052, armL=0.042, head=0.032)
LAG_IDLE = dict(chest=0.14, head=0.24, armR=0.28, sword=0.38, armL=0.34)


def _dodge(name, dx, dy):
    """A low slide of 2.25 m along (dx, dy) that keeps her facing forward: the
    foot on the far side pushes off, the near one reaches and takes the weight."""
    side = dx != 0
    lead, push = ("fl", "fr") if (dx < 0 or (not side and dy > 0)) else ("fr", "fl")
    base = {f: DRAWN[f] for f in ("fl", "fr")}

    def at(f, d, z=0.0, pitch=0.0):
        x, y, _, yaw, _ = base[f]
        return (x + dx * d, y + dy * d, z, yaw, pitch)

    def body(d, drop, lean):
        # She leans into a sideways slide and bows forward over a backward one.
        return dict(
            root=(dx * d, dy * d),
            hips=(dx * d * 0.985, dy * d * 0.985, -drop),
            hrot=(-0.40, 0.10 + (0.16 * lean if not side else 0.0), -0.20 * lean * dx),
            chest=(-0.13, 0.08 + (0.12 * lean if not side else 0.04 * lean), -0.10 * lean * dx),
        )

    def trail(x, y, z):
        # The blade streams out behind the slide; going right it stays on her sword side.
        if dx > 0:
            return (0.50, -0.62, z)
        return (x - 0.5 * dx, y if dy <= 0 else -y, z)

    return QClip(
        name,
        0.36,
        [
            K(0.0, "inout", **DRAWN),
            K(
                0.05,
                "whip",
                **body(0.40, 0.21, 0.8),
                **{lead: at(lead, 0.78, 0.07, -0.12), push: at(push, 0.02, 0.0, 0.62)},
                hr=(0.50, -0.30, -0.70, 0.93),
                hl=(-0.50, 0.52, -0.26, 0.90),
                sw=trail(0.36, 0.50, -0.50),
                grip=(0.04,),
            ),
            K(
                0.15,
                "out",
                **body(1.70, 0.27, 1.0),
                **{lead: at(lead, 2.02, 0.05, -0.16), push: at(push, 1.22, 0.19, 0.66)},
                hr=(0.56, -0.42, -0.60, 0.96),
                hl=(-0.46, 0.64, -0.18, 0.94),
                sw=trail(0.30, 0.66, -0.34),
                grip=(0.04,),
            ),
            K(
                0.25,
                "settle",
                **body(2.16, 0.15, 0.35),
                **{lead: at(lead, 2.25), push: at(push, 2.08, 0.04, 0.36)},
                hr=(0.46, -0.10, -0.74, 0.90),
                hl=(-0.40, 0.62, -0.06, 0.84),
                sw=(0.46, -0.56, -0.66),
            ),
            K(0.36, "inout", **pose_from(DRAWN, x=dx * 2.25, y=dy * 2.25)),
        ],
        lag=LAG,
        stance="Drawn",
        flight="ground",
        events=[("wake", 0.03), ("land", 0.24)],
        cancel=0.23,
    )


def build_new():
    clips = [_dodge("Dodge_Back", 0.0, -1.0), _dodge("Dodge_Left", -1.0, 0.0), _dodge("Dodge_Right", 1.0, 0.0)]

    # Air dodge: she folds down, shoots forward stretched out low, and opens
    # into the flight stance the sword carries her in.
    clips.append(
        QClip(
            "Sword_Dodge",
            0.44,
            [
                K(0.0, "inout", **DRAWN),
                K(
                    0.06,
                    "coil",
                    root=(0.0, 0.10),
                    hips=(0.0, 0.06, -0.20),
                    hrot=(-0.46, 0.22, 0.0),
                    chest=(-0.16, 0.20, 0.0),
                    fl=(-0.12, 0.26, 0.0, 0.08, 0.0),
                    fr=(0.145, -0.16, 0.0, -0.58, 0.40),
                    hr=(0.44, -0.34, -0.72, 0.92),
                    hl=(-0.44, 0.50, -0.34, 0.86),
                    sw=(0.42, -0.74, -0.52),
                    grip=(0.04,),
                ),
                K(
                    0.17,
                    "whip",
                    root=(0.0, 1.30),
                    hips=(0.0, 1.30, -0.16),
                    hrot=(-0.52, 0.44, 0.06),
                    chest=(-0.10, 0.30, 0.04),
                    head=(0.0, -0.22, 0.0),
                    fl=(-0.10, 1.50, 0.16, 0.20, -0.30),
                    fr=(0.11, 0.66, 0.30, -0.70, 0.72),
                    hr=(0.52, -0.70, -0.34, 0.97),
                    hl=(-0.40, 0.84, -0.10, 0.96),
                    sw=(0.30, -0.92, -0.14),
                ),
                K(
                    0.30,
                    "out",
                    root=(0.0, 2.16),
                    hips=(0.0, 2.16, -0.09),
                    hrot=(-0.56, 0.16, 0.03),
                    chest=(-0.06, 0.12, 0.0),
                    head=(0.02, -0.08, 0.0),
                    fl=(-0.088, 2.38, 0.05, 0.32, -0.10),
                    fr=(0.09, 1.86, 0.10, -0.88, 0.30),
                    hr=(0.52, -0.06, -0.62, 0.90),
                    hl=(-0.52, 0.60, 0.06, 0.88),
                    sw=(0.34, -0.78, -0.52),
                ),
                K(0.44, "settle", **pose_from(FLIGHT_STANCE, y=2.35)),
            ],
            lag=LAG,
            stance="Drawn",
            flight="enter",
            events=[("wake", 0.04), ("guqin", 0.10, dict(pitch=1.6875)), ("launch", 0.12)],
            cancel=0.26,
        )
    )

    # Hit: the chest is thrown back first and the head follows; the rear foot
    # catches her, she folds forward over it, then draws the front foot back.
    clips.append(
        QClip(
            "Hit_React",
            0.44,
            [
                K(0.0, "inout", **DRAWN),
                K(
                    0.06,
                    "whip",
                    root=(0.0, -0.12),
                    hips=(0.02, -0.16, -0.09),
                    hrot=(-0.22, -0.20, 0.07),
                    chest=(0.16, -0.24, 0.06),
                    head=(0.10, 0.20, 0.05),
                    fl=(-0.125, 0.20, 0.0, 0.08, 0.0),
                    fr=(0.16, -0.50, 0.05, -0.58, 0.20),
                    hr=(0.66, 0.16, -0.40, 0.84),
                    hl=(-0.64, 0.34, 0.06, 0.74),
                    sw=(0.70, -0.10, -0.52),
                    grip=(0.30,),
                ),
                K(
                    0.16,
                    "out",
                    root=(0.0, -0.32),
                    hips=(0.0, -0.36, -0.17),
                    hrot=(-0.36, 0.18, 0.0),
                    chest=(-0.14, 0.20, -0.02),
                    head=(0.0, -0.12, 0.0),
                    fl=(-0.125, 0.06, 0.04, 0.08, 0.36),
                    fr=(0.16, -0.68, 0.0, -0.58, 0.0),
                    hr=(0.50, 0.06, -0.74, 0.88),
                    hl=(-0.44, 0.52, -0.22, 0.82),
                    sw=(0.50, -0.40, -0.72),
                    grip=(0.10,),
                ),
                K(
                    0.28,
                    "inout",
                    root=(0.0, -0.43),
                    hips=(0.0, -0.44, -0.10),
                    hrot=(-0.40, 0.08, 0.0),
                    chest=(-0.13, 0.10, 0.0),
                    head=(0.0, -0.03, 0.0),
                    fl=(-0.125, -0.25, 0.0, 0.08, 0.0),
                    fr=(0.15, -0.67, 0.0, -0.58, 0.0),
                ),
                K(0.44, "settle", **pose_from(DRAWN, y=-0.45)),
            ],
            lag=LAG,
            stance="Drawn",
            flight="ground",
            events=[("step", 0.12, dict(foot="r")), ("step", 0.27, dict(foot="l"))],
            cancel=0.30,
        )
    )

    # Hit in the air: knocked back on the sword, arms flung open, then she
    # crouches over it to steady herself.
    clips.append(
        QClip(
            "Air_Hit_React",
            0.46,
            [
                K(0.0, "inout", **FLIGHT_STANCE),
                K(
                    0.07,
                    "whip",
                    **pose_from(
                        FLIGHT_STANCE,
                        y=-0.12,
                        hrot=(-0.44, -0.22, 0.09),
                        chest=(0.16, -0.24, 0.07),
                        head=(0.10, 0.20, 0.05),
                        hr=(0.70, 0.10, -0.20, 0.88),
                        hl=(-0.72, 0.26, 0.20, 0.84),
                        sw=(0.74, -0.20, -0.30),
                    ),
                ),
                K(
                    0.20,
                    "out",
                    **pose_from(
                        FLIGHT_STANCE,
                        y=-0.28,
                        hrot=(-0.60, 0.16, 0.0),
                        chest=(-0.10, 0.18, -0.02),
                        head=(0.0, -0.10, 0.0),
                        hr=(0.52, 0.06, -0.66, 0.90),
                        hl=(-0.56, 0.44, -0.04, 0.86),
                        sw=(0.36, -0.60, -0.68),
                        hips=(0.0, -0.28, -0.15),
                    ),
                ),
                K(0.46, "settle", **pose_from(FLIGHT_STANCE, y=-0.34)),
            ],
            lag=LAG,
            stance="Drawn",
            flight="maintain",
            events=[("wake", 0.08)],
            cancel=0.30,
        )
    )

    # Parry: the blade snaps up across the body, she steps into the blow and
    # turns it off to her left before settling.
    clips.append(
        QClip(
            "Parry_Deflect",
            0.42,
            [
                K(0.0, "inout", **DRAWN),
                K(
                    0.05,
                    "whip",
                    root=(0.0, 0.12),
                    hips=(0.0, 0.12, -0.13),
                    hrot=(-0.22, 0.08, 0.0),
                    chest=(0.18, 0.06, 0.0),
                    fl=(-0.125, 0.42, 0.0, 0.08, 0.0),
                    fr=(0.145, -0.215, 0.0, -0.58, 0.20),
                    hr=(0.16, 0.58, 0.16, 0.72),
                    hl=(-0.16, 0.56, 0.20, 0.62),
                    sw=(-0.52, 0.18, 0.84),
                    grip=(0.34,),
                ),
                K(
                    0.12,
                    "hold",
                    root=(0.0, 0.24),
                    hips=(-0.02, 0.25, -0.16),
                    hrot=(0.10, 0.10, -0.03),
                    chest=(0.34, 0.08, -0.03),
                    fl=(-0.125, 0.48, 0.0, 0.08, 0.0),
                    fr=(0.145, -0.16, 0.0, -0.58, 0.36),
                    hr=(-0.14, 0.66, 0.06, 0.84),
                    hl=(-0.34, 0.50, 0.10, 0.70),
                    sw=(-0.80, 0.30, 0.52),
                ),
                K(
                    0.24,
                    "inout",
                    root=(0.0, 0.27),
                    hips=(0.0, 0.27, -0.11),
                    hrot=(-0.20, 0.06, 0.0),
                    chest=(0.04, 0.06, 0.0),
                    fr=(0.145, -0.02, 0.04, -0.58, 0.24),
                    hr=(0.30, 0.40, -0.44, 0.86),
                    hl=(-0.40, 0.58, -0.02, 0.80),
                    sw=(0.10, 0.20, -0.20),
                    grip=(0.10,),
                ),
                K(0.42, "settle", **pose_from(DRAWN, y=0.28)),
            ],
            lag=LAG,
            stance="Drawn",
            flight="ground",
            events=[("guqin", 0.05, dict(pitch=1.5, chord=True)), ("smear", 0.06)],
            cancel=0.24,
        )
    )

    # Drawn idle: the stance every drawn attack starts from and ends in, with a
    # slow breath and the weight easing between the feet.
    clips.append(
        QClip(
            "Idle_Drawn",
            2.8,
            [
                K(0.0, "inout", **DRAWN),
                K(
                    0.70,
                    "inout",
                    hips=(0.008, 0.004, -0.038),
                    hrot=(-0.39, 0.024, 0.010),
                    chest=(-0.15, 0.038, -0.010),
                    head=(0.020, -0.026, 0.010),
                    hr=(0.43, 0.19, -0.72, 0.86),
                    hl=(-0.37, 0.62, -0.01, 0.81),
                    sw=(0.45, -0.54, -0.71),
                    grip=(0.03,),
                ),
                K(
                    1.40,
                    "inout",
                    hips=(0.020, -0.006, -0.054),
                    hrot=(-0.42, 0.040, 0.022),
                    chest=(-0.11, 0.060, -0.018),
                    head=(-0.020, -0.008, -0.012),
                    hr=(0.41, 0.17, -0.76, 0.87),
                    hl=(-0.40, 0.57, -0.07, 0.79),
                    sw=(0.43, -0.58, -0.69),
                    grip=(0.08,),
                ),
                K(
                    2.10,
                    "inout",
                    hips=(0.014, -0.002, -0.040),
                    hrot=(-0.41, 0.028, 0.014),
                    chest=(-0.14, 0.042, -0.014),
                    head=(0.008, -0.022, 0.004),
                    hr=(0.42, 0.19, -0.73, 0.86),
                    hl=(-0.38, 0.61, -0.02, 0.80),
                    sw=(0.44, -0.55, -0.70),
                    grip=(0.04,),
                ),
            ],
            loop=True,
            lag=LAG_IDLE,
            stance="Drawn",
            flight="ground",
        )
    )
    return clips


# Feet the dodges and reactions keep on the floor: (foot, from, to, pose taken at), seconds.
PLANTS = {
    "Dodge_Back": [("fl", 0.0, 0.04, 0.0), ("fr", 0.26, 0.36, 0.36), ("fl", 0.30, 0.36, 0.36)],
    "Dodge_Left": [("fr", 0.0, 0.04, 0.0), ("fl", 0.26, 0.36, 0.36), ("fr", 0.30, 0.36, 0.36)],
    "Dodge_Right": [("fl", 0.0, 0.04, 0.0), ("fr", 0.26, 0.36, 0.36), ("fl", 0.30, 0.36, 0.36)],
    "Hit_React": [("fl", 0.0, 0.08, 0.0), ("fr", 0.14, 0.44, 0.16), ("fl", 0.29, 0.44, 0.30)],
    "Parry_Deflect": [("fr", 0.0, 0.10, 0.0), ("fl", 0.06, 0.42, 0.12), ("fr", 0.34, 0.42, 0.42)],
    "Idle_Drawn": [("fl", 0.0, 2.8, 0.0), ("fr", 0.0, 2.8, 0.0)],
}
