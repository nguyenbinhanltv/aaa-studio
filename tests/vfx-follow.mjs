// V7: an effect placed in the scene follows the move itself (apps/studio/vfx/follow.ts), checked in Node on a rig whose blade
// and feet move by formula, with the engine of vendor/eteru as it is.
//   which   the effects that follow: eight weapon trails, two sweeps, five volleys, eight under the feet; the rest do not
//   read    the clip is moved through once and put back; going back to a clip read before moves nothing; a clip that grows
//           as it is played (Clip.open) and a subject with no clip have nothing to follow
//   blade   a trail for each swing, along the real blade (2 cm) and in its seconds, for a clip that names its swings and for
//           one that does not (within two frames); the blow is where the blade is when the clip's lands; the engine puts each
//           author's cut on the path meant for it, the cuts of a stroke not used out of the picture; what a material mode
//           hangs on the model is no blade
//   shots   a volley is in the hand until the blow, leaves from there and flies at the target
//   steps   a print where and when a foot lands, the foot that comes down as the walk starts over too; on the spot the prints
//           go back with the ground, on a walk that travels they stay where they were made, over several rounds
//   chain   a clip put together from others (Clip.parts): an effect on a cut goes along the blade each time the cut comes, with
//           the same strokes and in no other part; a volley leaves and a foot steps there only; a sweep asks for a blade a hair
//           long everywhere else. The blade its clip names is taken before anything else in the hand, also where it is the
//           Studio's own, and a swing with that blade put away leaves no trail
//   beat    a round played on is counted; the clip moved back by hand is in its first round again; what a clip that ran
//           out began goes on
//   node tests/vfx-follow.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { createServer } from 'vite'
import './lib/vietnamese.mjs'

const say = (...a) => console.log('[vfx-follow]', ...a)
// The engine paints a few textures on canvases; what is on them is not looked at here.
const still = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {}, data: new Uint8ClampedArray(4 * 512 * 512), width: 1 })), set: (o, k, x) => ((o[k] = x), true) })
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: still }), documentElement: { lang: 'vi' } }
const server = await createServer({
  root: process.cwd(),
  configFile: false,
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
  // The preset an author's page bakes in: none (tools/vite-vfx-vendor.ts does the same).
  plugins: [{ name: 'eteru-preset', transform: (code, id) => (id.endsWith('vendor/eteru/effect.mjs') ? code.replace(/"__ETERU_THREEJS_VFX_USER_PRESET_\w+__"/, '"null"') : undefined) }],
})

// ---- The rig ----
const LONG = 1.1,
  HAND = [0.2, 1.2, 0.3]
/** The blade's angle from upright, towards +z: two cuts, 0.6 to 0.75 s and 1.1 to 1.2 s. */
const ease = (t, a, b) => T.MathUtils.smoothstep(t, a, b)
/** The second of its own clip at a second of a chain. */
const own = (clip, t) => ((part) => (part ? part.at + t - part.from : t))(clip?.parts?.findLast((x) => x.from <= t + 1e-9))
const angle = (t) => -0.6 + 2.6 * ease(t, 0.6, 0.75) - 2.4 * ease(t, 1.1, 1.2)
const bladeAt = (t, share) => new T.Vector3(HAND[0], HAND[1] + LONG * share * Math.cos(angle(t)), HAND[2] + LONG * share * Math.sin(angle(t)))
/** A foot of the walk, 1 m a second on the spot: down for 0.6 of its second, then forward through the air. Foot 0 comes down
 *  as the clip starts, foot 1 half a second later. */
function footAt(t, f) {
  const u = (((t + 0.5 * f) % 1) + 1) % 1,
    x = f ? -0.1 : 0.1
  return u < 0.6 ? [x, 0.02, 0.3 - u] : [x, 0.02 + 0.2 * Math.sin((Math.PI * (u - 0.6)) / 0.4), -0.3 + (0.6 * (u - 0.6)) / 0.4]
}
function rig(clip) {
  const scene = new T.Scene(),
    stand = scene.add(new T.Group()).children[0],
    bone = (name, parent, [x, y, z]) => {
      const b = new T.Bone()
      b.name = name
      b.position.set(x, y, z)
      parent.add(b)
      bones.push(b)
      return b
    },
    bones = []
  const hips = bone('Hips', stand, [0, 0, 0]),
    hand = bone('RightHand', hips, HAND),
    feet = [bone('LeftFoot', hips, [0, 0, 0]), bone('RightFoot', hips, [0, 0, 0])]
  bone('Head', hips, [0, 1.6, 0])
  for (const f of feet) bone(f.name.replace('Foot', 'Toes'), f, [0, 0, 0.2])
  hand.add(new T.Mesh(new T.BoxGeometry(0.02, LONG, 0.02).translate(0, LONG / 2, 0), new T.MeshStandardMaterial()))
  const s = {
    scene, bones, clip, seeks: 0, t: 0, turns: 0,
    /** Stand the rig at second `t` of its clip. */
    pose(t) {
      s.t = t
      hand.rotation.x = angle(own(s.clip, t))
      feet.forEach((b, f) => (s.clip?.walk ? b.position.fromArray(footAt(own(s.clip, t), f)) : b.position.set(f ? -0.1 : 0.1, 0.02, 0)))
      // Under the middle of the foot, as follow.ts takes it.
      feet.forEach((b) => (b.position.z -= 0.1))
      stand.position.z = s.clip?.travels ? s.turns + t : 0
      stand.updateMatrixWorld(true)
    },
  }
  s.host = {
    scene, device: () => null, bones: () => bones, at: () => stand.position,
    now: () => (s.clip && s.t !== null ? { t: s.t, name: s.clip.name } : null),
    clip: () => s.clip,
    seek: (t) => (s.seeks++, s.pose(t)),
    target: (from) => from.clone().add(new T.Vector3(0, 1, 5)),
  }
  s.pose(0)
  return s
}
const CUT = { name: 'cut', dur: 1.5, hits: [0.7, 1.15], swings: [[0.6, 0.75], [1.1, 1.2]] },
  BARE = { name: 'bare', dur: 1.5 },
  WALK = { name: 'walk', dur: 1, walk: true },
  GO = { name: 'go', dur: 1, walk: true, travels: true }
const near = (a, b, d, what) => assert(a.distanceTo(b) <= d, `${what}: ${a.toArray().map((x) => x.toFixed(3))} is ${a.distanceTo(b).toFixed(3)} m from ${b.toArray().map((x) => x.toFixed(3))}`)
const anchor = { kind: 'clip', offset: [0, 0, 0], scale: 1 }

try {
  const { follower, followOf } = await server.ssrLoadModule('/apps/studio/vfx/follow.ts'),
    { createEffect } = await server.ssrLoadModule('/vendor/eteru/effect.mjs'),
    presets = JSON.parse(readFileSync('vendor/eteru/presets.json', 'utf8')),
    all = ['eteru', '00gamedevs'].flatMap((from) => JSON.parse(readFileSync(`vendor/${from}/manifest.json`, 'utf8')).assets.map((e) => ({ ...e, from })))
  const of = (id) => all.find((e) => e.id === id)

  // ---- which ----
  const kinds = { blade: [], shots: [], steps: [] }
  for (const e of all) if (followOf(e)) kinds[followOf(e)].push(e)
  assert.deepEqual(Object.values(kinds).map((l) => l.length), [10, 5, 8], 'the effects that follow: ' + Object.values(kinds).map((l) => l.map((e) => e.id)).join(' | '))

  // ---- read ----
  {
    const s = rig(CUT)
    s.pose(0.4)
    const f = follower(of('eteru-rock-splitter-iron'), s.host, anchor)
    assert.equal(f.look(), true)
    assert.equal(f.found, 2)
    assert(s.seeks > 80 && s.seeks < 200 && s.t === 0.4, `${s.seeks} moves, left at ${s.t}`)
    const plan = f.plan, once = s.seeks
    assert.equal(f.look(), false, 'nothing changed')
    s.clip = WALK
    assert.equal(f.look(), true)
    assert.notEqual(f.plan, plan)
    const twice = s.seeks
    s.clip = CUT
    f.look()
    assert.deepEqual([s.seeks, f.found], [twice, 2], 'a clip read before is read again')
    for (const open of [true, [CUT.name]]) {
      s.clip = { ...CUT, name: 'open', open }
      f.look()
      assert.deepEqual([s.seeks, f.found, f.plan({}, 1).length], [twice, null, 0], 'a clip that grows was read')
      s.clip = { ...CUT, open: false }
      f.look()
      assert.deepEqual([s.seeks, f.found], [twice, 2], 'a finished clip lost its swings')
    }
    assert.equal(follower(of('fireball'), s.host, anchor), null, 'an effect with nothing to follow by')
    say('read', JSON.stringify({ moves: once, again: twice - once }))
  }

  // ---- blade ----
  const b = (t, rounds = 0, back = Infinity, all = t) => ({ t, rounds, back, all })
  const got = []
  for (const clip of [CUT, BARE])
    for (const e of kinds.blade.filter((e) => e.preset)) {
      const s = rig(clip), f = follower(e, s.host, anchor), what = `${e.id} on ${clip.name}`
      f.look()
      const plays = f.plan({}, e.seconds)
      assert.equal(plays.length, 2, what)
      plays.forEach((p, n) => {
        const [from, to] = CUT.swings[n], blow = clip.hits?.[n], group = new T.Group(), slack = clip.swings ? 1e-6 : 2.5 / 60
        p.dress?.(group)
        p.pose(group, b(1))
        group.updateMatrixWorld(true)
        const mine = p.settings.bladePaths.filter((x) => x.start < 1)
        assert(mine.length > 0, what)
        // The clip's second at which the play is `share` through its own length.
        const second = (share) => 1 - p.at(b(1)) + share * e.seconds
        for (const x of mine) {
          assert(Math.abs(second(x.start) - from) <= slack && Math.abs(second(x.end) - to) <= slack, `${what}: ${second(x.start)} to ${second(x.end)}`)
          if (mine.length > 1) continue
          for (const u of [0, 0.3, 0.6, 1]) near(group.localToWorld(new T.Vector3().fromArray(x.sample(u, 0.78))), bladeAt(second(x.start) + u * (second(x.end) - second(x.start)), 0.78), 0.02, `${what}, ${u} of the way`)
        }
        if (blow) near(group.localToWorld(new T.Vector3().fromArray(mine[0].sample(0.5, 0.86))), bladeAt(blow, 0.86), 0.02, what + ', its blow')
        // The engine itself: every cut its author wrote is on a path of ours or put away.
        if (clip !== CUT) return
        const fx = createEffect({ ...presets[e.preset], ...p.settings })
        let edge
        fx.group.traverse((o) => (o.name === 'Ostrze i smugi' ? (edge = o.geometry) : 0))
        const { span, info } = edge.attributes, starts = new Set()
        for (let i = 0; i < span.count; i++) if ([0, 4].includes(Math.round(info.getY(i)))) starts.add(+span.getX(i).toFixed(4))
        const wanted = new Set(p.settings.bladePaths.map((x) => +x.start.toFixed(4)))
        assert.deepEqual([...starts].sort(), [...wanted].sort(), `${what}: the cuts of the engine begin at ${[...starts]}, the paths at ${[...wanted]}`)
        fx.dispose()
      })
      if (clip === CUT) got.push(e.id)
    }
  // The sweeps of 00GameDevs ask for the blade itself.
  {
    const s = rig(CUT), f = follower(of('weapon-smear'), s.host, anchor), grip = new T.Vector3(), tip = new T.Vector3()
    f.look()
    assert.equal(f.blade(0.68, grip, tip), true)
    near(tip, bladeAt(0.68, 1), 0.03, 'the point')
    near(grip, bladeAt(0, 0), 1e-6, 'the grip')
    // In a material mode the Studio hangs a plain mesh on every other one, on the glow round the blade too: it is no longer blade.
    const glow = new T.Mesh(new T.BoxGeometry(0.1, LONG * 1.5, 0.1).translate(0, LONG * 0.75, 0), new T.ShaderMaterial()), clay = new T.Mesh(glow.geometry, new T.MeshBasicMaterial())
    clay.userData.studio = true
    s.bones.find((b) => b.name === 'RightHand').add(glow.add(clay))
    const g = follower(of('weapon-smear'), s.host, anchor)
    g.look()
    g.blade(0.68, grip, tip)
    near(tip, bladeAt(0.68, 1), 0.03, 'the point, in clay')
  }
  say('blade', got.join(' '))

  // ---- shots ----
  for (const e of kinds.shots) {
    const s = rig(CUT), f = follower(e, s.host, anchor)
    f.look()
    const [first] = f.plan({}, e.seconds), group = new T.Group(), seen = {}, end = new T.Object3D()
    end.userData = { setVolleyOrigins: (p) => (seen.from = p), setVolleyTargets: (p) => (seen.to = p) }
    group.add(end)
    first.dress(group)
    const world = (p) => group.localToWorld(p.clone())
    for (const t of [0.5, 0.7, 1.4]) {
      first.pose(group, b(t))
      group.updateMatrixWorld(true)
      seen.from.forEach((p) => near(world(p), new T.Vector3(...HAND), 0.01, `${e.id} at ${t} s, in the hand`))
      near(world(seen.to[seen.to.length >> 1]), new T.Vector3(0, 1, 5), 1e-6, e.id + ', the target')
    }
    // It leaves 0.184 into its length, less what its other shots wait for.
    const leaves = 0.7 - (0.7 - first.at(b(0.7)))
    assert(leaves > 0.1 && leaves <= 0.184 * e.seconds + 1e-6, `${e.id} leaves ${leaves} s in`)
    const engine = createEffect({ ...presets[e.preset], ...first.settings })
    let set = 0
    engine.group.traverse((o) => (set += +!!(o.userData.setVolleyOrigins && o.userData.setVolleyTargets)))
    assert.equal(set, 1, e.id + ': the engine takes no ends')
    engine.dispose()
  }
  say('shots', kinds.shots.map((e) => e.id).join(' '))

  // ---- steps ----
  for (const e of kinds.steps) {
    const prints = e.id !== 'eteru-footfall-dry-earth'
    for (const clip of [WALK, GO]) {
      const s = rig(clip), f = follower(e, s.host, anchor), what = `${e.id} on ${clip.name}`
      f.look()
      assert.equal(f.found, 2, what + ': steps')
      const plays = f.plan({}, e.seconds), groups = plays.map(() => new T.Group())
      const fx = plays.map((p, i) => {
        const x = createEffect({ ...presets[e.preset], ...p.settings })
        groups[i].add(x.group)
        p.dress(groups[i])
        return x
      })
      // Three rounds and a half: every foot that came down, where it did; the ground of a walk on the spot goes back.
      const at = 3.7
      s.turns = 3
      s.pose(at - 3)
      const beat = b(at - 3, 3, 1, at), found = []
      plays.forEach((p, i) => {
        if (p.at(beat) < 0) return
        p.pose(groups[i], beat)
        groups[i].updateMatrixWorld(true)
        if (!prints) return found.push({ made: at - p.at(beat), where: groups[i].position.clone() })
        fx[i].group.traverse((o) => {
          if (!/imprint/.test(o.name)) return
          const { stamp, phase } = o.geometry.attributes
          for (let j = 0; j < stamp.count; j++) if (phase.getX(j) < 1e5) found.push({ made: phase.getX(j) * (e.seconds / 12.75), where: groups[i].localToWorld(new T.Vector3(stamp.getX(j), 0, stamp.getY(j))), side: phase.getZ(j), angle: stamp.getZ(j) })
        })
      })
      assert(found.length >= (prints ? 7 : 2), `${what}: ${found.length} prints`)
      for (const p of found) {
        const foot = Math.round(p.made * 2) % 2, landed = Math.round(p.made * 2) / 2
        assert(Math.abs(p.made - landed) < 0.05, `${what}: a print at ${p.made} s`)
        if (prints) assert.deepEqual([Math.sign(p.side), +Math.abs(p.angle).toFixed(2)], [foot ? 1 : -1, 3.14], what)
        const [x, , z] = footAt(landed % 1, foot)
        near(p.where.setY(0), new T.Vector3(x, 0, clip.travels ? landed + z : z - (at - landed)), 0.06, `${what}: the print of ${landed} s`)
      }
      fx.forEach((x) => x.dispose())
    }
  }
  say('steps', kinds.steps.map((e) => e.id).join(' '))

  // ---- chain ----
  {
    const { beginsOn } = await server.ssrLoadModule('/apps/studio/project/starts.ts'),
      ROUND = 1.5, LAST = 2 * ROUND, FPS = 60, SHORT = 0.8 / LONG,
      part = (clip, n) => ({ clip, from: n * ROUND, to: (n + 1) * ROUND, at: 0 }),
      later = (list, by) => list.map((x) => (Array.isArray(x) ? later(x, by) : x + by)),
      CHAIN = {
        name: 'chain', dur: 3 * ROUND, parts: [part('cut', 0), part('other', 1), part('cut', 2)], blade: { node: 'sword', hand: 'right' },
        hits: [0, 1, 2].flatMap((n) => later(CUT.hits, n * ROUND)), swings: [0, 1, 2].flatMap((n) => later(CUT.swings, n * ROUND)),
      }
    /** The rig with a second blade in the hand, shorter than the first and the Studio's own: the one the clip names. */
    const armed = (clip) => {
      const s = rig(clip), sword = new T.Group(), steel = new T.Mesh(new T.BoxGeometry(0.02, 0.02, 0.8).translate(0, 0, -0.4), new T.MeshStandardMaterial())
      steel.userData.studio = true
      sword.name = 'sword'
      sword.rotation.x = Math.PI / 2
      // A node of the character's own by that name, which comes first.
      const back = new T.Mesh(new T.BoxGeometry(0.1, 0.1, 3), new T.MeshStandardMaterial())
      back.name = 'sword'
      s.bones[0].children.unshift(back)
      back.parent = s.bones[0]
      s.bones.find((x) => x.name === 'RightHand').add(sword.add(steel))
      return s
    }
    const spans = (of, frame = 0) => beginsOn(CHAIN, of, frame, FPS).map((x) => [x.frame / FPS, x.to / FPS])
    assert.deepEqual([spans('cut'), spans('other'), spans('chain'), spans('none')], [[[0, ROUND], [LAST, 3 * ROUND]], [[ROUND, LAST]], [[0, 3 * ROUND]], []])
    for (const e of kinds.blade.filter((e) => e.preset)) {
      const s = armed(CHAIN), on = (of) => follower(e, s.host, anchor, () => (of ? spans(of) : null)), f = on('cut'), whole = on(null), other = on('other'), alone = follower(e, armed({ ...CUT, blade: CHAIN.blade }).host, anchor)
      for (const x of [f, whole, other, alone]) x.look()
      assert.deepEqual([f.found, whole.found, other.found], [4, 6, 2], `${e.id}: the swings it goes with`)
      const plays = f.plan({}, e.seconds), first = alone.plan({}, e.seconds), group = new T.Group(), strokes = (p) => p.settings.bladePaths.map((x) => [+x.start.toFixed(6), +x.end.toFixed(6)])
      // The second time the cut comes it is what it was the first time, and what it is on the cut by itself.
      for (const n of [0, 1]) for (const p of [plays[n], plays[n + 2]]) assert.deepEqual(strokes(p), strokes(first[n]), `${e.id}: the strokes of swing ${n}`)
      plays.forEach((p, n) => {
        const [opens] = spans('cut')[n >> 1], [from, to] = CHAIN.swings[n < 2 ? n : n + 2]
        assert(p.at(b(opens - 0.01)) < 0 || opens === 0, `${e.id}: swing ${n} shows before its part`)
        assert(p.at(b(from)) >= 0, `${e.id}: swing ${n} does not show as it begins`)
        p.dress?.(group)
        p.pose(group, b(to))
        group.updateMatrixWorld(true)
        const mine = p.settings.bladePaths.filter((x) => x.start < 1)
        if (mine.length > 1) return
        for (const u of [0, 0.5, 1]) near(group.localToWorld(new T.Vector3().fromArray(mine[0].sample(u, 0.78))), bladeAt(own(CHAIN, from + u * (to - from)), 0.78 * SHORT), 0.01, `${e.id}, swing ${n}, ${u} of the way`)
      })
    }
    // In the other part, whose arm swings as well, none of the eight has one that begins there.
    const swung = armed(CHAIN), away = follower(of('eteru-rock-splitter-iron'), swung.host, anchor, () => spans('cut'))
    away.look()
    for (const p of away.plan({}, 1.94)) assert(!(p.at(b(ROUND + 0.7)) >= 0 && p.at(b(ROUND + 0.7)) < 0.7), 'a trail begins in a part that is not its own')
    swung.clip = { ...CHAIN, name: 'put away', blade: { ...CHAIN.blade, drawn: [[0, ROUND]] } }
    const put = follower(of('eteru-rock-splitter-iron'), swung.host, anchor)
    put.look()
    assert.equal(put.found, 2, 'swings with the blade put away')
    // Where one goes that nobody chose a place for: to the point of that blade, unless it plays on every clip.
    const { bestAnchor, bladeOn } = await server.ssrLoadModule('/apps/studio/vfx/place.ts'), held = armed(CHAIN).host
    assert.deepEqual([bestAnchor(held, false).kind, bestAnchor(held, false, false).kind, bestAnchor(armed(CUT).host, false).kind], ['tip', 'socket', 'socket'])
    near(bladeOn(held).point, new T.Vector3(0, 0, -0.8), 1e-6, 'the point of the blade in its own space')
    // The sweeps.
    const sweep = follower(of('weapon-smear'), armed(CHAIN).host, anchor, () => spans('cut')), grip = new T.Vector3(), tip = new T.Vector3(), long = (t) => (assert(sweep.blade(t, grip, tip)), grip.distanceTo(tip))
    sweep.look()
    for (const t of [0.68, LAST + 0.68]) assert(Math.abs(long(t) - 0.8) < 0.01), near(tip, bladeAt(0.68, SHORT), 0.01, 'the point of the blade that is named')
    assert(Math.abs(long(ROUND + 0.1) - 0.8) < 0.01 && long(ROUND + 0.7) < 1e-3 && long(LAST - 0.01) < 1e-3, 'a sweep in a part that is not its own')
    // Volleys: one for each blow of its parts; steps: those in its parts.
    const shots = follower(of('eteru-ember-arrow'), armed(CHAIN).host, anchor, () => spans('other'))
    shots.look()
    assert.equal(shots.found, 2, 'the volleys of one part')
    const volleys = shots.plan({}, 2.6)
    assert(volleys.every((p) => p.at(b(ROUND - 0.05)) < 0) && volleys.some((p) => p.at(b(ROUND + 0.75)) >= 0), 'volleys outside their part')
    const legs = follower(of('eteru-hiking-boots-clay'), rig({ name: 'steps', dur: 3, walk: true, parts: [0, 1, 2].map((n) => ({ clip: n === 1 ? 'mid' : 'walk', from: n, to: n + 1, at: 0 })) }).host, anchor, () => [[1, 2]])
    legs.look()
    assert.equal(legs.found, 2, 'the steps of one part')
    say('chain ok')
  }

  // ---- beat ----
  {
    const s = rig(CUT), f = follower(of('eteru-rock-splitter-iron'), s.host, anchor)
    f.look()
    const step = (t, raw = 1 / 60) => (f.tick(raw), t === null ? (s.t = null) : s.pose(t), f.beat())
    for (let t = 0; t < 1.5; t += 1 / 60) step(t)
    const next = step(0.01)
    assert.equal(next.rounds, 1)
    assert(Math.abs(next.back - 1.5) < 1e-9 && Math.abs(next.all - 1.51) < 1e-9, JSON.stringify(next))
    step(1.2)
    assert.deepEqual([step(0.3).rounds, f.beat().back], [0, Infinity], 'moved back by hand')
    step(1.49)
    // The frame in which the clip runs out does not count yet: five of the six do.
    for (let i = 0; i < 6; i++) step(null, 0.1)
    assert(Math.abs(f.beat().t - 1.99) < 1e-9, 'after the end: ' + f.beat().t)
    const over = step(0.02, 0)
    assert.deepEqual([over.rounds, +over.back.toFixed(3)], [1, 2])
    assert.deepEqual(f.beat(0.5), { t: 0.5, rounds: 0, back: Infinity, all: 0.5 }, 'held')
    say('beat ok')
  }
} finally {
  await server.close()
}
