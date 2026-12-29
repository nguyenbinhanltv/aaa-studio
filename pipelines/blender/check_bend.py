"""Check the disposable, synthetic bend fixtures produced by tests/avatar-corrective.mjs."""
import json
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector


def triples(numbers):
    return [numbers[i:i+3] for i in range(0, len(numbers), 3)]


def check(case):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    root = bpy.context.scene.collection
    armature = bpy.data.armatures.new("Study")
    robot = bpy.data.objects.new("Study", armature)
    root.objects.link(robot)
    bpy.context.view_layer.objects.active = robot
    bpy.ops.object.mode_set(mode="EDIT")
    parent = armature.edit_bones.new("Anchor")
    parent.head, parent.tail = (0, -0.3, 0), (0, 0, 0)
    joint = armature.edit_bones.new(case["bone"])
    joint.head, joint.tail = (0, 0, 0), (0, 0.3, 0)
    joint.parent = parent
    joint.use_connect = True
    bpy.ops.object.mode_set(mode="OBJECT")
    bone = robot.pose.bones[case["bone"]]
    bone.rotation_mode = "XYZ"

    mesh = bpy.data.meshes.new("Sleeve")
    mesh.from_pydata(triples(case["base"]), [], triples(case["indices"]))
    mesh.update()
    part = bpy.data.objects.new("Sleeve", mesh)
    root.objects.link(part)
    part.shape_key_add(name="Basis")
    key = part.shape_key_add(name="Round", from_mix=False)
    for i, offset in enumerate(triples(case["delta"])):
        key.data[i].co += Vector(offset)
    for j, name in enumerate(["Anchor", case["bone"]]):
        group = part.vertex_groups.new(name=name)
        for i in range(len(mesh.vertices)):
            group.add([i], case["weights"][4*i+j], "REPLACE")
    skin = part.modifiers.new("Skin", "ARMATURE")
    skin.object = robot
    skin.use_deform_preserve_volume = False

    worst = 0
    for state in ("rest", "bent", "corrected"):
        bone.rotation_euler.z = 0 if state == "rest" else case["angle"]
        key.value = 1 if state == "corrected" else 0
        bpy.context.view_layer.update()
        obj = part.evaluated_get(bpy.context.evaluated_depsgraph_get())
        points = obj.data.vertices
        expected = triples(case[state])
        if len(expected) != len(points):
            raise ValueError("Changed topology")
        error = 1000 * max((v.co - Vector(p)).length for v, p in zip(points, expected))
        if not math.isfinite(error) or error > 0.01:
            raise ValueError((case["bone"], state, error))
        worst = max(error, worst)
    print("[bend-blender]", case["bone"], "max mm", worst)


if __name__ == "__main__":
    path = Path(sys.argv[sys.argv.index("--") + 1])
    if path.is_symlink() or path.stat().st_size > 2_000_000:
        raise ValueError("Expected a small bend fixture")
    for example in json.loads(path.read_text(encoding="utf-8")):
        check(example)
