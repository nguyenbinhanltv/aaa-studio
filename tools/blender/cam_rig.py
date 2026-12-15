"""Camera and boss tracks for the cutscene director (src/cutscene.ts, src/boss.ts).

Run:  blender -b --python tools/blender/cam_rig.py

Everything is written to public/assets/cinematics.glb as NLA tracks on three
Empties. Tracks are authored in character space (x = right, y = forward, z = up,
metres; the character stands at the origin facing +y, exactly like Rin in
rin_clips.py), so the game can replay them from wherever the fight happens to be.

`cam_rig`: one track per camera move, in the space of the cutscene's anchor.
  * the Empty looks along its local +Y with +Z up (so the exported node looks down
    -Z with +Y up, like a three.js camera);
  * scale.x carries the vertical field of view, in units of FOV_UNIT degrees.

`boss_rig` and `boss_hands`: the Tacet Construct's half of each paired sequence.
The construct is one unskinned mesh, so its performance is a control rig:
  * boss_rig: offset from its hover pose, in its own character space (+y is toward
    Rin), its pitch/yaw/roll and a uniform scale;
  * boss_hands: location = (left gauntlet lift, right gauntlet lift, spread) for the
    gauntlet deformation in its shader; scale.x - 1 = how hard its core and cracks
    burn (0 = normal).
"""

import bpy, os, math
from mathutils import Vector, Matrix, Euler, Quaternion

FPS = 60
FOV_UNIT = 50.0
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "..", "..", "public", "assets", "cinematics.glb"))

# name -> (seconds, [(time, eye, look, fov degrees), ...])
CAMERA = {
    # Boss intro opener: a dolly a hand above the engraved paving, sweeping in from
    # Rin's right until the sleeping construct sits under the torii at the far end.
    "Intro_Dolly": (
        1.5,
        [
            (0.00, (5.6, -1.9, 0.4), (-3.2, 13.0, 2.3), 48),
            (0.75, (3.2, -0.1, 0.38), (-4.6, 16.0, 2.6), 43),
            (1.50, (1.25, 1.35, 0.5), (-5.4, 18.0, 3.0), 38),
        ],
    ),
}

# Boss keys: (time, ease, pos (x, y, z), rot (pitch, yaw, roll), scale, hands (L, R, spread), power)
# pitch > 0 nods toward Rin. Eases: "smooth", "out", "in", "snap" (arrive at once).
Z3 = (0.0, 0.0, 0.0)
BOSS = {
    # Intro: slumped and dark; it stirs, the gauntlets snap into alignment, it rears
    # up with the roar and settles into its hover.
    "Boss_Awaken": [
        (0.00, "smooth", (0, 0, -0.3), (0.62, 0, 0.05), 1.0, (-0.22, -0.2, 0.15), -0.6),
        (0.45, "smooth", (0, 0, -0.24), (0.5, 0, 0.02), 1.0, (-0.19, -0.2, 0.17), -0.2),
        (0.70, "in", (0, 0, -0.2), (0.34, 0, 0.0), 1.0, (-0.2, -0.22, 0.2), 0.4),
        (0.78, "snap", (0, 0, -0.12), (0.2, 0, 0.0), 1.0, (0.12, 0.12, -0.04), 1.2),
        (0.95, "smooth", (0, 0, -0.1), (0.22, 0, 0.0), 1.0, (0.1, 0.1, -0.03), 0.8),
        (1.18, "out", (0, 0.1, 0.34), (-0.24, 0, 0.0), 1.07, (0.24, 0.24, 0.14), 2.4),
        (1.45, "smooth", (0, 0.08, 0.3), (-0.2, 0, 0.0), 1.06, (0.2, 0.22, 0.12), 2.0),
        (2.1, "smooth", (0, 0, 0.04), (0.0, 0, 0.0), 1.0, (0.03, 0.03, 0.02), 0.5),
        (2.6, "smooth", Z3, Z3, 1.0, Z3, 0.0),
    ],
    # Phase 2: it coils, surges a man's height into the air, hangs there shaking and
    # throws the shockwave down and out, then sinks back to its hover.
    "Boss_Enrage": [
        (0.00, "smooth", Z3, Z3, 1.0, Z3, 0.0),
        (0.45, "smooth", (0, 0, -0.26), (0.36, 0, 0.0), 0.94, (-0.1, -0.1, -0.06), 0.6),
        (0.92, "out", (0, 0, 1.7), (-0.32, 0, 0.0), 1.12, (0.45, 0.45, 0.3), 1.4),
        (1.02, "smooth", (0, 0, 1.78), (-0.36, 0, 0.04), 1.13, (0.5, 0.46, 0.33), 2.0),
        (1.12, "smooth", (0, 0, 1.8), (-0.38, 0, -0.04), 1.14, (0.47, 0.5, 0.35), 2.6),
        (1.2, "snap", (0, 0.2, 1.42), (0.3, 0, 0.0), 1.22, (-0.26, -0.26, 0.44), 3.4),
        (1.7, "out", (0, 0.1, 1.2), (0.06, 0, 0.0), 1.1, (0.0, 0.0, 0.22), 2.0),
        (3.0, "smooth", (0, 0, 0.45), (0.0, 0, 0.0), 1.04, (0.05, 0.05, 0.08), 1.0),
        (4.0, "smooth", Z3, Z3, 1.0, Z3, 0.0),
    ],
    # Clash finisher: one gauntlet locked against her blade, shoved off, struck from
    # above and thrown three metres back into a slump (which matches its broken pose).
    "Boss_Clash": [
        (0.00, "smooth", (0, 0.26, -0.05), (0.3, 0.14, 0.0), 1.0, (0.36, -0.05, -0.08), 0.9),
        (0.12, "smooth", (0.01, 0.3, -0.06), (0.32, 0.15, 0.02), 1.0, (0.37, -0.06, -0.08), 1.1),
        (0.24, "smooth", (-0.01, 0.27, -0.05), (0.3, 0.13, -0.02), 1.0, (0.35, -0.05, -0.09), 0.9),
        (0.4, "smooth", (0, 0.33, -0.06), (0.33, 0.15, 0.0), 1.0, (0.38, -0.06, -0.08), 1.2),
        (0.5, "snap", (0, -0.24, 0.0), (-0.36, 0.0, 0.05), 1.0, (0.3, 0.3, 0.36), 0.3),
        (0.9, "out", (0, -0.34, 0.02), (-0.2, 0.0, 0.0), 1.0, (0.12, 0.1, 0.22), 0.2),
        (0.98, "smooth", (0, -0.36, 0.02), (-0.2, 0.0, 0.0), 1.0, (0.12, 0.1, 0.22), 0.2),
        (1.02, "snap", (0, -0.7, -0.16), (-0.78, 0.0, 0.26), 1.0, (-0.3, -0.3, 0.46), 3.4),
        (1.5, "out", (0, -2.7, 0.12), (-1.0, 0.1, 0.5), 1.0, (-0.2, -0.34, 0.4), 1.2),
        (1.9, "smooth", (0, -2.95, -0.22), (0.4, 0.0, 0.12), 1.0, (-0.24, -0.24, 0.22), 0.3),
        (2.2, "smooth", (0, -3.0, -0.26), (0.68, 0.0, 0.0), 1.0, (0.0, 0.0, 0.0), 0.0),
    ],
    # Victory: struck, it reels, then drifts upward coming apart.
    "Boss_Fall": [
        (0.00, "smooth", (0, -0.2, 0.0), (-0.4, 0, 0.0), 1.0, (-0.1, -0.1, 0.25), 2.6),
        (0.55, "out", (0, -0.7, -0.05), (-0.72, 0.1, 0.2), 1.0, (0.2, -0.3, 0.4), 1.6),
        (1.15, "smooth", (0, -0.8, 0.5), (-0.26, 0.16, 0.08), 1.02, (-0.3, -0.3, 0.3), 2.4),
        (2.0, "smooth", (0, -0.8, 1.3), (0.1, 0.3, -0.05), 1.08, (-0.45, -0.45, 0.5), 3.2),
        (2.6, "smooth", (0, -0.8, 1.7), (0.16, 0.42, -0.08), 1.15, (-0.5, -0.5, 0.6), 3.4),
    ],
}


def catmull(p0, p1, p2, p3, u):
    return 0.5 * (
        2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u**3
    )


def sample(keys, t):
    """Eye, look and FOV at time t: Catmull-Rom through the keys, eased at both ends."""
    dur = keys[-1][0]
    s = min(1.0, max(0.0, t / dur))
    s = s * s * (3 - 2 * s) * 0.6 + s * 0.4  # soft start and landing, steady middle
    t = s * dur
    i = max(0, min(len(keys) - 2, max(j for j in range(len(keys)) if keys[j][0] <= t)))
    k = [keys[max(0, i - 1)], keys[i], keys[i + 1], keys[min(len(keys) - 1, i + 2)]]
    u = (t - k[1][0]) / (k[2][0] - k[1][0])
    eye = catmull(*(Vector(x[1]) for x in k), u)
    look = catmull(*(Vector(x[2]) for x in k), u)
    return eye, look, k[1][3] + (k[2][3] - k[1][3]) * u


EASES = {
    "smooth": lambda u: u * u * (3 - 2 * u),
    "out": lambda u: 1 - (1 - u) ** 3,
    "in": lambda u: u**3,
    "snap": lambda u: 1 - (1 - u) ** 5,
}


def boss_at(keys, t):
    """Every boss channel at time t as one flat list of 11 numbers."""
    flat = lambda k: [*k[2], *k[3], k[4], *k[5], k[6]]
    if t <= keys[0][0]:
        return flat(keys[0])
    for a, b in zip(keys, keys[1:]):
        if t <= b[0]:
            u = EASES[b[1]]((t - a[0]) / (b[0] - a[0]))
            return [x + (y - x) * u for x, y in zip(flat(a), flat(b))]
    return flat(keys[-1])


def to_blender(v):
    """Character space -> Blender world (the character faces -Y there)."""
    return Vector((-v.x, -v.y, v.z))


def empty(scene, name):
    o = bpy.data.objects.new(name, None)
    scene.collection.objects.link(o)
    o.rotation_mode = "QUATERNION"
    o.animation_data_create()
    return o


def bake(objects, name, frames, pose):
    """Key every object on every frame; pose(frame) poses them all."""
    actions = []
    for o in objects:
        act = bpy.data.actions.new(name + "." + o.name)
        act.use_fake_user = True
        o.animation_data.action = act
        actions.append(act)
    for f in range(frames + 1):
        pose(f)
        for o in objects:
            for path in ("location", "rotation_quaternion", "scale"):
                o.keyframe_insert(path, frame=f)
    for o, act in zip(objects, actions):
        tr = o.animation_data.nla_tracks.new()
        tr.name = name
        tr.strips.new(name, 0, act)
        o.animation_data.action = None
    print("TRACK %-14s %3d frames" % (name, frames))


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = FPS
    cam, rig, hands = (empty(scene, n) for n in ("cam_rig", "boss_rig", "boss_hands"))
    longest = 0
    last = {}

    def steady(o, q):
        # Keep quaternion signs continuous so sampled tracks never flip.
        if o.name in last and last[o.name].dot(q) < 0:
            q.negate()
        last[o.name] = q.copy()
        return q

    for name, (dur, keys) in CAMERA.items():
        frames = round(dur * FPS)
        longest = max(longest, frames)
        last.clear()

        def pose(f, keys=keys):
            eye, look, fov = sample(keys, f / FPS)
            eye, look = to_blender(eye), to_blender(look)
            y = (look - eye).normalized()
            x = y.cross(Vector((0, 0, 1))).normalized()
            z = x.cross(y)
            cam.location = eye
            cam.rotation_quaternion = steady(cam, Matrix((x, y, z)).transposed().to_quaternion())
            cam.scale = (fov / FOV_UNIT, 1, 1)

        bake([cam], name, frames, pose)

    for name, keys in BOSS.items():
        frames = round(keys[-1][0] * FPS)
        longest = max(longest, frames)
        last.clear()

        def pose(f, keys=keys):
            x, y, z, pitch, yaw, roll, s, hl, hr, spread, power = boss_at(keys, f / FPS)
            rig.location = to_blender(Vector((x, y, z)))
            # The game's frame for the construct: +X its left, +Y up, +Z toward Rin.
            q = Euler((pitch, yaw, roll), "YXZ").to_quaternion()
            # glTF (X, Y, Z) is Blender (X, -Z, Y), for vectors and quaternion axes alike.
            rig.rotation_quaternion = steady(rig, Quaternion((q.w, q.x, -q.z, q.y)))
            rig.scale = (s, s, s)
            hands.location = (hl, hr, spread)
            hands.scale = (power + 1, 1, 1)

        bake([rig, hands], name, frames, pose)

    scene.frame_start, scene.frame_end = 0, longest
    bpy.ops.object.select_all(action="DESELECT")
    for o in (cam, rig, hands):
        o.select_set(True)
    bpy.context.view_layer.objects.active = cam
    bpy.ops.export_scene.gltf(
        filepath=OUT,
        use_selection=True,
        export_format="GLB",
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_force_sampling=True,
        export_frame_step=1,
        export_optimize_animation_size=False,
        export_yup=True,
    )
    print("WROTE", OUT)


if __name__ == "__main__":
    main()
