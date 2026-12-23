"""The prepared texture groups with the pictures of export.py.
  Blender --background --factory-startup --python-exit-code 1 --python pipelines/avatar/scripted/textured.py -- JOBS.json
JOBS.json: [{"id":"hair","fbx":".../hair.fbx","png":".../hair.png","out":".../hair-textured.fbx"}]"""
import bpy,json,sys
for job in json.load(open(sys.argv[-1])):
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.fbx(filepath=job['fbx'],use_anim=False)
    meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
    m=bpy.data.materials.new(job['id']);m.use_nodes=True;t=m.node_tree;n=t.nodes.new('ShaderNodeTexImage');n.image=bpy.data.images.load(job['png'])
    t.links.new(n.outputs['Color'],next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED').inputs['Base Color'])
    for o in meshes:
        if len(o.data.uv_layers)!=1:raise SystemExit(f"{job['id']}: {len(o.data.uv_layers)} UV maps, expected the packed one")
        o.data.materials.clear();o.data.materials.append(m)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.fbx(filepath=job['out'],use_selection=True,object_types={'MESH'},path_mode='COPY',embed_textures=True,mesh_smooth_type='OFF',bake_anim=False)
    print('TEXTURED',job['id'],len(meshes))
