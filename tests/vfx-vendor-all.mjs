// Every reference effect (00GameDevs and Eteru) in the Studio's reference room, from a build served by vite preview (Studio v2 V3). Not in
// the gate: run once before the skill's old gallery files are deleted, and when the vendor files change.
//   node tools/test/harbour.mjs --back node tests/vfx-vendor-all.mjs <harbour's build>        headless, muted, port 14242
// Each effect: loaded by import() from /vfx-vendor/, its fx.group the app's own three, five moments drawn with no GL
// error and no page error, and at least one moment that differs from the empty room. One drawn from the time alone
// (scrub "pure": Eteru's) is also left and sought back to, and must be the same picture again (lib/studio-page.mjs).
// Studio v2 V4: then each effect in the Studio's own scene (window.__studio.vfx.sceneCheck, apps/studio/vfx/library.ts):
// put at the subject's place with its lights hidden, warmed, played twice in fixed steps of 1/30 s. It may be placed
// ("Đặt vào cảnh") when the second play links 0 programs and the scene's visible lights stay as many; the list is
// written to tools/studio/vfx-scene-ok.json, which the Studio reads at build time (build again after a run).
//   SCENE=0 skips the scene part; ONLY=<id,id> runs only those effects and updates only their place in the list.
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { buildDir, launch, twice } from './lib/studio-page.mjs'

const USAGE = "node tools/test/harbour.mjs --back node tests/vfx-vendor-all.mjs <harbour's build>"
const spells = JSON.parse(readFileSync('packages/vfx/spells/catalog.json', 'utf8'))
const only = process.env.ONLY ? process.env.ONLY.split(',') : null
const outDir = buildDir(USAGE, true)
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14242, strictPort: true } })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const failed = []
let page
try {
  page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('response', (r) => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()) })
  await page.goto(demoURL(base + 'studio?item=keeper'))
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio?.vfx, null, { timeout: 30000 })
  const v = (fn, arg) => page.evaluate(fn, arg)
  const list = await v(() => window.__studio.vfx.catalog())
  const listed = (dir) => JSON.parse(readFileSync(`vendor/${dir}/manifest.json`, 'utf8')).assets.map((e) => e.id)
  assert.deepEqual(list.map((e) => e.id), [...listed('00gamedevs'), ...listed('eteru'), ...spells.map((e) => e.id)])
  await v(() => window.__studio.vfx.open('vendor'))
  await v(() => window.__studio.tl.stop(true))
  for (const [i, e] of list.entries()) {
    if (only && !only.includes(e.id)) continue
    errors.length = 0
    try {
      const r = await v(async (id) => {
        const x = window.__studio.vfx
        await x.shelf(id)
        const s = x.active()
        const own = x.vendor()
        const moments = []
        for (const u of [0.05, 0.25, 0.5, 0.75, 0.95]) {
          x.seek(u * (s.frames - 1))
          moments.push(x.probe())
        }
        return { id: s.id, frames: s.frames, scrub: s.scrub, own, moments }
      }, e.id)
      await page.waitForTimeout(50)
      const bad = []
      if (r.id !== 'vendor:' + e.id) bad.push('active ' + r.id)
      if (!r.own.group) bad.push('fx.group is not an Object3D of the app\'s three')
      if (r.moments.some((m) => m.glError)) bad.push('GL error ' + r.moments.map((m) => m.glError).join(','))
      if (new Set(r.moments.map((m) => m.hash)).size < 2 && r.moments.every((m) => m.hash === r.own.empty)) bad.push('draws nothing')
      const apart = r.scrub === 'pure' ? await twice(page, 0.5) : 0
      if (apart > 0.002) bad.push(`the same second is another picture: ${(apart * 100).toFixed(2)} % of it`)
      if (errors.length) bad.push(...errors.slice(0, 3))
      console.log(String(i + 1).padStart(2), e.id.padEnd(34), r.scrub.padEnd(5), r.frames, bad.length ? 'FAIL ' + bad.join(' | ') : 'ok')
      if (bad.length) failed.push([e.id, bad])
    } catch (err) {
      console.log(String(i + 1).padStart(2), e.id.padEnd(34), 'FAIL', err.message.split('\n')[0])
      failed.push([e.id, [err.message.split('\n')[0]]])
    }
  }
  await v(() => window.__studio.vfx.close())
  const roomFailed = new Set(failed.map(([id]) => id))
  if (process.env.SCENE !== '0') {
    const ok = [], not = {}
    for (const [i, e] of list.entries()) {
      if (only && !only.includes(e.id)) continue
      errors.length = 0
      let r
      try {
        // Too heavy for a fight at every detail level (tools/studio/vfx-cost.mjs): the room only.
        r = e.gpu?.[1] > 2 && !e.sceneDetail ? { ok: false, reason: `heavy: ${e.gpu[1]} ms of the GPU` } : await v((id) => window.__studio.vfx.sceneCheck(id), e.id)
      } catch (err) {
        r = { id: e.id, ok: false, reason: err.message.split('\n')[0] }
      }
      if (errors.length) r = { ...r, ok: false, reason: [r.reason, ...errors.slice(0, 2)].filter(Boolean).join(' | ') }
      if (roomFailed.has(e.id)) r = { ...r, ok: false, reason: 'failed in the room' }
      if (r.ok) ok.push(e.id)
      else not[e.id] = r.reason
      const n = (k) => (r[k] ?? '-').toString().padStart(3)
      console.log('scene', String(i + 1).padStart(2), e.id.padEnd(34), 'warm', n('warmed'), 'play1', n('first'), 'play2', n('second'), 'lights', `${r.lights0 ?? '-'}/${r.lights ?? '-'}`, r.ok ? 'ok' : 'no: ' + r.reason)
    }
    console.log(`scene: ${ok.length} may be placed, ${Object.keys(not).length} only in the room`)
    const FILE = 'tools/studio/vfx-scene-ok.json'
    if (only) {
      // Keep the other effects' results; these take their place in the catalogue's order.
      const was = JSON.parse(readFileSync(FILE, 'utf8'))
      const keep = new Set([...was.ok.filter((x) => !only.includes(x)), ...ok])
      ok.splice(0, ok.length, ...list.map((e) => e.id).filter((x) => keep.has(x)))
      for (const [k, r] of Object.entries(was.not ?? {})) if (!only.includes(k)) not[k] = r
    }
    const about = 'Reference effects that may be put in the Studio scene ("Đặt vào cảnh"): after warm() their second play links 0 programs and the scene keeps its light count. Written by tests/vfx-vendor-all.mjs; the Studio reads it at build time.'
    writeFileSync(FILE, JSON.stringify({ about, ok, not }, null, 1) + '\n')
  }
  assert.deepEqual(failed, [], failed.length + ' effects failed')
  console.log('vfx-vendor-all passed: ' + list.length + ' effects')
} catch (e) {
  console.error('FAILED', e.message)
  process.exitCode = 1
} finally {
  await page?.close()
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
}
