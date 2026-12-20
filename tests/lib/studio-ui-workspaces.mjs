// Studio v3, round W1: the `workspaces` part of tests/studio-ui.mjs (node tests/studio-ui.mjs <buildDir> workspaces).
// The seven workspaces of the rail and their contracts (src/studio/workspaces.ts), at 1366x768:
//   rail      seven tabs in the user's order (Nhân vật, Xưởng Charakuru, Hoạt ảnh, Kỹ năng VFX, Thư viện SFX, Thư viện
//             VFX, Phòng tap), each with its icon and a label that is not cut; Alt+1..7 open them in that order
//   contract  in each workspace (__studio.ui.workspace()): the browser shows exactly the parts its contract names, the
//             inspector and dock tabs that show are its contract's, and the tree lists every row of its kinds and no
//             other (weapons only in Nhân vật, cutscenes only in Hoạt ảnh, no tree in Thư viện SFX or VFX); Hoạt ảnh
//             and Nhân vật do not list the same rows
//   coming    Xưởng Charakuru shows a panel that says what is to come, in Vietnamese, with no empty list; on a build
//             it says it runs on the dev server (npm run dev) and its command is locked. Thư viện SFX lists its sounds
//             (Studio v3 W5; tests/studio-sfx.mjs checks the list)
//   split     (Studio v3 W6) Kỹ năng VFX and Thư viện VFX share no tab (other than those of every workspace, Ghi chú
//             and Hiệu năng) and no button: in the browser (tree rows aside) and in each of their own inspector and dock
//             tabs, buttons told apart by command and words. The rooms, the Twin Casts and the test sources are the
//             library's; the move list is the Kỹ năng VFX's
//   keys      F6 reaches the browser in Thư viện SFX (its list has buttons); Ctrl+K lists the seven workspaces
//   links     restore({ws}) takes ids, labels with or without marks and old names (library, practice, vrm), and skips
//             a name it does not know; a page opened on ?ws=library is in Thư viện VFX, one on ?ws=vrm in Xưởng
//             Charakuru, and link() from Thư viện SFX opens Thư viện SFX
// Writes <buildDir>/studio-ui-workspaces.json and one picture per workspace next to it.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const ORDER = [
  ['character', 'Nhân vật'],
  ['charakuru', 'Xưởng Charakuru'],
  ['animation', 'Hoạt ảnh'],
  ['vfx', 'Kỹ năng VFX'],
  ['sfx', 'Thư viện SFX'],
  ['library', 'Thư viện VFX'],
  ['arena', 'Phòng tập'],
]

export async function workspaces({ open, browser, base, outDir, errors }) {
  const report = { workspaces: {} }
  const page = await open(1366, 768)
  const ev = (fn, arg) => page.evaluate(fn, arg)
  const wait = (ms) => page.waitForTimeout(ms)
  const say = (...a) => console.log('  workspaces', ...a)
  const ws = () => ev(() => document.querySelector('#studio').dataset.ws)

  // ---- rail ----
  const rail = await ev(() => {
    const rr = document.querySelector('#studio [data-ui="rail"]').getBoundingClientRect()
    return [...document.querySelectorAll('#studio [data-ui="rail"] [role="tab"]')].map((t) => {
      const label = t.querySelector('.sh-rail-label'), tr = t.getBoundingClientRect(), range = document.createRange()
      range.selectNodeContents(label)
      const lr = range.getBoundingClientRect()
      const inside = (a, b) => a.left >= b.left - 0.5 && a.right <= b.right + 0.5 && a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5
      return { id: t.dataset.ui.slice(3), label: label.textContent, icon: !!t.querySelector('svg')?.checkVisibility(), fits: inside(lr, tr) && inside(tr, rr) }
    })
  })
  report.rail = rail
  say('rail', rail.map((r) => r.label).join(' · '))
  assert.deepEqual(rail.map((r) => [r.id, r.label]), ORDER, 'the rail: ' + JSON.stringify(rail))
  assert(rail.every((r) => r.icon && r.fits), 'a rail tab without its icon, or a label cut: ' + JSON.stringify(rail))
  await ev(() => document.activeElement?.blur())
  const byAlt = []
  for (let n = 1; n <= 7; n++) { await page.keyboard.press('Alt+' + n); await wait(150); byAlt.push(await ws()) }
  report.alt = byAlt
  assert.deepEqual(byAlt, ORDER.map(([id]) => id), 'Alt+1..7: ' + byAlt)

  // ---- contract, per workspace ----
  await ev(() => window.__studio.ui.show('panel:browser')); await wait(120)
  const look = () => ev(() => {
    const shown = (n) => n.checkVisibility()
    const browser = document.querySelector('#studio [data-ui="browser"]')
    const parts = [...browser.querySelectorAll('.sh-column > [data-part]')].filter(shown).map((n) => n.dataset.part)
    const rows = [...browser.querySelectorAll('.st-item[data-item]')]
    const tabs = (where) => [...document.querySelectorAll(`#studio [data-ui="${where}"] [role="tablist"] [role="tab"]`)].filter(shown).map((t) => t.textContent.trim())
    const coming = [...browser.querySelectorAll('.st-coming')].filter(shown)
    return {
      contract: window.__studio.ui.workspace(),
      parts,
      rows: rows.filter(shown).map((b) => [b.dataset.item, b.dataset.kind]),
      all: rows.map((b) => [b.dataset.item, b.dataset.kind]),
      inspector: tabs('inspector'),
      dock: tabs('dock'),
      crumb: document.querySelector('#studio .sh-crumb')?.textContent,
      coming: coming.map((c) => ({ text: c.textContent.replace(/\s+/g, ' ').trim(), buttons: [...c.querySelectorAll('button')].map((b) => b.dataset.cmd), code: c.querySelector('code')?.textContent ?? null })),
      none: [...browser.querySelectorAll('.st-none')].some(shown),
    }
  })
  await ev(() => window.__studio.ui.show('panel:dock')); await wait(120)
  for (const [id, label] of ORDER) {
    await ev((id) => window.__studio.ui.show('ws:' + id), id); await wait(250)
    const p = await look()
    const c = p.contract
    report.workspaces[id] = { parts: p.parts, rows: p.rows.map((r) => r[0]), inspector: p.inspector, dock: p.dock, stage: c.stage, items: c.items, coming: p.coming }
    say(id.padEnd(9), 'parts', p.parts.join(','), '· rows', p.rows.length, '· inspector', p.inspector.join(', '), '· dock', p.dock.join(', '), '· stage', c.stage)
    assert.equal(c.id, id, 'ui.workspace() is not ' + id)
    assert.equal(p.crumb, label, 'the top bar does not name ' + label)
    assert.deepEqual(p.parts, [...c.browser], id + ': the browser shows other parts than its contract')
    assert.deepEqual(p.inspector, [...c.inspector], id + ': the inspector tabs are not the contract\'s')
    assert.deepEqual(p.dock, [...c.dock], id + ': the dock tabs are not the contract\'s')
    assert(['light', 'dark'].includes(c.stage), id + ': no stage mode')
    if (c.browser.includes('tree')) {
      const want = p.all.filter(([, k]) => c.items.includes(k)).map((r) => r[0])
      assert.deepEqual(p.rows.map((r) => r[0]), want, id + ': the tree does not list exactly the rows of ' + c.items.join(', '))
      assert(want.length > 0 && !p.none, id + ': an empty tree')
    } else assert.equal(p.rows.length, 0, id + ': tree rows show without a tree')
    await page.screenshot({ path: path.join(outDir, `studio-ui-workspaces-${id}.png`) })
  }
  const W = report.workspaces
  const kinds = (id) => new Set(W[id].rows.map((r) => (r.startsWith('w:') ? 'weapon' : r.startsWith('s:') ? 'cutscene' : 'other')))
  assert(!kinds('animation').has('weapon') && !kinds('character').has('cutscene') && !kinds('vfx').has('weapon') && !kinds('arena').has('weapon'), 'weapons or cutscenes out of place: ' + JSON.stringify(W))
  assert.notDeepEqual(W.animation.rows, W.character.rows, 'Hoạt ảnh and Nhân vật list the same rows')
  assert(W.animation.parts.includes('clips') && W.vfx.parts.includes('moves') && W.library.parts.includes('rooms'), 'clips, moves or rooms out of place')

  // ---- split: Kỹ năng VFX and Thư viện VFX (Studio v3 W6) ----
  {
    const every = (where) => ORDER.map(([id]) => W[id][where]).reduce((a, t) => a.filter((x) => t.includes(x)))
    const common = new Set([...every('inspector'), ...every('dock')])
    const buttons = (scope) => ev((scope) => [...document.querySelectorAll(scope + ' button')]
      .filter((b) => b.checkVisibility() && !b.closest('.st-tree') && !b.closest('[role="tablist"]'))
      .map((b) => (b.dataset.cmd ?? '') + ' ' + b.textContent.replace(/\s+/g, ' ').trim()), scope)
    const split = {}
    for (const id of ['vfx', 'library']) {
      await ev((id) => window.__studio.ui.show('ws:' + id), id); await wait(300)
      const own = { tabs: [...W[id].inspector, ...W[id].dock].filter((t) => !common.has(t)), buttons: new Set(await buttons('#studio [data-ui="browser"]')) }
      for (const [where, list] of [['inspector', W[id].inspector], ['dock', W[id].dock]]) {
        for (const t of list.filter((t) => !common.has(t))) {
          await ev((n) => window.__studio.ui.show(n), (where === 'dock' ? 'dock:' : 'tab:') + t); await wait(250)
          for (const b of await buttons(`#studio [data-ui="${where}"]`)) own.buttons.add(b)
        }
      }
      split[id] = { tabs: own.tabs, buttons: [...own.buttons] }
    }
    report.split = split
    const both = (k) => split.vfx[k].filter((x) => split.library[k].includes(x))
    say('split', 'vfx', split.vfx.tabs.join(', '), split.vfx.buttons.length, 'buttons · library', split.library.tabs.join(', '), split.library.buttons.length, 'buttons')
    assert.deepEqual(both('tabs'), [], 'tabs in both Kỹ năng VFX and Thư viện VFX')
    assert.deepEqual(both('buttons'), [], 'buttons in both Kỹ năng VFX and Thư viện VFX')
    const cmds = (id) => split[id].buttons.map((b) => b.split(' ')[0])
    assert(!cmds('vfx').some((c) => /^vfx\.(cast\.|room\.|vendor)/.test(c)), 'room or Twin Casts buttons in Kỹ năng VFX: ' + cmds('vfx'))
    assert(cmds('library').some((c) => c.startsWith('vfx.cast.')) && cmds('library').includes('vfx.room.open'), 'no rooms or Twin Casts in Thư viện VFX: ' + cmds('library'))
    assert(!cmds('library').includes('fx.play'), 'the move list in Thư viện VFX')
    assert(!split.vfx.buttons.some((b) => /Mẫu hợp đồng khung hình|00GameDevs/.test(b)), 'Kỹ năng VFX shows the test sample or the 00GameDevs shelf: ' + split.vfx.buttons)
  }

  // ---- coming ----
  {
    const [c] = W.charakuru.coming
    assert(c && /Sắp có ở đây/.test(c.text) && c.text.length > 120, 'charakuru: no panel saying what is to come: ' + JSON.stringify(W.charakuru.coming))
  }
  const dev = W.charakuru.parts.includes('tree')
  if (!dev) {
    assert.equal(W.charakuru.coming[0].code, 'npm run dev', 'Charakuru on a build does not say how to open it')
    const locked = await ev(() => window.__studio.commands.list().find((c) => c.id === 'charakuru.open')?.enabled === false)
    report.charakuruLocked = locked
    assert(locked, 'charakuru.open is not locked on a build')
  }
  // Studio v3 W5: the Thư viện SFX's list replaced its placeholder.
  assert.equal(W.sfx.coming.length, 0, 'Thư viện SFX still shows a placeholder')
  await ev(() => window.__studio.ui.show('ws:sfx'))
  await page.waitForSelector('#studio [data-ui="browser"] .sfx-row', { timeout: 30000 })
  report.sfxRows = await ev(() => document.querySelectorAll('#studio [data-ui="browser"] .sfx-row').length)

  // ---- keys: F6 into the Thư viện SFX's browser; Ctrl+K lists the seven ----
  await ev(() => window.__studio.ui.show('ws:sfx')); await wait(150)
  await ev(() => document.activeElement?.blur())
  const regions = []
  for (let i = 0; i < 7; i++) { await page.keyboard.press('F6'); regions.push(await ev(() => document.activeElement?.closest('#studio > [data-ui]')?.dataset.ui ?? null)) }
  report.f6 = regions
  assert(regions.includes('browser') && regions.includes('rail') && regions.includes('inspector'), 'F6 in Thư viện SFX: ' + regions)
  await ev(() => window.__studio.palette.open()); await wait(200)
  const rows = await ev(() => window.__studio.palette.find(''))
  await ev(() => window.__studio.palette.close())
  const listed = ORDER.map(([id, label]) => rows.some((r) => r.id === 'ws.' + id && r.label === 'Workspace ' + label))
  report.palette = listed
  assert(listed.every(Boolean), 'Ctrl+K does not list the seven workspaces: ' + JSON.stringify(rows.filter((r) => r.id.startsWith('ws.'))))

  // ---- links ----
  await ev(() => window.__studio.ui.show('ws:animation')); await wait(150)
  report.restore = {}
  for (const [name, want] of [['library', 'library'], ['Thư viện VFX', 'library'], ['thu vien sfx', 'sfx'], ['practice', 'arena'], ['vrm', 'charakuru'], ['character', 'character'], ['nope', null]]) {
    const before = await ws()
    const r = await ev((name) => window.__studio.restore({ ws: name }), name)
    await wait(150)
    const now = await ws()
    report.restore[name] = { applied: r.applied, skipped: r.skipped, ws: now }
    if (want) assert(now === want && r.applied.includes('ws'), `restore ws=${name}: ${JSON.stringify(report.restore[name])}`)
    else assert(now === before && r.skipped.includes('ws'), `restore ws=${name} should be skipped: ${JSON.stringify(report.restore[name])}`)
  }
  await ev(() => window.__studio.ui.show('ws:sfx')); await wait(400)
  const sfxLink = await ev(() => window.__studio.link())
  report.links = {}
  for (const [url, want] of [[base + 'studio?ws=library', 'library'], [base + 'studio?ws=vrm&item=qing', 'charakuru'], [sfxLink, 'sfx']]) {
    const p2 = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    p2.on('pageerror', (e) => errors.push('link page: ' + e.message))
    await p2.goto(url)
    await p2.waitForSelector('canvas[data-ready]', { timeout: 90000 })
    await p2.waitForFunction(() => window.__studio?.ready, null, { timeout: 30000 })
    await p2.evaluate(() => window.__studio.ready)
    await p2.waitForTimeout(400)
    const got = await p2.evaluate(() => ({ ws: document.querySelector('#studio').dataset.ws, rail: document.querySelector('#studio [data-ui="rail"] [aria-selected="true"]')?.dataset.ui }))
    await p2.close()
    report.links[url.replace(base, '/')] = got
    say('link', url.replace(base, '/'), JSON.stringify(got))
    assert(got.ws === want && got.rail === 'ws:' + want, `${url} opens ${JSON.stringify(got)}, not ${want}`)
  }
  assert(/[?&]ws=sfx\b/.test(sfxLink), 'link() from Thư viện SFX does not name it: ' + sfxLink)

  await page.close()
  report.errors = errors.slice()
  fs.writeFileSync(path.join(outDir, 'studio-ui-workspaces.json'), JSON.stringify(report, null, 2))
  assert.deepEqual(errors, [], 'page errors')
  console.log('workspaces: PASS')
}
