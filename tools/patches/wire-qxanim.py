"""Qingxiao animation fixes, in files other sessions also edit (src/stringblade.ts, src/secondary.ts).
Safe to run again: a change whose marker is already in the file is skipped.

    python tools/patches/wire-qxanim.py            put the fixes in
    python tools/patches/wire-qxanim.py --remove   take them out again

What they do (measured with work/kit/qxaudit.mjs, 14/12/2026):
  - Clip switches are inertialized: the new clip takes full weight at once and
    the pose shown the frame before fades into it bone by bone, over a time
    scaled to how far each bone has to go. Weight-blending two far-apart poses
    let the shortest path flip sides mid-fade (Idle_Graceful -> Run_Start: the
    right arm jumped 56 degrees in one frame) and dropped the sprint layer's
    weight in one frame when a sprint stopped. A Quick-Swap entry snaps.
  - Spring chains of Qingxiao ignore a body capsule their own joint sits in
    (the sleeves start inside the forearm's capsule): the push-out direction
    flipped from frame to frame and the sleeve tips jittered 30-60 degrees a
    frame; and what the angle clamp and the capsules move a tip by no longer
    turns into speed (Verlet read each push as velocity and the tip bounced
    back past the clamp). Opt-in fields `skipInside`, `steady` and `maxTurn` of
    BoneChainSpec; Rin's chains set neither. A link also turns at most 16 rad/s
    against its parent (`maxTurn`): the hard angle clamp could move a tip that
    sat outside its cone to the far side of it in one frame.
  - Walk, Run_Loop and Sprint_Loop plant their feet in their contact phases
    (work/kit/qxcontact.mjs); a loop's plants are re-keyed every lap.
  - (A toe lift that pitched the foot about the ankle was tried and taken out: with the
    toe resting at its threshold the foot shook 15-28 degrees a frame.)

Each entry is an exact text swap: (file, marker, old, new). `old` must occur
exactly once. Line endings of the file are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

S = "src/stringblade.ts"
K = "src/secondary.ts"

SETTLE = """  const allLayers = [...bank.values()].flat()

  // ---- Inertialized clip switches (tools/patches/wire-qxanim.py) ----
  // A switch gives the new clip full weight at once. What the mixer showed the frame before becomes a
  // per-bone offset that eases out over a time scaled to how far that bone has to go: at least the
  // pair's fade time, at most SETTLE_MAX. Weight-blending two far-apart poses (Idle_Graceful's right
  // arm is ~160 degrees from Run_Start's) let the shortest path flip sides in the middle of the fade.
  const SETTLE_RATE = 15 // rad/s at which a bone's offset is closed
  const SETTLE_SLIDE = 2.4 // m/s, the hips
  const SETTLE_MAX = 0.28
  const keyedBones = new Set<string>()
  for (const c of qClips) for (const tr of c.tracks) keyedBones.add(tr.name.split('.')[0])
  const settleBones = allBones.filter((b) => keyedBones.has(b.name) && b.name !== 'sword_ctrl')
  // The pose the mixer gave (restored before each mixer tick: the mixer skips writing a bone whose mixed
  // value has not changed, so an offset left on it would build up frame after frame) and the pose shown.
  const pureQ = settleBones.map((b) => b.quaternion.clone())
  const shownQ = settleBones.map((b) => b.quaternion.clone())
  const offQ = settleBones.map(() => new Q())
  const offT = new Float32Array(settleBones.length)
  // The hips and both legs close their offsets together, as one chain: each closing at its own pace,
  // the hips could settle before the knee and lift or sink a foot that both clips keep on the floor.
  const legChain = settleBones.map((b) => /^(Hips|(Left|Right)(UpLeg|Leg|Foot|ToeBase))$/.test(b.name))
  const hipsBone = joint('Hips')
  const pureHips = hipsBone.position.clone()
  const shownHips = hipsBone.position.clone()
  const offHips = new V()
  const stepQ = new Q()
  let offHipsT = 0
  let settleBase = -1
  let settleAge = 0
  let settling = false
  let snapNext = true

  function unsettle() {
    for (let i = 0; i < settleBones.length; i++) settleBones[i].quaternion.copy(pureQ[i])
    hipsBone.position.copy(pureHips)
  }

  function settle(dt: number) {
    for (let i = 0; i < settleBones.length; i++) pureQ[i].copy(settleBones[i].quaternion)
    pureHips.copy(hipsBone.position)
    if (settleBase >= 0) {
      settling = !snapNext
      if (settling) {
        for (let i = 0; i < settleBones.length; i++) {
          const o = offQ[i].copy(settleBones[i].quaternion).invert().premultiply(shownQ[i])
          if (o.w < 0) o.set(-o.x, -o.y, -o.z, -o.w)
          offT[i] = T.MathUtils.clamp((2 * Math.acos(Math.min(1, o.w))) / SETTLE_RATE, settleBase, SETTLE_MAX)
        }
        offHips.subVectors(shownHips, hipsBone.position)
        offHipsT = T.MathUtils.clamp(offHips.length() / SETTLE_SLIDE, settleBase, SETTLE_MAX)
        let legT = offHipsT
        for (let i = 0; i < settleBones.length; i++) if (legChain[i]) legT = Math.max(legT, offT[i])
        for (let i = 0; i < settleBones.length; i++) if (legChain[i]) offT[i] = legT
        offHipsT = legT
        settleAge = 0
      }
      snapNext = false
      settleBase = -1
    } else if (settling) settleAge += Math.max(dt, 0)
    if (settling) {
      let left = false
      for (let i = 0; i < settleBones.length; i++) {
        if (settleAge >= offT[i]) continue
        left = true
        const f = 1 - T.MathUtils.smoothstep(settleAge / offT[i], 0, 1)
        settleBones[i].quaternion.premultiply(stepQ.identity().slerp(offQ[i], f))
      }
      if (settleAge < offHipsT) {
        left = true
        hipsBone.position.addScaledVector(offHips, 1 - T.MathUtils.smoothstep(settleAge / offHipsT, 0, 1))
      }
      settling = left
    }
    for (let i = 0; i < settleBones.length; i++) shownQ[i].copy(settleBones[i].quaternion)
    shownHips.copy(hipsBone.position)
  }
"""

LIFT = """  // Laps of the loop playing (gait plants, below).
  let loopLap = 0
  let loopP = 0

  function select(active: boolean) {
"""

SWAPS = [
    # ------------------------------------------------------------ secondary.ts (opt-in, Rin unchanged)
    (K, "skipInside?: boolean;",
     "  collide?: boolean;\n};",
     "  collide?: boolean;\n"
     "  /** Ignore a body capsule the link's own joint sits in: from inside it there is no side to push the\n"
     "   * tip out to, and the push flips from frame to frame (Qingxiao's sleeves start in the forearm's). */\n"
     "  skipInside?: boolean;\n"
     "  /** What the angle clamp and the capsules move a tip by is not turned into speed. Verlet reads a\n"
     "   * push as velocity, so a tip pushed out bounced back past the clamp the next frame and the\n"
     "   * sleeve tips flicked 30-50 degrees a frame (Qingxiao). */\n"
     "  steady?: boolean;\n"
     "  /** Fastest a link may turn against its parent, rad/s: the hard angle clamp can move a tip that\n"
     "   * sits outside it to the far side of its cone in one frame (Qingxiao). */\n"
     "  maxTurn?: number;\n};"),
    (K, "shown?: T.Quaternion;",
     "    ready: boolean;\n  };\n",
     "    ready: boolean;\n    /** The local rotation shown last frame (maxTurn). */\n    shown?: T.Quaternion;\n  };\n"),
    (K, "l.shown = undefined;",
     "          l.obj.quaternion.copy(l.restQ);\n          l.ready = false;\n",
     "          l.obj.quaternion.copy(l.restQ);\n          l.ready = false;\n          l.shown = undefined;\n"),
    (K, "if (spec.maxTurn) {",
     "              l.obj.quaternion.copy(aimQ).multiply(l.restQ);\n",
     "              l.obj.quaternion.copy(aimQ).multiply(l.restQ);\n"
     "              if (spec.maxTurn) {\n"
     "                if (l.shown) l.obj.quaternion.copy(l.shown.rotateTowards(l.obj.quaternion, spec.maxTurn * clampedDt));\n"
     "                else l.shown = l.obj.quaternion.clone();\n"
     "              }\n"),
    (K, "const headInside = ",
     "  const clampQ = new T.Quaternion();\n",
     "  const clampQ = new T.Quaternion();\n"
     "  const nearW = new V();\n"
     "  const freeTip = new V();\n"
     "  const headInside = (c: (typeof bodies)[number], rad: number) => {\n"
     "    const lenSq = c.span.lengthSq();\n"
     "    const t = lenSq > 1e-6 ? T.MathUtils.clamp(nearW.subVectors(headW, c.start).dot(c.span) / lenSq, 0, 1) : 0;\n"
     "    return nearW.copy(c.start).addScaledVector(c.span, t).distanceToSquared(headW) < rad * rad;\n"
     "  };\n"),
    (K, "if (spec.skipInside && headInside(c, rad)) continue;",
     "                const rad = c.r + spec.radius;\n",
     "                const rad = c.r + spec.radius;\n"
     "                if (spec.skipInside && headInside(c, rad)) continue;\n"),
    # ------------------------------------------------------------ stringblade.ts
    (K, "if (spec.steady) freeTip.copy(headW)",
     "            d.normalize();\n\n            // Clamp maximum angular deflection",
     "            d.normalize();\n"
     "            if (spec.steady) freeTip.copy(headW).addScaledVector(d, l.length);\n\n"
     "            // Clamp maximum angular deflection"),
    (K, "if (spec.steady) l.prev.add(",
     "            if (l.tip.y < 0.03) l.tip.y = 0.03;\n          }\n",
     "            if (l.tip.y < 0.03) l.tip.y = 0.03;\n"
     "            if (spec.steady) l.prev.add(freeTip.subVectors(l.tip, freeTip));\n          }\n"),
    # Marker "skipInside" alone: another pass may since have tuned this call further.
    (S, "skipInside",
     "  const springRig = boneSpringChains(joint, QINGXIAO_SPRING_CHAINS)\n",
     "  const springRig = boneSpringChains(\n"
     "    joint,\n"
     "    QINGXIAO_SPRING_CHAINS.map((c) => ({ ...c, skipInside: true, steady: true, maxTurn: 16 })),\n"
     "  )\n"),
    (S, "function settle(dt: number)",
     "  const allLayers = [...bank.values()].flat()\n",
     SETTLE),
    (S, "settleBase = fadeDuration(activeClipName, name)",
     "      blendDur = fadeDuration(activeClipName, name)\n      blendLeft = blendDur\n",
     "      // Inertialized: see settle().\n"
     "      settleBase = fadeDuration(activeClipName, name)\n"
     "      blendLeft = 0\n"),
    (S, "quat.copy(b.quaternion)\n    settle(dt)\n",
     "      mixer.update(0)\n    }\n    for (const [b, quat] of posedBones) quat.copy(b.quaternion)\n",
     "      mixer.update(0)\n    }\n    for (const [b, quat] of posedBones) quat.copy(b.quaternion)\n    settle(dt)\n"),
    (S, "    unsettle()\n",
     "    for (const [b, quat] of posedBones) b.quaternion.copy(quat)\n    if (isLoop) {\n",
     "    for (const [b, quat] of posedBones) b.quaternion.copy(quat)\n    unsettle()\n    if (isLoop) {\n"),
    (S, "const GAIT_PLANTS",
     "  const walkLayer = bank.get('Walk')![0]\n",
     "  // The gait loops plant their feet as well (contact phases measured on the clips by\n"
     "  // work/kit/qxcontact.mjs): matching the playback rate to the stride left a planted sole skating\n"
     "  // 0.5-3 m/s through each step (tools/patches/wire-qxanim.py).\n"
     "  const GAIT_PLANTS: [QClipName, [string, number, number][]][] = [\n"
     "    ['Walk', [['fl', 0, 0.238], ['fl', 0.571, 1], ['fr', 0.206, 0.746]]],\n"
     "    ['Run_Loop', [['fl', 0, 0.162], ['fr', 0.514, 0.838]]],\n"
     "    ['Sprint_Loop', [['fl', 0, 0.103], ['fr', 0.517, 0.759]]],\n"
     "  ]\n"
     "  for (const [name, plants] of GAIT_PLANTS) if (meta[name] && !meta[name].footLocks?.length) meta[name].footLocks = plants\n"
     "  const walkLayer = bank.get('Walk')![0]\n"),
    (S, "let loopLap = 0",
     "  function select(active: boolean) {\n",
     LIFT),
    (S, "if (active) {\n      springRig.reset()\n      snapNext = true",
     "    if (active) springRig.reset()\n  }\n",
     "    if (active) {\n      springRig.reset()\n      snapNext = true\n      settling = false\n    }\n  }\n"),
    (S, "loopLap++",
     "      lock(dt, serial, normP, cm.footLocks, 0.142, angular)\n      q.updateMatrixWorld(true)\n",
     "      // A loop keeps its serial, and a plant is keyed by serial and window: count the laps so each\n"
     "      // step plants anew instead of reaching back to where the first lap planted.\n"
     "      if (cm.loop) {\n"
     "        if (normP < loopP - 0.5) loopLap++\n"
     "        loopP = normP\n"
     "      }\n"
     "      lock(dt, cm.loop ? serial * 64 + (loopLap % 64) : serial, normP, cm.footLocks, 0.142, angular)\n"
     "      q.updateMatrixWorld(true)\n"),
    (S, "      snapNext = true\n      settling = false\n      q.updateMatrixWorld(true)\n      hagoromo.update(0.016",
     "      playClip('Idle_Graceful', 0, 0, 0.016, 0)\n      q.updateMatrixWorld(true)\n      hagoromo.update(0.016",
     "      playClip('Idle_Graceful', 0, 0, 0.016, 0)\n      snapNext = true\n      settling = false\n"
     "      q.updateMatrixWorld(true)\n      hagoromo.update(0.016"),
]


def swap(path, marker, old, new):
    full = os.path.join(ROOT, path)
    raw = io.open(full, encoding="utf-8", newline="").read()
    nl = "\r\n" if "\r\n" in raw else "\n"
    s = raw.replace("\r\n", "\n")
    if REMOVE:
        if new not in s:
            return
        old, new = new, old
    elif marker in s:
        return
    if s.count(old) != 1:
        sys.exit("%s: expected one %r, found %d" % (path, old, s.count(old)))
    io.open(full, "w", encoding="utf-8", newline="").write(s.replace(old, new).replace("\n", nl))
    done.append(path + ": " + marker.splitlines()[0])


for entry in (reversed(SWAPS) if REMOVE else SWAPS):
    swap(*entry)
print("\n".join(done) if done else ("nothing to remove" if REMOVE else "already wired"))
