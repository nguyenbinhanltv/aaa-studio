// Every search box answers one query alike (apps/studio/ui/find.ts), for tests/studio-ui.mjs, on harbour: a name typed as
// it is written, without its marks, with spaces round and inside it, its words the other way round and in capitals finds
// the same rows in the clip list, the item tree, Thư viện SFX, Thư viện VFX and Tài nguyên; an empty box shows every row
// again. In each, ArrowDown goes to the first row found, Enter chooses it and Esc empties the box. A clip search that
// finds nothing says so and can be cleared. The clip list brings the clip on the bar into view when another one comes on
// it. Words left in a box never hide what is chosen from Ctrl+K. The list of takes in Kỹ năng VFX exists for a project's
// avatar alone: searchBox, moveList and wordsLeft are run on it by projects/studio-demo/tests/browser/studio-ui.mjs.
// What the guide does not have is one press away in Ctrl+K, with the words typed.
// A mark that is typed has to be there: "ẩn" finds what hides, not every row with "phần" or "toàn"; without marks all is found.
import assert from 'node:assert/strict'
import { finds, written } from '../../apps/studio/ui/find.ts'
import { clipGlb } from './clip-glb.mjs'
import { demoURL } from './demo-url.mjs'

/** What is typed, a text, and whether it is found: a letter without marks finds it with any; a syllable half typed finds
 *  the whole; the tone may stand on either vowel. */
const RULE = [
  ['do tat', 'Đo tất cả', true], ['dong', 'Dòng kế', true], ['đóng', 'Dòng kế', false], ['đóng', 'Đóng hướng dẫn', true],
  ['ẩn', 'phần tử', false], ['ẩn', 'Hiện hoặc ẩn mọi bảng', true], ['chậm', 'Chạm vỏ kiếm', false], ['âm lượng', 'Luồng hơi nước', false],
  ['chuyê', 'Chuyển động', true], ['chuyên', 'Chuyển động', true], ['chuyển', 'Chuyển động', true], ['chuyện', 'Chuyển động', false],
  ['hoà', 'Hòa Yên', true], ['thủy', 'Thuỷ Trảm', true], ['lưa', 'Cầu lửa', true], ['lửa', 'Lựa chọn', false],
  ['nguyệt  HỒNG', 'Hồng Nguyệt (Crimson Moon)', true], ['f(x', 'a f(x) b', true], ['1.5', 'v1x5', false], ['', 'x', true],
]

const PROJECT = '[data-dialog="project"]'
/** Where, the box's placeholder, its rows, and a name of two words that is there. */
const BOXES = [
  ['ws:animation', 'Tìm clip…', '[data-ui="browser"] [data-clip]', 'bổ sào'],
  ['ws:character', 'Tìm mục…', '[data-hook="tree"] [data-item]', 'trưởng cảng'],
  ['ws:sfx', 'Tìm âm: tên, khe, chiêu…', '[data-sfx]', 'sào vung'],
  ['ws:library', 'Tìm tên, nhóm hoặc phòng thử…', '[data-main="library"] [data-hook="card"]', 'cầu lửa'],
  ['project', 'Tìm model, clip, âm thanh…', PROJECT + ' [data-asset]', 'gác cảng'],
]
const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')

/** The lists that say nothing matches, by the hook of their words. */
const NONE = { 'ws:character': 'tree-none', 'ws:animation': 'clip-none', 'ws:vfx': 'move-none', 'ws:sfx': 'sfx-none' }

/** One search box: a name typed six ways, the keys, and nothing found. */
export async function searchBox(page, report, [where, placeholder, rows, name]) {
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
  // From the box by keys alone: ArrowDown goes to the first row found, Enter in the box chooses it and leaves the focus there.
  await count(name)
  await box.press('ArrowDown')
  const went = await page.evaluate((s) => {
    const first = [...document.querySelectorAll(s)].find((e) => e.checkVisibility()), at = document.activeElement
    return at === first || at.getAttribute('aria-activedescendant') === first.id && !!first.id
  }, rows)
  assert(went, `${where}: ArrowDown does not go to the first row found`)
  await box.focus()
  await box.press('Enter')
  await page.waitForFunction((s) => [...document.querySelectorAll(s)].find((e) => e.checkVisibility())?.matches('[aria-current="true"], [aria-pressed="true"], [aria-selected="true"]'), rows, { timeout: 20000 })
  assert.equal(await box.evaluate((e) => e === document.activeElement), true, `${where}: Enter takes the focus out of the box`)
  // Esc takes the words away, every row shows again, and the next one is out of the box. Tài nguyên is a dialog: Esc closes it.
  if (where !== 'project') {
    const esc = async () => {
      await page.keyboard.press('Escape')
      await page.waitForTimeout(200)
      return page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.checkVisibility()).length, rows)
    }
    assert.deepEqual([await esc(), await box.inputValue()], [all, ''], `${where}: Esc does not empty the box`)
    await esc()
    assert.equal(await box.evaluate((e) => e === document.activeElement), false, `${where}: Esc in the empty box does not leave it`)
  }
  // Nothing matches: a list beside the stage says which words, and its button empties the box and goes back to it.
  if (NONE[where]) {
    const none = page.locator(`#studio [data-hook="${NONE[where]}"]`), left = await count('zzqqx')
    const says = (await none.isVisible()) ? await none.locator('p').textContent() : null
    const out = await none.locator('button').count()
    if (says && out) await none.locator('button').click()
    await page.waitForTimeout(200)
    const cleared = await page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.checkVisibility()).length, rows)
    report[where].none = { left, says, out, cleared, gone: !(await none.isVisible()), focus: await box.evaluate((e) => e === document.activeElement) }
    assert(left === 0 && out === 1 && says?.includes('“zzqqx”') && cleared === all && report[where].none.gone && report[where].none.focus, `${where}: nothing matches: ${JSON.stringify(report[where].none)}`)
  }
  await count('')
}

/** Whether the row that is on now stands inside the list that scrolls it. */
const rowInView = (page) => async (rows = '[data-ui="browser"] [data-clip]') => {
  await page.waitForTimeout(300)
  return page.evaluate((s) => {
    const row = document.querySelector(s + '[aria-current="true"]')
    let box = row
    while (box && !(box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement
    const a = row?.getBoundingClientRect(), b = box?.getBoundingClientRect()
    return !!a && !!b && a.top >= b.top - 1 && a.bottom <= b.bottom + 1
  }, rows)
}
/** The move list of Kỹ năng VFX does the same: a move from Ctrl+K or a command, a part under its folded move, one in a
 *  group folded by hand, one chosen while the list was away, a link. Playing it again leaves the user's scrolling alone.
 *  The list is that of a project's character whose clips are takes (EffectsCapability `takes`): Studio Demo's own test. */
export async function moveList(page, report) {
  const inView = rowInView(page)
  const TAKE = '[data-hook="take"]'
  await page.evaluate(() => window.__studio.ui.show('ws:vfx'))
  await page.locator(TAKE).first().waitFor({ timeout: 20000 })
  const takes = await page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => ({ src: e.dataset.src, part: !!e.closest('[data-hook="move-parts"]') })), TAKE)
  const [move, end, part] = [takes[0].src, takes.at(-1).src, takes.findLast((x) => x.part).src]
  const take = (id) => page.evaluate((i) => window.__studio.commands.run('vfx.pick', i), id)
  await take(move)
  report.moves = { start: await inView(TAKE) }
  await take(end)
  report.moves.command = await inView(TAKE)
  await take(part)
  report.moves.part = await inView(TAKE)
  await page.evaluate(() => document.querySelectorAll('[data-hook="takes"] details').forEach((d) => (d.open = false)))
  await take(end)
  report.moves.folded = await inView(TAKE)
  await page.evaluate(() => document.querySelectorAll('[data-hook="takes"] details').forEach((d) => (d.open = true)))
  await take(move)
  await page.evaluate(() => window.__studio.ui.show('ws:sfx'))
  await take(end)
  await page.evaluate(() => window.__studio.ui.show('ws:vfx'))
  report.moves.away = await inView(TAKE)
  // Away and back before the page draws once: a busy computer, or an agent's commands one after another.
  await take(move)
  await page.evaluate((id) => {
    window.__studio.ui.show('ws:sfx')
    window.__studio.commands.run('vfx.pick', id)
    window.__studio.ui.show('ws:vfx')
  }, end)
  report.moves.atOnce = await inView(TAKE)
  await take(move)
  await page.evaluate((i) => document.querySelector(`[data-hook="take"][data-src="${i}"]`).scrollIntoView({ block: 'center' }), end)
  await page.evaluate(() => (document.activeElement?.blur(), window.__studio.commands.run('fx.again')))
  report.moves.scrolledAway = await inView(TAKE)
  await take(end)
  const link = await page.evaluate(() => window.__studio.link())
  await page.goto(link)
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 90000 })
  await page.evaluate(() => window.__studio.ready)
  await page.waitForFunction((s) => document.querySelector(s + '[aria-current="true"]'), TAKE, { timeout: 20000 })
  report.moves.link = await inView(TAKE)
  assert.deepEqual(report.moves, { start: true, command: true, part: true, folded: true, away: true, atOnce: true, scrolledAway: false, link: true }, 'the move on the bar in the move list: ' + JSON.stringify(report.moves))
}

/** Words left in a box, then something chosen from Ctrl+K: [workspace, words that leave it out, what is asked for, words that find it]. */
export async function wordsLeft(page, report, [, placeholder, rows], [ws, typed, asked, keeps]) {
  const left = (report.left ??= {})

  const box = page.getByPlaceholder(placeholder)
  left[ws] = []
  for (const words of [typed, keeps]) {
    await page.evaluate((w) => window.__studio.ui.show(w), ws)
    await box.waitFor({ timeout: 20000 })
    await box.fill(words)
    await page.evaluate(() => document.activeElement.blur())
    await page.keyboard.press('Control+k')
    await page.locator('[data-dialog="palette"] input').fill(asked)
    await page.waitForTimeout(500)
    await page.keyboard.press('Enter')
    await page.waitForTimeout(900)
    left[ws].push([await box.inputValue(), await page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.checkVisibility() && e.matches('[aria-current="true"], [aria-pressed="true"], [aria-selected="true"]')).length, rows)])
  }
  assert.deepEqual(left[ws], [['', 1], [keeps, 1]], `${ws}: "${typed}", then "${keeps}", left in the box and "${asked}" chosen from Ctrl+K: ` + JSON.stringify(left[ws]))
  await box.fill('')
}

export async function search({ browser, base, errors }) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(demoURL(base + 'studio?item=keeper&ws=animation'))
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 90000 })
  await page.evaluate(() => window.__studio.ready)
  const report = {}
  for (const [typed, text, found] of RULE) assert.equal(finds(typed)(written(text)), found, `"${typed}" in "${text}"`)
  // In the guide and in Ctrl+K, by what shows: every row has the word as it was typed, and without its marks more are found.
  const having = async (dialog, rows, typed) => {
    await page.locator(`[data-dialog="${dialog}"] input`).first().fill(typed)
    await page.waitForTimeout(250)
    return page.evaluate(([d, s]) => [...document.querySelectorAll(`[data-dialog="${d}"] ${s}`)].filter((e) => e.checkVisibility()).map((e) => e.textContent.toLowerCase()), [dialog, rows])
  }
  report.marks = {}
  for (const [dialog, open, rows, typed] of [['guide', 'guide.toggle', 'dl > div', 'ẩn'], ['palette', null, '[data-hook="command-item"]', 'ẩn bảng']]) {
    await page.evaluate((c) => (c ? window.__studio.commands.run(c) : window.__studio.palette.open()), open)
    await page.locator(`[data-dialog="${dialog}"] input`).first().waitFor({ timeout: 10000 })
    const has = await having(dialog, rows, typed), all = await having(dialog, rows, plain(typed))
    report.marks[dialog] = [has.length, all.length]
    assert(has.length > 0 && has.every((r) => typed.split(' ').every((w) => r.includes(w))) && all.length >= has.length, `${dialog}: "${typed}" finds ` + JSON.stringify(has.slice(0, 5)))
    await page.keyboard.press('Escape')
    await page.waitForTimeout(150)
    if (await page.locator(`[data-dialog="${dialog}"]`).isVisible()) await page.keyboard.press('Escape') // the first Esc empties the box
    await page.locator(`[data-dialog="${dialog}"]`).waitFor({ state: 'hidden', timeout: 5000 })
  }
  // What the guide has no key for: it says so, and Enter in its box, or its button, takes the words to Ctrl+K.
  report.further = []
  for (const by of ['Enter', 'button']) {
    await page.evaluate(() => window.__studio.commands.run('guide.toggle'))
    const box = page.locator('[data-dialog="guide"] input[type=search]'), on = page.locator('[data-dialog="guide"] [data-act="further"]')
    await box.waitFor({ timeout: 10000 })
    assert.equal(await on.isVisible(), false, 'the guide offers Ctrl+K with every key on show')
    await box.fill('đóng dự án')
    await on.waitFor({ timeout: 5000 })
    if (by === 'Enter') await box.press('Enter')
    else await on.click()
    const typed = page.locator('[data-dialog="palette"] input').first()
    await typed.waitFor({ timeout: 5000 })
    await page.waitForTimeout(250)
    report.further.push([await typed.inputValue(), await typed.evaluate((e) => e === document.activeElement), await page.locator('[data-dialog="guide"]').isVisible(), await page.evaluate(() => [...document.querySelectorAll('[data-dialog="palette"] [data-hook="command-item"]')].find((e) => e.checkVisibility())?.dataset.id)])
    await page.keyboard.press('Escape')
    await page.locator('[data-dialog="palette"]').waitFor({ state: 'hidden', timeout: 5000 })
  }
  assert.deepEqual(report.further, Array(2).fill(['đóng dự án', true, false, 'project.edit']), 'from the guide to Ctrl+K: [the words, the focus, the guide still open, the first row]')
  // harbour's two files have names without marks: the keeper's gets one with them, as the user gives it in Tài nguyên.
  await page.evaluate(() => window.__studio.commands.run('project.edit'))
  await page.locator(PROJECT + ' [data-asset="harbour-keeper-glb"]').click()
  await page.locator(PROJECT + ' [data-name]').fill('Người gác cảng')
  await page.locator(PROJECT + ' [data-asset="harbour-keeper-glb"] [data-label]', { hasText: 'Người gác cảng' }).waitFor({ timeout: 5000 })
  // Saved, so that Esc closes Tài nguyên without a question.
  await page.locator(PROJECT + ' [data-save]').click()
  await page.waitForFunction((p) => /^Đã lưu/.test(document.querySelector(p + ' [data-status]').textContent), PROJECT, { timeout: 20000 })
  await page.keyboard.press('Escape')
  await page.locator(PROJECT).waitFor({ state: 'hidden', timeout: 5000 })
  for (const box of BOXES) {
    // Enter in the tree's box puts what it found on stage: the next list is the keeper's again.
    if (box[0] !== 'project') await page.evaluate(() => window.__studio.choose('keeper'))
    await searchBox(page, report, box)
  }
  // Nothing matches: the clip list says which words, also when they were typed for the item before, and gives a way out by
  // the button (the focus goes back to the box) and by Esc.
  await page.keyboard.press('Escape')
  await page.evaluate(() => window.__studio.ui.show('ws:animation'))
  const clips = page.getByPlaceholder('Tìm clip…')
  const blank = () => page.evaluate(() => {
    const n = document.querySelector('[data-hook="clip-none"]')
    return { says: n?.checkVisibility() ? n.querySelector('p').textContent : null, rows: [...document.querySelectorAll('[data-ui="browser"] [data-clip]')].length, focus: document.activeElement?.getAttribute('aria-label') ?? null }
  })
  await clips.fill('dây')
  await page.waitForTimeout(200)
  report.blank = { some: (await blank()).says }
  // Another item with clips: a file of the user's, with two.
  await page.setInputFiles('#studio input[type=file][data-local]', { name: 'two.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from(clipGlb()) })
  await page.waitForFunction(() => window.__studio.state().item.startsWith('local:') && window.__studio.tl.list().length === 2, null, { timeout: 60000 })
  await page.waitForTimeout(400)
  report.blank.item = await blank()
  await page.locator('[data-hook="clip-none"] button').click()
  await page.waitForTimeout(200)
  report.blank.cleared = await blank()
  await clips.fill('không có')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
  report.blank.esc = { ...(await blank()), text: await clips.inputValue() }
  assert.deepEqual(report.blank, {
    some: null,
    item: { says: 'Không có clip nào khớp “dây”.', rows: 0, focus: report.blank.item.focus },
    cleared: { says: null, rows: 2, focus: 'Tìm clip' },
    esc: { says: null, rows: 2, focus: null, text: '' },
  }, 'a clip search that finds nothing: ' + JSON.stringify(report.blank))
  await page.evaluate(() => window.__studio.choose('keeper'))
  await page.waitForFunction(() => window.__studio.tl.list().length > 30, null, { timeout: 60000 })
  await page.waitForTimeout(500)

  // The clip list keeps the clip on the bar in view: one found and chosen, once the box is cleared; one that came from
  // Ctrl+K or a link; one chosen while the list was away. R and the user's own scrolling leave the list where it is.
  const names = await page.evaluate(() => [...document.querySelectorAll('[data-ui="browser"] [data-clip]')].map((e) => e.dataset.clip))
  const inView = rowInView(page)
  const play = (name) => page.evaluate((n) => window.__studio.commands.run('clip.play', n), name)
  const [first, far, farther] = [names[0], names[30], names.at(-1)]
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
  await page.goto(demoURL(base + 'studio?item=keeper&ws=animation&clip=' + far))
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 90000 })
  await page.evaluate(() => window.__studio.ready)
  await page.waitForFunction((n) => window.__studio.tl.clip === n, far, { timeout: 20000 })
  report.view.link = await inView()
  assert.deepEqual(report.view, { start: true, command: true, cleared: true, away: true, scrolledAway: false, link: true }, 'the clip on the bar in the clip list: ' + JSON.stringify(report.view))

  // Words left in a box do not hide what is chosen from Ctrl+K: they go, and its row shows, marked and in view. Words that
  // find it stay.
  report.left = {}
  for (const words of [['ws:character', 'cần cẩu', 'sào móc', 'sào'], ['ws:animation', 'đi bộ', 'chạy chậm', 'chạy'], ['ws:sfx', 'sóng', 'dây rơi', 'dây']]) {
    if (words[0] === 'ws:animation') await page.evaluate(() => window.__studio.choose('keeper'))
    await wordsLeft(page, report, BOXES.find((x) => x[0] === words[0]), words)
  }
  await page.close()
  console.log('search ok:', JSON.stringify(Object.fromEntries(Object.entries(report).filter(([, r]) => r.all).map(([w, r]) => [w, `${Object.values(r.found)[0]}/${r.all}`]))))
  return report
}
