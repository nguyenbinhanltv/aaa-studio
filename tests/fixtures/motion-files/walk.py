# Writes walk.fbx as Blender does it by itself, for tests/motion-transfer.mjs: a binary file, z up, fewer keys than frames and other
# ones for each angle, a bone at the end of each limb, and the figure left in the middle of a step, so that only the skin says how
# it rests. The figure is boxes. walk.glb is `glbOf` of tests/lib/motion-files.mjs with the library's walk-1 on bones called as
# Mixamo's, without fingers, and with `skin`.
#   blender -b --factory-startup -P walk.py -- walk.glb walk.fbx
import sys

import bpy

source, target = sys.argv[sys.argv.index("--") + 1 :]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 60
bpy.ops.import_scene.gltf(filepath=source)
armature = next(o for o in bpy.data.objects if o.type == "ARMATURE")
points, faces, groups = [], [], {}
for bone in armature.data.bones:
    middle, first = (bone.head_local + bone.tail_local) / 2, len(points)
    points += [(middle.x + x, middle.y + y, middle.z + z) for x in (-0.03, 0.03) for y in (-0.03, 0.03) for z in (-0.03, 0.03)]
    faces += [tuple(first + i for i in face) for face in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))]
    groups[bone.name] = range(first, first + 8)
mesh = bpy.data.meshes.new("Body")
mesh.from_pydata(points, [], faces)
body = bpy.data.objects.new("Body", mesh)
bpy.context.collection.objects.link(body)
for name, ids in groups.items():
    body.vertex_groups.new(name=name).add(list(ids), 1, "REPLACE")
body.parent = armature
body.modifiers.new("Armature", "ARMATURE").object = armature
scene.frame_start, scene.frame_end = (round(x) for x in bpy.data.actions[0].frame_range)
scene.frame_set(8)
bpy.ops.export_scene.fbx(filepath=target, axis_forward="Y", axis_up="Z", bake_anim_use_all_bones=True)
