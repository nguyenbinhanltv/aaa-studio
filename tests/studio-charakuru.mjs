// Native VRM workshop in the Studio (docs/studio/guide.md, "Charakuru"): the Xưởng Charakuru workspace on the rail
// (Studio v3 W3), the engine's routes of the open project on the Studio server (round A2:
// /studio-api/v1/projects/studio-demo/avatars), the character shelf, back to the stage.
//   node tests/studio-charakuru.mjs [engine root]
// Headless and muted. Character data goes to a temporary AAA_HOME (tests/lib/demo-url.mjs). The engine is the repo's
// (round A1): no kit on drive D is needed.
import { demoURL } from './lib/demo-url.mjs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import zlib from 'node:zlib'
import { charakuruConfig } from '../tools/studio/charakuru-config.mjs'
import { checkKit } from '../tools/studio/charakuru-check.mjs'

const kit = process.argv[2] || charakuruConfig().kit
if (!kit) {
  console.log('SKIP: no avatar engine in this repo (apps/api/avatar)')
  process.exit(0)
}
const data = path.join(process.env.AAA_HOME, 'projects', 'studio-demo', 'avatars') // the project's store
const AV = 'studio-api/v1/projects/studio-demo/avatars'

const before = await checkKit(kit)
// The engine may differ from its record (packages/avatar/PROVENANCE.json); the test only checks it changes nothing.
if (before.changed.length) console.log('note: engine differs from its record before the test: ' + before.changed.join(', '))

const { createServer } = await import('vite')
const server = await createServer({ server: { host: '127.0.0.1', port: 14231, strictPort: true }, logLevel: 'error' })
await server.listen()
const base = `http://127.0.0.1:${server.httpServer.address().port}/` // the port moves in a second test slot (tests/lib/slot-ports.mjs)

const say = (...a) => console.log(...a)
// A valid RGB PNG of w x h grey pixels.
function tinyPng(w, h) {
  const crc = (b) => {
    let c = ~0
    for (const x of b) {
      c ^= x
      for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1
    }
    return ~c >>> 0
  }
  const chunk = (type, data) => {
    const t = Buffer.concat([Buffer.from(type), data])
    const out = Buffer.alloc(8 + data.length + 4)
    out.writeUInt32BE(data.length, 0)
    t.copy(out, 4)
    out.writeUInt32BE(crc(t), 8 + data.length)
    return out
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr.set([8, 2, 0, 0, 0], 8)
  const raw = Buffer.alloc((w * 3 + 1) * h, 0x80)
  for (let y = 0; y < h; y++) raw[y * (w * 3 + 1)] = 0
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}
const errors = []
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
try {
  const status = await (await fetch(base + '__vrm/status')).json()
  say('status', status)
  assert.equal(status.ready, true)
  assert.equal(path.resolve(status.data).toLowerCase(), path.resolve(data).toLowerCase())
  // The test drive's walk is the kit's own VRMA, served from packages/avatar/assets (a binary glTF).
  const walk = await fetch(base + '__vrm/walk.vrma')
  assert.equal(walk.status, 200)
  assert.equal(Buffer.from(await walk.arrayBuffer()).readUInt32LE(0), 0x46546c67, 'walk.vrma is not a GLB')

  const app = await (await fetch(base + AV + '/app')).json()
  assert.equal(app.name, 'charakuru')
  assert.equal(path.resolve(app.appRoot).toLowerCase(), path.resolve(kit).toLowerCase())

  const created = await (
    await fetch(base + AV, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Studio': '1' }, body: JSON.stringify({ name: 'Thu VRM' }) })
  ).json()
  assert.match(created.id, /^c_[0-9a-z]{8}$/)
  const list = await (await fetch(base + AV)).json()
  assert.equal(list.length, 1)
  assert.equal(list[0].name, 'Thu VRM')

  const page = await browser.newPage()
  page.on('pageerror', (e) => errors.push(String(e)))
  // The dev page fetches more than the 250 resource entries Chrome keeps by default, and the full buffer would hide
  // the workshop chunk the checks below look for.
  await page.addInitScript(() => performance.setResourceTimingBufferSize(10000))
  await page.goto(demoURL(base + 'studio'), { waitUntil: 'commit', timeout: 180000 })
  await page.waitForSelector('canvas[data-ready]', { timeout: 240000 })
  await page.waitForFunction(() => window.__studio, null, { timeout: 30000 })
  await page.evaluate(() => {
    const mute = document.querySelector('#mute')
    if (mute && mute.getAttribute('aria-pressed') !== 'true') mute.click()
  })

  // The workshop (its step screens) is a chunk of its own, fetched the first time its workspace opens. three-vrm itself
  // loads with the Studio since Tuyet Ly stands on the stage (apps/studio/xueli.ts).
  const fetched = () => page.evaluate(() => performance.getEntriesByType('resource').some((e) => /\/vrm\/workspace\.ts/.test(e.name)))
  assert.equal(await fetched(), false, 'the VRM workshop was loaded with the Studio')
  // Studio v3 W3: the Xưởng Charakuru workspace on the rail (Alt+2) is the workshop; the tree has no row for it.
  assert.equal(await page.locator('[data-item="t:charakuru"]').count(), 0, 'the tree still has a Charakuru row')
  await page.click('#studio [data-ui="ws:charakuru"]')
  await page.waitForFunction(() => window.__studio.charakuru.shown === true, null, { timeout: 20000 })
  await page.waitForSelector('#studio .st-vrm:not([hidden])', { timeout: 60000 })
  assert.equal(await fetched(), true, 'opening the workspace did not load the workshop chunk')
  // The workspace owns the frame: the top bar names the workshop, the browser holds the workshop's panel only.
  const frame = await page.evaluate(() => {
    const shown = (n) => n.checkVisibility()
    return {
      ws: document.querySelector('#studio').dataset.ws,
      title: [...document.querySelectorAll('#studio .st-title > :not(i)')].map((n) => n.textContent),
      parts: [...document.querySelectorAll('#studio [data-ui="browser"] .sh-column > [data-part]')].filter(shown).map((n) => n.dataset.part),
      panel: [...document.querySelectorAll('#studio .st-ck-panel button')].filter(shown).map((b) => b.dataset.cmd),
    }
  })
  say('frame', frame)
  assert.deepEqual(frame, { ws: 'charakuru', title: ['Dự án', 'Xưởng Charakuru', 'Charakuru', 'Avatar VRM'], parts: ['charakuru'], panel: ['vrm.create', 'vrm.folder', 'vrm.close'] })
  await page.waitForSelector('#studio .st-vrm-card', { timeout: 20000 })
  const opened = await page.evaluate(() => ({
    shown: window.__studio.charakuru.shown,
    canvas: document.querySelector('canvas').style.visibility,
    cards: document.querySelectorAll('#studio .st-vrm-card').length,
    iframe: !!document.querySelector('#studio .st-ck-frame'),
  }))
  say('opened', opened)
  assert.equal(opened.shown, true)
  assert.equal(opened.canvas, 'hidden')
  assert.equal(opened.cards, 1)
  assert.equal(opened.iframe, false)

  // C9: fresh data has not been through the kit's first run: choose the agent, then the home screen.
  const onb = page.locator('.ui-portal [role=dialog]', { has: page.locator('h2', { hasText: 'Bắt đầu' }) })
  await onb.waitFor({ timeout: 20000 })
  await onb.getByRole('radio', { name: /^Codex/ }).click()
  await onb.locator('.st-vrm-ask').click()
  await onb.waitFor({ state: 'detached', timeout: 10000 })
  let kitSettings = null
  for (let i = 0; i < 20 && kitSettings?.agent !== 'codex'; i++) {
    await page.waitForTimeout(250)
    kitSettings = await (await fetch(base + AV + '/settings')).json()
  }
  assert.equal(kitSettings.agent, 'codex')
  assert.equal(kitSettings.onboardedVersion, '2.0.0')
  // With no dialog up, the top bar is on top of the workshop: #mute can still be pressed.
  const muteOnTop = await page.evaluate(() => {
    const m = document.getElementById('mute'), r = m.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return !!at && (at === m || m.contains(at))
  })
  assert.equal(muteOnTop, true, 'the workshop covers #mute')
  await page.locator('#studio .project-menu').click({ trial: true, timeout: 5000 })

  // C9: the workshop opens on the home screen (stand and shelf); a double-click opens the character.
  assert.equal(await page.evaluate(() => document.querySelector('#studio .st-vrm-body').classList.contains('home')), true, 'not on the home screen')
  assert.equal(await page.locator('#studio .st-vrm-ask').textContent(), 'Làm tiếp')
  await page.dblclick('#studio .st-vrm-card')
  await page.waitForSelector('#studio .st-vrm-bar .st-vrm-steps', { timeout: 20000 })

  // C3: the step strip opens only steps already reached; the source and the features save from the page.
  const strip = await page.evaluate(() => [...document.querySelectorAll('#studio .st-vrm-steps button')].map((b) => [b.textContent, b.disabled]))
  say('strip', strip)
  assert.deepEqual(strip.map((s) => s[1]), [false, true, true, true, true, true, true])
  const png = tinyPng(4, 6)
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('#studio .st-vrm-drop')])
  await chooser.setFiles({ name: 'src.png', mimeType: 'image/png', buffer: png })
  await page.waitForSelector('#studio .st-vrm-checker img', { timeout: 20000 })
  await page.fill('#studio .st-vrm-panel textarea', 'Mắt hai màu')
  await page.waitForTimeout(1500)
  const early = await (await fetch(base + AV + '/' + created.id + '/early')).json()
  say('early', { source: !!early.source, features: early.features })
  assert.ok(early.source, 'the source was not saved')
  assert.equal(early.features, 'Mắt hai màu')
  const ask = await page.evaluate(() => [...document.querySelectorAll('#studio .st-vrm-panel button')].find((b) => b.textContent === 'Nhờ vẽ 8 ảnh')?.disabled)
  assert.equal(ask, false, 'the images request is not offered once the source is in')

  await page.keyboard.press('Escape')
  await page.waitForTimeout(500)
  const back = await page.evaluate(() => ({
    shown: window.__studio.charakuru.shown,
    canvas: document.querySelector('canvas').style.visibility,
    ws: document.querySelector('#studio').dataset.ws,
    name: document.querySelector('#studio .st-title strong').textContent,
  }))
  say('back', back)
  assert.equal(back.shown, false)
  // Back on the stage, in Nhân vật, with the item named again.
  assert.equal(back.ws, 'character')
  assert.notEqual(back.name, 'Charakuru')
  // The rail opens it again; another workspace closes it.
  await page.click('#studio [data-ui="ws:charakuru"]')
  await page.waitForSelector('#studio .st-vrm:not([hidden])', { timeout: 20000 })
  await page.click('#studio [data-ui="ws:animation"]')
  await page.waitForTimeout(300)
  assert.deepEqual(await page.evaluate(() => [window.__studio.charakuru.shown, document.querySelector('canvas').style.visibility]), [false, ''], 'another workspace did not close the workshop')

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

const after = await checkKit(kit)
assert.deepEqual(after.changed, before.changed, 'the test changed the engine')
fs.rmSync(process.env.AAA_HOME, { recursive: true, force: true, maxRetries: 3 })
console.log('studio-charakuru: OK')
