"""Rin's summoned echo blade and the light shell of her greatsword, both derived from
her own greatsword mesh (no generator involved).

    blender -b --python tools/blender/rin_echo_blade.py [-- --out <folder>]

Reads   work/kit/backup-rin-A1/public/assets/weapons/rin_greatsword.glb
Writes  <out>/rin_echo_blade.glb          node "Echo_Blade"
        <out>/rin_greatsword_sheath.glb   node "Greatsword_Sheath"
(<out> defaults to tools/blender/out/weapons-up; nothing under public/ is touched.)

Echo blade: the greatsword stretched to 3.2 m with the blade at half its width, the
guard's side spikes swept out and back into wings, and the pommel drawn into a small
flame. It is then fused into one skin and reduced to at most 1,800 triangles.
  - origin at the point, the sword rising along +Y (it stands point-down in the floor)
  - UV: v runs from 0 at the point to 1 at the end of the flame, u across the flat
  - vertex colour: red = cutting edges and wing rims, green = the line down the middle
    of the blade, blue = guard and flame

Sheath: the blade of the greatsword from the guard up, as one closed skin pushed out
6 mm, at most 800 triangles, in the Greatsword node's own frame; v runs guard to tip.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.normpath(os.path.join(HERE, "..", ".."))
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SRC = os.path.join(PROJECT, "work", "kit", "backup-rin-A1", "public", "assets", "weapons", "rin_greatsword.glb")
OUT = ARGS[ARGS.index("--out") + 1] if "--out" in ARGS else os.path.join(PROJECT, "tools", "blender", "out", "weapons-up")

# Landmarks of the greatsword along its length (metres from the grip centre; Blender Z).
POMMEL_TOP = -0.09  # where the pommel ornament meets the grip
GRIP_TOP = 0.14
# New lengths, from the end of the flame to the point: 3.2 m in all.
FLAME, GRIP, GUARD, BLADE = 0.30, 0.25, 0.50, 2.15
LENGTH = FLAME + GRIP + GUARD + BLADE
ECHO_TRIS, SHEATH_TRIS = 1800, 800


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def load():
    """The greatsword as one welded mesh, blade along +Z from the grip centre, flat faces +-Y."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=SRC)
    marks = {o.name: (o.matrix_world.translation.z) for o in bpy.data.objects if o.type == "EMPTY"}
    ob = bpy.data.objects["Greatsword"]
    for o in list(bpy.data.objects):
        if o is not ob:
            bpy.data.objects.remove(o, do_unlink=True)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.materials.clear()
    return ob, marks["blade_hilt"], marks["blade_tip"]


def modifier(ob, kind, **settings):
    mod = ob.modifiers.new(kind, kind)
    for k, v in settings.items():
        setattr(mod, k, v)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier=mod.name)


def triangles(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def reduce(ob, target):
    """One fused skin at no more than `target` triangles."""
    modifier(ob, "REMESH", mode="VOXEL", voxel_size=0.009, adaptivity=0.0, use_smooth_shade=True)
    modifier(ob, "TRIANGULATE")
    for _ in range(3):
        n = triangles(ob)
        if n <= target:
            break
        modifier(ob, "DECIMATE", ratio=(target - 4) / n, use_collapse_triangulate=True)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=1e-6)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.validate()
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.data.update()


def widths(ob, bins=64):
    """Left and right edge of the mesh at each height, as a lookup by z."""
    zs = [v.co.z for v in ob.data.vertices]
    z0, z1 = min(zs), max(zs)
    lo, hi = [1e9] * bins, [-1e9] * bins
    for v in ob.data.vertices:
        k = min(bins - 1, int((v.co.z - z0) / (z1 - z0) * bins))
        lo[k], hi[k] = min(lo[k], v.co.x), max(hi[k], v.co.x)
    for k in range(bins):  # a band with no vertex takes its neighbour's
        if lo[k] > hi[k]:
            j = next(j for j in sorted(range(bins), key=lambda j: abs(j - k)) if lo[j] <= hi[j])
            lo[k], hi[k] = lo[j], hi[j]

    def at(z):
        k = min(bins - 1, max(0, int((z - z0) / (z1 - z0) * bins)))
        return lo[k], hi[k]

    return at, z0, z1


def finish(ob, name, colour=None):
    ob.name = ob.data.name = name
    mat = bpy.data.materials.new(name)
    try:
        mat.use_nodes = True
    except Exception:
        pass
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (0.5, 0.85, 1.0, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.3
    ob.data.materials.append(mat)
    for p in ob.data.polygons:
        p.material_index = 0
    if colour:
        layer = ob.data.color_attributes.new("Mask", "FLOAT_COLOR", "POINT")
        ob.data.color_attributes.active_color = layer
        for v in ob.data.vertices:
            layer.data[v.index].color = (*colour(v.co), 1.0)


def export(ob, file, colours):
    if ob.data.validate(verbose=True):
        print("NOTE", ob.name, "had invalid geometry; Blender repaired it before export")
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, file)
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format="GLB", export_yup=True, export_apply=True,
                              export_animations=False, export_skins=False, export_tangents=False,
                              export_vertex_color="ACTIVE" if colours else "NONE")
    zs = [v.co.z for v in ob.data.vertices]
    xs = [v.co.x for v in ob.data.vertices]
    print("WROTE %s  %d bytes  %d tris  %d verts  length %.3f m (%.3f .. %.3f)  width %.3f m" % (
        os.path.relpath(path, PROJECT), os.path.getsize(path), triangles(ob), len(ob.data.vertices),
        max(zs) - min(zs), min(zs), max(zs), max(xs) - min(xs)))


def echo_blade():
    ob, hilt, tip = load()
    bottom = min(v.co.z for v in ob.data.vertices)
    reach = max(abs(v.co.x) for v in ob.data.vertices)

    def along(z):  # metres from the end of the flame
        if z < POMMEL_TOP:
            return (z - bottom) / (POMMEL_TOP - bottom) * FLAME
        if z < GRIP_TOP:
            return FLAME + (z - POMMEL_TOP) / (GRIP_TOP - POMMEL_TOP) * GRIP
        if z < hilt:
            return FLAME + GRIP + (z - GRIP_TOP) / (hilt - GRIP_TOP) * GUARD
        return FLAME + GRIP + GUARD + (z - hilt) / (tip - hilt) * BLADE

    for v in ob.data.vertices:
        x, y, z = v.co
        s = along(z)
        guard = smooth(GRIP_TOP - 0.03, GRIP_TOP + 0.06, z) * (1 - smooth(hilt - 0.1, hilt + 0.04, z))
        blade = smooth(hilt - 0.08, hilt + 0.06, z)
        # Half as wide on the blade, a third wider across the guard.
        x *= 1 + 0.32 * guard - 0.5 * blade
        y *= 1 - 0.15 * blade
        # The side spikes sweep out and back toward the flame: wings.
        s -= 0.34 * guard * (abs(v.co.x) / reach) ** 1.5
        if s < FLAME and z < POMMEL_TOP:
            t = 1 - s / FLAME  # 1 at the very end
            r = (1 - t) ** 0.7 * (1 + 1.6 * t * (1 - t)) + 0.04
            x = x * r + 0.035 * math.sin(2.2 * math.pi * t) * t
            y *= r
        v.co = (x, y, s)
    ob.data.update()
    reduce(ob, ECHO_TRIS)

    # Point at the origin, the sword rising along +Z (exported as +Y): turn it over.
    # The fused skin loses a little at each end: bring it back to the full length.
    top = max(v.co.z for v in ob.data.vertices)
    low = min(v.co.z for v in ob.data.vertices)
    ob.data.transform(Matrix.Scale(LENGTH / (top - low), 4, (0, 0, 1)) @ Matrix.Translation((0, 0, -low)))
    ob.data.transform(Matrix.Translation((0, 0, LENGTH)) @ Matrix.Rotation(math.pi, 4, "X"))
    ob.data.update()
    at, z0, z1 = widths(ob)
    blade_top = z1 - (FLAME + GRIP + GUARD)  # where the blade ends and the guard begins
    span = max(abs(v.co.x) for v in ob.data.vertices)

    uv = ob.data.uv_layers.new(name="UVMap")
    for loop in ob.data.loops:
        co = ob.data.vertices[loop.vertex_index].co
        uv.data[loop.index].uv = (0.5 + co.x / (2 * span), (co.z - z0) / (z1 - z0))

    def colour(co):
        lo, hi = at(co.z)
        mid, half = (lo + hi) / 2, max(1e-4, (hi - lo) / 2)
        across = min(1.0, abs(co.x - mid) / half)
        on_blade = 1 - smooth(blade_top - 0.1, blade_top + 0.05, co.z)
        edge = smooth(0.55, 0.95, across)
        core = math.exp(-((co.x - mid) / (0.22 * half)) ** 2) * on_blade
        return (edge, core, 1 - on_blade)

    finish(ob, "Echo_Blade", colour)
    export(ob, "rin_echo_blade.glb", True)


def sheath():
    ob, hilt, tip = load()
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < hilt - 0.015], context="VERTS")
    holes = [e for e in bm.edges if len(e.link_faces) == 1]
    if holes:
        bmesh.ops.holes_fill(bm, edges=holes, sides=0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    reduce(ob, SHEATH_TRIS)
    # Out 6 mm along the normals, after the reduction so the skin clears the steel everywhere.
    modifier(ob, "DISPLACE", strength=0.006, mid_level=0.0, direction="NORMAL")
    zs = [v.co.z for v in ob.data.vertices]
    z0, z1 = min(zs), max(zs)
    span = max(abs(v.co.x) for v in ob.data.vertices)
    uv = ob.data.uv_layers.new(name="UVMap")
    for loop in ob.data.loops:
        co = ob.data.vertices[loop.vertex_index].co
        uv.data[loop.index].uv = (0.5 + co.x / (2 * span), (co.z - z0) / (z1 - z0))
    finish(ob, "Greatsword_Sheath")
    export(ob, "rin_greatsword_sheath.glb", False)


if __name__ == "__main__":
    echo_blade()
    sheath()
