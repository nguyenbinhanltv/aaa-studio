"""blender -b --python tools/audit/popcheck.py -- file.glb Clip,Clip : where single-frame turns over 40 degrees are, in world terms too."""
import bpy, sys, math
from mathutils import Vector
src, names = sys.argv[sys.argv.index("--") + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.fps = 60
bpy.ops.import_scene.gltf(filepath=src)
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
for o in [o for o in bpy.data.objects if o.type == "MESH"]: bpy.data.objects.remove(o, do_unlink=True)
for t in list(arm.animation_data.nla_tracks): arm.animation_data.nla_tracks.remove(t)
B = ["RightHand", "RightForeArm", "RightArm", "RightShoulder", "LeftHand", "LeftForeArm", "LeftArm", "Hips", "Spine2", "Head", "LeftUpLeg", "RightUpLeg", "LeftLeg", "RightLeg", "LeftFoot", "RightFoot"]
for nm in names.split(","):
    act = bpy.data.actions[nm]
    arm.animation_data.action = act
    if getattr(act, "slots", None): arm.animation_data.action_slot = act.slots[0]
    f0, f1 = (int(round(x)) for x in act.frame_range)
    prev = None; out = []; toes = []
    for f in range(f0, f1 + 1):
        sc.frame_set(f)
        cur = {b: (arm.pose.bones[b].matrix_basis.to_quaternion(), arm.pose.bones[b].matrix.to_quaternion()) for b in B}
        tip = arm.pose.bones["blade_tip"].head.copy() if "blade_tip" in arm.pose.bones else None
        axis = (arm.pose.bones["blade_tip"].head - arm.pose.bones["blade_hilt"].head).normalized()
        toes.append((arm.pose.bones["LeftToeBase"].head.copy(), arm.pose.bones["RightToeBase"].head.copy(), arm.pose.bones["Hips"].head.copy()))
        if prev:
            for b in B:
                loc = math.degrees(prev[0][b][0].rotation_difference(cur[b][0]).angle); loc = min(loc, 360 - loc)
                wor = math.degrees(prev[0][b][1].rotation_difference(cur[b][1]).angle); wor = min(wor, 360 - wor)
                if loc > 60:
                    out.append(f"f{f - f0} {b} local {loc:.0f} world {wor:.0f} swing {math.degrees(axis.angle(prev[2])):.0f}")
        prev = (cur, tip, axis)
    print("POP", nm, "frames", f1 - f0, "|", " ; ".join(out[:14]))
    step = max(1, (f1 - f0) // 9)
    if "--toes" in sys.argv: print("TOE", nm, " ".join(f"[{i}] L({l.x:+.2f},{l.y:+.2f},{l.z:.2f}) R({r.x:+.2f},{r.y:+.2f},{r.z:.2f}) hips y{h.y:+.2f}" for i, (l, r, h) in list(enumerate(toes))[::step]))
