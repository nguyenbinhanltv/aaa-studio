"""Create one editable, zero-weight corrective in a new Blender file, on a copy of the active asset.

blender --background input.blend --python-exit-code 1 --python corrective-key.py -- \
    --mesh Body --joint LeftForeArm --name Elbow_L --out study.blend
No render, export or modification of the source file. The artist controls the key and the driver separately.
"""
import argparse
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector


def arguments():
    parser = argparse.ArgumentParser()
    for arg in ("mesh", "joint", "name", "out"):
        parser.add_argument("--" + arg, required=True)
    parser.add_argument("--radius", type=float, default=0.32, help="in units of the shorter adjacent bone")
    parser.add_argument("--gain", type=float, default=0.12, help="fraction of the local radius")
    return parser.parse_args(sys.argv[sys.argv.index("--") + 1:])


def candidate(args):
    target = Path(args.out).expanduser().resolve()
    if not bpy.app.background or not bpy.data.filepath:
        raise ValueError("Run in Blender background mode on an existing file")
    if target.suffix.lower() != ".blend" or target.exists() or not target.parent.is_dir():
        raise ValueError("Choose a new .blend path in an existing directory")
    if not (0.05 <= args.radius <= 0.8 and 0 < args.gain <= 0.4):
        raise ValueError("Check --radius and --gain")
    obj = bpy.context.scene.objects.get(args.mesh)
    if obj is None or obj.type != "MESH" or obj.mode != "OBJECT" or obj.library or obj.data.library:
        raise ValueError("Choose a local mesh in object mode")
    rigs = [m.object for m in obj.modifiers if m.type == "ARMATURE" and m.object]
    if len(rigs) != 1 or not rigs[0].data.bones.get(args.joint):
        raise ValueError("One armature and a matching joint are required")
    rig = rigs[0]
    bone = rig.data.bones[args.joint]
    parent = bone.parent
    if not parent or any(not obj.vertex_groups.get(b.name) for b in (parent, bone)):
        raise ValueError("The joint and its parent need skin weights on this mesh")
    keys = obj.data.shape_keys
    if not args.name.strip() or (keys and (not keys.use_relative or keys.key_blocks.get(args.name))):
        raise ValueError("Use relative shape keys and a fresh key name")
    if obj.data.users > 1:
        obj.data = obj.data.copy()
    basis = obj.data.shape_keys.reference_key if obj.data.shape_keys else obj.shape_key_add(name="Basis", from_mix=False)
    to_rig = rig.matrix_world.inverted() @ obj.matrix_world
    from_rig = to_rig.inverted().to_3x3()
    centre = bone.head_local
    radius = args.radius * min(parent.length, bone.length)
    axis = (bone.tail_local - bone.head_local).normalized()
    if radius < 1e-6:
        raise ValueError("Zero-length bone")
    groups = [obj.vertex_groups[b.name].index for b in (parent, bone)]
    # Keep coincident UV seam copies together. Skip the entire cluster if any copy lies outside the joint.
    clusters = {}
    for v in obj.data.vertices:
        point = to_rig @ basis.data[v.index].co
        if (point - centre).length <= radius:
            weights = {g.group: g.weight for g in v.groups}
            x, y = (weights.get(i, 0.0) for i in groups)
            key = tuple(round(f, 6) for f in point)
            share = 4 * x * y if x + y >= 0.65 else 0
            clusters.setdefault(key, []).append((v.index, share))
    key = obj.shape_key_add(name=args.name, from_mix=False)
    key.relative_key = basis
    moved = 0
    for point, group in clusters.items():
        influence = min(weight for _, weight in group)
        offset = Vector(point) - centre
        radial = offset - offset.dot(axis) * axis
        if influence < 0.01 or radial.length < 1e-8:
            continue
        ratio = min(1, offset.length / radius)
        fade = 1 - ratio * ratio * (3 - 2 * ratio)
        shift = from_rig @ (radial * args.gain * influence * fade)
        if shift.length < 1e-8:
            continue
        for idx, _weight in group:
            key.data[idx].co = basis.data[idx].co + shift
            moved += 1
    if moved == 0:
        raise ValueError("No shared vertices near this joint. Review groups and radius")
    key.value = 0.0
    # Report on the file's current pose, including the modifier stack. No unspecified poses are simulated.
    def measure(value):
        key.value = value
        bpy.context.view_layer.update()
        evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
        mesh = evaluated.to_mesh()
        try:
            mesh.calc_loop_triangles()
            points = [evaluated.matrix_world.to_3x3() @ v.co for v in mesh.vertices]
            volume, area = 0.0, 0.0
            for tri in mesh.loop_triangles:
                a, b, c = [points[i] for i in tri.vertices]
                cross = (b - a).cross(c - a)
                area += cross.length * 0.5
                volume += a.dot(cross) / 6
            if not math.isfinite(volume + area):
                raise ValueError("Invalid evaluated geometry")
            return {"signedVolume": volume, "surface": area, "vertices": len(points)}
        finally:
            evaluated.to_mesh_clear()
    try:
        report = {"zero": measure(0), "full": measure(1)}
    finally:
        key.value = 0
        bpy.context.view_layer.update()
    if "FINISHED" not in bpy.ops.wm.save_as_mainfile(filepath=str(target), copy=True, relative_remap=True):
        raise RuntimeError("Blender could not write the candidate")
    print(json.dumps({"version": 1, "basis": basis.name, "mesh": obj.name, "morph": key.name,
                      "joint": bone.name, "changedVertices": moved, "currentPoseBlenderUnits": report}))


if __name__ == "__main__":
    candidate(arguments())
