"""Hard-surface weapons for Rin and Qingxiao, modelled from code after their concept art.

    blender -b --python tools/blender/weapons.py [-- --sheet] [--only katana|greatsword|jian]

Writes public/assets/weapons/:

    rin_katana.glb      "Katana" and "Scabbard"           (Rin's resonance katana)
    rin_greatsword.glb  "Greatsword"                      (the Sovereign's celestial greatsword)
    qingxiao_jian.glb   "Qingxiao_Sword" (with its "Qingxiao_Tassel") and "Qingxiao_Scabbard"

Frames, in glTF axes: a sword runs along +Y from the centre of its grip (the
origin), one edge on +X, flats facing +-Z; a scabbard runs along +Y from its
mouth (the origin) to its closed end. These are the socket frames of the rigs,
so a weapon hangs off its socket with no offset of its own. Each sword carries
three empties: weapon_socket (the origin), blade_hilt (where the blade leaves
the guard) and blade_tip; each scabbard carries scabbard_socket (its mouth):

    Rin katana       blade_hilt 0.18   blade_tip 1.22 (0.02 toward the edge: the point is on the edge)
    Rin greatsword   blade_hilt 0.575  blade_tip 1.72
    Qingxiao jian    blade_hilt 0.289  blade_tip 1.11

The tips are where the rigs' blade_tip bones are, so the swing trails, which
follow those bones, stay on the blades. Here, in Blender's axes, a blade runs
along +Z with an edge on +X and flats on +-Y; the exporter's Y-up turns that
into the frame above. The jian's tassel is its own node, hanging along -Y from
where it is tied, so the game can let it swing.

Every part is a closed shell. Long parts are lofts of a cross-section whose
ridges are marked sharp: facets stay flat across and smooth along the length.
Only the materials with emission feed the bloom: Glow_Edge, Crystal_Core,
Rune_Glow and, faintly, the crystal blades and panels. The game treats
materials by what they are (metal, emissive, lacquer), not by name
(src/weaponkit.ts).

--sheet renders each weapon to work/weapons/ for a look.
"""

import bpy, bmesh, os, sys, math
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.normpath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(PROJECT, "public", "assets", "weapons")
SHEETS = os.path.join(PROJECT, "work", "weapons")
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
TAU = math.tau
Y = Vector((0, 1, 0))


def option(flag, default=None):
    return ARGS[ARGS.index(flag) + 1] if flag in ARGS else default


def lerp(a, b, t):
    return a + (b - a) * t


def lin(a, b, n):
    return [lerp(a, b, i / (n - 1)) for i in range(n)]


def sstep(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def bez(R, C, T):
    R, C, T = Vector(R), Vector(C), Vector(T)
    return lambda s: R * (1 - s) ** 2 + C * 2 * s * (1 - s) + T * s * s


# ------------------------------------------------------------------ materials
def material(name, color, metal, rough, emit=None, strength=0.0, coat=0.0, coat_rough=0.1, film=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = strength
    if coat:
        b.inputs["Coat Weight"].default_value = coat
        b.inputs["Coat Roughness"].default_value = coat_rough
    if film:  # thin film: exported as iridescence, the crystal's rainbow sheen
        for key, val in (("Thin Film Thickness", film), ("Thin Film IOR", 1.45)):
            if key in b.inputs:
                b.inputs[key].default_value = val
    if alpha < 1.0:  # exported as alphaMode BLEND
        b.inputs["Alpha"].default_value = alpha
        for attr, val in (("surface_render_method", "BLENDED"), ("blend_method", "BLEND")):
            try:
                setattr(m, attr, val)
            except Exception:
                pass
    m.diffuse_color = (*color, 1)
    return m


def palette(kind):
    if kind == "katana":  # black steel, cyan crystal edge, pale gold, white enamel, black cord
        return {
            "Blade_Dark": material("Blade_Dark", (0.020, 0.022, 0.026), 0.85, 0.34),
            "Crystal_Blade": material("Crystal_Blade", (0.32, 0.76, 1.0), 0.15, 0.10, (0.08, 0.52, 1.0), 1.0, film=380),
            "Glow_Edge": material("Glow_Edge", (0.75, 0.95, 1.0), 0.3, 0.15, (0.40, 0.90, 1.0), 2.6),
            "Crystal_Core": material("Crystal_Core", (0.40, 0.85, 1.0), 0.0, 0.06, (0.30, 0.85, 1.0), 3.6),
            "Gold_Trim": material("Gold_Trim", (0.60, 0.47, 0.24), 1.0, 0.34),
            "White_Enamel": material("White_Enamel", (0.80, 0.82, 0.85), 0.05, 0.35, coat=0.5, coat_rough=0.15),
            "Grip_Wrap": material("Grip_Wrap", (0.018, 0.018, 0.020), 0.0, 0.72),
            "Grip_Ray": material("Grip_Ray", (0.050, 0.050, 0.056), 0.0, 0.48),
            "Lacquer": material("Lacquer", (0.012, 0.012, 0.014), 0.0, 0.40, coat=1.0, coat_rough=0.10),
        }
    if kind == "greatsword":  # iridescent ice crystal, violet panel, gold, white enamel, navy
        return {
            "Crystal_Blade": material("Crystal_Blade", (0.72, 0.86, 1.0), 0.10, 0.08, (0.25, 0.42, 0.85), 0.55, film=420),
            "Panel_Violet": material("Panel_Violet", (0.07, 0.045, 0.17), 0.55, 0.28, (0.16, 0.09, 0.42), 0.55),
            "Rune_Glow": material("Rune_Glow", (0.70, 0.60, 1.0), 0.0, 0.20, (0.55, 0.42, 1.0), 2.4),
            "Gold_Trim": material("Gold_Trim", (0.66, 0.50, 0.25), 1.0, 0.32),
            "White_Enamel": material("White_Enamel", (0.84, 0.85, 0.88), 0.05, 0.33, coat=0.5, coat_rough=0.15),
            "Dark_Navy": material("Dark_Navy", (0.025, 0.028, 0.070), 0.70, 0.35),
            "Halo_Glass": material("Halo_Glass", (0.85, 0.85, 1.0), 0.0, 0.10, (0.62, 0.62, 1.0), 0.8, alpha=0.32),
            "Crystal_Core": material("Crystal_Core", (0.78, 0.74, 1.0), 0.0, 0.05, (0.62, 0.55, 1.0), 3.6),
            "Grip_Wrap": material("Grip_Wrap", (0.040, 0.030, 0.075), 0.0, 0.60),
            "Grip_Ray": material("Grip_Ray", (0.080, 0.065, 0.140), 0.0, 0.40),
        }
    # Qingxiao: icy jade steel, cyan crystal, pale gold, jade enamel, teal and cream cord, pearl lacquer
    return {
        "Steel_Blade": material("Steel_Blade", (0.66, 0.82, 0.84), 0.80, 0.20, film=320),
        "Steel_Edge": material("Steel_Edge", (0.88, 0.96, 0.97), 0.90, 0.18),
        "Steel_Dark": material("Steel_Dark", (0.05, 0.20, 0.20), 0.80, 0.30),
        "Glow_Edge": material("Glow_Edge", (0.70, 0.98, 0.96), 0.3, 0.15, (0.30, 0.95, 0.90), 1.6),
        "Crystal_Core": material("Crystal_Core", (0.35, 0.95, 0.92), 0.0, 0.06, (0.25, 1.0, 0.92), 3.2),
        "Gold_Trim": material("Gold_Trim", (0.72, 0.56, 0.30), 1.0, 0.33),
        "Jade_Enamel": material("Jade_Enamel", (0.62, 0.84, 0.76), 0.0, 0.35, coat=0.6, coat_rough=0.15),
        "Grip_Wrap": material("Grip_Wrap", (0.020, 0.100, 0.095), 0.0, 0.65),
        "Grip_Ray": material("Grip_Ray", (0.80, 0.78, 0.70), 0.0, 0.50),
        "Pearl_Lacquer": material("Pearl_Lacquer", (0.86, 0.89, 0.90), 0.0, 0.35, coat=1.0, coat_rough=0.10),
        "Dark_Metal": material("Dark_Metal", (0.035, 0.050, 0.052), 0.85, 0.40),
        "Silk": material("Silk", (0.55, 0.82, 0.80), 0.0, 0.60),
    }


# ------------------------------------------------------------------- building
class Part:
    """One weapon object being built: a bmesh and the material slots it uses."""

    def __init__(self, name, mats):
        self.name, self.mats, self.used = name, mats, []
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new("UVMap")
        self.tint = None  # (face, point) -> RGBA: a vertex colour the base colour is multiplied by

    def slot(self, name):
        if name not in self.used:
            self.used.append(name)
        return self.used.index(name)

    def face(self, verts, mat, smooth=True, uvs=None):
        f = self.bm.faces.new(verts)
        f.material_index = self.slot(mat)
        f.smooth = smooth
        for i, loop in enumerate(f.loops):
            loop[self.uv].uv = uvs[i] if uvs else (0.5 + loop.vert.co.x * 4, 0.5 + loop.vert.co.y * 4)
        return f

    def finish(self, parent=None, at=(0, 0, 0)):
        bm = self.bm
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        if self.tint:
            col = bm.loops.layers.color.new("Col")
            for f in bm.faces:
                for loop in f.loops:
                    loop[col] = self.tint(f, loop.vert.co)
        open_edges = sum(1 for e in bm.edges if len(e.link_faces) != 2)
        tiny = sum(1 for f in bm.faces if f.calc_area() < 1e-10)
        tris = sum(len(f.verts) - 2 for f in bm.faces)
        me = bpy.data.meshes.new(self.name)
        bm.to_mesh(me)
        bm.free()
        if self.tint and len(me.color_attributes):
            try:
                me.color_attributes.active_color = me.color_attributes[0]
            except Exception:
                pass
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(ob)
        for n in self.used:
            me.materials.append(self.mats[n])
        if parent:
            ob.parent = parent
            ob.location = at
        print("PART %-18s tris %5d  open edges %d  degenerate faces %d  slots %s" % (self.name, tris, open_edges, tiny, self.used))
        assert open_edges == 0, self.name + " is not closed"
        return ob, tris


def loft(P, rings, mat, sharp=(), hard=(), cap0=None, cap1=None, tip0=None, tip1=None, tipmat=None,
         smooth=True, closed=False):
    """Skin consecutive rings (lists of points, same count). mat(k, j) names the slot
    of the quad from ring k, point j. Lengthwise edges through the points in `sharp`
    and every edge of the rings in `hard` are made sharp. Ends: an n-gon cap with
    material cap0 / cap1, or a fan to the point tip0 / tip1 (slot tipmat(j))."""
    bm = P.bm
    n, K = len(rings[0]), len(rings)
    V = [[bm.verts.new(p) for p in r] for r in rings]
    L = [0.0]
    for k in range(1, K):
        L.append(L[-1] + (sum(rings[k], Vector()) - sum(rings[k - 1], Vector())).length / n)
    tot = L[-1] or 1.0
    for k in range(K if closed else K - 1):
        k2 = (k + 1) % K
        v0, v1 = L[k] / tot, (L[k2] / tot if k2 else 1.0)
        for j in range(n):
            j2 = (j + 1) % n
            P.face((V[k][j], V[k][j2], V[k2][j2], V[k2][j]), mat(k, j), smooth,
                   ((j / n, v0), ((j + 1) / n, v0), ((j + 1) / n, v1), (j / n, v1)))
    get = bm.edges.get
    for k in range(K if closed else K - 1):
        for j in sharp:
            get((V[k][j], V[(k + 1) % K][j])).smooth = False
    for k in hard:
        for j in range(n):
            get((V[k][j], V[k][(j + 1) % n])).smooth = False
    if not closed:
        for ends, cap, tip in ((V[0], cap0, tip0), (V[-1], cap1, tip1)):
            if tip is not None:
                t = bm.verts.new(tip)
                for j in range(n):
                    P.face((ends[j], ends[(j + 1) % n], t), tipmat(j), smooth)
                for j in sharp:
                    get((ends[j], t)).smooth = False
            elif cap is not None:
                P.face(list(reversed(ends)), cap, False)
                for j in range(n):
                    get((ends[j], ends[(j + 1) % n])).smooth = False
    return V


def superellipse(a, b, p, n, phase=0.0):
    out = []
    for i in range(n):
        t = TAU * i / n + phase
        c, s = math.cos(t), math.sin(t)
        out.append((a * math.copysign(abs(c) ** (2 / p), c), b * math.copysign(abs(s) ** (2 / p), s)))
    return out


def ellipse(a, b, n, phase=0.0):
    return superellipse(a, b, 2.0, n, phase)


def rrect(a, b, c):
    """Rectangle with chamfered corners, counter-clockwise."""
    return [(a, -b + c), (a, b - c), (a - c, b), (-a + c, b), (-a, b - c), (-a, -b + c), (-a + c, -b), (a - c, -b)]


def se_y(x, a, b, p):
    """Half-thickness of a superellipse section at x."""
    return b * max(0.0, 1 - min(1.0, abs(x / a)) ** p) ** (1 / p)


def ring(outline, z, sx=1.0, sy=1.0, cx=0.0, cy=0.0, M=None):
    pts = [Vector((cx + x * sx, cy + y * sy, z)) for x, y in outline]
    return [M @ p for p in pts] if M else pts


def lathe(P, outline, profile, mats, cap0=None, cap1=None, M=None, smooth=True, tip1=None, sharp=()):
    """Rings of one outline at (sx, sy, z[, cx]) along a profile. mats[k] (or mats(k, j))
    is the band from profile entry k to k + 1. Every ring is a hard edge."""
    rings = [ring(outline, e[2], e[0], e[1], e[3] if len(e) > 3 else 0.0, 0.0, M) for e in profile]
    if callable(mats):
        mf, last = mats, (lambda j: mats(len(profile) - 2, j))
    else:
        m = mats if isinstance(mats, list) else [mats] * len(profile)
        mf, last = (lambda k, j: m[k]), (lambda j: m[-1])
    return loft(P, rings, mf, sharp=sharp, hard=range(len(rings)), cap0=cap0, cap1=cap1, tip1=tip1,
                tipmat=last, smooth=smooth)


def box(P, cx, cy, z0, z1, a, b, c, mats):
    """A chamfered block along Z: mats = (bottom chamfer, sides, top chamfer, caps)."""
    sx, sy = (a - c) / a, (b - c) / b
    lathe(P, rrect(a, b, c), [(sx, sy, z0), (1, 1, z0 + c), (1, 1, z1 - c), (sx, sy, z1)],
          [mats[0], mats[1], mats[2], mats[2]], cap0=mats[3], cap1=mats[3], smooth=False,
          M=Matrix.Translation((cx, cy, 0)))


def prism(P, pts, y0, y1, mats, inset=0.0015):
    """A plate in the XZ plane: outline [(x, z)], from y0 to y1, its rim chamfered by
    about `inset`. mats = (chamfer, rim, faces). Returns its rings (the y1 face first)."""
    n = len(pts)
    cx, cz = sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n
    out = [(x - cx, z - cz) for x, z in pts]
    area = sum(out[i][0] * out[(i + 1) % n][1] - out[(i + 1) % n][0] * out[i][1] for i in range(n))
    if area < 0:
        out.reverse()
    ex, ez = max(abs(x) for x, _ in out) or 1, max(abs(z) for _, z in out) or 1
    sx, sz = 1 - inset / ex, 1 - inset / ez
    e = min(inset, (y1 - y0) * 0.3)
    M = Matrix(((1, 0, 0, cx), (0, 0, -1, 0), (0, 1, 0, cz), (0, 0, 0, 1)))
    return lathe(P, out, [(sx, sz, -y1), (1, 1, -y1 + e), (1, 1, -y0 - e), (sx, sz, -y0)],
                 [mats[0], mats[1], mats[0], mats[0]], cap0=mats[2], cap1=mats[2], M=M, smooth=False)


def face_plate(P, pts, surf, side, height, mats, inset=0.0012):
    """A plate laid on a curved face: its underside follows surf(x, z), mirrored to side."""
    V = prism(P, pts, 0.0, height, mats, inset)
    e = min(inset, height * 0.3)
    offs = [height, height - e, -0.0008 + e, -0.0008]
    for k, row in enumerate(V):
        for v in row:
            v.co.y = side * (surf(v.co.x, v.co.z) + offs[k])


def bipyramid(P, M, rx, ry, h1, h2, n, mat):
    """A cut gem: n facets round, points at +h1 and -h2 along local Z."""
    bm = P.bm
    rv = [bm.verts.new(M @ Vector((rx * math.cos(TAU * i / n), ry * math.sin(TAU * i / n), 0))) for i in range(n)]
    top, bot = bm.verts.new(M @ Vector((0, 0, h1))), bm.verts.new(M @ Vector((0, 0, -h2)))
    for i in range(n):
        a, b = rv[i], rv[(i + 1) % n]
        P.face((a, b, top), mat, False)
        P.face((b, a, bot), mat, False)


def stud(P, c, nrm, up, hw, hh, height, mat, n=4):
    """A gem set on a face: footprint hw x hh (hh along `up`), girdle, crown, point."""
    nrm = Vector(nrm).normalized()
    up = Vector(up)
    up = (up - nrm * up.dot(nrm)).normalized()
    ac = up.cross(nrm)
    c = Vector(c)

    def rp(s, off):
        return [c + nrm * off + (ac * hw * math.cos(TAU * i / n) + up * hh * math.sin(TAU * i / n)) * s for i in range(n)]

    loft(P, [rp(1.0, -0.0015), rp(1.0, height * 0.3), rp(0.55, height * 0.7)], lambda k, j: mat,
         sharp=range(n), hard=range(3), cap0=mat, tip1=c + nrm * height, tipmat=lambda j: mat, smooth=False)


def torus(P, M, R, r, nu, nv, mat):
    rings = []
    for i in range(nu):
        a = TAU * i / nu
        c, rad = Vector((R * math.cos(a), R * math.sin(a), 0)), Vector((math.cos(a), math.sin(a), 0))
        rings.append([M @ (c + rad * r * math.cos(TAU * j / nv) + Vector((0, 0, r * math.sin(TAU * j / nv)))) for j in range(nv)])
    loft(P, rings, lambda k, j: mat, closed=True)


def ring_band(P, centre, r0, r1, ht, mats, n=72, ch=0.003):
    """A flat ring in the XZ plane round `centre`: radii r0..r1, thickness 2 ht along Y.
    mats[j] for its eight sides: outer wall, chamfer, front, chamfer, inner wall,
    chamfer, back, chamfer."""
    sec = [(r1, -ht + ch), (r1, ht - ch), (r1 - ch, ht), (r0 + ch, ht), (r0, ht - ch), (r0, -ht + ch),
           (r0 + ch, -ht), (r1 - ch, -ht)]
    rings = []
    for i in range(n):
        a = TAU * i / n
        d = Vector((math.cos(a), 0, math.sin(a)))
        rings.append([centre + d * r + Vector((0, y, 0)) for r, y in sec])
    loft(P, rings, lambda k, j: mats[j], sharp=range(8), closed=True)


def tube(P, pts, r, mat, n=6, closed=True, flat=None, smooth=True):
    """A round (or, with flat=(across, depth), rectangular) section along points."""
    m, rings = len(pts), []
    for i, p in enumerate(pts):
        a = pts[(i - 1) % m] if (closed or i > 0) else p
        b = pts[(i + 1) % m] if (closed or i < m - 1) else p
        d = (b - a).normalized()
        u = Y if abs(d.y) < 0.9 else Vector((1, 0, 0))
        x = u.cross(d).normalized()
        y = d.cross(x).normalized()
        if flat:
            rings.append([p + x * flat[0] + y * flat[1], p - x * flat[0] + y * flat[1],
                          p - x * flat[0] - y * flat[1], p + x * flat[0] - y * flat[1]])
        else:
            rings.append([p + (x * math.cos(TAU * j / n) + y * math.sin(TAU * j / n)) * r for j in range(n)])
    loft(P, rings, lambda k, j: mat, sharp=range(4) if flat else (), closed=closed,
         cap0=None if closed else mat, cap1=None if closed else mat, smooth=smooth)


def ball(P, c, r, mat, n=8, m=5):
    c = Vector(c)
    rings = []
    for i in range(1, m):
        a = math.pi * i / m
        rings.append([c + Vector((r * math.sin(a) * math.cos(TAU * j / n), r * math.sin(a) * math.sin(TAU * j / n),
                                  r * math.cos(a))) for j in range(n)])
    loft(P, rings, lambda k, j: mat, tip0=c + Vector((0, 0, r)), tip1=c - Vector((0, 0, r)), tipmat=lambda j: mat)


def sweep(P, curve, width, thick, mat, n=12, end=0.94):
    """A pointed, lens-section piece (feather, wing, prong) along curve(s), s in 0..1."""
    rings = []
    for i in range(n):
        s = end * i / (n - 1)
        p = curve(s)
        d = (curve(min(1.0, s + 0.01)) - curve(max(0.0, s - 0.01))).normalized()
        nn = Y.cross(d).normalized()
        h, t = width(s), thick(s)
        rings.append([p + nn * h / 2, p + nn * h * 0.2 + Y * t / 2, p - nn * h * 0.2 + Y * t / 2, p - nn * h / 2,
                      p - nn * h * 0.2 - Y * t / 2, p + nn * h * 0.2 - Y * t / 2])
    loft(P, rings, lambda k, j: mat, sharp=range(6), cap0=mat, tip1=curve(1.0), tipmat=lambda j: mat)


def inlay(P, path, width, lift, mat, taper=0.08):
    """A thin raised strip along `path` [(point, outward normal, across)]."""
    rings = []
    m = len(path)
    for i, (p, nrm, across) in enumerate(path):
        f = i / (m - 1)
        w = width * min(1.0, f / taper, (1 - f) / taper) if taper else width
        w = max(w, width * 0.06)
        rings.append([p + across * w + nrm * lift, p - across * w + nrm * lift, p - across * w - nrm * lift * 1.6,
                      p + across * w - nrm * lift * 1.6])
    loft(P, rings, lambda k, j: mat, sharp=range(4), cap0=mat, cap1=mat)


def trace(P, pts, place, width, lift, mat, side=1, step=0.03):
    """A raised line along a polyline [(u, z)] on a face: place(u, z) -> (x, y) on the +Y
    face; side -1 mirrors it to the -Y face."""
    dense = []
    for i in range(len(pts) - 1):
        (u0, z0), (u1, z1) = pts[i], pts[i + 1]
        m = max(1, math.ceil(math.hypot(u1 - u0, z1 - z0) / step))
        dense += [(lerp(u0, u1, k / m), lerp(z0, z1, k / m)) for k in range(m)]
    dense.append(pts[-1])
    P3 = []
    for u, z in dense:
        x, y = place(u, z)
        P3.append(Vector((x, side * y, z)))
    nrm = Vector((0, side, 0))
    path = []
    for i, p in enumerate(P3):
        d = P3[min(i + 1, len(P3) - 1)] - P3[max(i - 1, 0)]
        d.y = 0
        path.append((p, nrm, nrm.cross(d.normalized()).normalized()))
    inlay(P, path, width, lift, mat, taper=0)


def mirror_x(pts):
    return [(-u, z) for u, z in pts]


def axis_to(v):
    """Rotation taking local +Z onto v."""
    return Vector((0, 0, 1)).rotation_difference(Vector(v)).to_matrix().to_4x4()


def ito_grip(P, z0, z1, a, b, n, period, rise, waist=0.0, w=4, gap=2, lanes=(math.pi / 2, 3 * math.pi / 2),
             flare=0.0):
    """A wrapped grip: diamond windows (Grip_Ray) between the crossings of a raised cord
    (Grip_Wrap), one column of windows per lane angle. Built on a lattice whose rings
    alternate by half a step round, so its diagonals are the diamonds' sides: a window
    is w rings tall and w half-steps wide either side of its middle, and its outline
    is made of mesh edges. n must put a vertex on every lane; gap must be even."""
    bm = P.bm
    h = math.pi / n
    per = 2 * w + gap
    periods = max(1, round((z1 - z0) / period))
    count = per * periods
    dz = (z1 - z0) / count
    centres = [gap // 2 + w + i * per for i in range(periods)]
    par = centres[0] % 2

    def off(k):
        return 0.0 if k % 2 == par else h

    def inside(kc, th):
        dk = min(abs(kc - c) for c in centres)
        d = min(abs((th - l + math.pi) % TAU - math.pi) for l in lanes)
        return dk / w + d / (w * h)

    V, where = [], {}
    for k in range(count + 1):
        z = z0 + k * dz
        s = (1 - waist * math.sin(math.pi * k / count)) * (1 + flare * k / count)
        row = []
        for j in range(n):
            th = 2 * h * j + off(k)
            up = rise if inside(k, th) > 1 + 1e-6 and 0 < k < count else 0.0
            v = bm.verts.new(Vector(((a * s + up) * math.cos(th), (b * s + up) * math.sin(th), z)))
            where[v] = (k, th)
            row.append(v)
        V.append(row)
    faces = []
    for k in range(count):
        lo, hi = V[k], V[k + 1]
        forward = off(k + 1) > off(k)
        for j in range(n):
            j2 = (j + 1) % n
            if forward:
                tris = ((lo[j], lo[j2], hi[j]), (hi[j], lo[j2], hi[j2]))
            else:
                tris = ((lo[j], lo[j2], hi[j2]), (lo[j], hi[j2], hi[j]))
            for t in tris:
                ks = [where[v][0] for v in t]
                t0 = where[t[0]][1]
                ths = [t0 + ((where[v][1] - t0 + math.pi) % TAU - math.pi) for v in t]
                ray = inside(sum(ks) / 3, sum(ths) / 3) < 1 - 1e-6
                faces.append(P.face(t, "Grip_Ray" if ray else "Grip_Wrap", True,
                                    [(where[v][1] / TAU, where[v][0] / count) for v in t]))
    for f in faces:
        for e in f.edges:
            if len(e.link_faces) == 2 and e.link_faces[0].material_index != e.link_faces[1].material_index:
                e.smooth = False
    P.face(list(reversed(V[0])), "Grip_Wrap", False)
    P.face(V[-1], "Grip_Wrap", False)


def empty(name, parent, loc):
    e = bpy.data.objects.new(name, None)
    e.empty_display_type, e.empty_display_size = "ARROWS", 0.03
    bpy.context.scene.collection.objects.link(e)
    e.parent = parent
    e.location = loc
    return e


# ------------------------------------------------------------------- the katana
def katana():
    """Rin's resonance katana: black steel on the back, a cyan crystal edge, a chisel
    point, gold circuit traces; a white, gold-edged armour plate at the blade's root;
    four-tabbed gold tsuba; white collar and pommel; black cord; a cyan ring."""
    mats = palette("katana")
    P = Part("Katana", mats)
    z0, z1 = 0.18, 1.22
    L = z1 - z0
    SORI = 0.022
    tk = 1 - 0.10 / L  # the chisel point begins

    def curve(t):
        return SORI * math.sin(math.pi * max(0.0, min(1.0, t)))

    def dims(t):
        tt = max(0.0, min(t, tk)) / tk
        return lerp(0.056, 0.043, tt), lerp(0.0105, 0.0078, tt)

    def section(t):
        w, th = dims(t)
        k, thk = 1.0, 1.0
        if t > tk:  # the back cuts straight down to the point on the edge
            u = (t - tk) / (1 - tk)
            k, thk = 1 - u, 1 - 0.6 * u
        E, B, C = (w / 2, 0.0), (w / 2 - 0.14 * w, th * 0.18), (w / 2 - 0.47 * w, th * 0.40)
        G = (lerp(E[0], B[0], 0.22), lerp(E[1], B[1], 0.22))
        S, M1, MR = (-w / 2 + 0.22 * w, th * 0.5), (-w / 2 + 0.04 * w, th * 0.36), (-w / 2, 0.0)
        top = [E, G, B, C, S, M1]
        pts = top + [MR] + [(x, -y) for x, y in reversed(top[1:])]
        return [(w / 2 - (w / 2 - x) * k, y * thk) for x, y in pts]

    # E G B C S M1 MR M1 S C B G: glowing edge line, crystal edge, black steel back
    seg = ["Glow_Edge", "Crystal_Blade", "Crystal_Blade", "Blade_Dark", "Blade_Dark", "Blade_Dark",
           "Blade_Dark", "Blade_Dark", "Blade_Dark", "Crystal_Blade", "Crystal_Blade", "Glow_Edge"]
    ts = [-0.012 / L] + lin(0.0, tk, 54) + [tk + (1 - tk) * i / 8 for i in range(1, 8)]
    rings = [[Vector((curve(t) + x, y, z0 + L * t)) for x, y in section(t)] for t in ts]
    tip = Vector((curve(1.0) + dims(1.0)[0] / 2, 0, z1))
    loft(P, rings, lambda k, j: seg[j], sharp=(0, 2, 3, 4, 5, 6, 7, 8, 9, 10), hard=(ts.index(tk),),
         cap0="Blade_Dark", tip1=tip, tipmat=lambda j: seg[j])

    def top_y(t, u):
        pts = section(t)[:7]  # E .. MR, x falling
        for (xa, ya), (xb, yb) in zip(pts, pts[1:]):
            if xb <= u <= xa:
                return lerp(ya, yb, (u - xa) / (xb - xa)) if xb != xa else ya
        return 0.0

    def on_blade(u, z):
        t = (z - z0) / L
        return curve(t) + u, top_y(t, u)

    def on_plate(u, z):
        t = (z - z0) / L
        return curve(t) + u, dims(t)[1] / 2 + 0.0028

    # Armour plate over the back of the blade's root, gold along its inner edge.
    def plate_ring(t):
        w, th = dims(t)
        xm, xc = -w / 2, w / 2 - 0.47 * w
        x_in = lerp(xc + 0.006, xm + 0.004, sstep(0.03, 0.24, t))
        yt = th / 2 + 0.0028
        pts = [(x_in, yt * 0.7), (x_in - 0.0015, yt), (xm + 0.002, yt), (xm - 0.0022, yt * 0.55),
               (xm - 0.0022, -yt * 0.55), (xm + 0.002, -yt), (x_in - 0.0015, -yt), (x_in, -yt * 0.7)]
        return [Vector((curve(t) + x, y, z0 + L * t)) for x, y in pts]

    pmat = ["Gold_Trim"] + ["White_Enamel"] * 5 + ["Gold_Trim", "Gold_Trim"]
    tsp = [-0.004 / L] + lin(0.004, 0.235, 14)
    w25 = dims(0.25)[0]
    loft(P, [plate_ring(t) for t in tsp], lambda k, j: pmat[j], sharp=range(8), cap0="White_Enamel",
         tip1=Vector((curve(0.25) - w25 / 2, 0, z0 + L * 0.25)), tipmat=lambda j: pmat[j])
    for side in (1, -1):
        # A cyan diamond in a gold frame on the plate; cyan traces on the plate.
        tg = 0.065
        w, th = dims(tg)
        xg = w / 2 - 0.47 * w - 0.0075
        yt = th / 2 + 0.0028
        zg = z0 + L * tg
        stud(P, (curve(tg) + xg, side * yt, zg), (0, side, 0), (0, 0, 1), 0.0050, 0.012, 0.0032, "Crystal_Core")
        trace(P, [(xg, zg - 0.020), (xg + 0.0082, zg), (xg, zg + 0.020), (xg - 0.0082, zg), (xg, zg - 0.020)],
              on_plate, 0.0008, 0.0009, "Gold_Trim", side, 0.01)
        xm = -dims(0.12)[0] / 2
        trace(P, [(xm + 0.006, z0 + L * 0.10), (xm + 0.006, z0 + L * 0.16), (xm + 0.012, z0 + L * 0.19)],
              on_plate, 0.0005, 0.0005, "Glow_Edge", side, 0.02)
        trace(P, [(xm + 0.013, z0 + L * 0.09), (xm + 0.013, z0 + L * 0.13)], on_plate, 0.0005, 0.0005,
              "Glow_Edge", side, 0.02)
        # Gold circuit traces on the black steel, and a cyan heartbeat.
        for pts in ([(-0.004, 0.25), (-0.004, 0.40), (-0.012, 0.45), (-0.012, 0.52)],
                    [(-0.009, 0.255), (-0.009, 0.385), (-0.017, 0.435), (-0.017, 0.49)],
                    [(-0.014, 0.70), (-0.014, 0.80), (-0.006, 0.85), (-0.006, 0.90)]):
            trace(P, [(u, z0 + L * t) for u, t in pts], on_blade, 0.0009, 0.0006, "Gold_Trim", side, 0.03)
        beat = [(-0.010, 0.585), (-0.010, 0.600), (-0.005, 0.604), (-0.016, 0.609), (-0.008, 0.613),
                (-0.010, 0.616), (-0.010, 0.635)]
        trace(P, [(u, z0 + L * t) for u, t in beat], on_blade, 0.0005, 0.0005, "Glow_Edge", side, 0.01)
        trace(P, [(-0.010, z0 + L * 0.645), (-0.010, z0 + L * 0.655)], on_blade, 0.0005, 0.0005, "Glow_Edge", side)

    # Habaki: gold collar with a cyan spark each side.
    lathe(P, rrect(0.0305, 0.0090, 0.0025), [(1, 1, 0.174), (1, 1, 0.199), (0.93, 0.82, 0.205)], "Gold_Trim",
          cap0="Gold_Trim", cap1="Gold_Trim")
    for side in (1, -1):
        stud(P, (0.008, side * 0.0090, 0.188), (0, side, 0), (0, 0, 1), 0.0035, 0.0075, 0.0018, "Crystal_Core")

    # Tsuba: a gold disc with four square tabs, a cyan ring set in each face.
    def tabs(R1, R2, hw, nseg=6):
        pts, a_t, x1 = [], math.asin(hw / R1), math.sqrt(R1 * R1 - hw * hw)
        for k in range(4):
            c, s = math.cos(k * math.pi / 2), math.sin(k * math.pi / 2)
            rot = lambda x, y: (x * c - y * s, x * s + y * c)
            pts += [rot(x1, -hw), rot(R2, -hw), rot(R2, hw), rot(x1, hw)]
            for i in range(1, nseg):
                a = a_t + (math.pi / 2 - 2 * a_t) * i / nseg
                pts.append(rot(R1 * math.cos(a), R1 * math.sin(a)))
        return pts

    ta, tb = 0.163, 0.174
    lathe(P, tabs(0.040, 0.050, 0.012), [(0.96, 0.96, ta), (1, 1, ta + 0.0018), (1, 1, tb - 0.0018), (0.96, 0.96, tb)],
          "Gold_Trim", cap0="Gold_Trim", cap1="Gold_Trim")
    for z in (tb + 0.0002, ta - 0.0002):
        torus(P, Matrix.Translation((0, 0, z)), 0.034, 0.0011, 40, 5, "Glow_Edge")
    # Fuchi: an angular white collar, gold arrow and a cyan line; a gold ring under it.
    lathe(P, rrect(0.0255, 0.021, 0.007), [(0.9, 0.88, 0.100), (1, 1, 0.106), (1, 1, 0.157), (0.95, 0.95, 0.1628)],
          ["Gold_Trim", "White_Enamel", "White_Enamel", "White_Enamel"], cap0="White_Enamel", cap1="White_Enamel")
    lathe(P, rrect(0.0255, 0.021, 0.007), [(1.012, 1.016, 0.1405), (1.012, 1.016, 0.1435)], "Glow_Edge",
          cap0="Glow_Edge", cap1="Glow_Edge")
    for side in (1, -1):
        y0, y1 = (0.0206, 0.0226) if side > 0 else (-0.0226, -0.0206)
        prism(P, [(-0.010, 0.137), (0.010, 0.137), (0.0, 0.112)], y0, y1, ("Gold_Trim", "Gold_Trim", "Gold_Trim"), 0.0006)
    grip_a, grip_b = 0.0175, 0.0142
    lathe(P, ellipse(grip_a + 0.002, grip_b + 0.002, 24), [(0.95, 0.95, 0.092), (1, 1, 0.095), (1, 1, 0.101)],
          "Gold_Trim", cap0="Gold_Trim", cap1="Gold_Trim")
    ito_grip(P, -0.255, 0.094, grip_a, grip_b, 16, 0.030, 0.0018, 0.045)
    # Kashira: gold band, a white block cut on the slant, a cyan line, a cyan ring.
    lathe(P, ellipse(grip_a + 0.0022, grip_b + 0.0022, 24), [(1, 1, -0.265), (1, 1, -0.254)], "Gold_Trim",
          cap0="Gold_Trim", cap1="Gold_Trim")
    V = lathe(P, rrect(0.0215, 0.0178, 0.006), [(0.97, 0.97, -0.265), (1, 1, -0.270), (1, 1, -0.310),
                                                (0.82, 0.82, -0.326)], "White_Enamel", cap0="White_Enamel",
              cap1="White_Enamel")
    for row in V[2:]:
        for v in row:
            v.co.z -= 0.010 * (v.co.x / 0.0215)
    lathe(P, rrect(0.0215, 0.0178, 0.006), [(1.012, 1.016, -0.2905), (1.012, 1.016, -0.2875)], "Glow_Edge",
          cap0="Glow_Edge", cap1="Glow_Edge")
    torus(P, Matrix.Translation((0.0345, 0, -0.290)) @ Matrix.Rotation(math.pi / 2, 4, "X"), 0.017, 0.0022, 28, 6,
          "Glow_Edge")
    sword, t1 = P.finish()
    empty("weapon_socket", sword, (0, 0, 0))
    empty("blade_hilt", sword, (0, 0, z0))
    empty("blade_tip", sword, tuple(tip))

    # ---- Scabbard: black lacquer, a white stripe down the edge side, gold mouth and
    # end, crossed straps with a gold clasp bar, cyan circuit lines.
    S = Part("Scabbard", mats)
    Ls, SORI_S = 1.10, 0.020
    A, B_, PW = 0.030, 0.0175, 3.0
    out = superellipse(A, B_, PW, 32)
    stripe = {0, 1, 2, 3, 28, 29, 30, 31}  # the faces round +X, the edge side

    def cx(z):
        return SORI_S * math.sin(math.pi * z / Ls)

    def taper(z):
        return lerp(1.0, 0.90, z / Ls)

    def on_sheath(u, z):
        s = taper(z)
        return cx(z) + u, se_y(u, A * s, B_ * s, PW)

    def surf(x, z):
        return on_sheath(x - cx(z), z)[1]

    prof = [(0.58, 0.58, 0.004), (0.58, 0.58, 0.0), (0.94, 0.94, 0.0), (1.06, 1.06, 0.004), (1.06, 1.06, 0.032),
            (1.0, 1.0, 0.036)]
    kinds = ["inner", "gold", "gold", "gold", "gold", "body"]
    for z in lin(0.036, 1.055, 30)[1:]:
        prof.append((taper(z), taper(z), z))
        kinds.append("body")
    kinds[-1] = "gold"
    e = taper(1.055)
    prof += [(e * 1.05, e * 1.05, 1.055), (e * 1.05, e * 1.05, 1.093), (e * 0.9, e * 0.9, 1.10)]
    kinds += ["gold"] * 3
    prof = [(sx, sy, z, cx(z)) for sx, sy, z in prof]

    def smat(k, j):
        kd = kinds[k]
        if kd == "body":
            return "White_Enamel" if j in stripe else "Lacquer"
        return "Lacquer" if kd == "inner" else "Gold_Trim"

    lathe(S, out, prof, smat, cap0="Lacquer", cap1="Gold_Trim", sharp=(4, 28))
    for side in (1, -1):
        face_plate(S, [(cx(0.03) - 0.012, 0.030), (cx(0.03) + 0.012, 0.030), (cx(0.05) + 0.004, 0.054),
                       (cx(0.05) - 0.004, 0.054)], surf, side, 0.0016, ("Gold_Trim", "Gold_Trim", "Gold_Trim"))
    for zb in (0.11, 0.25):  # strap bands
        s = taper(zb)
        lathe(S, out, [(s, s, zb - 0.008, cx(zb)), (s * 1.045, s * 1.06, zb - 0.0068, cx(zb)),
                       (s * 1.045, s * 1.06, zb + 0.0068, cx(zb)), (s, s, zb + 0.008, cx(zb))], "Grip_Wrap",
              cap0="Grip_Wrap", cap1="Grip_Wrap")
        box(S, cx(zb) - A * s - 0.0045, 0, zb - 0.012, zb + 0.012, 0.0055, 0.0105, 0.0016,
            ("Gold_Trim", "Gold_Trim", "Gold_Trim", "Gold_Trim"))
    lathe(S, rrect(0.0032, 0.0072, 0.0014), [(0.35, 0.5, 0.06, cx(0.06) - A - 0.0042),
                                             (1, 1, 0.075, cx(0.075) - A - 0.0042),
                                             (1, 1, 0.325, cx(0.325) - A * taper(0.325) - 0.0042),
                                             (0.35, 0.5, 0.34, cx(0.34) - A * taper(0.34) - 0.0042)],
          "Gold_Trim", cap0="Gold_Trim", cap1="Gold_Trim", smooth=False)
    for side in (1, -1):
        for pts in ([(-0.022, 0.118), (0.016, 0.242)], [(0.016, 0.118), (-0.022, 0.242)]):
            trace(S, pts, on_sheath, 0.0035, 0.0012, "Grip_Wrap", side, 0.02)
        for pts in ([(0.014, 0.04), (0.014, 0.30), (-0.004, 0.36), (-0.004, 0.50)],
                    [(-0.012, 0.78), (-0.012, 0.93), (0.006, 0.97), (0.006, 1.04)],
                    [(0.010, 0.62), (0.010, 0.70)]):
            trace(S, pts, on_sheath, 0.0008, 0.0004, "Glow_Edge", side, 0.03)
        face_plate(S, [(cx(0.43) + 0.008, 0.41), (cx(0.43) + 0.016, 0.42), (cx(0.43) + 0.016, 0.455),
                       (cx(0.43) + 0.008, 0.445)], surf, side, 0.0012, ("Gold_Trim", "Gold_Trim", "Gold_Trim"), 0.0006)
        for zd in (0.47, 0.485):
            face_plate(S, [(cx(zd) + 0.004, zd), (cx(zd) + 0.011, zd), (cx(zd) + 0.011, zd + 0.005),
                           (cx(zd) + 0.004, zd + 0.005)], surf, side, 0.0008,
                       ("White_Enamel", "White_Enamel", "White_Enamel"), 0.0004)
    sheath, t2 = S.finish()
    empty("scabbard_socket", sheath, (0, 0, 0))
    export([sword, sheath], "rin_katana.glb")
    report("katana", {"Katana": t1, "Scabbard": t2})
    return [sword], [sheath]


# --------------------------------------------------------------- the greatsword
def greatsword():
    """The Sovereign's celestial greatsword: broad iridescent crystal edges round a
    gold-framed violet panel of runes and gems; a halo ring guard holding a floating
    crystal, gold and white feathered wings swept toward the grip, four crystal-tipped
    spikes, gold crests, white horns at the shoulders; violet wrapped grip; a gold
    two-pronged crown holding a crystal for a pommel."""
    mats = palette("greatsword")
    P = Part("Greatsword", mats)
    z1 = 1.72
    zs0, zs1, zt = 0.575, 0.632, 1.49
    p0 = 0.062

    def th(z):
        return lerp(0.032, 0.025, sstep(0.6, 1.5, z))

    def section(z):
        hw = lerp(0.105, 0.16, sstep(zs0, zs1, z))
        k = 1.0 if z <= zt else 1 - (z - zt) / (z1 - zt)
        thk = 1.0 if z <= zt else 1 - 0.55 * (z - zt) / (z1 - zt)
        p = p0 * (1 - sstep(1.42, 1.56, z)) + 0.0008
        f = 1 - sstep(1.50, 1.62, z)
        t = th(z)
        yP = t * 0.42
        yF = yP + (t * 0.08 + 0.003) * f
        F2, F1, C2 = p + 0.004 * f + 0.0004, p + 0.016 * f + 0.0008, p + 0.018 * f + 0.0012
        C1 = C2 + (hw - C2) * 0.58
        top = [(hw, 0.0), (C1, t * 0.26), (C2, yP), (F1, yF), (F2, yF), (p, yP)]
        half = top + [(-x, y) for x, y in reversed(top)]
        pts = half + [(x, -y) for x, y in reversed(half[1:-1])]
        return [(x * k, y * thk) for x, y in pts]

    seg_top = ["Crystal_Blade", "Crystal_Blade", "Gold_Trim", "Gold_Trim", "Gold_Trim", "Panel_Violet",
               "Gold_Trim", "Gold_Trim", "Gold_Trim", "Crystal_Blade", "Crystal_Blade"]
    seg = seg_top + seg_top
    zs = sorted(set(round(z, 4) for z in [0.50, 0.53] + lin(zs0, zs1, 6) + lin(0.66, 1.40, 16) + lin(1.40, zt, 6)
                    + [zt + (z1 - zt) * i / 14 for i in range(1, 14)]))
    loft(P, [[Vector((x, y, z)) for x, y in section(z)] for z in zs], lambda k, j: seg[j], sharp=range(22),
         cap0="Crystal_Blade", tip1=Vector((0, 0, z1)), tipmat=lambda j: seg[j])

    def on_panel(u, z):
        return u, th(z) * 0.42

    for side in (1, -1):
        for pts in ([(-0.055, 0.645), (0, 0.765), (0.055, 0.645)], [(-0.055, 0.725), (0, 0.845), (0.055, 0.725)],
                    [(0, 0.86), (0, 0.975)], [(0, 1.025), (0, 1.40)],
                    [(0, 0.972), (0.017, 1.0), (0, 1.028), (-0.017, 1.0), (0, 0.972)],
                    [(0.044, 0.86), (0.044, 1.34), (0.022, 1.39)], [(-0.044, 0.86), (-0.044, 1.34), (-0.022, 1.39)]):
            trace(P, pts, on_panel, 0.0016, 0.0010, "Gold_Trim", side, 0.08)
        i = 0
        z = 0.90
        while z < 1.30:
            for x in (0.053, -0.053):
                trace(P, [(x, z), (x, z + 0.02)], on_panel, 0.0012, 0.0006, "Rune_Glow", side)
                if i % 3 == 0:
                    trace(P, [(x, z + 0.01), (x * 0.88, z + 0.01)], on_panel, 0.0011, 0.0006, "Rune_Glow", side)
            z += 0.034
            i += 1
        for zc_, hw, hh in ((0.672, 0.016, 0.034), (1.0, 0.009, 0.017), (1.455, 0.011, 0.024)):
            stud(P, (0, side * th(zc_) * 0.42, zc_), (0, side, 0), (0, 0, 1), hw, hh, 0.006, "Crystal_Core")

    # ---- Guard: a halo ring round a floating crystal.
    zc = 0.39
    C = Vector((0, 0, zc))
    N, G, W = "Dark_Navy", "Gold_Trim", "White_Enamel"
    ring_band(P, C, 0.110, 0.137, 0.017, [N, N, N, G, N, G, N, N], n=60)
    ring_band(P, C, 0.135, 0.160, 0.0135, [G, G, W, W, W, W, W, G], n=60)
    lathe(P, ellipse(0.111, 0.111, 48), [(1, 1, -0.003), (1, 1, 0.003)], "Halo_Glass", cap0="Halo_Glass",
          cap1="Halo_Glass", M=Matrix.Translation(C) @ axis_to(Y))
    bipyramid(P, Matrix.Translation(C), 0.024, 0.019, 0.052, 0.052, 6, "Crystal_Core")
    for a in (35, 145, 215, 325):
        r = math.radians(a)
        pos = C + Vector((math.cos(r), 0, math.sin(r))) * 0.068
        bipyramid(P, Matrix.Translation(pos) @ axis_to((-math.sin(r), 0, math.cos(r))), 0.006, 0.006, 0.011, 0.011, 4, G)
    # Four spikes, crystal-tipped.
    al = math.radians(40)
    for dz_, sd in ((-1, 1), (-1, -1), (1, 1), (1, -1)):
        d = Vector((sd * math.sin(al), 0, dz_ * math.cos(al)))
        nn = Vector((-d.z, 0, d.x))
        rings = []
        for r, w, t in ((0.150, 0.009, 0.008), (0.180, 0.0075, 0.0065), (0.205, 0.006, 0.005)):
            c = C + d * r
            rings.append([c + nn * w, c + Y * t, c - nn * w, c - Y * t])
        loft(P, rings, lambda k, j: G, sharp=range(4), cap0=G, cap1=G)
        bipyramid(P, Matrix.Translation(C + d * 0.214) @ axis_to(d), 0.010, 0.008, 0.030, 0.012, 4, "Crystal_Core")
    # Wings: four gold feathers with white ones between, swept toward the grip.
    for sd in (1, -1):
        prism(P, [(sd * 0.158 + x, zc + 0.005 + z) for x, z in ellipse(0.030, 0.042, 20)], -0.020, 0.020, (G, G, G),
              0.002)
        for (xt, ztip), zr in zip([(0.345, 0.205), (0.338, 0.268), (0.312, 0.330), (0.272, 0.378)],
                                  [0.365, 0.385, 0.405, 0.425]):
            R, T = (sd * 0.15, 0, zr), (sd * xt, 0, ztip)
            Cc = (sd * (0.15 + (xt - 0.15) * 0.6), 0, zr + (ztip - zr) * 0.05)
            sweep(P, bez(R, Cc, T), lambda s: 0.046 * (1 - 0.85 * s ** 1.3), lambda s: 0.016 * (1 - 0.5 * s), G, 10)
        for (xt, ztip), zr in zip([(0.318, 0.232), (0.318, 0.298), (0.288, 0.352)], [0.375, 0.395, 0.415]):
            R, T = (sd * 0.15, 0, zr), (sd * xt, 0, ztip)
            Cc = (sd * (0.15 + (xt - 0.15) * 0.6), 0, zr + (ztip - zr) * 0.05)
            sweep(P, bez(R, Cc, T), lambda s: 0.036 * (1 - 0.85 * s ** 1.3), lambda s: 0.010 * (1 - 0.5 * s), W, 10)
        # White horn from the ring out to the blade's shoulder.
        cs = [Vector((sd * (0.050 + 0.090 * s), 0, zc + 0.125 + 0.085 * s ** 1.5)) for s in lin(0, 1, 10)]
        outer, inner = [], []
        for i, p in enumerate(cs):
            d = (cs[min(i + 1, 9)] - cs[max(i - 1, 0)]).normalized()
            nn = Vector((-d.z, 0, d.x))
            w = 0.018 * (1 - i / 9) + 0.003
            outer.append((p.x + nn.x * w, p.z + nn.z * w))
            inner.append((p.x - nn.x * w, p.z - nn.z * w))
        prism(P, outer + list(reversed(inner)), -0.018, 0.018, (G, G, W), 0.0008)
    # Crests: toward the grip and down onto the blade, each with a crystal.
    prism(P, [(0, 0.105), (0.026, 0.165), (0.024, 0.215), (0.012, 0.238), (0, 0.232), (-0.012, 0.238),
              (-0.024, 0.215), (-0.026, 0.165)], -0.016, 0.016, (G, G, G), 0.0015)
    prism(P, [(-0.042, 0.52), (0.042, 0.52), (0.016, 0.615), (0, 0.665), (-0.016, 0.615)], -0.021, 0.021,
          (G, G, G), 0.0015)
    for side in (1, -1):
        stud(P, (0, side * 0.016, 0.18), (0, side, 0), (0, 0, 1), 0.009, 0.022, 0.005, "Crystal_Core")
        stud(P, (0, side * 0.021, 0.56), (0, side, 0), (0, 0, 1), 0.012, 0.026, 0.006, "Crystal_Core")

    # ---- Grip and pommel.
    for za, zb in ((0.088, 0.117), (-0.150, -0.130)):
        lathe(P, ellipse(0.022, 0.020, 24), [(0.92, 0.92, za), (1, 1, za + 0.005), (1, 1, zb - 0.005), (0.92, 0.92, zb)],
              G, cap0=G, cap1=G)
    ito_grip(P, -0.135, 0.090, 0.0178, 0.0158, 16, 0.024, 0.0012, 0.0, w=3, gap=2,
             lanes=(math.pi / 4, 3 * math.pi / 4, 5 * math.pi / 4, 7 * math.pi / 4), flare=0.10)
    lathe(P, ellipse(0.0195, 0.0178, 24), [(1, 1, -0.185), (1, 1, -0.150)], W, cap0=W, cap1=W)
    lathe(P, ellipse(0.0205, 0.0188, 24), [(0.95, 0.95, -0.198), (1, 1, -0.195), (1, 1, -0.188), (0.95, 0.95, -0.185)],
          G, cap0=G, cap1=G)
    lathe(P, ellipse(1, 1, 8, math.pi / 8), [(0.018, 0.018, -0.198), (0.024, 0.024, -0.205), (0.020, 0.020, -0.222)],
          G, cap0=G, cap1=G, smooth=False)
    for sd in (1, -1):
        sweep(P, lambda s, sd=sd: Vector((sd * (0.012 + 0.016 * math.sin(math.pi * s * 0.8)), 0, -0.215 - 0.085 * s)),
              lambda s: 0.010 * (1 - 0.9 * s), lambda s: 0.009 * (1 - 0.6 * s), G, 10)
    bipyramid(P, Matrix.Translation((0, 0, -0.258)), 0.010, 0.008, 0.018, 0.040, 6, "Crystal_Core")
    blade, t1 = P.finish()
    empty("weapon_socket", blade, (0, 0, 0))
    empty("blade_hilt", blade, (0, 0, zs0))
    empty("blade_tip", blade, (0, 0, z1))
    export([blade], "rin_greatsword.glb")
    report("greatsword", {"Greatsword": t1})
    return [blade], []


# ------------------------------------------------------------- Qingxiao's jian
def jian():
    """Qingxiao's celestial jian: a broad, icy jade blade with a glowing cyan core in
    its fuller and gold filigree; a winged gold guard with jade petals round a large
    crystal; teal and cream cord; an open gold pommel frame holding a crystal, and a
    jade tassel. Its scabbard: pearl lacquer fading to mint, gold mouth, scrolls,
    hanging ring and cord, a gold trim line with a cyan inset, gold chape."""
    mats = palette("jian")
    P = Part("Qingxiao_Sword", mats)
    z1, zt = 1.11, 0.965

    def hw_at(z):
        if z < 0.285:
            return lerp(0.030, 0.046, sstep(0.268, 0.285, z))
        if z < 0.313:
            return lerp(0.046, 0.042, sstep(0.305, 0.313, z))
        return lerp(0.042, 0.037, sstep(0.313, zt, z))

    def th(z):
        return lerp(0.0100, 0.0082, sstep(0.3, 1.0, z))

    def fuller(z):
        return 1 - sstep(0.90, 0.975, z)

    def section(z):
        hw, t = hw_at(z), th(z)
        k = 1.0 if z <= zt else 1 - (z - zt) / (z1 - zt)
        fz = fuller(z)
        g = 0.0065 * fz + 0.0006
        E, B = (hw, 0.0), (hw - 0.011, t * 0.30)
        G = (lerp(E[0], B[0], 0.2), lerp(E[1], B[1], 0.2))
        F, D = (g, t / 2), (g * 0.6, lerp(t * 0.18, t * 0.5, 1 - fz))
        top = [E, G, B, F, D]
        half = top + [(-x, y) for x, y in reversed(top)]
        pts = half + [(x, -y) for x, y in reversed(half[1:-1])]
        return [(x * k, y * (1 - 0.5 * (1 - k))) for x, y in pts]

    seg_top = ["Glow_Edge", "Steel_Edge", "Steel_Blade", "Steel_Dark", "Steel_Dark", "Steel_Dark", "Steel_Blade",
               "Steel_Edge", "Glow_Edge"]
    seg = seg_top + seg_top
    zs = sorted(set(round(z, 4) for z in [0.268, 0.276, 0.285, 0.305, 0.313] + lin(0.33, 0.90, 20)
                    + lin(0.90, zt, 6) + [zt + (z1 - zt) * i / 10 for i in range(1, 10)]))
    loft(P, [[Vector((x, y, z)) for x, y in section(z)] for z in zs], lambda k, j: seg[j], sharp=range(18),
         cap0="Steel_Edge", tip1=Vector((0, 0, z1)), tipmat=lambda j: seg[j])
    # The cyan core: a cut rod in the fuller, pointed at both ends.
    zr = lin(0.345, 0.955, 30)
    cr = []
    for i, z in enumerate(zr):
        f = max(0.08, min(1.0, i / 3, (len(zr) - 1 - i) / 3)) ** 0.6
        cw, h = 0.0050 * f, th(z) * 0.36 * f
        cr.append([Vector((x, y, z)) for x, y in ((cw, 0), (cw * 0.4, h), (-cw * 0.4, h), (-cw, 0), (-cw * 0.4, -h),
                                                  (cw * 0.4, -h))])
    loft(P, cr, lambda k, j: "Crystal_Core", sharp=range(6), tip0=Vector((0, 0, 0.335)), tip1=Vector((0, 0, 0.968)),
         tipmat=lambda j: "Crystal_Core")

    def on_flat(u, z):
        hw, t = hw_at(z), th(z)
        g = 0.0065 * fuller(z) + 0.0006
        xb = hw - 0.011
        a = abs(u)
        y = t / 2 if a <= g else lerp(t / 2, t * 0.30, (a - g) / (xb - g)) if a <= xb else t * 0.30
        return u, y

    for side in (1, -1):
        stud(P, (0, side * th(0.327) * 0.18, 0.327), (0, side, 0), (0, 0, 1), 0.007, 0.020, 0.0085, "Crystal_Core")
        trace(P, [(0, 0.298), (0.0115, 0.327), (0, 0.356), (-0.0115, 0.327), (0, 0.298)],
              lambda u, z: (u, th(z) * 0.5), 0.0012, 0.0012, "Gold_Trim", side, 0.01)
        for fil in ([(0.009, 0.36), (0.016, 0.40), (0.020, 0.45), (0.018, 0.50)],
                    [(0.013, 0.37), (0.024, 0.42), (0.027, 0.47)],
                    [(0.022, 0.88), (0.016, 0.94), (0.008, 0.99)],
                    [(0.016, 0.87), (0.011, 0.92), (0.005, 0.965)]):
            for pts in (fil, mirror_x(fil)):
                trace(P, pts, on_flat, 0.0008, 0.0006, "Gold_Trim", side, 0.015)
        for i in range(6):
            zz = 0.62 + i * 0.013
            for u0, u1 in ((0.012, 0.017), (-0.017, -0.012)):
                trace(P, [(u0, zz), (u1, zz)], on_flat, 0.0006, 0.0005, "Gold_Trim", side)

    # ---- Guard: gold body, large crystal in a gold frame, gold wings over jade petals.
    G = "Gold_Trim"
    body = [(-0.020, 0.122), (0.020, 0.122), (0.031, 0.165), (0.029, 0.222), (0.012, 0.262), (0, 0.289),
            (-0.012, 0.262), (-0.029, 0.222), (-0.031, 0.165)]
    prism(P, body, -0.013, 0.013, (G, G, G), 0.0015)
    for side in (1, -1):
        stud(P, (0, side * 0.013, 0.196), (0, side, 0), (0, 0, 1), 0.011, 0.027, 0.008, "Crystal_Core")
        trace(P, [(0, 0.158), (0.018, 0.196), (0, 0.234), (-0.018, 0.196), (0, 0.158)],
              lambda u, z: (u, 0.013), 0.0016, 0.0012, G, side, 0.01)
    for sd in (1, -1):
        sweep(P, bez((sd * 0.022, 0, 0.215), (sd * 0.060, 0, 0.240), (sd * 0.088, 0, 0.192)),
              lambda s: 0.030 * (1 - 0.75 * s), lambda s: 0.011 * (1 - 0.4 * s), "Jade_Enamel", 10)
        sweep(P, bez((sd * 0.024, 0, 0.19), (sd * 0.072, 0, 0.205), (sd * 0.102, 0, 0.140)),
              lambda s: 0.042 * (1 - 0.8 * s ** 1.3), lambda s: 0.016 * (1 - 0.5 * s), G, 12)
    # Collars either side of the grip, each with a cyan diamond.
    for prof in ([(0.96, 0.96, 0.091), (1, 1, 0.095), (1.08, 1.08, 0.118), (1.15, 1.12, 0.125)],
                 [(1.15, 1.12, -0.156), (1.08, 1.08, -0.150), (1, 1, -0.115), (0.96, 0.96, -0.110)]):
        lathe(P, ellipse(0.0165, 0.0145, 24), prof, G, cap0=G, cap1=G)
    for side in (1, -1):
        for z in (0.107, -0.134):
            stud(P, (0, side * 0.0153, z), (0, side, 0), (0, 0, 1), 0.0035, 0.0055, 0.0025, "Crystal_Core")
    ito_grip(P, -0.110, 0.091, 0.0145, 0.0125, 16, 0.040, 0.0016, 0.03)
    # Pommel: an open gold frame with a crystal in it.
    half = [(0, -0.224), (0.008, -0.215), (0.016, -0.214), (0.021, -0.205), (0.020, -0.192), (0.024, -0.182),
            (0.020, -0.170), (0.011, -0.162)]
    loop = half + [(-x, z) for x, z in reversed(half[1:])]
    tube(P, [Vector((x, 0, z)) for x, z in loop], 0, G, closed=True, flat=(0.0024, 0.0040))
    box(P, 0, 0, -0.164, -0.154, 0.010, 0.006, 0.002, (G, G, G, G))
    bipyramid(P, Matrix.Translation((0, 0, -0.192)), 0.0085, 0.0065, 0.017, 0.017, 6, "Crystal_Core")
    sword, t1 = P.finish()
    empty("weapon_socket", sword, (0, 0, 0))
    empty("blade_hilt", sword, (0, 0, 0.289))
    empty("blade_tip", sword, (0, 0, z1))

    # ---- Tassel: its own node, tied at the pommel, hanging along its -Z.
    T_ = Part("Qingxiao_Tassel", mats)
    tube(T_, [Vector((0, 0, 0)), Vector((0, 0, -0.035))], 0.0014, "Silk", n=6, closed=False)
    ball(T_, (0, 0, -0.039), 0.0045, "Jade_Enamel")
    ring_band(T_, Vector((0, 0, -0.057)), 0.0045, 0.0145, 0.0028, ["Jade_Enamel"] * 8, n=28, ch=0.0008)
    ball(T_, (0, 0, -0.0755), 0.0040, "Jade_Enamel")
    lathe(T_, ellipse(1, 1, 12), [(0.002, 0.002, -0.080), (0.006, 0.006, -0.086), (0.0065, 0.0065, -0.098),
                                  (0.0055, 0.0055, -0.100)], G, cap0=G, cap1=G)
    for i in range(7):
        a = TAU * i / 7
        r0 = 0.0035
        start = Vector((r0 * math.cos(a), r0 * math.sin(a), -0.099))
        end = Vector((0.012 * math.cos(a), 0.008 * math.sin(a), -0.19 - 0.012 * math.sin(3 * a)))
        sweep(T_, lambda s, start=start, end=end: start.lerp(end, s) + Vector((0.004 * math.sin(math.pi * s), 0, 0)),
              lambda s: 0.0032 * (1 - 0.7 * s), lambda s: 0.0012, "Silk", 8, end=0.97)
    tassel, t3 = T_.finish(sword, (-0.020, 0, -0.205))

    # ---- Scabbard.
    S = Part("Qingxiao_Scabbard", mats)
    A, B_, PW = 0.047, 0.0145, 3.2
    out = superellipse(A, B_, PW, 32)

    def taper(z):
        return lerp(1.0, 0.93, min(z, 0.83) / 0.83)

    def surf(x, z):
        s = taper(z)
        return se_y(x, A * s, B_ * s, PW)

    def on_sheath(u, z):
        return u, surf(u, z)

    prof = [(0.55, 0.55, 0.005), (0.55, 0.55, 0.0), (0.94, 0.94, 0.0), (1.05, 1.05, 0.004), (1.05, 1.05, 0.040),
            (1.0, 1.0, 0.045)]
    mk = ["Dark_Metal", G, G, G, G, "Pearl_Lacquer"]
    for z in lin(0.045, 0.83, 22)[1:]:
        prof.append((taper(z), taper(z), z))
        mk.append("Pearl_Lacquer")
    mk[-1] = G
    e = taper(0.83)
    prof += [(e * 1.05, e * 1.05, 0.83), (e * 1.05, e * 1.05, 0.905), (e * 0.95, e * 0.95, 0.917),
             (e * 0.82, e * 0.82, 0.92)]
    mk += [G] * 4
    lathe(S, out, prof, mk, cap0="Dark_Metal", cap1=G)
    pearl = S.slot("Pearl_Lacquer")
    S.tint = lambda f, co: ((lerp(1.0, 0.80, sstep(0.45, 0.85, co.z)), lerp(1.0, 0.97, sstep(0.45, 0.85, co.z)),
                             lerp(1.0, 0.93, sstep(0.45, 0.85, co.z)), 1.0) if f.material_index == pearl
                            else (1.0, 1.0, 1.0, 1.0))
    for side in (1, -1):
        face_plate(S, [(-0.040, 0.036), (0.040, 0.036), (0.040, 0.050), (0.018, 0.058), (0.006, 0.075), (0, 0.085),
                       (-0.006, 0.075), (-0.018, 0.058), (-0.040, 0.050)], surf, side, 0.0018, (G, G, G))
        for pts in ([(0.005, 0.085), (0.012, 0.10), (0.022, 0.12), (0.020, 0.15), (0.010, 0.17), (0.016, 0.20),
                     (0.026, 0.23), (0.022, 0.27), (0.012, 0.29)],
                    [(0.022, 0.12), (0.032, 0.115), (0.036, 0.13)], [(0.020, 0.15), (0.030, 0.162), (0.028, 0.175)],
                    [(0.026, 0.23), (0.036, 0.24), (0.034, 0.255)],
                    [(-0.010, 0.80), (-0.020, 0.77), (-0.012, 0.74), (-0.024, 0.72)],
                    [(0.040, 0.36), (0.034, 0.40), (0.034, 0.835)]):
            trace(S, pts, on_sheath, 0.0016, 0.0011, G, side, 0.012)
        trace(S, [(0.028, 0.42), (0.028, 0.68), (0.024, 0.71), (0.024, 0.74)], on_sheath, 0.0012, 0.0008,
              "Glow_Edge", side, 0.03)
        face_plate(S, [(-0.047, 0.180), (-0.030, 0.180), (-0.022, 0.195), (-0.030, 0.210), (-0.022, 0.225),
                       (-0.030, 0.240), (-0.047, 0.240)], surf, side, 0.0016, (G, G, G), 0.0008)
        stud(S, (-0.034, side * (surf(-0.034, 0.21) + 0.0014), 0.21), (0, side, 0), (0, 0, 1), 0.0035, 0.0055, 0.0022,
             "Crystal_Core")
        face_plate(S, [(-0.032, 0.835), (0.032, 0.835), (0.012, 0.817), (0, 0.800), (-0.012, 0.817)], surf, side, 0.0016,
                   (G, G, G), 0.0008)
        stud(S, (0, side * (surf(0, 0.87) * 1.05), 0.87), (0, side, 0), (0, 0, 1), 0.0045, 0.007, 0.0025, "Crystal_Core")
    box(S, -A - 0.002, 0, 0.183, 0.237, 0.0045, 0.0150, 0.0015, (G, G, G, G))
    torus(S, Matrix.Translation((-A - 0.017, 0, 0.21)) @ Matrix.Rotation(math.pi / 2, 4, "X"), 0.011, 0.0024, 24, 6, G)
    cord = [Vector((-A - 0.017, 0, 0.221))]
    cord += [Vector((-A - 0.020 - 0.003 * math.sin(math.pi * s), 0, lerp(0.226, 0.50, s))) for s in lin(0, 1, 10)[1:]]
    cord += [Vector((-A - 0.016, 0, 0.508))]
    cord += [Vector((-A - 0.013 + 0.003 * math.sin(math.pi * s), 0, lerp(0.50, 0.226, s))) for s in lin(0, 1, 10)[1:]]
    tube(S, cord, 0.0016, "Silk", n=5, closed=True)
    sheath, t2 = S.finish()
    empty("scabbard_socket", sheath, (0, 0, 0))
    export([sword, sheath], "qingxiao_jian.glb")
    report("jian", {"Qingxiao_Sword": t1, "Qingxiao_Tassel": t3, "Qingxiao_Scabbard": t2})
    return [sword, tassel], [sheath]


# --------------------------------------------------------------------- output
TOTALS = {}


def report(name, tris):
    TOTALS[name] = tris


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
    try:
        bpy.ops.export_scene.gltf(export_vertex_color="ACTIVE", **kw)
    except TypeError:
        bpy.ops.export_scene.gltf(**kw)
    print("WROTE", os.path.relpath(path, PROJECT), os.path.getsize(path), "bytes")


def sheet(name, objects, lo, hi, hilt_z, hilt_dist):
    """Flat and edge views of the whole weapon, and a close look at the hilt."""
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
    if "Key" not in bpy.data.objects:
        sun = bpy.data.lights.new("Key", "SUN")
        sun.energy = 3.0
        so = bpy.data.objects.new("Key", sun)
        scene.collection.objects.link(so)
        so.rotation_euler = (math.radians(50), math.radians(20), math.radians(-35))
    cam_data = bpy.data.cameras.new("Cam")
    cam = bpy.data.objects.new("Cam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    os.makedirs(SHEETS, exist_ok=True)
    shown = set(objects)
    for o in scene.objects:
        if o.type == "MESH":
            o.hide_render = o not in shown

    def shoot(tag, right, back, at, scale, res, dist=None):
        up = back.cross(right)
        R = Matrix((right, up, back)).transposed().to_4x4()
        R.translation = at + back * (dist or 3.0)
        cam.matrix_world = R
        cam_data.type = "PERSP" if dist else "ORTHO"
        cam_data.ortho_scale = scale
        cam_data.lens = 85
        scene.render.resolution_x, scene.render.resolution_y = res
        scene.render.filepath = os.path.join(SHEETS, "%s_%s.png" % (name, tag))
        bpy.ops.render.render(write_still=True)

    mid = Vector((0, 0, (lo + hi) / 2))
    shoot("flat", Vector((0, 0, 1)), Vector((0, -1, 0)), mid, (hi - lo) * 1.04, (1800, 460))
    shoot("edge", Vector((0, 0, 1)), Vector((1, 0, 0)), mid, (hi - lo) * 1.04, (1800, 460))
    v = Vector((0.45, -1.0, 0.30)).normalized()
    right = Vector((0, 0, 1)).cross(v).normalized()
    shoot("hilt", right, v, Vector((0, 0, hilt_z)), 1, (900, 900), hilt_dist)


if __name__ == "__main__":
    only = option("--only")
    views = {"katana": (katana, -0.35, 1.24, -0.05, 1.15), "greatsword": (greatsword, -0.31, 1.74, 0.30, 1.9),
             "jian": (jian, -0.42, 1.12, 0.0, 1.35)}
    for name, (fn, lo, hi, hz, hd) in views.items():
        if only not in (None, name):
            continue
        bpy.ops.wm.read_factory_settings(use_empty=True)
        swords, sheaths = fn()
        if "--sheet" in ARGS:
            sheet(name, swords, lo, hi, hz, hd)
            if sheaths:
                sheet(name + "_scabbard", sheaths, -0.03, 1.12, 0.15, 0.9)
    for name, parts in TOTALS.items():
        print("TRIS", name, parts, "total", sum(parts.values()))
