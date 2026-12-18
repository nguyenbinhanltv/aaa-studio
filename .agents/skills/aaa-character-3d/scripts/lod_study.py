"""Create reversible decimation studies in a separate Blender file."""
import json
import sys
from pathlib import Path

import bpy


def triangles(obj):
    evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = evaluated.to_mesh()
    try:
        mesh.calc_loop_triangles()
        return len(mesh.loop_triangles)
    finally:
        evaluated.to_mesh_clear()


def build(spec, dest):
    if dest.exists() or dest.suffix != ".blend" or not bpy.data.filepath:
        raise ValueError("Open a source blend and supply an unused output path")
    scene = bpy.context.scene
    parts = [scene.objects[name] for name in spec["parts"]]
    ratios = spec.get("ratios",[.55,.25])
    if not parts or len(set(parts))!=len(parts) or not ratios or any(
            not (0 < b < a) for a,b in zip([1]+ratios,ratios)):
        raise ValueError("Specify unique parts and decreasing ratios between zero and one")
    for obj in parts:
        if obj.type != "MESH" or obj.mode != "OBJECT":
            raise ValueError("Use object-mode mesh parts")
    report = []
    for index, ratio in enumerate(ratios,1):
        group = bpy.data.collections.new("Study.LOD"+str(index))
        scene.collection.children.link(group)
        for obj in parts:
            clone = obj.copy()
            clone.name = obj.name+".LOD"+str(index)
            clone.data = obj.data.copy()
            group.objects.link(clone)
            reason = None
            if obj.name in spec.get("keep",[]):
                reason = "protected"
            elif obj.data.shape_keys:
                reason = "morphs"
            elif any(m.type != "ARMATURE" for m in obj.modifiers):
                reason = "modifier stack"
            elif not obj.data.polygons:
                reason = "no faces"
            if not reason:
                mod = clone.modifiers.new("Study reduction","DECIMATE")
                mod.ratio = ratio
                mod.use_collapse_triangulate = True
                clone.modifiers.move(len(clone.modifiers)-1,0)
            bpy.context.view_layer.update()
            before, after = triangles(obj), triangles(clone)
            if before and not after:
                raise ValueError("Reduction removed the entire part: "+obj.name)
            report.append(dict(level=index,source=obj.name,copy=clone.name,
                               before=before,after=after,kept=reason))
        group.hide_render = True
        group.hide_viewport = True
    print("LOD_REPORT",json.dumps(report))
    bpy.ops.wm.save_as_mainfile(filepath=str(dest.resolve()),copy=True)


if __name__ == "__main__":
    spec, dest = sys.argv[sys.argv.index("--")+1:]
    build(json.loads(Path(spec).read_text("utf-8-sig")),Path(dest))
