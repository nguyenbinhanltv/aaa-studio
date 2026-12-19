// Native VRM workshop in the Studio (docs/studio.md, "Charakuru"): the tree row, the
// kit API on the Studio server, the character shelf, back to the stage.
//   node tests/studio-charakuru.mjs [kit folder]
// Headless and muted. Character data goes to a temporary folder.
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
Object.assign(process.env, { CHARAKURU_DIR: kit, CHARAKURU_DATA_DIR: data })

const before = await checkKit(kit)
assert.deepEqual(before.changed, [], 'kit changed before the test: ' + before.changed)

const { createServer } = await import('vite')
const server = await createServer({ server: { host: '127.0.0.1', port: 14231, strictPort: true }, logLevel: 'error' })
await server.listen()
const base = 'http://127.0.0.1:14231/'

const say = (...a) => console.log(...a)
const errors = []
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
try {
  const status = await (await fetch(base + '__vrm/status')).json()
  say('status', status)
  assert.equal(status.ready, true)
  assert.equal(path.resolve(status.data).toLowerCase(), path.resolve(data).toLowerCase())

  const app = await (await fetch(base + 'api/app')).json()
  assert.equal(app.name, 'charakuru')
  assert.equal(path.resolve(app.appRoot).toLowerCase(), path.resolve(kit).toLowerCase())

  const created = await (
    await fetch(base + 'api/characters', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Studio': '1' }, body: JSON.stringify({ name: 'Thu VRM' }) })
  ).json()
  assert.match(created.id, /^c_[0-9a-z]{8}$/)
  const list = await (await fetch(base + 'api/characters')).json()
  assert.equal(list.length, 1)
  assert.equal(list[0].name, 'Thu VRM')

  const page = await browser.newPage()
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(base + 'studio', { waitUntil: 'commit', timeout: 180000 })
  await page.waitForSelector('canvas[data-ready]', { timeout: 240000 })
  await page.waitForFunction(() => window.__studio, null, { timeout: 30000 })
  await page.evaluate(() => {
    const mute = document.querySelector('#mute')
    if (mute && mute.getAttribute('aria-pressed') !== 'true') mute.click()
  })

  const row = page.getByRole('button', { name: 'Charakuru Avatar VRM', exact: true })
  assert.equal(await row.count(), 1, 'no Charakuru row in the tree')
  await row.click()
  await page.waitForFunction(() => window.__studio.charakuru.shown === true, null, { timeout: 20000 })
  await page.waitForSelector('#studio .st-vrm:not([hidden])', { timeout: 20000 })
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

  await page.keyboard.press('Escape')
  await page.waitForTimeout(500)
  const back = await page.evaluate(() => ({
    shown: window.__studio.charakuru.shown,
    canvas: document.querySelector('canvas').style.visibility,
  }))
  say('back', back)
  assert.equal(back.shown, false)

  for (const headers of [{ Origin: 'http://evil.example', 'X-Studio': '1' }, { 'Sec-Fetch-Site': 'cross-site', 'X-Studio': '1' }, {}]) {
    const r = await fetch(base + 'api/characters', { method: 'POST', headers, body: '{}' })
    assert.equal(r.status, 403, 'not refused: ' + JSON.stringify(headers))
  }
  const rebound = await new Promise((done, fail) =>
    http.request(base + 'api/characters', { method: 'POST', headers: { Host: 'evil.example:14231', 'X-Studio': '1', 'Content-Type': 'application/json' } }, (r) => done(r.statusCode)).on('error', fail).end('{}'),
  )
  assert.equal(rebound, 403, 'a foreign Host was not refused')
  assert.deepEqual(errors, [], 'errors: ' + errors.join(' | '))
} finally {
  await browser.close()
  await server.close()
}

const after = await checkKit(kit)
assert.deepEqual(after.changed, [], 'the test changed the kit: ' + after.changed)
fs.rmSync(data, { recursive: true, force: true })
console.log('studio-charakuru: OK')
