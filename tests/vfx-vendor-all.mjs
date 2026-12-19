// All 98 reference effects in the Studio's reference room, from a build served by vite preview (Studio v2 V3). Not in
// the gate: run once before the skill's old gallery files are deleted, and when the vendor files change.
//   node tests/vfx-vendor-all.mjs <buildDir>        headless, muted, port 14242
// Each effect: loaded by import() from /vfx-vendor/, its fx.group the app's own three, five moments drawn with no GL
// error and no page error, and at least one moment that differs from the empty room.
import assert from 'node:assert/strict'
import { buildDir, launch } from './lib/studio-page.mjs'

const USAGE = 'node tests/vfx-vendor-all.mjs <buildDir>'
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
  await page.goto(base + 'studio?item=rin')
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio?.vfx, null, { timeout: 30000 })
  const v = (fn, arg) => page.evaluate(fn, arg)
  const list = await v(() => window.__studio.vfx.catalog())
  assert.equal(list.length, 98)
  await v(() => window.__studio.vfx.open('vendor'))
  await v(() => window.__studio.tl.stop(true))
  for (const [i, e] of list.entries()) {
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
      if (errors.length) bad.push(...errors.slice(0, 3))
      console.log(String(i + 1).padStart(2), e.id.padEnd(34), r.scrub.padEnd(5), r.frames, bad.length ? 'FAIL ' + bad.join(' | ') : 'ok')
      if (bad.length) failed.push([e.id, bad])
    } catch (err) {
      console.log(String(i + 1).padStart(2), e.id.padEnd(34), 'FAIL', err.message.split('\n')[0])
      failed.push([e.id, [err.message.split('\n')[0]]])
    }
  }
  await v(() => window.__studio.vfx.close())
  assert.deepEqual(failed, [], failed.length + ' effects failed')
  console.log('vfx-vendor-all passed: 98 effects')
} catch (e) {
  console.error('FAILED', e.message)
  process.exitCode = 1
} finally {
  await page?.close()
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
}
