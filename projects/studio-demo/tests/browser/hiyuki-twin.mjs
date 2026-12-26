// Run with node projects/studio-demo/tests/browser/hiyuki-twin.mjs. Use the real Studio controls in an isolated, silent Chrome.
import { demoURL } from '../../../../tests/lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer, preview } from 'vite'
import { show } from '../../../../tests/lib/studio-page.mjs'

const notes = mkdtempSync(join(tmpdir(), 'studio-katana-'))
process.env.STUDIO_NOTES_DIR = notes
const build = process.argv[2]
const server = build
  ? await preview({ build: { outDir: build }, preview: { port: 0, host: '127.0.0.1' } })
  : await createServer({ server: { hmr: false, watch: null, host: '127.0.0.1', port: 14245 }, logLevel: 'error' })
let browser
try {
  if (!build) await server.listen()
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  const errors = []
  page.on('pageerror', e => { errors.push(e.message); console.error(e.message) })
  page.on('console', m => {
    if (/HIYUKI|THREE\.PropertyBinding|WebGLProgram: Shader Error/.test(m.text())) {
      console.error(m.text().slice(0, 450))
      errors.push(m.text().slice(0, 150))
    }
  })
  page.on('response', r => { if (r.status() >= 400) console.warn(r.status(), r.url().slice(-120)) })
  await page.addInitScript(() => {
    window.tracks = []
    const attach = AudioContext.prototype.createMediaElementSource
    AudioContext.prototype.createMediaElementSource = function (el) {
      window.tracks.push(el)
      return attach.call(this, el)
    }
  })
  if (!build) await page.route(/\/projects\/studio-demo\/studio\/avatar\.ts(\?|$)/, async route => {
    const response = await route.fetch()
    await route.fulfill({ response, body: (await response.text()).replace('body.add(model);', 'body.add(model); window.rig = model;') })
  })
  await page.goto(demoURL(server.resolvedUrls.local[0]), { waitUntil: 'commit' })
  await page.waitForSelector('canvas[data-ready]', { timeout: 180000 })
  await page.waitForFunction(() => window.__studio)
  await page.mouse.click(690, 422)
  await page.evaluate(() => __studio.choose('hiyuki'))
  await show(page, 'Hoạt ảnh')
  await page.waitForSelector('[data-clip="Hiyuki_Jade"]', { timeout: 30000 })
  assert.equal(await page.locator('[data-clip^=U], [data-clip^=J]').count(), 23)
  assert.equal(await page.locator('[data-clip^=D], [data-clip^=N], [data-clip^=L]:not([data-clip^=LT])').count(), 35)
  assert.equal(await page.locator('[data-clip^=LT]').count(), 4)
  assert.equal(await page.locator('[data-clip^=WS]').count(), 5)
  assert(await page.locator('[data-clip]').count() >= 70)
  console.log('All seven HIYUKI katana sets available')
  for (const [id, frame, part, start, frames] of [
    ['Hiyuki_Violet', 179, 'D07', 166, 360],
    ['Hiyuki_Moon', 92, 'N05', 84, 250],
    ['Hiyuki_Star', 36, 'L03', 33, 340],
    ['Hiyuki_Rose', 87, 'U02', 83, 425],
    ['Hiyuki_Jade', 193, 'J02', 181, 992],
    ['Hiyuki_Lightning', 159, 'LT04', 145, 326],
    ['Hiyuki_Water', 661, 'WS04', 576, 1080],
  ]) {
    await page.click('[data-clip="' + id + '"]')
    await page.waitForFunction(() => tracks.some(a => !a.paused && a.currentTime > 0 && a.readyState >= 2), null, { timeout: 10000 })
    const duration = await page.evaluate(() => __studio.now().dur)
    assert.equal(Math.round(duration * 60), frames)
    await page.evaluate(f => __studio.tl.seek(f / 60), frame)
    await page.waitForTimeout(900)
    assert(await page.evaluate(() => tracks.every(a => a.paused)))
    const pose = async () => page.evaluate(id => {
      if (!window.rig) return
      rig.updateWorldMatrix(true, true)
      const grip = rig.getObjectByName('katana_gripR')
      const root = rig.parent.getObjectByName(id + '_fx')
      if (!root || !grip.children.length) throw Error('Missing FX or weapon')
      return [grip.matrixWorld.elements, root.children.filter(c => c.visible).length]
    }, id)
    const hit = await pose()
    const snap = async (f) => {
      if (!process.env.SHOTS) return
      mkdirSync(process.env.SHOTS, { recursive: true })
      await page.screenshot({ path: join(process.env.SHOTS, id + '-' + f + '.jpg'), quality: 94 })
    }
    await snap(frame)
    await page.evaluate(() => __studio.tl.step(1))
    assert.equal(await page.evaluate(() => Math.round(__studio.now().t * 60)), frame + 1)
    assert.equal(await page.evaluate(() => Number(document.querySelector('[data-hook="scrub"]').step)), 1 / 60)
    await page.evaluate(() => { __studio.tl.setSpeed(0.5); __studio.tl.stop(false) })
    await page.waitForTimeout(520)
    const status = await page.evaluate(() => tracks.filter(a => !a.paused).map(a => [a.playbackRate, a.currentTime - __studio.now().t]))
    assert.equal(status.length, 1)
    assert.equal(status[0][0], 0.5)
    assert(Math.abs(status[0][1]) < 0.16, JSON.stringify(status))
    await page.evaluate(([name, f]) => { __studio.tl.pick(name); __studio.tl.seek(f / 60) }, [part, frame - start])
    await page.waitForTimeout(160)
    if (hit) {
      const chapter = await pose()
      // Float32 key times differ slightly after rebasing a chapter to zero.
      assert.equal(chapter[1], hit[1])
      console.log(id, "max grip error", Math.max(...chapter[0].map((n,i) => Math.abs(n - hit[0][i]))))
      assert(chapter[0].every((n, i) => Math.abs(n - hit[0][i]) < 1e-4))
    }
    await page.evaluate(name => { __studio.tl.setSpeed(1); __studio.tl.pick(name) }, id)
    const shots = {360:[61,156,192,202,209,249],250:[42,54,130,142,220],340:[74,125,158,185,198,204],425:[196,229],992:[506,638,707]}
    for (const f of shots[frames] ?? (frames === 326 ? [38, 104] : [342, 529, 609, 690])) {
      await page.evaluate(f => __studio.tl.seek(f / 60), f)
      await page.waitForTimeout(220)
      await snap(f)
    }
    if (frames === 250) for (const variant of ['Hiyuki_Moon_02', 'Hiyuki_Moon_03']) {
      assert(await page.evaluate(name => {
        if (!__studio.tl.pick(name)) return false
        __studio.tl.seek(92 / 60)
        return __studio.now().name === name && (!window.rig || !!rig.parent.getObjectByName(name + '_fx'))
      }, variant))
      await page.waitForTimeout(240)
      await snap(variant)
    }
    if (id === 'Hiyuki_Jade' && !build) await page.evaluate(() => {
      // These off-hand vertices used to pass within 9 mm of the handle
      // centreline. Recheck the same pose after cutting the J09 chapter.
      const skin = rig.getObjectByName('body_00001001')
      const sword = rig.getObjectByName('katana')
      function clearance(frame, vertex) {
        __studio.tl.seek(frame / 60)
        rig.updateWorldMatrix(true, true)
        const p = sword.worldToLocal(skin.localToWorld(skin.getVertexPosition(vertex, sword.position.clone()))).multiplyScalar(1000)
        return Math.hypot(p.x+.22, p.y+9.45-.083*p.z+.000195*p.z*p.z)
      }
      for (const [f, i] of [[50,6251],[247,7051],[411,6050],[461,6594],[494,6401],[755,6944]]) {
        if (!(clearance(f, i) > 20)) throw Error('Jade palm at '+f)
      }
      const distance = clearance(664, 5821)
      if (!__studio.tl.pick('J09') || !(distance>20 && Math.abs(clearance(664-608,5821)-distance)<.1))
        throw Error('Jade grip in J09')
    })
    await page.evaluate(() => __studio.tl.pick('idle'))
    await page.waitForTimeout(180)
    assert(await page.evaluate(() => tracks.every(a => a.paused) && (!window.rig || !rig.parent.children.some(c => c.name.endsWith('_fx')))))
    console.log(id, 'OK, half-speed offset', status[0][1])
  }
  await page.evaluate(() => {
    __studio.tl.setLoop(true)
    __studio.tl.pick('Hiyuki_Jade')
    __studio.tl.seek(16.48)
    __studio.tl.stop(false)
  })
  await page.waitForFunction(() => __studio.now().name === 'Hiyuki_Jade' && __studio.now().t < 1)
  await page.evaluate(() => __studio.choose('tacet'))
  await page.waitForTimeout(220)
  assert(await page.evaluate(() => tracks.every(a => a.paused)))
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  if (build) await new Promise(resolve => server.httpServer.close(resolve))
  else await server.close()
  rmSync(notes, { recursive: true, force: true })
}
