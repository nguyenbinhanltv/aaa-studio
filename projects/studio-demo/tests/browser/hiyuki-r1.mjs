// Run with node projects/studio-demo/tests/browser/hiyuki-r1.mjs. Use the real Studio controls in an isolated, silent Chrome.
import { demoURL } from '../../../../tests/lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer, preview } from 'vite'
import { show } from '../../../../tests/lib/studio-page.mjs'

const notes = mkdtempSync(join(tmpdir(), 'studio-r1-'))
process.env.STUDIO_NOTES_DIR = notes
const build = process.argv[2]
const server = build
  ? await preview({ build: { outDir: build }, preview: { port: 0, host: '127.0.0.1' } })
  : await createServer({ server: { hmr: false, watch: null, host: '127.0.0.1', port: 14633 }, logLevel: 'error' })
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
    window.spoken = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer?.numberOfChannels === 1)
        spoken.push({ frame: __studio.now().t * 60, pitch: this.playbackRate.value })
      return start.apply(this, args)
    }
    const attach = AudioContext.prototype.createMediaElementSource
    AudioContext.prototype.createMediaElementSource = function (el) {
      window.tracks.push(el)
      return attach.call(this, el)
    }
  })
  if (!build) await page.route(/\/projects\/studio-demo\/studio\/avatar\.ts(\?|$)/, async route => {
    const response = await route.fetch()
    await route.fulfill({ response, body: (await response.text()).replace('body.add(model);', 'body.add(model); window.rig = model; window.stand = holder;') })
  })
  await page.goto(demoURL(server.resolvedUrls.local[0]), { waitUntil: 'commit' })
  await page.waitForSelector('canvas[data-ready]', { timeout: 180000 })
  await page.waitForFunction(() => window.__studio)
  await page.mouse.click(690, 422)
  await page.evaluate(() => __studio.choose('hiyuki'))
  await show(page, 'Hoạt ảnh')
  await page.waitForSelector('[data-clip="Hiyuki_Loi_Giang"]', { timeout: 45000 })
  const shot = async (name) => {
    if (!process.env.SHOTS) return
    mkdirSync(process.env.SHOTS, { recursive: true })
    await page.screenshot({ path: join(process.env.SHOTS, name+'.jpg'), quality: 90 })
  }
  const seek = async f => {
    await page.evaluate(f => __studio.tl.seek(f / 60), f)
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
  }
  for (const [id,frames,marks] of [
    ['Hiyuki_Loi_Giang',416,[45,154,231,238,354]],
    ['Hiyuki_Anh_Liet',451,[135,195,221,290,360]],
    ['Hiyuki_Hoa_Luan',251,[5,37,56,68,72,79,128,225]],
  ]) {
    console.log('Selecting',id)
    await page.click('[data-clip="'+id+'"]')
    await page.waitForFunction(() => tracks.some(a => !a.paused && a.currentTime > 0 && a.readyState >= 2), null, { timeout: 15000 })
    assert.equal(Math.round((await page.evaluate(() => __studio.now().dur))*60), frames)
    const cue = {416:192,451:101,251:37}[frames]
    await seek(cue-10)
    await page.evaluate(()=>{spoken.length=0;__studio.tl.setSpeed(.5);__studio.tl.stop(false)})
    await page.waitForFunction(f=>__studio.now().t*60>f+7,cue,{timeout:10000})
    const speech=await page.evaluate(()=>{__studio.tl.stop(true);return spoken})
    assert.equal(speech.length,1,id+' battle cry')
    assert.equal(speech[0].pitch,1)
    assert(speech[0].frame>=cue-.01 && speech[0].frame<cue+5)
    await page.evaluate(()=>__studio.tl.setSpeed(1))
    for (const f of marks) {
      await seek(f)
      assert.equal(Math.round((await page.evaluate(() => __studio.now().t))*60), f)
      assert(await page.evaluate(() => tracks.every(a => a.paused)))
      await shot(id+'-'+f)
    }
    const pose = () => page.evaluate(name => {
      if (!window.rig) return null
      stand.updateMatrixWorld(true)
      const g = rig.getObjectByName('katana_gripR')
      const set = rig.parent.getObjectByName(name+'_fx')
      if (!set || !g.getObjectByName('katana')) throw Error('Missing stage or katana')
      const tip = g.localToWorld(g.position.clone().set(0,.794,0))
      return set.worldToLocal(tip).toArray()
    },id)
    await seek(marks[1])
    const first = await pose()
    // Reference grip coordinates in stand space, independent of the viewport's lift and travel.
    const tips = {416:[.43597,.83016,2.79566],451:[-.04929,1.19604,10.48843],251:[-.45987,.82128,-1.22671]}
    if (first) assert(first.every((v,i) => Math.abs(v - tips[frames][i]) < .0001))
    await page.evaluate(() => __studio.tl.setStill(false))
    const moving = await pose()
    if (moving) assert(moving.every((v,i) => Math.abs(v-first[i]) < .0001))
    await page.evaluate(() => __studio.tl.setStill(true))
    await page.evaluate(() => __studio.tl.step(1))
    assert.equal(Math.round((await page.evaluate(() => __studio.now().t))*60),marks[1]+1)
    await seek(0)
    await seek(marks[1])
    assert.deepEqual(await pose(),first)
    await page.locator('[data-r1] input').uncheck()
    await seek(marks[1])
    assert.deepEqual(await pose(),first)
    await shot(id+'-clean')
    await page.locator('[data-r1] input').check()
    await page.locator('[data-r1] select').first().selectOption('wide')
    await seek(marks[2])
    await shot(id+'-wide')
    await page.locator('[data-r1] select').first().selectOption('film')
    if (frames===251) {
      assert.equal(await page.locator('[data-r1] select').last().inputValue(), 'B')
      await page.locator('[data-r1] select').last().selectOption('A')
    }
    await page.evaluate(() => { __studio.tl.setSpeed(.5); __studio.tl.stop(false) })
    await page.waitForTimeout(720)
    const state=await page.evaluate(() => tracks.filter(a => !a.paused).map(a => [a.playbackRate,a.currentTime-__studio.now().t,a.src]))
    console.log(id,first,state)
    assert.equal(state.length,1)
    assert.equal(state[0][0],.5)
    assert(Math.abs(state[0][1])<.16)
    if (frames===251) assert.match(state[0][2],/hoa-luan-a/)
    await page.evaluate(() => __studio.tl.setSpeed(1))
  }
  await page.evaluate(() => { __studio.tl.setLoop(true); __studio.tl.seek(250/60); __studio.tl.stop(false) })
  await page.waitForFunction(() => __studio.now().name==='Hiyuki_Hoa_Luan' && __studio.now().t<1)
  await page.evaluate(() => __studio.tl.pick('idle'))
  await page.waitForTimeout(250)
  assert(await page.evaluate(() => tracks.every(a=>a.paused) && (!window.rig || !rig.parent.children.some(c => c.name.endsWith('_fx')))))
  await shot('idle')
  await page.evaluate(() => { __studio.tl.pick('Hiyuki_Anh_Liet'); __studio.tl.seek(221/60); __studio.tl.stop(false) })
  await page.waitForTimeout(200)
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
