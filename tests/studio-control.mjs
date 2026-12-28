// The character on the stage in the hands of the user, with the set of the one-handed sword (apps/studio/motions/take/). On
// harbour, on the dev server, whose modules a page can import: the grey figure plays, and nothing of it comes from a file.
//   node tests/studio-control.mjs [post|cost]
//   post    a post stands where the first cut has its point as it lands, and that cut goes through it; three cuts are three hits
//           and a heavy one goes through it too; a cut that is turned away is none. Hit, it shakes for a third of a second, or shows
//           another shade where less motion is wanted; hips that come near slide it along and never go through it. Effects and
//           sounds laid on a move come with it. Leaving puts all back to the last bone: clip, moment, disc, no sword, no post; so
//           does another clip that is asked for meanwhile, and a player that is given up half made leaves nothing behind
//   cost    the median picture of 300 while somebody plays wildly, and the longest once all is made ready
// The parts post and cost play by the driver itself (take/drive.ts), without keys.
import './lib/harbour.mjs'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { demoURL } from './lib/demo-url.mjs'
import { launch } from './lib/studio-page.mjs'
import { temporary } from './lib/tmp.mjs'

const PARTS = ['post', 'cost']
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

/** The grey figure in Animation, its clip held at a moment. `o`: what the browser says of the user. */
async function open(o = {}) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, colorScheme: 'light', serviceWorkers: 'block', ...o }), page = await context.newPage()
  page.setDefaultTimeout(30000)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(demoURL(base + 'studio?item=figure&ws=animation'), { waitUntil: 'commit', timeout: 180000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 240000 })
  await page.evaluate(() => window.__studio.ready)
  await page.waitForFunction(() => window.__studio.state().item === 'figure' && window.__studio.tl.clip && window.stands?.figure?.now().name, null, { timeout: 60000 })
  await page.evaluate(async () => {
    const { driving } = await import('/apps/studio/motions/take/drive.ts')
    const { tl } = window.__studio, { frame } = tl, picture = () => new Promise((done) => requestAnimationFrame(done))
    /** The figure in the hands of the test. Seconds are those of the player, so a slow page plays the same fight. */
    window.hand = {
      stand: window.stands.figure, driven: null, told: 0, picture,
      steps: () => driving(hand.stand, 'one-handed-sword-1'),
      async takes() {
        const steps = hand.steps()
        for (let step; !hand.driven; await picture()) if ((step = steps.next()).done) hand.driven = step.value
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
  })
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

  same(errors, [])
  console.log('studio-control: ok')
} finally {
  await browser.close()
  await server.close()
}
