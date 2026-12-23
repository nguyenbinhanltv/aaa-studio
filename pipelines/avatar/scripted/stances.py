"""Four stances of a rigged character on one sheet, to see where weights pinch or tear: arms down, elbows and a knee bent, arms up
with a turn, sitting; each from the front and from behind. Every stance is reached in 2/3 second and then held for one, with the
springs and colliders of the VRM Add-on running, so hair hangs and legs push the skirt as they do in the app.

  Blender --background work/character.blend --disable-autoexec --python-exit-code 1 --python pipelines/avatar/scripted/stances.py -- OUT.png"""
import bpy,sys,math,tempfile
import numpy as np
from pathlib import Path
from mathutils import Vector,Matrix,Quaternion
out=Path(sys.argv[sys.argv.index('--')+1]).resolve();out.parent.mkdir(parents=True,exist_ok=True);sc=bpy.context.scene;rig=next(o for o in bpy.data.objects if o.type=='ARMATURE');W,H=480,720
for o in list(bpy.data.objects):
    if o.type in('LIGHT','CAMERA'):bpy.data.objects.remove(o)
for m in bpy.data.materials:   # the plain picture of every material, softly lit
    im=next((n.image for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image),None) if m.node_tree else None
    if not im:continue
    t=m.node_tree;t.nodes.clear();a,b,c=[t.nodes.new('ShaderNode'+n) for n in('TexImage','BsdfDiffuse','OutputMaterial')];a.image=im;t.links.new(a.outputs['Color'],b.inputs['Color']);t.links.new(b.outputs[0],c.inputs['Surface'])
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=12;sc.cycles.use_denoising=False;sc.render.use_persistent_data=True;sc.render.resolution_x,sc.render.resolution_y,sc.render.resolution_percentage=W,H,100;sc.render.image_settings.file_format='PNG';sc.view_settings.view_transform='Standard'
sc.world=w=bpy.data.worlds.new('Stances');w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.75,.75,.78,1);w.node_tree.nodes['Background'].inputs[1].default_value=.7
sun=bpy.data.objects.new('Sun',bpy.data.lights.new('Sun','SUN'));sun.data.energy=2.2;sun.rotation_euler=(math.radians(50),0,math.radians(-35));cam=bpy.data.objects.new('Cam',bpy.data.cameras.new('Cam'));cam.data.type='ORTHO';sc.camera=cam
for o in(sun,cam):sc.collection.objects.link(o)
X,Y,Z=(1,0,0),(0,1,0),(0,0,1)
STANCES={
 'down':[('upper_arm.L',Y,68),('upper_arm.R',Y,-68)],
 'bent':[('upper_arm.L',Y,40),('upper_arm.R',Y,-40),('lower_arm.L',Z,-95),('lower_arm.R',Z,95),('upper_leg.L',X,-75),('lower_leg.L',X,85)],
 'up':[('upper_arm.L',Y,-60),('upper_arm.R',Y,60),('head',Z,30),('spine',Z,20),('upper_leg.R',X,35),('lower_leg.R',X,40)],
 'sit':[('upper_arm.L',Y,60),('upper_arm.R',Y,-60),('upper_leg.L',X,-88),('upper_leg.R',X,-88),('lower_leg.L',X,88),('lower_leg.R',X,88)]}
tall=max((o.matrix_world@Vector(c)).z for o in bpy.data.objects if o.type=='MESH' and not o.hide_render for c in o.bound_box);cam.data.ortho_scale=tall*1.35;tiles=[]
spring=getattr(rig.data,'vrm_addon_extension',None);spring=spring.spring_bone1 if spring and len(spring.spring_bone1.springs) else None
if spring:spring.enable_animation=True
with tempfile.TemporaryDirectory() as tmp:
    for name,turns in STANCES.items():
        for p in rig.pose.bones:p.rotation_mode='QUATERNION';p.rotation_quaternion=(1,0,0,0);p.location=(0,0,0)
        goal={bone:Matrix.Rotation(math.radians(deg),3,rig.pose.bones[bone].bone.matrix_local.to_3x3().inverted()@Vector(axis)).to_quaternion() for bone,axis,deg in turns}
        if spring:bpy.context.view_layer.update();bpy.ops.vrm.reset_spring_bone1_animation_state(armature_object_name=rig.name)
        for k in range(1,101) if spring else (40,):
            if k<=40:
                for bone,q in goal.items():rig.pose.bones[bone].rotation_quaternion=Quaternion().slerp(q,k/40)
            bpy.context.view_layer.update()
            if spring:bpy.ops.vrm.update_spring_bone1_animation(delta_time=1/60)
        for yaw,pitch in((25,5),(200,10)):
            y,q=math.radians(yaw),math.radians(pitch);d=Vector((math.sin(y)*math.cos(q),-math.cos(y)*math.cos(q),math.sin(q)));cam.location=Vector((0,0,tall*.55))+d*6;cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler();sc.render.filepath=f'{tmp}/{name}{yaw}.png';bpy.ops.render.render(write_still=True)
            i=bpy.data.images.load(sc.render.filepath);a=np.empty(W*H*4,'f');i.pixels.foreach_get(a);tiles.append(a.reshape(H,W,4))
sheet=np.vstack([np.hstack(tiles[1::2]),np.hstack(tiles[::2])]);i=bpy.data.images.new('Sheet',sheet.shape[1],sheet.shape[0]);i.pixels.foreach_set(sheet.ravel());i.filepath_raw=str(out);i.file_format='PNG';i.save();print('STANCES','with springs' if spring else 'without springs',list(STANCES),'->',out)
