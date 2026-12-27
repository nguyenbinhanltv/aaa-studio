"""Measures each feature of the face where the outline of the head says nothing: eye, lids, lash, brow, mouth, lines of the fringe.

  Blender --background head.blend --python-exit-code 1 --python pipelines/avatar/scripted/features.py -- RECIPE.json BASE/landmarks.json OUT.json

Rays are cast at the built head, so the numbers are millimetres of the model and need no picture. How much is right comes from
the pictures: put these numbers beside look/head/close.png. Only faults no drawing asks for are a WARNING. Her left eye is measured.

  eye          from the side (90 degrees) and nearly (75): what one meets from front to back, in mm. The iris comes before the white.
  past_white   mm2 through which one sees past the eye white into the head, the worst of seven angles
  lash_end     from the side: how thick the front 3 mm of the upper lash are. High beside the rest = a lump
  brow_seen    share of each brow that shows from the front, of what would show without hair
  lip_gap      how far the closed lips stand open: a dark line may be the inside of the mouth, not paint
  lid_shade    height above the fold of the lid where a third of the shade is left: about half of paint.lid_shade.height
  mouth_line   strength of the line in the middle against its ends (1 = the same)
  fringe_line  width of the dark lines between the locks, 18 mm above the tips and 3 mm above them"""
import bpy,json,sys,math
import numpy as np
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.interpolate import poly_3d_calc
A=sys.argv[sys.argv.index('--')+1:];R=json.loads(Path(A[0]).read_text());marks=json.loads(Path(A[1]).read_text());ic=R['face']['iris']['centre']
V,F,M,N,UV,PIC=[],[],[],[],[],[];dg=bpy.context.evaluated_depsgraph_get();pictures={}


def paint(m):
    """(pixels, None) of the picture of a material, or (None, its plain colour)."""
    b=next((x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED'),None)
    if b is None:return None,np.array([.8,.8,.8])
    i=b.inputs['Base Color']
    if not i.is_linked:return None,np.array(i.default_value[:3])
    im=i.links[0].from_node.image
    if im.name not in pictures:a=np.empty(len(im.pixels),'f');im.pixels.foreach_get(a);pictures[im.name]=a.reshape(im.size[1],im.size[0],-1)[...,:3]
    return pictures[im.name],None


for ob in sorted(bpy.data.objects,key=lambda o:o.name!='Head'):   # Head first: the numbers of its vertices stay
    if ob.type!='MESH' or ob.hide_render or ob.name.startswith('NeckPreview'):continue
    m=ob.evaluated_get(dg).to_mesh();b=len(V);V+=[ob.matrix_world@v.co*1000 for v in m.vertices];mats=[s.material for s in ob.material_slots if s.material];look=[paint(x) for x in mats];uv=m.uv_layers[0].data if m.uv_layers else None
    if not mats:V[b:]=[];continue
    for p in m.polygons:
        k=min(p.material_index,len(mats)-1);F.append([b+i for i in p.vertices]);M.append('Hair' if ob.name.startswith('Hair') else mats[k].name.split('.')[0].replace('SkinNose','Skin'));N.append(p.normal.copy());PIC.append(look[k]);UV.append([tuple(uv[l].uv) for l in p.loop_indices] if uv else None)
T=BVHTree.FromPolygons(V,F)
SKIN=BVHTree.FromPolygons(V,[f for f,m in zip(F,M) if m=='Skin'])


def cast(p,d,skip=()):
    """What one sees along a ray: (material, place, face). Faces turned away are not drawn."""
    p,d=Vector(p),Vector(d)
    for _ in range(60):
        h=T.ray_cast(p,d)
        if h[0] is None:return None,None,None
        if N[h[2]].dot(d)<0 and M[h[2]] not in skip:return M[h[2]],h[0],h[2]
        p=h[0]+d*.01
    return None,None,None


def light(f,p):
    """Brightness of the paint at a place, 0 to 255."""
    a,c=PIC[f]
    if a is not None:
        w=poly_3d_calc([V[i] for i in F[f]],p);u,v=[sum(k*q[j] for k,q in zip(w,UV[f])) for j in(0,1)];c=a[int(v%1*a.shape[0]),int(u%1*a.shape[1])]
    c=np.clip(c,0,1);c=np.where(c<=.0031308,c*12.92,1.055*c**(1/2.4)-.055) if a is None else c;return float(c@[.3,.59,.11]*255)


def view(yaw):a=math.radians(yaw);return Vector((-math.sin(a),math.cos(a),0)),Vector((math.cos(a),math.sin(a),0))


def runs(values,step):
    out=[]
    for k in values:
        if out and out[-1][0]==k:out[-1][1]+=step
        else:out.append([k,step])
    return [(k,round(w,1)) for k,w in out]


rep={};warn=[];eye=Vector((ic[0],-48,ic[1]))
# eye from the side
for yaw in(75,90):
    d,r=view(yaw);seq=runs([cast(eye+r*t-d*250,d,('Hair',))[0] for t in np.arange(-30,30,.1)],.1);rep[f'eye_{yaw}']=[(k,w) for k,w in seq if k in('EyeWhite','Iris','Pupil','Lash')]
first=next((i for i,(k,_) in enumerate(rep['eye_90']) if k in('Iris','Pupil')),None);rep['white_before_iris']=round(sum(w for k,w in rep['eye_90'][:first] if k=='EyeWhite'),1);rep['iris_side']=round(sum(w for k,w in rep['eye_90'] if k in('Iris','Pupil')),1)
if first is None:warn.append('from the side the iris does not show at all')
elif rep['white_before_iris']>1:warn.append(f"from the side {rep['white_before_iris']} mm of eye white stand in front of the iris: move `eye, inner corner` and `upper lid, inner` back, or raise face.iris.turn")
past=[]
for yaw in(-60,-45,-20,20,45,60,75):
    d,r=view(yaw);n=0
    for z in np.arange(-13,13,.5):
        for t in np.arange(-22,24,.5):
            q=eye+r*t+Vector((0,0,z))-d*250
            if cast(q,d,('Hair',))[0] is None and SKIN.ray_cast(q,d)[0] is not None:n+=1
    past.append(n*.25)
rep['past_white']=max(past)
far=(-60,-45,-20,20,45,60,75)[past.index(max(past))]
if max(past)>1.5:warn.append(f"one sees past the eye white into the head ({max(past)} mm2 at {far} degrees): "+('raise face.iris.turn, or move `eye, inner corner` back' if far>60 else 'raise face.white_tuck'))
# lash from the side
d,r=view(90);high={}
for t in np.arange(-30,30,.25):
    z=[z for z in np.arange(-2,22,.2) if cast(eye+r*t+Vector((0,0,z))-d*250,d,('Hair',))[0]=='Lash']
    if z:high[round(t,2)]=len(z)*.2
if high:t0=min(high);rep['lash_end']=round(max(w for t,w in high.items() if t<t0+3),1);rep['lash_middle']=round(float(np.median([w for t,w in high.items() if t>=t0+3] or [0])),1)
# brows from the front
rep['brow_seen']={}
for s,side in((1,'left'),(-1,'right')):
    I=np.array([V[i] for f,m in zip(F,M) if m=='Brow' for i in f if V[i].x*s>0])
    if not len(I):continue
    seen,bare=[],[]
    for x in np.linspace(I[:,0].min()+.3,I[:,0].max()-.3,100):
        z=I[abs(I[:,0]-x)<1.5][:,2]
        if len(z):
            for out,skip in((seen,()),(bare,('Hair',))):out.append(any(cast((x,-300,q),(0,1,0),skip)[0]=='Brow' for q in np.linspace(z.min(),z.max(),12)))
    rep['brow_seen'][side]=round(min(1.,float(np.sum(seen)/max(1,np.sum(bare)))),2)
# mouth
corner=V[marks['mouth_L']];gap=[]
for x in np.linspace(0,corner.x*.85,6):gap.append(sum(cast((x,-300,z),(0,1,0))[0] in('Mouth','Teeth','Tongue') for z in np.arange(corner.z-6,corner.z+6,.05))*.05)
rep['lip_gap']=round(max(gap),2)
if max(gap)>.15:warn.append(f'the closed lips stand {max(gap):.1f} mm open: the dark line is the inside of the mouth. Close the points of the lips before the line is painted')
spots=[(m['at'],m['r']+.5) for m in R['face'].get('marks',[])]   # a beauty mark is no part of the line
def dark(x):
    q=[light(f,p) for z in np.arange(corner.z-3.5,corner.z+3.5,.1) if all(math.hypot(x-a[0],z-a[1])>s for a,s in spots) for k,p,f in [cast((x,-300,z),(0,1,0),('Hair',))] if k=='Skin'];return max(q)-min(q) if q else 0
ends=max(dark(x) for x in corner.x*np.linspace(.55,.85,5));rep['mouth_line']=round(float(np.mean([dark(x) for x in(0,.8,1.6)]))/max(ends,1),2)
# shade above the fold of the lid
up=[]
for x in ic[0]+np.linspace(-7,5,7):
    col=[(z,*cast((x,-300,z),(0,1,0),('Hair','Brow'))) for z in np.arange(ic[1]+8,ic[1]+30,.15)];fold=[i for i,c in enumerate(col) if c[1]=='Crease']
    if not fold:continue
    q=[(z-col[fold[-1]][0],light(f,p)) for z,k,p,f in col[fold[-1]+1:fold[-1]+45] if k=='Skin']
    if len(q)<30:continue
    plain=max(l for _,l in q);deep=plain-min(l for h,l in q if h<1.5);up.append(next((h for h,l in q if plain-l<deep*.35),q[-1][0]) if deep>3 else 0)
rep['lid_shade']=round(float(np.mean(up)),1) if up else None
# lines of the fringe
rep['fringe_line']=None;tips=[]
for x in np.arange(-28,28.1,2):
    z=next((z for z in np.arange(ic[1]-10,ic[1]+90,1.) if cast((x,-300,z),(0,1,0))[0]=='Hair'),None)
    if z:tips.append(z)
if len(tips)>10:
    low=float(np.median(tips));wide=[]
    for z in(low+18,low+3):
        L=[light(f,p) if k=='Hair' else None for x in np.arange(-32,32,.1) for k,p,f in [cast((x,-300,z),(0,1,0))]];usual=float(np.percentile([l for l in L if l is not None],70));w=[w for k,w in runs([l is not None and l<usual*.72 for l in L],.1) if k];wide.append(round(float(np.mean(w)),1) if w else 0)
    rep['fringe_line']=wide
Path(A[2]).write_text(json.dumps(rep,indent=1))
print('FACE eye from the side:',' '.join(f'{k} {w}' for k,w in rep['eye_90']),'| at 75:',' '.join(f'{k} {w}' for k,w in rep['eye_75']),'| past the white',rep['past_white'],'mm2')
print('FACE lash end',rep.get('lash_end'),'rest',rep.get('lash_middle'),'| brow seen',rep['brow_seen'],'| lip gap',rep['lip_gap'],'| mouth line middle/ends',rep['mouth_line'],'| lid shade',rep['lid_shade'],'| fringe lines, tips',rep['fringe_line'])
for w in warn:print('WARNING',w)
