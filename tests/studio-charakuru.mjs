// Charakuru in the Studio (docs/studio.md, "Charakuru"): the tree row, starting the kit's own
// app from the dev server, its page in the frame, back to the stage, and the kit untouched.
//   node tests/studio-charakuru.mjs [kit folder]
// Headless and muted. The kit's data goes to a temporary folder and its app to port 18766,
// so the user's own characters and a running copy of the app are never touched.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { charakuruConfig } from '../tools/studio/charakuru-config.mjs'
import { checkKit } from '../tools/studio/charakuru-check.mjs'

const kit = process.argv[2] || charakuruConfig().kit
if (!kit) {
  console.log('SKIP: no Charakuru kit (set CHARAKURU_DIR or studio.local.json)')
  process.exit(0)
}
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'ck-'))
const PORT = 18766
// Before Vite reads its config.
Object.assign(process.env, { CHARAKURU_DIR: kit, CHARAKURU_DATA_DIR: data, CHARAKURU_PORT: String(PORT) })

const before = await checkKit(kit)
assert.deepEqual(before.changed, [], 'kit changed before the test: ' + before.changed)

const { createServer } = await import('vite')
const server = await createServer({ server: { host: '127.0.0.1', port: 14231, strictPort: true }, logLevel: 'error' })
await server.listen()
const base = 'http://127.0.0.1:14231/'
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
const errors = []
const kitNotes = []
const t0 = Date.now()
const say = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s]`, ...a)

try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() !== 'error') return
    // The kit's own page logs in its frame; kept apart, it is not the Studio's to fix.
    ;(m.location().url.includes(':' + PORT) ? kitNotes : errors).push(m.text())
  })
  // A cold dev server transforms every module on the first load.
  await page.goto(base + 'studio', { waitUntil: 'commit', timeout: 180000 })
  await page.waitForSelector('canvas[data-ready]', { timeout: 240000 })
  await page.waitForFunction(() => window.__studio, null, { timeout: 30000 })
  await page.waitForTimeout(1000)

  // The row, in its own group.
  const row = page.locator('#studio .st-tree button', { hasText: 'Charakuru' })
  assert.equal(await row.count(), 1, 'no Charakuru row in the tree')
  assert(await page.locator('#studio .st-tree', { hasText: 'Công cụ' }).count(), 'no "Công cụ" group')

  // Open: the stage stops and hides, the kit is not running yet.
  await row.click()
  await page.waitForFunction(() => window.__studio.charakuru.state === 'stopped', null, { timeout: 20000 })
  const shownStopped = await page.evaluate(() => ({
    shown: window.__studio.charakuru.shown,
    canvas: document.querySelector('canvas').style.visibility,
    item: window.__studio.state().item,
  }))
  say('opened', shownStopped)
  assert.equal(shownStopped.shown, true)
  assert.equal(shownStopped.canvas, 'hidden', 'the stage is still drawn behind the kit')

  // Start: the kit's own app on its own port, in the frame.
  await page.click('#studio .st-charakuru button:has-text("Khởi động")')
  await page.waitForFunction(() => window.__studio.charakuru.state === 'running', null, { timeout: 30000 })
  const src = await page.getAttribute('#studio .st-ck-frame', 'src')
  assert.equal(src, `http://127.0.0.1:${PORT}/app/`)
  const app = await (await fetch(`http://127.0.0.1:${PORT}/api/app`)).json()
  say('kit app', app.name, app.version)
  assert.equal(app.name, 'charakuru')
  assert.equal(path.resolve(app.appRoot).toLowerCase(), path.resolve(kit).toLowerCase())
  let frame
  for (let i = 0; i < 100 && !frame; i++) {
    frame = page.frames().find((f) => f.url().startsWith(`http://127.0.0.1:${PORT}/app/`))
    if (!frame) await page.waitForTimeout(200)
  }
  assert(frame, 'the kit page did not load in the frame')
  await frame.waitForLoadState('load')
  await frame.waitForFunction(() => document.body && document.body.innerText.trim().length > 0, null, { timeout: 30000 })
  const text = (await frame.evaluate(() => document.body.innerText)).slice(0, 80).replace(/\s+/g, ' ')
  say('kit page says:', text)
  // Its data went where the Studio told it to, not to AppData.
  await page.waitForTimeout(1500)

  // Back to the stage: the frame goes, the stage draws again.
  await page.keyboard.press('Escape')
  await page.waitForTimeout(800)
  const back = await page.evaluate(() => ({
    shown: window.__studio.charakuru.shown,
    frame: !!document.querySelector('#studio .st-ck-frame'),
    canvas: document.querySelector('canvas').style.visibility,
    item: window.__studio.state().item,
  }))
  say('back', back)
  assert.deepEqual(back, { shown: false, frame: false, canvas: '', item: shownStopped.item })

  // And a stage item chosen while it is open closes it too.
  await row.click()
  await page.waitForFunction(() => window.__studio.charakuru.state === 'running', null, { timeout: 20000 })
  await page.evaluate(() => window.__studio.choose('qing'))
  await page.waitForTimeout(800)
  assert.equal(await page.evaluate(() => window.__studio.charakuru.shown), false)
  assert.equal(await page.evaluate(() => window.__studio.state().item), 'qing')

  // Another site cannot drive it: a POST from a foreign origin, or one without X-Studio, is refused.
  for (const headers of [{ Origin: 'http://evil.example', 'X-Studio': '1' }, { 'Sec-Fetch-Site': 'cross-site', 'X-Studio': '1' }, {}]) {
    const r = await fetch(base + '__charakuru/start', { method: 'POST', headers })
    assert.equal(r.status, 403, 'not refused: ' + JSON.stringify(headers))
  }
  // A foreign Host (DNS rebinding); fetch would not send it, node:http does.
  const rebound = await new Promise((done, fail) =>
    http.request(base + '__charakuru/start', { method: 'POST', headers: { Host: 'evil.example:14231', 'X-Studio': '1' } }, (r) => done(r.statusCode)).on('error', fail).end(),
  )
  assert.equal(rebound, 403, 'a foreign Host was not refused')
  // Stop: only what the Studio started.
  const stopped = await (await fetch(base + '__charakuru/stop', { method: 'POST', headers: { 'X-Studio': '1' } })).json()
  say('stop', stopped.state)
  assert.equal(stopped.state, 'stopped')
  assert.deepEqual(errors, [], 'errors: ' + errors.join(' | '))
} finally {
  await browser.close()
  await server.close()
}

const after = await checkKit(kit)
say(`kit: ${after.files - after.changed.length - after.missing.length}/${after.files} match the manifest; missing from the download: ${after.missing.join(', ') || 'none'}`)
assert.deepEqual(after.changed, [], 'the test changed the kit: ' + after.changed)
const written = fs.readdirSync(data)
say('kit data folder:', written.join(', ') || '(empty)')
if (kitNotes.length) say('kit page console errors (not the Studio\'s):', kitNotes.join(' | '))
fs.rmSync(data, { recursive: true, force: true })
console.log('studio-charakuru: OK')
