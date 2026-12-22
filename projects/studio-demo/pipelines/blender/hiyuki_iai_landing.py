"""Refine the landing of the approved v11 Iai action without changing its root or sword.

Run from the project root with Blender 5.3 in background mode on
work/hiyuki-katana/mocap-ue/hiyuki-mocap-v11.blend with -P projects/studio-demo/pipelines/blender/hiyuki_iai_landing.py.
The output is a sibling .blend. Blender key 128 is Studio frame 127.
Export the candidate with work/hiyuki-katana/tools/export-anim.py, arguments
work/hiyuki-katana/export/v12 Mocap_UE_0to4s_v12 ue_katana_iai.
"""

import json
import math

import bpy
from pathlib import Path
from mathutils import Vector

root = Path(bpy.data.filepath).parent
sc = bpy.context.scene
rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
pb = rig.pose.bones
ad = rig.animation_data
assert ad.action.name == "Mocap_UE_0to4s_v11"
ad.action = ad.action.copy()
ad.action.name = "Mocap_UE_0to4s_v12"


def sample():
    result = {}
    for half in range(238, 265):
        sc.frame_set(1 + half // 2, subframe=half % 2 / 2)
        row = {}
        for s in "LR":
            foot = pb["foot." + s]
            bone = foot.bone
            rest = bone.head_local.copy()
            rest.y += 0.04
            rest.z = 0
            heel = foot.matrix @ bone.matrix_local.inverted() @ rest
            toe = pb["toes." + s]
            for name, v in [
                ("heel", heel),
                ("toe", toe.head),
                ("end", toe.tail),
                ("ankle", foot.head),
            ]:
                row[name + s] = list(v)
        for n in ["hips", "katana_grip.R"]:
            row[n] = list(pb[n].head)
        result[half / 2] = row
    return result


def aim(b, direction):
    mat = b.matrix.copy()
    delta = (b.tail - b.head).rotation_difference(direction)
    basis = (delta @ mat.to_quaternion()).to_matrix().to_4x4()
    basis.translation = mat.translation
    b.matrix = basis
    bpy.context.view_layer.update()


before = sample()
sc.frame_set(128)
targets = {s: pb["foot." + s].head.copy() for s in "LR"}
# Advance horizontal placement during the last airborne keys. Preserve foot rotation
# in armature space. The original knee defines the pole of the two-bone solution.
for f, weight in [(125, 0.035), (126, 0.23), (127, 0.93)]:
    sc.frame_set(f)
    for s in "LR":
        thigh, shin, foot = [
            pb[k + "." + s] for k in ["upper_leg", "lower_leg", "foot"]
        ]
        bones = [thigh, shin, foot]
        prev = [b.rotation_quaternion.copy() for b in bones]
        rot = foot.matrix.to_quaternion()
        goal = foot.head.lerp(targets[s], weight)
        goal.z = foot.head.z
        hip = thigh.head.copy()
        axis = (goal - hip).normalized()
        pole = shin.head - hip
        pole = (pole - axis * pole.dot(axis)).normalized()
        d = min((goal - hip).length, thigh.length + shin.length - 0.0001)
        proj = (thigh.length**2 - shin.length**2 + d * d) / (2 * d)
        knee = hip + axis * proj + pole * math.sqrt(max(0, thigh.length**2 - proj**2))
        aim(thigh, knee - hip)
        aim(shin, goal - shin.head)
        m = rot.to_matrix().to_4x4()
        m.translation = foot.head
        foot.matrix = m
        for b, q in zip(bones, prev):
            if b.rotation_quaternion.dot(q) < 0:
                b.rotation_quaternion.negate()
            b.keyframe_insert("rotation_quaternion", frame=f, group=b.name)
        bpy.context.view_layer.update()
after = sample()
for name, data in [("before", before), ("after", after)]:
    print(
        name,
        "slide mm f126->127",
        {
            n: round(1000 * (Vector(data[126][n]) - Vector(data[127][n])).xy.length, 2)
            for n in data[126]
        },
    )
    print(
        name,
        "floor mm",
        [
            (f, round(1000 * min(v[2] for v in data[f].values()), 1))
            for f in data
            if 124 <= f <= 128
        ],
    )
assert (
    max(
        (Vector(after[126][n]) - Vector(after[127][n])).xy.length
        for n in after[126]
        if n.startswith(("heel", "toe", "end"))
    )
    < 0.025
)
assert (
    max(
        (Vector(before[f][n]) - Vector(after[f][n])).length
        for f in after
        for n in ["hips", "katana_grip.R"]
    )
    < 1e-5
)
(root / "v12-landing.json").write_text(
    json.dumps(dict(before=before, after=after), indent=1)
)
sc.frame_set(128)
bpy.ops.wm.save_as_mainfile(filepath=str(root / "hiyuki-mocap-v12.blend"))
