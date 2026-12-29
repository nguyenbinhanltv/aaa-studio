"""Inspect the unapproved candidates from pipelines/avatar/part.mjs in a fresh Blender process."""
import json
import math
from pathlib import Path
import sys

import bpy


def check(condition, reason):
    if not condition:
        raise ValueError(reason)


def inspect(folder):
    manifest = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))
    check(manifest["protocol"] == "aaa.part/1", "Unexpected version")
    guide = manifest["guide"]
    counts = []
    for level in range(3):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        file = folder / ("lod%d.glb" % level)
        check(file.is_file() and not file.is_symlink() and file.stat().st_size <= 1048576, "Expected a part GLB")
        bpy.ops.import_scene.gltf(filepath=str(file), merge_vertices=False)
        objects = list(bpy.context.scene.objects)
        (rig,) = [o for o in objects if o.type == "ARMATURE"]
        (part,) = [o for o in objects if o.type == "MESH" and o.find_armature() == rig]
        check(len(rig.pose.bones) == guide["joints"], "The chain changed on import")
        check(len(part.data.uv_layers) == 1, "Expected exactly one UV map")
        check(all(0 <= x <= 1 for loop in part.data.uv_layers[0].data for x in loop.uv), "UV out of range")
        check(any(m.type == "ARMATURE" and m.object == rig for m in part.modifiers), "Missing armature")
        for v in part.data.vertices:
            weights = [g.weight for g in v.groups if g.weight]
            check(0 < len(weights) <= 4 and abs(sum(weights) - 1) < 0.0001, "Unexpected weights")
        triangles = len(part.data.polygons)
        counts.append(triangles)
        rest = None
        for bend, turn in [(0, 0), (0.55, 0), (-0.42, 0.3), (0.2, 1.3), (1.2, -0.4)]:
            for i, bone in enumerate(rig.pose.bones):
                bone.rotation_mode = "XYZ"
                bone.rotation_euler = (bend / len(rig.pose.bones), turn if i == 0 else 0, 0)
            bpy.context.view_layer.update()
            evaluated = part.evaluated_get(bpy.context.evaluated_depsgraph_get())
            coords = [evaluated.matrix_world @ v.co for v in evaluated.data.vertices]
            check(all(math.isfinite(v.length) and v.length < 16 for v in coords), "Unbounded geometry")
            if rest is None:
                rest = coords
            else:
                check(len(coords) == len(rest) and max((v - w).length for v, w in zip(coords, rest)) > 0.0001,
                      "The part did not follow the rig")
    check(counts[0] > counts[1] > counts[2], "LOD order")
    print("Blender part", guide["kind"], counts, "UV, skin and four poses OK")


if __name__ == "__main__":
    folders = sys.argv[sys.argv.index("--") + 1:]
    check(len(folders), "Pass at least one candidate directory after --")
    for name in folders:
        inspect(Path(name))
