"""Print what a Tripo fox GLB contains: objects, bones, bounds, materials.

blender -b --python pipelines/blender/fox_inspect.py -- <file.glb>
"""
import bpy, sys
from mathutils import Vector

path = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)
for o in bpy.context.scene.objects:
    print("OBJ", o.name, o.type, "parent", o.parent and o.parent.name, "loc", tuple(round(x, 3) for x in o.location), "rot", tuple(round(x, 3) for x in o.rotation_euler), "scale", tuple(round(x, 3) for x in o.scale))
    if o.type == "MESH":
        me = o.data
        ws = [o.matrix_world @ v.co for v in me.vertices]
        lo = Vector([min(w[i] for w in ws) for i in range(3)])
        hi = Vector([max(w[i] for w in ws) for i in range(3)])
        print("  verts", len(me.vertices), "tris", sum(len(p.vertices) - 2 for p in me.polygons), "bounds", tuple(round(x, 3) for x in lo), tuple(round(x, 3) for x in hi))
        print("  materials", [m.name for m in me.materials], "uv", [u.name for u in me.uv_layers], "groups", len(o.vertex_groups), "colors", [c.name for c in me.color_attributes])
        for m in me.materials:
            if m and m.use_nodes:
                for n in m.node_tree.nodes:
                    if n.type == "TEX_IMAGE" and n.image:
                        print("   tex", n.label or n.name, n.image.name, tuple(n.image.size))
        # Depth histogram by height: how far back (+/-Y) the mesh reaches per slice.
        for z0 in [i * 0.1 for i in range(0, 22)]:
            sl = [w for w in ws if z0 <= (w.z - lo.z) / (hi.z - lo.z) * 1.0 * 2 < z0 + 0.1]
            if sl:
                print("  slice %.1f n=%d x[%.2f,%.2f] y[%.2f,%.2f]" % (z0, len(sl), min(w.x for w in sl), max(w.x for w in sl), min(w.y for w in sl), max(w.y for w in sl)))
    if o.type == "ARMATURE":
        for b in o.data.bones:
            h = o.matrix_world @ b.head_local
            t = o.matrix_world @ b.tail_local
            print("  BONE", b.name, "parent", b.parent and b.parent.name, "head", tuple(round(x, 3) for x in h), "tail", tuple(round(x, 3) for x in t))
for a in bpy.data.actions:
    print("ACTION", a.name)
