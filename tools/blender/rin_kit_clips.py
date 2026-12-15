"""Clips of Rin's dual-form kit (see rin_clips.py, which registers them after its own).

Base form: Jump, Katana_Heavy, Katana_Plunge, Katana_Skill and the kit's own light
chain Katana_Combo_1..4 (B1: the showcase keeps Combo_1..4). Sovereign form: she hovers, so her
feet hang under the hips with the toes pointed instead of standing on targets,
and the greatsword is held in both hands (`two`) for every cut. The game adds the
hover height, the rise of Sov_Rise and the ascent of Skyrend itself; a clip only
moves the hips by what the body does inside that.

Events are limited to swing / hit / swingEnd: the game's own handlers for the
other names belong to the classic moveset.
"""

import math
import combat_timing
from mathutils import Quaternion, Vector
from rin_rig import orient

TAU = math.tau


def rot2(v, a):
    c, s = math.cos(a), math.sin(a)
    return (v[0] * c - v[1] * s, v[0] * s + v[1] * c)


# Hanging feet, relative to the hips on the ground plane: (x, y, z, yaw, toe pitch).
FEET = dict(fl=(-0.09, 0.10, 0.02, 0.12, 0.6), fr=(0.12, -0.12, 0.06, -0.35, 0.8))
SOV_YAW = -0.35
# The hips ride this far above standing height, so the legs hang almost straight.
LIFT = 0.05


def sov(y=0.0, x=0.0, dz=0.0, yaw=0.0, pitch=0.02, roll=0.0, trail=0.0, tuck=0.0, spread=0.0, **kw):
    """Hover pose with the hips over (x, y), `dz` above their resting height and
    turned `yaw` from the Sovereign guard. The legs trail `trail` metres behind
    the hips, `tuck` draws the knees up, `spread` parts the feet. Feet never go
    below the floor: a deep drop folds the legs instead."""
    out = dict(root=(x, y), hips=(x, y, dz + LIFT), hrot=(SOV_YAW + yaw, pitch, roll))
    for key, lift, lag, rise in (("fl", 0.10, 0.6, 0.10), ("fr", 0.35, 1.0, 0.22)):
        fx, fy, fz, fyaw, fp = FEET[key]
        fx += spread * (1 if fx > 0 else -1)
        px, py = rot2((fx, fy - trail * lag), yaw)
        z = fz + dz + tuck * lift + abs(trail) * rise
        if z < 0.0:
            z, fp = 0.0, 0.1
        else:
            fp = min(1.25, fp + abs(trail) * 0.9)
        out[key] = (x + px, y + py, z, fyaw + yaw, fp)
    out.update(kw)
    return out


# The Sovereign guard: the great blade trailing low at her right side in one hand,
# the other open at her flank.
GUARD = dict(
    chest=(-0.1, -0.04, 0.0),
    look=(0.0,),
    head=(0, 0.02, 0),
    kl=(0.04,),
    kr=(0.1,),
    hr=(0.35, 0.05, -0.9, 0.86),
    er=(0.4, -0.6, -0.6),
    sw=(0.4, -0.8, -0.42),
    hl=(-0.5, 0.15, -0.85, 0.8),
    el=(-0.4, -0.5, -0.7),
    grip=(0.25,),
    two=(0.0,),
)


def SV(y=0.0, x=0.0, turns=0.0, **kw):
    """The guard, hovering over (x, y) after whole turns of spin."""
    return dict(sov(y=y, x=x, yaw=turns * TAU), **dict(GUARD, **kw))


BOTH = dict(two=(1.0,), grip=(1.0,))
# The whirl: blade held out flat from the chest, which the spin then carries round.
SPIN = dict(hr=(0.72, 0.42, 0.02, 0.95), sw=(0.97, 0.24, 0.0), **BOTH)


def P(body, chest=(0.0, 0.0, 0.0), sw=None, hr=None, hl=None, **kw):
    """Finish a key whose blade and hands are given in stage space (x right, y
    forward, z up; a hand is its direction from the shoulder plus the arm's
    extension): they are turned into the frame the key's hips and chest make."""
    out = dict(body, chest=chest, **kw)
    inv = (orient(*out["hrot"]) @ orient(*chest)).transposed()
    turn = lambda v: tuple(inv @ Vector(v[:3]).normalized())
    if sw is not None:
        out["sw"] = turn(sw)
    if hr is not None:
        out["hr"] = turn(hr) + (hr[3],)
    if hl is not None:
        out["hl"] = turn(hl) + (hl[3],)
    return out


# Holds that several cuts share, stage space.
R_COIL = dict(hr=(0.75, -0.1, -0.45, 0.62), sw=(0.55, -0.83, 0.1), **BOTH)
HIGH = dict(hr=(-0.2, 0.1, 0.97, 0.8), sw=(0.0, -0.55, 0.83), **BOTH)
CUT = dict(hr=(-0.2, 0.8, -0.55, 0.92), sw=(0.0, 0.72, -0.69), **BOTH)
SPENT = dict(hr=(-0.2, 0.7, -0.68, 0.88), sw=(0.0, 0.6, -0.8))
PLANTED = dict(hr=(-0.2, 0.5, -0.84, 0.86), sw=(0.0, 0.5, -0.87), **BOTH)
CHAMBER = dict(hr=(0.45, -0.25, -0.2, 0.5), sw=(0.0, 1.0, 0.04), **BOTH)
THRUST = dict(hr=(-0.15, 0.98, -0.08, 1.0), sw=(0.0, 1.0, -0.04), **BOTH)


def timing(name, hits, twist, lead=0.07, stop=56, flights=None, plants=None):
    combat_timing.HITS[name] = (hits, twist, lead, stop)
    if flights:
        combat_timing.FLIGHTS[name] = flights
    if plants:
        combat_timing.PLANTS[name] = plants


def register(clip, K, ST, STANCE, sample):
    BASE = dict(STANCE, two=(0.0,))
    SOV = SV()
    CLIPS = sample.__globals__["CLIPS"]
    idle0 = sample("Idle_Graceful", 0.0)

    def RS(y=0.0, yaw=0.0, dz=0.0, **kw):
        """The stance standing on root (0, y), feet and hips turned `yaw` about it."""
        out = dict(root=(0.0, y), hips=(0.0, y, STANCE["hips"][2] + dz),
                   hrot=(STANCE["hrot"][0] + yaw,) + tuple(STANCE["hrot"][1:]))
        for f in ("fl", "fr"):
            v = STANCE[f]
            px, py = rot2(v[:2], yaw)
            out[f] = (px, y + py, v[2], v[3] + yaw, v[4])
        out.update(kw)
        return out

    def AT(y=0.0, turns=0.0):
        """The idle's first pose (stance, low carry) standing on root (0, y)."""
        return ST(y, turns=turns, **{k: idle0[k] for k in ("hr", "hl", "er", "el", "sw", "grip")}, two=(0.0,))

    def foot(f, base, z=None, pitch=None, dx=0.0, dy=0.0, yaw=None):
        """A foot of the pose `base`, moved and lifted or rolled onto its ball."""
        x, y, fz, fyaw, fp = base[f]
        return (x + dx, y + dy, fz if z is None else z, fyaw if yaw is None else yaw, fp if pitch is None else pitch)

    def carry(name, t):
        """An earlier clip's pose at time t, moved back onto the origin: where the
        next clip starts when the game hands over at that moment."""
        p = sample(name, t)
        r = next(c for c in CLIPS if c.name == name).value("root", t)
        rx, ry = r[0], r[1]
        p["root"] = (0.0, 0.0)
        p["hips"] = (p["hips"][0] - rx, p["hips"][1] - ry, p["hips"][2])
        for f in ("fl", "fr"):
            p[f] = (p[f][0] - rx, p[f][1] - ry) + tuple(p[f][2:])
        return p

    # ------------------------------------------------------------- Sov_Idle
    # Two slow breaths of hover over one drift of the blade and the free hand.
    # Rest carry (A2): the greatsword hangs from her right hand, low and trailing
    # behind the right hip with the point a hand's breadth off the floor; the
    # shoulders turn square and the free hand hangs open at her side.
    # rin-grip4: Sovereign rest, hand further back, blade trailing low, palm up like her moves
    SOV_REST = dict(SOV, chest=(0.12, -0.02, 0.0), hr=(0.45, -0.43, -0.78, 0.9), er=(0.45, -0.4, -0.8),
                    sw=(0.16, -0.91, -0.38), hl=(-0.3, 0.05, -0.95, 0.88), el=(-0.45, -0.3, -0.85), grip=(0.08,))
    clip(
        "Sov_Idle",
        4.0,
        [
            K(0, **SOV_REST),
            K(1.0, "inout", **{k: v for k, v in sov(dz=0.03).items() if k in ("hips",)},
              fl=sov(dz=0.012)["fl"], fr=sov(dz=0.016)["fr"]),
            K(2.0, "inout", **{k: v for k, v in sov(dz=0.0).items() if k in ("hips", "fl", "fr")},
              chest=(0.15, -0.05, 0.012), head=(0.03, 0.0, 0.0), hrot=(SOV_YAW + 0.04, 0.0, 0.01),
              hr=(0.47, -0.45, -0.77, 0.89), sw=(0.19, -0.9, -0.37), hl=(-0.33, 0.02, -0.94, 0.88)),  # rin-grip4
            K(3.0, "inout", **{k: v for k, v in sov(dz=0.03).items() if k in ("hips",)},
              fl=sov(dz=0.016)["fl"], fr=sov(dz=0.01)["fr"]),
        ],
        loop=True,
        fade=0.2,
    )

    # ------------------------------------------------------------- Sov_Glide
    # Flight between moves: she leans into it, legs and blade streaming behind.
    fly = lambda **kw: sov(pitch=0.34, trail=0.3, **kw)
    clip(
        "Sov_Glide",
        1.6,
        [
            K(0, **dict(GUARD, **fly(dz=0.0, roll=-0.03), chest=(-0.05, 0.1, 0.02), head=(0, -0.12, 0),
                        hr=(0.46, -0.66, -0.6, 0.9), sw=(0.41, -0.91, 0.03), hl=(-0.6, -0.45, -0.65, 0.86))),  # rin-grip4
            K(0.8, "inout", **fly(dz=0.03, roll=0.03), chest=(0.0, 0.12, -0.02),
              hr=(0.5, -0.62, -0.61, 0.9), sw=(0.44, -0.9, 0.06), hl=(-0.56, -0.5, -0.66, 0.86)),  # rin-grip4
        ],
        loop=True,
        fade=0.22,
    )

    # ------------------------------------------------------------- Sov_Flinch
    # Interruption resistance: a blow rocks her shoulders and no more.
    clip(
        "Sov_Flinch",
        0.34,
        [
            K(0, **SOV),
            K(0.05, "snap", **sov(y=-0.05, pitch=-0.1, root=(0, 0)), chest=(0.14, -0.18, 0.06), head=(0.12, -0.16, 0.05),
              hl=(-0.6, 0.25, -0.6, 0.75)),
            K(0.16, "out", **sov(y=-0.07, pitch=-0.03, root=(0, 0)), chest=(0.02, -0.08, 0.02), head=(0.04, -0.05, 0)),
            K(0.34, "inout", **SOV),
        ],
    )

    # ------------------------------------------------------------- B2 elbow poles
    # The arm solver bends the elbow toward its pole seen across the
    # shoulder-hand line, and turns the thumb, which the blade leaves the fist
    # by, away from the elbow; where a key leaves either side unclear the solver
    # picks it afresh each frame and the arm turns over. So Sovereign keys that
    # give a hand without a pole get one: the elbow out and back while the hand
    # is low, out and forward as it rises overhead, turned at most 25 degrees
    # toward where the blade asks. A blade keyed on the elbow's side of the
    # forearm is laid over onto the thumb's (unless the key says how far the
    # elbow may bend from the blade's side: then the blade stays where keyed),
    # and one keyed along the forearm is opened to 35 degrees. Keys that bring their own pole (carried poses, the
    # guard) are left as they are.
    def natural(h, sgn):
        up = min(1.0, max(0.0, h.z / 0.8))
        b = Vector((0.4 * sgn, -0.6, -0.6)).lerp(Vector((0.7 * sgn, 0.4, -0.2)), up)
        p = b - h * b.dot(h)
        if p.length < 0.2:
            q = Vector((sgn, 0.0, 0.0))
            p = (q - h * q.dot(h)) * (1 - p.length / 0.2) + p
        return p.normalized()

    def square(h, sgn=1.0):
        return tuple(natural(Vector(h[:3]).normalized(), sgn))

    def thumbward(h, s, most=math.radians(25)):
        b = natural(h, 1.0)
        side_ = s - h * s.dot(h)
        if side_.length < 1e-4:
            return tuple(b)
        ideal = -side_.normalized()
        a = math.atan2(h.dot(ideal.cross(b)), ideal.dot(b))
        return tuple((Quaternion(h, max(-most, min(most, a))) @ ideal).normalized())

    HELD = {"two": 0.0}

    def carried(key, h, ideal, most=math.radians(50)):
        """The pole the last key left, carried along with the hand (the least
        turn), then brought within `most` of the pole this key wants: so the
        upper arm twists no more from key to key than it must."""
        was_h, was_e = HELD.get("h" + key), HELD.get("e" + key)
        ideal = Vector(ideal)
        if was_h is None or was_e is None:
            return tuple(ideal)
        e = was_h.rotation_difference(h) @ was_e
        e = e - h * e.dot(h)
        if e.length < 1e-4:
            return tuple(ideal)
        e.normalize()
        a = math.atan2(h.dot(ideal.cross(e)), ideal.dot(e))
        return tuple((Quaternion(h, max(-most, min(most, a))) @ ideal).normalized())

    def remember(kw):
        for hand, pole, key in (("hr", "er", "R"), ("hl", "el", "L")):
            if hand in kw and pole in kw:
                HELD["h" + key] = Vector(kw[hand][:3]).normalized()
                HELD["e" + key] = Vector(kw[pole][:3]).normalized()
        return kw

    def poles(t, kw):
        # bend: how far (degrees) the pole may turn from where the blade asks
        # toward the natural elbow; 0 puts the thumb exactly on the blade's side.
        free = "bend" not in kw
        bend = math.radians(kw.pop("bend", 25.0))
        if t == 0:
            for k in ("hR", "eR", "hL", "eL"):
                HELD.pop(k, None)
        if "two" in kw:
            HELD["two"] = kw["two"][0]
        elif t == 0:
            HELD["two"] = 0.0
        if "er" in kw or "hr" not in kw:
            return remember(kw)
        h = Vector(kw["hr"][:3]).normalized()
        if "sw" in kw:
            s = Vector(kw["sw"][:3]).normalized()
            thumb = -natural(h, 1.0)
            along, side_ = s.dot(h), s - h * s.dot(h)
            if free and side_.dot(thumb) < 0:
                side_ = side_ - thumb * (2 * side_.dot(thumb))
            if along > math.cos(math.radians(35)) or side_.length < 1e-3:
                along, side_ = math.cos(math.radians(35)), (side_ if side_.length > 0.15 else thumb)
                side_ = side_.normalized() * math.sin(math.radians(35))
            s = (h * along + side_).normalized()
            kw["sw"] = tuple(s)
            kw["er"] = carried("R", h, thumbward(h, s, bend), 2 * bend)
        else:
            kw["er"] = carried("R", h, square(h))
        if "el" not in kw:
            if HELD["two"] >= 0.5:
                # On the handle: the guard hand's target follows the sword hand's.
                # Its elbow mirrors the sword arm's, as its hold mirrors the sword
                # hand's, so the two hands' frames stay close to each other.
                kw.setdefault("hl", kw["hr"])
                kw["el"] = (-kw["er"][0], kw["er"][1], kw["er"][2])
            elif "hl" in kw:
                kw["el"] = carried("L", Vector(kw["hl"][:3]).normalized(), square(kw["hl"], -1.0))
        return remember(kw)

    def KS(t, *a, **kw):
        return K(t, *a, **poles(t, kw))

    # ------------------------------------------------------------- Transform_In
    # B2: wrists cross in front of her chest, palms out; the head lifts and the
    # arms open as she sinks; the right arm rises and the hand closes on the
    # greatsword as it forms (the burst at 0.66); she drops and the gown settles.
    clip(
        "Transform_In",
        1.1,
        [
            KS(0, **BASE),
            KS(0.2, "out", hips=(0.0, 0.0, -0.16), hrot=(-0.42, 0.14, 0.0), chest=(-0.05, 0.16, 0.0), head=(0, 0.18, 0),
              hr=(-0.3, 0.72, 0.05, 0.4), sw=(0.2, 0.3, -0.93), hl=(0.3, 0.72, 0.1, 0.4), grip=(0.85,),
              er=(0.7, -0.2, -0.65), el=(-0.7, -0.2, -0.65)),
            KS(0.45, "inout", hips=(0.0, 0.0, -0.32), hrot=(-0.42, 0.08, 0.0), chest=(-0.05, -0.18, 0.0), head=(0, -0.26, 0),
              hr=(0.75, 0.35, 0.05, 0.8), sw=(0.5, 0.2, -0.85), hl=(-0.75, 0.35, 0.1, 0.8), fl=STANCE["fl"], fr=STANCE["fr"]),
            KS(0.6, "inout", hips=(0.0, 0.0, -0.3), chest=(0.0, -0.24, 0.0), head=(0, -0.3, 0),
              hr=(0.45, 0.2, 0.86, 0.94), sw=(0.3, 0.1, 0.95), hl=(-0.82, 0.25, 0.25, 0.85), grip=(0.4,)),
            KS(0.68, "out", **sov(dz=0.04, yaw=0.0, pitch=-0.12, tuck=0.35), chest=(0.0, -0.28, 0.0), head=(0, -0.3, 0),
              hr=(0.5, 0.15, 0.85, 0.98), sw=(0.35, 0.15, 0.92), hl=(-0.85, 0.0, 0.4, 0.95), grip=(0.0,)),
            KS(0.86, "out", **sov(dz=-0.03, pitch=0.0, tuck=0.15), chest=(-0.05, -0.08, 0.0), head=(0, -0.05, 0),
              hr=(0.6, -0.1, -0.35, 0.9), sw=(0.5, -0.5, -0.7), hl=(-0.65, 0.0, -0.5, 0.86)),
            KS(1.1, "inout", **SOV),
        ],
        # She may act once the burst has landed (0.66 s).
        cancel=0.84,
        calm=True,
    )

    # vfx-r46: Transform_In_Cine (tools/patches/rin-transform-cine.py). The staged transformation, 2.9 s, keyed
    # on the director's beats: wrists .02, brow .28, wrap .42, star .52, depth .72, swirl 1.65, sword 1.98, land 2.75.
    clip(
        "Transform_In_Cine",
        2.9,
        [
            KS(0, **BASE),
            KS(0.14, "out", hips=(0.0, 0.0, -0.1), hrot=(-0.3, 0.12, 0.0), chest=(0.0, 0.22, 0.0), head=(0, 0.42, 0),
              hr=(-0.3, 0.72, 0.05, 0.4), sw=(0.2, 0.3, -0.93), hl=(0.3, 0.72, 0.1, 0.4), grip=(0.85,), er=(0.7, -0.2, -0.65), el=(-0.7, -0.2, -0.65)),
            KS(0.42, "inout", **sov(dz=0.04, yaw=0.3, pitch=0.1), chest=(0.0, 0.2, 0.0), head=(0, 0.36, 0),
              hr=(-0.3, 0.72, 0.05, 0.4), sw=(0.2, 0.3, -0.93), hl=(0.3, 0.72, 0.1, 0.4), grip=(0.85,), er=(0.7, -0.2, -0.65), el=(-0.7, -0.2, -0.65)),
            KS(0.72, "out", **sov(dz=0.3, yaw=0.3, pitch=-0.04, tuck=0.1), chest=(0.0, -0.18, 0.0), head=(0, -0.2, 0),
              hr=(0.92, 0.2, 0.15, 0.95), hl=(-0.92, 0.2, 0.15, 0.95), sw=(0.6, 0.1, -0.79), grip=(0.3,), er=(0.2, -0.3, -0.93), el=(-0.2, -0.3, -0.93)),
            KS(1.25, "inout", **sov(dz=0.42, yaw=0.3, pitch=-0.08, tuck=0.05), chest=(0.0, -0.24, 0.0), head=(0, -0.28, 0),
              hr=(0.9, 0.15, 0.32, 0.97), hl=(-0.9, 0.15, 0.32, 0.97), sw=(0.6, 0.1, -0.79), grip=(0.3,), er=(0.2, -0.3, -0.93), el=(-0.2, -0.3, -0.93)),
            KS(1.65, "inout", **sov(dz=0.45, yaw=0.3, pitch=-0.06, tuck=0.08), chest=(0.0, -0.2, 0.0), head=(0, -0.22, 0),
              hr=(0.72, 0.3, 0.5, 0.92), hl=(-0.8, 0.25, 0.3, 0.92), sw=(0.6, 0.1, -0.79), grip=(0.3,), er=(0.2, -0.3, -0.93), el=(-0.2, -0.3, -0.93)),
            KS(1.98, "out", **sov(dz=0.4, yaw=0.3, pitch=-0.1, tuck=0.2), chest=(0.0, -0.22, 0.0), head=(0, -0.32, 0),
              hr=(0.32, 0.15, 0.93, 0.98), sw=(0.14, 0.12, 0.98), hl=(-0.85, 0.25, -0.1, 0.88), grip=(0.0,), er=(0.7, -0.2, -0.65), el=(-0.2, -0.3, -0.93)),
            KS(2.56, "inout", **sov(dz=0.36, yaw=0.3, pitch=-0.08, tuck=0.22), chest=(0.0, -0.2, 0.0), head=(0, -0.3, 0),
              hr=(0.32, 0.15, 0.93, 0.98), sw=(0.14, 0.12, 0.98), hl=(-0.85, 0.25, -0.1, 0.88), grip=(0.0,), er=(0.7, -0.2, -0.65), el=(-0.2, -0.3, -0.93)),
            KS(2.72, "in", **sov(dz=-0.03, yaw=0.15, pitch=0.0, tuck=0.15), chest=(-0.05, -0.08, 0.0), head=(0, -0.05, 0),
              hr=(0.6, -0.1, -0.35, 0.9), sw=(0.5, -0.5, -0.7), hl=(-0.65, 0.0, -0.5, 0.86)),
            KS(2.9, "inout", **SOV),
        ],
        cancel=2.75,
        calm=True,
    )

    # ------------------------------------------------------------- Transform_Out
    # The form runs out: she sinks to the floor and the blade comes back to the
    # stance; B2: the free hand comes in to her chest on the way, the burst's
    # opened arms folding back.
    clip(
        "Transform_Out",
        0.62,
        [
            K(0, **SOV),
            K(0.16, "inout", **sov(dz=-0.03, pitch=0.06), chest=(-0.12, 0.05, 0.0), head=(0, -0.06, 0)),
            K(0.34, "out", **{k: BASE[k] for k in ("fl", "fr", "kl", "kr", "hrot")}, hips=(0.0, 0.0, -0.2),
              chest=(-0.15, 0.16, 0.0), hr=(0.32, 0.25, -0.9, 0.86), sw=(0.1, 0.5, -0.86), hl=(-0.1, 0.6, -0.5, 0.55),
              head=(0, 0.14, 0)),
            K(0.62, "inout", **BASE),
        ],
        cancel=0.4,
    )

    # ------------------------------------------------------------- Shift_Out / Shift_In
    # Mid-form shift. Out: a quarter turn down to the floor. In: the katana's
    # rising cut becomes the greatsword's as she lifts off.
    clip(
        "Shift_Out",
        0.45,
        [
            K(0, **SOV),
            K(0.1, "out", **sov(dz=0.04, yaw=-0.3, tuck=0.3), chest=(-0.25, -0.05, 0.0), hr=(0.5, 0.3, -0.3, 0.8),
              sw=(0.5, 0.3, 0.8)),
            K(0.24, "in", **{k: BASE[k] for k in ("fl", "fr", "kl", "kr")}, hips=(0.0, 0.0, -0.22), hrot=(-0.5, 0.16, 0.0),
              chest=(-0.2, 0.14, 0.0), hr=(0.32, 0.35, -0.85, 0.86), sw=(0.0, 0.75, -0.6)),
            K(0.45, "inout", **BASE),
        ],
        cancel=0.3,
    )
    clip(
        "Shift_In",
        0.6,
        [
            K(0, **BASE),
            K(0.1, "out", **P(dict(hips=(0.02, -0.04, -0.22), hrot=(-0.85, 0.2, 0.02)), chest=(-0.35, 0.16, 0.04),
                              hr=(0.7, -0.2, -0.65, 0.85), sw=(0.5, -0.7, -0.5), hl=(-0.3, 0.7, -0.6, 0.7), two=(0.3,),
                              grip=(0.8,))),
            K(0.19, "in", **P(sov(dz=0.02, yaw=0.3, y=0.2, tuck=0.2), chest=(0.15, 0.0, -0.03),
                              hr=(-0.1, 0.97, 0.1, 0.95), sw=(-0.05, 0.9, 0.42), **BOTH)),
            K(0.25, "out", **P(sov(dz=0.05, yaw=0.6, y=0.26, tuck=0.3), chest=(0.5, -0.12, -0.06),
                               hr=(-0.6, 0.5, 0.62, 0.93), sw=(-0.6, 0.1, 0.8))),
            K(0.38, "out2", **P(sov(dz=0.05, yaw=0.66, y=0.28, tuck=0.2), chest=(0.55, -0.14, -0.06),
                                hr=(-0.7, 0.3, 0.65, 0.9), sw=(-0.7, -0.25, 0.67))),
            K(0.6, "inout", **SV(0.28)),
        ],
        events=[("swing", 0.12), ("hit", 0.19), ("swingEnd", 0.3)],
        cancel=0.34,
    )
    timing("Shift_In", [0.19], 0.18, 0.065, 56)

    # ------------------------------------------------------------- Jump
    # The base form's hop. The game throws her up and brings her down (0.77 s in
    # the air); the clip is what her body does in that time.
    AIR = dict(
        hips=(0.0, 0.0, 0.0),
        hrot=(-0.4, -0.06, 0.0),
        chest=(-0.1, -0.1, 0.0),
        fl=(-0.12, 0.2, 0.3, 0.05, 0.5),
        fr=(0.15, -0.12, 0.44, -0.5, 0.95),
        hr=(0.62, 0.05, -0.35, 0.86),
        sw=(0.72, -0.5, 0.4),
        hl=(-0.7, 0.2, 0.1, 0.8),
        grip=(0.2,),
    )
    # B1: at the top she draws into a tight backward tuck, knees to her chest and
    # both arms flung wide, then opens out of it to come down feet first.
    TUCK = dict(hips=(0.0, 0.0, 0.08), hrot=(-0.42, -1.0, 0.0), chest=(-0.1, -0.35, 0.0), head=(0, -0.3, 0),
                fl=(-0.13, 0.36, 0.72, 0.05, 1.1), fr=(0.14, 0.3, 0.8, -0.4, 1.15), kl=(0.3,), kr=(0.35,),
                hr=(0.95, 0.05, 0.3, 0.97), er=(0.3, -0.9, -0.3), sw=(0.55, -0.4, 0.73),
                hl=(-0.95, 0.05, 0.3, 0.97), el=(-0.3, -0.9, -0.3), grip=(0.1,))
    clip(
        "Jump",
        1.0,
        [
            K(0, **AT()),
            K(0.05, "out", hips=(0.0, 0.0, -0.2), hrot=(-0.45, 0.2, 0.0), chest=(-0.15, 0.15, 0.0),
              hr=(0.4, 0.1, -0.88, 0.86), hl=(-0.45, 0.2, -0.85, 0.8), sw=(0.3, -0.8, -0.5)),
            K(0.13, "snap", **AIR),
            K(0.3, "out", **TUCK),
            K(0.44, "inout", **dict(TUCK, hrot=(-0.42, -1.1, 0.0), chest=(-0.1, -0.4, 0.0),
                                     fl=(-0.13, 0.4, 0.76, 0.05, 1.1), fr=(0.14, 0.34, 0.84, -0.4, 1.15))),
            K(0.56, "inout", hips=(0.0, 0.0, 0.0), hrot=(-0.42, -0.25, 0.0), chest=(-0.1, -0.12, 0.0), head=(0, 0, 0),
              fl=(-0.12, 0.24, 0.36, 0.05, 0.6), fr=(0.15, -0.16, 0.5, -0.5, 1.0), kl=(0.12,), kr=(0.2,),
              hr=(0.7, -0.05, -0.15, 0.9), er=(0.35, -0.45, -0.8), hl=(-0.75, 0.1, 0.22, 0.85), el=(-0.35, -0.45, -0.8)),
            K(0.7, "in", hips=(0.0, 0.0, 0.0), hrot=(-0.45, 0.05, 0.0), chest=(-0.15, 0.05, 0.0),
              fl=(-0.14, 0.22, 0.08, 0.05, 0.35), fr=(0.17, -0.26, 0.1, -0.7, 0.4), hr=(0.5, 0.2, -0.6, 0.86),
              sw=(0.5, 0.3, -0.3), hl=(-0.6, 0.35, -0.3, 0.8)),
            K(0.78, "snap", hips=(0.0, 0.0, -0.24), hrot=(-0.45, 0.2, 0.0), chest=(-0.15, 0.18, 0.0),
              fl=STANCE["fl"], fr=STANCE["fr"], hr=(0.36, 0.3, -0.88, 0.86), sw=(-0.3, 0.6, -0.72),
              hl=(-0.5, 0.42, -0.72, 0.78)),
            K(1.0, "inout", **AT()),
        ],
        cancel=0.8,
    )
    # No strike: the centre far outside the clip only lets the foot plants through.
    timing("Jump", [-10.0], 0.0, plants=[("fl", 0, 0.06, 0), ("fr", 0, 0.06, 0), ("fl", 0.78, 0.95, 0.78), ("fr", 0.78, 0.95, 0.78)])

    # ------------------------------------------------------------- Katana_Plunge
    # Both hands on the hilt, point down, driven into the floor as she lands.
    clip(
        "Katana_Plunge",
        0.95,
        [
            # B1: she tips over into a dive, blade first in both hands with the legs
            # trailing, and lands in a low three-point crouch (both feet and the
            # point in the floor) held for 150 ms.
            K(0, **dict(BASE, **AIR)),
            K(0.1, "out", **P(dict(hips=(0.0, 0.0, 0.05), hrot=(-0.25, 0.55, 0.0)), chest=(-0.05, 0.25, 0.0),
                              hr=(-0.05, 0.75, -0.62, 0.8), sw=(0.0, 0.62, -0.78)),
              head=(0, -0.3, 0), fl=(-0.14, -0.2, 0.55, 0.05, 1.0), fr=(0.16, -0.32, 0.68, -0.4, 1.1),
              kl=(0.15,), kr=(0.2,), **BOTH),
            K(0.24, "in2", **P(dict(hips=(0.0, 0.08, 0.0), hrot=(-0.25, 0.7, 0.0)), chest=(-0.05, 0.3, 0.0),
                               hr=(-0.05, 0.7, -0.68, 0.82), sw=(0.0, 0.5, -0.86)),
              fl=(-0.15, -0.12, 0.5, 0.05, 0.9), fr=(0.18, -0.3, 0.62, -0.5, 1.0)),
            K(0.3, "snap", **P(dict(root=(0, 0.2), hips=(0.0, 0.2, -0.55), hrot=(-0.25, 0.48, 0.0)), chest=(-0.05, 0.4, 0.0),
                               hr=(-0.05, 0.55, -0.83, 0.78), sw=(0.0, 0.3, -0.95)),
              head=(0, -0.15, 0), fl=(-0.22, 0.52, 0, 0.1, 0), fr=(0.26, -0.24, 0, -0.8, 0.65), kl=(0.25,), kr=(0.3,)),
            K(0.45, "out2", root=(0, 0.2), hips=(0.0, 0.2, -0.53), hrot=(-0.25, 0.46, 0.0), chest=(-0.05, 0.38, 0.0)),
            K(0.52, "inout", root=(0, 0.2), hips=(0.0, 0.2, -0.45), hrot=(-0.25, 0.38, 0.0), chest=(-0.05, 0.3, 0.0),
              two=(1.0,)),  # A2: both hands stay on the hilt through the plunge
            K(0.74, "inout", hr=(0.2, 0.5, -0.6, 0.84), sw=(-0.2, 0.6, -0.4), two=(0.0,), grip=(0.4,), hl=(-0.5, 0.4, -0.6, 0.78)),
            K(0.95, "inout", **AT(0.2)),
        ],
        events=[("swing", 0.2), ("hit", 0.3), ("swingEnd", 0.4)],
        cancel=0.6,
    )
    timing("Katana_Plunge", [0.3], 0.04, 0.08, 96, plants=[("fl", 0.3, 0.7, 0.3), ("fr", 0.3, 0.66, 0.3)])

    # ------------------------------------------------------------- Katana_Heavy
    # B1: one full turn on the left foot with the blade held level and the arms
    # tight, which feeds a long straight thrust: the body stretched out behind the
    # arm, the rear leg extended, the free arm thrown back. Held 120 ms.
    spin = AT()
    hk = [
        K(0, **spin),
    ]
    coil = P(dict(root=(0, 0), hips=(0.0, -0.02, -0.16), hrot=(-0.1, 0.12, 0.0)), chest=(0.15, 0.1, 0.0),
             hr=(0.25, 0.75, -0.3, 0.5), sw=(0.2, 0.97, 0.0), hl=(-0.3, 0.6, -0.4, 0.5))
    ARMS = ("hr", "sw", "hl")
    hk += [
        K(0.06, "out", **{k: v for k, v in coil.items() if k not in ARMS}, fr=foot("fr", spin, pitch=0.4)),
        K(0.1, "inout", **{k: coil[k] for k in ARMS}, er=(0.6, -0.3, -0.7), el=(-0.6, -0.3, -0.7), grip=(0.6,)),
    ]
    # The spin: the left foot turns on its ball while the right circles it, lifted.
    t0, t1, n = 0.06, 0.25, 10
    yaw0, yaw1 = -0.1, -0.2 - TAU
    lx, ly = STANCE["fl"][0], STANCE["fl"][1]
    rel = (STANCE["fr"][0] - lx, STANCE["fr"][1] - ly)
    for i in range(1, n + 1):
        u = i / n
        bump = math.sin(math.pi * u)
        rx, ry = rot2(rel, (yaw1 - yaw0) * u)
        hk.append(K(t0 + (t1 - t0) * u, "linear",
                    hrot=(yaw0 + (yaw1 - yaw0) * u, 0.12 + 0.05 * bump, -0.06 * bump),
                    hips=(0.0, -0.02 + 0.04 * u, -0.16 - 0.04 * bump),
                    fl=(lx, ly, 0.03 * bump, STANCE["fl"][3] + (yaw1 - yaw0) * u, 0.45 * bump),
                    fr=(lx + rx, ly + ry, 0.14 * bump, STANCE["fr"][3] + (yaw1 - yaw0) * u, 0.4 + 0.3 * bump)))
    hk += [
        # Arms tight and the blade level through the turn (chest frame, so it is carried round).
        K(0.16, "linear", chest=(0.12, 0.1, 0.0), hr=(0.45, 0.5, -0.35, 0.48), sw=(0.35, 0.94, 0.0),
          hl=(-0.45, 0.5, -0.4, 0.5)),
    ]
    cham = P(dict(root=(0, 0.1), hips=(0.0, 0.08, -0.22), hrot=(-0.25 - TAU, 0.18, 0.0)), chest=(-0.2, 0.12, 0.0),
             hr=(0.5, -0.3, -0.2, 0.5), sw=(0.05, 1.0, 0.02), hl=(-0.9, 0.1, -0.3, 0.7))
    yawL = STANCE["fl"][3] + (yaw1 - yaw0)
    hk += [
        K(0.24, "inout", **{k: cham[k] for k in ARMS}, er=(0.6, -0.6, -0.5)),
        K(0.255, "in2", **{k: v for k, v in cham.items() if k not in ARMS}),
        K(0.272, "inout", fl=(lx + (-0.14 - lx) * 0.35, ly + (0.86 - ly) * 0.35, 0.1, yawL, 0.3)),
        K(0.297, "inout", fl=(-0.14, 0.86, 0.035, 0.05 - TAU, 0.1)),
        K(0.315, "linear", **P(dict(root=(0, 0.62), hips=(0.0, 0.66, -0.27), hrot=(-0.2 - TAU, 0.3, 0.0)), chest=(0.45, 0.25, 0.0),
                            hr=(0.03, 1.0, 0.02, 0.94), sw=(0.0, 1.0, 0.02), hl=(-0.45, -0.88, -0.15, 0.95)),
          er=(0.5, -0.2, -0.85), el=(-0.4, -0.3, -0.85), grip=(0.2,), head=(0, -0.05, 0),
          fl=(-0.14, 0.86, 0, 0.05 - TAU, 0), fr=(0.17, -0.26, 0, -0.7 - TAU, 0.6), kl=(0.15,), kr=(0.0,)),
        K(0.43, "out2", **P(dict(root=(0, 0.64), hips=(0.0, 0.69, -0.28), hrot=(-0.2 - TAU, 0.32, 0.0)), chest=(0.48, 0.26, 0.0),
                            hr=(0.03, 1.0, 0.0, 0.95), sw=(0.0, 1.0, 0.0), hl=(-0.45, -0.88, -0.12, 0.95))),
        K(0.62, "inout", fr=(0.17, 0.2, 0.06, -0.7 - TAU, 0.3), hr=(0.45, 0.4, -0.5, 0.85), sw=(0.5, 0.3, -0.5)),
        K(0.82, "inout", **AT(0.64, turns=-1)),
    ]
    clip(
        "Katana_Heavy",
        0.82,
        hk,
        events=[("swing", 0.27), ("hit", 0.31), ("step", 0.31), ("swingEnd", 0.4)],
        cancel=0.5,
        calm=True,
    )
    timing("Katana_Heavy", [0.31], -0.12, 0.075, 84, plants=[("fl", 0.31, 0.56, 0.31)])

    # ------------------------------------------------------------- B2 helpers
    # B2: every Sovereign clip hovers (toes pointed, no standing on the floor;
    # the game holds her 0.16 m up). Inside a chain each stage starts on the
    # pose the last one holds at its cancel point (carry).
    ONE = dict(two=(0.0,), grip=(0.3,))
    LEG = 0.84  # hips above the hanging ankles at rest, in the feet's frame

    def tumble(x=0.0, y=0.0, dz=0.0, yaw=0.0, pitch=0.0, roll=0.0, tuck=0.0, **kw):
        """A hover pose for turns sov() cannot hang the legs under: the feet are
        carried round with the hips, so she can go over and upside down."""
        R = orient(SOV_YAW + yaw, pitch, roll) @ orient(-SOV_YAW)
        hip = Vector((x, y, LEG + dz))
        out = dict(root=(x, y), hips=(x, y, dz + LIFT), hrot=(SOV_YAW + yaw, pitch, roll))
        for key in ("fl", "fr"):
            fx, fy, fz, fyaw, fp = FEET[key]
            v = Vector((fx, fy + 0.3 * tuck, -(LEG - fz) * (1 - 0.45 * tuck)))
            w = hip + R @ v
            out[key] = (w.x, w.y, max(0.0, w.z), fyaw + yaw, 1.0)
        out.update(kw)
        return out

    def lunge(y, yaw=0.0, ddz=0.0):
        """A deep hovering lunge: lead foot reaching forward, rear leg long behind."""
        out = sov(y=y, yaw=yaw, dz=-0.32 + ddz, pitch=0.42)
        ax, ay = rot2((-0.12, 0.5), yaw)
        bx, by = rot2((0.16, -0.78), yaw)
        out.update(fl=(ax, y + ay, 0.03, 0.12 + yaw, 0.6), fr=(bx, y + by, 0.1, -0.35 + yaw, 1.15), kl=(0.2,), kr=(0.25,))
        return out

    def kneel(y, x=0.0):
        """Down on one knee just over the floor, the lead knee up."""
        out = sov(y=y, x=x, dz=-0.48, pitch=0.35)
        out.update(fl=(x - 0.12, y + 0.36, 0.02, 0.12, 0.5), fr=(x + 0.15, y - 0.42, 0.12, -0.35, 1.3), kl=(0.15,), kr=(0.1,))
        return out

    # ------------------------------------------------------------- Sov_Combo_1
    # From the low trailing carry the blade drags back, swings forward along the
    # floor and rises into a straight one-handed thrust; she travels 0.9 m.
    clip(
        "Sov_Combo_1",
        0.7,
        [
            KS(0, **SOV_REST),
            KS(0.1, "inout", **P(sov(y=-0.05, yaw=-0.3, trail=-0.05), chest=(-0.3, 0.06, 0.0),
                                hr=(0.45, -0.45, -0.77, 0.85), sw=(0.3, -0.9, -0.3), hl=(-0.45, 0.3, -0.84, 0.8)), **ONE),
            KS(0.14, "inout", **P(sov(y=0.15, yaw=-0.15, pitch=0.1, trail=0.05), chest=(-0.15, 0.1, 0.0),
                                 hr=(0.4, 0.2, -0.89, 0.88), sw=(0.3, 0.3, -0.9))),
            KS(0.17, "linear", **P(sov(y=0.45, yaw=0.0, pitch=0.16, trail=0.15), chest=(0.0, 0.12, 0.0),
                                  hr=(0.25, 0.75, -0.6, 0.92), sw=(0.15, 0.85, -0.5))),
            KS(0.2, "out", **P(sov(y=0.9, yaw=0.25, pitch=0.22, trail=0.3), chest=(0.3, 0.1, 0.0),
                              hr=(0.0, 1.0, 0.02, 0.96), sw=(0.0, 1.0, 0.05), hl=(-0.75, -0.35, -0.45, 0.9)),
              er=(0.5, -0.2, -0.85), el=(-0.4, -0.3, -0.85)),
            # Held extended for 140 ms.
            KS(0.34, "out2", **P(sov(y=0.93, yaw=0.27, pitch=0.2, trail=0.2), chest=(0.32, 0.1, 0.0),
                                hr=(0.0, 1.0, 0.0, 0.96), sw=(0.0, 1.0, 0.03), hl=(-0.75, -0.3, -0.45, 0.9))),
            KS(0.5, "inout", **P(sov(y=0.93, yaw=0.1, pitch=0.1), chest=(0.1, 0.05, 0.0),
                                hr=(0.4, 0.3, -0.86, 0.88), sw=(0.35, 0.2, -0.9), hl=(-0.45, 0.1, -0.88, 0.85))),
            KS(0.7, "inout", **SV(0.93)),
        ],
        events=[("swing", 0.14), ("hit", 0.2), ("swingEnd", 0.3)],
        cancel=0.36,
        calm=True,
    )
    timing("Sov_Combo_1", [0.2], 0.2, 0.07, 58)

    # ------------------------------------------------------------- Sov_Combo_2
    # The blade is drawn back across the body over the left shoulder, then
    # released in a falling diagonal as the torso turns right through; the rear
    # foot stays where it is.
    s2 = carry("Sov_Combo_1", 0.36)
    rear = s2["fr"]
    clip(
        "Sov_Combo_2",
        0.75,
        [
            KS(0, **s2),
            KS(0.1, "inout", **dict(P(sov(y=0.0, yaw=0.75, trail=-0.05), chest=(0.45, 0.0, -0.05),
                                hr=(-0.6, 0.1, 0.79, 0.8), sw=(-0.45, -0.55, 0.7),
                                hl=(-0.75, -0.4, -0.3, 0.85)), fr=rear), **ONE),
            KS(0.15, "in", **dict(P(sov(y=0.02, yaw=0.9, trail=-0.06), chest=(0.5, -0.03, -0.05),
                              hr=(-0.62, 0.0, 0.79, 0.8), sw=(-0.4, -0.7, 0.6)), fr=rear)),
            KS(0.19, "linear", **dict(P(sov(y=0.15, yaw=0.1, pitch=0.15), chest=(0.05, 0.2, 0.0),
                                  hr=(-0.15, 0.9, 0.4, 0.95), sw=(-0.3, 0.75, 0.6)), fr=rear)),
            KS(0.22, "linear", **dict(P(sov(y=0.25, yaw=-0.6, pitch=0.25), chest=(-0.35, 0.25, 0.05),
                                  hr=(0.4, 0.8, -0.45, 0.96), sw=(0.5, 0.6, -0.62),
                                  hl=(-0.8, 0.1, -0.4, 0.88)), fr=rear)),
            KS(0.27, "out", **dict(P(sov(y=0.28, yaw=-1.35, pitch=0.2), chest=(-0.55, 0.2, 0.06),
                               hr=(0.8, 0.25, -0.55, 0.9), sw=(0.75, -0.2, -0.62)), fr=rear)),
            KS(0.38, "out2", **dict(P(sov(y=0.3, yaw=-1.45, pitch=0.18), chest=(-0.58, 0.18, 0.06),
                                hr=(0.8, 0.15, -0.58, 0.9), sw=(0.7, -0.3, -0.65),
                                hl=(-0.75, 0.45, -0.3, 0.88)), fr=rear)),
            KS(0.5, "inout", fr=sov(y=0.3, yaw=-1.45)["fr"]),
            KS(0.75, "inout", **SV(0.3)),
        ],
        events=[("swing", 0.15), ("hit", 0.22), ("swingEnd", 0.32)],
        cancel=0.38,
        calm=True,
    )
    timing("Sov_Combo_2", [0.22], -0.22, 0.075, 58)

    # ------------------------------------------------------------- Sov_Combo_3
    # The turn the last cut left her in unwinds into a spin: two level arcs at
    # arm's length (the two hits), the gown flaring; she stops side-on with the
    # blade trailing behind her.
    s3 = carry("Sov_Combo_2", 0.38)
    # The guard's own hold: the blade trailing low behind her right hip.
    TRAIL = {k: GUARD[k] for k in ("hr", "sw", "er")}

    # One hand at arm's length, the free arm thrown wide against it; both
    # given in the chest's frame, so the spin carries them round.
    REACH = dict(hr=(0.85, 0.45, 0.02, 0.97), sw=(0.9, 0.42, 0.0), hl=(-0.95, -0.1, 0.1, 0.9), two=(0.0,), grip=(0.3,))

    def whirl(t, ease, yaw, y):
        return KS(t, ease, **sov(y=y, yaw=yaw, dz=0.08, spread=0.08, tuck=0.2), chest=(0.2, 0.0, 0.0), **REACH)

    clip(
        "Sov_Combo_3",
        1.0,
        [
            KS(0, **s3),
            KS(0.08, "inout", **sov(y=0.02, yaw=-1.6, dz=0.03, tuck=0.1), chest=(-0.3, 0.05, 0.0), **REACH),
            whirl(0.14, "in", -0.9, 0.06),
            whirl(0.2, "linear", 0.1, 0.1),
            whirl(0.28, "linear", 1.7, 0.16),
            whirl(0.36, "linear", 3.3, 0.22),
            whirl(0.44, "linear", 4.9, 0.3),
            whirl(0.5, "linear", TAU + 0.1, 0.36),
            KS(0.6, "out", **P(sov(y=0.4, yaw=TAU + 1.2, dz=0.04, spread=0.04), chest=(0.3, 0.0, -0.03),
                              hl=(-0.6, 0.5, -0.6, 0.85)), **TRAIL, **ONE),
            KS(0.76, "out2", **P(sov(y=0.4, yaw=TAU + 1.25, dz=0.03), chest=(0.32, 0.0, -0.03),
                                hl=(-0.62, 0.48, -0.6, 0.85)), **TRAIL),
            KS(1.0, "inout", **SV(0.4, turns=1)),
        ],
        events=[("swing", 0.12), ("hit", 0.2), ("swing", 0.44), ("hit", 0.5), ("swingEnd", 0.58)],
        cancel=0.62,
        calm=True,
    )
    timing("Sov_Combo_3", [0.2, 0.5], 0.1, 0.06, 54)

    # ------------------------------------------------------------- Sov_Combo_4
    # She lifts 0.4 m, the sword back and down in her right hand, the free arm
    # out palm-first at the target, and holds it almost still for half a second
    # while the dome and its volley play.
    s4 = carry("Sov_Combo_3", 0.62)
    DOME = dict(hl=(-0.05, 0.99, 0.12, 1.0))
    clip(
        "Sov_Combo_4",
        1.15,
        [
            KS(0, **s4),
            KS(0.16, "out", **P(sov(y=0.05, yaw=TAU, dz=0.3, pitch=-0.04, tuck=0.15), chest=(0.12, -0.05, 0.0), **DOME), **TRAIL,
              el=(-0.3, -0.4, -0.85), head=(0, -0.05, 0), **dict(ONE, grip=(0.0,))),
            KS(0.3, "inout", **P(sov(y=0.08, yaw=TAU, dz=0.4, pitch=-0.05, tuck=0.15), chest=(0.15, -0.05, 0.0), **DOME)),
            # The dome rises: the open hand gives a small push.
            KS(0.42, "out", **P(sov(y=0.1, yaw=TAU, dz=0.41, pitch=0.0, tuck=0.15), chest=(0.2, 0.0, 0.0),
                               **dict(DOME, hl=(-0.03, 1.0, 0.1, 1.0)))),
            KS(0.82, "inout", **P(sov(y=0.1, yaw=TAU, dz=0.43, pitch=-0.02, tuck=0.16), chest=(0.18, -0.02, 0.0),
                                 **dict(DOME, hl=(-0.04, 0.99, 0.13, 0.99)))),
            KS(0.98, "inout", **sov(y=0.1, yaw=TAU, dz=0.12), hl=GUARD["hl"], grip=(0.25,)),
            KS(1.15, "inout", **SV(0.1, turns=1)),
        ],
        events=[("swing", 0.36), ("hit", 0.42), ("swingEnd", 0.5)],
        cancel=0.62,
        calm=True,
    )
    timing("Sov_Combo_4", [0.42], 0.05, 0.09, 92)

    # ------------------------------------------------------------- Sov_Combo_5
    # She rises 1.8 m, hangs with the blade overhead in both hands, drops in a
    # vertical cut and lands in a deep lunge held 150 ms. The game carries her
    # through the target on this stage, so the travel stays 6 m.
    s5 = carry("Sov_Combo_4", 0.62)
    clip(
        "Sov_Combo_5",
        1.0,
        [
            KS(0, **s5),
            KS(0.07, "linear", **P(sov(y=0.3, yaw=TAU, dz=0.35, pitch=-0.1, tuck=0.45), chest=(0.0, -0.15, 0.0),
                                  hr=(0.4, 0.75, -0.1, 0.85), sw=(0.25, 0.85, 0.45)), head=(0, -0.1, 0), **BOTH),
            KS(0.13, "out", **P(sov(y=2.2, yaw=TAU, dz=1.8, pitch=-0.18, tuck=0.55), chest=(0.0, -0.3, 0.0), **HIGH)),
            # The hang: 75 ms with the blade overhead.
            KS(0.205, "in2", **P(sov(y=2.9, yaw=TAU, dz=1.85, pitch=-0.22, tuck=0.6), chest=(0.0, -0.34, 0.0),
                                hr=(-0.2, 0.02, 0.98, 0.82), sw=(0.0, -0.85, 0.52))),
            KS(0.25, "linear", **P(sov(y=4.4, yaw=TAU, dz=0.9, pitch=0.2, tuck=0.2), chest=(0.0, 0.1, 0.0),
                                  hr=(-0.15, 0.85, 0.5, 0.92), sw=(0.0, 0.95, 0.3))),
            KS(0.27, "linear", **P(sov(y=5.3, yaw=TAU, dz=0.35, pitch=0.35), chest=(0.0, 0.3, 0.0), **CUT)),
            # The landing: a deep lunge, held 150 ms.
            KS(0.3, "out", **P(lunge(6.0, TAU), chest=(0.0, 0.38, 0.0), **PLANTED), head=(0, -0.2, 0)),
            KS(0.45, "out2", **P(lunge(6.0, TAU, -0.02), chest=(0.0, 0.36, 0.0), **PLANTED)),
            KS(0.66, "inout", **sov(y=6.0, yaw=TAU, dz=-0.12), kl=(0.08,), kr=(0.12,)),
            KS(0.8, "inout", kl=(0.04,), kr=(0.1,)),
            KS(1.0, "inout", **SV(6.0, turns=1)),
        ],
        events=[("swing", 0.2), ("hit", 0.25), ("swingEnd", 0.36)],
        cancel=0.66,
        calm=True,
    )
    timing("Sov_Combo_5", [0.25], 0.1, 0.07, 72)

    # ------------------------------------------------------------- Sov_Air_1 / Sov_Air_2
    # Air 1: two fast diagonal cuts while she rises. Air 2: an inverted turn, a
    # short hover with the blade across her body, two crossing cuts thrown out so
    # their paths make an X, and a forward dive into the fall (B2: the rig's
    # knee pole is level, so she tilts no further than a dive; a full flip
    # turns the thighs over in one frame).
    clip(
        "Sov_Air_1",
        0.6,
        [
            KS(0, **SOV),
            KS(0.09, "out", **P(sov(dz=0.07, yaw=-0.4, tuck=0.3), chest=(-0.35, -0.1, 0.05),
                               hr=(0.6, 0.1, 0.79, 0.85), sw=(0.5, -0.3, 0.81)), **BOTH),
            KS(0.14, "linear", **P(sov(y=0.06, dz=0.12, yaw=-0.05, tuck=0.25), chest=(0.0, 0.12, 0.0),
                                  hr=(0.05, 0.9, 0.43, 0.95), sw=(0.05, 0.85, 0.52))),
            KS(0.18, "out", **P(sov(y=0.12, dz=0.18, yaw=0.45, tuck=0.25), chest=(0.4, 0.22, -0.05),
                               hr=(-0.55, 0.6, -0.58, 0.92), sw=(-0.6, 0.45, -0.66))),
            KS(0.22, "inout", **P(sov(y=0.14, dz=0.24, yaw=0.5, tuck=0.3), chest=(0.42, 0.2, -0.05),
                                 hr=(-0.6, 0.5, -0.62, 0.9), sw=(-0.65, 0.3, -0.7))),
            KS(0.26, "linear", **P(sov(y=0.16, dz=0.34, yaw=0.0, tuck=0.35), chest=(0.0, 0.0, 0.0),
                                  hr=(0.05, 0.92, 0.38, 0.95), sw=(0.1, 0.85, 0.5))),
            KS(0.3, "out", **P(sov(y=0.18, dz=0.45, yaw=-0.45, tuck=0.4), chest=(-0.4, -0.15, 0.05),
                              hr=(0.6, 0.35, 0.72, 0.9), sw=(0.55, 0.25, 0.8))),
            KS(0.42, "out2", **P(sov(y=0.18, dz=0.48, yaw=-0.48, tuck=0.4), chest=(-0.42, -0.16, 0.05),
                                hr=(0.62, 0.32, 0.72, 0.9), sw=(0.56, 0.22, 0.8))),
            KS(0.6, "inout", **SV(0.18)),
        ],
        events=[("swing", 0.11), ("hit", 0.18), ("swingEnd", 0.27)],
        cancel=0.32,
        calm=True,
    )
    timing("Sov_Air_1", [0.18], 0.18, 0.065, 56)
    a2 = carry("Sov_Air_1", 0.32)
    tight = P(tumble(dz=0.15, yaw=0.4, pitch=-0.7, tuck=0.5), chest=(0.0, -0.2, 0.0),
              hr=(0.35, 0.3, 0.4, 0.55), sw=(0.3, 0.25, 0.92), hl=(-0.35, 0.3, 0.3, 0.55))
    tight_arms = {k: tight[k] for k in ("hr", "sw", "hl", "chest")}
    # rin-flow: blade more forward, hand further left (was hr=(-0.2, 0.6, 0.2, 0.6), sw=(-0.97, 0.2, 0.1): the wrist bent 98 deg)
    across = dict(hr=(-0.42, 0.55, 0.2, 0.66), sw=(-0.91, 0.38, 0.15), hl=(-0.75, 0.1, 0.35, 0.85), two=(0.0,), grip=(0.3,))
    clip(
        "Sov_Air_2",
        0.85,
        [
            KS(0, **a2),
            KS(0.06, "inout", **tight, two=(0.0,), grip=(0.3,)),
            KS(0.12, "linear", **tumble(dz=0.3, yaw=3.1, pitch=-0.6, tuck=0.5), **tight_arms),
            KS(0.18, "out", **P(tumble(dz=0.32, yaw=TAU, pitch=-0.1, tuck=0.35), chest=(0.0, 0.0, 0.0), **across)),
            KS(0.21, "inout", **P(tumble(dz=0.33, yaw=TAU, pitch=-0.05, tuck=0.3), chest=(0.05, 0.0, 0.0),
                                 **dict(across, hr=(-0.25, 0.55, 0.3, 0.6), sw=(-0.95, 0.15, 0.25)))),
            # Cut one, high left to low right.
            KS(0.25, "linear", **P(tumble(dz=0.33, yaw=TAU - 0.3, pitch=0.1, tuck=0.3), chest=(-0.25, 0.15, 0.03),
                                  hr=(0.4, 0.7, -0.5, 0.95), sw=(0.5, 0.6, -0.6))),
            # Back up the right side, then cut two, high right to low left.
            KS(0.29, "inout", **P(tumble(dz=0.33, yaw=TAU - 0.4, pitch=-0.05, tuck=0.3), chest=(-0.3, -0.05, 0.03),
                                 hr=(0.55, 0.45, 0.65, 0.9), sw=(0.45, 0.25, 0.85))),
            KS(0.33, "linear", **P(tumble(dz=0.32, yaw=TAU, pitch=0.12, tuck=0.3), chest=(0.0, 0.15, 0.0),
                                  hr=(0.0, 0.95, 0.3, 0.96), sw=(0.0, 0.92, 0.4))),
            KS(0.37, "out", **P(tumble(dz=0.3, yaw=TAU + 0.35, pitch=0.2, tuck=0.3), chest=(0.3, 0.2, -0.03),
                               hr=(-0.4, 0.7, -0.5, 0.95), sw=(-0.5, 0.6, -0.6))),
            KS(0.44, "out2", **P(tumble(dz=0.28, yaw=TAU + 0.4, pitch=0.25, tuck=0.35), chest=(0.32, 0.2, -0.03),
                                hr=(-0.42, 0.68, -0.52, 0.94), sw=(-0.52, 0.58, -0.62))),
            # The forward flip into the fall, blade tucked.
            KS(0.54, "in", **tumble(dz=0.25, yaw=TAU, pitch=1.05, tuck=0.6), **{k: tight[k] for k in ("hr", "sw")}),
            KS(0.64, "linear", **tumble(dz=0.15, yaw=TAU, pitch=1.2, tuck=0.5)),
            KS(0.74, "out", **tumble(dz=0.05, yaw=TAU, pitch=0.45, tuck=0.3)),
            KS(0.85, "inout", **SV(0.0, turns=1)),
        ],
        events=[("swing", 0.25), ("hit", 0.3), ("swingEnd", 0.38)],
        cancel=0.5,
        calm=True,
    )
    timing("Sov_Air_2", [0.3], 0.05, 0.08, 84)

    # ------------------------------------------------------------- Sov_Lunge / Sov_Rise
    # Lunge: a low gliding one-handed thrust that covers 5 m, the body stretched
    # flat behind the blade. Rise: the blade swings up and back overhead on a
    # small hop, then comes round in one full-width level cut at chest height as
    # she turns about 200 degrees.
    def flat(y, pitch=1.15):
        out = sov(y=y, pitch=pitch, dz=-0.3)
        out.update(fl=(-0.12, y - 0.95, 0.42, 0.12, 1.2), fr=(0.14, y - 1.05, 0.5, -0.35, 1.25))
        return out

    STRAIGHT = dict(hr=(0.0, 1.0, -0.04, 0.96), sw=(0.0, 1.0, -0.03), hl=(-0.25, -0.95, 0.15, 0.95))
    clip(
        "Sov_Lunge",
        0.6,
        [
            KS(0, **SOV),
            KS(0.09, "out", **P(sov(y=-0.1, yaw=-0.4, pitch=0.2, dz=-0.12, trail=-0.1), chest=(-0.35, 0.15, 0.0),
                               hr=CHAMBER["hr"], sw=CHAMBER["sw"], hl=(-0.3, 0.7, -0.3, 0.7)), two=(0.0,), grip=(0.2,)),
            KS(0.16, "linear", **P(flat(4.2), chest=(0.0, 0.15, 0.0), **STRAIGHT)),
            KS(0.26, "out", **P(flat(5.0, 1.05), chest=(0.0, 0.15, 0.0), **STRAIGHT)),
            KS(0.38, "out2", **P(sov(y=5.0, pitch=0.35, dz=-0.05, trail=0.2), chest=(0.15, 0.08, 0.0),
                                hr=(0.0, 0.95, -0.3, 0.95), sw=(0.05, 0.95, -0.3), hl=(-0.4, -0.8, -0.3, 0.9))),
            KS(0.48, "inout", **sov(y=5.0, pitch=0.15), **{k: GUARD[k] for k in ("hr", "er", "sw", "hl", "el")},
               chest=(0.0, 0.0, 0.0), two=(0.0,)),
            KS(0.6, "inout", **SV(5.0)),
        ],
        events=[("swing", 0.1), ("hit", 0.16), ("swingEnd", 0.26)],
        cancel=0.5,
        calm=True,
    )
    timing("Sov_Lunge", [0.16], 0.08, 0.06, 78)
    sr = carry("Sov_Lunge", 0.5)
    clip(
        "Sov_Rise",
        1.0,
        [
            KS(0, **sr),
            KS(0.06, "out", **P(sov(dz=-0.08, yaw=-0.2, pitch=0.25), chest=(-0.2, 0.25, 0.0),
                               hr=(0.3, 0.6, -0.74, 0.85), sw=(0.2, 0.7, -0.68)), **BOTH),
            KS(0.14, "linear", **P(sov(y=0.05, dz=0.15, pitch=-0.05, tuck=0.3), chest=(0.0, -0.1, 0.0),
                                  hr=(-0.1, 0.6, 0.79, 0.9), sw=(0.0, 0.4, 0.92))),
            KS(0.24, "out", **P(sov(y=0.08, dz=0.25, yaw=-0.3, pitch=-0.15, tuck=0.45), chest=(-0.1, -0.25, 0.0), **HIGH)),
            KS(0.33, "in2", **P(sov(y=0.1, dz=0.2, yaw=-1.5, pitch=0.05, tuck=0.3), chest=(-0.4, 0.02, 0.0),
                               hr=(0.85, -0.4, 0.3, 0.9), sw=(0.55, -0.83, 0.05))),
            KS(0.42, "linear", **P(sov(y=0.2, dz=0.12, yaw=0.15, pitch=0.1, spread=0.06), chest=(0.15, 0.05, 0.0),
                                  hr=(0.1, 0.98, 0.15, 1.0), sw=(0.05, 1.0, 0.05))),
            KS(0.5, "out", **P(sov(y=0.22, dz=0.1, yaw=1.9, pitch=0.08), chest=(0.4, 0.05, -0.05),
                              hr=(-0.8, 0.45, 0.15, 0.95), sw=(-0.9, -0.4, 0.1))),
            KS(0.62, "out2", **P(sov(y=0.22, dz=0.08, yaw=1.95, pitch=0.06), chest=(0.42, 0.04, -0.05),
                                hr=(-0.8, 0.42, 0.12, 0.94), sw=(-0.88, -0.45, 0.08))),
            KS(1.0, "inout", **SV(0.22)),
        ],
        events=[("swing", 0.09), ("hit", 0.14), ("swing", 0.36), ("hit", 0.42), ("swingEnd", 0.5)],
        cancel=0.6,
        calm=True,
    )
    timing("Sov_Rise", [0.14, 0.42], 0.1, 0.055, 60)

    # ------------------------------------------------------------- Sov_Maelstrom
    # Two crossing cuts, high right to low left and high left to low right.
    clip(
        "Sov_Maelstrom",
        0.95,
        [
            KS(0, **SOV),
            KS(0.1, "out", **P(sov(y=-0.05, yaw=-0.5), chest=(-0.4, -0.05, 0.03),
                              hr=(0.6, 0.0, 0.8, 0.85), sw=(0.5, -0.4, 0.77)), **BOTH),
            KS(0.17, "linear", **P(sov(y=0.15, yaw=-0.1, pitch=0.15), chest=(0.0, 0.15, 0.0),
                                  hr=(0.1, 0.9, 0.42, 0.95), sw=(0.1, 0.85, 0.52))),
            KS(0.22, "out", **P(sov(y=0.3, yaw=0.45, pitch=0.25), chest=(0.4, 0.25, -0.05),
                               hr=(-0.55, 0.6, -0.58, 0.92), sw=(-0.6, 0.45, -0.66))),
            KS(0.3, "inout", **P(sov(y=0.3, yaw=0.55, pitch=0.0), chest=(0.45, -0.05, -0.03),
                                hr=(-0.6, 0.0, 0.8, 0.85), sw=(-0.5, -0.4, 0.77))),
            KS(0.41, "linear", **P(sov(y=0.38, yaw=0.05, pitch=0.15), chest=(0.0, 0.15, 0.0),
                                  hr=(-0.1, 0.9, 0.42, 0.95), sw=(-0.1, 0.85, 0.52))),
            KS(0.46, "out", **P(sov(y=0.45, yaw=-0.5, pitch=0.25), chest=(-0.4, 0.25, 0.05),
                               hr=(0.55, 0.6, -0.58, 0.92), sw=(0.6, 0.45, -0.66))),
            KS(0.62, "out2", **P(sov(y=0.46, yaw=-0.55, pitch=0.22), chest=(-0.42, 0.24, 0.05),
                                hr=(0.56, 0.58, -0.6, 0.92), sw=(0.6, 0.42, -0.68))),
            KS(0.95, "inout", **SV(0.46)),
        ],
        events=[("swing", 0.11), ("hit", 0.22), ("swing", 0.36), ("swingEnd", 0.62)],
        cancel=0.7,
        calm=True,
    )
    timing("Sov_Maelstrom", [0.22], 0.0, 0.05, 50)

    # ------------------------------------------------------------- Sov_Tidefall
    # A flying approach round the target: she rises 2.5 m on a curve, turns at
    # the top, dives, and lands on one knee with the blade planted point first,
    # head bowed; held 200 ms before she rises.
    st = carry("Sov_Maelstrom", 0.7)
    FLY = dict(hr=(0.5, -0.5, -0.7, 0.9), sw=(0.35, -0.85, -0.4), hl=(-0.6, -0.3, -0.5, 0.85), two=(0.0,), grip=(0.25,))
    CLIMB = dict(hr=(0.3, 0.6, 0.7, 0.9), sw=(0.2, 0.2, 0.96), hl=(-0.7, 0.3, 0.0, 0.85))
    HIGH1 = dict(hr=(0.15, 0.1, 0.98, 0.9), sw=(0.0, -0.6, 0.8), hl=(-0.8, 0.3, 0.4, 0.9))
    # Planted: the hand forward at her chest, the point slanting down to the floor.
    PLANT1 = dict(hr=(0.1, 0.75, -0.35, 0.75), sw=(0.0, 0.72, -0.69), hl=(-0.55, 0.45, -0.7, 0.7), bend=30.0)
    clip(
        "Sov_Tidefall",
        1.2,
        [
            KS(0, **st),
            KS(0.08, "out", **sov(x=0.5, y=0.1, root=(0.0, 0.1), dz=0.6, yaw=0.7, pitch=0.3, trail=0.3), chest=(0.0, 0.1, 0.0)),
            KS(0.12, "linear", **P(sov(x=0.9, y=0.35, root=(0.0, 0.35), dz=1.2, yaw=1.2, pitch=0.3, trail=0.35),
                                   chest=(0.0, 0.05, 0.0), hr=(0.45, 0.85, -0.25, 0.85), sw=(0.35, 0.8, 0.45),
                                   hl=(-0.6, 0.2, -0.4, 0.8))),
            KS(0.16, "inout", **P(sov(x=1.3, y=0.6, root=(0.0, 0.6), dz=1.9, yaw=1.6, pitch=0.25, roll=-0.2, trail=0.4), chest=(0.0, 0.0, 0.0),
                                 **CLIMB)),
            KS(0.22, "out", **P(sov(x=0.7, y=1.0, root=(0.0, 1.0), dz=2.5, yaw=-0.1, pitch=-0.2, tuck=0.5), chest=(0.0, -0.3, 0.0), **HIGH1),
              head=(0, -0.2, 0)),
            KS(0.29, "in2", **P(sov(x=0.35, y=0.9, root=(0.0, 0.9), dz=1.5, pitch=0.5, tuck=0.35), chest=(0.0, -0.2, 0.0),
                               hr=(0.15, 0.0, 0.99, 0.9), sw=(0.0, -0.85, 0.5), hl=(-0.8, 0.25, 0.45, 0.9))),
            KS(0.33, "linear", **P(sov(x=0.1, y=0.85, root=(0.0, 0.85), dz=0.4, pitch=0.5, tuck=0.2), chest=(0.0, 0.2, 0.0),
                                  hr=(0.05, 0.85, 0.5, 0.95), sw=(0.0, 0.9, 0.4), hl=(-0.8, -0.2, 0.2, 0.85))),
            KS(0.36, "out", **P(kneel(0.8), chest=(0.0, 0.4, 0.0), **PLANT1), head=(0, -0.45, 0)),
            KS(0.56, "out2", **P(kneel(0.8), chest=(0.0, 0.38, 0.0), **PLANT1), head=(0, -0.48, 0)),
            KS(0.85, "inout", **sov(y=0.8, dz=-0.15), head=(0, -0.1, 0), kl=(0.06,), kr=(0.1,)),
            KS(1.2, "inout", **SV(0.8)),
        ],
        events=[("swing", 0.3), ("hit", 0.36), ("swingEnd", 0.46)],
        cancel=0.66,
        calm=True,
    )
    timing("Sov_Tidefall", [0.36], 0.05, 0.09, 100)

    # ------------------------------------------------------------- Skyrend
    # The finisher takes Liberation's flight (coil, ascent, hang, fall and landing)
    # for the body and gives the arms to the greatsword: gathered low, carried
    # overhead through the hang, one diagonal cleave, and (C1) from the landing
    # she rises back into the form's hover rest, where Sov_Idle takes over.
    body = ("root", "hips", "hrot", "fl", "fr", "kl", "kr")
    flight = lambda t: sample("Ultimate_Liberation", t)
    keys = [K(0, **BASE)]
    for i in range(1, 170):
        keys.append(K(i / 60, "linear", **{k: v for k, v in flight(i / 60).items()
                                           if k in body and (i / 60 <= 2.3 or k == "root")}))

    def arms(t, ease, chest, **kw):
        key = P(dict(hrot=flight(t)["hrot"]), chest=chest, **kw)
        del key["hrot"]
        return KS(t, ease, **key)

    def plane(t, chest, v):
        """A stage-space elbow pole in the chest frame at time t."""
        inv = (orient(*flight(t)["hrot"]) @ orient(*chest)).transposed()
        return tuple((inv @ Vector(v)).normalized())

    # The cut's elbow pole: square to the plane the hand sweeps through, on
    # the side a backhand leads with (up and in), the blade trailing the thumb.
    CUTPOLE = (-0.7, 0.18, 0.43)
    keys += [
        # The free hand lifts, palm up, while the blade hangs low at her right.
        arms(0.22, "out", (-0.1, 0.1, 0.0), hr=(0.45, -0.3, -0.84, 0.86), sw=(0.3, -0.75, -0.6),
             hl=(-0.35, 0.6, -0.25, 0.5), head=(0, 0.1, 0), two=(0.0,), grip=(0.25,)),
        arms(0.5, "inout", (-0.05, -0.05, 0.0), hr=(0.48, -0.32, -0.82, 0.86), sw=(0.32, -0.76, -0.57),
             hl=(-0.3, 0.55, 0.45, 0.75), head=(0, -0.12, 0)),
        # The arm thrusts skyward.
        arms(0.8, "out", (0.0, -0.22, 0.0), hr=(0.5, -0.3, -0.81, 0.86), sw=(0.33, -0.76, -0.56),
             hl=(-0.12, 0.12, 0.99, 1.0), head=(0, -0.3, 0)),
        arms(1.1, "inout", (0.0, -0.25, 0.0), hr=(0.5, -0.3, -0.81, 0.86), sw=(0.33, -0.76, -0.56),
             hl=(-0.1, 0.1, 0.99, 1.0), head=(0, -0.32, 0)),
        # Stillness, the blade lowered.
        arms(1.3, "inout", (0.05, 0.0, 0.0), hr=(0.42, -0.15, -0.9, 0.88), sw=(0.3, -0.45, -0.84),
             hl=(-0.45, 0.25, -0.86, 0.8), head=(0, 0.05, 0)),
        arms(1.45, "inout", (0.06, 0.02, 0.0), hr=(0.42, -0.14, -0.9, 0.88), sw=(0.3, -0.43, -0.85),
             hl=(-0.45, 0.27, -0.85, 0.8), head=(0, 0.06, 0)),
        # The blade is drawn low across to her left; one backhand cut rises to
        # high right, the free arm flung the other way.
        arms(1.56, "inout", (0.38, 0.12, 0.03), bend=0.0, hr=(-0.5, 0.45, -0.74, 0.78), sw=(-0.15, -0.75, -0.65),
             hl=(-0.6, 0.35, -0.65, 0.8), head=(0, 0.0, 0)),
        arms(1.62, "linear", (0.2, 0.03, 0.015), bend=0.0, hr=(-0.2, 0.7, -0.32, 0.86), sw=(0.5, -0.4, -0.75)),
        arms(1.667, "out", (0.0, -0.05, 0.0), bend=40.0, hr=(0.1, 0.95, 0.1, 0.96), sw=(0.45, 0.75, 0.5), head=(0, -0.08, 0)),
        arms(1.72, "out", (-0.32, -0.15, -0.04), bend=40.0, hr=(0.55, 0.45, 0.7, 0.95), sw=(0.5, -0.2, 0.85), hl=(-0.85, -0.2, -0.25, 0.88),
             head=(0, -0.15, 0)),
        arms(1.86, "out2", (-0.34, -0.16, -0.04), bend=40.0, hr=(0.56, 0.42, 0.71, 0.95), sw=(0.52, -0.22, 0.83)),
        arms(2.3, "inout", (0.1, 0.25, 0.0), hr=(0.2, 0.6, -0.75, 0.85), sw=(0.0, 0.7, -0.7), head=(0, 0.1, 0),
             hl=(-0.5, 0.3, -0.8, 0.8)),
        KS(2.56, "inout", two=(0.0,), grip=(0.4,)),
        KS(2.84, "inout", **sample("Sov_Idle", 0.0, flight(2.84)["root"][1])),
    ]
    clip(
        "Skyrend",
        2.84,
        keys,
        events=[("swing", 1.58), ("hit", 1.667), ("swingEnd", 1.86)],
        calm=True,
    )
    timing(
        "Skyrend",
        [1.667],
        0.29,
        0.135,
        98,
        flights=combat_timing.FLIGHTS["Ultimate_Liberation"],
        plants=combat_timing.PLANTS["Ultimate_Liberation"],
    )

    # ------------------------------------------------------------- Katana_Skill
    # B1: two crossing diagonal cuts whose lines meet at the target's feet in a V.
    # High right to low centre with a step in; a half step back while both hands
    # take the hilt high on the left; high left to low centre. Then the free hand
    # comes forward, palm to the target, as the third echo blade lands (0.68 s).
    sk0 = AT()
    in1 = dict(root=(0, 0.25), hips=(0.0, 0.28, -0.24), hrot=(-0.25, 0.28, 0.0))
    in2 = dict(root=(0, 0.25), hips=(0.0, 0.28, -0.3), hrot=(-0.7, 0.32, 0.0))
    feet_in = dict(fl=(-0.14, 0.47, 0, 0.05, 0), fr=(0.17, -0.01, 0, -0.7, 0.35))
    clip(
        "Katana_Skill",
        0.95,
        [
            K(0, **sk0),
            K(0.12, "out", **P(dict(root=(0, 0), hips=(0.03, -0.03, -0.12), hrot=(-0.8, 0.05, 0.0)), chest=(-0.3, 0.0, 0.0),
                               hr=(0.55, 0.3, 0.78, 0.86), sw=(0.42, 0.15, 0.9), hl=(-0.5, 0.45, -0.6, 0.7)),
              er=(0.8, 0.0, -0.6), grip=(0.9,), head=(0, -0.05, 0), fr=foot("fr", sk0, pitch=0.35)),
            K(0.17, "in", **P(dict(root=(0, 0.14), hips=(0.0, 0.15, -0.17), hrot=(-0.5, 0.18, 0.0)), chest=(-0.05, 0.15, 0.0),
                              hr=(0.3, 0.8, 0.35, 1.0), sw=(0.2, 0.75, 0.62), hl=(-0.6, 0.2, -0.6, 0.75)),
              fl=(-0.14, 0.36, 0.06, 0.05, -0.2), fr=(0.17, -0.14, 0.05, -0.7, 0.4)),
            K(0.22, "snap", **P(in1, chest=(0.2, 0.3, 0.0), hr=(-0.08, 0.75, -0.6, 1.0), sw=(-0.25, 0.6, -0.76),
                                hl=(-0.75, -0.2, -0.5, 0.8)),
              er=(0.5, -0.3, -0.8), head=(0, -0.15, 0), **feet_in,
              two=(0.0,)),  # rin-flow: the left hand reaches for the hilt from here, not from the start
            # Half step back as both hands take the hilt high on the left.
            K(0.3, "inout", fl=(-0.14, 0.36, 0.07, 0.05, 0.2), fr=(0.17, -0.16, 0.05, -0.7, 0.4)),
            K(0.38, "out", **P(dict(root=(0, 0.02), hips=(0.0, 0.02, -0.14), hrot=(0.05, 0.08, 0.0)), chest=(0.3, 0.0, 0.0),
                               hr=(-0.45, 0.35, 0.82, 0.86), sw=(-0.4, 0.15, 0.9), hl=(-0.5, 0.35, 0.79, 0.82)),
              er=(0.2, -0.3, -0.9), el=(-0.7, -0.2, -0.6), head=(0, -0.05, 0),
              fl=(-0.14, 0.22, 0, 0.05, 0), fr=(0.17, -0.3, 0, -0.7, 0.2), **BOTH),
            K(0.46, "in", **P(dict(root=(0, 0.1), hips=(0.0, 0.12, -0.2), hrot=(-0.25, 0.18, 0.0)), chest=(0.05, 0.15, 0.0),
                              hr=(-0.2, 0.8, 0.4, 1.0), sw=(-0.15, 0.75, 0.64)),
              fl=(-0.14, 0.36, 0.06, 0.05, -0.2), fr=(0.17, -0.16, 0.05, -0.7, 0.4)),
            K(0.52, "snap", **P(in2, chest=(-0.2, 0.32, 0.0), hr=(0.08, 0.75, -0.62, 1.0), sw=(0.25, 0.6, -0.76)),
              head=(0, -0.2, 0), el=(-0.4, -0.4, -0.8), **feet_in),
            K(0.58, "out2", **P(dict(in2, hips=(0.0, 0.28, -0.32)), chest=(-0.22, 0.33, 0.0),
                                hr=(0.08, 0.72, -0.66, 1.0), sw=(0.24, 0.58, -0.78))),
            # The free hand opens toward the target as the Tide blade lands.
            K(0.62, "inout", two=(0.0,), grip=(0.4,)),
            K(0.68, "out", **P(dict(root=(0, 0.25), hips=(0.0, 0.27, -0.27), hrot=(-1.0, 0.18, 0.0)), chest=(-0.25, 0.18, 0.0),
                               hr=(0.55, -0.35, -0.76, 0.9), sw=(0.35, -0.8, -0.48), hl=(0.05, 0.99, 0.1, 1.0)),
              el=(-0.6, -0.4, -0.7), er=(0.4, -0.45, -0.8), grip=(0.0,), head=(0, 0.0, 0)),
            K(0.8, "inout", hips=(0.0, 0.26, -0.24), hl=(0.05, 0.98, 0.12, 0.97)),
            K(0.95, "inout", **AT(0.25)),
        ],
        events=[("swing", 0.15), ("hit", 0.2), ("swing", 0.43), ("hit", 0.5), ("swingEnd", 0.58)],
        cancel=0.62,
        calm=True,
    )
    timing("Katana_Skill", [0.2, 0.5], -0.1, 0.07, 70,
           plants=[("fl", 0, 0.1, 0), ("fr", 0, 0.1, 0), ("fl", 0.22, 0.28, 0.22), ("fl", 0.38, 0.44, 0.38),
                   ("fl", 0.52, 0.9, 0.52), ("fr", 0.52, 0.9, 0.52)])

    # ------------------------------------------------------------- Walk
    # An unhurried walk, blade carried low at her side. One foot is always down:
    # heel first, then flat, then off the ball, the planted foot travelling back
    # in a straight line so the ground speed is (front + back) / (stance * period).
    def walk(name, period=0.98, front=0.33, back=0.37, stance=0.62):
        ball = dict(fl=(0.087, 0.073), fr=(0.071, 0.073))
        keys = {}

        def put(t, ease="linear", **ch):
            t = round(t % period, 4)
            keys.setdefault(t, K(t, ease)).update(ch)

        line = lambda ph: front - (front + back) * ph / stance
        table = [  # phase, y, z, toe-down pitch
            (0.0, front, 0.0, -0.32),
            (0.1, line(0.1), 0.0, 0.0),
            (0.42, line(0.42), 0.0, 0.1),
            (stance, -back, 0.0, 0.7),
            (stance + 0.1, -back + 0.1, 0.075, 0.85),
            (stance + 0.23, 0.04, 0.06, 0.3),
            (0.95, front + 0.02, 0.04, -0.3),
        ]
        for foot, x, off, yaw in (("fl", -0.07, 0.0, 0.07), ("fr", 0.07, 0.5, -0.07)):
            ahead, below = ball[foot]
            for ph, y, z, pitch in table:
                roll = ahead * (1 - math.cos(pitch)) + below * math.sin(pitch) if 0.1 < ph <= stance else 0.0
                put((ph + off) * period, **{foot: (x, y + roll, z, yaw, pitch)})
        n = 16
        for i in range(n):
            a = TAU * i / n  # a = 0: the left heel strikes
            swing = math.cos(a)  # +1 with the left leg forward, so the left arm is back
            put(
                period * i / n,
                root=(0, 0),
                # Lowest with both feet down, highest over the standing leg, and
                # the weight carried over that leg.
                hips=(-0.024 * math.sin(a - 0.5), 0.0, -0.035 - 0.016 * math.cos(2 * a - 0.5)),
                hrot=(-0.07 * swing, 0.04, 0.035 * math.sin(a - 0.4)),
                chest=(0.12 * swing, 0.03, -0.03 * math.sin(a - 0.4)),
                look=(0.0,),
                head=(-0.03 * swing, 0.0, 0),
                kl=(0.05,),
                kr=(0.05,),
                er=(0.4, -0.5, -0.6),
                el=(-0.5, -0.6, -0.5),
                grip=(0.5,),
                two=(0.0,),
                hl=(-0.2, -0.04 - 0.3 * swing, -0.95 + 0.06 * abs(swing), 0.82),
                # rin-grip2: katana ahead, low (was hr (0.32, -0.16 ..), sw (0.42, -0.8, -0.42 ..): trailing)
                hr=(0.26, 0.12 + 0.07 * swing, -0.94, 0.86),
                sw=(-0.2, 0.86, -0.47 + 0.03 * swing),
            )
        clip(
            name,
            period,
            [keys[t] for t in sorted(keys)],
            loop=True,
            lag=dict(chest=0.02, armR=0.04, sword=0.06, head=0.04),
            speed=(front + back) / (stance * period),
            events=[("step", 0.0, dict(foot="l")), ("step", period * 0.5, dict(foot="r"))],
            fade=0.2,
        )

    walk("Walk")

    # ------------------------------------------------------------- Walk_Start / Walk_Stop (C1)
    # Not wired into the game yet. Walk_Start leaves the idle onto the walk's
    # left-heel strike (phase 0): the rear foot stays down and turns square on its
    # ball while the body comes round from bladed to square, and the lead foot
    # takes a short step to the walk's front mark. Walk_Stop starts on that same
    # strike: the weight goes onto the lead foot, the rear foot is brought up into
    # the stance and the arms settle into the idle's carry on the final root.
    idle0 = sample("Idle_Graceful", 0.0)
    walk0 = sample("Walk", 0.0)
    clip(
        "Walk_Start",
        0.3,
        [
            K(0, **idle0),
            # The rear foot is set square under her (lifted, not dragged)...
            K(0.07, "out", hips=(-0.03, -0.02, -0.07), hrot=(-0.35, 0.07, 0.0), chest=(-0.1, 0.06, 0.0),
              fr=(0.12, -0.25, 0.035, -0.4, 0.2), fl=idle0["fl"]),
            K(0.14, "in", fr=walk0["fr"], fl=idle0["fl"]),
            # ...then the lead foot steps out to the walk's front mark.
            K(0.2, "out", hips=(0.0, 0.03, -0.05), hrot=(-0.12, 0.06, 0.0), chest=(0.02, 0.04, 0.0),
              fl=(-0.09, 0.29, 0.04, 0.06, -0.2), fr=walk0["fr"]),
            K(0.3, "in", **walk0),
        ],
        events=[("step", 0.28)],
        cancel=0.0,
    )
    clip(
        "Walk_Stop",
        0.4,
        [
            K(0, **sample("Walk", 0.0)),
            K(
                0.12,
                "out",
                root=(0, 0.06),
                hips=(-0.03, 0.12, -0.05),
                hrot=(-0.1, 0.06, 0.0),
                chest=(0.04, 0.04, 0.0),
                fl=(-0.07, 0.33, 0.0, 0.07, 0.0),
                fr=(0.1, -0.2, 0.06, -0.3, 0.4),
            ),
            K(
                0.26,
                "out",
                root=(0, 0.11),
                hips=(0.0, 0.1, -0.09),
                hrot=(-0.38, 0.06, 0.0),
                chest=(-0.12, 0.07, 0.0),
                fl=(-0.1, 0.33, 0.0, 0.06, 0.0),
                fr=(0.17, -0.15, 0.0, -0.7, 0.0),
            ),
            K(0.4, "inout", **sample("Idle_Graceful", 0.0, 0.11)),
        ],
        events=[("step", 0.24)],
        cancel=0.0,
    )

    # ------------------------------------------------------------- Sov_Glide_Start / Sov_Glide_Stop
    # Into the glide: she gathers under herself, kicks off the air and lies into
    # the wind. Out of it: she rears back against her travel and the legs swing under.
    glide = sample("Sov_Glide", 0.0)
    clip(
        "Sov_Glide_Start",
        0.5,
        [
            K(0, **SOV),
            K(0.14, "out", **sov(dz=-0.07, pitch=-0.1, tuck=0.55), chest=(-0.1, -0.12, 0.0), head=(0, 0.12, 0),
              hr=(0.45, 0.2, -0.75, 0.7), hl=(-0.5, 0.3, -0.7, 0.6)),
            K(0.3, "out", **sov(dz=0.1, pitch=0.3, trail=0.22), chest=(-0.05, 0.16, 0.0), head=(0, -0.18, 0),
              hr=(0.5, -0.6, -0.6, 0.95), hl=(-0.6, -0.6, -0.5, 0.92)),
            K(0.5, "inout", **glide),
        ],
        fade=0.1,
    )
    clip(
        "Sov_Glide_Stop",
        0.45,
        [
            K(0, **glide),
            K(0.16, "out", **sov(dz=0.05, pitch=-0.16, trail=-0.2, tuck=0.35), chest=(-0.1, -0.16, 0.0), head=(0, 0.14, 0),
              hr=(0.7, 0.3, -0.45, 0.85), hl=(-0.8, 0.3, -0.35, 0.82)),
            K(0.45, "inout", **SOV),
        ],
        fade=0.1,
    )

    # ------------------------------------------------------------- Katana_Flourish
    # Put-away after the chain's last cut (A2): the hips turn first and the blade
    # follows a half circle round behind her, comes to rest on the right shoulder
    # for a breath, then lowers into the idle's low carry. No hits; any input
    # leaves it from its first frame (cancel 0).
    rest = sample("Idle_Graceful", 0.0)
    clip(
        "Katana_Flourish",
        1.0,
        [
            K(0, **BASE),
            K(0.18, "out", hrot=(-0.56, 0.04, 0.0), chest=(-0.2, 0.05, 0.0),
              hr=(0.45, 0.35, -0.8, 0.8), sw=(0.15, 0.75, 0.6)),
            K(0.34, "inout", hrot=(-0.5, 0.02, 0.0), chest=(-0.1, 0.02, 0.0),
              hr=(0.45, 0.3, -0.6, 0.62), sw=(0.2, -0.3, 0.93)),
            K(0.5, "out2", hrot=(-0.42, 0.0, 0.0), chest=(-0.05, -0.02, 0.0), head=(0.1, 0.05, 0),
              hr=(0.1, 0.9, -0.3, 0.45), er=(0.2, 0.3, -0.95), sw=(0.1, -0.9, 0.35),
              hl=(-0.2, 0.3, -0.9, 0.7), grip=(0.35,)),
            K(0.64, "inout", chest=(-0.06, -0.04, 0.0), hr=(0.1, 0.88, -0.33, 0.46), sw=(0.1, -0.91, 0.33)),
            K(0.8, "inout", hr=(0.35, -0.05, -0.8, 0.62), er=(0.4, -0.3, -0.85), sw=(0.3, -0.9, -0.15)),
            K(1.0, "inout", **rest),
        ],
        lag=dict(chest=0.02, armR=0.03, sword=0.05, armL=0.05),
        fade=0.15,
        cancel=0.0,
        calm=True,
    )

    # ------------------------------------------------------------- Sov_Flourish
    # Put-away after the Sovereign chain (A2): the point touches the floor beside
    # her right hip, she turns a quarter away from it (round to her left) with the
    # point still down, lifts the blade level across the back of her shoulders,
    # then lets it fall to the trailing carry. Hips lead, the blade lags. The
    # root stays put; only the hips travel. Blade and hands of the first two
    # keys are given in stage space (P), so the planted point holds its place.
    rest = sample("Sov_Idle", 0.0)
    still = dict(root=(0.0, 0.0))
    clip(
        "Sov_Flourish",
        1.3,
        [
            K(0, **SOV),
            K(0.22, "out", **P(dict(sov(dz=-0.02), **still), chest=(0.0, 0.1, 0.0),
                               sw=(0.63, -0.22, -0.74), hr=(0.45, 0.0, -0.88, 0.84), er=(0.4, -0.6, -0.6), hl=(-0.55, 0.0, -0.83, 0.8),
                               grip=(0.2,))),
            K(0.55, "inout", **P(dict(sov(yaw=1.0, x=-0.1, y=0.05), **still), chest=(0.1, 0.05, 0.0),
                                 sw=(0.68, -0.1, -0.72), hr=(0.35, -0.2, -0.9, 0.84), er=(0.4, -0.6, -0.6), hl=(-0.6, 0.2, -0.77, 0.8))),
            K(0.7, "inout", hr=(0.55, -0.35, -0.3, 0.72), er=(0.9, -0.2, -0.2), sw=(0.3, -0.9, -0.3)),
            K(0.8, "inout", hr=(0.55, -0.2, 0.3, 0.55), er=(0.85, -0.2, -0.4), sw=(-0.4, -0.9, 0.2)),
            K(0.96, "out2", **dict(sov(yaw=0.6, dz=0.03), **still), chest=(0.1, -0.04, 0.0),
              head=(0, 0.05, 0), hr=(0.55, -0.3, 0.45, 0.5), er=(0.8, 0.1, -0.5), sw=(-0.95, -0.25, 0.1),
              hl=(-0.3, -0.35, 0.6, 0.5), grip=(0.3,)),
            K(1.3, "inout", **rest),
        ],
        lag=dict(chest=0.03, armR=0.04, sword=0.07, armL=0.06),
        fade=0.18,
        cancel=0.0,
        calm=True,
    )

    # ------------------------------------------------------------- Katana_Combo_1..4
    # B1: the kit's own light chain (the classic Combo_1..4 stay for the showcase).
    # She never returns to neutral inside it: each stage starts on the pose the
    # last one held at its cancel point (carry), and its wind-up grows from there.
    # Hands and blade of the strike keys are given in stage space (P).
    C1, C2, C3, C4 = ("Katana_Combo_%d" % i for i in range(1, 5))

    def mid(a, b, z, pitch=0.4, u=0.5):
        """A foot between two placements, lifted z."""
        return tuple(a[i] + (b[i] - a[i]) * u for i in range(2)) + (z, a[3] + (b[3] - a[3]) * u, pitch)

    def lift(f, z, pitch=0.3):
        """A foot held over its own placement (it rises and sets down straight)."""
        return (f[0], f[1], z, f[3], pitch)

    # Stage 1: a rising diagonal from the left hip to above the right shoulder, one
    # hand, the lead foot stepping in 0.6 m; the chest opens to the right.
    e1 = RS(0.62, -0.5)
    clip(
        C1,
        0.5,
        [
            K(0, **idle0),
            K(0.07, "inout", **P(dict(root=(0, 0), hips=(0.02, -0.03, -0.17), hrot=(-0.1, 0.08, 0.0)), chest=(0.3, 0.1, 0.0),
                                 hr=(-0.45, 0.35, -0.82, 0.62), sw=(-0.55, -0.45, -0.7), hl=(-0.3, 0.4, -0.86, 0.55),
                                 er=(0.6, -0.2, -0.75), grip=(0.8,), fl=idle0["fl"], fr=foot("fr", idle0, pitch=0.35))),
            K(0.12, "linear", **P(dict(root=(0, 0.3), hips=(0.0, 0.3, -0.12), hrot=(-0.5, 0.1, 0.0)), chest=(0.0, 0.08, 0.0),
                                  hr=(0.05, 0.95, -0.2, 1.0), sw=(-0.15, 0.92, -0.35), hl=(-0.6, 0.15, -0.7, 0.75),
                                  er=(0.4, -0.5, -0.75), fl=mid(idle0["fl"], e1["fl"], 0.06, -0.2), fr=mid(idle0["fr"], e1["fr"], 0.05, 0.5))),
            K(0.145, "linear", **{k: v for k, v in P(dict(root=(0, 0.46), hips=(0.0, 0.46, -0.13), hrot=(-0.72, 0.11, -0.015)),
                                                     chest=(-0.15, 0.05, -0.03), hr=(0.35, 0.8, 0.3, 1.0), sw=(0.25, 0.7, 0.67)).items()
                                  if k in ("hr", "sw")}),
            K(0.17, "linear", **P(dict(e1, hips=(0.0, 0.62, -0.14), hrot=(-0.95, 0.12, -0.03)), chest=(-0.3, 0.02, -0.06),
                               hr=(0.55, 0.35, 0.72, 0.95), sw=(0.5, 0.0, 0.86), hl=(-0.75, -0.05, -0.6, 0.8),
                               er=(0.8, 0.0, -0.6), grip=(0.2,), fr=foot("fr", e1, pitch=0.35))),
            K(0.25, "out2", **P(dict(root=(0, 0.62), hips=(0.0, 0.64, -0.13), hrot=(-1.0, 0.1, -0.03)), chest=(-0.33, 0.0, -0.06),
                                hr=(0.58, 0.3, 0.74, 0.94), sw=(0.48, -0.08, 0.87), hl=(-0.78, -0.12, -0.55, 0.82))),
            K(0.36, "inout", hr=(0.5, 0.2, -0.4, 0.85), sw=(0.55, -0.3, -0.55)),
            K(0.33, "inout", fr=lift(e1["fr"], 0.07)),
            K(0.4, "inout", fr=lift(AT(0.62)["fr"], 0.05)),
            K(0.41, "inout", fl=lift(e1["fl"], 0.06)),
            K(0.46, "inout", fl=lift(AT(0.62)["fl"], 0.04)),
            K(0.5, "inout", **AT(0.62)),
        ],
        events=[("swing", 0.1), ("hit", 0.14), ("step", 0.16), ("swingEnd", 0.2)],
        cancel=0.26,
        fade=0.1,
        calm=True,
    )
    timing(C1, [0.14], -0.16, 0.066, 50, plants=[("fl", 0.16, 0.3, 0.16)])

    # Stage 2: from that high pose the blade drops into a low sweep from right to
    # left that skims the floor; the hips sink, the body turns on past side-on
    # (her back shows for an instant) and she ends coiled low on the left.
    s2 = carry(C1, 0.26)
    e2 = RS(0.4, 1.3)
    clip(
        C2,
        0.6,
        [
            K(0, **s2),
            K(0.09, "out", **P(dict(root=(0, 0), hips=(0.03, 0.0, -0.24), hrot=(-1.15, 0.18, 0.0)), chest=(-0.35, 0.14, 0.0),
                               hr=(0.8, 0.15, -0.55, 0.85), sw=(0.8, -0.35, -0.5), hl=(-0.6, 0.4, -0.4, 0.8),
                               er=(0.8, -0.2, -0.5), grip=(0.3,), fr=foot("fr", s2, pitch=0.4))),
            K(0.15, "linear", **P(dict(root=(0, 0.2), hips=(0.0, 0.2, -0.28), hrot=(-0.35, 0.22, 0.0)), chest=(-0.15, 0.25, 0.0),
                              hr=(0.3, 0.85, -0.45, 1.0), sw=(0.3, 0.82, -0.48), hl=(-0.7, -0.1, -0.5, 0.8),
                              fr=mid(s2["fr"], e2["fr"], 0.1, 0.6))),
            K(0.21, "linear", **P(dict(root=(0, 0.38), hips=(-0.02, 0.38, -0.29), hrot=(0.9, 0.24, 0.05)), chest=(0.5, 0.22, 0.05),
                              hr=(-0.4, 0.7, -0.6, 0.95), sw=(-0.7, 0.55, -0.45), hl=(0.3, -0.75, -0.2, 0.85),
                              er=(0.3, -0.6, -0.7), fr=e2["fr"], fl=mid(s2["fl"], e2["fl"], 0.07, 0.4, 0.4))),
            K(0.26, "out", **P(dict(root=(0, 0.4), hips=(-0.04, 0.41, -0.3), hrot=(1.6, 0.2, 0.05)), chest=(0.35, 0.22, 0.05),
                                hr=(-0.55, 0.1, -0.75, 0.85), sw=(-0.55, -0.6, -0.58), hl=(0.4, -0.5, -0.3, 0.85), fl=e2["fl"])),
            K(0.36, "inout", **P(dict(root=(0, 0.4), hips=(-0.03, 0.4, -0.3), hrot=(1.3, 0.2, 0.04)), chest=(0.3, 0.2, 0.04),
                                 hr=(-0.55, 0.05, -0.78, 0.85), sw=(-0.5, -0.62, -0.6), hl=(0.4, -0.5, -0.3, 0.85))),
            K(0.46, "inout", hr=(0.4, 0.2, -0.6, 0.85), sw=(0.3, -0.5, -0.7)),
            K(0.42, "inout", fr=lift(e2["fr"], 0.07)),
            K(0.49, "inout", fr=lift(AT(0.4)["fr"], 0.05)),
            K(0.53, "inout", fr=AT(0.4)["fr"]),
            K(0.51, "inout", fl=lift(e2["fl"], 0.06)),
            K(0.56, "inout", fl=lift(AT(0.4)["fl"], 0.04)),
            K(0.6, "inout", **AT(0.4)),
        ],
        events=[("swing", 0.12), ("hit", 0.17), ("step", 0.2), ("swingEnd", 0.24)],
        cancel=0.36,
        fade=0.12,
        calm=True,
    )
    timing(C2, [0.17], 0.22, 0.085, 56, plants=[("fr", 0.2, 0.4, 0.2), ("fl", 0.26, 0.4, 0.26)])

    # Stage 3: she uncoils into a rising crescent that lifts her onto the balls of
    # her feet, then drives down the target line in a gliding lunge with the blade
    # held out to the side, turning on through it to land with her back to the
    # target. (The game stops every step 1.14 m short of the target, so she turns
    # past it rather than through it.)
    s3 = carry(C2, 0.36)
    e3 = RS(2.2, -math.pi)
    side = dict(hr=(0.95, 0.2, 0.25, 0.97), sw=(0.85, 0.3, 0.42), hl=(-0.9, 0.35, 0.1, 0.9), er=(0.3, -0.9, -0.3), el=(-0.3, -0.9, -0.3))
    clip(
        C3,
        0.85,
        [
            K(0, **s3),
            K(0.07, "out", **P(dict(root=(0, 0), hips=(s3["hips"][0], s3["hips"][1], -0.34), hrot=(1.45, 0.25, 0.0)), chest=(0.35, 0.22, 0.0),
                               hr=(-0.55, 0.0, -0.8, 0.85), sw=(-0.45, -0.65, -0.6))),
            K(0.12, "linear", **P(dict(root=(0, 0.12), hips=(0.0, 0.12, -0.12), hrot=(0.4, 0.1, 0.0)), chest=(0.2, 0.0, 0.0),
                              hr=(-0.05, 0.92, -0.1, 1.0), sw=(-0.1, 0.95, 0.1),
                              fl=foot("fl", s3, pitch=0.6), fr=foot("fr", s3, pitch=0.6))),
            K(0.16, "linear", **P(dict(root=(0, 0.22), hips=(0.0, 0.22, 0.0), hrot=(-0.6, -0.05, -0.03)), chest=(-0.4, -0.1, -0.05),
                               hr=(0.6, 0.35, 0.7, 0.95), sw=(0.55, 0.15, 0.82), hl=(-0.8, 0.1, 0.2, 0.85),
                               er=(0.8, 0.0, -0.6), fl=foot("fl", s3, pitch=0.8), fr=foot("fr", s3, pitch=0.8))),
            K(0.22, "inout", **dict(root=(0, 0.5), hips=(0.0, 0.5, 0.02), hrot=(-1.3, 0.12, -0.05), chest=(-0.1, 0.05, 0.0),
                                 fl=foot("fl", s3, z=0.12, dy=0.35, pitch=0.9, yaw=-1.3), fr=foot("fr", s3, z=0.1, dy=0.25, pitch=0.9, yaw=-2.0),
                                 **side)),
            K(0.3, "linear", root=(0, 1.45), hips=(0.0, 1.45, 0.04), hrot=(-2.3, 0.12, -0.1),
              fl=mid(foot("fl", s3, dy=0.35), e3["fl"], 0.16, 0.9), fr=mid(foot("fr", s3, dy=0.25), e3["fr"], 0.14, 0.9)),
            K(0.35, "inout", fr=lift(e3["fr"], 0.04, 0.4)),
            K(0.395, "inout", fl=lift(e3["fl"], 0.04, 0.3)),
            K(0.36, "out", root=(0, 2.0), hips=(0.0, 2.0, -0.08), hrot=(-3.0, 0.16, -0.08),
              fl=mid(foot("fl", s3, dy=0.35), e3["fl"], 0.08, 0.6, 0.8), fr=e3["fr"]),
            K(0.42, "out2", **dict(e3, hips=(0.0, 2.2, -0.29), hrot=(-3.59, 0.2, -0.05), chest=(-0.15, 0.15, 0.0),
                                   hr=(0.95, -0.2, -0.1, 1.0), sw=(0.88, -0.45, -0.15), hl=(-0.85, 0.4, 0.0, 0.85))),
            K(0.56, "inout", hips=(0.0, 2.2, -0.27), chest=(-0.18, 0.14, 0.0), hr=(0.93, -0.25, -0.15, 0.98), sw=(0.85, -0.5, -0.2)),
            K(0.66, "inout", hr=(0.6, 0.0, -0.6, 0.85), sw=(0.5, -0.3, -0.6)),
            K(0.61, "inout", fr=lift(e3["fr"], 0.08)),
            K(0.68, "inout", fr=lift(AT(2.2, turns=-1)["fr"], 0.06)),
            K(0.72, "inout", fr=AT(2.2, turns=-1)["fr"]),
            K(0.71, "inout", fl=lift(e3["fl"], 0.07)),
            K(0.78, "inout", fl=lift(AT(2.2, turns=-1)["fl"], 0.05)),
            K(0.85, "inout", **AT(2.2, turns=-1)),
        ],
        events=[("swing", 0.1), ("hit", 0.14, dict(scale=0.45, n=0)), ("swing", 0.3), ("hit", 0.36, dict(scale=0.55, n=1)), ("swingEnd", 0.42)],
        cancel=0.56,
        fade=0.12,
        calm=True,
    )
    timing(C3, [0.14, 0.36], -0.19, 0.063, 52, plants=[("fl", 0.42, 0.6, 0.42), ("fr", 0.42, 0.6, 0.42)])

    # Stage 4: a half turn on the lead foot while the blade comes overhead into
    # both hands, a spring and a 60 ms hang at the top, then a vertical cut
    # straight down into a deep knee bend, held 130 ms, and she rises.
    s4 = carry(C3, 0.56)
    e4 = ST(1.2, turns=-1)
    px, py = s4["fl"][0], s4["fl"][1]
    rel = (s4["fr"][0] - px, s4["fr"][1] - py)
    half = rot2(rel, -math.pi / 2)
    full = rot2(rel, -math.pi)
    high = dict(hr=(-0.1, 0.25, 0.97, 0.92), sw=(0.0, -0.25, 0.97))
    clip(
        C4,
        1.1,
        [
            K(0, **s4),
            K(0.1, "in", hrot=(-5.1, 0.15, 0.0), hips=(px, py + 0.1, -0.2), chest=(-0.1, 0.05, 0.0),
              hr=(0.35, 0.25, 0.88, 0.8), sw=(0.25, -0.3, 0.92), hl=(-0.3, 0.3, 0.6, 0.6), er=(0.6, -0.3, -0.7), two=(0.5,), grip=(0.6,),
              fl=(px, py, 0.0, s4["fl"][3] - math.pi / 2, 0.5), fr=(px + half[0], py + half[1], 0.12, s4["fr"][3] - math.pi / 2, 0.6)),
            K(0.2, "out", **P(dict(root=(0, 0), hips=(0.28, -0.4, -0.3), hrot=(-6.6, 0.2, 0.0)), chest=(0.0, 0.1, 0.0),
                              hr=(-0.2, 0.1, 0.97, 0.8), sw=(0.0, -0.55, 0.83), el=(-0.5, -0.3, -0.8),
                              fl=(px, py, 0.0, s4["fl"][3] - math.pi, 0.3), fr=(px + full[0], py + full[1], 0.0, s4["fr"][3] - math.pi, 0.4),
                              **BOTH)),
            K(0.27, "out", **P(dict(root=(0, 0.6), hips=(0.12, 0.6, 0.12), hrot=(-6.6, -0.1, 0.0)), chest=(0.0, -0.15, 0.0),
                               fl=(0.0, 0.7, 0.26, 0.05 - TAU, 0.8), fr=(0.3, 0.2, 0.3, -0.7 - TAU, 0.9), **high)),
            K(0.31, "inout", **P(dict(root=(0, 0.8), hips=(0.06, 0.82, 0.14), hrot=(-6.6, -0.12, 0.0)), chest=(0.0, -0.17, 0.0),
                                 fl=(-0.07, 1.0, 0.22, 0.05 - TAU, 0.7), fr=(0.22, 0.5, 0.28, -0.7 - TAU, 0.8), **high)),
            K(0.37, "inout", **P(dict(e4, hips=(0.0, 1.24, -0.45), hrot=(-6.6, 0.45, 0.0)), chest=(0.0, 0.38, 0.0),
                                hr=(-0.2, 0.8, -0.55, 0.92), sw=(0.0, 0.72, -0.69), kl=(0.3,), kr=(0.3,), head=(0, -0.15, 0), **BOTH)),
            K(0.49, "out2", **P(dict(root=(0, 1.2), hips=(0.0, 1.25, -0.44), hrot=(-6.6, 0.43, 0.0)), chest=(0.0, 0.36, 0.0),
                                hr=(-0.2, 0.55, -0.81, 0.88), sw=(0.0, 0.52, -0.85))),
            K(0.62, "soft", hips=(0.0, 1.23, -0.38), hrot=(-6.62, 0.36, 0.0), chest=(0.0, 0.3, 0.0)),
            K(0.8, "inout", hr=(0.45, 0.2, -0.8, 0.8), sw=(0.2, -0.5, 0.85), two=(0.0,), grip=(0.25,), hl=(-0.5, 0.45, -0.72, 0.78)),
            K(1.1, "inout", **dict(e4, two=(0.0,))),
        ],
        events=[("swing", 0.3), ("hit", 0.34), ("step", 0.36), ("swingEnd", 0.42)],
        cancel=0.5,
        fade=0.1,
        calm=True,
    )
    timing(C4, [0.34], 0.12, 0.093, 84, plants=[("fl", 0.36, 0.62, 0.36), ("fr", 0.36, 0.6, 0.36)])
