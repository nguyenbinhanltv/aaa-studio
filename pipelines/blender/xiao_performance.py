"""Bake Xiao's replacement performance tracks without rewriting the shipped rig.
blender --background --factory-startup --python-exit-code 1 --python pipelines/blender/xiao_performance.py
"""
from bisect import bisect_right
import json
import math
from pathlib import Path
import struct
from mathutils import Euler, Matrix, Quaternion, Vector

ROOT = Path(__file__).resolve().parents[2]
ASSET = ROOT / 'public/assets/qingxiao-frostblade/qingxiao-frostblade'
OUT = ROOT / 'projects/studio-demo/content/animation/xiao-performance.glb'
SWORD = 'Qingxiao_Sword'
# Shoulder-led poses in local degrees. Pitch, turn, bank, free arm,
# free elbow, sword arm and wrist. Each contact is an independent stroke.
STRIKES = {
    'Stringblade_1': [(7, 16, -6, -17, 11, 9, -11)],
    'Stringblade_2': [(4, -19, 8, 15, -9, -12, 10)],
    'Stringblade_3': [(9, 13, 9, -14, 12, 11, 9), (-6, -17, -8, 17, -10, -8, -13)],
    'Stringblade_4': [(14, 21, -9, -19, 17, 17, -16)],
    'Severing_Note_Judgement': [(12, -16, 5, 22, -16, -17, 13)],
    'Severing_Note_Ascendant': [(11, 12, -7, -11, 9, 8, 7), (-13, -16, 8, 20, -13, -12, -11)],
    'MidAir_1': [(6, -18, 11, 18, -7, -16, 9)],
    'MidAir_2': [(-7, 21, -12, -21, 13, 16, -14)],
    'MidAir_3': [(17, -13, 7, 14, 11, -21, 12)],
    'Plunge': [(16, 9, -4, -16, 14, 12, -11)],
    'Intro_Tonality_Shift': [(8, -15, -11, -13, -11, -9, 14)],
    'Ephemeral_1': [(5, 15, -9, -15, 14, 13, -21)],
    'Ephemeral_2': [(6, -17, 10, 19, -14, -11, 19)],
    'Ephemeral_3': [(-9, 21, 7, -16, 17, 12, -22)],
    'Ephemeral_4': [(12, -11, -3, 22, -18, -21, 15)],
    'Heavens_Reckoning': [(17, 15, -8, 24, -16, -23, 22)],
}
for name, sign, count in [('Dodge_Counter', 1, 4), ('Ephemeral_Dodge_Counter', -1, 4), ('Heavy_Stringblade', 1, 5)]:
    STRIKES[name] = [(5, s*10, -s*5, -s*10, 9, s*8, -s*15)
                     for s in [sign, -sign, sign, -sign, sign][:count]]
    STRIKES[name][-1] = (11, -sign*17, 6, 16, -12, -17, 16)

# Main accent in normalized time, followed by the pose.
GESTURES = {
    'Dodge_Ground': (.36, 15, -8, 2, -15, 11, 11, -7),
    'Dodge_Back': (.39, -12, 9, -5, 13, -17, -10, 7),
    'Dodge_Left': (.37, 8, 12, 15, -14, 12, 19, 10),
    'Dodge_Right': (.34, 7, -14, -16, 19, -10, -13, -8),
    'Sword_Dodge': (.42, 10, 19, -11, -19, 18, 21, -12),
    'Parry_Deflect': (.29, -8, -13, 6, 16, -17, -11, 8),
    'Hit_React': (.27, -14, 13, 8, -8, 11, 13, -7),
    'Air_Hit_React': (.31, -17, -11, -12, 19, 15, -20, 12),
    'Jump': (.45, -8, 8, -3, -14, 16, 17, 7),
    'Land_Soft': (.27, 12, -4, 3, 9, 12, -14, -9),
    'Sword_Flight_Takeoff': (.55, -10, 14, 9, -20, 17, 14, -15),
    'Sword_Flight_Land': (.65, 11, -6, 7, 12, -7, -11, 8),
    'Sword_Glide_Start': (.68, 13, -6, -6, -16, 11, 12, -11),
    'Sword_Glide_Stop': (.42, -9, 9, 7, 19, -8, -14, 8),
    'Run_Start': (.52, 8, -7, 3, 8, 9, -9, 6),
    'Run_Stop': (.45, -6, 6, 4, -9, 12, 7, 5),
    'Turn_Pivot_180': (.42, 6, 21, 9, -13, 9, 9, -7),
    'Outro_Depart': (.53, -5, -21, 7, 20, -11, -16, 13),
    'Victory_Sheathe': (.46, -7, 18, 5, -12, 12, 18, -24),
}
CYCLES = {
    'Idle_Graceful': (-2, 3, 2, -4, 3, 3, 5),
    'Idle_Drawn': (-3, -4, 2, 5, 4, -4, 6),
    'Walk': (2, 5, 3, -6, 4, 6, 3),
    'Run_Loop': (4, 8, 4, -10, 6, 10, -5),
    'Sprint_Loop': (7, 10, 5, -12, 8, 12, -6),
    'Fall_Loop': (-6, 4, -4, -12, 5, 9, -7),
    'Sword_Flight_Loop': (-4, 6, 5, -10, 8, 10, 7),
    'Sword_Glide_Loop': (10, -6, 7, -12, 7, 12, -8),
}
ZERO = (0,) * 7


def curve(name, duration, meta):
    if name in CYCLES:
        def cycle(t):
            a = math.tau*t/duration
            return [v * (.62+.38*math.cos(2*a) if i == 0 else math.sin(a-.32*i))
                    for i, v in enumerate(CYCLES[name])]
        return cycle
    keys = [(0, ZERO)]
    if name in STRIKES:
        attacks = STRIKES[name]
        assert len(attacks) == len(meta['hitboxWindow'])
        for i, (pose, hit) in enumerate(zip(attacks, meta['hitboxWindow'])):
            t = hit['start']*duration
            previous = keys[-1][0]
            keys.append((previous+.48*(t-previous), [v*(-.68 if not i else -.23) for v in pose]))
            keys.append((t, pose))
    else:
        accent, *pose = GESTURES[name]
        keys.append((accent*duration, pose))
    t, last = keys[-1]
    keys.append((t+.21*(duration-t), [v*.63 for v in last]))
    keys.append((t+.65*(duration-t), [v*-.19 for v in last]))
    keys.append((duration, ZERO))

    def sample(t):
        for (a, p), (b, q) in zip(keys, keys[1:]):
            if t <= b:
                u = max(0, (t-a)/(b-a))
                return [x+(y-x)*u*u*(3-2*u) for x, y in zip(p, q)]
        return ZERO
    return sample


def pose_at(sample, t):
    pitch, turn, bank, arm, elbow, cut, wrist = sample(t)
    lead = sample(t+.033)
    trail = sample(t-.024)
    return {
        'Spine': (.31*pitch, .32*turn, .27*bank),
        'Spine1': (.31*pitch, .32*turn, .32*bank),
        'Spine2': (.38*pitch, .36*turn, .41*bank),
        'Neck': (-.22*pitch, -.29*turn, -.17*bank),
        'Head': (-.36*lead[0], -.4*lead[1], -.31*bank),
        'LeftShoulder': (.18*arm, .2*turn, .17*arm),
        'LeftArm': (.61*arm, -.31*arm, .52*arm),
        'LeftForeArm': (.72*elbow, .35*arm, .22*arm),
        'LeftHand': (.4*trail[4], .41*trail[3], -.51*trail[4]),
        'RightShoulder': (.17*cut, .19*turn, -.21*cut),
        'RightArm': (.53*cut, .29*turn, -.48*cut),
        'RightForeArm': (.38*cut, -.47*cut, .24*wrist),
        'RightHand': (.39*trail[6], .36*wrist, .49*trail[6]),
    }

def bake():
    data = ASSET.with_suffix('.glb').read_bytes()
    length = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20+length])
    events = json.loads(ASSET.with_name(ASSET.name+'-events.json').read_bytes())['clips']
    nodes = {n['name']: n for n in doc['nodes'] if 'name' in n}
    result = dict(asset=dict(version='2.0'), nodes=[], animations=[], accessors=[], bufferViews=[],
                  scenes=[dict(nodes=[])], scene=0)
    binary = bytearray()
    ids = {}

    def read(idx):
        a = doc['accessors'][idx]
        view = doc['bufferViews'][a['bufferView']]
        assert a['componentType'] == 5126 and 'byteStride' not in view
        start = length + 28 + view.get('byteOffset', 0) + a.get('byteOffset', 0)
        n = dict(SCALAR=1, VEC3=3, VEC4=4)[a['type']]
        return [struct.unpack_from('<'+'f'*n, data, start+4*i*n) for i in range(a['count'])]

    def write(rows, kind):
        i = len(result['accessors'])
        offset = len(binary)
        for row in rows:
            binary.extend(struct.pack('<'+'f'*len(row), *row))
        result['bufferViews'].append(dict(buffer=0, byteOffset=offset, byteLength=len(binary)-offset))
        item = dict(bufferView=i, componentType=5126, type=kind, count=len(rows))
        if kind == 'SCALAR':
            item.update(min=rows[0], max=rows[-1])
        result['accessors'].append(item)
        return i

    assert set(STRIKES) | set(GESTURES) | set(CYCLES) == {a['name'] for a in doc['animations']}
    for clip in doc['animations']:
        name = clip['name']
        tracks = {}
        for ch in clip['channels']:
            node = doc['nodes'][ch['target']['node']]['name']
            s = clip['samplers'][ch['sampler']]
            tracks[node, ch['target']['path']] = ([r[0] for r in read(s['input'])], read(s['output']), s['interpolation'])
        def at(node, kind):
            track = tracks.get((node, kind))
            def vec(v):
                return Quaternion((v[3], *v[:3])) if kind == 'rotation' else Vector(v)
            if track is None:
                default = dict(rotation=(0,0,0,1), translation=(0,0,0), scale=(1,1,1))
                return vec(nodes[node].get(kind, default[kind]))
            stamps, values, mode = track
            j = bisect_right(stamps, t)
            if j == 0 or j == len(values) or mode == 'STEP':
                return vec(values[max(j-1, 0)])
            a, b = vec(values[j-1]), vec(values[j])
            w = (t-stamps[j-1])/(stamps[j]-stamps[j-1])
            return a.slerp(b, w) if kind == 'rotation' else a.lerp(b, w)

        duration = max(v[0][-1] for v in tracks.values())
        sample = curve(name, duration, events[name])
        count = round(duration*60)
        times = [duration*j/count for j in range(count+1)]
        hands = [(a,b) for a,b,k in clip.get('extras',{}).get('sword',[]) if k=='hand']
        keyed = {}
        def emit(node, kind, value):
            out = keyed.setdefault((node, kind), [])
            if kind == 'rotation':
                value.normalize()
                value = (value.x,value.y,value.z,value.w)
                if out and sum(x*y for x,y in zip(value, out[-1])) < 0:
                    value = tuple(-x for x in value)
            out.append(tuple(value))

        for t in times:
            pose = pose_at(sample, t)
            rotations = {}
            for node, angles in pose.items():
                q = at(node, 'rotation') @ Euler(tuple(math.radians(v) for v in angles)).to_quaternion()
                rotations[node] = q
                emit(node, 'rotation', q)
            if not hands:
                continue
            # Apply the change of hand frame to the world-keyed jian only
            # during held ranges. Riding and independently cast swords keep their tracks.
            sq, sp = at(SWORD, 'rotation'), at(SWORD, 'translation')
            if any(a <= t <= b+.0001 for a,b in hands):
                before = Matrix.Identity(4)
                after = Matrix.Identity(4)
                for node in ('Root','Hips','Spine','Spine1','Spine2','RightShoulder','RightArm','RightForeArm','RightHand'):
                    p, q, scale = at(node,'translation'), at(node,'rotation'), at(node,'scale')
                    before @= Matrix.LocRotScale(p,q,scale)
                    after @= Matrix.LocRotScale(p,rotations.get(node,q),scale)
                shift = after @ before.inverted()
                sq = shift.to_quaternion() @ sq
                sp = shift @ sp
            emit(SWORD, 'rotation', sq)
            emit(SWORD, 'translation', sp)
        anim = dict(name=name, channels=[], samplers=[])
        time_id = write([(t,) for t in times], 'SCALAR')
        for (node, kind), values in keyed.items():
            if node not in ids:
                ids[node] = len(ids)
                result['nodes'].append(dict(name=node))
                result['scenes'][0]['nodes'].append(ids[node])
            idx = write(values, 'VEC4' if kind == 'rotation' else 'VEC3')
            anim['channels'].append(dict(sampler=len(anim['samplers']),target=dict(node=ids[node],path=kind)))
            anim['samplers'].append(dict(input=time_id, output=idx, interpolation='LINEAR'))
        result['animations'].append(anim)
    result['buffers'] = [dict(byteLength=len(binary))]
    raw = json.dumps(result,separators=(',',':')).encode()
    raw += b' '*(-len(raw)%4)
    OUT.write_bytes(struct.pack('<4sIIII', b'glTF', 2, 28+len(raw)+len(binary), len(raw),0x4E4F534A)
                    +raw+struct.pack('<I4s',len(binary),b'BIN\0')+binary)
    print('Baked',len(result['animations']), 'performances',len(binary),'bytes')

if __name__ == '__main__':
    bake()
