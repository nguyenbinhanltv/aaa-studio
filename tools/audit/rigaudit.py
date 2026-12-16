"""Measure one character file: skin weights and, where it has clips, motion quality.

    blender -b --python tools/audit/rigaudit.py -- <file.glb> <out.json>

Read-only: imports the file into an empty scene and writes one JSON report.
Motion is sampled at 60 fps from the bones (the mesh is dropped first).
"""
import json
import math
import sys

import bpy
from mathutils import Vector

src, out = sys.argv[sys.argv.index("--") + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 60
bpy.ops.import_scene.gltf(filepath=src)
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
meshes = [o for o in bpy.data.objects if o.type == "MESH" and o.vertex_groups]
report = {"file": src, "bones": len(arm.data.bones)}

# ---------------------------------------------------------------- skin
bones = {b.name for b in arm.data.bones}
skin = {"meshes": len(meshes), "verts": 0, "tris": 0}
hist = [0] * 9
off_sum = 0
tiny = 0
used = {}
rough = []
lone = 0
zmin, zmax = 1e9, -1e9
for ob in meshes:
    me = ob.data
    me.calc_loop_triangles()
    skin["verts"] += len(me.vertices)
    skin["tris"] += len(me.loop_triangles)
    names = [g.name for g in ob.vertex_groups]
    W = []
    for v in me.vertices:
        w = {names[g.group]: g.weight for g in v.groups if g.weight > 1e-5 and names[g.group] in bones}
        W.append(w)
        hist[min(8, len(w))] += 1
        total = sum(w.values())
        if abs(total - 1) > 0.01:
            off_sum += 1
        tiny += sum(1 for x in w.values() if x < 0.02)
        if w:
            top = max(w, key=w.get)
            used[top] = used.get(top, 0) + 1
        z = (ob.matrix_world @ v.co).z
        zmin, zmax = min(zmin, z), max(zmax, z)
    # How abruptly weights change along an edge, against the edge's length:
    # a hard step between two bones is what pinches and tears when posed.
    step = 0
    for e in me.edges:
        a, b = W[e.vertices[0]], W[e.vertices[1]]
        d = 0.5 * sum(abs(a.get(k, 0) - b.get(k, 0)) for k in set(a) | set(b))
        rough.append(d)
        if d > 0.5:
            step += 1
    lone += step
skin["influences"] = {str(i): hist[i] for i in range(9) if hist[i]}
skin["over4"] = sum(hist[5:])
skin["unweighted"] = hist[0]
skin["sumOff"] = off_sum
skin["tinyWeights"] = tiny
skin["bonesOwning"] = len(used)
skin["hardEdges"] = lone
skin["hardEdgePct"] = round(100 * lone / max(1, len(rough)), 2)
skin["meanEdgeStep"] = round(sum(rough) / max(1, len(rough)), 4)
skin["height"] = round(zmax - zmin, 3)
skin["feetZ"] = round(zmin, 3)
report["skin"] = skin


# Rest pose: how far the upper arms hang below level (0 = T pose), and scales.
def rest_dir(name):
    b = arm.data.bones.get(name)
    return (arm.matrix_world.to_3x3() @ (b.tail_local - b.head_local)).normalized() if b else None


d = rest_dir("LeftArm")
report["rest"] = {
    "armDrop": round(math.degrees(math.asin(max(-1, min(1, -d.z)))), 1) if d else None,
    "objectScale": [round(x, 4) for x in arm.scale],
    "objectRot": [round(math.degrees(x), 1) for x in arm.rotation_euler],
}

# ---------------------------------------------------------------- motion
for ob in meshes:
    bpy.data.objects.remove(ob, do_unlink=True)
actions = sorted(bpy.data.actions, key=lambda a: a.name)
if arm.animation_data:
    for t in list(arm.animation_data.nla_tracks):
        arm.animation_data.nla_tracks.remove(t)
TRACK = ["Hips", "Head", "LeftHand", "RightHand", "LeftFoot", "RightFoot", "LeftToeBase", "RightToeBase"]
TRACK = [n for n in TRACK if n in arm.pose.bones]
PAIRS = [("LeftUpLeg", "LeftLeg", "LeftFoot"), ("RightUpLeg", "RightLeg", "RightFoot"),
         ("LeftArm", "LeftForeArm", "LeftHand"), ("RightArm", "RightForeArm", "RightHand")]
DT = 1 / 60
REL = [n for n in ("Head", "LeftHand", "RightHand") if n in arm.pose.bones]
SKIP = ("Hair", "Sash", "Sleeve", "Hagoromo", "Coat", "Cape", "socket", "blade", "anchor", "neutral", "_End")
BODY = [b for b in arm.pose.bones if not any(k in b.name for k in SKIP)]


def rms(xs):
    return math.sqrt(sum(x * x for x in xs) / len(xs)) if xs else 0.0


def smooth(ps):
    # Five point quadratic fit (Savitzky-Golay): what is left over is jitter.
    c = (-3, 12, 17, 12, -3)
    return [sum((ps[i + k - 2] * c[k] for k in range(5)), Vector()) / 35 for i in range(2, len(ps) - 2)]


clips = {}
for act in actions:
    if not arm.animation_data:
        break
    arm.animation_data.action = act
    if hasattr(arm.animation_data, "action_slot") and getattr(act, "slots", None):
        arm.animation_data.action_slot = act.slots[0]
    f0, f1 = (int(round(x)) for x in act.frame_range)
    pos = {n: [] for n in TRACK}
    joints = {p[1]: [] for p in PAIRS}
    rots = []
    rel = {k: [] for k in REL}
    local = []
    for f in range(f0, f1 + 1):
        scene.frame_set(f)
        M = arm.matrix_world
        for n in TRACK:
            pos[n].append(M @ arm.pose.bones[n].head)
        for a, b, c in PAIRS:
            pa, pb, pc = (arm.pose.bones[x].head for x in (a, b, c))
            joints[b].append(math.degrees((pa - pb).angle(pc - pb)))
        hp = arm.pose.bones["Hips"].head
        for k in REL:
            rel[k].append(arm.pose.bones[k].head - hp)
        local.append({b.name: b.matrix_basis.to_quaternion() for b in BODY})
        rots.append({n: arm.pose.bones[n].matrix.to_quaternion() for n in ("Hips", "Spine2", "LeftArm", "RightArm", "LeftUpLeg", "RightUpLeg") if n in arm.pose.bones})
    n = f1 - f0 + 1
    if n < 8:
        continue
    r = {"seconds": round((n - 1) * DT, 2)}
    # Jitter: millimetres each tracked joint strays from its own smoothed path.
    jit = {}
    for name in TRACK:
        s = smooth(pos[name])
        jit[name] = rms([(pos[name][i + 2] - s[i]).length for i in range(len(s))]) * 1000
    r["jitterMm"] = round(max(jit.values()), 2)
    r["jitterHandsMm"] = round(max(jit.get("LeftHand", 0), jit.get("RightHand", 0)), 2)
    # Feet: lowest point, and how far a foot travels over the ground while it is down.
    slide, low, planted = 0.0, 1e9, 0
    for foot, toe in (("LeftFoot", "LeftToeBase"), ("RightFoot", "RightToeBase")):
        if toe not in pos:
            continue
        P = pos[toe]
        floor = min(p.z for p in P)
        low = min(low, floor)
        for i in range(1, n):
            if P[i].z < floor + 0.02 and P[i - 1].z < floor + 0.02:
                step = (P[i] - P[i - 1])
                step.z = 0
                slide += step.length
                planted += 1
    r["toeLow"] = round(low, 3)
    r["slideM"] = round(slide, 3)
    r["slideSpeed"] = round(slide / max(1, planted) / DT, 3)  # m/s while planted
    hips = pos["Hips"]
    r["travel"] = round((Vector((hips[-1].x, hips[-1].y, 0)) - Vector((hips[0].x, hips[0].y, 0))).length, 2)
    # Knees and elbows: frames locked straight, and the hardest single-frame snap.
    lock, snap = 0, 0.0
    for name, angs in joints.items():
        lock += sum(1 for a in angs if a > 177)
        snap = max(snap, max(abs(angs[i] - angs[i - 1]) for i in range(1, n)))
    r["lockedFrames"] = lock
    r["jointSnapDeg"] = round(snap, 1)
    # Seam: first pose against last, for clips that are meant to loop.
    gap = max(math.degrees(rots[0][k].rotation_difference(rots[-1][k]).angle) for k in rots[0])
    r["seamDeg"] = round(gap, 1)
    # Peak hand speed and the frame-to-frame speed change there: how sharp the accents are.
    sp = [(pos["RightHand"][i] - pos["RightHand"][i - 1]).length / DT for i in range(1, n)]
    r["handPeak"] = round(max(sp), 1)
    r["handMean"] = round(sum(sp) / len(sp), 2)
    # Relative to the pelvis, so travel does not count. Noise shows where she is
    # nearly still: what a slow joint strays from its own smoothed path.
    quiet, held, peak, frames = [], 0, 0.0, 0
    for k in REL:
        P = rel[k]
        S = smooth(P)
        for i in range(1, len(S) - 1):
            v = (S[i + 1] - S[i - 1]).length / (2 * DT)
            if k != "Head":
                peak = max(peak, v)
                frames += 1
                held += v < 0.35
            if v < 0.6:
                quiet.append((P[i + 2] - S[i]).length)
    r["quietJitterMm"] = round(rms(quiet) * 1000, 2)
    r["relHandPeak"] = round(peak, 1)
    r["heldPct"] = round(100 * held / max(1, frames))
    # Pops: the largest turn any body joint makes in one frame, and how many exceed 40 degrees.
    worst, who, pops = 0.0, "", 0
    for i in range(1, n):
        for name, q in local[i].items():
            a = math.degrees(local[i - 1][name].rotation_difference(q).angle)
            a = min(a, 360 - a)
            if a > 40:
                pops += 1
            if a > worst:
                worst, who = a, name
    r["popDeg"] = round(worst, 1)
    r["popBone"] = who
    r["pops"] = pops
    # Feet that are down but moving: share of low-foot frames under 0.2 m/s.
    still = low_n = 0
    for toe in ("LeftToeBase", "RightToeBase"):
        P = pos[toe]
        floor = min(p.z for p in P)
        for i in range(1, n):
            if P[i].z < floor + 0.02 and P[i - 1].z < floor + 0.02:
                d = P[i] - P[i - 1]
                d.z = 0
                low_n += 1
                still += d.length / DT < 0.2
    r["plantedPct"] = round(100 * still / max(1, low_n))
    r["lowFrames"] = low_n
    clips[act.name] = r
report["clips"] = clips
json.dump(report, open(out, "w", encoding="utf-8"), indent=1)
print("AUDIT", src, "bones", report["bones"], "clips", len(clips))
