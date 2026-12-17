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
  model.traverse((m) => {
    if ((m as T.Mesh).isMesh) {
      m.castShadow = true
      m.frustumCulled = false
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

  function sync() {
    for (const { from, to } of pairs) {
      const w = from.enabled ? from.getEffectiveWeight() : 0
      to.setEffectiveWeight(w)
      const d = to.getClip().duration
      to.time = from.getClip().name === to.getClip().name ? Math.min(from.time, d) : (from.time / from.getClip().duration) * d
    }
    mixer.update(0)
  }

  return { model, sync, mixer }
}
