"""Qingxiao's hand-keyed clips, in place of their Tripo-mocap versions.

qingxiao_clips.py holds a keyed clip set written for the shared pose solver
(rig_kit.py, qingxiao.QingxiaoRig.solve); the export had stopped using it. This module
puts the clips named in KEYED back, together with the ones written since in
qingxiao_keyed_clips.py, and puts the attacks on the old hero's timing:

  - the wind-up is a little longer, the strike itself keeps its speed;
  - the pose a hit lands in is held longer;
  - the way back to the stance takes two to three times as long, and a clip
    can be cancelled into the next move soon after its last hit, so a combo
    is about as quick as before while a lone attack settles with weight.

Each clip is still keyed in its original seconds (qingxiao_clips.py, and NEW
below); `retime` moves the keys, events, hit and plant tables onto the new
timing. A clip not named in KEYED keeps its mocap version.

Called from qingxiao.main(); the hook is kept by the removed tools/patches/wire-qxmotion.py (tag patches-frozen).
QX_KEYED=0 leaves every clip on mocap, QX_KEYED=A,B keys only those.
"""
import os

import bpy

import qingxiao_clips as QC
import qingxiao_keyed_clips as NEW
from rig_kit import FPS

# Clip: its length in seconds once retimed (None keeps the keyed length).
KEYED = {
    "Stringblade_1": 0.70,
    "Stringblade_2": 0.82,
    "Stringblade_3": 0.95,
    "Stringblade_4": 1.20,
    "Dodge_Counter": 0.86,
    "Severing_Note_Judgement": 1.00,
    "Severing_Note_Ascendant": 0.80,
    "Heavy_Stringblade": 1.30,
    "MidAir_1": 0.66,
    "MidAir_2": 0.70,
    "MidAir_3": 0.90,
    "Plunge": 0.95,
    "Ephemeral_1": 0.56,
    "Ephemeral_2": 0.56,
    "Ephemeral_3": 0.60,
    "Ephemeral_4": 0.70,
    "Ephemeral_Dodge_Counter": 0.78,
    "Heavens_Reckoning": 1.25,
    "Intro_Tonality_Shift": 0.75,
    "Billows_Beneath_Heaven": 2.90,
    # Dodges, reactions and the two stances keep the length the game times them by.
    "Dodge_Ground": None,
    "Dodge_Back": None,
    "Dodge_Left": None,
    "Dodge_Right": None,
    "Sword_Dodge": None,
    "Hit_React": None,
    "Air_Hit_React": None,
    "Parry_Deflect": None,
    "Idle_Graceful": None,
    "Idle_Drawn": None,
    # The run, its start, stop and turn, and the two flight loops: keyed, the
    # sword trails steadily where the mocap arm pumps it up and down, and they
    # share the stances the attacks start from. Walk, jump, fall, landing, the
    # flight and glide transitions, the victory and the outro stay on mocap.
    "Run_Loop": None,
    "Sprint_Loop": None,
    "Run_Start": None,
    "Run_Stop": None,
    "Turn_Pivot_180": None,
    "Sword_Flight_Loop": None,
    "Sword_Glide_Loop": None,
}
WINDUP = 1.2  # everything before the strike
BETWEEN = 1.1  # between the hits of one clip
HOLD = 1.5  # the first keyed stretch after the last hit
CANCEL = 1.15  # the gap from the last hit to the cancel point


# Pose changes on top of qingxiao_clips.py, in that file's own seconds (before
# retiming): {clip: {key time: {channel: value}}}. A time with no key there
# gets one. What they are for is said beside each.
POSES = {}


# Ground attacks land in a lunge: as keyed the rear foot is dragged up under the
# body during the strike, which leaves her standing upright over a half-metre
# stance. Here the rear foot stays `back` metres behind where it was keyed
# through the keys in `keys` (the hit and the hold after it), on the ball of the
# foot, and the hips sit `drop` lower and `shift` forward between the feet. At
# `step` it steps up to the stance the clip ends in. Times are the keyed seconds.
LUNGES = {
    "Stringblade_1": dict(keys=(0.185, 0.255), back=0.22, drop=0.10, step=0.36),
    "Stringblade_2": dict(keys=(0.22, 0.295), back=0.24, drop=0.13, step=0.40),
    "Stringblade_3": dict(keys=(0.35, 0.415), back=0.17, drop=0.11, step=0.50),
    "Stringblade_4": dict(keys=(0.305, 0.40), back=0.18, drop=0.13, step=0.53),
    "Dodge_Counter": dict(keys=(0.375, 0.45), back=0.20, drop=0.11, step=0.51),
    "Severing_Note_Judgement": dict(keys=(0.225, 0.34), back=0.20, drop=0.16, step=0.40),
}


def _at(tr, t):
    """The value a keyed track holds at `t` (keys only: the one at or before it)."""
    best = tr[0]
    for k in tr:
        if k[0] <= t + 1e-6:
            best = k
    return best[1]


def _key(tr, t, value, ease="inout"):
    for i, k in enumerate(tr):
        if abs(k[0] - t) < 1e-6:
            tr[i] = (t, value, k[2])
            return
    tr.append((t, value, ease))
    tr.sort(key=lambda k: k[0])


def lunge(clip, keys, back, drop, step, shift=-0.03, heel=0.40):
    from mathutils import Vector

    T = clip.tracks
    first = keys[0]
    trail = min(("fl", "fr"), key=lambda f: _at(T[f], first)[1])
    deep = None
    for t in keys:
        x, y, z, yaw, pitch = _at(T[trail], t)
        deep = Vector((x, y - back, z, yaw, max(pitch, heel)))
        _key(T[trail], t, deep, "hold")
        hx, hy, hz = _at(T["hips"], t)
        _key(T["hips"], t, Vector((hx, hy + shift, hz - drop)), "hold")
    end = T[trail][-1][1]
    mid = deep.lerp(end, 0.55)
    _key(T[trail], step, Vector((mid[0], mid[1], mid[2] + 0.055, mid[3], 0.22)), "inout")
    plants = [p for p in QC.Q_PLANTS.get(clip.name, []) if not (p[0] == trail and p[2] > first)]
    plants += [(trail, first, keys[-1] + 0.02, first), (trail, clip.dur - 0.05, clip.dur, clip.dur)]
    QC.Q_PLANTS[clip.name] = plants


def repose(clip):
    if clip.name in LUNGES:
        lunge(clip, **LUNGES[clip.name])
    for at, channels in POSES.get(clip.name, {}).items():
        for c, value in channels.items():
            kind = QC.Q_CHANNELS[c][0]
            tr = clip.tracks[c]
            v = QC.prepare(kind, value)
            for i, (t, _, e) in enumerate(tr):
                if abs(t - at) < 1e-6:
                    tr[i] = (t, v, e)
                    break
            else:
                tr.append((at, v, "inout"))
                tr.sort(key=lambda k: k[0])


def _map(knots):
    """Piecewise-linear old seconds -> new seconds through `knots`."""

    def tm(t):
        if t <= knots[0][0]:
            return knots[0][1]
        for (a, na), (b, nb) in zip(knots, knots[1:]):
            if t <= b:
                return na + (nb - na) * (t - a) / (b - a)
        return knots[-1][1]

    return tm


def retime(clip, target):
    """Move `clip` (one-shot, with hits) onto the timing above, in place."""
    hits = list(QC.Q_HITS[clip.name][0])
    times = sorted({round(t, 6) for tr in clip.tracks.values() for t, _, _ in tr} | {round(clip.dur, 6)})
    times = [t for t in times if 0.0 <= t <= clip.dur + 1e-9]
    first, last = hits[0], hits[-1]
    eps = 1e-6
    scale, tail = [], []
    held = False
    for a, b in zip(times, times[1:]):
        if b <= first + eps:
            # The stretch that ends on the hit is the strike; what comes before winds up.
            scale.append(1.0 if b >= first - eps else WINDUP)
        elif a < last - eps:
            scale.append(1.0 if any(abs(b - h) < eps for h in hits) else BETWEEN)
        elif not held:
            scale.append(HOLD)
            held = True
        else:
            scale.append(None)
            tail.append(b - a)
    if not tail and held:
        # One keyed stretch from the last hit to the end: it takes up the whole target.
        i = max(i for i, s in enumerate(scale) if s == HOLD)
        scale[i] = None
        tail.append(times[i + 1] - times[i])
    fixed = sum(s * (b - a) for s, (a, b) in zip(scale, zip(times, times[1:])) if s)
    frames = round(target * FPS)
    rest = max(1.0, (frames / FPS - fixed) / sum(tail)) if tail else 1.0
    knots, at = [(times[0], 0.0)], 0.0
    for s, (a, b) in zip(scale, zip(times, times[1:])):
        at += (s or rest) * (b - a)
        knots.append((b, at))
    tm = _map(knots)

    was = clip.dur
    clip.tracks = {c: [(tm(t), v, e) for t, v, e in tr] for c, tr in clip.tracks.items()}
    clip.dur = round(at * FPS) / FPS
    clip.frames = round(clip.dur * FPS)
    clip.events = [(ev[0], tm(float(ev[1]))) + tuple(ev[2:]) for ev in clip.events]
    _, twist, lead, stop = QC.Q_HITS[clip.name]
    QC.Q_HITS[clip.name] = ([tm(h) for h in hits], twist, lead, stop)
    if clip.name in QC.Q_PLANTS:
        QC.Q_PLANTS[clip.name] = [(f, tm(a), min(clip.dur, tm(b)), tm(s)) for f, a, b, s in QC.Q_PLANTS[clip.name]]
    if "cancel" in clip.meta:
        old = clip.meta["cancel"]
        new = min(tm(old), tm(last) + max(0.0, old - last) * CANCEL, clip.dur - 0.1)
        clip.meta["cancel"] = new
        # A combo that chains at the cancel point is this much slower than it was.
        clip.power = round(new / old, 3)
    print(f"RETIME {clip.name:<24s} {was:.2f}s -> {clip.dur:.2f}s  hits {[round(h, 2) for h in hits]} -> "
          f"{[round(tm(h), 2) for h in hits]}  cancel {clip.meta.get('cancel', 0):.2f}s  recovery x{rest:.2f}")


def chosen():
    pick = os.environ.get("QX_KEYED")
    if pick == "0":
        return {}
    if pick:
        return {n: KEYED.get(n) for n in pick.split(",")}
    return dict(KEYED)


def prepare(want):
    """The keyed clips named in `want` ({name: length}), re-posed and retimed."""
    keyed = {c.name: c for c in QC.build_qingxiao_clips()}
    keyed.update({c.name: c for c in NEW.build_new()})
    QC.Q_PLANTS.update(NEW.PLANTS)
    out = {}
    for name, target in want.items():
        c = keyed[name]
        repose(c)
        if target and not c.loop and name in QC.Q_HITS:
            retime(c, target)
        out[name] = c
    return out


def replace(rig, clips, payload):
    """Bake the keyed version of every chosen clip over its mocap one. Returns
    the clip list and event payload with those entries replaced."""
    want = chosen()
    if not want:
        return clips, payload
    keyed = prepare(want)
    arm = rig.arm
    out = []
    for old in clips:
        if old.name not in want:
            out.append(old)
            continue
        c = keyed[old.name]
        for tr in [t for t in arm.animation_data.nla_tracks if t.name == c.name]:
            arm.animation_data.nla_tracks.remove(tr)
        if old.action:
            bpy.data.actions.remove(old.action)
        for pb in arm.pose.bones:
            pb.matrix_basis.identity()
        rig.bake(c)
        ev = QC.analyze_qingxiao_clip(c)
        if getattr(c, "power", None):
            ev["power"] = c.power
        payload[c.name] = ev
        out.append(c)
    print(f"KEYED {len(want)} of {len(clips)} clips: {' '.join(sorted(want))}")
    return out, payload
