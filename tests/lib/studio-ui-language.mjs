// The interface language (docs/planning/languages.md, L1), for tests/studio-ui.mjs:
//   first     the page speaks English until someone chooses; the browser's own language changes nothing; `lang` on
//             <html> is right before the first paint
//   switch    the rail's button and lang.set load the page again in the other language on the same item, clip and frame,
//             paused as it was; the next page and the project list keep it
//   ids       no tab, pane or panel id has a Vietnamese letter; a link, a snapshot and ui.show with a tab's old Vietnamese
//             name open the tab (L0)
//   words     nothing asks for the Vietnamese words in English; without them the interface still opens, in English
//   said      no command says a word twice ("Shared stage stage"), and the fight's health is written as every other number
//   fits      the button's name is not cut and the rail stays inside the window, in both languages; the search box finds
//             a command by its name in either
import assert from 'node:assert/strict'
import { demoURL } from './demo-url.mjs'
import { LANG_KEY as KEY } from './vietnamese.mjs'


export async function language({ browser, base, errors }) {
  const fresh = async (options = {}) => {
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, studioLang: null, ...options })
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push(e.message))
    page.asked = []
    page.on('request', (r) => /\/vi(-[\w-]+)?\.js$/.test(r.url()) && page.asked.push(r.url()))
    return page
  }
  const ready = async (page) => {
    await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 90000 })
    await page.evaluate(() => window.__studio.ready)
  }
  const face = (page) => page.evaluate(() => {
    const b = document.querySelector('#studio [data-ui="rail"] [data-cmd="lang.next"]')
    return [document.documentElement.lang, b.textContent, b.getAttribute('aria-label')]
  })

  const twice = (page) => page.evaluate(() => window.__studio.commands.list().map((c) => c.title).filter((s) => /(^|\s)(\p{L}+) \2(?=\s|$)/iu.test(s)))
  const health = async (page) => {
    await page.evaluate(() => window.__studio.ui.show('ws:arena'))
    await page.waitForFunction(() => /\d/.test(document.getElementById('health')?.textContent ?? ''), null, { timeout: 15000 })
    const text = await page.evaluate(() => document.getElementById('health').textContent)
    await page.evaluate(() => window.__studio.ui.show('ws:animation'))
    return text
  }

  // ---- first
  const page = await fresh({ locale: 'vi-VN' })
  await page.addInitScript(() => {
    const seen = (window.__langs = [])
    requestAnimationFrame(() => seen.push(document.documentElement.lang))
  })
  await page.goto(demoURL(base + 'studio?ws=animation&item=hiyuki'))
  await ready(page)
  assert.deepEqual(await face(page), ['en', 'English', 'Language: English'])

  // ---- switch
  const model = await page.waitForSelector('[data-clip]', { state: 'attached', timeout: 20000 }).then(() => true, () => false)
  if (model) {
    await page.evaluate(() => { const s = window.__studio; s.tl.pick(document.querySelector('[data-clip]').dataset.clip); s.tl.stop(); s.tl.seek(0.5) })
    await page.waitForTimeout(500)
  } else console.log('No clip on stage (HIYUKI.glb is not installed): the frame is not checked')
  const place = () => page.evaluate(() => window.__studio.snapshot())
  const before = await place()
  if (model) assert(before.clip && Math.abs(before.t - 0.5) < 0.05, 'the clip is not held at 0.5 s: ' + JSON.stringify(before))
  await Promise.all([page.waitForEvent('load'), page.click('#studio [data-ui="rail"] [data-cmd="lang.next"]')])
  await ready(page)
  if (model) await page.waitForFunction((c) => window.__studio.snapshot().clip === c, before.clip, { timeout: 30000 })
  await page.waitForTimeout(500)
  assert.deepEqual(await face(page), ['vi', 'Tiếng Việt', 'Ngôn ngữ: Tiếng Việt'])
  assert.deepEqual(await place(), before, 'the other language opened another place')
  assert.deepEqual(await twice(page), [], 'a command that says a word twice, in Vietnamese')
  assert.deepEqual(await page.evaluate(() => window.__langs), ['vi'], 'the first frame had the other language')
  await Promise.all([page.waitForEvent('load'), page.evaluate(() => void window.__studio.commands.run('lang.set', 'en'))])
  await ready(page)
  assert.deepEqual(await face(page), ['en', 'English', 'Language: English'])
  console.log('switch ok', JSON.stringify({ clip: before.clip, t: before.t, fps: before.fps }))

  // ---- said
  assert.deepEqual(await twice(page), [], 'a command that says a word twice, in English')
  const hp = await health(page)
  // One way in both languages (int() of packages/project-api/words.ts): never the dot of Vietnamese, nor a comma here alone.
  assert.match(hp, /^\d{1,3}(\u202f\d{3})+ \/ \d{1,3}(\u202f\d{3})+$/, 'the health of the fight on an English page: ' + hp)

  // ---- ids: the page is English here, and an old Vietnamese name still opens its tab
  const ids = await page.evaluate(() => [...window.__studio.ui.list(), ...[...document.querySelectorAll('#studio [data-ui], #studio [data-pane], #studio [data-tab]')].flatMap((e) => [e.dataset.ui, e.dataset.pane, e.dataset.tab].filter(Boolean))])
  assert(ids.length > 40, 'few ids: ' + ids.length)
  assert.deepEqual(ids.filter((id) => /[^\x20-\x7e]/.test(id)), [], 'an id with a Vietnamese letter')
  const open = () => page.evaluate(() => { const s = window.__studio.snapshot(); return [s.ws, s.tab, s.dock] })
  await page.evaluate(() => window.__studio.restore({ ws: 'animation', tab: 'Tham khảo', dock: 'Số đo' }))
  assert.deepEqual(await open(), ['animation', 'reference', 'measure'], 'a state from before the ids')
  await page.evaluate(() => window.__studio.ui.show('tab:Soi clip'))
  assert.equal((await open())[1], 'clip', 'ui.show with the old name')
  await page.goto(demoURL(base + 'studio?ws=animation&item=hiyuki&tab=Ghi chú&dock=Chuyển động'))
  await ready(page)
  await page.waitForTimeout(500)
  assert.deepEqual(await open(), ['animation', 'notes', 'motion'], 'a link from before the ids')

  // ---- words
  page.asked.length = 0
  await page.goto(base + 'studio')
  // The project list's button names the language it changes to, in that language, as the front page's does.
  const button = () => page.evaluate(() => { const b = document.querySelector('[data-page-lang]'); return [document.documentElement.lang, b.textContent, b.lang] })
  assert.deepEqual(await button(), ['en', 'Tiếng Việt', 'vi'])
  await page.waitForLoadState('networkidle')
  assert.deepEqual(page.asked, [], 'English asked for the Vietnamese words')
  await Promise.all([page.waitForEvent('load'), page.click('[data-page-lang]')])
  assert.deepEqual(await button(), ['vi', 'English', 'en'])
  assert.equal(await page.evaluate((k) => localStorage.getItem(k), KEY), 'vi')

  await page.context().close()

  // ---- fits: one page a language, side by side
  await Promise.all(['vi', 'en'].map(async (lang) => {
    const p = await fresh({ studioLang: lang })
    await p.goto(demoURL(base + 'studio?ws=animation&item=hiyuki'))
    await ready(p)
    for (const [width, height] of [[1024, 700], [1366, 768], [1920, 1080]]) {
      await p.setViewportSize({ width, height })
      await p.waitForTimeout(400)
      const box = await p.evaluate(() => {
        const rail = document.querySelector('#studio [data-ui="rail"]'), b = rail.querySelector('[data-cmd="lang.next"]'), r = b.getBoundingClientRect()
        return { cut: b.scrollWidth > b.clientWidth + 1, rail: rail.scrollHeight - rail.clientHeight, inside: r.bottom <= innerHeight && r.height >= 24 }
      })
      assert.deepEqual(box, { cut: false, rail: 0, inside: true }, `${lang} at ${width}x${height}`)
    }
    // The search box finds a command by its name in either language, on both pages.
    await p.keyboard.press('Control+k')
    for (const said of ['choose the theme', 'chon giao dien']) {
      await p.fill('[data-ui="palette"] [data-hook="command-input"]', said)
      await p.waitForSelector('[data-ui="palette"] [data-hook="command-item"][data-id^="theme.set"]:not([hidden])', { timeout: 10000 })
    }
    await p.keyboard.press('Escape')
    await p.context().close()
  }))

  const without = await fresh({ studioLang: 'vi' })
  const logged = []
  without.on('console', (m) => logged.push(m.text()))
  await without.route(/\/vi(-[\w-]+)?\.js$/, (r) => r.abort())
  await without.goto(demoURL(base + 'studio?ws=animation&item=hiyuki'))
  await ready(without)
  assert.equal((await face(without))[2], 'Language: Tiếng Việt', 'a missing translation did not show its English')
  assert(logged.some((x) => x.startsWith('The Vietnamese words did not load')), 'the words that did not come are not told')
  await without.context().close()
  console.log('language ok')
}
