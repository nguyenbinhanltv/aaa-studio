// Run with node projects/studio-demo/tests/browser/studio-vfx-catalog.mjs. Exercise the directory through the actual Studio controls.
import { demoURL } from '../../../../tests/lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import '../../../../tests/lib/vietnamese.mjs'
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
  assert.equal(await page.locator('[data-hook="take"]').count(), clips.length)
  // UX10: one row per whole move, its other versions as chips, its parts folded under it; the item picker above.
  const moves = await js(() => {
    const seen = (e) => e.checkVisibility()
    const row = (n) => document.querySelector(`[data-hook="takes"] [data-move="${n}"]`)
    return {
      rows: document.querySelectorAll('[data-hook="takes"] [data-move]').length,
      chips: [...row('Hiyuki_Moon').querySelectorAll('[data-hook="move-versions"] [data-hook="take"]')].filter(seen).length,
      parts: document.querySelectorAll('[data-hook="move-parts"] [data-hook="take"]').length,
      open: [...document.querySelectorAll('[data-hook="move-parts"] [data-hook="take"]')].filter(seen).length,
      picker: seen(document.querySelector('#studio [data-hook="picker"]')),
      tree: !!document.querySelector('#studio [data-hook="tree"]')?.checkVisibility(),
    }
  })
  assert.deepEqual(moves, { rows: 11, chips: 2, parts: moves.parts, open: 0, picker: true, tree: false })
  assert.ok(moves.parts > 60, 'parts under their moves: ' + moves.parts)
  const fold = page.locator('[data-hook="takes"] [data-cmd="vfx.parts"]').first()
  await fold.click()
  assert.equal(await fold.getAttribute('aria-expanded'), 'true')
  assert.ok(await page.locator('[data-hook="move-parts"] [data-hook="take"]').first().isVisible(), 'the parts do not open')
  await fold.click()
  assert.ok(!(await page.locator('[data-hook="move-parts"] [data-hook="take"]').first().isVisible()), 'the parts do not fold')
  assert.equal(await js(() => __studio.now().t), 11)
  const search = page.locator('[data-hook="takes-panel"] input')
  await search.fill('thuy tram')
  assert.ok(await page.locator('[data-hook="take"][data-src="clip:hiyuki:Hiyuki_Water"]').isVisible())
  await search.fill('')
  for (const [name, frame] of [['Lightning', 159], ['Water', 661], ['Loi_Giang', 231], ['Anh_Liet', 220], ['Hoa_Luan', 69]]) {
    const id = 'clip:hiyuki:Hiyuki_' + name
    assert.ok(clips.includes(id), id)
    await page.click('[data-hook="take"][data-src="' + id + '"]')
    await page.waitForFunction(id => __studio.vfx.active()?.id === id, id)
    const now = await js(async f => { await __studio.vfx.seek(f); return __studio.now() }, frame)
    assert.equal(now.name, 'Hiyuki_' + name)
    assert.ok(Math.abs(now.t * 60 - frame) < .01, JSON.stringify(now))
  }
  // UX10: from the list to a setting of the shader on screen: the move, Dừng hình, and the first row is there to drag.
  await js(() => __studio.ui.show('tab:shader'))
  await page.click('[data-hook="take"][data-src="clip:hiyuki:Hiyuki_Lightning"]')
  if (await js(() => __studio.tl.stopped)) await js(() => __studio.tl.toggle())
  await page.waitForFunction(() => __studio.now().t > 2.4, null, { timeout: 20000 })
  await page.click('#studio [data-ui="inspector"] [data-cmd="play.toggle"]')
  await page.waitForFunction(() => [...document.querySelectorAll('#studio [data-uniform]')].some((e) => e.checkVisibility()), null, { timeout: 5000 })
  console.log(clips.length, 'HIYUKI entries, 5 impact seeks OK')
  await js(() => __studio.ui.show('ws:library'))
  await page.click('[data-cmd="lib.group"][data-group="rooms"]')
  assert.equal(await page.locator('[data-hook="card"][data-room]').count(), 15)
  if (process.env.SHOTS) await page.screenshot({ path: 'work/studio/library-test.jpg' })
  await page.click('[data-cmd="lib.group"][data-group="all"]')
  await page.waitForSelector('[data-hook="card"][data-fx]')
  assert.equal(await js(async () => (await __studio.vfx.catalog()).length), 220) // 100 of 00GameDevs, 120 of Eteru
  await page.fill('[data-hook="library-search"]', 'huyet hoa')
  assert.equal(await page.locator('[data-hook="card"][data-room]').count(), 1)
  await page.dblclick('[data-hook="card"][data-room="huyet-hoa"]') // chosen, then opened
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
  await page.waitForSelector('canvas[data-hook="view"]', { state: 'detached' })
  for (const id of ['prism', 'materials']) {
    await js(() => __studio.ui.show('ws:library'))
    await page.fill('[data-hook="library-search"]', '')
    await page.click('[data-cmd="lib.group"][data-group="rooms"]')
    await page.click('[data-hook="card"][data-room="' + id + '"]')
    await page.click('[data-hook="card-facts"] [data-cmd="vfx.room.open"]')
    await page.waitForFunction(id => __studio.vfx.room()?.id === id, id)
    if (id === 'materials') await page.waitForSelector('[data-hook="room-panel"] [data-hook="count"]:text-is("66")')
    await js(() => __studio.vfx.close())
  }
  assert.deepEqual(errors, [])
  console.log('15 rooms, 100 effect cards, 10 distinct Huyết Hoa presets, Bàn phối and 66 materials OK')
} finally {
  await browser?.close()
  await server.close()
  rmSync(notes, { recursive: true, force: true })
}
