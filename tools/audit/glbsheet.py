"""blender -b --python tools/audit/glbsheet.py -- file.glb outdir Clip,Clip [count] : plain renders of a clip's frames, side on."""
import bpy, sys, math, os
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
src, out, names = a[0], a[1], a[2].split(",")
count = int(a[3]) if len(a) > 3 else 8
import json
EV = json.load(open(a[4]))["clips"] if len(a) > 4 and a[4] else {}
VIEW = a[5] if len(a) > 5 else "side"
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.fps = 60
bpy.ops.import_scene.gltf(filepath=src)
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
for t in list(arm.animation_data.nla_tracks): arm.animation_data.nla_tracks.remove(t)
sc.render.engine = "BLENDER_WORKBENCH"
sc.display.shading.light = "STUDIO"; sc.display.shading.color_type = "TEXTURE"
sc.display.shading.show_shadows = True
sc.render.resolution_x, sc.render.resolution_y = 330, 330
sc.render.film_transparent = False
world = bpy.data.worlds.new("w"); sc.world = world; world.color = (0.32, 0.34, 0.38)
bpy.ops.mesh.primitive_plane_add(size=12, location=(0, -0.5, 0))
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = "ORTHO"; cam.data.ortho_scale = 2.9
os.makedirs(out, exist_ok=True)
for nm in names:
    act = bpy.data.actions[nm]
    arm.animation_data.action = act
    if getattr(act, "slots", None): arm.animation_data.action_slot = act.slots[0]
    f0, f1 = (int(round(x)) for x in act.frame_range)
    sc.frame_set(f1); end = arm.matrix_world @ arm.pose.bones["Hips"].head
    # Fixed, so travel reads; centred on the path and wide enough to hold it.
    centre = Vector((end.x / 2, end.y / 2, 0.85))
    cam.data.ortho_scale = 2.9 + 0.8 * Vector((end.x, end.y)).length
    cam.location = centre + (Vector((-6.0, -1.6, 1.4)) if VIEW == "side" else Vector((-2.2, -6.0, 1.6)))
    cam.rotation_euler = (centre - cam.location).to_track_quat("-Z", "Y").to_euler()
    picks = [f0 + round((f1 - f0) * k / (count - 1)) for k in range(count)]
    hb = EV.get(nm, {}).get("hitboxWindow") or []
    if hb:
        # Around the hits: wind-up, just before, on and after each, then the way back.
        n = f1 - f0
        hs = [round(h["start"] * n) for h in hb]
        h0, h1 = hs[0], hs[-1]
        mid = [h + 1 for h in hs[1:-1]][: max(0, count - 8)]
        picks = sorted({0, max(0, h0 - 7), max(0, h0 - 3), h0 - 1, h0 + 1, *mid, h1 + 1 if h1 != h0 else h0 + 4, h1 + 7, (h1 + 7 + n) // 2, n})
        picks = [f0 + min(n, max(0, p)) for p in picks]
    for k, f in enumerate(picks):
        sc.frame_set(f)
        sc.render.filepath = os.path.join(out, f"{nm}_{k:02d}_f{f - f0:03d}.png")
        bpy.ops.render.render(write_still=True)
print("SHEET done")
