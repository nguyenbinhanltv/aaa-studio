// Qingxiao Frostblade (milestone 8, her only body since 2026-12-18): the new model and its 46 clips from
// work/xiao-kit/m8 (root travel taken out, given back to the game as lungeVelocity in
// qingxiao-frostblade-events.json). The old rig keeps running hidden: it holds the fight logic,
// the clip bank and every fade. Each frame this copies the time and weight of every old action
// onto the same clip of the new model, so the new body plays exactly what the game asks for.
// The combat jian is a sibling rig. The source prop stays hidden, including on doubles.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { spiritJian } from './spirit-jian'
import { xiaoPerformance } from './xiao-performance'
import { footLocks } from './secondary'

export const FROSTBLADE_EVENTS = '/assets/qingxiao-frostblade/qingxiao-frostblade-events.json'

type Layer = { action: T.AnimationAction; name: string }

// The body parts come from the light working copy (work/xiao-rig/prep.py): their colour is an emission
// texture, so in the game they were unlit and read flat and washed out under bloom. The texture becomes
// the base colour of a lit cel material in the old Qingxiao's look: two-tone key light, a little of the
// PBR light, a jade Fresnel rim, and the same soft roll-off.
const JADE_RIM = { value: 0.14 }
function celBody(src: T.MeshStandardMaterial) {
  const mat = new T.MeshStandardMaterial({ map: src.emissiveMap, roughness: 0.78, metalness: 0.04, side: src.side, alphaTest: src.alphaTest, transparent: src.transparent })
  mat.name = src.name + ' (cel)'
  mat.customProgramCacheKey = () => 'qingxiao_frostblade_cel_v1'
  mat.onBeforeCompile = (s) => {
    s.uniforms.jadeRim = JADE_RIM
    s.fragmentShader =
      'uniform float jadeRim;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec3 eye = normalize(vViewPosition);
        vec3 keyDir = normalize(mat3(viewMatrix) * vec3(-0.38, 0.84, 0.42));
        vec3 sunDir = normalize(mat3(viewMatrix) * vec3(-3.0, 12.0, -19.0));
        vec3 base = diffuseColor.rgb;
        float celStep = smoothstep(-0.07, 0.035, dot(normal, keyDir));
        vec3 celTone = base * mix(vec3(0.62, 0.69, 0.78), vec3(1.09, 1.09, 1.08), celStep);
        vec3 lit = mix(celTone, outgoingLight, 0.24) + reflectedLight.directSpecular * 0.3;
        float edge = 1.0 - clamp(abs(dot(normal, eye)), 0.0, 1.0);
        float crispRim = smoothstep(0.60, 0.84, edge) * (0.45 + 0.55 * smoothstep(-0.25, 0.45, dot(normal, sunDir)));
        lit += vec3(0.22, 0.98, 0.92) * (pow(edge, 2.8) * (0.11 + jadeRim * 0.44) + crispRim * (0.30 + jadeRim * 0.48));
        lit *= 1.0 - 0.28 * smoothstep(0.90, 0.98, edge);
        outgoingLight = lit / (1.0 + 0.24 * lit);
        #include <opaque_fragment>`,
      )
  }
  return mat
}

// Xiao 060: the line art (inverted hull outline, round 015) was dropped at the user's review: Rin, the
// enemies and the arena carry none, and the near-black ink line set her apart from them.

export async function attachFrostblade(q: T.Object3D, scene: T.Scene, bank: Map<string, Layer[]>) {
  // Body-only handoff from tools/xiao-ultimate-clip.mjs. Swords are world-space VFX.
  const loader = new GLTFLoader()
  const [gltf, ultimate, performance] = await Promise.all([
    loader.loadAsync('/assets/qingxiao-frostblade/qingxiao-frostblade.glb'),
    loader.loadAsync(new URL('./xiao-ultimate.glb', import.meta.url).href),
    loader.loadAsync(new URL('./xiao-performance.glb', import.meta.url).href),
  ])
  // Merge before creating live and departing actions. Keep foot plants,
  // root motion and clip extras on the source. Prop tracks are dropped below.
  const performances = new Map(performance.animations.map(c => [c.name,c]))
  for (const clip of gltf.animations) {
    const next = performances.get(clip.name)
    if (!next || Math.abs(next.duration - clip.duration) > .001) throw Error('Stale Xiao performance ' + clip.name)
    const keys = new Set(next.tracks.map(track => track.name))
    clip.tracks = clip.tracks.filter(track => !keys.has(track.name)).concat(next.tracks)
  }
  gltf.animations.push(ultimate.animations[0])
  const model = gltf.scene
  model.name = 'Qingxiao_Frostblade'
  // Hide the old body, weapons and bone-driven cloth; layers are never touched by the old code,
  // which keeps switching .visible on its own meshes.
  const hide = (o: T.Object3D) => o.traverse((m) => (m as T.Mesh).isMesh && m.layers.disableAll())
  hide(q)
  const hagoromo = scene.getObjectByName('Qingxiao_Hagoromo')
  if (hagoromo) hide(hagoromo)
  const lit = new Map<T.Material, T.Material>()
  model.traverse((m) => {
    if ((m as T.Mesh).isMesh) {
      const mesh = m as T.Mesh
      mesh.castShadow = true
      mesh.frustumCulled = false
      const src = mesh.material as T.MeshStandardMaterial
      if (src.emissiveMap && src.color.getHex() === 0) {
        if (!lit.has(src)) lit.set(src, celBody(src))
        mesh.material = lit.get(src)!
      }
    }
  })
  model.getObjectByName('Qingxiao_Sword')!.visible = false
  q.add(model)

  // Keep the GLB available for inspection but never evaluate a grip or prop track.
  for (const clip of gltf.animations)
    clip.tracks = clip.tracks.filter(track => !/^(Qingxiao_Sword|sword_ctrl|weapon_socket[^.]*)\./.test(track.name))
  const clips = new Map(gltf.animations.map((c) => [c.name, c]))
  const acting = xiaoPerformance(model)
  const mixer = new T.AnimationMixer(model)
  const pairs: { from: T.AnimationAction; to: T.AnimationAction }[] = []
  const missing: string[] = []
  for (const [name, layers] of bank) {
    const clip = clips.get(name)
    if (!clip) {
      missing.push(name)
      continue
    }
    for (const l of layers) {
      const to = mixer.clipAction(clip.clone())
      to.setLoop(T.LoopRepeat, Infinity)
      to.play()
      pairs.push({ from: l.action, to })
    }
  }
  if (missing.length) console.warn('Frostblade: no clip for', missing.join(', '))

  // Inertialized switches, as the old rig's settle() does: the old rig cuts weights at once and eases
  // its own bones; this eases the new body's nodes from the pose shown last frame, each over a time
  // scaled to how far it has to go (at least the pair's fade time, at most MAX). Root, hips and legs
  // share one time so the feet do not slide against the hips.
  const RATE = 15, SLIDE = 2.4, MAX = 0.28
  // Into a rest pose (Idle_*) she turns back from wherever a move left her facing (Stringblade_4 ends
  // 120 degrees round), and at RATE that whipped her hips at 1400 deg/s (040-turn): there she turns at
  // REST_RATE, over up to REST_MAX.
  const REST_RATE = 7, REST_MAX = 0.45
  let maxT = MAX
  const nodes = new Set<T.Object3D>()
  for (const c of gltf.animations)
    for (const tr of c.tracks) {
      const { nodeName, propertyName } = T.PropertyBinding.parseTrackName(tr.name)
      const o = model.getObjectByName(nodeName)
      if (o && propertyName !== 'scale' && o.name !== 'Root' && o.name !== 'Qingxiao_Sword') nodes.add(o)
    }
  const list = [...nodes]
  const legs = list.map((o) => o.name === 'Hips' || /Leg|Foot|Toe/.test(o.name))
  // Root is one fixed placement per clip (it lines the takes up as in the video) and Hips sits under it:
  // the two are eased as one transform, the hips in the rig's space, or their large opposite offsets
  // would drift apart mid-ease.
  const root = model.getObjectByName('Root')!, hips = model.getObjectByName('Hips')!
  const m4 = new T.Matrix4(), sc = new T.Vector3(), inv = new T.Matrix4()
  const toRig = () => { m4.compose(hips.position, hips.quaternion, sc.set(1, 1, 1)).premultiply(root.matrix); m4.decompose(hips.position, hips.quaternion, sc) }
  const fromRig = () => { m4.compose(hips.position, hips.quaternion, sc.set(1, 1, 1)).premultiply(inv.copy(root.matrix).invert()); m4.decompose(hips.position, hips.quaternion, sc) }
  const shownQ = list.map((o) => o.quaternion.clone()), shownP = list.map((o) => o.position.clone())
  const offQ = list.map(() => new T.Quaternion()), offP = list.map(() => new T.Vector3())
  const offT = list.map(() => 0)
  // the clip's own pose, kept apart from the eased one: a node a clip has no track for keeps its last value
  const pureQ = list.map((o) => o.quaternion.clone()), pureP = list.map((o) => o.position.clone())
  const id = new T.Quaternion(), step = new T.Quaternion()
  let age = Infinity, primed = false
  // The sword arm is eased by its hand instead (two-joint IK, Holden's analytic solve): per-joint easing
  // swings an arm that has far to turn round a wide arc, which the blade tip draws as a loop. The hand's
  // offset from the clip, in the character's space, decays along a straight line instead.
  const upper = model.getObjectByName('RightArm'), fore = model.getObjectByName('RightForeArm'), hand = model.getObjectByName('RightHand')
  const ikIdx = [upper, fore, hand].map((o) => list.indexOf(o!))
  // The forearm's twist helper turns 0.8 of the hand's twist about the forearm in every clip (049, fit
  // r = 1.000 both sides). The hand IK below turns the hand but left the helper at the clip's value, so
  // the wrist skin no longer followed the hand; the helper is set from the hand the IK leaves.
  const twistB = model.getObjectByName('hlp_RightForeArmTwist'), twAx = new T.Vector3(), twQ = new T.Quaternion(), twIdx = twistB ? list.indexOf(twistB) : -1
  const TW_K = 0.8
  if (hand) twAx.copy(hand.position).normalize()
  // While the IK holds the hand its twist can run past the clip's range (into Ephemeral_1 it turned 200
  // deg from the forearm, then the clip took it back): the helper takes the turn nearest the clip's own
  // and moves no faster than TW_RATE, so neither a wrap round 180 deg nor the end of the IK flings it.
  const TW_RATE = T.MathUtils.degToRad(2000)
  let refTw = 0, twTarget = 0, twShown = NaN, twSet = false
  const rawTw = (q: T.Quaternion) => 2 * Math.atan2(q.x * twAx.x + q.y * twAx.y + q.z * twAx.z, q.w)
  const nearTw = (a: number, ref: number) => a - 2 * Math.PI * Math.round((a - ref) / (2 * Math.PI))
  function followTwist() {
    if (!twistB || !hand) return
    twTarget = TW_K * nearTw(rawTw(hand.quaternion), refTw); twSet = true
  }
  // The hand's held orientation (in her own space) let the clip's forearm roll right round under it: into
  // Ephemeral_1 and 2 the hand turned a whole 360 deg about her wrist against the clip's (050), the other
  // switches at most 59. Its twist from the clip's is followed continuously and kept within TW_LIM, a limit
  // that closes with the ease so the hand comes back to the clip's with no jump.
  const TW_LIM = T.MathUtils.degToRad(75), devQ = new T.Quaternion()
  let lastDev = 0, devLive = false
  // The twist is read from the hand's own turn about the forearm, against the clip's (refTw), not from the
  // turn between the two hands: that one can lie near 180 deg, where its twist part jumps from frame to
  // frame (051).
  function limitTwist(f: number) {
    if (!hand) return
    const th = nearTw(rawTw(hand.quaternion), devLive ? lastDev : refTw)
    lastDev = th; devLive = true
    const dev = th - refTw, lim = TW_LIM * f, tc = T.MathUtils.clamp(dev, -lim, lim)
    if (tc !== dev) hand.quaternion.premultiply(devQ.setFromAxisAngle(twAx, tc - dev))
  }
  function settleTwist(dt: number) {
    if (!twistB) return
    if (!twSet) twTarget = nearTw(rawTw(twistB.quaternion), Number.isNaN(twShown) ? 0 : twShown)
    twSet = false
    if (Number.isNaN(twShown)) twShown = twTarget
    twShown += T.MathUtils.clamp(twTarget - twShown, -TW_RATE * dt, TW_RATE * dt)
    // only the twist is changed: the clip's helper also leans up to 13 deg off the axis, and that is kept
    const d = twShown - nearTw(rawTw(twistB.quaternion), twShown)
    if (Math.abs(d) > 1e-3) {
      twistB.quaternion.multiply(twQ.setFromAxisAngle(twAx, d))
      if (twIdx >= 0) shownQ[twIdx].copy(twistB.quaternion)
    }
  }
  // The hand's target is the clip's hand in her own space, so the reach holds only once her shoulder is back
  // where the clip puts it too: the reach runs until every eased node above the arm has settled. Timed on
  // the arm alone it ended while her spine was still easing, the arm locked straight reaching for a hand
  // it could not touch and then snapped back bent (Ephemeral_4 into Sword_Flight_Loop, 76 deg, 044-forte).
  const ikUp: number[] = []
  for (let o = upper?.parent; o && o !== model; o = o.parent) { const k = list.indexOf(o); if (k >= 0) ikUp.push(k) }
  const pureH = new T.Matrix4(), lastH = new T.Matrix4(), mInv = new T.Matrix4()
  // Her hand's way from its old place to the clip's goes round her shoulder, not through it: a straight
  // line between the two cut past the shoulder into Severing_Note_Judgement (0.16 m from it), folding the
  // elbow to 137 deg where the clip holds it at 20, then the clip's swing flung it open in two frames
  // (047-survey). The clip's arm (hand from the clip's shoulder) and the old one are blended, direction
  // slerped and reach lerped, then hung from her shoulder where it is now.
  const lastS = new T.Vector3(), pureSh = new T.Vector3(), oldRel = new T.Vector3(), shoulder = new T.Vector3(), rel = new T.Vector3(), relQ = new T.Quaternion(), nA = new T.Vector3(), nB = new T.Vector3()
  const hP = new T.Vector3(), hQ = new T.Quaternion(), lP = new T.Vector3(), lQ = new T.Quaternion()
  const offHP = new T.Vector3(), offHQ = new T.Quaternion(), mQ = new T.Quaternion()
  const va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3(), vt = new T.Vector3()
  const tgt = new T.Vector3(), ax0 = new T.Vector3(), ax1 = new T.Vector3(), ga = new T.Quaternion(), gb = new T.Quaternion()
  const r0 = new T.Quaternion(), r1 = new T.Quaternion(), r2 = new T.Quaternion(), u = new T.Vector3(), w = new T.Vector3()
  let ikT = 0
  const acos = (x: number) => Math.acos(T.MathUtils.clamp(x, -1, 1))
  const SOFT = 0.95
  // The solve starts each frame from the arm it left the frame before, blended with the clip's by the ease:
  // started from the clip's arm alone, the hand could lie almost opposite its target, where the shortest
  // turn onto it changes axis from frame to frame and rolled the forearm 24 deg in a frame into
  // Ephemeral_1 (052). At the end of the ease the start is the clip's arm again.
  const solvedU = new T.Quaternion(), solvedF = new T.Quaternion()
  function twoJoint(target: T.Vector3) {
    upper!.getWorldPosition(va); fore!.getWorldPosition(vb); hand!.getWorldPosition(vc)
    const lab = vb.distanceTo(va), lcb = vb.distanceTo(vc)
    // Soft reach: past SOFT of full length the reach eases toward full length instead of locking the arm
    // straight, so a target just out of reach no longer pins it and snaps it bent again once back in reach
    // (Sword_Flight_Loop into Ephemeral_1 held it straight 80 ms then bent it 41 deg in a frame, 045-soft-ik).
    const reach = lab + lcb, da = SOFT * reach, sp = reach - da
    let lat = Math.max(target.distanceTo(va), 1e-4)
    if (lat > da) lat = da + sp * (1 - Math.exp(-(lat - da) / sp))
    lat = Math.min(lat, reach - 1e-4)
    const ac = u.subVectors(vc, va).normalize(), ab = w.subVectors(vb, va).normalize()
    const ac_ab_0 = acos(ac.dot(ab))
    const ba_bc_0 = acos(vt.subVectors(va, vb).normalize().dot(ax1.subVectors(vc, vb).normalize()))
    const at = vt.subVectors(target, va).normalize()
    const ac_at_0 = acos(ac.dot(at))
    const ac_ab_1 = acos((lcb * lcb - lab * lab - lat * lat) / (-2 * lab * lat))
    const ba_bc_1 = acos((lat * lat - lab * lab - lcb * lcb) / (-2 * lab * lcb))
    ax0.crossVectors(ac, ab); ax1.crossVectors(ac, at)
    if (ax0.lengthSq() < 1e-10) return
    ax0.normalize()
    upper!.getWorldQuaternion(ga); fore!.getWorldQuaternion(gb)
    r0.setFromAxisAngle(u.copy(ax0).applyQuaternion(mQ.copy(ga).invert()), ac_ab_1 - ac_ab_0)
    r1.setFromAxisAngle(u.copy(ax0).applyQuaternion(mQ.copy(gb).invert()), ba_bc_1 - ba_bc_0)
    if (ax1.lengthSq() > 1e-10) r2.setFromAxisAngle(u.copy(ax1).normalize().applyQuaternion(mQ.copy(ga).invert()), ac_at_0)
    else r2.identity()
    upper!.quaternion.multiply(r0.multiply(r2))
    fore!.quaternion.multiply(r1)
  }

  // The game turns her round in one frame when she strikes out of a run (face() in team.ts: Run_Loop into
  // Stringblade_1 swung 98 degrees between two frames, 041-run-turn). Her body keeps the old heading
  // and turns onto the new one over TURN_T instead; the move itself, its aim and hitboxes, are unchanged.
  const TURN_T = 0.1, TURN_SNAP = 0.5
  const baseQ = model.quaternion.clone(), turnQ = new T.Quaternion(), upY = new T.Vector3(0, 1, 0), fwd = new T.Vector3()
  let lastYaw = NaN, turnFrom = 0, turnOff = 0, turnAge = Infinity
  const turned = (model.userData.turn = { n: 0 }) // read by the QA probes
  const wrapA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
  function heading(dt: number, snap: boolean) {
    q.updateWorldMatrix(true, false)
    const yaw = Math.atan2(fwd.setFromMatrixColumn(q.matrixWorld, 2).x, fwd.z)
    if (snap) turnAge = Infinity
    else if (dt > 0 && !isNaN(lastYaw)) {
      const d = wrapA(yaw - lastYaw)
      if (Math.abs(d) > TURN_SNAP) { turnFrom = wrapA(turnOff - d); turnAge = 0; turned.n++ }
    }
    if (dt > 0 || snap) lastYaw = yaw
    turnOff = turnAge < TURN_T ? turnFrom * (1 - T.MathUtils.smoothstep(turnAge / TURN_T, 0, 1)) : 0
    if (turnAge < TURN_T) turnAge += Math.max(dt, 0)
    model.quaternion.copy(baseQ).premultiply(turnQ.setFromAxisAngle(upY, turnOff))
  }

  function sync(dt = 0, switchBase = -1, snap = false) {
    acting.restore()
    if (snap) {
      // A seek is an absolute sample, even halfway through a cross-fade.
      age = Infinity
      ikT = 0
      devLive = twSet = false
      twShown = NaN
    }
    heading(dt, snap)
    for (const { from, to } of pairs) {
      const w = from.enabled ? from.getEffectiveWeight() : 0
      to.setEffectiveWeight(w)
      const d = to.getClip().duration
      to.time = from.getClip().name === to.getClip().name ? Math.min(from.time, d) : (from.time / from.getClip().duration) * d
    }
    if (primed) list.forEach((o, i) => { o.quaternion.copy(pureQ[i]); o.position.copy(pureP[i]) })
    mixer.update(0)
    list.forEach((o, i) => { pureQ[i].copy(o.quaternion); pureP[i].copy(o.position) })
    const switching = switchBase >= 0 && primed && !snap
    const ease = (switching || age + Math.max(dt, 0) < maxT)
    if (ease) {
      model.updateMatrixWorld(true)
      pureH.copy(mInv.copy(model.matrixWorld).invert()).multiply(hand!.matrixWorld)
      upper!.getWorldPosition(pureSh).applyMatrix4(mInv)
    }
    root.updateMatrix()
    toRig()
    if (switching) {
      let lead = 0, leadClip = ''
      for (const { to } of pairs) { const w = to.getEffectiveWeight(); if (w > lead) { lead = w; leadClip = to.getClip().name } }
      const rest = leadClip.startsWith('Idle')
      const rate = rest ? REST_RATE : RATE
      maxT = rest ? REST_MAX : MAX
      let legT = 0
      list.forEach((o, i) => {
        const q = offQ[i].copy(o.quaternion).invert().premultiply(shownQ[i])
        if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w)
        offP[i].subVectors(shownP[i], o.position)
        const tq = (2 * Math.acos(Math.min(1, q.w))) / rate, tp = offP[i].length() / SLIDE
        offT[i] = T.MathUtils.clamp(Math.max(tq, tp), switchBase, maxT)
        if (legs[i]) legT = Math.max(legT, offT[i])
      })
      list.forEach((_, i) => { if (legs[i]) offT[i] = legT })
      if (ease && ikIdx.every((k) => k >= 0)) {
        pureH.decompose(hP, hQ, sc); lastH.decompose(lP, lQ, sc)
        offHP.subVectors(lP, hP)
        oldRel.subVectors(lP, lastS)
        offHQ.copy(hQ).invert().premultiply(lQ)
        if (offHQ.w < 0) offHQ.set(-offHQ.x, -offHQ.y, -offHQ.z, -offHQ.w)
        ikT = Math.max(...ikIdx.map((k) => offT[k]), ...ikUp.map((k) => offT[k]))
      } else ikT = 0
      age = 0
    } else age += Math.max(dt, 0)
    list.forEach((o, i) => {
      if (age < offT[i]) {
        const f = 1 - T.MathUtils.smoothstep(age / offT[i], 0, 1)
        o.quaternion.premultiply(step.copy(id).slerp(offQ[i], f))
        o.position.addScaledVector(offP[i], f)
      }
      shownQ[i].copy(o.quaternion)
      shownP[i].copy(o.position)
    })
    fromRig()
    if (ease && age < ikT) {
      model.updateMatrixWorld(true)
      const f = 1 - T.MathUtils.smoothstep(age / ikT, 0, 1)
      pureH.decompose(hP, hQ, sc)
      upper!.getWorldPosition(shoulder).applyMatrix4(mInv.copy(model.matrixWorld).invert())
      rel.subVectors(hP, pureSh) // the clip's arm, from the clip's own shoulder
      const lenP = rel.length(), lenO = oldRel.length()
      if (lenP > 1e-4 && lenO > 1e-4) {
        relQ.setFromUnitVectors(nA.copy(rel).divideScalar(lenP), nB.copy(oldRel).divideScalar(lenO))
        rel.copy(nA).applyQuaternion(step.copy(id).slerp(relQ, f)).multiplyScalar(T.MathUtils.lerp(lenP, lenO, f))
        hP.copy(shoulder).add(rel)
      } else hP.addScaledVector(offHP, f)
      hQ.premultiply(step.copy(id).slerp(offHQ, f))
      refTw = nearTw(rawTw(hand!.quaternion), 0)
      if (age > 0) { upper!.quaternion.slerp(solvedU, f); fore!.quaternion.slerp(solvedF, f) }
      twoJoint(tgt.copy(hP).applyMatrix4(model.matrixWorld))
      solvedU.copy(upper!.quaternion); solvedF.copy(fore!.quaternion)
      fore!.updateWorldMatrix(true, false)
      model.getWorldQuaternion(mQ)
      hand!.quaternion.copy(hQ.premultiply(mQ)).premultiply(fore!.getWorldQuaternion(ga).invert())
      limitTwist(f)
      followTwist()
      ikIdx.forEach((k) => shownQ[k].copy(list[k].quaternion))
    }
    if (!twSet) devLive = false
    settleTwist(dt)
    hand!.updateWorldMatrix(true, false)
    lastH.copy(mInv.copy(model.matrixWorld).invert()).multiply(hand!.matrixWorld)
    upper!.getWorldPosition(lastS).applyMatrix4(mInv)
    primed = true
  }

  // The departing Quick-Swap double (stringblade.ts) is a clone of the old rig, so it holds a copy of
  // this body too, frozen in whatever pose it had when cloned. This drives that copy with the same
  // clip the double's hidden old rig plays, at the same point.
  function ghost(root: T.Object3D) {
    const body = root.getObjectByName('Qingxiao_Frostblade')
    if (!body) return null
    const gm = new T.AnimationMixer(body)
    const acts = new Map<string, T.AnimationAction>()
    return (from: T.AnimationAction) => {
      const name = from.getClip().name
      let a = acts.get(name)
      if (!a) {
        const clip = clips.get(name)
        if (!clip) return
        a = gm.clipAction(clip)
        a.play()
        acts.set(name, a)
      }
      for (const o of acts.values()) o.setEffectiveWeight(o === a ? 1 : 0)
      const d = a.getClip().duration // timed as sync() times the live body
      a.time = a.getClip().name === name ? Math.min(from.time, d) : (from.time / from.getClip().duration) * d
      gm.update(0)
    }
  }
  const small = { geometry: spiritJian(), glowMap: null }
  // Planted feet. The old rig holds its feet where each move plants them (footLocks in secondary.ts), but
  // this body poses its legs from its own clips after that, so they skated: a planted toe moved at 1.6 m/s
  // p50 in the first Stringblade strike and 4.4 in the second, where the old rig's held at 0.02 and 0.11
  // (026-foot-slide). Its clips are new choreography (in the first strike she steps 0.4 m with the right
  // foot where the old rig keeps both planted), so the old plant windows do not fit: each clip's windows
  // are read from the clip itself at load, wherever a toe rests on the floor and its ankle is down.
  const plants = new Map<string, [string, number, number][]>()
  {
    const saved: [T.Object3D, T.Vector3, T.Quaternion, T.Vector3][] = []
    model.traverse((o) => saved.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]))
    const probe = new T.AnimationMixer(model), N = 80, p = new T.Vector3()
    const feet = (['Left', 'Right'] as const).map((s) => [model.getObjectByName(s + 'ToeBase'), model.getObjectByName(s + 'Foot')] as const)
    const sample = (clip: T.AnimationClip) => {
      const a = probe.clipAction(clip)
      a.play()
      const out = feet.map(() => [] as [number, number][])
      for (let k = 0; k <= N; k++) {
        a.time = (clip.duration * k) / N
        probe.update(0)
        model.updateMatrixWorld(true)
        feet.forEach(([toe, ankle], f) => out[f].push([toe!.getWorldPosition(p).y, ankle!.getWorldPosition(p).y]))
      }
      a.stop()
      probe.uncacheClip(clip)
      return out
    }
    if (feet.every(([t, a]) => t && a)) {
      const idle = clips.get('Idle_Graceful')
      const rest = idle ? sample(idle) : null
      const toeFloor = rest ? Math.min(...rest.flat().map((v) => v[0])) : 0
      const ankleFloor = rest ? Math.min(...rest.flat().map((v) => v[1])) : 0
      for (const [name] of bank) {
        const clip = clips.get(name)
        // Not the gait loops: their stride does not match the speed she is moved at, so a held foot is
        // dragged loose each step (run 0.27 -> 0.56 m/s p50 with it); stride matching is its own job.
        if (!clip || name.startsWith('Sword_') || /^(Walk|Run_Loop|Sprint_Loop)$/.test(name)) continue
        const w: [string, number, number][] = []
        sample(clip).forEach((track, f) => {
          let from = -1
          track.forEach(([toe, ankle], k) => {
            const down = toe < toeFloor + 0.025 && ankle < ankleFloor + 0.05
            if (down && from < 0) from = k
            if ((!down || k === N) && from >= 0) {
              const to = down ? k : k - 1
              if (to - from >= 2) w.push([f ? 'fr' : 'fl', from / N, to / N])
              from = -1
            }
          })
        })
        plants.set(name, w)
      }
    }
    probe.stopAllAction()
    for (const [o, ps, q, sc] of saved) { o.position.copy(ps); o.quaternion.copy(q); o.scale.copy(sc) }
    model.updateMatrixWorld(true)
    model.userData.plants = plants // read by the QA probes
  }
  // Its ankles sit 2.1 cm lower than the old rig's at their lowest in idle (0.123 m), so its floor does too:
  // at 0.126 it lifted her idle feet 3 mm.
  const legLock = footLocks((n) => model.getObjectByName(n)!)
  function lock(dt: number, clip: string, serial: number, p: number, spin: number, reset: boolean) {
    // Where a clip change or a strike's lunge carries a foot across the paving faster than a held foot can
    // follow, it is raised up to 6 cm so it steps there: the second strike's right foot otherwise skated at
    // 7-15 m/s for its first 0.12 s while the switch eased her legs to the new stance (027-plant-tune).
    legLock(dt, serial, p, plants.get(clip) ?? [], 0.121, spin, 0.06, reset)
    // a clip change eases from the pose she was shown in, which is the held one
    // (not Hips: sync keeps its shown pose in the rig's space, and footLocks leaves it alone anyway)
    list.forEach((o, i) => { if (legs[i] && o !== hips) shownQ[i].copy(o.quaternion) })
  }

  return { model, sync, mixer, ghost, acting, small, lock }
}
