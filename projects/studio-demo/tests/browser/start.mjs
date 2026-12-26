// How Studio Demo starts, and what is left of the old game in it, on a build, headless and muted. The Studio's own start-up is
// tests/studio-boot.mjs, the old addresses tests/no-game.mjs, both on harbour.
//   node projects/studio-demo/tests/browser/start.mjs <buildDir> [part...]
// steps     the loading screen runs through the warm-up, counts the megabytes of the cast, and neither the old HUD and panel nor
//           the old name shows under it; /assets/dummy.glb answering 404 is an error screen that names it
// game      without ?item the fight waits; outside the Phòng tập the page has no HUD, no panel and no word of the old game, and
//           the Cảnh layer holds no control of the fight in any workspace; the Phòng tập brings the HUD and takes it away
// address   ?practice opens the Phòng tập, an address with an item of the package opens it
// qa        ?qa is the bare fight: no code of the Studio, the panel and the mixer there, the stand-in idle
import assert from 'node:assert/strict'
import { onDemo } from '../lib/page.mjs'

const WORDS = ['Combat Test', 'Reset Fight', 'Tacet Construct', 'Lv. 80', 'Lv. 90', 'Qin Heart', 'Sword Cadence', 'Victory']
const FIGHT = ['#test', '#reset', '#theme', '#bossPick', '#foxDebug', '[data-hook="backdrop"]', '[data-arena]', '[data-opponent]', '[data-act="practice"]', '[data-act="hud"]', '[data-cmd^="fight."]', '[data-cmd^="practice."]']
/** The old game's words in text that shows, outside the lists of content (the browser, the book, Ctrl+K) and the top bar. */
const oldWords = (page) => page.evaluate((words) => {
  const found = new Set(), walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement, flat = n.textContent.replace(/\s+/g, '')
    if (!flat || !el || el.closest('#st-browser, #st-top, [data-ui=palette], [role=tree], [data-pane="book"], script, style') || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
    for (const w of words) if (flat.includes(w.replace(/\s+/g, ''))) found.add(w)
  }
  return [...found]
}, WORDS)

await onDemo('node projects/studio-demo/tests/browser/start.mjs <buildDir> [steps] [game] [address] [qa]', {
  async steps({ open, browser, base }) {
    // The page notes what shows on each change, as a fast machine is ready between two looks from outside.
    const page = await open('', { init: (p) => p.addInitScript(() => {
      const seen = (window.__start = { steps: [], bytes: '', old: [] }), note = (w) => seen.old.includes(w) || seen.old.push(w)
      new MutationObserver(() => {
        const frame = document.querySelector('[data-boot]')
        if (!frame) return
        if (frame.dataset.boot && seen.steps.at(-1) !== frame.dataset.boot) seen.steps.push(frame.dataset.boot)
        seen.bytes = frame.querySelector('[data-hook="boot-steps"] li[data-step="cast"]')?.dataset.bytes ?? seen.bytes
        for (const s of ['#panel', '#target', '#player', '#abilities', '#lock', '#notice']) if (document.querySelector(s)?.checkVisibility()) note(s)
        for (const w of ['VESPER', 'Synchronizing']) if (document.body?.innerText.replace(/\s+/g, '').includes(w)) note(w)
      }).observe(document, { subtree: true, childList: true, attributes: true })
    }) })
    const { steps, bytes, old } = await page.evaluate(() => window.__start), [got, all] = bytes.split('/').map(Number)
    assert(steps.includes('warm'), 'the warm-up does not show: ' + steps)
    assert(all > 1e6 && got >= all * 0.99, 'the bytes of the cast: ' + bytes)
    assert.deepEqual(old, [], 'the old game under the loading screen')
    await page.close()

    const lost = await browser.newPage()
    await lost.route('**/assets/dummy.glb', (r) => r.fulfill({ status: 404, body: 'not here' }))
    await lost.goto(base + '?project=studio-demo')
    await lost.waitForSelector('[data-boot][data-boot-state="error"]', { timeout: 60000 })
    assert.match(await lost.innerText('[data-boot] [data-hook="boot-view"]'), /Hỏng ở bước Tải nhân vật[\s\S]*dummy\.glb/, 'the error screen for a figure of the fight')
    await lost.close()
  },

  async game({ open }) {
    const page = await open(''), shell = () => page.evaluate(() => ['#hud', '#panel'].filter((s) => document.querySelector(s)))
    const go = async (id, how = 'show') => { await page.evaluate(([how, id]) => window.__studio.ui[how](id), [how, id]); await page.waitForTimeout(350) }
    assert.deepEqual(page.ready.set, { fight: false }, 'the fight does not wait for an item that needs it')
    const all = await page.evaluate(() => [...document.querySelectorAll('#studio [data-ui="rail"] [role="tab"]')].map((b) => b.dataset.ui))
    assert(all.length === 7 && all.includes('ws:arena'), 'the workspaces: ' + all)
    for (const ws of all) {
      await go(ws)
      const words = ws === 'ws:arena' ? [] : await oldWords(page), there = await shell()
      await go('panel:scene')
      const layer = await page.evaluate((sels) => {
        const l = document.querySelector('#studio [data-hook="pop"][data-ui="panel:scene"]'), text = l?.innerText ?? ''
        return [...sels.filter((q) => l?.querySelector(q)), ...['Cho boss đánh', 'Đặt lại trận đấu', 'Bảng màu', 'Phòng tập', 'Tacet'].filter((w) => text.includes(w))]
      }, FIGHT)
      if (ws !== 'ws:arena') words.push(...(await oldWords(page)))
      if (await page.evaluate(() => !!document.querySelector('#studio [data-hook="pop"][data-ui="panel:scene"]')?.checkVisibility())) await go('panel:scene', 'toggle')
      assert.deepEqual({ words, there, layer }, { words: [], there: ws === 'ws:arena' ? ['#hud'] : [], layer: [] }, 'the old game in ' + ws)
      assert.equal(await page.evaluate(() => document.getElementById('reset')?.closest('[data-part]')?.dataset.part), 'practice', 'Đặt lại trận đấu is not among the controls of the Phòng tập')
    }
    await go('ws:arena')
    await go('ws:animation')
    assert.deepEqual(await shell(), [], 'the HUD stays after the Phòng tập')
    await page.close()
  },

  async address({ open }) {
    const page = await open('?practice')
    assert.equal(await page.evaluate(() => document.documentElement.dataset.studioWs), 'arena', '?practice')
    await page.close()
    const yen = await open('?item=ta-hoi-yen')
    assert.equal(await yen.evaluate(() => window.__studio.state().item), 'ta-hoi-yen')
    await yen.close()
  },

  async qa({ open }) {
    const chunks = [], page = await open('?qa&story=0', { studio: false, init: async (p) => {
      p.on('request', (r) => /\/studio-[^/]*\.(js|css)$/.test(r.url()) && chunks.push(r.url()))
      await p.addInitScript(() => localStorage.setItem('vesper_audio_mix_v1', '{"muted":true}'))
    } })
    await page.waitForTimeout(1200)
    const seen = await page.evaluate(() => {
      const shows = (s) => !!document.querySelector(s)?.checkVisibility({ opacityProperty: true, visibilityProperty: true }), q = window.__qa
      q.preview('idle')
      for (let i = 0; i < 6; i++) q.tick(1 / 60)
      return { frame: !!document.querySelector('[data-boot]'), studio: !!document.getElementById('studio'), panel: shows('#panel'), mixer: shows('#audioMix summary'), mute: shows('#mute') && /M31 19L42 30/.test(document.getElementById('mute').innerHTML), clip: q.frame().clip, fighter: q.fighter().data.id, old: ['#controls', '#rematch', 'details#inspector'].filter((s) => document.querySelector(s)) }
    })
    assert.deepEqual({ chunks, ...seen }, { chunks: [], frame: false, studio: false, panel: true, mixer: true, mute: true, clip: 'Idle', fighter: 'stand-in', old: [] }, '?qa')
    await page.close()
  },
})
