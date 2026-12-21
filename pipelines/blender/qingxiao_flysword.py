"""Qingxiao's flying sword: she no longer holds the jian, she directs it.

The sword rides a bone of its own, `sword_ctrl` (child of Root), which carries
the sword mesh and the two bones the game reads the blade from (blade_hilt,
blade_tip). A clip written here keys the body and the flight of the sword on
one timeline:

    sp      where the grip is, metres from the Root (+X her right, +Y ahead, +Z up)
    sd      where the blade points
    sroll   roll about the blade, radians (0: lying flat, the face to the sky and to the
            camera behind her; pi/2: on edge)
    seal_r, seal_l   0 an open hand .. 1 the two-finger sword seal
    gr      curl of the open right hand (the left one keeps `grip`)
    pr, pl  where the palm faces, chest frame (the forearm rolls to it)
    wr, wl  wrist (bend to the palm, bend to the thumb side, twist), radians

In these clips the right arm is solved like the left one: reach and elbow pole,
no blade to hold. Every other clip is untouched and leaves `sword_ctrl` at
rest; the game then keeps the sword in her hand (projects/studio-demo/content/vfx/flysword.ts), so a clip
not redone yet looks as it did.

Hooks: qingxiao.py calls add_bones() after the mocap build and replace() after
the hand-keyed pass, and its solver calls wrist(), finger() and place(). They
are kept by the removed tools/patches/wire-flysword.py (tag patches-frozen). QX_FLYSWORD=0 switches all of it
off: the export is then the hand-held one.

The clips are keyed in the seconds they play at. Length, hit times, cancel
points and damage scale of the four attacks are the ones the game had.
"""
import math
import os

import bpy
from mathutils import Matrix, Quaternion, Vector

import qingxiao_clips as QC
from rig_kit import FPS, K, Ry, _assign_slot, frame, mix, orient, prepare, smooth  # noqa: F401

ON = os.environ.get("QX_FLYSWORD") != "0"
DEBUG = os.environ.get("QX_FLYDEBUG") == "1"

# The point every attack is keyed at: the game moves the far part of the flight
# onto the real target (swordAim in qingxiao-events.json).
AIM = Vector((0.0, 3.6, 1.2))

# name: kind (see rig_kit.prepare)
FLY = {
    "sp": "vec",
    "sd": "dir",
    "sroll": "vec",
    "seal_r": "vec",
    "seal_l": "vec",
    "gr": "vec",
    "pr": "dir",
    "pl": "dir",
    "wr": "vec",
    "wl": "vec",
}


# --------------------------------------------------------------------------- rig
def add_bones(rig):
    """sword_ctrl under Root, at rest where the hand socket is, with the blade
    bones and the sword mesh moved onto it; halo_anchor behind the shoulders."""
    arm = rig.arm
    if not ON or "sword_ctrl" in arm.data.bones:
        return
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm.data.edit_bones
    sock = eb["weapon_socket"]
    ctrl = eb.new("sword_ctrl")
    ctrl.use_connect = False
    ctrl.parent = eb["Root"]
    ctrl.head, ctrl.tail, ctrl.roll = sock.head.copy(), sock.tail.copy(), sock.roll
    ctrl.use_deform = False
    for n in ("blade_hilt", "blade_tip"):
        eb[n].use_connect = False
        eb[n].parent = ctrl
    spine = eb["Spine2"]
    halo = eb.new("halo_anchor")
    halo.use_connect = False
    halo.parent = spine
    # Armature space: -Y is ahead of her.
    halo.head = spine.head + Vector((0.0, 0.17, 0.10))
    halo.tail = halo.head + Vector((0.0, 0.0, 0.08))
    halo.use_deform = False
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in arm.pose.bones:
        pb.rotation_mode = "QUATERNION"
    sword = rig.sword
    basis = sword.matrix_basis.copy()
    sword.parent_bone = "sword_ctrl"
    sword.matrix_parent_inverse = Matrix.Identity(4)
    sword.matrix_basis = basis
    rig._capture()
    rig._capture_arm_rest()
    p = lambda n: tuple(round(x, 3) for x in rig.rest[n].translation)
    print("FLYSWORD bones", len(arm.data.bones), "hips", p("Hips"), "shoulders", p("RightArm"), p("LeftArm"),
          "arm", tuple(round(x, 3) for x in rig.len["RightArm"]), "socket", p("sword_ctrl"))


# --------------------------------------------------------------------------- solver hooks
def wrist(rig, side, sgn, pose, Df, Dc):
    """The hand of a free arm: along the forearm, rolled so the palm faces where
    `pr`/`pl` asks, then bent by `wr`/`wl`."""
    k = side[0].lower()
    if "p" + k not in pose and "w" + k not in pose:
        return Df.copy()
    f0 = rig.arm_rest[side][1]
    # At rest the fingers curl about +Y (see the finger loop in solve): the palm faces this way.
    n0 = Ry(sgn * math.pi / 2) @ f0
    out = Df.copy()
    if "p" + k in pose:
        f = Df @ f0
        want = Dc @ Vector(pose["p" + k])
        want = want - f * want.dot(f)
        if want.length > 1e-4:
            want.normalize()
            cur = Df @ n0
            ang = math.atan2(f.dot(cur.cross(want)), cur.dot(want))
            # While a clip bakes, keep the roll on the branch it was on: near a half turn
            # atan2 wraps from +pi to -pi and the hand would spin round in one frame.
            carry = getattr(rig, "_fly_carry", None)
            if carry is not None:
                was = carry.get(side + "palm")
                if was is not None:
                    ang += 2 * math.pi * round((was - ang) / (2 * math.pi))
                    ang = was + max(-0.9, min(0.9, ang - was))
                ang = max(-2.0, min(2.0, ang))
                carry[side + "palm"] = ang
            out = out @ Quaternion(f0, max(-2.0, min(2.0, ang))).to_matrix()
    if "w" + k in pose:
        bend, dev, twist = pose["w" + k]
        out = out @ Quaternion(f0, twist).to_matrix() @ Ry(sgn * bend) @ Quaternion(n0, dev).to_matrix()
    return out


OPEN_FAN = dict(Index=-0.08, Middle=-0.02, Ring=0.14, Pinky=0.26, Thumb=-0.24)
SEAL = dict(Index=0.03, Middle=0.03, Ring=0.62, Pinky=0.66, Thumb=0.50)
SEAL_FAN = dict(Index=-0.03, Middle=0.03, Ring=0.05, Pinky=0.08, Thumb=0.0)


def finger(pose, side, digit):
    """(curl, fan) of one finger of a hand these clips pose, or None to leave it to the solver."""
    k = side[0].lower()
    if "seal_" + k not in pose:
        return None
    seal = pose["seal_" + k][0]
    g = pose["gr"][0] if side == "Right" and "gr" in pose else pose["grip"][0]
    curl = (0.15 + g * 0.42) if digit == "Thumb" else (0.10 + g * 0.80)
    fan = OPEN_FAN[digit] * (1 - g)
    return curl + (SEAL[digit] - curl) * seal, fan + (SEAL_FAN[digit] - fan) * seal


def place(rig, pose, W):
    """sword_ctrl and the blade bones: flown by sp/sd/sroll, or in her hand."""
    if "sword_ctrl" not in rig.rest:
        return W
    if "sp" in pose:
        sd = Vector(pose["sd"]).normalized()
        # A sword pointing ahead lies flat, its edges to her left and right; any other
        # direction carries that along the shortest turn from there, so a plunge or a
        # level spin does not roll, and the camera behind her sees the face of the blade.
        ahead = Vector((0.0, 1.0, 0.0))
        axis = ahead.cross(sd)
        if axis.length < 1e-5:
            turn = Quaternion((0.0, 0.0, 1.0), 0.0 if sd.y > 0 else math.pi)
        else:
            turn = Quaternion(axis.normalized(), math.atan2(axis.length, ahead.dot(sd)))
        e = Quaternion(sd, pose["sroll"][0]) @ (turn @ Vector((1.0, 0.0, 0.0)))
        S0 = frame(rig.SOCKET_EDGE, rig.SOCKET_BLADE)
        m = (frame(e, sd) @ S0.transposed() @ rig.rot0["sword_ctrl"]).to_4x4()
        m.translation = W["Root"].translation + Vector(pose["sp"])
    else:
        m = W["weapon_socket"].copy()
    W["sword_ctrl"] = m
    for n in ("blade_hilt", "blade_tip"):
        W[n] = m @ rig.local0[n]
    return W


# --------------------------------------------------------------------------- clips
class FlyClip(QC.QClip):
    """A QClip with the channels above. No strike time-warp: the sword makes the
    hit, and it has to stay on the frame the hand sends it."""

    def __init__(self, name, dur, keys, loop=False, stance="Drawn", flight="ground", events=None, plants=None,
                 show=None, shapes=None, **meta):
        body = [{k: v for k, v in key.items() if k not in FLY} for key in keys]
        super().__init__(name, dur, body, loop=loop, stance=stance, flight=flight, events=events, **meta)
        self.fly = {}
        for c, kind in FLY.items():
            tr = [(k["t"], prepare(kind, k[c]), k.get("eases", {}).get(c, k.get("ease", "inout")))
                  for k in sorted(keys, key=lambda k: k["t"]) if c in k]
            if not tr:
                continue
            if loop:
                tr = [(tr[-1][0] - dur, tr[-1][1], tr[-1][2])] + tr + [(tr[0][0] + dur, tr[0][1], tr[0][2])]
            self.fly[c] = tr
        self.plants = plants if plants is not None else QC.Q_PLANTS.get(name, [])
        self.show = show or []  # seconds the sword is seen, [(from, to)]
        self.shapes = shapes or {}

    def fly_value(self, c, t):
        if self.loop:
            t %= self.dur
        tr = self.fly[c]
        if t <= tr[0][0]:
            return tr[0][1]
        for i in range(1, len(tr)):
            if t < tr[i][0]:
                t0, v0, _ = tr[i - 1]
                t1, v1, e = tr[i]
                return mix(FLY[c], v0, v1, QC.q_ease(e, (t - t0) / (t1 - t0)))
        return tr[-1][1]

    def pose(self, t):
        p = {c: self.value(c, t) for c in QC.Q_CHANNELS}
        for c in self.fly:
            p[c] = self.fly_value(c, t)
        p["free"] = True
        for foot, a, b, at in self.plants:
            w_in = min(1.0, (t - a + 0.032) / 0.032) if a > 0.0 else 1.0
            w_out = min(1.0, (b + 0.048 - t) / 0.048) if b < self.dur else 1.0
            w = QC.q_ease("inout", max(0.0, min(w_in, w_out)))
            if w > 0.0:
                x, y, _, yaw, _ = self.value(foot, at)
                p[foot] = tuple(u + (v - u) * w for u, v in zip(p[foot], (x, y, 0.0, yaw, 0.0)))
        return p


def solved(rig, pose):
    """World matrices of a pose written as a clip keys it (plain tuples)."""
    p = {c: prepare(kind, pose[c]) for c, (kind, _) in QC.Q_CHANNELS.items()}
    p.update({c: prepare(kind, pose[c]) for c, kind in FLY.items() if c in pose})
    p["free"] = True
    return rig.solve(p)


class Seq:
    """Keys of one clip, each a whole pose. Besides the channels, a key may give
    hrP / hlP: where the wrist is, metres from the Root; and erW, elW, prW, plW:
    the elbow pole and the palm in her own space instead of the chest's."""

    def __init__(self, rig, base):
        self.rig = rig
        self.cur = dict(base)
        self.keys = []

    def _arm(self, side, key, at):
        rig, cur = self.rig, self.cur
        body = orient(*cur["hrot"]) @ orient(*cur["chest"])
        reach = sum(rig.len[side + "Arm"])
        for _ in range(2):
            origin = solved(rig, cur)[side + "Arm"].translation
            d = Vector(at) - origin
            ext = min(1.0, max(0.25, d.length / reach))
            d = body.transposed() @ d.normalized()
            cur[key] = (d.x, d.y, d.z, ext)

    def at(self, t, ease="inout", eases=None, **kw):
        cur = self.cur
        cur.update({k: v for k, v in kw.items() if k[-1] not in "PW"})
        body = orient(*cur["hrot"]) @ orient(*cur["chest"])
        for k, v in kw.items():
            if k.endswith("W"):
                d = body.transposed() @ Vector(v).normalized()
                cur[k[:-1]] = (d.x, d.y, d.z)
        if "hrP" in kw:
            self._arm("Right", "hr", kw["hrP"])
        if "hlP" in kw:
            self._arm("Left", "hl", kw["hlP"])
        self.keys.append(K(t, ease, eases, **cur))
        return self

    def pose(self):
        return dict(self.cur)


def aimed(sp, back=0.0, at=AIM):
    """(sp, sd) of a sword at `sp` pointing at the target; `back` instead puts
    the grip that far short of the target on the line from `sp`."""
    d = (Vector(at) - Vector(sp)).normalized()
    if back:
        sp = Vector(at) - d * back
    return dict(sp=tuple(sp), sd=tuple(d))


def borrow(clip, channels):
    """The keys of a clip of qingxiao_clips.py for `channels`, as K dicts."""
    out = {}
    for c in channels:
        kind = QC.Q_CHANNELS[c][0]
        for t, v, e in clip.tracks[c]:
            if t < -1e-9 or (clip.loop and t >= clip.dur - 1e-9):
                continue  # the wrapped copies a loop adds
            k = out.setdefault(round(t, 6), dict(t=t, ease="inout", eases={}))
            k[c] = tuple(v[0]) + (v[1],) if kind == "arm" else tuple(v)
            k["eases"][c] = e
    return [out[t] for t in sorted(out)]


BODY = ("root", "hips", "hrot", "chest", "look", "head", "fl", "fr", "kl", "kr")
BACK_HAND = dict(hlP=(-0.03, -0.165, 1.02), elW=(-1.0, -0.35, 0.05), seal_l=(0.0,), grip=(0.42,))


def free_stance(rig, base, drawn):
    """A stance of qingxiao_clips.py with empty hands: left behind the back, the
    right one hanging (Sheathed) or holding the seal before the chest (Drawn)."""
    s = Seq(rig, base)
    if drawn:
        s.at(0.0, hrP=(0.15, 0.25, 1.27), erW=(0.55, -0.30, -0.80), prW=(-1.0, 0.1, 0.0), seal_r=(1.0,), gr=(0.1,),
             **BACK_HAND)
    else:
        s.at(0.0, hrP=(0.27, 0.04, 0.90), erW=(0.25, -1.0, 0.0), seal_r=(0.0,), gr=(0.24,), **BACK_HAND)
    pose = s.pose()
    # Where each palm faces when nothing asks: a clip that turns a palm then has a value to come back to.
    W = solved(rig, pose)
    body = orient(*pose["hrot"]) @ orient(*pose["chest"])
    for side, sgn in (("Right", 1), ("Left", -1)):
        k = "p" + side[0].lower()
        if k not in pose:
            hand = W[side + "Hand"].to_3x3() @ rig.rot0[side + "Hand"].transposed()
            pose[k] = tuple(body.transposed() @ (hand @ (Ry(sgn * math.pi / 2) @ rig.arm_rest[side][1])))
    return pose


def build(rig, prev):
    """The clips redone so far. `prev`: the clips the export already holds, by
    name. The hand-keyed ones among them were retimed once by qingxiao_keyed;
    preparing them again would retime them a second time (retime also moves the
    shared hit and plant tables), and every hit would land late."""
    old = {n: c for n, c in prev.items() if hasattr(c, "tracks")}
    SH = free_stance(rig, QC.SHEATHED, False)
    DR = free_stance(rig, QC.DRAWN, True)
    ARMS = ("hr", "hl", "er", "el", "sw", "grip", "seal_r", "seal_l", "gr", "pr", "pl")
    arms = lambda p: {c: p[c] for c in ARMS if c in p}
    clips = []

    # ---- the two stances: the body as it was, the hands empty.
    for name, stance, tag in (("Idle_Graceful", SH, "Sheathed"), ("Idle_Drawn", DR, "Drawn")):
        src = old[name]
        keys = borrow(src, BODY)
        times = [k["t"] for k in keys]
        for i, t in enumerate(times):
            a = arms(stance)
            if i % 2 and tag == "Drawn":
                # The seal hand breathes with her: a finger's width up and in.
                d = Vector(a["hr"][:3]) + Vector((-0.012, 0.0, 0.018))
                a["hr"] = tuple(d) + (a["hr"][3],)
            keys.append(K(t, "inout", **a))
        clips.append(FlyClip(name, src.dur, keys, loop=True, stance=tag, plants=QC.Q_PLANTS.get(name, [])))

    # ---- the run: the right arm swings as the left one does, half a stride later.
    src = old["Run_Loop"]
    keys = borrow(src, BODY + ("hl", "el", "grip"))
    half = src.dur / 2
    for c, mine in (("hl", "hr"), ("el", "er")):
        for t, v, e in src.tracks[c]:
            if t < -1e-9 or t >= src.dur - 1e-9:
                continue
            d = v[0] if c == "hl" else v
            val = (-d.x, d.y, d.z) + ((v[1],) if c == "hl" else ())
            keys.append(K((t + half) % src.dur, e, **{mine: val}))
    keys.append(K(0.0, "inout", sw=QC.DRAWN["sw"], seal_r=(0.0,), gr=(0.5,), seal_l=(0.0,)))
    clips.append(FlyClip("Run_Loop", src.dur, keys, loop=True, stance=src.stance, events=src.events,
                         plants=QC.Q_PLANTS.get("Run_Loop", []), **src.meta))

    planted = lambda dur: [("fl", 0.0, dur, 0.0), ("fr", 0.0, dur, 0.0)]

    # ---- Stringblade 1: two fingers point, the sword leaves her shoulder and runs the target through.
    dur = 0.70
    s = Seq(rig, SH)
    s.at(0.0, **aimed((0.46, -0.16, 1.50)), sroll=(0.0,))
    s.at(0.09, "out", hips=(0.0, -0.035, -0.046), hrot=(-0.50, 0.02, 0.0), chest=(-0.30, 0.01, 0.0),
         hrP=(0.31, -0.02, 1.46), erW=(0.75, -0.55, -0.35), prW=(-1.0, 0.0, 0.0), seal_r=(1.0,),
         hlP=(-0.20, 0.24, 1.08), elW=(-0.8, -0.5, -0.3), **aimed((0.49, -0.44, 1.56)))
    s.at(0.205, "whip", eases=dict(sp="in"), hips=(0.0, 0.075, -0.088), hrot=(-0.16, 0.06, 0.0),
         chest=(0.10, 0.07, 0.0), head=(0.0, 0.02, 0.0), hrP=(0.10, 0.66, 1.40), erW=(0.6, -0.25, -0.75),
         hlP=(-0.25, -0.13, 0.98), elW=(-1.0, -0.35, 0.05), sp=(0.0, 2.95, 1.22), sd=(0.0, 1.0, -0.02))
    s.at(0.25, "settle", hrP=(0.10, 0.68, 1.40), sp=(0.05, 3.95, 1.22), sd=(0.0, 1.0, 0.0))
    s.at(0.34, "linear", sp=(0.08, 4.10, 1.24))
    s.at(0.52, "inout", hips=(0.0, 0.02, -0.05), hrot=(-0.28, 0.035, 0.0), chest=(-0.04, 0.045, 0.0),
         head=SH["head"], hrP=(0.22, 0.36, 1.16), seal_r=(0.5,), sp=(0.09, 4.13, 1.30), sroll=(0.5,))
    s.at(dur, "inout", **{**SH, **dict(sp=(0.10, 4.15, 1.38), sd=(0.0, 1.0, 0.0), sroll=(1.1,))})
    clips.append(FlyClip("Stringblade_1", dur, s.keys, stance="Sheathed", plants=planted(dur), show=[(0.0, 0.42)],
                         shapes={0: "pierce"}, cancel=0.33725, power=1.124,
                         events=[("guqin", 0.12, dict(pitch=1.0)), ("hit", 0.205, dict(hitstopMs=52))]))

    # ---- Stringblade 2: a level sweep of the hand, the sword turns flat behind the target and cuts back through it.
    dur = 49 / FPS
    spin = lambda deg: (math.cos(math.radians(deg)), math.sin(math.radians(deg)), 0.0)
    s = Seq(rig, DR)
    s.at(0.0, sp=(0.08, 4.10, 1.24), sd=spin(90), sroll=(0.0,))
    s.at(0.05, "inout", sp=(0.10, 4.12, 1.22), sd=spin(84))
    s.at(0.12, "in", hips=(-0.02, 0.02, -0.06), hrot=(-0.20, 0.03, 0.0), chest=(0.30, 0.04, 0.0),
         hrP=(-0.22, 0.40, 1.24), erW=(0.3, -0.4, -0.85), prW=(0.0, 0.0, -1.0), seal_r=(1.0,),
         sp=(0.10, 4.12, 1.20), sd=spin(140))
    s.at(0.19, "linear", hrot=(-0.36, 0.035, 0.0), chest=(-0.04, 0.045, 0.0), hrP=(0.16, 0.52, 1.23),
         erW=(0.5, -0.5, -0.7), sd=spin(200))
    s.at(0.243, "linear", hips=(0.03, 0.03, -0.08), hrot=(-0.55, 0.04, 0.0), chest=(-0.42, 0.05, 0.0),
         hrP=(0.50, 0.30, 1.22), erW=(0.6, -0.6, -0.5), sd=spin(259))
    s.at(0.31, "out", hrP=(0.54, 0.24, 1.21), sp=(0.30, 3.70, 1.20), sd=spin(325))
    s.at(0.44, "inout", hips=(0.01, 0.01, -0.06), hrot=(-0.46, 0.036, 0.0), chest=(-0.24, 0.05, 0.0),
         hrP=(0.36, 0.28, 1.24), sp=(0.68, 2.00, 1.24), sd=spin(420))
    s.at(0.58, "out", sp=(0.72, 1.28, 1.28), sd=spin(450))
    s.at(dur, "inout", **{**DR, **dict(sp=(0.72, 1.20, 1.30), sd=spin(90), sroll=(0.0,))})
    clips.append(FlyClip("Stringblade_2", dur, s.keys, stance="Drawn", plants=planted(dur), show=[(0.0, 0.62)],
                         cancel=0.3120, power=1.114,
                         events=[("guqin", 0.143, dict(pitch=1.125)), ("hit", 0.243, dict(hitstopMs=54))]))

    # ---- Stringblade 3: two pushes from the chest, the second with the other hand; the sword stabs, backs out, stabs again from the other side.
    dur = 0.95
    out1 = (0.62, 0.85, 1.34)
    out2 = (-0.85, 2.20, 1.62)
    s = Seq(rig, DR)
    s.at(0.0, sp=(0.72, 1.20, 1.30), sd=(0.0, 1.0, 0.0), sroll=(0.0,))
    s.at(0.08, "out", hips=(0.0, -0.03, -0.05), hrot=(-0.46, 0.02, 0.0), chest=(-0.20, 0.0, 0.0),
         hrP=(0.13, 0.22, 1.28), erW=(0.6, -0.4, -0.7), prW=(-1.0, 0.0, 0.0), seal_r=(1.0,),
         hlP=(-0.14, 0.24, 1.26), elW=(-0.7, -0.4, -0.6), plW=(1.0, 0.0, 0.0), seal_l=(0.0,), grip=(0.10,),
         **aimed(out1))
    s.at(0.205, "whip", eases=dict(sp="in"), hips=(0.0, 0.06, -0.08), hrot=(-0.20, 0.05, 0.0), chest=(0.08, 0.06, 0.0),
         hrP=(0.14, 0.65, 1.39), erW=(0.6, -0.25, -0.75), **aimed(out1, 0.66))
    s.at(0.275, "inout", hips=(0.0, 0.0, -0.06), hrot=(-0.42, 0.03, 0.0), chest=(-0.26, 0.02, 0.0),
         hrP=(0.15, 0.27, 1.28), erW=(0.6, -0.4, -0.7), hlP=(-0.15, 0.34, 1.30), seal_l=(1.0,), **aimed(out2))
    s.at(0.3755, "whip", eases=dict(sp="in"), hips=(0.0, 0.065, -0.085), hrot=(-0.62, 0.05, 0.0),
         chest=(-0.40, 0.06, 0.0), hrP=(0.20, 0.16, 1.22), seal_r=(0.3,), hlP=(-0.08, 0.67, 1.39),
         elW=(-0.6, -0.25, -0.75), **aimed(out2, 0.62))
    s.at(0.47, "linear", hlP=(-0.08, 0.68, 1.39))
    s.at(0.66, "inout", hips=(0.0, 0.01, -0.055), hrot=(-0.46, 0.04, 0.0), chest=(-0.22, 0.055, 0.0),
         hrP=(0.16, 0.24, 1.26), seal_r=(0.8,), hlP=(-0.20, 0.30, 1.12), seal_l=(0.4,), elW=(-0.8, -0.5, -0.3),
         sp=(-0.42, 2.72, 1.62), sd=(0.25, 0.90, -0.30), sroll=(0.4,))
    s.at(dur, "inout", **{**DR, **dict(sp=(-0.30, 2.80, 1.55), sd=(0.2, 0.95, -0.2), sroll=(0.6,))})
    clips.append(FlyClip("Stringblade_3", dur, s.keys, stance="Drawn", plants=planted(dur), show=[(0.0, 0.66)],
                         shapes={0: "pierce", 1: "pierce"}, cancel=0.4215, power=1.109,
                         events=[("guqin", 0.14, dict(pitch=1.5)), ("hit", 0.205, dict(hitstopMs=48)),
                                 ("volley", 0.2875, dict(count=2, spread=1.5)), ("hit", 0.3755, dict(hitstopMs=54))]))

    # ---- Stringblade 4: the hand goes up and the palm comes down; the sword climbs, hangs, and drives into the floor through the target.
    dur = 1.20
    s = Seq(rig, SH)
    s.at(0.0, sp=(-0.30, 2.80, 1.55), sd=(0.2, 0.95, -0.2), sroll=(0.0,))
    s.at(0.15, "out", hips=(0.0, -0.03, -0.012), hrot=(-0.40, -0.02, 0.0), chest=(-0.20, -0.07, 0.0),
         head=(0.0, -0.22, 0.0), hrP=(0.25, 0.10, 1.97), erW=(0.8, -0.5, 0.0), prW=(0.0, 1.0, 0.2),
         seal_r=(0.0,), gr=(0.04,), hlP=(-0.24, 0.10, 1.02), elW=(-0.9, -0.4, 0.0),
         sp=(0.0, 3.45, 3.60), sd=(0.0, 0.25, -0.97))
    s.at(0.25, "out", hrP=(0.25, 0.08, 2.00), sp=(0.0, 3.60, 4.40), sd=(0.0, 0.0, -1.0))
    s.at(0.335, "whip", eases=dict(sp="in"), hips=(0.0, 0.05, -0.145), hrot=(-0.25, 0.10, 0.0),
         chest=(0.0, 0.17, 0.0), head=(0.0, 0.10, 0.0), hrP=(0.27, 0.48, 1.02), erW=(0.7, -0.6, -0.2),
         prW=(0.0, 0.0, -1.0), sp=(0.0, 3.60, 1.26))
    s.at(0.39, "settle", hips=(0.0, 0.05, -0.155), hrP=(0.27, 0.48, 1.00), sp=(0.0, 3.60, 1.08))
    s.at(0.47, "linear", sp=(0.0, 3.60, 1.09))
    s.at(0.62, "inout", hips=(0.0, 0.02, -0.11), hrot=(-0.30, 0.07, 0.0), chest=(-0.06, 0.10, 0.0),
         head=(0.0, 0.03, 0.0), hrP=(0.47, 0.20, 0.93), erW=(0.8, -0.6, 0.0),
         hlP=(-0.47, 0.20, 0.93), elW=(-0.8, -0.6, 0.0), plW=(0.0, 0.0, -1.0), seal_l=(0.0,), grip=(0.05,))
    s.at(0.90, "linear", hips=(0.0, 0.02, -0.105))
    s.at(dur, "inout", **{**SH, **dict(sp=(0.0, 3.60, 1.09), sd=(0.0, 0.0, -1.0), sroll=(0.0,))})
    clips.append(FlyClip("Stringblade_4", dur, s.keys, stance="Sheathed", plants=planted(dur), show=[(0.0, 0.82)],
                         cancel=0.46725, power=1.112,
                         events=[("guqin", 0.19, dict(pitch=1.6875)), ("hit", 0.335, dict(hitstopMs=66, heavy=True)),
                                 ("volley", 0.3425, dict(count=2, spread=1.55)), ("sheathe", 0.5887)]))
    return clips + moves(old, SH, DR, arms) + attacks(rig, old, SH, DR, arms)


# --------------------------------------------------------------------------- the other clips
# The body of each is the one qingxiao_clips.py / qingxiao_keyed_clips.py keyed
# (legs, hips, chest, root travel, length, events, cancel): only the arms are
# redone, and the attacks get the flight of the sword.

def raw(src, c, t):
    """A channel of an existing clip at t, as a clip keys it."""
    v = src.value(c, t)
    return tuple(v[0]) + (v[1],) if QC.Q_CHANNELS[c][0] == "arm" else tuple(v)


def freed(src, how, **hands):
    """An existing clip with empty hands. how: "mirror" - the right arm does what
    the left one does; "counter" - and swings the other way fore and aft;
    "stride" - half a stride later (loops); "set" - both arms as `hands` says."""
    keys = borrow(src, BODY if how == "set" else BODY + ("hl", "el", "grip"))
    if how == "set":
        keys.append(K(0.0, "inout", **hands))
    else:
        shift = src.dur / 2 if how == "stride" else 0.0
        fore = -0.8 if how == "counter" else 1.0
        for c, mine in (("hl", "hr"), ("el", "er")):
            for t, v, e in src.tracks[c]:
                if t < -1e-9 or (src.loop and t >= src.dur - 1e-9):
                    continue
                d = v[0] if c == "hl" else v
                val = (-d.x, d.y * (fore if c == "hl" else 1.0), d.z) + ((v[1],) if c == "hl" else ())
                keys.append(K((t + shift) % src.dur if src.loop else t, e, **{mine: val}))
        keys.append(K(0.0, "inout", sw=QC.DRAWN["sw"], seal_r=(0.0,), gr=(0.45,), seal_l=(0.0,)))
    return FlyClip(src.name, src.dur, keys, loop=src.loop, stance=src.stance, flight=src.flight, events=src.events,
                   plants=QC.Q_PLANTS.get(src.name, []), **src.meta)


def moves(old, SH, DR, arms):
    """Moving, dodging, being hit, riding the sword: no sword in her hand."""
    out = [freed(old["Sprint_Loop"], "stride")]
    out += [freed(old[n], "counter") for n in ("Run_Start", "Run_Stop", "Turn_Pivot_180")]
    out += [freed(old[n], "mirror") for n in ("Dodge_Ground", "Dodge_Back", "Dodge_Left", "Dodge_Right",
                                               "Hit_React", "Air_Hit_React", "Sword_Dodge")]
    # Riding: the seal before the chest and the other hand behind the back; gliding: both arms trail behind.
    out.append(freed(old["Sword_Flight_Loop"], "set", **arms(DR)))
    trail = dict(arms(SH), hr=(0.34, -0.78, -0.52, 0.96), hl=(-0.34, -0.78, -0.52, 0.96), seal_l=(0.0,), grip=(0.2,), gr=(0.2,))
    for k in ("pr", "pl"):
        trail.pop(k, None)
    out.append(freed(old["Sword_Glide_Loop"], "set", **trail))
    return out


# Where the right wrist goes (metres from the Root), the elbow, the palm, the fingers.
G = dict(
    point=dict(hrP=(0.10, 0.66, 1.40), erW=(0.6, -0.25, -0.75), prW=(-1.0, 0.0, 0.0), seal_r=(1.0,)),
    wind=dict(hrP=(0.31, -0.02, 1.46), erW=(0.75, -0.55, -0.35), prW=(-1.0, 0.0, 0.0), seal_r=(1.0,)),
    up=dict(hrP=(0.25, 0.10, 1.97), erW=(0.8, -0.5, 0.0), prW=(0.0, 1.0, 0.2), seal_r=(0.0,), gr=(0.04,)),
    press=dict(hrP=(0.27, 0.48, 1.02), erW=(0.7, -0.6, -0.2), prW=(0.0, 0.0, -1.0), seal_r=(0.0,), gr=(0.04,)),
    left=dict(hrP=(-0.22, 0.40, 1.24), erW=(0.3, -0.4, -0.85), prW=(0.0, 0.0, -1.0), seal_r=(1.0,)),
    right=dict(hrP=(0.50, 0.30, 1.22), erW=(0.6, -0.6, -0.5), prW=(0.0, 0.0, -1.0), seal_r=(1.0,)),
    down=dict(hrP=(0.22, 0.46, 1.04), erW=(0.8, -0.5, 0.1), prW=(0.0, 0.0, -1.0), seal_r=(1.0,)),
    chest=dict(hrP=(0.15, 0.25, 1.27), erW=(0.55, -0.30, -0.80), prW=(-1.0, 0.1, 0.0), seal_r=(1.0,), gr=(0.1,)),
    palm=dict(hrP=(0.16, 0.60, 1.32), erW=(0.7, -0.5, -0.5), prW=(0.0, 1.0, 0.0), seal_r=(0.0,), gr=(0.02,)),
    low=dict(hrP=(0.47, 0.20, 0.93), erW=(0.8, -0.6, 0.0), prW=(0.0, 0.0, -1.0), seal_r=(0.0,), gr=(0.05,)),
    pluck=dict(hrP=(0.20, 0.50, 1.30), erW=(0.7, -0.5, -0.5), prW=(0.0, 0.3, -1.0), seal_r=(0.0,), gr=(0.15,)),
)


def lefty(g):
    """The same gesture with the other hand."""
    out = {}
    for k, v in g.items():
        if k in ("hrP", "erW", "prW"):
            out[k[0] + "l" + k[2]] = (-v[0],) + tuple(v[1:])
        elif k == "seal_r":
            out["seal_l"] = v
        elif k == "gr":
            out["grip"] = v
    return out


class Over(Seq):
    """Arm keys over the body of an existing clip. The sword is keyed apart
    (the functions below), so a sword key does not also hold the arms."""

    def __init__(self, rig, base, src):
        super().__init__(rig, base)
        self.src, self.base = src, base

    def at(self, t, ease="inout", eases=None, **kw):
        for c in BODY:
            self.cur[c] = raw(self.src, c, t)
        root = solved(self.rig, self.cur)["Root"].translation
        for k in ("hrP", "hlP"):
            if k in kw:
                kw[k] = tuple(Vector(kw[k]) + root)
        return super().at(t, ease, eases, **kw)

    def clip(self, sword, show, small=False, shapes=None):
        src = self.src
        keys = borrow(src, BODY) + [{k: v for k, v in key.items() if k not in BODY} for key in self.keys] + sword
        c = FlyClip(src.name, src.dur, keys, stance=src.stance, flight=src.flight, events=src.events,
                    plants=QC.Q_PLANTS.get(src.name, []), show=show, shapes=shapes, **src.meta)
        c.small = small
        return c


def P(t, sp, sd, ease="inout", roll=None):
    """One key of the sword: where its grip is (metres from the Root) and where it points."""
    k = dict(sp=tuple(sp), sd=tuple(sd))
    if roll is not None:
        k["sroll"] = (roll,)
    return K(max(0.0, t), ease, **k)


def thrust(t, frm, lead=0.115):
    """From `frm` straight through the target at t."""
    d = (AIM - Vector(frm)).normalized()
    return [P(0.0, frm, d, roll=0.0), P(t - lead, Vector(frm) - d * 0.12, d, "out"), P(t, AIM - d * 0.65, d, "in"),
            P(t + 0.045, AIM + d * 0.35, d, "settle"), P(t + 0.16, AIM + d * 0.5, d, "linear")]


def disc(hits, turn, a0=200.0, c=AIM, lead=0.09, tail=0.22):
    """Lying flat and turning about its middle at `c`: `turn` degrees from one cut to the next."""
    spin = lambda a: Vector((math.cos(math.radians(a)), math.sin(math.radians(a)), 0.0))
    at = lambda a: (Vector(c) - spin(a) * 0.62, spin(a))
    out = [P(hits[0] - lead, *at(a0 - turn * 0.7), "in", roll=0.0)]
    out += [P(t, *at(a0 + turn * i), "linear") for i, t in enumerate(hits)]
    out.append(P(hits[-1] + tail, *at(a0 + turn * (len(hits) - 0.2)), "out"))
    return out


def plunge(t, top=4.4, c=AIM):
    """Up over the target, then point first into the floor through it at t."""
    x, y, _ = c
    down = (0.0, 0.0, -1.0)
    return [P(t - 0.21, (x, y - 0.15, top - 0.8), (0.0, 0.25, -0.97), "out", roll=0.0), P(t - 0.085, (x, y, top), down, "out"),
            P(t, (x, y, 1.26), down, "in"), P(t + 0.055, (x, y, 1.08), down, "settle")]


def dive(t, frm, lead=0.13):
    """A slanting fall from `frm` onto the target at t."""
    d = (AIM - Vector(frm)).normalized()
    return [P(0.0, frm, d, roll=0.0), P(t - lead, frm, d, "out"), P(t, AIM - d * 0.75, d, "in"),
            P(t + 0.05, AIM - d * 0.3, d, "settle")]


def slash(t, side, h=1.22, half=1.3, lead=0.10):
    """The blade points ahead and crosses the target sideways at t, toward `side` (+1: her right)."""
    ahead = (0.0, 1.0, 0.0)
    return [P(t - lead, (-side * half, 2.85, h + 0.1), ahead, "in", roll=0.0), P(t, (0.0, 2.95, h), ahead, "linear"),
            P(t + lead, (side * half, 2.85, h - 0.05), ahead, "out")]


def attacks(rig, old, SH, DR, arms):
    out = []
    BACK = BACK_HAND
    both = lambda g: {**G[g], **lefty(G[g])}

    def start(name):
        src = old[name]
        s = Over(rig, SH if src.stance == "Sheathed" else DR, src)
        s.at(0.0, **arms(s.base))  # every channel needs a key at t=0
        return s, [e[1] for e in src.events if e[0] == "hit"]

    def done(s, sword, show, small=False, shapes=None):
        s.at(s.src.dur, **arms(s.base))
        show = [(0.0, show)] if not isinstance(show, list) else show
        out.append(s.clip(sword, [(a, min(b, s.src.dur)) for a, b in show], small, shapes))

    # ---- the two counters: a turn of the wrist, a flick; the sword is a disc at the target, four cuts.
    for name, small in (("Dodge_Counter", False), ("Ephemeral_Dodge_Counter", True)):
        s, h = start(name)
        s.at(h[0] - 0.06, "out", **G["chest"])
        s.at(h[0], "whip", **G["point"])
        s.at(h[1], "linear", **G["left"])
        s.at(h[-1], "linear", **G["right"])
        done(s, disc(h, 120.0, a0=200.0 if not small else 20.0), h[-1] + 0.32, small)

    # ---- Heavy: the hand high, turning; five cuts round the target; then both hands cross before the chest.
    s, h = start("Heavy_Stringblade")
    s.at(0.12, "out", **G["up"])
    s.at(h[2], "linear", **{**G["up"], "hrP": (0.08, 0.20, 1.99)})
    s.at(h[-1], "linear", **G["up"])
    s.at(h[-1] + 0.18, "inout", **G["chest"], **lefty(G["chest"]))
    s.at(s.src.dur - 0.12, "inout", **G["chest"], **lefty(G["chest"]))
    done(s, disc(h, 150.0, lead=0.12), h[-1] + 0.30)

    # ---- Judgement: the hand pulls a string down from above; the sword falls into the ring.
    s, h = start("Severing_Note_Judgement")
    s.at(0.10, "out", **G["up"])
    s.at(h[0], "whip", **G["press"])
    s.at(h[0] + 0.30, "inout", **G["low"])
    done(s, plunge(h[0]), 0.62)

    # ---- Ascendant: two flicks upward; two rising cuts, then the sword slides under her feet.
    s, h = start("Severing_Note_Ascendant")
    mid = (h[0] + h[1]) / 2
    s.at(0.07, "out", **G["down"])
    s.at(h[0], "whip", **G["up"])
    s.at(mid, "inout", **G["point"])
    s.at(h[1], "whip", **G["up"])
    s.at(h[1] + 0.22, "inout", **G["down"])
    rise, top = (0.0, 0.30, 0.95), (0.0, 0.22, 0.98)
    sword = [P(0.0, (0.25, 2.70, 0.45), (0.0, 0.45, 0.9), roll=0.0), P(h[0] - 0.07, (0.10, 3.05, 0.35), rise, "out"),
             P(h[0], (0.0, 3.30, 0.75), rise, "in"), P(h[0] + 0.05, (0.0, 3.45, 1.90), top, "settle"),
             P(mid + 0.01, (-0.25, 3.00, 0.35), rise, "inout"), P(h[1], (0.0, 3.30, 0.80), rise, "in"),
             P(h[1] + 0.05, (0.0, 3.45, 2.10), top, "settle"), P(h[1] + 0.30, (0.0, 0.15, 0.06), (0.0, 1.0, 0.0), "inout")]
    done(s, sword, h[1] + 0.33)

    # ---- in the air: a sweep of one hand, then of the other; the blade turns once through the target.
    s, h = start("MidAir_1")
    s.at(h[0] - 0.09, "out", **G["left"])
    s.at(h[0] + 0.03, "linear", **G["right"])
    done(s, disc(h, 150.0, lead=0.12), h[0] + 0.30, True)
    s, h = start("MidAir_2")
    s.at(h[0] - 0.09, "out", **lefty(G["left"]))
    s.at(h[0] + 0.03, "linear", **lefty(G["right"]))
    done(s, disc(h, -150.0, a0=-20.0, lead=0.12), h[0] + 0.30, True)

    # ---- MidAir 3: two fingers point down; the sword falls aslant onto the target.
    s, h = start("MidAir_3")
    s.at(0.10, "out", **G["wind"])
    s.at(h[0], "whip", **G["down"])
    done(s, dive(h[0], (0.45, 0.20, 2.30)), h[0] + 0.36, shapes={0: "pierce"})

    # ---- Plunge: the palm comes down, the sword drops point first; both hands end low and open.
    s, h = start("Plunge")
    s.at(0.10, "out", **G["up"])
    s.at(h[0], "whip", **G["press"])
    s.at(h[0] + 0.25, "inout", **both("low"))
    done(s, plunge(h[0], 4.2), h[0] + 0.40)

    # ---- Ephemeral 1-4, riding: point; a sweep of the left hand; both palms push; a circle overhead and down.
    s, h = start("Ephemeral_1")
    s.at(h[0] - 0.08, "out", **G["wind"])
    s.at(h[0], "whip", **G["point"])
    done(s, thrust(h[0], (0.46, -0.16, 1.50)), h[0] + 0.28, True, {0: "pierce"})
    s, h = start("Ephemeral_2")
    s.at(h[0] - 0.09, "out", **lefty(G["left"]))
    s.at(h[0] + 0.02, "linear", **lefty(G["right"]))
    done(s, slash(h[0], -1.0), h[0] + 0.28, True)
    s, h = start("Ephemeral_3")
    s.at(h[0] - 0.08, "out", **both("chest"))
    s.at(h[0], "whip", **both("palm"))
    done(s, thrust(h[0], (0.0, 0.62, 1.36)), h[0] + 0.28, True, {0: "pierce"})
    s, h = start("Ephemeral_4")
    s.at(h[0] - 0.12, "out", **G["up"])
    s.at(h[0], "whip", **G["down"])
    done(s, dive(h[0], (0.20, 1.20, 3.20)), h[0] + 0.32, True, {0: "pierce"})

    # ---- Heaven's Reckoning: both hands rise, then press down together; the sword leaves her feet and falls last.
    s, h = start("Heavens_Reckoning")
    s.at(0.20, "out", **both("up"))
    s.at(h[0] - 0.10, "inout", **both("up"))
    s.at(h[0], "whip", **both("press"))
    s.at(h[0] + 0.30, "inout", **both("low"))
    done(s, plunge(h[0], 5.2), [(h[0] - 0.30, h[0] + 0.45)])

    # ---- Intro: the hand goes across, sends the blade, then rises over her head.
    s, h = start("Intro_Tonality_Shift")
    s.at(0.09, "out", **G["left"])
    s.at(h[0], "whip", **G["point"])
    s.at(h[0] + 0.22, "inout", **G["up"])
    done(s, thrust(h[0], (0.46, -0.16, 1.50)), h[0] + 0.30, True, {0: "pierce"})

    # ---- Billows: both hands pluck strings in turn; with each note the blade crosses the target, left, right, left.
    s, h = start("Billows_Beneath_Heaven")
    s.at(h[0] - 0.45, "inout", **both("pluck"))
    for i, t in enumerate(h):
        a = dict(G["pluck"], hrP=(0.20, 0.50, 1.30 + 0.06 * (i % 2)), gr=(0.15 + 0.40 * (i % 2),))
        b = dict(G["pluck"], hrP=(0.20, 0.50, 1.36 - 0.06 * (i % 2)), gr=(0.55 - 0.40 * (i % 2),))
        s.at(t, "linear", **a, **lefty(b))
    s.at(h[-1] + 0.35, "inout", **both("low"))
    sword = [P(h[0] - 0.12, (-1.3, 2.80, 1.30), (0.0, 1.0, 0.0), "in", roll=0.0)]
    for i, t in enumerate(h):
        side = 1.0 if i % 2 == 0 else -1.0
        nxt = h[i + 1] if i + 1 < len(h) else t + 0.2
        sword.append(P(t, (0.0, 2.95, 1.22 + 0.12 * (i % 3 - 1)), (0.0, 1.0, 0.0), "linear"))
        sword.append(P((t + nxt) / 2, (side * 1.3, 2.80, 1.26), (0.0, 1.0, 0.0), "linear"))
    done(s, sword, [(h[0] - 0.30, h[-1] + 0.40)])

    # ---- Parry: the open palm goes out; the sword lies across in front of her and turns a quarter.
    s, _ = start("Parry_Deflect")
    s.at(0.05, "whip", **G["palm"])
    s.at(0.30, "inout", **G["palm"])
    done(s, disc([0.06, 0.20], 75.0, a0=165.0, c=(0.0, 0.95, 1.28), lead=0.06, tail=0.16), 0.34)
    return out


# --------------------------------------------------------------------------- baking
ELBOW_STEP = math.radians(25.0)  # the most the side an elbow bends to may turn about the arm in a frame


def steady_elbows(pose, carry):
    """The side each elbow bends to, kept from one frame to the next. Its pole is
    keyed in her own space; when the body turns fast (the air attacks) the pole can
    sweep across the line of the arm, and the IK would put the elbow on the other
    side in one frame. Here that side turns about the arm by ELBOW_STEP at most."""
    out = None
    for hk, ek in (("hr", "er"), ("hl", "el")):
        d = Vector(pose[hk][0]).normalized()
        pole = Vector(pose[ek])
        side = pole - d * pole.dot(d)
        was = carry.get("bend_" + hk)
        if side.length < 1e-4:
            side = was.copy() if was is not None else Vector((0.0, 0.0, -1.0))
        side.normalize()
        if was is not None:
            prev = (was - d * was.dot(d))
            if prev.length > 1e-4:
                prev.normalize()
                ang = math.atan2(d.dot(prev.cross(side)), prev.dot(side))
                if abs(ang) > ELBOW_STEP:
                    side = Quaternion(d, math.copysign(ELBOW_STEP, ang)) @ prev
                    if out is None:
                        out = dict(pose)
                    out[ek] = (side + d * 0.15).normalized()
        carry["bend_" + hk] = side
    return out if out is not None else pose


def bake(rig, clip):
    """rig.bake, then the sword bone and the fingers on every frame (rig.bake
    keys the fingers only at both ends and knows no sword_ctrl)."""
    rec = []
    solve = rig.solve

    def spy(pose, report=None, carry=None):
        if carry is not None:
            pose = steady_elbows(pose, carry)
        rig._fly_carry = carry
        W = solve(pose, report, carry)
        rig._fly_carry = None
        if carry is not None and "set" in carry:
            if DEBUG and os.environ.get("QX_FLYDEBUG_CLIP") == clip.name:
                f = lambda v: "(" + ",".join(f"{x:+.2f}" for x in v) + ")"
                print(f"FLYVEC f{len(rec)} hr{f(pose['hr'][0])} ext{pose['hr'][1]:.2f} er{f(pose['er'])} "
                      f"hrot{f(pose['hrot'])} chest{f(pose['chest'])}")
            if DEBUG:
                for hk, ek in (("hr", "er"), ("hl", "el")):
                    a = math.degrees(pose[hk][0].angle(pose[ek], 0.0))
                    if a < 30 or a > 150:
                        print(f"FLYDBG {clip.name} f{len(rec)} {hk} arm-to-pole {a:.0f} deg")
            rec.append((pose, W))
        return W

    rig.solve = spy
    try:
        rig.bake(clip)
    finally:
        del rig.solve
    arm, act = rig.arm, clip.action
    arm.animation_data.action = act
    _assign_slot(arm, act)
    fingers = rig.fingers["Left"] + rig.fingers["Right"]
    prev = {}
    for f, (pose, W) in enumerate(rec):
        for n in fingers + (["sword_ctrl"] if "sp" in pose else []):
            m = rig.basis(W, n)
            q = m.to_quaternion()
            if n in prev and prev[n].dot(q) < 0:
                q.negate()
            prev[n] = q
            pb = arm.pose.bones[n]
            pb.rotation_quaternion = q
            pb.keyframe_insert("rotation_quaternion", frame=f, group=n)
            if n == "sword_ctrl":
                pb.location = m.translation
                pb.keyframe_insert("location", frame=f, group=n)
    arm.animation_data.action = None
    clip.rec = rec


def _segment(p, a, b):
    """Distance from point p to the segment a-b."""
    ab = b - a
    u = max(0.0, min(1.0, (p - a).dot(ab) / max(1e-9, ab.length_squared)))
    return (p - (a + ab * u)).length


def events(clip):
    """analyze_qingxiao_clip plus what the game needs to show and aim the sword."""
    QC.Q_PLANTS[clip.name] = list(clip.plants)
    ev = QC.analyze_qingxiao_clip(clip)
    ev["fly"] = True
    if getattr(clip, "meta", {}).get("power"):
        ev["power"] = clip.meta["power"]
    if getattr(clip, "small", False):
        ev["swordSmall"] = True
    if clip.show:
        ev["swordShow"] = [[round(a / clip.dur, 6), round(min(1.0, b / clip.dur), 6)] for a, b in clip.show]
    flown = [(p, W) for p, W in clip.rec if "sp" in p]
    if flown:
        w = []
        for p, _ in clip.rec:
            x, y, _z = p["sp"]
            w.append(round(smooth(0.9, 2.9, math.hypot(x, y)), 3))
        ev["swordAim"] = dict(p=QC._three(AIM), w=w)
        near = 9.0
        for i, hb in enumerate(ev["hitboxWindow"]):
            if i in clip.shapes:
                hb["shape"] = clip.shapes[i]
            f = min(len(clip.rec) - 1, round(hb["start"] * clip.frames))
            W = clip.rec[f][1]
            off = _segment(AIM + W["Root"].translation, W["blade_hilt"].translation, W["blade_tip"].translation)
            if off > 0.25:
                print(f"FLYWARN {clip.name}: at hit {i} the blade is {off:.2f} m from the target")
        for p, W in clip.rec:
            a, b = W["blade_hilt"].translation, W["blade_tip"].translation
            near = min(near, *(_segment(W[n].translation, a, b) for n in ("Hips", "Spine2", "Head")))
        spin = max((clip.rec[i][1]["blade_tip"].translation - clip.rec[i][1]["blade_hilt"].translation).angle(
            clip.rec[i - 1][1]["blade_tip"].translation - clip.rec[i - 1][1]["blade_hilt"].translation, 0.0)
            for i in range(1, len(clip.rec)))
        print(f"FLYCLIP {clip.name:<16s} blade to body >= {near:.2f} m, turns <= {math.degrees(spin) * FPS:.0f} deg/s, "
              f"shown {ev.get('swordShow')}")
    return ev


# Clips not redone yet that keep the sword in her hand while they play; every
# other one of them plays with empty hands and no sword. (share of the clip)
HELD = {"Victory_Sheathe": [[0.0, 0.69]]}
# Mocap clips kept as they are, but for the right hand: open, as it holds nothing.
OPEN = ("Walk", "Jump", "Fall_Loop", "Land_Soft", "Sword_Flight_Takeoff", "Sword_Flight_Land", "Sword_Glide_Start",
        "Sword_Glide_Stop", "Outro_Depart")


def open_hand(rig, clips):
    arm = rig.arm
    W = solved(rig, free_stance(rig, QC.SHEATHED, False))
    pose = {n: rig.basis(W, n).to_quaternion() for n in rig.fingers["Right"]}
    done = []
    for c in clips:
        act = getattr(c, "action", None)
        if c.name not in OPEN or act is None:
            continue
        arm.animation_data.action = act
        _assign_slot(arm, act)
        a, b = (int(round(x)) for x in act.frame_range)
        for n, q in pose.items():
            pb = arm.pose.bones[n]
            pb.rotation_quaternion = q
            for f in range(a, b + 1):
                pb.keyframe_insert("rotation_quaternion", frame=f, group=n)
        arm.animation_data.action = None
        done.append(c.name)
    print(f"FLYSWORD right hand opened in {len(done)} mocap clips: {' '.join(done)}")


def replace(rig, clips, payload, only=None):
    """Bake the clips of build() over the ones they redo; mark in the event
    data when the sword is seen in the others."""
    if not ON:
        return clips, payload
    made = {c.name: c for c in build(rig, {c.name: c for c in clips}) if only is None or c.name in only}
    arm = rig.arm
    out = []
    for old in clips:
        c = made.get(old.name)
        if c is None:
            out.append(old)
            continue
        for tr in [t for t in arm.animation_data.nla_tracks if t.name == c.name]:
            arm.animation_data.nla_tracks.remove(tr)
        if getattr(old, "action", None):
            bpy.data.actions.remove(old.action)
        for pb in arm.pose.bones:
            pb.matrix_basis.identity()
        bake(rig, c)
        was = payload.get(c.name, {})
        payload[c.name] = events(c)
        for k in ("power", "cancel", "speed"):
            if k in was:
                payload[c.name][k] = was[k]
        out.append(c)
    open_hand(rig, out)
    # A bone no action keys is exported as it stands: leave every one at rest.
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
    for name, ev in payload.items():
        if ev.get("fly"):
            continue
        if name in HELD:
            ev["swordShow"] = HELD[name]
        elif ev.get("hitboxWindow"):
            ev["swordShow"] = [[0.0, 1.0]]
    print(f"FLYSWORD {len(made)} clips redone: {' '.join(sorted(made))}")
    return out, payload
