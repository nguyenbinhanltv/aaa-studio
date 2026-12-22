// Every search box answers one query alike (apps/studio/ui/find.ts), for tests/studio-ui.mjs: a name typed as it is
// written, without its marks, with spaces round and inside it, its words the other way round and in capitals finds the
// same rows in the clip list, the item tree, the move list, Thư viện SFX, Thư viện VFX and Tài nguyên; an empty box
// shows every row again.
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
  await page.close()
  console.log('search ok:', JSON.stringify(Object.fromEntries(Object.entries(report).map(([w, r]) => [w, `${Object.values(r.found)[0]}/${r.all}`]))))
  return report
}
