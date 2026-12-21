"""Qingxiao's flying jian, second model (concept A2, "the guqin string").

    blender -b --python pipelines/blender/jian.py [-- --sheet]

Geometry comes from the Tripo image-to-model mesh work/weapons/tripo/raw/jian_v2.glb.
Its input picture was the front view drawn 2.5 times too wide (a sword this thin is
lost in a square picture otherwise); stand() squeezes the mesh back, setting the
width from the guard (62 mm) and the thickness, part by part, from the drawn edge view.
The surface comes from the concept drawing itself: three strips drawn by
work/xiao-ref/concepts/make-concept-a2.mjs into work/weapons/jian_v2/ (colour,
what glows, and a grey relief that becomes the normal map here). The strips lie
along the sword at 3.2 px per mm and are projected straight through the flat of
the blade, so the strings, the hui and the carving sit where the drawing has them.

Writes a staging file only, work/weapons/refined/qingxiao_jian_v2.glb:

    Qingxiao_Sword        <= 6000 triangles, with weapon_socket, blade_hilt, blade_tip
    Qingxiao_Sword_Small  <= 300 triangles, the escort sword, same material

Nothing under public/ is touched; copying it into the game is a separate step.
"""

import bpy, bmesh, os, sys, math
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import weapons_tripo as W  # load, clean, polish, stats, empty, sheet

TEX = os.path.join(W.PROJECT, "work", "weapons", "jian_v2")
OUT = os.path.join(W.SHEETS, "qingxiao_jian_v2.glb")
ARGS = W.ARGS

# The drawing, in millimetres along the sword: blade base at 0, tip at 980.
POMMEL, GUARD, GRIP, HILT, TIP = -258.7, -6.0, -118.0, 10.0, 980.0
REACH = 1.11  # the rig's blade_tip distance from the centre of the grip, metres
MM = REACH / (TIP - GRIP)  # metres per drawing millimetre
ATLAS_W, ATLAS_H, PX = 4096, 256, 3.2
ATLAS_X0 = 66 + 258.7 * PX


def coords(me):
    flat = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get("co", flat)
    return flat.reshape(-1, 3)


def set_coords(me, co):
    me.vertices.foreach_set("co", co.reshape(-1))
    me.update()


def drawn_half_thickness(mm):
    """Half the thickness of the drawn sword seen edge-on, in millimetres."""
    blade = np.where(mm < 852, 3.2 - 1.9 * np.clip(mm, 0, 852) / 852, 1.3 * (TIP - mm) / (TIP - 852))
    return np.maximum(blade, 0.3)


def true_ring(x, mm, want=8.5, reach=15.0):
    """Put the pommel ring where the drawing has it and make its hole a circle.

    The generator leaves the ring a little long, a little off its place and its
    hole a ragged oval, so the drawn dots would not sit round it. First the ring
    is slid and squeezed along the sword onto -246..-206 mm. Then each vertex
    within `reach` of the centre moves along its own radius: the wall of the hole
    lands on a circle of `want` mm and the move fades out at `reach`.
    x and mm change in place.
    """
    zs = np.arange(-256.0, -188.0, 1.0)
    half = np.array([np.abs(x[np.abs(mm - z) < 1.0]).max() for z in zs])
    body = zs[half > 0.6 * half.max()]  # a chord at 0.6 of the radius spans 1.6 radii
    c, radius = (body[0] + body[-1]) / 2, (body[-1] - body[0]) / 1.6
    print("POMMEL ring found at %.1f mm, %.1f long and %.1f wide (drawn -226.0, 40 and 40)" % (c, 2 * radius, 2 * half.max()))
    zone = mm < -185
    mm[zone] = np.interp(mm[zone], [POMMEL, c - radius, c + radius, -185.0], [POMMEL, -246.0, -206.0, -185.0])
    cz = -226.0
    dz = mm - cz
    r, th = np.hypot(x, dz), np.arctan2(x, dz)
    near = (mm < -204) & (r < reach)
    bins = np.linspace(-math.pi, math.pi, 49)
    k = np.clip(np.digitize(th, bins) - 1, 0, 47)
    wall = np.array([r[near & (k == i)].min() if np.any(near & (k == i)) else want for i in range(48)])
    mid = (bins[:-1] + bins[1:]) / 2
    rh = np.interp(th[near], np.r_[mid[-1] - 2 * math.pi, mid, mid[0] + 2 * math.pi], np.r_[wall[-1], wall, wall[0]])
    rh = np.minimum(rh, reach - 1.0)
    new = np.maximum(want + (r[near] - rh) * (reach - want) / (reach - rh), want)
    x[near] = new * np.sin(th[near])
    mm[near] = cz + new * np.cos(th[near])
    print("POMMEL hole radius was %.1f..%.1f mm, now %.1f" % (wall.min(), wall.max(), want))


def stand(ob):
    """Blade along +Z with the tip up, flat faces toward +-Y, grip centre at the origin.

    The generator gets the face of the sword right and guesses the rest: this mesh
    came out as thick as it is wide, with a round plate for a guard. So the length
    is pinned at three places (pommel end, guard, tip), the width is set from the
    guard, and the thickness is brought to the drawn edge view region by region.
    """
    me = ob.data
    co = coords(me)
    ext = co.max(0) - co.min(0)
    long = int(np.argmax(ext))
    if long != 2:
        me.transform(Matrix.Rotation(math.pi / 2, 4, "X" if long == 1 else "Y"))
    # Tripo faces its subject toward +X, so the picture's right is +Y: turn it onto +X.
    me.transform(Matrix.Rotation(-math.pi / 2, 4, "Z"))
    co = coords(me)
    zlo, zhi = co[:, 2].min(), co[:, 2].max()
    span = zhi - zlo
    wide = lambda a, b: np.ptp(co[(co[:, 2] >= zlo + a * span) & (co[:, 2] <= zlo + b * span)][:, 0])
    if wide(0.0, 0.08) < wide(0.92, 1.0):  # the pommel ring is wider than the point
        me.transform(Matrix.Rotation(math.pi, 4, "X"))
        co = coords(me)
        zlo, zhi = co[:, 2].min(), co[:, 2].max()
    # where the guard is: the widest slice of the lower third, above the pommel ring
    n = 400
    edges = np.linspace(zlo, zhi, n + 1)
    idx = np.clip(np.digitize(co[:, 2], edges) - 1, 0, n - 1)
    width = np.zeros(n)
    for i in range(n):
        xs = co[idx == i][:, 0]
        if len(xs):
            width[i] = xs.max() - xs.min()
    lo_i, hi_i = int(n * 0.10), int(n * 0.36)
    gi = lo_i + int(np.argmax(width[lo_i:hi_i]))
    zg = (edges[gi] + edges[gi + 1]) / 2
    print("GUARD found at %.4f of the length, drawn at %.4f" % ((zg - zlo) / span, (GUARD - POMMEL) / (TIP - POMMEL)))
    z = co[:, 2]
    mm = np.where(z <= zg, POMMEL + (z - zlo) / (zg - zlo) * (GUARD - POMMEL),
                  GUARD + (z - zg) / (zhi - zg) * (TIP - GUARD))
    slab = co[(mm > GRIP - 60) & (mm < GRIP + 60)]
    cx, cy = (slab[:, 0].min() + slab[:, 0].max()) / 2, (slab[:, 1].min() + slab[:, 1].max()) / 2
    lateral = 62.0 * MM / width[gi]
    x = (co[:, 0] - cx) * lateral / MM  # millimetres across
    y = (co[:, 1] - cy) * lateral / MM  # millimetres through, still the generator's guess
    print("LATERAL scale %.5f (length scale %.5f)" % (lateral, (TIP - POMMEL) * MM / span))
    true_ring(x, mm)

    # Thickness. Hilt: one factor per part, from that part's own extreme. Blade: per
    # station, against the drawn taper.
    factor = np.ones(len(co))
    parts = [("pommel", POMMEL - 1, -206, 4.2), ("grip", -206, -30, 7.8), ("guard", -30, 8, 7.0)]
    report = []
    for name, m0, m1, want in parts:
        sel = (mm >= m0) & (mm < m1)
        have = np.percentile(np.abs(y[sel]), 99.5)
        factor[sel] = want / have
        report.append("%s %.1f->%.1f" % (name, have, want))
    stations = np.arange(8, TIP + 10, 10.0)
    have = np.array([np.percentile(np.abs(y[np.abs(mm - m) <= 6]), 99) if np.any(np.abs(mm - m) <= 6) else np.nan for m in stations])
    have = np.where(np.isnan(have), np.nanmedian(have), have)
    have = np.convolve(np.pad(have, 2, mode="edge"), np.ones(5) / 5, mode="valid")
    ratio = drawn_half_thickness(stations) / np.maximum(have, 1e-6)
    blade = mm >= 8
    factor[blade] = np.interp(mm[blade], stations, ratio)
    report.append("blade %.1f->%.1f at the base, %.1f->%.1f at the shoulder" % (have[1], drawn_half_thickness(stations[1:2])[0], have[84], 1.3))
    print("HALF-THICKNESS mm: " + "; ".join(report))
    # ease the factor across each seam so a part does not step into the next
    order = np.argsort(mm)
    smooth = np.interp(mm, mm[order][::40], np.convolve(np.pad(factor[order][::40], 3, mode="edge"), np.ones(7) / 7, mode="valid"))
    out = np.empty_like(co)
    out[:, 0] = x * MM
    out[:, 1] = y * smooth * MM
    out[:, 2] = (mm - GRIP) * MM
    set_coords(me, out)


def split(ob):
    """Triangles on the hilt side and on the blade side of the guard's front face."""
    me = ob.data
    z = np.array([v.co.z for v in me.vertices]) / MM + GRIP
    hilt = blade = 0
    for poly in me.polygons:
        n = len(poly.vertices) - 2
        if max(z[i] for i in poly.vertices) < 14:
            hilt += n
        else:
            blade += n
    return hilt, blade


def thin(ob, part, keep):
    """Collapse one side of the guard ("hilt" or "blade") to `keep` triangles.

    One even pass spends the budget badly: either the ring, the bands and the
    guard's scrolls come out ragged, or the plain blade is eaten. The modifier's
    vertex group makes the edges of the named part the cheapest to collapse, so
    each side gets the count it is given.
    """
    me = ob.data
    hilt, blade = split(ob)
    have = hilt if part == "hilt" else blade
    if have <= keep:
        return
    on_blade = lambda v: v.co.z / MM + GRIP >= 14
    group = ob.vertex_groups.new(name=part)
    group.add([v.index for v in me.vertices if on_blade(v) == (part == "blade")], 1.0, "REPLACE")
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    mod = ob.modifiers.new(part, "DECIMATE")
    mod.ratio = (hilt + blade - have + keep) / (hilt + blade)
    mod.vertex_group = part
    mod.vertex_group_factor = 1000.0
    mod.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    ob.vertex_groups.remove(ob.vertex_groups[part])
    print("BUDGET %s pass: %d hilt + %d blade -> %d + %d" % ((part, hilt, blade) + split(ob)))


def project_uv(ob):
    """The strip lies along Z; both faces of the sword read the same strip."""
    me = ob.data
    while me.uv_layers:
        me.uv_layers.remove(me.uv_layers[0])
    uv = me.uv_layers.new(name="UVMap").data
    for loop in me.loops:
        v = me.vertices[loop.vertex_index].co
        mm_long, mm_across = v.z / MM + GRIP, v.x / MM
        uv[loop.index].uv = ((ATLAS_X0 + mm_long * PX) / ATLAS_W, 0.5 - mm_across * PX / ATLAS_H)


def normal_from_height(path, strength=2.2):
    src = bpy.data.images.load(path)
    w, h = src.size
    px = np.empty(w * h * 4, dtype=np.float32)
    src.pixels.foreach_get(px)
    hgt = px.reshape(h, w, 4)[:, :, 0]
    dx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * 0.5
    dy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * 0.5
    n = np.dstack((-dx * strength * 8, -dy * strength * 8, np.ones_like(hgt)))
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = n * 0.5 + 0.5
    img = bpy.data.images.new("jian_v2_normal", w, h, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(rgba.reshape(-1))
    img.filepath_raw = os.path.join(TEX, "jian_v2_normal.png")
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(src)
    return img


def crystal_material():
    m = bpy.data.materials.new("Jian_Crystal")
    try:
        m.use_nodes = True
    except Exception:
        pass
    nt = m.node_tree
    bsdf = next(x for x in nt.nodes if x.type == "BSDF_PRINCIPLED")

    def tex(file, data=False):
        n = nt.nodes.new("ShaderNodeTexImage")
        n.image = file if isinstance(file, bpy.types.Image) else bpy.data.images.load(os.path.join(TEX, file))
        if data:
            n.image.colorspace_settings.name = "Non-Color"
        return n

    color, emit, normal = tex("jian_v2_color.png"), tex("jian_v2_emit.png"), tex(normal_from_height(os.path.join(TEX, "jian_v2_height.png")), True)
    nt.links.new(color.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(emit.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 2.6
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = 1.0
    nt.links.new(normal.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["Roughness"].default_value = 0.14
    bsdf.inputs["IOR"].default_value = 1.54
    bsdf.inputs["Coat Weight"].default_value = 0.5
    bsdf.inputs["Coat Roughness"].default_value = 0.06
    return m


def dress(ob, mat, project=True):
    if project:
        project_uv(ob)
    ob.data.materials.clear()
    ob.data.materials.append(mat)


def make_small(src):
    """The escort sword: a clean loft through cross-sections measured on the big one.

    Collapsing 170k triangles to 300 eats a blade this thin, so the small sword is
    rebuilt ring by ring instead: six points per ring, a flat hexagon along the
    blade and an oval along the hilt. Its UVs point at the same strip.
    """
    co = coords(src.data)
    mm = co[:, 2] / MM + GRIP
    stations = [-254, -246, -226, -206, -196, -160, -118, -70, -40, -30, -6, 4, 12, 60, 150, 300, 450, 600, 750, 852, 915, 955]
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    where = {}

    def vert(at, x_mm, y_mm, z_mm, x_src):
        v = bm.verts.new((x_mm * MM, y_mm * MM, (z_mm + 43.0) * MM))  # origin at the middle of its short grip
        where[v] = ((ATLAS_X0 + at * PX) / ATLAS_W, 0.5 - x_src * PX / ATLAS_H)
        return v

    rings = []
    for at in stations:
        slab = co[np.abs(mm - at) < 5.0]
        w, t = np.abs(slab[:, 0]).max() / MM, np.abs(slab[:, 1]).max() / MM
        z = at * (430.0 / 980.0) if at >= 0 else at * (86.0 / 258.7)
        side = 0.42 - 0.14 * max(0.0, 1 - abs(at - GUARD) / 30.0)
        if at >= 10:  # blade: two bevels and a flat
            ws, ts = w * 0.42, max(t * 0.62, 0.9)
            pts = [(1, 0), (0.5, 1), (-0.5, 1), (-1, 0), (-0.5, -1), (0.5, -1)]
        else:  # hilt: an oval, rounder than the big sword's so the guard reads as a bead
            ws = w * side
            ts = max(t * 0.62, ws * 0.7)
            pts = [(math.cos(k * math.pi / 3), math.sin(k * math.pi / 3)) for k in range(6)]
        rings.append([vert(at, px * ws, py * ts, z, px * w) for px, py in pts])
    tail = vert(POMMEL, 0, 0, POMMEL * 86.0 / 258.7, 0)
    tip = vert(TIP, 0, 0, 430.0, 0)
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(6):
            a, b2, c, d = r0[k], r0[(k + 1) % 6], r1[(k + 1) % 6], r1[k]
            bm.faces.new((a, b2, c))
            bm.faces.new((a, c, d))
    for k in range(6):
        bm.faces.new((tail, rings[0][(k + 1) % 6], rings[0][k]))
        bm.faces.new((tip, rings[-1][k], rings[-1][(k + 1) % 6]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    for f in bm.faces:
        for loop in f.loops:
            loop[uv].uv = where[loop.vert]
    me = bpy.data.meshes.new("Qingxiao_Sword_Small")
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new("Qingxiao_Sword_Small", me)
    bpy.context.scene.collection.objects.link(ob)
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    try:
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40), keep_sharp_edges=True)
    except Exception:
        bpy.ops.object.shade_smooth()
    return ob


def close_sheet(ob, name, centre, scale, turn=0.0):
    """A closer look than weapons_tripo.sheet gives; `turn` swings the camera round the blade."""
    scene = bpy.context.scene
    cam = bpy.data.objects["Cam"]
    for o in scene.objects:
        if o.type == "MESH":
            o.hide_render = o is not ob
    a = math.radians(turn)
    back, right = Vector((math.sin(a), -math.cos(a), 0)), Vector((0, 0, 1))
    R = Matrix((right, back.cross(right), back)).transposed().to_4x4()
    R.translation = Vector((0, 0, centre)) + back * 3
    cam.matrix_world = R
    cam.data.ortho_scale = scale
    scene.render.resolution_x, scene.render.resolution_y = 1800, 520
    scene.render.filepath = os.path.join(W.SHEETS, name + ".png")
    bpy.ops.render.render(write_still=True)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ob = W.load(W.option("--src", "jian_v2"))  # --src names another file in tripo/raw, for a dry run
    ob.name = ob.data.name = "Qingxiao_Sword"
    W.clean(ob)
    stand(ob)
    small = make_small(ob)
    thin(ob, "blade", 2300)
    thin(ob, "hilt", 3650)
    W.polish(ob, 6000)
    print("BUDGET final %d hilt + %d blade" % split(ob))
    mat = crystal_material()
    dress(ob, mat)
    dress(small, mat, project=False)
    small.location = (0.18, 0, 0)
    for o in (ob, small):
        tris, open_edges = W.stats(o)
        zs = [v.co.z for v in o.data.vertices]
        print("PART %-22s tris %5d  open edges %d  z %.3f..%.3f m" % (o.name, tris, open_edges, min(zs), max(zs)))
    W.empty("weapon_socket", ob, (0, 0, 0))
    W.empty("blade_hilt", ob, (0, 0, (HILT - GRIP) * MM))
    W.empty("blade_tip", ob, (0, 0, REACH))
    bpy.ops.object.select_all(action="DESELECT")
    for o in (ob, small):
        o.select_set(True)
        for c in o.children_recursive:
            c.select_set(True)
    bpy.context.view_layer.objects.active = ob
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_format="GLB", export_yup=True, export_apply=True,
                              export_animations=False, export_skins=False, export_tangents=False)
    print("WROTE", os.path.relpath(OUT, W.PROJECT), os.path.getsize(OUT), "bytes")
    if "--sheet" in ARGS:
        small.location = (0, 0, 0)
        W.sheet("jian_v2", ob, POMMEL * MM - GRIP * MM - 0.03, REACH + 0.03)
        close_sheet(ob, "jian_v2_hilt", 0.06, 0.46)
        close_sheet(ob, "jian_v2_hilt_turned", 0.06, 0.46, turn=50)
        close_sheet(ob, "jian_v2_tip", REACH - 0.19, 0.46)
        zs = [v.co.z for v in small.data.vertices]
        W.sheet("jian_v2_small", small, min(zs) - 0.02, max(zs) + 0.02)


if __name__ == "__main__":
    main()
