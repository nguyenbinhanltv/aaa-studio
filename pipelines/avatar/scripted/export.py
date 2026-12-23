"""Head and body built by scripts -> the files the workshop takes. Nothing here belongs to one character.

  Blender --background --factory-startup --python-exit-code 1 --python pipelines/avatar/scripted/export.py -- head.blend body.blend OUT [--size 4096] [--face FACE.json]

head.blend   object `Head` (skin, eyes, lashes, brows, mouth as materials) and everything else that belongs on the head
body.blend   the dressed body and the armature `Rig` in the pose of the meshes
Hidden objects and `NeckPreview` are left out. An object goes to a texture group by its custom property `group`
(hair, head, upper_body, lower_body), else by its file and height.

OUT/head.fbx, OUT/body.fbx     unrigged meshes, one UV map packed per texture group
OUT/<group>.png                the colours of that group in the packed UV map
OUT/joints.fbx                 the armature with the meshes that are not hair (for `rig.mjs bones`)
OUT/parts.json                 every loose part: name, material, group, box (the later steps find the parts by it)

FACE.json gives the vertex numbers of the lids and the lip rim of `Head` (base.py writes it for the kit's head); their
places go into parts.json for the expressions."""
import bpy,json,sys,time
from pathlib import Path
from mathutils import Matrix
GROUPS=('hair','head','upper_body','lower_body')
argv=sys.argv[sys.argv.index('--')+1:];head,body,out=[Path(a).resolve() for a in argv[:3]]
size=int(argv[argv.index('--size')+1]) if '--size' in argv else 4096
out.mkdir(parents=True,exist_ok=True);bpy.ops.wm.read_factory_settings(use_empty=True);scene=bpy.context.scene


def load(path):
    with bpy.data.libraries.load(str(path)) as (src,dst):dst.objects=list(src.objects)
    found=[o for o in dst.objects if o]
    for o in found:scene.collection.objects.link(o)
    bpy.context.view_layer.update();return found


def solid(objects):
    """Drawn meshes as plain copies in world space, modifiers applied."""
    dg=bpy.context.evaluated_depsgraph_get();made=[]
    for o in objects:
        if o.type!='MESH' or o.hide_render or o.name.startswith('NeckPreview'):continue
        m=bpy.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg);m.transform(o.matrix_world)
        if o.matrix_world.determinant()<0:m.flip_normals()
        c=bpy.data.objects.new('part',m);c['part']=o.name.split('.')[0];c['group']=o.get('group','');made.append(c)
        for a in list(m.attributes):
            if a.name.startswith('.') or a.is_internal:continue
        if m.shape_keys:c.shape_key_clear()
    for c in made:scene.collection.objects.link(c)
    return made


def loose(mesh):
    parent=list(range(len(mesh.vertices)))
    def find(i):
        while parent[i]!=i:parent[i]=parent[parent[i]];i=parent[i]
        return i
    for e in mesh.edges:parent[find(e.vertices[0])]=find(e.vertices[1])
    material={}
    for f in mesh.polygons:material.setdefault(find(f.vertices[0]),{}).setdefault(f.material_index,0);material[find(f.vertices[0])][f.material_index]+=1
    parts={}
    for v in mesh.vertices:parts.setdefault(find(v.index),[]).append(v.co)
    for root,points in parts.items():
        if root not in material:raise SystemExit('Loose vertices without a face: clean the mesh first')
        slot=max(material[root],key=material[root].get);m=mesh.materials[slot] if slot<len(mesh.materials) else None
        yield dict(material=m.name.split('.')[0] if m else '',vertices=len(points),min=[min(p[i] for p in points) for i in range(3)],max=[max(p[i] for p in points) for i in range(3)])


def select(objects):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:o.hide_set(False);o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]


def stretched(mesh,layer):
    """Faces of the UV islands that have almost no area or are drawn out into a line: they cannot carry a picture."""
    uv=[tuple(d.uv) for d in layer.data];loops=[l.vertex_index for l in mesh.loops];parent={}
    def find(k):
        while parent.setdefault(k,k)!=k:parent[k]=parent[parent[k]];k=parent[k]
        return k
    key=lambda l:(loops[l],round(uv[l][0],5),round(uv[l][1],5))
    for f in mesh.polygons:
        first=find(key(f.loop_start))
        for l in f.loop_indices:parent[find(key(l))]=first;first=find(first)
    islands={}
    for f in mesh.polygons:
        c=[uv[l] for l in f.loop_indices];area=abs(sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(c,c[1:]+c[:1])))/2
        e=islands.setdefault(find(key(f.loop_start)),[0,0,[]]);e[0]+=area;e[1]+=f.area;e[2].append(f.index)
    rate=sorted(e[0]/e[1] for e in islands.values() if e[1]>0);usual=rate[len(rate)//2] if rate else 0
    # one collapsed island in a map of good ones, or a map where most islands are collapsed
    whole=sum(e[0] for e in islands.values())/max(1e-12,sum(e[1] for e in islands.values()));floor=max(usual,whole)*.02
    return [i for e in islands.values() if e[0]<=max(1e-9,floor*e[1]) for i in e[2]]


def pack(objects):
    """One new UV map per object, all of a group's islands in one square, the same texel size everywhere."""
    for o in objects:
        layers=o.data.uv_layers
        if not layers:
            select([o]);layers.new(name='Source');bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
            bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.002);bpy.ops.object.mode_set(mode='OBJECT')
        source=layers.active;source.name='Source';extra=[u.name for u in layers if u.name!='Source']
        for name in extra:layers.remove(layers[name])
        new=layers.new(name='UVMap',do_init=True);layers.active=new;new.active_render=True
        flat=stretched(o.data,new)
        if flat:
            select([o]);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='DESELECT');bpy.ops.object.mode_set(mode='OBJECT')
            for i in flat:o.data.polygons[i].select=True
            bpy.ops.object.mode_set(mode='EDIT');bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.002);bpy.ops.object.mode_set(mode='OBJECT')
            print('NEW UV for',len(flat),'faces of',o['part'],'(no area of their own in the source map)')
    select(objects);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale();bpy.ops.uv.pack_islands(rotate=True,margin_method='FRACTION',margin=6/size,shape_method='AABB',merge_overlap=False)
    bpy.ops.object.mode_set(mode='OBJECT')


def bake(objects,name):
    """Base colours (picture or plain) of every material into one picture in the packed map."""
    image=bpy.data.images.new(name,size,size,alpha=False);image.generated_color=(.5,.5,.5,1);done={}
    for o in objects:
        for slot in o.material_slots:
            m=slot.material
            if m is None:raise SystemExit(o['part']+' has a face without a material')
            if m.name not in done:
                base=(.8,.8,.8,1);picture=None;shader=next((n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None) if m.use_nodes else None
                if shader:
                    entry=shader.inputs['Base Color'];base=tuple(entry.default_value)
                    if entry.is_linked:
                        node=entry.links[0].from_node
                        if node.type!='TEX_IMAGE' or not node.image:raise SystemExit(m.name+': Base Color must be a plain colour or one picture')
                        picture=node
                n=bpy.data.materials.new('bake_'+m.name);n.use_nodes=True;t=n.node_tree;t.nodes.clear()
                glow=t.nodes.new('ShaderNodeEmission');end=t.nodes.new('ShaderNodeOutputMaterial');t.links.new(glow.outputs[0],end.inputs['Surface']);glow.inputs['Color'].default_value=base
                if picture:
                    tex=t.nodes.new('ShaderNodeTexImage');tex.image,tex.interpolation,tex.extension=picture.image,picture.interpolation,picture.extension
                    uv=t.nodes.new('ShaderNodeUVMap');uv.uv_map='Source';t.links.new(uv.outputs[0],tex.inputs[0]);t.links.new(tex.outputs['Color'],glow.inputs['Color'])
                target=t.nodes.new('ShaderNodeTexImage');target.image=image;t.nodes.active=target;done[m.name]=n
            slot.material=done[m.name]
    copies=[]
    for o in objects:c=o.copy();c.data=o.data.copy();scene.collection.objects.link(c);copies.append(c)
    select(copies);bpy.ops.object.join();whole=bpy.context.view_layer.objects.active
    scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=1;scene.cycles.use_denoising=False;scene.render.bake.margin=8
    bpy.ops.object.bake(type='EMIT',use_clear=False);bpy.data.objects.remove(whole,do_unlink=True)
    image.filepath_raw=str(out/f'{name}.png');image.file_format='PNG';image.save()


def write(objects,name,types={'MESH'}):
    select(objects);bpy.ops.export_scene.fbx(filepath=str(out/name),use_selection=True,object_types=types,add_leaf_bones=False,bake_anim=False,mesh_smooth_type='OFF')


started=time.time();on_head=solid(load(head));face={}
if '--face' in argv:
    ids=json.load(open(argv[argv.index('--face')+1]));v=next(o for o in on_head if o['part']=='Head').data.vertices
    face={k:[list(v[i].co) for i in n] if isinstance(n,list) else list(v[n].co) for k,n in ids.items()}
on_body=load(body);rig=next((o for o in on_body if o.type=='ARMATURE'),None);on_body=solid(on_body)
if not rig:raise SystemExit('body.blend has no armature')
hips=next((rig.matrix_world@b.head_local).z for b in rig.data.bones if b.name.lower()=='hips')
groups={g:[] for g in GROUPS};parts=[]
for source,objects in (('head',on_head),('body',on_body)):
    for o in objects:
        z=[v.co.z for v in o.data.vertices];middle=(min(z)+max(z))/2
        g=o['group'] or ('head' if o['part']=='Head' else 'hair' if source=='head' else 'upper_body' if middle>hips+.06 else 'lower_body')
        if g not in groups:raise SystemExit(f"{o['part']}: unknown group {g}")
        o['group']=g;groups[g].append(o);parts+=[dict(name=o['part'],source=source,group=g,**p) for p in loose(o.data)]
for g,objects in groups.items():
    if not objects:raise SystemExit('Nothing in the texture group '+g)
    pack(objects);bake(objects,g);plain=bpy.data.materials.new(g)
    for o in objects:
        o.data.uv_layers.remove(o.data.uv_layers['Source']);o.data.materials.clear();o.data.materials.append(plain);o.data.polygons.foreach_set('material_index',[0]*len(o.data.polygons))
for source in ('head','body'):
    for i,o in enumerate(o for g in GROUPS for o in groups[g] if o in (on_head if source=='head' else on_body)):o.name=o.data.name=f"{source}_{i:03}_{o['part']}"
write(on_head,'head.fbx');write(on_body,'body.fbx')
rig.hide_set(False);rig.data.pose_position='REST';write([rig,*groups['head'],*on_body],'joints.fbx',{'ARMATURE','MESH'})
(out/'parts.json').write_text(json.dumps(dict(parts=parts,face=face,groups={g:sum(len(p.vertices)-2 for o in objects for p in o.data.polygons) for g,objects in groups.items()}),indent=1))
print('EXPORTED',{g:sum(len(p.vertices)-2 for o in objects for p in o.data.polygons) for g,objects in groups.items()},'parts',len(parts),'in',round(time.time()-started,1),'s')
