"""Immutable loose parts -> independent texture/spring groups -> UV restoration.
Blender --background --factory-startup --disable-autoexec --python-exit-code 1
  --python pipelines/avatar/production.py -- analyze|prepare|assemble|overview INPUT.charakit OUTPUT_DIR
Or: -- measure INPUT.fbx head|body OUTPUT.json [RX RY RZ]
All outputs go to a fresh job directory; source files are never overwritten.
"""
import contextlib
import colorsys
import importlib.util
import json
import math
import sys
from pathlib import Path
import bpy
from itertools import product
from mathutils import Matrix, Vector, Euler, kdtree, bvhtree, interpolate

ROOT=Path(__file__).resolve().parents[2]
RETURN_TOLERANCE=1e-4
# Tripo may weld nearby vertices of tiny overlapping fragments and drop a few faces.
# At most this share of a group's faces (and RECOVERY_MAX faces) is recovered from
# the nearest returned surface; beyond it the return is rejected.
RECOVERY_SHARE=0.005
RECOVERY_MAX=500
CANDIDATE_COMBINATIONS=4096


def module(name, path):
    spec=importlib.util.spec_from_file_location(name,path)
    m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m


def bounds(points):
    points=list(points)
    if not points:raise ValueError('Empty geometry')
    return [min(v[i] for v in points) for i in range(3)], [max(v[i] for v in points) for i in range(3)]


def orientation_matrix(rotation):
    """Blender XYZ degrees recorded with a source model (Tripo MCP: 0,0,-90)."""
    return Euler([math.radians(x) for x in (rotation or (0,0,0))],'XYZ').to_matrix().to_4x4()


def imported(path, rotation=None):
    """Import an FBX as parentless meshes in kit axes. Tripo MCP models face +X;
    their recorded orientation is applied here so measure/analyze/prepare agree."""
    before=set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=str(path),use_image_search=False,use_anim=False)
    bpy.context.view_layer.update()
    added=set(bpy.data.objects)-before
    meshes=sorted((o for o in added if o.type=='MESH'),key=lambda o:o.name)
    if not meshes or any(o.find_armature() or o.data.shape_keys for o in meshes):
        raise ValueError('Use unrigged geometry without shape keys')
    turn=orientation_matrix(rotation)
    for o in meshes:
        world=o.matrix_world.copy();o.parent=None;o.matrix_world=Matrix.Identity(4);o.data.transform(turn@world)
    for o in added-set(meshes):bpy.data.objects.remove(o,do_unlink=True)
    return meshes


def export(objects, path):
    if not objects:raise ValueError('No mesh to export')
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    with relative_textures():
        bpy.ops.export_scene.fbx(filepath=str(path),use_selection=True,object_types={'MESH'},use_mesh_modifiers=False,
            bake_anim=False,add_leaf_bones=False,path_mode='COPY',embed_textures=True,
            axis_forward='-Z',axis_up='Y',bake_space_transform=True,apply_scale_options='FBX_SCALE_ALL')


@contextlib.contextmanager
def relative_textures():
    """Embedding requires the COPY path mode, which also writes the absolute path of the
    copied texture (a temporary folder with the user's name). Only the relative name
    (body.fbm/<group>_basecolor.jpg) is written; the bytes are embedded either way.
    The exporter embeds one file per path, so two different images that share a file
    name get distinct names (name_2.jpg) instead of collapsing into one."""
    from io_scene_fbx import export_fbx_bin
    original=export_fbx_bin._gen_vid_path
    names,used={},set()
    def relative(img,scene_data):
        key=img.as_pointer()
        if key not in names:
            _,name=original(img,scene_data);name=name.replace(chr(92),'/')
            stem,dot,ext=name.rpartition('.')
            if not dot:stem,ext=name,''
            candidate,n=name,2
            while candidate.lower() in used:candidate=f'{stem}_{n}'+(dot+ext if dot else '');n+=1
            used.add(candidate.lower());names[key]=candidate
        return names[key],names[key]
    export_fbx_bin._gen_vid_path=relative
    try:yield
    finally:export_fbx_bin._gen_vid_path=original


def name_group_images(materials, group_id):
    """Tripo returns every group's texture as model_basecolor.jpg. FBX embeds one file per
    name, so two groups in one FBX (upper and lower body) would share one image. Each
    group's images get unique names (<group>_basecolor.jpg) and stay packed."""
    images=[]
    for mat in materials:
        if not mat or not mat.use_nodes:continue
        for node in mat.node_tree.nodes:
            if node.type=='TEX_IMAGE' and node.image and node.image not in images:images.append(node.image)
    for i,img in enumerate(images):
        if not img.packed_file:img.pack()
        suffix=Path(img.filepath_raw or img.name).suffix.lower()
        if suffix not in ('.png','.jpg','.jpeg','.webp'):suffix='.png' if img.file_format=='PNG' else '.jpg'
        stem=f'{group_id}_basecolor' if i==0 else f'{group_id}_texture{i+1}'
        img.name=stem;img.filepath_raw='//'+stem+suffix
    return [img.name for img in images]


def piece(obj, indices, name):
    """Copy whole polygons and loop UVs without touching vertex coordinates or winding."""
    index={v:i for i,v in enumerate(indices)}
    faces=[f for f in obj.data.polygons if f.vertices[0] in index]
    if not faces or any(any(v not in index for v in f.vertices) for f in faces):
        raise ValueError('Loose edges or an invalid component boundary: '+name)
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([obj.data.vertices[i].co for i in indices],[],[[index[v] for v in f.vertices] for f in faces])
    for mat in obj.data.materials:mesh.materials.append(mat)
    for dst,src in zip(mesh.polygons,faces):dst.material_index=src.material_index;dst.use_smooth=src.use_smooth
    for layer in obj.data.uv_layers:
        uv=mesh.uv_layers.new(name=layer.name)
        for dst,src in zip(mesh.polygons,faces):
            for di,si in zip(dst.loop_indices,src.loop_indices):uv.data[di].uv=layer.data[si].uv
    result=bpy.data.objects.new(name,mesh);bpy.context.scene.collection.objects.link(result);return result


def analyze(p, base, out):
    guide=module('loose_components',ROOT/'pipelines/avatar/avatar-weight-transfer/from_guide.py')
    w=p['production'];inventory=[];objects=[]
    for source in ('head','body'):
        candidate=w.get('segmented',{}).get(source) or next(c for c in w['candidates'][source] if c['id']==w['selected'][source])
        imported_meshes=imported(base/candidate['path'],candidate.get('orientation'))
        counter=0
        for obj in imported_meshes:
            for indices in guide.components(obj):
                counter+=1;name=f'{source}_{counter:05}'
                part=piece(obj,indices,name);objects.append(part)
                lo,hi=bounds(v.co for v in part.data.vertices)
                inventory.append(dict(id=name,source=source,role=source,vertices=len(part.data.vertices),
                    faces=len(part.data.polygons),quads=sum(len(f.vertices)==4 for f in part.data.polygons),min=lo,max=hi))
        for obj in imported_meshes:bpy.data.objects.remove(obj,do_unlink=True)
    if len(inventory)>4096:raise ValueError('Too many loose components; choose a cleaner candidate')
    nearest_parts(inventory,{o.name:o for o in objects})
    export(objects,out/'components.fbx')
    return dict(operation='analyze',components=inventory)


# Segmented Tripo models contain many fragments of one or two faces stacked on the
# large parts. They follow the classification of the nearest large part of the same
# source unless the classification names them.
FRAGMENT_FACES=8


def nearest_parts(inventory, objects):
    for source in ('head','body'):
        large=[c for c in inventory if c['source']==source and c['faces']>FRAGMENT_FACES]
        small=[c for c in inventory if c['source']==source and c['faces']<=FRAGMENT_FACES]
        if not large or not small:continue
        refs=[(c['id'],v.co) for c in large for v in objects[c['id']].data.vertices]
        kd=kdtree.KDTree(len(refs))
        for i,(_,co) in enumerate(refs):kd.insert(co,i)
        kd.balance()
        for c in small:
            best=min((kd.find(v.co) for v in objects[c['id']].data.vertices),key=lambda hit:hit[2])
            c['nearest']=refs[best[1]][0];c['distance']=round(best[2],6)


GROUP_COLORS={'hair':(.95,.75,.2),'head':(.95,.6,.55),'upper_body':(.3,.55,.95),'lower_body':(.35,.8,.45),'accessories':(.8,.35,.85)}


def overview(p, base, out):
    """Front, side and back sheets: large parts in distinct colors with their numbers,
    fragments in grey; after classify, a second set colored by texture group."""
    w=p['production'];lookup=inventory(p,base);by_id={c['id']:c for c in w['components']}
    # Kits analyzed before fragments were recorded get them here.
    measured=[dict(c) for c in w['components']];nearest_parts(measured,lookup)
    nearest={c['id']:dict(nearest=c['nearest'],distance=c['distance']) for c in measured if 'nearest' in c}
    scene=bpy.context.scene
    scene.render.engine='BLENDER_WORKBENCH';scene.render.resolution_x=1600;scene.render.resolution_y=1600;scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG';scene.render.film_transparent=False
    scene.display.shading.light='STUDIO';scene.display.shading.color_type='MATERIAL';scene.display.shading.show_cavity=True
    scene.world.color=(1,1,1)
    def material(name,color):
        m=bpy.data.materials.get(name) or bpy.data.materials.new(name);m.diffuse_color=(*color,1);return m
    group_of={c:g['id'] for g in w['textureGroups'] for c in g['components']}
    images=[];labels=[]
    camera=bpy.data.objects.new('OverviewCamera',bpy.data.cameras.new('OverviewCamera'));scene.collection.objects.link(camera);scene.camera=camera
    camera.data.type='ORTHO';camera.data.clip_start=.00001
    # The camera sits on the side named by the view (the kit faces -Y; +X is the character's left).
    views=[('front',Vector((0,-1,0))),('left',Vector((1,0,0))),('back',Vector((0,1,0)))]
    modes=['parts']+(['groups'] if group_of else [])
    # Head and body components keep their own model spaces, so each source has its own sheets.
    for source in ('head','body'):
        parts={cid:o for cid,o in lookup.items() if by_id[cid]['source']==source}
        if not parts:continue
        for o in lookup.values():o.hide_render=o.name not in parts
        lo,hi=map(Vector,bounds(v.co for o in parts.values() for v in o.data.vertices));center=(lo+hi)*.5;size=hi-lo
        camera.data.clip_end=max(size)*20+10
        for mode in modes:
            for i,(cid,obj) in enumerate(sorted(parts.items())):
                obj.data.materials.clear();c=by_id[cid]
                if mode=='groups':color=GROUP_COLORS.get(group_of.get(cid),(.5,.5,.5))
                elif c['faces']<=FRAGMENT_FACES:color=(.6,.6,.6)
                else:color=tuple(colorsys.hsv_to_rgb((i*0.61803)%1,.55,.95))
                obj.data.materials.append(material(f'Overview_{mode}_{cid}',color))
            for view,direction in views:
                for t in labels:bpy.data.objects.remove(t,do_unlink=True)
                labels=[]
                if mode=='parts':
                    for cid,obj in parts.items():
                        if by_id[cid]['faces']<=FRAGMENT_FACES:continue
                        curve=bpy.data.curves.new('L'+cid,'FONT');curve.body=str(int(cid.split('_')[1]));curve.size=max(size)*.014;curve.align_x='CENTER'
                        curve.materials.append(material('OverviewLabel',(0,0,0)))
                        text=bpy.data.objects.new('L'+cid,curve);scene.collection.objects.link(text);labels.append(text)
                        plo,phi=map(Vector,bounds(v.co for v in obj.data.vertices));text.location=(plo+phi)*.5+direction*max(size)
                        text.rotation_euler=direction.to_track_quat('Z','Y').to_euler()
                width=size.y if view=='left' else size.x
                camera.data.ortho_scale=max(width,size.z,1e-5)*1.08
                camera.location=center+direction*(max(size)*3+1);camera.rotation_euler=(-direction).to_track_quat('-Z','Y').to_euler()
                name=f'{mode}-{source}-{view}.png';scene.render.filepath=str(out/name);bpy.ops.render.render(write_still=True);images.append(name)
    fragments=[c for c in w['components'] if c['faces']<=FRAGMENT_FACES]
    return dict(operation='overview',images=images,nearest=nearest,large=len(w['components'])-len(fragments),fragments=len(fragments),fragmentFaces=FRAGMENT_FACES)


def inventory(p, base):
    objects=imported(base/p['production']['inventory']['path']);lookup={o.name:o for o in objects}
    expected={c['id'] for c in p['production']['components']}
    if set(lookup)!=expected:raise ValueError('Component identities changed during FBX import')
    return lookup


def guides(objects, out, prefix):
    """Orthographic front/back clay + wire guides share one framing and scale."""
    scene=bpy.context.scene
    scene.render.engine='BLENDER_WORKBENCH';scene.render.resolution_x=1024;scene.render.resolution_y=1024;scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA';scene.render.film_transparent=True
    scene.display.shading.light='STUDIO';scene.display.shading.color_type='MATERIAL'
    scene.display.shading.show_shadows=False;scene.display.shading.show_cavity=True
    scene.world.color=(1,1,1)
    all_meshes=[o for o in scene.objects if o.type=='MESH']
    hidden={o:o.hide_render for o in all_meshes}
    for o in all_meshes:o.hide_render=True
    clay=bpy.data.materials.new('GuideClay');clay.diffuse_color=(.7,.7,.7,1)
    black=bpy.data.materials.new('GuideWire');black.diffuse_color=(.05,.05,.05,1)
    lo,hi=map(Vector,bounds(v.co for o in objects for v in o.data.vertices));center=(lo+hi)*.5;size=hi-lo
    copies=[]
    for source in objects:
        obj=source.copy();obj.data=source.data.copy();scene.collection.objects.link(obj);obj.hide_render=False;obj.data.materials.clear();obj.data.materials.append(clay);copies.append(obj)
        wire=obj.copy();wire.data=obj.data.copy();scene.collection.objects.link(wire);wire.data.materials.clear();wire.data.materials.append(black)
        mod=wire.modifiers.new('Guide edges','WIREFRAME');mod.thickness=max(size)*.0006;mod.use_replace=True
        # Even offset scales thickness by 1/sin(angle); sliver triangles in segmented
        # meshes then shoot lines across the whole image.
        mod.use_even_offset=False;mod.use_relative_offset=False;copies.append(wire)
    camera=bpy.data.objects.new('GuideCamera',bpy.data.cameras.new('GuideCamera'));scene.collection.objects.link(camera);scene.camera=camera
    camera.data.type='ORTHO';camera.data.ortho_scale=max(size.x,size.z,1e-5)*1.12;camera.data.clip_start=.00001;camera.data.clip_end=max(size)*20+10
    for view,sign in [('front',-1),('back',1)]:
        camera.location=center+Vector((0,sign*(max(size)*3+1),0));camera.rotation_euler=(center-camera.location).to_track_quat('-Z','Y').to_euler()
        scene.render.filepath=str(out/f'{prefix}-{view}.png');bpy.ops.render.render(write_still=True)
    for o in copies+[camera]:bpy.data.objects.remove(o,do_unlink=True)
    for o,value in hidden.items():o.hide_render=value


# Studio's Smart UV screen limits. The MCP does not publish limits, so larger
# groups are reported and still sent; Tripo itself rejects what it cannot unwrap.
SMART_UV_TRIANGLES=80000
SMART_UV_QUADS=40000
UPLOAD_LIMIT=100*1024**2  # tripo_create_model_upload_grant accepts up to 100 MiB


def prepare(p, base, out):
    lookup=inventory(p,base);report=[];warnings=[]
    for group in p['production']['textureGroups']:
        objects=[lookup[c] for c in group['components']];name=group['id']
        faces=[f for o in objects for f in o.data.polygons]
        triangles=sum(len(f.vertices)-2 for f in faces)
        if triangles>SMART_UV_TRIANGLES or all(len(f.vertices)==4 for f in faces) and len(faces)>SMART_UV_QUADS:
            warnings.append(f'{name}: {triangles} triangles exceeds the Studio Smart UV limit; check the UV result')
        export_texture_group(objects,name,out/f'{name}.fbx');guides(objects,out,name)
        if (out/f'{name}.fbx').stat().st_size>UPLOAD_LIMIT:raise ValueError('Tripo upload exceeds 100 MiB: '+name)
        report.append(dict(id=name,file=f'{name}.fbx',front=f'{name}-front.png',back=f'{name}-back.png',triangles=triangles))
    for w in warnings:print('WARNING',w,file=sys.stderr)
    return dict(operation='prepare',groups=report,warnings=warnings)


def export_texture_group(objects, name, path):
    """One mesh object with one material per texture upload; retain disconnected
    parts and geometry. Tripo keeps every uploaded material as its own small
    texture, so the per-part materials of a segmented model are replaced here."""
    before=set(bpy.data.objects);before_meshes=set(bpy.data.meshes);before_materials=set(bpy.data.materials)
    try:
        copies=[]
        for source in objects:
            obj=source.copy();obj.data=source.data.copy()
            bpy.context.scene.collection.objects.link(obj);copies.append(obj)
        joined=join(copies,name);material=bpy.data.materials.new(name)
        joined.data.materials.clear();joined.data.materials.append(material)
        for face in joined.data.polygons:face.material_index=0
        export([joined],path)
    finally:
        for obj in set(bpy.data.objects)-before:bpy.data.objects.remove(obj,do_unlink=True)
        for mesh in set(bpy.data.meshes)-before_meshes:
            if mesh.users==0:bpy.data.meshes.remove(mesh)
        for material in set(bpy.data.materials)-before_materials:
            if material.users==0:bpy.data.materials.remove(material)


def restore_uv(originals, returned, rotation=(0,0,0)):
    """Match surfaces, not vertex order. Keep the exact original polygon topology.
    UV seam vertex duplication is supported. Coincident duplicates share a UV.
    Returned positions are matched with a relative tolerance (1e-4 of the group's
    diagonal): Tripo normalizes uploads to a unit height and back, which adds
    float error. The maximum error is always reported.
    The caller explicitly supplies any export-axis correction; symmetric geometry
    cannot establish which side is front, so rotations are never guessed.
    """
    matrix=Euler([math.radians(x) for x in rotation],'XYZ').to_matrix()
    refs=[(o,v) for o in originals for v in o.data.vertices]
    points=[v.co.copy() for _,v in refs]
    lo,hi=map(Vector,bounds(points));rlo,rhi=map(Vector,bounds(matrix@v.co for o in returned for v in o.data.vertices))
    span=hi-lo;rspan=rhi-rlo;tolerance=max(span.length*1e-5,1e-7)
    # Relax return matching only; merging more original coordinates can collapse distinct faces.
    match_tolerance=max(span.length*RETURN_TOLERANCE,tolerance*2)
    if any(span[i]>tolerance and rspan[i]<1e-10 for i in range(3)):raise ValueError('Returned geometry collapsed')
    scale=Vector([span[i]/rspan[i] if rspan[i]>1e-10 else 1 for i in range(3)])
    kd=kdtree.KDTree(len(points))
    for i,v in enumerate(points):kd.insert(v,i)
    kd.balance()
    # Faces are keyed by coordinate clusters, allowing duplicate vertices on UV seams.
    clusters=[]
    for point in points:
        near=kd.find_range(point,tolerance);clusters.append(min(index for _,index,_ in near))
    ids={(o.name,v.index):clusters[i] for i,(o,v) in enumerate(refs)}
    # Coincident duplicates (double-sided cards share one key per winding) and
    # degenerate faces exist in segmented Tripo meshes. Tripo may merge or drop
    # them; they receive the UVs of the surface they coincide with.
    faces={}
    for o in originals:
        for f in o.data.polygons:
            order=tuple(ids[o.name,i] for i in f.vertices)
            faces.setdefault(tuple(sorted(order)),[]).append((o,f,order))
    same_cycle=lambda a,b:len(a)==len(b) and any(a==b[i:]+b[:i] for i in range(len(b)))
    def cycle_matches(order):
        return [(original,face) for original,face,original_order in faces.get(tuple(sorted(order)),[]) if same_cycle(order,original_order)]
    uv_values={};materials={};cluster_uv={};max_error=0;relinked=0;unmatched=0;places={'relinked':[],'recovered':[]}
    where=lambda pts:[round(sum(x[i] for x in pts)/len(pts),4) for i in range(3)]
    surface_points=[];surface_tris=[];surface_uvs=[];surface_materials=[]
    for o in returned:
        layer=o.data.uv_layers.active
        if not layer:raise ValueError('Returned FBX has no UV map')
        mapped={};candidates={};positions={}
        for v in o.data.vertices:
            transformed=matrix@v.co;point=Vector([(transformed[i]-rlo[i])*scale[i]+lo[i] for i in range(3)])
            _,index,error=kd.find(point);max_error=max(max_error,error)
            if error>match_tolerance:raise ValueError(f'Returned shape does not match the original ({error:g} > {match_tolerance:g}); check upload/export rotation')
            mapped[v.index]=clusters[index];positions[v.index]=point
            # Every original cluster within the return tolerance, nearest first:
            # Tripo may weld a vertex onto a neighbouring cluster.
            near=sorted(kd.find_range(point,match_tolerance),key=lambda item:item[2]);options=[]
            for _,i,_ in near:
                if clusters[i] not in options:options.append(clusters[i])
            candidates[v.index]=options or [clusters[index]]
        offset=len(surface_points);surface_points.extend(positions[i] for i in range(len(o.data.vertices)))
        o.data.calc_loop_triangles()
        for tri in o.data.loop_triangles:
            surface_tris.append(tuple(offset+o.data.loops[li].vertex_index for li in tri.loops))
            surface_uvs.append(tuple(layer.data[li].uv.copy() for li in tri.loops))
            surface_materials.append(o.data.materials[tri.material_index] if tri.material_index<len(o.data.materials) else None)
        for f in o.data.polygons:
            if f.material_index>=len(o.data.materials) or not o.data.materials[f.material_index]:raise ValueError('Missing texture material')
            values=[layer.data[li].uv.copy() for li in f.loop_indices]
            if any(not math.isfinite(value) for uv in values for value in uv):raise ValueError('Returned UV contains non-finite values')
            order=tuple(mapped[i] for i in f.vertices);matches=cycle_matches(order)
            if not matches and tuple(sorted(order)) in faces:raise ValueError('Returned face winding or vertex order changed; check that the upload/export was not mirrored')
            if not matches:
                # Search the combinations of nearby clusters for the original face.
                options=[candidates[i] for i in f.vertices];count=math.prod(len(x) for x in options);best=None
                if count<=CANDIDATE_COMBINATIONS:
                    for combo in product(*options):
                        found=cycle_matches(combo)
                        if found:
                            cost=sum((positions[i]-points[c]).length for i,c in zip(f.vertices,combo))
                            if best is None or cost<best[0]:best=(cost,combo,found)
                if best is None:unmatched+=1;continue
                order,matches=best[1],best[2];relinked+=1
                if len(places['relinked'])<20:places['relinked'].append(where([positions[i] for i in f.vertices]))
            uv={order[k]:uv for k,uv in enumerate(values)}
            for original,face in matches:
                uv_values[original.name,face.index]=uv;materials[original.name,face.index]=o.data.materials[f.material_index]
            for cluster,value in uv.items():cluster_uv.setdefault(cluster,value)
    min_area=(span.length*1e-6)**2;filled=0;recovered=[];duplicates=sum(len(v)-1 for v in faces.values())
    total=sum(map(len,faces.values()));limit=min(int(total*RECOVERY_SHARE),RECOVERY_MAX)
    if unmatched>limit:raise ValueError(f'{unmatched} returned faces match no original face (limit {limit} of {total}); check upload/export rotation, or that the group was not remeshed')
    fallback=next(iter(materials.values()),None)
    tree=bvhtree.BVHTree.FromPolygons(surface_points,surface_tris,all_triangles=True) if surface_tris else None
    for entries in faces.values():
        for original,face,order in entries:
            if (original.name,face.index) in uv_values:continue
            twin=next(((o2,f2) for o2,f2,order2 in entries if (o2.name,f2.index) in uv_values),None)
            if twin:  # coincident with a restored face of the opposite winding
                uv_values[original.name,face.index]=uv_values[twin[0].name,twin[1].index];materials[original.name,face.index]=materials[twin[0].name,twin[1].index];filled+=1;continue
            if face.area>min_area and len(set(order))==len(order):recovered.append((original,face,order));continue
            uv_values[original.name,face.index]={c:cluster_uv.get(c,Vector((0,0))) for c in order};materials[original.name,face.index]=fallback;filled+=1
    if recovered and len(recovered)>limit:
        raise ValueError(f'Returned mesh is missing surfaces: {len(recovered)} faces have no returned counterpart (limit {limit} of {total}); check upload/export rotation, or re-run import, Smart UV and texturing for this group')
    for original,face,order in recovered:
        # Take each corner's UV from the nearest returned surface (barycentric).
        uv={};material=None
        for c in order:
            location,_,index,distance=tree.find_nearest(points[c]) if tree else (None,None,None,None)
            if index is None or distance>match_tolerance*10:raise ValueError(f'Returned mesh is missing surfaces near {tuple(round(x,4) for x in points[c])}')
            tri=surface_tris[index];weights=interpolate.poly_3d_calc([surface_points[i] for i in tri],location)
            uv[c]=sum((surface_uvs[index][k]*weights[k] for k in range(3)),Vector((0,0)));material=material or surface_materials[index]
        uv_values[original.name,face.index]=uv;materials[original.name,face.index]=material or fallback
        if len(places['recovered'])<20:places['recovered'].append(where([points[c] for c in order]))
    if fallback is None:raise ValueError('Returned mesh is missing surfaces')
    used=set(materials.values());base_images=set();warnings=[]
    for mat in used:
        if not mat.use_nodes:raise ValueError('Returned material has no texture')
        shaders=[n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED']
        links=[l.from_node for n in shaders for l in n.inputs['Base Color'].links]
        images=[n.image for n in links if n.type=='TEX_IMAGE' and n.image]
        if len(images)!=1:raise ValueError('Each group must have one base-color texture')
        width,height=tuple(images[0].size)
        if width!=height or width<1024:raise ValueError(f'Base-color texture must be square and at least 1024 px ({width}x{height})')
        if width!=4096:warnings.append(f'Base-color texture is {width}x{height}, not 4096')
        base_images.update(images)
    if len(base_images)!=1:raise ValueError('One texture group must use one base-color image')
    for o in originals:
        o.data.materials.clear()
        for mat in used:o.data.materials.append(mat)
        while o.data.uv_layers:o.data.uv_layers.remove(o.data.uv_layers[0])
        layer=o.data.uv_layers.new(name='UVMap')
        for f in o.data.polygons:
            key=(o.name,f.index);f.material_index=list(o.data.materials).index(materials[key])
            for li in f.loop_indices:layer.data[li].uv=uv_values[key][ids[o.name,o.data.loops[li].vertex_index]]
    if filled:warnings.append(f'{filled} coincident or degenerate faces took the UVs of the surface they overlap')
    if relinked:warnings.append(f'{relinked} returned faces had vertices welded by Tripo and were matched through nearby vertices')
    if unmatched:warnings.append(f'{unmatched} returned faces matched no original face and were ignored')
    if recovered:warnings.append(f'{len(recovered)} faces missing from the return took UVs from the nearest returned surface (limit {limit})')
    return dict(maxError=max_error,relativeError=max_error/max(span.length,1e-12),tolerance=match_tolerance,clusterTolerance=tolerance,faces=total,duplicates=duplicates,filled=filled,relinked=relinked,ignored=unmatched,recovered=len(recovered),recoveryLimit=limit,places={k:v for k,v in places.items() if v},scale=list(scale),rotation=list(rotation),warnings=warnings)


def join(objects, name):
    if not objects:raise ValueError('Missing required anatomical group: '+name)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    if len(objects)>1:bpy.ops.object.join()
    objects[0].name=name;return objects[0]


def assemble(p, base, out):
    w=p['production'];lookup=inventory(p,base);restoration=[]
    for g in w['textureGroups']:
        returned=imported(base/g['returned']['path'])
        try:result=restore_uv([lookup[c] for c in g['components']],returned,g['returned'].get('rotation',[0,0,0]))
        except ValueError as e:raise ValueError(f"Texture group '{g['id']}': {e}") from None
        result['images']=name_group_images({m for c in g['components'] for m in lookup[c].data.materials},g['id'])
        restoration.append(dict(id=g['id'],**result))
        for o in returned:bpy.data.objects.remove(o,do_unlink=True)
    grouped={'body':[],'head_neutral':[],'hair':[]};spring_objects=[];reserved=set()
    by_id={c['id']:c for c in w['components']}
    for i,g in enumerate(w['springGroups']):
        role='hair' if by_id[g['components'][0]]['source']=='head' else 'body'
        name=f'Spring_{i+1:02}_{g["id"][:40]}'
        grouped[role].append(join([lookup[c] for c in g['components']],name));reserved.update(g['components'])
        if role=='body':spring_objects.append(dict(name=name,kind=g['kind'],separated=True))
    for role,name in [('body','Body'),('head','Head'),('hair','Hair')]:
        objects=[lookup[c['id']] for c in w['components'] if c['role']==role and c['id'] not in reserved]
        if objects:grouped['head_neutral' if role=='head' else role].append(join(objects,name))
    if not any(o.name=='Body' for o in grouped['body']) or not grouped['head_neutral']:raise ValueError('Classify a head and a non-spring body before assembly')
    meshes=[obj for objects in grouped.values() for obj in objects]
    materials=module('production_mtoon',ROOT/'pipelines/avatar/mtoon-export.py').apply_mtoon(meshes)
    models=[]
    for role,objects in grouped.items():
        if not objects:continue
        source='body' if role=='body' else 'head';candidate=w.get('segmented',{}).get(source) or next(c for c in w['candidates'][source] if c['id']==w['selected'][source])
        export(objects,out/f'{role}.fbx');models.append(dict(role=role,file=f'{role}.fbx',normalization=candidate['normalization']))
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'assembly.blend'),copy=True)
    return dict(operation='assemble',models=models,springObjects=spring_objects,restoration=restoration,materials=materials)


def run(args):
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    if args[0]=='measure':
        objects=imported(Path(args[1]),[float(x) for x in args[4:7]] if len(args)>=7 else None);lo,hi=map(Vector,bounds(v.co for o in objects for v in o.data.vertices))
        height=1.45 if args[2]=='body' else .30
        if hi.z-lo.z<1e-8:raise ValueError('Model has no height')
        scale=height/(hi.z-lo.z);c=(lo+hi)*.5
        Path(args[3]).write_text(json.dumps(dict(scale=scale,offset=[-c.x*scale,-c.z*scale,c.y*scale],height=height)),encoding='utf-8');return
    operation,source,destination=args;out=Path(destination).resolve();out.mkdir(parents=True,exist_ok=True)
    unpacker=module('production_unpack',ROOT/'pipelines/avatar/charakit-project/unpack.py')
    base=out/'source';unpacker.unpack(source,base);p=json.loads((base/'project.json').read_text(encoding='utf-8'))
    # Entry points validate the complete production contract with the shared JS validator.
    result={'analyze':analyze,'prepare':prepare,'assemble':assemble,'overview':overview}[operation](p,base,out)
    (out/'result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')


if __name__=='__main__':run(sys.argv[sys.argv.index('--')+1:])
