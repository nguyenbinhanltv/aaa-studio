// The crane on the quay: no skeleton and no clip, two moves on the game's clock. Where everything stands is worked out
// from the second of the move, so the same frame is the same picture each time.
import * as T from 'three'
import type { EffectsCapability, Fx } from '../../../packages/project-api/effects'
import { say } from '../../../packages/project-api/words'
import type { SoundKey } from './sounds'

const HERE = 'projects/harbour/content/crane.ts'
/** One layer of each kind the Skill tab knows: a checked name, a shader's uniforms, a pool's geometry, the camera shake; and
 *  the shader to tune, whose `fade` can be held. */
const list: NonNullable<EffectsCapability['layers']>['list'] = [
  { id: 'lamp', name: say('Lamp', 'Đèn'), hint: say('The cone of light under the jib', 'Nón sáng dưới cần'), named: [{ name: 'crane_lamp', kind: 'object', file: HERE }] },
  { id: 'dust', name: say('Dust', 'Bụi'), hint: say('The ring on the ground when the crate lands', 'Vòng bụi trên đất khi thùng chạm'), uniforms: ['fade', 'tint', 'thick'] },
  { id: 'sparks', name: say('Sparks', 'Tia lửa'), hint: say('What flies off the winch', 'Tia bắn ra từ tời'), pool: 'crane_sparks', named: [{ name: 'winch_sparks', kind: 'geometry', file: HERE }] },
  { id: 'shake', name: say('Camera shake', 'Rung camera'), hint: say('How much the landing shakes the camera', 'Mức rung camera khi thùng chạm đất'), shake: true },
]
export const LAYERS: EffectsCapability['layers'] = {
  list,
  tune: {
    layer: 'dust', title: say('Dust', 'Bụi'), none: say('No dust in the scene.', 'Không có bụi trong cảnh.'),
    fields: [
      { key: 'tint', uniform: 'tint', label: 'tint (r g b)', kind: 'rgb' },
      { key: 'thick', uniform: 'thick', label: 'thick', kind: 'number', min: 0, max: 2, step: 0.05 },
    ],
    hold: { uniform: 'fade', label: say('Hold the fade', 'Giữ độ mờ'), reset: say('Give it back', 'Trả lại'), title: say('Hold how far the dust has faded', 'Giữ độ mờ của bụi') },
  },
}
const LONG = 1.6, LANDS = 0.9, TOP = 1.7, SPARKS = 24

export function crane(scene: T.Scene) {
  const paint = new T.MeshStandardMaterial({ name: 'crane_paint', color: 0xc8542e, roughness: 0.6 }), wood = new T.MeshStandardMaterial({ name: 'crane_wood', color: 0x8a6a45, roughness: 0.9 })
  const group = new T.Group()
  group.name = 'crane'
  const box = (name: string, [w, h, d]: number[], [x, y, z]: number[], material: T.Material) => {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), material)
    mesh.name = name
    mesh.position.set(x, y, z)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  box('crane_foot', [0.7, 0.12, 0.7], [-0.6, 0.06, 0], paint)
  box('crane_mast', [0.16, 2.3, 0.16], [-0.6, 1.2, 0], paint)
  box('crane_jib', [1.6, 0.12, 0.12], [0.05, 2.3, 0], paint)
  const cable = box('crane_cable', [0.02, 1, 0.02], [0.6, 0, 0], paint), crate = box('crane_crate', [0.5, 0.4, 0.5], [0.6, 0.2, 0], wood)

  // What only the moves show.
  const glow = { transparent: true, depthWrite: false, blending: T.AdditiveBlending }
  const lamp = new T.Mesh(new T.ConeGeometry(0.7, 2.2, 32, 1, true), new T.MeshBasicMaterial({ name: 'crane_lamp', color: 0xffd58a, side: T.DoubleSide, ...glow }))
  lamp.name = 'crane_lamp'
  lamp.position.set(0.6, 1.12, 0)
  const dust = new T.Mesh(new T.RingGeometry(0.35, 0.5, 48), new T.ShaderMaterial({
    name: 'crane_dust', side: T.DoubleSide, ...glow, uniforms: { fade: { value: 0 }, tint: { value: new T.Color(0.75, 0.68, 0.58) }, thick: { value: 1 }, drift: { value: new T.Vector2() } },
    vertexShader: 'uniform vec2 drift;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position+vec3(drift,0.),1.);}',
    fragmentShader: 'uniform float fade,thick;uniform vec3 tint;void main(){gl_FragColor=vec4(tint,1.)*fade*thick;}',
  }))
  dust.name = 'crane_dust'
  dust.rotation.x = -Math.PI / 2
  dust.position.set(0.6, 0.02, 0)
  const sparks = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(SPARKS * 3), 3)), new T.PointsMaterial({ name: 'crane_sparks', color: 0xffb35c, size: 0.05, ...glow }))
  sparks.name = 'crane_sparks'
  sparks.geometry.name = 'winch_sparks'
  sparks.frustumCulled = false
  const shown = [lamp, dust, sparks]
  group.add(...shown)
  scene.add(group)

  let move: 'raise' | 'drop' | null = null, at = 0
  function pose() {
    const u = Math.min(1, at / LANDS), high = move === 'raise' ? TOP * u * u * (3 - 2 * u) : move === 'drop' ? TOP * (1 - u * u) : 0
    crate.position.y = 0.2 + high
    cable.scale.y = 1.9 - high
    cable.position.y = 2.3 - cable.scale.y / 2
    for (const o of shown) o.visible = !!move
    if (!move) return
    lamp.material.opacity = 0.25 * Math.sin((Math.PI * at) / LONG)
    const after = Math.max(0, at - LANDS) / (LONG - LANDS)
    dust.material.uniforms.fade.value = move === 'drop' && at >= LANDS ? 0.6 * (1 - after) : 0
    dust.scale.setScalar(1 + 2 * after)
    const point = sparks.geometry.getAttribute('position')
    for (let i = 0; i < SPARKS; i++) {
      const age = (at * 2 + i / SPARKS) % 1, way = i * 2.4
      point.setXYZ(i, -0.6 + Math.cos(way) * 0.5 * age, 2.3 - 0.9 * age * age, Math.sin(way) * 0.5 * age)
    }
    point.needsUpdate = true
  }
  pose()
  return {
    start(which: 'raise' | 'drop') {
      ;[move, at] = [which, 0]
      pose()
    },
    tick(step: number) {
      if (!move || !step) return
      at += step
      if (at >= LONG) move = null
      pose()
    },
  }
}

export function craneMoves(it: ReturnType<typeof crane>, play: (sound: SoundKey) => void): Fx[] {
  return [
    { id: 'raise', name: say('Raises the crate', 'Nhấc thùng'), how: say('The winch pulls the crate up', 'Tời kéo thùng lên'), lasts: LONG, steps: [[0, () => (it.start('raise'), play('winch'))]] },
    { id: 'drop', name: say('Drops the crate', 'Thả thùng'), how: say('The crate falls and lands', 'Thùng rơi xuống đất'), lasts: LONG, steps: [[0, () => it.start('drop')], [LANDS, () => play('crate')]] },
  ]
}
/** Which move plays a sound, for the sound library. */
export const CRANE_SOUNDS: [move: string, sound: SoundKey][] = [[say('Raises the crate', 'Nhấc thùng'), 'winch'], [say('Drops the crate', 'Thả thùng'), 'crate']]
