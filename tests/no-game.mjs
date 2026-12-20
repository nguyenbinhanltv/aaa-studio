// Studio v2 G6: there is no game any more. / is the Studio and /studio its alias; the old game switches open the
// same Studio; nothing of the old shell is left; only the ?qa test hook keeps the bare fight. Headless and muted.
//   node tests/no-game.mjs <buildDir>      (or DIST=<buildDir>)
// Checks: / and /studio show #studio; /?kit=classic, /?studio, /?intro, /?story=1 (and ?story=0, which the VFX skill's
// capture script sends) open the same Studio with canvas.dataset.scene empty for 3 s; no page has #controls, #rematch,
// details#inspector, the game title card's heading or the key footer; no request under /assets/bgm/; #mute is in the
// top bar outside #hud, shows the muted glyph and stays visible while a cutscene item fades the fight's HUD;
// ?qa loads no Studio chunk and keeps the old panel. Studio v2 G9b: none of these pages names an item, so each loads the
// whole set (`__studio.ready` gives rin and fox true; on ?qa, Rin's model and effects layer are in the scene, one of her
// clips plays, and Suhsin is there).
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildDir, launch } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/no-game.mjs <buildDir>      (or DIST=<buildDir>)', true)
process.env.STUDIO_NOTES_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-notes-'))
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
  await page.goto(base + url)
  await page.waitForSelector('canvas[data-ready]', { timeout: 120000 })
  return page
}
const gone = (page) =>
  page.evaluate(() => ['#controls', '#rematch', 'details#inspector', '#hud .heading', '#hud > footer', '#scenes'].filter((s) => document.querySelector(s)))
const studioUp = async (page) => {
  await page.waitForFunction(() => window.__studio?.ready && document.getElementById('studio'), null, { timeout: 60000 })
  return page.evaluate(() => window.__studio.ready)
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
    assert.deepEqual(ready.set, { rin: true, fox: true }, url + ' without ?item loads part of the set: ' + JSON.stringify(ready))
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
      // A cutscene item fades the fight's HUD out; the top bar's #mute stays.
      await page.evaluate(() => window.__studio.choose('s:intro'))
      await page.waitForTimeout(1500)
      const during = { hudFaded: await page.evaluate(() => document.getElementById('hud').classList.contains('cinematic')), mute: await muteState(page) }
      report.cutscene = during
      assert(during.mute.shown && during.mute.muted, '#mute hidden during a cutscene: ' + JSON.stringify(during))
      await page.click('#mute')
      const flipped = await page.evaluate(() => JSON.parse(localStorage.getItem('vesper_audio_mix_v1') || '{}').muted)
      await page.click('#mute')
      const back = await page.evaluate(() => JSON.parse(localStorage.getItem('vesper_audio_mix_v1') || '{}').muted)
      report.muteClick = [flipped, back]
      assert(flipped === false && back === true, '#mute click: ' + report.muteClick)
    }
    await page.close()
  }
  {
    const page = await open('/?qa&story=0')
    await page.waitForTimeout(1200)
    const r = {
      chunks: page.chunks,
      studio: !!(await page.$('#studio')),
      panel: await page.isVisible('#panel'),
      qa: await page.evaluate(() => typeof window.__qa?.tick === 'function'),
      // Studio v2 G9b: ?qa without ?item still has the whole set: Rin's model and effects layer, one of her clips, Suhsin.
      set: await page.evaluate(() => {
        const q = window.__qa
        q.preview('combo1')
        for (let i = 0; i < 6; i++) q.tick(1 / 60)
        return { rin: !!q.scene.getObjectByName('Rin04 Golden Eclipse · W04'), effects: !!q.scene.getObjectByName('Rin04 effects'), clip: q.frame().state, fox: !!q.fox }
      }),
      gone: await gone(page),
      mute: await muteState(page),
    }
    report['/?qa'] = r
    assert(!r.chunks.length && !r.studio, '?qa loads the Studio: ' + JSON.stringify(r))
    assert(r.panel && r.qa, '?qa lost its panel or __qa: ' + JSON.stringify(r))
    assert(r.set.rin && r.set.effects && r.set.fox && /^Combo_1$/.test(r.set.clip), '?qa without ?item lacks part of the set: ' + JSON.stringify(r.set))
    assert.deepEqual(r.gone, [], '?qa keeps old shell parts: ' + r.gone)
    assert(r.mute.shown && r.mute.muted, '?qa #mute: ' + JSON.stringify(r.mute))
    await page.close()
  }
  assert.deepEqual(errors, [], 'page errors')
  console.log(JSON.stringify(report, null, 1))
  console.log('no-game: all checks passed')
} finally {
  await browser.close()
  await server.close()
}
