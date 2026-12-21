"""Headless Blender authoring kit. Coordinates in meters, local front -Y."""
import bpy, os, random, math
from mathutils.bvhtree import BVHTree
import numpy as np
from math import sin,cos,tau,pi,copysign
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(189)
R=random.uniform
V=Vector
ink=0x292a39
tile=0x324354
stone=0x888684
silver=0xb4aca1
gold=0xe6a854
red=0xa73427
wood=0x513032
basalt=0x484559
verts,faces,colors,uvs,smooth=[],[],[],[],[]
def face(idx,tex,soft):
    faces.append(idx);uvs.extend(tex);smooth.append(soft)
def row(points,c,ao=1):
    out=[]
    for p in points:
        out.append(len(verts));verts.append(V(p))
        colors.append(tuple((min(1,((c>>k)&255)/255)**2.2)*ao for k in (16,8,0))+(1,))
    return out
def loft(rings,c,soft=False,cap=True,shade=None):
    # Arc-length UVs unwrap each profile along a single longitudinal seam.
    prev=None;v=0
    for i,points in enumerate(rings):
        n=len(points)
        cur=row(points,c,shade[i] if shade else 1)
        if prev:
            dy=sum((verts[a]-verts[b]).length for a,b in zip(prev,cur))/n
            u=0
            for k in range(n):
                a,b=prev[k-1],prev[k];d,e=cur[k-1],cur[k]
                du=((verts[a]-verts[b]).length+(verts[d]-verts[e]).length)*.5
                face((a,b,e,d),[(u,v),(u+du,v),(u+du,v+dy),(u,v+dy)],soft)
                u+=du
            v+=dy
        if cap and (i==0 or i==len(rings)-1):
            order=cur if i else cur[::-1]
            origin=verts[order[0]];x=(verts[order[1]]-origin).normalized()
            y=x.cross(verts[order[n//2]]-origin).cross(x).normalized()
            face(order,[((verts[j]-origin).dot(x),(verts[j]-origin).dot(y)) for j in order],False)
        prev=cur
def finish(name):
    m=bpy.data.meshes.new(name);m.from_pydata(verts,[],faces);m.update()
    uv=m.uv_layers.new(name='UVMap')
    uv.data.foreach_set('uv',[v for pair in uvs for v in pair])
    # Object-local short-range occlusion, stored in linear pigment so it survives instancing.
    if name not in ('Flame','Shard','Orbit'):
        tree=BVHTree.FromPolygons(verts,faces)
        reach=.22 if name!='Maple' else .37
        for j,vert in enumerate(m.vertices):
            n=vert.normal.normalized()
            if n.length<.8:continue
            t=n.orthogonal().normalized()
            b=n.cross(t)
            pt=verts[j]+n*.006
            occ=0
            for k in range(12):
                a=k*2.39996
                d=(n*.72+cos(a)*t+sin(a)*b).normalized()
                hit=tree.ray_cast(pt,d,reach)[3]
                if hit is not None:occ+=1-hit/reach
            colors[j]=tuple(c*(1-.052*occ) for c in colors[j][:3])+(1,)
    col=m.color_attributes.new('Color','FLOAT_COLOR','POINT')
    col.data.foreach_set('color',[x for a in colors for x in a])
    m.polygons.foreach_set('use_smooth',smooth)
    obj=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(obj)
    print(name,len(verts),'vertices')
    for a in [verts,faces,uvs,colors,smooth]:a.clear()
def profile(x,y,z,sections,c,n=16,power=1,sy=1,chip=0,soft=False):
    rings=[]
    f=lambda a:copysign(abs(a)**power,a)
    for h,r in sections:
        pts=[]
        for j in range(n):
            t=tau*(j+.5)/n
            d=r*(1-chip*max(0,sin(t*7+z))**8)
            pts.append((x+f(cos(t))*d,y+f(sin(t))*d*sy,z+h))
        rings.append(pts)
    loft(rings,c,soft,shade=[.63 if i==0 else .76 if i and r<sections[i-1][1] else 1 for i,(h,r) in enumerate(sections)])
def slab(x,y,z,w,d,h,c,bevel=.038,chip=.023):
    b=min(bevel,h*.35,w*.15)
    profile(x,y,z,[(0,w*.5-b),(b,w*.5),(h-b,w*.5),(h,w*.5-b)],c,12,.107,d/w,chip)
def strand(path,radii,c,n=9,gnarl=0):
    rows=[];axis=V((0,1,0))
    path=list(map(V,path))
    for j,p in enumerate(path):
        tangent=(path[min(j+1,len(path)-1)]-path[max(j-1,0)]).normalized()
        if abs(axis.dot(tangent))>.96:axis=V((1,0,0))
        b=tangent.cross(axis).normalized();axis=b.cross(tangent).normalized()
        r=radii[j] if isinstance(radii,list) else radii
        rows.append([p+(axis*cos(a)+b*sin(a))*r*(1+gnarl*(sin(5*a+j*.4)+.6*sin(3*a-j*.2))) for a in [i*tau/n for i in range(n)]])
    loft(rows,c,True)
def plinth(x,y,z):
    slab(x,y,z,1.56,1.56,.19,stone,.055,.095)
    slab(x,y,z+.19,1.37,1.37,.16,silver)
    profile(x,y,z+.35,[(0,.77),(.1,.68),(.16,.6),(.54,.59),(.56,.55),(.61,.55),(.64,.66),(.73,.63),(.8,.47)],stone,8,chip=.06)
    for i in range(8):
        a=tau*i/8
        profile(x+.55*cos(a),y+.55*sin(a),z+.49,[(0,.016),(.19,.131),(.37,.015)],silver,6)
    profile(x,y,z+1.12,[(0,.47),(.15,.49),(.19,.44)],gold)
def roof(length,depth,z):
    # swept copper fascia, ceramic ridge caps and individual convex tile runs
    def sweep(x):return .82*(abs(x)/length)**3.65
    def rail(d,h,y,col):
        rows=[]
        for j in range(41):
            x=length*(j/20-1)
            rows.append([(x,a*d,z+y+sweep(x)+b*h) for a,b in [(-.91,0),(.91,0),(1,.17),(1,.88),(.89,1),(-.89,1),(-1,.88),(-1,.17)]])
        loft(rows,col)
    rail(depth,.21,0,ink);rail(depth+.03,.06,.185,gold);rail(depth*.9,.13,.246,tile);rail(.27,.31,.36,ink);rail(.3,.075,.66,gold)
    for i in range(-25,26):
        x=i*length/25
        strand([(x,y*depth,z+sweep(x)+.28+.29*(1-abs(y))**2) for y in [-1,-.65,0,.65,1]],.082,tile,6)
    for s in [-1,1]:
        strand([(s*(length-.44+.92*t),0,z+.96+.91*t*t) for t in [0,.25,.5,.75,1]],[.165,.184,.134,.083,.008],gold)
def arch(ruin):
    for s in [-1,1]:
        x=s*3.45
        plinth(x,0,0)
        profile(x,0,1.27,[(0,.445),(.32,.41),(3.58,.345),(4.55,.401)],stone if ruin else red,16,soft=True)
        for h,r in [(1.46,.47),(4.15,.421),(4.66,.44),(5.3,.47)]:
            profile(x,0,h,[(0,r),(.05,r+.03),(.21,r+.03),(.27,r)],ink,16)
            profile(x,0,h+.084,[(0,r+.035),(.05,r+.035)],gold)
        for k in range(4):slab(x,0,5.14+k*.18,.98+k*.38,1.14+k*.18,.18,[wood,red,gold,ink][k])
        for d in [-1,1]:
            strand([(x+d*(.26+1.13*t),0,4.7+.97*t**.67) for t in [0,.2,.4,.6,.8,1]],[.14,.16,.153,.147,.12,.09],wood,8)
    slab(0,0,4.38,9.81,.42,.24,red if not ruin else stone)
    slab(0,0,5.59,10.55,1.04,.36,wood)
    slab(0,0,5.92,11.08,1.21,.15,red)
    slab(0,-.44,4.33,.91,.21,1.59,gold)
    slab(0,-.56,4.42,.74,.11,1.4,ink)
    for i in range(3):profile(0,-.63,4.58+i*.356,[(0,.022),(.15,.145),(.29,.02)],gold,4,sy=.28)
    if not ruin:roof(5.93,1.06,6.04)
    else:
        for i in range(-6,7):
            if i not in [2,3,4]:slab(i*.8,0,6.06,.794,1.52,R(.18,.51),stone,.056,.14)
    for j in range(3):
        path=[]
        for i in range(141):
            t=i/70-1;a=j*tau/3+t*48
            path.append((3.45*t,-.49+.045*sin(a),3.52+.72*t*t+.045*cos(a)))
        strand(path,.061,0xbc8c52,6)
    for j in range(-6,7):
        x=j*.48;h=3.54+.72*(x/3.45)**2
        strand([(x,-.49,h),(x,-.49,h-.29)],.018,gold,6)
        profile(x,-.49,h-.62,[(0,.128),(.27,.067),(.32,.113),(.394,.041)],silver if j%2 else gold,8)
arch(False);finish('Torii')
arch(True);finish('Arch')
plinth(0,0,0)
profile(0,0,1.24,[(0,.47),(.21,.5),(.26,.39),(2.42,.38),(2.54,.455),(2.71,.46),(2.76,.38)],stone,14,chip=.106)
for i in range(14):
    a=i*tau/14
    strand([(.38*cos(a),.38*sin(a),1.53),(.38*cos(a),.38*sin(a),3.69)],.031,silver,6)
slab(0,0,4,1.32,1.32,.31,stone,.05,.13)
finish('Pillar')
slab(0,0,0,1.66,.72,.25,stone,.054,.089)
slab(0,0,.249,1.66,.74,.083,silver,.018,.043)
slab(0,-.378,.107,1.11,.028,.047,gold,.009)
finish('Kerb')
slab(0,0,0,2.26,.65,.235,stone,.042,.056);finish('Step')
# Shrine lantern, core exported separately so the flame can pulse.
slab(0,0,0,.94,.94,.135,stone)
profile(0,0,.12,[(0,.43),(.11,.37),(.16,.24),(.21,.27),(.26,.17),(.59,.156),(.61,.25),(.71,.32),(.74,.45),(.83,.418)],stone,12,chip=.038)
for x in [-.218,.218]:
    for y in [-.218,.218]:slab(x,y,.93,.08,.08,.47,basalt,.011)
slab(0,0,1.39,.91,.91,.084,basalt)
profile(0,0,1.44,[(0,.54),(.065,.565),(.119,.42),(.224,.28),(.35,.15),(.378,.19),(.44,.11),(.511,.139),(.62,.07),(.72,.012)],stone,12,.45)
finish('Lantern')
slab(0,0,.93,.429,.429,.474,0xffffff);finish('Flame')

# Vertical joints separate buttresses. Inset pairs of strata form recessed ledge seams.
def crag(index):
    for b in range(6):
        a=tau*b/5+index
        x,y=(0,0) if not b else (cos(a)*.644,sin(a)*.598)
        h=0 if not b else R(-.83,-.08)
        radius=.87 if not b else R(.29,.61)
        n=13
        rnd=[R(.77,1.18) for j in range(n)]
        phase=R(0,6)
        layers=[(-2.6,1.15,.44),(-1.86,1.18,.67)]
        for i in range(3):
            z=-1.51+i*.473+R(-.07,.07)
            layers.extend([(z,1.12,.78),(z+.034,.974,.55),(z+.076,1.09,.71),(z+.1,1.14,.95)])
        layers.extend([(-.15,1.04,.91),(-.036,1.005,1),(0,.88,.97),(.012,.54,1)])
        rows=[]
        for z,d,ao in layers:
            pts=[]
            for j in range(n):
                t=tau*j/n+phase
                r=radius*d*rnd[j]*(1+.045*sin(6*z+3*t))
                pts.append((x+r*cos(t)+.115*z*sin(index),y+r*sin(t)+.07*z,h+z+radius*(.03*sin(t*6)+.062*sin(t+z))))
            rows.append(pts)
        loft(rows,[0x77747a,0x687178,0x77767b,0x727077][index],False,shade=[l[2] for l in layers])
for i in range(4):
    crag(i);finish('Karst'+str(i))
for i in range(2):
    profile(0,0,0,[(-.5,.65),(-.18,1),(.16,.94),(.47,.63),(.56,.32)],stone,8+i,chip=.28)
    finish('Scree'+str(i))
# Twisted ridged limbs and buttress roots. Save outer branch sockets for foliage.
ends=[]
def branch(p,dx,l,r,k):
    path=[];rads=[]
    side=dx.cross(V((0,0,1))).normalized()
    for j in range(11):
        t=j/10
        q=p+dx*l*t+side*(sin(t*5.7)*l*.139)+V((.11*sin(t*6),0,sin(t*4.4)*l*.075))
        path.append(q);rads.append(r*(1-.55*t+.44*(1-t)**6))
    strand(path,rads,wood,12 if k>1 else 7,.132)
    if k:
        for i in range(3 if k>1 else 2):
            a=R(-.62,.62)+i*tau/3
            new=(dx*.71+V((cos(a),sin(a),R(-.29,.66)))).normalized()
            if k==3:new.z=R(.35,.77);new.normalize()
            branch(path[10 if i==0 else random.randint(7,10)],new,l*R(.59,.78),r*.51,k-1)
    else:ends.append([q.x,q.z,-q.y])
for i in range(11):
    a=i*tau/11
    pts=[(r*cos(a+.21*sin(4*r)),r*sin(a+.21*sin(4*r)),z) for r,z in [(.17,1.37),(.44,.66),(.7,.27),(1.09,.14),(1.49,.12),(1.93,-.22)]]
    strand(pts,[.18,.221,.244,.173,.099,.018],wood,9,.113)
branch(V((0,0,-.1)),V((.15,.1,.989)),3.86,.57,3)
finish('Maple')
import json
os.makedirs('public/assets/env',exist_ok=True)
os.makedirs('work',exist_ok=True)
with open('public/assets/env/crowns.json','w') as file:json.dump([[round(v,4) for v in vec] for vec in ends],file)
# Obsidian blades, displaced cut faces, nested metallic channels.
for i in range(4):
    h=[6.48,4.27,3.59,2.36][i]
    x=[0,.69,-.69,.23][i]
    y=[0,.094,.17,-.54][i]
    w=.52 if not i else .238
    rings=[]
    for t,r in [(0,.73),(.14,1),(.78,1),(.94,.87),(1,.45)]:
        rings.append([(x+w*r*cos(a)+.27*t,y+w*r*sin(a),h*t+.37*cos(a)*t) for a in [tau*j/6+.13 for j in range(6)]])
    loft(rings,0x24253a)
    for a in [tau*j/6+.13 for j in range(6)]:
        strand([(x+w*r*cos(a)+.27*t,y+w*r*sin(a),h*t+.37*cos(a)*t) for t,r in [(.15,1.01),(.78,1.01),(.94,.88)]],.016,0xf3c364,5)
finish('Spire')
loft([[(r*cos(a)+.22*t,r*sin(a),t+.19*sin(2*a)) for a in [tau*j/5 for j in range(5)]] for t,r in [(-1,.018),(-.31,.31),(.66,.26),(1,.1)]],basalt)
finish('Shard')
for r,d,h,c in [(1,.073,.026,basalt),(.939,.012,.031,gold),(1.062,.009,.031,gold),(.885,.01,.009,stone)]:
    # Radial profile swept along a broken arc in local XZ.
    rows=[]
    for j in range(17):
        t=j/16*.482
        rows.append([((r+dr*d)*cos(t),dy*h,(r+dr*d)*sin(t)) for dr,dy in [(-.93,-1),(.93,-1),(1,-.81),(1,.81),(.93,1),(-.93,1),(-1,.81),(-1,-.81)]])
    loft(rows,c)
finish('Orbit')
# Swept tiled pavilion and tapering bronze finial.
for k in range(5):
    s=1-k*.121;z=k*2.36
    profile(0,0,z,[(0,s*3.46),(.23,s*3.4),(.33,s*2.52),(1.69,s*2.44),(1.79,s*3.36)],wood,8)
    for j in range(12):
        a=j*tau/12
        profile(2.78*s*cos(a),2.78*s*sin(a),z,[(0,.13),(1.86,.094)],red,6)
    profile(0,0,z+1.69,[(0,s*4.83),(.18,s*5.22),(.24,s*5.24),(.42,s*3.42),(.72,s*2.52),(.91,s*1.9)],tile,8)
    for j in range(8):
        a=j*tau/8+pi/8
        strand([(r*s*cos(a),r*s*sin(a),z+dz) for r,dz in [(2,.91+1.69),(3.43,2.12),(4.81,1.97),(5.49,2.32),(5.8,2.72)]],[.11,.117,.091,.06,.009],gold,6)
profile(0,0,11.89,[(0,1.29),(.81,.32),(1.32,.25),(1.39,.45),(1.46,.24),(3.83,.011)],gold,8)
finish('Pagoda')
# Tileable 2 m relief field. The files are shared across assets and read as linear data.
def bake():
    size=512
    rng=np.random.default_rng(8507)
    y,x=np.mgrid[:size,:size]
    noise=np.zeros_like(x,dtype=float)
    for freq,gain in [(5,.43),(13,.27),(27,.16),(69,.11),(162,.064),(256,.04)]:
        grid=rng.normal(size=(freq,freq))
        u,v=x*freq/size,y*freq/size
        i,j=u.astype(int),v.astype(int)
        u,v=u-i,v-j
        u=u*u*(3-2*u);v=v*v*(3-2*v)
        a=grid[j,i]*(1-u)+grid[j,(i+1)%freq]*u
        b=grid[(j+1)%freq,i]*(1-u)+grid[(j+1)%freq,(i+1)%freq]*u
        noise+=gain*(a*(1-v)+b*v)
    def write(name,data):
        img=bpy.data.images.new(name,width=size,height=size,alpha=False,float_buffer=False)
        img.colorspace_settings.name='Non-Color'
        img.pixels.foreach_set(np.clip(np.dstack((*data,np.ones_like(x))),0,1).astype(np.float32).reshape(-1))
        img.file_format='PNG';img.filepath_raw=os.path.abspath('public/assets/env/'+name+'.png');img.save()
    rough=.76+noise*.19
    height=noise-np.maximum(0,-noise-.55)*1.28
    dx,dy=[(np.roll(height,1,axis=k)-np.roll(height,-1,axis=k))*.99 for k in [1,0]]
    length=np.sqrt(1+dx*dx+dy*dy)
    write('relief',[.5+.5*dx/length,.5+.5*dy/length,.5+.5/length])
    write('weather',[1-np.maximum(0,-noise-.46)*.36,rough,np.clip(.53+noise*.42,0,1)])
bake()
# Stable indexed geometry, vertex pigments and occlusion retained by the exporter.
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=os.path.abspath('work/sanctuary.glb'),export_vertex_color='ACTIVE',export_animations=False,export_yup=True)
