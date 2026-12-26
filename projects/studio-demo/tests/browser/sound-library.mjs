// The sounds of Studio Demo in the Thư viện SFX (apps/studio/sfx/), on a build served by vite preview (headless, muted, port
// 14379). What the library does with any project's sounds is proven on harbour in tests/studio-sfx.mjs.
//   list     every row of the sound registry (content/audio/registry.ts: procedural slots and extras, recorded files), every
//            region of the Foley bank and every HIYUKI cue is a row (the truth is read from the source modules, bundled in
//            memory by esbuild); no Rin slot. projects/studio-demo's sound-registry test checks each row's uses (Node)
//   search   its sounds are found by the words of either language; by who plays them the groups are its characters, HIYUKI's cues
//            and the moves no row names
//   measure  a cue measured twice gives the same numbers; a Foley region, extras, a cue and a recorded line measure to finite
//            ones; a slot names the Foley regions it mixes in and a region the slots; the spreads of a slot are percents
//   volume   (UX12) the four levels of the project's mix by number; while muted a drag changes the level and the sound stays off
//   level    (U4.7) a clip's cue, a footstep and a recorded line have a level of their own, a Foley region has none and no
//            Nghe như trong trận
//   bank     the Foley bank does not come: the page says so, and Thử lại gets it
//   node projects/studio-demo/tests/browser/sound-library.mjs <buildDir>
import { demoURL } from '../../../../tests/lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildDir, launch } from '../../../../tests/lib/studio-page.mjs'

const outDir = buildDir('node projects/studio-demo/tests/browser/sound-library.mjs <buildDir>', true)
const say = (...a) => console.log('[sound-library]', ...a)

const { build } = await import('esbuild')
const out = await build({
  stdin: { contents: "export { SOUNDS } from './content/audio/registry.ts'\nexport { CUES } from './content/characters/hiyuki-katana/sfx-cues.ts'", resolveDir: 'projects/studio-demo', loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error',
})
const { SOUNDS, CUES } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'))
const regions = Object.keys(JSON.parse(readFileSync('projects/studio-demo/content/audio/foley-index.json', 'utf8')))
const of = (source) => SOUNDS.filter((r) => r.source === source).map((r) => source + ':' + r.key)
const truth = { slots: of('slot'), extras: of('extra'), foley: regions.map((k) => 'foley:' + k), cues: CUES.map((c) => 'cue:' + c.id), recorded: of('recorded') }
for (const [kind, ids] of Object.entries(truth)) assert(ids.length, 'no ' + kind + ' in the sources')
const expected = Object.values(truth).flat()

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14379, strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const errors = []
const open = async () => {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  page.on('pageerror', (e) => errors.push(e.message))
  return page
}
const show = async (page) => {
  await page.goto(demoURL(base + '?ws=sfx'))
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 90000 })
  await page.evaluate(() => window.__studio.ready)
  await page.waitForSelector('#studio [data-sfx]', { timeout: 30000 })
}
try {
  const page = await open()
  await show(page)
  const v = (fn, arg) => page.evaluate(fn, arg)
  const run = (id, args) => v(([i, a]) => window.__studio.commands.run(i, a), [id, args])
  const rows = () => v(() => [...new Set([...document.querySelectorAll('#studio [data-sfx]')].map((b) => b.dataset.sfx))])
  const pick = async (id, name) => {
    await page.click(`#studio [data-sfx="${id}"]`)
    await page.waitForFunction((n) => new RegExp('^Đo: ' + n).test(document.querySelector('#studio [data-hook="sfx-measured"]')?.textContent ?? ''), name, { timeout: 30000 })
  }

  // ---- list ----
  const ids = await rows()
  assert.deepEqual([expected.filter((id) => !ids.includes(id)), ids.filter((id) => !expected.includes(id))], [[], []], 'rows missing; rows not in the sources')
  assert(!ids.some((id) => /^slot:sfx_(rin_|eclipse_)/.test(id)), 'a Rin slot is listed')
  say('list:', JSON.stringify(Object.fromEntries(Object.entries(truth).map(([k, l]) => [k, l.length]))))

  // ---- search ----
  const search = page.locator('#studio [data-hook="sfx-search"]')
  await search.focus()
  for (const [vi, en] of [['nhạc', 'music'], ['bước chân', 'footstep'], ['báo hiệu', 'warning'], ['kiếm', 'sword']]) {
    const got = []
    for (const q of [vi, en]) {
      await search.fill(q)
      for (let i = 0; i < 20; i++) if ((await page.waitForTimeout(150), (await rows()).length)) break
      got.push(await rows())
    }
    const shared = got[0].filter((id) => got[1].includes(id)).length
    assert(got[0].length && got[1].length && shared >= Math.min(got[0].length, got[1].length) * 0.8, `${vi} and ${en} find ${got[0].length} and ${got[1].length} sounds, ${shared} of them the same`)
  }
  await search.fill('')
  await page.selectOption('#studio [data-hook="sfx-groupby"] select', 'who')
  await page.waitForTimeout(100)
  const groups = await v(() => [...document.querySelectorAll('#studio [data-hook="sfx-group"]')].map((t) => t.textContent.replaceAll('\u00a0', ' ').replace(/ \d+$/, '')))
  for (const who of ['HIYUKI', 'Tạ Hồi Yến', 'Mọi nhân vật', 'Giao diện', 'HIYUKI · Kiếm Iai', 'Chưa chiêu nào gọi']) assert(groups.includes(who), `groups by who: no "${who}" in ` + groups.join(' | '))
  assert.equal(groups.at(-1), 'Chưa chiêu nào gọi', 'the sounds no move names stand last')
  await page.selectOption('#studio [data-hook="sfx-groupby"] select', 'source')
  say('search: by either language; by who', groups.length, 'groups')

  // ---- measure ----
  await pick('slot:sfx_hit_heavy', 'Trúng nặng')
  const facts = await v(() => document.querySelector('#studio [data-hook="sfx-facts"]').innerText)
  assert(/Trúng đòn nặng/.test(facts) && facts.includes('projects/studio-demo/content/practice/combat.ts'), 'the inspector does not show the moves of sfx_hit_heavy')
  assert(/punch\d|Đấm/.test(facts), 'the inspector does not show the Foley regions sfx_hit_heavy mixes in')
  const cue = await run('sfx.measure', 'cue:iai-boom')
  assert.deepEqual(await run('sfx.measure', 'cue:iai-boom'), cue, 'cue iai-boom measured twice gives different numbers')
  for (const id of ['foley:blade0', 'extra:step', 'extra:rise', 'cue:cut1', 'recorded:hiyuki-combat-parry']) {
    const m = await run('sfx.measure', id)
    assert(Number.isFinite(m.peakDb) && Number.isFinite(m.lufs) && m.seconds > 0, id + ': ' + JSON.stringify({ ...m, wave: undefined, spectrum: undefined }))
  }
  await pick('slot:sfx_hit_light', 'Trúng nhẹ')
  // Its spreads are percents, written as everywhere: no space before the sign.
  const percents = await v(() => document.querySelector('#studio [data-pane="sound"]').innerText.match(/[\d.]+\s?%/g))
  assert(percents?.length > 1 && percents.every((x) => !/\s/.test(x)), 'percents of a sound: ' + JSON.stringify(percents))
  await page.click('#studio [data-sfx="foley:punch0"]')
  await page.waitForFunction(() => document.querySelectorAll('#studio [data-hook="sfx-uses"] [data-hook="sfx-link"]').length > 0, null, { timeout: 30000 })
  const users = await v(() => [...document.querySelectorAll('#studio [data-hook="sfx-uses"] [data-hook="sfx-link"]')].map((b) => b.textContent))
  assert(users.includes('Trúng nặng'), 'punch0 is not shown as used by Trúng nặng: ' + users)
  say('measure: a cue twice the same; punch0 is used by', users.length)

  // ---- level ----
  const row = page.locator('#studio [data-hook="sfx-level"]')
  assert(await row.isHidden(), 'a Foley region has a project level')
  assert.equal(await v(() => window.__studio.commands.list().find((c) => c.id === 'sfx.perform').enabled), false, 'Nghe như trong trận is on for a Foley region')
  for (const id of ['cue:cut1-air', 'extra:step', 'recorded:hiyuki-combat-parry']) {
    await page.click(`#studio [data-sfx="${id}"]`)
    await row.waitFor({ state: 'visible', timeout: 10000 })
    assert.equal(await row.locator('input[type="number"]').inputValue(), '100', id + ': its level')
  }
  say('level: a cue, a footstep and a recorded line have one, a Foley region none')

  // ---- volume ----
  const mix = () => v(() => JSON.parse(localStorage.getItem('vesper_audio_mix_v1') || '{}'))
  if ((await mix()).muted !== true) await page.click('#mute')
  await v(() => window.__studio.ui.show('panel:audio'))
  const levels = {}
  for (const [name, bus, value] of [['Tổng', 'master', '61'], ['Hiệu ứng', 'sfx', '52'], ['Lời thoại', 'voice', '43'], ['Nhạc', 'music', '34']]) {
    const box = page.locator(`#studio [data-hook="control-range"]:has(label:text-is("${name}")) input[type="number"]`)
    await box.fill(value)
    await box.press('Enter')
    levels[bus] = (await mix())[bus]
  }
  assert.deepEqual(levels, { master: 0.61, sfx: 0.52, voice: 0.43, music: 0.34 }, 'the number boxes: ' + JSON.stringify(levels))
  await page.locator('#studio [data-hook="control-range"] input[type="range"]').first().focus()
  await page.keyboard.press('ArrowRight')
  const dragged = await mix()
  assert(dragged.master > 0.61 && dragged.muted === true, 'moving Tổng while muted: ' + JSON.stringify(dragged))
  say('volume: four levels by number; moving Tổng while muted leaves it muted')
  await page.close()

  // ---- the foley bank does not come ----
  const cut = await open()
  let down = true
  await cut.route(/foley-bank.*\.wav/, (r) => (down ? r.fulfill({ status: 503, body: '' }) : r.continue()))
  await show(cut)
  await cut.click('#studio [data-sfx="foley:punch0"]')
  const told = cut.locator('#studio [data-hook="sfx-fail"]')
  await told.locator('p').waitFor({ timeout: 10000 })
  assert.equal(await told.locator('p').textContent(), 'Không đo được: kho foley chưa tải được')
  await told.locator('button').click()
  await told.locator('button').waitFor({ timeout: 10000 }) // still down: told again
  down = false
  await told.locator('button').click()
  await cut.waitForFunction(() => /^Đo: /.test(document.querySelector('#studio [data-hook="sfx-measured"]').textContent), null, { timeout: 20000 })
  assert.equal(await told.textContent(), '', 'the message stays after the bank came')
  say('bank: told when it does not come, and Thử lại gets it')
  assert.deepEqual(errors, [], 'page errors: ' + errors.join(' | '))
  say('all good')
} finally {
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
}
process.exit(0)
