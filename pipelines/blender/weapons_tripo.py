"""Game weapons from Tripo image-to-model meshes of the concept art, refined in Blender.

    blender -b --python pipelines/blender/weapons_tripo.py [-- --sheet] [--only katana|greatsword|jian]

Reads the decoded Tripo GLBs in work/weapons/tripo/ (katana, katana_scabbard,
greatsword, jian, jian_scabbard; see the README there) and writes the same files
the game loads, public/assets/weapons/:

    rin_katana.glb      "Katana" and "Scabbard"
    rin_greatsword.glb  "Greatsword"
    qingxiao_jian.glb   "Qingxiao_Sword" and "Qingxiao_Scabbard"

(The earlier procedural build, pipelines/blender/weapons.py, was removed on 2026-12-18; it is in git history.)

For each piece:

1. Join, weld and drop the loose specks a generator leaves.
2. Stand it on its long axis. The concept puts the hilt at the top of the image;
   rotating 180 degrees about X keeps the image's right on +X. A sword then runs
   along +Z from the centre of its grip; a scabbard from its mouth.
3. Scale it so the point lands where the rig's blade_tip bone is. Where the grip,
   guard and mouth are comes from the concept sheet: pixel rows map linearly
   onto the model's length.
4. Decimate to a game budget, triangulate, and set sharp edges by angle, so the
   bevels read crisp.
5. Split the faces into material slots by the colour of the texture under them:
   gold trim, dark steel, bright steel, crystal, glow, white enamel or lacquer,
   grip cord and so on. Every slot keeps Tripo's colour and normal maps but sets
   its own metal, roughness and coat; only glow and crystal emit, from their own
   colour, so the bloom picks out the inlays and not the blade.
6. Add the empties weapon_socket, blade_hilt, blade_tip and scabbard_socket and
   export with Y up (blade along +Y, edge +X), transforms applied.
"""

import bpy, bmesh, os, sys, math, colorsys
import numpy as np
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.normpath(os.path.join(HERE, "..", ".."))
SRC = os.path.join(PROJECT, "work", "weapons", "tripo", "raw")
OUT = os.path.join(PROJECT, "public", "assets", "weapons")
SHEETS = os.path.join(PROJECT, "work", "weapons", "refined")
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

# Concept-sheet rows (pixels, 2000-pixel-tall sheets): top and bottom of the piece,
# then the landmarks. `tip` is the rig's blade_tip distance from the grip centre.
PIECES = {
    "katana": dict(file="katana", name="Katana", kind="sword", top=100, bottom=1922, grip=345,
                   hilt=640, grip_span=(150, 530), tip=1.22, tris=11000, tex=2048),
    "katana_scabbard": dict(file="katana_scabbard", name="Scabbard", kind="scabbard", top=582, bottom=1905,
                            scale_from="katana", tris=6000, tex=1024),
    "greatsword": dict(file="greatsword", name="Greatsword", kind="sword", top=78, bottom=1922, grip=330,
                       hilt=870, grip_span=(160, 440), tip=1.72, tris=12000, tex=2048),
    "jian": dict(file="jian", name="Qingxiao_Sword", kind="sword", top=83, bottom=1930, grip=370, hilt=720,
                 grip_span=(190, 545), tip=1.11, tris=11000, tex=2048),
    "jian_scabbard": dict(file="jian_scabbard", name="Qingxiao_Scabbard", kind="scabbard", top=578,
                          bottom=1915, scale_from="jian", tris=6000, tex=1024),
}
GROUPS = {"katana": ["katana", "katana_scabbard"], "greatsword": ["greatsword"], "jian": ["jian", "jian_scabbard"]}
FILES = {"katana": "rin_katana.glb", "greatsword": "rin_greatsword.glb", "jian": "qingxiao_jian.glb"}

# Slot -> (metallic, roughness, emission strength, coat)
SLOTS = {
    "Glow": (0.0, 0.18, 2.4, 0.0),
    "Crystal": (0.0, 0.16, 0.45, 0.0),
    "Gold_Trim": (1.0, 0.30, 0.0, 0.0),
    "Steel_Bright": (0.92, 0.22, 0.0, 0.0),
    "Steel_Dark": (0.88, 0.34, 0.0, 0.0),
    "Enamel": (0.05, 0.30, 0.0, 0.6),
    "Lacquer": (0.0, 0.36, 0.0, 1.0),
    "Panel": (0.55, 0.28, 0.35, 0.0),
    "Grip_Wrap": (0.0, 0.68, 0.0, 0.0),
    "Cord": (0.0, 0.55, 0.0, 0.0),
}


def option(flag, default=None):
    return ARGS[ARGS.index(flag) + 1] if flag in ARGS else default


# ------------------------------------------------------------------ import
def load(name):
    path = os.path.join(SRC, name + ".glb")
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    meshes = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
    for o in bpy.data.objects:
        if o not in before and o.type != "MESH":
            pass
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for o in list(bpy.data.objects):
        if o not in before and o is not ob:
            bpy.data.objects.remove(o, do_unlink=True)
    return ob


def clean(ob):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    size = max(ob.dimensions)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=size * 2e-5)
    # Islands: keep everything bigger than a speck (the floating shards of the
    # greatsword's concept are effects, not steel).
    seen, islands = set(), []
    for f in bm.faces:
        if f in seen:
            continue
        stack, isl = [f], []
        seen.add(f)
        while stack:
            g = stack.pop()
            isl.append(g)
            for e in g.edges:
                for h in e.link_faces:
                    if h not in seen:
                        seen.add(h)
                        stack.append(h)
        islands.append(isl)
    big = max(len(i) for i in islands)
    dropped = 0
    for isl in islands:
        pts = [v.co for f in isl for v in f.verts]
        ext = max((max(p[k] for p in pts) - min(p[k] for p in pts)) for k in range(3))
        if len(isl) < big * 0.004 and ext < size * 0.06:
            bmesh.ops.delete(bm, geom=isl, context="FACES")
            dropped += 1
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(ob.data)
    bm.free()
    print("CLEAN %-18s islands %d, dropped %d specks" % (ob.name, len(islands), dropped))


# --------------------------------------------------------------- placement
def place(ob, p, ref_scale=None):
    """Stand the piece up (hilt or mouth at the origin, running +Z) and scale it."""
    me = ob.data

    def verts():
        flat = np.empty(len(me.vertices) * 3)
        me.vertices.foreach_get("co", flat)
        return flat.reshape(-1, 3)

    co = verts()
    lo, hi = co.min(0), co.max(0)
    long = int(np.argmax(hi - lo))
    if long != 2:  # the image's vertical should already be Z; if not, put it there
        R = Matrix.Rotation(math.pi / 2, 4, "X" if long == 1 else "Y")
        me.transform(R)
        co = verts()
        lo, hi = co.min(0), co.max(0)
    # Tripo faces its subject toward +X, so the image's right is +Y: turn it onto +X.
    me.transform(Matrix.Rotation(-math.pi / 2, 4, "Z"))
    co = verts()
    lo, hi = co.min(0), co.max(0)
    ztop, zbot = hi[2], lo[2]

    def z_at(row):
        return ztop - (row - p["top"]) / (p["bottom"] - p["top"]) * (ztop - zbot)

    if p["kind"] == "sword":
        z0 = z_at(p["grip"])
        g0, g1 = z_at(p["grip_span"][1]), z_at(p["grip_span"][0])
        slab = co[(co[:, 2] > g0) & (co[:, 2] < g1)]
        cx, cy = (slab[:, 0].min() + slab[:, 0].max()) / 2, (slab[:, 1].min() + slab[:, 1].max()) / 2
        s = p["tip"] / (z0 - zbot)
        p["m_per_px"] = p["tip"] / (p["bottom"] - p["grip"])
    else:
        z0 = ztop
        slab = co[co[:, 2] > ztop - (ztop - zbot) * 0.15]
        cx, cy = (slab[:, 0].min() + slab[:, 0].max()) / 2, (slab[:, 1].min() + slab[:, 1].max()) / 2
        # Same sheet, same metres per pixel as its sword (ref_scale).
        s = (p["bottom"] - p["top"]) * ref_scale / (ztop - zbot)
    # Flip: the hilt / mouth was up; now the blade / body runs +Z from the origin.
    M = Matrix.Scale(s, 4) @ Matrix.Rotation(math.pi, 4, "X") @ Matrix.Translation((-cx, -cy, -z0))
    me.transform(M)
    me.update()
    p["scale"] = s
    p["length"] = (ztop - zbot) * s
    if p["kind"] == "sword":
        p["hilt_z"] = (z0 - z_at(p["hilt"])) * s
        p["grip_z"] = ((z0 - g1) * s, (z0 - g0) * s)  # after the flip: pommel side is negative
    print("PLACE %-18s scale %.5f  length %.3f m" % (ob.name, s, p["length"]))
    return s


# --------------------------------------------------------------- materials
def base_images(ob):
    """The colour and normal images of the imported material."""
    mat = ob.data.materials[0]
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")

    def upstream_image(sock):
        stack = [l.from_node for l in sock.links]
        while stack:
            n = stack.pop()
            if n.type == "TEX_IMAGE":
                return n.image
            for i in n.inputs:
                stack += [l.from_node for l in i.links]
        return None

    return upstream_image(bsdf.inputs["Base Color"]), upstream_image(bsdf.inputs["Normal"])


def classify(ob, p, color_img):
    """One slot per face, from the hue of the colour texture under it."""
    w, h = color_img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    color_img.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)[:, :, :3]
    me = ob.data
    uv = me.uv_layers.active.data
    scabbard = p["kind"] == "scabbard"
    grip = p.get("grip_z", (99, 99))
    names = []
    counts = {}
    for poly in me.polygons:
        u = sum(uv[i].uv[0] for i in poly.loop_indices) / poly.loop_total
        v = sum(uv[i].uv[1] for i in poly.loop_indices) / poly.loop_total
        x = min(w - 1, max(0, int((u % 1.0) * w)))
        y = min(h - 1, max(0, int((v % 1.0) * h)))
        r, g, b = px[y, x].tolist()  # 8-bit images hold display-space (sRGB) values
        hh, ss, vv = colorsys.rgb_to_hsv(r, g, b)
        hue = hh * 360
        z = poly.center.z
        in_grip = grip[0] - 0.01 < z < grip[1] + 0.01 and not scabbard
        if ss > 0.42 and vv > 0.62 and (165 <= hue <= 205 or 250 <= hue <= 295):
            slot = "Glow"
        elif 22 <= hue <= 62 and ss > 0.22 and vv > 0.32:
            slot = "Gold_Trim"
        elif in_grip:
            slot = "Grip_Wrap"
        elif scabbard and vv > 0.62 and ss < 0.3:
            slot = "Enamel"  # the pale body of a scabbard is lacquered enamel, not crystal
        elif vv < 0.24:
            slot = "Lacquer" if scabbard else "Steel_Dark"
        elif ss < 0.12 and vv > 0.74:
            slot = "Enamel" if scabbard or vv > 0.9 else "Steel_Bright"
        elif 160 <= hue <= 235 and vv > 0.55:
            slot = "Crystal"
        elif 225 <= hue <= 300:
            slot = "Panel"
        elif 140 <= hue <= 200 and scabbard:
            slot = "Cord"
        else:
            slot = "Steel_Bright" if vv > 0.5 else "Steel_Dark"
        names.append(slot)
        counts[slot] = counts.get(slot, 0) + 1
    return names, counts


def build_materials(ob, names, color_img, normal_img):
    used = sorted(set(names), key=list(SLOTS).index)
    me = ob.data
    me.materials.clear()
    for n in used:
        metal, rough, emit, coat = SLOTS[n]
        m = bpy.data.materials.new(n)
        try:
            m.use_nodes = True
        except Exception:
            pass
        nt = m.node_tree
        bsdf = next(x for x in nt.nodes if x.type == "BSDF_PRINCIPLED")
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = color_img
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        if normal_img:
            nm = nt.nodes.new("ShaderNodeTexImage")
            nm.image = normal_img
            nm.image.colorspace_settings.name = "Non-Color"
            nmap = nt.nodes.new("ShaderNodeNormalMap")
            nt.links.new(nm.outputs["Color"], nmap.inputs["Color"])
            nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
        bsdf.inputs["Metallic"].default_value = metal
        bsdf.inputs["Roughness"].default_value = rough
        if emit:
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
            bsdf.inputs["Emission Strength"].default_value = emit
        if coat:
            bsdf.inputs["Coat Weight"].default_value = coat
            bsdf.inputs["Coat Roughness"].default_value = 0.1
        me.materials.append(m)
    index = {n: i for i, n in enumerate(used)}
    me.polygons.foreach_set("material_index", [index[n] for n in names])
    me.update()


# ----------------------------------------------------------------- polish
def polish(ob, target):
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    if tris > target:
        mod = ob.modifiers.new("Decimate", "DECIMATE")
        mod.ratio = target / tris
        mod.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=mod.name)
    mod = ob.modifiers.new("Tri", "TRIANGULATE")
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=1e-6)
    holes = [e for e in bm.edges if len(e.link_faces) == 1]
    if holes:
        bmesh.ops.holes_fill(bm, edges=holes, sides=0)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(ob.data)
    bm.free()
    try:
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(34), keep_sharp_edges=True)
    except Exception:
        bpy.ops.object.shade_smooth()
    ob.data.update()


def mark_slot_seams(ob):
    """Hard edges where one slot meets another: trim reads as a separate piece."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.link_faces[0].material_index != e.link_faces[1].material_index:
            e.smooth = False
    bm.to_mesh(ob.data)
    bm.free()


def shrink(img, size):
    if img and max(img.size) > size:
        img.scale(size, size)


def stats(ob):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    open_edges = sum(1 for e in bm.edges if not e.is_manifold)
    tris = sum(len(f.verts) - 2 for f in bm.faces)
    bm.free()
    return tris, open_edges


def empty(name, parent, loc):
    e = bpy.data.objects.new(name, None)
    e.empty_display_type, e.empty_display_size = "ARROWS", 0.03
    bpy.context.scene.collection.objects.link(e)
    e.parent = parent
    e.location = loc
    return e


def export(objects, file):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
        for c in o.children_recursive:
            c.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, file)
    kw = dict(filepath=path, use_selection=True, export_format="GLB", export_yup=True, export_apply=True,
              export_animations=False, export_skins=False, export_tangents=False)
    for extra in (dict(export_image_format="JPEG", export_jpeg_quality=88), {}):
        try:
            bpy.ops.export_scene.gltf(**kw, **extra)
            break
        except TypeError:
            continue
    print("WROTE", os.path.relpath(path, PROJECT), os.path.getsize(path), "bytes")


def sheet(name, ob, lo, hi):
    scene = bpy.context.scene
    for engine in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
        try:
            scene.render.engine = engine
            break
        except TypeError:
            continue
    world = scene.world or bpy.data.worlds.new("World")
    scene.world = world
    try:
        world.use_nodes = True
    except Exception:
        pass
    nt = world.node_tree
    bg = next(n for n in nt.nodes if n.type == "BACKGROUND")
    if not any(n.type == "TEX_ENVIRONMENT" for n in nt.nodes):
        hdri = os.path.join(bpy.utils.system_resource("DATAFILES"), "studiolights", "world", "city.exr")
        if os.path.exists(hdri):
            tex = nt.nodes.new("ShaderNodeTexEnvironment")
            tex.image = bpy.data.images.load(hdri)
            nt.links.new(tex.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = 0.9
    cam_data = bpy.data.cameras.get("Cam") or bpy.data.cameras.new("Cam")
    cam = bpy.data.objects.get("Cam") or bpy.data.objects.new("Cam", cam_data)
    if cam.name not in scene.collection.objects:
        scene.collection.objects.link(cam)
    scene.camera = cam
    for o in scene.objects:
        if o.type == "MESH":
            o.hide_render = o is not ob
    os.makedirs(SHEETS, exist_ok=True)
    mid = Vector((0, 0, (lo + hi) / 2))
    for tag, back in (("flat", Vector((0, -1, 0))), ("edge", Vector((1, 0, 0))), ("back", Vector((0, 1, 0)))):
        right = Vector((0, 0, 1))
        up = back.cross(right)
        R = Matrix((right, up, back)).transposed().to_4x4()
        R.translation = mid + back * 3
        cam.matrix_world = R
        cam_data.type = "ORTHO"
        cam_data.ortho_scale = (hi - lo) * 1.04
        scene.render.resolution_x, scene.render.resolution_y = 1800, 460
        scene.render.filepath = os.path.join(SHEETS, "%s_%s.png" % (name, tag))
        bpy.ops.render.render(write_still=True)


# -------------------------------------------------------------------- main
def build(group):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    made, report = [], {}
    for key in GROUPS[group]:
        p = PIECES[key]
        ob = load(p["file"])
        ob.name = p["name"]
        ob.data.name = p["name"]
        clean(ob)
        ref = PIECES[p["scale_from"]].get("m_per_px") if "scale_from" in p else None
        place(ob, p, ref)
        polish(ob, p["tris"])
        color_img, normal_img = base_images(ob)
        names, counts = classify(ob, p, color_img)
        build_materials(ob, names, color_img, normal_img)
        mark_slot_seams(ob)
        shrink(color_img, p["tex"])
        shrink(normal_img, p["tex"])
        tris, open_edges = stats(ob)
        print("PART %-18s tris %5d  open edges %d  slots %s" % (ob.name, tris, open_edges, counts))
        report[ob.name] = tris
        if p["kind"] == "sword":
            empty("weapon_socket", ob, (0, 0, 0))
            empty("blade_hilt", ob, (0, 0, p["hilt_z"]))
            empty("blade_tip", ob, (0, 0, p["tip"]))
        else:
            empty("scabbard_socket", ob, (0, 0, 0))
        made.append((key, ob, p))
    export([ob for _, ob, _ in made], FILES[group])
    if "--sheet" in ARGS:
        for key, ob, p in made:
            zs = [(ob.matrix_world @ Vector(c)).z for c in ob.bound_box]
            sheet(key, ob, min(zs) - 0.03, max(zs) + 0.03)
    print("TRIS", group, report)


if __name__ == "__main__":
    only = option("--only")
    for g in GROUPS:
        if only in (None, g):
            build(g)
