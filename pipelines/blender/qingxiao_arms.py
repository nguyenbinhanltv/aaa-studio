"""Qingxiao's empty-handed arms in the stances and the run, redone so they clear her body.

The flying-sword pass (qingxiao_flysword.py) gives her empty hands. Two of its
choices put arms through her (studio notes n20261215-123210-pes, -123219-wy3):

  - The stance hand behind the back (BACK_HAND) sat 16.5 cm behind the Root at
    1.02 m, inside the flare of the dress at the small of the back (its surface
    is 17.7 cm back there), so the forearm crossed the hip. It now rests higher,
    at the waist (1.12 m, 13 cm back; the waist is 8.6 cm back), the palm out,
    the elbow out and back. The hanging right hand of the Sheathed stance moves
    from 27 cm to 31 cm out, clear of the hip.
  - The run swung both arms with the hand at a fixed reach and the elbow pole
    out to the side, so the upper arm rolled 80 degrees a stride and lifted out
    like a wing, and the right arm copied the left. The run arms are now keyed
    as a path of the wrist from the shoulder, in the frame of the turning chest:
    forward and a little in, back and a little out, the elbow behind, the palm
    to the body. Sprint uses the same path, longer; the start, stop and pivot
    go between the stance arms and that path.

Only the arm channels change; the body, the sword, events and timing stay.
QX_ARMS=0 leaves the flying-sword pass as it was.

install(flysword) is called by qingxiao.py right after it imports
qingxiao_flysword; the hook is kept by the removed tools/patches/wire-qxarms.py (tag patches-frozen).
"""
import math
import os

from mathutils import Vector

import qingxiao_clips as QC
from rig_kit import K, orient, prepare  # noqa: F401

ON = os.environ.get("QX_ARMS") != "0"
TAU = math.tau

# The hand behind the back: wrist (metres from the Root, +X her right, +Y ahead), elbow pole and palm in her space.
BEHIND_BACK = dict(hlP=(-0.02, -0.135, 1.12), elW=(-0.85, -0.55, -0.05), plW=(0.25, -1.0, 0.0),
                   seal_l=(0.0,), grip=(0.42,))
# Studio note n20261215-123219-wy3 (reopened 15-12): the left hand behind her is the fault. The user chose
# "buong tu nhien ben hong": the left hand hangs by the left hip, the mirror of the right one, a little ahead
# and out so it clears the flare of the dress. The flying-sword pass reads fs.BACK_HAND for every stance and
# every clip that does not key the left hand, so this one swap moves it everywhere. QX_BACKHAND=1: old pose.
HANG_LEFT = dict(hlP=(-0.31, 0.06, 0.93), elW=(-0.45, -1.0, 0.0), seal_l=(0.0,), grip=(0.24,))
BACK_HAND = BEHIND_BACK if os.environ.get("QX_BACKHAND") == "1" else HANG_LEFT
# The hanging right hand of the Sheathed stance.
HANG_RIGHT = dict(hrP=(0.31, 0.06, 0.93), erW=(0.45, -1.0, 0.0), seal_r=(0.0,), gr=(0.24,))

# The run: the wrist from the shoulder in the chest's turning frame (out, ahead, up) at the front
# and at the back of the swing, the elbow pole and the palm (out, ahead, up; out is + for either arm).
# Passing the hip the hand goes BULGE further out, so it clears the flare of the dress.
# Studio note n20261215-150856-qd2 (15-12): in the run her wide sleeves hung into the dress. The path is
# 10 cm higher at the front and 6 cm at the back, 5 cm further out, and goes 8 cm out past the hip: in the
# game the sleeves touch the dress on about 40% fewer frames (work/kit/qx-eval/sleevegame.mjs). Wider
# than this reads as arms held out like wings (note -123210-pes).
RUN = dict(front=(0.14, 0.245, -0.105), back=(0.16, -0.175, -0.245), pole=(0.35, -0.85, -0.35),
           palm=(-1.0, -0.15, 0.0), grip=0.42)
BULGE = 0.08
SPRINT = dict(front=(0.13, 0.27, -0.07), back=(0.17, -0.21, -0.22), pole=(0.30, -0.88, -0.36),
              palm=(-1.0, -0.15, 0.0), grip=0.55)
if os.environ.get("QX_RUNPATH"):  # tuning runs: "dx_front,dz_front,dx_back,dz_back,bulge", added to both paths
    _d = [float(x) for x in os.environ["QX_RUNPATH"].split(",")]
    for _h in (RUN, SPRINT):
        _h["front"] = (_h["front"][0] + _d[0], _h["front"][1], _h["front"][2] + _d[1])
        _h["back"] = (_h["back"][0] + _d[2], _h["back"][1], _h["back"][2] + _d[3])
    BULGE = _d[4]


def install(fs):
    """Swap the stance hands and wrap build() of the flying-sword module."""
    if not ON or getattr(fs, "_qx_arms", False):
        return
    fs._qx_arms = True
    fs.BACK_HAND = BACK_HAND
    original_build = fs.build

    def free_stance(rig, base, drawn):
        s = fs.Seq(rig, base)
        if drawn:
            s.at(0.0, hrP=(0.15, 0.25, 1.27), erW=(0.55, -0.30, -0.80), prW=(-1.0, 0.1, 0.0), seal_r=(1.0,),
                 gr=(0.1,), **BACK_HAND)
        else:
            s.at(0.0, **HANG_RIGHT, **BACK_HAND)
        pose = s.pose()
        W = fs.solved(rig, pose)
        body = orient(*pose["hrot"]) @ orient(*pose["chest"])
        for side, sgn in (("Right", 1), ("Left", -1)):
            k = "p" + side[0].lower()
            if k not in pose:
                hand = W[side + "Hand"].to_3x3() @ rig.rot0[side + "Hand"].transposed()
                pose[k] = tuple(body.transposed() @ (hand @ (fs.Ry(sgn * math.pi / 2) @ rig.arm_rest[side][1])))
        return pose

    fs.free_stance = free_stance

    def build(rig, prev):
        clips = original_build(rig, prev)
        return redo(rig, fs, clips)

    fs.build = build
    # The keyed walk and the skirt weights (pipelines/blender/qingxiao_polish.py).
    import sys

    import qingxiao_polish

    qingxiao_polish.install(fs, sys.modules[__name__])


# --------------------------------------------------------------------------- tracks
def _kind(fs, ch):
    return QC.Q_CHANNELS[ch][0] if ch in QC.Q_CHANNELS else fs.FLY[ch]


def retrack(fs, c, ch, keys):
    """Replace one channel of a clip by `keys` [(t, raw value, ease)], 0 <= t < dur."""
    kind = _kind(fs, ch)
    tr = [(t, prepare(kind, v), e) for t, v, e in sorted(keys, key=lambda k: k[0])]
    assert c.loop or abs(tr[0][0]) < 1e-9, f"{c.name}: {ch} needs a key at 0"
    if c.loop:
        tr = [(tr[-1][0] - c.dur, tr[-1][1], tr[-1][2])] + tr + [(tr[0][0] + c.dur, tr[0][1], tr[0][2])]
    if ch in QC.Q_CHANNELS:
        c.tracks[ch] = tr
    else:
        c.fly[ch] = tr


def _turning_frame(p):
    body = orient(*p["hrot"]) @ orient(*p["chest"])
    ahead = body @ Vector((0.0, 1.0, 0.0))
    ahead.z = 0.0
    ahead.normalize()
    right = Vector((ahead.y, -ahead.x, 0.0))
    return body, right, ahead


def swing(rig, c, t, u, how, out=0.0):
    """Arm channels at clip time t for the run path at phase u (0..1 of a stride; at 0 the left hand is
    back), as raw values {hr, hl, er, el, pr, pl}."""
    p = c.pose(t)
    body, right, ahead = _turning_frame(p)
    up = Vector((0.0, 0.0, 1.0))
    f, b = Vector(how["front"]), Vector(how["back"])
    raw = {}
    for side, sgn, ph, hk, ek, pk in (("Left", -1, 0.0, "hl", "el", "pl"), ("Right", 1, 0.5, "hr", "er", "pr")):
        fwd = -math.cos(TAU * (u + ph))  # +1 the hand at the front
        w = 0.5 * (1.0 + fwd)
        off = b.lerp(f, w)
        off.x += BULGE * (1.0 - fwd * fwd)
        reach = sum(rig.len[side + "Arm"])
        for _ in range(3):
            W = rig.solve(p)
            origin = W[side + "Arm"].translation
            target = origin + right * (sgn * (off.x + out)) + ahead * off.y + up * off.z
            d = target - origin
            ext = min(1.0, max(0.25, d.length / reach))
            dd = body.transposed() @ d.normalized()
            p[hk] = (dd, ext)
        raw[hk] = (dd.x, dd.y, dd.z, ext)
        pole = Vector(how["pole"])
        pw = right * (sgn * pole.x) + ahead * pole.y + up * pole.z
        raw[ek] = tuple(body.transposed() @ pw.normalized())
        palm = Vector(how["palm"])
        pa = right * (sgn * palm.x) + ahead * palm.y + up * palm.z
        raw[pk] = tuple(body.transposed() @ pa.normalized())
    return raw


ARM_CH = ("hr", "hl", "er", "el", "pr", "pl")


def _set(fs, c, keys, grip):
    """keys: [(t, {channel: raw}, ease)]; a key may carry its own finger curl as "grip"/"gr"."""
    for ch in ARM_CH:
        retrack(fs, c, ch, [(t, v[ch], e) for t, v, e in keys])
    for ch in ("grip", "gr"):
        retrack(fs, c, ch, [(t, v.get(ch, (grip,)), e) for t, v, e in keys])
    for ch in ("seal_l", "seal_r"):
        retrack(fs, c, ch, [(0.0, (0.0,), "inout")])


def _stance_arms(st):
    out = {ch: st[ch] for ch in ARM_CH}
    out["grip"], out["gr"] = st["grip"], st["gr"]
    return out


def redo(rig, fs, clips):
    if not ON:
        return clips
    by = {c.name: c for c in clips}
    SH = fs.free_stance(rig, QC.SHEATHED, False)
    done = []

    # Loops: 16 keys a stride.
    for name, how in (("Run_Loop", RUN), ("Sprint_Loop", SPRINT)):
        c = by.get(name)
        if c is None:
            continue
        n = 16
        _set(fs, c, [(c.dur * i / n, swing(rig, c, c.dur * i / n, i / n, how), "linear") for i in range(n)],
             how["grip"])
        done.append(name)

    # Into and out of the run, and the pivot: stance arms at the ends that meet the idle, run path between.
    sh = _stance_arms(SH)
    plans = {
        # The left hand leaves the stance by the back of the swing (behind the hip, never through it).
        "Run_Start": [(0.0, "stance"), (0.09, 0.0, 0.04), (0.19, 0.30), (0.30, 0.50)],
        "Run_Stop": [(0.0, 0.50), (0.10, 0.68), (0.20, 1.0, 0.04), (0.29, "stance"), (0.40, "stance")],
        "Turn_Pivot_180": [(0.0, 0.0), (0.16, 0.25, 0.05), (0.32, 0.50)],
    }
    for name, plan in plans.items():
        c = by.get(name)
        if c is None:
            continue
        keys = []
        for item in plan:
            t, u = item[0], item[1]
            t = min(t, c.dur)
            if u == "stance":
                keys.append((t, sh, "inout"))
            else:
                keys.append((t, swing(rig, c, t, u, RUN, item[2] if len(item) > 2 else 0.0), "inout"))
        _set(fs, c, keys, RUN["grip"])
        done.append(name)

    # The stances breathe: the hands rise a little with the chest on its slow keys.
    for name in ("Idle_Graceful", "Idle_Drawn"):
        c = by.get(name)
        if c is None:
            continue
        times = sorted({round(t, 6) for t, _, _ in c.tracks["hips"] if 0.0 <= t < c.dur - 1e-9})
        for ch in ("hl", "hr"):
            base = [(t, v, e) for t, v, e in c.tracks[ch] if 0.0 <= t < c.dur - 1e-9][0]
            d, ext = base[1]
            keys = []
            for i, t in enumerate(times):
                lift = 0.012 if i % 2 else 0.0
                dv = (d + Vector((0.0, 0.0, lift * 2.2))).normalized()
                keys.append((t, (dv.x, dv.y, dv.z, ext * (1.0 - lift)), "inout"))
            retrack(fs, c, ch, keys)
        done.append(name)
    # Everywhere else the relaxed left hand stays at her side: where a twist of the chest or a keyed
    # gesture tucks it behind her hips, it is drawn out to the left hip (studio note wy3, 15-12).
    moved = []
    for c in clips:
        if c.name in done or "hl" not in c.tracks:
            continue
        got = left_at_side(rig, fs, c)
        if got:
            moved.append(f"{c.name}({got})")
    print(f"QXARMS redone: {' '.join(done)}")
    print(f"QXARMS left hand out from behind: {' '.join(moved) or 'none'}")
    return clips


# The left wrist counts as tucked behind her when it is more than SIDE_BACK behind the hip centre and less
# than SIDE_OUT out to her left; it is then drawn toward a point by the left hip (HANG_OUT out, HANG_AHEAD
# ahead, no higher than the hips), easing in and out over EASE_N samples of 1/30 s.
SIDE_BACK, SIDE_OUT = 0.06, 0.24
HANG_OUT, HANG_AHEAD = 0.30, 0.04
EASE_N = 4


def left_at_side(rig, fs, c):
    """Re-key the left arm of clip c every 1/30 s; returns how many samples moved (0: clip untouched)."""
    n = max(2, int(round(c.dur * 30)))
    ts = [c.dur * i / n for i in range(n if c.loop else n + 1)]
    rows, flag = [], []
    for t in ts:
        p = c.pose(t)
        W = rig.solve(p)
        ahead = orient(*p["hrot"]) @ Vector((0.0, 1.0, 0.0))
        ahead.z = 0.0
        ahead.normalize()
        left = Vector((-ahead.y, ahead.x, 0.0))
        hips = W["Hips"].translation
        rel = W["LeftHand"].translation - hips
        flag.append(1.0 if (-rel.dot(ahead) > SIDE_BACK and rel.dot(left) < SIDE_OUT) else 0.0)
        rows.append((p, W, ahead, left, hips))
    m = len(ts)
    if not any(flag):
        return 0
    idx = lambda i: i % m if c.loop else min(m - 1, max(0, i))
    w = [max(flag[idx(j)] * (1.0 - abs(j - i) / (EASE_N + 1)) for j in range(i - EASE_N, i + EASE_N + 1)) for i in range(m)]
    w = [x * x * (3.0 - 2.0 * x) for x in w]
    keys = []
    for i, t in enumerate(ts):
        p, W, ahead, left, hips = rows[i]
        d, ext = p["hl"]
        if w[i] > 1e-4:
            hand = W["LeftHand"].translation
            spot = hips + left * HANG_OUT + ahead * HANG_AHEAD
            spot.z = min(hand.z, hips.z + 0.05)
            target = hand.lerp(spot, w[i])
            body = orient(*p["hrot"]) @ orient(*p["chest"])
            reach = sum(rig.len["LeftArm"])
            for _ in range(3):
                origin = rig.solve(p)["LeftArm"].translation
                v = target - origin
                ext = min(1.0, max(0.25, v.length / reach))
                d = body.transposed() @ v.normalized()
                p["hl"] = (d, ext)
        keys.append((t, (d.x, d.y, d.z, ext), "linear"))
    retrack(fs, c, "hl", keys)
    return sum(1 for x in w if x > 1e-4)
