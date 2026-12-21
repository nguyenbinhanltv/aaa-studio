"""Tripo Studio MCP Raw Mocap Importer, Segment Slicer, Anime Action Retimer,
Grounding/Flight Alignment, Wrist Cleanup, and 47-Clip 60 FPS Baker for Female Qingxiao.

Imports all 14 Tripo Studio MCP retargeted motion GLBs from:
  assets/raw/qingxiao/motions/manifest.json

Preserves Qingxiao's 112-bone normalized 1.72m rig, anti-pinch skin weights,
41 secondary SpringBone deform bones (left cleanly untouched at rest), and
separate Tripo Celestial Jian + Scabbard sockets.
"""

import json
import math
import os
from pathlib import Path

import bpy
from mathutils import Matrix, Quaternion, Vector

from qingxiao_clips import Q_EASES, analyze_qingxiao_clip, q_ease
from qingxiao_plant import plant_feet
from rig_kit import FPS, MC, MC3, Ry, Rz, smooth

TAU = math.tau

# Socket / non-mocap bone groups excluded from Tripo retargeting
SOCKET_BONES = {
    "weapon_socket",
    "blade_hilt",
    "blade_tip",
    "scabbard_socket",
    "flight_sword_anchor",
}

UPPER_BODY_BONES = {
    "Spine",
    "Spine1",
    "Spine2",
    "Neck",
    "Head",
    "LeftShoulder",
    "LeftArm",
    "LeftForeArm",
    "LeftHand",
    "RightShoulder",
    "RightArm",
    "RightForeArm",
    "RightHand",
}

LOWER_BODY_BONES = {
    "LeftUpLeg",
    "LeftLeg",
    "LeftFoot",
    "LeftToeBase",
    "LeftToe_End",
    "RightUpLeg",
    "RightLeg",
    "RightFoot",
    "RightToeBase",
    "RightToe_End",
}

LEFT_FINGER_PREFIX = "LeftHand"
RIGHT_FINGER_PREFIX = "RightHand"


def _smoothstep(a: float, b: float, x: float) -> float:
    if abs(b - a) < 1e-8:
        return 1.0 if x >= b else 0.0
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3.0 - 2.0 * t)


def _wrap_angle(a: float) -> float:
    return (a + math.pi) % TAU - math.pi


def _slerp_safe(q0: Quaternion, q1: Quaternion, t: float) -> Quaternion:
    q1c = q1.copy()
    if q0.dot(q1c) < 0.0:
        q1c.negate()
    return q0.slerp(q1c, max(0.0, min(1.0, t))).normalized()


def _quat_from_world_delta(rest_bone3: Matrix, world_rot3: Matrix, q_local: Quaternion) -> Quaternion:
    """Left-multiply a world-space rotation delta onto a bone's local basis quaternion."""
    # Given rest_bone3 * q_local, applying world_rot3 in armature space produces:
    # rest_bone3 * (rest_bone3^T * world_rot3 * rest_bone3 * q_local)
    q_d = (rest_bone3.transposed() @ world_rot3 @ rest_bone3).to_quaternion()
    return (q_d @ q_local).normalized()


class MocapClip:
    """Container compatible with `analyze_qingxiao_clip` in `qingxiao_clips.py`."""

    def __init__(
        self,
        name: str,
        dur: float,
        loop: bool = False,
        stance: str = "Drawn",
        flight: str = "ground",
        events=None,
        **meta,
    ):
        self.name = name
        self.dur = float(dur)
        self.frames = int(round(dur * FPS))
        self.loop = bool(loop)
        self.stance = stance
        self.flight = flight
        self.events = events or []
        self.meta = dict(meta)
        self.samples = []
        self.report = {}
        self.action = None
        self.detected_foot_locks = []


class QingxiaoMocapPipeline:
    """Direct 1:1 Tripo Mixamo skeleton retargeter + anime polish pipeline."""

    def __init__(self, rig, project_root: Path):
        self.rig = rig
        self.project = project_root
        self.arm = rig.arm
        self.norm_xform = rig.norm_xform.copy()
        self.rot_fix3 = Matrix.Rotation(-math.pi / 2, 3, "Z")

        # Capture exact armature-space rest hierarchy for fast analytic FK & socket evaluation
        bones = self.arm.data.bones
        self.all_bones = list(bones.keys())
        self.parent = {b.name: (b.parent.name if b.parent else None) for b in bones}
        self.rest_arm = {b.name: b.matrix_local.copy() for b in bones}
        self.rest_arm_inv = {n: m.inverted() for n, m in self.rest_arm.items()}
        self.local_rest = {}
        for n in self.all_bones:
            p = self.parent[n]
            self.local_rest[n] = (self.rest_arm_inv[p] @ self.rest_arm[n]) if p else self.rest_arm[n].copy()

        # Topological order (parents strictly before children)
        visited = set()
        self.fk_order = []

        def visit(bn):
            if bn in visited:
                return
            p = self.parent[bn]
            if p is not None:
                visit(p)
            visited.add(bn)
            self.fk_order.append(bn)

        for bn in self.all_bones:
            visit(bn)

        # Exact 65 Mixamo humanoid bones (exclude Root, 41 secondary SpringBones, and 5 sockets)
        self.humanoid_bones = [
            bn
            for bn in self.fk_order
            if bn != "Root" and bn not in rig.secondary_bone_names and bn not in SOCKET_BONES
        ]
        assert len(self.humanoid_bones) == 65, f"Expected 65 humanoid bones, got {len(self.humanoid_bones)}"

        self.finger_bones_l = [bn for bn in self.humanoid_bones if bn.startswith(LEFT_FINGER_PREFIX) and bn != "LeftHand"]
        self.finger_bones_r = [bn for bn in self.humanoid_bones if bn.startswith(RIGHT_FINGER_PREFIX) and bn != "RightHand"]

        # Rest sandal sole offsets (exact rest bone Z above ground Z=0)
        self.lf_sole = float(self.rest_arm["LeftFoot"].translation.z)
        self.rf_sole = float(self.rest_arm["RightFoot"].translation.z)
        self.lt_sole = float(self.rest_arm["LeftToeBase"].translation.z)
        self.rt_sole = float(self.rest_arm["RightToeBase"].translation.z)
        self.hips_rest_z = float(self.rest_arm["Hips"].translation.z)

        # Exact forearm longitudinal axes in ForeArm and Hand local rest frames (both arms)
        self.u_fore_in_hand = {}
        self.u_fore_in_fore = {}
        for side in ("Right", "Left"):
            fore_dir_arm = (
                self.rest_arm[side + "Hand"].translation - self.rest_arm[side + "ForeArm"].translation
            ).normalized()
            self.u_fore_in_hand[side] = (self.rest_arm[side + "Hand"].to_3x3().transposed() @ fore_dir_arm).normalized()
            self.u_fore_in_fore[side] = (self.rest_arm[side + "ForeArm"].to_3x3().transposed() @ fore_dir_arm).normalized()

        # Precompute clean anatomical finger local basis quaternions (Right sword grip & Left jianjue)
        self._precompute_finger_poses()

        # Cache of imported raw Tripo motion libraries (keyed by filename stem)
        self.sources = {}

    def _precompute_finger_poses(self):
        """Compute clean local quaternions for RightHand sword-hilt wrap and LeftHand jianjue sword-seal."""
        rig = self.rig

        def solve_hand_fingers(side: str, curls: dict, fans: dict):
            sgn = 1 if side == "Right" else -1
            Dhand = Matrix.Identity(3)
            out = {}
            for fn in rig.fingers[side]:
                j = int(fn[-1])
                digit = fn[len(side) + 4 : -1]
                curl = curls[digit]
                fan = fans.get(digit, 0.0)
                amt = curl * j * (0.8 if j == 3 else 1.0)
                D_fn = Dhand @ (Rz(fan) if j == 1 else Matrix.Identity(3)) @ Ry(sgn * amt)
                # Convert character-space world rotation delta relative to parent into local bone basis quaternion
                p = rig.parent[fn]
                # Since parent is either Hand or previous phalanx, compute relative delta in character space
                if p == side + "Hand":
                    D_p = Dhand
                else:
                    jp = int(p[-1])
                    amtp = curl * jp * (0.8 if jp == 3 else 1.0)
                    D_p = Dhand @ (Rz(fan) if jp == 1 else Matrix.Identity(3)) @ Ry(sgn * amtp)
                # In rig.fk: W[n] = M_trans @ D[n] @ rest_rot[n]
                # So basis_rot(n) = rest_rot[n]^T @ (D_p^T @ D_fn) @ rest_rot[n]
                R_rest_char = rig.rest[fn].to_3x3()
                rel_char = D_p.transposed() @ D_fn
                q = (R_rest_char.transposed() @ rel_char @ R_rest_char).to_quaternion().normalized()
                if q.w < 0.0:
                    q.negate()
                out[fn] = q
            return out

        # RightHand: firm Celestial Jian hilt grip
        self.right_grip_q = solve_hand_fingers(
            "Right",
            dict(Index=0.95, Middle=1.12, Ring=1.20, Pinky=1.26, Thumb=0.52),
            dict(Index=0.0, Middle=0.0, Ring=0.0, Pinky=0.0, Thumb=0.0),
        )
        # LeftHand: expressive xianxia two-finger sword-seal (jianjue) — index & middle gracefully extended,
        # ring & pinky curled cleanly inward, thumb resting gently over ring finger.
        self.left_jianjue_q = solve_hand_fingers(
            "Left",
            dict(Index=0.05, Middle=0.07, Ring=1.08, Pinky=1.18, Thumb=0.66),
            dict(Index=-0.04, Middle=0.01, Ring=0.12, Pinky=0.22, Thumb=-0.28),
        )
        # LeftHand open/plucking pose for Billows_Beneath_Heaven guqin string plucking
        self.left_pluck_q = solve_hand_fingers(
            "Left",
            dict(Index=0.28, Middle=0.34, Ring=0.46, Pinky=0.58, Thumb=0.26),
            dict(Index=-0.12, Middle=-0.03, Ring=0.09, Pinky=0.20, Thumb=-0.34),
        )

    def load_all_tripo_sources(self):
        """Import all 9 Tripo retargeted GLB files from manifest.json and sample them at 60 FPS."""
        manifest_path = self.project / "assets" / "raw" / "qingxiao" / "motions" / "manifest.json"
        if not manifest_path.exists():
            raise FileNotFoundError(f"Missing Tripo motions manifest: {manifest_path}")
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        bpy.context.scene.render.fps = FPS

        for item in manifest["motions"]:
            glb_path = self.project / item["file"]
            if not glb_path.exists():
                raise FileNotFoundError(f"Missing Tripo motion GLB: {glb_path}")
            key = glb_path.stem
            before_objs = set(bpy.data.objects)
            before_acts = set(bpy.data.actions)
            bpy.ops.import_scene.gltf(filepath=str(glb_path))
            new_objs = [o for o in bpy.data.objects if o not in before_objs]
            new_acts = [a for a in bpy.data.actions if a not in before_acts]

            m_arm = next(o for o in new_objs if o.type == "ARMATURE")
            act = new_acts[0]
            m_arm.animation_data.action = act
            try:
                if m_arm.animation_data.action_slot is None and len(act.slots):
                    m_arm.animation_data.action_slot = act.slots[0]
            except Exception:
                pass

            # Verify 1:1 skeleton match (< 0.05 deg tolerance)
            max_err = 0.0
            for b in m_arm.data.bones:
                bn = b.name.replace("mixamorig:", "")
                if bn in self.rest_arm:
                    r_m = (self.rot_fix3 @ b.matrix_local.to_3x3()).to_quaternion()
                    r_q = self.rest_arm[bn].to_3x3().to_quaternion()
                    err = math.degrees(r_m.rotation_difference(r_q).angle)
                    if err > max_err:
                        max_err = err
            assert max_err < 0.05, f"Skeleton mismatch on {key}: {max_err:.3f} deg"

            f0 = int(round(act.frame_range[0]))
            f1 = int(round(act.frame_range[1]))
            frames = []
            hips_rest3_raw = m_arm.data.bones["mixamorig:Hips"].matrix_local.to_3x3()
            pb_map = {bn: m_arm.pose.bones["mixamorig:" + bn] for bn in self.humanoid_bones}

            for f in range(f0, f1 + 1):
                bpy.context.scene.frame_set(f)
                bpy.context.view_layer.update()
                pb_h = pb_map["Hips"]
                h_world = self.norm_xform @ (m_arm.matrix_world @ pb_h.head)
                # World facing yaw of Hips in normalized Blender armature space (-Y = 0 rad, +X = +pi/2)
                rot_d = (
                    self.rot_fix3
                    @ pb_h.matrix.to_3x3()
                    @ hips_rest3_raw.transposed()
                    @ self.rot_fix3.transposed()
                )
                fwd = rot_d @ Vector((0.0, -1.0, 0.0))
                yaw = math.atan2(-fwd.x, -fwd.y)

                quats = {}
                for bn, pb in pb_map.items():
                    q = pb.matrix_basis.to_quaternion().normalized()
                    quats[bn] = q

                frames.append(dict(hips_pos=h_world.copy(), yaw=yaw, quats=quats))

            self.sources[key] = frames
            print(f"TRIPO_IMPORT {key:<24s} frames={len(frames):3d} ({(len(frames)-1)/FPS:5.2f}s) rest_err={max_err:.4f}deg")

            # Clean up imported temporary armature/meshes/actions so only Qingxiao's clean scene remains
            for o in new_objs:
                bpy.data.objects.remove(o, do_unlink=True)
            for a in new_acts:
                bpy.data.actions.remove(a)

    # ----------------------------------------------------------------------- Fast Analytic FK
    def eval_fk(self, root_pos: Vector, hips_pos: Vector, quats: dict):
        """Compute exact armature-space 4x4 matrices for all humanoid + socket bones."""
        W = {}
        # Root: identity rotation, planar root_pos
        root_basis_loc = self.rest_arm["Root"].to_3x3().transposed() @ root_pos
        W["Root"] = self.local_rest["Root"] @ Matrix.Translation(root_basis_loc)

        # Hips: desired world pos hips_pos, basis rotation quats["Hips"]
        hips_basis_loc = self.rest_arm["Hips"].to_3x3().transposed() @ (
            hips_pos - root_pos - self.rest_arm["Hips"].translation
        )
        B_hips = Matrix.Translation(hips_basis_loc) @ quats["Hips"].to_matrix().to_4x4()
        W["Hips"] = W["Root"] @ self.local_rest["Hips"] @ B_hips

        for bn in self.fk_order:
            if bn in ("Root", "Hips") or bn in self.rig.secondary_bone_names:
                continue
            p = self.parent[bn]
            q = quats.get(bn)
            if q is not None:
                W[bn] = W[p] @ self.local_rest[bn] @ q.to_matrix().to_4x4()
            else:
                W[bn] = W[p] @ self.local_rest[bn]
        return W

    def measure_soles(self, W: dict):
        """Return (min_sole_z, left_sole_z, right_sole_z) relative to ground Z=0."""
        l_sole = min(W["LeftFoot"].translation.z - self.lf_sole, W["LeftToeBase"].translation.z - self.lt_sole)
        r_sole = min(W["RightFoot"].translation.z - self.rf_sole, W["RightToeBase"].translation.z - self.rt_sole)
        return min(l_sole, r_sole), l_sole, r_sole

    # ----------------------------------------------------------------------- Sampling & Retiming
    def sample_source(self, source_key: str, t_sec: float):
        """Continuously sample a source Tripo motion at time `t_sec` via shortest-arc slerp."""
        frames = self.sources[source_key]
        n = len(frames)
        f = max(0.0, min(float(n - 1), t_sec * FPS))
        i0 = int(math.floor(f))
        i1 = min(n - 1, i0 + 1)
        u = f - i0
        a, b = frames[i0], frames[i1]
        if u < 1e-6 or i0 == i1:
            return dict(
                hips_pos=a["hips_pos"].copy(),
                yaw=a["yaw"],
                quats={k: v.copy() for k, v in a["quats"].items()},
            )
        dy = _wrap_angle(b["yaw"] - a["yaw"])
        return dict(
            hips_pos=a["hips_pos"].lerp(b["hips_pos"], u),
            yaw=a["yaw"] + dy * u,
            quats={k: _slerp_safe(a["quats"][k], b["quats"][k], u) for k in self.humanoid_bones},
        )

    @staticmethod
    def _build_retime_map(dur: float, hits, src_peaks=None):
        """Piecewise monotonic cubic Bezier time-warping curve:
        coiled anticipation -> fast 2-3 frame whip strike -> crisp impact hold -> weighted settle.
        Maps output normalized u in [0, 1] -> source normalized s in [0, 1]."""
        if not hits:
            return lambda u: max(0.0, min(1.0, u))

        norm_hits = sorted(max(0.08, min(0.90, h / dur)) for h in hits)
        if src_peaks is None or len(src_peaks) != len(norm_hits):
            # Spread source strike anchors evenly across [0.22, 0.78] if not explicitly specified
            if len(norm_hits) == 1:
                src_peaks = [0.46]
            else:
                src_peaks = [0.18 + 0.64 * (i / (len(norm_hits) - 1)) for i in range(len(norm_hits))]

        # Build monotonic control knots (u_out, s_src, ease_name)
        knots = [(0.0, 0.0, "linear")]
        for idx, (uh, sh) in enumerate(zip(norm_hits, src_peaks)):
            prev_u, prev_s, _ = knots[-1]
            # Anticipation coil ends 3 frames before hit, whip strike accelerates into hit
            lead_u = min(0.045, (uh - prev_u) * 0.42)
            hold_u = min(0.042, (1.0 - uh) * 0.22)
            # Slow coiled anticipation -> abrupt whip acceleration across lead_u
            u_pre = max(prev_u + 1e-4, uh - lead_u)
            s_pre = prev_s + (sh - prev_s) * 0.56
            if u_pre > prev_u + 0.01:
                knots.append((u_pre, s_pre, "coil"))
            knots.append((uh, sh, "whip"))
            # Impact hold plateau (small source progression during hitstop impact)
            next_uh = norm_hits[idx + 1] if idx + 1 < len(norm_hits) else 1.0
            if uh + hold_u < next_uh - 0.02:
                s_hold = min(0.98, sh + (0.04 if len(norm_hits) == 1 else 0.022))
                knots.append((uh + hold_u, s_hold, "hold"))
        knots.append((1.0, 1.0, "settle"))

        # Enforce strict monotonicity in both u and s
        clean = [knots[0]]
        for u_k, s_k, e_k in knots[1:]:
            u_k = max(clean[-1][0] + 1e-4, min(1.0, u_k))
            s_k = max(clean[-1][1], min(1.0, s_k))
            clean.append((u_k, s_k, e_k))
        clean[-1] = (1.0, 1.0, clean[-1][2])

        def eval_map(u: float) -> float:
            u = max(0.0, min(1.0, u))
            for i in range(1, len(clean)):
                u0, s0, _ = clean[i - 1]
                u1, s1, ek = clean[i]
                if u <= u1 or i == len(clean) - 1:
                    frac = (u - u0) / max(1e-6, u1 - u0)
                    return s0 + (s1 - s0) * q_ease(ek, frac)
            return 1.0

        return eval_map

    # ----------------------------------------------------------------------- Pose Modifiers & Polish
    def _apply_yaw_alignment(self, frame_data: dict, yaw_delta: float, pivot_xy: Vector):
        """Rotate a sampled frame around Z by `yaw_delta` about `pivot_xy`."""
        if abs(yaw_delta) < 1e-6:
            return
        R = Matrix.Rotation(yaw_delta, 3, "Z")
        hp = frame_data["hips_pos"]
        rel = Vector((hp.x - pivot_xy.x, hp.y - pivot_xy.y, 0.0))
        rot_rel = R @ rel
        frame_data["hips_pos"] = Vector((pivot_xy.x + rot_rel.x, pivot_xy.y + rot_rel.y, hp.z))
        frame_data["yaw"] = _wrap_angle(frame_data["yaw"] + yaw_delta)
        frame_data["quats"]["Hips"] = _quat_from_world_delta(
            self.rest_arm["Hips"].to_3x3(), R, frame_data["quats"]["Hips"]
        )

    def _apply_additive_world_rot(self, quats: dict, bone: str, axis: str, angle_rad: float):
        """Apply a clean additive armature-space rotation delta to a bone's local quaternion."""
        if abs(angle_rad) < 1e-6:
            return
        R = Matrix.Rotation(angle_rad, 3, axis)
        quats[bone] = _quat_from_world_delta(self.rest_arm[bone].to_3x3(), R, quats[bone])

    def _apply_anime_flair(self, name: str, u: float, t_sec: float, quats: dict):
        """Layer subtle, expressive anime silhouette & sword-arc amplification strictly ON TOP
        of the authentic Tripo mocap skeleton so sword arcs read crisply at 60-120 FPS."""
        # Remember Blender armature space: -Y forward, +X left, +Z up.
        # Positive Z rotation = turn left; Positive X rotation = pitch back/up; Negative X = lean forward.
        if name == "Severing_Note_Ascendant":
            # Deep coil -> rising skyward dragon-slash launching into flight
            coil = math.sin(math.pi * _smoothstep(0.0, 0.30, u))
            rise = _smoothstep(0.18, 0.56, u) * (1.0 - 0.45 * _smoothstep(0.68, 1.0, u))
            self._apply_additive_world_rot(quats, "Spine1", "Z", -0.28 * coil + 0.42 * rise)
            self._apply_additive_world_rot(quats, "Spine2", "X", -0.18 * coil + 0.24 * rise)
            self._apply_additive_world_rot(quats, "RightArm", "X", 0.95 * rise - 0.35 * coil)
            self._apply_additive_world_rot(quats, "RightArm", "Z", 0.55 * rise)
            self._apply_additive_world_rot(quats, "RightForeArm", "X", 0.30 * rise)
        elif name in ("MidAir_3", "Plunge"):
            # Aerial apex raise -> vertical descending plunging slam -> smooth upright rebound
            apex = math.sin(math.pi * _smoothstep(0.0, 0.48, u))
            slam = _smoothstep(0.36, 0.55, u) * (1.0 - _smoothstep(0.64, 0.92, u))
            self._apply_additive_world_rot(quats, "Spine1", "X", 0.16 * apex - 0.24 * slam)
            self._apply_additive_world_rot(quats, "RightArm", "X", 0.85 * apex - 0.72 * slam)
            self._apply_additive_world_rot(quats, "RightArm", "Z", 0.22 * apex - 0.45 * slam)
            self._apply_additive_world_rot(quats, "RightForeArm", "X", 0.25 * apex - 0.35 * slam)
        elif name == "Heavens_Reckoning":
            # Dramatic skyward zenith command pose (0..0.46) -> devastating descending sword-string cleave (0.55)
            zenith = _smoothstep(0.04, 0.38, u) * (1.0 - _smoothstep(0.44, 0.56, u))
            cleave = _smoothstep(0.45, 0.58, u) * (1.0 - 0.65 * _smoothstep(0.72, 1.0, u))
            self._apply_additive_world_rot(quats, "Spine2", "X", 0.20 * zenith - 0.26 * cleave)
            self._apply_additive_world_rot(quats, "Spine2", "Z", -0.25 * zenith + 0.58 * cleave)
            self._apply_additive_world_rot(quats, "RightArm", "X", 1.05 * zenith - 0.82 * cleave)
            self._apply_additive_world_rot(quats, "RightArm", "Z", 0.15 * zenith + 0.70 * cleave)
            self._apply_additive_world_rot(quats, "LeftArm", "X", 0.55 * zenith)
        elif name == "Heavy_Stringblade":
            # Coiled inward gather -> rapid ascending 5-hit multi-slash wave
            gather = math.sin(math.pi * _smoothstep(0.0, 0.22, u))
            surge = _smoothstep(0.18, 0.82, u) * (1.0 - _smoothstep(0.84, 1.0, u))
            wave = math.sin((u - 0.18) * 5.0 * TAU) * surge
            self._apply_additive_world_rot(quats, "Spine1", "Z", 0.32 * wave)
            self._apply_additive_world_rot(quats, "RightArm", "Z", -0.35 * gather + 0.62 * wave)
            self._apply_additive_world_rot(quats, "RightArm", "X", 0.48 * surge + 0.28 * math.cos((u - 0.18) * 5.0 * TAU) * surge)
        elif name in ("Ephemeral_1", "Ephemeral_2", "Ephemeral_3", "Ephemeral_4"):
            # Crisp alternating diagonal sword-dance slash arcs
            idx = int(name[-1])
            sgn = 1.0 if idx % 2 == 1 else -1.0
            sweep = math.sin(math.pi * _smoothstep(0.08, 0.72, u))
            self._apply_additive_world_rot(quats, "Spine2", "Z", sgn * 0.36 * sweep)
            self._apply_additive_world_rot(quats, "RightArm", "Z", sgn * 0.65 * sweep)
            self._apply_additive_world_rot(quats, "RightArm", "X", (0.35 if idx >= 3 else 0.18) * sweep)
        elif name == "Ephemeral_Dodge_Counter":
            # 4 rapid cross-slashes in airborne flurry
            env = _smoothstep(0.06, 0.18, u) * (1.0 - _smoothstep(0.72, 0.96, u))
            wave = math.sin(u * 4.0 * TAU) * env
            self._apply_additive_world_rot(quats, "Spine2", "Z", 0.38 * wave)
            self._apply_additive_world_rot(quats, "RightArm", "Z", 0.68 * wave)
            self._apply_additive_world_rot(quats, "RightArm", "X", 0.28 * env)
        elif name == "Dodge_Counter":
            # 4-hit rapid counter cross-slash enhancement on top of Tripo counter mocap
            env = _smoothstep(0.08, 0.20, u) * (1.0 - _smoothstep(0.74, 0.96, u))
            wave = math.sin((u - 0.08) * 4.0 * TAU) * env
            self._apply_additive_world_rot(quats, "Spine2", "Z", 0.34 * wave)
            self._apply_additive_world_rot(quats, "RightArm", "Z", 0.58 * wave)
        elif name == "Sword_Glide_Loop":
            # Subtle aerodynamic forward surf lean
            self._apply_additive_world_rot(quats, "Spine1", "X", -0.18)
            self._apply_additive_world_rot(quats, "Spine2", "X", -0.10)
            self._apply_additive_world_rot(quats, "Neck", "X", 0.18)
            self._apply_additive_world_rot(quats, "Head", "X", 0.10)
        elif name == "Sword_Glide_Start":
            # Progressive forward aerodynamic lean into Sword_Glide_Loop
            w = _smoothstep(0.05, 0.92, u)
            self._apply_additive_world_rot(quats, "Spine1", "X", -0.18 * w)
            self._apply_additive_world_rot(quats, "Spine2", "X", -0.10 * w)
            self._apply_additive_world_rot(quats, "Neck", "X", 0.18 * w)
            self._apply_additive_world_rot(quats, "Head", "X", 0.10 * w)
        elif name == "Sword_Glide_Stop":
            # Upright braking recovery out of Sword_Glide_Loop into Sword_Flight_Loop
            w = 1.0 - _smoothstep(0.04, 0.78, u)
            brake = math.sin(math.pi * _smoothstep(0.18, 0.85, u))
            self._apply_additive_world_rot(quats, "Spine1", "X", -0.18 * w + 0.08 * brake)
            self._apply_additive_world_rot(quats, "Spine2", "X", -0.10 * w + 0.05 * brake)
            self._apply_additive_world_rot(quats, "Neck", "X", 0.18 * w - 0.06 * brake)
            self._apply_additive_world_rot(quats, "Head", "X", 0.10 * w)
        elif name == "Sword_Dodge":
            # Agile low wind-evasion twisting smoothly upward into Sword Flight
            evade = math.sin(math.pi * _smoothstep(0.0, 0.65, u))
            lift = _smoothstep(0.35, 0.92, u)
            self._apply_additive_world_rot(quats, "Spine1", "X", -0.16 * evade + 0.04 * lift)
            self._apply_additive_world_rot(quats, "Spine2", "Z", 0.34 * evade)
            self._apply_additive_world_rot(quats, "RightArm", "Z", -0.30 * evade + 0.18 * lift)
        elif name == "Dodge_Back":
            # Backward evasive dash keeping gaze locked forward
            dash = math.sin(math.pi * _smoothstep(0.04, 0.86, u))
            self._apply_additive_world_rot(quats, "Spine1", "X", -0.14 * dash)
            self._apply_additive_world_rot(quats, "Neck", "X", 0.12 * dash)
            self._apply_additive_world_rot(quats, "RightArm", "X", 0.22 * dash)
        elif name == "Dodge_Left":
            # Crisp lateral left evasive lean (+Y rot tilts torso toward +X left) keeping gaze forward
            dash = math.sin(math.pi * _smoothstep(0.04, 0.86, u))
            self._apply_additive_world_rot(quats, "Spine1", "Y", 0.20 * dash)
            self._apply_additive_world_rot(quats, "Spine2", "Y", 0.10 * dash)
            self._apply_additive_world_rot(quats, "Head", "Y", -0.22 * dash)
            self._apply_additive_world_rot(quats, "Spine1", "X", -0.08 * dash)
        elif name == "Dodge_Right":
            # Crisp lateral right evasive lean (-Y rot tilts torso toward -X right) keeping gaze forward
            dash = math.sin(math.pi * _smoothstep(0.04, 0.86, u))
            self._apply_additive_world_rot(quats, "Spine1", "Y", -0.20 * dash)
            self._apply_additive_world_rot(quats, "Spine2", "Y", -0.10 * dash)
            self._apply_additive_world_rot(quats, "Head", "Y", 0.22 * dash)
            self._apply_additive_world_rot(quats, "Spine1", "X", -0.08 * dash)
        elif name == "Parry_Deflect":
            # Instant diagonal cross-guard deflection peaking early then sweeping outward cleanly
            guard = math.sin(math.pi * _smoothstep(0.0, 0.42, u))
            deflect = _smoothstep(0.14, 0.52, u) * (1.0 - 0.55 * _smoothstep(0.62, 1.0, u))
            self._apply_additive_world_rot(quats, "Spine2", "Z", -0.22 * guard + 0.44 * deflect)
            self._apply_additive_world_rot(quats, "RightArm", "X", 0.62 * guard + 0.34 * deflect)
            self._apply_additive_world_rot(quats, "RightArm", "Z", 0.48 * guard - 0.52 * deflect)
            self._apply_additive_world_rot(quats, "LeftArm", "X", 0.28 * guard)
        elif name == "Hit_React":
            # Snappy backward stagger recoil recovering firmly to guard
            recoil = math.sin(math.pi * _smoothstep(0.02, 0.62, u))
            self._apply_additive_world_rot(quats, "Spine1", "X", 0.24 * recoil)
            self._apply_additive_world_rot(quats, "Spine2", "X", 0.16 * recoil)
            self._apply_additive_world_rot(quats, "Spine2", "Z", -0.18 * recoil)
            self._apply_additive_world_rot(quats, "Head", "X", 0.12 * recoil)
        elif name == "Air_Hit_React":
            # Mid-air recoil & counterbalance recovery atop floating sword
            recoil = math.sin(math.pi * _smoothstep(0.02, 0.64, u))
            self._apply_additive_world_rot(quats, "Spine1", "X", 0.20 * recoil)
            self._apply_additive_world_rot(quats, "Spine2", "Z", 0.20 * recoil)
            self._apply_additive_world_rot(quats, "LeftArm", "X", 0.30 * recoil)
        elif name == "Victory_Sheathe":
            # Dignified aerial-flourish arc settling into calm hip-sheathe serenity
            flourish = math.sin(math.pi * _smoothstep(0.06, 0.52, u))
            settle = _smoothstep(0.56, 0.84, u)
            self._apply_additive_world_rot(quats, "Spine2", "Z", 0.22 * flourish - 0.08 * settle)
            self._apply_additive_world_rot(quats, "RightArm", "X", 0.35 * flourish - 0.10 * settle)
            self._apply_additive_world_rot(quats, "LeftArm", "X", 0.18 * flourish + 0.12 * settle)
        elif name == "Billows_Beneath_Heaven":
            # Act A (0.00-0.85s): serene guqin plucking poise at chest height
            if t_sec < 0.85:
                pl = _smoothstep(0.05, 0.22, t_sec) * (1.0 - _smoothstep(0.74, 0.85, t_sec))
                strum = math.sin(t_sec * 16.0) * 0.12 * pl
                self._apply_additive_world_rot(quats, "LeftArm", "X", 0.22 * pl + strum)
                self._apply_additive_world_rot(quats, "RightArm", "X", 0.18 * pl - strum * 0.6)
            # Act B (0.85-1.76s): 10 rapid converging sword-string conducting slashes
            elif t_sec < 1.76:
                bu = (t_sec - 0.85) / (1.76 - 0.85)
                env = _smoothstep(0.0, 0.08, bu) * (1.0 - _smoothstep(0.90, 1.0, bu))
                wave = math.sin(bu * 5.0 * TAU) * env
                self._apply_additive_world_rot(quats, "Spine2", "Z", 0.44 * wave)
                self._apply_additive_world_rot(quats, "RightArm", "Z", 0.78 * wave)
                self._apply_additive_world_rot(quats, "RightArm", "X", 0.32 * env + 0.24 * math.cos(bu * 5.0 * TAU) * env)
            # Act C (1.76-2.50s): skyward zenith -> colossal horizontal sky-cleaving sweep at 1.94s
            else:
                zen = math.sin(math.pi * _smoothstep(1.70, 1.88, t_sec))
                sweep = _smoothstep(1.85, 1.96, t_sec) * (1.0 - 0.55 * _smoothstep(2.14, 2.50, t_sec))
                self._apply_additive_world_rot(quats, "Spine2", "Z", -0.45 * zen + 0.72 * sweep)
                self._apply_additive_world_rot(quats, "RightArm", "X", 0.80 * zen - 0.25 * sweep)
                self._apply_additive_world_rot(quats, "RightArm", "Z", -0.50 * zen + 0.92 * sweep)

    def _cleanup_anatomy(self, frames: list, clip_name: str, dur: float, hits=()):
        """Clamp RightHand & LeftHand local twist [-86, +86 deg] via swing-twist decomposition,
        limit shoulder shrug, smooth rapid joint spikes across all humanoid bones,
        and pose Right sword-hilt grip + Left xianxia two-finger sword-seal (jianjue)."""
        limit_tw = math.radians(86.0)
        max_fore_share = math.radians(45.0)
        max_wrist_step = math.radians(40.0)
        max_bone_step = math.radians(48.0)
        max_sh_angle = math.radians(38.0)
        prev_hand = {"Right": None, "Left": None}
        prev_all = {}

        for idx, fr in enumerate(frames):
            quats = fr["quats"]
            t_sec = (idx / max(1, len(frames) - 1)) * dur
            # From four frames before a hit to two after, the caps below open up for the
            # sword arm: held to 48 degrees a frame the blade trails the pose the hit was
            # timed to land on. Every other bone keeps its cap, and so does a flurry (hits
            # under a tenth of a second apart), where the windows would run into one.
            strike = not os.environ.get("QX_RAW") and any(
                -4.0 / 60.0 <= t_sec - float(h) <= 2.0 / 60.0 and all(o is h or abs(float(o) - float(h)) >= 0.1 for o in hits)
                for h in hits
            )

            # 1. Clavicle/Shoulder anti-pinch angular clamp (prevents shoulder collapse into chest)
            for sb in ("LeftShoulder", "RightShoulder"):
                qs = quats[sb].normalized()
                if qs.w < 0.0:
                    qs.negate()
                ang = 2.0 * math.acos(max(-1.0, min(1.0, qs.w)))
                if ang > max_sh_angle:
                    qs = Quaternion((1.0, 0.0, 0.0, 0.0)).slerp(qs, max_sh_angle / ang).normalized()
                quats[sb] = qs

            # 2. Both Wrists: swing-twist decomposition & [-86, +86 deg] clamp about forearm axis
            for side in ("Right", "Left"):
                h_bone = side + "Hand"
                f_bone = side + "ForeArm"
                u_hand = self.u_fore_in_hand[side]
                u_fore = self.u_fore_in_fore[side]
                qh = quats[h_bone].normalized()
                if qh.w < 0.0:
                    qh.negate()
                proj = Vector((qh.x, qh.y, qh.z)).dot(u_hand)
                q_tw = Quaternion((qh.w, u_hand.x * proj, u_hand.y * proj, u_hand.z * proj))
                if q_tw.magnitude > 1e-6:
                    q_tw.normalize()
                    q_sw = (qh @ q_tw.conjugated()).normalized()
                    tw_ang = _wrap_angle(2.0 * math.atan2(proj, qh.w))
                    if abs(tw_ang) > limit_tw:
                        tw_clamped = max(-limit_tw, min(limit_tw, tw_ang))
                        excess = tw_ang - tw_clamped
                        fore_share = max(-max_fore_share, min(max_fore_share, excess * 0.45))
                        quats[f_bone] = (quats[f_bone] @ Quaternion(u_fore, fore_share)).normalized()
                        qh = (q_sw @ Quaternion(u_hand, tw_clamped)).normalized()
                        if qh.w < 0.0:
                            qh.negate()
                if prev_hand[side] is not None:
                    if prev_hand[side].dot(qh) < 0.0:
                        qh.negate()
                    step_ang = 2.0 * math.acos(max(-1.0, min(1.0, prev_hand[side].dot(qh))))
                    wrist_step = math.radians(60.0) if strike and side == "Right" else max_wrist_step
                    if step_ang > wrist_step:
                        qh = prev_hand[side].slerp(qh, wrist_step / step_ang).normalized()
                        if qh.w < 0.0:
                            qh.negate()
                prev_hand[side] = qh.copy()
                quats[h_bone] = qh

            # 3. Clean RightHand sword-hilt grip & LeftHand xianxia two-finger sword-seal (jianjue)
            ident_q = Quaternion((1.0, 0.0, 0.0, 0.0))
            for fn in self.finger_bones_r:
                quats[fn] = self.right_grip_q[fn].copy() if fn in self.right_grip_q else ident_q.copy()

            pluck_blend = 0.0
            if clip_name == "Billows_Beneath_Heaven" and t_sec < 0.88:
                pluck_blend = _smoothstep(0.05, 0.18, t_sec) * (1.0 - _smoothstep(0.75, 0.88, t_sec))
                pluck_blend *= 0.65 + 0.35 * math.sin(t_sec * 18.0)

            for fn in self.finger_bones_l:
                if fn in self.left_jianjue_q:
                    fq = self.left_jianjue_q[fn]
                    quats[fn] = _slerp_safe(fq, self.left_pluck_q[fn], pluck_blend) if pluck_blend > 1e-3 else fq.copy()
                else:
                    quats[fn] = ident_q.copy()

            # 4. Global per-frame angular velocity safety cap across all humanoid bones (eliminates 1-frame mocap glitches)
            for bn in self.humanoid_bones:
                q = quats[bn].normalized()
                if bn in prev_all:
                    pq = prev_all[bn]
                    if pq.dot(q) < 0.0:
                        q.negate()
                    step_ang = 2.0 * math.acos(max(-1.0, min(1.0, pq.dot(q))))
                    bone_step = math.radians(72.0) if strike and bn in ("RightArm", "RightForeArm", "RightHand") else max_bone_step
                    if step_ang > bone_step:
                        q = pq.slerp(q, bone_step / step_ang).normalized()
                prev_all[bn] = q.copy()
                quats[bn] = q

    def _keep_blade_above_floor(self, frames: list, clip_flight: str, spec=None):
        """Ensure the 1.11m Celestial Jian tip never penetrates Z < 0.08m on grounded clips
        using a smoothly filtered RightArm lift curve so zero angular snaps are introduced."""
        if clip_flight in ("active", "glide", "maintain") or (spec and (spec.get("air_hang") or spec.get("allow_air_sole"))):
            return
        n = len(frames)
        lifts = [0.0] * n
        for i, fr in enumerate(frames):
            W = self.eval_fk(fr["root_pos"], fr["hips_pos"], fr["quats"])
            tip_z = W["blade_tip"].translation.z
            if tip_z >= 0.08:
                continue
            # Determine required signed X lift angle
            q_orig = fr["quats"]["RightArm"].copy()
            best_ang = 0.0
            for sgn in (1.0, -1.0):
                for k in range(1, 7):
                    ang = sgn * math.radians(12.0 * k)
                    fr["quats"]["RightArm"] = _quat_from_world_delta(
                        self.rest_arm["RightArm"].to_3x3(), Matrix.Rotation(ang, 3, "X"), q_orig
                    )
                    z_try = self.eval_fk(fr["root_pos"], fr["hips_pos"], fr["quats"])["blade_tip"].translation.z
                    if z_try >= 0.095:
                        best_ang = ang
                        break
                if best_ang != 0.0:
                    break
            fr["quats"]["RightArm"] = q_orig
            lifts[i] = best_ang

        if any(abs(a) > 1e-4 for a in lifts):
            # Smooth lift envelope while keeping >= raw required magnitude so tip stays safely above floor
            sm = list(lifts)
            for _ in range(3):
                nxt = list(sm)
                for i in range(n):
                    a = sm[max(0, i - 1)]
                    b = sm[i]
                    c = sm[min(n - 1, i + 1)]
                    avg = 0.25 * a + 0.5 * b + 0.25 * c
                    # Keep the larger magnitude in the required direction
                    nxt[i] = b if abs(b) > abs(avg) else avg
                sm = nxt
            for i, fr in enumerate(frames):
                if abs(sm[i]) > 1e-4:
                    self._apply_additive_world_rot(fr["quats"], "RightArm", "X", sm[i])

    def _cross_blend_loop(self, frames: list, frac: float = 0.10):
        """Cross-blend the last 10% into the first 10% so looping clips wrap seamlessly with zero hitch."""
        n = len(frames)
        if n < 12:
            return
        k = max(3, int(round((n - 1) * frac)))
        # Snapshot ends before blending
        head = [
            dict(
                root_pos=fr["root_pos"].copy(),
                hips_pos=fr["hips_pos"].copy(),
                quats={bn: q.copy() for bn, q in fr["quats"].items()},
            )
            for fr in frames[: k + 1]
        ]
        tail = [
            dict(
                root_pos=fr["root_pos"].copy(),
                hips_pos=fr["hips_pos"].copy(),
                quats={bn: q.copy() for bn, q in fr["quats"].items()},
            )
            for fr in frames[n - 1 - k :]
        ]
        # Exact cyclic closure: compute seam delta between frame 0 and frame n-1,
        # split 50/50 across the first 10% and last 10% with C1 smoothstep decay.
        h0 = head[0]
        t_end = tail[-1]
        mid_hips = h0["hips_pos"].lerp(t_end["hips_pos"], 0.5)
        mid_q = {bn: _slerp_safe(h0["quats"][bn], t_end["quats"][bn], 0.5) for bn in self.humanoid_bones}

        # Blend first k frames toward seam midpoint
        for i in range(k + 1):
            w = 1.0 - _smoothstep(0.0, float(k), float(i))
            if w <= 1e-6:
                continue
            d_hips = (mid_hips - h0["hips_pos"]) * w
            frames[i]["hips_pos"] = frames[i]["hips_pos"] + d_hips
            for bn in self.humanoid_bones:
                q_delta = mid_q[bn] @ h0["quats"][bn].conjugated()
                if q_delta.w < 0.0:
                    q_delta.negate()
                q_step = Quaternion((1.0, 0.0, 0.0, 0.0)).slerp(q_delta, w)
                frames[i]["quats"][bn] = (q_step @ frames[i]["quats"][bn]).normalized()

        # Blend last k frames toward seam midpoint
        for j in range(k + 1):
            idx = n - 1 - k + j
            w = _smoothstep(0.0, float(k), float(j))
            if w <= 1e-6:
                continue
            d_hips = (mid_hips - t_end["hips_pos"]) * w
            frames[idx]["hips_pos"] = frames[idx]["hips_pos"] + d_hips
            for bn in self.humanoid_bones:
                q_delta = mid_q[bn] @ t_end["quats"][bn].conjugated()
                if q_delta.w < 0.0:
                    q_delta.negate()
                q_step = Quaternion((1.0, 0.0, 0.0, 0.0)).slerp(q_delta, w)
                frames[idx]["quats"][bn] = (q_step @ frames[idx]["quats"][bn]).normalized()

        # Lock exact equality at frame n-1 == frame 0
        frames[-1]["hips_pos"] = frames[0]["hips_pos"].copy()
        frames[-1]["root_pos"] = frames[0]["root_pos"].copy()
        for bn in self.humanoid_bones:
            frames[-1]["quats"][bn] = frames[0]["quats"][bn].copy()

    def _align_ground_or_flight(self, frames: list, clip: MocapClip, spec: dict, target_rebound_hz=None):
        """Enforce exact ground clamping (Z = 0), aerial Sword-Flight alignment cleanly above
        flight_sword_anchor, and MidAir_3/Plunge landing crouch rebound within < 3 cm."""
        n = len(frames)
        flight = clip.flight
        is_aerial_stance = flight in ("active", "glide", "maintain") or clip.name == "Intro_Tonality_Shift"
        air_hang = bool(spec.get("air_hang", False))
        allow_air_sole = bool(spec.get("allow_air_sole", False))

        # 1. For aerial flight / hang clips, stabilize upright balance cleanly above flight_sword_anchor
        if is_aerial_stance or flight == "enter" or air_hang:
            for i, fr in enumerate(frames):
                u = i / max(1, n - 1)
                w_air = 1.0 if (is_aerial_stance or air_hang) else _smoothstep(0.22, 0.55, u)
                if w_air <= 1e-4:
                    continue
                # Dampen unintended Hips pitch/roll so Qingxiao stands serenely balanced atop the flying Jian
                qh = fr["quats"]["Hips"].normalized()
                R_world_d = self.rest_arm["Hips"].to_3x3() @ qh.to_matrix() @ self.rest_arm["Hips"].to_3x3().transposed()
                # Extract pure yaw component around Z, dampen pitch/roll by 72%
                fwd = R_world_d @ Vector((0.0, -1.0, 0.0))
                yaw = math.atan2(-fwd.x, -fwd.y)
                R_yaw_only = Matrix.Rotation(yaw, 3, "Z")
                q_upright = (
                    self.rest_arm["Hips"].to_3x3().transposed() @ R_yaw_only @ self.rest_arm["Hips"].to_3x3()
                ).to_quaternion().normalized()
                fr["quats"]["Hips"] = _slerp_safe(qh, q_upright, 0.72 * w_air)

        # 2. Compute per-frame sole clearance & apply vertical Z correction
        sole0 = self.measure_soles(self.eval_fk(frames[0]["root_pos"], frames[0]["hips_pos"], frames[0]["quats"]))[0]
        shifts = []
        for i, fr in enumerate(frames):
            u = i / max(1, n - 1)
            W = self.eval_fk(fr["root_pos"], fr["hips_pos"], fr["quats"])
            min_sole, _, _ = self.measure_soles(W)
            if is_aerial_stance:
                # Stand cleanly +0.026m above Z=0 (+0.048m above flight_sword_anchor at Z=-0.022m)
                target_sole = 0.026
                dz = target_sole - min_sole
            elif air_hang:
                # Poised free-fall airborne hang cleanly above Z=0 (no flight deck underneath)
                target_sole = 0.065
                dz = target_sole - min_sole
            elif allow_air_sole:
                # Grounded Jump: keep frame 0 planted at Z=0 and preserve authentic mocap vertical jump lift!
                dz = -sole0
                if min_sole + dz < 0.0:
                    dz = -min_sole
            elif flight == "enter":
                # Grounded before takeoff, smoothly rising to +0.026m flight clearance
                target_sole = 0.026 * _smoothstep(0.24, 0.55, u)
                dz = target_sole - min_sole
            elif flight == "exit":
                # Aerial plunge/descent before landing -> planted cleanly at Z=0 on landing
                t_land = spec.get("land_t", clip.dur * 0.52)
                u_land = t_land / clip.dur
                if u < u_land:
                    target_sole = 0.032 * (1.0 - _smoothstep(0.0, u_land, u))
                    dz = target_sole - min_sole
                else:
                    dz = -min_sole
            else:
                # Grounded clip: never allow sandal sole below Z=0; pin stance clips directly to Z=0
                if clip.name in ("Run_Loop", "Sprint_Loop", "Run_Start", "Dodge_Ground", "Dodge_Back", "Dodge_Left", "Dodge_Right"):
                    # Preserve natural running flight bounce while preventing any floor penetration
                    dz = -min_sole if min_sole < 0.002 else -min(min_sole, 0.008)
                else:
                    dz = -min_sole
            shifts.append(dz)

        # Smooth vertical ground shifts gently (3-frame kernel) while maintaining exact floor safety
        sm_shifts = list(shifts)
        for i in range(1, n - 1):
            sm_shifts[i] = 0.25 * shifts[i - 1] + 0.5 * shifts[i] + 0.25 * shifts[i + 1]
        for i, fr in enumerate(frames):
            fr["hips_pos"].z += sm_shifts[i]
            # Final strict floor/flight-deck clamp (zero clipping guarantee!)
            W = self.eval_fk(fr["root_pos"], fr["hips_pos"], fr["quats"])
            min_sole, _, _ = self.measure_soles(W)
            min_allowed = 0.022 if is_aerial_stance else (0.045 if air_hang else 0.0)
            if min_sole < min_allowed:
                fr["hips_pos"].z += min_allowed - min_sole

        # 3. Special landing clips (MidAir_3, Plunge, Sword_Flight_Land, Land_Soft):
        # smooth rebound out of landing crouch by cancel frame (< 3 cm match to Run_Loop / Stringblade_3)
        if (clip.name in ("MidAir_3", "Plunge", "Sword_Flight_Land", "Land_Soft") or spec.get("rebound_land")) and target_rebound_hz is not None:
            t_land = spec.get("land_t", 0.30)
            t_cancel = clip.meta.get("cancel", clip.dur * 0.75)
            u_land = t_land / clip.dur
            u_cancel = t_cancel / clip.dur
            for i, fr in enumerate(frames):
                u = i / max(1, n - 1)
                if u < u_land:
                    continue
                # Smoothly rise from landing crouch to target Run_Loop / Stringblade_3 hip height by cancel
                w_reb = _smoothstep(u_land + 0.04, u_cancel, u)
                if w_reb <= 1e-4:
                    continue
                # Straighten legs gently toward standing rest pose proportional to hip height deficit
                hz_now = fr["hips_pos"].z
                hz_goal = hz_now + (target_rebound_hz - hz_now) * w_reb
                # Blend knee/thigh/ankle toward rest proportional to rebound height lift so feet stay on Z=0
                leg_lift = max(0.0, min(0.85, (hz_goal - hz_now) / 0.22 + 0.35 * w_reb))
                ident = Quaternion((1.0, 0.0, 0.0, 0.0))
                for lb in ("LeftUpLeg", "LeftLeg", "LeftFoot", "RightUpLeg", "RightLeg", "RightFoot"):
                    fr["quats"][lb] = _slerp_safe(fr["quats"][lb], ident, leg_lift * 0.55)
                fr["hips_pos"].z = hz_goal
                # Re-verify feet sit cleanly on Z=0 after rebound leg unbend
                W = self.eval_fk(fr["root_pos"], fr["hips_pos"], fr["quats"])
                min_sole, _, _ = self.measure_soles(W)
                fr["hips_pos"].z -= min_sole
                # If slightly higher/lower than target_rebound_hz at cancel, refine knee bend precisely
                for _ in range(5):
                    err = fr["hips_pos"].z - target_rebound_hz
                    if abs(err) <= 0.004:
                        break
                    bend = max(-0.24, min(0.30, err * 3.8 * w_reb))
                    if abs(bend) < 1e-4:
                        break
                    for side in ("Left", "Right"):
                        self._apply_additive_world_rot(fr["quats"], side + "UpLeg", "X", -bend * 0.55)
                        self._apply_additive_world_rot(fr["quats"], side + "Leg", "X", bend * 1.10)
                        self._apply_additive_world_rot(fr["quats"], side + "Foot", "X", -bend * 0.55)
                    W = self.eval_fk(fr["root_pos"], fr["hips_pos"], fr["quats"])
                    min_sole, _, _ = self.measure_soles(W)
                    fr["hips_pos"].z -= min_sole

    def _detect_foot_locks(self, frames: list, clip: MocapClip):
        """Bake accurate grounded foot-lock pin windows [foot, normStart, normEnd] directly from FK."""
        if clip.flight in ("active", "glide", "maintain") or clip.name in ("Walk", "Run_Loop", "Sprint_Loop", "Jump", "Fall_Loop"):
            return []
        n = len(frames)
        dt = clip.dur / max(1, n - 1)
        pos_l, pos_r, sole_l, sole_r = [], [], [], []
        for fr in frames:
            W = self.eval_fk(fr["root_pos"], fr["hips_pos"], fr["quats"])
            _, sl, sr = self.measure_soles(W)
            pos_l.append(W["LeftFoot"].translation.copy())
            pos_r.append(W["RightFoot"].translation.copy())
            sole_l.append(sl)
            sole_r.append(sr)

        locks = []
        for tag, pts, soles in (("fl", pos_l, sole_l), ("fr", pos_r, sole_r)):
            active = []
            for i in range(n):
                if i == 0:
                    spd = (pts[1] - pts[0]).xy.length / dt if n > 1 else 0.0
                else:
                    spd = (pts[i] - pts[i - 1]).xy.length / dt
                planted = soles[i] < 0.024 and spd < 0.65
                active.append(planted)
            # Extract contiguous windows >= 4 frames
            i = 0
            while i < n:
                if not active[i]:
                    i += 1
                    continue
                j = i
                while j + 1 < n and active[j + 1]:
                    j += 1
                if j - i >= 4:
                    t0 = round(i / max(1, n - 1), 6)
                    t1 = round(j / max(1, n - 1), 6)
                    if t1 > t0:
                        locks.append([tag, t0, t1])
                i = j + 1
        return locks

    # ----------------------------------------------------------------------- Build Single Clip
    def build_clip(self, spec: dict, target_rebound_hz=None):
        """Slice, retime, composite, root-extract, align, clean, and bake one 60 FPS clip."""
        name = spec["name"]
        dur = float(spec["dur"])
        loop = bool(spec.get("loop", False))
        stance = spec.get("stance", "Drawn")
        flight = spec.get("flight", "ground")
        events = spec.get("events", [])
        meta = dict(spec.get("meta", {}))

        clip = MocapClip(name, dur, loop=loop, stance=stance, flight=flight, events=events, **meta)
        n = clip.frames + 1

        # Strike times for Bezier time-warping
        hit_times = [float(ev[1]) for ev in events if ev[0] == "hit"]
        retime = self._build_retime_map(dur, hit_times if spec.get("retime", True) else [], spec.get("src_peaks"))

        # Support multi-stage timeline slices (e.g., Billows_Beneath_Heaven) or single [t0, t1] slice
        stages = spec.get("stages")
        if not stages:
            stages = [
                dict(
                    u0=0.0,
                    u1=1.0,
                    src=spec["src"],
                    t0=spec["t0"],
                    t1=spec["t1"],
                    upper_src=spec.get("upper_src"),
                    upper_t0=spec.get("upper_t0", 0.0),
                    upper_t1=spec.get("upper_t1", 0.0),
                    upper_blend=spec.get("upper_blend", 0.0),
                )
            ]

        def eval_stage_frame(st_dict, u_val):
            su = max(0.0, min(1.0, (u_val - st_dict["u0"]) / max(1e-6, st_dict["u1"] - st_dict["u0"])))
            t_src = st_dict["t0"] + (st_dict["t1"] - st_dict["t0"]) * su
            fr_out = self.sample_source(st_dict["src"], t_src)
            if st_dict.get("upper_src") and st_dict.get("upper_blend", 0.0) > 1e-4:
                ut_src = st_dict["upper_t0"] + (st_dict["upper_t1"] - st_dict["upper_t0"]) * su
                ufr = self.sample_source(st_dict["upper_src"], ut_src)
                bw = float(st_dict["upper_blend"])
                for bn in UPPER_BODY_BONES:
                    fr_out["quats"][bn] = _slerp_safe(fr_out["quats"][bn], ufr["quats"][bn], bw)
            return fr_out

        def blend_two_frames(fa, fb, w):
            dy = _wrap_angle(fb["yaw"] - fa["yaw"])
            return dict(
                hips_pos=fa["hips_pos"].lerp(fb["hips_pos"], w),
                yaw=fa["yaw"] + dy * w,
                quats={bn: _slerp_safe(fa["quats"][bn], fb["quats"][bn], w) for bn in self.humanoid_bones},
            )

        raw_frames = []
        seam_half = 0.035
        for i in range(n):
            u_out = i / max(1, clip.frames)
            u_warped = retime(u_out)
            # Locate stage index containing u_warped
            si = len(stages) - 1
            for idx_s, cand in enumerate(stages):
                if u_warped <= cand["u1"] + 1e-6:
                    si = idx_s
                    break
            fr = eval_stage_frame(stages[si], u_warped)
            # Smooth cross-fade across multi-stage boundaries so there are zero 1-frame pose pops
            if len(stages) > 1:
                if si > 0 and u_warped - stages[si]["u0"] < seam_half:
                    w = 0.5 + 0.5 * _smoothstep(0.0, seam_half, u_warped - stages[si]["u0"])
                    fr_prev = eval_stage_frame(stages[si - 1], stages[si - 1]["u1"])
                    fr = blend_two_frames(fr_prev, fr, w)
                elif si + 1 < len(stages) and stages[si]["u1"] - u_warped < seam_half:
                    w = 0.5 * (1.0 - _smoothstep(0.0, seam_half, stages[si]["u1"] - u_warped))
                    fr_next = eval_stage_frame(stages[si + 1], stages[si + 1]["u0"])
                    fr = blend_two_frames(fr, fr_next, w)

            raw_frames.append(fr)

        # Heading / Yaw alignment: align clip's forward facing or travel direction cleanly onto -Y (0 rad)
        pivot0 = raw_frames[0]["hips_pos"].copy()
        yaw_mode = spec.get("yaw_mode", "start")
        if yaw_mode == "start":
            yaw_offset = -raw_frames[0]["yaw"]
            for fr in raw_frames:
                self._apply_yaw_alignment(fr, yaw_offset, pivot0)
        elif yaw_mode == "travel":
            # Align planar displacement vector onto -Y forward
            dxy = raw_frames[-1]["hips_pos"] - raw_frames[0]["hips_pos"]
            if dxy.xy.length > 0.15:
                travel_yaw = math.atan2(-dxy.x, -dxy.y)
                yaw_offset = -travel_yaw
            else:
                yaw_offset = -raw_frames[0]["yaw"]
            for fr in raw_frames:
                self._apply_yaw_alignment(fr, yaw_offset, pivot0)
        elif yaw_mode == "strip_turn":
            # For Turn_Pivot_180: team.ts rotates hero.rotation.y by 180 deg across the clip,
            # so strip the secular start->end yaw sweep while keeping authentic mocap hip dip & counter-twist!
            y0 = raw_frames[0]["yaw"]
            unwrapped = [y0]
            for fr in raw_frames[1:]:
                unwrapped.append(unwrapped[-1] + _wrap_angle(fr["yaw"] - unwrapped[-1]))
            total_turn = unwrapped[-1] - unwrapped[0]
            for i, fr in enumerate(raw_frames):
                u = i / max(1, clip.frames)
                secular = y0 + total_turn * _smoothstep(0.06, 0.82, u)
                self._apply_yaw_alignment(fr, -secular, pivot0)

        # Extract planar XY root displacement onto Root bone so Hips stays cleanly centered over Root
        p0_xy = Vector((raw_frames[0]["hips_pos"].x, raw_frames[0]["hips_pos"].y, 0.0))
        p_end_xy = Vector((raw_frames[-1]["hips_pos"].x, raw_frames[-1]["hips_pos"].y, 0.0))
        raw_travel_fwd = -(p_end_xy.y - p0_xy.y)

        if loop:
            # Record true measured mocap stride speed for Run_Loop / Sprint_Loop
            if spec.get("measure_speed"):
                measured = abs(raw_travel_fwd) / max(1e-4, dur)
                clip.meta["speed"] = round(float(spec.get("speed_override", measured)), 3)
            # Remove linear planar travel drift so loop plays cleanly in-place over Root=(0,0,0)
            # while keeping natural cyclic lateral pelvis sway!
            drift = p_end_xy - p0_xy
            for i, fr in enumerate(raw_frames):
                u = i / max(1, clip.frames)
                lin = p0_xy + drift * u
                sway_x = max(-0.05, min(0.05, fr["hips_pos"].x - lin.x))
                sway_y = max(-0.04, min(0.04, fr["hips_pos"].y - lin.y))
                fr["root_pos"] = Vector((0.0, 0.0, 0.0))
                fr["hips_pos"] = Vector((sway_x, sway_y, fr["hips_pos"].z))
        else:
            # One-shot clip: move planar forward/side travel onto Root and keep Hips centered over Root.
            # Supports signed forward `target_travel` (-Y = fwd, +Y = back) and signed lateral `target_side` (+X = left, -X = right).
            target_travel = spec.get("target_travel")
            target_side = spec.get("target_side")
            raw_fwd_curve = [-(fr["hips_pos"].y - p0_xy.y) for fr in raw_frames]
            raw_side_curve = [fr["hips_pos"].x - p0_xy.x for fr in raw_frames]
            raw_max_fwd = max(raw_fwd_curve[-1], max(raw_fwd_curve))

            for i, fr in enumerate(raw_frames):
                u = i / max(1, clip.frames)
                rf = raw_fwd_curve[i]
                rs = raw_side_curve[i]
                if target_side is not None:
                    # Clean lateral evasive dash keeping gaze forward (+X left, -X right in Blender & Three.js)
                    env = q_ease("out", _smoothstep(0.05, 0.85, u))
                    fwd_m = float(target_travel or 0.0) * env
                    side_m = float(target_side) * env
                    fr["root_pos"] = Vector((side_m, -fwd_m, 0.0))
                    fr["hips_pos"] = Vector((side_m, -fwd_m, fr["hips_pos"].z))
                    continue
                if target_travel is not None and target_travel < 0.0:
                    # Clean backward dash or hit recoil (-fwd = +Y in Blender)
                    if name in ("Hit_React", "Air_Hit_React"):
                        env = _smoothstep(0.03, 0.42, u) * (1.0 - 0.18 * _smoothstep(0.56, 1.0, u))
                    else:
                        env = q_ease("out", _smoothstep(0.05, 0.85, u))
                    fwd_m = float(target_travel) * env
                    side_m = max(-0.10, min(0.10, rs * 0.25))
                elif target_travel is not None:
                    if spec.get("force_monotonic_travel") or raw_max_fwd <= 0.25 or raw_fwd_curve[-1] < 0.0:
                        # Clean monotonic forward combat/pivot envelope matching strike/gait curve
                        fwd_m = target_travel * q_ease("out", _smoothstep(0.05, 0.85, u))
                        side_m = max(-0.12, min(0.12, rs * 0.25))
                    else:
                        # Preserve mocap velocity profile scaled cleanly to target_travel
                        fwd_m = max(0.0, rf) * (target_travel / raw_max_fwd)
                        side_m = max(-0.22, min(0.22, rs * 0.35))
                else:
                    fwd_m = rf
                    side_m = rs

                # Root takes clean planar travel; Hips retains subtle natural micro-sway over Root
                fr["root_pos"] = Vector((side_m * 0.65, -fwd_m, 0.0))
                fr["hips_pos"] = Vector((side_m * 0.65 + max(-0.04, min(0.04, side_m * 0.35)), -fwd_m, fr["hips_pos"].z))

        # Apply subtle anime flair amplification on top of Tripo mocap
        for i, fr in enumerate(raw_frames):
            u = i / max(1, clip.frames)
            t_sec = u * dur
            self._apply_anime_flair(name, u, t_sec, fr["quats"])

        # Loop seamlessness: 10% cross-blend on all 5 looping clips BEFORE grounding/wrist finalize
        if loop:
            self._cross_blend_loop(raw_frames, frac=0.10)

        # Anatomical wrist swing-twist clamp [-86, +86 deg], clavicle balance, sword grip + Left jianjue
        self._cleanup_anatomy(raw_frames, name, dur, hit_times)

        # Grounded foot clamping (Z = 0), Sword Flight alignment above flight_sword_anchor, & rebound match
        # (runs AFTER bone cleanup so sole clearance >= 0.0mm / >= +22.0mm is strictly guaranteed!)
        self._align_ground_or_flight(raw_frames, clip, spec, target_rebound_hz=target_rebound_hz)

        # Feet that only ride along with a travel laid on the Root take steps instead
        # (pipelines/blender/qingxiao_plant.py). QX_RAW=1 skips it, to compare against.
        clip.plant_report = None if os.environ.get("QX_RAW") else plant_feet(self, raw_frames, clip, spec)

        # Floor safety check for Celestial Jian blade_tip on grounded clips (smoothly filtered)
        self._keep_blade_above_floor(raw_frames, flight, spec)

        # Re-lock exact frame 0 == frame n-1 on loops after all cleanup passes
        if loop:
            raw_frames[-1]["hips_pos"] = raw_frames[0]["hips_pos"].copy()
            raw_frames[-1]["root_pos"] = raw_frames[0]["root_pos"].copy()
            for bn in self.humanoid_bones:
                raw_frames[-1]["quats"][bn] = raw_frames[0]["quats"][bn].copy()

        # Detect grounded foot-lock windows directly from final posed FK
        clip.detected_foot_locks = self._detect_foot_locks(raw_frames, clip)

        # Bake cleanly into a Blender 60 FPS Action with strict intra-clip dot(q_prev, q_curr) >= 0
        self._bake_action(clip, raw_frames)
        return clip, raw_frames

    def _bake_action(self, clip: MocapClip, frames: list):
        """Write 60 FPS keyframes for Root + 65 humanoid bones (leaving 41 secondary SpringBones untouched)."""
        arm = self.arm
        act = bpy.data.actions.new(clip.name)
        act.use_fake_user = True
        arm.animation_data.action = act

        # Reset all pose bones to clean identity first (guarantees 41 secondary chains & sockets sit at rest)
        for pb in arm.pose.bones:
            pb.matrix_basis = Matrix.Identity(4)

        prev_q = {}
        samples = []
        max_wrist_tw = 0.0
        min_sole_all = 99.0

        for f, fr in enumerate(frames):
            root_pos = fr["root_pos"]
            hips_pos = fr["hips_pos"]
            quats = fr["quats"]

            # Root translation (identity rotation)
            pb_root = arm.pose.bones["Root"]
            root_loc = self.rest_arm["Root"].to_3x3().transposed() @ root_pos
            pb_root.location = root_loc
            pb_root.rotation_quaternion = Quaternion((1.0, 0.0, 0.0, 0.0))
            pb_root.keyframe_insert("location", frame=f, group="Root")
            pb_root.keyframe_insert("rotation_quaternion", frame=f, group="Root")

            # Hips translation + rotation
            pb_hips = arm.pose.bones["Hips"]
            hips_loc = self.rest_arm["Hips"].to_3x3().transposed() @ (
                hips_pos - root_pos - self.rest_arm["Hips"].translation
            )
            qh = quats["Hips"].normalized()
            if "Hips" in prev_q and prev_q["Hips"].dot(qh) < 0.0:
                qh.negate()
            prev_q["Hips"] = qh.copy()
            pb_hips.location = hips_loc
            pb_hips.rotation_quaternion = qh
            pb_hips.keyframe_insert("location", frame=f, group="Hips")
            pb_hips.keyframe_insert("rotation_quaternion", frame=f, group="Hips")

            # Remaining 64 humanoid bones (rotations only — never touch secondary SpringBones!)
            for bn in self.humanoid_bones:
                if bn == "Hips":
                    continue
                q = quats[bn].normalized()
                if bn in prev_q and prev_q[bn].dot(q) < 0.0:
                    q.negate()
                prev_q[bn] = q.copy()
                pb = arm.pose.bones[bn]
                pb.rotation_quaternion = q
                pb.keyframe_insert("rotation_quaternion", frame=f, group=bn)

            # Evaluate FK for event metadata analyzer (character space via MC3 = diag(-1,-1,1))
            W = self.eval_fk(root_pos, hips_pos, quats)
            min_sole, _, _ = self.measure_soles(W)
            if min_sole < min_sole_all:
                min_sole_all = min_sole

            # Track max RightHand twist angle for QA reporting
            rh_q = quats["RightHand"]
            proj = Vector((rh_q.x, rh_q.y, rh_q.z)).dot(self.u_fore_in_hand["Right"])
            tw_deg = abs(math.degrees(_wrap_angle(2.0 * math.atan2(proj, rh_q.w))))
            if tw_deg > max_wrist_tw:
                max_wrist_tw = tw_deg

            samples.append(
                dict(
                    root=MC3 @ W["Root"].translation,
                    hips=MC3 @ W["Hips"].translation,
                    hilt=MC3 @ W["blade_hilt"].translation,
                    tip=MC3 @ W["blade_tip"].translation,
                    feet=(MC3 @ W["LeftFoot"].translation, MC3 @ W["RightFoot"].translation),
                    toes=(MC3 @ W["LeftToeBase"].translation, MC3 @ W["RightToeBase"].translation),
                )
            )

        tr = arm.animation_data.nla_tracks.new()
        tr.name = clip.name
        tr.strips.new(clip.name, 0, act)
        tr.mute = True
        arm.animation_data.action = None

        clip.samples = samples
        clip.action = act
        clip.report = dict(
            sole_min_mm=round(min_sole_all * 1000.0, 1),
            wrist_tw=round(max_wrist_tw, 1),
        )

    # ----------------------------------------------------------------------- Build All 47 Clips
    def build_all_47_clips(self):
        """Construct all 47 polished 60 FPS Qingxiao clips strictly from 14 Tripo retargeted motions."""
        self.load_all_tripo_sources()

        # Exact 47-clip specification mapped onto the 14 Tripo Studio MCP retargeted motion files
        SPECS = [
            # ---------------- 1. Locomotion & Stance (8)
            dict(
                name="Idle_Graceful",
                src="preset_idle",
                t0=0.00,
                t1=4.20,
                dur=4.20,
                loop=True,
                stance="Sheathed",
                flight="ground",
                yaw_mode="start",
                retime=False,
            ),
            dict(
                name="Run_Loop",
                src="preset_run",
                t0=0.00,
                t1=0.60,
                dur=0.60,
                loop=True,
                stance="Drawn",
                flight="ground",
                yaw_mode="travel",
                measure_speed=True,
                retime=False,
                events=[("step", 0.0, dict(foot="l")), ("step", 0.30, dict(foot="r"))],
            ),
            dict(
                name="Sprint_Loop",
                src="preset_sprint",
                t0=1.00,
                t1=1.66,
                dur=0.48,
                loop=True,
                stance="Drawn",
                flight="ground",
                yaw_mode="travel",
                measure_speed=True,
                retime=False,
                events=[("step", 0.0, dict(foot="l")), ("step", 0.24, dict(foot="r"))],
            ),
            dict(
                name="Run_Start",
                src="locomotion_dodge",
                t0=0.00,
                t1=0.45,
                dur=0.32,
                stance="Drawn",
                flight="ground",
                yaw_mode="travel",
                target_travel=0.66,
                retime=False,
                events=[("step", 0.18, dict(foot="r"))],
                meta=dict(cancel=0.0),
            ),
            dict(
                name="Run_Stop",
                src="locomotion_dodge",
                t0=3.30,
                t1=4.00,
                dur=0.40,
                stance="Sheathed",
                flight="ground",
                yaw_mode="travel",
                target_travel=0.58,
                retime=False,
                events=[("step", 0.20, dict(foot="l")), ("skid", 0.21)],
                meta=dict(cancel=0.0),
            ),
            dict(
                name="Turn_Pivot_180",
                src="locomotion_dodge",
                t0=4.00,
                t1=4.80,
                dur=0.34,
                stance="Drawn",
                flight="ground",
                yaw_mode="strip_turn",
                target_travel=0.30,
                force_monotonic_travel=True,
                retime=False,
                events=[("skid", 0.05), ("step", 0.24, dict(foot="r"))],
                meta=dict(cancel=0.0),
            ),
            dict(
                name="Dodge_Ground",
                src="preset_dodge",
                t0=0.55,
                t1=1.12,
                dur=0.36,
                stance="Drawn",
                flight="ground",
                yaw_mode="travel",
                target_travel=2.55,
                retime=False,
                events=[("wake", 0.03), ("land", 0.25)],
                meta=dict(cancel=0.23),
            ),
            dict(
                name="Dodge_Counter",
                src="locomotion_dodge",
                t0=6.35,
                t1=7.60,
                dur=0.58,
                stance="Drawn",
                flight="ground",
                yaw_mode="start",
                target_travel=1.55,
                src_peaks=[0.22, 0.42, 0.62, 0.80],
                events=[
                    ("wake", 0.04),
                    ("guqin", 0.09, dict(pitch=1.5)),
                    ("hit", 0.110, dict(hitstopMs=48)),
                    ("hit", 0.195, dict(hitstopMs=48)),
                    ("hit", 0.285, dict(hitstopMs=50)),
                    ("volley", 0.30, dict(count=4, spread=1.7)),
                    ("hit", 0.375, dict(hitstopMs=62, heavy=True)),
                ],
                meta=dict(cancel=0.42),
            ),
            # ---------------- 2. Basic Attack — Sword Strings to Steel (8)
            dict(
                name="Stringblade_1",
                src="stringblade_ground",
                t0=0.20,
                t1=1.55,
                dur=0.46,
                stance="Sheathed",
                flight="ground",
                yaw_mode="start",
                target_travel=0.52,
                src_peaks=[0.57],
                events=[
                    ("guqin", 0.10, dict(pitch=1.0)),
                    ("hit", 0.185, dict(hitstopMs=52)),
                    ("step", 0.21, dict(foot="l")),
                ],
                meta=dict(cancel=0.30),
            ),
            dict(
                name="Stringblade_2",
                src="stringblade_ground",
                t0=2.20,
                t1=3.55,
                dur=0.50,
                stance="Drawn",
                flight="ground",
                yaw_mode="start",
                target_travel=0.56,
                src_peaks=[0.43],
                events=[
                    ("guqin", 0.12, dict(pitch=1.125)),
                    ("hit", 0.220, dict(hitstopMs=54)),
                    ("step", 0.24, dict(foot="l")),
                ],
                meta=dict(cancel=0.28),
            ),
            dict(
                name="Stringblade_3",
                src="stringblade_ground",
                t0=4.10,
                t1=5.75,
                dur=0.58,
                stance="Drawn",
                flight="ground",
                yaw_mode="travel",
                target_travel=0.76,
                src_peaks=[0.30, 0.72],
                events=[
                    ("guqin", 0.12, dict(pitch=1.5)),
                    ("hit", 0.185, dict(hitstopMs=50)),
                    ("volley", 0.26, dict(count=2, spread=1.5)),
                    ("hit", 0.340, dict(hitstopMs=56)),
                    ("step", 0.36, dict(foot="l")),
                ],
                meta=dict(cancel=0.38),
            ),
            dict(
                name="Stringblade_4",
                src="stringblade_ground",
                t0=6.05,
                t1=7.35,
                dur=0.66,
                stance="Sheathed",
                flight="ground",
                yaw_mode="start",
                target_travel=0.64,
                src_peaks=[0.46],
                events=[
                    ("guqin", 0.16, dict(pitch=1.6875)),
                    ("hit", 0.305, dict(hitstopMs=66, heavy=True)),
                    ("volley", 0.31, dict(count=2, spread=1.55)),
                    ("sheathe", 0.44),
                ],
                meta=dict(cancel=0.42),
            ),
            dict(
                name="MidAir_1",
                src="sword_flight_aerial",
                t0=5.00,
                t1=6.15,
                upper_src="stringblade_ground",
                upper_t0=0.35,
                upper_t1=1.40,
                upper_blend=0.88,
                dur=0.44,
                stance="Drawn",
                flight="maintain",
                yaw_mode="start",
                target_travel=0.42,
                src_peaks=[0.52],
                events=[
                    ("guqin", 0.10, dict(pitch=1.5)),
                    ("hit", 0.175, dict(hitstopMs=50)),
                    ("volley", 0.18, dict(count=2, spread=1.7)),
                ],
                meta=dict(cancel=0.25),
            ),
            dict(
                name="MidAir_2",
                src="sword_flight_aerial",
                t0=5.85,
                t1=7.00,
                upper_src="stringblade_ground",
                upper_t0=2.25,
                upper_t1=3.45,
                upper_blend=0.88,
                dur=0.46,
                stance="Drawn",
                flight="maintain",
                yaw_mode="start",
                target_travel=0.44,
                src_peaks=[0.48],
                events=[
                    ("guqin", 0.11, dict(pitch=1.6875)),
                    ("hit", 0.195, dict(hitstopMs=52)),
                    ("volley", 0.20, dict(count=2, spread=1.7)),
                ],
                meta=dict(cancel=0.26),
            ),
            dict(
                name="MidAir_3",
                src="sword_flight_aerial",
                t0=7.40,
                t1=8.85,
                upper_src="skills_forte",
                upper_t0=7.25,
                upper_t1=8.45,
                upper_blend=0.85,
                dur=0.56,
                stance="Drawn",
                flight="exit",
                yaw_mode="start",
                target_travel=0.58,
                land_t=0.295,
                src_peaks=[0.52],
                events=[
                    ("guqin", 0.14, dict(pitch=1.125)),
                    ("hit", 0.295, dict(hitstopMs=72, heavy=True)),
                    ("land", 0.295),
                    ("rune", 0.30, dict(radius=4.6, life=1.35)),
                ],
                meta=dict(cancel=0.42),
            ),
            dict(
                name="Plunge",
                src="sword_flight_aerial",
                t0=7.55,
                t1=8.95,
                upper_src="skills_forte",
                upper_t0=7.30,
                upper_t1=8.50,
                upper_blend=0.85,
                dur=0.58,
                stance="Drawn",
                flight="exit",
                yaw_mode="start",
                target_travel=0.42,
                land_t=0.310,
                src_peaks=[0.54],
                events=[
                    ("guqin", 0.14, dict(pitch=1.0)),
                    ("hit", 0.310, dict(hitstopMs=78, heavy=True)),
                    ("land", 0.310),
                    ("rune", 0.315, dict(radius=4.8, life=1.40)),
                ],
                meta=dict(cancel=0.44),
            ),
            # ---------------- 3. Resonance Skill — Severing Note (2)
            dict(
                name="Severing_Note_Judgement",
                src="skills_forte",
                t0=0.30,
                t1=1.75,
                dur=0.66,
                stance="Sheathed",
                flight="ground",
                yaw_mode="start",
                target_travel=1.75,
                src_peaks=[0.55],
                events=[
                    ("guqin", 0.09, dict(pitch=1.0)),
                    ("wake", 0.13),
                    ("rune", 0.16, dict(radius=5.2, life=1.65)),
                    ("hit", 0.225, dict(hitstopMs=74, heavy=True)),
                    ("volley", 0.23, dict(count=4, spread=1.8)),
                    ("sheathe", 0.46),
                ],
                meta=dict(cancel=0.42),
            ),
            dict(
                name="Severing_Note_Ascendant",
                src="skills_forte",
                t0=3.95,
                t1=5.10,
                dur=0.54,
                stance="Drawn",
                flight="enter",
                yaw_mode="start",
                target_travel=0.85,
                src_peaks=[0.38, 0.65],
                events=[
                    ("launch", 0.12),
                    ("rune", 0.13, dict(radius=4.8, life=1.55)),
                    ("hit", 0.165, dict(hitstopMs=58)),
                    ("volley", 0.20, dict(count=4, spread=1.9)),
                    ("hit", 0.285, dict(hitstopMs=64, heavy=True)),
                ],
                meta=dict(cancel=0.34),
            ),
            # ---------------- 4. Forte & Ephemeral Transcendence (7)
            dict(
                name="Heavy_Stringblade",
                stages=[
                    dict(u0=0.0, u1=0.32, src="skills_forte", t0=4.00, t1=5.05),
                    dict(
                        u0=0.32,
                        u1=1.0,
                        src="sword_flight_aerial",
                        t0=0.20,
                        t1=2.20,
                        upper_src="ephemeral_liberation",
                        upper_t0=0.05,
                        upper_t1=1.55,
                        upper_blend=0.90,
                    ),
                ],
                dur=0.96,
                stance="Transcendence",
                flight="enter",
                yaw_mode="start",
                target_travel=0.95,
                src_peaks=[0.24, 0.39, 0.54, 0.69, 0.84],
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
                    ("hit", 0.740, dict(hitstopMs=66, heavy=True)),
                ],
                meta=dict(cancel=0.76),
            ),
            dict(
                name="Ephemeral_1",
                src="ephemeral_liberation",
                t0=0.00,
                t1=0.55,
                dur=0.38,
                stance="Transcendence",
                flight="maintain",
                yaw_mode="start",
                target_travel=0.48,
                src_peaks=[0.46],
                events=[
                    ("guqin", 0.072, dict(pitch=1.5)),
                    ("hit", 0.145, dict(hitstopMs=52)),
                    ("volley", 0.155, dict(count=3, spread=2.0)),
                ],
                meta=dict(cancel=0.22),
            ),
            dict(
                name="Ephemeral_2",
                src="ephemeral_liberation",
                t0=0.46,
                t1=1.00,
                dur=0.38,
                stance="Transcendence",
                flight="maintain",
                yaw_mode="start",
                target_travel=0.48,
                src_peaks=[0.48],
                events=[
                    ("guqin", 0.077, dict(pitch=1.5)),
                    ("hit", 0.155, dict(hitstopMs=52)),
                    ("volley", 0.165, dict(count=3, spread=2.0)),
                ],
                meta=dict(cancel=0.22),
            ),
            dict(
                name="Ephemeral_3",
                src="ephemeral_liberation",
                t0=0.88,
                t1=1.42,
                dur=0.40,
                stance="Transcendence",
                flight="maintain",
                yaw_mode="start",
                target_travel=0.56,
                src_peaks=[0.48],
                events=[
                    ("guqin", 0.085, dict(pitch=1.5)),
                    ("hit", 0.170, dict(hitstopMs=54)),
                    ("volley", 0.180, dict(count=3, spread=2.0)),
                ],
                meta=dict(cancel=0.23),
            ),
            dict(
                name="Ephemeral_4",
                src="ephemeral_liberation",
                t0=1.22,
                t1=1.85,
                dur=0.44,
                stance="Transcendence",
                flight="maintain",
                yaw_mode="start",
                target_travel=0.58,
                src_peaks=[0.50],
                events=[
                    ("guqin", 0.098, dict(pitch=1.5)),
                    ("hit", 0.195, dict(hitstopMs=66, heavy=True)),
                    ("volley", 0.205, dict(count=3, spread=2.0)),
                ],
                meta=dict(cancel=0.255),
            ),
            dict(
                name="Ephemeral_Dodge_Counter",
                src="ephemeral_liberation",
                t0=0.05,
                t1=1.55,
                dur=0.52,
                stance="Transcendence",
                flight="maintain",
                yaw_mode="start",
                target_travel=1.35,
                src_peaks=[0.20, 0.38, 0.56, 0.74],
                events=[
                    ("wake", 0.04),
                    ("guqin", 0.08, dict(pitch=1.875)),
                    ("hit", 0.105, dict(hitstopMs=46)),
                    ("hit", 0.180, dict(hitstopMs=46)),
                    ("hit", 0.255, dict(hitstopMs=48)),
                    ("volley", 0.26, dict(count=4, spread=2.1)),
                    ("hit", 0.335, dict(hitstopMs=60, heavy=True)),
                ],
                meta=dict(cancel=0.37),
            ),
            dict(
                name="Heavens_Reckoning",
                src="skills_forte",
                t0=7.20,
                t1=8.55,
                dur=0.82,
                stance="Transcendence",
                flight="maintain",
                yaw_mode="start",
                target_travel=0.72,
                src_peaks=[0.56],
                events=[
                    ("rune", 0.12, dict(radius=8.6, life=2.1)),
                    ("rain", 0.16, dict(count=11)),
                    ("guqin", 0.24, dict(pitch=1.5, chord=True)),
                    ("hit", 0.455, dict(hitstopMs=88, heavy=True)),
                    ("ripple", 0.46, dict(life=1.95)),
                    ("impact", 0.46, dict(kind=4)),
                ],
                meta=dict(cancel=0.62),
            ),
            # ---------------- 5. Aerial Flight (2)
            dict(
                name="Sword_Flight_Loop",
                src="sword_flight_aerial",
                t0=0.00,
                t1=2.85,
                dur=1.80,
                loop=True,
                stance="Drawn",
                flight="active",
                yaw_mode="start",
                retime=False,
            ),
            dict(
                name="Sword_Glide_Loop",
                src="sword_flight_aerial",
                t0=3.35,
                t1=4.75,
                dur=0.64,
                loop=True,
                stance="Drawn",
                flight="glide",
                yaw_mode="start",
                retime=False,
                events=[("wake", 0.0)],
            ),
            # ---------------- 6. Intro & Resonance Liberation (2)
            dict(
                name="Intro_Tonality_Shift",
                src="ephemeral_liberation",
                t0=3.15,
                t1=4.60,
                dur=0.48,
                stance="Drawn",
                flight="enter",
                yaw_mode="start",
                target_travel=0.75,
                src_peaks=[0.42],
                events=[
                    ("launch", 0.02),
                    ("guqin", 0.06, dict(pitch=1.0, chord=True)),
                    ("rune", 0.08, dict(radius=6.4, life=1.85)),
                    ("hit", 0.165, dict(hitstopMs=68, heavy=True)),
                    ("volley", 0.17, dict(count=5, spread=2.1)),
                ],
                meta=dict(cancel=0.32),
            ),
            dict(
                name="Billows_Beneath_Heaven",
                stages=[
                    # Act A (0.00 - 0.85s): serene guqin string plucking in front of chest
                    dict(u0=0.00, u1=0.34, src="ephemeral_liberation", t0=4.95, t1=5.62),
                    # Act B (0.85 - 1.76s): 10 rapid alternating converging sword-string slashes
                    dict(u0=0.34, u1=0.70, src="ephemeral_liberation", t0=0.05, t1=1.60),
                    # Act C (1.76 - 2.50s): monumental horizontal sky-cleaving sweep + calm aftermath
                    dict(u0=0.70, u1=1.00, src="ephemeral_liberation", t0=5.55, t1=6.80),
                ],
                dur=2.50,
                stance="Transcendence",
                flight="ground",
                yaw_mode="start",
                target_travel=0.62,
                retime=False,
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
                meta=dict(cancel=2.18),
            ),
            # ---------------- 7. Extended Sword Flight (5) — Batch 6 (flight_transitions.glb)
            dict(
                name="Sword_Flight_Takeoff",
                src="flight_transitions",
                t0=0.45,
                t1=1.60,
                dur=0.44,
                stance="Drawn",
                flight="enter",
                yaw_mode="start",
                target_travel=0.45,
                force_monotonic_travel=True,
                retime=False,
                events=[
                    ("launch", 0.08),
                    ("wake", 0.10),
                    ("guqin", 0.12, dict(pitch=1.5)),
                ],
                meta=dict(cancel=0.28),
            ),
            dict(
                name="Sword_Flight_Land",
                src="flight_transitions",
                t0=2.45,
                t1=3.70,
                dur=0.46,
                stance="Sheathed",
                flight="exit",
                yaw_mode="start",
                target_travel=0.35,
                force_monotonic_travel=True,
                land_t=0.22,
                retime=False,
                events=[
                    ("land", 0.22),
                    ("step", 0.24, dict(foot="r")),
                    ("sheathe", 0.34),
                ],
                meta=dict(cancel=0.34),
            ),
            dict(
                name="Sword_Glide_Start",
                src="flight_transitions",
                t0=4.25,
                t1=5.45,
                dur=0.22,
                stance="Drawn",
                flight="glide",
                yaw_mode="start",
                target_travel=1.10,
                force_monotonic_travel=True,
                retime=False,
                events=[("wake", 0.04)],
                meta=dict(cancel=0.18),
            ),
            dict(
                name="Sword_Glide_Stop",
                src="flight_transitions",
                t0=5.75,
                t1=6.65,
                dur=0.30,
                stance="Drawn",
                flight="active",
                yaw_mode="start",
                target_travel=0.55,
                force_monotonic_travel=True,
                retime=False,
                events=[("skid", 0.08)],
                meta=dict(cancel=0.14),
            ),
            dict(
                name="Sword_Dodge",
                src="flight_transitions",
                t0=7.15,
                t1=8.25,
                dur=0.44,
                stance="Drawn",
                flight="enter",
                yaw_mode="start",
                target_travel=2.35,
                force_monotonic_travel=True,
                retime=False,
                events=[
                    ("wake", 0.04),
                    ("guqin", 0.10, dict(pitch=1.6875)),
                    ("launch", 0.12),
                ],
                meta=dict(cancel=0.26),
            ),
            # ---------------- 8. Combat Reactions, Outro & Victory (5) — Batch 7 (combat_reactions.glb)
            dict(
                name="Hit_React",
                src="combat_reactions",
                t0=0.35,
                t1=1.55,
                dur=0.44,
                stance="Drawn",
                flight="ground",
                yaw_mode="start",
                target_travel=-0.55,
                retime=False,
                events=[
                    ("step", 0.16, dict(foot="l")),
                    ("step", 0.28, dict(foot="r")),
                ],
                meta=dict(cancel=0.30),
            ),
            dict(
                name="Air_Hit_React",
                src="combat_reactions",
                t0=2.10,
                t1=3.65,
                dur=0.46,
                stance="Drawn",
                flight="maintain",
                yaw_mode="start",
                target_travel=-0.42,
                retime=False,
                events=[("wake", 0.08)],
                meta=dict(cancel=0.30),
            ),
            dict(
                name="Parry_Deflect",
                src="combat_reactions",
                t0=4.15,
                t1=5.35,
                dur=0.42,
                stance="Drawn",
                flight="ground",
                yaw_mode="start",
                target_travel=0.28,
                force_monotonic_travel=True,
                retime=False,
                events=[
                    ("guqin", 0.05, dict(pitch=1.5, chord=True)),
                    ("smear", 0.06),
                ],
                meta=dict(cancel=0.24),
            ),
            dict(
                name="Outro_Depart",
                src="combat_reactions",
                t0=6.65,
                t1=7.55,
                dur=0.44,
                stance="Sheathed",
                flight="ground",
                yaw_mode="start",
                target_travel=-0.35,
                retime=False,
                events=[
                    ("guqin", 0.08, dict(pitch=1.6875)),
                    ("sheathe", 0.24),
                ],
                meta=dict(cancel=0.30),
            ),
            dict(
                name="Victory_Sheathe",
                src="combat_reactions",
                t0=6.55,
                t1=8.65,
                dur=1.60,
                stance="Sheathed",
                flight="ground",
                yaw_mode="start",
                target_travel=0.12,
                force_monotonic_travel=True,
                retime=False,
                events=[
                    ("guqin", 0.22, dict(pitch=1.5, chord=True)),
                    ("sheathe", 1.10),
                ],
                meta=dict(cancel=1.25),
            ),
            # ---------------- 9. Walk, Drawn Stance, Jump & 4-Way Dodges (8) — preset_walk + Batches 8 & 9
            dict(
                name="Walk",
                src="preset_walk",
                t0=0.05,
                t1=1.18,
                dur=1.05,
                loop=True,
                stance="Sheathed",
                flight="ground",
                yaw_mode="travel",
                measure_speed=True,
                retime=False,
                events=[("step", 0.0, dict(foot="l")), ("step", 0.525, dict(foot="r"))],
            ),
            dict(
                name="Idle_Drawn",
                stages=[
                    dict(u0=0.0, u1=0.5, src="jump_and_stances", t0=1.80, t1=2.92),
                    dict(u0=0.5, u1=1.0, src="jump_and_stances", t0=2.92, t1=1.80),
                ],
                dur=2.80,
                loop=True,
                stance="Drawn",
                flight="ground",
                yaw_mode="start",
                retime=False,
            ),
            dict(
                name="Jump",
                src="jump_and_stances",
                t0=3.45,
                t1=4.05,
                dur=0.44,
                stance="Drawn",
                flight="ground",
                yaw_mode="start",
                allow_air_sole=True,
                target_travel=0.35,
                force_monotonic_travel=True,
                retime=False,
                events=[("wake", 0.04)],
                meta=dict(cancel=0.14),
            ),
            dict(
                name="Fall_Loop",
                stages=[
                    dict(u0=0.0, u1=0.5, src="jump_and_stances", t0=3.82, t1=4.08),
                    dict(u0=0.5, u1=1.0, src="jump_and_stances", t0=4.08, t1=3.82),
                ],
                dur=0.72,
                loop=True,
                stance="Drawn",
                flight="ground",
                yaw_mode="start",
                air_hang=True,
                retime=False,
            ),
            dict(
                name="Land_Soft",
                src="jump_and_stances",
                t0=4.15,
                t1=5.15,
                dur=0.34,
                stance="Drawn",
                flight="ground",
                yaw_mode="start",
                rebound_land=True,
                land_t=0.06,
                target_travel=0.22,
                force_monotonic_travel=True,
                retime=False,
                events=[
                    ("land", 0.05),
                    ("step", 0.10, dict(foot="r")),
                ],
                meta=dict(cancel=0.22),
            ),
            dict(
                name="Dodge_Back",
                src="directional_dodges",
                t0=0.00,
                t1=1.40,
                dur=0.36,
                stance="Drawn",
                flight="ground",
                yaw_mode="start",
                target_travel=-2.25,
                retime=False,
                events=[("wake", 0.03), ("land", 0.24)],
                meta=dict(cancel=0.23),
            ),
            dict(
                name="Dodge_Left",
                src="directional_dodges",
                t0=2.00,
                t1=3.40,
                dur=0.36,
                stance="Drawn",
                flight="ground",
                yaw_mode="start",
                target_travel=0.0,
                target_side=2.25,
                retime=False,
                events=[("wake", 0.03), ("land", 0.24)],
                meta=dict(cancel=0.23),
            ),
            dict(
                name="Dodge_Right",
                src="directional_dodges",
                t0=4.00,
                t1=5.40,
                dur=0.36,
                stance="Drawn",
                flight="ground",
                yaw_mode="start",
                target_travel=0.0,
                target_side=-2.25,
                retime=False,
                events=[("wake", 0.03), ("land", 0.24)],
                meta=dict(cancel=0.23),
            ),
        ]

        # Build Run_Loop and Stringblade_3 first (or measure their hip heights) so landing clips
        # rebound cleanly to match Run_Loop / Stringblade_3 hip height within < 3 cm!
        by_name = {}
        frames_by_name = {}
        order_first = ["Run_Loop", "Stringblade_3"]
        ordered_specs = [s for s in SPECS if s["name"] in order_first] + [
            s for s in SPECS if s["name"] not in order_first
        ]

        target_rebound_hz = None
        for sp in ordered_specs:
            if sp["name"] in ("MidAir_3", "Plunge", "Sword_Flight_Land", "Land_Soft") and target_rebound_hz is None:
                run_hz = sum(fr["hips_pos"].z for fr in frames_by_name["Run_Loop"]) / len(frames_by_name["Run_Loop"])
                s3_hz = frames_by_name["Stringblade_3"][0]["hips_pos"].z
                target_rebound_hz = 0.5 * (run_hz + s3_hz)
                print(
                    f"REBOUND_TARGET: Run_Loop_avg_hz={run_hz:.4f}m Stringblade_3_start_hz={s3_hz:.4f}m "
                    f"-> target_rebound_hz={target_rebound_hz:.4f}m"
                )
            c, frs = self.build_clip(sp, target_rebound_hz=target_rebound_hz)
            by_name[c.name] = c
            frames_by_name[c.name] = frs

        # Verify landing clips rebound height matches Run_Loop & Stringblade_3 within < 3 cm
        run_hz = sum(fr["hips_pos"].z for fr in frames_by_name["Run_Loop"]) / len(frames_by_name["Run_Loop"])
        s3_hz = frames_by_name["Stringblade_3"][0]["hips_pos"].z
        for nm in ("MidAir_3", "Plunge", "Sword_Flight_Land", "Land_Soft"):
            c = by_name[nm]
            cf = round(c.meta["cancel"] * FPS)
            hz_c = frames_by_name[nm][cf]["hips_pos"].z
            d_run = abs(hz_c - run_hz)
            d_s3 = abs(hz_c - s3_hz)
            print(f"REBOUND_QA {nm:<18s} cancel_f={cf} hz={hz_c:.4f}m d_run={d_run*100:.1f}cm d_s3={d_s3*100:.1f}cm")

        # Verify Stringblade_1 (at cancel) -> Stringblade_2 (at f=0) RightHand transition twist & delta
        s1_cf = round(by_name["Stringblade_1"].meta["cancel"] * FPS)
        q1 = frames_by_name["Stringblade_1"][s1_cf]["quats"]["RightHand"]
        q2 = frames_by_name["Stringblade_2"][0]["quats"]["RightHand"]
        d12 = math.degrees(2.0 * math.acos(max(-1.0, min(1.0, abs(q1.dot(q2))))))
        print(f"TRANSITION_QA Stringblade_1(f{s1_cf})->Stringblade_2(f0) RightHand_delta={d12:.1f}deg")

        # Return clips in exact canonical order of SPECS
        clips = [by_name[s["name"]] for s in SPECS]
        events_payload = {}
        for c in clips:
            ev = analyze_qingxiao_clip(c)
            # Replace procedural Q_PLANTS footLocks with baked FK-detected grounded footLocks
            ev["footLocks"] = c.detected_foot_locks
            events_payload[c.name] = ev
        return clips, events_payload
