// The interface language (docs/planning/languages.md, L1), for tests/studio-ui.mjs:
//   first     the page speaks Vietnamese until someone chooses; the browser's own language changes nothing; `lang` on
//             <html> is right before the first paint
//   switch    the rail's button and lang.set load the page again in the other language on the same item, clip and frame,
//             paused as it was; the next page and the project list keep it
//   words     nothing asks for vi.json in English; without it the interface still opens, in English
//   fits      the button's name is not cut and the rail stays inside the window, in both languages
import assert from 'node:assert/strict'
import { demoURL } from './demo-url.mjs'

const KEY = 'aaa_studio_lang_v1'

export async function language({ browser, base, errors }) {
  const report = {}
  const fresh = async (options = {}) => {
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, ...options })
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push(e.message))
    page.asked = []
    page.on('request', (r) => /\/vi(-[\w-]+)?\.json/.test(r.url()) && page.asked.push(r.url()))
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

  // ---- first
  const page = await fresh({ locale: 'en-US' })
  await page.addInitScript(() => {
    const seen = (window.__langs = [])
    requestAnimationFrame(() => seen.push(document.documentElement.lang))
  })
  await page.goto(demoURL(base + 'studio?ws=animation&item=hiyuki'))
  await ready(page)
  assert.deepEqual(await face(page), ['vi', 'Tiếng Việt', 'Ngôn ngữ: Tiếng Việt'])

  // ---- switch
  const model = await page.evaluate(() => window.__studio.tl.clips?.length ?? document.querySelectorAll('[data-clip]').length)
  if (model) {
    const clip = await page.evaluate(() => document.querySelector('[data-clip]').dataset.clip)
    await page.evaluate((c) => { window.__studio.tl.pick(c); window.__studio.tl.stop(true); window.__studio.tl.seek(0.5) }, clip)
    await page.waitForTimeout(500)
  } else console.log('No clip on stage (HIYUKI.glb is not installed): the frame is not checked')
  const place = () => page.evaluate(() => {
    const s = window.__studio.state()
    return { item: s.item, ws: s.ws, clip: s.clip, t: s.t, run: s.run, cam: s.cam }
  })
  const before = await place()
  await Promise.all([page.waitForEvent('load'), page.click('#studio [data-ui="rail"] [data-cmd="lang.next"]')])
  await ready(page)
  await page.waitForTimeout(500)
  assert.deepEqual(await face(page), ['en', 'English', 'Language: English'])
  assert.deepEqual(await place(), before, 'the other language opened another place')
  assert.deepEqual(await page.evaluate(() => window.__langs), ['en'], 'the first frame had the other language')
  report.place = before

  // ---- words
  page.asked.length = 0
  await page.goto(base + 'studio')
  assert.deepEqual([await page.evaluate(() => document.documentElement.lang), await page.textContent('[data-page-lang]')], ['en', 'English'])
  await page.waitForLoadState('networkidle')
  assert.deepEqual(page.asked, [], 'English asked for the Vietnamese words')
  await Promise.all([page.waitForEvent('load'), page.click('[data-page-lang]')])
  assert.equal(await page.textContent('[data-page-lang]'), 'Tiếng Việt')
  assert.equal(await page.evaluate((k) => localStorage.getItem(k), KEY), 'vi')

  // ---- fits
  for (const lang of ['vi', 'en']) {
    await page.evaluate(([k, l]) => localStorage.setItem(k, l), [KEY, lang])
    for (const [width, height] of [[1024, 700], [1366, 768], [1920, 1080]]) {
      await page.setViewportSize({ width, height })
      await page.goto(demoURL(base + 'studio?ws=animation&item=hiyuki'))
      await ready(page)
      const box = await page.evaluate(() => {
        const rail = document.querySelector('#studio [data-ui="rail"]'), b = rail.querySelector('[data-cmd="lang.next"]'), r = b.getBoundingClientRect()
        return { cut: b.scrollWidth > b.clientWidth + 1, rail: rail.scrollHeight - rail.clientHeight, inside: r.bottom <= innerHeight && r.height >= 24 }
      })
      assert.deepEqual(box, { cut: false, rail: 0, inside: true }, `${lang} at ${width}x${height}`)
    }
  }
  await page.context().close()

  const without = await fresh()
  await without.route(/\/vi(-[\w-]+)?\.json/, (r) => r.abort())
  await without.goto(demoURL(base + 'studio?ws=animation&item=hiyuki'))
  await ready(without)
  assert.equal((await face(without))[2], 'Language: Tiếng Việt', 'a missing translation did not show its English')
  await without.context().close()
  return report
}
