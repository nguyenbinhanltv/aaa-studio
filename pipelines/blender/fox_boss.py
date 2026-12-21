"""Suhsin // Vermilion Fox Incarnate: rig, chains, clips and export (headless bpy).

  blender -b --python pipelines/blender/fox_boss.py -- duel
  blender -b --python pipelines/blender/fox_boss.py -- colossal

Input:  work/boss_fox/fox-rigged.glb  (Tripo Image-to-3D Smart Mesh, Tripo auto-rig
        with the Mixamo convention, meshopt decoded by work/boss_fox/decode.mjs)
Output: tools/blender/out/boss_fox{,_colossal}-anim.glb (pack with gltf-transform
        meshopt into public/assets/boss_fox/).

Steps (duel):
 1. Normalise: feet at the origin, facing -Y in Blender (+Z in three.js), 1.95 m.
 2. Tripo fused the fox tails into a fan of strips behind the hips: those strips
    are removed and six tails are rebuilt as tapered fur tubes, 4 bones each.
 3. Chains: two ears (3 bones), three long back-hair chains (4), two crimson
    silk hip sashes (new ribbons, 4). Ears, hair and sashes are animated at
    runtime by springs; the tails are keyed (fan, lift, curl) and sprung on top.
 4. Weights: Tripo's skin is relaxed around shoulders, waist and hips, then
    normalised and limited to four influences.
 5. COLOR_0 masks for the three.js shader: r hair, g face front, b tail length.
    Face normals are bent toward a smooth ellipsoid for a clean cel step.
 6. Clips at 60 fps from pipelines/blender/fox_clips.py.
The colossal variant keeps the waist up, adds a mist base and an orb, is
decimated to ~16k triangles and scaled 14x.
"""
import bpy, bmesh, os, sys, math, json
from mathutils import Matrix, Vector, Quaternion

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import fox_clips as FC  # noqa: E402

PROJECT = os.path.normpath(os.path.join(HERE, "..", ".."))
SRC = os.path.join(PROJECT, "work", "boss_fox", "fox-rigged.glb")
OUT = os.path.join(PROJECT, "tools", "blender", "out")
MODE = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "duel"
HEIGHT = 1.95
GIANT = 14.0
FPS = 60


def smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def log(*a):
    print("[fox]", *a, flush=True)


# ------------------------------------------------------------------ load + normalise
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = FPS
bpy.ops.import_scene.gltf(filepath=SRC)
for o in list(scene.objects):
    if o.type == "MESH" and len(o.data.vertices) < 500:
        bpy.data.objects.remove(o)  # Tripo's stray icosphere
arm = next(o for o in scene.objects if o.type == "ARMATURE")
body = next(o for o in scene.objects if o.type == "MESH")
body.name = "fox_body"
for b in arm.data.bones:
    b.name = b.name.replace("mixamorig:", "")
for g in body.vertex_groups:
    g.name = g.name.replace("mixamorig:", "")
assert arm.matrix_world == Matrix.Identity(4) and body.matrix_world == Matrix.Identity(4)

# Tripo's character faces +X with her left on +Y; feet near (0.42, 0).
lo_z = min(v.co.z for v in body.data.vertices)
hi_z = max(v.co.z for v in body.data.vertices)
feet = (arm.data.bones["LeftFoot"].head_local + arm.data.bones["RightFoot"].head_local) / 2
S = HEIGHT / (hi_z - lo_z)
M = Matrix.Scale(S, 4) @ Matrix.Rotation(-math.pi / 2, 4, "Z") @ Matrix.Translation((-feet.x, -feet.y, -lo_z))
arm.data.transform(M)
body.data.transform(M)
body.data.update()
log("scale %.3f, height %.3f" % (S, max(v.co.z for v in body.data.vertices)))
for b in arm.data.bones:
    pass
BONE = {b.name: (b.head_local.copy(), b.tail_local.copy()) for b in arm.data.bones}

# Base colour texture, for classifying strips by colour.
mat = body.data.materials[0]
mat.name = "fox_body"
img = None
for n in mat.node_tree.nodes:
    if n.type == "TEX_IMAGE" and n.image and "basecolor" in n.image.name:
        img = n.image
# Drop the normal and metal/rough maps: the cel shader uses albedo only.
for n in list(mat.node_tree.nodes):
    if n.type == "TEX_IMAGE" and n.image is not img:
        mat.node_tree.nodes.remove(n)
W, H = img.size
PX = img.pixels[:]


def texel(uv):
    x = int((uv.x % 1) * (W - 1))
    y = int((uv.y % 1) * (H - 1))
    i = (y * W + x) * 4
    return PX[i], PX[i + 1], PX[i + 2]


def components(bm):
    seen = set()
    out = []
    for v in bm.verts:
        if v.index in seen:
            continue
        stack = [v]
        seen.add(v.index)
        ids = []
        while stack:
            a = stack.pop()
            ids.append(a)
            for e in a.link_edges:
                b = e.other_vert(a)
                if b.index not in seen:
                    seen.add(b.index)
                    stack.append(b)
        out.append(ids)
    return out


def colours(bm):
    uvl = bm.loops.layers.uv.active
    col = {}
    for f in bm.faces:
        for l in f.loops:
            col[l.vert.index] = texel(l[uvl].uv)
    return col


# ------------------------------------------------------------------ remove fused tails
hips_head = BONE["Hips"][0]
back_plane = hips_head.y + 0.07 * S  # behind the pelvis (character back is +Y)
bm = bmesh.new()
bm.from_mesh(body.data)
bm.verts.ensure_lookup_table()
col = colours(bm)
comps = components(bm)
doomed = []
for c in comps:
    n = len(c)
    cy = sum(v.co.y for v in c) / n
    zmax = max(v.co.z for v in c)
    zmin = min(v.co.z for v in c)
    ymax = max(v.co.y for v in c)
    # The tail fan: strips centred well behind the pelvis, below the waist,
    # reaching far back. Long hair also hangs behind but starts at the head.
    if cy > back_plane and zmax < 0.6 * HEIGHT and zmin > 0.05 * HEIGHT and ymax > back_plane + 0.12:
        doomed.extend(c)
log("tail strips removed: %d verts of %d" % (len(doomed), len(bm.verts)))
bmesh.ops.delete(bm, geom=doomed, context="VERTS")
bm.to_mesh(body.data)
bm.free()

# ------------------------------------------------------------------ masks (COLOR_0)
me = body.data
mask = me.color_attributes.new("Mask", "FLOAT_COLOR", "POINT")
me.color_attributes.active_color = mask
bm = bmesh.new()
bm.from_mesh(me)
bm.verts.ensure_lookup_table()
col = colours(bm)
comps = components(bm)
head0, head1 = BONE["Head"]
head_c = head0 + (head1 - head0) * 0.45
spine_y = BONE["Spine2"][0].y
hair_long = set()  # back-hair vertices that hang below the head
hair_any = set()
for c in comps:
    n = len(c)
    cs = [col.get(v.index, (0, 0, 0)) for v in c]
    r = sum(x[0] for x in cs) / n
    g = sum(x[1] for x in cs) / n
    b = sum(x[2] for x in cs) / n
    zmax = max(v.co.z for v in c)
    cy = sum(v.co.y for v in c) / n
    grey = abs(r - b) < 0.07 and abs(r - g) < 0.07 and r > 0.55
    if grey and zmax > 0.62 * HEIGHT:
        for v in c:
            hair_any.add(v.index)
        if cy > spine_y and min(v.co.z for v in c) < head0.z - 0.05:
            for v in c:
                if v.co.z < head0.z + 0.02 and v.co.y > spine_y - 0.02:
                    hair_long.add(v.index)
face_front = {}
for v in bm.verts:
    d = v.co - head_c
    # Front of the head (-Y), between chin and brow.
    w = smooth(0.0, 0.035, -(v.co.y - head_c.y)) * smooth(head0.z - 0.02, head0.z + 0.03, v.co.z) * (
        1 - smooth(head_c.z + 0.07, head_c.z + 0.1, v.co.z)) * (1 - smooth(0.07, 0.1, abs(d.x)))
    face_front[v.index] = w
values = []
for i in range(len(me.vertices)):
    values.extend((1.0 if i in hair_any else 0.0, 0.0 if i in hair_any else face_front.get(i, 0.0), 0.0, 0.0))
mask.data.foreach_set("color", values)
log("hair verts %d (long %d), face verts %d" % (len(hair_any), len(hair_long), sum(1 for w in face_front.values() if w > 0.5)))

# Smooth face normals: bend the face toward a front-flattened ellipsoid.
me.update()
normals = [v.normal.copy() for v in me.vertices]
for i, w in face_front.items():
    if w <= 0 or i in hair_any:
        continue
    d = (me.vertices[i].co - (head_c + Vector((0, 0.02, 0)))) * Vector((1.0, 0.7, 1.25))
    normals[i] = normals[i].lerp(d.normalized(), 0.85 * w).normalized()
try:
    me.normals_split_custom_set_from_vertices(normals)
except Exception as e:  # pragma: no cover
    log("custom normals skipped:", e)
bm.free()

# ------------------------------------------------------------------ bones
bpy.context.view_layer.objects.active = arm
arm.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
eb = arm.data.edit_bones


def chain(name, pts, parent, roll_up=Vector((0, 0, 1))):
    bones = []
    for j in range(len(pts) - 1):
        b = eb.new("%s_%d" % (name, j))
        b.head = pts[j]
        b.tail = pts[j + 1]
        b.parent = bones[-1] if bones else eb[parent]
        b.use_connect = bool(bones)
        b.use_deform = True
        bones.append(b)
    return [b.name for b in bones]


def bezier(p0, p1, p2, p3, u):
    a = 1 - u
    return p0 * a * a * a + p1 * 3 * a * a * u + p2 * 3 * a * u * u + p3 * u * u * u


# Tails: six fanned curves from the sacrum, curling up at the tips.
TAILS = []
base = Vector((0, hips_head.y + 0.07, hips_head.z - 0.07))
LAYOUT = [(-32, 0.22), (32, 0.22), (-62, 0.0), (62, 0.0), (-84, -0.2), (84, -0.2)]
TAIL_LEN = 1.25
for i, (phi, elev) in enumerate(LAYOUT):
    a = math.radians(phi)
    # phi > 0 fans to the character's left (+X); her back is +Y.
    D = Vector((math.sin(a), math.cos(a) * 0.75, 0)).normalized()
    up = Vector((0, 0, 1))
    p0 = base + Vector((0.03 * math.copysign(1, phi), 0, 0))
    p1 = p0 + D * 0.38 + up * (elev * 0.4 - 0.14)
    p2 = p0 + D * 0.86 + up * (elev * 0.9 - 0.12)
    p3 = p0 + D * TAIL_LEN + up * (elev * 1.2 + 0.2)
    curve = (p0, p1, p2, p3)
    joints = [bezier(*curve, u) for u in (0, 0.25, 0.5, 0.75, 1.0)]
    names = chain("Tail%d" % i, joints, "Hips")
    TAILS.append(dict(names=names, curve=curve, side=math.copysign(1, phi), D=D))

# Ears: from the base of each ear's strips up to the tip.
ear_pts = {}
for side, sgn in (("L", 1), ("R", -1)):
    vs = [v.co for v in me.vertices if v.co.z > head1.z - 0.01 and v.co.x * sgn > 0.025]
    if not vs:
        log("no ear verts for", side)
        continue
    top = max(v.z for v in vs)
    tip_vs = [v for v in vs if v.z > top - 0.03]
    base_vs = [v for v in vs if v.z < head1.z + 0.03]
    tip = sum(tip_vs, Vector()) / len(tip_vs)
    eb_ = sum(base_vs, Vector()) / len(base_vs) if base_vs else tip - Vector((0, 0, 0.12))
    eb_.z = head1.z - 0.01
    ear_pts[side] = (eb_, tip)
    chain("Ear" + side, [eb_.lerp(tip, u) for u in (0, 0.35, 0.7, 1.0)], "Head")

# Long hair: three chains through the centroids of the back hair in height bands.
HAIR = {}
if hair_long:
    hv = [me.vertices[i].co for i in hair_long]
    z_top, z_bot = head0.z - 0.02, min(v.z for v in hv) + 0.03
    xs = sorted(v.x for v in hv)
    cut1, cut2 = xs[len(xs) // 3], xs[2 * len(xs) // 3]
    for name, sel in (("HairR", lambda x: x < cut1), ("HairC", lambda x: cut1 <= x < cut2), ("HairL", lambda x: x >= cut2)):
        group = [v for v in hv if sel(v.x)]
        pts = []
        for k in range(5):
            z = z_top + (z_bot - z_top) * k / 4
            band = [v for v in group if abs(v.z - z) < (z_top - z_bot) / 8 + 0.02] or group
            c = sum(band, Vector()) / len(band)
            pts.append(Vector((c.x, c.y, z)))
        HAIR[name] = (pts, z_top, z_bot, cut1, cut2)
        chain(name, pts, "Neck")

# Hip sashes: new crimson silk ribbons hanging from the sides of the waist.
SASH = {}
hipL = BONE["LeftUpLeg"][0]
for side, sgn in (("L", 1), ("R", -1)):
    top = Vector((sgn * (abs(hipL.x) + 0.13), hips_head.y - 0.02, hips_head.z + 0.06))
    pts = [top + Vector((sgn * 0.05 * u, 0.04 * u, -0.78 * u)) for u in (0, 0.25, 0.5, 0.75, 1.0)]
    SASH[side] = pts
    chain("Sash" + side, pts, "Hips")
bpy.ops.object.mode_set(mode="OBJECT")
BONE = {b.name: (b.head_local.copy(), b.tail_local.copy()) for b in arm.data.bones}


def vgroup(obj, name):
    return obj.vertex_groups.get(name) or obj.vertex_groups.new(name=name)


def along(u, n=4):
    """Weights over n bones for a position u in 0..1 along a chain."""
    x = min(n - 1e-4, max(0.0, u * n))
    ws = [max(0.0, 1 - abs(x - (j + 0.5))) for j in range(n)]
    if x < 0.5:
        ws[0] = 1
    if x > n - 0.5:
        ws[-1] = 1
    s = sum(ws)
    return [w / s for w in ws]


def reweight(obj, idx, new, keep=0.0):
    """Replace vertex idx's weights by `new` {group: w}, keeping `keep` of the old."""
    v = obj.data.vertices[idx]
    old = [(g.group, g.weight) for g in v.groups]
    for gi, w in old:
        obj.vertex_groups[gi].add([idx], w * keep, "REPLACE")
    for name, w in new.items():
        if w > 1e-4:
            vg = vgroup(obj, name)
            cur = 0.0
            for g in v.groups:
                if g.group == vg.index:
                    cur = g.weight
            vg.add([idx], cur + w * (1 - keep), "REPLACE")


# Ear weights.
for side, (b0, b1) in ear_pts.items():
    sgn = 1 if side == "L" else -1
    L = (b1 - b0).length
    for v in me.vertices:
        if v.co.z > b0.z - 0.01 and v.co.x * sgn > 0.02:
            u = (v.co - b0).dot((b1 - b0).normalized()) / L
            if u < -0.05:
                continue
            ws = along(max(0, u), 3)
            keep = 1 - smooth(-0.05, 0.12, u)
            reweight(body, v.index, {"Ear%s_%d" % (side, j): ws[j] for j in range(3)}, keep)

# Hair weights.
for name, (pts, z_top, z_bot, cut1, cut2) in HAIR.items():
    for i in hair_long:
        x = me.vertices[i].co.x
        if (name == "HairR" and x >= cut1) or (name == "HairC" and not (cut1 <= x < cut2)) or (name == "HairL" and x < cut2):
            continue
        z = me.vertices[i].co.z
        u = (z_top - z) / (z_top - z_bot)
        ws = along(max(0.0, u), 4)
        keep = 1 - smooth(0.0, 0.18, u)
        reweight(body, i, {"%s_%d" % (name, j): ws[j] for j in range(4)}, keep)

# Relax Tripo's skin around shoulders, waist and hips, then normalise.
def relax(obj, names, factor=0.5, repeat=3):
    """Move each listed group's weights toward the neighbours' mean (Laplacian)."""
    me = obj.data
    nbr = [[] for _ in me.vertices]
    for e in me.edges:
        a, b = e.vertices
        nbr[a].append(b)
        nbr[b].append(a)
    gids = {obj.vertex_groups[n].index: n for n in names if obj.vertex_groups.get(n)}
    w = {gi: [0.0] * len(me.vertices) for gi in gids}
    for v in me.vertices:
        for g in v.groups:
            if g.group in w:
                w[g.group][v.index] = g.weight
    changed = 0
    for gi, arr in w.items():
        for _ in range(repeat):
            nxt = arr[:]
            for i, ns in enumerate(nbr):
                if ns:
                    m = sum(arr[j] for j in ns) / len(ns)
                    nxt[i] = arr[i] + (m - arr[i]) * factor
            arr[:] = nxt
        vg = obj.vertex_groups[gi]
        for i, x in enumerate(arr):
            if x > 1e-4:
                vg.add([i], x, "REPLACE")
                changed += 1
    log("relaxed weights on", len(gids), "groups,", changed, "entries")


relax(body, ["Spine", "Spine1", "Spine2", "Hips", "LeftShoulder", "RightShoulder", "LeftArm", "RightArm",
             "LeftUpLeg", "RightUpLeg", "Neck"])


# ------------------------------------------------------------------ new geometry
def tube_object(name, rings, segs, frame_fn, radius_fn, material, groups_fn, mask_fn):
    """A tapered tube along frame_fn(u) -> (point, tangent); UV u along, v around."""
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new("UVMap")
    grid = []
    for r in range(rings + 1):
        u = r / rings
        p, t = frame_fn(u)
        n1 = t.cross(Vector((0, 0, 1)))
        if n1.length < 1e-4:
            n1 = t.cross(Vector((1, 0, 0)))
        n1.normalize()
        n2 = t.cross(n1).normalized()
        row = []
        for s in range(segs):
            a = 2 * math.pi * s / segs
            rad = radius_fn(u, a)
            row.append(bm.verts.new(p + (n1 * math.cos(a) + n2 * math.sin(a)) * rad))
        grid.append(row)
    tip = bm.verts.new(frame_fn(1.0)[0] + frame_fn(1.0)[1] * 0.06)
    for r in range(rings):
        for s in range(segs):
            a, b = grid[r][s], grid[r][(s + 1) % segs]
            c, d = grid[r + 1][(s + 1) % segs], grid[r + 1][s]
            f = bm.faces.new((a, b, c, d))
            for l, (uu, vv) in zip(f.loops, ((r, s), (r, s + 1), (r + 1, s + 1), (r + 1, s))):
                l[uvl].uv = (uu / rings, vv / segs)
    for s in range(segs):
        f = bm.faces.new((grid[rings][s], grid[rings][(s + 1) % segs], tip))
        for l, (uu, vv) in zip(f.loops, ((rings, s), (rings, s + 1), (rings + 0.5, s + 0.5))):
            l[uvl].uv = (min(1, uu / rings), vv / segs)
    m = bpy.data.meshes.new(name)
    bm.to_mesh(m)
    bm.free()
    obj = bpy.data.objects.new(name, m)
    scene.collection.objects.link(obj)
    m.materials.append(material)
    ca = m.color_attributes.new("Mask", "FLOAT_COLOR", "POINT")
    m.color_attributes.active_color = ca
    vals = []
    nverts = len(m.vertices)
    for i in range(nverts):
        ring = min(rings + 1, i // segs)
        u = min(1.0, ring / rings)
        vals.extend(mask_fn(u))
        for gname, w in groups_fn(u).items():
            if w > 1e-4:
                vgroup(obj, gname).add([i], w, "REPLACE")
    ca.data.foreach_set("color", vals)
    for p in m.polygons:
        p.use_smooth = True
    return obj


def flat_material(name, rgb, rough=0.8):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1)
    bsdf.inputs["Roughness"].default_value = rough
    return m


def bezier_frame(curve):
    def f(u):
        p = bezier(*curve, u)
        e = 1e-3
        t = (bezier(*curve, min(1, u + e)) - bezier(*curve, max(0, u - e))).normalized()
        return p, t

    return f


def join_into(target, objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    target.select_set(True)
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.join()


extra = []
if MODE == "duel":
    tail_mat = flat_material("fox_tail", (0.95, 0.9, 0.88), 0.9)
    for i, t in enumerate(TAILS):
        names = t["names"]

        def radius(u, a, seed=i):
            fat = 0.035 + 0.105 * math.sin(math.pi * min(1.0, u * 1.08)) ** 0.75 * (1 - u) ** 0.25
            tuft = 1 + smooth(0.45, 0.9, u) * 0.22 * math.sin(5 * a + u * 19 + seed)
            return max(0.004, fat * tuft * (1 - smooth(0.93, 1.0, u) * 0.85))

        obj = tube_object(
            "fox_tail_%d" % i, 26, 12, bezier_frame(t["curve"]), radius, tail_mat,
            lambda u, names=names: {names[j]: w for j, w in enumerate(along(u, 4))},
            lambda u: (0.0, 0.0, u, 1.0),
        )
        extra.append(obj)
    sash_mat = flat_material("fox_sash", (0.55, 0.02, 0.05), 0.55)
    for side, pts in SASH.items():
        names = ["Sash%s_%d" % (side, j) for j in range(4)]
        bm = bmesh.new()
        uvl = bm.loops.layers.uv.new("UVMap")
        rows = []
        RINGS = 16
        for r in range(RINGS + 1):
            u = r / RINGS
            seg = min(3, int(u * 4))
            f = u * 4 - seg
            p = pts[seg].lerp(pts[seg + 1], f) if seg < 4 else pts[4]
            w = 0.07 + 0.03 * u
            rows.append((bm.verts.new(p + Vector((-w, -0.02, 0))), bm.verts.new(p + Vector((w, 0.02, 0)))))
        for r in range(RINGS):
            f = bm.faces.new((rows[r][0], rows[r][1], rows[r + 1][1], rows[r + 1][0]))
            for l, uv in zip(f.loops, ((r, 0), (r, 1), (r + 1, 1), (r + 1, 0))):
                l[uvl].uv = (uv[0] / RINGS, uv[1])
        m = bpy.data.meshes.new("fox_sash_" + side)
        bm.to_mesh(m)
        bm.free()
        obj = bpy.data.objects.new("fox_sash_" + side, m)
        scene.collection.objects.link(obj)
        m.materials.append(sash_mat)
        ca = m.color_attributes.new("Mask", "FLOAT_COLOR", "POINT")
        m.color_attributes.active_color = ca
        vals = []
        for i in range(len(m.vertices)):
            u = (i // 2) / RINGS
            vals.extend((0, 0, 0, 0))
            for j, w in enumerate(along(u, 4)):
                vgroup(obj, names[j]).add([i], w, "REPLACE")
        ca.data.foreach_set("color", vals)
        extra.append(obj)
    join_into(body, extra)

# ------------------------------------------------------------------ colossal geometry
if MODE == "colossal":
    waist = BONE["Spine"][0].z - 0.06
    # Below the waist only the arms and hands survive (they hang beside the skirt).
    names = {g.index: g.name for g in body.vertex_groups}
    limb = set()
    for v in body.data.vertices:
        if v.groups:
            top = max(v.groups, key=lambda g: g.weight)
            if any(k in names[top.group] for k in ("Arm", "Hand")):
                limb.add(v.index)
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < waist and v.index not in limb], context="VERTS")
    bm.to_mesh(body.data)
    bm.free()
    tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
    target = 14500
    if tris > target:
        mod = body.modifiers.new("decimate", "DECIMATE")
        mod.ratio = target / tris
        mod.use_collapse_triangulate = True
        bpy.context.view_layer.objects.active = body
        # The armature modifier must not be applied: move decimate to the top.
        bpy.ops.object.modifier_move_to_index(modifier="decimate", index=0)
        bpy.ops.object.modifier_apply(modifier="decimate")
    log("colossal body tris", sum(len(p.vertices) - 2 for p in body.data.polygons))
    # Mist base: a flared skirt of glowing vermilion fog from the waist down.
    mist_mat = flat_material("fox_mist", (1, 0.3, 0.2))
    hip = BONE["Hips"][0]

    def mist_frame(u):
        return Vector((0, hip.y, waist + 0.02 - (1 - u) * 1.3)), Vector((0, 0, 1))

    def mist_radius(u, a):
        return 0.19 + (1 - u) ** 1.8 * 0.62 + 0.03 * math.sin(a * 3 + u * 9)

    mist = tube_object("fox_mist", 12, 28, mist_frame, mist_radius, mist_mat, lambda u: {"Hips": 1.0},
                       lambda u: (0, 0, 0, 1))
    orb_mat = flat_material("fox_orb", (1, 0.4, 0.3))
    chest = BONE["Spine2"][0]
    orb_c = Vector((0, chest.y - 0.32, chest.z - 0.05))
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    ob = arm.data.edit_bones.new("Orb")
    ob.head = orb_c
    ob.tail = orb_c + Vector((0, 0, 0.1))
    ob.parent = arm.data.edit_bones["Spine2"]
    # The colossal has no legs, tails or sashes.
    for b in list(arm.data.edit_bones):
        if any(k in b.name for k in ("UpLeg", "Leg", "Foot", "Toe", "Tail", "Sash")):
            arm.data.edit_bones.remove(b)
    bpy.ops.object.mode_set(mode="OBJECT")
    BONE = {b.name: (b.head_local.copy(), b.tail_local.copy()) for b in arm.data.bones}
    orb = tube_object("fox_orb", 10, 16,
                      lambda u: (orb_c + Vector((0, 0, -0.085 + 0.17 * u)), Vector((0, 0, 1))),
                      lambda u, a: max(0.01, 0.085 * math.sin(math.pi * u)), orb_mat, lambda u: {"Orb": 1.0},
                      lambda u: (0, 0, 0, 1))
    join_into(body, [mist, orb])
    for g in list(body.vertex_groups):
        if g.name not in arm.data.bones:
            body.vertex_groups.remove(g)

# Skin: make sure everything follows the armature, normalise, four influences.
bpy.ops.object.select_all(action="DESELECT")
body.select_set(True)
bpy.context.view_layer.objects.active = body
if not any(m.type == "ARMATURE" for m in body.modifiers):
    mod = body.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
body.parent = arm
bpy.ops.object.vertex_group_normalize_all(lock_active=False)
bpy.ops.object.vertex_group_limit_total(limit=4)
bpy.ops.object.vertex_group_normalize_all(lock_active=False)

if MODE == "colossal":
    G = Matrix.Scale(GIANT, 4)
    arm.data.transform(G)
    body.data.transform(G)
    BONE = {b.name: (b.head_local.copy(), b.tail_local.copy()) for b in arm.data.bones}

tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
log("triangles", tris, "bones", len(arm.data.bones), "groups", len(body.vertex_groups))

# ------------------------------------------------------------------ baking
REST = {b.name: b.matrix_local.to_3x3() for b in arm.data.bones}
for pb in arm.pose.bones:
    pb.rotation_mode = "QUATERNION"
FINGERS = {}
for side in ("Left", "Right"):
    h = arm.data.bones.get(side + "Hand")
    if not h:
        continue
    idx = arm.data.bones.get(side + "HandIndex1")
    pin = arm.data.bones.get(side + "HandPinky1")
    across = (idx.head_local - pin.head_local).normalized()
    for f in ("Index", "Middle", "Ring", "Pinky"):
        names = [side + "Hand%s%d" % (f, k) for k in (1, 2, 3) if (side + "Hand%s%d" % (f, k)) in arm.data.bones]
        if not names:
            continue
        b0 = arm.data.bones[names[0]]
        d = (arm.data.bones[names[-1]].tail_local - b0.head_local).normalized()
        axis = across.copy()
        # Choose the sign that curls the fingertip toward the body's midline.
        inward = Vector((-math.copysign(1, b0.head_local.x), 0, 0))
        test = Matrix.Rotation(0.5, 3, axis) @ d
        if (test - d).dot(inward) < 0:
            axis.negate()
        FINGERS.setdefault(side, []).append((names, axis))


def R3(x, y, z):
    return (Matrix.Rotation(math.radians(z), 3, "Z") @ Matrix.Rotation(math.radians(y), 3, "Y")
            @ Matrix.Rotation(math.radians(x), 3, "X"))


BODY = [n for n in FC.BASE if n in arm.data.bones]
TAIL_BONES = [n for t in TAILS for n in t["names"]] if MODE == "duel" else []
TAIL_AXES = []
for t in TAILS:
    Dh = Vector((t["D"].x, t["D"].y, 0)).normalized()
    TAIL_AXES.append((t["side"], Dh.cross(Vector((0, 0, 1))).normalized()))
arm.animation_data_create()
SCALE_LOC = GIANT if MODE == "colossal" else 1.0


def bake(clip):
    act = bpy.data.actions.new(clip.name)
    act.use_fake_user = True
    arm.animation_data.action = act
    prev = {}
    for f in range(clip.frames + 1):
        t = 0.0 if (clip.loop and f == clip.frames) else min(f / FPS, clip.dur)
        pose = clip.pose(t)
        world = {}
        for n in BODY:
            x, y, z = pose[n]
            if n.startswith("Right"):
                y, z = -y, -z
            world[n] = R3(x, y, z)
        spread, lift, curl = pose["tails"]
        if MODE == "duel":
            for i, t_ in enumerate(TAILS):
                side, axis = TAIL_AXES[i]
                outward = Matrix.Rotation(math.radians(-spread * side), 3, "Z")
                world[t_["names"][0]] = Matrix.Rotation(math.radians(lift), 3, axis) @ outward
                for j in (1, 2, 3):
                    world[t_["names"][j]] = Matrix.Rotation(math.radians(curl * j / 3), 3, axis)
        for side, key in (("Left", "clawL"), ("Right", "clawR")):
            c = pose[key][0]
            for names, axis in FINGERS.get(side, []):
                for k, n in enumerate(names):
                    world[n] = Matrix.Rotation(math.radians(c * (55 if k == 0 else 70)), 3, axis)
        if "Orb" in arm.data.bones:
            world["Orb"] = Matrix.Identity(3)
        for n, Rw in world.items():
            if n not in arm.pose.bones:
                continue
            Rr = REST[n]
            q = (Rr.inverted() @ Rw @ Rr).to_quaternion()
            if n in prev and prev[n].dot(q) < 0:
                q.negate()
            prev[n] = q
            pb = arm.pose.bones[n]
            pb.rotation_quaternion = q
            pb.keyframe_insert("rotation_quaternion", frame=f, group=n)
        hx, hy, hz = pose["hips_loc"]
        # Character (right, forward, up) -> armature (-X, -Y, +Z).
        d = Vector((-hx, -hy, hz)) * SCALE_LOC
        pb = arm.pose.bones["Hips"]
        pb.location = REST["Hips"].inverted() @ d
        pb.keyframe_insert("location", frame=f, group="Hips")
        if "Orb" in arm.pose.bones:
            s = max(0.001, pose["orb"][0])
            arm.pose.bones["Orb"].scale = (s, s, s)
            arm.pose.bones["Orb"].keyframe_insert("scale", frame=f, group="Orb")
    tr = arm.animation_data.nla_tracks.new()
    tr.name = clip.name
    tr.strips.new(clip.name, 0, act)
    tr.mute = True
    arm.animation_data.action = None
    log("baked", clip.name, clip.frames, "frames")


clips = FC.duel_clips() if MODE == "duel" else FC.colossal_clips()
for c in clips:
    bake(c)
for pb in arm.pose.bones:
    pb.matrix_basis = Matrix.Identity(4)
scene.frame_start = 0
scene.frame_end = max(c.frames for c in clips)
for tr in arm.animation_data.nla_tracks:
    tr.mute = False

# ------------------------------------------------------------------ export
os.makedirs(OUT, exist_ok=True)
name = "boss_fox" if MODE == "duel" else "boss_fox_colossal"
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, name + ".blend"), compress=True)
bpy.ops.object.select_all(action="DESELECT")
arm.select_set(True)
body.select_set(True)
bpy.context.view_layer.objects.active = arm
glb = os.path.join(OUT, name + "-anim.glb")
bpy.ops.export_scene.gltf(
    filepath=glb,
    use_selection=True,
    export_format="GLB",
    export_image_format="JPEG",
    export_jpeg_quality=90,
    export_vertex_color="ACTIVE",
    export_animations=True,
    export_animation_mode="ACTIONS",
    export_frame_range=False,
    export_force_sampling=True,
    export_frame_step=1,
    export_anim_slide_to_zero=True,
    export_optimize_animation_size=True,
    export_optimize_animation_keep_anim_armature=False,
    export_all_influences=False,
    export_def_bones=False,
    export_skins=True,
    export_yup=True,
)
info = dict(
    mode=MODE,
    triangles=tris,
    bones=len(arm.data.bones),
    clips={c.name: dict(duration=c.frames / FPS, strike=c.strike, loop=c.loop) for c in clips},
)
with open(os.path.join(OUT, name + ".json"), "w") as fh:
    json.dump(info, fh, indent=1)
log("wrote", glb, json.dumps(info))
