"""Standalone regression fixture. No character, gameplay, or production approval data."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys

s = Path(__file__).resolve().parent
b,folder = sys.argv[1:]
work = Path(folder).resolve()
work.mkdir(parents=True,exist_ok=False)


def run(*args):
    result = subprocess.run(list(map(str,args)),stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
    if result.returncode:
        raise RuntimeError(result.stdout.decode("utf8","replace")[-1800:])


def config(label,data):
    path = work/(label+".json")
    path.write_text(json.dumps(data),"utf8")
    return path


def blender(*args):
    run(b,"-b","--factory-startup","--disable-autoexec","--python-exit-code",11,*args)


def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


original = work/"original.blend"
blender("--python-expr",f"""
import bpy
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete()
for name,loc,size in [('Body',(0,0,1),(.3,.12,1)),('Arm',(.39,0,1.2),(.07,.07,.3))]:
    bpy.ops.mesh.primitive_cube_add(location=loc)
    o=bpy.context.object
    o.name=name
    o.scale=size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
bpy.ops.wm.save_as_mainfile(filepath={str(original)!r})
""")
baseline = digest(original)
cfg = config("spec",dict(rig="Pilot",meshes=["Body","Arm"],objects=["Body","Arm","Pilot"],
                         angles=[0,90],size=192,center=[0,0,1],span=2.5,start=1,end=6))
model = original
for step in ("audit","skeleton","skin","repair"):
    blender(model,"-P",s/"blender_stage.py","--",step,cfg,work/step)
    if step!="audit":
        model=work/step/"candidate.blend"
report=json.loads((work/"repair/audit.json").read_text("utf8"))
assert len(report["Pilot"]["bones"])==19
assert all(report[n]["invalid_weights"]==0 and report[n]["armature"]=="Pilot" for n in ("Body","Arm"))
take=work/"take.blend"
blender(model,"--python-expr",f"""
import bpy
s=bpy.context.scene
b=s.objects['Pilot'].pose.bones['UpperArm.L']
b.rotation_mode='XYZ'
b.keyframe_insert('rotation_euler',frame=1)
b.rotation_euler.x=1.3
b.keyframe_insert('rotation_euler',frame=6)
s.frame_end=6
bpy.ops.wm.save_as_mainfile(filepath={str(take)!r})
""")
for step in ("preview","export"):
    blender(take,"-P",s/"blender_stage.py","--",step,cfg,work/step)
assert digest(original)==baseline
assert len(list((work/"preview").glob("*.png")))==12
assert digest(work/"preview/view0-00000.png")!=digest(work/"preview/view0-00005.png")
glb=work/"export/take.glb"
blender("--python-expr",f"""
import bpy
bpy.ops.import_scene.gltf(filepath={str(glb)!r})
assert len(bpy.data.actions)>0
assert any(x.type=='ARMATURE' and len(x.data.bones)==19 for x in bpy.context.scene.objects)
""")
run(sys.executable,s/"footage.py","preview",config("preview-config",dict(
    folder=str(work/"preview"),views=[0,1],fps=24,start=1)),work/"movies")
assert len(list((work/"movies").glob("*.mp4")))==4
run(sys.executable,s/"footage.py","extract",config("extract-config",dict(
    source=str(work/"movies/view0-1x.mp4"),seeds={"0":{"corner":[73,20]}},cuts=[4])),work/"extract")
rows=json.loads((work/"extract/tracks.json").read_text("utf8"))
assert len(rows)==6 and "corner" in rows[1]["landmarks"] and not rows[4]["landmarks"]
assert abs(rows[5]["pts"]-5/24)<.00001
print("PASS isolated Blender stages, animated GLB reload, video sampling, track and cut reset")
