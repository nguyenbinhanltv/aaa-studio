// Run with node tests/studio-vfx-catalog.mjs. Exercise the directory through the actual Studio controls.
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const notes = mkdtempSync(join(tmpdir(), 'studio-vfx-catalog-'))
process.env.STUDIO_NOTES_DIR = notes
const server = await createServer({ server: { hmr: false, watch: null, host: '127.0.0.1', port: 14576, strictPort: true }, logLevel: 'error' })
let browser
try {
  await server.listen()
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] })
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  await page.addInitScript(() => localStorage.setItem('vesper_audio_mix_v1', JSON.stringify({ muted: true })))
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()) })
  await page.goto(demoURL(server.resolvedUrls.local[0] + '?ws=vfx&item=hiyuki&clip=Hiyuki_Water&t=11'), { waitUntil: 'commit' })
  await page.waitForFunction(() => window.__studio?.now()?.name === 'Hiyuki_Water', null, { timeout: 180000 })
  const js = (fn, arg) => page.evaluate(fn, arg)
  const clips = await js(() => __studio.vfx.sources('clip').map(s => s.id))
  assert.equal(await page.locator('.vx-take').count(), clips.length)
  assert.equal(await js(() => __studio.now().t), 11)
  const search = page.locator('.vx-swords input')
  await search.fill('thuy tram')
  assert.ok(await page.locator('.vx-take[data-src="clip:hiyuki:Hiyuki_Water"]').isVisible())
  await search.fill('')
  for (const [name, frame] of [['Lightning', 159], ['Water', 661], ['Loi_Giang', 231], ['Anh_Liet', 220], ['Hoa_Luan', 69]]) {
    const id = 'clip:hiyuki:Hiyuki_' + name
    assert.ok(clips.includes(id), id)
    await page.click('.vx-take[data-src="' + id + '"]')
    await page.waitForFunction(id => __studio.vfx.active()?.id === id, id)
    const now = await js(async f => { await __studio.vfx.seek(f); return __studio.now() }, frame)
    assert.equal(now.name, 'Hiyuki_' + name)
    assert.ok(Math.abs(now.t * 60 - frame) < .01, JSON.stringify(now))
  }
  console.log(clips.length, 'HIYUKI entries, 5 impact seeks OK')
  await js(() => __studio.ui.show('ws:library'))
  await page.click('.vx-group[data-group="rooms"]')
  assert.equal(await page.locator('.vx-card[data-room]').count(), 15)
  if (process.env.SHOTS) await page.screenshot({ path: 'work/studio/library-test.jpg' })
  await page.click('.vx-group[data-group="all"]')
  await page.waitForSelector('.vx-card[data-fx]')
  assert.equal(await js(async () => (await __studio.vfx.catalog()).length), 98)
  await page.fill('.vx-search', 'huyet hoa')
  assert.equal(await page.locator('.vx-card[data-room]').count(), 1)
  await page.dblclick('.vx-card[data-room="huyet-hoa"]') // chosen, then opened
  await page.waitForFunction(() => __studio.vfx.active()?.id.startsWith('lib:huyet-hoa:'))
  const pictures = await js(async () => {
    const v = __studio.vfx
    const out = []
    for (const s of v.sources('all').filter(s => s.id.startsWith('lib:huyet-hoa:'))) {
      await v.pick(s.id)
      await v.seek(s.markers[0].frame)
      out.push(v.probe())
    }
    return out
  })
  assert.equal(pictures.length, 10)
  assert.ok(pictures.every(p => p.glError === 0 && p.bright > 0))
  assert.equal(new Set(pictures.map(p => p.hash)).size, 10)
  await page.click('[data-cmd="lib.grid"]')
  await page.waitForSelector('canvas.vx-view', { state: 'detached' })
  for (const id of ['prism', 'materials']) {
    await js(() => __studio.ui.show('ws:library'))
    await page.fill('.vx-search', '')
    await page.click('.vx-group[data-group="rooms"]')
    await page.click('.vx-card[data-room="' + id + '"]')
    await page.click('.vx-cardprops [data-cmd="vfx.room.open"]')
    await page.waitForFunction(id => __studio.vfx.room()?.id === id, id)
    if (id === 'materials') await page.waitForSelector('.vx-roompanel .vx-count:text-is("66")')
    await js(() => __studio.vfx.close())
  }
  assert.deepEqual(errors, [])
  console.log('15 rooms, 98 effect cards, 10 distinct Huyết Hoa presets, Bàn phối and 66 materials OK')
} finally {
  await browser?.close()
  await server.close()
  rmSync(notes, { recursive: true, force: true })
}
