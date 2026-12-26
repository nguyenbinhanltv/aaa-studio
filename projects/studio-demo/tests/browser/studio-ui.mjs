// The Studio's interface where only Studio Demo has something to show: its Training room (Phòng tập) with a fight, a boss
// whose clips its own clock plays, HIYUKI's own tools, and the room Huyết Hoa. What any project shows is tests/studio-ui.mjs,
// on harbour; the readers and rules used here are that test's own (tests/lib/studio-ui-*.mjs). Headless and muted.
//   node projects/studio-demo/tests/browser/studio-ui.mjs <buildDir> training
//     rail       seven tabs in three groups, all seven in sight down to the 410 px of a browser at 150 %, with the words too;
//                Alt+1..7 in the user's order; Ctrl+K has one row for each, none locked, and calls "Đấu thủ tạm" and "Đặt
//                lại trận đấu" as their buttons do; restore({ws: "practice"}) and ?practice open the Phòng tập
//     contract   the Phòng tập shows its contract's parts and tabs, its bottom panel starts closed, and #mute works there,
//                also while the fight has the controls
//     practice   its browser is the practice controls: the fighter, the opponents, the fight, the arenas, every button a
//                known command, none of them in the Cảnh layer; it opens on Kiểm thử, whose headings stand over their parts
//                in two columns; the HUD goes out of the page and comes back, lies in the viewport cell, and is nowhere else;
//                an English page says the health as every count
//     back       5 s of live control over HIYUKI on a clip, then Esc: the same clip, time and pose
//     about      a note there is about who stands there, with no clip of the item's; an effect placed on the item does not show
//     asks       the Phòng tập asks for nothing of the effect library; ?qa, the game's page, for nothing of the Studio either
//   … training-axe [dark]   axe on the Phòng tập, on each of its four grounds, and with the controls captured
//   … clips
//     boss       no clip chosen: the frame steps are off and Space plays the first; after an effect of the library the row is
//                on no clip again; Lặp brings a strike round, a move of the list plays once
//     agent      a film of an item with clips asks which; a picture on a light ground says when the move brings a dark sky;
//                every command of the project and its rooms has a mark that says what an agent may do with it, and no mark is
//                of a command that is gone
//     buttons    every button on HIYUKI, the construct and Xuyên Vũ runs a known command
//     takes      the move list of Kỹ năng VFX, HIYUKI's clips with their parts and versions: its search box, the move on the
//                bar in view, words left in the box, and Ctrl+K, which calls them moves
//   … screens    in English and Vietnamese, by the rules of the screens part: the Phòng tập with each tab, Hitstop while it is
//                on, HIYUKI's tools on a combat clip and on a move, and the room Huyết Hoa
import assert from 'node:assert/strict'
import { markOf } from '../../../../tests/lib/agent-marks.mjs'
import { demoURL } from '../../../../tests/lib/demo-url.mjs'
import { requests, buildDir, launch } from '../../../../tests/lib/studio-page.mjs'
import { a11y, axe, loadAxe } from '../../../../tests/lib/studio-ui-a11y.mjs'
import { reader } from '../../../../tests/lib/studio-ui-screens.mjs'
import { moveList, searchBox, wordsLeft } from '../../../../tests/lib/studio-ui-search.mjs'
import { grid, sound } from '../../../../tests/lib/studio-ui-shell.mjs'
import { look, meets, ORDER } from '../../../../tests/lib/studio-ui-workspaces.mjs'
import { temporary } from '../../../../tests/lib/tmp.mjs'

const PARTS = ['training', 'training-axe', 'clips', 'screens'], USAGE = `node projects/studio-demo/tests/browser/studio-ui.mjs <buildDir> ${PARTS.join('|')} [dark]`
const outDir = buildDir(USAGE, true), part = process.argv[3], colorScheme = process.argv[4] === 'dark' ? 'dark' : 'light'
if (!PARTS.includes(part)) {
  console.error('usage: ' + USAGE)
  process.exit(2)
}
process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14262 } }), base = server.resolvedUrls.local[0]
const browser = await launch(), errors = []
const say = (...a) => console.log('[demo studio-ui]', ...a)

async function open(w, h, query = '', options = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, colorScheme, ...options })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(demoURL(base + 'studio' + query))
  await page.waitForFunction(() => window.__studio?.ready && document.querySelector('canvas[data-ready]'), null, { timeout: 90000 })
  await page.evaluate(() => window.__studio.ready)
  await page.waitForTimeout(800)
  return page
}
const show = async (page, ...ids) => { for (const id of ids) await page.evaluate((x) => window.__studio.ui.show(x), id); await page.waitForTimeout(400) }
const run = (page, id, arg) => page.evaluate(([i, a]) => window.__studio.commands.run(i, a), [id, arg])
/** `item` on the stage, with its clips in the list. */
const choose = async (page, item) => {
  await page.evaluate((i) => window.__studio.choose(i), item)
  await page.waitForFunction((i) => window.__studio.state().item === i && window.__studio.tl.list().length > 1, item, { timeout: 60000 })
  await page.waitForTimeout(600)
}
/** Buttons shown that run no known command. */
const unbound = (page) => page.evaluate(() => [...document.querySelectorAll('#studio button')].filter((b) => b.checkVisibility() && !window.__studio.commands.has(b.dataset.cmd ?? '')).map((b) => `${b.dataset.cmd ?? ''} "${b.textContent.trim().slice(0, 24)}"`))

/** #mute shows with its icon, and a click flips the setting that is saved; a second one puts it back. */
async function muteWorks(page, where) {
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('vesper_audio_mix_v1') || '{}').muted === true)
  const shown = await page.evaluate(() => { const b = document.getElementById('mute'), pic = b.querySelector('svg')?.getBoundingClientRect(); return b.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && b.getBoundingClientRect().width >= 24 && pic?.width >= 12 })
  const was = await saved()
  await page.click('#mute'); await page.waitForTimeout(150)
  const pressed = await saved()
  await page.click('#mute'); await page.waitForTimeout(150)
  assert.deepEqual([shown, pressed, await saved()], [true, !was, was], '#mute ' + where)
}

async function training() {
  const page = await open(1366, 768), ev = (fn, arg) => page.evaluate(fn, arg), wait = (ms) => page.waitForTimeout(ms)
  const ws = () => ev(() => document.querySelector('#studio').dataset.ws)
  assert.equal(await ev(() => !!document.getElementById('hud')), false, 'the HUD is in the page outside the Phòng tập')

  // ---- rail ----
  const nameOf = Object.fromEntries(ORDER), groups = ['character', 'charakuru', 'animation', 'vfx', 'arena', 'sfx', 'library']
  for (const words of [false, true]) {
    if (words) await run(page, 'rail.labels')
    for (const [w, h] of [[1366, 768], [1366, 600], [1366, 520], [1093, 500], [911, 410]]) {
      await page.setViewportSize({ width: w, height: h }); await wait(200)
      const rail = await ev(() => {
        const all = [...document.querySelectorAll('#studio [data-ui="rail"] button')].filter((b) => b.checkVisibility()).map((b) => [b.dataset.ui ?? b.dataset.cmd, b.getBoundingClientRect()])
        return { ws: all.map(([id]) => id).filter((id) => id.startsWith('ws:')).length, under: all.filter(([, r]) => r.bottom > innerHeight).map(([id]) => id), least: Math.round(Math.min(...all.map(([, r]) => r.height))) }
      })
      assert(rail.ws === 7 && !rail.under.length && rail.least >= 28, `${w}x${h}${words ? ' with words' : ''}: the rail ${JSON.stringify(rail)}`)
    }
    await page.setViewportSize({ width: 1366, height: 768 }); await wait(200)
  }
  const labels = await ev(() => [...document.querySelectorAll('#studio [data-ui="rail"] [role="tab"]')].map((t) => [t.dataset.ui.slice(3), t.querySelector('[data-hook="rail-label"]').textContent]))
  assert.deepEqual(labels, groups.map((id) => [id, nameOf[id]]), 'the rail')
  await run(page, 'rail.labels')
  await ev(() => document.activeElement?.blur())
  const byAlt = []
  for (let n = 1; n <= 7; n++) { await page.keyboard.press('Alt+' + n); await wait(150); byAlt.push(await ws()) }
  assert.deepEqual(byAlt, ORDER.map(([id]) => id), 'Alt+1..7')
  const rows = await ev(() => (window.__studio.palette.open(), window.__studio.palette.find('')))
  const called = await ev(() => ['practice.standIn', 'fight.reset'].map((id) => document.querySelector(`[data-dialog="palette"] [data-id="${id}"] [data-hook="command-label"]`).textContent))
  await ev(() => window.__studio.palette.close())
  assert.deepEqual(rows.filter((r) => /^ws\./.test(r.id)).map((r) => [r.id.slice(3), !!r.disabled]).sort(), ORDER.map(([id]) => [id, false]).sort(), 'Ctrl+K: each workspace once, none locked')
  assert.equal(rows.filter((r) => /^(ui\.toggle|ws\.show)/.test(r.id)).length, 0, 'Ctrl+K has a place twice')
  for (const id of ['tab:shader', 'tab:skill', 'tab:sound', 'tab:checks', 'dock:compare', 'dock:dossier']) assert(rows.some((r) => r.id === 'ui.show#' + id), 'Ctrl+K has no row for ' + id)
  assert.deepEqual(called, ['Đấu thủ tạm', 'Đặt lại trận đấu'], 'a row called by its button')
  await show(page, 'ws:animation')
  const back = await ev(() => window.__studio.restore({ ws: 'practice' }))
  assert(back.applied.includes('ws') && (await ws()) === 'arena', 'restore ws=practice: ' + JSON.stringify(back))
  say('the rail, its keys, the search and the old name')

  // ---- contract ----
  const itemName = await ev(() => document.querySelector('#studio [data-hook="title"] strong').textContent)
  await show(page, 'ws:arena')
  for (const [w, h] of [[1024, 768], [1366, 768], [1920, 1080]]) {
    const fresh = await open(w, h)
    await show(fresh, 'ws:arena')
    const g = await grid(fresh)
    sound(`the Phòng tập at ${w}x${h}`, g, 360, 7)
    assert(!g.boxes.dock, `${w}x${h}: the bottom panel, with Hiệu năng alone, starts open`)
    await fresh.close()
  }
  await show(page, 'panel:browser', 'panel:dock')
  const seen = await look(page)
  meets('arena', nameOf.arena, seen, itemName)
  assert(seen.inspector.length > 1 && seen.dock.length > 0 && !seen.rows.some(([, kind]) => kind === 'weapon'), 'the Phòng tập: ' + JSON.stringify([seen.inspector, seen.dock, seen.rows]))
  await muteWorks(page, 'in the Phòng tập')
  say('its contract')

  // ---- practice ----
  const pp = await ev(() => {
    const root = document.querySelector('#studio [data-ui="browser"] [data-part="practice"]'), scene = document.querySelector('#studio [data-ui="panel:scene"]')
    return {
      heads: [...root.querySelectorAll('h3')].map((n) => n.textContent),
      fighter: root.querySelector('[data-fighter][aria-pressed="true"] strong')?.textContent,
      opponents: [...root.querySelectorAll('[data-opponent]')].filter((b) => b.checkVisibility()).map((b) => b.dataset.opponent),
      cmds: [...new Set([...root.querySelectorAll('button')].filter((b) => b.checkVisibility()).map((b) => b.dataset.cmd))],
      inScene: ['#test', '#reset', '[data-opponent]', '[data-hook="backdrop"]', '[data-act="practice"]'].filter((q) => scene.querySelector(q)),
      firstTab: document.querySelector('#studio [data-ui="inspector"] [role="tab"][aria-selected="true"]')?.textContent.trim(),
    }
  })
  assert.deepEqual([pp.heads, pp.fighter, pp.opponents], [['Đấu sĩ vào trận', 'Đối thủ', 'Trận đấu', 'Phông thử'], 'Đấu thủ tạm', ['dummy', 'tacet']], 'the practice controls: ' + JSON.stringify(pp))
  for (const c of ['practice.enter', 'practice.opponent', 'practice.hud', 'practice.standIn', 'fight.reset', 'arena.neutral', 'arena.ink', 'arena.legacy']) assert(pp.cmds.includes(c), 'no ' + c + ' in the Phòng tập browser: ' + pp.cmds)
  assert.deepEqual([pp.inScene, pp.firstTab], [[], 'Kiểm thử'], 'fight controls in the Cảnh layer, or another first tab')
  const bad = new Set()
  for (const id of seen.inspector) { await show(page, 'tab:' + id); for (const b of await unbound(page)) bad.add(id + ': ' + b) }
  for (const id of seen.dock) { await show(page, 'dock:' + id); for (const b of await unbound(page)) bad.add(id + ': ' + b) }
  const hud = () => ev(() => { const e = document.getElementById('hud'), r = e?.getBoundingClientRect(); return e ? [r.left, r.top, r.width, r.height] : null })
  const cell = (await grid(page)).boxes.viewport, there = await hud()
  assert(there?.every((v, i) => Math.abs(v - cell[i]) <= 1), `the HUD ${there} is not laid out in the viewport ${cell}`)
  await page.click('#studio [data-part="practice"] [data-act="hud"]'); await wait(150)
  const off = await hud()
  await page.click('#studio [data-part="practice"] [data-act="hud"]'); await wait(150)
  assert(!off && (await hud()), 'HUD trận đấu does not take #hud out and back')
  await run(page, 'practice.enter')
  await page.waitForFunction(() => window.__studio.practice.captured, null, { timeout: 20000 })
  for (const b of await unbound(page)) bad.add('controls captured: ' + b)
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !window.__studio.practice.captured)
  assert.deepEqual([...bad], [], 'buttons without a known command')
  await show(page, 'ws:animation')
  assert.equal(await hud(), null, 'the HUD stays in the page after the Phòng tập')
  const wide = await open(2560, 1080)
  await show(wide, 'ws:arena', 'tab:checks')
  const heads = await wide.evaluate(() => [...document.querySelectorAll('#studio [data-hook="qa"] h3')].map((e) => [e.textContent, Math.abs(e.getBoundingClientRect().left - e.nextElementSibling.getBoundingClientRect().left) < 100]))
  assert(heads.length > 1 && heads.every(([, over]) => over), 'a heading of Kiểm thử is not over its part: ' + JSON.stringify(heads))
  await wide.close()
  const english = await open(1366, 768, '?ws=arena', { studioLang: 'en' })
  await english.waitForFunction(() => /\d/.test(document.getElementById('health')?.textContent ?? ''), null, { timeout: 15000 })
  // One way in both languages (int() of packages/project-api/words.ts): never the dot of Vietnamese, nor a comma here alone.
  assert.match(await english.evaluate(() => document.getElementById('health').textContent), /^\d{1,3}(\u202f\d{3})+ \/ \d{1,3}(\u202f\d{3})+$/, 'the health of the fight on an English page')
  await english.close()
  say('the practice controls, the HUD and Kiểm thử')

  // ---- back ----
  await choose(page, 'hiyuki')
  await ev(() => { const { tl } = window.__studio, clip = tl.list().find((c) => c.name !== 'idle'); tl.pick(clip.name); tl.stop(true); tl.seek(0.5) })
  await wait(800)
  await ev(() => document.activeElement?.blur())
  const at = () => ev(() => ({ now: window.__studio.now(), tip: window.__studio.tip(), fps: window.__studio.snapshot().fps }))
  const before = await at()
  await run(page, 'practice.enter')
  await page.waitForFunction(() => window.__studio.practice.captured, null, { timeout: 20000 })
  const t0 = Date.now()
  for (const k of ['w', 'd', 'a']) { await page.keyboard.down(k); await wait(900); await page.keyboard.up(k) }
  await wait(Math.max(0, 5000 - (Date.now() - t0)))
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !window.__studio.practice.captured, null, { timeout: 20000 })
  await wait(1200)
  const after = await at(), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  assert(before.now.name && after.now.name === before.now.name && Math.abs(after.now.t - before.now.t) <= 1 / before.fps + 1e-3, 'the clip or the time after the fight: ' + JSON.stringify([before.now, after.now]))
  assert(far(before.tip, after.tip) < 0.06 && far(before.tip.slice(3), after.tip.slice(3)) < 0.06, 'the pose after the fight: ' + JSON.stringify([before.tip, after.tip]))
  say('the clip, the time and the pose after 5 s of live control')

  // ---- about ----
  await show(page, 'ws:library')
  await page.locator('section[data-main="library"] [data-hook="card"]').first().click()
  await page.click('#studio [data-cmd="lib.place"]')
  await page.waitForFunction(() => window.__studio.vfx.placed().length === 1, null, { timeout: 30000 })
  await show(page, 'ws:animation')
  const shows = () => ev(() => window.__studio.vfx.placed().map((x) => x.shows))
  assert.deepEqual(await shows(), [true], 'the effect placed on HIYUKI')
  await show(page, 'ws:arena')
  assert.deepEqual(await shows(), [false], 'an effect of the item shows in the Phòng tập')
  await run(page, 'notes.open')
  const line = await ev(() => document.getElementById(document.querySelector('[data-dialog="note"]').getAttribute('aria-describedby')).textContent)
  await page.keyboard.press('Escape')
  assert(/^Phòng tập · Đấu thủ tạm/.test(line) && !/HIYUKI|Tacet|frame/.test(line), 'whom a note in the Phòng tập is about: ' + line)
  await page.close()
  say('a note there, and an effect placed on the item')

  // ---- asks ----
  const quiet = await browser.newPage({ viewport: { width: 1366, height: 768 } }), asked = requests(quiet)
  quiet.on('pageerror', (e) => errors.push(e.message))
  await quiet.goto(demoURL(base + 'studio?practice'))
  await quiet.waitForFunction(() => window.__studio?.practice?.captured, null, { timeout: 90000 })
  await quiet.waitForTimeout(600)
  const facts = () => quiet.evaluate(() => ({ ws: document.querySelector('#studio').dataset.ws, panels: ['browser', 'inspector', 'dock'].filter((p) => document.querySelector(`#studio > [data-ui="${p}"]`)?.checkVisibility()), held: window.__studio.practice.captured }))
  assert.deepEqual(await facts(), { ws: 'arena', panels: [], held: true }, '?practice')
  sound('the controls captured', await grid(quiet), 360, 7)
  await muteWorks(quiet, 'while the fight has the controls')
  assert.equal((await facts()).held, true, '#mute takes the controls from the fight')
  await quiet.keyboard.press('Escape')
  await quiet.waitForFunction(() => !window.__studio.practice.captured, null, { timeout: 15000 })
  await quiet.waitForTimeout(200)
  const left = await facts()
  assert(left.ws === 'arena' && left.panels.includes('inspector'), 'after Esc: ' + JSON.stringify(left))
  assert(asked.counts().studio > 0, 'the counter saw no studio chunk')
  assert.deepEqual([asked.of('library'), asked.of('vendor')], [[], []], 'the Phòng tập asked for library or vendor files')
  await quiet.close()
  const game = await browser.newPage({ viewport: { width: 1366, height: 768 } }), qa = requests(game)
  game.on('pageerror', (e) => errors.push(e.message))
  await game.goto(demoURL(base + '?qa'))
  await game.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await game.waitForTimeout(1000)
  assert.deepEqual([qa.of('library'), qa.of('vendor'), qa.of('studio')], [[], [], []], '?qa asked for library, vendor or studio files')
  await game.close()
  say('?practice, and what the Phòng tập and ?qa ask for')
}

async function trainingAxe() {
  await a11y({ open, outDir, errors, colorScheme, arena: true })
  const page = await open(1366, 768)
  await loadAxe(page)
  await show(page, 'ws:arena')
  const seen = []
  for (const ground of ['studio', 'neutral-grid:dark', 'ink-wash-stage', 'arena']) {
    await page.evaluate((g) => window.__studio.backdrop(g), ground)
    await page.waitForTimeout(700)
    seen.push(await page.evaluate(() => window.__studio.arena().key))
    const r = await axe(page)
    assert.deepEqual([r.bad.map((v) => `${v.id}: ${v.nodes[0]}`), r.contrastIncomplete], [[], []], 'axe on the ground ' + ground)
  }
  assert.equal(new Set(seen).size, 4, 'the grounds of the Phòng tập: ' + seen)
  await page.close()
  say('axe on four grounds, ' + colorScheme)
}

async function clips() {
  const page = await open(1366, 768), ev = (fn, arg) => page.evaluate(fn, arg), wait = (ms) => page.waitForTimeout(ms)
  // ---- boss: his clips are played by the fight's clock ----
  await show(page, 'ws:animation'); await choose(page, 'tacet')
  const row = () => ev(() => ({ clip: window.__studio.tl.clip, play: document.querySelector('#studio [data-act="play"]').getAttribute('aria-label'), off: ['back', 'play', 'fwd'].filter((a) => document.querySelector(`#studio [data-act="${a}"]`).disabled) }))
  const space = async () => { await ev(() => document.activeElement?.blur()); await page.keyboard.press('Space'); await wait(300) }
  const none = await row()
  await space()
  assert.deepEqual([none, await row()], [{ clip: null, play: 'Chạy', off: ['back', 'fwd'] }, { clip: 'Strike_Parry', play: 'Dừng', off: [] }], 'the transport with no clip chosen')
  // With Lặp on his clip goes round (its clock stops at the end, its name stays); a move of the move list plays its clip once
  // whatever Lặp says, or it would never be over.
  const rounds = (ms) => ev(async (ms) => {
    const end = performance.now() + ms
    let last = Infinity, n = 0
    while (performance.now() < end) {
      await new Promise(requestAnimationFrame)
      const t = window.__studio.now().t ?? Infinity
      if (t < last - 0.05) n++
      last = t
    }
    return n
  }, ms)
  await run(page, 'clip.play', 'Strike_Parry')
  const loop = [await ev(() => window.__studio.tl.loop), await rounds(4500)]
  await ev(() => void window.__studio.fx('parry')); await wait(100)
  const once = [await rounds(4500), (await row()).play]
  assert(loop[0] && loop[1] >= 3, 'the boss clip does not go round with Lặp on: ' + loop)
  assert(once[0] <= 1 && once[1] === 'Chạy', 'a move of the list goes round with the bar: ' + once)
  await page.close()
  const bare = await open(1366, 768)
  await show(bare, 'ws:animation'); await choose(bare, 'tacet')
  await show(bare, 'ws:library')
  await bare.locator('section[data-main="library"] [data-hook="card"]').first().click()
  await run(bare, 'lib.room')
  await bare.waitForFunction(() => /^vendor:/.test(window.__studio.tl.clip ?? ''), null, { timeout: 20000 })
  await show(bare, 'ws:animation'); await bare.waitForTimeout(500)
  const given = await bare.evaluate(() => window.__studio.tl.clip)
  await bare.evaluate(() => document.activeElement?.blur()); await bare.keyboard.press('Space'); await bare.waitForTimeout(300)
  assert.deepEqual([given, await bare.evaluate(() => window.__studio.tl.clip)], [null, 'Strike_Parry'], 'the row after an effect')
  say('the boss: no clip chosen, Lặp, a move once, the row after an effect')

  // ---- agent ----
  await run(bare, 'agent.window', true)
  const agent = (does, args) => bare.evaluate(([does, args]) => window.__studio.agent({ does, args }).then((r) => r.answer, (e) => e.message), [does, args])
  await choose(bare, 'hiyuki') // no clip of the boss is on the bar now
  assert.match(String(await agent('film', { item: 'tacet' })), /Name the "clip"/)
  const [swung, still] = [await agent('picture', { item: 'hiyuki', clip: 'HYK_H1', frame: 40, ground: 'light' }), await agent('picture', { item: 'hiyuki', clip: 'idle', frame: 5, ground: 'light' })]
  assert.deepEqual([swung.ground, /^dark, brought by the move itself/.test(swung.surroundings), still.surroundings], ['light', true, undefined], JSON.stringify([swung, still]))
  // What an agent may do with each command this project adds (apps/studio/agent/marks.ts), those of its rooms with the room open.
  const commands = new Set(), take = async () => { for (const id of await bare.evaluate(() => window.__studio.commands.list().map((c) => c.id))) commands.add(id) }
  await show(bare, 'ws:arena'); await take()
  await run(bare, 'vfx.room.open', 'huyet-hoa')
  await bare.waitForFunction(() => window.__studio.vfx.room()?.id === 'huyet-hoa', null, { timeout: 30000 }); await take()
  const cast = [...commands].find((id) => /^vfx\.cast\./.test(id) && id !== 'vfx.cast.close')
  await run(bare, cast)
  await bare.waitForFunction((id) => window.__studio.vfx.room()?.id === id, cast.slice(9), { timeout: 60000 }); await bare.waitForTimeout(500); await take()
  // Not room.prev and room.next: the library's own viewer, opened above, brings them, and they are the Studio's to mark.
  assert.deepEqual([...commands].filter((id) => !markOf(id) && !/^room\.(prev|next)$/.test(id)), [], 'commands without a mark in apps/studio/agent/marks.ts')
  const OWN = ['arena.ink', 'arena.legacy', 'room.rose.peak', 'room.rose.reset', 'room.cast.reset', 'room.cast.beat', 'room.cast.sfx', 'fight.reset']
  assert.deepEqual(OWN.filter((id) => !commands.has(id)), [], 'marks of commands that are gone')
  await bare.close()
  say('the agent: a film without a clip, a move that brings a dark sky, the marks of the project\'s own commands')

  // ---- buttons ----
  const all = await open(1366, 768), bad = new Set()
  for (const item of ['hiyuki', 'tacet', 'w:xuyen-vu']) {
    await all.evaluate((i) => window.__studio.choose(i), item); await all.waitForTimeout(600)
    for (const id of await all.evaluate(() => window.__studio.ui.list())) {
      await all.evaluate((id) => window.__studio.ui.show(id), id)
      for (const b of await unbound(all)) bad.add(`${item} ${id}: ${b}`)
    }
  }
  assert.deepEqual([...bad], [], 'buttons without a known command')
  await all.close()
  say('the buttons on three items')
  await takes()
}

/** The list of takes in Kỹ năng VFX: HIYUKI's clips as moves, with their parts and versions. */
async function takes() {
  const page = await open(1366, 768), report = {}
  await choose(page, 'hiyuki')
  const box = ['ws:vfx', 'Tìm chiêu HIYUKI…', '[data-hook="take"]', 'tử đoạn']
  await searchBox(page, report, box)
  await moveList(page, report)
  await wordsLeft(page, report, box, ['ws:vfx', 'iai', 'hồng nguyệt', 'hồng'])
  // Ctrl+K calls such a clip a move, first of what it finds, and plays it in Kỹ năng VFX.
  await show(page, 'ws:animation')
  await page.keyboard.press('Control+k')
  await page.locator('[data-dialog="palette"] input').fill('hong nguyet')
  const row = page.locator('[data-dialog="palette"] [data-hook="command-item"]:not([hidden])').first()
  await page.waitForFunction(() => document.querySelector('[data-dialog="palette"] [data-hook="command-item"]:not([hidden])')?.textContent.includes('Hồng Nguyệt'), null, { timeout: 30000 })
  const first = [await row.locator('[data-hook="command-label"]').textContent(), await row.textContent()]
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => window.__studio.vfx.active()?.name === 'Hồng Nguyệt', null, { timeout: 30000 })
  assert(first[0] === 'Hồng Nguyệt' && /Chiêu/.test(first[1]), '"hong nguyet": ' + first)
  assert.equal(await page.evaluate(() => document.querySelector('#studio').dataset.ws), 'vfx', '"hong nguyet" opens another workspace')
  await page.close()
  say('the takes: found by name, in view when chosen, a move for Ctrl+K')
}

async function screens() {
  const NAMES = 'Tạ Hồi Yến|Tuyết Mai|Xuyên Vũ|Tử Đoạn|Hồng Nguyệt|Tinh Liên|Hồng Tinh|Ngọc Liệt|Lôi Trảm|Thủy Trảm|Lôi Giáng|Ảnh Liệt|Hỏa Luân|Huyết Hoa|Thiên Lôi|Tứ Linh|Nguyệt Môn|Long Ấn|Tam Ấn|Cẩm Lý|Tiếng Việt'
  const read = async (lang, sizes) => {
    const r = await reader({ browser, base, errors, colorScheme, lang, item: 'hiyuki', names: NAMES }), { page } = r
    for (const size of sizes) {
      const [width, height] = size.split('x').map(Number)
      await page.setViewportSize({ width, height })
      await show(page, 'ws:arena')
      await r.look(size + ' the Phòng tập')
      if (lang === 'en' && size === sizes.at(-1)) r.barred.push(...(await axe(page)).bad.map((v) => `${size}: ${v.id}: ${v.nodes[0]}`))
      await r.tabs(size + ' the Phòng tập', 'inspector')
      await show(page, 'panel:dock')
      await r.tabs(size + ' the Phòng tập', 'dock')
    }
    // Hitstop stands in the tab Kiểm thử, in an inspector that a narrow window closes: asking for the tab opens it.
    await page.setViewportSize({ width: 1366, height: 768 })
    await r.toggles([['arena', 'tab:checks', 'arena.hitstop']])
    // HIYUKI's own tools stand under the clip list (shut in a window under 1280 px) while a combat clip or an R1 move is on
    // the bar.
    await show(page, 'ws:animation', 'dock:timeline') // the clips' marks with their names
    for (const clip of ['HYK_CHAIN_1', 'Hiyuki_Hoa_Luan']) {
      await run(page, 'clip.play', clip)
      await page.waitForFunction(() => [...document.querySelectorAll('#studio [data-hook="hiyuki-tools"]')].some((e) => e.checkVisibility()), null, { timeout: 20000 })
      await page.waitForTimeout(400)
      await r.look("HIYUKI's tools, " + clip)
    }
    await show(page, 'ws:vfx')
    await r.look("HIYUKI's moves")
    const joined = await page.evaluate(() => [...document.querySelectorAll('#studio [data-move]')].map((m) => [m.dataset.move, ...['[data-hook="move-parts"] > button', '[data-hook="move-versions"] > button'].map((q) => m.querySelectorAll(q).length)].join(' ')))
    await run(page, 'vfx.room.open', 'huyet-hoa')
    await page.waitForFunction(() => window.__studio.vfx.room()?.id === 'huyet-hoa', null, { timeout: 30000 })
    await page.waitForTimeout(700)
    await page.evaluate(() => document.querySelectorAll('#studio [data-hook="room-panel"] details').forEach((d) => (d.open = true)))
    await r.look('the room Huyết Hoa')
    if (lang === 'en') for (const [id, title] of await page.evaluate(() => window.__studio.commands.list().map((c) => [c.id, c.title + ' | ' + c.group]))) if (r.vietnamese(title)) r.foreign.set(title, 'the command ' + id)
    r.clean()
    say(`screens: ${lang}, ${r.views} views`)
    await page.context().close()
    return joined
  }
  const [en, vi] = await Promise.all([read('en', ['1024x700', '1366x768']), read('vi', ['1024x700'])])
  assert(vi.some((m) => /[1-9]\d* \d+$/.test(m)), 'no move has parts')
  assert.deepEqual(en, vi, 'the parts and versions of the moves differ between the languages')
}

try {
  await { training, 'training-axe': trainingAxe, clips, screens }[part]()
  assert.deepEqual(errors, [], 'page errors')
  console.log(`demo studio-ui ${part}: passed`)
} finally {
  await browser.close()
  await server.close()
}
process.exit(0)
