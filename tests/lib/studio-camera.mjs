// The stage's camera in Node: what apps/studio/mount/staging.ts puts together (the camera, what it frames, its commands)
// with a made-up cast, a mouse and a clock of its own. For tests/studio-camera.mjs.
import './studio-modules.mjs'
import * as T from 'three'

const heard = {}
globalThis.addEventListener = (type, fn) => (heard[type] = fn)
globalThis.removeEventListener = (type) => delete heard[type]
// The stage paints its backdrop on a canvas; nothing of it is looked at here.
const paint = new Proxy({}, { get: () => () => paint, set: () => true })
globalThis.document = {
  documentElement: { classList: { toggle() {} } },
  createElement: () => ({ getContext: () => paint }),
  getElementById: (id) => (id === 'st-picture' ? { checkVisibility: () => true } : null),
}
const { staging } = await import('../../apps/studio/mount/staging.ts')
const { moved } = await import('../../apps/studio/camera.ts')
const { commands } = await import('../../apps/studio/ui/commands.ts')
const { fixFrame, provideViewSize } = await import('../../packages/core/view-size.ts')

/** A character on a stand of its own; `clip`: what its clip adds to the view. */
const stand = (y, { elevation = 0, closeUp } = {}) => {
  const at = new T.Vector3(1.25, y, -2.5)
  return { at, head: () => y + 1.47, top: () => 1.7, size: { wide: 1.1 }, elevation: () => elevation, closeUp: () => closeUp && { point: at.clone().add(new T.Vector3(0.15, 1.2, 0.3)), ...closeUp } }
}
/** Who is on stage, and how it stands. */
export const CAST = {
  fighter: { hero: 0.7 },
  dummy: { hero: 0.7, dummy: true },
  boss: { boss: true, enemy: -2.2 },
  stand: { own: stand(300) },
  hovering: { own: stand(1.8) },
  /** A clip that lifts the camera for what lies on the ground, and three that bring a camera of their own. */
  lifted: { own: stand(300, { elevation: 0.5 }) },
  track: { own: stand(300, { elevation: 0.33, closeUp: { angle: 0.4, tilt: 0.3, distance32: 3.2 } }) },
  close: { own: stand(300, { elevation: 0.28, closeUp: { angle: 0.9 } }) },
  far: { own: stand(300, { elevation: 0.28, closeUp: { angle: -0.6, tilt: 1.3, fullDistance: true } }) },
  weapon: { weapon: true },
  room: { hero: 0.7, room: true },
  workshop: { workshop: true },
}

/** The stage with one of CAST on it, in a picture of `size`. */
export function rig(name = 'fighter', size = [1200, 675]) {
  // Each stage keeps its own commands: the table takes a name once.
  const own = new Map()
  commands.add = (...list) => list.forEach((c) => own.set(c.id, c))
  const who = CAST[name], canvas = { setAttribute() {}, setPointerCapture() {} }
  provideViewSize(() => ({ width: size[0], height: size[1] }))
  const turned = (y = 0) => {
    const it = new T.Group()
    it.rotation.y = y
    return it
  }
  const head = new T.Group(), holder = new T.Group(), spot = stand(300)
  head.position.set(0, 1.6, 0)
  const weapon = { at: new T.Vector3(0, 0, 70), size: { hilt: 0.7, tall: 2.29, wide: 0.5 }, holder }
  const stage = staging({
    host: { scene: new T.Scene(), canvas, lights: new Proxy({}, { get: (all, k) => (all[k] ??= new T.DirectionalLight()) }), pos: new T.Vector3(), target: new T.Vector3(0, 0, 3), head: () => head, hero: turned(who.hero), enemy: turned(who.enemy), solo() {}, dummy() {} },
    cast: { item: { id: name, box: [0, 1.7, 1.3] }, isBoss: () => !!who.boss, weaponOf: () => (who.weapon ? weapon : null), own: () => who.own ?? null, localOn: () => false, apart: () => !!(who.own || who.weapon), stand: weapon, local: {}, playable: new Set(), lift: (y) => (weapon.at.y = y), ground() {} },
    environment: undefined,
    workshop: { on: () => !!who.workshop, spot: { ...spot, lift() {}, ground() {} } },
    room: () => !!who.room,
  })
  if (who.dummy) stage.dummy.set(true)
  if (who.weapon) stage.clean()
  const { cam } = stage, eye = new T.Vector3(), target = new T.Vector3()
  const hears = { ...heard }, event = (type, more) => hears[type]({ target: canvas, pointerId: 1, stopPropagation() {}, preventDefault() {}, ...more })
  return {
    ...stage, eye, target, moved, commands: own, holder, fixFrame,
    /** `n` pictures, 1/60 s apart. */
    draw(n = 1) {
      for (let i = 0; i < n; i++) cam.frame(1 / 60, eye, target, {})
      return [...eye.toArray(), ...target.toArray()]
    },
    /** The mouse pressed, moved by each [dx, dy] in turn, with `n` pictures after each, and let go. */
    drag(steps, more = {}, n = 0) {
      let x = 600, y = 300
      event('pointerdown', { button: 0, clientX: x, clientY: y, ...more })
      for (const [dx, dy] of steps) event('pointermove', { clientX: (x += dx), clientY: (y += dy), ...more }), this.draw(n)
      event('pointerup', { clientX: x, clientY: y, ...more })
    },
    wheel: (deltaY) => event('wheel', { deltaY }),
    run: (id, args) => own.get(id).run(args),
  }
}
