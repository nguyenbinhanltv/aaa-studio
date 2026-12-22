"""Bones, weights and colliders for the hair and the cloth that sway, from named parts. Run after `rig.mjs weights`.

  Blender --background work/weighted.blend --disable-autoexec --python-exit-code 1 --python pipelines/avatar/scripted/sway.py -- CHARACTER_FOLDER RECIPE.json

RECIPE.json, all lengths in the metres of the build:
  "sway": {
    "hair": [ {"name":"side_L","parts":["Hair_Long_L"],"joints":3,"root":1.60},          one chain down the middle of these parts
              {"name":"back","parts":["Hair_Bob"],"around":8,"joints":2,"root":1.60} ],   chains side by side around the head,
                                                                                          blended, so neighbours never open a gap
    "skirt": {"kind":"skirt","parts":["Skirt"],"around":10,"joints":3,"root":0.9,"bone":"hips"} }     any other name is one cloth
Optional per entry: stiffness, gravityPower, dragForce, hitRadius, loose (how far below `root` it starts to give, metres).
Parts of the hair that no entry names stay fixed to the head.
A cloth of kind `skirt` gets a capsule in each thigh and a wall for each chain (apply-skirt-colliders.py, run next), so the legs push it.
Writes work/scripted/sway-start.blend (swaying parts bound, colliders and MToon set), spring-config.json, sway.json, skirt-config.json."""
import bpy,sys,json,math,uuid,importlib.util
from pathlib import Path
from mathutils import Vector
HERE=Path(__file__).resolve().parent;REPO=HERE.parents[2];sys.path.insert(0,str(HERE))
import named_parts as np_
from soft_joints import soften
folder,recipe=[Path(a).resolve() for a in sys.argv[sys.argv.index('--')+1:][:2]];recipe=np_.read(recipe);work=folder/'work';note=work/'scripted'
def module(n,p):
    s=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
module('spring_setup',REPO/'pipelines/avatar/spring-setup.py').enable_vrm()
rig=next(o for o in bpy.data.objects if o.type=='ARMATURE');rows=np_.read(note/'parts.json');head=bpy.data.objects['Head']
joint=lambda n:rig.matrix_world@rig.data.bones[n].head_local
build=Vector((0,0,0));skin=np_.box([head.matrix_world@v.co for v in head.data.vertices]);mine=[r for r in rows if r['group']=='head']
base=[min(r['min'][i] for r in mine) for i in range(3)];SCALE=(skin[1][2]-skin[0][2])/(max(r['max'][2] for r in mine)-base[2]);high=lambda z:(z-base[2])*SCALE+skin[0][2]


def hair_mesh():
    """The hair where the user placed it. `finish` takes it out of the project, so it is kept for the next run."""
    kept=note/'hair.blend';before=set(bpy.data.objects)
    p=json.load(open(folder/'project.json',encoding='utf-8'))
    if any(a['role']=='hair' for a in p['assets']) and (p['mode']!='assembled' or p.get('workflow',{}).get('attachHair')):
        module('import_models',REPO/'pipelines/avatar/charakit-project/import_models.py').import_models(folder/'project.json',{'hair'})
        found=[o for o in set(bpy.data.objects)-before if o.type=='MESH']
        if len(found)!=1:raise SystemExit(f'{len(found)} hair meshes in the project, expected one')
        o=found[0];bpy.context.view_layer.update();o.data.transform(o.matrix_world);o.parent=None;o.matrix_world.identity()
        bpy.data.libraries.write(str(kept),{o})
    else:
        with bpy.data.libraries.load(str(kept)) as (src,dst):dst.objects=src.objects[:1]
        o=dst.objects[0]
    for c in list(o.users_collection):c.objects.unlink(o)
    bpy.context.scene.collection.objects.link(o);o.name=o.data.name='Hair';o['charakitRole']='hair';return o


smooth=lambda t:(lambda x:x*x*(3-2*x))(max(0,min(1,t)))
def along(z,heights,names,anchor,loose):
    """Weights down one chain: the anchor above the first joint, then from joint to joint."""
    if z>=heights[0]-loose:
        t=smooth((z-heights[0]+loose)/max(1e-6,loose+.02));w={anchor:t,names[0]:1-t};return {k:v for k,v in w.items() if v>0}
    for i,n in enumerate(names):
        if z>=heights[i+1] or i==len(names)-1:
            t=max(0,min(1,(heights[i]-z)/max(1e-6,heights[i]-heights[i+1])))
            if i+1<len(names) and t>.5:return {n:1.5-t,names[i+1]:t-.5}
            if i>0 and t<.5:return {names[i-1]:.5-t,n:.5+t}
            return {n:1}


sway=dict(recipe.get('sway',{}));locks=sway.pop('hair',[]);chains=[];bones=[]
def swing(obj,entries,anchor,prefix,fixed):
    """Adds the chains of `entries` to one object and returns its weights."""
    world=[obj.matrix_world@v.co for v in obj.data.vertices];weights=[None]*len(world);report=[];found=np_.named(obj,fixed)
    for e in entries:
        points=[i for r,part in found if any(r['name'].startswith(p) for p in e['parts']) for i in part]
        if not points:raise SystemExit(f"{e['name']}: no part is called {e['parts']}")
        n=e.get('joints',2);low=min(world[i].z for i in points);top=min(high(e['root']),max(world[i].z for i in points)-.01) if 'root' in e else max(world[i].z for i in points)-.03
        heights=[top+(low-top)*i/n for i in range(n+1)];hang=e.get('bone',anchor);loose=e.get('loose',.02)*SCALE;around=e.get('around',1);ways=[]
        middle=joint(hang) if hang!='head' else Vector([(a+b)/2 for a,b in zip(*skin)])
        turn=lambda p:math.atan2(p.x-middle.x,-(p.y-middle.y))   # 0 in front, towards her left
        if around>1:
            angles=sorted(turn(world[i]) for i in points if world[i].z<=top);gaps=[(b-a,b) for a,b in zip(angles,angles[1:]+[angles[0]+2*math.pi])];gap,start=max(gaps)
            closed=gap<math.radians(40);start=start if not closed else 0;arc=2*math.pi if closed else 2*math.pi-gap
            at=[start+arc*(k+(0 if closed else .5))/around for k in range(around)]
        else:closed=False;at=[None]
        for k,a in enumerate(at):
            line=[]
            for z in heights:
                near=[i for i in points if abs(world[i].z-z)<max(.02,(top-low)/n*.35)] or sorted(points,key=lambda i:abs(world[i].z-z))[:12]
                if a is not None:near=sorted(near,key=lambda i:abs((turn(world[i])-a+math.pi)%(2*math.pi)-math.pi))[:max(6,len(near)//around)]
                c=sum((world[i] for i in near),Vector())/len(near);line.append(Vector((c.x,c.y,z)))
            tag=f"{prefix}_{e['name']}"+(f'_{k+1:02}' if around>1 else '');names=[f'{tag}_{i+1}' for i in range(n)];bones.append((names,line,hang));ways.append(names)
            chains.append(dict(name=tag.lower(),bones=names,stiffness=e.get('stiffness',1.0),gravityPower=e.get('gravityPower',.1),dragForce=e.get('dragForce',.4),hitRadius=e.get('hitRadius',.012),colliderGroups=e.get('colliders',['Head','Chest'] if prefix=='Hair' else [])))
        for i in points:
            if around==1:weights[i]=along(world[i].z,heights,ways[0],hang,loose);continue
            t=((turn(world[i])-at[0])%(2*math.pi))/(arc/around)
            if not closed:t=0 if t>around+.5 else min(t,around-1)
            a=int(t)%around;b=(a+1)%around if closed else min(a+1,around-1);w={}
            for j,f in((a,1-(t-int(t))),(b,t-int(t))):
                for name,v in along(world[i].z,heights,ways[j],hang,loose).items():w[name]=w.get(name,0)+v*f
            weights[i]=w
        report.append(dict(name=e['name'],chains=len(at),vertices=len(points)))
    if any(w is None for w in weights):
        rest={anchor:1};weights=[w or rest for w in weights]
    return weights,report


soft={o.name:soften(rig,o,SCALE) for o in bpy.data.objects if o.type=='MESH' and o.find_armature()==rig and o.vertex_groups.get('upper_leg.L')}
hair=hair_mesh();targets=[];said={}
w,said['hair']=swing(hair,locks,'head','Hair',[r for r in rows if r['group']=='hair']);painted=[(hair,w)]
hair_chains=[c['name'] for c in chains]
targets.append(dict(mesh='Hair',source='hair',mode='spring',chains=hair_chains) if hair_chains else dict(mesh='Hair',source='hair',mode='fixed',reason='The recipe names no hair that sways'))
for id,e in sway.items():
    o=next((o for o in bpy.data.objects if o.name.startswith('Spring_') and o.name.endswith('_'+id)),None)
    if not o:raise SystemExit(f'No swaying object for {id}: run intake.mjs materials with the same recipe')
    before=len(chains);w,said[id]=swing(o,[dict(e,name=id)],e.get('bone','hips'),'Cloth',[r for r in rows if r['name'] in e['parts']]);painted.append((o,w));targets.append(dict(mesh=o.name,source=o.name,mode='spring',chains=[c['name'] for c in chains[before:]]))
bpy.ops.object.select_all(action='DESELECT');rig.hide_set(False);rig.select_set(True);bpy.context.view_layer.objects.active=rig;bpy.ops.object.mode_set(mode='EDIT');back=rig.matrix_world.inverted()
for names,line,hang in bones:
    parent=rig.data.edit_bones[hang]
    for i,n in enumerate(names):
        b=rig.data.edit_bones.new(n);b.head,b.tail=back@line[i],back@line[i+1];b.parent=parent;b.use_connect=i>0;b.use_deform=True;parent=b
bpy.ops.object.mode_set(mode='OBJECT')
for o,w in painted:
    o.vertex_groups.clear()
    for i,r in enumerate(w):
        top=sorted(r.items(),key=lambda x:-x[1])[:4];s=sum(v for _,v in top)
        for n,v in top:
            if v/s>1e-4:(o.vertex_groups.get(n) or o.vertex_groups.new(name=n)).add([i],v/s,'REPLACE')
    o.parent=rig
    if not any(m.type=='ARMATURE' for m in o.modifiers):o.modifiers.new('Armature','ARMATURE')
    next(m for m in o.modifiers if m.type=='ARMATURE').object=rig
bone1=rig.data.vrm_addon_extension.spring_bone1
def ball(label,bone,centre,r):
    c=bone1.colliders.add();c.uuid=uuid.uuid4().hex;c.node.bone_name=bone;c.shape_type=c.SHAPE_TYPE_SPHERE.identifier;c.reset_bpy_object(bpy.context,rig)
    c.shape.sphere.offset=(rig.matrix_world@rig.pose.bones[bone].matrix).inverted()@centre;c.shape.sphere.radius=r
    g=next((g for g in bone1.collider_groups if g.vrm_name==label),None)
    if not g:g=bone1.collider_groups.add();g.uuid=uuid.uuid4().hex;g.vrm_name=label
    g.colliders.add().collider_uuid=c.uuid
face=[head.matrix_world@v.co for v in head.data.vertices];lo,hi=skin;tall=hi[2]-lo[2];wide=[p for p in face if abs(p.z-(lo[2]+tall*.62))<tall*.06];half=max(abs(p.x) for p in wide)
ball('Head','head',Vector((0,(lo[1]+hi[1])/2,lo[2]+tall*.62)),half*.92);ball('Head','head',Vector((0,(lo[1]+hi[1])/2-.01,lo[2]+tall*.36)),half*.72);ball('Head','neck',joint('neck')+Vector((0,0,.03)),.042*SCALE)
ball('Chest','upperChest',joint('upperChest')+Vector((0,.01,.03)),.10*SCALE)
for s,x in(('L',1),('R',-1)):ball('Chest','shoulder.'+s,joint('upper_arm.'+s)+Vector((-.02*x,0,-.015)),.048*SCALE)
for name in('Cube','Light','Camera'):
    o=bpy.data.objects.get(name)
    if o and o.parent is None and not o.find_armature():bpy.data.objects.remove(o,do_unlink=True)
module('mtoon',REPO/'pipelines/avatar/mtoon-export.py').apply_mtoon([o for o in bpy.data.objects if o.type=='MESH' and o.find_armature()==rig])
def skirt_config():
    """What apply-skirt-colliders.py needs: the thickness of the thighs and, for each chain, the legs that can reach it."""
    skirts=[n for n,e in sway.items() if e.get('kind')=='skirt' and e.get('joints',2)>2]
    if not skirts:return None
    a,b=joint('upper_leg.L'),joint('lower_leg.L');axis=(b-a).normalized();mine=[o for o in bpy.data.objects if o.type=='MESH' and o.find_armature()==rig and o.name in soft];far=[]
    for o in mine:
        for v in o.data.vertices:
            p=o.matrix_world@v.co;t=(p-a).dot(axis)/(b-a).length
            if .35<t<.85 and p.x>0:far.append((p-a-axis*(p-a).dot(axis)).length)
    far.sort();thick=far[int(len(far)*.8)] if far else .07*SCALE;chosen=[];hit=None
    for names,line,hang in bones:
        name=next((n for n in skirts if names[0].startswith('Cloth_'+n)),None)
        if not name:continue
        half=max(abs(l[1].x) for n,l,_ in bones if n[0].startswith('Cloth_'+name));x=line[1].x;hit=sway[name].get('hitRadius',.012)
        chosen.append(dict(name=names[0][:-2].lower(),mid=names[1],end=names[2],owners=['left','right'] if abs(x)<half*.35 else ['left'] if x>0 else ['right']))
    return dict(armature=rig.name,legs=dict(left=['upper_leg.L','lower_leg.L'],right=['upper_leg.R','lower_leg.R']),body_origin=[0,joint('hips').y,0],parameters=dict(capsuleStart=.08,capsuleEnd=.95,capsuleRadius=round(thick,4),wallRadius=3,hitRadius=hit,clearance=.03),chains=chosen,straps=[],lean=2,square=0,output_blend=str(note/'skirt.blend'))
(note/'skirt-config.json').unlink(missing_ok=True);(note/'skirt.blend').unlink(missing_ok=True);plan=skirt_config()
if plan:(note/'skirt-config.json').write_text(json.dumps(plan,indent=1));print('SWAY thigh',plan['parameters']['capsuleRadius'],'chains against the legs',len(plan['chains']))
(note/'spring-config.json').write_text(json.dumps(dict(armature=rig.name,chains=chains,targets=targets)));(note/'sway.json').write_text(json.dumps(said,indent=1))
bpy.ops.wm.save_as_mainfile(filepath=str(note/'sway-start.blend'),copy=True)
print('SWAY',json.dumps(said),'softened',soft,'chains',len(chains),'bones',len(rig.data.bones))
