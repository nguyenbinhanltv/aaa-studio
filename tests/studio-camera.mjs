// The stage's camera in Node (apps/studio/camera.ts, apps/studio/mount/staging.ts), no build and no browser:
//   node tests/studio-camera.mjs
// Everyone who can stand on stage is looked at: a fighter, alone and with the dummy out, a boss, a character on a stand, one
// that hovers, clips that lift the camera or bring one of their own, a weapon on its turntable, the Training room's stand-in
// and the workshop's character (tests/lib/studio-camera.mjs).
//   shots   The three shots, on their way to each other, dragged, zoomed, by key, from a link (also cam=0,0,1), and with
//           two side by side, give the eye and the target of tests/fixtures/studio-camera.json to the last digit. The
//           numbers were taken on commit 2c45270d, before the exact sides
//   sides   The five exact views stand within 0.002 rad of front 0°, right -90°, left +90°, behind 180° and above 89.9°,
//           from the figure's own front, in every one of those cases; above has the front at the lower edge. The picture
//           goes there the shorter way round, and it stays as close, and close to the same point, as it was
//   held    Zooming keeps the name of an exact view, turning ends it; another item keeps it. "Turn" on a weapon
//           ends it, as the weapon turns away under a still camera. Every drag looks down to 89.9°
//   all     "0" shows all of the figure and leaves the angle as the picture had it
//   dragged Shift and drag, or the middle button, moves the picture: what lies as deep as the point looked at stays under
//           the mouse, 200 px within 2, from 0.4 m, 1 m and 4 m, from the side, above and below, in a clip with a camera
//           of its own, and while the picture has the fixed size; two hundred steps of 1 px are one of 200. Pressing alone
//           changes nothing, the right button turns, Alt+Shift and an arrow moves by a tenth of the picture
//   close   "Close to" goes to a point from the side the picture is seen from; a narrow picture shows as much as a square
//   room    The Training room puts the item away and shows its stand-in: a portrait, or a place close to the item (moved
//           by hand, "Close to", an exact side of the portrait), shows all of the stand-in from the same side, and comes
//           back with the item unless another angle was chosen there, also from a fight left straight for another
//           workspace. A place on the stand-in, or on the item before, is not taken to another figure
//   agent   What an agent's pictures ask of it (HU6). Round: any angle from the figure's own front, of all of it, its head or
//           a place, in every one of those cases. Lent: meanwhile a note, a link and the mouse have the user's view, and
//           given back the picture goes on as if nothing had been, also from the middle of its way or turning by itself. A
//           view the user asks for meanwhile gives it back first, and theirs stays. A mouse button pressed before it or
//           meanwhile moves the picture from there on. Lent for the place the user sees too, it can stay where it went, and
//           turns on from there; from a spot it does not
//           Spot: six numbers from the item's ground point and its front, given back in a window of another size, with the
//           dummy out, on another height or to a weapon that was turned, put eye and target where they were
//   hands   A hand is seen square to its palm and whole, from the tip of its fingers to the wrist, on skeletons with the names
//           of the kit, the VRM standard, Mixamo and VRoid, with fingers and without, in a T-pose, with the arm down, before
//           the belly, folded back along the forearm and with the palm down; never through the body, and in a narrow
//           picture too. The fingers say how it lies where the rest pose does not
//   flat    Without perspective (HU22) the camera stands 24 times as far away on the same line and draws 24 times as large, its
//           planes with it; the spot, the link and every move are those of the picture with perspective, in every one of
//           those cases. Where it cannot be, nothing moves
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { CAST, rig } from './lib/studio-camera.mjs'

const { sin, cos, asin, atan2, abs, max, PI, hypot } = Math
const say = (...a) => console.log('  ' + a.join(' '))
/** An angle between -180° and 180°. */
const near0 = (a) => atan2(sin(a), cos(a))
/** From where the picture is seen: round from +z, and up. */
const from = ({ eye, target }) => {
  const [x, y, z] = eye.clone().sub(target).toArray(), far = hypot(x, y, z)
  return { round: atan2(x, z), up: asin(y / far), far }
}
/** Until the picture has arrived. */
const arrive = (r) => r.draw(300)

// ---- shots ----------------------------------------------------------------------------------------------------------
/** As apps/studio/mount/statehost.ts opens a link. */
function link(r, shot, [yaw, pitch, zoom], near) {
  r.cam.setShot(shot)
  r.cam.restore({ shot, yaw, pitch, zoom, near })
  r.cam.cut()
}
const VIEWS = {
  'whole body': (r) => r.cam.setShot('full'),
  portrait: (r) => r.cam.setShot('portrait'),
  behind: (r) => r.cam.setShot('back'),
  'from the whole body to the portrait': (r) => (r.draw(), r.cam.setShot('portrait'), r.draw(6)),
  'from the portrait to behind': (r) => (r.cam.setShot('portrait'), r.draw(), r.cam.setShot('back'), r.draw(6)),
  dragged: (r) => (r.draw(), r.drag([[120, 40], [-31, 9]]), r.draw(99)),
  'from below': (r) => (r.draw(), r.drag([[0, -400]]), r.draw(99)),
  'zoomed out': (r) => (r.draw(), r.wheel(600), r.draw(99)),
  'by keys': (r) => (r.draw(), r.cam.step(-1, 1, 1), r.draw(99)),
  'cam=0,0,1': (r) => link(r, 'full', [0, 0, 1]),
  'shot=portrait&cam=-1.2,1.25,1.7': (r) => link(r, 'portrait', [-1.2, 1.25, 1.7]),
  'cam=0.31,0.15,1&near=0.31,1.12,0.2,0.9': (r) => link(r, 'full', [0.31, 0.15, 1], [0.31, 1.12, 0.2, 0.9]),
  'two side by side': (r) => r.cam.beside(1.4),
}
{
  const was = JSON.parse(readFileSync(new URL('fixtures/studio-camera.json', import.meta.url), 'utf8')), now = {}
  const look = (name, who, view, size) => {
    const r = rig(who, size)
    VIEWS[view](r)
    now[`${name}: ${view}`] = r.draw()
  }
  for (const who of Object.keys(CAST)) for (const view of Object.keys(VIEWS)) look(who, who, view)
  for (const view of ['whole body', 'behind']) look('stand, a tall picture', 'stand', view, [500, 900])
  // On Windows x64 the untouched camera at 23e47731 gives this exact second pair on Node 24.14, 24.22 and 26.6.
  // Only accept this pair together. The other 946 coordinates and the original fixture remain exact.
  const dragged = 'lifted: dragged'
  if (process.platform === 'win32' && process.arch === 'x64' && now[dragged][0] === -0.38733370865868855) {
    assert.deepEqual([was[dragged][0], was[dragged][2]], [-0.38733370865868877, -0.6027680040496366])
    was[dragged][0] = -0.38733370865868855
    was[dragged][2] = -0.602768004049637
  }
  assert.deepEqual(now, was, 'a shot, a drag or a link from before shows something else')
  say(`shots: ${Object.keys(was).length} views as they were`)
}

// ---- sides ----------------------------------------------------------------------------------------------------------
const TOP = (89.9 * PI) / 180
const SIDES = { front: [0, 0], right: [-PI / 2, 0], left: [PI / 2, 0], behind: [PI, 0], above: [0, TOP] }
/** Which way each of them looks. The weapon has been turned on its turntable. */
const FRONT = { fighter: 0.7, dummy: 0.7, boss: -2.2, room: 0.7, weapon: 0.9 }
const stage = (who, size) => {
  const r = rig(who, size)
  if (who === 'weapon') r.holder.rotation.y = 0.9
  return r
}
const right = (r, who, side, what = '') => {
  const { round, up } = from(r), [yaw, pitch] = SIDES[side],
    off = [near0(round - (FRONT[who] ?? 0) - yaw), up - pitch].map((x) => +x.toFixed(5))
  assert(off.every((x) => abs(x) < 0.002), `${who}, ${side}${what}: ${off} rad beside it`)
  assert.deepEqual([r.cam.shot, r.moved()], [side, false], `${who}, ${side}${what}: its name`)
}
for (const who of Object.keys(CAST))
  for (const side of Object.keys(SIDES)) {
    const r = stage(who)
    r.draw()
    r.cam.side(side)
    arrive(r)
    right(r, who, side)
    // The whole figure, about its middle.
    const { low, high } = r.subject.box()
    assert(r.target.y > low && r.target.y < high && abs(r.target.x - r.subject.at.x) + abs(r.target.z - r.subject.at.z) < 1e-6, `${who}, ${side}: about ${r.target.toArray()}`)
    // From a link, at once.
    const s = r.cam.state(), again = stage(who)
    link(again, s.shot, [s.yaw, s.pitch, s.zoom], s.near)
    again.draw()
    right(again, who, side, ' from its link')
  }
say(`sides: ${Object.keys(CAST).length} figures from ${Object.keys(SIDES).length} sides`)
{
  // The shorter way, from every shot and from a view turned round and round, and out of a clip's own camera.
  for (const who of ['fighter', 'dummy', 'stand', 'lifted', 'track', 'weapon'])
    for (const shot of ['full', 'portrait', 'back', 'left', 'behind'])
      for (const turns of [0, 2.4, 31])
        for (const side of [...Object.keys(SIDES), 'full', 'back']) {
          // A shot goes to the clip's own camera at once, as it always did.
          if (who === 'track' && side === 'full') continue
          const r = stage(who)
          r.cam.setShot(shot)
          if (turns) r.cam.restore({ ...r.cam.state(), yaw: r.cam.state().yaw + turns })
          r.draw()
          const start = from(r).round, exact = SIDES[side] || SIDES[shot]
          if (SIDES[side]) r.cam.side(side)
          else r.cam.setShot(side)
          let at = start, way = 0
          for (let i = 0; i < 300; i++) {
            r.draw()
            const now = from(r).round
            way += abs(near0(now - at))
            at = now
          }
          // A shot after a shot goes back all the turns that were made, as it always did.
          if (exact) assert(way < abs(near0(at - start)) + 1e-3, `${who}, ${shot} turned by ${turns} to ${side}: ${way.toFixed(2)} rad round for ${near0(at - start).toFixed(2)}`)
        }
  say('sides: the shorter way round')

  // As close as it was: zoomed, close to a point, and from the portrait the head.
  const r = rig('stand')
  r.wheel(-500)
  arrive(r)
  const far = from(r).far
  r.cam.side('left')
  arrive(r)
  assert(abs(from(r).far - far) < 1e-6, 'an exact view undoes the zoom')
  link(r, 'full', [0.4, 0.2, 1], [0.3, 1.1, 0.2, 0.8])
  arrive(r)
  const point = r.target.clone()
  r.cam.side('behind')
  arrive(r)
  assert(r.target.distanceTo(point) < 1e-6 && abs(from(r).far - 0.8) < 1e-6, 'an exact view leaves the point the picture was close to')
  right(r, 'stand', 'behind', ' close to a point')
  const p = rig('stand')
  p.cam.setShot('portrait')
  arrive(p)
  const head = p.target.clone(), back = from(p).far
  p.cam.side('right')
  arrive(p)
  assert(p.target.distanceTo(head) < 1e-6 && abs(from(p).far - back) < 1e-6, 'an exact view of the portrait leaves the head')
  right(p, 'stand', 'right', ' of the head')
  say('sides: as close as before')
}

// ---- held -----------------------------------------------------------------------------------------------------------
{
  const r = rig('stand')
  r.cam.side('left')
  r.wheel(300)
  assert.deepEqual([r.cam.shot, r.moved()], ['left', false], 'zoomed')
  r.cam.again()
  arrive(r)
  right(r, 'stand', 'left', ' for another item')
  assert.equal(r.cam.state().zoom, 1, 'another item keeps the zoom')
  const { round } = from(r)
  r.drag([[10, 0]])
  assert.equal(r.moved(), true, 'a turned picture still has the name of the exact view')
  arrive(r)
  assert(abs(near0(from(r).round - round + 0.08)) < 1e-6, 'a drag of an exact view jumps')
  r.cam.again()
  assert.deepEqual([r.cam.shot, r.moved()], ['full', false], 'another item after an exact view was turned')
  for (const shot of ['full', 'portrait', 'back']) {
    r.cam.setShot(shot)
    r.drag([[90, 12]])
    r.cam.again()
    assert.deepEqual([r.cam.shot, r.moved()], [shot, false], 'another item goes back to the shot')
  }
  // Looking down: with the mouse and by key, also in a clip that lifts the camera itself.
  for (const who of ['stand', 'lifted', 'track'])
    for (const down of [(r) => r.drag([[0, 900]]), (r) => { for (let i = 0; i < 12; i++) r.cam.step(0, 1, 0) }]) {
      const r = rig(who)
      r.draw()
      down(r)
      arrive(r)
      assert(abs(from(r).up - TOP) < 1e-4, `${who}: looks down by ${((from(r).up * 180) / PI).toFixed(1)}° at most`)
    }
  // "Turn": a character's camera goes round it; a weapon turns by itself and the camera stands still, so it sees the
  // weapon from another side with every frame.
  for (const who of ['stand', 'weapon']) {
    const r = stage(who)
    r.cam.spin = true
    r.draw(20)
    r.cam.side('front')
    assert.equal(r.cam.spin, false, who + ': an exact view goes on turning')
    arrive(r)
    if (who === 'weapon') FRONT.weapon = r.holder.rotation.y
    right(r, who, 'front', ' after Turn')
    const eye = r.eye.clone(), turned = r.holder.rotation.y
    r.cam.spin = true
    r.draw(60)
    assert.deepEqual([r.moved(), r.eye.distanceTo(eye) > 0.1, r.holder.rotation.y > turned], who === 'weapon' ? [true, false, true] : [true, true, false], who + ': Turn from an exact view')
  }
  say('held: zoomed, for another item, turned, looking down, Turn')
}

// ---- all ------------------------------------------------------------------------------------------------------------
for (const who of Object.keys(CAST))
  for (const [name, go] of Object.entries({
    'the whole body': () => {},
    'the portrait': (r) => r.cam.setShot('portrait'),
    'a point': (r) => link(r, 'full', [2.4, 0.5, 0.7], [0.3, 1.1, 0.2, 0.8]),
    'behind, zoomed': (r) => (r.cam.setShot('back'), r.wheel(-700)),
    'an exact side, close': (r) => link(r, 'left', [PI / 2, 0, 0.5], [0.3, 1.1, 0.2, 0.8]),
    dragged: (r) => (r.draw(), r.drag([[300, 80]])),
  })) {
    const r = rig(who)
    go(r)
    arrive(r)
    const was = from(r), named = r.moved() ? '' : r.cam.shot
    r.cam.all()
    r.draw()
    const cut = from(r)
    arrive(r)
    const now = from(r), whole = rig(who)
    whole.cam.setShot('front')
    arrive(whole)
    const say = `${who}, all of it after ${name}`
    assert(abs(near0(now.round - was.round)) < 1e-6 && abs(now.up - was.up) < 1e-6, `${say}: ${near0(now.round - was.round)}, ${now.up - was.up} rad beside where it was`)
    assert(abs(near0(cut.round - was.round)) < 1e-6 && abs(cut.up - was.up) < 1e-6, `${say}: turns on its way`)
    assert(abs(now.far - from(whole).far) < 1e-6 && r.target.distanceTo(whole.target) < 1e-6, `${say}: ${now.far} m from ${r.target.toArray()}, not all of it`)
    if (named === 'left' || named === 'back') assert.deepEqual([r.cam.shot, r.moved()], [named, false], say + ': its name')
  }
say('all: from the side it was seen from')

// ---- dragged --------------------------------------------------------------------------------------------------------
/** Where `p` is in a picture `tall` px high: px to the right of its middle and down. */
function at(r, p, tall) {
  const { round, up } = from(r), d = p.clone().sub(r.eye).toArray(),
    along = (v) => v[0] * d[0] + v[1] * d[1] + v[2] * d[2],
    px = tall / (2 * Math.tan(PI / 12)) / along([-sin(round) * cos(up), -sin(up), -cos(round) * cos(up)])
  return [along([cos(round), 0, -sin(round)]) * px, -along([-sin(round) * sin(up), cos(up), -cos(round) * sin(up)]) * px]
}
const SHIFT = { shiftKey: true }, HERE = [0.21, 1.13, -0.08]
const FROM = { side: [0.35, 0.06], above: [2.4, TOP], below: [-1.9, -0.35] }
/** The picture `far` metres from a point of the figure, or, from 4 m, of the shot itself with what a clip adds. */
function away(who, far, [yaw, pitch], size) {
  const r = rig(who, size)
  if (far < 4) link(r, 'full', [yaw, pitch, 1], [...HERE, far])
  else {
    link(r, 'full', [yaw, pitch, 1])
    arrive(r)
    // A clip's own camera may come no nearer than it does: the zoom goes on from where it is.
    r.cam.restore({ ...r.cam.state(), zoom: far / from(r).far })
  }
  arrive(r)
  assert(abs(from(r).far - far) < 0.02, `${who}: ${from(r).far} m away, not ${far}`)
  return r
}
{
  let views = 0
  for (const who of Object.keys(CAST))
    for (const far of [0.4, 1, 4])
      for (const [name, angle] of Object.entries(FROM)) {
        const say = `${who}, ${far} m from ${name}`, still = away(who, far, angle), was = still.draw(), state = still.cam.state()
        for (const more of [SHIFT, { button: 1 }]) still.drag([[0, 0]], more)
        assert.deepEqual([still.draw(), still.cam.state()], [was, state], say + ': pressing changes the picture')
        for (const [dx, dy] of [[200, 0], [0, -200], [-120, 160]]) {
          const [one, many, middle] = [0, 1, 2].map(() => away(who, far, angle)), before = from(one), held = one.target.clone(), n = 200
          one.drag([[dx, dy]], SHIFT)
          many.drag(Array(n).fill([dx / n, dy / n]), SHIFT, 1)
          middle.drag([[dx, dy]], { button: 1 })
          // Under the mouse at once, not after it.
          one.draw()
          const [x, y] = at(one, held, 675), after = from(one)
          assert(hypot(x - dx, y - dy) < 2, `${say}: moved by ${[x, y].map((v) => v.toFixed(2))} px for ${[dx, dy]}`)
          assert(abs(near0(after.round - before.round)) < 1e-6 && abs(after.up - before.up) < 1e-6 && abs(after.far - before.far) < 1e-6, say + ': moving the picture turns it, or comes closer')
          for (const [r, how] of [[many, '200 small steps'], [middle, 'the middle button']]) {
            arrive(r)
            assert(r.target.distanceTo(one.target) < 1e-9 && r.eye.distanceTo(one.eye) < 1e-9, `${say}: ${how} moves it by ${at(r, held, 675)}`)
          }
          views++
        }
      }
  say(`dragged: ${views} times 200 px`)

  // Drawn at the fixed 16:9 size and shown whole in a cell of another shape.
  const r = away('stand', 1, FROM.side, [900, 800]), held = r.target.clone()
  r.fixFrame({ width: 1920, height: 1080 })
  arrive(r)
  r.drag([[200, 0]], SHIFT)
  r.draw()
  const [x] = at(r, held, (900 * 9) / 16)
  r.fixFrame(null)
  assert(abs(x - 200) < 2, `a picture of the fixed size: moved by ${x.toFixed(1)} px for 200`)

  // What it is not: the right button turns, also with Shift; so does the left one alone.
  for (const more of [{}, { button: 2 }, { button: 2, shiftKey: true }]) {
    const r = away('stand', 1, FROM.side), { near } = r.cam.state()
    r.drag([[90, 0]], more)
    assert.deepEqual([r.cam.state().near, r.cam.state().yaw], [near, +(0.35 - 0.72).toFixed(3)], 'a drag that turns: ' + JSON.stringify(more))
  }
  // By key: a tenth of the picture, the way the arrow points.
  for (const [id, key, dx, dy] of [['left', 'Left', -1, 0], ['right', 'Right', 1, 0], ['up', 'Up', 0, -1], ['down', 'Down', 0, 1]]) {
    const r = away('stand', 1, FROM.side), held = r.target.clone(), command = r.commands.get('camera.move.' + id)
    assert.deepEqual([command.keys, command.repeat, command.scope], [['Alt+Shift+Arrow' + key], true, 'viewport'])
    r.run('camera.move.' + id)
    arrive(r)
    const [x, y] = at(r, held, 675)
    assert(hypot(x - dx * 67.5, y - dy * 67.5) < 0.5, `Alt+Shift+${key}: ${x.toFixed(1)}, ${y.toFixed(1)} px`)
  }
  // A link with an angle past straight down, which the Studio never wrote, looks straight down and not from behind.
  for (const pitch of [1.6, 1.7, 2.5]) {
    const r = rig('stand')
    link(r, 'full', [0.35, pitch, 1])
    arrive(r)
    const { round, up } = from(r)
    assert(abs(near0(round - 0.35)) < 1e-6 && abs(up - TOP) < 1e-6, `cam=0.35,${pitch},1: from ${round.toFixed(2)} rad round, ${up.toFixed(2)} up`)
  }
  // Its name: a shot that was moved is no shot any more; an exact side is an angle only. Another item is shown whole.
  for (const [shot, named] of [['full', true], ['portrait', true], ['left', false]]) {
    const r = rig('stand')
    r.cam.setShot(shot)
    arrive(r)
    r.drag([[0, 0]], SHIFT)
    assert.equal(r.moved(), false, shot + ', pressed')
    r.drag([[9, 0]], SHIFT)
    assert.deepEqual([r.cam.shot, r.moved()], [shot, named], shot + ', moved')
    r.cam.again()
    assert.deepEqual([r.cam.shot, r.moved(), r.cam.state().near], [shot, false, undefined], shot + ', moved, for another item')
  }
  say('dragged: the fixed size, the other buttons, the keys, its name')
}

// ---- close ----------------------------------------------------------------------------------------------------------
for (const who of Object.keys(CAST))
  for (const [name, go] of Object.entries({
    'the whole body': () => {},
    'the portrait': (r) => r.cam.setShot('portrait'),
    'an exact side, zoomed': (r) => (r.cam.setShot('left'), r.wheel(700)),
    'a dragged picture': (r) => (r.draw(), r.drag([[300, 80]]), r.drag([[40, 80]], SHIFT)),
  }))
    for (const size of [[1200, 675], [500, 900]]) {
      const r = rig(who, size), say = `${who}, close to a point after ${name}`
      go(r)
      arrive(r)
      const was = from(r), named = r.cam.shot === 'left', eye = r.eye.clone(), point = r.subject.at.clone()
      point.x += 0.3
      point.y += 0.4
      r.cam.close({ point, far: 0.9 })
      r.draw()
      assert(r.eye.distanceTo(eye) < 0.6 * eye.distanceTo(point), say + ': jumps')
      arrive(r)
      const now = from(r)
      assert(abs(near0(now.round - was.round)) < 1e-6 && abs(now.up - was.up) < 1e-6, `${say}: turned by ${near0(now.round - was.round)}, ${now.up - was.up} rad`)
      assert(r.target.distanceTo(point) < 1e-3 && abs(now.far - 0.9 * max(1, size[1] / size[0])) < 1e-3, `${say}: ${now.far} m from ${r.target.toArray()}`)
      assert.equal(r.moved(), !named, say + ': its name')
    }
say('close: from the side it was seen from')

// ---- agent ----------------------------------------------------------------------------------------------------------
const BEFORE = {
  'the whole body': (r) => arrive(r),
  'on its way': (r) => (arrive(r), r.cam.setShot('back'), r.draw(5)),
  'the portrait, zoomed': (r) => (r.cam.setShot('portrait'), r.wheel(-300), arrive(r)),
  'an exact side': (r) => (r.cam.side('left'), arrive(r)),
  'moved and turned': (r) => (arrive(r), r.drag([[300, 80]]), r.drag([[40, 80]], SHIFT), arrive(r)),
  'turning by itself': (r) => (arrive(r), (r.cam.spin = true), r.draw(20)),
}
for (const who of Object.keys(CAST))
  for (const [name, go] of Object.entries(BEFORE)) {
    const r = rig(who), twin = rig(who), say = `${who}, lent from ${name}`
    go(r)
    go(twin)
    const was = r.cam.state(), named = r.moved(), back = r.cam.lend(), point = r.subject.foot.clone().add({ x: 0.3, y: 1, z: 0.2 })
    for (const degrees of [0, 90, 180, 270, 37])
      for (const [about, far] of [[undefined], ['head'], [{ point, far: 0.5 }, 0.5]]) {
        r.cam.around((degrees * PI) / 180, about)
        r.draw()
        const at = from(r), off = near0(at.round - r.subject.front() - (degrees * PI) / 180), what = `${say}: ${degrees}° round ${about?.far ? 'a point' : (about ?? 'all of it')}`
        assert(abs(off) < 1e-6 && abs(at.up) < 1e-6, `${what} stands ${off} rad beside it, ${at.up} up`)
        assert(abs(near0((r.cam.degrees - degrees) * PI / 180)) < 1e-6, `${what} says ${r.cam.degrees}`)
        if (far) assert(r.target.distanceTo(point) < 1e-5 && abs(at.far - far) < 1e-5, `${what}: ${at.far} m from ${r.target.toArray()}`)
        else if (about) assert(abs(r.target.y - r.subject.head() + 0.02) < 1e-5 && abs(at.far - r.subject.near()) < 1e-5, `${what}: ${at.far} m from ${r.target.y}`)
        r.draw(30)
        assert(abs(near0(from(r).round - at.round)) < 1e-6, what + ' does not stay')
        assert.deepEqual([r.cam.state(), r.cam.shot, r.moved()], [was, was.shot, named], what + ': a note or a link has the view of the agent')
        r.drag([[90, 40]])
        r.wheel(500)
        r.draw(3)
        assert(abs(near0(from(r).round - at.round)) < 1e-6 && abs(from(r).far - at.far) < 1e-5, what + ': the mouse moves it')
      }
    back()
    // As one that was never lent, frame by frame.
    for (let i = 0; i < 40; i++) assert.deepEqual(r.draw(), twin.draw(), `${say}: given back, frame ${i} is another`)
    assert.deepEqual([r.cam.state(), r.moved(), r.cam.spin], [twin.cam.state(), named, twin.cam.spin], say + ': given back')
  }
// A view the user asks for while it is lent: theirs is back first, and what they chose stays.
const ASKED = {
  'another item': (r) => r.cam.again(),
  'another angle': (r) => r.cam.setShot('back'),
  'an exact side': (r) => r.cam.side('behind'),
  'all of it': (r) => r.cam.all(),
  'by key': (r) => r.cam.step(1, 0, -1),
  'moved by key': (r) => r.cam.pan(0.1, 0),
  'close to a place': (r) => r.cam.close({ point: r.subject.at.clone().add({ x: 0.3, y: 0.4, z: 0 }), far: 0.9 }),
  'a link': (r) => r.cam.restore({ shot: 'full', yaw: 2, pitch: 0.3, zoom: 1 }),
  'someone else': (r) => r.cam.release(),
  'Turn on or off': (r) => (r.cam.spin = !r.cam.spin),
}
for (const [asked, ask] of Object.entries(ASKED))
  for (const [name, go] of Object.entries(BEFORE)) {
    const r = rig('stand'), twin = rig('stand'), say = `lent from ${name}, then ${asked}`
    let told = 0
    go(r)
    go(twin)
    const back = r.cam.lend(() => told++)
    r.cam.around(2.6, 'head')
    r.draw(9)
    assert.deepEqual([r.cam.lent, r.cam.spin, told], [true, twin.cam.spin, 0], say)
    for (const w of [r, twin]) ask(w)
    assert.deepEqual([r.cam.lent, told], [false, 1], say + ': still lent')
    for (let i = 0; i < 40; i++) assert.deepEqual(r.draw(), twin.draw(), `${say}: frame ${i} is another than without the agent`)
    back()
    assert.deepEqual([r.draw(), r.cam.state(), r.moved(), r.cam.spin, told], [twin.draw(), twin.cam.state(), twin.moved(), twin.cam.spin, 1], say + ': given back once more')
  }
// A button held over it: what the hand does meanwhile is nothing, and it goes on from the user's view.
for (const more of [{}, SHIFT])
  for (const pressed of ['before', 'meanwhile']) {
    const r = rig('stand'), twin = rig('stand'), say = `a button pressed ${pressed}${more === SHIFT ? ', with Shift' : ''}`
    arrive(r), arrive(twin)
    if (pressed === 'before') r.press(more)
    const back = r.cam.lend()
    r.cam.around(2.6, 'head')
    r.draw(3)
    if (pressed === 'meanwhile') r.press(more)
    r.move(-70, 30)
    r.draw(3)
    back()
    twin.press(more)
    for (const w of [r, twin]) w.move(60, 10), w.release()
    for (let i = 0; i < 9; i++) assert.deepEqual(r.draw(), twin.draw(), `${say}: frame ${i}`)
    assert.deepEqual([r.cam.state(), r.moved()], [twin.cam.state(), true], say)
  }
{
  // Lent for the place the user sees too.
  const r = rig('stand'), point = r.subject.foot.clone().add({ x: 0.3, y: 1, z: 0.2 })
  arrive(r)
  r.cam.spin = true
  r.draw(9)
  let back = r.cam.lend(undefined, true)
  r.cam.closeTo({ point, far: 0.5, round: 1, up: 0.2 })
  r.draw()
  const at = from(r), { near } = r.cam.state()
  r.draw(9)
  assert(abs(near0(from(r).round - at.round)) < 1e-6, 'lent here, it turns')
  assert.deepEqual([r.cam.lent, r.cam.spin, !!near], [true, true, true], 'lent here, it does not say where it is')
  back(true)
  r.draw(9)
  assert(abs(from(r).far - at.far) < 1e-3 && abs(near0(from(r).round - at.round)) > 0.02, 'left there, it does not turn on')
  back = r.cam.lend(undefined, true)
  r.cam.stand(r.cam.spot)
  back(true)
  assert.equal(r.cam.spin, false, 'it turns away from a spot')
}
// In metres from the item, turned with it.
const own = ({ subject }, p) => p.clone().sub(subject.foot).applyAxisAngle(new T.Vector3(0, 1, 0), -subject.front())
for (const who of Object.keys(CAST))
  for (const [name, go] of Object.entries(BEFORE)) {
    const r = rig(who), say = `the spot of ${who}, ${name}`
    go(r)
    const spot = r.cam.spot, was = [r.eye, r.target].map((p) => own(r, p)), names = JSON.parse(JSON.stringify(spot))
    assert(spot.length === 6 && [...was[0].toArray(), ...was[1].toArray()].every((x, i) => abs(x - spot[i]) < 1e-5), say)
    // Another window: of another size, elsewhere, on its way, with the dummy out.
    for (const [other, size] of [[who, [500, 900]], [who === 'fighter' ? 'dummy' : who === 'dummy' ? 'fighter' : 'stand', [1590, 700]]]) {
      const w = rig(other, size)
      w.draw()
      w.cam.setShot('back')
      w.draw(4)
      w.cam.spin = true
      w.cam.stand(names)
      for (const n of [1, 60]) {
        w.draw(n)
        const off = [w.eye, w.target].map((p, i) => own(w, p).distanceTo(was[i]))
        assert(max(...off) < 5e-5, `${say}, given back to ${other} in ${size}: ${off} m beside it after ${n} frames`)
      }
      assert.deepEqual([w.cam.spin, w.moved()], [false, true], say + ': its name')
    }
  }
{
  // A weapon that its turntable has turned since: the spot is of its own sides, not of the room's.
  const r = stage('weapon'), side = () => near0(from(r).round - r.holder.rotation.y)
  r.cam.step(2, 1, -1)
  arrive(r)
  const { spot } = r.cam, was = side(), { up, far } = from(r)
  r.holder.rotation.y += 1.9
  r.cam.stand(spot)
  r.draw()
  assert(abs(near0(side() - was)) < 1e-4 && abs(from(r).up - up) < 1e-4 && abs(from(r).far - far) < 1e-4, `the spot of a weapon that was turned: ${near0(side() - was)} rad beside it`)
  assert(max(...r.cam.spot.map((x, i) => abs(x - spot[i]))) < 2e-5, `a turned weapon says ${r.cam.spot} for ${spot}`)
}
say('agent: round, lent and given back, the spot of a picture')

// ---- hands ----------------------------------------------------------------------------------------------------------
{
  const { armsOf } = await import('../apps/studio/subject.ts'), { partView } = await import('../apps/studio/closeup.ts')
  // The bones of packages/avatar/sample-vrm.mjs a hand needs, and the fingers it has not.
  const FIGURE = [['hips', null, [0, 0.92, 0]], ['spine', 'hips', [0, 1.02, 0]], ['neck', 'spine', [0, 1.38, 0]], ...['left', 'right'].flatMap((side) => {
    const s = side === 'left' ? 1 : -1, hand = side + 'Hand'
    return [[side + 'UpperArm', 'spine', [0.16 * s, 1.34, 0]], [side + 'LowerArm', side + 'UpperArm', [0.4 * s, 1.34, 0]], [hand, side + 'LowerArm', [0.62 * s, 1.34, 0]], ...[['Index', 0.025], ['Middle', 0], ['Little', -0.025]].map(([finger, z]) => [side + finger + 'Proximal', hand, [0.7 * s, 1.34, z]])]
  })]
  const side = (n) => /^(left|right)(.*)$/.exec(n), Big = (s) => s[0].toUpperCase() + s.slice(1)
  const NAMED = {
    kit: (n) => { const m = side(n); return m ? m[2].replace(/(?<=[a-z])(?=[A-Z])/, '_').toLowerCase() + m[1][0].toUpperCase() : n },
    VRM: (n) => n,
    Mixamo: (n) => { const m = side(n); return 'mixamorig' + (m ? Big(m[1]) + ({ UpperArm: 'Arm', LowerArm: 'ForeArm', Hand: 'Hand', IndexProximal: 'HandIndex1', MiddleProximal: 'HandMiddle1', LittleProximal: 'HandPinky1' })[m[2]] : Big(n)) },
    VRoid: (n) => { const m = side(n); return m ? `J_Bip_${m[1][0].toUpperCase()}_${m[2].replace('Proximal', '1')}` : 'J_Bip_C_' + Big(n) },
  }
  // The turns of the left upper arm, forearm and hand (degrees about x, y, z), the right one's mirrored; and from where its
  // palm or its back is seen.
  const POSES = {
    'a T-pose': [[0, 0, 0], [0, 0, 0], [0, 0, 0]],
    'the arm down': [[0, 0, -88], [0, 0, 0], [0, 0, 0]],
    'before the belly': [[0, 0, -80], [-90, -80, 0], [0, 0, 0]],
    'folded back': [[0, 0, -20], [0, -40, 0], [0, 0, 165]],
    'a palm shown': [[0, 0, -30], [0, 0, 100], [-90, 0, 0]],
    'the palm to the front and down': [[0, 0, 0], [0, 0, 0], [-60, 0, 0]],
  }
  // How far round and up some are seen from: a palm that looks down from its back, over the camera's lowest; and a hand that
  // rests with the thumb up from the front, which only its fingers say.
  const SEEN = { 'the palm to the front and down': [180, 30], ' with the thumb up': [0, 0] }
  for (const [way, named] of Object.entries(NAMED))
    for (const fingers of ['', ' without fingers', ' with the thumb up'])
      for (const [pose, turns] of Object.entries(POSES)) {
        const bones = new Map(), thumbUp = fingers === ' with the thumb up'
        if (thumbUp && pose !== 'a T-pose') continue
        for (const [name, parent, at] of FIGURE) {
          if (/Proximal/.test(name) && fingers === ' without fingers') continue
          const b = Object.assign(new T.Bone(), { name: named(name) }), over = bones.get(parent), rest = new T.Vector3().fromArray(at)
          if (/Proximal/.test(name) && thumbUp) rest.set(rest.x, rest.y + rest.z, 0)
          b.position.copy(rest).sub(over ? over.at : new T.Vector3())
          over?.b.add(b)
          bones.set(name, { b, at: rest })
        }
        const skin = new T.SkinnedMesh(new T.BufferGeometry(), new T.MeshBasicMaterial()), root = new T.Group()
        root.position.set(1.25, 300, -2.5)
        root.add(skin.add(bones.get('hips').b))
        root.updateWorldMatrix(true, true)
        skin.bind(new T.Skeleton([...bones.values()].map((x) => x.b)))
        const turn = (name, [x, y, z], s) => bones.get(name).b.rotation.set((x * PI) / 180, (s * y * PI) / 180, (s * z * PI) / 180)
        for (const [i, s] of [1, -1].entries()) ['UpperArm', 'LowerArm', 'Hand'].forEach((part, k) => turn(['left', 'right'][i] + part, turns[k], s))
        root.updateWorldMatrix(true, true)
        const arms = armsOf([skin], () => undefined), place = (name, p) => new T.Vector3(...p).applyMatrix4(bones.get(name).b.matrixWorld), body = place('spine', [0, 0.15, 0])
        assert(arms, `${way}: no arms`)
        for (const [i, name] of ['left', 'right'].entries()) {
          const say = `the ${name} hand of ${way}${fingers}, ${pose}`, s = i ? -1 : 1, view = partView(name + '_hand', { arms: () => arms, feet: () => null }), hand = name + 'Hand'
          assert(view, say + ': no such part')
          const palm = place(hand, thumbUp ? [0, 0, 1] : [0, 1, 0]).sub(place(hand, [0, 0, 0])), seen = SEEN[fingers] ?? SEEN[pose]
          if (seen) assert(abs(near0(view.round - (seen[0] * PI) / 180)) < 1e-3 && abs(view.up - (seen[1] * PI) / 180) < 1e-3, `${say}: seen from ${[view.round, view.up].map((x) => ((x * 180) / PI).toFixed(1))}°, not ${seen}°`)
          // All of an open hand: its fingers 17 cm from the wrist, 9 cm across with the thumb.
          const skinOf = [0, 0.17].flatMap((x) => [-0.045, 0.045].map((z) => place(hand, thumbUp ? [x * s, z, 0] : [x * s, 0, z]))).concat(place(hand, [0.17 * s, 0, 0]))
          for (const size of [[1200, 675], [500, 900]]) {
            const r = rig('stand', size)
            r.cam.close(view)
            r.draw()
            const by = r.eye.clone().sub(r.target).normalize(), far = r.eye.distanceTo(r.target)
            assert(abs(by.dot(palm)) > 0.99, `${say}: seen ${((Math.acos(abs(by.dot(palm))) * 180) / PI).toFixed(1)}° beside square`)
            // Not through the body: a point 25 cm further than the hand, towards the eye, is no nearer to it.
            const past = r.target.clone().addScaledVector(by, 0.25)
            assert(hypot(past.x - body.x, past.z - body.z) > hypot(r.target.x - body.x, r.target.z - body.z) - 0.02, say + ': seen through the body')
            const right = new T.Vector3(cos(atan2(by.x, by.z)), 0, -sin(atan2(by.x, by.z))), up = by.clone().cross(right), tall = Math.tan(PI / 12)
            const out = skinOf.map((p) => { const q = p.clone().sub(r.target), deep = far - q.dot(by); return max(abs(q.dot(up)), abs(q.dot(right)) / (size[0] / size[1])) / deep / tall })
            assert(max(...out) < 1, `${say} in ${size}: a finger at ${max(...out).toFixed(2)} of the way to the edge`)
            assert(max(...out) > 0.4, `${say} in ${size} is small: ${max(...out).toFixed(2)}`)
          }
        }
      }
  say('hands: square and whole, 4 ways to name them')
}

// ---- room -----------------------------------------------------------------------------------------------------------
{
  const point = (r) => r.subject.at.clone().add({ x: 0.3, y: 0.4, z: 0 }), room = (who) => rig(who, undefined, { practice: true })
  /** All of `who`, or of the stand-in while the item `who` is put away. */
  const whole = (r, who, away, say) => {
    const all = room(who)
    if (away) all.enter()
    all.cam.side('front')
    all.draw()
    const [is, be] = [r, all].map((x) => `${from(x).far.toFixed(2)} m from ${x.target.toArray().map((v) => +v.toFixed(2))}`)
    assert(r.target.distanceTo(all.target) < 1e-3 && abs(from(r).far - from(all).far) < 1e-3, `${say}: ${is}, all of it is ${be}`)
  }
  for (const who of ['stand', 'boss', 'dummy', 'weapon', 'track'])
    for (const [name, go] of Object.entries({
      'close to a place': (r) => r.cam.close({ point: point(r), far: 0.9 }),
      'close to a place, from an exact side, zoomed': (r) => (r.cam.side('left'), r.cam.close({ point: point(r), far: 0.9 }), r.wheel(-300)),
      'an exact side of the portrait': (r) => (r.cam.setShot('portrait'), arrive(r), r.cam.side('front')),
      moved: (r) => (r.cam.setShot('back'), arrive(r), r.drag([[40, 80]], SHIFT)),
      'a portrait, moved': (r) => (r.cam.setShot('portrait'), arrive(r), r.drag([[40, 80]], SHIFT)),
      'the portrait': (r) => r.cam.setShot('portrait'),
    })) {
      const say = `${who}, ${name}, and the Training room`, open = () => {
        const r = room(who)
        r.draw()
        go(r)
        arrive(r)
        return r
      }
      const r = open(), was = r.cam.state(), seen = r.draw()
      r.enter()
      r.draw()
      whole(r, who, true, say)
      const now = r.cam.state(), portrait = was.shot === 'portrait'
      assert.deepEqual([now.shot, now.yaw, now.pitch], portrait ? ['full', 0.35, 0.06] : [was.shot, was.yaw, was.pitch], say + ': seen from elsewhere')
      r.leave()
      assert.deepEqual(r.cam.state(), was, say + ': the view does not come back')
      assert(r.draw().every((x, i) => abs(x - seen[i]) < 0.01), say + ': it comes back elsewhere')
      // The same with a fight in between, left straight for another workspace; the stand-in was moved before it.
      const fought = open()
      fought.enter()
      fought.drag([[40, 80]], SHIFT)
      await fought.fight('animation')
      assert.deepEqual(fought.cam.state(), was, say + ', a fight, and another workspace: the view does not come back')
      assert(fought.draw().every((x, i) => abs(x - seen[i]) < 0.01), say + ', a fight, and another workspace: it comes back elsewhere')
      // Another angle was chosen there.
      for (const left of ['without a fight', 'after one']) {
        const other = open()
        other.enter()
        other.cam.side('behind')
        if (left === 'after one') await other.fight('animation')
        else other.leave()
        other.draw()
        assert.equal(other.cam.shot, 'behind', `${say}, left ${left}: the angle chosen there goes`)
        whole(other, who, false, `${say}, left ${left} from another angle`)
      }
      // Another item, chosen there.
      const next = open()
      next.enter()
      next.choose('hovering')
      next.leave()
      next.draw()
      if (portrait) assert.deepEqual([next.cam.shot, next.cam.state().near], ['portrait', undefined], say + ', left with another item')
      else whole(next, 'hovering', false, say + ', left with another item')
    }
  // What was moved there is a place on the stand-in.
  const r = room('stand')
  arrive(r)
  r.enter()
  arrive(r)
  r.drag([[40, 80]], SHIFT)
  r.leave()
  r.draw()
  whole(r, 'stand', false, 'moved in the Training room, and left')
  // The same with a fight in between: left for another workspace, or for the room, where the stand-in still stands.
  for (const [to, away] of [['animation', false], ['arena', true]]) {
    const r = room('stand')
    r.enter()
    arrive(r)
    r.drag([[40, 80]], SHIFT)
    const { near } = r.cam.state()
    await r.fight(to)
    r.draw()
    if (away) assert.deepEqual(r.cam.state().near, near, 'a fight moves the picture of the Training room')
    else whole(r, 'stand', false, 'moved in the Training room, a fight, and another workspace')
  }
  // A view that is about the middle stays as it was, there and back.
  const turned = room('stand')
  turned.draw()
  turned.drag([[90, 12]])
  turned.wheel(-300)
  const was = turned.cam.state()
  for (const go of ['enter', 'leave']) {
    turned[go]()
    assert.deepEqual(turned.cam.state(), was, 'a turned view, zoomed: ' + go)
  }
  say('room: who stands there is seen whole, and the view of the item comes back')
}

// ---- flat -----------------------------------------------------------------------------------------------------------
{
  const N = 24
  let cases = 0
  for (const name of Object.keys(CAST)) {
    const a = rig(name), b = rig(name)
    b.cam.flat = true
    const same = (what) => {
      a.draw(3), b.draw(3)
      const far = a.eye.distanceTo(a.target), say = `${name}, ${what}`
      assert.ok(b.target.distanceTo(a.target) < 1e-9, say + ': it is about another point')
      assert.ok(b.eye.distanceTo(a.eye.clone().sub(a.target).multiplyScalar(N).add(a.target)) < 1e-6 * N * far, say + ': it stands elsewhere')
      const { zoom, near, far: end } = b.lens
      assert.ok(zoom === N && near > 0 && near <= N * far - far && end >= N * far + 50, say + ': the lens ' + JSON.stringify(b.lens))
      assert.deepEqual([a.lens.zoom ?? 1, a.lens.near, a.lens.far], [1, undefined, undefined], say + ': with perspective')
      const { flat, ...rest } = b.cam.state()
      assert.deepEqual([flat, rest], [true, a.cam.state()], say + ': its state')
      b.cam.spot.forEach((v, i) => assert.ok(abs(v - a.cam.spot[i]) < 2e-5, say + ': its spot'))
      assert.ok(abs(b.cam.away - far) < 1e-6 * far, say + ': how far away')
      cases++
    }
    const both = (f) => (f(a), f(b))
    same('as it opens')
    both((r) => (r.cam.setShot('left'), r.draw(300)))
    same('from its left')
    both((r) => r.drag([[60, 25]]))
    same('turned')
    both((r) => r.wheel(-300))
    same('closer')
    both((r) => r.drag([[40, 80]], SHIFT))
    same('moved')
    // With perspective again it is the picture it would have been.
    b.cam.flat = false
    assert.deepEqual(b.draw(), a.draw(), name + ': with perspective again')
  }
  // A handle that keeps its size on screen: as large at the point looked at, without perspective too.
  const { worldPerPixel } = await import('../apps/studio/avatar/steps/proportion-data.ts')
  const seen = (r) => {
    const c = new T.PerspectiveCamera(r.lens.fov)
    c.zoom = r.lens.zoom ?? 1
    c.position.copy(r.eye)
    return worldPerPixel(r.target, c, { x: 0, y: 0, w: 1200, h: 675 })
  }
  const deep = rig('fighter'), even = rig('fighter')
  even.cam.flat = true
  deep.draw(), even.draw()
  assert.ok(abs(seen(even) / seen(deep) - 1) < 1e-9, 'a pixel is as large as with perspective')
  // An effect that plays or stands here is drawn right only with perspective; one of the clip itself, or on another item, is no matter.
  let src = 'skill:slash', placed = []
  const r = rig('fighter', undefined, { plays: () => src, placed: () => placed }), plain = rig('fighter')
  r.cam.flat = true
  assert.deepEqual([r.draw(30), r.lens.zoom, r.cam.state().flat], [plain.draw(30), 1, true], 'where it cannot be')
  for (const [plays, stands, zoom] of [['', [], N], ['', [{ here: true }], 1], ['clip:walk', [{ here: false }], N]]) {
    src = plays, placed = stands
    r.draw()
    assert.equal(r.lens.zoom, zoom, 'as soon as it can: ' + JSON.stringify([plays, stands]))
  }
  const fixed = rig('fighter', undefined, { zooms: false })
  fixed.cam.flat = true
  assert.deepEqual([fixed.draw(30), fixed.lens.zoom], [rig('fighter').draw(30), 1], 'a stage that always has perspective')
  // An agent's word is for its picture only.
  for (const here of [false, true]) {
    const give = r.cam.lend(undefined, here)
    r.cam.flatten(false)
    r.draw()
    assert.deepEqual([r.lens.zoom, r.cam.flat, r.cam.state().flat], [1, true, true], 'a link and the key 9 meanwhile have the view of the user')
    give(here)
    r.draw()
    assert.equal(r.lens.zoom, N)
  }
  // The user presses 9 meanwhile: the picture ends, and what they asked for stays.
  r.cam.lend()
  r.cam.flatten(true)
  r.cam.flat = !r.cam.flat
  r.draw()
  assert.deepEqual([r.lens.zoom, r.cam.flat, r.cam.lent], [1, false, false])
  say(`flat: ${cases} pictures without perspective stand on the line of the one with it, ${N} times as far`)
}
