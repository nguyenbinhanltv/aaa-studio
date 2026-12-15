"""Rin combat animation toolkit for headless Blender (bpy).

Authoring space ("character space"): x = Rin's right, y = forward, z = up, metres.
Blender armature space is the same rotated half a turn about z (Rin faces -Y there).

A clip is a list of key poses. Each key sets any of the channels below; a channel
interpolates between the keys that mention it, using the cubic Bezier easing of the
key it is arriving at. solve() turns one pose into world matrices for every bone
(hips and spine by forward kinematics, legs and arms by two-bone IK, the sword hand
by aiming the blade), and bake() writes them as 60 fps keys into a Blender Action.
"""

import bpy, os, math, json
from mathutils import Matrix, Vector, Quaternion

FPS = 60
HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.normpath(os.path.join(HERE, "..", ".."))
# RIN_OUT=<dir> sends a whole export there instead of into the project.
OUT = os.environ.get("RIN_OUT") or os.path.join(HERE, "out")
MC = Matrix.Diagonal((-1, -1, 1, 1))  # armature space <-> character space
MC3 = Matrix.Diagonal((-1, -1, 1))


def Rx(a):
    return Matrix.Rotation(a, 3, "X")


def Ry(a):
    return Matrix.Rotation(a, 3, "Y")


def Rz(a):
    return Matrix.Rotation(a, 3, "Z")


def orient(yaw=0.0, pitch=0.0, roll=0.0):
    """yaw > 0 turns left, pitch > 0 leans forward, roll > 0 leans right."""
    return Rz(yaw) @ Rx(-pitch) @ Ry(roll)


def frame(x, y):
    """Orthonormal basis with columns (x', y, x' cross y); y is kept exactly."""
    y = Vector(y).normalized()
    x = Vector(x)
    x = x - y * x.dot(y)
    if x.length < 1e-6:
        x = Vector((1, 0, 0)) - y * y.x
        if x.length < 1e-6:
            x = Vector((0, 1, 0)) - y * y.y
    x.normalize()
    z = x.cross(y)
    return Matrix((x, y, z)).transposed()


def smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


# --------------------------------------------------------------------------- easing
EASES = {
    "linear": None,
    "in": (0.42, 0.0, 1.0, 1.0),
    "out": (0.0, 0.0, 0.58, 1.0),
    "inout": (0.42, 0.0, 0.58, 1.0),
    "in2": (0.7, 0.0, 0.95, 0.75),  # long hold, late acceleration
    "out2": (0.16, 1.0, 0.3, 1.0),  # arrives fast, long settle
    "inout2": (0.76, 0.0, 0.24, 1.0),  # crisp pose-to-pose
    "snap": (0.05, 0.9, 0.15, 1.0),  # nearly a pop
    "back": (0.34, 1.56, 0.64, 1.0),  # overshoot then settle
    "antic": (0.36, 0.0, 0.66, -0.4),  # dips the wrong way first
    "soft": (0.3, 0.0, 0.4, 1.0),
}


def ease(kind, u):
    if u <= 0:
        return 0.0
    if u >= 1:
        return 1.0
    p = EASES[kind] if isinstance(kind, str) else kind
    if p is None:
        return u
    x1, y1, x2, y2 = p
    s = u
    for _ in range(8):  # Newton on x(s) = u
        x = 3 * (1 - s) ** 2 * s * x1 + 3 * (1 - s) * s * s * x2 + s**3 - u
        d = 3 * (1 - s) ** 2 * x1 + 6 * (1 - s) * s * (x2 - x1) + 3 * s * s * (1 - x2)
        if abs(d) < 1e-6:
            break
        s = min(1.0, max(0.0, s - x / d))
    lo, hi = 0.0, 1.0
    for _ in range(24):  # bisection polish (x is monotonic)
        x = 3 * (1 - s) ** 2 * s * x1 + 3 * (1 - s) * s * s * x2 + s**3
        if abs(x - u) < 1e-6:
            break
        if x < u:
            lo = s
        else:
            hi = s
        s = (lo + hi) / 2
    return 3 * (1 - s) ** 2 * s * y1 + 3 * (1 - s) * s * s * y2 + s**3


# --------------------------------------------------------------------------- channels
# name: (kind, lag group)
CHANNELS = {
    "root": ("vec", "root"),  # (x, y) ground travel of the Root bone
    "hips": ("vec", "hips"),  # (x, y, dz) world position; dz is offset from standing height
    "hrot": ("vec", "hips"),  # (yaw, pitch, roll)
    "chest": ("vec", "chest"),  # (yaw, pitch, roll) relative to hips
    "look": ("vec", "head"),  # (world yaw the head tries to face,)
    "head": ("vec", "head"),  # extra (yaw, pitch, roll)
    "fl": ("vec", "legs"),  # left foot (x, y, z, yaw, toe-down pitch), world
    "fr": ("vec", "legs"),
    "kl": ("vec", "legs"),  # (knee splay,)
    "kr": ("vec", "legs"),
    "hr": ("arm", "armR"),  # sword hand: (dx, dy, dz, extension) from the shoulder, chest frame
    "hl": ("arm", "armL"),
    "er": ("dir", "armR"),  # elbow pole, chest frame
    "el": ("dir", "armL"),
    "sw": ("dir", "sword"),  # blade direction, chest frame (the wrist is solved from it)
    "grip": ("vec", "armL"),  # (left hand finger curl 0..1,)
    "two": ("vec", "armL"),  # (0..1: the left hand takes the grip below the sword hand,)
}
# Channels a clip may leave out, with the value they then hold.
OPTIONAL = {"two": (0.0,)}


# RIN_RAW=1 bakes without the three motion passes below, to compare against.
STEADY = not os.environ.get("RIN_RAW")
# Share of its length at which a limb starts easing into full reach.
SOFT = 0.975 if STEADY else 0.99999
# Most the blade or a hand may sweep in one frame, in degrees. A cut keyed
# faster than this is spread over the frames around it (see Rig.spread).
SNAP = 62.0
# Most the sword hand may roll about the blade in one frame, in degrees.
ROLL = 40.0
# rin-grip: how far the sword arm may turn. The forearm rolls GRIP_LO..GRIP_HI degrees from the
# neutral grip (thumb toward the inside of the elbow), the elbow swivels at most GRIP_SWIVEL_MAX
# off its authored side; past that the blade gives, not the arm. GRIP_SWIVEL weighs a radian of
# swivel against a radian of blade miss (squared).
GRIP_LO, GRIP_HI = -78.0, 90.0
GRIP_SWIVEL, GRIP_SWIVEL_MAX = 0.12, 95.0
GRIP_RATE = 25.0  # rin-grip2: most the forearm may roll in a frame, degrees
GRIP_STEADY = 0.1  # rin-grip2: weight of a frame's forearm roll (rad^2) against the blade's miss
# rin-grip3: Rin's sword arm is solved for a whole clip at once (Rig._grip_path): swivel x roll grid,
# the cheapest path through the clip where each frame's turn costs W x angle^2 and stays under RATE.
GRIP_DP = True
GRIP_DP_PHI, GRIP_DP_ROLL = 2.5, 3.0  # grid steps, degrees
GRIP_DP_PHI_RATE, GRIP_DP_ROLL_RATE = 12.5, 10.0  # most a frame, degrees (rin-flow: was 15)
GRIP_DP_W_PHI, GRIP_DP_W_ROLL = 0.5, 8.0  # weight of a frame's turn, per rad^2
GRIP_CONE = 100.0  # rin-flow: most the blade leaves the forearm line, degrees (was 108: wrist bent 98)
GRIP_DP_END = 4.0
GRIP_DP_JOIN = 3.0  # rin-flow: pull of the clip before's last and the next clip's first (per rad^2)  # first and last frames keep to their own best answer this much harder
# Most the collarbone may swing to bring the guard hand to the handle, in degrees.
REACH = 45.0
# ... and how far it may move in one frame, in degrees.
REACH_STEP = 12.0
# Most a hand may turn in one frame, in degrees: the guard hand always, the sword
# hand in clips marked `calm` (the put-away flourishes).
HAND_STEP = 40.0
# The channels that follow the spread sample time: the turn of the body, the
# arms and the blade. Where the hips are, the feet and the knees keep their own.
ARMS = ("hrot", "chest", "look", "head", "sw", "hr", "er", "hl", "el", "grip", "two")


def vslerp(a, b, t):
    """Great-circle interpolation that also extrapolates (overshooting eases)."""
    axis, angle = a.rotation_difference(b).to_axis_angle()
    return Quaternion(axis, angle * t) @ a


def prepare(kind, value):
    if kind == "vec":
        return tuple(float(x) for x in (value if isinstance(value, (tuple, list)) else (value,)))
    if kind == "arm":
        d = Vector(value[:3]).normalized()
        return (d, float(value[3]))
    if kind == "dir":
        return Vector(value).normalized()
    raise ValueError(kind)


def mix(kind, a, b, t):
    if kind == "vec":
        return tuple(x + (y - x) * t for x, y in zip(a, b))
    if kind == "arm":
        return (vslerp(a[0], b[0], t), a[1] + (b[1] - a[1]) * t)
    return vslerp(a, b, t)


from combat_timing import shape, PLANTS

class Clip:
    def __init__(self, name, dur, keys, loop=False, lag=None, events=None, **meta):
        self.name, self.dur, self.loop = name, dur, loop
        self.lag = lag or {}
        self.events = events or []
        self.meta = meta
        self.frames = round(dur * FPS)
        self.tracks = {}
        keys = sorted(keys, key=lambda k: k["t"])
        for c, (kind, _) in CHANNELS.items():
            tr = []
            for k in keys:
                if c in k:
                    e = k.get("eases", {}).get(c, k.get("ease", "inout"))
                    tr.append((k["t"], prepare(kind, k[c]), e))
            if c in OPTIONAL and (not tr or (not loop and abs(tr[0][0]) > 1e-9)):
                tr = [(0.0, prepare(kind, OPTIONAL[c]), "inout")] + tr
            assert tr, f"{name}: channel {c} is never keyed"
            if loop:  # wrap so every phase has a segment
                first, last = tr[0], tr[-1]
                tr = [(last[0] - dur, last[1], last[2])] + tr + [(first[0] + dur, first[1], first[2])]
            else:
                assert abs(tr[0][0]) < 1e-9, f"{name}: channel {c} has no key at t=0"
            self.tracks[c] = tr

    def value(self, c, t):
        kind, group = CHANNELS[c]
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
                return mix(kind, v0, v1, ease(e, (t - t0) / (t1 - t0)))
        return tr[-1][1]

    def pose(self, t):
        return shape(self,t,{c: self.value(c,t) for c in CHANNELS},ease)


def K(t, ease="inout", eases=None, **channels):
    k = dict(channels)
    k["t"] = t
    k["ease"] = ease
    if eases:
        k["eases"] = eases
    return k


# --------------------------------------------------------------------------- rig
class Rig:
    SOCKET_BLADE = Vector((0.342, 0.94, 0.0)).normalized()  # blade direction at rest (right hand, T-pose)
    SOCKET_EDGE = Vector((0.94, -0.342, 0.0)).normalized()
    GRIP_Z = -0.03  # blade-local z of the grip centre
    # Two-handed grip: where the grip sits in each hand (from the wrist, at rest,
    # character space) and how far down the handle the left hand closes.
    PALM = {"Right": Vector((0.075, 0.0, -0.03)), "Left": Vector((-0.075, 0.0, -0.03))}
    OFFHAND = 0.11
    HILT_Z, TIP_Z = 0.15, 1.19

    def __init__(self):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=os.path.join(PROJECT, "work", "hero-clean.glb"))
        for o in list(bpy.context.scene.objects):
            if o.type == "MESH" and o.parent is None:
                bpy.data.objects.remove(o)  # importer's bone-shape icosphere
        self.arm = next(o for o in bpy.context.scene.objects if o.type == "ARMATURE")
        self.mesh = next(o for o in bpy.context.scene.objects if o.type == "MESH")
        self.arm.name = "Rin"
        self.mesh.name = "Rin_Body"
        self._edit_rig()
        if os.environ.get("RIN_RAW_WEIGHTS"):
            self.weights = 0
        else:
            self._repair_leg("Right")
            self.weights = self._smooth_weights()
        self._capture()
        scene = bpy.context.scene
        scene.render.fps = FPS
        scene.frame_start = 0
        self.arm.animation_data_create()
        self.blade = None

    # Rin's mesh stands with her right foot a step ahead of the left, the knee
    # slightly bent, but the auto-rig put the right knee, ankle and toe straight
    # under the hip, about 18 cm behind the leg they are meant to drive. These
    # are the joints measured from the mesh, in armature space (she faces -Y,
    # Z is up): the centre of the leg at the knee crease, the shin's axis at the
    # ankle, and the toe placed in the shoe as the left one is.
    RIGHT_LEG = dict(
        knee=(-0.058, -0.222, 0.600),
        ankle=(-0.019, -0.208, 0.136),
        toe=(-0.012, -0.279, 0.063),
        tip=(-0.008, -0.323, 0.063),
    )

    def _repair_leg(self, side):
        """Rebuild how one leg's skin is shared between thigh, shin, foot and toe.

        With the right leg's joints far from its mesh (see RIGHT_LEG), the
        auto-rig could only smear that leg's weights: the shin is one long
        gradient from thigh to toe and the foot bone holds nothing, so the leg
        bent like a hose. Once the joints are back inside the leg, each vertex
        keeps the total it gives to this leg and that total is dealt out again
        by where the vertex sits along the chain: a short blend across the knee,
        one across the ankle, and the toe bone takes only the tip."""
        ob, me, bones, M = self.mesh, self.mesh.data, self.arm.data.bones, self.arm.matrix_world
        order = [side + n for n in ("UpLeg", "Leg", "Foot", "ToeBase")]
        H, K, A, T = (M @ bones[n].head_local for n in order)
        E = M @ bones[order[3]].tail_local
        groups = [ob.vertex_groups[n] for n in order]
        index = {g.index: i for i, g in enumerate(groups)}
        thigh, shin = (K - H).normalized(), (A - K).normalized()
        knee = (thigh + shin).normalized()
        ahead = Vector((T.x - A.x, T.y - A.y, 0.0)).normalized()

        def ramp(lo, hi, x):
            t = min(1.0, max(0.0, (x - lo) / (hi - lo)))
            return t * t * (3 - 2 * t)

        def reach(p, a, b):
            d = b - a
            t = min(1.0, max(0.0, (p - a).dot(d) / d.length_squared))
            return (p - a - d * t).length

        moved = 0
        for v in me.vertices:
            old = [0.0] * 4
            for g in v.groups:
                if g.group in index:
                    old[index[g.group]] = g.weight
            share = sum(old)
            if share < 0.3:
                continue
            p = ob.matrix_world @ v.co
            if min(reach(p, H, K), reach(p, K, A), reach(p, A, T), reach(p, T, E)) > 0.15:
                continue
            lower = ramp(-0.045, 0.045, (p - K).dot(knee))
            foot = ramp(-0.05, 0.06, (p - A).dot(shin))
            toe = ramp(0.0, 0.04, (p - T).dot(ahead))
            new = [1 - lower, lower * (1 - foot), lower * foot * (1 - toe), lower * foot * toe]
            if max(abs(share * n - o) for n, o in zip(new, old)) > 0.02:
                moved += 1
            for g, n in zip(groups, new):
                if share * n > 0.004:
                    g.add([v.index], share * n, "REPLACE")
                else:
                    g.remove([v.index])
        print("LEG %s re-bound on %d vertices" % (side, moved))
        return moved

    # Joints whose skin is relaxed, in armature space (Rin faces -Y there, her
    # left is +X): centre bone, radius of the blend region, strength, passes.
    SOFT = (
        ("LeftArm", 0.15, 0.8, 6), ("RightArm", 0.15, 0.8, 6),
        ("LeftShoulder", 0.12, 0.6, 4), ("RightShoulder", 0.12, 0.6, 4),
        ("LeftUpLeg", 0.17, 0.8, 6), ("RightUpLeg", 0.17, 0.8, 6),
        ("Spine", 0.17, 0.6, 5), ("Hips", 0.16, 0.6, 5),
        ("LeftForeArm", 0.07, 0.5, 3), ("RightForeArm", 0.07, 0.5, 3),
        ("LeftLeg", 0.09, 0.5, 3), ("RightLeg", 0.09, 0.5, 3),
    )

    def _smooth_weights(self):
        """Relax the skin weights around the shoulders, waist, hips and thighs.

        The generated mesh carries hard weight steps there, which pinch when the
        arm goes overhead or the hips twist against the chest. Each pass moves a
        vertex's weights toward the mean of its neighbours, fading out with
        distance from the joint. Vertices split by UV seams are solved as one
        point, so a seam can never open; every vertex keeps at most four
        normalised influences."""
        ob, me = self.mesh, self.mesh.data
        names = [g.name for g in ob.vertex_groups]
        point, owner = {}, []
        for v in me.vertices:
            key = (round(v.co.x, 5), round(v.co.y, 5), round(v.co.z, 5))
            owner.append(point.setdefault(key, len(point)))
        n = len(point)
        W = [dict() for _ in range(n)]
        seen = [False] * n
        P = [None] * n
        for v in me.vertices:
            i = owner[v.index]
            if seen[i]:
                continue
            seen[i] = True
            P[i] = ob.matrix_world @ v.co
            for g in v.groups:
                if g.weight > 1e-4:
                    W[i][g.group] = g.weight
        links = [set() for _ in range(n)]
        for e in me.edges:
            a, b = owner[e.vertices[0]], owner[e.vertices[1]]
            if a != b:
                links[a].add(b)
                links[b].add(a)
        bones = self.arm.data.bones
        before = [dict(w) for w in W]
        for name, radius, strength, passes in self.SOFT:
            centre = self.arm.matrix_world @ bones[name].head_local
            region = [(i, 1 - (P[i] - centre).length / radius) for i in range(n) if (P[i] - centre).length < radius]
            for _ in range(passes):
                fresh = {}
                for i, fall in region:
                    if not links[i]:
                        continue
                    mean = {}
                    for j in links[i]:
                        for g, w in W[j].items():
                            mean[g] = mean.get(g, 0.0) + w / len(links[i])
                    k = strength * fall * fall * (3 - 2 * fall) * 0.5
                    out = {g: w * (1 - k) for g, w in W[i].items()}
                    for g, w in mean.items():
                        out[g] = out.get(g, 0.0) + w * k
                    fresh[i] = out
                for i, out in fresh.items():
                    W[i] = out
        changed = 0
        for i in range(n):
            top = sorted(W[i].items(), key=lambda x: -x[1])[:4]
            total = sum(w for _, w in top) or 1.0
            W[i] = {g: w / total for g, w in top if w / total > 0.004}
            total = sum(W[i].values()) or 1.0
            W[i] = {g: w / total for g, w in W[i].items()}
            if any(abs(W[i].get(g, 0) - before[i].get(g, 0)) > 0.01 for g in set(W[i]) | set(before[i])):
                changed += 1
        groups = list(ob.vertex_groups)
        for v in me.vertices:
            w = W[owner[v.index]]
            for g in v.groups:
                if g.group not in w:
                    groups[g.group].remove([v.index])
            for g, x in w.items():
                groups[g].add([v.index], x, "REPLACE")
        print("WEIGHTS relaxed on %d of %d points (%d vertices)" % (changed, n, len(me.vertices)))
        return changed

    def _edit_rig(self):
        arm = self.arm
        bpy.context.view_layer.objects.active = arm
        bpy.ops.object.mode_set(mode="EDIT")
        eb = arm.data.edit_bones
        root = eb.new("Root")
        root.head, root.tail = (0, 0, 0), (0, -0.25, 0)
        root.use_deform = False
        eb["Hips"].parent = root
        # Put the right leg's joints inside the right leg.
        j = {k: Vector(v) for k, v in self.RIGHT_LEG.items()}
        up, leg, foot, toe = (eb["Right" + n] for n in ("UpLeg", "Leg", "Foot", "ToeBase"))
        end = eb.get("RightToe_End")
        if end:
            end.use_connect = False
            end.translate(j["tip"] - end.head)
        for b in (leg, foot, toe):
            b.use_connect = False
        up.tail = j["knee"]
        leg.head, leg.tail = j["knee"], j["ankle"]
        foot.head, foot.tail = j["ankle"], j["toe"]
        toe.head, toe.tail = j["toe"], j["tip"]
        hand = eb["RightHand"]
        wrist = MC3 @ hand.head  # to character space
        origin = wrist + Vector((0.075, 0.0, -0.03))
        b, e = self.SOCKET_BLADE, self.SOCKET_EDGE
        up = e.cross(b)  # back of the hand
        sock = eb["weapon_socket"]
        sock.use_connect = False
        sock.parent = hand
        sock.head = MC3 @ origin
        sock.tail = MC3 @ (origin + b * 0.08)
        sock.align_roll(MC3 @ up)
        sock.use_deform = False
        for name, z in (("blade_hilt", self.HILT_Z), ("blade_tip", self.TIP_Z)):
            n = eb.new(name)
            n.parent = sock
            p = origin + b * (z - self.GRIP_Z)
            n.head = MC3 @ p
            n.tail = MC3 @ (p + b * 0.05)
            n.align_roll(MC3 @ up)
            n.use_deform = False
        bpy.ops.object.mode_set(mode="OBJECT")
        for pb in arm.pose.bones:
            pb.rotation_mode = "QUATERNION"

    def _capture(self):
        self.rest, self.parent, self.order = {}, {}, []
        for b in self.arm.data.bones:
            self.rest[b.name] = MC @ b.matrix_local
            self.parent[b.name] = b.parent.name if b.parent else None
            self.order.append(b.name)
        self.rest_inv = {n: m.inverted() for n, m in self.rest.items()}
        self.rot0 = {n: m.to_3x3() for n, m in self.rest.items()}
        self.local0 = {
            n: (self.rest_inv[p] @ self.rest[n] if p else self.rest[n].copy())
            for n, p in self.parent.items()
        }
        pos = lambda n: self.rest[n].translation
        self.len = {}
        for side in ("Left", "Right"):
            self.len[side + "Leg"] = (
                (pos(side + "Leg") - pos(side + "UpLeg")).length,
                (pos(side + "Foot") - pos(side + "Leg")).length,
            )
            self.len[side + "Arm"] = (
                (pos(side + "ForeArm") - pos(side + "Arm")).length,
                (pos(side + "Hand") - pos(side + "ForeArm")).length,
            )
        self.ankle = {s: pos(s + "Foot").z for s in ("Left", "Right")}
        # The arm bones' real rest axes (shoulder to elbow, elbow to wrist). The
        # arm solve below assumes +-x; the bones lie 2-4 degrees off it, which
        # puts the wrist 1-3 cm from where the IK put it. The guard hand on the
        # handle uses the real ones (see solve).
        self.arm_axis = {
            s: ((pos(s + "ForeArm") - pos(s + "Arm")).normalized(), (pos(s + "Hand") - pos(s + "ForeArm")).normalized())
            for s in ("Left", "Right")
        }
        self.hips0 = pos("Hips").copy()
        self.fingers = {
            s: [n for n in self.order if n.startswith(s + "Hand") and n[-1] in "123" and n != s + "Hand"]
            for s in ("Left", "Right")
        }

    def attach_blade(self):
        """Import the sword for preview renders only (it is exported separately)."""
        before = set(bpy.context.scene.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(PROJECT, "work", "blade-clean.glb"))
        new = [o for o in bpy.context.scene.objects if o not in before]
        for o in new:
            if o.type == "MESH" and len(o.data.vertices) < 100:
                bpy.data.objects.remove(o)
        new = [o for o in bpy.context.scene.objects if o not in before]
        mesh = next(o for o in new if o.type == "MESH")
        bone = self.arm.data.bones["weapon_socket"]
        mesh.parent = self.arm
        mesh.parent_type = "BONE"
        mesh.parent_bone = "weapon_socket"
        mesh.matrix_parent_inverse = Matrix.Identity(4)
        # Bone space: y along the blade, x toward the edge. Blade mesh: z along the blade, x toward the edge.
        mesh.matrix_basis = Matrix.Translation((0, -bone.length - self.GRIP_Z, 0)) @ Matrix.Rotation(
            -math.pi / 2, 4, "X"
        )
        self.blade = mesh

    # ----------------------------------------------------------------- solving
    def fk(self, D, P):
        """World matrices for every bone given world-space rotation deltas D and positions P."""
        W = {}
        for n in self.order:
            p = self.parent[n]
            m = W[p] @ self.local0[n] if p else self.local0[n].copy()
            if n in D:
                t = m.translation.copy()
                m = (D[n] @ self.rot0[n]).to_4x4()
                m.translation = t
            if n in P:
                m.translation = P[n]
            W[n] = m
        return W

    def _ik(self, origin, target, l1, l2, pole):
        d = target - origin
        # Past SOFT of its length a limb eases toward full reach and never gets
        # there, so a knee or an elbow does not lock straight and then pop.
        full = l1 + l2
        soft = full * SOFT
        dist = max(d.length, abs(l1 - l2) + 0.02)
        if dist > soft:
            dist = full - (full - soft) * math.exp(-(dist - soft) / (full - soft))
        dist = min(dist, full * 0.9995)
        dn = d.normalized() if d.length > 1e-6 else Vector((0, 0, -1))
        perp = pole - dn * pole.dot(dn)
        if perp.length < 1e-5:
            perp = Vector((0, 1, 0)) - dn * dn.y
        perp.normalize()
        ca = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)
        ca = min(1.0, max(-1.0, ca))
        mid = origin + dn * (l1 * ca) + perp * (l1 * math.sqrt(1 - ca * ca))
        end = origin + dn * dist
        n = dn.cross(perp).normalized()
        return mid, end, n, d.length > (l1 + l2)

    def solve(self, pose, report=None, carry=None):
        """Solve one pose. `carry` is a dict the caller keeps between consecutive
        frames of one clip: it lets the sword arm stay on the solution it was on
        instead of jumping to the mirrored one when the wrist roll wraps."""
        D, P = {}, {}
        P["Root"] = Vector((pose["root"][0], pose["root"][1], 0.0))
        hx, hy, hz = pose["hips"]
        P["Hips"] = Vector((hx + self.hips0.x, hy + self.hips0.y, self.hips0.z + hz))
        hyaw, hpitch, hroll = pose["hrot"]
        Dh = orient(hyaw, hpitch, hroll)
        cyaw, cpitch, croll = pose["chest"]
        D["Hips"] = Dh
        for i, n in enumerate(("Spine", "Spine1", "Spine2")):
            f = (i + 1) / 3
            D[n] = Dh @ orient(cyaw * f, cpitch * f, croll * f)
        Dc = D["Spine2"]
        # Head: turn toward the look yaw, cancel part of the torso lean.
        delta = pose["look"][0] - (hyaw + cyaw)
        ry = 0.9 * math.sin(delta) + pose["head"][0]
        rp = -0.6 * (hpitch + cpitch) + pose["head"][1]
        rr = -0.5 * (hroll + croll) + pose["head"][2]
        D["Neck"] = Dc @ orient(ry * 0.4, rp * 0.4, rr * 0.4)
        D["Head"] = Dc @ orient(ry, rp, rr)
        arms = {}
        for side, sgn, hk, ek in (("Right", 1, "hr", "er"), ("Left", -1, "hl", "el")):
            d, ext = pose[hk]
            rest_dir = Vector((sgn, 0, 0))
            # The clavicle carries its share of the arm: a little always, more as
            # the arm climbs past the shoulder line or reaches across the chest.
            share = 0.14 + 0.24 * max(0.0, d.z) + 0.1 * max(0.0, d.y) + 0.08 * max(0.0, -sgn * d.x)
            lift = rest_dir.slerp(d, min(0.42, share), rest_dir)
            D[side + "Shoulder"] = Dc @ rest_dir.rotation_difference(lift).to_matrix()
            arms[side] = (sgn, d, ext, pose[ek])
        W = self.fk(D, P)
        # Lower the centre of mass before the analytic IK solve if a support
        # leg would straighten completely. Never stretch the shin to get reach.
        sink = 0
        for side, key in (("Left","fl"), ("Right","fr")):
            x,y,z,_,pitch = pose[key]
            if z > .018 or abs(pitch) > .12: continue
            hip = W[side+"UpLeg"].translation
            reach = sum(self.len[side+"Leg"])*.998
            rise = math.sqrt(max(0, reach**2-(x-hip.x)**2-(y-hip.y)**2))
            sink = max(sink, hip.z-self.ankle[side]-z-rise)
        if sink>0:
            P["Hips"].z -= min(.115, sink)
            W=self.fk(D,P)
        # Legs
        total_yaw = hyaw
        for side, sgn, fk_, kk in (("Left", 1, "fl", "kl"), ("Right", -1, "fr", "kr")):
            x, y, z, fyaw, fpitch = pose[fk_]
            l1, l2 = self.len[side + "Leg"]
            lift = 0.10 * math.sin(max(fpitch, 0.0)) + 0.05 * math.sin(max(-fpitch, 0.0))
            target = Vector((x, y, self.ankle[side] + z + lift))
            origin = W[side + "UpLeg"].translation
            pole = Rz(0.5 * (fyaw + total_yaw) + sgn * pose[kk][0]) @ Vector((0, 1, 0))
            knee, ankle, n, over = self._ik(origin, target, l1, l2, pole)
            n0 = Vector((0, 0, -1)).cross(Vector((0, 1, 0))).normalized()
            for bone, a, b_ in ((side + "UpLeg", origin, knee), (side + "Leg", knee, ankle)):
                y0 = (self.rest[side + ("Leg" if bone.endswith("UpLeg") else "Foot")].translation
                      - self.rest[bone].translation).normalized()
                F0 = frame(n0, y0)
                F = frame(n, (b_ - a))
                D[bone] = F @ F0.transposed()
            D[side + "Foot"] = Rz(fyaw) @ Rx(-fpitch)
            w = smooth(0.03, 0.14, z) if fpitch > 0 else 1.0
            # How far the toes are bent back against the foot. They flatten on
            # the ground at once, but spring straight over a few frames: a
            # runner's foot is 14 cm up one key after it pushes off, and the
            # toes would otherwise snap 35 degrees straight in that one key.
            bend = fpitch * (1 - w)
            if carry is not None:
                was = carry.get(side + "toe", bend)
                if abs(bend) < abs(was):
                    bend = was + min(0.2, max(-0.2, bend - was))
                carry[side + "toe"] = bend
            D[side + "ToeBase"] = Rz(fyaw) @ Rx(bend - fpitch)
            if report is not None and over:
                report["leg_over"] = report.get("leg_over", 0) + 1
        # Arms
        S0 = frame(self.SOCKET_EDGE, self.SOCKET_BLADE)
        turn = 2 * math.pi
        near = lambda a, ref: a + turn * round((ref - a) / turn)
        wrap = lambda a: (a + math.pi) % turn - math.pi
        for side, (sgn, d, ext, pole) in arms.items():
            l1, l2 = self.len[side + "Arm"]
            origin = W[side + "Arm"].translation
            target = origin + (Dc @ d) * ((l1 + l2) * min(1.0, max(0.25, ext)))
            pole = Dc @ pole
            rest_d = Vector((sgn, 0, 0))
            n0 = rest_d.cross(Vector((0, -1, 0))).normalized()
            F0 = frame(n0, rest_d)
            F0u = F0f = F0  # upper arm and forearm at rest
            twist = rest_d  # the forearm's own axis at rest
            blade = None
            both = None
            steady = carry is not None and carry.get("steady")

            def follow(key, line, want, keep=True):
                """`want` seen across `line`, turning from where it was last frame
                at no more than ROLL degrees, less the nearer it lies to the line
                (where the side it falls on means nothing and flips at a touch)."""
                want = want - line * want.dot(line)
                was = carry.get(key) if steady else None
                if was is not None:
                    was = was - line * was.dot(line)
                    if was.length > 1e-4:
                        was.normalize()
                        if want.length > 1e-4:
                            go = math.atan2(line.dot(was.cross(want)), was.dot(want))
                            most = math.radians(ROLL) * smooth(0.1, 0.45, want.length)
                            want = Quaternion(line, min(most, max(-most, go))) @ was
                        else:
                            want = was
                if steady and keep and want.length > 1e-6:
                    carry[key] = want.normalized()
                return want

            def bend(to, keep=False):
                """The guard arm reaching `to`, its elbow keeping its side of the
                shoulder-wrist line from one frame to the next."""
                line = to - origin
                side_ = follow("poleL", line.normalized(), pole, keep) if steady and line.length > 1e-6 else pole
                return self._ik(origin, to, l1, l2, side_ if side_.length > 1e-5 else pole)

            if side != "Right":
                pole = pole.normalized()
                two = min(1.0, max(0.0, pose.get("two", (0.0,))[0]))
                if two <= 1e-3 and steady and carry.get("reachL", 0.0) > 1e-4:
                    # Off the handle: the collarbone settles back at the same pace.
                    swing = max(0.0, carry["reachL"] - math.radians(REACH_STEP))
                    carry["reachL"] = swing
                    if swing > 1e-4:
                        D[side + "Shoulder"] = Quaternion(carry["reachAxis"], swing).to_matrix() @ D[side + "Shoulder"]
                        W = self.fk(D, P)
                        origin = W[side + "Arm"].translation
                if two <= 1e-3:
                    elbow, wrist, n, _ = bend(target, True)
                if two <= 1e-3 and steady:
                    carry.pop("palmL", None)  # off the handle: nothing to keep
                if two > 1e-3:
                    # The left hand closes on the handle under the right: the mirror
                    # of the sword hand's own hold, so the wrist is solved from the
                    # blade and the forearm, a few rounds until the two agree.
                    rw, rD, rb = sword
                    # Measured on the sword hand as it is placed (forward
                    # kinematics of the solved right arm), not on its IK wrist.
                    Wr = self.fk(D, P)
                    at = Wr["RightHand"].translation + rD @ self.PALM["Right"] - rb * self.OFFHAND
                    # On the handle the guard arm is placed along its real rest
                    # axes, so its wrist lands where the IK put it.
                    ax_u, ax_f = self.arm_axis[side]
                    twist = rest_d.lerp(ax_f, two).normalized()
                    F0u, F0f = frame(n0, rest_d.lerp(ax_u, two)), frame(n0, twist)
                    S0L = frame(Vector((-self.SOCKET_EDGE.x, self.SOCKET_EDGE.y, 0.0)),
                                Vector((-self.SOCKET_BLADE.x, self.SOCKET_BLADE.y, 0.0)))
                    def rounds():
                        aim = target
                        for round_ in range(4):
                            e2, w2, _, _ = bend(aim)
                            f2 = (w2 - e2).normalized()
                            across = f2 - rb * f2.dot(rb)
                            if across.length < 1e-4:
                                across = pole - rb * pole.dot(rb)
                            if steady:
                                # Every round turns from last frame's roll; the last one keeps it.
                                across = follow("palmL", rb, across.normalized(), round_ == 3)
                            hold2 = frame(across, rb) @ S0L.transposed()
                            aim = at - hold2 @ self.PALM["Left"]
                        return aim, hold2

                    kept = carry.get("palmL") if steady else None
                    aim, hold2 = rounds()
                    # Where the handle is past the arm's easy reach, the collarbone
                    # swings the shoulder toward it (the least turn that brings it
                    # within reach, at most REACH degrees), and the hold is solved
                    # again from there. Zero until needed, so it comes in smoothly.
                    goal = target.lerp(aim, two)
                    easy = (l1 + l2) * (SOFT - 0.01)
                    head = W[side + "Shoulder"].translation
                    c = origin - head
                    axis_c = c.cross(goal - head)
                    need = 0.0
                    if (goal - origin).length > easy and axis_c.length > 1e-6:
                        axis_c.normalize()
                        lo_, hi_ = 0.0, math.radians(REACH)
                        for _ in range(14):
                            mid_ = 0.5 * (lo_ + hi_)
                            if (goal - head - Quaternion(axis_c, mid_) @ c).length > easy:
                                lo_ = mid_
                            else:
                                hi_ = mid_
                        need = hi_
                    if axis_c.length <= 1e-6 and steady and carry.get("reachAxis") is not None:
                        axis_c = carry["reachAxis"].copy()
                    hi_ = need
                    if steady:
                        # Through a clip the swing moves at most REACH_STEP a frame.
                        was_r = carry.get("reachL", 0.0)
                        step_ = math.radians(REACH_STEP)
                        hi_ = was_r + min(step_, max(-step_, need - was_r))
                        carry["reachL"] = hi_
                        if axis_c.length > 1e-6:
                            carry["reachAxis"] = axis_c.normalized()
                    if hi_ > 1e-4 and axis_c.length > 1e-6:
                        axis_c.normalize()
                        D[side + "Shoulder"] = Quaternion(axis_c, hi_).to_matrix() @ D[side + "Shoulder"]
                        W = self.fk(D, P)
                        origin = W[side + "Arm"].translation
                        if steady:
                            if kept is None:
                                carry.pop("palmL", None)
                            else:
                                carry["palmL"] = kept
                        aim, hold2 = rounds()
                        if report is not None:
                            report["reach"] = max(report.get("reach", 0.0), math.degrees(hi_))
                    if steady and carry.get(side + "hand") is not None:
                        # The hold turns no faster than the hand may (HAND_STEP);
                        # the wrist is placed from the hold as turned.
                        qh = hold2.to_quaternion()
                        was_q = carry[side + "hand"]
                        if was_q.dot(qh) < 0:
                            qh.negate()
                        ang_ = was_q.rotation_difference(qh).angle
                        if ang_ > math.radians(HAND_STEP):
                            hold2 = was_q.slerp(qh, math.radians(HAND_STEP) / ang_).to_matrix()
                            aim = at - hold2 @ self.PALM["Left"]
                    elbow, wrist, n, _ = bend(target.lerp(aim, two), True)
                    both = (hold2, two)
            else:
                # The blade leaves the fist on the thumb side, 22-108 degrees off the
                # forearm; the forearm can roll about 80 degrees either way from the
                # neutral grip (thumb toward the inside of the elbow). Outside that the
                # elbow swivels about the shoulder-wrist line, the way a real arm gives.
                axis = target - origin
                axis = axis.normalized() if axis.length > 1e-6 else Vector((0, 0, -1))
                want = (Dc @ pose["sw"]).normalized()

                def hold(phi, final=False):
                    """The arm with its elbow swivelled by phi from the authored pole."""
                    elbow, wrist, n, _ = self._ik(origin, target, l1, l2, Quaternion(axis, phi) @ pole if phi else pole)
                    f = (wrist - elbow).normalized()
                    aim = want
                    # Never let the point dip through the floor.
                    floor = (0.05 - wrist.z) / 1.3
                    if aim.z < floor < 1:
                        flat = Vector((aim.x, aim.y, 0.0))
                        if flat.length < 1e-4:
                            flat = Vector((f.x, f.y, 0.0))
                        aim = flat.normalized() * math.sqrt(1 - floor * floor) + Vector((0, 0, floor))
                        if final and report is not None:
                            report["floored"] = report.get("floored", 0) + 1
                    thumb0 = origin + (wrist - origin) * 0.5 - elbow  # inside of the bend
                    thumb0 = thumb0 - f * thumb0.dot(f)
                    if thumb0.length < 1e-4:
                        thumb0 = -(pole - f * pole.dot(f))
                    thumb0.normalize()
                    ang = f.angle(aim, 0.0)
                    side_dir = aim - f * aim.dot(f)
                    # Close to the forearm line the thumb side is ill defined: fade to neutral.
                    w = smooth(math.radians(6), math.radians(26), ang)
                    thumb = thumb0 * (1 - w) + (side_dir.normalized() if side_dir.length > 1e-5 else thumb0) * w
                    if thumb.length < 1e-3:
                        thumb = thumb0.copy()
                    thumb.normalize()
                    # Keyed straight back along the forearm the blade cannot follow
                    # (it stops at the edge of the cone below), and which side of
                    # the cone it stops on swings right round as the keyed line
                    # passes behind the arm. So near that line the side moves at no
                    # more than ROLL degrees a frame through a clip, and less the
                    # nearer; clear of it the blade goes where it is keyed at once.
                    was = carry.get("thumb") if carry is not None and carry.get("steady") else None
                    if was is not None:
                        was = was - f * was.dot(f)
                        if was.length > 1e-4:
                            was.normalize()
                            go = math.atan2(f.dot(was.cross(thumb)), was.dot(thumb))
                            across_ = side_dir.length
                            free = smooth(0.25, 0.6, across_)
                            most = math.radians(ROLL) * max(1 - w, smooth(0.05, 0.25, across_)) * (1 - free) + math.pi * free
                            slow = Quaternion(f, min(most, max(-most, go))) @ was
                            # Not at the price of the point going through the floor.
                            c_ = min(math.radians(GRIP_CONE), max(math.radians(22), ang))
                            dips = lambda th: wrist.z + 1.3 * (f.z * math.cos(c_) + th.z * math.sin(c_)) < 0.03
                            if not dips(slow) or dips(thumb):
                                thumb = slow
                    # rin-grip: the forearm turns no further than it can; past that the
                    # thumb (and the blade leaving the fist on its side) stops at the limit.
                    r_ = math.atan2(f.dot(thumb0.cross(thumb)), thumb0.dot(thumb))
                    lo_, hi_ = math.radians(GRIP_LO), math.radians(GRIP_HI)
                    # rin-grip2: and keeps the end it is at while the blade is out of reach,
                    # turning at most GRIP_RATE a frame, through its own range only.
                    held_ = carry.get("thumb") if carry is not None and carry.get("steady") else None
                    was_ = None
                    if held_ is not None:
                        h_ = held_ - f * held_.dot(f)
                        if h_.length > 1e-4:
                            h_.normalize()
                            was_ = math.atan2(f.dot(thumb0.cross(h_)), thumb0.dot(h_))
                    if not lo_ <= r_ <= hi_:
                        to_hi, to_lo = (r_ - hi_) % turn, (lo_ - r_) % turn
                        lim = hi_ if to_hi < to_lo else lo_
                        if was_ is not None:
                            # the other end only when it is clearly nearer the keyed blade
                            at_ = hi_ if abs(was_ - hi_) < abs(was_ - lo_) else lo_
                            if at_ != lim and abs(to_hi - to_lo) < math.radians(20):
                                lim = at_
                        r_ = lim
                    hold.was = None if was_ is None else min(hi_, max(lo_, was_))
                    if was_ is not None and final:
                        was_ = min(hi_, max(lo_, was_))
                        step_ = math.radians(GRIP_RATE)
                        r_ = was_ + max(-step_, min(step_, r_ - was_))
                    if final and carry is not None and "rollset" in carry:
                        r_ = carry["rollset"]  # rin-grip3: the clip's path
                    thumb = Quaternion(f, r_) @ thumb0
                    if final and carry is not None:
                        carry["thumb"] = thumb.copy()
                    cone = min(math.radians(GRIP_CONE), max(math.radians(22), ang))
                    hold.aim = aim
                    roll = math.atan2(f.dot(thumb0.cross(thumb)), thumb0.dot(thumb))
                    return elbow, wrist, n, f * math.cos(cone) + thumb * math.sin(cone), roll

                lo, hi = math.radians(-78), math.radians(90)

                if carry is not None and carry.get("probe"):
                    # rin-grip3: every swivel x forearm roll on a grid, scored by how far the
                    # blade misses its keyed line; Rig._grip_path picks the path through a clip.
                    import numpy as np
                    rolls_ = np.radians(np.arange(GRIP_LO, GRIP_HI + 1e-6, GRIP_DP_ROLL))
                    cr_, sr_ = np.cos(rolls_), np.sin(rolls_)
                    phis_ = np.radians(np.arange(-GRIP_SWIVEL_MAX, GRIP_SWIVEL_MAX + 1e-6, GRIP_DP_PHI))
                    tab_ = np.empty((len(phis_), len(rolls_)))
                    for i_, ph_ in enumerate(phis_):
                        ph_ = float(ph_)
                        elbow, wrist, n, _ = self._ik(origin, target, l1, l2, Quaternion(axis, ph_) @ pole if ph_ else pole)
                        f = (wrist - elbow).normalized()
                        aim = want
                        floor = (0.05 - wrist.z) / 1.3
                        if aim.z < floor < 1:
                            flat = Vector((aim.x, aim.y, 0.0))
                            if flat.length < 1e-4:
                                flat = Vector((f.x, f.y, 0.0))
                            aim = flat.normalized() * math.sqrt(1 - floor * floor) + Vector((0, 0, floor))
                        t0 = origin + (wrist - origin) * 0.5 - elbow
                        t0 = t0 - f * t0.dot(f)
                        if t0.length < 1e-4:
                            t0 = -(pole - f * pole.dot(f))
                        t0.normalize()
                        b0 = f.cross(t0)
                        c_ = min(math.radians(GRIP_CONE), max(math.radians(22), f.angle(aim, 0.0)))
                        cc, sc = math.cos(c_), math.sin(c_)
                        bl = [f[k] * cc + sc * (t0[k] * cr_ + b0[k] * sr_) for k in range(3)]
                        dot_ = np.clip(bl[0] * aim.x + bl[1] * aim.y + bl[2] * aim.z, -1.0, 1.0)
                        miss_ = np.arccos(dot_)
                        dips_ = (wrist.z + 1.3 * bl[2]) < 0.03
                        tab_[i_] = miss_ * miss_ + GRIP_SWIVEL * ph_ * ph_ + 4.0 * dips_
                    carry["table"] = tab_

                def cost(phi):
                    # rin-grip: the blade's miss from its keyed line (the forearm no longer
                    # rolls past its range, so that is what an elbow swivel can buy), plus
                    # a pull back to the authored elbow that turns into a wall past the limit.
                    e_ = hold(phi)
                    miss = e_[3].angle(hold.aim, 0.0)
                    sw_ = abs(wrap(phi))
                    over = max(0.0, sw_ - math.radians(GRIP_SWIVEL_MAX))
                    # rin-grip2: and the forearm's roll since last frame, so the shoulder and
                    # elbow take a turn of the blade before the forearm spins end to end.
                    steady_ = 0.0 if hold.was is None else GRIP_STEADY * (e_[4] - hold.was) ** 2
                    return miss * miss + GRIP_SWIVEL * sw_ * sw_ + 40.0 * over * over + steady_

                if carry is not None and "set" in carry:
                    phi = carry["set"]
                else:
                    # A clip is solved frame after frame: the swivel may move at
                    # most 24 degrees from where it was, so it cannot jump between
                    # two answers. The first frame looks all the way round.
                    if carry is not None and "phi" in carry:
                        mid, span, n_ = carry["phi"], math.radians(24), 8
                    else:
                        mid, span, n_ = 0.0, math.pi, 72
                    step = span / n_
                    phi = min((mid + step * i for i in range(-n_, n_ + 1)), key=cost)
                    a_, b_ = max(mid - span, phi - step), min(mid + span, phi + step)
                    for _ in range(14):
                        m1, m2 = a_ + (b_ - a_) / 3, b_ - (b_ - a_) / 3
                        if cost(m1) < cost(m2):
                            b_ = m2
                        else:
                            a_ = m1
                    phi = 0.5 * (a_ + b_)
                    if carry is not None:
                        carry["phi"] = phi
                elbow, wrist, n, blade, roll = hold(phi, True)
                if report is not None:
                    report["roll"] = max(report.get("roll", 0.0), abs(math.degrees(roll)))
                    report["swivel"] = max(report.get("swivel", 0.0), abs(math.degrees(wrap(phi))))
                    # How far the blade ends up from the direction that was keyed.
                    off = math.degrees(blade.angle(hold.aim, 0.0))
                    report["blade_off"] = max(report.get("blade_off", 0.0), off)
                    report.setdefault("trace", []).append((round(math.degrees(roll)), round(math.degrees(wrap(phi))), round(off)))
            D[side + "Arm"] = frame(n, elbow - origin) @ F0u.transposed()
            Df = frame(n, wrist - elbow) @ F0f.transposed()
            if side == "Right":
                f = (wrist - elbow).normalized()
                # The hand's roll about the blade is read from where the forearm
                # points across it. As the two line up (a thrust, a blade laid
                # along the arm) that reading shrinks to nothing and comes out
                # the other side: half a turn of the grip in one frame. So through
                # a clip the roll follows it at no more than ROLL degrees a frame,
                # and not at all while the forearm has too little to say.
                across = f - blade * f.dot(blade)
                if carry is not None and carry.get("steady"):
                    held = carry.get("palm")
                    if held is not None:
                        held = held - blade * held.dot(blade)
                    if held is not None and held.length > 1e-4:
                        held.normalize()
                        trust = across.length
                        if trust > 1e-4:
                            want = across / trust
                            turn_ = math.atan2(blade.dot(held.cross(want)), held.dot(want))
                            most = math.radians(ROLL) * smooth(0.1, 0.4, trust)
                            across = Quaternion(blade, min(most, max(-most, turn_))) @ held
                        else:
                            across = held
                    carry["palm"] = across.normalized() if across.length > 1e-6 else held
                Dhand = frame(across, blade) @ S0.transposed()
                sword = (wrist.copy(), Dhand.copy(), blade.copy())
            else:
                Dhand = Df.copy()
                if both:
                    # From the open hand to the hold on the handle. The two can be
                    # half a turn apart, where the short way round swaps sides at a
                    # touch: through a clip it keeps turning the way it was.
                    qa = Df.to_quaternion()
                    rel = qa.conjugated() @ both[0].to_quaternion()
                    if rel.w < 0:
                        rel.negate()
                    axis_, angle_ = rel.to_axis_angle()
                    if steady:
                        kept = carry.get("gripTurn")
                        if kept is not None and angle_ > math.radians(120) and axis_.dot(kept) < 0:
                            axis_, angle_ = -axis_, 2 * math.pi - angle_
                        carry["gripTurn"] = axis_.copy()
                    Dhand = (qa @ Quaternion(axis_, angle_ * both[1])).to_matrix()
                elif steady:
                    carry.pop("gripTurn", None)
            if steady:
                # The hand turns at most HAND_STEP degrees a frame from where it
                # was: the guard hand while it holds the handle and until it has
                # caught up after letting go, the sword hand in calm clips.
                # Elsewhere the hand is only remembered.
                catching = carry.get(side + "catch", False)
                limit = carry.get("calm") if side == "Right" else (both is not None or catching)
                q_ = Dhand.to_quaternion()
                was_q = carry.get(side + "hand")
                caught = True
                if limit and was_q is not None:
                    if was_q.dot(q_) < 0:
                        q_.negate()
                    ang_ = was_q.rotation_difference(q_).angle
                    most_ = math.radians(HAND_STEP)
                    if ang_ > most_:
                        caught = False
                        q_ = was_q.slerp(q_, most_ / ang_)
                        Dhand = q_.to_matrix()
                        if side == "Right":
                            sword = (wrist.copy(), Dhand.copy(), (Dhand @ self.SOCKET_BLADE).normalized())
                carry[side + "catch"] = not caught
                carry[side + "hand"] = q_
            # Share the wrist's twist about the forearm with the forearm bone.
            rel = (Df.transposed() @ Dhand).to_quaternion()
            if rel.w < 0:
                rel.negate()
            proj = Vector((rel.x, rel.y, rel.z)).dot(twist)
            if abs(proj) + abs(rel.w) > 1e-6:
                # The hand is already placed; the forearm takes 55% of its roll,
                # moving at no more than 20 degrees a frame. When the roll passes
                # half a turn its share changes sign, and the forearm then comes
                # back through neutral instead of swapping sides in one frame.
                share = 0.55 * 2 * math.atan2(proj, rel.w)
                if carry is not None:
                    if side + "share" in carry:
                        limit = math.radians(20)
                        share = carry[side + "share"] + min(limit, max(-limit, share - carry[side + "share"]))
                    carry[side + "share"] = share
                Df = Df @ Quaternion(twist, share).to_matrix()
            D[side + "ForeArm"] = Df
            D[side + "Hand"] = Dhand
            grip = pose["grip"][0]
            for fn in self.fingers[side]:
                j = int(fn[-1])
                digit = fn[len(side) + 4 : -1]
                if side == "Right":
                    # Sword hand: the last two fingers clamp the hilt, the index
                    # rides a touch open to steer the blade, the thumb wraps over.
                    curl = dict(Index=1.0, Middle=1.14, Ring=1.22, Pinky=1.28, Thumb=0.55)[digit]
                    fan = 0.0
                else:
                    # Guard hand: open and graded from index to little finger,
                    # fanned while relaxed, closing evenly as `grip` rises.
                    curl = dict(Index=0.1, Middle=0.2, Ring=0.32, Pinky=0.44, Thumb=0.1)[digit] + grip * (
                        0.4 if digit == "Thumb" else 0.95
                    )
                    fan = dict(Index=-0.17, Middle=-0.05, Ring=0.08, Pinky=0.22, Thumb=-0.34)[digit] * (1 - grip)
                amt = curl * j * (0.8 if j == 3 else 1.0)
                D[fn] = Dhand @ (Rz(fan) if j == 1 else Matrix.Identity(3)) @ Ry(sgn * amt)
        return self.fk(D, P)

    @staticmethod
    def _join(a, b):
        """Follow a, then b, changing over where they are closest. Returns the
        joined track and the gap in degrees that had to be bridged."""
        wrap = lambda x: (x + math.pi) % (2 * math.pi) - math.pi
        d = [wrap(x - y) for x, y in zip(a, b)]
        k = min(range(len(d)), key=lambda i: abs(d[i]))
        half = math.ceil(abs(d[k]) / math.radians(20))
        return (
            [x - e * smooth(k - half - 0.5, k + half + 0.5, i) for i, (x, e) in enumerate(zip(a, d))],
            abs(math.degrees(d[k])),
        )

    def animated(self):
        fingers = self.fingers["Left"] + self.fingers["Right"]
        body = ["Root", "Hips", "Spine", "Spine1", "Spine2", "Neck", "Head"]
        for s in ("Left", "Right"):
            body += [s + n for n in ("Shoulder", "Arm", "ForeArm", "Hand", "UpLeg", "Leg", "Foot", "ToeBase")]
        return body, fingers

    def basis(self, W, n):
        p = self.parent[n]
        if p:
            return (W[p] @ self.rest_inv[p] @ self.rest[n]).inverted() @ W[n]
        return self.rest_inv[n] @ W[n]

    @staticmethod
    def spread(clip, report=None):
        """Per frame, the time the arms and the blade are sampled at.

        A cut keyed across a single frame turns the wrist half a circle between
        two samples: nothing of it is drawn. Where the sweep of the blade or of
        either hand across the stage (the turn of the body under them counted
        in) passes SNAP degrees in a frame, the frames on each side take an
        earlier or later moment of the same authored swing, so it starts a
        frame or two sooner and lands as much later. Where she stands, her feet
        and the timing events keep their own times; both ends are untouched.
        """
        n = clip.frames
        times = [0.0 if (clip.loop and f == n) else min(f / FPS, clip.dur) for f in range(n + 1)]
        if clip.loop or n < 4 or not STEADY:
            return times
        SUB = 8
        fine = [min(i / (FPS * SUB), clip.dur) for i in range(n * SUB + 1)]
        travel, last = [0.0], None
        for t in fine:
            p = clip.pose(t)
            body = orient(*p["hrot"]) @ orient(*p["chest"])
            now = (body @ p["sw"], body @ p["hr"][0], body @ p["hl"][0], body.col[0].copy(), body.col[1].copy())
            if last:
                travel.append(travel[-1] + max(a.angle(b) for a, b in zip(last, now)))
            last = now
        limit = math.radians(SNAP)
        a = [travel[f * SUB] for f in range(n + 1)]
        if max(a[f] - a[f - 1] for f in range(1, n + 1)) <= limit:
            return times
        late, early = a[:], a[:]
        for f in range(1, n + 1):
            late[f] = min(a[f], late[f - 1] + limit)
        for f in range(n - 1, -1, -1):
            early[f] = max(a[f], early[f + 1] - limit)
        new = [(x + y) / 2 for x, y in zip(late, early)]
        new[0], new[n] = a[0], a[n]
        for f in range(1, n):
            new[f] = min(new[f], new[f - 1] + limit)
        for f in range(n - 1, 0, -1):
            new[f] = max(new[f], new[f + 1] - limit)
        moved = 0
        for f in range(1, n):
            v = new[f]
            if abs(v - a[f]) < 1e-5:
                continue
            i = f * SUB
            if v < a[f]:
                while i > 0 and travel[i] > v:
                    i -= 1
                lo, hi = i, min(i + 1, n * SUB)
            else:
                while i < n * SUB and travel[i] < v:
                    i += 1
                lo, hi = max(i - 1, 0), i
            span = travel[hi] - travel[lo]
            u = (v - travel[lo]) / span if span > 1e-9 else 0.0
            times[f] = fine[lo] + (fine[hi] - fine[lo]) * min(1.0, max(0.0, u))
            moved += 1
        if report is not None and moved:
            report["spread"] = moved
        return times

    def _grip_path(self, poses, start=None, end=None):
        """rin-grip3: the sword arm's elbow swivel and forearm roll for every frame of a clip,
        as the cheapest path through each frame's grid (solve() with carry["probe"]): the blade's
        miss from its keyed line, plus W x angle^2 for each frame's turn, under RATE a frame."""
        import numpy as np
        tabs = []
        for p in poses:
            carry = {"steady": False, "probe": True, "set": 0.0}
            self.solve(p, None, carry)
            tabs.append(carry["table"])
        T = len(tabs)
        P, R = tabs[0].shape
        # rin-flow: meet the clips before and after (rin_flow.joins): their (swivel, roll) as targets
        ph_ = np.radians(-GRIP_SWIVEL_MAX + GRIP_DP_PHI * np.arange(P))[:, None]
        rl_ = np.radians(GRIP_LO + GRIP_DP_ROLL * np.arange(R))[None, :]
        for k_, tgt in ((0, start), (T - 1, end)):
            if tgt is not None:
                tabs[k_] = tabs[k_] + GRIP_DP_JOIN * ((ph_ - tgt[0]) ** 2 + (rl_ - tgt[1]) ** 2)
        da = int(round(GRIP_DP_PHI_RATE / GRIP_DP_PHI))
        db = int(round(GRIP_DP_ROLL_RATE / GRIP_DP_ROLL))
        wp = GRIP_DP_W_PHI * math.radians(GRIP_DP_PHI) ** 2
        wr = GRIP_DP_W_ROLL * math.radians(GRIP_DP_ROLL) ** 2
        cost = tabs[0] * GRIP_DP_END
        back = []
        for t in range(1, T):
            best = np.full((P, R), np.inf)
            arg = np.zeros((P, R), dtype=np.int32)
            k = 0
            for a in range(-da, da + 1):
                for b in range(-db, db + 1):
                    sh = np.full((P, R), np.inf)
                    # sh[i, j] = cost[i - a, j - b]: arriving at (i, j) from a step (a, b) back
                    sh[max(0, a):P + min(0, a), max(0, b):R + min(0, b)] = \
                        cost[max(0, -a):P - max(0, a), max(0, -b):R - max(0, b)]
                    c = sh + (wp * a * a + wr * b * b)
                    m = c < best
                    best[m] = c[m]
                    arg[m] = k
                    k += 1
            cost = best + tabs[t] * (GRIP_DP_END if t == T - 1 else 1.0)
            back.append(arg)
        i, j = (int(x) for x in np.unravel_index(int(np.argmin(cost)), cost.shape))
        path = [(i, j)]
        nb = 2 * db + 1
        for arg in reversed(back):
            k = int(arg[i, j])
            i, j = i - (k // nb - da), j - (k % nb - db)
            path.append((i, j))
        path.reverse()
        sw = [math.radians(-GRIP_SWIVEL_MAX + GRIP_DP_PHI * i) for i, _ in path]
        ro = [math.radians(GRIP_LO + GRIP_DP_ROLL * j) for _, j in path]
        # The grid's steps eased out: a 1-2-1 pass, twice; the ends stay.
        for seq in (sw, ro):
            for _ in range(2):
                seq[1:-1] = [0.25 * seq[i - 1] + 0.5 * seq[i] + 0.25 * seq[i + 1] for i in range(1, len(seq) - 1)]
        return sw, ro

    def bake(self, clip):
        """Sample the clip at 60 fps into a new Action; returns per-frame diagnostics."""
        arm = self.arm
        act = bpy.data.actions.new(clip.name)
        act.use_fake_user = True
        arm.animation_data.action = act
        body, fingers = self.animated()
        prev = {}
        report = {}
        samples = []
        poses = []
        for f, at in enumerate(self.spread(clip, report)):
            t = 0.0 if (clip.loop and f == clip.frames) else min(f / FPS, clip.dur)
            p = clip.pose(t)
            if abs(at - t) > 1e-9:
                arms = clip.pose(at)
                for c in ARMS:
                    if c in arms:  # Qingxiao's clips key fewer channels
                        p[c] = arms[c]
            poses.append(p)
        # The elbow swivel is followed through the clip from the first frame and
        # again from the last one back, then the two are joined where they are
        # closest: the clip stays continuous and both ends take the same answer a
        # standing pose would, so it meets the idle and itself (loops) cleanly.
        if type(self) is Rig:
            import rin_flow  # rin-flow: a foot keyed to shuffle along the floor takes a step

            if not clip.loop:
                rin_flow.step(poses, report)
        rolls = None
        if GRIP_DP and type(self) is Rig:
            # rin-grip3: Rin's sword arm, swivel and forearm roll, for the whole clip at once.
            start_, end_ = rin_flow.joins(self, clip)
            swivel, rolls = self._grip_path(poses, start_, end_)
            if not hasattr(self, "grip_ends"):
                self.grip_ends = {}
            self.grip_ends[clip.name] = (swivel[0], rolls[0], swivel[-1], rolls[-1])
        else:
            ahead, back = [], []
            for run, seq in ((ahead, poses), (back, poses[::-1])):
                carry = {"steady": STEADY and not clip.loop, "calm": clip.meta.get("calm", False)}
                for p in seq:
                    self.solve(p, None, carry)
                    run.append(carry["phi"])
            swivel, gap = self._join(ahead, back[::-1])
            if gap > 0.5:
                report["rejoin"] = gap
        carry = {"steady": STEADY and not clip.loop, "calm": clip.meta.get("calm", False)}
        for f in range(clip.frames + 1):
            carry["set"] = swivel[f]
            if rolls is not None:
                carry["rollset"] = rolls[f]
            W = self.solve(poses[f], report, carry)
            for n in body + (fingers if f in (0, clip.frames) else []):
                m = self.basis(W, n)
                q = m.to_quaternion()
                if n in prev and prev[n].dot(q) < 0:
                    q.negate()
                prev[n] = q
                pb = arm.pose.bones[n]
                pb.rotation_quaternion = q
                pb.keyframe_insert("rotation_quaternion", frame=f, group=n)
                if n in ("Root", "Hips"):
                    pb.location = m.translation
                    pb.keyframe_insert("location", frame=f, group=n)
            samples.append(
                dict(
                    root=W["Root"].translation.copy(),
                    hips=W["Hips"].translation.copy(),
                    hilt=W["blade_hilt"].translation.copy(),
                    tip=W["blade_tip"].translation.copy(),
                    feet=(W["LeftFoot"].translation.copy(), W["RightFoot"].translation.copy()),
                    toes=(W["LeftToeBase"].translation.copy(), W["RightToeBase"].translation.copy()),
                )
            )
        tr = arm.animation_data.nla_tracks.new()
        tr.name = clip.name
        tr.strips.new(clip.name, 0, act)
        tr.mute = True
        arm.animation_data.action = None
        clip.samples, clip.report, clip.action = samples, report, act
        return samples

    # ----------------------------------------------------------------- preview
    def setup_preview(self):
        scene = bpy.context.scene
        scene.render.engine = "BLENDER_WORKBENCH"
        sh = scene.display.shading
        sh.light = "STUDIO"
        sh.color_type = "TEXTURE"
        sh.show_shadows = False
        sh.show_object_outline = True
        scene.display.render_aa = "5"
        scene.render.film_transparent = False
        world = bpy.data.worlds.new("w")
        world.color = (0.16, 0.17, 0.2)
        scene.world = world
        scene.view_settings.view_transform = "Standard"
        cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
        cam.data.type = "ORTHO"
        scene.collection.objects.link(cam)
        scene.camera = cam
        me = bpy.data.meshes.new("floor")
        s = 12
        me.from_pydata([(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [], [(0, 1, 2, 3)])
        floor = bpy.data.objects.new("floor", me)
        mat = bpy.data.materials.new("floor")
        mat.diffuse_color = (0.3, 0.32, 0.36, 1)
        me.materials.append(mat)
        scene.collection.objects.link(floor)
        self.cam = cam
        if self.blade is None:
            self.attach_blade()

    def shot(self, path, centre, view="front", scale=2.6, size=(300, 360)):
        """Render the current frame. centre is in character space."""
        scene = bpy.context.scene
        scene.render.resolution_x, scene.render.resolution_y = size
        scene.render.resolution_percentage = 100
        scene.render.image_settings.file_format = "PNG"
        dirs = {
            "front": Vector((0.55, 1.0, 0.28)),  # from Rin's front right, slightly above
            "side": Vector((1.0, 0.05, 0.12)),
            "right": Vector((-1.0, 0.05, 0.12)),
            "top": Vector((0.0, 0.01, 1.0)),
            "back": Vector((-0.5, -1.0, 0.45)),
        }
        d = dirs[view].normalized()
        c = Vector(centre)
        eye = MC3 @ (c + d * 8)
        look = MC3 @ c
        self.cam.location = eye
        self.cam.rotation_euler = (look - eye).to_track_quat("-Z", "Y").to_euler()
        self.cam.data.ortho_scale = scale
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)

    def sheet(self, clip, folder, count=10, views=("front", "side"), frames=None, scale=2.6, size=(300, 360)):
        os.makedirs(folder, exist_ok=True)
        self.arm.animation_data.action = clip.action
        _assign_slot(self.arm, clip.action)
        frames = frames or [round(i * clip.frames / (count - 1)) for i in range(count)]
        for v in views:
            for i, f in enumerate(frames):
                bpy.context.scene.frame_set(f)
                r = clip.samples[f]["root"]
                z = clip.samples[f]["hips"].z - 0.06
                self.shot(os.path.join(folder, f"{clip.name}_{v}_{i:02d}_f{f:03d}.png"), (r.x, r.y, z), v, scale, size)
        self.arm.animation_data.action = None


def _assign_slot(obj, act):
    ad = obj.animation_data
    try:
        if ad.action_slot is None and len(act.slots):
            ad.action_slot = act.slots[0]
    except Exception:
        pass


def export(rig, clips, glb_path, blend_path=None):
    """Write the animated GLB (hero mesh + armature, every clip as its own animation)."""
    scene = bpy.context.scene
    arm = rig.arm
    if rig.blade is not None:
        rig.blade.hide_render = True
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    scene.frame_start = 0
    scene.frame_end = max(c.frames for c in clips)
    for tr in arm.animation_data.nla_tracks:
        tr.mute = False
    if blend_path:
        os.makedirs(os.path.dirname(blend_path), exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=blend_path, compress=True)
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    rig.mesh.select_set(True)
    bpy.context.view_layer.objects.active = arm
    os.makedirs(os.path.dirname(glb_path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        use_selection=True,
        export_format="GLB",
        export_image_format="JPEG",
        export_jpeg_quality=93,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_frame_range=False,
        export_force_sampling=True,
        export_frame_step=1,
        export_anim_slide_to_zero=True,
        export_optimize_animation_size=True,
        export_optimize_animation_keep_anim_armature=False,
        export_all_influences=False,
        export_def_bones=False,
        export_skins=True,
        export_yup=True,
    )
    print("QUATERNIONS %d keys turned to their neighbour's hemisphere" % continuous(glb_path))


def continuous(glb_path):
    """Give every rotation track in a GLB one continuous sign.

    The exporter samples matrices, so a key can come out as -q next to its
    neighbour q. Both are the same rotation, and a slerp takes the short way
    regardless, but anything that blends or filters components (weighted
    accumulation, resampling, quantization) is only safe when consecutive keys
    satisfy dot(q0, q1) >= 0. Rewrites the file in place; returns how many keys
    were negated."""
    import struct

    with open(glb_path, "rb") as f:
        data = bytearray(f.read())
    size = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20 : 20 + size].decode("utf-8"))
    base = 20 + size + 8
    done, turned = set(), 0
    for anim in doc.get("animations", []):
        for ch in anim["channels"]:
            if ch["target"]["path"] != "rotation":
                continue
            index = anim["samplers"][ch["sampler"]]["output"]
            if index in done:
                continue
            done.add(index)
            acc = doc["accessors"][index]
            view = doc["bufferViews"][acc["bufferView"]]
            if acc["componentType"] != 5126 or acc["type"] != "VEC4":
                continue
            stride = view.get("byteStride", 16)
            start = base + view.get("byteOffset", 0) + acc.get("byteOffset", 0)
            last = None
            for i in range(acc["count"]):
                at = start + i * stride
                q = struct.unpack_from("<4f", data, at)
                if last is not None and sum(a * b for a, b in zip(q, last)) < 0:
                    q = tuple(-c for c in q)
                    struct.pack_into("<4f", data, at, *q)
                    turned += 1
                last = q
            if "min" in acc:
                del acc["min"], acc["max"]
    head = json.dumps(doc, separators=(",", ":")).encode("utf-8")
    head += b" " * (-len(head) % 4)
    body = bytes(data[base - 8 :])
    out = bytearray(data[:12]) + struct.pack("<I", len(head)) + b"JSON" + head + body
    struct.pack_into("<I", out, 8, len(out))
    with open(glb_path, "wb") as f:
        f.write(out)
    return turned
