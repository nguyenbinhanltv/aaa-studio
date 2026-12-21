"""Female Qingxiao (Xianxia Immortal Swordswoman) Dedicated Rigging, Anti-Pinch Skin Weighting,
Multi-Bone Secondary Physics Chains, Socket Setup, and 60 FPS Animation Pipeline.

Strictly post-processes the Tripo Studio MCP generated character and weapon GLBs:
  - assets/raw/qingxiao/qingxiao_female_rigged_raw.glb -> work/qingxiao-female-decoded.glb
  - assets/raw/qingxiao/qingxiao_celestial_jian_raw.glb -> work/qingxiao-jian-decoded.glb

Rig Architecture:
  - Normalized height: 1.720m, scale (1,1,1), feet on Z=0 (Y=0 in glTF), -Y forward (+Z in Three.js)
  - 65 Mixamo humanoid deform bones + Root
  - 41 dedicated secondary physics deform bones (3-4 bones per chain):
      * Hair_Back_C_1..4, Hair_Back_L_1..4, Hair_Back_R_1..4 (long back cascade)
      * Hair_Front_L_1..3, Hair_Front_R_1..3 (face-framing side locks)
      * Sleeve_L_1..3, Sleeve_R_1..3 (sheer petal flowing sleeves)
      * Sash_L_1..3, Sash_R_1..3, Sash_Back_1..3 (waist sashes & flowing silk panels)
      * Hagoromo_L_1..4, Hagoromo_R_1..4 (floating celestial silk ribbon behind shoulders)
  - 5 combat & Sword-Flight sockets:
      * weapon_socket, blade_hilt, blade_tip, scabbard_socket, flight_sword_anchor

Run:
  blender -b --python pipelines/blender/qingxiao.py
"""

import json
import math
import os
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Quaternion, Vector

BASE = Path(__file__).resolve().parent
PROJECT = BASE.parents[1]
sys.path.insert(0, str(BASE))

from rig_kit import (  # noqa: E402
    CHANNELS,
    FPS,
    MC,
    MC3,
    Rig,
    Rx,
    Ry,
    Rz,
    continuous,
    frame,
    orient,
    smooth,
)
from qingxiao_clips import analyze_qingxiao_clip, build_qingxiao_clips  # noqa: E402
from qingxiao_mocap import QingxiaoMocapPipeline  # noqa: E402
from qingxiao_keyed import replace as keyed  # noqa: E402
import qingxiao_flysword as flysword  # noqa: E402
import qingxiao_arms  # noqa: E402  (the removed tools/patches/wire-qxarms.py (tag patches-frozen))

qingxiao_arms.install(flysword)


def seg_dist(p: Vector, a: Vector, b: Vector) -> float:
    d = b - a
    l2 = d.length_squared
    if l2 < 1e-8:
        return (p - a).length
    t = max(0.0, min(1.0, (p - a).dot(d) / l2))
    return (p - (a + d * t)).length


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    if abs(edge1 - edge0) < 1e-8:
        return 1.0 if x >= edge1 else 0.0
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


# Secondary multi-bone chains in normalized Blender armature space (-Y front, +Y back, +X left, +Z up).
# Format: (chain_prefix, parent_bone, [list of joint coordinates from root to tip])
SECONDARY_CHAINS = [
    # Long cascading cerulean back hair (3 chains x 4 bones)
    (
        "Hair_Back_C",
        "Head",
        [(0.00, 0.13, 1.48), (0.00, 0.21, 1.30), (0.00, 0.29, 1.10), (0.00, 0.36, 0.90), (0.00, 0.42, 0.72)],
    ),
    (
        "Hair_Back_L",
        "Head",
        [(0.10, 0.13, 1.47), (0.15, 0.21, 1.29), (0.20, 0.29, 1.10), (0.24, 0.36, 0.91), (0.28, 0.41, 0.74)],
    ),
    (
        "Hair_Back_R",
        "Head",
        [(-0.10, 0.13, 1.47), (-0.15, 0.21, 1.29), (-0.20, 0.29, 1.10), (-0.24, 0.36, 0.91), (-0.28, 0.41, 0.74)],
    ),
    # Front face-framing cerulean hair locks (2 chains x 3 bones)
    (
        "Hair_Front_L",
        "Head",
        [(0.075, -0.085, 1.47), (0.078, -0.108, 1.34), (0.074, -0.125, 1.20), (0.068, -0.135, 1.06)],
    ),
    (
        "Hair_Front_R",
        "Head",
        [(-0.075, -0.085, 1.47), (-0.082, -0.105, 1.34), (-0.086, -0.120, 1.20), (-0.085, -0.130, 1.06)],
    ),
    # Sheer petal flowing sleeves draping from forearms (2 chains x 3 bones)
    (
        "Sleeve_L",
        "LeftForeArm",
        [(0.34, 0.04, 1.20), (0.44, 0.10, 1.04), (0.54, 0.18, 0.87), (0.62, 0.28, 0.70)],
    ),
    (
        "Sleeve_R",
        "RightForeArm",
        [(-0.34, 0.10, 1.20), (-0.44, 0.16, 1.04), (-0.54, 0.25, 0.87), (-0.61, 0.35, 0.72)],
    ),
    # Waist sashes & outer silk skirt panels (3 chains x 3 bones)
    (
        "Sash_L",
        "Hips",
        [(0.17, 0.06, 0.92), (0.23, 0.15, 0.74), (0.29, 0.26, 0.54), (0.35, 0.38, 0.34)],
    ),
    (
        "Sash_R",
        "Hips",
        [(-0.17, 0.07, 0.92), (-0.23, 0.16, 0.74), (-0.29, 0.27, 0.54), (-0.35, 0.38, 0.34)],
    ),
    (
        "Sash_Back",
        "Hips",
        [(0.00, 0.16, 0.92), (0.00, 0.25, 0.73), (0.00, 0.35, 0.52), (0.00, 0.45, 0.32)],
    ),
    # Floating celestial silk ribbon (hagoromo) arching cleanly behind shoulders without touching arms (2 chains x 4 bones)
    (
        "Hagoromo_L",
        "Spine2",
        [(0.12, 0.22, 1.50), (0.30, 0.26, 1.56), (0.48, 0.30, 1.40), (0.56, 0.33, 1.14), (0.58, 0.36, 0.86)],
    ),
    (
        "Hagoromo_R",
        "Spine2",
        [(-0.12, 0.22, 1.50), (-0.30, 0.26, 1.56), (-0.48, 0.30, 1.40), (-0.56, 0.33, 1.14), (-0.58, 0.36, 0.86)],
    ),
]


class QingxiaoRig(Rig):
    """A-pose-aware analytic IK solver, secondary chain builder, and anti-pinch skinning pipeline."""

    TARGET_HEIGHT = 1.72
    GRIP_Z = 0.0
    HILT_Z = 0.17
    TIP_Z = 1.11

    # Targeted anti-pinch relaxation zones across shoulders, armpits, elbows, wrists, waist, hips, knees, ankles.
    SOFT = (
        ("LeftShoulder", 0.15, 0.75, 5),
        ("RightShoulder", 0.15, 0.75, 5),
        ("LeftArm", 0.17, 0.85, 6),
        ("RightArm", 0.17, 0.85, 6),
        ("LeftForeArm", 0.11, 0.65, 4),
        ("RightForeArm", 0.11, 0.65, 4),
        ("LeftHand", 0.065, 0.55, 3),
        ("RightHand", 0.065, 0.55, 3),
        ("Spine2", 0.17, 0.65, 5),
        ("Spine1", 0.17, 0.65, 5),
        ("Spine", 0.18, 0.68, 5),
        ("Hips", 0.19, 0.72, 6),
        ("LeftUpLeg", 0.19, 0.85, 6),
        ("RightUpLeg", 0.19, 0.85, 6),
        ("LeftLeg", 0.10, 0.62, 4),
        ("RightLeg", 0.10, 0.62, 4),
        ("LeftFoot", 0.075, 0.55, 3),
        ("RightFoot", 0.075, 0.55, 3),
    )

    def __init__(self):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        char_path = PROJECT / "work" / "qingxiao-female-decoded.glb"
        if not char_path.exists():
            raise FileNotFoundError(f"Missing decoded Tripo female character GLB: {char_path}")

        bpy.ops.import_scene.gltf(filepath=str(char_path))
        for o in list(bpy.context.scene.objects):
            if o.type == "MESH" and (o.parent is None or len(o.data.polygons) < 100):
                bpy.data.objects.remove(o, do_unlink=True)

        self.arm = next(o for o in bpy.context.scene.objects if o.type == "ARMATURE")
        self.mesh = next(o for o in bpy.context.scene.objects if o.type == "MESH")
        self.arm.name = "Qingxiao"
        self.mesh.name = "Qingxiao_Body"

        self._normalize_character()
        self._edit_rig()
        self._sample_vertex_albedo()
        self._inject_clavicle_volume_weights()
        self._rebind_secondary_chains()
        self.weights = self._smooth_weights_clean()
        self._verify_weight_health()
        self._capture()
        self._capture_arm_rest()
        self.sword, self.scabbard = self._attach_tripo_weapons()

        scene = bpy.context.scene
        scene.render.fps = FPS
        scene.frame_start = 0
        self.arm.animation_data_create()
        self.blade = self.sword

    def _normalize_character(self):
        """Normalize Tripo female character to 1.720m, scale (1,1,1), feet on Z=0, -Y forward (+Z Three.js)."""
        arm, mesh = self.arm, self.mesh
        bpy.context.view_layer.update()

        if arm.matrix_world != Matrix.Identity(4):
            m = arm.matrix_world.copy()
            arm.data.transform(m)
            arm.matrix_world = Matrix.Identity(4)
        if mesh.matrix_world != Matrix.Identity(4):
            m = mesh.matrix_world.copy()
            mesh.data.transform(m)
            mesh.matrix_world = Matrix.Identity(4)

        for b in arm.data.bones:
            if b.name.startswith("mixamorig:"):
                b.name = b.name.replace("mixamorig:", "")
        for vg in mesh.vertex_groups:
            if vg.name.startswith("mixamorig:"):
                vg.name = vg.name.replace("mixamorig:", "")

        verts_co = [v.co for v in mesh.data.vertices]
        z_min = min(v.z for v in verts_co)
        z_max = max(v.z for v in verts_co)
        raw_h = max(1e-4, z_max - z_min)
        scale = self.TARGET_HEIGHT / raw_h

        hips_h = arm.data.bones["Hips"].head_local
        offset = Vector((hips_h.x, hips_h.y, z_min))

        # Raw Tripo character faces +X; rotate -90 deg about Z so Blender forward is -Y (+Z in Three.js).
        xform = Matrix.Scale(scale, 4) @ Matrix.Rotation(-math.pi / 2, 4, "Z") @ Matrix.Translation(-offset)
        mesh.data.transform(xform)
        arm.data.transform(xform)
        mesh.data.update()

        # Clamp floor epsilon cleanly to z >= 0.0000.
        z0 = min(v.co.z for v in mesh.data.vertices)
        shift = Matrix.Identity(4)
        if abs(z0) > 1e-6:
            shift = Matrix.Translation((0.0, 0.0, -z0))
            mesh.data.transform(shift)
            arm.data.transform(shift)
            mesh.data.update()

        self.norm_scale = scale
        self.norm_xform = shift @ xform

        bpy.context.view_layer.update()
        zs = [v.co.z for v in mesh.data.vertices]
        print(
            f"CHAR normalized: height={max(zs)-min(zs):.4f}m minZ={min(zs):.5f} maxZ={max(zs):.5f} "
            f"scale={tuple(arm.scale)}"
        )

    def _edit_rig(self):
        """Add Root, combat/flight sockets, and 41 multi-bone secondary physics chains."""
        arm = self.arm
        bpy.context.view_layer.objects.active = arm
        bpy.ops.object.mode_set(mode="EDIT")
        eb = arm.data.edit_bones

        # 1. Root bone on ground origin
        root = eb.new("Root")
        root.head, root.tail = (0.0, 0.0, 0.0), (0.0, -0.25, 0.0)
        root.use_deform = False
        eb["Hips"].parent = root

        # 2. A-pose accurate weapon_socket, blade_hilt, blade_tip on RightHand
        hand = eb["RightHand"]
        fore = eb["RightForeArm"]
        wrist = MC3 @ hand.head
        elbow = MC3 @ fore.head
        f0 = (wrist - elbow).normalized()
        mid_b = eb.get("RightHandMiddle1")
        palm_dir = (MC3 @ mid_b.head - wrist).normalized() if mid_b else f0
        origin = wrist + palm_dir * 0.068 + Vector((0.0, 0.0, -0.018))

        b_dir = (f0 * 0.34 + Vector((0.0, 0.94, 0.0))).normalized()
        e_dir = (f0 - b_dir * f0.dot(b_dir)).normalized()
        up_dir = e_dir.cross(b_dir).normalized()
        self.SOCKET_BLADE = b_dir
        self.SOCKET_EDGE = e_dir

        sock = eb.new("weapon_socket")
        sock.use_connect = False
        sock.parent = hand
        sock.head = MC3 @ origin
        sock.tail = MC3 @ (origin + b_dir * 0.08)
        sock.align_roll(MC3 @ up_dir)
        sock.use_deform = False

        for name, z in (("blade_hilt", self.HILT_Z), ("blade_tip", self.TIP_Z)):
            n = eb.new(name)
            n.parent = sock
            p = origin + b_dir * (z - self.GRIP_Z)
            n.head = MC3 @ p
            n.tail = MC3 @ (p + b_dir * 0.05)
            n.align_roll(MC3 @ up_dir)
            n.use_deform = False

        # 3. Scabbard socket at left hip (+X in Blender armature space)
        hips_head = eb["Hips"].head
        scab = eb.new("scabbard_socket")
        scab.use_connect = False
        scab.parent = eb["Hips"]
        scab.head = Vector((0.162, 0.032, hips_head.z - 0.025))
        scab.tail = scab.head + Vector((0.02, -0.10, 0.0))
        scab.use_deform = False

        # 4. Underside flight sword anchor cleanly beneath sandal soles (no sandal clipping)
        flight = eb.new("flight_sword_anchor")
        flight.use_connect = False
        flight.parent = root
        flight.head = Vector((0.0, 0.0, -0.022))
        flight.tail = Vector((0.0, -0.14, -0.022))
        flight.use_deform = False

        # 5. Multi-bone secondary physics chains (3-4 deform bones each)
        self.secondary_bone_names = set()
        for prefix, parent_name, pts in SECONDARY_CHAINS:
            parent_eb = eb[parent_name]
            prev_eb = parent_eb
            for idx in range(len(pts) - 1):
                bname = f"{prefix}_{idx + 1}"
                nb = eb.new(bname)
                nb.use_connect = idx > 0
                nb.parent = prev_eb
                nb.head = Vector(pts[idx])
                nb.tail = Vector(pts[idx + 1])
                nb.use_deform = True
                prev_eb = nb
                self.secondary_bone_names.add(bname)

        bpy.ops.object.mode_set(mode="OBJECT")
        for pb in arm.pose.bones:
            pb.rotation_mode = "QUATERNION"
        print(f"ARMATURE built: total_bones={len(arm.data.bones)} secondary_deform_bones={len(self.secondary_bone_names)}")

    def _sample_vertex_albedo(self):
        """Sample Tripo albedo texture at each vertex UV to distinguish hair vs skin vs alabaster silk."""
        me = self.mesh.data
        mat = me.materials[0]
        img = next((n.image for n in mat.node_tree.nodes if n.type == "TEX_IMAGE" and n.image), None)
        self.v_col = {}
        if not img:
            return
        w, h = img.size
        px = list(img.pixels)
        uv_layer = me.uv_layers.active.data
        for poly in me.polygons:
            for li in poly.loop_indices:
                vi = me.loops[li].vertex_index
                if vi in self.v_col:
                    continue
                uv = uv_layer[li].uv
                ix = max(0, min(w - 1, int((uv.x % 1.0) * w)))
                iy = max(0, min(h - 1, int((uv.y % 1.0) * h)))
                off = (iy * w + ix) * 4
                self.v_col[vi] = (px[off], px[off + 1], px[off + 2])

    def _inject_clavicle_volume_weights(self):
        """Eliminate armpit collapse and shoulder flattening by blending Clavicle between Spine2 and Arm."""
        ob, me = self.mesh, self.mesh.data
        bones = self.arm.data.bones
        vg = {g.name: g for g in ob.vertex_groups}
        vg_by_idx = {g.index: g.name for g in ob.vertex_groups}
        injected = 0

        for side in ("Left", "Right"):
            sh_b = bones[side + "Shoulder"]
            arm_b = bones[side + "Arm"]
            sh_h = sh_b.head_local
            arm_h = arm_b.head_local
            axis = (arm_h - sh_h).normalized()
            span = (arm_h - sh_h).length

            sh_vg = vg[side + "Shoulder"]
            arm_vg = vg[side + "Arm"]
            sp2_vg = vg["Spine2"]

            for v in me.vertices:
                p = v.co
                # Check vertices in shoulder/clavicle/armpit transition capsule (exclude long back hair y > 0.14)
                if p.y > 0.14 or p.z < 1.18 or p.z > 1.48:
                    continue
                d_seg = seg_dist(p, sh_h, arm_h)
                if d_seg > 0.13:
                    continue
                # Must already belong primarily to upper torso or arm
                wmap = {vg_by_idx[g.group]: g.weight for g in v.groups if g.weight > 1e-4}
                arm_w = wmap.get(side + "Arm", 0.0)
                torso_w = wmap.get("Spine2", 0.0) + wmap.get("Spine1", 0.0) + wmap.get(side + "Shoulder", 0.0)
                if arm_w + torso_w < 0.45:
                    continue
                # Bell curve peaking along clavicle midpoint so deltoid & armpit bridge smoothly
                u = (p - sh_h).dot(axis) / max(1e-4, span)
                if u < -0.25 or u > 1.35:
                    continue
                radial = 1.0 - smoothstep(0.05, 0.13, d_seg)
                clav_share = 0.42 * radial * math.exp(-((u - 0.55) / 0.58) ** 2)
                if clav_share < 0.03:
                    continue
                # Preserve existing non-shoulder weights scaled cleanly
                keep = 1.0 - clav_share
                new_w = {k: w * keep for k, w in wmap.items()}
                new_w[side + "Shoulder"] = new_w.get(side + "Shoulder", 0.0) + clav_share
                # Also soften harsh armpit Spine1->Arm jumps by sharing slightly with Spine2
                if p.z < arm_h.z - 0.02 and arm_w > 0.2 and wmap.get("Spine1", 0.0) > 0.15:
                    shift = new_w["Spine1"] * 0.45
                    new_w["Spine1"] -= shift
                    new_w["Spine2"] = new_w.get("Spine2", 0.0) + shift
                for g in v.groups:
                    if vg_by_idx[g.group] not in new_w:
                        vg[vg_by_idx[g.group]].remove([v.index])
                for bn, w in new_w.items():
                    if w > 0.003:
                        vg[bn].add([v.index], w, "REPLACE")
                injected += 1
        print(f"CLAVICLE anti-pinch blending applied on {injected} shoulder/armpit vertices")

    def _rebind_secondary_chains(self):
        """Bind hair cascade, front hair locks, hanging petal sleeves, and waist sashes onto their
        dedicated multi-bone secondary chains using Parent-Preserving Weight Splitting + Whole-Shell
        Isolation so NO connected triangle edge can ever tear across a region boundary."""
        ob, me = self.mesh, self.mesh.data
        bones = self.arm.data.bones
        for bname in self.secondary_bone_names:
            if bname not in ob.vertex_groups:
                ob.vertex_groups.new(name=bname)
        vg = {g.name: g for g in ob.vertex_groups}
        vg_by_idx = {g.index: g.name for g in ob.vertex_groups}

        # Precompute chain segments (head, tail)
        chain_segs = {}
        for prefix, parent_name, pts in SECONDARY_CHAINS:
            segs = [(f"{prefix}_{i + 1}", Vector(pts[i]), Vector(pts[i + 1])) for i in range(len(pts) - 1)]
            chain_segs[prefix] = (parent_name, segs)

        # Build welded 3D topological shells so disconnected shells (hair cascade, detached sleeves)
        # can be cleaned as whole units without ever introducing an inter-vertex cliff.
        pt_map, v2p, pts = {}, [], []
        for v in me.vertices:
            k = (round(v.co.x, 4), round(v.co.y, 4), round(v.co.z, 4))
            idx = pt_map.get(k)
            if idx is None:
                idx = len(pts)
                pt_map[k] = idx
                pts.append(v.co.copy())
            v2p.append(idx)
        adj = [set() for _ in range(len(pts))]
        for e in me.edges:
            a, b = v2p[e.vertices[0]], v2p[e.vertices[1]]
            if a != b:
                adj[a].add(b)
                adj[b].add(a)
        shell_of_pt = [-1] * len(pts)
        shells = []
        for i in range(len(pts)):
            if shell_of_pt[i] != -1:
                continue
            sid = len(shells)
            q, comp = [i], []
            shell_of_pt[i] = sid
            while q:
                u = q.pop()
                comp.append(u)
                for nb in adj[u]:
                    if shell_of_pt[nb] == -1:
                        shell_of_pt[nb] = sid
                        q.append(nb)
            shells.append(comp)

        # Classify purely disconnected secondary shells (hair shell, left/right petal sleeve shells, waist tassels/sashes)
        hair_shells = set()
        sleeve_l_shells = set()
        sleeve_r_shells = set()
        sash_shells = set()
        for sid, comp in enumerate(shells):
            if len(comp) < 12 or len(comp) > 2500:
                continue
            xs = [pts[i].x for i in comp]
            ys = [pts[i].y for i in comp]
            zs = [pts[i].z for i in comp]
            if max(zs) > 1.50 and (max(ys) > 0.30 or min(ys) < -0.11) and min(zs) > 0.70:
                hair_shells.add(sid)
            elif min(xs) > 0.14 and max(xs) > 0.50 and min(zs) > 0.60 and max(zs) < 1.40:
                sleeve_l_shells.add(sid)
            elif max(xs) < -0.14 and min(xs) < -0.50 and min(zs) > 0.60 and max(zs) < 1.40:
                sleeve_r_shells.add(sid)
            elif min(zs) > 0.25 and max(zs) < 1.08 and max(abs(x) for x in xs) < 0.45 and len(comp) < 600:
                sash_shells.add(sid)

        L_hip, L_kn = bones["LeftUpLeg"].head_local, bones["LeftLeg"].head_local
        R_hip, R_kn = bones["RightUpLeg"].head_local, bones["RightLeg"].head_local
        L_el, L_wr = bones["LeftForeArm"].head_local, bones["LeftHand"].head_local
        R_el, R_wr = bones["RightForeArm"].head_local, bones["RightHand"].head_local

        def set_vertex_weights(vi: int, wdict: dict):
            top = sorted(((k, w) for k, w in wdict.items() if w > 0.003), key=lambda x: -x[1])[:4]
            tot = sum(w for _, w in top)
            if tot <= 1e-6:
                return
            norm = {k: w / tot for k, w in top}
            v = me.vertices[vi]
            for g in list(v.groups):
                if vg_by_idx[g.group] not in norm:
                    vg[vg_by_idx[g.group]].remove([vi])
            for bn, w in norm.items():
                vg[bn].add([vi], w, "REPLACE")

        def chain_weights(p: Vector, segs, falloff: float = 0.12):
            raw = [(bname, math.exp(-((seg_dist(p, a, b) / falloff) ** 2))) for bname, a, b in segs]
            tot = sum(w for _, w in raw) or 1.0
            return {k: w / tot for k, w in raw}

        counts = {"hair_back": 0, "hair_front": 0, "sleeve": 0, "sash": 0}

        for v in me.vertices:
            p = v.co
            sid = shell_of_pt[v2p[v.index]]
            wmap = {vg_by_idx[g.group]: g.weight for g in v.groups if g.weight > 1e-4}

            # Case A: Whole disconnected hair shell -> purge erroneous limb weights and bind cleanly to Head + Hair chains
            if sid in hair_shells:
                if p.y > 0.06 and p.z < 1.50:
                    t_hair = smoothstep(1.50, 1.28, p.z)
                    wL = math.exp(-((p.x - 0.17) / 0.16) ** 2)
                    wC = math.exp(-((p.x - 0.00) / 0.14) ** 2)
                    wR = math.exp(-((p.x + 0.17) / 0.16) ** 2)
                    wsum = wL + wC + wR
                    wdict = {"Head": 1.0 - t_hair}
                    for pref, share in (("Hair_Back_L", wL / wsum), ("Hair_Back_C", wC / wsum), ("Hair_Back_R", wR / wsum)):
                        if share < 0.05:
                            continue
                        for bn, w in chain_weights(p, chain_segs[pref][1], 0.14).items():
                            wdict[bn] = wdict.get(bn, 0.0) + w * share * t_hair
                    set_vertex_weights(v.index, wdict)
                    counts["hair_back"] += 1
                elif p.y < -0.04 and p.z < 1.48 and abs(p.x) > 0.02:
                    t_lock = smoothstep(1.48, 1.32, p.z)
                    pref = "Hair_Front_L" if p.x > 0 else "Hair_Front_R"
                    wdict = {"Head": 1.0 - t_lock}
                    for bn, w in chain_weights(p, chain_segs[pref][1], 0.11).items():
                        wdict[bn] = wdict.get(bn, 0.0) + w * t_lock
                    set_vertex_weights(v.index, wdict)
                    counts["hair_front"] += 1
                else:
                    # Crown / upper hair stays cleanly on Head (zero arm/leg leaks!)
                    set_vertex_weights(v.index, {"Head": 1.0})
                continue

            # Case A2: Disconnected waist sash / silk tassel shells -> bind cleanly to Hips + Sash chains
            if sid in sash_shells:
                t_sash = smoothstep(0.95, 0.76, p.z)
                wL = math.exp(-((p.x - 0.22) / 0.16) ** 2) if p.x > -0.02 else 0.0
                wR = math.exp(-((p.x + 0.22) / 0.16) ** 2) if p.x < 0.02 else 0.0
                wB = math.exp(-((p.x) / 0.15) ** 2) * (1.0 if p.y > 0.06 else 0.25)
                wsum = wL + wR + wB + 1e-6
                wdict = {"Hips": 1.0 - t_sash}
                for pref, share in (("Sash_L", wL / wsum), ("Sash_R", wR / wsum), ("Sash_Back", wB / wsum)):
                    if share < 0.05:
                        continue
                    for bn, w in chain_weights(p, chain_segs[pref][1], 0.16).items():
                        wdict[bn] = wdict.get(bn, 0.0) + w * share * t_sash
                set_vertex_weights(v.index, wdict)
                counts["sash"] += 1
                continue

            # Case B: Whole disconnected Left / Right petal sleeve shells -> purge leg/head leaks, bind smoothly to ForeArm + Sleeve chain
            if sid in sleeve_l_shells:
                t_hang = smoothstep(1.24, 1.02, p.z)
                wdict = {"LeftForeArm": (1.0 - t_hang) * 0.78, "LeftArm": (1.0 - t_hang) * 0.22}
                for bn, w in chain_weights(p, chain_segs["Sleeve_L"][1], 0.14).items():
                    wdict[bn] = wdict.get(bn, 0.0) + w * t_hang
                set_vertex_weights(v.index, wdict)
                counts["sleeve"] += 1
                continue

            if sid in sleeve_r_shells:
                t_hang = smoothstep(1.24, 1.02, p.z)
                wdict = {"RightForeArm": (1.0 - t_hang) * 0.78, "RightArm": (1.0 - t_hang) * 0.22}
                for bn, w in chain_weights(p, chain_segs["Sleeve_R"][1], 0.14).items():
                    wdict[bn] = wdict.get(bn, 0.0) + w * t_hang
                set_vertex_weights(v.index, wdict)
                counts["sleeve"] += 1
                continue

            # Case C: Connected body/dress mesh -> STRICTLY Parent-Preserving Weight Splitting!
            # Only split a parent bone's OWN existing weight share into its child chain so rest-pose
            # continuity is mathematically 100% preserved across every single triangle edge.
            changed = False
            new_w = dict(wmap)

            # C1. Head-owned hair locks (front side-locks & back hair attached to head shell)
            head_w = new_w.get("Head", 0.0)
            if head_w > 0.25 and p.z < 1.48:
                if p.y < -0.05 and 1.04 <= p.z <= 1.48 and abs(p.x) > 0.025:
                    t_lock = smoothstep(1.48, 1.32, p.z) * smoothstep(-0.05, -0.09, p.y)
                    if t_lock > 0.02:
                        pref = "Hair_Front_L" if p.x > 0 else "Hair_Front_R"
                        new_w["Head"] = head_w * (1.0 - t_lock)
                        for bn, w in chain_weights(p, chain_segs[pref][1], 0.11).items():
                            new_w[bn] = new_w.get(bn, 0.0) + head_w * t_lock * w
                        counts["hair_front"] += 1
                        changed = True
                elif p.y > 0.09 and 0.72 <= p.z <= 1.48 and abs(p.x) < 0.35:
                    t_hair = smoothstep(1.48, 1.28, p.z) * smoothstep(0.09, 0.15, p.y)
                    if t_hair > 0.02:
                        wL = math.exp(-((p.x - 0.17) / 0.16) ** 2)
                        wC = math.exp(-((p.x - 0.00) / 0.14) ** 2)
                        wR = math.exp(-((p.x + 0.17) / 0.16) ** 2)
                        wsum = wL + wC + wR
                        new_w["Head"] = head_w * (1.0 - t_hair)
                        for pref, share in (("Hair_Back_L", wL / wsum), ("Hair_Back_C", wC / wsum), ("Hair_Back_R", wR / wsum)):
                            if share < 0.05:
                                continue
                            for bn, w in chain_weights(p, chain_segs[pref][1], 0.14).items():
                                new_w[bn] = new_w.get(bn, 0.0) + head_w * t_hair * share * w
                        counts["hair_back"] += 1
                        changed = True

            # C2. Left/Right ForeArm-owned sleeve drapes
            for side, fbone, pref, el, wr in (
                (1, "LeftForeArm", "Sleeve_L", L_el, L_wr),
                (-1, "RightForeArm", "Sleeve_R", R_el, R_wr),
            ):
                fw = new_w.get(fbone, 0.0)
                if fw > 0.25 and p.x * side > 0.24 and p.z < el.z - 0.02:
                    d_arm = seg_dist(p, el, wr)
                    t_slv = smoothstep(el.z - 0.02, el.z - 0.20, p.z) * smoothstep(0.055, 0.11, d_arm)
                    if t_slv > 0.02:
                        new_w[fbone] = fw * (1.0 - t_slv)
                        for bn, w in chain_weights(p, chain_segs[pref][1], 0.14).items():
                            new_w[bn] = new_w.get(bn, 0.0) + fw * t_slv * w
                        counts["sleeve"] += 1
                        changed = True

            # C3. Hips-owned flowing outer skirt & waist sash panels
            hips_w = new_w.get("Hips", 0.0)
            if hips_w > 0.20 and 0.26 <= p.z <= 0.92 and p.y > -0.06:
                d_th = min(seg_dist(p, L_hip, L_kn), seg_dist(p, R_hip, R_kn))
                t_sash = smoothstep(0.92, 0.74, p.z) * smoothstep(0.105, 0.165, d_th)
                if t_sash > 0.02:
                    wL = math.exp(-((p.x - 0.24) / 0.16) ** 2) if p.x > -0.02 else 0.0
                    wR = math.exp(-((p.x + 0.24) / 0.16) ** 2) if p.x < 0.02 else 0.0
                    wB = math.exp(-((p.x) / 0.15) ** 2) * (1.0 if p.y > 0.10 else 0.2)
                    wsum = wL + wR + wB + 1e-6
                    new_w["Hips"] = hips_w * (1.0 - t_sash)
                    for pref, share in (("Sash_L", wL / wsum), ("Sash_R", wR / wsum), ("Sash_Back", wB / wsum)):
                        if share < 0.05:
                            continue
                        for bn, w in chain_weights(p, chain_segs[pref][1], 0.16).items():
                            new_w[bn] = new_w.get(bn, 0.0) + hips_w * t_sash * share * w
                    counts["sash"] += 1
                    changed = True

            if changed:
                set_vertex_weights(v.index, new_w)

        print(
            f"SECONDARY CHAINS (tear-free parent-preserving + {len(hair_shells)} hair / "
            f"{len(sleeve_l_shells)+len(sleeve_r_shells)} sleeve shells): {counts}"
        )

    def _smooth_weights_clean(self):
        """Seam-welded Laplacian weight smoothing over all bend joints & secondary chain roots.
        Strictly enforces <= 4 normalized influences per vertex and prevents cross-region bleeding."""
        ob, me = self.mesh, self.mesh.data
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
        # Include secondary chain roots for smooth attachment transitions
        smooth_specs = list(self.SOFT) + [
            (f"{pref}_1", 0.11, 0.55, 3) for pref, _, _ in SECONDARY_CHAINS if not pref.startswith("Hagoromo")
        ]
        before = [dict(w) for w in W]
        for name, radius, strength, passes in smooth_specs:
            if name not in bones:
                continue
            centre = self.arm.matrix_world @ bones[name].head_local
            region = [(i, 1.0 - (P[i] - centre).length / radius) for i in range(n) if (P[i] - centre).length < radius]
            for _ in range(passes):
                fresh = {}
                for i, fall in region:
                    if not links[i]:
                        continue
                    mean = {}
                    inv_deg = 1.0 / len(links[i])
                    for j in links[i]:
                        for g, w in W[j].items():
                            mean[g] = mean.get(g, 0.0) + w * inv_deg
                    k = strength * fall * fall * (3.0 - 2.0 * fall) * 0.5
                    out = {g: w * (1.0 - k) for g, w in W[i].items()}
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
            for g in list(v.groups):
                if g.group not in w:
                    groups[g.group].remove([v.index])
            for g, x in w.items():
                groups[g].add([v.index], x, "REPLACE")

        print(f"WEIGHTS relaxed on {changed} of {n} points ({len(me.vertices)} vertices)")
        return changed

    def _verify_weight_health(self):
        """Assert zero orphan vertices, max 4 influences, and normalized weights."""
        me = self.mesh.data
        zero = over4 = unnorm = 0
        for v in me.vertices:
            ws = [g.weight for g in v.groups if g.weight > 1e-4]
            if not ws:
                zero += 1
            if len(ws) > 4:
                over4 += 1
            if abs(sum(ws) - 1.0) > 0.02:
                unnorm += 1
        print(f"WEIGHT_QA: verts={len(me.vertices)} zero={zero} over4={over4} unnormalized={unnorm}")
        assert zero == 0 and over4 == 0 and unnorm == 0, f"Weight QA failed: {zero=}, {over4=}, {unnorm=}"

    def _capture_arm_rest(self):
        """Record true A-pose upper-arm and forearm rest directions & frames."""
        pos = lambda n: self.rest[n].translation
        self.arm_rest = {}
        for side in ("Left", "Right"):
            u0 = (pos(side + "ForeArm") - pos(side + "Arm")).normalized()
            f0 = (pos(side + "Hand") - pos(side + "ForeArm")).normalized()
            nu = u0.cross(Vector((0.0, -1.0, 0.0))).normalized()
            nf = f0.cross(Vector((0.0, -1.0, 0.0))).normalized()
            self.arm_rest[side] = (u0, f0, frame(nu, u0), frame(nf, f0))

    def solve(self, pose, report=None, carry=None):
        """A-pose-accurate analytic IK solve for legs, spine, clavicles, arms, sword wrist, and fingers."""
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

        delta = pose["look"][0] - (hyaw + cyaw)
        ry = 0.9 * math.sin(delta) + pose["head"][0]
        rp = -0.6 * (hpitch + cpitch) + pose["head"][1]
        rr = -0.5 * (hroll + croll) + pose["head"][2]
        D["Neck"] = Dc @ orient(ry * 0.4, rp * 0.4, rr * 0.4)
        D["Head"] = Dc @ orient(ry, rp, rr)

        arms = {}
        for side, sgn, hk, ek in (("Right", 1, "hr", "er"), ("Left", -1, "hl", "el")):
            d, ext = pose[hk]
            rest_dir = self.arm_rest[side][0]
            share = 0.16 + 0.26 * max(0.0, d.z) + 0.12 * max(0.0, d.y) + 0.08 * max(0.0, -sgn * d.x)
            lift = rest_dir.slerp(d, min(0.45, share), rest_dir)
            D[side + "Shoulder"] = Dc @ rest_dir.rotation_difference(lift).to_matrix()
            arms[side] = (sgn, d, ext, pose[ek])

        W = self.fk(D, P)
        sink = 0.0
        for side, key in (("Left", "fl"), ("Right", "fr")):
            x, y, z, _, pitch = pose[key]
            if z > 0.018 or abs(pitch) > 0.12:
                continue
            hip = W[side + "UpLeg"].translation
            reach = sum(self.len[side + "Leg"]) * 0.998
            rise = math.sqrt(max(0.0, reach**2 - (x - hip.x) ** 2 - (y - hip.y) ** 2))
            sink = max(sink, hip.z - self.ankle[side] - z - rise)
        if sink > 0:
            P["Hips"].z -= min(0.115, sink)
            W = self.fk(D, P)

        # Legs
        total_yaw = hyaw
        for side, sgn, fk_, kk in (("Left", 1, "fl", "kl"), ("Right", -1, "fr", "kr")):
            x, y, z, fyaw, fpitch = pose[fk_]
            l1, l2 = self.len[side + "Leg"]
            lift = 0.09 * math.sin(max(fpitch, 0.0)) + 0.045 * math.sin(max(-fpitch, 0.0))
            target = Vector((x, y, self.ankle[side] + z + lift))
            origin = W[side + "UpLeg"].translation
            pole = Rz(0.5 * (fyaw + total_yaw) + sgn * pose[kk][0]) @ Vector((0, 1, 0))
            knee, ankle, n, over = self._ik(origin, target, l1, l2, pole)
            n0 = Vector((0, 0, -1)).cross(Vector((0, 1, 0))).normalized()
            for bone, a, b_ in ((side + "UpLeg", origin, knee), (side + "Leg", knee, ankle)):
                y0 = (
                    self.rest[side + ("Leg" if bone.endswith("UpLeg") else "Foot")].translation
                    - self.rest[bone].translation
                ).normalized()
                F0 = frame(n0, y0)
                F = frame(n, (b_ - a))
                D[bone] = F @ F0.transposed()
            D[side + "Foot"] = Rz(fyaw) @ Rx(-fpitch)
            w = smooth(0.03, 0.14, z) if fpitch > 0 else 1.0
            bend = fpitch * (1 - w)
            if carry is not None:
                was = carry.get(side + "toe", bend)
                if abs(bend) < abs(was):
                    bend = was + min(0.2, max(-0.2, bend - was))
                carry[side + "toe"] = bend
            D[side + "ToeBase"] = Rz(fyaw) @ Rx(bend - fpitch)
            if report is not None and over:
                report["leg_over"] = report.get("leg_over", 0) + 1

        # Arms (exact A-pose rest frames F0_upper / F0_fore)
        S0 = frame(self.SOCKET_EDGE, self.SOCKET_BLADE)
        turn = 2 * math.pi
        wrap = lambda a: (a + math.pi) % turn - math.pi
        for side, (sgn, d, ext, pole) in arms.items():
            l1, l2 = self.len[side + "Arm"]
            origin = W[side + "Arm"].translation
            target = origin + (Dc @ d) * ((l1 + l2) * min(1.0, max(0.25, ext)))
            pole = Dc @ pole
            _, f0_rest, F0_u, F0_f = self.arm_rest[side]
            blade = None
            if side != "Right" or pose.get("free"):
                elbow, wrist, n, _ = self._ik(origin, target, l1, l2, pole)
                if side == "Right" and carry is not None:
                    carry["phi"] = 0.0
            else:
                axis = target - origin
                axis = axis.normalized() if axis.length > 1e-6 else Vector((0, 0, -1))
                want = (Dc @ pose["sw"]).normalized()

                def hold(phi, final=False):
                    elbow_, wrist_, n_, _ = self._ik(
                        origin, target, l1, l2, Quaternion(axis, phi) @ pole if phi else pole
                    )
                    f = (wrist_ - elbow_).normalized()
                    aim = want
                    floor = (0.05 - wrist_.z) / 1.3
                    if aim.z < floor < 1:
                        flat = Vector((aim.x, aim.y, 0.0))
                        if flat.length < 1e-4:
                            flat = Vector((f.x, f.y, 0.0))
                        aim = flat.normalized() * math.sqrt(1 - floor * floor) + Vector((0, 0, floor))
                    thumb0 = origin + (wrist_ - origin) * 0.5 - elbow_
                    thumb0 = thumb0 - f * thumb0.dot(f)
                    if thumb0.length < 1e-4:
                        thumb0 = -(pole - f * pole.dot(f))
                    thumb0.normalize()
                    ang = f.angle(aim, 0.0)
                    side_dir = aim - f * aim.dot(f)
                    # Fade thumb roll cleanly toward neutral near BOTH +f and -f poles to prevent 180-deg wrist flips.
                    w_ = smooth(math.radians(6), math.radians(28), ang) * (
                        1.0 - smooth(math.radians(148), math.radians(174), ang)
                    )
                    thumb = thumb0 * (1 - w_) + (side_dir.normalized() if side_dir.length > 1e-5 else thumb0) * w_
                    if thumb.length < 1e-3:
                        thumb = thumb0.copy()
                    thumb.normalize()
                    cone = min(math.radians(108), max(math.radians(22), ang))
                    roll = math.atan2(f.dot(thumb0.cross(thumb)), thumb0.dot(thumb))
                    return elbow_, wrist_, n_, f * math.cos(cone) + thumb * math.sin(cone), roll

                lo, hi = math.radians(-78), math.radians(90)

                def cost(phi):
                    roll = hold(phi)[4]
                    miss = 0.0 if lo <= roll <= hi else min((roll - hi) % turn, (lo - roll) % turn)
                    return miss * miss + 0.03 * wrap(phi) ** 2

                if carry is not None and "set" in carry:
                    phi = carry["set"]
                else:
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
                elbow, wrist, n, blade, _ = hold(phi, True)

            D[side + "Arm"] = frame(n, elbow - origin) @ F0_u.transposed()
            Df = frame(n, wrist - elbow) @ F0_f.transposed()
            if blade is not None:
                f = (wrist - elbow).normalized()
                raw_e = f - blade * f.dot(blade)
                raw_e = raw_e.normalized() if raw_e.length > 1e-5 else self.SOCKET_EDGE.copy()
                Dhand = frame(raw_e, blade) @ S0.transposed()
            else:
                Dhand = flysword.wrist(self, side, sgn, pose, Df, Dc)
            rel = (Df.transposed() @ Dhand).to_quaternion()
            if rel.w < 0:
                rel.negate()
            proj = Vector((rel.x, rel.y, rel.z)).dot(f0_rest)
            if abs(proj) + abs(rel.w) > 1e-6:
                share = 0.55 * 2 * math.atan2(proj, rel.w)
                if carry is not None:
                    if side + "share" in carry:
                        limit = math.radians(20)
                        share = carry[side + "share"] + min(limit, max(-limit, share - carry[side + "share"]))
                    carry[side + "share"] = share
                Df = Df @ Quaternion(f0_rest, share).to_matrix()
            D[side + "ForeArm"] = Df
            if side == "Right" and carry is not None and "set" in carry and blade is not None:
                loc_q = (Df.transposed() @ Dhand).to_quaternion()
                if loc_q.w < 0.0:
                    loc_q.negate()
                # Swing-twist clamp ([-86 deg, +86 deg] about rest forearm axis) guarantees w > 0
                # so slerp ALWAYS passes through neutral wrist (0 deg) and never corkscrews 360 deg!
                proj_tw = Vector((loc_q.x, loc_q.y, loc_q.z)).dot(f0_rest)
                tw_q = Quaternion((loc_q.w, f0_rest.x * proj_tw, f0_rest.y * proj_tw, f0_rest.z * proj_tw))
                if tw_q.magnitude > 1e-6:
                    tw_q.normalize()
                    sw_q = loc_q @ tw_q.conjugated()
                    tw_ang = 2.0 * math.atan2(proj_tw, loc_q.w)
                    tw_clamped = max(math.radians(-86.0), min(math.radians(86.0), tw_ang))
                    loc_q = (sw_q @ Quaternion(f0_rest, tw_clamped)).normalized()
                    if loc_q.w < 0.0:
                        loc_q.negate()
                prev_q = carry.get("r_hand_q")
                if prev_q is not None:
                    if prev_q.dot(loc_q) < 0.0:
                        loc_q.negate()
                    ang_q = 2.0 * math.acos(max(-1.0, min(1.0, prev_q.dot(loc_q))))
                    max_q = math.radians(52.0)
                    if ang_q > max_q:
                        loc_q = prev_q.slerp(loc_q, max_q / ang_q)
                Dhand = Df @ loc_q.to_matrix()
                carry["r_hand_q"] = loc_q.copy()
            D[side + "Hand"] = Dhand

            grip = pose["grip"][0]
            for fn in self.fingers[side]:
                j = int(fn[-1])
                digit = fn[len(side) + 4 : -1]
                posed = flysword.finger(pose, side, digit)
                if posed is not None:
                    curl, fan = posed
                elif side == "Right" and not pose.get("free"):
                    curl = dict(Index=0.95, Middle=1.12, Ring=1.20, Pinky=1.25, Thumb=0.52)[digit]
                    fan = 0.0
                else:
                    if digit in ("Index", "Middle"):
                        curl = 0.06 + grip * 0.85
                    else:
                        curl = 0.42 + grip * 0.72
                    fan = dict(Index=-0.08, Middle=-0.02, Ring=0.14, Pinky=0.26, Thumb=-0.24)[digit] * (1 - grip)
                amt = curl * j * (0.8 if j == 3 else 1.0)
                D[fn] = Dhand @ (Rz(fan) if j == 1 else Matrix.Identity(3)) @ Ry(sgn * amt)

        return flysword.place(self, pose, self.fk(D, P))

    def _attach_tripo_weapons(self):
        """Import and cleanly separate the Tripo Aero Celestial Jian sword & scabbard onto sockets."""
        sw_path = PROJECT / "work" / "qingxiao-jian-decoded.glb"
        if not sw_path.exists():
            raise FileNotFoundError(f"Missing decoded Tripo Celestial Jian GLB: {sw_path}")

        before = set(bpy.context.scene.objects)
        bpy.ops.import_scene.gltf(filepath=str(sw_path))
        new_objs = [o for o in bpy.context.scene.objects if o not in before]
        src = next(o for o in new_objs if o.type == "MESH" and len(o.data.polygons) > 100)
        for o in new_objs:
            if o != src:
                bpy.data.objects.remove(o, do_unlink=True)

        if src.matrix_world != Matrix.Identity(4):
            src.data.transform(src.matrix_world)
            src.matrix_world = Matrix.Identity(4)

        def extract_range(name, keep_fn):
            me = src.data.copy()
            me.name = name
            bm = bmesh.new()
            bm.from_mesh(me)
            bm.verts.ensure_lookup_table()
            to_del = [v for v in bm.verts if not keep_fn(v.co)]
            bmesh.ops.delete(bm, geom=to_del, context="VERTS")
            bm.to_mesh(me)
            bm.free()
            me.update()
            ob = bpy.data.objects.new(name, me)
            bpy.context.scene.collection.objects.link(ob)
            return ob

        sword = extract_range("Qingxiao_Sword", lambda co: -0.16 <= co.y < 0.14)
        scabbard = extract_range("Qingxiao_Scabbard", lambda co: co.y >= 0.14)
        bpy.data.objects.remove(src, do_unlink=True)

        sw_vs = [v.co for v in sword.data.vertices]
        sw_zmin, sw_zmax = min(v.z for v in sw_vs), max(v.z for v in sw_vs)
        sw_cx = 0.5 * (min(v.x for v in sw_vs) + max(v.x for v in sw_vs))
        sw_cy = 0.5 * (min(v.y for v in sw_vs) + max(v.y for v in sw_vs))
        sw_grip_z = sw_zmin + (sw_zmax - sw_zmin) * 0.855
        sw_scale = 1.28 / max(1e-4, sw_zmax - sw_zmin)
        sw_mat = (
            Matrix.Scale(sw_scale, 4)
            @ Matrix.Rotation(math.pi / 2, 4, "Z")
            @ Matrix.Rotation(math.pi, 4, "X")
            @ Matrix.Translation((-sw_cx, -sw_cy, -sw_grip_z))
        )
        sword.data.transform(sw_mat)
        sword.data.update()

        ws_bone = self.arm.data.bones["weapon_socket"]
        sword.parent = self.arm
        sword.parent_type = "BONE"
        sword.parent_bone = "weapon_socket"
        sword.matrix_parent_inverse = Matrix.Identity(4)
        sword.matrix_basis = Matrix.Translation((0.0, -ws_bone.length - self.GRIP_Z, 0.0)) @ Matrix.Rotation(
            -math.pi / 2, 4, "X"
        )

        sc_vs = [v.co for v in scabbard.data.vertices]
        sc_zmin, sc_zmax = min(v.z for v in sc_vs), max(v.z for v in sc_vs)
        sc_cx = 0.5 * (min(v.x for v in sc_vs) + max(v.x for v in sc_vs))
        sc_cy = 0.5 * (min(v.y for v in sc_vs) + max(v.y for v in sc_vs))
        sc_anchor_z = sc_zmin + (sc_zmax - sc_zmin) * 0.78
        sc_scale = 1.02 / max(1e-4, sc_zmax - sc_zmin)
        sc_mat = (
            Matrix.Scale(sc_scale, 4)
            @ Matrix.Rotation(math.pi / 2, 4, "Z")
            @ Matrix.Translation((-sc_cx, -sc_cy, -sc_anchor_z))
        )
        scabbard.data.transform(sc_mat)
        scabbard.data.update()

        sc_bone = self.arm.data.bones["scabbard_socket"]
        scabbard.parent = self.arm
        scabbard.parent_type = "BONE"
        scabbard.parent_bone = "scabbard_socket"
        scabbard.matrix_parent_inverse = Matrix.Identity(4)
        scabbard.matrix_basis = (
            Matrix.Translation((0.0, -sc_bone.length, 0.0))
            @ Matrix.Rotation(math.radians(-58), 4, "X")
            @ Matrix.Rotation(math.radians(12), 4, "Z")
        )

        sw_tris = sum(len(p.vertices) - 2 for p in sword.data.polygons)
        sc_tris = sum(len(p.vertices) - 2 for p in scabbard.data.polygons)
        print(f"WEAPONS bound cleanly to sockets: sword={sw_tris} tris, scabbard={sc_tris} tris")
        return sword, scabbard



def _align_clip_hemispheres(glb_path: Path):
    """Align every animation's rotation tracks to a shared canonical hemisphere (Idle_Graceful f=0)
    by uniformly negating entire tracks whose mean/start-end sign opposes the canonical sign.
    Preserves exact intra-clip dot(q_prev, q_curr) >= 0 while preventing 360-deg cross-fade flips."""
    import struct

    data = bytearray(glb_path.read_bytes())
    size = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20 : 20 + size].decode("utf-8"))
    base = 20 + size + 8

    anims = doc.get("animations", [])
    ref_anim = next((a for a in anims if a.get("name") == "Idle_Graceful"), anims[0])

    def read_track(anim, ch):
        acc = doc["accessors"][anim["samplers"][ch["sampler"]]["output"]]
        view = doc["bufferViews"][acc["bufferView"]]
        if acc["componentType"] != 5126 or acc["type"] != "VEC4":
            return None
        stride = view.get("byteStride", 16)
        start = base + view.get("byteOffset", 0) + acc.get("byteOffset", 0)
        count = acc["count"]
        qs = [struct.unpack_from("<4f", data, start + i * stride) for i in range(count)]
        return acc, start, stride, qs

    ref_q = {}
    for ch in ref_anim.get("channels", []):
        if ch["target"]["path"] != "rotation":
            continue
        res = read_track(ref_anim, ch)
        if res:
            ref_q[ch["target"]["node"]] = res[3][0]

    done = set()
    aligned_tracks = 0
    for anim in anims:
        for ch in anim.get("channels", []):
            if ch["target"]["path"] != "rotation":
                continue
            out_idx = anim["samplers"][ch["sampler"]]["output"]
            if out_idx in done:
                continue
            done.add(out_idx)
            res = read_track(anim, ch)
            if not res:
                continue
            acc, start, stride, qs = res
            ref = ref_q.get(ch["target"]["node"], (0.0, 0.0, 0.0, 1.0))
            # Align by combined start + end dot product so both entry and exit transitions match canonically
            dot_sum = sum(a * b for a, b in zip(qs[0], ref)) + sum(a * b for a, b in zip(qs[-1], ref))
            if dot_sum < 0.0:
                for i, q in enumerate(qs):
                    struct.pack_into("<4f", data, start + i * stride, -q[0], -q[1], -q[2], -q[3])
                if "min" in acc:
                    del acc["min"], acc["max"]
                aligned_tracks += 1

    head = json.dumps(doc, separators=(",", ":")).encode("utf-8")
    head += b" " * (-len(head) % 4)
    body = bytes(data[base - 8 :])
    out = bytearray(data[:12]) + struct.pack("<I", len(head)) + b"JSON" + head + body
    struct.pack_into("<I", out, 8, len(out))
    glb_path.write_bytes(out)
    print(f"HEMISPHERE_ALIGN: canonicalized {aligned_tracks} cross-clip rotation tracks")
    return aligned_tracks


def _audit_glb_quaternions(glb_path: Path):
    """Verify every exported animation quaternion track has 0 NaNs, 0 hemisphere flips, and smooth deltas."""
    import struct

    data = glb_path.read_bytes()
    size = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20 : 20 + size].decode("utf-8"))
    base = 20 + size + 8
    nodes = doc.get("nodes", [])

    nans = 0
    flips = 0
    worst_deg = 0.0
    worst_info = ""

    for anim in doc.get("animations", []):
        aname = anim.get("name", "?")
        for ch in anim.get("channels", []):
            if ch["target"]["path"] != "rotation":
                continue
            acc = doc["accessors"][anim["samplers"][ch["sampler"]]["output"]]
            view = doc["bufferViews"][acc["bufferView"]]
            if acc["componentType"] != 5126 or acc["type"] != "VEC4":
                continue
            stride = view.get("byteStride", 16)
            start = base + view.get("byteOffset", 0) + acc.get("byteOffset", 0)
            bname = nodes[ch["target"]["node"]].get("name", "?")
            last = None
            for i in range(acc["count"]):
                q = struct.unpack_from("<4f", data, start + i * stride)
                if not all(math.isfinite(x) for x in q):
                    nans += 1
                    continue
                if last is not None:
                    dot = sum(a * b for a, b in zip(q, last))
                    if dot < -1e-6:
                        flips += 1
                    c = max(-1.0, min(1.0, abs(dot)))
                    deg = math.degrees(2.0 * math.acos(c))
                    if deg > worst_deg:
                        worst_deg = deg
                        worst_info = f"{aname}:{bname}@f{i}"
                last = q

    print(
        f"QUAT_AUDIT: anims={len(doc.get('animations', []))} nans={nans} flips={flips} "
        f"max_step_deg={worst_deg:.1f} ({worst_info})"
    )
    assert nans == 0 and flips == 0, f"Quaternion audit failed: nans={nans}, flips={flips}"


def main():
    rig = QingxiaoRig()
    mocap = QingxiaoMocapPipeline(rig, PROJECT)
    clips, events_payload = mocap.build_all_47_clips()
    # The flying sword's bone goes in after the mocap build, which measures the blade in her
    # hand (pipelines/blender/qingxiao_flysword.py).
    flysword.add_bones(rig)
    # Hand-keyed clips take the place of their mocap versions (pipelines/blender/qingxiao_keyed.py).
    clips, events_payload = keyed(rig, clips, events_payload)
    clips, events_payload = flysword.replace(rig, clips, events_payload)

    # Set clean resting pose on Idle_Graceful before saving/exporting
    rig.arm.animation_data.action = bpy.data.actions["Idle_Graceful"]
    bpy.context.scene.frame_set(0)
    bpy.context.view_layer.update()

    aside = os.environ.get("QX_OUT")
    out_dir = Path(aside) if aside else PROJECT / "tools" / "blender" / "out"
    out_dir.mkdir(parents=True, exist_ok=True)
    blend_path = out_dir / "qingxiao.blend"
    raw_export = out_dir / "qingxiao-anim.glb"
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path), compress=True)

    bpy.ops.object.select_all(action="DESELECT")
    for obj in (rig.arm, rig.mesh, rig.sword, rig.scabbard):
        obj.select_set(True)
    bpy.context.view_layer.objects.active = rig.arm

    bpy.ops.export_scene.gltf(
        filepath=str(raw_export),
        use_selection=True,
        export_format="GLB",
        export_image_format="JPEG",
        export_jpeg_quality=92,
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
    fixes = continuous(str(raw_export))
    _align_clip_hemispheres(raw_export)
    _audit_glb_quaternions(raw_export)

    events_out = (Path(aside) if aside else PROJECT / "public" / "assets" / "qingxiao") / "qingxiao-events.json"
    events_out.parent.mkdir(parents=True, exist_ok=True)
    events_out.write_text(
        json.dumps(dict(fps=FPS, clips=events_payload), separators=(",", ":")),
        encoding="utf-8",
    )

    body_tris = sum(len(p.vertices) - 2 for p in rig.mesh.data.polygons)
    sw_tris = sum(len(p.vertices) - 2 for p in rig.sword.data.polygons)
    sc_tris = sum(len(p.vertices) - 2 for p in rig.scabbard.data.polygons)
    zs = [v.co.z for v in rig.mesh.data.vertices]
    print(
        f"QINGXIAO_ANIM_PASS_DONE bones={len(rig.arm.data.bones)} secondary={len(rig.secondary_bone_names)} "
        f"clips={len(clips)} body_tris={body_tris} sword_tris={sw_tris} scabbard_tris={sc_tris} "
        f"total_tris={body_tris+sw_tris+sc_tris} height={max(zs)-min(zs):.4f}m "
        f"hemisphere_fixes={fixes} events_json={events_out}"
    )


if __name__ == "__main__":
    main()
