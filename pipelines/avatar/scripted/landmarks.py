"""Face landmarks of a head built on the kit's head, in metres, for compare.py. The numbers of the vertices are those of base.py.
  Blender --background head.blend --python-exit-code 1 --python pipelines/avatar/scripted/landmarks.py -- BASE/landmarks.json OUT.json"""
import bpy,sys,json
from pathlib import Path
o=bpy.data.objects['Head'];dg=bpy.context.evaluated_depsgraph_get();m=o.evaluated_get(dg).to_mesh();P=[o.matrix_world@v.co for v in m.vertices]
ids=json.loads(Path(sys.argv[-2]).read_text());L={k:list(P[i]) for k,i in ids.items()}
mats=[s.material.name.split('.')[0] for s in o.material_slots];by={}
for p in m.polygons:by.setdefault(mats[p.material_index],set()).update(p.vertices)
edge={}   # the open edges of the skin around the eyes: the corner of the lids that one sees, not the hidden edge of the eye white
for p in m.polygons:
    if mats[p.material_index]=='Skin':
        for k in p.edge_keys:edge[k]=edge.get(k,0)+1
rim={i for k,n in edge.items() if n==1 for i in k}
for s,k in ((1,'L'),(-1,'R')):
    I=[P[i] for i in by['Iris'] if P[i].x*s>0];L['iris_'+k]=[(min(p[a] for p in I)+max(p[a] for p in I))/2 for a in range(3)]
    e=[P[i] for i in rim if P[i].x*s>0 and abs(P[i].x-L['iris_'+k][0])<.025 and abs(P[i].z-L['iris_'+k][2])<.02];q=[P[i] for i in by['Lash'] if P[i].x*s>0]
    L['eye_inner_'+k]=list(min(e,key=lambda p:abs(p.x)));L['eye_outer_'+k]=list(max(q,key=lambda p:abs(p.x)))
c=[p for p in P if abs(p.x)<.003 and p.y<L['mouth_L'][1]+.03 and p.z<L['mouth_L'][2]];L['chin'][2]=min(p.z for p in c)
Path(sys.argv[-1]).write_text(json.dumps(L));print('LANDMARKS',{k:[round(c*1000,1) for c in v] for k,v in L.items()})
