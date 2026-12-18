"""Import a solved AnyMove take as a Blender review copy, never alter the source."""
import bpy
import json
import math
from mathutils import Matrix, Quaternion, Vector, Euler
from pathlib import Path
import sys


def load(file):
    return json.loads(Path(file).read_text("utf-8-sig"))


def proxy(bones):
    if bpy.data.filepath:
        raise ValueError("Use an empty factory process for proxy mode")
    for obj in list(bpy.context.scene.objects):
        bpy.data.objects.remove(obj,do_unlink=True)
    data=bpy.data.armatures.new("Capture")
    rig=bpy.data.objects.new("Capture",data)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    created=[]
    for src in bones:
        b=data.edit_bones.new(src["name"])
        b.tail=(0,1,0)
        b.matrix=Matrix(src["matrix_local"])
        b.length=src["length"]
        created.append(b)
    for i,src in enumerate(bones):
        if src["parent"]>=0:
            created[i].parent=created[src["parent"]]
    bpy.ops.object.mode_set(mode="OBJECT")
    return rig


def main(info_path,motion_path,output,config=None):
    info,motion=load(info_path),load(motion_path)
    bones=info["bones"]
    names=[b["name"] for b in bones]
    count=len(motion["trans"])
    fps=motion["fps"]
    if (names!=motion["bones"] or count<2 or not 1<=fps<=240 or
        [k["name"] for k in info["keypoints"]]!=motion["joint_names"]):
        raise ValueError("Incompatible skeleton, joint order or clock")
    out=Path(output).resolve()
    options=load(config) if config else {}
    scene=bpy.context.scene
    if config:
        if not bpy.data.filepath:
            raise ValueError("Open an approved copy of the destination file")
        rig=scene.objects[options["rig"]]
        mapping=options["map"]
        if rig.animation_data or rig.parent or not rig.matrix_world.is_identity:
            raise ValueError("Use an unanimated, unparented identity-space target copy")
    else:
        rig=proxy(bones)
        mapping={n:n for n in names}
    if (names[0] not in mapping or not mapping.keys()<=set(names) or
            len(set(mapping.values()))!=len(mapping) or rig.type!="ARMATURE"):
        raise ValueError("Supply a unique, explicit source-to-target map including root")
    scale=float(options.get("travel_scale",1))
    if not math.isfinite(scale) or scale<=0:
        raise ValueError("Require positive travel scale")
    channels=[]
    for i,b in enumerate(bones):
        if b["name"] not in mapping:
            continue
        pb=rig.pose.bones[mapping[b["name"]]]
        if pb.constraints or (i==0 and pb.parent):
            raise ValueError("Use unconstrained FK bones with a true root")
        parent=b["parent"]
        if i and (parent<0 or not pb.parent or pb.parent.name!=mapping.get(names[parent])):
            raise ValueError("Mismatched parent chain at "+pb.name)
        # A rest-space change of basis for corresponding local rotation deltas.
        dst=pb.bone.matrix_local.to_quaternion()
        src=Matrix(b["matrix_local"]).to_quaternion()
        pb.matrix_basis=Matrix.Identity(4)
        pb.rotation_mode="QUATERNION"
        channels.append((i,pb,dst.inverted() @ src))
    scene.render.fps=round(fps)
    scene.render.fps_base=round(fps)/fps
    scene.frame_start=0
    scene.frame_end=count-1
    previous={}
    for t in range(count):
        for i,pb,basis in channels:
            if i==0:
                delta=Quaternion(motion["root_quat"][t]).normalized()
                shift=Vector(motion["trans"][t])*scale
                pb.location=pb.bone.matrix_local.to_quaternion().inverted() @ shift
                pb.keyframe_insert("location",frame=t)
            else:
                delta=Euler(motion["euler"][t][i],"XYZ").to_quaternion()
            value=(basis @ delta @ basis.inverted()).normalized()
            if i in previous and value.dot(previous[i])<0:
                value.negate()
            previous[i]=value
            pb.rotation_quaternion=value
            pb.keyframe_insert("rotation_quaternion",frame=t)
    action=rig.animation_data.action
    action.name=options.get("clip","CaptureStudy")
    curves=[fc for layer in action.layers for strip in layer.strips
            for bag in strip.channelbags for fc in bag.fcurves]
    if not curves:
        raise ValueError("Missing animation curves")
    for fc in curves:
        for key in fc.keyframe_points:
            key.interpolation="LINEAR"
    report=dict(fps=fps,frames=count,mapped=len(mapping),unmapped=sorted(set(names)-mapping.keys()),
                mode="target" if config else "proxy",approval="pending")
    if not config:
        errors=[]
        for t in range(count):
            scene.frame_set(t)
            for j,k in enumerate(info["keypoints"]):
                pb=rig.pose.bones[names[k["bone"]]]
                pos=pb.head if k["end"]=="head" else pb.tail
                errors.append((pos-Vector(motion["joints"][t][j])).length)
        report.update(max_error_mm=1000*max(errors),mean_error_mm=1000*sum(errors)/len(errors))
    scene.frame_set(0)
    out.mkdir(parents=True,exist_ok=False)
    (out/"report.json").write_text(json.dumps(report,indent=2),"utf8")
    if not config and not report["max_error_mm"]<=1:
        raise ValueError("Proxy FK mismatch. Inspect report before retargeting.")
    bpy.ops.wm.save_as_mainfile(filepath=str(out/"candidate.blend"),copy=True)


if __name__=="__main__":
    main(*sys.argv[sys.argv.index("--")+1:])
