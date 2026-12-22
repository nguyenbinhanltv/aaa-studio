// Every search box answers one query alike (apps/studio/ui/find.ts), for tests/studio-ui.mjs: a name typed as it is
// written, without its marks, with spaces round and inside it, its words the other way round and in capitals finds the
// same rows in the clip list, the item tree, the move list, Thư viện SFX, Thư viện VFX and Tài nguyên; an empty box
// shows every row again. The clip list brings the clip on the bar into view when another one comes on it.
import assert from 'node:assert/strict'
import { demoURL } from './demo-url.mjs'

const PROJECT = '[data-dialog="project"]'
/** Where, the box's placeholder, its rows, and a name of two words that is there. */
const BOXES = [
  ['ws:animation', 'Tìm clip…', '[data-ui="browser"] [data-clip]', 'chạm vỏ'],
  ['ws:character', 'Tìm mục…', '[data-hook="tree"] [data-item]', 'hồi yến'],
  ['ws:vfx', 'Tìm chiêu HIYUKI…', '[data-hook="take"]', 'tử đoạn'],
  ['ws:sfx', 'Tìm âm: tên, khe, chiêu…', '[data-sfx]', 'trúng nặng'],
  ['ws:library', 'Tìm tên, nhóm hoặc phòng thử…', '[data-main="library"] [data-hook="card"]', 'cầu lửa'],
  ['project', 'Tìm model, clip, âm thanh…', PROJECT + ' [data-asset]', 'âm thanh'],
]
const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')

export async function search({ browser, base, errors }) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(demoURL(base + 'studio?item=hiyuki&ws=animation'))
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 90000 })
  await page.evaluate(() => window.__studio.ready)
  const report = {}
  for (const [where, placeholder, rows, name] of BOXES) {
    await page.evaluate((w) => (w === 'project' ? window.__studio.commands.run('project.edit') : window.__studio.ui.show(w)), where)
    const box = page.getByPlaceholder(placeholder)
    await box.waitFor({ timeout: 20000 })
    await page.locator(rows).first().waitFor({ timeout: 20000 })
    const count = async (query) => {
      await box.fill(query)
      await page.waitForTimeout(200)
      return page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.checkVisibility()).length, rows)
    }
    const all = await count('')
    const [a, b] = name.split(' ')
    const found = {}
    for (const query of [name, plain(name), `  ${name} `, `${a}   ${b}`, `${b} ${a}`, name.toUpperCase()]) found[query] = await count(query)
    report[where] = { all, found, again: await count('') }
    const n = found[name]
    assert(n > 0 && n < all, `${where}: "${name}" finds ${n} of ${all}`)
    assert(Object.values(found).every((x) => x === n), `${where}: one name, different answers: ${JSON.stringify(found)}`)
    assert.equal(report[where].again, all, `${where}: an empty box does not show every row again`)
  }
  // The clip list keeps the clip on the bar in view: one found and chosen, once the box is cleared; one that came from
  // Ctrl+K or a link; one chosen while the list was away. R and the user's own scrolling leave the list where it is.
  await page.keyboard.press('Escape')
  await page.evaluate(() => window.__studio.ui.show('ws:animation'))
  const names = await page.evaluate(() => [...document.querySelectorAll('[data-ui="browser"] [data-clip]')].map((e) => e.dataset.clip))
  const inView = async () => {
    await page.waitForTimeout(300)
    return page.evaluate(() => {
      const row = document.querySelector('[data-ui="browser"] [data-clip][aria-current="true"]')
      let box = row
      while (box && !(box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement
      const a = row?.getBoundingClientRect(), b = box?.getBoundingClientRect()
      return !!a && !!b && a.top >= b.top - 1 && a.bottom <= b.bottom + 1
    })
  }
  const play = (name) => page.evaluate((n) => window.__studio.commands.run('clip.play', n), name)
  const [first, far, farther] = [names[0], names[80], names.at(-1)]
  await play(first)
  report.view = { start: await inView() }
  await play(far)
  report.view.command = await inView()
  await play(first)
  const find = page.getByPlaceholder('Tìm clip…')
  await find.fill(farther)
  await page.locator(`[data-ui="browser"] [data-clip="${farther}"]`).click()
  await find.fill('')
  report.view.cleared = await inView()
  await page.evaluate(() => window.__studio.ui.show('ws:sfx'))
  await play(first)
  await page.evaluate(() => window.__studio.ui.show('ws:animation'))
  report.view.away = await inView()
  await page.evaluate((n) => document.querySelector(`[data-ui="browser"] [data-clip="${n}"]`).scrollIntoView({ block: 'center' }), far)
  await page.evaluate(() => (document.activeElement?.blur(), window.__studio.commands.run('play.replay')))
  report.view.scrolledAway = await inView()
  await page.goto(demoURL(base + 'studio?item=hiyuki&ws=animation&clip=' + far))
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 90000 })
  await page.evaluate(() => window.__studio.ready)
  await page.waitForFunction((n) => window.__studio.tl.clip === n, far, { timeout: 20000 })
  report.view.link = await inView()
  assert.deepEqual(report.view, { start: true, command: true, cleared: true, away: true, scrolledAway: false, link: true }, 'the clip on the bar in the clip list: ' + JSON.stringify(report.view))
  await page.close()
  console.log('search ok:', JSON.stringify(Object.fromEntries(Object.entries(report).filter(([, r]) => r.all).map(([w, r]) => [w, `${Object.values(r.found)[0]}/${r.all}`]))))
  return report
}
