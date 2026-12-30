"""Fixed orthographic cameras and cel shading for a scripted head or body. The same pictures on every machine.

  Blender --background FILE.blend --python-exit-code 1 --python pipelines/avatar/scripted/render.py -- OUT --frame head|face|body|figure
          [--recipe RECIPE.json] [--views front,left,...] [--pictures FOLDER] [--size 768] [--color-only|--clay-only]

Works without a GPU (Cycles on the CPU): Codex runs commands where Blender finds no graphics card. Hidden objects are not
drawn. A material shows the Base Color of its Principled node (plain or one picture). Custom properties of a material:
outline=0 (no dark edge), shade=[r,g,b] (colour multiplier in shadow). `pictures` in the recipe sets the frame, so that a
picture and its camera match (see compare.py). OUT/<clay|color>_<view>.png
--pictures: the views in SELDOM are rendered only when FOLDER holds a drawing of that angle.
`face` is a close-up of eyes, nose and mouth without the dark edge: the finished file has none, so lines that show here are paint
or form. OUT/face_<view>.png and OUT/face.json, where it stands (metres), for compare.py."""
import bpy,sys,math,json,time
from mathutils import Vector,Matrix
from pathlib import Path
HEAD={'front':(0,0),'left30':(30,0),'left34':(34,0),'left45':(45,0),'left60':(60,0),'left75':(75,0),'left':(90,0),'right45':(-45,0),'right':(-90,0),'back':(180,0),'above':(0,35),'above45L':(45,35),'above45R':(-45,35),'top':(0,89.9)}
FACE={v:HEAD[v] for v in('front','left30','left34','left45','left60','left75','left','right45','right')}   # some faults show only between the usual angles
SELDOM={'head':('left34','left75'),'face':('left30','left60')}
BODY={'front':(0,0),'left':(90,0),'right':(-90,0),'back':(180,0),'left45':(45,0),'right45':(-45,0),'back45L':(135,0),'back45R':(-135,0),'above45L':(45,35),'below':(20,-25)}
# metres across the picture, height of its middle, depth of the middle, pixels, edge in metres
FRAMES={'head':[.4389,1.5571,.027,768,.0007],'face':[.15,1.558,-.045,768,0],'body':[1.6716,.7771,.02,1024,.0013],'figure':[1.86,.88,.02,1024,.0013]}


def frame_of(name,recipe):
    """SPAN, CZ from the front picture: its size in pixels, metres per pixel and one row whose height is known."""
    f=list(FRAMES[name]);p=(recipe or {}).get('pictures',{}).get(name)
    if name=='face' and recipe and 'face' in recipe:f[1]=recipe['face']['iris']['centre'][1]/1000-.027
    if p:f[0]=p['size']*p['metres_per_pixel'];f[1]=p['row'][1]+(p['row'][0]-p['size']/2)*p['metres_per_pixel']
    return f


if __name__=='__main__':
    a=sys.argv[sys.argv.index('--')+1:];out=Path(a[0]);out.mkdir(parents=True,exist_ok=True);opt=lambda k,d:a[a.index(k)+1] if k in a else d
    frame=opt('--frame','head');VIEWS={'head':HEAD,'face':FACE}.get(frame,BODY);SPAN,CZ,CY,size,EDGE=frame_of(frame,json.load(open(opt('--recipe',None))) if '--recipe' in a else None);pics=Path(opt('--pictures','.'));names=opt('--views',','.join(v for v in VIEWS if v not in SELDOM.get(frame,()) or (pics/f'head-{v}.png').exists())).split(',')
    if '--recipe' in a:   # a picture drawn from another height than the usual 35 degrees
        for v,e in json.load(open(opt('--recipe',None))).get('pictures',{}).get(frame,{}).get('elevation',{}).items():VIEWS[v]=(VIEWS[v][0],e)
    size=int(opt('--size',size));modes=['clay','color'];modes=['color'] if '--color-only' in a or frame=='face' else ['clay'] if '--clay-only' in a else modes
    sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=16;sc.cycles.use_denoising=False;sc.cycles.max_bounces=0;sc.cycles.transparent_max_bounces=12;sc.render.use_persistent_data=True
    sc.render.film_transparent=True;sc.render.resolution_x=sc.render.resolution_y=size;sc.render.resolution_percentage=100;sc.view_settings.view_transform='Standard';sc.view_settings.look='None';sc.view_settings.exposure=0;sc.view_settings.gamma=1
    sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA'
    for o in list(sc.objects):
        if o.type!='MESH':bpy.data.objects.remove(o)
    cam=bpy.data.objects.new('FixedCam',bpy.data.cameras.new('FixedCam'));sc.collection.objects.link(cam);sc.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=SPAN;cam.data.clip_end=10
    lamps=[]
    def shader(m,clay):
        t=m.node_tree;base=(.62,.62,.64,1);img=None
        b=next((x for x in t.nodes if x.type=='BSDF_PRINCIPLED'),None)
        if b and not clay:
            i=b.inputs['Base Color'];base=tuple(i.default_value)
            if i.is_linked and i.links[0].from_node.type=='TEX_IMAGE':img=(i.links[0].from_node.image,i.links[0].from_node.interpolation)
        n=bpy.data.materials.new('R_'+m.name);n.use_nodes=True;t=n.node_tree;t.nodes.clear();N=t.nodes.new;L=t.links.new
        geo=N('ShaderNodeNewGeometry');dot=N('ShaderNodeVectorMath');dot.operation='DOT_PRODUCT';L(geo.outputs['Normal'],dot.inputs[0]);lamps.append(dot.inputs[1])
        r=N('ShaderNodeMapRange');r.interpolation_type='SMOOTHSTEP';L(dot.outputs['Value'],r.inputs['Value'])
        r.inputs['From Min'].default_value,r.inputs['From Max'].default_value=(-.9,1) if clay else (.02,.16)
        mix=N('ShaderNodeMix');mix.data_type='RGBA';L(r.outputs['Result'],mix.inputs[0])
        sh=(.08,.08,.10) if clay else tuple(m.get('shade',(.66,.52,.55)))
        if img:
            tx=N('ShaderNodeTexImage');tx.image,tx.interpolation=img;L(tx.outputs['Color'],mix.inputs[7]);mu=N('ShaderNodeMix');mu.data_type='RGBA';mu.blend_type='MULTIPLY';mu.inputs[0].default_value=1;L(tx.outputs['Color'],mu.inputs[6]);mu.inputs[7].default_value=(*sh,1);L(mu.outputs[2],mix.inputs[6])
        else:mix.inputs[7].default_value=base;mix.inputs[6].default_value=(base[0]*sh[0],base[1]*sh[1],base[2]*sh[2],1)
        e=N('ShaderNodeEmission');L(mix.outputs[2],e.inputs['Color']);o=N('ShaderNodeOutputMaterial');L(e.outputs[0],o.inputs['Surface']);return n
    line=bpy.data.materials.new('R_line');line.use_nodes=True;t=line.node_tree;t.nodes.clear();g=t.nodes.new('ShaderNodeNewGeometry');x=t.nodes.new('ShaderNodeMixShader');e=t.nodes.new('ShaderNodeEmission');e.inputs['Color'].default_value=(.018,.012,.014,1);tr=t.nodes.new('ShaderNodeBsdfTransparent');o_=t.nodes.new('ShaderNodeOutputMaterial')
    t.links.new(g.outputs['Backfacing'],x.inputs[0]);t.links.new(e.outputs[0],x.inputs[1]);t.links.new(tr.outputs[0],x.inputs[2]);t.links.new(x.outputs[0],o_.inputs['Surface'])
    meshes=[o for o in sc.objects if o.type=='MESH' and not o.hide_render];dg=bpy.context.evaluated_depsgraph_get();hull=[];mats={};slots=[]
    for o in meshes:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));me.transform(o.matrix_world);keep={i for i,m in enumerate(me.materials) if (m is None or m.get('outline',1)) and EDGE}
        off=[v.co+v.normal*EDGE for v in me.vertices];fs=[tuple(reversed(p.vertices)) for p in me.polygons if p.material_index in keep]
        if fs:
            h=bpy.data.meshes.new('hull');h.from_pydata([tuple(c) for c in off],[],fs);h.materials.append(line);ho=bpy.data.objects.new('hull_'+o.name,h);sc.collection.objects.link(ho);hull.append(ho)
        for i,sl in enumerate(o.material_slots):
            if sl.material is None:sl.material=bpy.data.materials.new('none');sl.material.use_nodes=True
            slots.append((o,i,sl.material))
        if not o.material_slots:
            m=bpy.data.materials.new('none');m.use_nodes=True;o.data.materials.append(m);slots.append((o,0,m))
    made={k:{m.name:shader(m,k=='clay') for _,_,m in slots} for k in modes}
    t0=time.time()
    for k in modes:
        for o,i,m in slots:o.material_slots[i].material=made[k][m.name]
        for h in hull:h.hide_render=k=='clay'
        for v in names:
            yaw,el=[math.radians(q) for q in VIEWS[v]];d=Vector((math.sin(yaw)*math.cos(el),-math.cos(yaw)*math.cos(el),math.sin(el)))
            r=Vector((math.cos(yaw),math.sin(yaw),0));u=d.cross(r).normalized();lamp=(d*.62+r*-.30+u*.72).normalized()
            for l in lamps:l.default_value=lamp
            cam.matrix_world=Matrix(((r.x,u.x,d.x,d.x*3),(r.y,u.y,d.y,d.y*3+CY),(r.z,u.z,d.z,d.z*3+CZ),(0,0,0,1)))
            sc.render.filepath=str(out/f"{'face' if frame=='face' else k}_{v}.png");bpy.ops.render.render(write_still=True)
    if frame=='face':(out/'face.json').write_text(json.dumps(dict(span=SPAN,height=CZ,depth=CY,head_depth=FRAMES['head'][2],yaw={v:VIEWS[v][0] for v in names})))
    print('RENDERED',len(names)*len(modes),'pictures in',round(time.time()-t0,1),'s ->',out)
