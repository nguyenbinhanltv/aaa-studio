// Qingxiao Frostblade (milestone 8, her only body since 2026-12-18): the new model and its 46 clips from
// work/xiao-kit/m8 (root travel taken out, given back to the game as lungeVelocity in
// qingxiao-frostblade-events.json). The old rig keeps running hidden: it holds the fight logic,
// the clip bank and every fade. Each frame this copies the time and weight of every old action
// onto the same clip of the new model, so the new body plays exactly what the game asks for.
// Its sword follows the clip (shown and hidden by the clip's scale); the old sword stays hidden.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { SimplifyModifier } from 'three/addons/modifiers/SimplifyModifier.js'
import type { Expression } from './portrait'
import { footLocks } from './secondary'

export const FROSTBLADE_EVENTS = '/assets/qingxiao-frostblade/qingxiao-frostblade-events.json'
// Clips the new kit has no take for yet: shown with this stand-in so the body never drops to its bind pose.
const STAND_IN: Record<string, string> = { Billows_Beneath_Heaven: 'Idle_Drawn' }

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

// Line art (inverted hull): the body drawn once more, pushed out along smoothed normals and shown from
// the back, in its own texture darkened, so the silhouette and the overlaps carry a thin ink line about
// OUTLINE_PX wide at any distance. All body meshes share one skeleton, so they merge into one mesh, one
// draw per texture. Smoothed normals (averaged over vertices at one place) keep the line whole at hard edges.
const OUTLINE = { value: 0.0016 } // view-space width per metre of depth (~1.2 px at 720p, 1.8 px at 1080p)
function outlineMaterial(src: T.MeshStandardMaterial) {
  const mat = new T.MeshBasicMaterial({ map: src.map, color: new T.Color(0.42, 0.46, 0.56), side: T.BackSide })
  mat.name = src.name + ' (outline)'
  mat.customProgramCacheKey = () => 'qingxiao_frostblade_outline_v1'
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.outlineW = OUTLINE
    sh.vertexShader = 'uniform float outlineW;\n' + sh.vertexShader.replace(
      '#include <project_vertex>',
      `vec4 mvPosition = modelViewMatrix * vec4( transformed, 1.0 );
      mvPosition.xyz += normalize( normalMatrix * objectNormal ) * outlineW * min( -mvPosition.z, 12.0 );
      gl_Position = projectionMatrix * mvPosition;`,
    )
  }
  return mat
}
function addOutline(model: T.Object3D, body: (m: T.SkinnedMesh) => boolean) {
  const parts: T.SkinnedMesh[] = []
  model.traverse((o) => { if ((o as T.SkinnedMesh).isSkinnedMesh && body(o as T.SkinnedMesh)) parts.push(o as T.SkinnedMesh) })
  if (!parts.length) return null
  const first = parts[0]
  const same = parts.filter((m) => m.skeleton === first.skeleton && m.bindMatrix.equals(first.bindMatrix) && m.parent === first.parent && m.matrix.equals(first.matrix))
  const mats: T.Material[] = [], slot = new Map<T.Material, number>()
  const geos = same.map((m) => {
    const g = new T.BufferGeometry(), src = m.geometry
    for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) {
      const a = src.getAttribute(k)
      const n = a.count * a.itemSize, arr = k === 'skinIndex' ? new Uint16Array(n) : new Float32Array(n)
      for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) arr[i * a.itemSize + c] = a.getComponent(i, c)
      g.setAttribute(k, new T.BufferAttribute(arr, a.itemSize))
    }
    g.setIndex(src.index ? Array.from(src.index.array) : [...Array(src.getAttribute('position').count).keys()])
    const mat = m.material as T.MeshStandardMaterial
    if (!slot.has(mat)) { slot.set(mat, mats.length); mats.push(outlineMaterial(mat)) }
    g.userData.slot = slot.get(mat)!
    return g
  })
  geos.sort((x, y) => x.userData.slot - y.userData.slot)
  const geo = mergeGeometries(geos, false)
  if (!geo) return null
  let start = 0
  geos.forEach((g, i) => {
    const end = start + g.index!.count
    if (i === geos.length - 1 || geos[i + 1].userData.slot !== g.userData.slot) {
      const prev = geo.groups.length ? geo.groups[geo.groups.length - 1].start + geo.groups[geo.groups.length - 1].count : 0
      geo.addGroup(prev, end - prev, g.userData.slot)
    }
    start = end
  })
  geos.forEach((g) => g.dispose())
  // Smoothed normals: each vertex takes the sum of the normals of every vertex at the same place that faces
  // the same way. Cloth here is mostly two-sided shells, where the two faces' normals would cancel out.
  const pos = geo.getAttribute('position') as T.BufferAttribute, src = geo.getAttribute('normal') as T.BufferAttribute
  const at = new Map<string, number[]>()
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`
    const l = at.get(k)
    if (l) l.push(i)
    else at.set(k, [i])
  }
  const nrm = new Float32Array(pos.count * 3), a = new T.Vector3(), b = new T.Vector3(), sum = new T.Vector3()
  for (const l of at.values())
    for (const i of l) {
      a.fromBufferAttribute(src, i)
      sum.set(0, 0, 0)
      for (const j of l) if (a.dot(b.fromBufferAttribute(src, j)) > 0) sum.add(b)
      if (sum.lengthSq() < 1e-12) sum.copy(a)
      sum.normalize()
      nrm[i * 3] = sum.x; nrm[i * 3 + 1] = sum.y; nrm[i * 3 + 2] = sum.z
    }
  geo.setAttribute('normal', new T.BufferAttribute(nrm, 3))
  const line = new T.SkinnedMesh(geo, mats)
  line.name = 'Qingxiao_Frostblade_Outline'
  line.matrix.copy(first.matrix); line.matrix.decompose(line.position, line.quaternion, line.scale)
  line.frustumCulled = false
  line.castShadow = line.receiveShadow = false
  first.parent!.add(line)
  line.bind(first.skeleton, first.bindMatrix)
  return line
}

export async function attachFrostblade(q: T.Object3D, scene: T.Scene, bank: Map<string, Layer[]>) {
  const gltf = await new GLTFLoader().loadAsync('/assets/qingxiao-frostblade/qingxiao-frostblade.glb')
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
  const body = new Set([...lit.values()])
  // the face is left out: its shape keys (blinks, eyes) would leave the line behind
  addOutline(model, (m) => body.has(m.material as T.Material) && !m.morphTargetInfluences?.length)
  q.add(model)

  const clips = new Map(gltf.animations.map((c) => [c.name, c]))
  const mixer = new T.AnimationMixer(model)
  const pairs: { from: T.AnimationAction; to: T.AnimationAction }[] = []
  const missing: string[] = []
  for (const [name, layers] of bank) {
    const clip = clips.get(name) ?? clips.get(STAND_IN[name] ?? '')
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
  // While easing, a sword in her hand goes with the hand (it is not eased on its own, or the two part).
  const sword = model.getObjectByName('Qingxiao_Sword'), socket = model.getObjectByName('RightHand')?.children.find((c) => c.name.startsWith('weapon_socket')) // the sword has one too, so GLTFLoader renames this one
  const pureSock = new T.Matrix4(), carry = new T.Matrix4(), wp = new T.Vector3()
  const pureS = new T.Vector3(1, 1, 1), pureSP = new T.Vector3(), pureSQ = new T.Quaternion()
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
    heading(dt, snap)
    for (const { from, to } of pairs) {
      const w = from.enabled ? from.getEffectiveWeight() : 0
      to.setEffectiveWeight(w)
      const d = to.getClip().duration
      to.time = from.getClip().name === to.getClip().name ? Math.min(from.time, d) : (from.time / from.getClip().duration) * d
    }
    if (primed) list.forEach((o, i) => { o.quaternion.copy(pureQ[i]); o.position.copy(pureP[i]) })
    // grow() rescales and may move the jian after this; a clip with no track for it must not keep that
    if (primed && sword) { sword.scale.copy(pureS); sword.position.copy(pureSP); sword.quaternion.copy(pureSQ) }
    mixer.update(0)
    list.forEach((o, i) => { pureQ[i].copy(o.quaternion); pureP[i].copy(o.position) })
    if (sword) { pureS.copy(sword.scale); pureSP.copy(sword.position); pureSQ.copy(sword.quaternion) }
    const switching = switchBase >= 0 && primed && !snap
    const ease = !!sword && !!socket && (switching || age + Math.max(dt, 0) < maxT)
    if (ease) {
      model.updateMatrixWorld(true)
      pureSock.copy(socket!.matrixWorld)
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
    if (ease && sword!.getWorldPosition(wp).distanceTo(wp.clone().setFromMatrixPosition(pureSock)) < 0.2) {
      model.updateMatrixWorld(true)
      carry.copy(socket!.matrixWorld).multiply(inv.copy(pureSock).invert()).multiply(sword!.matrixWorld)
      carry.premultiply(inv.copy(sword!.parent!.matrixWorld).invert())
      carry.decompose(sword!.position, sword!.quaternion, sc)
      sword!.scale.copy(sc)
    }
    deck(dt)
    grow(dt)
    if (!twSet) devLive = false
    settleTwist(dt)
    hand!.updateWorldMatrix(true, false)
    lastH.copy(mInv.copy(model.matrixWorld).invert()).multiply(hand!.matrixWorld)
    upper!.getWorldPosition(lastS).applyMatrix4(mInv)
    primed = true
  }

  // Outside its 'hand'/'ride' ranges a clip hides the jian by scaling it to 1e-4 (Severing_Note_Ascendant
  // shrinks it over 20 ms at 0.65 s), but where the next range or clip shows it again it comes back at full
  // size in one frame: under her feet as Sword_Flight_Loop starts, the tip 1.1 m from nothing (038-unsnap).
  // A jian that pops in like that grows in place instead, over GROW_T (the old flying sword's APPEAR).
  // The other way round, a clip hides it in 12 ms (Stringblade_4 at 62 ms, Severing_Note_Ascendant at
  // 662 ms) or a switch to a clip that holds it hidden (every attack into Idle) drops it in one frame
  // (039-hide-show): it shrinks out over SHRINK_T instead (the old flying sword's CUT), held where it was
  // last shown, with her hand if it was in her hand, else with her body.
  const GROW_T = 0.15, SHRINK_T = 0.12
  let growAge = Infinity, shrinkAge = Infinity, lastScale = 0, fullScale = 0, nearHand = false
  const growShown = (model.userData.grow = { n: 0, out: 0 }) // read by the QA probes
  const gA = new T.Vector3(), gB = new T.Vector3()
  const offHand = new T.Matrix4(), offBody = new T.Matrix4(), keep = new T.Matrix4(), gS = new T.Matrix4()
  function grow(dt: number) {
    if (!sword || !hand) return
    sword.updateWorldMatrix(true, false)
    hand.updateWorldMatrix(true, false)
    // its size in her own space (the local scale is 1e-4 even when shown); hidden is 1e-4 of shown
    const k = gA.setFromMatrixColumn(sword.matrixWorld, 0).length() / (gB.setFromMatrixColumn(model.matrixWorld, 0).length() || 1)
    fullScale = Math.max(fullScale, k)
    const shown = k > 0.5 * fullScale, gone = k < 0.05 * fullScale
    if (dt > 0 && shown && lastScale < 0.05 * fullScale) { growAge = 0; shrinkAge = Infinity; growShown.n++ }
    if (dt > 0 && gone && lastScale > 0.5 * fullScale) { shrinkAge = 0; growAge = Infinity; growShown.out++ }
    lastScale = k
    if (shown) {
      // where it is shown, kept for a shrink: from her hand while near it, else from her body
      nearHand = wp.setFromMatrixPosition(sword.matrixWorld).distanceTo(gA.setFromMatrixPosition(hand.matrixWorld)) < 0.25
      offHand.copy(hand.matrixWorld).invert().multiply(sword.matrixWorld)
      offBody.copy(model.matrixWorld).invert().multiply(sword.matrixWorld)
    }
    if (shrinkAge < SHRINK_T) {
      const f = Math.max(1e-4, 1 - T.MathUtils.smoothstep(shrinkAge / SHRINK_T, 0, 1))
      keep.copy(nearHand ? hand.matrixWorld : model.matrixWorld).multiply(nearHand ? offHand : offBody).multiply(gS.makeScale(f, f, f))
      keep.premultiply(gS.copy(sword.parent!.matrixWorld).invert()).decompose(sword.position, sword.quaternion, sword.scale)
      sword.updateMatrixWorld(true)
      shrinkAge += Math.max(dt, 0)
      return
    }
    if (growAge >= GROW_T) return
    sword.scale.multiplyScalar(Math.max(1e-4, T.MathUtils.smoothstep(growAge / GROW_T, 0, 1)))
    sword.updateMatrixWorld(true)
    growAge += Math.max(dt, 0)
  }

  // In the sword-flight clips she stands with her feet some 0.4 m apart across the jian's line (about 53
  // degrees off it), so neither foot is on the 6 cm blade (024-deck-gap). While one of those clips leads and
  // the blade lies under her feet, the jian keeps the clip's height and bob but turns about the upright to
  // run along the line between her feet (tip on the side it pointed) and slides across under their midpoint.
  const lFoot = model.getObjectByName('LeftFoot'), rFoot = model.getObjectByName('RightFoot')
  const dH = new T.Vector3(), dT = new T.Vector3(), dL = new T.Vector3(), dR = new T.Vector3(), dM = new T.Vector3()
  const dDir = new T.Vector3(), dCur = new T.Vector3(), dPiv = new T.Vector3(), UP = new T.Vector3(0, 1, 0)
  const dRot = new T.Matrix4(), dMove = new T.Matrix4(), dQ = new T.Quaternion()
  let deckW = 0, turnS = 0
  const deckShown = (model.userData.deck = { w: 0, turn: 0, slide: 0 }) // read by the QA probes
  function deck(dt: number) {
    let lead = 0, clip = ''
    for (const { from } of pairs) { const w = from.enabled ? from.getEffectiveWeight() : 0; if (w > lead) { lead = w; clip = from.getClip().name } }
    deckW += ((clip.startsWith('Sword_') ? 1 : 0) - deckW) * (1 - Math.exp(-Math.max(dt, 0) * 8))
    deckShown.w = 0
    if (deckW < 1e-3 || !sword || !lFoot || !rFoot) { turnS = 0; return }
    model.updateMatrixWorld(true)
    hilt.getWorldPosition(dH); tip.getWorldPosition(dT); lFoot.getWorldPosition(dL); rFoot.getWorldPosition(dR)
    dM.addVectors(dL, dR).multiplyScalar(0.5)
    dCur.subVectors(dT, dH); const len2 = dCur.lengthSq()
    const u = T.MathUtils.clamp(dPiv.subVectors(dM, dH).dot(dCur) / (len2 || 1), 0, 1)
    dPiv.copy(dH).addScaledVector(dCur, u)
    // only while the blade is under her, not in her hand or rising to her feet
    const under = dM.y - dPiv.y
    const w = deckW * T.MathUtils.smoothstep(under, -0.05, 0.05) * (1 - T.MathUtils.smoothstep(under, 0.32, 0.5))
    if (w < 1e-3) return
    dCur.y = 0; dDir.subVectors(dR, dL); dDir.y = 0
    if (dCur.lengthSq() < 1e-6 || dDir.lengthSq() < 1e-6) return
    dCur.normalize(); dDir.normalize()
    if (dDir.dot(dCur) < 0) dDir.negate()
    const want = Math.atan2(dCur.x * dDir.z - dCur.z * dDir.x, dCur.dot(dDir)) * -1 * w // about +Y, from the blade to the feet line
    // eased: when a clip change swings her stance round, the 1 m jian would whip its tip round with it
    turnS += (want - turnS) * (1 - Math.exp(-Math.max(dt, 0) * 10))
    const turn = turnS
    dQ.setFromAxisAngle(UP, turn)
    const rp = dL.copy(dPiv).applyQuaternion(dQ) // turn about the pivot: R, then put the pivot back
    dRot.makeRotationFromQuaternion(dQ).setPosition(dPiv.x - rp.x, dPiv.y - rp.y, dPiv.z - rp.z)
    dMove.makeTranslation((dM.x - dPiv.x) * w, 0, (dM.z - dPiv.z) * w)
    const world = dMove.multiply(dRot).multiply(sword.matrixWorld)
    world.premultiply(inv.copy(sword.parent!.matrixWorld).invert())
    world.decompose(sword.position, sword.quaternion, sc)
    sword.scale.copy(sc)
    sword.updateMatrixWorld(true)
    Object.assign(deckShown, { w, turn, slide: Math.hypot(dM.x - dPiv.x, dM.z - dPiv.z) })
  }

  // Trails and hit effects follow the new jian (src/main.ts reads these through the avatar).
  const blade = model.getObjectByName('Qingxiao_Sword')!
  const hilt = blade.getObjectByName('blade_hilt')!, tip = blade.getObjectByName('blade_tip')!
  // The departing Quick-Swap double (stringblade.ts) is a clone of the old rig, so it holds a copy of
  // this body too, frozen in whatever pose it had when cloned. This drives that copy with the same
  // clip the double's hidden old rig plays, at the same point.
  function ghost(root: T.Object3D) {
    const body = root.getObjectByName('Qingxiao_Frostblade')
    if (!body) return null
    const line = body.getObjectByName('Qingxiao_Frostblade_Outline')
    if (line) line.visible = false // the double has its own dissolve look
    const gm = new T.AnimationMixer(body)
    const acts = new Map<string, T.AnimationAction>()
    return (from: T.AnimationAction) => {
      const name = from.getClip().name
      let a = acts.get(name)
      if (!a) {
        const clip = clips.get(name) ?? clips.get(STAND_IN[name] ?? '')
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
  // The face's shape keys, driven by the game's expression clock (src/portrait.ts): she blinks on its
  // timing, sets her face while she fights, and her eyes follow the target within reach of the eye keys.
  let faceMesh: T.Mesh | null = null
  model.traverse((o) => { if (!faceMesh && (o as T.Mesh).morphTargetDictionary?.Blink !== undefined) faceMesh = o as T.Mesh })
  const head = model.getObjectByName('Head')
  const keys = faceMesh ? (faceMesh as T.Mesh).morphTargetDictionary! : {}
  const restHead = new T.Quaternion(), headQ = new T.Quaternion(), modelQ = new T.Quaternion()
  const toT = new T.Vector3(), headP = new T.Vector3()
  let rested = false
  // Radians at which a Look key reaches EYE_MAX. Eyes alone turn comfortably about 15-20 degrees; a target
  // much further round would take the head, so past 40 degrees the eyes let go of it (gone by 70).
  const EYE_YAW = 0.45, EYE_PITCH = 0.3, EYE_MAX = 0.65, LET_GO = [0.7, 1.22] as const
  // Faces that go with a move, held while its clip leads the blend and eased in fast and out slowly.
  const MOOD: Record<string, Record<string, number>> = {
    Hit_React: { Pain: 0.9, BrowTense: 0.3 },
    Air_Hit_React: { Pain: 0.9, BrowTense: 0.3 },
    Parry_Deflect: { Anger: 0.4, BrowTense: 0.5 },
    Severing_Note_Judgement: { Anger: 0.3, Call: 0.4 },
    Heavens_Reckoning: { Call: 0.75, BrowTense: 0.4 },
    Billows_Beneath_Heaven: { Call: 0.6, BrowTense: 0.3 },
    Intro_Tonality_Shift: { Call: 0.55 },
    Victory_Sheathe: { Smile: 0.55, Calm: 0.35 },
    Outro_Depart: { Calm: 0.5, Smile: 0.25 },
  }
  const moodKeys = [...new Set(Object.values(MOOD).flatMap((m) => Object.keys(m)))]
  const mood: Record<string, number> = Object.fromEntries(moodKeys.map((k) => [k, 0]))
  let moodClip = ''
  // Head and neck turn toward the target as a layer over the clip, split 40/60 between Neck and Head, up to
  // 34 degrees round and 17 up or down; the eyes take what is left. Past 80 degrees the head lets go (gone
  // by 120), and it turns less while she attacks (the clip's own head work leads) or wears a mood.
  const neck = model.getObjectByName('Neck')
  const HEAD_YAW = 0.6, HEAD_PITCH = 0.3, HEAD_LET_GO = [1.4, 2.1] as const, NECK_SHARE = 0.4
  const qTurn = new T.Quaternion(), qA = new T.Quaternion(), qB = new T.Quaternion(), qM = new T.Quaternion()
  const qId = new T.Quaternion(), qPart = new T.Quaternion(), qPar = new T.Quaternion(), qW = new T.Quaternion()
  const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0)
  const headTurn = (model.userData.look = { yaw: 0, pitch: 0 }) // applied head turn, read by the QA probes
  function turn(bone: T.Object3D, share: number) {
    qPart.slerpQuaternions(qId, qTurn, share)
    bone.parent!.getWorldQuaternion(qPar).invert()
    bone.getWorldQuaternion(qW)
    bone.quaternion.copy(qPar.multiply(qPart).multiply(qW))
    bone.updateMatrixWorld(true)
  }
  // target relative to the head as it stands now, in the resting head's frame (+Z ahead, +X her left)
  function aim(e: Expression) {
    model.getWorldQuaternion(modelQ).invert()
    headQ.copy(head!.getWorldQuaternion(headQ)).premultiply(modelQ)
    head!.getWorldPosition(headP)
    toT.subVectors(e.point, headP).applyQuaternion(modelQ).applyQuaternion(qA.copy(headQ).invert()).applyQuaternion(restHead)
    return { yaw: Math.atan2(toT.x, toT.z), pitch: Math.atan2(toT.y, Math.hypot(toT.x, toT.z)), off: Math.acos(T.MathUtils.clamp(toT.z / (toT.length() || 1), -1, 1)) }
  }
  function face(e: Expression, dt = 0) {
    const w = (faceMesh as T.Mesh | null)?.morphTargetInfluences
    if (!w || !head) return
    const set = (k: string, v: number) => { const i = keys[k]; if (i !== undefined) w[i] = T.MathUtils.clamp(v, 0, 1) }
    model.getWorldQuaternion(modelQ).invert()
    headQ.copy(head.getWorldQuaternion(headQ)).premultiply(modelQ) // head in her own space
    if (!rested) { restHead.copy(headQ); rested = true } // first pose seen stands for straight ahead
    let lead = 0
    for (const { from } of pairs) { const w = from.enabled ? from.getEffectiveWeight() : 0; if (w > lead) { lead = w; moodClip = from.getClip().name } }
    const want = MOOD[moodClip] ?? {}
    let strength = 0
    for (const k of moodKeys) {
      const target = want[k] ?? 0
      mood[k] += (target - mood[k]) * (1 - Math.exp(-Math.max(dt, 0) * (target > mood[k] ? 14 : 6)))
      strength = Math.max(strength, mood[k])
    }
    const fight = e.focus * (1 - Math.min(1, strength * 1.4)) // a mood takes the place of the fighting look
    for (const k of moodKeys) if (k !== 'BrowTense') set(k, mood[k])
    set('Blink', e.blink)
    set('Focus', fight * 0.7)
    set('BrowTense', Math.max(fight * 0.35, mood.BrowTense))
    if (neck) {
      const a = aim(e)
      const wH = e.weight * (1 - T.MathUtils.smoothstep(a.off, HEAD_LET_GO[0], HEAD_LET_GO[1])) * (1 - 0.5 * e.focus) * (1 - Math.min(1, strength * 1.4))
      const ease = 1 - Math.exp(-Math.max(dt, 0) * 6)
      headTurn.yaw += (T.MathUtils.clamp(a.yaw, -HEAD_YAW, HEAD_YAW) * wH - headTurn.yaw) * ease
      headTurn.pitch += (T.MathUtils.clamp(a.pitch, -HEAD_PITCH, HEAD_PITCH) * wH - headTurn.pitch) * ease
      // the turn in the resting head's frame, carried into the world through the head as it stands
      qB.setFromAxisAngle(Y, headTurn.yaw).multiply(qA.setFromAxisAngle(X, -headTurn.pitch))
      model.getWorldQuaternion(qM).multiply(headQ).multiply(qA.copy(restHead).invert())
      qTurn.copy(qM).multiply(qB).multiply(qM.invert())
      turn(neck, NECK_SHARE)
      turn(head, 1 - NECK_SHARE)
    }
    const { yaw, pitch, off } = aim(e) // the eyes look from the turned head
    const k = e.weight * (1 - T.MathUtils.smoothstep(off, LET_GO[0], LET_GO[1]))
    const look = (v: number) => Math.min(EYE_MAX, Math.max(0, v)) * k
    set('LookLeft', look(yaw / EYE_YAW)); set('LookRight', look(-yaw / EYE_YAW))
    set('LookUp', look(pitch / EYE_PITCH)); set('LookDown', look(-pitch / EYE_PITCH))
  }
  // The small flying swords (src/qingswarm.ts) in the new design: the parts that make the jian's outline
  // (blade and champagne quillons, 1,948 triangles of its 11,000; the grip would make them longer than the old ones) merged into one geometry in the old small
  // sword's frame (hilt at the origin, tip 0.478 up +Y, the blade's flat facing Z), so the swarm's formations,
  // trails and gather-from-hilt shader work unchanged. Only shape: the swarm draws it in its own crystal light,
  // with no texture lines (its parts use several maps).
  const SMALL_TRIS = 500
  function smallSword(): { geometry: T.BufferGeometry; glowMap: null } | null {
    const jian = model.getObjectByName('Qingxiao_Sword'), h = model.getObjectByName('blade_hilt'), t = model.getObjectByName('blade_tip')
    if (!jian || !h || !t) return null
    model.updateMatrixWorld(true)
    const toJian = jian.matrixWorld.clone().invert()
    const hp = h.getWorldPosition(new T.Vector3()).applyMatrix4(toJian), tp = t.getWorldPosition(new T.Vector3()).applyMatrix4(toJian)
    const geos: T.BufferGeometry[] = []
    const along = tp.clone().sub(hp).normalize()
    let flat: T.Vector3 | null = null
    jian.traverse((o) => {
      const m = o as T.Mesh
      const part = (m.parent === jian ? m.name : m.parent?.name ?? '') + ' ' + m.name
      if (!m.isMesh || (m as T.SkinnedMesh).isSkinnedMesh || !/blade|quillon/i.test(part) || /fuller|tassel/i.test(part)) return
      const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone())
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k)
      if (!g.attributes.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2))
      g.morphAttributes = {}
      g.applyMatrix4(toJian.clone().multiply(m.matrixWorld))
      if (!flat && /blade/i.test(part)) flat = thinAxis(g.attributes.position as T.BufferAttribute, along)
      geos.push(g)
    })
    if (!geos.length) return null
    const merged = mergeGeometries(geos, false)
    if (!merged) return null
    const y = tp.clone().sub(hp), len = y.length(); y.normalize()
    const z = (flat ?? new T.Vector3(0, 0, 1)).clone().addScaledVector(y, -(flat ?? new T.Vector3(0, 0, 1)).dot(y)).normalize()
    const x = new T.Vector3().crossVectors(y, z)
    // Narrowed so one seen flat covers what the old small sword did (54 cm2), keeping the swarm to the video's
    // measure (work/xiao-kit): at full width the quillons doubled its cyan on screen (021-small-sword).
    const k = 0.478 / len, SLIM = 0.44, THIN = 0.6 // THIN: as thick as the old one (12 mm)
    const toSmall = new T.Matrix4().makeScale(SLIM, 1, THIN).multiply(new T.Matrix4().makeBasis(x, y, z).transpose()).scale(new T.Vector3(k, k, k)).multiply(new T.Matrix4().makeTranslation(-hp.x, -hp.y, -hp.z))
    merged.applyMatrix4(toSmall)
    // Up to 48 fly at once, so the outline is welded and cut down to about SMALL_TRIS triangles, then drawn
    // faceted (flat normals) like the cut crystal it is.
    merged.deleteAttribute('uv'); merged.deleteAttribute('normal')
    let shape = mergeVertices(merged, 1e-4)
    const tris = shape.index!.count / 3
    if (tris > SMALL_TRIS) shape = new SimplifyModifier().modify(shape, Math.max(0, shape.attributes.position.count - Math.round(SMALL_TRIS * 0.55)))
    const out = shape.index ? shape.toNonIndexed() : shape
    out.computeVertexNormals()
    out.setAttribute('uv', new T.BufferAttribute(new Float32Array(out.attributes.position.count * 2), 2))
    out.computeBoundingBox()
    out.name = 'Qingxiao_Frostblade_Small'
    return { geometry: out, glowMap: null }
  }
  // The direction the blade is thinnest across: of the two directions square to `along`, the one its
  // points spread least over (2x2 covariance in that plane).
  function thinAxis(pos: T.BufferAttribute, along: T.Vector3) {
    const u = new T.Vector3(1, 0, 0)
    if (Math.abs(u.dot(along)) > 0.9) u.set(0, 1, 0)
    u.addScaledVector(along, -u.dot(along)).normalize()
    const w = new T.Vector3().crossVectors(along, u), p = new T.Vector3(), c = new T.Vector3()
    for (let i = 0; i < pos.count; i++) c.add(p.fromBufferAttribute(pos, i))
    c.divideScalar(pos.count)
    let uu = 0, ww = 0, uw = 0
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).sub(c)
      const a = p.dot(u), b = p.dot(w)
      uu += a * a; ww += b * b; uw += a * b
    }
    const ang = 0.5 * Math.atan2(2 * uw, uu - ww) // the widest direction; the thin one is square to it
    return u.clone().multiplyScalar(-Math.sin(ang)).addScaledVector(w, Math.cos(ang)).normalize()
  }
  const small = smallSword()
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
        const clip = clips.get(name) ?? clips.get(STAND_IN[name] ?? '')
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
  function lock(dt: number, clip: string, serial: number, p: number, spin: number) {
    // Where a clip change or a strike's lunge carries a foot across the paving faster than a held foot can
    // follow, it is raised up to 6 cm so it steps there: the second strike's right foot otherwise skated at
    // 7-15 m/s for its first 0.12 s while the switch eased her legs to the new stance (027-plant-tune).
    legLock(dt, serial, p, plants.get(clip) ?? [], 0.121, spin, 0.06)
    // a clip change eases from the pose she was shown in, which is the held one
    // (not Hips: sync keeps its shown pose in the rig's space, and footLocks leaves it alone anyway)
    list.forEach((o, i) => { if (legs[i] && o !== hips) shownQ[i].copy(o.quaternion) })
  }

  // Whether the new jian is in her hand now: the GLB's extras.sword ranges (three keeps them as
  // clip.userData.sword) of the clip that weighs most. src/flysword.ts draws its trail only then.
  function held() {
    let best: T.AnimationAction | null = null, bw = 0.5
    for (const { to } of pairs) { const w = to.getEffectiveWeight(); if (w > bw) { bw = w; best = to } }
    if (!best) return false
    const r = clips.get(best.getClip().name)?.userData.sword as [number, number, string][] | undefined
    const t = best.time
    return !!r?.some(([a, b, k]) => k === 'hand' && t >= a + 0.02 && t <= b - 0.02)
  }

  return { model, sync, mixer, hilt, tip, ghost, face, small, lock, held }
}
