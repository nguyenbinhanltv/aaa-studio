// A clip as it was, on Studio Demo's own fighter (docs/planning/studio-next.md, CP3): its clips are baked files played by the
// project's rig, not by a model's own clip player, and a skill's effects belong to the clip. The Versions tab itself is
// proven on a figure made for it in tests/clip-versions.mjs.
//   node projects/studio-demo/tests/browser/hiyuki-versions.mjs <buildDir>
// The clip before is Violet Sever altered on its way to the page: the right hand turned 20° in all of it, the elbow up to 12°
// around frame 120, and the hips 6 cm up from frame 200. The tab says so and nothing else; the old body is on the frame of
// the new one at 1x, 0.25x and 2x, also held in place; the skill's effects are drawn only when asked for. Port 14377, a
// temporary AAA_HOME, headless Chrome with --mute-audio.
import { demoURL } from '../../../../tests/lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { buildDir, launch } from '../../../../tests/lib/studio-page.mjs'

const outDir = buildDir('node projects/studio-demo/tests/browser/hiyuki-versions.mjs <buildDir>', true)
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, not ${b}`)

// ---- the clip before its change ------------------------------------------------------------------------------------------
const VIOLET = /\/assets\/violet\.json-[^/]*\.gz/, CLIP = 'Hiyuki_Violet', HAND = 20, ELBOW = 12
const now = JSON.parse(gunzipSync(readFileSync(join(outDir, 'assets', readdirSync(join(outDir, 'assets')).find((f) => /^violet\.json-.*\.gz$/.test(f))))))
const before = structuredClone(now)
const track = (d, name) => d.clip.tracks.find((t) => t.name === name)
const bump = (f) => (Math.abs(f - 120) < 20 ? Math.cos(((f - 120) / 40) * Math.PI) ** 2 : 0)
/** The bone turned by `deg(frame)` about its own `axis`. */
const turn = (name, axis, deg) => {
  const { values: v } = track(before, name + '.quaternion')
  for (let f = 0; f < v.length / 4; f++) {
    const a = (deg(f) * Math.PI) / 360, r = [0, 0, 0, Math.cos(a)], [x, y, z, w] = v.slice(f * 4, f * 4 + 4)
    r[axis] = Math.sin(a)
    v.splice(f * 4, 4, w * r[0] + x * r[3] + y * r[2] - z * r[1], w * r[1] - x * r[2] + y * r[3] + z * r[0], w * r[2] + x * r[1] - y * r[0] + z * r[3], w * r[3] - x * r[0] - y * r[1] - z * r[2])
  }
}
turn('handR', 0, () => HAND)
turn('lower_armR', 2, (f) => ELBOW * bump(f))
{
  const { values: v, times } = track(before, 'hips.position')
  times.forEach((t, k) => t * 60 >= 199.5 && (v[k * 3 + 1] += 0.06))
}

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14377, strictPort: true }, logLevel: 'error' })
const browser = await launch(), errors = [], TAB = '#studio [data-ui="versions"]'
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  p.on('pageerror', (e) => errors.push(e.message))
  await p.addInitScript(() => {
    window.__THREE_DEVTOOLS__ = new EventTarget()
    window.scenes = []
    window.__THREE_DEVTOOLS__.addEventListener('observe', (e) => e.detail.isScene && window.scenes.push(e.detail))
    /** The bodies on stage: a bone of the clip as it is and the same one as it was. */
    window.two = (name) => {
      const found = []
      for (const s of window.scenes) s.traverse((o) => o.name === name && found.push(o))
      const kept = (o) => { for (; o; o = o.parent) if (o.matrixAutoUpdate === false && o.parent?.isScene) return true; return false }
      return [found.find((o) => !kept(o)), found.find(kept)]
    }
  })
  await p.route(VIOLET, (r) => r.fulfill({ status: 200, contentType: 'application/octet-stream', body: gzipSync(JSON.stringify(before)) }))
  const run = (id, args) => p.evaluate(([id, args]) => window.__studio.commands.run(id, args), [id, args])
  const go = async () => {
    await p.goto(demoURL(`${server.resolvedUrls.local[0]}?ws=animation&item=hiyuki&dock=versions&clip=${CLIP}&t=2`))
    await p.waitForFunction(() => window.__studio?.ready && document.querySelector('canvas[data-ready]'), null, { timeout: 60000 })
    await p.evaluate(() => window.__studio.ready)
  }
  const compared = () => p.waitForFunction(() => window.__studio.versions.shown.chosen, null, { timeout: 20000 })
  await go()
  await p.locator(`${TAB} [data-cmd="version.keep"]`).click()
  await compared()
  // ---- the clip changes, and what is different is told
  await p.unroute(VIOLET)
  await go()
  await compared()
  const chosen = await p.evaluate(() => window.__studio.versions.shown.chosen)
  const from = [...Array(361).keys()].filter((f) => ELBOW * bump(f) >= 1)
  const told = chosen.parts.map((x) => [x.name, x.kind, x.from, x.to])
  assert.deepEqual(told.sort(), [['handR', 'turn', 0, 360], ['hips', 'place', 200, 360], ['lower_armR', 'turn', from[0], from.at(-1)]])
  const of = (name) => chosen.parts.find((x) => x.name === name)
  near(of('handR').much, HAND, 0.1, 'the hand'), near(of('lower_armR').much, ELBOW, 0.1, 'the elbow'), near(of('hips').much, 6, 0.1, 'the hips')
  assert.equal(of('lower_armR').worst, 120)
  console.log('[hiyuki-versions] the bones, degrees, centimetres and frames of a change')

  // ---- one clock: the hand moves in the clip, so another frame would be another angle
  const clocks = (speed) => p.evaluate(async (speed) => {
    const S = window.__studio, seen = []
    S.tl.setSpeed(speed)
    await S.commands.run('time.goto', 60)
    await S.commands.run('play.toggle')
    const [a, b] = window.two('handR'), [c, d] = window.two('upper_armR'), [e, f] = window.two('hips')
    for (let k = 0; k < 40; k++) {
      await new Promise((r) => requestAnimationFrame(r))
      seen.push([a.quaternion.angleTo(b.quaternion) * (180 / Math.PI), c.quaternion.angleTo(d.quaternion) * (180 / Math.PI), e.position.distanceTo(f.position), S.now().t])
    }
    S.tl.stop(true)
    S.tl.setSpeed(1)
    return seen
  }, speed)
  for (const speed of [1, 0.25, 2]) {
    const seen = await clocks(speed)
    for (const [hand, arm, hips] of seen) near(hand, HAND, 0.3, `the hand at ${speed}x`), near(arm, 0, 0.05, `the upper arm at ${speed}x`), near(hips, 0, 1e-3, 'the hips before frame 200')
    assert.ok(new Set(seen.map((x) => x[3])).size > 10, 'the clip played')
  }
  // Held on a frame after 200, in place or not, the old hips are 6 cm up and no more.
  for (const still of [true, false]) {
    await run('play.still', still)
    await run('time.goto', 300)
    await p.waitForTimeout(150)
    const [x, y, z] = await p.evaluate(() => { const [a, b] = window.two('hips'); return b.position.clone().sub(a.position).toArray() })
    near(Math.hypot(x, y, z), 0.06, 2e-3, `the hips, in place ${still}`)
  }
  const drawn = () => p.evaluate(async () => {
    const scene = window.scenes.find((s) => s.getObjectByName('Hiyuki_Violet_fx')), fx = []
    let n = 0
    scene.getObjectByName('Hiyuki_Violet_fx').traverse((o) => o.isMesh && fx.push(o))
    for (const o of fx) o.onAfterRender = () => n++
    for (let k = 0; k < 5; k++) await new Promise((r) => requestAnimationFrame(r))
    for (const o of fx) o.onAfterRender = () => {}
    return n
  })
  await run('time.goto', 120)
  await p.waitForTimeout(200)
  assert.equal(await drawn(), 0, 'effects are left out')
  await p.locator(`${TAB} [data-cmd="version.effects"]`).click()
  assert.ok((await drawn()) > 0, 'effects are drawn when asked for')
  assert.deepEqual(errors, [], 'page errors')
  console.log('[hiyuki-versions] ok')
} finally {
  await browser.close()
  await server.close()
}
process.exit(0)
