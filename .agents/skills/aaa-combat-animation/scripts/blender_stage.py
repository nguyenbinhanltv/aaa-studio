"""One isolated Blender operation per call. Run in a fresh background process."""
import json
import math
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector
import numpy as np

scene = bpy.context.scene


def audit():
    report = {}
    for obj in scene.objects:
        if obj.type == "ARMATURE":
            report[obj.name] = dict(bones=[dict(name=b.name, parent=b.parent.name if b.parent else None,
                                                  length=b.length, deform=b.use_deform) for b in obj.data.bones])
        if obj.type != "MESH":
            continue
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        rig = obj.find_armature()
        indices = {g.index for g in obj.vertex_groups if rig and
                   g.name in rig.data.bones and rig.data.bones[g.name].use_deform}
        invalid = []
        for v in obj.data.vertices:
            weights = [g.weight for g in v.groups if g.group in indices and g.weight>0]
            if rig and (len(weights)>4 or abs(sum(weights)-1)>.0001):
                invalid.append(v.index)
        report[obj.name] = dict(vertices=len(bm.verts),faces=len(bm.faces),
                                open_edges=sum(e.is_boundary for e in bm.edges),
                                nonmanifold=sum(not e.is_manifold for e in bm.edges),
                                tiny_faces=sum(f.calc_area()<1e-12 for f in bm.faces),
                                armature=rig.name if rig else None, invalid_weights=len(invalid),
                                examples=invalid[:12],scale=list(obj.scale))
        bm.free()
    return report


def skeleton(cfg):
    objects = [scene.objects[n] for n in cfg["meshes"]]
    if not objects or any(o.type!="MESH" or o.find_armature() for o in objects):
        raise ValueError("Provide unbound body meshes only")
    bounds = np.array([tuple(o.matrix_world @ Vector(v)) for o in objects for v in o.bound_box])
    low, high = bounds.min(axis=0), bounds.max(axis=0)
    height = high[2]-low[2]
    if height <= 0:
        raise ValueError("No height")
    origin = Vector(((high[0]+low[0])/2,(high[1]+low[1])/2,low[2]))
    joints = {"hips":(0,0,.52),"waist":(0,0,.63),"chest":(0,0,.75),
              "neck":(0,0,.83),"jaw":(0,0,.875),"top":(0,0,.99)}
    chains = [("Pelvis","hips","waist",None),("Spine","waist","chest","Pelvis"),
              ("Chest","chest","neck","Spine"),("Neck","neck","jaw","Chest"),("Head","jaw","top","Neck")]
    for side,sign in ((".L",1),(".R",-1)):
        for key,x,y,z in [("shoulder",.108,0,.75),("elbow",.164,.009,.61),("wrist",.205,0,.46),
                          ("hand",.215,-.005,.38),("hip",.045,0,.51),("knee",.05,-.012,.275),
                          ("ankle",.05,0,.05),("toe",.05,-.09,.018)]:
            joints[key+side]=(x*sign,y,z)
        for name,start,end,parent in [("Clavicle","chest","shoulder","Chest"),
            ("UpperArm","shoulder","elbow","Clavicle"),("Forearm","elbow","wrist","UpperArm"),
            ("Hand","wrist","hand","Forearm"),("Thigh","hip","knee","Pelvis"),
            ("Shin","knee","ankle","Thigh"),("Foot","ankle","toe","Shin")]:
            chains.append((name+side,start if start=="chest" else start+side,end+side,
                           parent if parent in ("Chest","Pelvis") else parent+side))
    if set(cfg.get("joints",{}))-joints.keys():
        raise ValueError("Unknown landmark")
    joints.update(cfg.get("joints",{}))
    arm = bpy.data.armatures.new("PilotSkeleton")
    rig = bpy.data.objects.new(cfg["rig"],arm)
    if rig.name != cfg["rig"]:
        raise ValueError("Rig name occupied")
    scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    for name,start,end,parent in chains:
        b = arm.edit_bones.new(name)
        b.head, b.tail = [origin+Vector(joints[key])*height for key in (start,end)]
        if b.length < 1e-6:
            raise ValueError(name)
        if parent:
            b.parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")


def weights(cfg, repair):
    rig = scene.objects[cfg["rig"]]
    bones = [b for b in rig.data.bones if b.use_deform]
    if not bones:
        raise ValueError("No deform bones")
    for name in cfg["meshes"]:
        o = scene.objects[name]
        if o.type!="MESH" or o.data.users!=1 or (repair and o.find_armature()!=rig):
            raise ValueError("Use single-user meshes with matching bindings")
        if not repair:
            if o.find_armature() or any(b.name in o.vertex_groups for b in bones):
                raise ValueError("Refusing to replace an existing binding")
            o.modifiers.new("PilotSkin","ARMATURE").object = rig
        groups = [o.vertex_groups.get(b.name) or o.vertex_groups.new(name=b.name) for b in bones]
        if any(g.lock_weight for g in groups):
            raise ValueError("Locked weight group")
        index = {g.index:i for i,g in enumerate(groups)}
        starts = np.array([tuple(rig.matrix_world @ b.head_local) for b in bones])
        ends = np.array([tuple(rig.matrix_world @ b.tail_local) for b in bones])
        axes = ends-starts
        lengths = (axes*axes).sum(1)
        if min(lengths)<1e-12:
            raise ValueError("Degenerate bone")
        for v in o.data.vertices:
            prior = [(index[g.group],g.weight) for g in v.groups if g.group in index]
            if repair:
                keep = sorted([(i,w) for i,w in prior if w>0],key=lambda x:-x[1])[:4]
                if not keep:
                    raise ValueError(f"Unweighted vertex {name} {v.index}. Assign an anatomical group first")
                for i,w in prior:
                    groups[i].remove([v.index])
            else:
                offset = np.asarray(tuple(o.matrix_world @ v.co))-starts
                t = np.clip((offset*axes).sum(1)/lengths,0,1)
                d2 = np.square(offset-axes*t[:,None]).sum(1)
                keep = [(int(i),1/max(d2[i],1e-10)**2) for i in np.argsort(d2)[:4]]
            total = sum(w for i,w in keep)
            for i,w in keep:
                groups[i].add([v.index],float(w/total),"REPLACE")


def preview(cfg, out):
    # Only change the in-memory scene of the review process.
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "MATERIAL"
    scene.render.resolution_x = scene.render.resolution_y = cfg.get("size",512)
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.use_sequencer = False
    scene.render.use_compositing = False
    cam = bpy.data.objects.new("Review",bpy.data.cameras.new("Review"))
    scene.collection.objects.link(cam)
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = cfg["span"]
    for i,yaw in enumerate(cfg["angles"]):
        angle = math.radians(yaw)
        direction = Vector((math.sin(angle),-math.cos(angle),.12)).normalized()
        cam.location = Vector(cfg["center"])+direction*cam.data.ortho_scale*3
        cam.rotation_euler = (-direction).to_track_quat("-Z","Y").to_euler()
        for j,frame in enumerate(range(cfg["start"],cfg["end"]+1)):
            scene.frame_set(frame)
            scene.camera = cam
            scene.render.filepath = str(out/f"view{i}-{j:05}.png")
            bpy.ops.render.render(write_still=True)


def main():
    task, spec, folder = sys.argv[sys.argv.index("--")+1:]
    cfg = json.loads(Path(spec).read_text("utf-8-sig"))
    if not bpy.data.filepath:
        raise ValueError("Load a saved candidate")
    out = Path(folder).resolve()
    out.mkdir(parents=True, exist_ok=False)
    if task in ("skeleton","skin","repair"):
        if task=="skeleton":
            skeleton(cfg)
        else:
            weights(cfg, task=="repair")
        bpy.context.view_layer.update()
        bpy.ops.wm.save_as_mainfile(filepath=str(out/"candidate.blend"),copy=True)
    elif task=="preview":
        if cfg["start"]>cfg["end"] or not cfg["angles"] or cfg["span"]<=0:
            raise ValueError("Missing frames or cameras")
        preview(cfg,out)
    elif task=="export":
        if not cfg.get("objects"):
            raise ValueError("Specify meshes and their rig explicitly")
        bpy.ops.object.select_all(action="DESELECT")
        for name in cfg["objects"]:
            scene.objects[name].select_set(True)
        result = bpy.ops.export_scene.gltf(filepath=str(out/"take.glb"),export_format="GLB",
                        use_selection=True, export_animations=True,export_skins=True,
                        export_morph=True,export_force_sampling=True)
        if "FINISHED" not in result or not (out/"take.glb").is_file():
            raise RuntimeError("Export failed")
    elif task!="audit":
        raise ValueError(task)
    (out/"audit.json").write_text(json.dumps(audit(),indent=2),"utf8")


if __name__ == "__main__":
    main()
