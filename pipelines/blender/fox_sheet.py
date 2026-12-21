"""Contact sheet of the fox boss clips (Workbench, textured).

blender -b tools/blender/out/boss_fox.blend --python pipelines/blender/fox_sheet.py -- <out.png> [views] [clip:t,...]
views: any of f (front), s (side), b (back); default "fs".
"""
import bpy, sys, os, math
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
out = args[0]
views = args[1] if len(args) > 1 else "fs"
scene = bpy.context.scene
arm = next(o for o in scene.objects if o.type == "ARMATURE")
body = next(o for o in scene.objects if o.type == "MESH")
for tr in arm.animation_data.nla_tracks:
    tr.mute = True
scene.render.engine = "BLENDER_WORKBENCH"
scene.display.shading.light = "STUDIO"
scene.display.shading.color_type = "TEXTURE"
scene.display.shading.show_cavity = False
scene.render.resolution_x = 360
scene.render.resolution_y = 480
scene.render.film_transparent = False
scene.world = scene.world or bpy.data.worlds.new("w")
size = max(body.dimensions)
cam_data = bpy.data.cameras.new("cam")
cam_data.type = "ORTHO"
cam = bpy.data.objects.new("cam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
giant = size > 6
cam_data.ortho_scale = size * (1.05 if giant else 1.45)
mid = Vector((0, 0, body.dimensions.z * 0.5 if not giant else body.dimensions.z * 0.45))
if len(args) > 2:
    items = [(a.split(":")[0], float(a.split(":")[1])) for a in args[2].split(",")]
else:
    items = []
    for a in bpy.data.actions:
        n = a.frame_range[1]
        for f in (0, n * 0.35, 0.89 * 60 if "Fox_" in a.name and n > 60 else n * 0.55, n * 0.8):
            items.append((a.name, f / 60))
tiles = []
tmp = os.path.join(os.path.dirname(out), "_tiles")
os.makedirs(tmp, exist_ok=True)
k = 0
for name, t in items:
    act = bpy.data.actions[name]
    arm.animation_data.action = act
    scene.frame_set(int(round(t * 60)))
    for v in views:
        if v == "f":
            cam.location = mid + Vector((0, -10 * size, 0))
            cam.rotation_euler = (math.pi / 2, 0, 0)
        elif v == "s":
            cam.location = mid + Vector((10 * size, 0, 0))
            cam.rotation_euler = (math.pi / 2, 0, math.pi / 2)
        else:
            cam.location = mid + Vector((0, 10 * size, 0))
            cam.rotation_euler = (math.pi / 2, 0, math.pi)
        p = os.path.join(tmp, "%03d.png" % k)
        scene.render.filepath = p
        bpy.ops.render.render(write_still=True)
        tiles.append((p, "%s %.2fs %s" % (name.replace("Fox_", "").replace("Colossal_", ""), t, v)))
        k += 1
# Stitch with Blender's image API.
cols = 6
rows = (len(tiles) + cols - 1) // cols
Wt, Ht = scene.render.resolution_x, scene.render.resolution_y
sheet = bpy.data.images.new("sheet", Wt * cols, Ht * rows)
px = [0.1] * (Wt * cols * Ht * rows * 4)
for i, (p, label) in enumerate(tiles):
    im = bpy.data.images.load(p)
    src = im.pixels[:]
    cx, cy = i % cols, rows - 1 - i // cols
    for y in range(Ht):
        row = (cy * Ht + y) * Wt * cols + cx * Wt
        px[row * 4:(row + Wt) * 4] = src[y * Wt * 4:(y + 1) * Wt * 4]
    print("tile", i, label)
sheet.pixels = px
sheet.filepath_raw = out
sheet.file_format = "PNG"
sheet.save()
print("wrote", out)
