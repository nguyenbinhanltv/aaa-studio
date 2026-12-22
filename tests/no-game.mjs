// Studio v2 G6: there is no game any more. / is the Studio and /studio its alias; the old game switches open the
// same Studio; nothing of the old shell is left; only the ?qa test hook keeps the bare fight. Headless and muted.
//   node tests/no-game.mjs <buildDir>      (or DIST=<buildDir>)
// Checks: / and /studio show #studio; /?kit=classic, /?studio, /?intro, /?story=1 (and ?story=0, which the VFX skill's
// capture script sends) open the same Studio with canvas.dataset.scene empty for 3 s; no page has #controls, #rematch,
// details#inspector, the game title card's heading or the key footer; no request under /assets/bgm/; #mute is in the
// top bar outside #hud, shows the muted glyph and one click flips the saved setting;
// ?qa loads no Studio chunk and keeps the old panel. Studio v3 B3: on / the page has no #hud or #panel, and in every
// workspace but the Phòng tập no text that shows (outside the browser, the top bar and Ctrl+K, as tests/studio-sweep.mjs
// counts it) says Combat Test, Reset Fight, Tacet Construct, Lv. 80, Lv. 90, Qin Heart, Sword Cadence or Victory, with
// the Cảnh layer open too; the Phòng tập puts #hud in the page and takes it out again. Studio v3 W7: the Cảnh layer has
// no fight control in any workspace, the Phòng tập included (no #test, #reset, #theme, #bossPick, #foxDebug, arena row,
// opponent chip or way into the fight, and none of the words Cho boss đánh, Đặt lại trận đấu, Bảng màu, Phòng tập);
// those are in the Phòng tập's browser, and only there. Studio v2 G9b: none of these pages names an item, so each loads the
// whole set (`__studio.ready` gives { fight: false }, the only slot since Suhsin left on 2026-12-21; on ?qa the stand-in
// fighter stands idle). Since R0 (2026-12-20) there are no cutscene items and no second hero.
import { demoURL } from './lib/demo-url.mjs'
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
// Studio v3 B3: the old game's words in text that shows, with the element that holds each (tests/studio-sweep.mjs).
const LEGACY = ['Combat Test', 'Reset Fight', 'Tacet Construct', 'Lv. 80', 'Lv. 90', 'Qin Heart', 'Sword Cadence', 'Victory']
const oldWords = (page) =>
  page.evaluate((legacy) => {
    const found = []
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement, flat = n.textContent.replace(/\s+/g, '')
      // The book of characters (Studio v3 W2, inspector tab Sổ nhân vật) names the bosses: Studio content, as the browser's are.
      if (!flat || !el || el.closest('#st-browser, #st-top, [data-ui=palette], [role=tree], [data-pane="Sổ nhân vật"], script, style') || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
      for (const w of legacy) if (flat.includes(w.replace(/\s+/g, ''))) found.push(w + ' in ' + (el.closest('[id], [data-ui]')?.id || el.closest('[data-ui]')?.dataset.ui || el.tagName))
    }
    return found
  }, LEGACY)
// Studio v3 W7: what of the fight the Cảnh layer holds (it opens it first), and where the fight's buttons are.
const FIGHT_IN_SCENE = ['#test', '#reset', '#theme', '#bossPick', '#foxDebug', '[data-hook="backdrop"]', '[data-arena]', '[data-opponent]', '[data-act="practice"]', '[data-act="hud"]', '[data-cmd^="fight."]', '[data-cmd^="practice."]']
const sceneFight = async (page) => {
  await page.evaluate(() => window.__studio.ui.show('panel:scene'))
  await page.waitForTimeout(200)
  const r = await page.evaluate((sels) => {
    const layer = document.querySelector('#studio [data-hook="pop"][data-ui="panel:scene"]')
    const text = layer?.innerText ?? ''
    return {
      open: !!layer?.checkVisibility(),
      controls: sels.filter((q) => layer?.querySelector(q)),
      words: ['Cho boss đánh', 'Đặt lại trận đấu', 'Bảng màu', 'Phòng tập', 'Tacet'].filter((w) => text.includes(w)),
      fightButtons: ['reset'].map((id) => document.getElementById(id)?.closest('[data-part]')?.dataset.part ?? null),
    }
  }, FIGHT_IN_SCENE)
  await page.evaluate(() => window.__studio.ui.toggle('panel:scene'))
  return r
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
    assert.deepEqual(ready.set, { fight: false }, url + ' without ?item must defer the fight: ' + JSON.stringify(ready))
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
      // Studio v3 B3: no trace of the game outside the Phòng tập.
      const hud = () => page.evaluate(() => ({ hud: !!document.getElementById('hud'), panel: !!document.getElementById('panel') }))
      const words = {}
      const wss = await page.evaluate(() => window.__studio.ui.list().filter((id) => id.startsWith('ws:')).map((id) => id.slice(3)))
      for (const ws of wss.filter((w) => w !== 'arena')) {
        await page.evaluate((id) => window.__studio.ui.show('ws:' + id), ws)
        await page.waitForTimeout(400)
        const page0 = await hud(), seen0 = await oldWords(page)
        await page.evaluate(() => window.__studio.ui.show('panel:scene'))
        await page.waitForTimeout(200)
        const seen1 = await oldWords(page)
        await page.evaluate(() => window.__studio.ui.toggle('panel:scene'))
        words[ws] = { ...page0, words: [...new Set([...seen0, ...seen1])] }
      }
      // Studio v3 W7: the Cảnh layer holds no fight control anywhere.
      const scene = {}
      for (const ws of wss) {
        await page.evaluate((id) => window.__studio.ui.show('ws:' + id), ws)
        await page.waitForTimeout(300)
        scene[ws] = await sceneFight(page)
      }
      r.sceneLayer = scene
      for (const [ws, l] of Object.entries(scene)) {
        // UX8, UX11, UX12: the workshop's start cards and the two libraries lie over the stage: no camera bar, no Cảnh.
        assert(l.open || ['charakuru', 'library', 'sfx'].includes(ws), `the Cảnh layer does not open in ${ws}`)
        assert(!l.controls.length && !l.words.length, `the Cảnh layer has fight controls in ${ws}: ` + JSON.stringify(l))
        assert.deepEqual(l.fightButtons, ['practice'], `Đặt lại trận đấu is not in the Phòng tập's browser (${ws})`)
      }
      await page.evaluate(() => window.__studio.ui.show('ws:arena'))
      await page.waitForTimeout(400)
      const inPractice = await hud()
      await page.evaluate(() => window.__studio.ui.show('ws:animation'))
      await page.waitForTimeout(300)
      const after = await hud()
      r.oldGame = { workspaces: words, practice: inPractice, after }
      assert(wss.length === 7 && wss.includes('arena'), 'workspaces: ' + wss)
      for (const [ws, w] of Object.entries(words)) assert(!w.hud && !w.panel && !w.words.length, `the old game in ${ws}: ` + JSON.stringify(w))
      assert(inPractice.hud && !inPractice.panel && !after.hud, 'the HUD in and after the Phòng tập: ' + JSON.stringify(r.oldGame))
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
      // Studio v2 G9b: ?qa without ?item still has the fight: the stand-in fighter (it has no clips) stands idle.
      set: await page.evaluate(() => {
        const q = window.__qa
        q.preview('idle')
        for (let i = 0; i < 6; i++) q.tick(1 / 60)
        return { clip: q.frame().clip, fighter: q.fighter().data.id }
      }),
      gone: await gone(page),
      mute: await muteState(page),
    }
    report['/?qa'] = r
    assert(!r.chunks.length && !r.studio, '?qa loads the Studio: ' + JSON.stringify(r))
    assert(r.panel && r.qa, '?qa lost its panel or __qa: ' + JSON.stringify(r))
    assert(r.set.fighter === 'stand-in' && r.set.clip === 'Idle', '?qa without ?item lacks part of the set: ' + JSON.stringify(r.set))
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
