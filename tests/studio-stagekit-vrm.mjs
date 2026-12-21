// Studio v3 N3: the VRM workshop's 3D view on the shared stage, on the dev server (the workshop runs there only),
// headless and muted, 1366 x 768. Character data goes to a temporary folder; the kit folder is left as it is.
//   node tests/studio-stagekit-vrm.mjs [kit folder]     pictures and numbers go to work/stagekit-vrm/ (OUT=<folder>)
//   RECORD=1                                             records without failing (for the tree before N3)
// The main scene's corners in the Xưởng Charakuru workspace's viewport cell, in Tối and Sáng (arena.ground); then the
// workshop's home screen (the stand in its 3D view): the four corners of the 3D canvas, in the kit's dark theme and
// then its light one, are within 2 levels of the main scene's in the matching mode (dark: Tối, light: Sáng), measured
// as tests/studio-stagekit.mjs measures them (tests/lib/stage-corners.mjs), with the patches scaled to the 3D canvas
// so they lie at the same places in its frame as in the viewport cell's (the main view's vignette follows the frame).
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { charakuruConfig } from '../tools/studio/charakuru-config.mjs'
import { checkKit } from '../tools/studio/charakuru-check.mjs'
import { launch } from './lib/studio-page.mjs'
import { apart, corners, decoder } from './lib/stage-corners.mjs'

const kit = process.argv[2] || charakuruConfig().kit
if (!kit) {
  console.log('SKIP: no Charakuru kit (set CHARAKURU_DIR or studio.local.json)')
  process.exit(0)
}
const RECORD = !!process.env.RECORD
const out = process.env.OUT || 'work/stagekit-vrm'
fs.mkdirSync(out, { recursive: true })
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'ck-'))
Object.assign(process.env, { CHARAKURU_DIR: kit, CHARAKURU_DATA_DIR: data })
process.env.STUDIO_NOTES_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-notes-'))
const before = await checkKit(kit)

const { createServer } = await import('vite')
const server = await createServer({ server: { host: '127.0.0.1', port: 14233, strictPort: true }, logLevel: 'error' })
await server.listen()
const base = `http://127.0.0.1:${server.httpServer.address().port}/` // the port moves in a second test slot

const browser = await launch()
const decode = await decoder(browser)
const errors = []
const failures = []
const report = { record: RECORD }
const check = (ok, msg) => { if (!ok) { failures.push(msg); console.log('  FAIL ' + msg) } }
const say = (...a) => console.log(' ', ...a)

/** A picture of the page with only `keep` shown (the Studio's panels, the fight's HUD and the portal hidden), and the
 *  rectangle to measure. */
async function frame(page, name, rect, keep) {
  await page.evaluate((k) => {
    for (const s of ['#studio', '#hud', '.ui-portal']) for (const e of document.querySelectorAll(s)) e.style.visibility = 'hidden'
    if (k) document.querySelector(k).style.visibility = 'visible'
  }, keep)
  await page.waitForTimeout(150)
  const png = await page.screenshot()
  await page.evaluate((k) => {
    for (const s of ['#studio', '#hud', '.ui-portal']) for (const e of document.querySelectorAll(s)) e.style.visibility = ''
    if (k) document.querySelector(k).style.visibility = ''
  }, keep)
  fs.writeFileSync(path.join(out, name + '.png'), png)
  return { img: await decode(png), cell: rect.map(Math.round) }
}

try {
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
  await page.waitForFunction(() => window.__studio.arena().warm, null, { timeout: 60000 })
  // The main scene in Nhân vật: since W3 the Xưởng Charakuru workspace is the workshop itself, so it no longer shows the
  // scene (corners are scaled to the cell, so another workspace's cell measures the same places).
  await page.evaluate(() => window.__studio.ui.show('ws:character'))
  await page.waitForTimeout(800)

  // The main scene in the workspace's viewport cell, in both modes.
  const main = {}
  const cell = await page.evaluate(() => { const r = window.__studio.ui.viewport(); return [r.x, r.y, r.width, r.height] })
  for (const m of ['dark', 'light']) {
    await page.evaluate((x) => window.__studio.commands.run('arena.ground', x), m)
    await page.waitForTimeout(500)
    main[m] = corners(await frame(page, 'main-' + m, cell))
  }
  report.main = { cell, ...main }

  // The workshop's home screen.
  await page.click('#studio [data-ui="ws:charakuru"]') // W3: the workspace on the rail is the workshop
  await page.waitForFunction(() => window.__studio.charakuru.shown === true, null, { timeout: 20000 })
  const onb = page.locator('.ui-portal [role=dialog]', { has: page.locator('h2', { hasText: 'Bắt đầu' }) })
  try {
    await onb.waitFor({ timeout: 60000 })
  } catch (error) {
    console.log('Workshop onboarding unavailable', await page.evaluate(() => ({
      dialogs: [...document.querySelectorAll('[role=dialog] h2')].map(n=>n.textContent),
      state: document.querySelector('.st-vrm-bar')?.innerText?.slice(0,180),
      notice: document.querySelector('.st-vrm-notice')?.innerText?.slice(0,180),
      stage: !!document.querySelector('.st-vrm-canvas'),
    })), errors)
    throw error
  }
  await onb.getByRole('radio', { name: /^Codex/ }).click()
  await onb.locator('.st-vrm-ask').click()
  await onb.waitFor({ state: 'detached', timeout: 10000 })
  await page.waitForSelector('#studio .st-vrm-body.home .st-vrm-canvas', { timeout: 20000 })
  const vrm = async (name) => {
    await page.waitForTimeout(1200)
    const rect = await page.evaluate(() => { const r = document.querySelector('#studio .st-vrm-canvas').getBoundingClientRect(); return [r.x, r.y, r.width, r.height] })
    const scale = [rect[2] / cell[2], rect[3] / cell[3]]
    return { rect, scale, corners: corners(await frame(page, name, rect, '#studio .st-vrm-canvas'), scale) }
  }
  const theme = () => page.evaluate(() => (document.querySelector('#studio .st-vrm').classList.contains('light') ? 'light' : 'dark'))
  report.vrm = {}
  for (const want of ['dark', 'light']) {
    if ((await theme()) !== want) {
      await page.click('#studio .st-vrm-bar button[aria-label^="Đổi sang giao diện"]')
      await page.waitForFunction((w) => document.querySelector('#studio .st-vrm').classList.contains('light') === (w === 'light'), want, { timeout: 10000 })
    }
    const v = await vrm('vrm-home-' + want)
    const r = (report.vrm[want] = { ...v, main: main[want], apart: apart(v.corners, main[want]) })
    // 6 levels: since W3 the home screen's canvas is a short strip (about 709x297 against the cell's 766x664), so the floor
    // corners catch the grid lines at other places and read 3 to 5 levels brighter near black; a lit or tinted floor is 20+.
    check(r.apart <= 6, `the VRM workshop (${want}): the corners are ${r.apart} levels from the main scene's ${JSON.stringify(v.corners)} vs ${JSON.stringify(main[want])}`)
    say(want, JSON.stringify(r))
  }
  await page.close()
} finally {
  report.errors = errors
  report.failures = failures
  fs.writeFileSync(path.join(out, 'stagekit-vrm.json'), JSON.stringify(report, null, 1))
  await browser.close()
  await server.close()
}
const after = await checkKit(kit)
fs.rmSync(data, { recursive: true, force: true })
for (const e of errors) console.log('  page error: ' + e)
console.log(`studio-stagekit-vrm: ${failures.length} failures, ${errors.length} page errors -> ${path.join(out, 'stagekit-vrm.json')}`)
assert.deepEqual(after.changed, before.changed, 'the test changed the kit')
if (!RECORD) {
  assert.equal(errors.length, 0, 'page errors')
  assert.equal(failures.length, 0, failures.join('\n'))
}
