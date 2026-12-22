"""Parametric effect kit, +Y up at runtime. UV0 follows flow, red stores edge coverage."""
import bpy, random
from math import sin, cos, pi, tau
from pathlib import Path

bpy.ops.wm.read_factory_settings(use_empty=True)
rng = random.Random(219)
out = Path(__file__).resolve().parents[4]/'public/assets/vfx'
out.mkdir(parents=True,exist_ok=True)
verts,faces,uv,mask=[],[],[],[]
def point(x,y,z,u,v,w):
    verts.append((x,-z,y))
    uv.append((u,v))
    mask.append((w,w,w,1))
def grid(n,m,fn):
    start=len(verts)
    for i in range(n+1):
        for j in range(m+1):
            fn(i/n,j/m)
            k=start+i*(m+1)+j
            if i*j: faces.append((k-m-2,k-1,k,k-m-1))
def store(name):
    mesh=bpy.data.meshes.new('vfx_'+name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    layer=mesh.uv_layers.new()
    for loop in mesh.loops: layer.data[loop.index].uv=uv[loop.vertex_index]
    colors=mesh.color_attributes.new(name="COLOR_0",type="FLOAT_COLOR",domain="POINT")
    for i,value in enumerate(mask): colors.data[i].color=value
    for f in mesh.polygons: f.use_smooth = name!='rift_shard_cluster'
    obj=bpy.data.objects.new(mesh.name,mesh)
    bpy.context.scene.collection.objects.link(obj)
    print(mesh.name,len(verts),len(faces))
    for a in (verts,faces,uv,mask): a.clear()

for name,width,sweep in [('wide',.39,4.45),('crescent',.235,2.86)]:
    def arc(u,v):
        t=sweep*u
        s=max(.001,sin(pi*u))**.66
        # Elliptical bevel, rolled progressively about the tangent.
        x=cos(tau*v)*s*width*.5
        z=sin(tau*v)*s*.022
        bank=(u-.52)*1.09
        r=1-width*.5*s+x*cos(bank)-z*sin(bank)
        point(r*cos(t),r*sin(t),x*sin(bank)+z*cos(bank)+.075*sin(tau*u),u,.5+.5*cos(tau*v),s**.5)
    grid(96,12,arc)
    store('slash_arc_'+name)
for i in range(4):
    def spiral(u,v):
        a=i*pi/2+u*8.6+v*.95
        r=.105+.895*u**.72
        point(r*cos(a),u,r*sin(a),u,v,sin(pi*u)**.4*sin(pi*v)**.45)
    grid(64,8,spiral)
store('vortex_cone')
def dome(u,v):
    a=tau*u
    r=cos(v*pi*.4999)
    point(r*cos(a),sin(v*pi*.4999),r*sin(a),u,v,r**.4)
grid(72,22,dome)
store('shockwave_dome')
def ring(u,v):
    a=tau*u
    r=.88+.12*cos(tau*v)
    point(r*cos(a),.049+.048*sin(tau*v),r*sin(a),u,.5+.5*cos(tau*v),1)
grid(96,12,ring)
store('shockwave_ring')
for i in range(38):
    a=i*2.4
    h=rng.uniform(.19,1.0)
    w=.012+h*.079
    r=rng.uniform(.18,.94)
    lean=rng.uniform(.04,.37)
    def shard(u,v):
        t=sin(pi*u)*w+.0001
        d=r+lean*u+t*sin(v*tau)
        x=t*cos(v*tau)
        point(cos(a)*d-sin(a)*x,h*u,sin(a)*d+cos(a)*x,u,v,.92)
    grid(3,4,shard)
store('rift_shard_cluster')
for radius in (.29,.57,.84):
    def band(u,v):
        a=tau*u
        r=radius+.046*v+.017*sin(17*a)+.012*sin(31*a)
        point(r*cos(a),.009,r*sin(a),u,v,sin(pi*v)**.5)
    grid(144,5,band)
for i in range(25):
    a=i*2.4
    length=rng.uniform(.46,1)
    offsets=[rng.uniform(-.077,.077) for j in range(13)]
    def crack(u,v):
        r=.09+u*length
        t=a+offsets[round(u*12)]+(v-.5)*.041*(1-u)
        point(r*cos(t),.012,r*sin(t),u,v,1-u**3)
    grid(12,4,crack)
store('ground_crater_decal')
bpy.ops.wm.save_as_mainfile(filepath=str(Path(__file__).parent/'out/vfx_kit.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out/'vfx_meshes.glb'),export_format='GLB',export_vertex_color='ACTIVE',export_animations=False,export_yup=True)
