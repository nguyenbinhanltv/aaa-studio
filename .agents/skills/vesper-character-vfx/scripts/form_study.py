"""Standalone Blender blockout generator. Run with --factory-startup only."""
import json
import math
from pathlib import Path
import sys

import bpy
import bmesh
from mathutils import Vector


def loft(name, rings, cap=False):
    n = len(rings[0])
    faces = []
    for row in range(len(rings)-1):
        for i in range(n):
            a = row*n + i
            b = row*n + (i+1)%n
            faces.append((a, b, b+n, a+n))
    if cap:
        faces.extend([tuple(reversed(range(n))), tuple(range(n*(len(rings)-1), n*len(rings)))])
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(p) for ring in rings for p in ring], [], faces)
    mesh.update()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    if cap:
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if any(f.calc_area() < 1e-12 for f in bm.faces):
        raise ValueError("Degenerate face in " + name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def section(x, z, width, depth, y=0, count=24):
    return [(x+width*math.cos(t), y+depth*math.sin(t), z)
            for t in [i*math.tau/count for i in range(count)]]


def body(cfg):
    # Coordinates are fractions of standing height. Z up, front -Y.
    width = cfg.get("shoulders", .226) / 2
    hip = cfg.get("hips", .18) / 2
    neck = 1-1/cfg.get("heads", 7.5)
    rows = [(.46,hip*.72,.047),(.52,hip,.066),(.60,.061,.047),
            (.69,.081,.06),(.76,width,.052),(.79,.047,.035),(neck,.031,.032)]
    if neck <= .79:
        raise ValueError("Increase heads")
    loft("Torso", [section(0,*r) for r in rows],True)
    loft("HeadProxy",[section(0,neck+(1-neck)*u,w,d) for u,w,d in
                      [(0,.019,.026),(.26,.041,.05),(.58,.047,.058),(.85,.042,.052),(1,.014,.02)]],True)
    for sign, side in ((1,"L"),(-1,"R")):
        def limb(name, rows):
            loft(name+"."+side,[section(sign*x,z,w,d,y) for x,z,w,d,y in rows], True)
        limb("Leg",[(.05,.044,.018,.021,0),(.05,.17,.029,.034,.006),
                    (.05,.275,.025,.027,-.006),(.046,.43,.042,.048,0),(.045,.51,.041,.05,0)])
        limb("Foot",[(.05,0,.026,.072,-.034),(.05,.027,.027,.074,-.034),(.05,.061,.018,.025,0)])
        limb("Arm",[(width+.102,.46,.013,.014,0),(width+.082,.55,.021,.023,0),
                    (width+.061,.605,.019,.02,0),(width,.737,.029,.033,0),(width,.76,.024,.025,0)])
        limb("Palm",[(width+.109,.397,.014,.022,0),(width+.102,.462,.013,.015,0)])
        for finger, length in enumerate((.042,.048,.044,.036)):
            y = -.015 + finger*.01
            limb("Finger"+str(finger+1),[(width+.112,.398-length,.003,.003,y),
                 (width+.111,.38,.004,.004,y),(width+.109,.402,.0045,.0045,y)])
        limb("Thumb",[(width+.101,.39,.004,.004,-.033),
                      (width+.1,.414,.006,.006,-.026),(width+.103,.43,.007,.007,-.014)])


def lock(spec):
    points = [Vector(p) for p in spec["path"]]
    widths = spec["widths"]
    if len(points)<3 or len(points)!=len(widths) or min(widths)<=0:
        raise ValueError("Provide three or more stations with positive half widths")
    axis = Vector(spec.get("across",[1,0,0]))
    rings = []
    for i, p in enumerate(points):
        tangent = (points[min(i+1,len(points)-1)]-points[max(0,i-1)]).normalized()
        axis = axis - tangent*axis.dot(tangent)
        if axis.length < 1e-5 or tangent.length < .99:
            raise ValueError("Change the across axis or smooth the lock path")
        axis.normalize()
        side = tangent.cross(axis)
        twist = math.radians(spec.get("twist",0))*i/(len(points)-1)
        rings.append([p + widths[i]*(axis*math.cos(t+twist) + side*math.sin(t+twist)*.24)
                      for t in [j*math.tau/12 for j in range(12)]])
    return loft(spec["name"],rings,True)


def feature(spec):
    # Ordered loops on a supplied surface, inner aperture first.
    rings = spec["rings"]
    n = len(rings[0])
    if n < 8 or n%2 or len(rings)<3 or any(len(r)!=n for r in rings):
        raise ValueError("Use at least three aligned even loops")
    obj = loft(spec["name"],rings)
    if obj.data.polygons[0].normal.y > 0:
        obj.data.flip_normals()
    obj.shape_key_add(name="Basis")
    key = obj.shape_key_add(name="Close")
    for row, strength in enumerate((1.0,.45)):
        for i in range(1,n//2):
            a,b = key.data[row*n+i],key.data[row*n+n-i]
            seam = (a.co+b.co)*.5
            a.co = a.co.lerp(seam,strength)
            b.co = b.co.lerp(seam,strength)
    return obj


def cloth(cfg):
    if not cfg["gaps"] or any(a >= b for a,b in zip([0]+cfg["gaps"],cfg["gaps"])):
        raise ValueError("Provide strictly increasing positive layer offsets")
    if cfg.get("simulate"):
        for name in ("Torso","Leg.L","Leg.R"):
            body_part = bpy.data.objects[name]
            body_part.modifiers.new("Body contact","COLLISION")
            body_part.collision.thickness_outer = .003
    count = 32
    for j, gap in enumerate(cfg["gaps"]):
        outer = loft("Skirt."+str(j),[section(0,.33+.23*u,.137-.046*u+gap,
                     .105-.035*u+gap,count=count) for u in [i/16 for i in range(17)]])
        group = outer.vertex_groups.new(name="Waist")
        group.add(list(range(16*count,17*count)),1.0,"REPLACE")
        if cfg.get("simulate"):
            mod = outer.modifiers.new("Drape","CLOTH")
            mod.settings.vertex_group_mass = group.name
            mod.settings.quality = 8
            mod.collision_settings.use_self_collision = True
            mod.collision_settings.distance_min = .003
            mod.collision_settings.self_distance_min = .003
            if j < len(cfg["gaps"])-1:
                outer.modifiers.new("Inner contact","COLLISION")
                outer.collision.thickness_outer = .003
        outer.modifiers.new("Hem","SOLIDIFY").thickness = .0015


if __name__ == "__main__":
    source, target = sys.argv[sys.argv.index("--")+1:]
    dest = Path(target).resolve()
    if dest.exists() or dest.suffix != ".blend" or bpy.data.filepath:
        raise ValueError("Use factory startup and an unused .blend")
    data = json.loads(Path(source).read_text("utf-8-sig"))
    for obj in list(bpy.context.scene.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    if "body" in data:
        body(data["body"])
    for part in data.get("features", []):
        feature(part)
    for part in data.get("locks", []):
        lock(part)
    if "cloth" in data:
        cloth(data["cloth"])
    height = float(data.get("height",1.7))
    if height <= 0 or not bpy.context.scene.objects:
        raise ValueError("Specify positive height and at least one part")
    for obj in bpy.context.scene.objects:
        for v in obj.data.vertices:
            v.co *= height
        if obj.data.shape_keys:
            for key in obj.data.shape_keys.key_blocks:
                for point in key.data:
                    point.co *= height
        obj.data.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(dest))
