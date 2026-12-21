"""Gaze (視線) for the expression request: the pupils turn with the eye bones.

The user's decision of 2026-12-05 (docs/development/v2-rebuild/requirements.md 3.5):
- the agent picks the left and right pupils (iris, pupil and highlight parts) in the
  expression studio (expression-studio.py set_gaze / capture_gaze);
- when the expressions go on the body (integrate-expressions.py, after its preservation
  checks), the eye bones move behind the pupils, the pupils are painted to the eye bones
  and the VRM lookAt becomes the bone type;
- about 12 degrees outward, 8 inward (toward the nose), 8 up and 8 down; the lids stay.

Nothing else changes: the eye bones follow the head exactly as before until the eyes turn,
and any other vertex that carried an eye-bone weight gets that weight on the head instead,
so the body moves as before. The 26 expressions are not touched.
"""
import math

import bpy
from mathutils import Matrix, Vector

VERSION = 1
# Degrees. outer/inner/up/down: how far the eyes turn at most; input: how far the target
# must be off the face front for the eyes to turn all the way.
RANGE = dict(outer=12.0, inner=8.0, up=8.0, down=8.0, input=30.0)
# How far behind the pupil the eye turns, as a share of the pupil's width (agent may change).
DEPTH = 1.0
FRONT = Vector((0, -1, 0))  # the character faces -Y in the kit's Blender files
UP = Vector((0, 0, 1))


def basis_world(obj):
    keys = obj.data.shape_keys
    data = keys.key_blocks[0].data if keys else obj.data.vertices
    return [obj.matrix_world @ v.co for v in data]


def plan(obj, ids, midline_x=None, depth=None, range_=None):
    """The gaze of one face mesh: ids are the pupil vertices of both eyes.

    The eyes are told apart by world X (the character's left is +X), so the agent cannot
    swap them. Returns the spec saved as exports/gaze.json.
    """
    ids = sorted(set(int(i) for i in ids))
    if not ids:
        raise ValueError('瞳の部品を選んでください。')
    if any(i < 0 or i >= len(obj.data.vertices) for i in ids):
        raise ValueError('瞳の頂点の番号がメッシュにありません。')
    xyz = basis_world(obj)
    if midline_x is None:
        # The middle of the whole face mesh, so one eye alone is not split in two.
        xs = [p.x for p in xyz]
        midline_x = (min(xs)+max(xs))/2
    sides = {'left': [i for i in ids if xyz[i].x > midline_x], 'right': [i for i in ids if xyz[i].x <= midline_x]}
    if not sides['left'] or not sides['right']:
        raise ValueError('左右両方の瞳を選んでください。')
    factor = DEPTH if depth is None else float(depth)
    if not 0.05 <= factor <= 5:
        raise ValueError('depth は瞳の幅に対する割合（0.05〜5）で指定してください。')
    eyes = {}
    for side, part in sides.items():
        points = [xyz[i] for i in part]
        # The middle of the pupil's outline: highlights differ between the eyes, an average would not.
        center = Vector([(min(p[k] for p in points)+max(p[k] for p in points))/2 for k in range(3)])
        width = max(p.x for p in points)-min(p.x for p in points)
        height = max(p.z for p in points)-min(p.z for p in points)
        if width <= 1e-5 or height <= 1e-5:
            raise ValueError('瞳の部品が平らすぎます。虹彩の部品を選んでください。')
        eyes[side] = dict(vertices=part, center=list(center), width=width, height=height,
                          pivot=list(center-FRONT*(width*factor)))
    ranges = dict(RANGE, **(range_ or {}))
    return dict(version=VERSION, object=obj.name, vertexCount=len(obj.data.vertices), midlineX=midline_x,
                depth=factor, range=ranges, left=eyes['left'], right=eyes['right'])


def turn(side, yaw, pitch, ranges):
    """Degrees the eye of `side` turns for a look of yaw (+ = the character's left) and
    pitch (+ = up), each from -1 to 1 of the full range (like three-vrm's bone applier)."""
    outer, inner = ranges['outer'], ranges['inner']
    if side == 'left':
        y = outer*yaw if yaw > 0 else inner*yaw
    else:
        y = inner*yaw if yaw > 0 else outer*yaw
    p = ranges['up']*pitch if pitch > 0 else ranges['down']*pitch
    return y, p


def rotation(yaw_deg, pitch_deg):
    """World rotation of an eye turned yaw (about up, + toward +X) and pitch (+ = up)."""
    return Matrix.Rotation(math.radians(yaw_deg), 3, UP) @ Matrix.Rotation(-math.radians(pitch_deg), 3, Vector((1, 0, 0)))


def turned_points(obj, spec, yaw, pitch):
    """{vertex: world position} of the pupils for a look (preview only)."""
    xyz = basis_world(obj)
    result = {}
    for side in ('left', 'right'):
        eye = spec[side]
        pivot = Vector(eye['pivot'])
        r = rotation(*turn(side, yaw, pitch, spec['range']))
        for i in eye['vertices']:
            result[i] = pivot + r @ (xyz[i]-pivot)
    return result


def _human(rig):
    return rig.data.vrm_addon_extension.vrm1.humanoid.human_bones


def apply(rig, spec):
    """Put the gaze on the full avatar (integration, after the preservation checks)."""
    obj = bpy.data.objects.get(spec['object'])
    if obj is None or obj.type != 'MESH':
        raise ValueError('視線の瞳のメッシュがありません: '+str(spec['object']))
    if len(obj.data.vertices) != spec['vertexCount']:
        raise ValueError('瞳を選んだ後に顔のメッシュが変わりました。視線を選び直してください。')
    human = _human(rig)
    head = human.head.node.bone_name
    if not head or head not in rig.data.bones:
        raise ValueError('頭の骨がありません。')
    names = {'left': human.left_eye.node.bone_name, 'right': human.right_eye.node.bone_name}
    to_rig = rig.matrix_world.inverted()
    # Edit the rest positions: the eyes sit behind the pupils, pointing to the front as before.
    view = bpy.context.view_layer
    for o in view.objects:
        o.select_set(False)
    hidden = rig.hide_get()
    rig.hide_set(False)
    rig.select_set(True)
    view.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    try:
        bones = rig.data.edit_bones
        created = []
        for side, suffix in (('left', 'L'), ('right', 'R')):
            name = names[side]
            bone = bones.get(name) if name else None
            if bone is None:
                name = 'eye.'+suffix
                bone = bones.get(name) or bones.new(name)
                bone.parent = bones[head]
                bone.tail = bone.head+to_rig.to_3x3()@FRONT*0.03
                created.append((side, name))
            offset = bone.tail-bone.head
            if offset.length < 1e-6:
                offset = to_rig.to_3x3()@FRONT*0.03
            roll = bone.roll
            bone.use_connect = False
            bone.head = to_rig@Vector(spec[side]['pivot'])
            bone.tail = bone.head+offset
            bone.roll = roll
            bone.use_deform = True
            names[side] = name
    finally:
        bpy.ops.object.mode_set(mode='OBJECT')
        rig.hide_set(hidden)
    for side, name in created:
        getattr(human, side+'_eye').node.bone_name = name
    # Weights: the pupils follow their eye; any other eye weight goes to the head, so
    # nothing else moves when the eyes turn (at rest the eyes follow the head exactly).
    bone_names = {b.name for b in rig.data.bones}
    eye_groups = set(names.values())
    pupils = {i: names[side] for side in ('left', 'right') for i in spec[side]['vertices']}
    moved = 0
    for mesh in bpy.context.scene.objects:
        if mesh.type != 'MESH' or not (mesh.parent == rig or any(m.type == 'ARMATURE' and m.object == rig for m in mesh.modifiers)):
            continue
        if mesh == obj:
            for name in eye_groups:
                if name not in mesh.vertex_groups:
                    mesh.vertex_groups.new(name=name)
        groups = {g.index: g.name for g in mesh.vertex_groups}
        head_group = None
        for v in mesh.data.vertices:
            if mesh == obj and v.index in pupils:
                for index in [g.group for g in v.groups if groups.get(g.group) in bone_names]:
                    mesh.vertex_groups[index].remove([v.index])
                mesh.vertex_groups[pupils[v.index]].add([v.index], 1.0, 'REPLACE')
                continue
            extra = sum(g.weight for g in v.groups if groups.get(g.group) in eye_groups)
            if extra <= 0:
                continue
            for index in [g.group for g in v.groups if groups.get(g.group) in eye_groups]:
                mesh.vertex_groups[index].remove([v.index])
            head_group = head_group or mesh.vertex_groups.get(head) or mesh.vertex_groups.new(name=head)
            head_group.add([v.index], extra, 'ADD')
            moved += 1
    # The VRM lookAt: bone type, from between the eyes. Viewers (three-vrm, the app) place the
    # offset in the head node's own frame, and the exported head node keeps the head bone's
    # rest rotation, so the offset is the bone-local vector (glTF and Blender bone frames match).
    look = rig.data.vrm_addon_extension.vrm1.look_at
    look.type = 'bone'
    r = spec['range']
    for prop, key in (('range_map_horizontal_outer', 'outer'), ('range_map_horizontal_inner', 'inner'),
                      ('range_map_vertical_up', 'up'), ('range_map_vertical_down', 'down')):
        m = getattr(look, prop)
        m.input_max_value = r['input']
        m.output_scale = r[key]
    middle = (Vector(spec['left']['pivot'])+Vector(spec['right']['pivot']))/2
    frame = rig.matrix_world@rig.data.bones[head].matrix_local
    look.offset_from_head_bone = tuple(frame.to_quaternion().inverted()@(middle-frame.translation))
    return dict(eyes=names, created=[n for _, n in created], pupils={s: len(spec[s]['vertices']) for s in ('left', 'right')},
                otherVerticesMovedToHead=moved, depth=spec['depth'], range=r)
