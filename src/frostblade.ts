// Qingxiao Frostblade (milestone 8, behind ?xiao=frostblade): the new model and its 46 clips from
// work/xiao-kit/m8 (root travel taken out, given back to the game as lungeVelocity in
// qingxiao-frostblade-events.json). The old rig keeps running hidden: it holds the fight logic,
// the clip bank and every fade. Each frame this copies the time and weight of every old action
// onto the same clip of the new model, so the new body plays exactly what the game asks for.
// Its sword follows the clip (shown and hidden by the clip's scale); the old sword stays hidden.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export const FROSTBLADE = typeof location !== 'undefined' && new URLSearchParams(location.search).get('xiao') === 'frostblade'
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
  let age = Infinity, primed = false

  function sync(dt = 0, switchBase = -1, snap = false) {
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
    const ease = !!sword && !!socket && (switching || age + Math.max(dt, 0) < MAX)
    if (ease) {
      model.updateMatrixWorld(true)
      pureSock.copy(socket!.matrixWorld)
    }
    root.updateMatrix()
    toRig()
    if (switching) {
      let legT = 0
      list.forEach((o, i) => {
        const q = offQ[i].copy(o.quaternion).invert().premultiply(shownQ[i])
        if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w)
        offP[i].subVectors(shownP[i], o.position)
        const tq = (2 * Math.acos(Math.min(1, q.w))) / RATE, tp = offP[i].length() / SLIDE
        offT[i] = T.MathUtils.clamp(Math.max(tq, tp), switchBase, MAX)
        if (legs[i]) legT = Math.max(legT, offT[i])
      })
      list.forEach((_, i) => { if (legs[i]) offT[i] = legT })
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
    if (ease && sword!.getWorldPosition(wp).distanceTo(wp.clone().setFromMatrixPosition(pureSock)) < 0.2) {
      model.updateMatrixWorld(true)
      carry.copy(socket!.matrixWorld).multiply(inv.copy(pureSock).invert()).multiply(sword!.matrixWorld)
      carry.premultiply(inv.copy(sword!.parent!.matrixWorld).invert())
      carry.decompose(sword!.position, sword!.quaternion, sc)
      sword!.scale.copy(sc)
    }
    primed = true
  }

  // Trails and hit effects follow the new jian (src/main.ts reads these through the avatar).
  const blade = model.getObjectByName('Qingxiao_Sword')!
  const hilt = blade.getObjectByName('blade_hilt')!, tip = blade.getObjectByName('blade_tip')!
  return { model, sync, mixer, hilt, tip }
}
