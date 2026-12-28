// Studio v2 G6: there is no game any more. / is the Studio and /studio its alias; the old game switches open the same
// Studio, and nothing of the old shell is left. On harbour, headless and muted; what Studio Demo keeps of the fight (?qa, its
// HUD in the Phòng tập, its words) is in the tests of that package.
//   node tests/no-game.mjs <buildDir>      (or DIST=<buildDir>)
// Checks: / and /studio show #studio; /?kit=classic, /?studio, /?intro, /?story=1 (and ?story=0, which the VFX skill's
// capture script sends) open the same Studio with canvas.dataset.scene empty for 3 s; no page has #controls, #rematch,
// details#inspector, the game title card's heading or the key footer; no request under /assets/bgm/; #mute is in the
// top bar outside #hud, shows the muted glyph and one click flips the saved setting. Studio v3 B3 and W7: in a project
// without a practice room no workspace has a #hud or a #panel, there is no Phòng tập on the rail, and nothing of a fight
// is on the page: no control and no word of it, in the Cảnh layer or elsewhere.
import './lib/harbour.mjs'
import { temporary } from './lib/tmp.mjs'
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { buildDir, launch } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/no-game.mjs <buildDir>      (or DIST=<buildDir>)', true)
process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14213 } })
const browser = await launch()
const base = server.resolvedUrls.local[0].replace(/\/$/, '')
const errors = []
const report = {}

async function open(url) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(url + ' ' + e.message))
  page.on('console', (m) => m.type() === 'error' && !/favicon/.test(m.text()) && errors.push(url + ' ' + m.text()))
  page.on('response', (r) => r.status() >= 400 && errors.push(url + ' ' + r.status() + ' ' + r.url()))
  page.bgm = []
  page.chunks = []
  page.on('request', (r) => {
    const u = new URL(r.url())
    if (u.pathname.startsWith('/assets/bgm/')) page.bgm.push(u.pathname)
    if (/\/studio-[^/]*\.(js|css)$/.test(u.pathname)) page.chunks.push(u.pathname)
  })
  await page.addInitScript(() => localStorage.setItem('vesper_audio_mix_v1', JSON.stringify({ muted: true })))
  await page.goto(demoURL(base + url))
  await page.waitForSelector('canvas[data-ready]', { timeout: 120000 })
  return page
}
const gone = (page) =>
  page.evaluate(() => ['#controls', '#rematch', 'details#inspector', '#hud .heading', '#hud > footer', '#scenes'].filter((s) => document.querySelector(s)))
const studioUp = async (page) => {
  await page.waitForFunction(() => window.__studio?.ready && document.getElementById('studio'), null, { timeout: 60000 })
  return page.evaluate(() => window.__studio.ready)
}
// Studio v3 W7: what of a fight the page holds, and the Cảnh layer (it opens it first).
const FIGHT = ['#test', '#reset', '#theme', '#bossPick', '#foxDebug', '[data-hook="backdrop"]', '[data-arena]', '[data-opponent]', '[data-act="practice"]', '[data-act="hud"]', '[data-cmd^="fight."]', '[data-cmd^="practice."]']
const fight = async (page) => {
  const text = () => page.evaluate(() => document.body.innerText)
  const before = await text()
  await page.evaluate(() => window.__studio.ui.show('panel:scene'))
  await page.waitForTimeout(200)
  const open = await page.evaluate(() => !!document.querySelector('#studio [data-hook="pop"][data-ui="panel:scene"]')?.checkVisibility())
  const all = before + (await text())
  const controls = await page.evaluate((sels) => sels.filter((q) => document.querySelector(q)?.checkVisibility()), FIGHT)
  if (open) await page.evaluate(() => window.__studio.ui.toggle('panel:scene'))
  return { open, controls, words: ['Cho boss đánh', 'Đặt lại trận đấu', 'Bảng màu', 'Phòng tập', 'Combat Test', 'Reset Fight'].filter((w) => all.includes(w)) }
}
const muteState = (page) =>
  page.evaluate(() => {
    const b = document.getElementById('mute')
    return {
      inHud: !!b.closest('#hud'),
      shown: b.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
      muted: /M31 19L42 30/.test(b.innerHTML),
    }
  })

try {
  for (const url of ['/', '/studio', '/?kit=classic', '/?studio', '/?intro', '/?story=1', '/?story=0']) {
    const page = await open(url)
    const ready = await studioUp(page)
    assert.equal(ready.item, 'keeper', url + ' opens on ' + JSON.stringify(ready))
    const scenes = new Set()
    for (let t = 0; t < 3000; t += 250) {
      scenes.add(await page.evaluate(() => document.querySelector('canvas').dataset.scene || ''))
      await page.waitForTimeout(250)
    }
    const r = {
      studio: await page.isVisible('#studio'),
      item: await page.evaluate(() => window.__studio.state().item),
      scenes: [...scenes],
      gone: await gone(page),
      bgm: page.bgm,
      chunks: page.chunks.length,
      mute: await muteState(page),
    }
    report[url] = r
    assert(r.studio && r.chunks > 0, url + ' does not show the Studio: ' + JSON.stringify(r))
    assert.deepEqual(r.scenes, [''], url + ' plays a cutscene: ' + r.scenes)
    assert.deepEqual(r.gone, [], url + ' keeps old shell parts: ' + r.gone)
    assert.deepEqual(r.bgm, [], url + ' asks for music: ' + r.bgm)
    assert(!r.mute.inHud && r.mute.shown && r.mute.muted, url + ' #mute: ' + JSON.stringify(r.mute))
    if (url === '/') {
      const rail = await page.evaluate(() => [...document.querySelectorAll('#studio [data-ui="rail"] [role="tab"]')].filter((b) => b.checkVisibility()).map((b) => ({ id: b.dataset.ui.slice(3), off: b.disabled || b.getAttribute('aria-disabled') === 'true' })))
      const wss = rail.filter((b) => !b.off).map((b) => b.id)
      assert(wss.length === 7 && !wss.includes('arena'), 'a Phòng tập in a project without a practice room: ' + JSON.stringify(rail))
      r.workspaces = {}
      for (const ws of wss) {
        await page.evaluate((id) => window.__studio.ui.show('ws:' + id), ws)
        await page.waitForTimeout(400)
        const old = await page.evaluate(() => ['#hud', '#panel'].filter((s) => document.querySelector(s))), l = await fight(page)
        r.workspaces[ws] = { old, ...l }
        // UX8, UX11, UX12: the workshop's start cards and the libraries lie over the stage: no camera bar, no Cảnh.
        assert(l.open || ['charakuru', 'library', 'sfx', 'motions'].includes(ws), `the Cảnh layer does not open in ${ws}`)
        assert(!old.length && !l.controls.length && !l.words.length, `something of a fight in ${ws}: ` + JSON.stringify(r.workspaces[ws]))
      }
      await page.click('#mute')
      const flipped = await page.evaluate(() => JSON.parse(localStorage.getItem('vesper_audio_mix_v1') || '{}').muted)
      await page.click('#mute')
      const back = await page.evaluate(() => JSON.parse(localStorage.getItem('vesper_audio_mix_v1') || '{}').muted)
      report.muteClick = [flipped, back]
      assert(flipped === false && back === true, '#mute click: ' + report.muteClick)
    }
    await page.close()
  }
  assert.deepEqual(errors, [], 'page errors')
  console.log(JSON.stringify(report, null, 1))
  console.log('no-game: all checks passed')
} finally {
  await browser.close()
  await server.close()
}
