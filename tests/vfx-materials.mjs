// The 66 material samples of 00GameDevs (Studio v2 V9), every one: the checks of the skill library's materials/build.mjs
// and materials/check.mjs. Without a browser: each file's sha256, the shared runtime's, the 38 originals rebuilt from
// shared.js, the MIT notices, and the 82 three r180 definitions three-r180.json maps to (ShaderLib and addon shaders).
// In the Studio's Mẫu vật liệu room: each sample draws a picture of three colours or more without a WebGL error, before
// and after its main colour, its every animation and its three views; the distortion sample refracts its backdrop; the
// search finds the two dragons; cast_fireball fires its release event. Outside the gate (about a minute); headless,
// muted, port 14243 (tests/vfx-job.mjs uses it in the gate: run both under tools/test/locked.sh).
//   node tests/vfx-materials.mjs <harbour's build> [out.json]
import './lib/harbour.mjs'
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ShaderLib, REVISION } from 'three'
import { buildDir, launch, show } from './lib/studio-page.mjs'

const USAGE = 'node tests/vfx-materials.mjs <buildDir> [out.json]'
const outDir = buildDir(USAGE, true)
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dir = path.join(root, 'vendor/00gamedevs-materials')
const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8')
const sha = (s) => createHash('sha256').update(s).digest('hex')

// ---- The files, as materials/build.mjs checked them
const manifest = JSON.parse(read('manifest.json'))
const { assets, sharedSHA256 } = manifest
assert.equal(assets.length, 66)
assert.deepEqual([assets.filter((a) => a.kind === 'shader').length, assets.filter((a) => a.kind === 'object').length], [42, 24])
assert.equal(fs.readdirSync(dir).filter((f) => f.endsWith('.js')).length, 67, '66 samples and shared.js')
const common = read('shared.js')
assert.equal(sha(common), sharedSHA256, 'shared.js does not match sharedSHA256')
const body = common.slice(common.indexOf('var __vfxModule ='), common.lastIndexOf('export {adapter,buildDemo,createEffect};'))
for (const a of assets) {
  const source = read(a.id + '.js')
  const original = a.shared ? source.replace('import {adapter,buildDemo,createEffect} from "./shared.js";\n', () => body) : source
  assert.equal(sha(source), a.sha256, a.id + '.js does not match manifest.json')
  assert.equal(sha(original), a.sourceSHA256, a.id + '.js does not give its download back')
  assert(source.includes('Copyright (c) 2026 00GameDevs') && source.includes('The MIT License'), a.id + '.js lost its notice')
}
assert.equal(assets.filter((a) => a.shared).length, 38)
assert(read('.gitattributes').includes('*.js -text'), '.gitattributes keeps the files out of line-ending conversion')
const native = JSON.parse(read('three-r180.json'))
for (const [id, ref] of Object.entries(native)) {
  const [file, key] = ref.split('#')
  const spec = key ? (await import('three/addons/shaders/' + file))[key] : ShaderLib[file]
  assert(spec?.fragmentShader && spec.vertexShader, 'three r' + REVISION + ' has no ' + id)
}
console.log(`${assets.length} samples verified, ${Object.keys(native).length} local definitions on r${REVISION}`)

// ---- In the room
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14243 } })
const browser = await launch()
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 500)) })
  page.on('request', (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(server.resolvedUrls.local[0])) errors.push('network request ' + r.url()) })
  await page.goto(demoURL(server.resolvedUrls.local[0] + 'studio?item=keeper'))
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio?.vfx, null, { timeout: 30000 })
  await show(page, 'VFX')
  await page.evaluate(() => window.__studio.vfx.open('materials'))
  await page.evaluate(() => window.__studio.tl.stop(true))
  const results = await page.evaluate(async (assets) => {
    const x = window.__studio.vfx, run = window.__studio.commands.run
    const $ = (s) => document.querySelector('#studio [data-hook="room-panel"] ' + s)
    const gl = document.querySelector('canvas[data-hook="view"]').getContext('webgl2')
    const capture = () => {
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, data = new Uint8Array(w * h * 4)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data)
      return data
    }
    const colours = () => {
      const data = capture(), set = new Set()
      for (let i = 0; i < data.length; i += 32) set.add(data[i] * 65536 + data[i + 1] * 256 + data[i + 2])
      return set.size
    }
    const rows = []
    for (const a of assets) {
      await run('room.sample', a.name)
      for (let k = 0; k < 400 && x.active()?.id !== 'mat:' + a.id; k++) await new Promise((r) => setTimeout(r, 25))
      if (x.active()?.id !== 'mat:' + a.id) { rows.push({ id: a.id, error: 'not shown' }); continue }
      window.__studio.tl.stop(true)
      x.seek(1)
      const colors = colours()
      if (a.id === 'custom-distortion') {
        await run('room.backdrop', false)
        const off = capture()
        await run('room.backdrop', true)
        const on = capture()
        if (!on.some((v, i) => Math.abs(v - off[i]) > 6)) rows.push({ id: a.id, error: 'no refraction over the backdrop' })
      }
      if (!$('[data-cmd="room.tint"]').closest('label').hidden) await run('room.tint', '#ffeeaa')
      const clips = [...$('select[data-cmd="room.anim"]').options].map((o) => o.value)
      for (const c of clips) {
        await run('room.anim', c)
        x.seek(2)
      }
      if (a.kind === 'shader') {
        await run('room.view', 'before')
        await run('room.view', 'split')
        await run('room.view', 'after')
      }
      x.seek(3)
      const after = colours()
      rows.push({ id: a.id, colors, after, clips: clips.length, status: $('output[data-hook="room-stats"]').textContent, gl: gl.getError(), loaded: x.room().id === 'materials' })
    }
    return rows
  }, assets)
  const bad = results.filter((r, i) => r.error || r.gl || !r.status.includes('lệnh') || Math.max(r.colors, r.after) < 3 || r.clips !== (assets[i].animations || []).length)
  console.log('Samples', results.length, 'clip selections', results.reduce((s, r) => s + (r.clips || 0), 0), 'errors', errors.length, 'weak frames', JSON.stringify(bad))
  // The search finds the two dragons without diacritics; cast_fireball fires its release.
  await page.evaluate(() => window.__studio.commands.run('room.find', 'rong'))
  const dragons = await page.$$eval('#studio [data-hook="room-panel"] button[data-cmd="room.sample"]:not([hidden])', (b) => b.map((n) => n.dataset.id))
  assert.deepEqual(dragons, ['divine-flame-dragon', 'fire-dragon'], 'the search for "rong" found ' + dragons.join(' '))
  await page.click('#studio [data-hook="room-panel"] button[data-cmd="room.sample"]:not([hidden]) >> nth=0')
  await page.waitForFunction(() => window.__studio.vfx.active()?.id === 'mat:divine-flame-dragon', null, { timeout: 20000 })
  assert.match(await page.textContent('#studio [data-hook="room-panel"] [data-hook="room-head"]'), /Dragon/)
  await page.click('#studio [data-cmd="room.again"]')
  await page.evaluate(() => window.__studio.commands.run('room.anim', 'cast_fireball'))
  await page.evaluate(() => window.__studio.tl.stop(false))
  await page.waitForFunction(() => document.querySelector('#studio [data-hook="room-panel"] output[data-hook="room-event"]').textContent.includes('fireball_release'), null, { timeout: 9000 })
  console.log('Live signal', await page.textContent('#studio [data-hook="room-panel"] output[data-hook="room-event"]'))
  await page.evaluate(() => window.__studio.tl.stop(true))
  await page.evaluate(() => window.__studio.commands.run('room.find', ''))
  await page.evaluate(() => window.__studio.vfx.close())
  const left = await page.evaluate(() => window.__studio.vfx.left())
  assert.deepEqual(left, { room: 'materials', geometries: 0, textures: 0 }, 'the room left geometries or textures: ' + JSON.stringify(left))
  if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify({ results, errors }, null, 2))
  assert.deepEqual(errors, [], 'page errors')
  assert.deepEqual(bad, [], 'inspect the failing samples')
  assert.equal(results.length, 66)
  await page.close()
  console.log('vfx-materials passed')
} catch (e) {
  console.error('FAILED', e.stack || e.message)
  if (errors.length) console.error(errors.slice(0, 8).join('\n'))
  process.exitCode = 1
} finally {
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
}
