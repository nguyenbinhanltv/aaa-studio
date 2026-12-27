// The stage's camera in Node: what apps/studio/mount/staging.ts puts together (the camera, what it frames, its commands)
// with a made-up cast, a mouse and a clock of its own; with `practice`, also the Training room's way to put the item away
// and bring it back (apps/studio/mount/room.ts). For tests/studio-camera.mjs.
import './studio-modules.mjs'
import { registerHooks } from 'node:module'
import * as T from 'three'

const heard = {}
globalThis.addEventListener = (type, fn) => (heard[type] = fn)
globalThis.removeEventListener = (type) => delete heard[type]
// The stage paints its backdrop on a canvas, and the room lays out its cards; nothing of either is looked at here.
const paint = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => '' : paint), set: () => true, apply: () => paint })
globalThis.Node = class {}
globalThis.document = {
  documentElement: { classList: { toggle() {}, add() {}, remove() {} } },
  createElement: () => paint, createElementNS: () => paint, createTextNode: () => paint,
  addEventListener() {},
  querySelector: () => null,
  getElementById: (id) => (id === 'st-picture' ? { checkVisibility: () => true } : null),
}
// What the build gives a page: its address, its storage, the packages.
globalThis.location = new URL('http://localhost/studio?project=harbour')
globalThis.localStorage = { getItem: () => null, setItem() {} }
// The panels are never drawn again.
globalThis.requestAnimationFrame = () => 1
registerHooks({
  load(url, ctx, next) {
    const m = next(url, ctx)
    return url.includes('/apps/studio/') && m.source ? { ...m, source: String(m.source).replaceAll('import.meta.env', '({ STUDIO_PACKAGES: [] })') } : m
  },
})
const { staging } = await import('../../apps/studio/mount/staging.ts')
const { practiceRoom } = await import('../../apps/studio/mount/room.ts')
const { practice: practiceRun } = await import('../../apps/studio/arenas/practice.ts')
const { signal } = await import('../../apps/studio/ui/store.ts')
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

/** The stage with one of CAST on it, in a picture of `size`; `practice`: its project has a Training room (`enter`, `leave`);
 *  `plays`: the source of the effect that plays; `placed`: those placed on items; `zooms`: whether the stage of the project can
 *  be seen without perspective. */
export function rig(name = 'fighter', size = [1200, 675], { practice = false, plays = () => '', placed = () => [], zooms = true } = {}) {
  // Each stage keeps its own commands: the table takes a name once.
  const own = new Map()
  commands.add = (...list) => list.forEach((c) => own.set(c.id, c))
  let who = CAST[name], room = null
  const canvas = { setAttribute() {}, setPointerCapture() {} }
  provideViewSize(() => ({ width: size[0], height: size[1] }))
  const turned = (y = 0) => {
    const it = new T.Group()
    it.rotation.y = y
    return it
  }
  const head = new T.Group(), holder = new T.Group(), spot = stand(300)
  head.position.set(0, 1.6, 0)
  const weapon = { at: new T.Vector3(0, 0, 70), size: { hilt: 0.7, tall: 2.29, wide: 0.5 }, holder }
  const host = { zooms, scene: new T.Scene(), canvas, lights: new Proxy({}, { get: (all, k) => (all[k] ??= new T.DirectionalLight()) }), pos: new T.Vector3(), target: new T.Vector3(0, 0, 3), head: () => head, hero: turned(who.hero ?? (practice ? 0.7 : 0)), enemy: turned(who.enemy), solo() {}, dummy() {}, opponent() {} }
  const cast = { item: { id: name, box: [0, 1.7, 1.3] }, isBoss: () => !!who.boss, weaponOf: () => (who.weapon ? weapon : null), own: () => who.own ?? null, localOn: () => false, apart: () => !!(who.own || who.weapon), stand: weapon, local: {}, playable: new Set(), lift: (y) => (weapon.at.y = y), ground() {} }
  const stage = staging({
    host, cast,
    environment: undefined,
    workshop: { on: () => !!who.workshop, spot: { ...spot, lift() {}, ground() {} } },
    room: () => !!who.room || !!room?.on(),
    effects: () => ({ vfx: { state: () => ({ src: plays() }) }, placed: { api: { placed } } }),
  })
  if (who.dummy) stage.dummy.set(true)
  if (who.weapon) stage.clean()
  const { cam } = stage
  if (practice) {
    const ws = signal('animation'), go = (id) => (ws.set(id), room.dress())
    room = practiceRoom({
      session: { project: { id: 'harbour' }, stage: {}, caps: { practice: { opponents: [['still', '', '']], fighters: [] } }, own() {} },
      sh: { ws, section() {}, transport: paint, pop: () => undefined },
      cast: { ...cast, get item() { return cast.item }, find: () => cast.item, show() {}, fighterOf: new Map(), playable: new Map() },
      host: { boss: { show() {} }, dummy() {} }, dummy: stage.dummy, onStage: signal(name),
      stage: { clean: stage.clean, cut: () => cam.cut(), workshop: () => false },
      panel: { picture: () => undefined, backdrop: paint, fight: [] },
      open: { choose() {}, workspace() {}, why: () => undefined, needFight: async () => {} },
      run: () => ({ cam, sync() {} }),
    })
    stage.enter = () => go('arena')
    stage.leave = () => go('animation')
    /** The fight from here, left for `to` by the rail (apps/studio/arenas/practice.ts). */
    stage.fight = async (to) => {
      const fight = practiceRun({
        stage: paint, practice: { host, opponents: [], fighters: [], enter() {}, leave() {}, capture() {} }, shell: paint, cam, tl: paint,
        item: () => cast.item.id, choose: () => cam.again(), looped: () => null, loop() {}, sync() {}, against: () => '', prepareFighter: async () => undefined,
        snapshot: () => ({ ws: ws.peek(), view: cam.state() }), restore: async (s) => s.view && cam.restore(s.view),
      })
      await fight.enter()
      go(to)
      await fight.leave()
    }
    /** Another item, as apps/studio/mount/onstage.ts puts it on. */
    stage.choose = (id) => {
      who = CAST[id]
      cast.item = { ...cast.item, id }
      cam.again()
      room.dress()
      stage.clean()
      cam.again()
    }
  }
  const eye = new T.Vector3(), target = new T.Vector3(), lens = { fov: 35 }
  // Where the mouse is.
  let x = 600, y = 300
  const hears = { ...heard }, event = (type, more) => hears[type]({ target: canvas, pointerId: 1, stopPropagation() {}, preventDefault() {}, ...more })
  return {
    ...stage, eye, target, lens, moved, commands: own, holder, fixFrame,
    /** `n` pictures, 1/60 s apart. */
    draw(n = 1) {
      for (let i = 0; i < n; i++) cam.frame(1 / 60, eye, target, lens)
      return [...eye.toArray(), ...target.toArray()]
    },
    /** The mouse pressed, moved by [dx, dy], and let go; `drag` all of it, by each [dx, dy] in turn with `n` pictures after it. */
    press: (more = {}) => event('pointerdown', { button: 0, clientX: (x = 600), clientY: (y = 300), ...more }),
    move: (dx, dy, more = {}) => event('pointermove', { clientX: (x += dx), clientY: (y += dy), ...more }),
    release: (more = {}) => event('pointerup', { clientX: x, clientY: y, ...more }),
    drag(steps, more = {}, n = 0) {
      this.press(more)
      for (const [dx, dy] of steps) this.move(dx, dy, more), this.draw(n)
      this.release(more)
    },
    wheel: (deltaY) => event('wheel', { deltaY }),
    run: (id, args) => own.get(id).run(args),
  }
}
