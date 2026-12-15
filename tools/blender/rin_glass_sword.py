"""Rin's water-glass greatsword for the transformation's sword beat, after the clip the user gave
(C:/Users/PC/Videos/1215/1215-1.mp4, 1.98-2.5 s): a long mass of water turned to glass rising from her raised hand,
lumpy and ridged, with antler-like branches and short splash spikes along it. Built from code, no generator.

    blender -b --python tools/blender/rin_glass_sword.py [-- --out <folder>] [-- --preview]

Writes  <out>/rin_glass_sword.glb   node "Glass_Sword"  (and <out>/rin_glass_sword.png with --preview)
(<out> defaults to tools/blender/out/glass; nothing under public/ is touched.)

  - origin at the hilt (her hand), the blade rising along +Y in glTF (+Z here), 3.4 m long
  - UV: v = height / length (0 at the hilt, 1 at the tip; the game grows it upward on v), u = angle round the
    nearest spine / (2 pi)
  - one mesh, no material; overlapping parts are not merged (it is drawn additively)
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.normpath(os.path.join(HERE, "..", ".."))
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = ARGS[ARGS.index("--out") + 1] if "--out" in ARGS else os.path.join(PROJECT, "tools", "blender", "out", "glass")
PREVIEW = "--preview" in ARGS

LENGTH = 3.4
random.seed(1215)


def spine_point(t):
    """The main body's centre line: a slow S out to the side, the tip leaning further."""
    return Vector((0.16 * math.sin(t * 2.6) + 0.22 * t * t, 0.05 * math.sin(t * 4.0 + 1.0), LENGTH * t))


def frame(p0, p1, up=Vector((0, 1, 0))):
    d = (p1 - p0).normalized()
    if abs(d.dot(up)) > 0.95:
        up = Vector((1, 0, 0))
    x = up.cross(d).normalized()
    y = d.cross(x).normalized()
    return d, x, y


def tube(bm, points, radius, sides, lump, seed, flat=1.0, cap_start=True):
    """A closed, tapered tube along `points`; radius(t) and a lumpy noise on every ring. Returns nothing."""
    n = len(points)
    rings = []
    for i, p in enumerate(points):
        t = i / (n - 1)
        a = points[max(0, i - 1)]
        b = points[min(n - 1, i + 1)]
        _, x, y = frame(a, b)
        r = radius(t)
        ring = []
        for k in range(sides):
            an = 2 * math.pi * k / sides
            q = Vector((math.cos(an) * 3.0 + seed, math.sin(an) * 3.0, t * 9.0 + seed * 0.7))
            j = 1.0 + lump * noise.noise(q) + 0.5 * lump * noise.noise(q * 2.7)
            # ridges: a few sharp creases round the ring, as water folding over itself
            j *= 1.0 + 0.18 * lump * max(0.0, math.cos(an * 3 + t * 7 + seed)) ** 6
            # crinkled edges: fine noise strongest where the slab is thinnest (its two edges)
            j *= 1.0 + 0.6 * lump * noise.noise(q * 6.3) * abs(math.cos(an)) ** 2
            off = x * (math.cos(an) * r * j) + y * (math.sin(an) * r * j * flat)
            ring.append(bm.verts.new(p + off))
        rings.append(ring)
    for i in range(n - 1):
        for k in range(sides):
            a, b = rings[i][k], rings[i][(k + 1) % sides]
            c, d = rings[i + 1][(k + 1) % sides], rings[i + 1][k]
            bm.faces.new((a, b, c, d))
    # the far end closes on a point; the near end on a fan (hidden inside her hand or the body)
    tip = bm.verts.new(points[-1] + (points[-1] - points[-2]).normalized() * 0.02)
    for k in range(sides):
        bm.faces.new((rings[-1][k], rings[-1][(k + 1) % sides], tip))
    if cap_start:
        root = bm.verts.new(points[0])
        for k in range(sides):
            bm.faces.new((rings[0][(k + 1) % sides], rings[0][k], root))


def branch_points(start, direction, length, bend, steps):
    pts = []
    d = direction.normalized()
    p = start.copy()
    for i in range(steps):
        pts.append(p.copy())
        # bend up toward the blade's own direction, with a little wander
        d = (d + Vector((0, 0, bend)) + Vector((random.uniform(-.08, .08), random.uniform(-.08, .08), 0))).normalized()
        p = p + d * (length / (steps - 1))
    return pts


def build():
    bm = bmesh.new()
    # 1. The body: wide in its lower middle, a soft point, flattened to a thick slab of water.
    body = [spine_point(i / 63) for i in range(64)]

    def body_r(t):
        bulge = 1.0 + 0.35 * noise.noise(Vector((t * 6.0, 0.3, 1.7)))  # it swells and pinches like poured water
        return (0.08 + 0.24 * math.sin(math.pi * min(1.0, t * 1.15)) ** 0.8) * (1 - 0.85 * t ** 3) * bulge

    tube(bm, body, body_r, 24, 0.32, 0.0, flat=0.35)
    # 2. Antler branches off both edges of the upper two thirds, each with a fork or two.
    sides = [1, -1, 1, -1, 1, 1, -1]
    for i, s in enumerate(sides):
        t = 0.3 + 0.62 * i / (len(sides) - 1) + random.uniform(-0.03, 0.03)
        base = spine_point(t)
        r0 = body_r(t)
        # out to the side more than up: antlers, not a pine
        out = Vector((s, random.uniform(-0.3, 0.3), 0.2 + random.uniform(0, 0.35)))
        start = base + Vector((s * r0 * 0.5, 0, 0))
        length = random.uniform(0.6, 1.3) * (1.15 - 0.45 * t)
        pts = branch_points(start, out, length, 0.12, 11)
        thick = 0.06 + 0.035 * (1 - t)
        tube(bm, pts, lambda u, th=thick: th * (1 - 0.9 * u ** 0.8), 10, 0.45, i * 3.1, flat=0.5)
        for f in range(2):
            k = random.randint(3, 7)
            fork_dir = (pts[k + 1] - pts[k]).normalized() + Vector((random.uniform(-.2, .5) * s, random.uniform(-.4, .4), random.uniform(.2, .7)))
            fpts = branch_points(pts[k], fork_dir, length * random.uniform(0.3, 0.55), 0.15, 7)
            tube(bm, fpts, lambda u, th=thick * 0.6: th * (1 - 0.9 * u), 7, 0.4, i * 5.3 + f, flat=0.6)
    # 3. Splash spikes: short sharp points all along the body's edges.
    for i in range(18):
        t = random.uniform(0.12, 0.96)
        base = spine_point(t)
        s = random.choice([1, -1])
        out = Vector((s, random.uniform(-0.6, 0.6), random.uniform(0.1, 0.9)))
        start = base + Vector((s * body_r(t) * 0.7, 0, 0))
        pts = branch_points(start, out, random.uniform(0.06, 0.18), 0.05, 4)
        tube(bm, pts, lambda u, th=random.uniform(0.012, 0.03): th * (1 - 0.95 * u), 5, 0.2, i * 1.7)
    # 4. Droplets thrown off it, hanging in the water round the blade.
    for i in range(24):
        t = random.uniform(0.1, 1.0)
        c = spine_point(t) + Vector((random.uniform(-0.7, 0.7), random.uniform(-0.25, 0.25), random.uniform(-0.1, 0.25)))
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=random.uniform(0.012, 0.045),
                                   matrix=__import__("mathutils").Matrix.Translation(c))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # UV: v up the blade, u round the body
    uv = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            v = max(0.0, min(1.0, co.z / LENGTH))
            c = spine_point(v)
            u = (math.atan2(co.y - c.y, co.x - c.x) / (2 * math.pi)) % 1.0
            loop[uv].uv = (u, v)
    me = bpy.data.meshes.new("Glass_Sword")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new("Glass_Sword", me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ob = build()
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, "rin_glass_sword.glb")
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format="GLB", export_yup=True,
                              export_apply=True, export_animations=False, export_skins=False,
                              export_materials="NONE", export_vertex_color="NONE")
    tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    xs = [v.co.x for v in ob.data.vertices]
    print("WROTE %s  %d bytes  %d tris  %d verts  width %.2f m" % (
        os.path.relpath(path, PROJECT), os.path.getsize(path), tris, len(ob.data.vertices), max(xs) - min(xs)))
    if PREVIEW:
        scene = bpy.context.scene
        scene.render.engine = "BLENDER_WORKBENCH"
        scene.display.shading.light = "MATCAP"
        scene.display.shading.color_type = "SINGLE"
        scene.display.shading.single_color = (0.55, 0.8, 1.0)
        scene.render.resolution_x, scene.render.resolution_y = 900, 1200
        cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
        scene.collection.objects.link(cam)
        cam.location = (0.4, -6.2, 1.75)
        cam.rotation_euler = (math.radians(90), 0, 0)
        cam.data.lens = 35
        scene.camera = cam
        scene.render.filepath = os.path.join(OUT, "rin_glass_sword.png")
        bpy.ops.render.render(write_still=True)


main()
