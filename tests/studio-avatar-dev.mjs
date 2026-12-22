// Xưởng nhân vật on the dev server (round A9 of docs/planning/charakuru.md: it replaces the old workshop's
// tests/studio-charakuru.mjs and covers the same ground on the new workspace). The Studio served by Vite in dev mode
// with the project's real routes (tools/vite-avatars.ts, no ?avatars=mock), headless and muted. Character data goes to
// a temporary AAA_HOME (tests/lib/demo-url.mjs); the engine is the repo's (round A1): no kit on drive D is needed.
//   routes   /app names the engine in the repo; a character made through the route is listed; /api is not the engine's
//   old      nothing of the old workshop is left: no vrm.legacy command, no __studio.vrm or __studio.charakuru,
//            no /__vrm/ route
//   open     ws:charakuru lists the character in the browser on the real routes; picking it names it in the top bar
//   source   a PNG through avatar.sourcePick and the Đặc điểm cần giữ field save to the character's early data
//   size     a character whose parts are FBX files as the assemble step writes them (unit 100, picture embedded:
//            tests/fixtures/avatar-fbx) stands in Tỉ lệ at its real height, with its picture
//   leave    Nhân vật brings the stage back with the item named again
//   guard    a write from another origin, a cross-site fetch, one without X-Studio and one with a foreign Host are refused
//   engine   the files of the engine in the repo are as they were before the test
//   node tests/studio-avatar-dev.mjs
import { demoURL } from './lib/demo-url.mjs'
import './lib/vietnamese.mjs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { checkKit } from '../tools/studio/charakuru-check.mjs'
import { updateCharacter } from '../pipelines/avatar/early-store.mjs'
import { materials, models } from './lib/avatar-sample.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const AV = 'studio-api/v1/projects/studio-demo/avatars'
const say = (...a) => console.log('[studio-avatar-dev]', ...a)

const before = await checkKit(ROOT)
// The engine may differ from its record (packages/avatar/PROVENANCE.json); the test only checks it changes nothing.
if (before.changed.length) say('note: the engine differs from its record before the test: ' + before.changed.length + ' files')

const { createServer } = await import('vite')
const server = await createServer({ server: { host: '127.0.0.1', port: 14231, strictPort: true }, logLevel: 'error' })
await server.listen()
const base = `http://127.0.0.1:${server.httpServer.address().port}/` // the port moves in a second test slot (tests/lib/slot-ports.mjs)

const errors = []
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
try {
  // ---- routes ----
  const app = await (await fetch(base + AV + '/app')).json()
  assert.equal(app.name, 'charakuru')
  assert.equal(path.resolve(app.appRoot).toLowerCase(), ROOT.toLowerCase())
  const created = await (await fetch(base + AV, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Studio': '1' }, body: JSON.stringify({ name: 'Thu VRM' }) })).json()
  assert.match(created.id, /^c_[0-9a-z]{8}$/)
  const list = await (await fetch(base + AV)).json()
  assert.deepEqual(list.map((c) => c.name), ['Thu VRM'])
  const old = await fetch(base + 'api/characters')
  assert(!(old.headers.get('content-type') || '').includes('json'), '/api is the engine\'s again')
  for (const route of ['__vrm/status', '__vrm/walk.vrma']) {
    const r = await fetch(base + route)
    assert(!(r.headers.get('content-type') || '').includes('json') && !(r.headers.get('content-type') || '').includes('gltf'), route + ' is still served')
  }
  say('routes: /app is the repo engine, one character made and listed, no /api and no /__vrm/')

  // ---- the Studio on the dev server ----
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(demoURL(base + 'studio'), { waitUntil: 'commit', timeout: 180000 })
  await page.waitForSelector('canvas[data-ready]', { timeout: 240000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await page.evaluate(() => {
    const mute = document.querySelector('#mute')
    if (mute && mute.getAttribute('aria-pressed') !== 'true') mute.click()
  })
  await page.evaluate(() => window.__studio.ready)
  const v = (fn, arg) => page.evaluate(fn, arg)

  // ---- old ----
  const leftover = await v(() => ({
    legacy: window.__studio.commands.list().some((c) => c.id === 'vrm.legacy'),
    vrm: 'vrm' in window.__studio,
    charakuru: 'charakuru' in window.__studio,
    slot: !!document.querySelector('#studio .st-vrm-slot, #studio .st-vrm'),
  }))
  assert.deepEqual(leftover, { legacy: false, vrm: false, charakuru: false, slot: false }, 'the old workshop is still there: ' + JSON.stringify(leftover))

  // ---- open ----
  await v(() => window.__studio.ui.show('ws:charakuru'))
  await page.waitForFunction(() => window.__studio.avatar.state().loaded, null, { timeout: 20000 })
  const opened = await v(() => {
    const s = window.__studio.avatar.state()
    return {
      ws: document.querySelector('#studio').dataset.ws,
      api: s.api,
      characters: s.characters.map((c) => c.name),
      rows: [...document.querySelectorAll('#studio [data-ui="browser"] [data-avatar]')].filter((r) => r.checkVisibility()).map((r) => r.querySelector('[data-hook="avatar-name"]')?.textContent),
    }
  })
  say('open', JSON.stringify(opened))
  assert.equal(opened.ws, 'charakuru')
  assert.notEqual(opened.api, 'mock', 'the workspace runs on the mock')
  assert.deepEqual(opened.characters, ['Thu VRM'])
  assert.deepEqual(opened.rows, ['Thu VRM'])
  assert.equal(await v((id) => window.__studio.commands.run('avatar.pick', id), created.id), true)
  await page.waitForFunction(() => window.__studio.avatar.early.state().loaded, null, { timeout: 20000 })
  assert.equal(await v(() => document.querySelector('#studio [data-hook="title"] strong').textContent), 'Thu VRM', 'the top bar does not name the character')

  // ---- source ----
  const took = await v(async () => {
    const c = document.createElement('canvas')
    c.width = 120
    c.height = 160
    const g = c.getContext('2d')
    g.fillStyle = '#88aadd'
    g.fillRect(0, 0, 120, 160)
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'))
    return window.__studio.commands.run('avatar.sourcePick', new File([blob], 'nguon.png', { type: 'image/png' }))
  })
  assert.equal(took, true, 'the PNG was not taken')
  await page.waitForSelector('#studio [data-field="features"]', { state: 'visible', timeout: 20000 })
  await v(() => {
    const e = document.querySelector('#studio [data-field="features"]')
    e.value = 'Mắt hai màu'
    e.dispatchEvent(new Event('change'))
  })
  await v(() => window.__studio.avatar.early.flush?.())
  let early = null
  for (let i = 0; i < 20 && early?.features !== 'Mắt hai màu'; i++) {
    await page.waitForTimeout(250)
    early = await (await fetch(base + AV + '/' + created.id + '/early')).json()
  }
  say('early', JSON.stringify({ source: !!early.source, features: early.features }))
  assert.ok(early.source, 'the source was not saved')
  assert.equal(early.features, 'Mắt hai màu')

  // ---- size ----
  // The part is a box 1.5 m tall with its centre at x 0.1, y 0.75, z -0.05: the body is made 1.45 m tall and the head
  // 0.3 m, each around its centre, and they stand where a new character's do (body at 0.725 m, head at 1.6 m).
  const centred = (scale) => ({ scale, offset: [-0.1 * scale, -0.75 * scale, 0.05 * scale] })
  const part = { bytes: fs.readFileSync(new URL('fixtures/avatar-fbx/assembled-part.fbx', import.meta.url)), body: centred(1.45 / 1.5), head_neutral: centred(0.2) }
  const built = await (await fetch(base + AV, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Studio': '1' }, body: JSON.stringify({ name: 'Thu ti le' }) })).json()
  await updateCharacter(built.id, (p, f) => {
    models(p, f)
    p.placements.body = { position: [0, 0, 0.725], rotation: [0, 0, 0], scale: 1 }
    p.placements.head = { position: [0, 0, 1.6], rotation: [0, 0, 0], scale: 1 }
    materials(p, f, part)
  }, { root: path.join(process.env.AAA_HOME, 'projects', 'studio-demo', 'avatars') })
  await v(() => window.__studio.avatar.refresh())
  assert.equal(await v((id) => window.__studio.commands.run('avatar.pick', id), built.id), true)
  await page.waitForFunction(() => window.__studio.avatar.proportion?.state?.().status === 'ready', null, { timeout: 20000 })
  const { dims } = await v(() => window.__studio.avatar.proportion.state())
  say('size', JSON.stringify(dims))
  assert(Math.abs(dims.h - 1.75) < 0.001, 'Tỉ lệ shows the character ' + dims.h + ' m tall, not 1.75')
  assert(Math.abs(dims.head - 0.3) < 0.001, 'Tỉ lệ shows the head ' + dims.head + ' m tall, not 0.3')

  // ---- leave ----
  await v(() => window.__studio.ui.show('ws:character'))
  await page.waitForTimeout(500)
  const back = await v(() => ({ ws: document.querySelector('#studio').dataset.ws, name: document.querySelector('#studio [data-hook="title"] strong').textContent }))
  say('back', JSON.stringify(back))
  assert.equal(back.ws, 'character')
  assert.notEqual(back.name, 'Thu VRM', 'the top bar still names the workshop\'s character')

  // ---- guard ----
  for (const headers of [{ Origin: 'http://evil.example', 'X-Studio': '1' }, { 'Sec-Fetch-Site': 'cross-site', 'X-Studio': '1' }, {}]) {
    const r = await fetch(base + AV, { method: 'POST', headers, body: '{}' })
    assert.equal(r.status, 403, 'not refused: ' + JSON.stringify(headers))
  }
  const rebound = await new Promise((done, fail) =>
    http.request(base + AV, { method: 'POST', headers: { Host: 'evil.example:14231', 'X-Studio': '1', 'Content-Type': 'application/json' } }, (r) => done(r.statusCode)).on('error', fail).end('{}'),
  )
  assert.equal(rebound, 403, 'a foreign Host was not refused')
  assert.deepEqual(errors, [], 'errors: ' + errors.join(' | '))
} finally {
  await browser.close()
  await server.close()
}

const after = await checkKit(ROOT)
assert.deepEqual(after.changed, before.changed, 'the test changed the engine')
fs.rmSync(process.env.AAA_HOME, { recursive: true, force: true, maxRetries: 3 })
console.log('studio-avatar-dev: OK')
