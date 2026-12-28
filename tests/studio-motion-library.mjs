// The page of the workspace Thư viện động tác (docs/planning/motion-library.md, ML8): the cards of the library and of the project's motion files,
// one of them tried on who stands on the stage, kept or given back. On harbour, a build served by vite preview, a temporary AAA_HOME,
// headless Chrome with --mute-audio.
//   node tests/studio-motion-library.mjs <buildDir> [page|try|keys|list|set|found|written]
//   page    a card for every entry and as many as the groups say; three pictures, each of at most 1.5 MB, asked for when the page opens and not
//           before; at 1366 x 768 at least 12 cards whole, and a scroll of 120 frames has a median frame of at most 17.5 ms. Each tag finds its
//           motions by its words in both languages, and each base motion is found by its name in both; words that a group does not hold lead
//           to all of them, words that nothing holds to a request for an agent, with the words in it; a reload keeps the group
//   try     from Character to a kept pose in three presses, in a project where nobody stands: the grey figure does it. Nothing is
//           written before Keep; Esc gives one back and brings the cards; in Animation it goes on. For the keeper, who takes no motion, the grey
//           figure stands in, and Back returns to him and his clip
//   keys    the same without the pointer: the keyboard goes from the card to Keep and back to the card
//   list    what the tab says of a motion, which way it goes, where it ends, a file's maker and licence among it; Use as, up, down and
//           Take out in the character's list, each one step back with undo; a motion that is tried is saved as a file; a file that comes in
//           gets its card
//   set     the sword set: its card leads its shelf, before its ten moves; tried, its chain plays and nothing is written; Keep the set puts
//           it with all its moves in the character's list and marks their cards, one Undo takes all of them out. No move goes up, down or out
//           by itself. Previous and Next go through the set and the moves
//   found   Ctrl+K finds a motion by what it does and opens it on the page; one the character has is there once, as its clip
//   written one that another program wrote as text for the project has one card, however many characters have it, which says so; the
//           tab names who wrote it; one that is written, or called another way, while the page is open shows without a reload; one that
//           nobody can read says so when it is pressed
import './lib/harbour.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildDir, launch } from './lib/studio-page.mjs'
import { temporary } from './lib/tmp.mjs'
import { vrma } from './lib/vrma.mjs'

const PARTS = ['page', 'try', 'keys', 'list', 'set', 'found', 'written']
const outDir = buildDir(`node tests/studio-motion-library.mjs <buildDir> [${PARTS.join('|')}]`, true)
const part = process.argv[3], does = (name) => !part || part === name
if (part && !PARTS.includes(part)) throw Error('unknown part ' + part)
process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
const say = (...a) => console.log('[studio-motion-library]', ...a), same = assert.deepEqual

const { build } = await import('esbuild')
const { TAGS: WORDS, GROUPS, SWORD_SET } = await (async () => {
  const out = await build({ stdin: { contents: "export { TAGS } from './packages/animation/tags'; export { GROUPS } from './packages/animation/shelf/groups'; export { SWORD_SET } from './packages/animation/shelf/sword-set'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error' })
  return import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'))
})()
const shelf = (name) => Object.keys(JSON.parse(readFileSync(`packages/animation/shelf/${name}.json`, 'utf8')))
/** The base motions by their names in both languages, as the grey figure lists them. */
const NAMES = JSON.parse(readFileSync('apps/api/library.json', 'utf8')).items.find((x) => x.id === 'figure').clips
const TAGS = JSON.parse(readFileSync('packages/animation/shelf/tags.json', 'utf8')), BASES = shelf('base'), POSES = shelf('poses'), MOVES = shelf('sword')
/** The set is a card of its shelf, beside its moves. */
const SET = SWORD_SET.id, SWORD = [SET, ...MOVES], ALL = BASES.length + POSES.length + SWORD.length

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14477, strictPort: false }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const post = async (to, body, type = 'application/json') => {
  const ask = () => fetch(base + to, { method: 'POST', headers: { 'X-Studio': '1', 'Content-Type': type }, body })
  let r = await ask()
  // The API is a program of its own, which may still be starting.
  for (let n = 0; r.status === 503 && n < 60; n++) await new Promise((done) => setTimeout(done, 1000)), (r = await ask())
  assert.ok(r.ok, `${to}: ${r.status}`)
  return r.json()
}
const made = async (name) => (await post('__studio/projects', JSON.stringify({ name }))).id
const shelve = async (project, name, rights = {}) => (await post(`studio-api/v1/projects/${project}/avatars/motions?${new URLSearchParams({ name, ...rights })}`, new Uint8Array(vrma()), 'application/octet-stream')).id
const browser = await launch(), errors = []
const ready = async (p) => {
  await p.waitForFunction(() => window.__studio?.ready && document.querySelector('canvas[data-ready]'), null, { timeout: 60000 })
  await p.evaluate(() => window.__studio.ready)
}
const open = async (project, query = '&ws=motions&item=figure', o = {}) => {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 }, acceptDownloads: true, ...o })
  p.on('pageerror', (e) => errors.push(e.message))
  p.asked = []
  p.on('response', (r) => p.asked.push(r))
  await p.goto(`${base}editor.html?project=${project}${query}`)
  await ready(p)
  if (query.includes('ws=motions')) await p.waitForSelector(CARD)
  return p
}
const PAGE = '#studio [data-main="motions"]', CARD = PAGE + ' [data-hook="card"]', TAB = '#studio [data-hook="motion-facts"]', OWN = '#studio [data-hook="motions-own"]'
const run = (p, id, args) => p.evaluate(([id, args]) => window.__studio.commands.run(id, args), [id, args])
const frames = (p, n = 3) => p.evaluate(async (n) => { while (n--) await new Promise(requestAnimationFrame) }, n)
const plays = (p, clip) => p.waitForFunction((c) => window.__studio.now().name === c && window.__studio.tl.clip === c, clip, { timeout: 40000 })
const listed = (p) => p.evaluate(() => window.__studio.tl.list().map((c) => c.name))
const has = (p, id, yes = true) => p.waitForFunction(([id, yes]) => window.__studio.tl.list().some((c) => c.name === id) === yes, [id, yes], { timeout: 20000 })
const unsaved = (p) => p.evaluate(() => !document.querySelector('#studio [data-hook="unsaved"]').hidden)
const state = (p) => p.evaluate(() => { const s = window.__studio.snapshot(); return [s.ws, s.item] })
/** The cards show, or the stage. */
const cards = (p, yes = true) => p.waitForFunction(([sel, yes]) => (document.querySelector(sel)?.checkVisibility() ?? false) === yes, [PAGE + ' [data-hook="thumb-grid"]', yes], { timeout: 10000 })
const count = (p) => p.locator(PAGE + ' [data-hook="count"]').evaluate((e) => +e.textContent.match(/\d+/)[0])
const card = (p, id) => p.locator(`${CARD}[data-motion="${id}"]`)
const seek = async (p, words) => (await p.fill(PAGE + ' [data-hook="motions-search"]', words), await frames(p))
const at = (p) => p.evaluate(() => { const e = document.activeElement; return e.dataset.cmd ?? e.dataset.hook ?? e.tagName })
/** The keyboard is on the cards again: the page gives it to them in the frame after they show. */
const onCards = (p) => p.waitForFunction(() => document.activeElement.dataset.hook === 'thumb-grid', null, { timeout: 10000 })
const fact = (p, name) => p.locator(`${TAB} [data-fact="${name}"]`).textContent()

try {
  if (does('page')) {
    const id = await made('Các thẻ'), p = await open(id, '')
    const pictures = () => p.asked.filter((r) => /\/(base|poses|sword)-[^/]+\.webp$/.test(new URL(r.url()).pathname))
    await p.waitForTimeout(500)
    same([pictures().length, p.asked.some((r) => /\/assets\/page-/.test(r.url()))], [0, false], 'the page is asked for before it opens')
    await p.click('#studio [data-ui="rail"] [data-ui="ws:motions"]')
    await p.waitForSelector(CARD)

    // As many as the shelves have, in each group.
    const groups = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#studio [data-cmd="motions.group"][data-group]')].map((b) => [b.dataset.group, +b.querySelector('small').textContent])))
    same(groups, { all: ALL, project: 0, poses: POSES.length, sword: SWORD.length, base: BASES.length, ...Object.fromEntries(Object.entries(GROUPS).flatMap(([shelf, list]) => list.map((g) => [`${shelf}:${g.id}`, g.has.length]))) })
    same(await count(p), ALL)
    const seen = await p.evaluate(async (sel) => {
      const grid = document.querySelector('#studio [data-main="motions"] [data-hook="thumb-grid"]'), seen = new Map()
      for (let y = 0; y <= grid.scrollHeight; y += 200) {
        grid.scrollTop = y
        await new Promise(requestAnimationFrame)
        await new Promise(requestAnimationFrame)
        for (const c of document.querySelectorAll(sel)) seen.set(c.dataset.motion, [!!c.querySelector('.has-atlas'), c.querySelector('[data-hook="card-name"]').textContent])
      }
      grid.scrollTop = 0
      return [...seen]
    }, CARD)
    same([seen.map(([id]) => id).sort(), seen.filter(([, [picture, name]]) => !picture || !name)], [[...BASES, ...POSES, ...SWORD].sort(), []], 'a card without its picture or its name')
    await p.waitForLoadState('networkidle')
    // The grid draws the cards of a new place in the next frame.
    await frames(p)
    const sizes = await Promise.all(pictures().map(async (r) => (await r.body()).length))
    assert.ok(sizes.length === 3 && sizes.every((n) => n > 20_000 && n <= 1.5e6), 'the pictures: ' + sizes)
    const whole = await p.evaluate((sel) => {
      const g = document.querySelector('#studio [data-main="motions"] [data-hook="thumb-grid"]').getBoundingClientRect()
      return [...document.querySelectorAll(sel)].filter((c) => { const r = c.getBoundingClientRect(); return r.top >= g.top - 0.5 && r.bottom <= g.bottom + 0.5 }).length
    }, CARD)
    assert.ok(whole >= 12, 'whole cards in view at 1366 x 768: ' + whole)
    const scroll = await p.evaluate(() => new Promise((done) => {
      const g = document.querySelector('#studio [data-main="motions"] [data-hook="thumb-grid"]'), gaps = []
      let last = performance.now()
      const step = (now) => {
        gaps.push(now - last); last = now; g.scrollTop += 24
        if (gaps.length < 120) return requestAnimationFrame(step)
        g.scrollTop = 0
        done(+gaps.sort((a, b) => a - b)[60].toFixed(1))
      }
      requestAnimationFrame(step)
    }))
    assert.ok(scroll <= 17.5, 'scrolling: ' + scroll)

    // By what they do, in both languages.
    const shown = async (words) => {
      await seek(p, words)
      return p.evaluate(async (sel) => {
        const grid = document.querySelector('#studio [data-main="motions"] [data-hook="thumb-grid"]'), ids = new Set()
        for (let y = 0; y <= grid.scrollHeight; y += 400) {
          grid.scrollTop = y
          await new Promise(requestAnimationFrame)
          await new Promise(requestAnimationFrame)
          for (const c of document.querySelectorAll(sel)) ids.add(c.dataset.motion)
        }
        return [...ids]
      }, CARD)
    }
    for (const [tag, { en, vi }] of Object.entries(WORDS)) for (const words of [en, vi]) {
      const found = await shown(words)
      same(Object.keys(TAGS).filter((x) => TAGS[x].includes(tag) && !found.includes(x)), [], `"${words}" does not find all that ${tag}`)
    }
    same(NAMES.map((c) => c.name).sort(), [...BASES].sort(), 'apps/api/library.json is older than the shelf: tools/studio/contents.mjs')
    for (const { name: id, label, labelVi } of NAMES) for (const words of [label, labelVi]) assert.ok((await shown(words)).includes(id), `"${words}" does not find ${id}`)
    // Nothing of the group: the way to all of them.
    const people = GROUPS.base.find((g) => g.id === 'people').has, others = Object.entries(WORDS).find(([tag]) => !people.some((x) => TAGS[x].includes(tag)) && POSES.some((x) => TAGS[x].includes(tag)))
    await p.click('#studio [data-group="base:people"]')
    await seek(p, others[1].vi)
    const offered = () => p.locator(PAGE + ' [data-hook="motions-none"] button:visible').evaluateAll((l) => l.map((b) => [b.dataset.cmd, b.textContent]))
    same([await count(p), (await offered()).map(([cmd]) => cmd)], [0, ['motions.group']], 'nothing of "' + others[1].vi + '" in the group')
    await p.click(PAGE + ' [data-hook="motions-none"] [data-cmd="motions.group"]')
    assert.ok((await count(p)) > 0)
    same(await p.locator('#studio [data-group="all"]').getAttribute('aria-pressed'), 'true')
    await seek(p, 'không có gì như vậy')
    same([await count(p), await offered()], [0, [['agent.ask', 'Nhờ agent viết']]], 'nothing anywhere')
    await p.click(PAGE + ' [data-hook="motions-none"] [data-cmd="agent.ask"]')
    same(await p.locator('[data-dialog="ask"] [data-field="ask-words"]').inputValue(), 'Viết động tác “không có gì như vậy” cho người mẫu xám, xem và soát lỗi.')
    await p.keyboard.press('Escape')
    await p.locator('[data-dialog="ask"]').waitFor({ state: 'detached' })
    await seek(p, '')
    await p.click('#studio [data-group="poses:low"]')
    await p.reload()
    await ready(p)
    if ((await state(p))[0] !== 'motions') await run(p, 'ws.show', 'motions')
    await p.waitForSelector(CARD)
    same([await count(p), await p.locator('#studio [data-group="poses:low"]').getAttribute('aria-pressed')], [GROUPS.poses.find((g) => g.id === 'low').has.length, 'true'], 'the group after a reload')
    await p.close()
    say(`page: ${ALL} cards, ${whole} whole at 1366 x 768, pictures of ${sizes.map((n) => Math.round(n / 1000)).join(', ')} kB, ${scroll} ms a frame while it scrolls, ${Object.keys(WORDS).length} tags and ${NAMES.length} names in two languages`)
  }

  const pose = 'chair-1', other = 'seiza-1', third = 'akimbo-1'
  if (does('try')) {
    const p = await open(await made('Ba lần bấm'), '')
    // One, two, three.
    await p.click('#studio [data-ui="rail"] [data-ui="ws:motions"]')
    await card(p, pose).click()
    await plays(p, pose)
    await cards(p, false)
    same([await state(p), await listed(p).then((l) => l.includes(pose)), await unsaved(p)], [['motions', 'figure'], false, false], 'only tried')
    await p.click('[data-cmd="clip.keep"]')
    await has(p, pose)
    same([await state(p), await p.evaluate(() => window.__studio.tl.clip)], [['motions', 'figure'], pose], 'it stays there after Keep')
    await p.waitForFunction(() => !document.querySelector('#studio [data-hook="unsaved"]').hidden)
    await p.click('#studio [data-ui="viewport"] [data-cmd="motions.grid"]')
    await cards(p)
    same(await p.evaluate((sel) => [...document.querySelectorAll(sel)].filter((c) => !c.querySelector('[data-hook="card-given"]').hidden).map((c) => c.dataset.motion), CARD), [pose], 'the mark on what the character has')
    same([await card(p, pose).textContent().then((x) => x.includes('Đã có trong danh sách')), await card(p, pose).locator('[data-hook="card-given-says"]').isVisible(), await card(p, other).locator('[data-hook="card-given-says"]').isVisible()], [true, true, false], 'the same in words')

    // Esc gives one back.
    await card(p, other).click()
    await plays(p, other)
    await p.evaluate(() => document.activeElement?.blur())
    await p.keyboard.press('Escape')
    await cards(p)
    await plays(p, pose)
    same([(await listed(p)).includes(other), await p.evaluate(() => document.querySelector('[data-ui="trying"]').hidden)], [false, true])
    await p.keyboard.press('Escape')
    await frames(p)
    await cards(p)
    // It goes on in Animation, and goes when another workspace opens.
    await card(p, other).click()
    await plays(p, other)
    await run(p, 'ws.show', 'animation')
    await frames(p, 6)
    same(await p.evaluate(() => [window.__studio.tl.clip, document.querySelector('[data-ui="trying"]').dataset.motion]), [other, other], 'tried on in Animation')
    await run(p, 'ws.show', 'character')
    await plays(p, pose)
    await p.close()

    const k = await open('harbour', '&ws=motions&item=keeper')
    await k.waitForFunction(() => window.__studio.snapshot().item === 'keeper' && window.__studio.tl.clip)
    // Another clip than the one he opens in: that is what comes back.
    const [, his] = await listed(k)
    await k.evaluate((c) => window.__studio.tl.pick(c), his)
    await plays(k, his)
    same(await k.locator(OWN).isVisible(), false, 'the keeper takes no motions')
    await card(k, pose).click()
    await plays(k, pose)
    same([await state(k), await k.locator('[data-ui="toasts"]').textContent().then((x) => /người mẫu xám làm thay/.test(x))], [['motions', 'figure'], true])
    await k.click('[data-cmd="clip.back"]')
    await k.waitForFunction((c) => window.__studio.snapshot().item === 'keeper' && window.__studio.tl.clip === c, his, { timeout: 40000 })
    await cards(k)
    const still = async (what) => {
      await k.waitForTimeout(1200)
      await k.waitForFunction((c) => window.__studio.snapshot().item === 'keeper' && window.__studio.tl.clip === c, his, { timeout: 40000 })
      await cards(k)
      same(await k.evaluate(() => document.querySelector('[data-ui="trying"]').hidden), true, what)
    }
    // Called off while the figure is on its way; two cards at once: the later one counts, and he is still the one before.
    await k.evaluate(([sel, id]) => { document.querySelector(`${sel}[data-motion="${id}"]`).click(); window.__studio.commands.run('motions.grid') }, [CARD, pose])
    await still('called off')
    await k.evaluate(([sel, a, b]) => { for (const id of [a, b]) document.querySelector(`${sel}[data-motion="${id}"]`).click() }, [CARD, pose, 'akimbo-1'])
    await plays(k, 'akimbo-1')
    await k.click('[data-cmd="clip.back"]')
    await still('the later of two')
    // A file: one that cannot be read brings him and the cards back, another one is tried on the grey figure.
    same(await k.locator(PAGE + ' [data-cmd="clip.open"]').isEnabled(), true)
    const FILES = '[data-hook="motion-files"]'
    await k.setInputFiles(FILES, { name: 'Hỏng.vrma', mimeType: '', buffer: Buffer.from('not a motion') })
    await k.locator('[data-ui="toasts"]', { hasText: 'Hỏng.vrma' }).waitFor({ timeout: 20000 })
    await still('a file that cannot be read')
    await k.setInputFiles(FILES, { name: 'Vẫy.vrma', mimeType: '', buffer: Buffer.from(vrma()) })
    await k.waitForFunction(() => window.__studio.snapshot().item === 'figure' && !document.querySelector('[data-cmd="clip.keep"]').disabled, null, { timeout: 40000 })
    await k.click('[data-cmd="clip.back"]')
    await still('a file given back')
    await k.close()
    say('try: three presses from Character to a kept pose; Esc gives one back; the grey figure stands in for the keeper')
  }

  if (does('keys')) {
    const p = await open(await made('Bàn phím'), '')
    await p.keyboard.press('Alt+8')
    await p.waitForSelector(CARD)
    for (let n = 0; n < 8 && !(await p.evaluate((s) => !!document.activeElement.closest(s), PAGE)); n++) await p.keyboard.press('F6')
    same(await at(p), 'motions-search', 'F6 comes to the search of the page')
    await p.keyboard.press('ArrowDown')
    same(await at(p), 'thumb-grid')
    await p.keyboard.press('ArrowRight')
    await p.keyboard.press('Enter')
    await p.waitForFunction(() => document.activeElement.dataset.cmd === 'clip.keep', null, { timeout: 40000 })
    const id = await p.evaluate(() => window.__studio.tl.clip)
    assert.ok(POSES.includes(id), id)
    await p.keyboard.press('Enter')
    await has(p, id)
    await p.keyboard.press('Escape')
    await cards(p)
    await onCards(p)
    await p.keyboard.press('ArrowRight')
    await p.keyboard.press('Enter')
    await p.waitForFunction(() => document.activeElement.dataset.cmd === 'clip.keep', null, { timeout: 40000 })
    const next = await p.evaluate(() => window.__studio.tl.clip)
    await p.keyboard.press('Escape')
    await cards(p)
    await onCards(p)
    same([next !== id, (await listed(p)).includes(next)], [true, false])
    await p.close()
    say('keys: Alt+8, F6, the arrows and Enter to a kept pose, Esc back to its card')
  }

  if (does('list')) {
    const id = await made('Danh sách'), RIGHTS = { author: 'Người thử', source: 'https://example.org/motions', licence: 'CC-BY-4.0' }
    const file = await shelve(id, 'Vẫy thử', { scope: 'redistributable', ...RIGHTS })
    const p = await open(id)
    await p.waitForFunction(() => window.__studio.snapshot().item === 'figure' && window.__studio.tl.clip, null, { timeout: 40000 })
    // What is said of one of the library and of a file.
    await card(p, pose).click()
    await plays(p, pose)
    same([await fact(p, 'length'), await fact(p, 'author'), await fact(p, 'licence')], ['Giữ yên, có nhịp thở', 'AAA Studio', 'CC0-1.0'])
    // The tab is drawn again a moment after the motion plays.
    await p.locator(TAB + ' [data-cmd="clip.saveFile"]:enabled').waitFor({ timeout: 10000 })
    same(await p.locator(TAB + ' [data-cmd="clip.useAs"]').isDisabled(), true, 'tried: saved as a file, not yet a way to stand')
    const [saved] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click(TAB + ' [data-cmd="clip.saveFile"]')])
    assert.match(saved.suggestedFilename(), /\.vrma$/)
    await p.click('[data-cmd="clip.keep"]')
    await has(p, pose)
    for (const id of [other, third]) {
      await run(p, 'motions.try', id)
      await plays(p, id)
      await p.click('[data-cmd="clip.keep"]')
      await has(p, id)
    }
    await run(p, 'motions.grid')
    await cards(p)
    // Which way one goes and where it ends, for those that have a card.
    const cells = JSON.parse(readFileSync('apps/studio/motions/cards/cards.json', 'utf8')).base.cells
    for (const [id, name, says] of [['back-1', 'speed', /^\d\.\d\d\sm\/s, đi lùi$/], ['side-left-1', 'speed', /^\d\.\d\d\sm\/s, sang trái$/], ['hop-1', 'ends', /^cách chỗ bắt đầu \d\.\d\d\sm về phía trước$/], ['sidestep-1', 'ends', / về bên trái$/], ['turn-left-1', 'ends', /^đã quay 90° sang trái$/]]) {
      if (!cells[id]) continue
      await run(p, 'motions.try', id)
      await plays(p, id)
      assert.match(await fact(p, name), says, id)
      await p.click('[data-cmd="clip.back"]')
      await cards(p)
    }
    await p.click('#studio [data-group="project"]')
    same([await count(p), await card(p, file).locator('.has-atlas').count()], [1, 0], 'the file has its card, without a picture')
    await card(p, file).click()
    await plays(p, file)
    same([await fact(p, 'author'), await fact(p, 'licence'), await p.locator(TAB + ' [data-fact="source"] a').getAttribute('href')], [RIGHTS.author, RIGHTS.licence, RIGHTS.source])
    await p.click('[data-cmd="clip.back"]')
    await cards(p)

    // The character's own list.
    const own = () => p.locator(OWN + ' li').evaluateAll((l) => l.map((x) => x.dataset.own))
    await p.waitForFunction(([s, n]) => document.querySelectorAll(s).length === n, [OWN + ' li', 3])
    same(await own(), [pose, other, third])
    const button = (id, cmd) => p.locator(`${OWN} [data-own="${id}"] [data-cmd="${cmd}"]`)
    same([await button(pose, 'clip.up').isDisabled(), await button(third, 'clip.down').isDisabled()], [true, true])
    const order = (ids) => p.waitForFunction(([s, ids]) => [...document.querySelectorAll(s)].map((x) => x.dataset.own).join() === ids, [OWN + ' li', ids.join()], { timeout: 10000 }),
      focus = () => p.evaluate(() => [document.activeElement.closest('li')?.dataset.own, document.activeElement.dataset.cmd])
    await button(third, 'clip.up').focus()
    await p.keyboard.press('Enter')
    await order([pose, third, other])
    same(await focus(), [third, 'clip.up'], 'the keyboard stays with the row it moved')
    await run(p, 'history.undo')
    await order([pose, other, third])
    await button(other, 'clip.takeOut').focus()
    await p.keyboard.press('Enter')
    await order([pose, third])
    same((await focus())[0], third, 'and goes to the one that took the place of a row that is gone')
    await run(p, 'history.undo')
    await order([pose, other, third])
    // On the stage by its name in the list; then the way to stand.
    await button(pose, 'motions.try').click()
    await plays(p, pose)
    await cards(p, false)
    const useAs = p.locator(TAB + ' [data-cmd="clip.useAs"]')
    await useAs.click()
    await p.waitForFunction((s) => document.querySelector(s).getAttribute('aria-pressed') === 'true', TAB + ' [data-cmd="clip.useAs"]')
    await run(p, 'history.undo')
    await p.waitForFunction((s) => document.querySelector(s).getAttribute('aria-pressed') === 'false', TAB + ' [data-cmd="clip.useAs"]')
    await button(pose, 'clip.takeOut').click()
    await has(p, pose, false)
    await order([other, third])
    await run(p, 'history.undo')
    await has(p, pose)
    // Tried once more and taken out meanwhile: it can be kept again.
    await button(third, 'motions.try').click()
    await plays(p, third)
    const bar = () => p.evaluate(() => ['clip.keep', 'trying-kept'].map((x) => !(document.querySelector(`[data-ui="trying"] [data-cmd="${x}"]`) ?? document.querySelector(`[data-hook="${x}"]`)).hidden))
    same(await bar(), [false, true])
    await button(third, 'clip.takeOut').click()
    await order([pose, other])
    same(await bar(), [true, false], 'Keep is there again')
    await p.click('[data-cmd="clip.back"]')
    await cards(p)
    // One that comes on the shelf meanwhile has its card when the page opens again.
    const late = await shelve(id, 'Vẫy sau')
    await run(p, 'ws.show', 'character')
    await run(p, 'ws.show', 'motions')
    await card(p, late).waitFor({ timeout: 10000 })
    same(await count(p), 2)
    await p.close()
    say('list: facts, a file with its maker, saved as a file; order, way to stand and Take out, each undone')
  }

  if (does('set')) {
    const id = await made('Bộ kiếm'), p = await open(id)
    await p.waitForFunction(() => window.__studio.snapshot().item === 'figure' && window.__studio.tl.clip, null, { timeout: 40000 })
    const kept = () => p.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.endsWith('motion_given_v1')).flatMap(([, v]) => Object.entries(JSON.parse(v)))))
    const own = () => p.locator(OWN + ' li').evaluateAll((l) => l.map((x) => x.dataset.own)), marked = () => p.evaluate((sel) => [...document.querySelectorAll(sel)].filter((c) => !c.querySelector('[data-hook="card-given"]').hidden).map((c) => c.dataset.motion), CARD)
    await p.click('#studio [data-group="sword"]')
    const cardsIn = await p.locator(CARD).evaluateAll((l) => l.map((c) => c.dataset.motion))
    same([cardsIn[0], [...cardsIn].sort()], [SET, [...SWORD].sort()], 'the set leads its shelf')
    same([await card(p, SET).locator('[data-hook="card-meta"]').textContent(), await card(p, SET).locator('.has-atlas').count()], [`${MOVES.length} chiêu`, 1])
    // Found by its name in both languages.
    for (const words of ['kiếm một tay', 'one-handed sword']) {
      await seek(p, words)
      assert.ok(await card(p, SET).isVisible(), words)
    }
    await seek(p, '')
    await p.evaluate(() => document.activeElement.blur())

    // Tried: its chain on the bar, and nothing written.
    await card(p, SET).click()
    await plays(p, SET)
    const keep = p.locator('[data-ui="trying"] [data-cmd="clip.keep"]')
    // The bar is written a frame after the clip changes, and the frame in which the first sword is made is a long one.
    await p.waitForFunction((id) => document.querySelector('[data-ui="trying"]').dataset.motion === id, SET, { timeout: 5000 })
    same([await keep.innerText(), await listed(p).then((l) => l.filter((x) => SWORD.includes(x))), await kept(), await unsaved(p)], ['Giữ cả bộ', [], {}, false], 'only tried')
    await p.waitForSelector(TAB + ' [data-fact="sword"]')
    same(await fact(p, 'sword'), 'Kiếm xám', 'what it holds while it plays')
    same([await fact(p, 'does'), await fact(p, 'moves').then((x) => x.split(', ').length), await fact(p, 'author'), await fact(p, 'licence')], ['Ba lần chém liền nhau', MOVES.length, 'AAA Studio', 'CC0-1.0'])
    const useAs = p.locator(TAB + ' [data-cmd="clip.useAs"]')
    same([await useAs.isDisabled(), await useAs.getAttribute('title')], [true, 'không dùng cả bộ làm dáng đứng được: hãy dùng Thế thủ kiếm'])
    // Previous and Next go through what the page shows, the set among it. One move alone is kept as any other motion.
    same(await p.locator('[data-cmd="clip.tryPrev"]').isDisabled(), true)
    await p.click('[data-cmd="clip.tryNext"]')
    await plays(p, cardsIn[1])
    await p.waitForFunction(() => document.querySelector('[data-ui="trying"] [data-cmd="clip.keep"]').innerText === 'Giữ', null, { timeout: 5000 })
    await p.click('[data-cmd="clip.tryPrev"]')
    await plays(p, SET)

    await keep.click()
    await has(p, SET)
    same([await p.evaluate(() => window.__studio.tl.clip), Object.values(await kept())], [SET, [{ item: 'figure', set: SET, order: 1000 }]], 'one row, and it plays on')
    same((await listed(p)).filter((x) => SWORD.includes(x)).slice(0, 2), [SET, SWORD_SET.stance])
    await p.waitForFunction(([s, n]) => document.querySelectorAll(s).length === n, [OWN + ' li', SWORD.length])
    same((await own())[0], SET)
    /** The buttons of a row of the character's list, but its name. */
    const tools = (x) => p.locator(`${OWN} [data-own="${x}"] button:not([data-cmd="motions.try"])`).count()
    same([await tools(SET), await tools(MOVES[1]), await p.locator(`${OWN} [data-own="${MOVES[1]}"] button`).getAttribute('title')], [3, 0, 'Nằm trong bộ Kiếm một tay'])
    same(await p.locator(TAB + ' [data-fact="moves"]').count(), 0, 'they are in the list now')
    // By its name for an agent, too: nothing goes by itself, and nothing says that it did.
    same([await run(p, 'clip.takeOut', MOVES[1]), await run(p, 'clip.up', MOVES[1]), await run(p, 'clip.useAs', SET), Object.keys(await kept()).length], [false, false, false, 1])
    await p.locator(`${OWN} [data-own="${MOVES[1]}"] button`).click()
    await plays(p, MOVES[1])
    // The move's own row has a way to stand; the cards of all eleven have their mark.
    same(await useAs.isDisabled(), false)
    await run(p, 'motions.grid')
    await cards(p)
    same((await marked()).sort(), [...SWORD].sort(), 'the marks')
    await run(p, 'history.undo')
    await has(p, SET, false)
    await p.waitForFunction((sel) => [...document.querySelectorAll(sel)].every((c) => c.querySelector('[data-hook="card-given"]').hidden), CARD, { timeout: 10000 })
    same([await kept(), (await listed(p)).filter((x) => SWORD.includes(x)), await own()], [{}, [], []], 'one Undo takes all of it out')
    await run(p, 'history.redo')
    await has(p, SET)
    await p.waitForFunction((s) => document.querySelector(s), `${OWN} [data-own="${SET}"] [data-cmd="clip.takeOut"]`)
    await p.locator(`${OWN} [data-own="${SET}"] [data-cmd="clip.takeOut"]`).click()
    await has(p, SET, false)
    same(await kept(), {}, 'and Take out as well')
    // Nothing is in the hand in a pose without a sword.
    await run(p, 'motions.grid')
    await p.click('#studio [data-group="poses"]')
    await card(p, 'akimbo-1').click()
    await plays(p, 'akimbo-1')
    await p.waitForFunction((s) => document.querySelector(s)?.textContent, TAB + ' [data-fact="does"]')
    same(await p.locator(TAB + ' [data-fact="sword"]').count(), 0)
    await p.close()
    say(`set: ${SWORD.length} cards, the chain tried, one row kept with ${MOVES.length} moves, one Undo`)
  }

  if (does('found')) {
    const p = await open(await made('Ô tìm'), '&item=figure')
    await p.waitForFunction(() => window.__studio.snapshot().item === 'figure' && window.__studio.tl.list().length, null, { timeout: 40000 })
    const find = async (words) => {
      await run(p, 'palette.open')
      await p.fill('[data-dialog="palette"] [data-hook="command-input"]', words)
    }
    const rows = () => p.locator('[data-dialog="palette"] [data-hook="command-item"]:not([hidden])').evaluateAll((l) => l.map((e) => e.textContent.replace(/\s+/g, ' ').trim()))
    const name = await p.evaluate(async () => { await window.__studio.commands.run('ws.show', 'motions'); for (let n = 0; n < 200 && !document.querySelector('[data-main="motions"] [data-motion="seiza-1"]'); n++) await new Promise(requestAnimationFrame); const e = document.querySelector('[data-main="motions"] [data-motion="seiza-1"] [data-hook="card-name"]').textContent; await window.__studio.commands.run('ws.show', 'character'); return e })
    await find(name)
    const row = p.locator('[data-dialog="palette"] [data-hook="command-item"]:not([hidden])', { hasText: name }).first()
    await row.waitFor({ timeout: 10000 })
    assert.match(await row.textContent(), /Động tác · Dáng/)
    await row.click()
    await plays(p, other)
    await cards(p, false)
    same(await state(p), ['motions', 'figure'])
    await p.click('[data-cmd="clip.keep"]')
    await has(p, other)
    // What it has is a clip of its own list, once. By what it does, in the other language, it is found as well.
    await run(p, 'ws.show', 'animation')
    await find(name)
    await p.waitForTimeout(600)
    const twice = (await rows()).filter((x) => x.includes(name) && /(Clip|Động tác) · /.test(x))
    assert.ok(twice.length === 1 && /Clip · /.test(twice[0]), 'found once: ' + JSON.stringify(twice))
    await p.keyboard.press('Escape')
    await find(WORDS[TAGS[pose][0]].en)
    await p.waitForFunction(() => [...document.querySelectorAll('[data-dialog="palette"] [data-hook="command-item"]:not([hidden])')].some((e) => /Động tác · Dáng/.test(e.textContent)), null, { timeout: 10000 })
    await p.keyboard.press('Escape')
    await p.close()
    say('found: by name and by what it does, on the page; what the character has once')
  }

  if (does('written')) {
    const { localEditor } = await import('../apps/api/editor.ts')
    const id = await made('Viết bằng chữ'), { stand } = JSON.parse(readFileSync('apps/api/motion-library.json', 'utf8')), ONE = 'own-0a1b2c3d', TWO = 'own-1a2b3c4d', ODD = 'own-0dd0dd00'
    const write = async (rows) => {
      const { state, revision } = await localEditor(undefined, id), was = JSON.parse(state.extensions['motion.given']?.data || '{}')
      await localEditor({ action: 'save', base: revision, state: { ...state, extensions: { ...state.extensions, 'motion.given': { version: 1, data: JSON.stringify({ ...was, ...rows }) } } } }, id)
    }
    const bows = (deep) => ({ pose: { ...stand, chest: [deep, 3, 0] } })
    const row = (item, own, name, text) => ({ [`${item} ${own}`]: { item, text, name, from: { author: 'Claude Code', source: '', licence: '' }, order: 1000 } })
    await write({ ...row('model:0123456789abcdef', ONE, 'Cúi ở người khác', bows(20)), ...row('figure', ONE, 'Cúi chào', bows(30)), ...row('model:0123456789abcdef', TWO, 'Cúi thấp', bows(40)) })
    const p = await open(id)
    await p.waitForFunction(() => window.__studio.snapshot().item === 'figure' && window.__studio.tl.clip, null, { timeout: 40000 })
    same(await count(p), ALL + 2)
    await p.click('#studio [data-group="project"]')
    const says = () => p.evaluate((sel) => [...document.querySelectorAll(sel)].map((c) => [c.dataset.motion, ...['card-name', 'card-meta'].map((x) => c.querySelector(`[data-hook="${x}"]`).textContent), !c.querySelector('[data-hook="card-given"]').hidden]), CARD)
    same(await says(), [[ONE, 'Cúi chào', 'Viết cho dự án này', true], [TWO, 'Cúi thấp', 'Viết cho dự án này', false]], 'each once, as the grey figure has it')
    await card(p, TWO).click()
    await plays(p, TWO)
    same([await fact(p, 'length'), await fact(p, 'author'), await p.locator(`${TAB} [data-fact="licence"]`).count(), await p.locator(OWN + ' li').evaluateAll((l) => l.map((x) => x.dataset.own))], ['Giữ yên, có nhịp thở', 'Claude Code', 0, [ONE]])
    await p.click('[data-cmd="clip.keep"]')
    await has(p, TWO)
    await run(p, 'motions.grid')
    await cards(p)
    // Another program goes on writing.
    await run(p, 'project.save')
    await p.waitForFunction(() => document.querySelector('#studio [data-hook="unsaved"]').hidden, null, { timeout: 20000 })
    await write({ ...row('figure', ONE, 'Cúi sâu', bows(35)), ...row('model:0123456789abcdef', ODD, 'Hỏng', { pose: 3 }) })
    await card(p, ODD).waitFor({ timeout: 30000 })
    await frames(p)
    same((await says()).map(([own, name]) => [own, name]).sort(), [[ONE, 'Cúi sâu'], [ODD, 'Hỏng'], [TWO, 'Cúi thấp']].sort(), 'a new one, and a new name')
    await card(p, ODD).click()
    await p.locator('[data-ui="toasts"]', { hasText: 'Không đọc được động tác này.' }).waitFor({ timeout: 20000 })
    same([await fact(p, 'wrong'), await p.locator(`${TAB} [data-fact="length"]`).count()], ['Không đọc được động tác này.', 0], 'of one that nobody could try')
    await seek(p, 'cui sau')
    same((await says()).map(([own]) => own), [ONE], 'found by its new name')
    await p.close()
    say('written: one card for a text that two have, who wrote it, a new one and a new name without a reload, one that nobody can read')
  }
  same(errors, [])
} finally {
  await browser.close()
  await server.close()
}
say('ok')
process.exit(0)
