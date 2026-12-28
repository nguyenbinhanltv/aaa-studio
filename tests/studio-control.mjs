// The character on the stage in the hands of the user, with the set of the one-handed sword (apps/studio/motions/take/). On
// harbour, on the dev server, whose modules a page can import: the grey figure plays, and nothing of it comes from a file.
//   node tests/studio-control.mjs [post|laid|cost]
//   post    a post stands where the first cut has its point as it lands, and that cut goes through it; three cuts are three hits
//           and a heavy one goes through it too; a cut that is turned away is none. Hit, it shakes for a third of a second, or shows
//           another shade where less motion is wanted; hips that come near slide it along and never go through it. Leaving puts
//           all back to the last bone, also of the hair: clip, moment, disc, seat, no sword, no post; so does another clip that is
//           asked for meanwhile, and a player that is given up half made leaves nothing behind
//   laid    an effect and a sound on a cut begin at their frame each time that cut is played, those on a walk with each round of it;
//           the effects of all moves are built before the first press, and one that follows a move draws nothing
//   cost    the median picture of twelve seconds while somebody plays wildly, and the longest once all is made ready
// These parts play by the driver itself (take/drive.ts), without keys.
import './lib/harbour.mjs'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { demoURL } from './lib/demo-url.mjs'
import { launch } from './lib/studio-page.mjs'
import { temporary } from './lib/tmp.mjs'

const PARTS = ['post', 'laid', 'cost']
const part = process.argv[2], does = (name) => !part || part === name
if (part && !PARTS.includes(part)) throw Error(`unknown part ${part}: node tests/studio-control.mjs [${PARTS.join('|')}]`)
const say = (...a) => console.log('[studio-control]', ...a), same = assert.deepEqual
const tmp = temporary('studio-control-').path
process.env.STUDIO_NOTES_DIR = join(tmp, 'notes')

/** The stands are nobody's business outside the Studio. For this test the page keeps each by its character: `stands.figure`. */
const kept = {
  name: 'kept-stands',
  enforce: 'pre',
  transform(code, id) {
    if (!/\/apps\/studio\/vrm-stand\.ts$/.test(id.split('?')[0])) return
    const made = code.replace('export function vrmStand(', 'export const vrmStand: typeof makes = (...of) => (((window as any).stands ??= {})[of[2].id] = makes(...of));\nfunction makes(')
    assert.notEqual(made, code, 'the stand is made elsewhere now')
    return made
  },
}
const { createServer } = await import('vite')
const server = await createServer({ plugins: [kept], server: { host: '127.0.0.1', port: 14367, strictPort: true, hmr: false }, cacheDir: join(tmp, 'deps'), logLevel: 'error' })
await server.listen()
const base = `http://127.0.0.1:${server.httpServer.address().port}/` // the port moves in a second test slot (tests/lib/slot-ports.mjs)
const browser = await launch(), errors = []

const { localEditor } = await import('../apps/api/editor.ts'), { sampleVRM } = await import('../packages/avatar/sample-vrm.mjs')
const { state, revision } = await localEditor()
/** A character with hair that swings. */
const HAIRY = 'model:' + (await localEditor({ action: 'save', base: revision, state, upload: { label: 'sample.vrm', base64: Buffer.from(sampleVRM({ name: 'Sample' })).toString('base64') } })).state.models.at(-1).id

/** Somebody in Animation, the grey figure, its clip held at a moment. `o`: what the browser says of the user. */
async function open(o = {}, item = 'figure') {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, colorScheme: 'light', serviceWorkers: 'block', ...o }), page = await context.newPage()
  page.setDefaultTimeout(30000)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(demoURL(`${base}studio?item=${item}&ws=animation`), { waitUntil: 'commit', timeout: 180000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 240000 })
  await page.evaluate(() => window.__studio.ready)
  await page.waitForFunction((item) => window.__studio.state().item === item && window.__studio.tl.clip && window.stands?.[item]?.now().name, item, { timeout: 60000 })
  await page.evaluate(async (item) => {
    const { driving } = await import('/apps/studio/motions/take/drive.ts')
    const { tl } = window.__studio, { frame } = tl, picture = () => new Promise((done) => requestAnimationFrame(done))
    /** The character in the hands of the test. Seconds are those of the player, so a slow page plays the same fight. */
    window.hand = {
      stand: window.stands[item], driven: null, told: 0, picture,
      steps: () => driving(hand.stand, 'one-handed-sword-1'),
      async takes() {
        const steps = hand.steps()
        while (!hand.driven) {
          const step = steps.next()
          if (step.done) hand.driven = step.value
          else await picture()
        }
        hand.told = 0
        hand.driven.on(() => hand.told++)
        // The bar plays its own clip again as soon as it sees another one. Whoever has the keys keeps it from looking (mount/take.ts).
        tl.frame = () => {}
        tl.stop(false)
      },
      /** Leaves with the clip held where it was. */
      leaves() {
        tl.stop(true)
        const run = hand.driven.stop()
        hand.driven = null
        tl.frame = frame
        return run
      },
      seconds: () => hand.stand.now().t,
      post: () => hand.stand.holder.getObjectByName('post'),
      hips: () => hand.driven.player.frame().at.get('hips'),
      /** Plays what is on the list, [second, press or where the keys point], up to that second, and looks at each picture. */
      async plays(list, until, look = () => {}) {
        const from = hand.seconds(), left = [...list]
        for (;;) {
          const t = hand.seconds() - from
          while (left.length && left[0][0] <= t) ((what) => (typeof what === 'string' ? hand.driven.press(what) : hand.driven.go(what)))(left.shift()[1])
          look(t)
          if (t >= until) return hand.driven.hits
          await picture()
        }
      },
      /** Every bone, and what else of the stand could stay behind. */
      state() {
        const { holder, now, sword } = hand.stand, bones = []
        holder.updateWorldMatrix(true, true)
        holder.traverse((o) => o.isBone && bones.push(...o.matrixWorld.elements))
        return { bones, now: now(), sword: sword(), post: !!hand.post(), things: holder.children.map((c) => [c.name, c.visible]), tl: [tl.clip, tl.stopped, tl.speed, tl.loop, tl.still] }
      },
    }
    tl.seek(0.7)
  }, item)
  return page
}

try {
  if (does('post')) {
    const page = await open(), v = (fn, arg) => page.evaluate(fn, arg)
    const before = await v(() => hand.state())
    // Given up half made.
    await v(async () => {
      const steps = hand.steps()
      for (let i = 0; i < 9; i++) steps.next(), await hand.picture()
      steps.return()
    })
    same(await v(() => hand.state()), before, 'a player that was given up left something')
    /** A fresh start, the presses, then leaving. */
    const fight = (list, until = 2.5) => v(async ([list, until]) => {
      await hand.takes()
      const post = hand.post(), { k } = hand.driven.player.body, stood = post.position.clone(), leans = []
      let near = Infinity, last = -1, shakes = [Infinity, -Infinity]
      const hits = await hand.plays(list, until, (t) => {
        const { x, z } = hand.hips(), angle = 2 * Math.acos(Math.min(1, Math.abs(post.quaternion.w)))
        near = Math.min(near, Math.hypot(post.position.x - x, post.position.z - z) / k)
        if (hand.driven.hits > last) (last = hand.driven.hits), leans.push(0)
        leans[leans.length - 1] = Math.max(leans[leans.length - 1], angle)
        if (angle > 1e-4) shakes = [Math.min(shakes[0], t), Math.max(shakes[1], t)]
      })
      const said = { hits, told: hand.told, near, leans, shakes: shakes[1] - shakes[0], moved: post.position.distanceTo(stood) / k, stood: stood.toArray(), blade: hand.stand.sword(), name: hand.stand.now().name }
      return { ...said, run: hand.leaves().inputs.length }
    }, [list, until])
    const one = await fight([[0.1, 'attack']], 1.5)
    same([one.hits, one.told, one.blade, one.name, one.run], [1, 1, 'grey', 'last-run', 1], 'the first cut from the start')
    assert.ok(one.stood[1] === 0 && one.stood[2] > 0.8, 'the post stands at ' + one.stood)
    assert.ok(one.leans[0] === 0 && one.leans[1] > 0.02 && one.leans[1] < 0.12 && one.shakes < 0.4, `it leans ${one.leans} for ${one.shakes} s`)
    const three = await fight([[0.1, 'attack'], [0.55, 'attack'], [1, 'attack']])
    same([three.hits, three.told], [3, 3], 'three cuts')
    assert.ok(three.moved > 0.3 && three.near > 0.4, `the hips came within ${three.near} and moved it by ${three.moved}`)
    same((await fight([[0.1, 'heavy']])).hits, 1, 'the heavy cut')
    const away = await fight([[0.05, { x: 0, z: -1 }], [0.1, 'attack'], [0.2, { x: 0, z: 0 }]])
    same([away.hits, away.told, away.leans], [0, 0, [0]], 'a cut turned away')
    const walked = await fight([[0.1, { x: one.stood[0], z: one.stood[2] }]], 3)
    assert.ok(walked.moved > 1 && walked.near > 0.45 && walked.hits === 0, `walked into, it moved by ${walked.moved} with the hips ${walked.near} away`)
    same(await v(() => hand.state()), before, 'it is not as it was')

    // Another clip is asked for: whoever drives has left before it plays.
    await v(async () => (await hand.takes(), hand.plays([[0.1, 'attack']], 0.3)))
    same(await v(async () => (hand.stand.play('walk-1'), [hand.stand.now().name, !!hand.post(), hand.stand.sword()])), ['walk-1', false, null], 'another clip')
    await page.context().close()

    const other = await open({}, HAIRY)
    for (const [clip, still] of [['run-1', true], ['walk-1', false], ['seated-1', true], ['one-handed-sword-1', true]]) {
      const [was, is, swung] = await other.evaluate(async ([clip, still]) => {
        const { tl, commands } = window.__studio
        // A set that is only tried, or a clip of the list.
        await commands.run(tl.list().some((c) => c.name === clip) ? 'clip.play' : 'clip.add', clip)
        for (let n = 0; hand.stand.now().name !== clip; await hand.picture()) if (++n > 1500) throw Error(clip + ' does not play')
        tl.setStill(still)
        tl.stop(false)
        for (const until = performance.now() + 1500; performance.now() < until; ) await hand.picture()
        tl.stop(true)
        await hand.picture()
        const was = hand.state()
        await hand.takes()
        await hand.plays([[0.1, 'attack'], [0.5, 'skill']], 1)
        const swung = hand.state().bones.some((x, i) => Math.abs(x - was.bones[i]) > 0.05)
        hand.leaves()
        await hand.picture()
        await hand.picture()
        return [was, hand.state(), swung]
      }, [clip, still])
      assert.ok(swung, clip + ': nobody moved')
      same(is, was, `it is not as it was in ${clip}`)
    }
    await other.context().close()

    const calm = await open({ reducedMotion: 'reduce' })
    const quiet = await calm.evaluate(async () => {
      await hand.takes()
      const post = hand.post(), shades = new Set()
      let leans = 0
      const colour = () => post.material.color.getHexString(), was = colour()
      const hits = await hand.plays([[0.1, 'attack']], 1.5, () => ((leans = Math.max(leans, 1 - Math.abs(post.quaternion.w))), shades.add(colour())))
      return { hits, leans, shades: shades.size, back: colour() === was }
    })
    same(quiet, { hits: 1, leans: 0, shades: 2, back: true }, 'with less motion')
    await calm.context().close()
    say(`post: 1, 3, 1 and no hits; it leans over by ${(one.leans[1] * 57.3).toFixed(1)} degrees for ${one.shakes.toFixed(2)} s; walked into it slides ${walked.moved.toFixed(1)} m along`)
  }

  if (does('laid')) {
    const page = await open()
    if ((await page.getAttribute('#mute', 'aria-pressed')) === 'true') await page.click('#mute')
    const CLASH = 'eteru-weapon-clash', [CUT, WALK] = ['sword-slash-1', 'walk-1']
    const got = await page.evaluate(async ([CLASH, CUT, WALK]) => {
      const [{ placed }, { placedSounds }] = await Promise.all([import('/apps/studio/vfx/placed.ts'), import('/apps/studio/sfx/placed.ts')]), { vfx, sounds } = window.__studio
      const on = (clip, frame, more) => ({ item: 'figure', clip, frame, rated: true, ...more }), effect = (clip, frame, more) => on(clip, frame, { effect: CLASH, offset: [0, 0, 0], scale: 1, ...more })
      placed.keep([['cut', effect(CUT, 22)], ['walk', effect(WALK, 10)], ['later', effect('sword-heavy-1', 30)], ['trail', effect(CUT, 0, { effect: 'eteru-rock-splitter-iron', anchor: 'clip' })]])
      placedSounds.keep([['ring', on(CUT, 22, { sound: 'slot:clang', level: 1 })], ['step', on(WALK, 10, { sound: 'slot:clang', level: 1 })]])
      const starts = [], start = AudioBufferSourceNode.prototype.start
      let clock
      AudioBufferSourceNode.prototype.start = function (when = 0, ...more) {
        if (this.context instanceof AudioContext && this.buffer.duration > 0.01 && !this.loop) (clock = this.context), starts.push(Math.max(when, clock.currentTime))
        return start.call(this, when, ...more)
      }
      await hand.takes()
      // The first sound of a page wakes the browser's audio, whose clock may stand still for a moment then.
      await hand.plays([[0.1, 'attack']], 1.5)
      await vfx.settled()
      await sounds.settled()
      const built = vfx.placed().map((e) => [e.id, e.built, e.here]), seen = [], from = hand.seconds()
      starts.length = 0
      await hand.plays([[0.1, 'attack'], [1.4, 'attack'], [2.6, { x: 0, z: 1 }], [5.2, { x: 0, z: 0 }]], 6, () => seen.push({ t: hand.seconds(), clock: clock.currentTime, effects: Object.fromEntries(vfx.placed().map((e) => [e.id, e.seconds])), draws: vfx.placed().find((e) => e.id === 'trail').draws }))
      const { player } = hand.driven, laid = player.laid.filter(({ at }) => at >= from).map(({ motion, at, frame }) => ({ motion, at, frame })), { parts, open } = hand.stand.open()
      const round = player.motion(WALK).frames.length - 1
      hand.leaves()
      await hand.picture()
      await hand.picture()
      return { built, seen, starts, laid, parts, open, round, after: vfx.placed().map((e) => e.here) }
    }, [CLASH, CUT, WALK])
    same(got.built, [['cut', true, true], ['walk', true, true], ['later', true, true], ['trail', true, true]], 'what may come is not there')
    assert.ok(got.open.length > 9 && new Set(got.open).size === got.open.length && got.parts.every((p) => got.open.includes(p.clip)), 'the clips that may come')
    same([got.after, Math.max(...got.seen.map((s) => s.draws))], [[false, false, false, false], 0], 'after leaving, and the trail')
    // When they have to begin: the frame of the clip each time that motion was laid, and in each round of the walk.
    const cuts = got.laid.filter((l) => l.motion === CUT).map((l) => l.at + 22 / 60), walk = got.laid.find((l) => l.motion === WALK), ends = got.laid.find((l) => l.at > walk.at).at
    const steps = [0, 1, 2, 3, 4, 5].map((n) => walk.at + (10 - walk.frame + n * got.round) / 60).filter((t) => t >= walk.at && t < ends)
    assert.ok(cuts.length === 2 && steps.length > 1, `${cuts.length} cuts and ${steps.length} rounds`)
    /** Where an effect began anew, by the second it was in when it was seen first. */
    const begins = (id) => got.seen.flatMap(({ t, effects }, i) => (effects[id] !== null && (!i || got.seen[i - 1].effects[id] === null || effects[id] < got.seen[i - 1].effects[id]) && effects[id] < 0.2 ? [t - effects[id]] : []))
    const near = (got, want, by, what) => (assert.equal(got.length, want.length, `${what}: ${got} for ${want}`), Math.max(...got.map((t, i) => Math.abs(t - want[i])))), off = (is, by, what) => (assert.ok(is < by, `${what} is ${is} s off`), (1000 * is).toFixed(0))
    const heard = got.starts.map((at) => ((s) => s.t - (s.clock - at))(got.seen.find((s) => s.clock >= at) ?? got.seen.at(-1)))
    const late = [off(near(begins('cut'), cuts, 'cut'), 0.02, 'the spark of the cut'), off(near(begins('walk'), steps), 0.02, 'the spark of the walk'), off(near(heard, [...cuts, ...steps]), 0.06, 'a sound')]
    await page.context().close()
    say(`laid: 2 cuts and ${steps.length} rounds of a walk; the sparks are ${late[0]} and ${late[1]} ms off their frames at worst, the sounds ${late[2]} ms`)
  }

  if (does('cost')) {
    const page = await open()
    const cost = await page.evaluate(async () => {
      const middle = (list, share = 0.5) => [...list].sort((a, b) => a - b)[Math.floor(share * (list.length - 1))]
      const steps = [], next = hand.steps, long = []
      hand.steps = function* () {
        for (const made = next(); ; ) {
          const from = performance.now(), step = made.next()
          steps.push(performance.now() - from)
          if (step.done) return step.value
          yield
        }
      }
      let seed = 7
      const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647, one = (list) => list[Math.floor(chance() * list.length)]
      await hand.takes()
      const { stand } = hand, { tick } = stand, own = []
      stand.tick = (...of) => {
        const from = performance.now()
        tick.apply(stand, of)
        own.push(performance.now() - from)
      }
      let last = performance.now(), at = 0
      while (long.length < 300 || hand.seconds() < 12) {
        const t = hand.seconds()
        if (t >= at) {
          at = t + 0.1 + chance() * 0.5
          const way = chance() * 2 * Math.PI
          if (chance() < 0.4) hand.driven.go({ x: Math.sin(way), z: Math.cos(way), run: chance() < 0.5 })
          else hand.driven.press(one(['attack', 'attack', 'attack', 'heavy', 'skill', 'dodge', 'hurt']))
        }
        await hand.picture()
        const now = performance.now()
        long.push(now - last)
        last = now
      }
      stand.tick = tick
      const moves = hand.driven.player.laid.length, hits = hand.driven.hits
      hand.leaves()
      return { pictures: long.length, steps: [steps.length, middle(steps), Math.max(...steps)], long: [middle(long), middle(long, 0.95), Math.max(...long)], own: [middle(own), middle(own, 0.95), Math.max(...own)], moves, hits }
    })
    const ms = (list) => list.map((x) => x.toFixed(1)).join(' / ')
    say(`cost: made ready in ${cost.steps[0]} steps, ${ms(cost.steps.slice(1))} ms (median, longest); ${cost.pictures} pictures with ${cost.moves} motions and ${cost.hits} hits: ${ms(cost.long)} ms from one to the next (median, 95 of 100, longest), the stand alone ${ms(cost.own)} ms`)
    assert.ok(cost.long[0] <= 17.5, `a picture takes ${cost.long[0]} ms`)
    await page.context().close()
  }

  same(errors, [])
  console.log('studio-control: ok')
} finally {
  await browser.close()
  await server.close()
}
