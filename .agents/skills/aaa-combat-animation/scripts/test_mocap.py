"""Standalone check of the video mocap pipeline without a pose model or project assets.

A procedural Mixamo-named rig walks in Blender; sample gives the true joints; a synthetic camera turns them into
noisy landmarks with a dropout, a long occlusion and a left/right swap; clean must recover them; retarget must put
them back on the rig. Usage: python -B test_mocap.py <blender.exe> <new folder>
"""
import json
from pathlib import Path
import subprocess
import sys
import numpy as np

s = Path(__file__).resolve().parent
sys.path.insert(0, str(s))
import video_mocap as vm  # noqa: E402

b, folder = sys.argv[1:]
work = Path(folder).resolve()
work.mkdir(parents=True, exist_ok=False)


def run(*args):
    result = subprocess.run(list(map(str, args)), stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    if result.returncode:
        raise RuntimeError(result.stdout.decode("utf8", "replace")[-2500:])


def config(label, data):
    path = work / (label + ".json")
    path.write_text(json.dumps(data), "utf8")
    return path


def blender(*args):
    run(b, "-b", "--factory-startup", "--disable-autoexec", "--python-exit-code", 11, *args)


rig = work / "walker.blend"
blender("--python-expr", f"""
import bpy, math
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()
arm = bpy.data.armatures.new('Walker'); ob = bpy.data.objects.new('Walker', arm)
bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob
bpy.ops.object.mode_set(mode='EDIT')
def bone(n, h, t, p=None):
    e = arm.edit_bones.new(n); e.head, e.tail = h, t
    if p: e.parent = arm.edit_bones[p]
bone('Hips', (0,0,.95), (0,0,1.05)); bone('Spine', (0,0,1.05), (0,0,1.2), 'Hips')
bone('Spine1', (0,0,1.2), (0,0,1.32), 'Spine'); bone('Spine2', (0,0,1.32), (0,0,1.42), 'Spine1')
bone('Neck', (0,0,1.42), (0,0,1.52), 'Spine2'); bone('Head', (0,0,1.52), (0,0,1.72), 'Neck')
for s, x in (('Left', 1), ('Right', -1)):
    bone(s+'Shoulder', (.03*x,0,1.4), (.17*x,0,1.4), 'Spine2')
    bone(s+'Arm', (.17*x,0,1.4), (.32*x,0,1.18), s+'Shoulder'); bone(s+'ForeArm', (.32*x,0,1.18), (.45*x,-.02,.96), s+'Arm')
    bone(s+'Hand', (.45*x,-.02,.96), (.5*x,-.03,.88), s+'ForeArm')
    bone(s+'HandIndex1', (.49*x,-.05,.89), (.51*x,-.06,.85), s+'Hand'); bone(s+'HandPinky1', (.48*x,.01,.89), (.5*x,.01,.85), s+'Hand')
    bone(s+'UpLeg', (.09*x,0,.93), (.09*x,-.01,.5), 'Hips'); bone(s+'Leg', (.09*x,-.01,.5), (.09*x,.01,.08), s+'UpLeg')
    bone(s+'Foot', (.09*x,.01,.08), (.09*x,-.11,.02), s+'Leg'); bone(s+'ToeBase', (.09*x,-.11,.02), (.09*x,-.17,.02), s+'Foot')
bpy.ops.object.mode_set(mode='POSE')
sc = bpy.context.scene; sc.render.fps = 30; sc.frame_start, sc.frame_end = 1, 90
pb = ob.pose.bones
for n in pb: n.rotation_mode = 'XYZ'
v, T = 1.0, 1.0
goals = {{}}
for s, x, lag in (('Left', 1, 0), ('Right', -1, .5)):
    g = bpy.data.objects.new(s+'Goal', None); pole = bpy.data.objects.new(s+'Pole', None)
    sc.collection.objects.link(g); sc.collection.objects.link(pole)
    c = pb[s+'Leg'].constraints.new('IK'); c.target, c.pole_target, c.chain_count, c.pole_angle = g, pole, 2, -math.pi/2
    goals[s] = (g, pole, x, lag)
for f in range(1, 91):
    t = (f-1)/30
    pb['Hips'].location = (0, .025*math.sin(4*math.pi*t/T) - .03, v*t)
    pb['Hips'].keyframe_insert('location', frame=f)
    for s, (g, pole, x, lag) in goals.items():
        u = t/T + lag
        k, ph = math.floor(u), u - math.floor(u)
        plant = -v*T*(k - lag + .3)
        if ph < .6:
            y, z = plant, .08
        else:
            q = (ph - .6)/.4
            y, z = plant - v*T*(.5 - .5*math.cos(math.pi*q)), .08 + .1*math.sin(math.pi*q)
        g.location = (.09*x, y, z); g.keyframe_insert('location', frame=f)
        pole.location = (.09*x, -v*t - 1, .5); pole.keyframe_insert('location', frame=f)
        sw = math.sin(2*math.pi*(u - .3))
        pb[s+'Arm'].rotation_euler = (.35*sw, 0, 0); pb[s+'ForeArm'].rotation_euler = (-.5+.15*sw, 0, 0)
        for n in ('Arm', 'ForeArm'): pb[s+n].keyframe_insert('rotation_euler', frame=f)
    pb['Spine1'].rotation_euler = (0, .1*math.sin(2*math.pi*t/T), 0); pb['Spine1'].keyframe_insert('rotation_euler', frame=f)
    pb['Head'].rotation_euler = (.12*math.sin(math.pi*t), 0, 0); pb['Head'].keyframe_insert('rotation_euler', frame=f)
ob.animation_data.action.name = 'Walk'
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.wm.save_as_mainfile(filepath={str(rig)!r})
""")
script = s / "mocap_blender.py"
blender(rig, "-P", script, "--", "sample", config("sample", dict(map="mixamo", source_action="Walk")), work / "truth")
truth = json.loads((work / "truth" / "motion.json").read_text("utf8"))
names, T = truth["joints"], np.array(truth["frames"], float)
assert names == vm.JOINTS, "sample and video_mocap must share one joint list"

rng = np.random.default_rng(7)
w, h, fps, hfov = 1280, 720, 30., 60
f = w / 2 / np.tan(np.radians(hfov) / 2)
cam = np.array([0, -7.5, 1.0])
frames = []
for i, fr in enumerate(T):
    if 10 <= i < 12:
        frames.append(dict(pts=i / fps, image=None, world=None))
        continue
    p = fr[2:].copy()
    if 50 <= i < 53:
        for g in vm.SWAPS:
            for j in g:
                a, c = vm.NAMES.index(j + ".L"), vm.NAMES.index(j + ".R")
                p[[a, c]] = p[[c, a]]
    rel = p - (p[vm.NAMES.index("hip.L")] + p[vm.NAMES.index("hip.R")]) / 2 + rng.normal(0, .012, p.shape)
    world = [[x, -z, y, .95] for x, y, z in rel]
    c = p - cam
    image = [[f * x / y + w / 2 + rng.normal(0, 1.5), f * -z / y + h / 2 + rng.normal(0, 1.5), .95] for x, y, z in c]
    for k in ("wrist.L", "index.L", "pinky.L", "thumb.L"):
        if 20 <= i < 40:
            world[vm.NAMES.index(k)][3] = image[vm.NAMES.index(k)][2] = .1
    frames.append(dict(pts=i / fps, image=image, world=world))
config("landmarks", dict(names=vm.NAMES, size=[w, h], fps=fps, frames=frames, source="synthetic"))
run(sys.executable, "-B", s / "video_mocap.py", "clean", config("clean", dict(landmarks=str(work / "landmarks.json"),
    hfov_deg=hfov, root_cutoff_hz=4)), work / "clean")
motion = json.loads((work / "clean" / "motion.json").read_text("utf8"))
report = json.loads((work / "clean" / "report.json").read_text("utf8"))
C = np.array([[[np.nan] * 3 if p is None else p for p in fr] for fr in motion["frames"]], float)
assert C.shape == T.shape, (C.shape, T.shape)
rel_t, rel_c = T - T[:, :1], C - C[:, :1]
body_err = np.nanmean(np.linalg.norm(rel_c - rel_t, axis=-1))
off = np.nanmean(C[:, 0] - T[:, 0], 0)
root_err = np.nanmean(np.linalg.norm(C[:, 0] - T[:, 0] - off, axis=-1))
known = np.isfinite(C[..., 0])
checks = dict(
    body_mean_error_m=round(float(body_err), 4), root_mean_error_m=round(float(root_err), 4),
    dropout_filled=bool(known[10:12, 0].all()), occlusion_unknown=bool(not known[25:35, vm.JOINTS.index("wrist.L")].any()),
    swaps=len(report["swaps"]), tilt_deg=report["tilt_deg"], contacts={k: len(v) for k, v in motion["contacts"].items()})
assert body_err < .03, checks
assert root_err < .06, checks
assert checks["dropout_filled"] and checks["occlusion_unknown"], checks
assert checks["swaps"] >= 1 and abs(checks["tilt_deg"]) < 5, checks
assert min(checks["contacts"].values()) >= 2 and report["plane"], checks
slide = max(max(v["after_m"]) for v in report["foot_slide"].values())
checks["slide_after_lock_m"] = slide
assert slide < .01, checks
assert (work / "clean" / "preview.mp4").stat().st_size > 0 and (work / "clean" / "sheet.png").exists()
blender(rig, "-P", script, "--", "retarget", config("retarget", dict(map="mixamo", motion=str(work / "clean" / "motion.json"),
    action="Mocap_Test", origin="keep")), work / "retarget")
rt = json.loads((work / "retarget" / "retarget.json").read_text("utf8"))
checks["blender_matches_solver"] = rt["blender_matches_solver"]
checks["ankle_error_m"] = max(rt["joint_error"][k]["max"] for k in ("ankle.L", "ankle.R"))
checks["filled_frames"] = rt["filled_frames"]
checks["ik_out_of_reach"] = rt["ik_out_of_reach"]
assert rt["blender_matches_solver"] < 1e-4 and checks["ankle_error_m"] < .02, checks
assert rt["filled_frames"].get("upperarm.L", 0) > 0, checks
print(json.dumps(checks, indent=1))
