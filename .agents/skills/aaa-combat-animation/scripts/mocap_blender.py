"""Blender side of the local video mocap pipeline. One operation per launch, in a fresh background process.

retarget spec out  motion.json -> new action on the target rig, candidate.blend, retarget.json
sample   spec out  an existing action -> motion.json in the same joint schema (ground truth, comparison)

Spec keys: import (optional .glb/.fbx/.blend path), rig (armature name, optional when only one), map (vrm, mixamo
or an explicit role dict), prefix, motion, action, start, hands, leg_ik, origin (first or keep), source_action,
end. Rotations are frame-aligned per bone (swing plus a twist reference); legs use two-bone IK to the source ankle.
"""
import json
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix

SIDES = ("L", "R")
PRESETS = {
    "vrm": dict(pelvis="J_Bip_C_Hips", spine=["J_Bip_C_Spine", "J_Bip_C_Chest", "J_Bip_C_UpperChest"],
                neck="J_Bip_C_Neck", head="J_Bip_C_Head", sides=dict(L="L", R="R"),
                limb=dict(clavicle="J_Bip_{s}_Shoulder", upperarm="J_Bip_{s}_UpperArm", forearm="J_Bip_{s}_LowerArm",
                          hand="J_Bip_{s}_Hand", index="J_Bip_{s}_Index1", little="J_Bip_{s}_Little1",
                          thigh="J_Bip_{s}_UpperLeg", shin="J_Bip_{s}_LowerLeg", foot="J_Bip_{s}_Foot",
                          toe="J_Bip_{s}_ToeBase")),
    "mixamo": dict(pelvis="Hips", spine=["Spine", "Spine1", "Spine2"], neck="Neck", head="Head",
                   sides=dict(L="Left", R="Right"),
                   limb=dict(clavicle="{s}Shoulder", upperarm="{s}Arm", forearm="{s}ForeArm", hand="{s}Hand",
                             index="{s}HandIndex1", little="{s}HandPinky1", thigh="{s}UpLeg", shin="{s}Leg",
                             foot="{s}Foot", toe="{s}ToeBase")),
}


def load(cfg):
    src = cfg.get("import")
    if src:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        ext = Path(src).suffix.lower()
        if ext in (".glb", ".gltf"):
            bpy.ops.import_scene.gltf(filepath=str(Path(src).resolve(strict=True)))
        elif ext == ".fbx":
            bpy.ops.import_scene.fbx(filepath=str(Path(src).resolve(strict=True)))
        elif ext == ".blend":
            bpy.ops.wm.open_mainfile(filepath=str(Path(src).resolve(strict=True)))
        else:
            raise ValueError("import must be .glb, .gltf, .fbx or .blend")
    rigs = [o for o in bpy.context.scene.objects if o.type == "ARMATURE"]
    for o in rigs:
        for track in (o.animation_data.nla_tracks if o.animation_data else []):
            track.mute = True
    if cfg.get("rig"):
        rigs = [o for o in rigs if o.name == cfg["rig"]]
    elif len(rigs) > 1 and isinstance(cfg.get("map", "vrm"), str):
        pelvis = cfg.get("prefix", "") + PRESETS[cfg.get("map", "vrm")]["pelvis"]
        rigs = [o for o in rigs if pelvis in o.data.bones]
    if len(rigs) != 1:
        raise ValueError(f"Name one armature with rig: {[o.name for o in bpy.context.scene.objects if o.type == 'ARMATURE']}")
    return rigs[0]


def roles(cfg, arm):
    m = cfg.get("map", "vrm")
    pre = cfg.get("prefix", "")
    if isinstance(m, str):
        p = PRESETS[m]
        r = dict(pelvis=p["pelvis"], spine=list(p["spine"]), neck=p["neck"], head=p["head"])
        for s in SIDES:
            for k, v in p["limb"].items():
                r[f"{k}.{s}"] = v.format(s=p["sides"][s])
    else:
        r = dict(m)
    r = {k: ([pre + x for x in v] if isinstance(v, list) else pre + v) for k, v in r.items()}
    bones = arm.data.bones
    r["spine"] = [b for b in r["spine"] if b in bones]
    need = ["pelvis", "head"] + [f"{k}.{s}" for s in SIDES for k in ("upperarm", "forearm", "hand", "thigh", "shin", "foot")]
    missing = [r.get(k) for k in need if r.get(k) not in bones]
    if missing or not r["spine"]:
        raise ValueError(f"Bones missing from {arm.name}: {missing or 'spine chain'}")
    return {k: v for k, v in r.items() if isinstance(v, list) or v in bones}


def unit(v):
    n = np.linalg.norm(v)
    return v / n if n > 1e-9 else v * 0


def basis(primary, secondary, kind):
    """kind side: x exact, z from secondary. up: z exact, x from secondary. limb: x exact, y from secondary."""
    a = unit(primary)
    b = unit(secondary - a * np.dot(secondary, a))
    if kind == "side":
        return np.column_stack([a, np.cross(b, a), b])
    if kind == "up":
        return np.column_stack([b, np.cross(a, b), a])
    return np.column_stack([a, b, np.cross(a, b)])


def axis_angle(axis, angle):
    k = unit(np.asarray(axis, float))
    K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + np.sin(angle) * K + (1 - np.cos(angle)) * K @ K


def slerp(r0, r1, t):
    q0, q1 = Matrix(r0.tolist()).to_quaternion(), Matrix(r1.tolist()).to_quaternion()
    return np.array(q0.slerp(q1, t).to_matrix())


def yaw_slerp(r0, r1, t, A):
    """Blend heading about the character's up axis linearly and the remaining swing by slerp,
    so a long gap across a turn stays upright instead of rolling over."""
    def split(r):
        m = A.T @ r @ A
        psi = float(np.arctan2(m[1, 0], m[0, 0]))
        return psi, axis_angle((0, 0, 1), -psi) @ m
    p0, s0 = split(r0)
    p1, s1 = split(r1)
    d = (p1 - p0 + np.pi) % (2 * np.pi) - np.pi
    m = axis_angle((0, 0, 1), p0 + t * d) @ slerp(s0, s1, t)
    return A @ m @ A.T


def rest_frame(arm, r):
    L = {b.name: np.array(b.matrix_local) for b in arm.data.bones}
    head = {k: L[v][:3, 3] for k, v in r.items() if isinstance(v, str)}
    tail = {k: np.array(arm.data.bones[v].tail_local) for k, v in r.items() if isinstance(v, str)}
    j = {}
    for s in SIDES:
        j[f"shoulder.{s}"], j[f"elbow.{s}"], j[f"wrist.{s}"] = head[f"upperarm.{s}"], head[f"forearm.{s}"], head[f"hand.{s}"]
        j[f"hip.{s}"], j[f"knee.{s}"], j[f"ankle.{s}"] = head[f"thigh.{s}"], head[f"shin.{s}"], head[f"foot.{s}"]
        j[f"toe.{s}"] = head[f"toe.{s}"] if f"toe.{s}" in head else tail[f"foot.{s}"]
        if f"index.{s}" in head and f"little.{s}" in head:
            j[f"index.{s}"], j[f"pinky.{s}"] = head[f"index.{s}"], head[f"little.{s}"]
        else:
            j[f"index.{s}"] = j[f"pinky.{s}"] = tail[f"hand.{s}"]
    j["hips"] = (j["hip.L"] + j["hip.R"]) / 2
    j["neck"] = (j["shoulder.L"] + j["shoulder.R"]) / 2
    side = unit(j["shoulder.L"] - j["shoulder.R"] + j["hip.L"] - j["hip.R"])
    up = unit(j["neck"] - j["hips"])
    A = basis(side, up, "side")
    return L, j, A


def order(arm):
    out = []

    def walk(b):
        out.append(b.name)
        for c in b.children:
            walk(c)
    for b in arm.data.bones:
        if not b.parent:
            walk(b)
    return out


def char_frames(j, A):
    fwd = -A[:, 1]
    f = dict(pelvis=basis(j["hip.L"] - j["hip.R"], j["neck"] - j["hips"], "side"),
             torso=basis(j["neck"] - j["hips"], j["shoulder.L"] - j["shoulder.R"], "up"))
    f["head"] = f["torso"]
    for s in SIDES:
        n_arm = unit(np.cross(j[f"elbow.{s}"] - j[f"shoulder.{s}"], fwd))
        n_leg = unit(np.cross(j[f"knee.{s}"] - j[f"hip.{s}"], -fwd))
        f[f"n_arm.{s}"], f[f"n_leg.{s}"] = n_arm, n_leg
        f[f"upperarm.{s}"] = basis(j[f"elbow.{s}"] - j[f"shoulder.{s}"], n_arm, "limb")
        f[f"forearm.{s}"] = basis(j[f"wrist.{s}"] - j[f"elbow.{s}"], n_arm, "limb")
        f[f"thigh.{s}"] = basis(j[f"knee.{s}"] - j[f"hip.{s}"], n_leg, "limb")
        f[f"shin.{s}"] = basis(j[f"ankle.{s}"] - j[f"knee.{s}"], n_leg, "limb")
        f[f"foot.{s}"] = basis(j[f"toe.{s}"] - j[f"ankle.{s}"], n_leg, "limb")
        mid = (j[f"index.{s}"] + j[f"pinky.{s}"]) / 2
        f[f"hand.{s}"] = basis(mid - j[f"wrist.{s}"], j[f"index.{s}"] - j[f"pinky.{s}"], "limb")
    return f


def bend_normal(d1, d2, prev, rest_n):
    raw = np.cross(d1, d2)
    ang = np.degrees(np.arctan2(np.linalg.norm(raw), np.dot(d1, d2)))
    w = float(np.clip((ang - 5) / 15, 0, 1))
    held = prev if prev is not None else rest_n
    held = unit(held - unit(d1) * np.dot(held, unit(d1)))
    return unit(w * unit(raw) + (1 - w) * held)


def two_bone(H, T, a, b, pole):
    d = T - H
    dist = float(np.clip(np.linalg.norm(d), abs(a - b) + 1e-5, a + b - 1e-5))
    d = unit(d)
    p = unit(pole - d * np.dot(pole, d))
    cos = (a * a + dist * dist - b * b) / (2 * a * dist)
    K = H + d * a * cos + p * a * np.sqrt(max(0, 1 - cos * cos))
    return K, H + d * dist


def retarget(cfg, out):
    arm = load(cfg)
    r = roles(cfg, arm)
    motion = json.loads(Path(cfg["motion"]).read_text("utf-8-sig"))
    names, fps = motion["joints"], float(motion["fps"])
    frames = [{n: (None if p is None else np.array(p, float)) for n, p in zip(names, fr)} for fr in motion["frames"]]
    L, rest, A = rest_frame(arm, r)
    cf = char_frames(rest, A)
    char_leg = np.mean([np.linalg.norm(rest[f"knee.{s}"] - rest[f"hip.{s}"]) + np.linalg.norm(
        rest[f"ankle.{s}"] - rest[f"knee.{s}"]) for s in SIDES])
    legs = [np.linalg.norm(fr[f"knee.{s}"] - fr[f"hip.{s}"]) + np.linalg.norm(fr[f"ankle.{s}"] - fr[f"knee.{s}"])
            for fr in frames for s in SIDES if all(fr[k] is not None for k in (f"knee.{s}", f"hip.{s}", f"ankle.{s}"))]
    if not legs:
        raise ValueError("No frame has a complete leg")
    scale = float(char_leg / np.median(legs))
    first = next((fr["hips"] for fr in frames if fr["hips"] is not None), None)
    shift = np.array([first[0], first[1], 0]) if cfg.get("origin", "first") == "first" else np.zeros(3)

    def to_arm(p):
        return None if p is None else A @ ((p - shift) * scale)
    pitch = np.radians(float(motion.get("nose_pitch_deg", 0)))
    seq = order(arm)
    want = {r["pelvis"]: "pelvis", r["head"]: "head"}
    for i, b in enumerate(r["spine"]):
        want[b] = ("spine", (i + 1) / len(r["spine"]))
    if "neck" in r:
        want[r["neck"]] = "neck"
    for s in SIDES:
        for k in ("clavicle", "upperarm", "forearm", "hand", "thigh", "shin", "foot"):
            if f"{k}.{s}" in r:
                want[r[f"{k}.{s}"]] = f"{k}.{s}"
    seg = {s: (np.linalg.norm(rest[f"knee.{s}"] - rest[f"hip.{s}"]), np.linalg.norm(rest[f"ankle.{s}"] - rest[f"knee.{s}"]))
           for s in SIDES}
    pelvis_offset = L[r["pelvis"]][:3, 3] - rest["hips"]
    normals, prevq, reach = {}, {}, {}
    holds = {}
    keys = []
    measure = []
    solved = []
    for t, fr in enumerate(frames):
        j = {k: to_arm(v) for k, v in fr.items()}
        delta = {}

        def ok(*ks):
            return all(j.get(k) is not None for k in ks)
        if ok("hip.L", "hip.R", "neck", "hips"):
            delta["pelvis"] = basis(j["hip.L"] - j["hip.R"], j["neck"] - j["hips"], "side") @ cf["pelvis"].T
        if ok("neck", "hips", "shoulder.L", "shoulder.R"):
            delta["torso"] = basis(j["neck"] - j["hips"], j["shoulder.L"] - j["shoulder.R"], "up") @ cf["torso"].T
        if ok("ear.L", "ear.R", "nose"):
            x = unit(j["ear.L"] - j["ear.R"])
            f = j["nose"] - (j["ear.L"] + j["ear.R"]) / 2
            f = axis_angle(x, -pitch) @ unit(f - x * np.dot(f, x))
            delta["head"] = np.column_stack([x, -f, np.cross(x, -f)]) @ cf["head"].T
        for s in SIDES:
            if ok(f"shoulder.{s}", f"elbow.{s}", f"wrist.{s}"):
                d1, d2 = j[f"elbow.{s}"] - j[f"shoulder.{s}"], j[f"wrist.{s}"] - j[f"elbow.{s}"]
                n = normals[f"arm.{s}"] = bend_normal(d1, d2, normals.get(f"arm.{s}"), cf[f"n_arm.{s}"])
                delta[f"upperarm.{s}"] = basis(d1, n, "limb") @ cf[f"upperarm.{s}"].T
                delta[f"forearm.{s}"] = basis(d2, n, "limb") @ cf[f"forearm.{s}"].T
                if cfg.get("hands", True) and ok(f"index.{s}", f"pinky.{s}"):
                    mid = (j[f"index.{s}"] + j[f"pinky.{s}"]) / 2
                    delta[f"hand.{s}"] = basis(mid - j[f"wrist.{s}"], j[f"index.{s}"] - j[f"pinky.{s}"],
                                               "limb") @ cf[f"hand.{s}"].T
            if ok(f"hip.{s}", f"knee.{s}", f"ankle.{s}"):
                d1, d2 = j[f"knee.{s}"] - j[f"hip.{s}"], j[f"ankle.{s}"] - j[f"knee.{s}"]
                normals[f"leg.{s}"] = bend_normal(d1, d2, normals.get(f"leg.{s}"), cf[f"n_leg.{s}"])
                delta[f"thigh.{s}"] = basis(d1, normals[f"leg.{s}"], "limb") @ cf[f"thigh.{s}"].T
                delta[f"shin.{s}"] = basis(d2, normals[f"leg.{s}"], "limb") @ cf[f"shin.{s}"].T
                if ok(f"toe.{s}"):
                    delta[f"foot.{s}"] = basis(j[f"toe.{s}"] - j[f"ankle.{s}"], normals[f"leg.{s}"],
                                               "limb") @ cf[f"foot.{s}"].T
        solved.append((j, delta, dict(normals)))
    names_all = {k for _, d, _ in solved for k in d}
    blend = cfg.get("fill", "blend") == "blend"
    for k in names_all:
        known = [t for t, (_, d, _) in enumerate(solved) if k in d]
        for t, (_, d, _) in enumerate(solved):
            if k in d:
                continue
            i = np.searchsorted(known, t)
            a, b = (known[i - 1] if i else None), (known[i] if i < len(known) else None)
            if blend and a is not None and b is not None:
                d[k] = yaw_slerp(solved[a][1][k], solved[b][1][k], (t - a) / (b - a), A)
            else:
                d[k] = solved[a if a is not None else b][1][k]
            holds[k] = holds.get(k, 0) + 1
    known = [t for t, (j, _, _) in enumerate(solved) if j.get("hips") is not None]
    for t, (j, _, _) in enumerate(solved):
        if j.get("hips") is None and known:
            i = np.searchsorted(known, t)
            a, b = (known[i - 1] if i else None), (known[i] if i < len(known) else None)
            if blend and a is not None and b is not None:
                w = (t - a) / (b - a)
                j["hips"] = (1 - w) * solved[a][0]["hips"] + w * solved[b][0]["hips"]
            else:
                j["hips"] = solved[a if a is not None else b][0]["hips"]
    for j, delta, normals in solved:
        def ok(*ks):
            return all(j.get(k) is not None for k in ks)
        P, B = {}, {}
        for name in seq:
            bone = arm.data.bones[name]
            p = bone.parent.name if bone.parent else None
            base = P[p] @ np.linalg.inv(L[p]) @ L[name] if p else L[name].copy()
            role = want.get(name)
            rname = role if isinstance(role, str) else ""
            rot = None
            if role == "pelvis" and "pelvis" in delta:
                rot = delta["pelvis"]
            elif isinstance(role, tuple) and "pelvis" in delta and "torso" in delta:
                rot = slerp(delta["pelvis"], delta["torso"], role[1])
            elif role == "neck" and "torso" in delta:
                rot = slerp(delta["torso"], delta.get("head", delta["torso"]), .5)
            elif role == "head" and "head" in delta:
                rot = delta["head"]
            elif rname.startswith("clavicle") and "torso" in delta:
                rot = delta["torso"]
                s = rname[-1]
                if cfg.get("clavicles", True) and ok(f"shoulder.{s}"):
                    up = cf["torso"][:, 2]
                    u = rest[f"shoulder.{s}"] - L[name][:3, 3]
                    rot = basis(j[f"shoulder.{s}"] - base[:3, 3], delta["torso"] @ up, "limb") @ basis(u, up, "limb").T
            elif rname.startswith(("thigh", "shin")) and cfg.get("leg_ik", True):
                s = role[-1]
                if role.startswith("thigh") and ok(f"ankle.{s}", f"knee.{s}") and f"leg.{s}" in normals:
                    H = base[:3, 3]
                    K, T = two_bone(H, j[f"ankle.{s}"], *seg[s], j[f"knee.{s}"] - H)
                    short = float(np.linalg.norm(j[f"ankle.{s}"] - T))
                    if short > 1e-4:
                        reach.setdefault(s, []).append(short / scale)
                    n = normals[f"leg.{s}"]
                    delta[f"thigh.{s}"] = basis(K - H, n, "limb") @ cf[f"thigh.{s}"].T
                    delta[f"shin.{s}"] = basis(T - K, n, "limb") @ cf[f"shin.{s}"].T
                rot = delta.get(role)
            elif rname in delta:
                rot = delta[rname]
            if rot is None:
                P[name], B[name] = base, None
                continue
            want_m = np.eye(4)
            want_m[:3, :3] = rot @ L[name][:3, :3]
            want_m[:3, 3] = base[:3, 3]
            if role == "pelvis" and j.get("hips") is not None:
                want_m[:3, 3] = j["hips"] + rot @ pelvis_offset
            P[name] = want_m
            B[name] = np.linalg.inv(base) @ want_m
        keys.append(B)
        measure.append(dict(P=P, j=j))
    pose = arm.pose
    muted = []
    for name in want:
        for c in pose.bones[name].constraints:
            if not c.mute and cfg.get("mute_constraints", True):
                c.mute = True
                muted.append(f"{name}:{c.name}")
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in pose.bones:
        pb.rotation_mode = "QUATERNION"
        pb.location, pb.rotation_quaternion, pb.scale = (0, 0, 0), (1, 0, 0, 0), (1, 1, 1)
    start = int(cfg.get("start", 1))
    for t, B in enumerate(keys):
        for name, m in B.items():
            if m is None:
                continue
            pb = pose.bones[name]
            q = Matrix(m.tolist()).to_quaternion()
            if name in prevq and prevq[name].dot(q) < 0:
                q.negate()
            prevq[name] = q
            pb.rotation_quaternion = q
            pb.keyframe_insert("rotation_quaternion", frame=start + t, group=name)
            if want.get(name) == "pelvis":
                pb.location = m[:3, 3].tolist()
                pb.keyframe_insert("location", frame=start + t, group=name)
    act = arm.animation_data.action
    act.name = cfg.get("action", "Mocap_Take")
    scene = bpy.context.scene
    scene.frame_start, scene.frame_end = start, start + len(keys) - 1
    scene.render.fps = max(1, round(fps))
    scene.render.fps_base = scene.render.fps / fps
    check = []
    for t in sorted({0, len(keys) // 2, len(keys) - 1}):
        scene.frame_set(start + t)
        bpy.context.view_layer.update()
        for name in want:
            dev = np.abs(np.array(pose.bones[name].matrix) - measure[t]["P"][name]).max()
            check.append(float(dev))
    err = {}
    for t, m in enumerate(measure):
        for s in SIDES:
            for joint, bone, at in ((f"ankle.{s}", r[f"foot.{s}"], "head"), (f"wrist.{s}", r[f"hand.{s}"], "head"),
                                    (f"knee.{s}", r[f"shin.{s}"], "head"), (f"elbow.{s}", r[f"forearm.{s}"], "head")):
                if m["j"].get(joint) is not None:
                    err.setdefault(joint, []).append(float(np.linalg.norm(m["P"][bone][:3, 3] - m["j"][joint])))
    slide = {}
    for s, spans in motion.get("contacts", {}).items():
        out_s = []
        for a, b in spans:
            pts = np.array([measure[t]["P"][r[f"foot.{s}"]][:3, 3] for t in range(a, min(b, len(measure)))])
            if len(pts):
                horiz = pts - np.outer(pts @ A[:, 2], A[:, 2])
                out_s.append(round(float(np.max(np.linalg.norm(horiz - np.median(horiz, 0), axis=1))) / scale, 4))
        slide[s] = out_s
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "candidate.blend"), copy=True)
    report = dict(rig=arm.name, action=act.name, frames=len(keys), fps=fps, start=start, scale=round(scale, 5),
                  bones={k: v for k, v in r.items()}, filled_frames=holds, fill=cfg.get("fill", "blend"), muted_constraints=muted,
                  ik_out_of_reach={k: dict(frames=len(v), max_source_m=round(max(v), 4)) for k, v in reach.items()},
                  blender_matches_solver=max(check) if check else None,
                  joint_error={k: dict(mean=round(float(np.mean(v)), 4), max=round(float(np.max(v)), 4))
                               for k, v in err.items()},
                  units="armature space; foot_slide in source metres",
                  foot_slide_source_m=slide)
    (out / "retarget.json").write_text(json.dumps(report, indent=1), "utf8")
    print(json.dumps(dict(action=act.name, frames=len(keys), check=report["blender_matches_solver"])))


def sample(cfg, out):
    arm = load(cfg)
    r = roles(cfg, arm)
    act = bpy.data.actions[cfg["source_action"]]
    arm.animation_data_create()
    arm.animation_data.action = act
    if hasattr(arm.animation_data, "action_slot") and act.slots and not arm.animation_data.action_slot:
        arm.animation_data.action_slot = act.slots[0]
    scene = bpy.context.scene
    lo, hi = act.frame_range
    start, end = int(cfg.get("start", lo)), int(cfg.get("end", hi))
    fps = float(cfg.get("fps", scene.render.fps / scene.render.fps_base))
    L, rest, A = rest_frame(arm, r)
    W = np.array(arm.matrix_world)
    world_rest = {k: W[:3, :3] @ v + W[:3, 3] for k, v in rest.items()}
    side = unit(world_rest["shoulder.L"] - world_rest["shoulder.R"] + world_rest["hip.L"] - world_rest["hip.R"])
    Aw = basis(side, world_rest["neck"] - world_rest["hips"], "side")
    height = float(np.mean([np.linalg.norm(rest[f"knee.{s}"] - rest[f"hip.{s}"]) + np.linalg.norm(
        rest[f"ankle.{s}"] - rest[f"knee.{s}"]) for s in SIDES])) * float(np.linalg.norm(W[:3, 0])) / .45
    torso = char_frames(rest, A)["torso"]
    names = ["hips", "neck", "nose", "ear.L", "ear.R"] + [f"{k}.{s}" for s in SIDES for k in (
        "shoulder", "elbow", "wrist", "index", "pinky", "thumb", "hip", "knee", "ankle", "heel", "toe")]
    rows = []
    for f in range(start, end + 1):
        scene.frame_set(f)
        bpy.context.view_layer.update()
        P = {pb.name: np.array(pb.matrix) for pb in arm.pose.bones}
        hd = {k: P[v][:3, 3] for k, v in r.items() if isinstance(v, str)}
        tl = {k: np.array(arm.pose.bones[v].tail) for k, v in r.items() if isinstance(v, str)}
        j = {}
        for s in SIDES:
            j[f"shoulder.{s}"], j[f"elbow.{s}"], j[f"wrist.{s}"] = hd[f"upperarm.{s}"], hd[f"forearm.{s}"], hd[f"hand.{s}"]
            j[f"hip.{s}"], j[f"knee.{s}"], j[f"ankle.{s}"] = hd[f"thigh.{s}"], hd[f"shin.{s}"], hd[f"foot.{s}"]
            j[f"toe.{s}"] = hd[f"toe.{s}"] if f"toe.{s}" in hd else tl[f"foot.{s}"]
            if f"index.{s}" in hd and f"little.{s}" in hd:
                j[f"index.{s}"], j[f"pinky.{s}"] = hd[f"index.{s}"], hd[f"little.{s}"]
            else:
                j[f"index.{s}"] = j[f"pinky.{s}"] = tl[f"hand.{s}"]
            j[f"thumb.{s}"] = j[f"index.{s}"]
            j[f"heel.{s}"] = j[f"ankle.{s}"] + (j[f"toe.{s}"][2] - j[f"ankle.{s}"][2]) * np.array([0, 0, 1.]) \
                - unit(j[f"toe.{s}"] - j[f"ankle.{s}"]) * .03 * height
        j["hips"] = (j["hip.L"] + j["hip.R"]) / 2
        j["neck"] = (j["shoulder.L"] + j["shoulder.R"]) / 2
        hr = P[r["head"]][:3, :3] @ L[r["head"]][:3, :3].T
        x, y, z = torso[:, 0], torso[:, 1], torso[:, 2]
        top = hd["head"]
        j["ear.L"] = top + hr @ (x * .045 + z * .05) * height
        j["ear.R"] = top + hr @ (-x * .045 + z * .05) * height
        j["nose"] = top + hr @ (-y * .06 + z * .05) * height
        row = []
        for n in names:
            p = W[:3, :3] @ j[n] + W[:3, 3]
            row.append([round(float(c), 6) for c in Aw.T @ p])
        rows.append(row)
    pos = np.array(rows)
    contacts = {}
    for s in SIDES:
        ia = names.index(f"ankle.{s}")
        z = pos[:, ia, 2]
        v = np.r_[np.inf, np.linalg.norm(np.diff(pos[:, ia, :2], axis=0), axis=1) * fps]
        mask = (z < z.min() + .04 * height) & (v < .3 * height)
        edges = np.flatnonzero(np.diff(np.r_[0, mask.astype(int), 0]))
        contacts[s] = [[int(a), int(b)] for a, b in zip(edges[::2], edges[1::2]) if b - a >= 3]
    motion = dict(version=1, fps=fps, space="Blender world: Z up, front -Y, left +X, metres", joints=names,
                  frames=rows, contacts=contacts, nose_pitch_deg=0.0,
                  source=dict(rig=arm.name, action=act.name, frames=[start, end]))
    (out / "motion.json").write_text(json.dumps(motion), "utf8")
    print(json.dumps(dict(frames=len(rows), contacts={k: len(v) for k, v in contacts.items()})))


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:]
    op, spec, folder = argv
    dest = Path(folder).resolve()
    dest.mkdir(parents=True, exist_ok=False)
    {"retarget": retarget, "sample": sample}[op](json.loads(Path(spec).read_text("utf-8-sig")), dest)
