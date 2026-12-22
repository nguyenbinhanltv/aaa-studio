// Runtime check of the audio engine in a real (headless, muted) Chrome:
// the synthesis worker starts, how long it takes, one local Foley bank is
// fetched (there is no music), and a played sound reaches both the master bus and the reverb.
//
//   node projects/studio-demo/pipelines/audio/check-runtime.mjs [distDir]      (default: dist)
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const outDir = process.argv[2] || 'dist'
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 4193 } })
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'],
})
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
const audioFiles = []
const workers = []
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
page.on('pageerror', (e) => errors.push(e.message))
page.on('worker', (w) => workers.push(w.url()))
page.on('request', (r) => /\.(ogg|mp3|wav)(\?|$)/i.test(r.url()) && audioFiles.push(new URL(r.url()).pathname))

const t0 = Date.now()
// ?qa exposes window.__qa, whose `audio` is the engine (it was ?teamQA's __qingQA.audio until 2026-12-21).
await page.goto('http://127.0.0.1:4193/?story=0&qa')
await page.waitForFunction(() => window.__qa?.audio.getStatus().warmed, { timeout: 60000 })
await page.waitForSelector('canvas[data-ready="true"]', { timeout: 60000 })
const readyMs = Date.now() - t0

const report = await page.evaluate(async () => {
  const a = window.__qa.audio
  a.unlock()
  a.setMuted(false)
  const ctx = a.context()
  await ctx.resume()
  const tap = (node) => {
    const an = ctx.createAnalyser()
    an.fftSize = 32768
    node.connect(an)
    return () => {
      const d = new Float32Array(an.fftSize)
      an.getFloatTimeDomainData(d)
      let s = 0
      for (const x of d) s += x * x
      return Math.sqrt(s / d.length)
    }
  }
  const master = tap(a.masterGain)
  const wet = tap(a.reverb)
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const out = { mode: a.getStatus().mode, rate: ctx.sampleRate, state: ctx.state, synthMs: a.getStatus().synthMs, ir: a.reverb.buffer?.duration ?? 0, slots: {} }
  for (const id of ['sfx_parry_clang', 'sfx_stagger_break', 'sfx_hit_heavy', 'sfx_ui_click_confirm']) {
    a.play(id, 1, 1, { ignoreCooldown: true })
    await wait(450)
    out.slots[id] = { master: +master().toFixed(4), wet: +wet().toFixed(4) }
    await wait(1600)
  }
  out.silence = +master().toFixed(5)
  return out
})
await browser.close()
await server.close()

console.log({ outDir, readyMs, workers: workers.map((u) => u.split('/').pop()), audioFiles, ...report })
assert.deepEqual(errors, [])
assert(workers.some((u) => /sfxSynth\.worker/.test(u)), 'the synthesis worker did not start')
assert.equal(audioFiles.length, 1, 'expected only the Foley bank: ' + audioFiles)
assert.match(audioFiles[0], /\/foley-bank(?:-[\w-]+)?\.wav$/)
assert.equal(report.mode, 'Hybrid')
assert.equal(report.state, 'running')
assert(report.ir > 1, 'reverb impulse response missing')
for (const [id, v] of Object.entries(report.slots)) assert(v.master > 0.002, `${id} did not reach the master bus`)
assert(report.slots.sfx_parry_clang.wet > 0.0005, 'parry clang did not reach the reverb')
assert(report.slots.sfx_ui_click_confirm.wet < report.slots.sfx_parry_clang.wet, 'UI click should stay dry')
console.log('audio runtime check passed')
