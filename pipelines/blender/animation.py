"""Blender background export from a Studio GLB. Run in a fresh process with --factory-startup --disable-autoexec."""
import argparse
import json
import math
from pathlib import Path
import struct
import sys

import bpy


def options():
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--take", type=int, default=0)
    parser.add_argument("--fps", type=int, choices=(24, 30, 60, 90, 120), default=60)
    parser.add_argument("--mesh", action="store_true")
    parser.add_argument("--both", action="store_true")
    parser.add_argument("--probe-uv", action="store_true", help="Add two test UV layers to the in-memory fixture")
    return parser.parse_args(sys.argv[sys.argv.index("--") + 1:])


def source_info(path, index):
    with path.open("rb") as stream:
        magic, version, length, size, kind = struct.unpack("<5I", stream.read(20))
        if magic != 0x46546C67 or version != 2 or kind != 0x4E4F534A or length > (256 << 20) or size > length - 20:
            raise ValueError("Expected a self-contained Studio GLB")
        gltf = json.loads(stream.read(size))
    if any("uri" in item for k in ("buffers", "images") for item in gltf.get(k, [])):
        raise ValueError("External data is not supported")
    takes = gltf.get("animations", [])
    if not 0 <= index < len(takes):
        raise ValueError("Missing take")
    take = takes[index]
    ticks = [gltf["accessors"][sampler["input"]]["max"][0] for sampler in take["samplers"]]
    if not ticks or not 0 < max(ticks) <= 600:
        raise ValueError("Missing or out-of-range animation")
    name = take.get("name", "")
    if len(takes) > 1 and (not name or sum(t.get("name") == name for t in takes) != 1):
        raise ValueError("Give each take a unique name")
    return name, max(ticks), len(takes)


def activate(obj, name, count):
    ad = obj.animation_data
    if not ad:
        return
    for track in ad.nla_tracks:
        track.mute = True
    if count == 1 and ad.action:
        return
    strips = [s for track in ad.nla_tracks if track.name == name for s in track.strips if s.action]
    if not strips:
        if obj == bpy.context.view_layer.objects.active:
            raise ValueError("Blender did not bind the requested take to the armature")
        return
    ad.action = strips[0].action
    if hasattr(strips[0], "action_slot") and strips[0].action_slot:
        ad.action_slot = strips[0].action_slot


def run(args):
    if not bpy.app.background:
        raise RuntimeError("Use Blender in background mode")
    source = args.source.resolve(strict=True)
    target = args.output.resolve()
    target.mkdir(parents=True, exist_ok=True)
    name, duration, count = source_info(source, args.take)
    modes = (False, True) if args.both else (args.mesh,)
    files = [target / ("character.fbx" if mesh else "motion.fbx") for mesh in modes]
    report = target / "exchange.json"
    if any(path.exists() for path in files + [report]):
        raise FileExistsError("Choose an empty output folder")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps, scene.render.fps_base = args.fps, 1.0
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1
    bpy.ops.import_scene.gltf(filepath=str(source), import_pack_images=True)
    arms = [obj for obj in scene.objects if obj.type == "ARMATURE"]
    if len(arms) != 1:
        raise ValueError("A single humanoid armature is required")
    arm = arms[0]
    bpy.context.view_layer.objects.active = arm
    activate(arm, name, count)
    if not arm.animation_data or not arm.animation_data.action:
        raise ValueError("No action on this armature")
    meshes = [o for o in scene.objects if o.type == "MESH" and o.find_armature() == arm]
    for obj in meshes:
        if obj.data.shape_keys:
            activate(obj.data.shape_keys, name, count)
        if args.probe_uv:
            for i in range(2):
                uv = obj.data.uv_layers.new(name="Probe" + str(i))
                for corner in obj.data.loops:
                    p = obj.data.vertices[corner.vertex_index].co
                    uv.data[corner.index].uv = (p.x * 0.3 + 0.5, (p.z + i) * 0.3)
    scene.frame_start, scene.frame_end = 0, math.ceil(duration * args.fps - 0.0001)
    scene.frame_set(0)
    paths = []
    for frame in range(scene.frame_end + 1):
        scene.frame_set(frame)
        sample = {}
        for bone in arm.pose.bones:
            head = arm.matrix_world @ bone.head
            sample[bone.name[0].lower() + bone.name[1:]] = [head.x, head.z, -head.y]
        paths.append(sample)
    # FBX writes the current transforms as the model's rest when no skin carries a bind pose.
    # Reserve a neutral scene frame outside the sampled action. Never insert it in the exported time span.
    from mathutils import Matrix
    scene.frame_set(-1)
    for bone in arm.pose.bones:
        bone.matrix_basis = Matrix.Identity(4)
        for field in ("location", "scale", "rotation_quaternion" if bone.rotation_mode == "QUATERNION" else "rotation_euler"):
            bone.keyframe_insert(data_path=field, frame=-1)
    # Keep the requested time base. At 24 and 30 fps, subframe keys retain the
    # Studio's 60 Hz poses instead of interpolating over fast hand motion.
    step = min(1.0, args.fps / 60)
    for mesh, path in zip(modes, files):
        scene.frame_set(-1)
        bpy.ops.object.select_all(action="DESELECT")
        arm.select_set(True)
        if mesh:
            for obj in meshes:
                obj.select_set(True)
        status = bpy.ops.export_scene.fbx(
            filepath=str(path), use_selection=True, object_types={"ARMATURE", "MESH"} if mesh else {"ARMATURE"},
            axis_forward="-Z", axis_up="Y", apply_unit_scale=True, add_leaf_bones=False, use_mesh_modifiers=False,
            bake_anim=True, bake_anim_use_all_bones=True, bake_anim_use_nla_strips=False, bake_anim_use_all_actions=False,
            bake_anim_force_startend_keying=True, bake_anim_step=step, bake_anim_simplify_factor=0.0,
            path_mode="STRIP", embed_textures=False,
        )
        if "FINISHED" not in status:
            raise RuntimeError("FBX export failed")
    report.write_text(json.dumps(dict(version=1, blender=bpy.app.version_string, fps=args.fps, take=name, key_step=step,
                                      seconds=duration, files=[p.name for p in files],
                                      uv={o.name: len(o.data.uv_layers) for o in meshes}, paths=paths),
                                 allow_nan=False), encoding="utf-8")
    print("Written", report)


if __name__ == "__main__":
    run(options())
