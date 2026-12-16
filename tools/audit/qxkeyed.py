"""Quick look at Qingxiao's hand-keyed clips as qingxiao_keyed.py makes them, without the mocap build.
Writes <out>/qingxiao-anim.glb and <out>/qingxiao-events.json; touches nothing in the project.
    blender -b --python tools/audit/qxkeyed.py -- <out dir> Clip,Clip      (RAW=1: as keyed, no re-posing or retiming)
"""
import sys, os, json, traceback
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.normpath(os.path.join(HERE, "..", "blender")))
a = sys.argv[sys.argv.index("--") + 1:]
out = a[0]
names = a[1].split(",")
import bpy
import qingxiao as Q
import qingxiao_clips as QC
import qingxiao_keyed as QK

os.makedirs(out, exist_ok=True)
rig = Q.QingxiaoRig()
if os.environ.get("RAW"):
    clips = {c.name: c for c in QC.build_qingxiao_clips() if c.name in names}
else:
    clips = QK.prepare({n: QK.KEYED.get(n) for n in names})
payload = {}
for n in names:
    c = clips[n]
    try:
        rig.bake(c)
        payload[n] = QC.analyze_qingxiao_clip(c)
    except Exception:
        print("FAILED", n); traceback.print_exc()
json.dump(dict(fps=60, clips=payload), open(os.path.join(out, "qingxiao-events.json"), "w"))
bpy.ops.object.select_all(action="DESELECT")
for obj in (rig.arm, rig.mesh, rig.sword, rig.scabbard):
    obj.select_set(True)
bpy.context.view_layer.objects.active = rig.arm
bpy.ops.export_scene.gltf(filepath=os.path.join(out, "qingxiao-anim.glb"), use_selection=True, export_format="GLB", export_image_format="JPEG", export_jpeg_quality=80,
    export_animations=True, export_animation_mode="ACTIONS", export_frame_range=False, export_force_sampling=True, export_frame_step=1,
    export_anim_slide_to_zero=True, export_optimize_animation_size=True, export_optimize_animation_keep_anim_armature=False,
    export_all_influences=False, export_def_bones=False, export_skins=True, export_yup=True)
print("KEYED_DONE", len(payload), out)
