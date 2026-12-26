// node projects/studio-demo/tests/browser/hiyuki-kohaku.mjs — observe actual Web Audio sources in a muted, isolated Studio.
import { demoURL } from '../../../../tests/lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import '../../../../tests/lib/vietnamese.mjs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const notes = mkdtempSync(join(tmpdir(), 'iai-voice-'))
process.env.STUDIO_NOTES_DIR = notes
const server = await createServer({ server: { hmr: false, watch: null, host: '127.0.0.1', port: 14239, strictPort: true }, logLevel: 'error' })
let browser
try {
  await server.listen()
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
  const page = await browser.newPage()
  const errors = [], takes = []
  // Read the actual mesh in the isolated test page, without exposing it in Studio.
  await page.route(/\/projects\/studio-demo\/studio\/avatar\.ts(\?|$)/, async route => {
    const response = await route.fetch()
    const body = (await response.text()).replace('body.add(model);', 'body.add(model); window.__rig = model;')
    await route.fulfill({ response, body })
  })
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', response => {
    if (response.url().includes('sora-freeze.wav')) takes.push(response)
  })
  await page.addInitScript(() => {
    window.lines = []
    const start = AudioBufferSourceNode.prototype.start
    const connect = AudioNode.prototype.connect
    const amps = new WeakMap()
    AudioNode.prototype.connect = function (...args) {
      if (this instanceof AudioBufferSourceNode && args[0] instanceof GainNode) amps.set(this, args[0])
      return connect.apply(this, args)
    }
    AudioBufferSourceNode.prototype.start = function (...args) {
      const b = this.buffer
      if (b?.numberOfChannels === 1 && Math.abs(b.duration - 16384 / 24000) < 0.001) {
        const line = { frame: __studio.now().t * 30, rate: this.playbackRate.value,
          gain: amps.get(this)?.gain.value, offset: args[1], ended: false }
        window.lines.push(line)
        this.addEventListener('ended', () => { line.ended = true }, { once: true })
      }
      return start.apply(this, args)
    }
  })
  await page.goto(demoURL(server.resolvedUrls.local[0]), { waitUntil: 'commit' })
  await page.waitForSelector('canvas[data-ready]', { timeout: 240000 })
  await page.waitForFunction(() => window.__studio)
  await page.mouse.click(600, 360)
  await page.evaluate(() => __studio.choose('hiyuki'))
  assert.equal(takes.length, 0)
  await page.waitForFunction(() => __studio.tl.pick('ue_katana_iai'), null, { timeout: 120000, polling: 500 })
  const result = await page.evaluate(async () => {
    const { combatAudio } = await import('/projects/studio-demo/runtime/audio/combatAudioEngine.ts')
    const tl = __studio.tl
    const wait = ms => new Promise(r => setTimeout(r, ms))
    async function until(ok) {
      const end = performance.now() + 12000
      while (!ok()) {
        if (performance.now() > end) throw Error('Timed out: ' + ok + ' ' + JSON.stringify([__studio.now(), lines]))
        await new Promise(requestAnimationFrame)
      }
    }
    const at = frame => until(() => __studio.now().t * 30 >= frame)
    const from = frame => { tl.seek(frame / 30); tl.stop(false) }
    let face
    window.__rig.traverse(m => { if (m.morphTargetDictionary?.EA_oh !== undefined) face = m })
    const weight = key => face.morphTargetInfluences[face.morphTargetDictionary['EA_' + key]]
    const mouth = () => Math.max(...['oh', 'aa', 'ih', 'ee', 'ou'].map(weight))
    await at(132)
    tl.stop(true)
    await wait(165)
    const hold = weight('oh')
    await wait(80)
    const frozen = weight('oh') === hold
    const paused = lines.length === 1 && lines[0].ended
    tl.stop(false)
    await at(136)
    tl.seek(165 / 30)
    await wait(120)
    const seek = lines.length === 2 && lines[1].ended
    tl.stop(true)
    function sample(frame, key) {
      tl.seek(frame / 30)
      return weight(key)
    }
    const keys = [sample(131.4, 'oh'), sample(120, 'blink'), sample(136.7, 'ee'), sample(131.4, 'oh')]
    from(155)
    await at(160)
    const skip = lines.length
    combatAudio.setMuted(true)
    from(123)
    await at(143)
    const muted = lines.length
    combatAudio.setMuted(false)
    tl.setSpeed(0.5)
    from(123)
    await at(130)
    tl.pick('idle')
    await wait(120)
    const switched = lines.length === 3 && lines[2].ended
    // Idle C now has its own relaxed eyelids and lips. No combat or vowel weights may leak into it.
    const reset = mouth() === 0 && weight('angry_eye') === 0 && weight('brow_angry') === 0 &&
      weight('angry_mouth') === 0 && weight('relaxed_eye') > 0
    tl.pick('ue_katana_iai')
    tl.setSpeed(0.25)
    from(123)
    let slowE = 0
    await until(() => {
      // Sample the vowel across the spoken interval. Audio advances between display frames.
      slowE = Math.max(slowE, weight('ee'))
      return __studio.now().t * 30 >= 134
    })
    const closed = mouth()
    tl.setSpeed(1)
    tl.setLoop(true)
    tl.pick('ue_katana_iai')
    from(295)
    await until(() => lines.length === 5)
    await __studio.choose('tacet') // the line stops when the construct is in
    await wait(150)
    return { paused, seek, skip, muted, switched, lines, hold, frozen, reset, keys, slowE, closed }
  })
  console.log(result)
  assert.deepEqual(errors, [])
  assert.equal(takes.length, 1)
  assert.equal(createHash('sha256').update(await takes[0].body()).digest('hex'), '207f99125dfa1daf2c83823d6b0f78dbedc730625173624abefc8d79f3fd3e61')
  assert.ok(result.paused && result.seek && result.switched)
  assert.equal(result.skip, 2)
  assert.equal(result.muted, 2)
  assert.equal(result.lines.length, 5)
  assert.ok(result.frozen && result.hold > 0.25 && result.reset)
  assert.ok(result.slowE > 0.2 && result.closed === 0)
  assert.deepEqual(result.keys.map(v => Math.round(v * 100)), [54, 100, 51, 54])
  for (const [i, line] of result.lines.entries()) {
    assert.ok(line.ended)
    assert.equal(line.rate, 1)
    assert.ok(Math.abs(line.gain - 0.7071 * 10 ** (-5.1 / 20)) < 1e-6)
    if (i === 1) assert.ok(line.offset > 2344 / 24000)
    else {
      assert.ok(line.frame >= 128 && line.frame < 128.5)
      assert.equal(line.offset, 2344 / 24000)
    }
  }
  const timing = await page.evaluate(async () => {
    __studio.choose('hiyuki')
    const {tl}=__studio
    for (const name of ['greet','listen','idle_saya','ready','evade_side','hit_light','victory','cheer','wave_goodbye_01','guard_idle']) {
      if(!tl.pick(name)) throw Error('Missing Studio clip '+name)
      tl.seek(.4)
    }
    tl.stop(false)
    async function sample() {
      const t=performance.now()
      for(let i=0;i<60;i++)await new Promise(requestAnimationFrame)
      return Math.round(60000/(performance.now()-t))
    }
    return [await sample(),await sample()]
  })
  console.log('Studio guard_idle, first and second 60 rendered frames (fps)',timing)
} finally {
  await browser?.close()
  await server.close()
  rmSync(notes, { recursive: true, force: true })
}
