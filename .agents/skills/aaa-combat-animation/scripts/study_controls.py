"""Add optional controls to a separate copy of an approved form_study blockout."""
import json
import sys
from pathlib import Path
import bpy


def closure(obj, n):
    if obj.data.shape_keys or n < 8 or n % 2 or len(obj.data.vertices) < 3*n:
        raise ValueError("Expected an unkeyed loop study with matching station count")
    obj.shape_key_add(name="Basis")
    key = obj.shape_key_add(name="Close")
    for row, strength in enumerate((1.0,.45)):
        for i in range(1,n//2):
            a,b = key.data[row*n+i],key.data[row*n+n-i]
            seam = (a.co+b.co)*.5
            a.co = a.co.lerp(seam,strength)
            b.co = b.co.lerp(seam,strength)


def drape(cfg):
    count = 32
    if cfg.get("simulate"):
        for name in ("Torso","Leg.L","Leg.R"):
            body_part = bpy.data.objects[name]
            body_part.modifiers.new("Body contact","COLLISION")
            body_part.collision.thickness_outer = .003
    for j in range(len(cfg["gaps"])):
        outer = bpy.data.objects["Skirt."+str(j)]
        if len(outer.data.vertices) != 17*count or "Waist" in outer.vertex_groups:
            raise ValueError("Expected fresh 17 x 32 garment study")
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
            outer.modifiers.move(outer.modifiers.find("Hem"),len(outer.modifiers)-1)


if __name__ == "__main__":
    source, output = sys.argv[sys.argv.index("--")+1:]
    target = Path(output).resolve()
    if not bpy.data.filepath or target.exists() or target.suffix != ".blend":
        raise ValueError("Load an approved study and choose a new .blend")
    spec = json.loads(Path(source).read_text("utf-8-sig"))
    for part in spec.get("features", []):
        closure(bpy.data.objects[part["name"]], len(part["rings"][0]))
    if spec.get("cloth",{}).get("simulate"):
        drape(spec["cloth"])
    bpy.ops.wm.save_as_mainfile(filepath=str(target), copy=True)
