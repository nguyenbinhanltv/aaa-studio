// Studio v3, round W1: the `workspaces` part of tests/studio-ui.mjs (node tests/studio-ui.mjs <buildDir> workspaces).
// The seven workspaces of the rail and their contracts (apps/studio/workspaces.ts), at 1366x768:
//   rail      seven tabs in three named groups (UX4: Tạo hình, Diễn và đánh, Thư viện), each with its icon and its name:
//             written beside it once "Chữ ở thanh bên" is on, and not cut; the tooltip's before that. Alt+1..7 open
//             them in the user's order (Nhân vật, Xưởng nhân vật, Hoạt ảnh, Kỹ năng VFX, Thư viện SFX, Thư viện VFX,
//             Phòng tập)
//   contract  in each workspace (__studio.ui.workspace()): the browser shows exactly the parts its contract names, the
//             inspector and dock tabs that show are its contract's, and the tree lists every row of its kinds and no
//             other (weapons only in Nhân vật, cutscenes only in Hoạt ảnh, no tree in Thư viện SFX or VFX); Hoạt ảnh
//             and Nhân vật do not list the same rows
//             the browser's tab is named after the item, where the workspace shows one, then the workspace
//   transport (UX5) the row under the picture shows where the contract says so: not in Xưởng nhân vật and Thư viện SFX, and
//             in Thư viện VFX only while an effect is on it (the sample on, then a clip)
//   charakuru Xưởng nhân vật (round A3, docs/planning/charakuru.md) lists the project's characters in the browser,
//             shows its strip of steps and its frame in the viewport cell and names the chosen character in the top
//             bar; nothing of the old VRM workshop (.st-vrm*, .st-ck-*) is on the page, and its command vrm.legacy is
//             gone (round A9; tests/studio-avatar.mjs covers the workspace).
//             Thư viện SFX lists its sounds (Studio v3 W5; tests/studio-sfx.mjs checks the list)
//   picker    (Studio v3 W4) Hoạt ảnh has a one-row picker over its clip list and no tree: it lists exactly the
//             items of its kinds, grouped as the tree is; choosing each character and boss in it puts that item on stage
//             and changes the clip list (Tạ Hồi Yến, whose private VRM this project does not have, empties it); an item of another kind on stage (a weapon) shows under "Đang mở", also on a
//             page opened on ?ws=animation&item=w:xuyen-vu; a cutscene in it plays (none since R0: the count is recorded)
//   split     (Studio v3 W6) Kỹ năng VFX and Thư viện VFX share no tab (other than those of every workspace, Ghi chú
//             and Hiệu năng) and no button: in the browser (tree rows aside) and in each of their own inspector and dock
//             tabs, buttons told apart by command and words. The rooms, the Twin Casts and the test sources are the
//             library's; the move list is the Kỹ năng VFX's
//   practice  (Studio v3 W7) the Phòng tập's browser is its practice controls, not the tree: the fighter (the stand-in,
//             "Đấu thủ tạm", since 2026-12-21), the opponent chips (Hình nộm, Tacet đánh trả), "Điều khiển trực
//             tiếp", Cho boss đánh and Đặt lại trận đấu, the "HUD trận đấu" switch and the arena row, every one a known
//             command, none of them in the Cảnh layer; its Kiểm thử tab is the first; the switch takes #hud out of the
//             page and puts it back
//   keys      F6 reaches the browser in Thư viện SFX (its list has buttons); Ctrl+K lists the seven workspaces
//   links     restore({ws}) takes ids, labels with or without marks and old names (library, practice, vrm), and skips
//             a name it does not know; a page opened on ?ws=library is in Thư viện VFX, one on ?ws=vrm in Xưởng
//             nhân vật, and link() from Thư viện SFX opens Thư viện SFX
// Writes <buildDir>/studio-ui-workspaces.json and one picture per workspace next to it.
import { demoURL } from './demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const ORDER = [
  ['character', 'Nhân vật'],
  ['charakuru', 'Xưởng nhân vật'],
  ['animation', 'Hoạt ảnh'],
  ['vfx', 'Kỹ năng VFX'],
  ['sfx', 'Thư viện SFX'],
  ['library', 'Thư viện VFX'],
  ['arena', 'Phòng tập'],
]
/** UX5: where the transport row shows; "effect" is only while an effect or a room is on it, or (UX13) a fighter of the project's in Phòng tập. */
const TRANSPORT = { character: 'always', charakuru: 'never', animation: 'always', vfx: 'always', sfx: 'never', library: 'effect', arena: 'effect' }

export async function workspaces({ open, browser, base, outDir, errors }) {
  const report = { workspaces: {} }
  // Xưởng nhân vật is checked on its mock's sample characters (?avatars=mock).
  const page = await open(1366, 768, '?avatars=mock')
  const ev = (fn, arg) => page.evaluate(fn, arg)
  const wait = (ms) => page.waitForTimeout(ms)
  const say = (...a) => console.log('  workspaces', ...a)
  const ws = () => ev(() => document.querySelector('#studio').dataset.ws)

  // ---- rail ----
  const RAIL = [['Tạo hình', 'character', 'charakuru'], ['Diễn và đánh', 'animation', 'vfx', 'arena'], ['Thư viện', 'sfx', 'library']]
  const bare = await ev(() => [...document.querySelectorAll('#studio [data-ui="rail"] [role="tab"]')].map((t) => ({ name: t.getAttribute('aria-label'), title: t.title, text: !!t.querySelector('[data-hook="rail-label"]')?.checkVisibility() })))
  report.bareRail = bare
  assert(bare.every((r) => r.name && r.title.includes(r.name) && !r.text), 'the rail at 1366 px shows no icon only, or an icon without a name: ' + JSON.stringify(bare))
  await ev(() => window.__studio.commands.run('rail.labels')); await wait(120)
  const rail = await ev(() => {
    const rr = document.querySelector('#studio [data-ui="rail"]').getBoundingClientRect()
    return [...document.querySelectorAll('#studio [data-ui="rail"] [role="tab"]')].map((t) => {
      const label = t.querySelector('[data-hook="rail-label"]'), tr = t.getBoundingClientRect(), range = document.createRange()
      range.selectNodeContents(label)
      const lr = range.getBoundingClientRect()
      const inside = (a, b) => a.left >= b.left - 0.5 && a.right <= b.right + 0.5 && a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5
      return { id: t.dataset.ui.slice(3), label: label.textContent, icon: !!t.querySelector('svg')?.checkVisibility(), fits: inside(lr, tr) && inside(tr, rr) }
    })
  })
  report.rail = rail
  say('rail', rail.map((r) => r.label).join(' · '))
  const nameOf = Object.fromEntries(ORDER)
  assert.deepEqual(rail.map((r) => [r.id, r.label]), RAIL.flatMap(([, ...ids]) => ids.map((id) => [id, nameOf[id]])), 'the rail: ' + JSON.stringify(rail))
  assert(rail.every((r) => r.icon && r.fits), 'a rail tab without its icon, or a label cut: ' + JSON.stringify(rail))
  await ev(() => window.__studio.commands.run('rail.labels')); await wait(120)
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
    const parts = [...browser.querySelectorAll('[data-hook="browser-column"] > [data-part]')].filter(shown).map((n) => n.dataset.part)
    const rows = [...browser.querySelectorAll('[data-hook="tree-item"][data-item]')]
    const tabs = (where) => [...document.querySelectorAll(`#studio [data-ui="${where}"] [role="tablist"] [role="tab"]`)].filter(shown).map((t) => t.dataset.ui.replace(/^\w+:/, ''))
    const coming = [...browser.querySelectorAll('.st-coming')].filter(shown)
    return {
      contract: window.__studio.ui.workspace(),
      parts,
      rows: rows.filter(shown).map((b) => [b.dataset.item, b.dataset.kind]),
      all: rows.map((b) => [b.dataset.item, b.dataset.kind]),
      inspector: tabs('inspector'),
      dock: tabs('dock'),
      crumb: document.querySelector('#studio [data-hook="crumb"]')?.textContent,
      page: document.title,
      row: shown(document.querySelector('#studio [data-ui="transport"]')),
      coming: coming.map((c) => ({ text: c.textContent.replace(/\s+/g, ' ').trim(), buttons: [...c.querySelectorAll('button')].map((b) => b.dataset.cmd), code: c.querySelector('code')?.textContent ?? null })),
      ck: (() => {
        const old = !!document.querySelector('#studio .st-vrm-slot, #studio .st-vrm, #studio .st-ck-panel, #studio .st-ck-dev')
        const vp = document.querySelector('#studio [data-ui="viewport"]')
        return {
          old,
          rows: [...browser.querySelectorAll('[data-avatar]')].filter(shown).map((r) => r.querySelector('[data-hook="avatar-name"]')?.textContent),
          chosen: browser.querySelector('[data-avatar][aria-pressed="true"] [data-hook="avatar-name"]')?.textContent ?? null,
          strip: shown(vp.querySelector('[data-ui="avatar-steps"]')),
          frame: shown(vp.querySelector('[data-ui="avatar-frame"]')),
          name: document.querySelector('#studio [data-hook="title"] strong')?.textContent,
        }
      })(),
      none: [...browser.querySelectorAll('[data-hook="tree-none"]')].some(shown),
      picker: [...browser.querySelectorAll('[data-hook="picker"] select optgroup')].filter(() => shown(browser.querySelector('[data-hook="picker"]')))
        .map((g) => [g.label, [...g.querySelectorAll('option')].map((o) => o.value)]),
    }
  })
  const itemName = await ev(() => document.querySelector('#studio [data-hook="title"] strong').textContent)
  for (const [id, label] of ORDER) {
    // Where the bottom panel holds no tool each workspace has its own choice: asked for in each.
    await ev((id) => (window.__studio.ui.show('ws:' + id), window.__studio.ui.show('panel:dock')), id); await wait(250)
    const p = await look()
    const c = p.contract
    report.workspaces[id] = { parts: p.parts, rows: p.rows.map((r) => r[0]), picker: p.picker, inspector: p.inspector, dock: p.dock, stage: c.stage, items: c.items, coming: p.coming, ck: p.ck }
    say(id.padEnd(9), 'parts', p.parts.join(','), '· rows', p.rows.length, '· inspector', p.inspector.join(', '), '· dock', p.dock.join(', '), '· stage', c.stage)
    assert.equal(c.id, id, 'ui.workspace() is not ' + id)
    assert.equal(p.crumb, label, 'the browser is not headed ' + label)
    // The browser's own tab: the item first where the workspace shows one, then the workspace, the product last.
    const shows = ['character', 'animation', 'vfx'].includes(id)
    assert.equal(p.page, (shows ? itemName + ' · ' : '') + label + ' · AAA Studio', "the name of the browser's tab in " + label)
    // UX5: the transport row, by the contract; without it the picture takes its 40 px.
    assert.equal(c.transport, TRANSPORT[id], id + ': the contract\'s transport')
    assert.equal(p.row, c.transport === 'always', `${id}: the transport row ${p.row ? 'shows' : 'is hidden'}`)
    assert.deepEqual(p.parts, [...c.browser], id + ': the browser shows other parts than its contract')
    assert.deepEqual(p.inspector, [...c.inspector], id + ': the inspector tabs are not the contract\'s')
    assert.deepEqual(p.dock, [...c.dock], id + ': the dock tabs are not the contract\'s')
    assert(['light', 'dark'].includes(c.stage), id + ': no stage mode')
    assert(!p.ck.old, id + ': the old workshop\'s panel or notice shows')
    if (id !== 'charakuru') assert(!p.ck.strip && !p.ck.frame && !p.ck.rows.length, id + ': Xưởng nhân vật shows outside its workspace')
    if (c.browser.includes('tree')) {
      const want = p.all.filter(([, k]) => c.items.includes(k)).map((r) => r[0])
      assert.deepEqual(p.rows.map((r) => r[0]), want, id + ': the tree does not list exactly the rows of ' + c.items.join(', '))
      assert(want.length > 0 && !p.none, id + ': an empty tree')
    } else assert.equal(p.rows.length, 0, id + ': tree rows show without a tree')
    // Studio v3 W4: the picker lists the stage items of the workspace's kinds (the tree's rows less its dev rows).
    if (c.browser.includes('picker')) {
      const want = p.all.filter(([item, k]) => c.items.includes(k) && !/^(skill|t):/.test(item)).map((r) => r[0])
      assert.deepEqual(p.picker.filter(([g]) => g !== 'Đang mở').flatMap(([, ids]) => ids), want, id + ': the picker does not list exactly the items of ' + c.items.join(', ') + ': ' + JSON.stringify(p.picker))
      assert(want.length > 0, id + ': an empty picker')
    } else assert.equal(p.picker.length, 0, id + ': a picker shows outside its contract')
    await page.screenshot({ path: path.join(outDir, `studio-ui-workspaces-${id}.png`) })
  }
  const W = report.workspaces
  const kinds = (id) => new Set(W[id].rows.map((r) => (r.startsWith('w:') ? 'weapon' : r.startsWith('s:') ? 'cutscene' : 'other')))
  assert(!kinds('animation').has('weapon') && !kinds('character').has('cutscene') && !kinds('vfx').has('weapon') && !kinds('arena').has('weapon'), 'weapons or cutscenes out of place: ' + JSON.stringify(W))
  assert.notDeepEqual(W.animation.rows, W.character.rows, 'Hoạt ảnh and Nhân vật list the same rows')
  assert(W.animation.parts.includes('clips') && W.vfx.parts.includes('moves') && W.library.parts.includes('rooms'), 'clips, moves or rooms out of place')
  assert.deepEqual(W.animation.parts, ['picker', 'clips'], 'Hoạt ảnh: the picker over the clip list, and no tree')

  // ---- practice: the Phòng tập's browser (Studio v3 W7) ----
  {
    await ev(() => window.__studio.ui.show('ws:arena')); await wait(300)
    const pp = await ev(() => {
      const root = document.querySelector('#studio [data-ui="browser"] [data-part="practice"]')
      const shown = [...root.querySelectorAll('button')].filter((b) => b.checkVisibility())
      const scene = document.querySelector('#studio [data-ui="panel:scene"]')
      return {
        heads: [...root.querySelectorAll('h3')].map((n) => n.textContent),
        fighter: root.querySelector('[data-fighter][aria-pressed="true"] strong')?.textContent,
        opponents: [...root.querySelectorAll('[data-opponent]')].filter((b) => b.checkVisibility()).map((b) => b.dataset.opponent),
        cmds: [...new Set(shown.map((b) => b.dataset.cmd))],
        unknown: shown.filter((b) => !window.__studio.commands.has(b.dataset.cmd ?? '')).map((b) => b.textContent.trim()),
        inScene: ['#test', '#reset', '[data-opponent]', '[data-hook="backdrop"]', '[data-act="practice"]'].filter((q) => scene?.querySelector(q)),
        firstTab: document.querySelector('#studio [data-ui="inspector"] [role="tab"][aria-selected="true"]')?.textContent.trim(),
      }
    })
    await page.click('#studio [data-part="practice"] [data-act="hud"]'); await wait(150)
    const hudOff = await ev(() => !!document.getElementById('hud'))
    await page.click('#studio [data-part="practice"] [data-act="hud"]'); await wait(150)
    pp.hud = [hudOff, await ev(() => !!document.getElementById('hud'))]
    report.practice = pp
    say('practice', JSON.stringify(pp))
    assert.deepEqual(pp.heads, ['Đấu sĩ vào trận', 'Đối thủ', 'Trận đấu', 'Phông thử'], 'the Phòng tập browser: ' + JSON.stringify(pp))
    assert.equal(pp.fighter, 'Đấu thủ tạm', 'the fighter')
    assert.deepEqual(pp.opponents, ['dummy', 'tacet'], 'the opponents')
    for (const c of ['practice.enter', 'practice.opponent', 'practice.hud', 'practice.standIn', 'fight.reset', 'arena.neutral', 'arena.ink', 'arena.legacy']) assert(pp.cmds.includes(c), 'no ' + c + ' in the Phòng tập browser: ' + pp.cmds)
    assert.deepEqual(pp.unknown, [], 'buttons without a known command')
    assert.deepEqual(pp.inScene, [], 'fight controls in the Cảnh layer')
    assert.equal(pp.firstTab, 'Kiểm thử', 'the Phòng tập does not open on Kiểm thử')
    assert.deepEqual(pp.hud, [false, true], 'HUD trận đấu does not take #hud out and back')
  }

  // ---- split: Kỹ năng VFX and Thư viện VFX (Studio v3 W6) ----
  {
    const every = (where) => ORDER.map(([id]) => W[id][where]).reduce((a, t) => a.filter((x) => t.includes(x)))
    const common = new Set([...every('inspector'), ...every('dock')])
    const buttons = (scope) => ev((scope) => [...document.querySelectorAll(scope + ' button')]
      .filter((b) => b.checkVisibility() && !b.closest('[data-hook="tree"]') && !b.closest('[role="tablist"]') && !b.closest('[data-hook="title"]')) // the browser's head is every workspace's (UX4)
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
    // UX11: the rooms, the Twin Casts among them, are cards of the grid, under the group Phòng thử.
    assert(split.library.buttons.some((b) => /^lib\.group Phòng thử/.test(b)), 'no Phòng thử group in Thư viện VFX: ' + split.library.buttons)
    assert(!cmds('library').includes('fx.play'), 'the move list in Thư viện VFX')
    assert(!split.vfx.buttons.some((b) => /Mẫu hợp đồng khung hình|00GameDevs|Hiệu ứng tham khảo/.test(b)), 'Kỹ năng VFX shows the test sample or the shelf of reference effects: ' + split.vfx.buttons)
  }

  // ---- picker (Studio v3 W4): each character and boss changes the clip list ----
  {
    await ev(() => window.__studio.ui.show('ws:animation')); await wait(200)
    const clips = () => ev(() => [...document.querySelectorAll('#studio [data-ui="browser"] [data-clip]')].filter((b) => b.checkVisibility()).map((b) => b.dataset.clip))
    const groups = Object.fromEntries(W.animation.picker)
    const picks = [...(groups['Nhân vật'] ?? []), ...(groups['Boss'] ?? [])]
    report.picker = { groups: W.animation.picker, cutscenes: (groups['Cutscene'] ?? []).length, picks: {} }
    assert(['hiyuki', 'ta-hoi-yen', 'tacet'].every((id) => picks.includes(id)), 'the picker lacks the characters and bosses: ' + JSON.stringify(W.animation.picker))
    // Tạ Hồi Yến has no clips here: this isolated project has no private VRM (the state part checks she stays empty).
    const noClips = new Set(['ta-hoi-yen'])
    // From HIYUKI, through every other one and back to her.
    await ev(() => window.__studio.choose('hiyuki')); await wait(400)
    let before = (await clips()).join()
    for (const id of [...picks.filter((x) => x !== 'hiyuki'), 'hiyuki']) {
      await page.selectOption('#studio [data-hook="picker"] select', id)
      await page.waitForFunction((id) => window.__studio.state().item === id, id, { timeout: 90000 })
      const changed = await page.waitForFunction(([before, none]) => {
        const l = [...document.querySelectorAll('#studio [data-ui="browser"] [data-clip]')].filter((b) => b.checkVisibility()).map((b) => b.dataset.clip)
        return (none ? l.length === 0 : l.length > 0) && l.join() !== before
      }, [before, noClips.has(id)], { timeout: 30000 }).then(() => true, () => false)
      await wait(300)
      const list = await clips(), value = await ev(() => document.querySelector('#studio [data-hook="picker"] select').value)
      report.picker.picks[id] = { clips: list.length, first: list.slice(0, 3), changed, value }
      say('picker', id.padEnd(9), list.length, 'clips', changed ? 'changed' : 'SAME', list.slice(0, 3).join(', '))
      assert(changed && value === id, `picking ${id}: the clip list did not change, or the picker does not name it: ${JSON.stringify(report.picker.picks[id])}`)
      before = list.join()
    }
    // A cutscene plays from the picker (all four went with Rin in R0; any new one is checked here).
    for (const id of groups['Cutscene'] ?? []) {
      await page.selectOption('#studio [data-hook="picker"] select', id)
      await page.waitForFunction((id) => window.__studio.state().item === id, id, { timeout: 90000 })
      const t0 = await ev(() => window.__studio.state().t ?? 0); await wait(1200)
      const t1 = await ev(() => window.__studio.state().t ?? 0)
      report.picker.picks[id] = { t0, t1 }
      assert(t1 > t0, `the cutscene ${id} does not play: ${t0} → ${t1}`)
    }
    say('picker', 'cutscenes', report.picker.cutscenes)
    // An item of another kind on stage shows under "Đang mở", and the picker takes the stage back from it.
    await ev(() => window.__studio.choose('w:xuyen-vu')); await wait(600)
    const outside = await ev(() => { const s = document.querySelector('#studio [data-hook="picker"] select'); return { value: s.value, group: s.selectedOptions[0]?.parentElement?.label } })
    report.picker.outside = outside
    assert.deepEqual(outside, { value: 'w:xuyen-vu', group: 'Đang mở' }, 'a weapon on stage is not named by the picker: ' + JSON.stringify(outside))
    await page.selectOption('#studio [data-hook="picker"] select', 'hiyuki')
    await page.waitForFunction(() => window.__studio.state().item === 'hiyuki', null, { timeout: 30000 }); await wait(300)
    assert.equal(await ev(() => [...document.querySelectorAll('#studio [data-hook="picker"] optgroup')].some((g) => g.label === 'Đang mở')), false, '"Đang mở" stays after the pick')
  }

  // ---- Xưởng nhân vật (round A3) ----
  {
    const ck = W.charakuru.ck
    assert(ck.rows.length > 0 && ck.chosen && ck.strip && ck.frame && ck.name === ck.chosen, 'charakuru: no characters, strip or frame, or the top bar does not name the chosen one: ' + JSON.stringify(ck))
    assert.equal(W.charakuru.coming.length, 0, 'Xưởng nhân vật still shows a placeholder')
    // Round A9: the old workshop's command is gone.
    const legacy = await ev(() => window.__studio.commands.list().some((c) => c.id === 'vrm.legacy'))
    report.legacyGone = !legacy
    assert(!legacy, 'vrm.legacy is still registered')
    assert(!(await ev(() => window.__studio.commands.list().some((c) => c.id === 'charakuru.open'))), 'charakuru.open is still registered')
  }
  // Studio v3 W5: the Thư viện SFX's list replaced its placeholder.
  assert.equal(W.sfx.coming.length, 0, 'Thư viện SFX still shows a placeholder')
  await ev(() => window.__studio.ui.show('ws:sfx'))
  await page.waitForSelector('#studio [data-ui="browser"] [data-sfx]', { timeout: 30000 })
  report.sfxRows = await ev(() => document.querySelectorAll('#studio [data-ui="browser"] [data-sfx]').length)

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
  // UX5: Thư viện VFX has the transport row while an effect is on the timeline.
  await ev(() => window.__studio.choose('hiyuki')); await wait(600)
  await ev(() => window.__studio.ui.show('ws:library')); await wait(200)
  const row = () => ev(() => { const t = document.querySelector('#studio [data-ui="transport"]'), v = document.querySelector('#studio [data-ui="viewport"]'); return { shown: t.checkVisibility(), cell: Math.round(v.getBoundingClientRect().height) } })
  const quiet = await row()
  await ev(() => window.__studio.vfx.pick('spec:sample')); await wait(300)
  const playing = await row()
  await ev(() => window.__studio.vfx.pick(window.__studio.vfx.sources('clip')[0].id)); await wait(300)
  const after = await row()
  report.transport = { quiet, playing, after }
  say('transport in the library', JSON.stringify(report.transport))
  assert.deepEqual([quiet.shown, playing.shown, after.shown], [false, true, false], 'the row in Thư viện VFX: ' + JSON.stringify(report.transport))
  assert.deepEqual([quiet.cell - playing.cell, after.cell], [40, quiet.cell], 'the picture does not take the row\'s place: ' + JSON.stringify(report.transport))

  await ev(() => window.__studio.ui.show('ws:sfx')); await wait(400)
  const sfxLink = await ev(() => window.__studio.link())
  report.links = {}
  for (const [url, want, item] of [[base + 'studio?ws=library', 'library'], [base + 'studio?ws=vrm&item=hiyuki', 'charakuru'], [sfxLink, 'sfx'], [base + 'studio?ws=animation&item=w:xuyen-vu', 'animation', 'w:xuyen-vu']]) {
    const p2 = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    p2.on('pageerror', (e) => errors.push('link page: ' + e.message))
    await p2.goto(demoURL(url))
    await p2.waitForSelector('canvas[data-ready]', { timeout: 90000 })
    await p2.waitForFunction(() => window.__studio?.ready, null, { timeout: 30000 })
    await p2.evaluate(() => window.__studio.ready)
    await p2.waitForTimeout(400)
    const got = await p2.evaluate(() => ({ ws: document.querySelector('#studio').dataset.ws, rail: document.querySelector('#studio [data-ui="rail"] [aria-selected="true"]')?.dataset.ui, item: window.__studio.state().item, picker: document.querySelector('#studio [data-hook="picker"] select')?.value }))
    await p2.close()
    report.links[url.replace(base, '/')] = got
    say('link', url.replace(base, '/'), JSON.stringify(got))
    assert(got.ws === want && got.rail === 'ws:' + want, `${url} opens ${JSON.stringify(got)}, not ${want}`)
    if (item) assert(got.item === item && got.picker === item, `${url}: the item or the picker is not ${item}: ${JSON.stringify(got)}`)
  }
  assert(/[?&]ws=sfx\b/.test(sfxLink), 'link() from Thư viện SFX does not name it: ' + sfxLink)

  await page.close()
  report.errors = errors.slice()
  fs.writeFileSync(path.join(outDir, 'studio-ui-workspaces.json'), JSON.stringify(report, null, 2))
  assert.deepEqual(errors, [], 'page errors')
  console.log('workspaces: PASS')
}
