// Studio v3 W5: the Thư viện SFX workspace (apps/studio/sfx/), on a build served by vite preview (headless, muted,
// port 14283). The bars of docs/roadmap.md round W5:
//   list     every row of the sound registry (projects/studio-demo/content/audio/registry.ts: procedural slots and
//            extras, recorded files), every region of the Foley bank and every HIYUKI cue is a row (the truth is read
//            from the source modules, bundled in memory by esbuild)
//   uses     tests/sound-registry.mjs checks each registry row's uses against the file that plays it (Node)
//   lazy     the workspace's chunk is not asked for before the workspace opens, and is once it does; with a base build
//            as second argument, the gzip bytes of what `/` asks for first are compared (within 1 KB)
//   search   accents optional ("trung nhe" finds "Trúng nhẹ"); grouping by who plays a sound shows each "who" of the registry,
//            HIYUKI's cues and the moves no row names; a sound is found by its name in either language, on a page in either
//   measure  one slot measured twice gives the same numbers (waveform, spectrum, loudness), also a cue and a take of a
//            slot with variants; a Foley region, an extra and a cue measure to finite numbers; the main region draws them (UX12)
//   mute     with #mute on, "Nghe" plays nothing and the page says why; with it off it plays (Chrome --mute-audio)
//   keys     (UX12) arrows and Space alone: the next row is picked and heard, Space again stops it; Nghe ngay khi chọn
//            plays a sound as it is picked; Nghe như trong trận plays a combat slot and is off for a Foley region
//   volume   (UX12) the layer's sliders and number boxes set the mix; while muted a drag changes the level and the
//            sound stays off
//   level    (UX12) Mức phát of a combat slot: typed, kept by Lưu dự án (the run's only POST, to a throwaway store) and
//            there after a reload, which asks first while it is not saved; Ctrl+Z and Ctrl+Shift+Z move it, one drag being
//            one step, and name the sound when another is on screen; a Foley region has none; a clip's cue, a footstep and a recorded line have one (U4.7)
//   disk     `git status` is the same after the run, and the page sent no request other than GET but that save
//   node tests/studio-sfx.mjs <buildDir> [baseBuildDir]
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { buildDir, launch } from './lib/studio-page.mjs'

const USAGE = 'node tests/studio-sfx.mjs <buildDir> [baseBuildDir]'
const outDir = buildDir(USAGE, true)
const baseDir = process.argv[3]
const say = (...a) => console.log('[studio-sfx]', ...a)
const report = {}
const gitStatus = () => execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' })
const statusBefore = gitStatus()

// ---- truth, from the sources ----
// The three source modules bundled by esbuild into memory and imported from a data: URL (vite's SSR loader timed
// out on a busy machine).
let expected
{
  const { build } = await import('esbuild')
  const out = await build({
    stdin: {
      contents: [
        "export { SOUNDS } from './projects/studio-demo/content/audio/registry.ts'",
        "export { CUES } from './projects/studio-demo/content/characters/hiyuki-katana/sfx-cues.ts'",
      ].join('\n'),
      resolveDir: process.cwd(),
      loader: 'ts',
    },
    bundle: true,
    format: 'esm',
    platform: 'node',
    write: false,
    logLevel: 'error',
  })
  const { SOUNDS, CUES } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'))
  const regions = JSON.parse(readFileSync('projects/studio-demo/content/audio/foley-index.json', 'utf8'))
  const of = (source) => SOUNDS.filter((r) => r.source === source).map((r) => source + ':' + r.key)
  const slots = of('slot'), extras = of('extra'), recorded = of('recorded')
  expected = [...slots, ...extras, ...Object.keys(regions).map((k) => 'foley:' + k), ...CUES.map((c) => 'cue:' + c.id), ...recorded]
  report.truth = { slots: slots.length, extras: extras.length, foley: Object.keys(regions).length, cues: CUES.length, recorded: recorded.length, total: expected.length }
  say('sources:', JSON.stringify(report.truth))
}

// The workspace's chunk: the build file that registers sfx.pick (the search box runs it too, from the first chunk).
const assets = readdirSync(join(outDir, 'assets'))
const chunk = assets.filter((f) => f.endsWith('.js') && /\bid:\s*"sfx\.pick"/.test(readFileSync(join(outDir, 'assets', f), 'utf8')))
assert.equal(chunk.length, 1, 'the chunk that registers sfx.pick: ' + chunk.join(', '))
say('chunk:', chunk[0])

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14283, strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const errors = []
const methods = []
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()) })
  const asked = []
  page.on('request', (r) => {
    asked.push(new URL(r.url()).pathname)
    if (r.method() !== 'GET') methods.push(r.method() + ' ' + r.url())
  })
  await page.goto(demoURL(base))
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await page.evaluate(() => window.__studio.ready)
  await page.waitForTimeout(800)
  const v = (fn, arg) => page.evaluate(fn, arg)
  const run = (id, args) => v(([i, a]) => window.__studio.commands.run(i, a), [id, args])

  // ---- lazy ----
  const first = [...new Set(asked)]
  assert(!first.some((p) => p.endsWith('/' + chunk[0])), 'the SFX chunk was asked for before the workspace opened')
  if (baseDir) {
    const gz = (dir, p) => {
      const stem = p.replace(/^\/assets\//, '').replace(/-[\w-]{8}\.(js|css)$/, '')
      const f = readdirSync(join(dir, 'assets')).find((x) => x.replace(/-[\w-]{8}\.(js|css)$/, '') === stem && x.endsWith(p.slice(p.lastIndexOf('.'))))
      return f ? gzipSync(readFileSync(join(dir, 'assets', f))).length : 0
    }
    const code = first.filter((p) => /^\/assets\/.+\.(js|css)$/.test(p))
    const mine = code.reduce((a, p) => a + gz(outDir, p), 0)
    const theirs = code.reduce((a, p) => a + gz(baseDir, p), 0)
    report.firstLoad = { files: code.length, gzip: mine, base: theirs, delta: mine - theirs }
    say('first load:', code.length, 'JS and CSS files,', mine, 'B gzip; base', theirs, 'B; delta', mine - theirs, 'B')
    assert(Math.abs(mine - theirs) <= 1024, `first-load JS and CSS grew by ${mine - theirs} B gzip`)
  }
  await v(() => window.__studio.ui.show('panel:dock'))
  await v(() => window.__studio.ui.show('panel:inspector'))
  await v(() => window.__studio.ui.show('ws:sfx'))
  await page.waitForSelector('#studio [data-sfx]', { timeout: 30000 })
  await page.waitForTimeout(300)
  assert(asked.some((p) => p.endsWith('/' + chunk[0])), 'opening the workspace did not ask for its chunk')

  // ---- nothing chosen: with the list folded away (a window under 1280 px) the page leads to it, by the keys to its search
  const leads = () => v(() => ({ way: !!document.querySelector('#studio [data-hook="sfx-start"] [data-cmd="ui.show"]')?.checkVisibility(), list: !!document.querySelector('#studio [data-sfx]')?.checkVisibility() }))
  const settles = async (is, what) => {
    let now
    for (const end = Date.now() + 5000; Date.now() < end; await page.waitForTimeout(50)) if (JSON.stringify((now = await leads())) === JSON.stringify(is)) return
    assert.deepEqual(now, is, what)
  }
  await settles({ way: false, list: true }, 'a button to a list that is there')
  await page.setViewportSize({ width: 1093, height: 700 })
  await settles({ way: true, list: false }, 'no way to the list from the empty page')
  await page.locator('#studio [data-hook="sfx-start"] [data-cmd="ui.show"]').focus()
  await page.keyboard.press('Enter')
  await settles({ way: false, list: true }, 'the button does not open the list')
  await page.waitForFunction(() => document.activeElement?.dataset.hook === 'sfx-search', null, { timeout: 5000 })
  await page.setViewportSize({ width: 1920, height: 1080 })
  await settles({ way: false, list: true }, 'back in a wide window')

  // ---- list ----
  const ids = await v(() => [...new Set([...document.querySelectorAll('#studio [data-sfx]')].map((b) => b.dataset.sfx))])
  const missing = expected.filter((id) => !ids.includes(id)),
    extra = ids.filter((id) => !expected.includes(id))
  assert.deepEqual([missing, extra], [[], []], `rows missing ${missing.join(', ')}; rows not in the sources ${extra.join(', ')}`)
  assert(!ids.some((id) => /^slot:sfx_(rin_|eclipse_)/.test(id)), 'a Rin slot is listed')
  assert(await v(() => [...document.querySelectorAll('#studio [data-sfx]')].every((b) => b.dataset.cmd === 'sfx.pick')), 'a row runs no command')
  report.rows = ids.length
  say('list:', ids.length, 'sounds, all of the sources')

  // ---- search and groups ----
  const search = page.locator('#studio [data-hook="sfx-search"]')
  await search.fill('trung nhe')
  await page.waitForTimeout(100)
  const found = await v(() => [...document.querySelectorAll('#studio [data-sfx]')].map((b) => b.dataset.sfx))
  assert(found.includes('slot:sfx_hit_light') && found.length < ids.length, 'search "trung nhe": ' + found.join(', '))
  // A sound that is what was typed comes before the ones a move of that name only plays, the dodge's whoosh among them.
  await search.fill('chém')
  await page.waitForTimeout(100)
  const slash = await v(() => [...document.querySelectorAll('#studio [data-sfx]')].map((b) => [b.dataset.sfx, b.closest('[data-group]').querySelector('h3').textContent]))
  const named = slash.map(([, group]) => /chém/.test(group))
  assert(named[0] && slash.some(([id]) => id === 'slot:sfx_dodge_whoosh') && named.lastIndexOf(true) < named.indexOf(false), 'search "chém": ' + slash.map((s) => s[0]).join(', '))
  // By the words of either language, on a page in either, as in the VFX library.
  const inBoth = async (p) => {
    const box = p.locator('#studio [data-hook="sfx-search"]'), list = {}
    await box.focus()
    for (const pair of [['nhạc', 'music'], ['bước chân', 'footstep'], ['báo hiệu', 'warning'], ['kiếm', 'sword']]) {
      const got = []
      for (const q of pair) {
        await box.fill(q)
        const rows = () => p.locator('#studio [data-sfx]').evaluateAll((l) => l.map((b) => b.dataset.sfx))
        // The list is drawn a frame later; an English page brings the Vietnamese words as its box is used.
        for (let i = 0; i < 20; i++) if ((await p.waitForTimeout(150), (await rows()).length)) break
        got.push(await rows())
      }
      list[pair.join('/')] = [got[0].length, got[1].length, got[0].filter((id) => got[1].includes(id)).length]
    }
    return list
  }
  const english = await browser.newPage({ viewport: { width: 1366, height: 768 }, studioLang: 'en' })
  await english.goto(demoURL(base + '?ws=sfx'))
  await english.locator('#studio [data-sfx]').first().waitFor({ timeout: 90000 })
  report.both = { vi: await inBoth(page), en: await inBoth(english) }
  await english.close()
  say('by either language', JSON.stringify(report.both))
  for (const [lang, list] of Object.entries(report.both))
    for (const [pair, [vi, en, shared]] of Object.entries(list)) assert(vi && en && shared >= Math.min(vi, en) * 0.8, `${pair} on a page in ${lang} finds ${vi} and ${en} sounds, ${shared} of them the same`)
  await search.fill('')
  await page.selectOption('#studio [data-hook="sfx-groupby"] select', 'who')
  await page.waitForTimeout(100)
  const groups = await v(() => [...document.querySelectorAll('#studio [data-hook="sfx-group"]')].map((t) => t.textContent.replaceAll('\u00a0', ' ')))
  for (const who of ['HIYUKI', 'Tạ Hồi Yến', 'Mọi nhân vật', 'Giao diện', 'HIYUKI · Kiếm Iai', 'Chưa chiêu nào gọi'])
    assert(groups.some((g) => g.replace(/ \d+$/, '') === who), `groups by who: no "${who}" in ` + groups.join(' | '))
  await page.selectOption('#studio [data-hook="sfx-groupby"] select', 'source')
  await page.waitForTimeout(100)
  // A heading's count is in one column with the rows' "×2", on the title's first line.
  const counts = await v(() => {
    const end = (e) => Math.round(e.getBoundingClientRect().right)
    return {
      rows: [...new Set([...document.querySelectorAll('#studio [data-sfx]')].map((b) => b.lastElementChild).filter((n) => /^×\d+$/.test(n.textContent)).map(end))],
      heads: [...new Set([...document.querySelectorAll('#studio [data-hook="sfx-group"]')].map((t) => end(t.lastElementChild)))],
      low: [...document.querySelectorAll('#studio [data-hook="sfx-group"]')].filter((t) => t.lastElementChild.getBoundingClientRect().top - t.getBoundingClientRect().top > 12).map((t) => t.textContent),
    }
  })
  assert(counts.heads.length === 1 && counts.rows.length === 1 && Math.abs(counts.heads[0] - counts.rows[0]) <= 1 && !counts.low.length, 'the counts of the groups: ' + JSON.stringify(counts))
  report.search = { found: found.length, groupsByWho: groups }
  say('search: "trung nhe" leaves', found.length, '; by who:', groups.length, 'groups')

  // ---- measure ----
  await page.click('#studio [data-sfx="slot:sfx_hit_heavy"]')
  await page.waitForFunction(() => /Đo: /.test(document.querySelector('#studio [data-hook="sfx-measured"]')?.textContent ?? ''), null, { timeout: 30000 })
  const inspector = await v(() => document.querySelector('#studio [data-hook="sfx-facts"]').innerText)
  assert(/Trúng đòn nặng/.test(inspector) && inspector.includes('projects/studio-demo/content/practice/combat.ts'), 'the inspector does not show the moves of sfx_hit_heavy')
  assert(/punch\d|Đấm/.test(inspector), 'the inspector does not show the Foley regions sfx_hit_heavy mixes in')
  const t0 = Date.now()
  const a = await run('sfx.measure', { id: 'slot:sfx_hit_heavy', variant: 0 })
  const took = Date.now() - t0
  const b = await run('sfx.measure', { id: 'slot:sfx_hit_heavy', variant: 0 })
  assert.deepEqual(b, a, 'sfx_hit_heavy measured twice gives different numbers')
  for (const k of ['peakDb', 'rmsDb', 'loudest100Db', 'lufs', 'momentaryMax', 'centroidHz', 'rolloffHz']) assert(Number.isFinite(a[k]), `${k} is ${a[k]}`)
  assert(a.peakDb <= 0.5 && a.seconds > 0.05 && a.spectrum.length === 64 && a.wave.max.length === 480, 'implausible numbers: ' + JSON.stringify({ ...a, wave: undefined, spectrum: undefined }))
  assert(a.spectrum.some((x) => x === 0), 'the spectrum has no band at 0 dB')
  const take = await run('sfx.measure', { id: 'slot:sfx_hit_heavy', variant: 2 })
  assert.notDeepEqual(take.wave, a.wave, 'take 3 of sfx_hit_heavy is take 1')
  const cue1 = await run('sfx.measure', 'cue:iai-boom'),
    cue2 = await run('sfx.measure', 'cue:iai-boom')
  assert.deepEqual(cue2, cue1, 'cue iai-boom measured twice gives different numbers')
  const others = {}
  for (const id of ['foley:blade0', 'extra:step', 'extra:rise', 'cue:cut1', 'recorded:hiyuki-combat-parry']) {
    const m = await run('sfx.measure', id)
    assert(Number.isFinite(m.peakDb) && Number.isFinite(m.lufs) && m.seconds > 0, id + ': ' + JSON.stringify({ ...m, wave: undefined, spectrum: undefined }))
    others[id] = { seconds: m.seconds, peakDb: m.peakDb, lufs: m.lufs, centroidHz: m.centroidHz }
  }
  // The main region shows the last sound picked, drawn.
  await page.click('#studio [data-sfx="slot:sfx_parry_clang"]')
  await page.waitForFunction(() => /Đỡ đòn/.test(document.querySelector('#studio [data-hook="sfx-measured"]')?.textContent ?? ''), null, { timeout: 30000 })
  await page.waitForTimeout(200)
  const drawn = await v(() =>
    [...document.querySelectorAll('#studio [data-hook="sfx-canvas"]')].map((c) => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
      let n = 0
      for (let i = 3; i < d.length; i += 4) if (d[i]) n++
      return n
    }),
  )
  assert(drawn.length === 2 && drawn.every((n) => n > 100), 'the waveform and spectrum are not drawn: ' + drawn)
  // The plots sit in their box (the game's full-screen canvas rule must not reach them) and leave the top bar clickable.
  const placed = await v(() => {
    const plots = document.querySelector('#studio [data-hook="sfx-plots"]').getBoundingClientRect()
    const inside = [...document.querySelectorAll('#studio [data-hook="sfx-canvas"]')].every((c) => {
      const r = c.getBoundingClientRect()
      return r.top >= plots.top - 1 && r.bottom <= plots.bottom + 1 && r.height > 40
    })
    const m = document.querySelector('#mute').getBoundingClientRect()
    return { inside, muteOnTop: document.elementFromPoint(m.x + m.width / 2, m.y + m.height / 2)?.closest('#mute') !== null }
  })
  assert(placed.inside && placed.muteOnTop, 'the plots leave their box: ' + JSON.stringify(placed))
  const rowsShown = await v(() => document.querySelectorAll('#studio [data-hook="sfx-numbers"] tr').length)
  assert.equal(rowsShown, 11, 'the numbers table')
  // The foley region shows the sounds that use it.
  await page.click('#studio [data-sfx="foley:punch0"]')
  await page.waitForFunction(() => document.querySelectorAll('#studio [data-hook="sfx-uses"] [data-hook="sfx-link"]').length > 0, null, { timeout: 30000 })
  const users = await v(() => [...document.querySelectorAll('#studio [data-hook="sfx-uses"] [data-hook="sfx-link"]')].map((b) => b.dataset.cmd === 'sfx.pick' && b.textContent))
  assert(users.includes('Trúng nặng'), 'punch0 is not shown as used by Trúng nặng: ' + users)
  report.measure = { hitHeavy: { ...a, wave: undefined, spectrum: undefined }, ms: took, iaiBoom: { lufs: cue1.lufs, peakDb: cue1.peakDb }, others, punch0Users: users }
  say('measure: sfx_hit_heavy', a.seconds, 's, peak', a.peakDb, 'dBFS,', a.lufs, 'LUFS, centroid', a.centroidHz, 'Hz in', took, 'ms; same twice; cue iai-boom same twice')

  // ---- mute ----
  await page.click('#studio [data-sfx="slot:sfx_hit_light"]')
  // On this tall screen the two pictures take the height there is: 86 px stood empty under each. The dock opened and closed
  // gives and takes some of it.
  const plots = () => v(() => [...document.querySelectorAll('#studio [data-hook="sfx-plots"] figure')].map((f) => { const c = f.querySelector('canvas'), k = c.getBoundingClientRect(); return { empty: Math.round(f.getBoundingClientRect().bottom - k.bottom), tall: Math.round(k.height), drawn: Math.round(c.height / devicePixelRatio) } }))
  report.plots = { before: await plots() }
  await v(() => window.__studio.ui.toggle('panel:dock'))
  await page.waitForTimeout(400)
  report.plots.after = await plots()
  await v(() => window.__studio.ui.toggle('panel:dock'))
  await page.waitForTimeout(400)
  report.plots.back = await plots()
  const all = Object.values(report.plots).flat()
  assert(all.every((x) => x.empty <= 1 && x.tall === x.drawn), 'room left under the pictures of a sound, or a picture not drawn anew: ' + JSON.stringify(report.plots))
  assert(report.plots.before[0].tall !== report.plots.after[0].tall && report.plots.back[0].tall === report.plots.before[0].tall, 'the waveform keeps its height when the dock opens: ' + JSON.stringify(report.plots))
  // Its spreads are percents, written as everywhere: no space before the sign.
  report.percents = await v(() => document.querySelector('#studio [data-pane="sound"]').innerText.match(/[\d.]+\s?%/g))
  assert(report.percents?.length > 1 && report.percents.every((x) => !/\s/.test(x)), 'percents of a sound: ' + JSON.stringify(report.percents))
  const engineMuted = () => v(() => window.__studio.commands.run('sfx.stop').then(() => document.querySelector('#studio [data-hook="sfx-stage"] [data-hook="sfx-note"][role="status"]').textContent))
  const wasMuted = (await engineMuted()) !== ''
  if (!wasMuted) await page.click('#mute')
  await page.waitForTimeout(100)
  assert.equal(await run('sfx.play'), false, 'Nghe played with #mute on')
  assert.match(await engineMuted(), /tắt tiếng/, 'the page does not say the sound is muted')
  await page.click('#mute')
  await page.waitForTimeout(100)
  assert.equal(await engineMuted(), '', 'the mute note stays after #mute is off')
  assert.equal(await run('sfx.play'), true, 'Nghe did not play with #mute off')
  await run('sfx.stop')

  // ---- keys (UX12) ----
  const playing = () => v(() => !document.querySelector('#studio [data-hook="sfx-playhead"]').hidden)
  const sound = () => v(() => document.querySelector('#studio [data-hook="sfx-title"]').textContent)
  await page.locator('#studio [data-sfx="extra:rise"]').focus()
  await page.keyboard.press('Space')
  await page.waitForFunction(() => !document.querySelector('#studio [data-hook="sfx-playhead"]').hidden, null, { timeout: 10000 })
  const one = await sound()
  await page.keyboard.press('Space')
  await page.waitForFunction(() => document.querySelector('#studio [data-hook="sfx-playhead"]').hidden, null, { timeout: 5000 })
  await page.keyboard.press('ArrowDown')
  assert.equal(await sound(), one, 'an arrow alone changed the picked sound')
  await page.keyboard.press('Space')
  await page.waitForFunction((t) => document.querySelector('#studio [data-hook="sfx-title"]').textContent !== t, one, { timeout: 10000 })
  await run('sfx.stop')
  await run('sfx.auto', true)
  await page.click('#studio [data-sfx="slot:sfx_hit_heavy"]')
  await page.waitForFunction(() => !document.querySelector('#studio [data-hook="sfx-playhead"]').hidden, null, { timeout: 10000 })
  await run('sfx.auto', false)
  await run('sfx.stop')
  assert.equal(await playing(), false, 'Dừng leaves the playing line')
  // After a click the stage has the focus: Space is the sound's there too.
  await page.keyboard.press('Space')
  await page.waitForFunction(() => !document.querySelector('#studio [data-hook="sfx-playhead"]').hidden, null, { timeout: 10000 })
  await run('sfx.stop')
  assert.equal(await run('sfx.perform'), true, 'Nghe như trong trận did not play sfx_hit_heavy')
  await run('sfx.stop')
  // Space stops that way of listening too: it stopped it and played the original over again. Once it is over, Space plays.
  await page.click('#studio [data-sfx="slot:sfx_parry_clang"]')
  await page.waitForFunction(() => /Đỡ đòn/.test(document.querySelector('#studio [data-hook="sfx-measured"]').textContent), null, { timeout: 10000 })
  await v(() => { window.__plays = 0; const S = AudioBufferSourceNode.prototype, start = S.start; S.start = function (...a) { window.__plays++; return start.apply(this, a) } })
  await run('sfx.perform')
  await page.keyboard.press('Space')
  await page.waitForTimeout(300)
  assert.deepEqual([await v(() => window.__plays), await playing()], [1, false], 'Space while the sound of the fight plays: another one started')
  await page.keyboard.press('Space')
  await page.waitForFunction(() => !document.querySelector('#studio [data-hook="sfx-playhead"]').hidden, null, { timeout: 10000 })
  await run('sfx.stop')
  await page.click('#studio [data-sfx="foley:punch0"]')
  assert.equal(await v(() => window.__studio.commands.list().find((c) => c.id === 'sfx.perform').enabled), false, 'Nghe như trong trận is on for a Foley region')
  assert(await page.locator('#studio [data-cmd="sfx.perform"]').isHidden(), 'Nghe như trong trận shows for a Foley region')
  say('keys: Space picks, plays and stops from the list and the stage; auto and as in the fight work')

  // ---- volume (UX12) ----
  const mix = () => v(() => JSON.parse(localStorage.getItem('vesper_audio_mix_v1') || '{}'))
  const muteTo = async (on) => { if (((await mix()).muted === true) !== on) await page.click('#mute') }
  await muteTo(true)
  await v(() => window.__studio.ui.show('panel:audio'))
  const box = (name) => page.locator(`#studio [data-hook="control-range"]:has(label:text-is("${name}")) input[type="number"]`)
  const levels = {}
  for (const [name, bus, value] of [['Tổng', 'master', '61'], ['Hiệu ứng', 'sfx', '52'], ['Lời thoại', 'voice', '43'], ['Nhạc', 'music', '34']]) {
    await box(name).fill(value)
    await box(name).press('Enter')
    levels[bus] = (await mix())[bus]
  }
  assert.deepEqual(levels, { master: 0.61, sfx: 0.52, voice: 0.43, music: 0.34 }, 'the number boxes: ' + JSON.stringify(levels))
  const range = page.locator('#studio [data-hook="control-range"] input[type="range"]').first()
  await range.focus()
  await page.keyboard.press('ArrowRight')
  const dragged = await mix()
  assert(dragged.master > 0.61 && dragged.muted === true, 'moving Tổng while muted: ' + JSON.stringify(dragged))
  report.volume = { levels, dragged }
  say('volume: four levels by number; moving Tổng while muted leaves it muted')
  await run('ui.toggle', 'panel:audio')
  await muteTo(wasMuted)
  report.mute = { wasMuted }
  say('mute: Nghe silent and explained with #mute on, plays with it off (Chrome --mute-audio)')

  // ---- level (UX12) ----
  assert.deepEqual(methods, [], 'requests other than GET before any save: ' + methods.join(', '))
  const row = page.locator('#studio [data-hook="sfx-level"]')
  const levelBox = row.locator('input[type="number"]')
  assert(await row.isHidden(), 'a Foley region has a project level')
  const pickHeavy = () => page.click('#studio [data-sfx="slot:sfx_hit_heavy"]')
  await pickHeavy()
  await row.waitFor({ state: 'visible', timeout: 10000 })
  assert.equal(await levelBox.inputValue(), '100')
  await levelBox.fill('140')
  await levelBox.press('Enter')
  // The line says whose level is not saved: this sound's needs no name, another's is named; back at the saved level, nothing is.
  const line = () => row.locator('[role="status"]').textContent()
  assert.equal(await line(), 'Chưa lưu')
  await page.click('#studio [data-sfx="slot:sfx_hit_light"]')
  await page.waitForFunction(() => document.querySelector('#studio [data-hook="sfx-level"] input[type="number"]').value === '100', null, { timeout: 5000 })
  assert.equal(await line(), 'Chưa lưu: Trúng nặng', 'beside a sound that was not changed')
  await levelBox.fill('90'); await levelBox.press('Enter')
  assert.equal(await line(), 'Chưa lưu: Trúng nặng, Trúng nhẹ')
  await levelBox.fill('100'); await levelBox.press('Enter')
  assert.equal(await line(), 'Chưa lưu: Trúng nặng', 'a level typed back to the saved one')
  // Ctrl+Z: the level, the line, the button and the message; the step of a sound that is not on screen names it.
  const press = async (keys) => {
    await page.keyboard.press(keys)
    await page.waitForTimeout(100)
    return [await levelBox.inputValue(), await line(), await row.locator('button').isEnabled(), await v(() => [...document.querySelectorAll('[data-hook="toast"] span')].at(-1)?.textContent)]
  }
  await page.click('#studio [data-sfx="slot:sfx_hit_light"]') // The focus leaves the number box, which has a Ctrl+Z of its own.
  assert.deepEqual(await press('Control+z'), ['90', 'Chưa lưu: Trúng nặng, Trúng nhẹ', true, 'Đã hoàn tác: Mức phát của Trúng nhẹ'])
  assert.deepEqual(await press('Control+z'), ['100', 'Chưa lưu: Trúng nặng', true, 'Đã hoàn tác: Mức phát của Trúng nhẹ'])
  assert.deepEqual(await press('Control+z'), ['100', '', false, 'Đã hoàn tác: Mức phát của Trúng nặng'], 'an undo while another sound is on screen')
  assert.deepEqual(await press('Control+Shift+z'), ['100', 'Chưa lưu: Trúng nặng', true, 'Đã làm lại: Mức phát của Trúng nặng'])
  await pickHeavy()
  await page.waitForFunction(() => document.querySelector('#studio [data-hook="sfx-level"] input[type="number"]').value === '140', null, { timeout: 5000 })
  const slide = await row.locator('input[type="range"]').boundingBox()
  await page.mouse.move(slide.x + slide.width * 0.7, slide.y + slide.height / 2)
  await page.mouse.down()
  for (let x = 0.65; x > 0.2; x -= 0.05) await page.mouse.move(slide.x + slide.width * x, slide.y + slide.height / 2)
  await page.mouse.up()
  assert(+(await levelBox.inputValue()) < 80, 'the drag: ' + (await levelBox.inputValue()))
  assert.deepEqual(await press('Control+z'), ['140', 'Chưa lưu', true, 'Đã hoàn tác: Mức phát của Trúng nặng'], 'a drag of the slider is one step')
  // Not saved: a reload asks first, and staying keeps the level. Once it is saved the reload below goes at once.
  const leaving = []
  const answer = (d) => (leaving.push(d.type()), leaving.length > 1 ? d.accept() : d.dismiss())
  page.on('dialog', answer)
  await v(() => setTimeout(() => location.reload(), 0))
  await page.waitForTimeout(1200)
  assert.deepEqual([leaving, await levelBox.inputValue()], [['beforeunload'], '140'], 'a reload with a level not saved')
  await row.locator('button').click()
  await page.waitForFunction(() => /Đã lưu/.test(document.querySelector('#studio [data-hook="sfx-level"] [role="status"]').textContent), null, { timeout: 15000 })
  assert(methods.length === 1 && /^POST .*\/editor$/.test(methods[0]), 'the save: ' + methods.join(', '))
  // An undo after a save leaves the project as saved: the level is not saved again until the button.
  assert.deepEqual((await press('Control+z')).slice(0, 3), ['100', 'Chưa lưu', true], 'an undo after a save')
  assert.deepEqual((await press('Control+Shift+z')).slice(0, 3), ['140', '', false], 'back at the saved level')
  await page.reload()
  assert.equal(leaving.length, 1, 'a reload asks though the level is saved')
  page.off('dialog', answer)
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await page.evaluate(() => window.__studio.ready)
  await v(() => window.__studio.ui.show('ws:sfx'))
  await page.waitForSelector('#studio [data-sfx]', { timeout: 30000 })
  await pickHeavy()
  await row.waitFor({ state: 'visible', timeout: 10000 })
  assert.equal(await levelBox.inputValue(), '140', 'the level after a reload')
  // U4.7: a clip's cue, a footstep and a recorded line have a level too (every play path applies it)
  for (const id of ['cue:cut1-air', 'extra:step', 'recorded:hiyuki-combat-parry']) {
    await page.click(`#studio [data-sfx="${id}"]`)
    await row.waitFor({ state: 'visible', timeout: 10000 })
    assert.equal(await levelBox.inputValue(), '100', id + ': its level')
  }
  methods.length = 0
  report.level = 140
  say('level: 140 % typed, undone and redone, saved and there after a reload')
  await page.close()

  // ---- the foley bank does not come ----
  // Why, with a button; once the file is there the button measures the sound, with no reload, and the focus is on Nghe.
  const cut = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  let down = true
  await cut.route(/foley-bank.*\.wav/, (r) => (down ? r.fulfill({ status: 503, body: '' }) : r.continue()))
  await cut.goto(demoURL(base))
  await cut.waitForFunction(() => window.__studio?.ready, null, { timeout: 90000 })
  await cut.evaluate(() => window.__studio.ready)
  await cut.evaluate(() => window.__studio.ui.show('ws:sfx'))
  await cut.click('#studio [data-sfx="recorded:hiyuki-combat-parry"]')
  await cut.waitForFunction(() => document.querySelectorAll('#studio [data-hook="sfx-numbers"] tr').length > 3, null, { timeout: 20000 })
  await cut.click('#studio [data-sfx="foley:punch0"]')
  const told = cut.locator('#studio [data-hook="sfx-fail"]')
  await told.locator('p').waitFor({ timeout: 10000 })
  assert.equal(await told.locator('p').textContent(), 'Không đo được: kho foley chưa tải được')
  assert.deepEqual(await cut.evaluate(() => {
    const q = (hook) => document.querySelector(`#studio [data-hook="${hook}"]`), wave = q('sfx-canvas')
    return [q('sfx-fail').getBoundingClientRect().bottom <= q('sfx-plots').getBoundingClientRect().top, q('sfx-numbers').childElementCount, wave.getContext('2d').getImageData(0, 0, wave.width, wave.height).data.some(Boolean)]
  }), [true, 0, false], 'over the plots, with nothing of the sound before it')
  if (process.env.SHOTS) await cut.screenshot({ path: join(outDir, 'sfx-no-foley.png') })
  await told.locator('button').focus()
  await cut.keyboard.press('Enter')
  await told.locator('button').waitFor({ timeout: 10000 }) // still down: told again
  down = false
  await told.locator('button').focus()
  await cut.keyboard.press('Enter')
  await cut.waitForFunction(() => /^Đo: /.test(document.querySelector('#studio [data-hook="sfx-measured"]').textContent), null, { timeout: 20000 })
  assert.equal(await cut.evaluate(() => document.activeElement.dataset.cmd), 'sfx.play', 'the focus after Thử lại')
  assert.equal(await told.textContent(), '', 'the message stays after the sound came')
  await cut.close()
  say('foley: a bank that does not come is told, and Thử lại gets it')
} finally {
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
}

// ---- disk ----
assert.deepEqual(methods, [], 'requests other than GET: ' + methods.join(', '))
assert.equal(gitStatus(), statusBefore, 'the run changed files in the working tree')
assert.deepEqual(errors, [], 'page errors: ' + errors.join(' | '))
report.disk = { methods: methods.length, gitStatusSame: true }
writeFileSync(join(outDir, 'studio-sfx.json'), JSON.stringify(report, null, 2))
say('PASS · git status unchanged, only GET requests; wrote', join(outDir, 'studio-sfx.json'))
