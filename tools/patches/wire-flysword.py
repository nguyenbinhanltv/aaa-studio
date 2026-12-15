"""Hooks for Qingxiao's flying sword, in files other sessions also edit.
Safe to run again: a change whose marker is already in the file is skipped.

    python tools/patches/wire-flysword.py            put the hooks in
    python tools/patches/wire-flysword.py --remove   take them out again

What they do:
  - tools/blender/qingxiao.py: the export adds the bone `sword_ctrl` and bakes
    the clips of tools/blender/qingxiao_flysword.py; in those clips the solver
    treats the right arm as a free arm (no blade to hold), takes the wrist and
    finger poses they key, and flies the sword.
  - src/stringblade.ts, src/team.ts, src/qingvfx.ts: the game shows, dissolves
    and aims the sword (src/flysword.ts), hides the scabbard and the idle
    spectral swords, and Qingxiao stops 3.6 m from her target instead of 1.56 m.
  - Step 6: src/qingswarm.ts draws the small flying swords (formations, volleys,
    rain, streaks) in place of qingvfx.ts's spectral swords; a hit with shape
    "pierce" draws a straight thrust instead of the curved sweep; stringblade.ts
    hands the small sword to src/flysword.ts for the lead sword.

Each entry is an exact text swap: (file, marker, old, new). `old` must occur
exactly once. Line endings of the file are kept.
"""
import io, os, sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
REMOVE = "--remove" in sys.argv
done = []

Q = "tools/blender/qingxiao.py"
S = "src/stringblade.ts"
T = "src/team.ts"
V = "src/qingvfx.ts"

SWAPS = [
    # ------------------------------------------------------------ Blender
    (Q, "import qingxiao_flysword as flysword",
     "from qingxiao_keyed import replace as keyed  # noqa: E402\n",
     "from qingxiao_keyed import replace as keyed  # noqa: E402\n"
     "import qingxiao_flysword as flysword  # noqa: E402\n"),
    (Q, "flysword.add_bones(rig)",
     "    clips, events_payload = mocap.build_all_47_clips()\n",
     "    clips, events_payload = mocap.build_all_47_clips()\n"
     "    # The flying sword's bone goes in after the mocap build, which measures the blade in her\n"
     "    # hand (tools/blender/qingxiao_flysword.py).\n"
     "    flysword.add_bones(rig)\n"),
    (Q, "flysword.replace(rig, clips, events_payload)",
     "    clips, events_payload = keyed(rig, clips, events_payload)\n",
     "    clips, events_payload = keyed(rig, clips, events_payload)\n"
     "    clips, events_payload = flysword.replace(rig, clips, events_payload)\n"),
    (Q, 'if side != "Right" or pose.get("free"):',
     '            if side != "Right":\n'
     "                elbow, wrist, n, _ = self._ik(origin, target, l1, l2, pole)\n",
     '            if side != "Right" or pose.get("free"):\n'
     "                elbow, wrist, n, _ = self._ik(origin, target, l1, l2, pole)\n"
     '                if side == "Right" and carry is not None:\n'
     '                    carry["phi"] = 0.0\n'),
    (Q, "Dhand = flysword.wrist(",
     '            if side == "Right":\n'
     "                f = (wrist - elbow).normalized()\n"
     "                raw_e = f - blade * f.dot(blade)\n"
     "                raw_e = raw_e.normalized() if raw_e.length > 1e-5 else self.SOCKET_EDGE.copy()\n"
     "                Dhand = frame(raw_e, blade) @ S0.transposed()\n"
     "            else:\n"
     "                Dhand = Df.copy()\n",
     "            if blade is not None:\n"
     "                f = (wrist - elbow).normalized()\n"
     "                raw_e = f - blade * f.dot(blade)\n"
     "                raw_e = raw_e.normalized() if raw_e.length > 1e-5 else self.SOCKET_EDGE.copy()\n"
     "                Dhand = frame(raw_e, blade) @ S0.transposed()\n"
     "            else:\n"
     "                Dhand = flysword.wrist(self, side, sgn, pose, Df, Dc)\n"),
    (Q, 'and "set" in carry and blade is not None:',
     '            if side == "Right" and carry is not None and "set" in carry:\n',
     '            if side == "Right" and carry is not None and "set" in carry and blade is not None:\n'),
    (Q, "posed = flysword.finger(pose, side, digit)",
     '                if side == "Right":\n'
     "                    curl = dict(Index=0.95, Middle=1.12, Ring=1.20, Pinky=1.25, Thumb=0.52)[digit]\n"
     "                    fan = 0.0\n",
     "                posed = flysword.finger(pose, side, digit)\n"
     "                if posed is not None:\n"
     "                    curl, fan = posed\n"
     '                elif side == "Right" and not pose.get("free"):\n'
     "                    curl = dict(Index=0.95, Middle=1.12, Ring=1.20, Pinky=1.25, Thumb=0.52)[digit]\n"
     "                    fan = 0.0\n"),
    (Q, "return flysword.place(self, pose, self.fk(D, P))",
     "        return self.fk(D, P)\n\n    def _attach_tripo_weapons(self):\n",
     "        return flysword.place(self, pose, self.fk(D, P))\n\n    def _attach_tripo_weapons(self):\n"),
    # ------------------------------------------------------------ game
    (S, "import { flySword } from './flysword'",
     "import { dressQingxiao } from './weaponkit'\n",
     "import { dressQingxiao } from './weaponkit'\nimport { flySword } from './flysword'\n"),
    (S, "swordShow?: [number, number][]",
     "  power?: number\n  root?: { forward: number[]; side: number[] }\n",
     "  power?: number\n"
     "  /** The flying sword (src/flysword.ts): the clip keys its flight, when it is seen, how it is aimed. */\n"
     "  fly?: boolean\n"
     "  swordShow?: [number, number][]\n"
     "  swordAim?: { p: [number, number, number]; w: number[] }\n"
     "  root?: { forward: number[]; side: number[] }\n"),
    (S, "const fly = flySword(",
     "  function depart(index: number, clipName: Pose | QClipName, p: number, rate: number) {\n",
     "  // The flying sword: shown, dissolved, flown and aimed by src/flysword.ts.\n"
     "  const fly = flySword({ hero, rig: q, clips: qClips, meta, sword, scabbard, ghost: doubles[1].ghost })\n\n"
     "  function depart(index: number, clipName: Pose | QClipName, p: number, rate: number) {\n"),
    (S, "fly.update(dt, clipName, phase, serial, drawn)",
     "    deck.visible = flying\n    sword.visible = drawn\n",
     "    deck.visible = flying\n    fly.update(dt, clipName, phase, serial, drawn)\n"),
    (S, "fly.rest()",
     "    q.visible = hagoromo.mesh.visible = active\n",
     "    q.visible = hagoromo.mesh.visible = active\n    fly.rest()\n"),
    (S, "if (i) fly.strip(root)",
     "    const root = clone(i ? q : rin)\n    root.traverse((o) => {\n      o.visible = true\n"
     "      if (o instanceof T.Mesh) o.frustumCulled = false\n    })\n",
     "    const root = clone(i ? q : rin)\n    root.traverse((o) => {\n      o.visible = true\n"
     "      if (o instanceof T.Mesh) o.frustumCulled = false\n    })\n    if (i) fly.strip(root)\n"),
    (S, "    fly,\n",
     "    swordGeo: dressed.swordGeo,\n",
     "    swordGeo: dressed.swordGeo,\n    fly,\n"),
    (T, "const Q_STANDOFF = 3.6",
     "const Q_SPRINT = 7.7\n",
     "const Q_SPRINT = 7.7\n"
     "// How far from her target Qingxiao stops when she attacks: the sword flies the rest (src/flysword.ts).\n"
     "const Q_STANDOFF = 3.6\n"),
    (T, "? 1.56 : Q_STANDOFF)",
     "      const gap = pos.distanceTo(target) - 1.56\n",
     "      const gap = pos.distanceTo(target) - (cur.kind === 'judgement' || cur.kind === 'entry' || !avatar.fly.on ? 1.56 : Q_STANDOFF)\n"),
    (T, "avatar.fly.aim(",
     "    avatar.update(\n      dt,\n      !!s.active,\n",
     "    avatar.fly.aim(a && a.kind !== 'preview' ? target : null)\n"
     "    avatar.update(\n      dt,\n      !!s.active,\n"),
    (V, "no spectral sword stands behind her",
     "          : flight\n            ? 6\n            : 4\n",
     "          : flight\n            ? 6\n"
     "            : // On the ground with nothing charged no spectral sword stands behind her (src/flysword.ts).\n"
     "              0\n"),
    # ------------------------------------------------------------ step 6: small swords (src/qingswarm.ts)
    (S, "small: jianFile.scene.getObjectByName(",
     "ghost: doubles[1].ghost })\n",
     "ghost: doubles[1].ghost, small: jianFile.scene.getObjectByName('Qingxiao_Sword_Small') as T.Mesh | undefined, jian: dressed.jian })\n"),
    (S, "shape?: 'sweep' | 'pierce'",
     "  arc?: QBladeArc\n}\n\nexport type QVfxTrigger",
     "  arc?: QBladeArc\n  /** A thrust draws a straight line through the target instead of a curved sweep (src/qingswarm.ts). */\n"
     "  shape?: 'sweep' | 'pierce'\n}\n\nexport type QVfxTrigger"),
    (V, "!active || handedOver",
     "    const desiredCount = !active\n",
     "    const desiredCount = !active || handedOver\n"),
    (V, "function handOver()",
     "  function clear() {\n    for (const m of fanSwords) m.visible = false\n",
     "  // src/qingswarm.ts draws the small flying swords in place of the spectral array.\n"
     "  let handedOver = false\n  function handOver() {\n    handedOver = true\n  }\n\n"
     "  function clear() {\n    for (const m of fanSwords) m.visible = false\n"),
    (V, "    handOver,\n",
     "    fireColossalBeam,\n    update,\n",
     "    fireColossalBeam,\n    handOver,\n    update,\n"),
    (T, "import { qingSwarm }",
     "import { qingxiaoVfx } from './qingvfx'\n",
     "import { qingxiaoVfx } from './qingvfx'\nimport { qingSwarm } from './qingswarm'\n"),
    (T, "const swarm = qingSwarm(",
     "  const xianxia = qingxiaoVfx(scene, avatar.swordGeo)\n",
     "  const xianxia = qingxiaoVfx(scene, avatar.swordGeo)\n"
     "  // The small flying swords (src/qingswarm.ts) take over the spectral swords of qingvfx.ts.\n"
     "  const swarm = qingSwarm(scene, xianxia, avatar.fly)\n"),
    (T, "swarm.volley(",
     "          xianxia.launchVolley(pos, target, Number(p.count ?? 3), Number(p.spread ?? 1.8))\n",
     "          swarm.volley(pos, target, Number(p.count ?? 3), Number(p.spread ?? 1.8), a.kind === 'trans' && a.stage === 4)\n"),
    (T, "swarm.rain(",
     "          xianxia.launchRain(target, Math.max(12, Number(p.count ?? 12)))\n",
     "          swarm.rain(target, Math.max(12, Number(p.count ?? 12)))\n"),
    (T, "swarm.orbit(",
     "      case 'launch':\n        launch()\n        break\n",
     "      case 'launch':\n        launch()\n        if (a.kind === 'ascend') swarm.orbit(6)\n        break\n"),
    (T, "hb.shape === 'pierce'",
     "    if (hb.arc && !r) {\n      hero.updateMatrixWorld()\n      const arcPos",
     "    if (hb.shape === 'pierce' && !r) {\n"
     "      swarm.pierce(pos, near ? target : temp.copy(pos).addScaledVector(a.dir, 3.6), s.alt)\n"
     "    } else if (hb.arc && !r) {\n      hero.updateMatrixWorld()\n      const arcPos"),
    (T, "swarm.struck(",
     "    kit.smear()\n\n    if (r) {\n",
     "    kit.smear()\n    swarm.struck(a.kind, a.stage, near ? target : null, pos, s.alt)\n\n    if (r) {\n"),
    (T, "swarm.streak(",
     "        xianxia.launchConvergingSlash(target, i)\n",
     "        swarm.streak(target, i)\n"),
    (T, "swarm.update(",
     "      a?.kind === 'liberation',\n      camera,\n    )\n    guqin.update(dt)\n",
     "      a?.kind === 'liberation',\n      camera,\n    )\n"
     "    swarm.update(dt, !!s.active, pos, hero.quaternion, s.alt, s.trans, s.flight,\n"
     "      s.flight && (qClip === 'Sword_Glide_Start' || qClip === 'Sword_Glide_Loop'), a?.kind === 'liberation')\n"
     "    guqin.update(dt)\n"),
    (T, "swarm.clear()",
     "    xianxia.clear()\n",
     "    xianxia.clear()\n    swarm.clear()\n"),
    (T, "swarm.warm(on)",
     "    xianxia.warm(on)\n",
     "    xianxia.warm(on)\n    swarm.warm(on)\n"),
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
    done.append(path + ": " + marker)


for entry in (reversed(SWAPS) if REMOVE else SWAPS):
    swap(*entry)
print("\n".join(done) if done else ("nothing to remove" if REMOVE else "already wired"))
