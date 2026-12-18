"""Synthetic acceptance checks. Only writes under the supplied fresh directory."""
import json
import math
from pathlib import Path
import subprocess
import sys

from PIL import Image, ImageDraw


base = Path(__file__).resolve().parent
blender, folder = sys.argv[1:]
root = Path(folder).resolve()
root.mkdir(parents=True, exist_ok=False)


def save(name, value):
    path = root / name
    path.write_text(json.dumps(value), "utf8")
    return path


def execute(*args, expected=0):
    p = subprocess.run(list(map(str,args)), stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    text = p.stdout.decode("utf8","replace")
    if p.returncode != expected:
        raise RuntimeError(text[-2000:])
    return text


def background(*args, expected=0):
    return execute(blender, "-b", "--factory-startup", "--disable-autoexec",
                   "--python-exit-code", 11, *args, expected=expected)


for i,shift in enumerate((0,0,10)):
    image = Image.new("RGBA",(200,200))
    ImageDraw.Draw(image).ellipse((40+shift,15,160+shift,185),fill="white")
    image.save(root/f"{i}.png")
spec = dict(step="04b",revision="v1",identity={"face":"0.png"},self_review="Synthetic",
            correction="No change",retest="Matched images",limits="Fixture only",
            views={"front":dict(reference="0.png",best="1.png",candidate="1.png",protected_mask="0.png")})
execute(sys.executable,base/"review_pack.py",save("a.json",spec),root/"baseline")
spec.update(revision="v2",lock="baseline/report.json",identity={"face":"2.png"})
spec["views"]["front"]["candidate"]="2.png"
execute(sys.executable,base/"review_pack.py",save("b.json",spec),root/"changed",expected=2)
assert len(json.loads((root/"changed/report.json").read_text())["warnings"])==3
angles = [math.tau*i/16 for i in range(16)]
rings = [[[.02*s*math.cos(t),-.065,.94+.009*s*math.sin(t)] for t in angles] for s in [1,1.3,1.7]]
study = dict(height=1.7,body={},features=[dict(name="Lid",rings=rings)],
             locks=[dict(name="Fringe",path=[[0,0,1],[.02,-.07,.97],[.05,-.04,.88]],
                         widths=[.01,.016,.001],twist=25)],cloth=dict(gaps=[.01,.025],simulate=True))
master = root/"study.blend"
background("-P",base/"form_study.py","--",save("study.json",study),master)
pairs = [["HeadProxy","Foot.L"],["Torso","Leg.L"],["Lid","Lid"],["Skirt.0","Skirt.1"]]
background(master,"-P",base/"contact_check.py","--",save("pairs.json",dict(frames=[1,2],pairs=pairs)),root/"hits.json")
hits = json.loads((root/"hits.json").read_text())
assert len(hits)==8 and hits[0]["count"]==0 and hits[1]["count"]>0 and hits[2]["count"]==0
assert hits[3]["count"] == hits[7]["count"] == 0
# Temporary Blender-only test group on a patch with shape keys.
setup = "import bpy; o=bpy.data.objects['Lid'];o.vertex_groups.new(name='Fit').add([0],1.0,'REPLACE')"
point = [.034+.002,-.065*1.7+.001,.94*1.7-.001]
x,y,z = point
front = dict(matrix=[[1000,0,0,100],[0,0,-1000,1700]], pixels=[[1000*x+100,1700-1000*z]])
side = dict(matrix=[[0,1000,0,200],[0,0,-1000,1700]], pixels=[[1000*y+200,1700-1000*z]])
test = dict(matrix=[[600,800,0,200],[0,0,-1000,1700]],
            pixels=[[600*x+800*y+200,1700-1000*z]],holdout=True)
fit = dict(mesh="Lid",vertices=[0],group="Fit",radius=.04,max_offset=.004,views=[front,side,test])
def solve(name, code):
    return background(master,"--python-expr",setup,"-P",base/"fit_head.py","--",
                      save(name+".json",fit),root/(name+".blend"),expected=code)
lines = [json.loads(s) for s in solve("fit",0).splitlines() if s.startswith('{"view"')]
assert len(lines)==3 and lines[2]["holdout"] and all(r["before_px"]>1 and r["after_px"]<.001 for r in lines)
verify = """import bpy
m=bpy.data.objects['Lid'].data
assert len(m.polygons)==32 and m.polygons[0].normal.y < 0
assert all(abs(k.data[0].co.x-.036)<1e-6 for k in m.shape_keys.key_blocks)
assert len(bpy.data.objects['Fringe'].data.vertices)==36
assert sum(o.name.startswith(('Finger','Thumb')) for o in bpy.context.scene.objects)==10
assert bpy.data.objects['Skirt.0'].modifiers['Drape'].settings.vertex_group_mass=='Waist'
print('REOPENED')"""
assert "REOPENED" in background(root/"fit.blend","--python-expr",verify)
levels = dict(parts=["HeadProxy","Lid","Torso","Skirt.0"],keep=["Torso"])
logs = background(master,"-P",base/"lod_study.py","--",save("lod.json",levels),root/"lod.blend")
rows = json.loads(next(line[11:] for line in logs.splitlines() if line.startswith("LOD_REPORT ")))
assert len(rows)==8 and 0 < rows[4]["after"] < rows[0]["after"] < rows[0]["before"]
assert all(row["before"]==row["after"] for row in rows if row["kept"])
fit["views"] = [front,test]
assert "nonparallel" in solve("underconstrained",11)
print("PASS review, lock, protected region, body, cloth, hair, loops, contacts and fitting", lines)
