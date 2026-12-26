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
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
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
