"""Rin's two forms and their weapons: Tripo exports -> game-ready GLBs.

    blender -b --python tools/blender/rin_forms.py [-- --sheet] [--check] [--out <dir>] [--only <name>]

Reads assets/raw/rin/*.glb (text-to-3D models, the two characters auto-rigged to
the Mixamo naming the game's own rig already uses) and writes public/assets/rin/
(or --out, taken from the project folder when it is not absolute):

    base.glb        Rin, 1.70 m to the crown of the head, facing glTF +Z, soles on y = 0
    sovereign.glb   the awakened form on the same terms; its halo is a mesh of its
                    own ("Halo"), parented to the Head bone so the game can float it
    katana.glb      "Katana" and "Scabbard", each along +Y from its own origin
    greatsword.glb  "Greatsword", blade along +Y, grip centre at the origin

    chains.json     the hair and cloth chains of each body: for "base" and
                    "sovereign" a list of { group, anchor, bones, kind, radius, length }

Weapons follow the socket convention of tools/blender/rin_rig.py: +Y runs from the
grip to the tip, +X is the cutting edge. Nothing here is animated: the game drives
these skeletons from the rig it already has (src/rinforms.ts).

The auto-rig's skin is repaired on the way (class Skin): stray influences go, the
joints are relaxed, hard pieces follow one bone, and what hangs (hair, coat tails,
skirt, cape) is moved onto bone chains of its own, `<Group>_1 .. <Group>_n`, which
the game may leave at rest or swing. Four sockets are added as bones that deform
nothing: weapon_socket, offhand_socket, sheath_socket and halo_socket (see `sockets`).

--sheet renders the rest pose, --check the stress poses and one bend per chain.
Both go to work/rinforms/, or to <out>/check/ when --out is given.
"""

import bpy, bmesh, os, sys, math, json
import numpy as np
from mathutils import Matrix, Vector, Quaternion, kdtree

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.normpath(os.path.join(HERE, "..", ".."))
RAW = os.path.join(PROJECT, "assets", "raw", "rin")


def option(flag, default=None):
    """The value that follows `flag` on the command line."""
    if flag in sys.argv and sys.argv.index(flag) + 1 < len(sys.argv):
        return sys.argv[sys.argv.index(flag) + 1]
    return default


OUT = os.path.join(PROJECT, "public", "assets", "rin")
SHEETS = os.path.join(PROJECT, "work", "rinforms")
if option("--out"):
    OUT = os.path.normpath(os.path.join(PROJECT, option("--out")))
    SHEETS = os.path.join(OUT, "check")
CROWN = 1.665  # height of HeadTop_End on the game's rig, metres
BLADE = 1.04  # guard to tip on the game's rig (blade_hilt -> blade_tip)
GUARD = 0.18  # grip centre to guard


def load(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(RAW, name))
    for o in list(bpy.context.scene.objects):
        if o.type == "MESH" and o.name.startswith("Icosphere"):
            bpy.data.objects.remove(o)  # the importer's bone shape
    arm = next((o for o in bpy.context.scene.objects if o.type == "ARMATURE"), None)
    mesh = next(o for o in bpy.context.scene.objects if o.type == "MESH")
    return arm, mesh


def islands(me):
    """Connected pieces as lists of vertex indices. Vertices that share a position
    count as one, so a UV seam does not cut a piece in two."""
    parent = list(range(len(me.vertices)))

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    def join(a, b):
        a, b = find(a), find(b)
        if a != b:
            parent[b] = a

    at = {}
    for v in me.vertices:
        k = (round(v.co.x, 5), round(v.co.y, 5), round(v.co.z, 5))
        if k in at:
            join(at[k], v.index)
        else:
            at[k] = v.index
    for e in me.edges:
        join(e.vertices[0], e.vertices[1])
    out = {}
    for v in me.vertices:
        out.setdefault(find(v.index), []).append(v.index)
    return sorted(out.values(), key=len, reverse=True)


def split(ob, picked, name):
    """Move the faces whose vertices are all in `picked` to a new object."""
    picked = set(picked)
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT")
    bm = bmesh.from_edit_mesh(ob.data)
    for f in bm.faces:
        f.select = all(v.index in picked for v in f.verts)
    bm.select_flush(True)
    bmesh.update_edit_mesh(ob.data)
    before = set(bpy.context.scene.objects)
    bpy.ops.mesh.separate(type="SELECTED")
    bpy.ops.object.mode_set(mode="OBJECT")
    new = next(o for o in bpy.context.scene.objects if o not in before)
    new.name = name
    new.data.name = name
    return new


def export(objects, path):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        use_selection=True,
        export_format="GLB",
        export_image_format="AUTO",
        export_animations=False,
        export_skins=True,
        export_all_influences=False,
        export_yup=True,
        export_apply=False,
    )
    print("WROTE", os.path.relpath(path, PROJECT), os.path.getsize(path), "bytes")


def sheet(name, objects, views, span, centre, size=(520, 760)):
    """A row of flat-lit orthographic renders, for a look at the result."""
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "TEXTURE"
    scene.display.shading.show_backface_culling = False
    scene.render.film_transparent = False
    scene.world = bpy.data.worlds.new("w")
    scene.world.color = (0.16, 0.17, 0.2)
    scene.render.resolution_x, scene.render.resolution_y = size
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(cam)
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = span
    scene.camera = cam
    for o in scene.objects:
        if o.type == "MESH":
            o.hide_render = o not in objects
    os.makedirs(SHEETS, exist_ok=True)
    for label, direction in views:
        d = Vector(direction).normalized()
        cam.location = Vector(centre) + d * 6
        cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(SHEETS, f"{name}-{label}.png")
        bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam)


# ------------------------------------------------------------------------ skin
def ease(lo, hi, x):
    """Smoothstep on arrays: 0 at `lo`, 1 at `hi` (`lo` may be the larger)."""
    t = np.clip((np.asarray(x, dtype=float) - lo) / (hi - lo), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def reach(P, a, b):
    """Distance from each row of P to the segment a-b."""
    a, b = np.array(a, dtype=float), np.array(b, dtype=float)
    ab = b - a
    t = np.clip(((P - a) @ ab) / max(ab @ ab, 1e-12), 0.0, 1.0)
    return np.linalg.norm(P - (a + t[:, None] * ab), axis=1)


# Where the auto-rig's hard weight steps are relaxed: bone (its head is the
# centre), radius in metres, strength, passes.
SOFT = (
    ("LeftArm", 0.15, 0.8, 6), ("RightArm", 0.15, 0.8, 6),
    ("LeftShoulder", 0.12, 0.6, 4), ("RightShoulder", 0.12, 0.6, 4),
    ("LeftForeArm", 0.09, 0.6, 4), ("RightForeArm", 0.09, 0.6, 4),
    ("Spine", 0.17, 0.6, 5), ("Spine1", 0.15, 0.5, 4), ("Hips", 0.16, 0.6, 5),
    ("LeftUpLeg", 0.17, 0.8, 6), ("RightUpLeg", 0.17, 0.8, 6),
    ("LeftLeg", 0.11, 0.6, 4), ("RightLeg", 0.11, 0.6, 4),
)


class Skin:
    """A body's skin weights as one row per point, in armature space.

    Vertices that share a position (UV and normal seams) are one point, so no
    step here can open a seam. `isle` numbers the connected pieces, largest
    first; `held` marks the points later steps must leave alone."""

    def __init__(self, arm, mesh):
        self.arm, self.mesh = arm, mesh
        me = mesh.data
        n = len(me.vertices)
        co = np.empty(n * 3)
        me.vertices.foreach_get("co", co)
        A = np.array(arm.matrix_world.inverted() @ mesh.matrix_world)
        co = co.reshape(n, 3) @ A[:3, :3].T + A[:3, 3]
        _, first, owner = np.unique(np.round(co, 5), axis=0, return_index=True, return_inverse=True)
        self.owner = owner.reshape(-1)
        self.P = co[first]
        n = len(first)
        self.names = [g.name for g in mesh.vertex_groups]
        self.W = np.zeros((n, len(self.names)))
        for v in me.vertices:
            i = self.owner[v.index]
            for g in v.groups:
                if g.weight > self.W[i, g.group]:
                    self.W[i, g.group] = g.weight
        e = np.empty(len(me.edges) * 2, dtype=np.int64)
        me.edges.foreach_get("vertices", e)
        e = self.owner[e].reshape(-1, 2)
        e = np.unique(np.sort(e[e[:, 0] != e[:, 1]], axis=1), axis=0)
        self.edges = e
        parent = list(range(n))

        def find(a):
            while parent[a] != a:
                parent[a] = parent[parent[a]]
                a = parent[a]
            return a

        for a, b in e.tolist():
            a, b = find(a), find(b)
            if a != b:
                parent[b] = a
        root = np.array([find(i) for i in range(n)])
        _, inverse, counts = np.unique(root, return_inverse=True, return_counts=True)
        rank = np.empty(len(counts), dtype=np.int64)
        rank[np.argsort(-counts, kind="stable")] = np.arange(len(counts))
        self.isle = rank[inverse.reshape(-1)]
        order = np.argsort(self.isle, kind="stable")
        self.parts = np.split(order, np.cumsum(np.bincount(self.isle))[:-1])
        self.lo = np.array([self.P[p].min(0) for p in self.parts])
        self.hi = np.array([self.P[p].max(0) for p in self.parts])
        self.mid = np.array([self.P[p].mean(0) for p in self.parts])
        self.span = np.linalg.norm(self.hi - self.lo, axis=1)
        self.held = np.zeros(n, dtype=bool)
        self.G = np.zeros(n)
        self.O = np.zeros_like(self.W)

    def col(self, name):
        if name not in self.names:
            self.names.append(name)
            pad = np.zeros((len(self.P), 1))
            self.W = np.hstack([self.W, pad])
            self.O = np.hstack([self.O, pad])
        return self.names.index(name)

    def within(self, isles):
        return np.isin(self.isle, np.array(list(isles), dtype=np.int64))

    def fill(self):
        """Points the auto-rig left bare take the weights of the nearest skinned point."""
        bare = self.W.sum(1) < 1e-4
        if bare.any():
            full = np.flatnonzero(~bare)
            tree = kdtree.KDTree(len(full))
            for k, i in enumerate(full):
                tree.insert(self.P[i], k)
            tree.balance()
            for i in np.flatnonzero(bare):
                self.W[i] = self.W[full[tree.find(self.P[i])[1]]]
        self.W /= self.W.sum(1, keepdims=True)
        return int(bare.sum())

    def fix(self, amount, bone):
        """Give points to one bone: `amount` is a mask, or 0..1 per point."""
        a = np.asarray(amount, dtype=float)
        hit = a > 0
        c = self.col(bone)
        one = np.zeros(self.W.shape[1])
        one[c] = 1.0
        self.W[hit] = self.W[hit] * (1 - a[hit])[:, None] + one * a[hit][:, None]
        self.held |= a > 0.02

    def riders(self, sets, taken, limit=0.45, near=0.05):
        """Pieces that sit on the hanging islands in `sets` (trim, emblems, studs)
        rather than on the body: on average their points are nearer to one of
        those islands than to any large piece of the body. Returns the pieces
        for each name in `sets`."""
        hosts = {k: name for name, isles in sets.items() for k in isles}
        body = [k for k in range(len(self.parts)) if k not in hosts and (len(self.parts[k]) >= 800 or self.held[self.parts[k]].all())]
        on = np.flatnonzero(self.within(list(hosts) + body))
        tree = kdtree.KDTree(len(on))
        for k, i in enumerate(on):
            tree.insert(self.P[i], k)
        tree.balance()
        lo = np.min([self.lo[k] for k in hosts], axis=0) - near
        hi = np.max([self.hi[k] for k in hosts], axis=0) + near
        out = {name: [] for name in sets}
        for k, part in enumerate(self.parts):
            if k in hosts or k in taken or k in body or self.span[k] > limit:
                continue
            if (self.mid[k] < lo).any() or (self.mid[k] > hi).any():
                continue
            found = [tree.find(self.P[i]) for i in part]
            owner = [hosts.get(int(self.isle[on[j]])) for _, j, _ in found]
            mean = {}
            for name in sets:
                d = [f[2] for f, o in zip(found, owner) if o == name]
                if len(d) * 2 > len(part):
                    mean[name] = float(np.mean(d))
            if mean:
                name = min(mean, key=mean.get)
                if mean[name] < near:
                    out[name].append(k)
        return out

    def hang(self, group, anchor, kind, g, top, tip, count, lead=0.5, pin=None):
        """Move the points `g` (0..1 each) onto a chain of `count` bones that runs
        down from height `top` to `tip`, its joints at the middle of the geometry
        at each level. A point's share passes from the anchor bone to the first
        link across the top joint (within `lead` links of it) and from link to
        link across each joint below. `pin` = (bone, 0..1 per point) ties part of
        the chain's own geometry to another bone. Returns the chain's record."""
        P, z = self.P, self.P[:, 2]
        g = np.clip(np.asarray(g, dtype=float), 0.0, 1.0)
        core = g > 0.5
        step = (top - tip) / count
        joints = []
        for k in range(count + 1):
            zk = top - step * k
            for width in (0.3, 0.6, 1.0, 2.0, 99.0):
                near = core & (np.abs(z - zk) < step * width)
                if near.sum() >= 3:
                    break
            c = P[near].mean(0)
            c[2] = zk
            joints.append(c)
        bones = ["%s_%d" % (group, k + 1) for k in range(count)]
        cols = [self.col(b) for b in bones]
        root = self.col(anchor)
        tied = self.col(pin[0]) if pin else None
        s = (top - z) / step
        f = [ease(k - (0.5 if k else lead), k + (0.5 if k else lead), s) for k in range(count)] + [0.0]
        own = np.zeros_like(self.W)
        own[:, root] = 1 - f[0]
        for k in range(count):
            own[:, cols[k]] = f[k] - f[k + 1]
        if pin:
            q = np.clip(pin[1], 0.0, 1.0)
            own *= (1 - q)[:, None]
            own[:, tied] += q
        self.G += g
        self.O += own * g[:, None]
        near = np.min([reach(P[core & (z < top)], joints[k], joints[k + 1]) for k in range(count)], axis=0)
        return dict(
            group=group, anchor=anchor, bones=bones, kind=kind,
            radius=round(float(np.median(near)), 4),
            length=round(float(sum(np.linalg.norm(joints[k + 1] - joints[k]) for k in range(count))), 4),
            joints=joints, points=int((core & (z < top)).sum()),
        )

    def settle(self):
        """Apply what `hang` gathered: where chains overlap they share the point."""
        hit = self.G > 0
        t = np.minimum(self.G, 1.0)[hit][:, None]
        self.W[hit] = self.W[hit] * (1 - t) + self.O[hit] / np.maximum(self.G, 1.0)[hit][:, None]
        self.held |= self.G > 0.02

    def legs(self):
        """Each leg's skin belongs to that leg alone. Below the crotch the two
        legs are separate pieces of the surface, so every such piece is given
        to the leg that holds most of it and loses what the other leg's bones
        had of it (the feet stand close enough for the auto-rig to mix them)."""
        bones = self.arm.data.bones
        chain = ("UpLeg", "Leg", "Foot", "ToeBase")
        L = [self.names.index("Left" + n) for n in chain if "Left" + n in self.names]
        R = [self.names.index("Right" + n) for n in chain if "Right" + n in self.names]
        crotch = min(bones["LeftUpLeg"].head_local.z, bones["RightUpLeg"].head_local.z) - 0.12
        low = ~self.held & (self.P[:, 2] < crotch)
        parent = np.arange(len(self.P))

        def find(a):
            while parent[a] != a:
                parent[a] = parent[parent[a]]
                a = parent[a]
            return a

        for a, b in self.edges[low[self.edges[:, 0]] & low[self.edges[:, 1]]].tolist():
            a, b = find(a), find(b)
            if a != b:
                parent[b] = a
        piece = np.array([find(i) for i in range(len(self.P))])
        l, r = self.W[:, L].sum(1), self.W[:, R].sum(1)
        mixed, moved = 0, 0
        for k in np.unique(piece[low]):
            part = np.flatnonzero(low & (piece == k))
            a, b = l[part].sum(), r[part].sum()
            if a + b < 1e-6 or min(a, b) < 1e-6:
                continue
            if max(a, b) < 0.8 * (a + b):
                mixed += len(part)
                continue
            mine, other = (L, R) if a > b else (R, L)
            lost = self.W[np.ix_(part, other)].sum(1)
            moved += int((lost > 0.02).sum())
            self.W[np.ix_(part, other)] = 0.0
            bare = part[self.W[part].sum(1) < 1e-6]
            if len(bare):
                D = np.array([reach(self.P[bare], bones[self.names[j]].head_local, bones[self.names[j]].tail_local) for j in mine])
                self.W[bare, np.array(mine)[D.argmin(0)]] = 1.0
        self.W /= self.W.sum(1, keepdims=True)
        return moved, mixed

    def strays(self):
        """Drop influences from bones that are nowhere near the point: farther
        than 30 cm, or more than three times as far as its nearest bone (plus
        8 cm). Below the knee a point belongs to one leg only."""
        bones = self.arm.data.bones
        free = ~self.held
        D = np.full(self.W.shape, np.inf)
        for j, name in enumerate(self.names):
            if name in bones:
                D[:, j] = reach(self.P, bones[name].head_local, bones[name].tail_local)
        near = D.min(1)
        far = (self.W > 0) & ((D > 0.30) | (D > 3 * near[:, None] + 0.08)) & free[:, None]
        for a, b in (("Left", "Right"), ("Right", "Left")):
            mine = [self.names.index(a + n) for n in ("Leg", "Foot", "ToeBase") if a + n in self.names]
            other = [self.names.index(b + n) for n in ("Leg", "Foot", "ToeBase") if b + n in self.names]
            lose = free & (self.W[:, other].sum(1) > 0) & (self.W[:, mine].sum(1) > self.W[:, other].sum(1))
            far[np.ix_(lose, other)] |= self.W[np.ix_(lose, other)] > 0
        lost = (self.W * far).sum(1)
        tally = {self.names[j]: int(c) for j, c in enumerate((far & (self.W > 0.02)).sum(0)) if c}
        self.W[far] = 0
        bare = self.W.sum(1) < 1e-6
        self.W[bare, D[bare].argmin(1)] = 1.0
        self.W /= self.W.sum(1, keepdims=True)
        return int((lost > 0.02).sum()), tally

    def touching(self, gap=0.006):
        """Pairs of free points on different pieces within `gap` of each other, so
        that straps and trim relax together with the body they lie on. Never
        across the two legs."""
        free = np.flatnonzero(~self.held)
        side = np.zeros(len(self.P))
        for name, sign in (("Left", 1), ("Right", -1)):
            cols = [self.names.index(name + n) for n in ("UpLeg", "Leg", "Foot", "ToeBase") if name + n in self.names]
            side[self.W[:, cols].sum(1) > 0.5] = sign
        tree = kdtree.KDTree(len(free))
        for k, i in enumerate(free):
            tree.insert(self.P[i], k)
        tree.balance()
        pairs = []
        for i in free:
            for _, k, _ in tree.find_range(self.P[i], gap):
                j = free[k]
                if j > i and self.isle[j] != self.isle[i] and side[i] * side[j] >= 0:
                    pairs.append((i, j))
        return np.array(pairs, dtype=np.int64).reshape(-1, 2)

    def relax(self, extra=None):
        """Laplacian passes around the joints in SOFT: each moves a free point's
        weights toward the mean of its neighbours, fading out with distance from
        the joint."""
        links = self.edges if extra is None or not len(extra) else np.vstack([self.edges, extra])
        a = np.concatenate([links[:, 0], links[:, 1]])
        b = np.concatenate([links[:, 1], links[:, 0]])
        free = ~self.held
        keep = free[a] & free[b]
        a, b = a[keep], b[keep]
        order = np.argsort(a, kind="stable")
        a, b = a[order], b[order]
        bones = self.arm.data.bones
        before = self.W.copy()
        for r in range(max(p for *_, p in SOFT)):
            k = np.zeros(len(self.P))
            for name, radius, strength, passes in SOFT:
                if r < passes and name in bones:
                    fall = np.clip(1 - np.linalg.norm(self.P - np.array(bones[name].head_local), axis=1) / radius, 0, 1)
                    k = np.maximum(k, strength * 0.5 * fall * fall * (3 - 2 * fall))
            use = k[a] > 0
            aa, bb = a[use], b[use]
            if not len(aa):
                continue
            starts = np.flatnonzero(np.r_[True, aa[1:] != aa[:-1]])
            rows = aa[starts]
            mean = np.add.reduceat(self.W[bb], starts, axis=0) / np.diff(np.r_[starts, len(aa)])[:, None]
            self.W[rows] += k[rows, None] * (mean - self.W[rows])
        return int((np.abs(self.W - before).max(1) > 0.01).sum())

    def ride(self, limit=0.10):
        """Small hard pieces (studs, buckles, rings: no larger than `limit`) move
        as one, with the weights of the surface they sit on."""
        small = [k for k in range(len(self.parts)) if self.span[k] < limit]
        hosts = np.flatnonzero(~self.within(small))
        tree = kdtree.KDTree(len(hosts))
        for k, i in enumerate(hosts):
            tree.insert(self.P[i], k)
        tree.balance()
        for k in small:
            part = self.parts[k]
            under = [hosts[tree.find(self.P[i])[1]] for i in part]
            self.W[part] = self.W[under].mean(0)
            self.held[part] = True
        return len(small)

    def write(self):
        """At most four influences a point, normalised, back onto the mesh."""
        W = self.W.copy()
        np.put_along_axis(W, np.argsort(-W, axis=1)[:, 4:], 0.0, axis=1)
        W[W < 0.004 * W.sum(1, keepdims=True)] = 0.0
        W /= W.sum(1, keepdims=True)
        self.W = W
        ob = self.mesh
        ob.vertex_groups.clear()
        groups = [ob.vertex_groups.new(name=name) for name in self.names]
        used = W > 0
        for v in range(len(self.owner)):
            i = self.owner[v]
            for j in np.flatnonzero(used[i]):
                groups[j].add([v], float(W[i, j]), "REPLACE")
        return int(used.sum(1).max())


# ---------------------------------------------------------------- what hangs
# The bone the Sovereign's pauldrons ride: "Shoulder" (the clavicle) keeps them
# out to the sides as plates the arms move under; "Arm" would lay them along the
# upper arms when they hang and drive them into the neck when they are raised.
PAULDRON = "Shoulder"


def panels(skin, hips):
    """The pieces that hang from the belt: they start at hip height and reach at
    least 40 cm below it."""
    return [k for k in range(len(skin.parts))
            if hips[2] - 0.03 < skin.hi[k][2] < hips[2] + 0.10 and skin.lo[k][2] < hips[2] - 0.40 and len(skin.parts[k]) >= 40]


def tails(skin, sets, anchor, top, count, taken):
    """One cloth chain for each named set of islands, with whatever rides on them."""
    out = []
    extra = skin.riders(sets, taken) if sets else {}
    for name in sorted(sets):
        members = sets[name] + extra[name]
        taken.update(members)
        g = skin.within(members).astype(float)
        z0 = top if top is not None else skin.hi[sets[name]][:, 2].max() - 0.015
        out.append(skin.hang(name, anchor, "cloth", g, z0, skin.P[g > 0][:, 2].min(), count, lead=0.3))
        print("  %-10s islands %s + riders %s" % (name, sets[name], extra[name]))
    return out


def hang_base(skin, bones):
    """Base body: a short bob and a coat in panels. The back of the bob is one
    piece with the body, so it is found by where it is: behind the head and
    clear of the neck. The side locks are a piece of their own. The coat hangs
    from the belt in panels at her left, her right, and behind the right leg."""
    P = skin.P
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    head, hips = np.array(bones["Head"].head_local), np.array(bones["Hips"].head_local)
    dx, dy = x - head[0], y - head[1]
    K = range(len(skin.parts))
    up = [k for k in K if skin.lo[k][2] > head[2] - 0.06 and np.hypot(*(skin.mid[k][:2] - head[:2])) < 0.15]
    skin.fix(skin.within(up), "Head")
    chains = []
    shell = (skin.isle == 0) & (np.abs(dx) < 0.17)
    clear = np.maximum(ease(0.062, 0.078, np.hypot(dx, dy)), ease(head[2] + 0.02, head[2] + 0.05, z))
    g = shell * ease(0.0, 0.05, dy) * clear * ease(head[2] - 0.05, head[2] - 0.045, z)
    under = [k for k in up if skin.lo[k][1] > head[1]]
    g = np.maximum(g, skin.within(under) * ease(0.0, 0.05, dy))
    chains.append(skin.hang("HairBack", "Head", "hair", g, head[2] + 0.08, z[g > 0.5].min(), 3))
    locks = [k for k in up if skin.hi[k][1] < head[1] and skin.hi[k][0] - skin.lo[k][0] > 0.2]
    for group, side in (("HairL", 1), ("HairR", -1)):
        g = skin.within(locks) * ease(0.02, 0.05, side * dx)
        if (g > 0.5).sum() >= 20:
            chains.append(skin.hang(group, "Head", "hair", g, head[2] + 0.08, z[g > 0.5].min(), 3))
    print("  hair: head pieces %s, under %s, locks %s" % (up, under, locks))
    sets = {}
    for k in panels(skin, hips):
        name = "Coat" + ("Back" if skin.lo[k][1] > hips[1] + 0.02 else "") + ("L" if skin.mid[k][0] > hips[0] else "R")
        sets.setdefault(name, []).append(k)
    taken = set(up) | {k for v in sets.values() for k in v}
    return chains + tails(skin, sets, "Hips", hips[2] - 0.03, 4, taken)


def hang_sovereign(skin, bones):
    """Sovereign: the hair is one piece (a cap, two long locks in front, a mass
    down the back that ends in two ties), two long tails hang from those ties to
    the calves, and a skirt in two halves hangs from the hips. The hair mass and
    the locks share the points between them; the ties stay with the upper back,
    where the tails start."""
    P = skin.P
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    head, hips = np.array(bones["Head"].head_local), np.array(bones["Hips"].head_local)
    dx, dy = x - head[0], y - head[1]
    K = range(len(skin.parts))
    hair = max((k for k in K if skin.lo[k][2] > head[2] - 0.3 and np.hypot(*(skin.mid[k][:2] - head[:2])) < 0.12),
               key=lambda k: len(skin.parts[k]))
    inh = skin.isle == hair
    skin.fix(inh, "Head")
    chains = []
    back = ease(-0.05, 0.0, dy)
    g = inh * back
    tip = z[g > 0.5].min()
    chains.append(skin.hang("HairBack", "Head", "hair", g, head[2] + 0.075, tip, 4,
                            pin=("Spine2", ease(tip + 0.11, tip + 0.03, z))))
    for group, side in (("HairL", 1), ("HairR", -1)):
        g = inh * (1 - back) * (side * dx > 0.02)
        chains.append(skin.hang(group, "Head", "hair", g, head[2] - 0.015, z[g > 0.5].min(), 4, lead=0.4))
    capes = [k for k in K if head[2] - 0.25 < skin.hi[k][2] < head[2] - 0.05 and skin.lo[k][2] < hips[2] - 0.3]
    skirt = panels(skin, hips)
    print("  hair: piece %d; tails %s; skirt %s" % (hair, capes, skirt))
    taken = {hair} | set(capes) | set(skirt)
    side = lambda k: "L" if skin.mid[k][0] > hips[0] else "R"
    chains += tails(skin, {"Cape" + side(k): [k] for k in capes}, "Spine2", None, 5, taken)
    chains += tails(skin, {"Skirt" + side(k): [k] for k in skirt}, "Hips", hips[2] - 0.03, 4, taken)
    # Pauldrons: the big piece over each shoulder moves as one.
    for name in ("Left", "Right"):
        sign = 1 if name == "Left" else -1
        arm = bones[name + "Arm"].head_local
        for k in K:
            if (k not in taken and len(skin.parts[k]) > 500 and sign * skin.mid[k][0] > 0.1
                    and min(sign * skin.lo[k][0], sign * skin.hi[k][0]) > 0.05
                    and skin.lo[k][2] > arm.z - 0.08 and skin.hi[k][2] - skin.lo[k][2] < 0.25):
                skin.fix(skin.isle == k, name + PAULDRON)
                taken.add(k)
                print("  pauldron: island %d -> %s" % (k, name + PAULDRON))
    return chains


def dress(arm, mesh, form):
    """Repair the skin and move what hangs onto chains. Returns the chains, each
    with its group, anchor bone, bones from the root down, kind ("hair" or
    "cloth"), length along the bones and radius (the median distance of its
    points from the line of the bones), both in metres, and its joints."""
    bones = arm.data.bones
    skin = Skin(arm, mesh)
    print("SKIN %s: %d points of %d vertices in %d pieces, %d bare" % (form, len(skin.P), len(skin.owner), len(skin.parts), skin.fill()))
    # The belt and what else girds the hips is hard: it stays with the pelvis.
    hip = min(bones["LeftUpLeg"].head_local.z, bones["RightUpLeg"].head_local.z)
    waist = bones["Spine"].head_local.z
    girdle = [k for k in range(1, len(skin.parts))
              if skin.span[k] >= 0.10 and skin.lo[k][2] >= hip - 0.035 and skin.hi[k][2] <= waist + 0.06]
    skin.fix(skin.within(girdle), "Hips")
    print("  girdle: islands", girdle)
    chains = (hang_base if form == "base" else hang_sovereign)(skin, bones)
    skin.settle()
    print("  legs: %d points given back to their own leg, %d in pieces both legs share" % skin.legs())
    print("  strays: %d points, by bone %s" % skin.strays())
    print("  relaxed: %d points" % skin.relax(skin.touching()))
    if form == "sovereign":
        # Her corset is armour from the hips to under the bust: one block on the
        # lower spine, with a short blend into the pelvis below and the chest above.
        z = skin.P[:, 2]
        lo, hi = bones["Spine"].head_local.z, bones["Spine1"].head_local.z + 0.03
        trunk = skin.W[:, [skin.names.index(n) for n in ("Hips", "Spine", "Spine1", "Spine2")]].sum(1) > 0.5
        band = (trunk & ~skin.held) * ease(lo - 0.03, lo, z) * (1 - ease(hi - 0.01, hi + 0.025, z))
        skin.fix(band, "Spine")
        print("  corset: %d points on Spine between %.3f and %.3f" % ((band > 0.98).sum(), lo, hi))
    print("  riders: %d small pieces" % skin.ride())
    print("  influences: at most %d" % skin.write())
    for c in chains:
        print("  chain %-10s on %-6s %d bones, %.3f m long, radius %.3f, %d points" % (c["group"], c["anchor"], len(c["bones"]), c["length"], c["radius"], c["points"]))
    return chains


def sockets(arm, halo_at):
    """Where things attach, as (name, parent, origin, x, y) in armature space.

    weapon_socket (right hand) and offhand_socket (left hand) sit at the palm
    centre, in the frame the weapons are modelled in: +Y leaves the fist on the
    thumb side (grip to tip), +X points from the wrist to the knuckles (the
    cutting edge), +Z = X x Y is the back of the right hand and the palm of the
    left. sheath_socket rides the left hip where the game hangs the scabbard:
    +Y runs from the scabbard's mouth to its closed end, down and back.
    halo_socket floats over the crown with the world's axes at rest (glTF +Y up,
    +Z the way she faces)."""
    b = arm.data.bones
    out = []
    for name, side in (("weapon_socket", "Right"), ("offhand_socket", "Left")):
        wrist, mid = b[side + "Hand"].head_local, b[side + "HandMiddle1"].head_local
        x = (mid - wrist).normalized()
        y = b[side + "HandIndex1"].head_local - b[side + "HandPinky1"].head_local
        y = (y - x * y.dot(x)).normalized()
        palm = x.cross(y) * (1 if side == "Left" else -1)
        out.append((name, side + "Hand", wrist + (mid - wrist) * 0.75 + palm * 0.03, x, y))
    # src/rinforms.ts: 17 cm to her left of the hips, 10 cm ahead, 2 cm down, and
    # the scabbard's +Y turned to (0.1, -0.84, -0.53) in the game's axes, then a
    # quarter turn about itself. Three's (x, y, z) is Blender's (x, -z, y).
    blend = lambda v: Vector((v.x, -v.z, v.y))
    d = Vector((0.1, -0.84, -0.53)).normalized()
    q = Vector((0, 1, 0)).rotation_difference(d)
    out.append(("sheath_socket", "Hips", b["Hips"].head_local + Vector((0.17, -0.10, -0.02)), blend(q @ Vector((0, 0, -1))), blend(d)))
    out.append(("halo_socket", "Head", Vector(halo_at), Vector((1, 0, 0)), Vector((0, 0, 1))))
    return out


def grow(arm, chains, sockets):
    """Add the chain bones (each link +Y toward the next joint, +Z as near to her
    front as that allows) and the sockets, which deform nothing."""
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm.data.edit_bones
    for c in chains:
        parent = eb[c["anchor"]]
        for k, name in enumerate(c["bones"]):
            bone = eb.new(name)
            bone.head, bone.tail = Vector(c["joints"][k]), Vector(c["joints"][k + 1])
            bone.parent, bone.use_connect, bone.use_deform = parent, False, True
            bone.align_roll(Vector((0, -1, 0)))
            parent = bone
    for name, parent, origin, x, y in sockets:
        bone = eb.new(name)
        bone.head, bone.tail = origin, origin + y * 0.05
        bone.parent, bone.use_connect, bone.use_deform = eb[parent], False, False
        bone.align_roll(x.cross(y))
    bpy.ops.object.mode_set(mode="OBJECT")


# -------------------------------------------------------------- stress poses
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
# Turns are about the armature's axes at rest (X her left, -Y her front, Z up),
# carried along by the parent: bone -> ((axis, degrees), ...).
POSES = (  # name, turns, how far the hips sink, height and span of the picture
    ("arms-down", {"LeftArm": ((Y, 75),), "RightArm": ((Y, -75),)}, 0.0, 1.22, 1.25),
    ("arms-forward", {"LeftArm": ((Z, -85),), "RightArm": ((Z, 85),)}, 0.0, 1.25, 1.5),
    ("arms-overhead", {"LeftShoulder": ((Y, -25),), "LeftArm": ((Y, -60),), "RightShoulder": ((Y, 25),), "RightArm": ((Y, 60),)}, 0.0, 1.5, 1.5),
    ("squat", {"LeftUpLeg": ((X, -100), (Y, -12)), "RightUpLeg": ((X, -100), (Y, 12)), "LeftLeg": ((X, 125),), "RightLeg": ((X, 125),),
               "LeftFoot": ((X, -25),), "RightFoot": ((X, -25),), "Spine": ((X, 12),), "Spine1": ((X, 8),)}, -0.42, 0.6, 1.5),
    ("lunge", {"LeftUpLeg": ((X, -80), (Y, -10)), "LeftLeg": ((X, 90),), "RightUpLeg": ((X, 35), (Y, 10)), "RightLeg": ((X, 40),),
               "RightFoot": ((X, -30),)}, -0.28, 0.6, 1.6),
    ("twist-left", {"Spine": ((Z, 17),), "Spine1": ((Z, 17),), "Spine2": ((Z, 16),)}, 0.0, 1.15, 1.3),
    ("twist-right", {"Spine": ((Z, -17),), "Spine1": ((Z, -17),), "Spine2": ((Z, -16),)}, 0.0, 1.15, 1.3),
    ("leg-raise", {"LeftUpLeg": ((X, -70),)}, 0.0, 0.8, 1.6),
)
VIEWS = (("front", (0, -1, 0)), ("side", (1, 0, 0)), ("back", (0, 1, 0)))


def pose(arm, turns, drop=0.0):
    for p in arm.pose.bones:
        p.rotation_mode = "QUATERNION"
        p.rotation_quaternion = (1, 0, 0, 0)
        p.location = (0, 0, 0)
    for name, steps in turns.items():
        rest = arm.data.bones[name].matrix_local.to_quaternion()
        turn = Quaternion()
        for axis, degrees in steps:
            turn = Quaternion(axis, math.radians(degrees)) @ turn
        arm.pose.bones[name].rotation_quaternion = rest.inverted() @ turn @ rest
    if drop:
        rest = arm.data.bones["Hips"].matrix_local.to_quaternion()
        arm.pose.bones["Hips"].location = rest.inverted() @ Vector((0, 0, drop))
    bpy.context.view_layer.update()


def shots(path, objects, views, span, centre, size, colour="TEXTURE"):
    """Render the views side by side into one image."""
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = colour
    scene.display.shading.show_backface_culling = False
    scene.render.film_transparent = False
    scene.view_settings.view_transform = "Standard"
    if not scene.world:
        scene.world = bpy.data.worlds.new("w")
    scene.world.color = (0.16, 0.17, 0.2)
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(cam)
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = span
    scene.camera = cam
    for o in scene.objects:
        if o.type == "MESH":
            o.hide_render = o not in objects
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tiles = []
    for k, direction in enumerate(views):
        d = Vector(direction).normalized()
        cam.location = Vector(centre) + d * 6
        cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = path if len(views) == 1 else "%s.%d.png" % (path[:-4], k)
        bpy.ops.render.render(write_still=True)
        tiles.append(scene.render.filepath)
    bpy.data.objects.remove(cam)
    if len(tiles) > 1:
        w, h = size
        rows = []
        for t in tiles:
            image = bpy.data.images.load(t)
            px = np.empty(w * h * 4, dtype=np.float32)
            image.pixels.foreach_get(px)
            rows.append(px.reshape(h, w, 4))
            bpy.data.images.remove(image)
            os.remove(t)
        strip = bpy.data.images.new("strip", w * len(tiles), h)
        strip.pixels.foreach_set(np.hstack(rows).ravel())
        strip.filepath_raw, strip.file_format = path, "PNG"
        strip.save()
        bpy.data.images.remove(strip)


def stress(name, arm, objects, chains):
    """The body in each stress pose from the front, her left and the back, then
    each chain swung 30 degrees outward from its root (and a little more at
    every link) with the body at rest."""
    for label, turns, drop, height, span in POSES:
        if label == "arms-down":  # to the same droop whatever the rest pose
            turns = {}
            for side, sign in (("Left", 1), ("Right", -1)):
                b = arm.data.bones[side + "Arm"]
                droop = math.degrees(math.asin(-(b.tail_local - b.head_local).normalized().z))
                turns[side + "Arm"] = ((Y, sign * (78 - droop)),)
        pose(arm, turns, drop)
        shots(os.path.join(SHEETS, "%s-%s.png" % (name, label)), objects, [d for _, d in VIEWS], span, (0, 0, height), (400, 600))
    for c in chains:
        J = np.array(c["joints"])
        out = Vector((J[:, 0].mean(), J[:, 1].mean(), 0.0))
        out = out.normalized() if out.length > 0.03 else Vector((0, 1, 0))
        axis = Vector((0, 0, -1)).cross(out)
        turns = {b: ((tuple(axis), 30 if k == 0 else 8),) for k, b in enumerate(c["bones"])}
        pose(arm, turns)
        see = Matrix.Rotation(math.radians(65), 3, "Z") @ out + Vector((0, 0, 0.25))
        centre = Vector(J.mean(0)) + out * c["length"] * 0.2
        shots(os.path.join(SHEETS, "%s-chain-%s.png" % (name, c["group"])), objects, [tuple(see)], max(0.6, c["length"] * 1.9), tuple(centre), (520, 760))
    pose(arm, {})


# ------------------------------------------------------------------ characters
# Where the Sovereign's halo floats: its centre from the point over the Head
# bone's joint at the height of the top of her hair. Measured again whenever she
# is built; the base body's halo_socket takes the same spot over its own head.
HALO_RISE = Vector((-0.007, -0.071, 0.004))


def over_head(arm, mesh):
    head = arm.data.bones["Head"].head_local
    top = max((arm.matrix_world.inverted() @ mesh.matrix_world @ v.co).z for v in mesh.data.vertices)
    return Vector((head.x, head.y, top))


def character(source, out, halo=False):
    global HALO_RISE
    arm, mesh = load(source)
    arm.name, mesh.name = "Rig", "Body"
    mesh.data.name = "Body"
    for b in arm.data.bones:
        b.name = b.name.replace("mixamorig:", "")
    bones = arm.data.bones
    # The exports stand one unit tall facing +X. The game's Rin faces -Y in Blender
    # (glTF +Z) and measures 1.665 m to the end of her head bone.
    scale = CROWN / bones["HeadTop_End"].head_local.z
    hips = bones["Hips"].head_local
    turn = Matrix.Rotation(-math.pi / 2, 4, "Z")
    place = Matrix.Scale(scale, 4) @ turn @ Matrix.Translation((-hips.x, -hips.y, 0))
    arm.data.transform(place)
    mesh.data.transform(place)
    mesh.data.update()
    low = min(v.co.z for v in mesh.data.vertices)
    lift = Matrix.Translation((0, 0, -low))
    arm.data.transform(lift)
    mesh.data.transform(lift)
    objects = [arm, mesh]
    if halo:
        crown = bones["HeadTop_End"].head_local.z
        ring = [i for part in islands(mesh.data) if min(mesh.data.vertices[i].co.z for i in part) > crown - 0.03 for i in part]
        print("HALO", len(ring), "vertices above", round(crown - 0.03, 3))
        if ring:
            h = split(mesh, ring, "Halo")
            for m in list(h.modifiers):
                h.modifiers.remove(m)
            h.vertex_groups.clear()
            world = h.matrix_world.copy()
            h.parent = arm
            h.parent_type = "BONE"
            h.parent_bone = "Head"
            h.matrix_world = world
            # Its origin goes to its own centre, so it can turn and bob about it.
            centre = sum((v.co for v in h.data.vertices), Vector()) / len(h.data.vertices)
            h.data.transform(Matrix.Translation(-centre))
            h.matrix_world = world @ Matrix.Translation(centre)
            objects.append(h)
            HALO_RISE = arm.matrix_world.inverted() @ world @ centre - over_head(arm, mesh)
            print("HALO centre %.3f %.3f %.3f from the top of the hair over the head joint" % tuple(HALO_RISE))
    chains = dress(arm, mesh, out)
    grow(arm, chains, sockets(arm, over_head(arm, mesh) + HALO_RISE))
    bones = arm.data.bones  # edit mode replaced them
    co = [v.co for v in mesh.data.vertices]
    print(
        "CHARACTER %s scale %.3f  height %.3f  hips %.3f  ankle L %.3f R %.3f  verts %d faces %d"
        % (out, scale, max(c.z for c in co), bones["Hips"].head_local.z, bones["LeftFoot"].head_local.z,
           bones["RightFoot"].head_local.z, len(co), len(mesh.data.polygons))
    )
    print("RIG %s: %d bones, %d of them in %d chains" % (out, len(bones), sum(len(c["bones"]) for c in chains), len(chains)))
    export(objects, os.path.join(OUT, out + ".glb"))
    if "--sheet" in sys.argv:
        sheet(out, [o for o in objects if o.type == "MESH"],
              [("front", (0, -1, 0)), ("side", (1, 0, 0)), ("back", (0, 1, 0))], 2.05, (0, 0, 0.95))
    if "--check" in sys.argv:
        stress(out, arm, [o for o in objects if o.type == "MESH"], chains)
    return [{k: c[k] for k in ("group", "anchor", "bones", "kind", "radius", "length")} for c in chains]


# --------------------------------------------------------------------- weapons
def axes(points):
    """Centroid and principal axes (longest first) of a point cloud."""
    n = len(points)
    c = sum(points, Vector()) / n
    m = [[0.0] * 3 for _ in range(3)]
    for p in points:
        d = p - c
        for i in range(3):
            for j in range(3):
                m[i][j] += d[i] * d[j] / n
    # Power iteration with deflation: plenty for three well separated axes.
    out = []
    M = Matrix(m)
    for _ in range(2):
        v = Vector((0.37, 0.61, 0.7))
        for _ in range(200):
            v = (M @ v).normalized()
        lam = v.dot(M @ v)
        out.append(v)
        M = M - Matrix([[lam * v[i] * v[j] for j in range(3)] for i in range(3)])
    out.append(out[0].cross(out[1]).normalized())
    return c, out


def frame(origin, along, edge):
    """Matrix taking the weapon to its socket frame: `along` -> +Z here (glTF +Y),
    `edge` -> +X, `origin` -> the origin."""
    z = along.normalized()
    x = (edge - z * edge.dot(z)).normalized()
    y = z.cross(x)
    R = Matrix((x, y, z)).to_4x4()
    return R @ Matrix.Translation(-origin)


def katana():
    _, mesh = load("rin_katana.glb")
    me = mesh.data
    parts = islands(me)
    P = lambda part: [me.vertices[i].co.copy() for i in part]
    # The export lays a drawn sword beside its scabbard, each in several pieces.
    # Pieces that touch are one group; the two longest groups are the blade and
    # the scabbard, and every other group joins the one whose line it lies on.
    owner = {i: k for k, part in enumerate(parts) for i in part}
    group = list(range(len(parts)))

    def find(a):
        while group[a] != a:
            a = group[a]
        return a

    tree = kdtree.KDTree(len(me.vertices))
    for v in me.vertices:
        tree.insert(v.co, v.index)
    tree.balance()
    for v in me.vertices:
        for _, j, _ in tree.find_range(v.co, 0.012):
            a_, b_ = find(owner[v.index]), find(owner[j])
            if a_ != b_:
                group[b_] = a_
    whole = {}
    for k, part in enumerate(parts):
        whole.setdefault(find(k), []).extend(part)

    def line(part):
        c, a = axes(P(part))
        t = [(q - c).dot(a[0]) for q in P(part)]
        return c, a[0], max(t) - min(t)

    whole = sorted(whole.values(), key=lambda w: line(w)[2], reverse=True)
    assert len(whole) >= 3, "expected a blade, a hilt and a scabbard"
    bases = [list(whole[0]), list(whole[1])]
    lines = [line(w) for w in bases]
    joined = [0, 0]
    for extra in whole[2:]:
        c = sum(P(extra), Vector()) / len(extra)
        d = [((c - lc) - la * (c - lc).dot(la)).length for lc, la, _ in lines]
        k = 0 if d[0] < d[1] else 1
        bases[k].extend(extra)
        joined[k] += len(extra)
    # The hilt is the big piece that is not a long one: the sword is the base it joined.
    k = 0 if joined[0] > joined[1] else 1
    sword, sheath = bases[k], bases[1 - k]
    print("KATANA groups", [(len(w), round(line(w)[2], 3)) for w in whole], "sword", len(sword), "scabbard", len(sheath))
    sheath_ob = split(mesh, sheath, "Scabbard")
    mesh.name = "Katana"
    me = mesh.data
    me.name = "Katana"
    pts = [v.co.copy() for v in me.vertices]
    sc, sa = axes(pts)
    t0 = lambda q: (q - sc).dot(sa[0])
    lo, hi = min(t0(q) for q in pts), max(t0(q) for q in pts)
    # Profile: how far the sword reaches from its axis, slice by slice. The guard
    # is the widest slice; the hilt is the shorter side of it.
    n = 80
    reach = [0.0] * n
    for q in pts:
        i = min(n - 1, int((t0(q) - lo) / (hi - lo) * n))
        reach[i] = max(reach[i], ((q - sc) - sa[0] * t0(q)).length)
    i = max(range(n), key=lambda j: reach[j])
    g = lo + (hi - lo) * (i + 0.5) / n
    flip = hi - g < g - lo
    along = -sa[0] if flip else sa[0]
    t = lambda q: (q - sc).dot(along)
    guard = -g if flip else g
    tip = max(t(q) for q in pts)
    pommel = min(t(q) for q in pts)
    blade = [q for q in pts if t(q) > guard + (tip - guard) * 0.12]
    hilt = [q for q in pts if t(q) < guard - (guard - pommel) * 0.15]
    scale = BLADE / (tip - guard)
    # A katana's edge is on the outside of its curve: the middle of the blade
    # stands off the guard-to-tip chord toward the edge.
    _, ba = axes(blade)
    wide = ba[1]
    mid = [p for p in blade if abs(t(p) - (guard + tip) / 2) < (tip - guard) * 0.1]
    ends = [p for p in blade if t(p) > tip - (tip - guard) * 0.06 or t(p) < guard + (tip - guard) * 0.06]
    bow = (sum(mid, Vector()) / len(mid) - sum(ends, Vector()) / len(ends)).dot(wide)
    edge = wide if bow > 0 else -wide
    origin = sc + along * (guard - GUARD / scale)
    # Put the axis through the middle of the hilt rather than the whole sword's centroid.
    hc = sum(hilt, Vector()) / len(hilt)
    origin += (hc - sc) - along * (hc - sc).dot(along)
    M = Matrix.Scale(scale, 4) @ frame(origin, along, edge)
    me.transform(M)
    me.update()
    print("KATANA scale %.3f  hilt %.3f  blade %.3f  bow %.4f" % (scale, (guard - pommel) * scale, (tip - guard) * scale, bow * scale))
    # Scabbard: along = mouth -> closed end, origin at the mouth, same scale.
    sm = sheath_ob.data
    pts = [v.co.copy() for v in sm.vertices]
    c, a = axes(pts)
    s = lambda p: (p - c).dot(a[0])
    lo, hi = min(s(p) for p in pts), max(s(p) for p in pts)
    # The mouth is the thicker end (collar and wrap); the body tapers to the tip.
    girth = lambda a0, a1: max(((p - c) - a[0] * s(p)).length for p in pts if a0 <= s(p) <= a1)
    span = hi - lo
    mouth_hi = girth(hi - span * 0.25, hi) > girth(lo, lo + span * 0.25)
    down = -a[0] if mouth_hi else a[0]
    mouth = c + a[0] * (hi if mouth_hi else lo)
    sm.transform(Matrix.Scale(scale, 4) @ frame(mouth, down, a[1]))
    sm.update()
    print("SCABBARD length %.3f" % (span * scale))
    export([mesh, sheath_ob], os.path.join(OUT, "katana.glb"))
    if "--sheet" in sys.argv:
        sheet("katana", [mesh], [("flat", (0, -1, 0)), ("edge", (1, 0, 0))], 1.7, (0, 0, 0.45), (300, 760))
        sheet("scabbard", [sheath_ob], [("flat", (0, -1, 0)), ("edge", (1, 0, 0))], 1.7, (0, 0, 0.6), (300, 760))


def greatsword():
    _, mesh = load("rin_greatsword.glb")
    me = mesh.data
    mesh.name = me.name = "Greatsword"
    co = [v.co.copy() for v in me.vertices]
    # The export stands on its point: z = 0 is the tip, the pommel is at the top,
    # the blade is broad along y. The grip is the bare run of handle between the
    # winged guard and the pommel: on the centre line, the thinnest slices of the top third.
    top = max(c.z for c in co)
    best = None
    for k in range(60):
        z0 = top * (0.66 + 0.29 * k / 60)
        ring = [c for c in co if z0 <= c.z < z0 + top * 0.29 / 60 and abs(c.y) < 0.045 * top]
        if len(ring) < 6:
            continue
        r = max(math.hypot(c.x, c.y) for c in ring)
        if best is None or r < best[0] - 1e-4:
            best = (r, z0)
    # Centre of the run of slices no thicker than 1.35x the thinnest.
    run = []
    for k in range(60):
        z0 = top * (0.66 + 0.29 * k / 60)
        ring = [c for c in co if z0 <= c.z < z0 + top * 0.29 / 60 and abs(c.y) < 0.045 * top]
        if len(ring) >= 6 and max(math.hypot(c.x, c.y) for c in ring) < best[0] * 1.35:
            run.append(z0)
    # Keep the run that holds the thinnest slice.
    run = sorted(run)
    near = [z for z in run if abs(z - best[1]) < top * 0.07]
    grip = (min(near) + max(near)) / 2 + top * 0.145 / 60
    # Guard: the lowest slice of the lower two thirds that is wider than the blade.
    blade_w = max(abs(c.y) for c in co if c.z < top * 0.35)
    guard = min(c.z for c in co if abs(c.y) > blade_w * 1.25)
    length = 1.72  # grip centre to point, metres: a head taller than she is with the grip
    scale = length / grip
    M = Matrix.Scale(scale, 4) @ frame(Vector((0, 0, grip)), Vector((0, 0, -1)), Vector((0, 1, 0)))
    me.transform(M)
    me.update()
    print("GREATSWORD scale %.3f  grip at %.3f of %.3f  guard %.3f from grip  blade %.3f  width %.3f"
          % (scale, grip, top, (grip - guard) * scale, guard * scale, blade_w * 2 * scale))
    export([mesh], os.path.join(OUT, "greatsword.glb"))
    if "--sheet" in sys.argv:
        sheet("greatsword", [mesh], [("flat", (0, -1, 0)), ("edge", (1, 0, 0))], 2.4, (0, 0, 0.8), (420, 900))


if __name__ == "__main__":
    only = option("--only")
    listed = os.path.join(OUT, "chains.json")
    chains = json.load(open(listed)) if only and os.path.exists(listed) else {}
    # The Sovereign first: her halo says where the base body's halo_socket goes.
    for source, name in (("rin_sovereign_rigged.glb", "sovereign"), ("rin_base_rigged.glb", "base")):
        if only in (None, name):
            chains[name] = character(source, name, halo=name == "sovereign")
    if only in (None, "base", "sovereign"):
        os.makedirs(OUT, exist_ok=True)
        with open(listed, "w") as f:
            json.dump({k: chains[k] for k in sorted(chains)}, f, indent=2)
        print("WROTE", os.path.relpath(listed, PROJECT))
    if only in (None, "katana"):
        katana()
    if only in (None, "greatsword"):
        greatsword()
