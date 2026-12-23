"""The neutral head and body a scripted character starts from, made from the kit's own model (no copy is kept in Git).

  Blender --background packages/avatar/assets/donor/weighted-body.blend --python-exit-code 1 --python pipelines/avatar/scripted/base.py -- OUT

OUT/base-head.blend   `Head` in metres, facing -Y, her left is +X: skin with clean loops for lids and lips, and separate parts
                      by material (EyeWhite, Iris, Pupil, Lash, Brow, Mouth). `NeckPreview` is only for looking.
OUT/base-body.blend   `BodyForm`, a hidden form to measure and cut from, never delivered, and `Rig`, its skeleton
OUT/face.json         vertex numbers of the lids and the lip rim of `Head` (for export.py --face)
OUT/landmarks.json    vertex numbers of nose, mouth corners and chin (for measure.py)
The rights of the kit apply to everything made here: see LICENSES/charakuru.md."""
import bpy,bmesh,sys,json,math
import numpy as np
from collections import defaultdict
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
out=Path(sys.argv[sys.argv.index('--')+1]).resolve();out.mkdir(parents=True,exist_ok=True)
COLOUR=dict(Skin=(.90,.64,.49),EyeWhite=(.86,.83,.80),Iris=(.55,.26,.04),Pupil=(.07,.025,.01),Lash=(.03,.015,.015),Mouth=(.42,.10,.09),Brow=(.012,.05,.055),SkinPreview=(.90,.64,.49))
# The numbers below were read from the kit's head, in the metres of the kit.
EYE=dict(centre=(.0467,1.5830),x=(.0124,.0851),z=(1.5535,1.6116),rim=([.0247,.0472,.0720],[-.0534,-.0453,-.0304]),room=.0052)
IRIS=((.0102,.0130,.0010),(.0044,.0064,.0019))          # half width, half height, how far in front of the white
MOUTH=dict(x=.021,z=(1.5140,1.5431),y=-.0248,seed=(0,-.0304,1.5242))
LIDS=dict(eyeInner=(.0247,1.5799),eyeOuter=(.0720,1.5889),eyeUpper=(.0477,1.5961),eyeLower=(.0467,1.5690))


def plain(name):
    o=bpy.data.objects[name];m=o.data.copy();m.transform(o.matrix_world)
    b=bmesh.new();b.from_mesh(m);bmesh.ops.delete(b,geom=[e for e in b.edges if not e.link_faces],context='EDGES')
    bmesh.ops.delete(b,geom=[v for v in b.verts if not v.link_faces],context='VERTS');b.to_mesh(m);b.free();return m


def islands(n,edges):
    parent=list(range(n))
    def find(i):
        while parent[i]!=i:parent[i]=parent[parent[i]];i=parent[i]
        return i
    for a,b in edges:parent[find(a)]=find(b)
    g=defaultdict(list)
    for i in range(n):g[find(i)].append(i)
    return list(g.values())


def material(name):
    m=bpy.data.materials.get(name) or bpy.data.materials.new(name);m.use_nodes=True
    next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED').inputs['Base Color'].default_value=(*COLOUR[name],1);m.diffuse_color=(*COLOUR[name],1)
    if name!='Skin':m['outline']=0
    return m


def eyes(mesh):
    """Cut the eye surface off the skin, push it back and put an iris and a pupil of their own in front of it."""
    b=bmesh.new();b.from_mesh(mesh);kind=b.faces.layers.int.new('kind');b.verts.ensure_lookup_table();b.faces.ensure_lookup_table();P=[v.co.copy() for v in b.verts];tree=BVHTree.FromBMesh(b)
    curve=np.polyfit(*EYE['rim'],2);cx,cz=EYE['centre']
    inside=lambda i:EYE['x'][0]<abs(P[i].x)<EYE['x'][1] and EYE['z'][0]<P[i].z<EYE['z'][1] and P[i].y>float(np.polyval(curve,abs(P[i].x)))+.0031
    socket=set()
    for s in(1,-1):
        hit=tree.ray_cast(Vector((cx*s,-.0443,cz)),Vector((0,1,0)));stack=[v.index for v in b.faces[hit[2]].verts if inside(v.index)]
        if not stack:raise SystemExit('No eye surface: this is not the head of the kit')
        socket|=set(stack)
        while stack:
            for e in b.verts[stack.pop()].link_edges:
                for v in e.verts:
                    if v.index not in socket and inside(v.index) and P[v.index].x*s>0:socket.add(v.index);stack.append(v.index)
    faces=[f for f in b.faces if all(v.index in socket for v in f.verts)];front=BVHTree.FromPolygons(P,[[v.index for v in f.verts] for f in faces])
    for f in faces:f[kind]=1
    bmesh.ops.split(b,geom=faces)
    for v in {v for f in b.faces if f[kind]==1 for v in f.verts}:
        if not any(e.is_boundary for e in v.link_edges):v.co.y+=EYE['room']
    for s in(1,-1):
        for number,(rx,rz,lift) in enumerate(IRIS,2):
            rows=[]
            for r in(0,.33,.66,1):
                row=[]
                for a in ([0] if r==0 else np.linspace(0,2*math.pi,24,endpoint=False)):
                    p=Vector((cx*s+r*math.cos(a)*rx,-.2,cz+r*math.sin(a)*rz));h=front.ray_cast(p,Vector((0,1,0)))
                    if h[0] is None:raise SystemExit('The iris does not meet the eye')
                    row.append(b.verts.new((p.x,h[0].y-lift,p.z)))
                rows.append(row)
            for i in range(24):
                j=(i+1)%24;quads=[(rows[0][0],rows[1][i],rows[1][j])]+[(rows[k][i],rows[k+1][i],rows[k+1][j],rows[k][j]) for k in(1,2)]
                for q in quads:
                    f=b.faces.new(q);f[kind]=number;f.normal_update()
                    if f.normal.y>0:f.normal_flip()
    b.verts.index_update();kinds=[f[kind] for f in b.faces];b.faces.layers.int.remove(kind);b.to_mesh(mesh);b.free();mesh.update();return kinds


def lip_rim(P,F):
    """The edge of the skin that the closed lips hide, as two arcs from her right corner to her left."""
    tree=BVHTree.FromPolygons(P,F);skin={i for f in F for i in f};near=defaultdict(set)
    hidden={i for i in skin if abs(P[i].x)<MOUTH['x'] and MOUTH['z'][0]<P[i].z<MOUTH['z'][1] and P[i].y<MOUTH['y'] and tree.ray_cast(P[i]+Vector((0,-.0003,0)),Vector((0,-1,0)))[0]}
    for f in F:
        for a in f:near[a]|=set(f)-{a}
    seed=min(hidden,key=lambda i:(P[i]-Vector(MOUTH['seed'])).length);pocket={seed};stack=[seed]
    while stack:
        for j in near[stack.pop()]:
            if j in hidden and j not in pocket:pocket.add(j);stack.append(j)
    count=defaultdict(int);ring=defaultdict(set)
    for f in F:
        if all(i in pocket for i in f):
            for a,c in zip(f,f[1:]+f[:1]):count[tuple(sorted((a,c)))]+=1
    for (a,c),n in count.items():
        if n==1:ring[a].add(c);ring[c].add(a)
    if not ring or any(len(v)!=2 for v in ring.values()):raise SystemExit('The lip rim is not one clean loop')
    middle=sorted((i for i in ring if abs(P[i].x)<.0005),key=lambda i:P[i].z);right,left=min(ring,key=lambda i:P[i].x),max(ring,key=lambda i:P[i].x)
    def walk(a,c):
        way=[a,c]
        while way[-1] not in(left,right):way.append(next(j for j in ring[way[-1]] if j!=way[-2]))
        return way
    def arc(m):
        x,y=[walk(m,n) for n in ring[m]];x,y=(x,y) if x[-1]==right else (y,x);return x[::-1]+y[1:]
    return arc(middle[-1]),arc(middle[0]),pocket


head=plain('DonorBody_2');kinds=eyes(head);P=[v.co.copy() for v in head.vertices];faces=[tuple(p.vertices) for p in head.polygons]
groups=islands(len(P),[tuple(e.vertices) for e in head.edges]);skin=set(max(groups,key=len));F=[f for f in faces if f[0] in skin and all(i in skin for i in f)]
upper,lower,pocket=lip_rim(P,F);part={}
for g in groups:
    z=[P[i].z for i in g];y=min(P[i].y for i in g)
    if g[0] in skin:continue
    if len(g)>200 and min(z)<1.5685 and max(z)>1.5900 and y>-.036:continue        # the inside of the eye holes stays skin
    for i in g:part[i]='Mouth' if max(z)<1.5431 else 'Brow' if len(g)<200 and min(z)>1.612 else 'Lash' if y<-.0155 else None
names=['Skin','EyeWhite','Iris','Pupil'];label=[names[k] if k else part.get(f[0]) or ('Mouth' if all(i in pocket for i in f) else 'Skin') for k,f in zip(kinds,faces)]
order=[n for n in COLOUR if n!='SkinPreview'];uv=head.uv_layers.active
if uv:uv.name='UVMap'
head.materials.clear()
for n in order:head.materials.append(material(n))
for p,n in zip(head.polygons,label):p.material_index=order.index(n)
def outward(b):
    """Each loose piece turned to the side from which it can be seen: some pieces of the kit's body face inwards."""
    b.normal_update();tree=BVHTree.FromBMesh(b);left=set(b.faces);flip=[]
    while left:
        todo=[left.pop()];piece=[];seen=0
        while todo:
            f=todo.pop();piece.append(f)
            for e in f.edges:
                for g in e.link_faces:
                    if g in left:left.remove(g);todo.append(g)
        for f in piece[::max(1,len(piece)//60)]:
            c=f.calc_center_median()
            for g in(1,-1):seen+=g*(tree.ray_cast(c+f.normal*g*1e-4,f.normal*g)[0] is None)
        if seen<0:flip+=piece
    bmesh.ops.reverse_faces(b,faces=flip)
neck=plain('DonorBody_1');b=bmesh.new();b.from_mesh(neck)
for co,no in(((0,0,1.4014),(0,0,-1)),((.09,0,0),(1,0,0)),((-.09,0,0),(-1,0,0))):bmesh.ops.bisect_plane(b,geom=b.verts[:]+b.edges[:]+b.faces[:],plane_co=co,plane_no=no,clear_outer=True)
bmesh.ops.holes_fill(b,edges=[e for e in b.edges if e.is_boundary and all(v.co.z<1.47 for v in e.verts)]);outward(b);b.to_mesh(neck);b.free();neck.materials.clear();neck.materials.append(material('SkinPreview'));neck.materials[0]['outline']=0   # its cut ends would draw a dark edge
form=plain('DonorBody_1');form.materials.clear();tree=BVHTree.FromPolygons(P,F);face=dict(upper=upper,lower=lower)
for name,(x,z) in LIDS.items():
    for side,s in(('L',1),('R',-1)):
        h=tree.ray_cast(Vector((x*s,-1,z)),Vector((0,1,0)));face[name+side]=min(F[h[2]],key=lambda i:(P[i]-h[0]).length)
at=lambda *p:min(skin,key=lambda i:(P[i]-Vector(p)).length)
marks=dict(nose_tip=at(0,-.08444,1.56048),nose_base=at(0,-.07545,1.54678),mouth_R=at(-.012105,-.0591258,1.528939),mouth_L=at(.012105,-.0591258,1.528939),chin=at(0,-.0503,1.4946))
(out/'face.json').write_text(json.dumps(face));(out/'landmarks.json').write_text(json.dumps(marks))
donor=bpy.data.objects['DonorRig'];group_names=[g.name for g in bpy.data.objects['DonorBody_1'].vertex_groups]


def save(name,build):
    """Only the listed objects, in a new file."""
    for o in list(bpy.data.objects):
        if o is not donor:bpy.data.objects.remove(o,do_unlink=True)
    made=build();scene=bpy.data.scenes.new('Base')   # the objects belong to a scene, or the next save would drop them
    for o in made:scene.collection.objects.link(o)
    bpy.data.libraries.write(str(out/name),{scene},path_remap='NONE',compress=True);bpy.data.scenes.remove(scene);print('WROTE',name,[o.name for o in made])


def heads():
    h=bpy.data.objects.new('Head',head);n=bpy.data.objects.new('NeckPreview',neck);head.shade_smooth();neck.shade_smooth();n['preview_only']=1;return [h,n]
def bodies():
    f=bpy.data.objects.new('BodyForm',form)
    for g in group_names:f.vertex_groups.new(name=g)
    f.hide_render=True;donor.name='Rig';donor.data.pose_position='REST';donor.hide_set(False);donor.animation_data_clear();return [f,donor]
save('base-head.blend',heads);save('base-body.blend',bodies)
print('BASE',dict(vertices=len(P),faces=len(faces),kinds={n:label.count(n) for n in order},rim=[len(upper),len(lower)],landmarks={k:[round(c,4) for c in P[i]] for k,i in marks.items()}))
