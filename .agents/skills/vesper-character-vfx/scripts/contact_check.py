"""Report evaluated surface intersections in a fresh Blender process."""
import json
from pathlib import Path
import sys

import bpy
from mathutils.bvhtree import BVHTree


def surface(name, graph):
    obj = bpy.context.scene.objects[name].evaluated_get(graph)
    if obj.type != "MESH":
        raise TypeError(name)
    mesh = obj.to_mesh()
    try:
        mesh.calc_loop_triangles()
        points = [obj.matrix_world @ v.co for v in mesh.vertices]
        triangles = [tuple(t.vertices) for t in mesh.loop_triangles]
        if not triangles:
            raise ValueError("No triangles on " + name)
        return BVHTree.FromPolygons(points, triangles, all_triangles=True), triangles
    finally:
        obj.to_mesh_clear()


def check(cfg, out):
    scene = bpy.context.scene
    frames = sorted(set(cfg["frames"]))
    pairs = cfg["pairs"]
    if not frames or not pairs or out.exists():
        raise ValueError("Supply frames, pairs and an unused output")
    results = []
    for frame in frames:
        scene.frame_set(frame)
        graph = bpy.context.evaluated_depsgraph_get()
        cache = {name: surface(name,graph) for name in {x for pair in pairs for x in pair}}
        for left,right in pairs:
            a, ta = cache[left]
            b, tb = cache[right]
            matches = [(i,j) for i,j in a.overlap(b)
                       if left != right or (i<j and set(ta[i]).isdisjoint(tb[j]))]
            results.append(dict(frame=frame, pair=[left,right], count=len(matches), examples=matches[:12]))
    with out.open("x",encoding="utf8") as f:
        json.dump(results,f,indent=2)
    print("Pairs with potential contact",sum(row["count"]>0 for row in results),"/",len(results))


if __name__ == "__main__":
    spec, output = sys.argv[sys.argv.index("--")+1:]
    check(json.loads(Path(spec).read_text("utf-8-sig")),Path(output))
