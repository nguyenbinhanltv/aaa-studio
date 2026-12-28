// Studio v3 S0: the sweep (findings and owners in docs/research/studio-audit.md); blocking in
// the gate since F1. Opens every __studio.ui.list() target and each floating layer in each workspace, chooses every
// item in the tree, runs every safe command of the Ctrl+K palette (those without an argument, and since F1 each choice
// of those with one), and records the start-up timeline. Logs page errors, console errors, HTTP >= 400, commands that
// throw or still run after 25 s, a floating layer under something, a panel's canvas painting outside its panel, where
// the old game shows (its HUD, its panel, its words) outside the Phòng tập, and any step over 15 s (recorded only).
// Headless and muted. Writes nothing under apps/, packages/, projects/ or public/; notes, QA bundles and VFX dossiers go to temp folders.
// sweep({ item, legacy, usage }): a test gives the item its panels are tried over, the words of an old game that must not
// show (none by default), and its own name; the rest are the words after it: <buildDir> [record|strict] [part...]
// [--shots <dir>] [--out <file.json>]. tests/studio-sweep.mjs sweeps harbour; a package sweeps itself from its own tests.
//   parts: boot ui items commands controls (the default), controls: every slider, list, switch and command button shown in
//          the panels, moved and put back, or pressed once, with the argument its panel gives it; shots (one picture per workspace at 1366x768 and 1920x1080,
//          needs --shots), dev (the Vite dev server once: the Studio and Xưởng nhân vật on the project's real routes)
//   --dark: on a computer set to dark (the interface follows it, UX2); light without it
//   record (default): print and save the findings, exit 0. strict (the gate's mode since F1): exit 1 on any error.
// The report goes to --out (default work/logs/studio-sweep.json).
import { demoURL } from './demo-url.mjs'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildDir, launch } from './studio-page.mjs'

export async function sweep({ item, legacy: LEGACY = [], usage }) {
const USAGE = usage + ' <buildDir> [record|strict] [boot ui items commands controls shots dev] [--dark] [--shots <dir>] [--out <file.json>]'
const outDir = buildDir(USAGE, true)
const args = process.argv.slice(3)
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : undefined }
const shotDir = opt('--shots')
const outFile = opt('--out') || 'work/logs/studio-sweep.json'
const colorScheme = args.includes('--dark') ? 'dark' : 'light'
const strict = args.includes('strict')
const PARTS = ['boot', 'ui', 'items', 'commands', 'controls', 'shots', 'dev']
const want = args.filter((a) => PARTS.includes(a))
const parts = want.length ? want : ['boot', 'ui', 'items', 'commands', 'controls']
if (parts.includes('shots') && !shotDir) { console.error('the shots part needs --shots <dir>\nusage: ' + USAGE); process.exit(2) }
if (shotDir) fs.mkdirSync(shotDir, { recursive: true })

// Before Vite reads its config: what a command could write goes to temp folders, and a VFX job never waits on the
// test lock (work/.perf-lock, which this run holds).
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-sweep-'))
for (const [k, d] of [['STUDIO_NOTES_DIR', 'notes'], ['STUDIO_QA_DIR', 'qa'], ['STUDIO_VFX_REF', 'vfx-ref'], ['CHARAKURU_DATA_DIR', 'charakuru']]) {
  process.env[k] = path.join(tmp, d)
  fs.mkdirSync(process.env[k], { recursive: true })
}
process.env.STUDIO_VFX_LOCK = path.join(tmp, 'vfx.lock')

const SLOW = 15000 // a step over this is a finding
const HANG = 25000 // a step still running after this is given up on
// Commands the sweep does not run, by id, and why. Everything else the palette offers without an argument is run.
const SKIP = [
  [/^practice\.enter$/, 'enters the Phòng tập capture (the keys drive the fight until Esc)'],
  [/^(char\.open|clip\.open|qa\.import|skill\.open|ref\.open|dossier\.open)$/, 'opens the system file picker'],
  [/^(qa\.export|qa\.shot|qa\.sequence|skill\.download|notes\.export|shader\.download|perf\.save|clip\.saveFile|clip\.sides)$/, 'downloads a file'],
  [/^(link\.copy|notes\.link)$/, 'writes the clipboard, which headless Chrome refuses without a user gesture'],
  [/^dossier\.(job|perf|stills|create|saveBrief)$/, 'runs the VFX skill scripts or writes a dossier (minutes; covered by tests/studio-vfx.mjs)'],
  [/^lang\.(next|set)$/, 'reloads the page in the other language (covered by tests/studio-ui.mjs language)'],
  [/reload/i, 'reloads the page'],
]

const findings = [] // { kind, step, text, ms? }
const report = { build: outDir, parts, started: new Date().toISOString(), timeline: {}, ui: [], items: [], commands: { ran: [], skipped: [], disabled: [] }, controls: [], shots: [], layers: [], dev: null, findings }
const say = (...a) => console.log(...a)
let step = 'start'
let current = 'animation' // the workspace now: the old game may show in the Phòng tập ('arena')
const note = (kind, text, extra = {}) => findings.push({ kind, step, text: String(text).slice(0, 400), ...extra })

function watch(page) {
  page.on('pageerror', (e) => note('pageerror', e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).map((s) => s.trim()).join(' | ')))
  page.on('console', (m) => { if (m.type() === 'error') note('console', m.text()) })
  page.on('response', (r) => { if (r.status() >= 400) note('http', r.status() + ' ' + r.url().replace(/^https?:\/\/[^/]+/, '')) })
  page.on('dialog', (d) => { note('dialog', d.type() + ': ' + d.message()); d.dismiss().catch(() => {}) })
  page.on('download', (d) => { note('download', d.suggestedFilename()); d.cancel().catch(() => {}) })
}

/** Run fn with a stop watch: a finding when it throws, takes over SLOW, or is still running after HANG. */
async function timed(label, fn) {
  step = label
  const t = Date.now()
  let hung = false
  const r = await Promise.race([
    Promise.resolve().then(fn).then(() => null, (e) => (e instanceof Error ? e.message : String(e)).split('\n')[0]),
    new Promise((res) => setTimeout(() => { hung = true; res('still running after ' + HANG / 1000 + ' s') }, HANG)),
  ])
  const ms = Date.now() - t
  if (hung) note('hang', r, { ms })
  else if (r) note('threw', r, { ms })
  if (!hung && ms > SLOW) note('slow', `took ${(ms / 1000).toFixed(1)} s`, { ms })
  return { ms, error: r }
}

/** What of the old game page shows now: its elements, and its words in the page's rendered text. */
const looks = (page) => page.evaluate((legacy) => {
  const seen = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none' && +c.opacity > 0 }
  // The words in text that shows, with where each is (the nearest element with an id or a data-ui); spaces are
  // ignored ("V E S P E R"). Not in the Studio's own lists of content: the browser (the boss row Tacet Construct,
  // a clip called Victory), the top bar's breadcrumb (the item open), the Ctrl+K palette (its item rows) and the book
  // of characters (Studio v3 W2, the inspector tab Sổ nhân vật, which names the bosses; as tests/no-game.mjs).
  const where = {}
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement
    const flat = n.textContent.replace(/\s+/g, '')
    if (!flat || !el || el.closest('#st-browser, #st-top, [data-ui=palette], [role=tree], [data-pane="book"], script, style') || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
    for (const w of legacy) if (flat.includes(w.replace(/\s+/g, '')) && !where[w]) {
      const at = el.closest('[id], [data-ui]')
      where[w] = at ? (at.id ? '#' + at.id : '[data-ui=' + at.dataset.ui + ']') : el.tagName.toLowerCase()
    }
  }
  return {
    // #hud itself is the full-page layer that also holds #mute; the fight's HUD is its parts.
    loading: seen('#loading'), hud: ['#target', '#roster', '#player', '#abilities', '#bars', '#lock'].some(seen), panel: seen('#panel'), title: seen('#title') || seen('#victory'),
    // While the Studio takes over, the start frame is still on the page as #st-boot (apps/studio/boot-screen.ts, handOver).
    studio: seen('#studio') || seen('#st-boot'),
    ready: document.querySelector('#field')?.dataset.ready === 'true',
    words: Object.keys(where),
    where,
    ws: document.documentElement.dataset.studioWs ?? null,
    tab: document.title,
  }
}, LEGACY)

const POPS = ['panel:scene', 'panel:audio']
/** Studio v3 F1: a floating layer (Cảnh, Âm thanh) opened now is on top where it shows: the element at its centre and at
 *  its four inner corners is inside it (Âm thanh opened over the old VRM workshop). Closed again after. */
async function layer(page, ws, t) {
  step = `layer ${t} in ${ws}`
  const r = await page.evaluate(async (t) => {
    const el = document.querySelector(`#studio [data-ui="${t}"]`)
    if (!el) return 'missing'
    if (!el.checkVisibility()) await window.__studio.ui.toggle(t)
    await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)))
    if (!el.checkVisibility()) return 'hidden' // folded away on purpose (the Phòng tập with the controls)
    const b = el.getBoundingClientRect(), m = 6
    const at = [[b.left + b.width / 2, b.top + b.height / 2], [b.left + m, b.top + m], [b.right - m, b.top + m], [b.left + m, b.bottom - m], [b.right - m, b.bottom - m]]
    const under = at.map(([x, y]) => document.elementFromPoint(x, y)).filter((e) => !el.contains(e)).map((e) => (e ? (e.id ? '#' + e.id : e.className ? '.' + String(e.className).split(' ')[0] : e.tagName.toLowerCase()) : 'nothing'))
    await window.__studio.ui.toggle(t)
    return under.length ? 'covered by ' + [...new Set(under)].join(', ') : 'ok'
  }, t).catch((e) => 'threw ' + e.message.split('\n')[0])
  report.layers.push({ ws, id: t, result: r })
  if (r.startsWith('covered')) note('covered', `${t} opened in ${ws} is not on top: ${r}`)
  else if (r.startsWith('threw') || r === 'missing') note('threw', `${t} in ${ws}: ${r}`)
}

/** Studio v3 F1: a canvas of a panel (browser, inspector, dock, floating layer) that paints outside it. apps/studio/style.css
 *  makes every canvas a full-window fixed layer for the game's; a panel's canvas without its own position sat at the
 *  window's corner (the Kỹ năng tab's speed curve, over the top bar and the tree's find box). */
const escaped = (page) => page.evaluate(() => {
  const out = []
  for (const c of document.querySelectorAll('#studio canvas')) {
    const region = c.closest('[data-ui="browser"], [data-ui="inspector"], [data-ui="dock"], [data-hook="pop"]')
    if (!region || !c.checkVisibility()) continue
    const r = c.getBoundingClientRect(), g = region.getBoundingClientRect()
    const x = r.left + r.width / 2, y = r.top + r.height / 2
    if (x >= g.left && x <= g.right && y >= g.top && y <= g.bottom) continue
    if (document.elementFromPoint(x, y) !== c) continue // scrolled out of its panel and clipped: fine
    out.push(`canvas.${String(c.className).split(' ')[0] || '?'} of ${region.dataset.ui} at ${[r.left, r.top, r.width, r.height].map(Math.round).join(',')}`)
  }
  return out
})

/** A finding when the old game's HUD or words show inside the Studio, outside the Phòng tập; or a panel's canvas
 *  paints outside its panel. */
async function oldGame(page, where) {
  for (const e of await escaped(page).catch(() => [])) note('escaped', e + ' paints outside its panel')
  const l = await looks(page).catch(() => null)
  // The workspace the page is in, which a tab or a command may have changed (ws:arena is the Phòng tập).
  if (!l || (l.ws ?? where) === 'arena') return l
  if (l.hud) note('visual', 'the fight HUD (#target, #roster, #player, #abilities, #bars) shows in the Studio')
  if (l.panel) note('visual', 'the old game panel (#panel) shows in the Studio')
  if (l.words.length) note('visual', 'old game words on the page: ' + l.words.map((w) => `${w} (in ${l.where[w]})`).join(', '))
  return l
}

const { preview, createServer } = await import('vite')
const PORT = 14296
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: PORT, strictPort: true } })
// The address the server took: tools/test/queued.sh moves the port in a slot other than 0 (tests/lib/slot-ports.mjs).
const base = `http://127.0.0.1:${server.httpServer.address().port}`
const browser = await launch()
const ready = (page, timeout = 120000) => page.waitForFunction(() => document.querySelector('#field')?.dataset.ready === 'true' && window.__studio, null, { timeout })
  .then(() => page.evaluate(() => window.__studio.ready)).then(() => page.waitForTimeout(1500))

async function open(url, viewport = { width: 1366, height: 768 }) {
  const page = await browser.newPage({ viewport, colorScheme })
  watch(page)
  step = 'load ' + url
  const t = Date.now()
  await page.goto(demoURL(base + url))
  await ready(page)
  return { page, ms: Date.now() - t }
}

let broke = null
try {
  // 1. Start-up: what a fresh load shows at 0.5 s, 1.5 s, 3 s and at ready.
  if (parts.includes('boot')) {
    for (const url of ['/', '/?item=' + item]) {
      step = 'boot ' + url
      // A context of its own: nothing in the HTTP cache, as on a first visit.
      const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, colorScheme })
      const page = await context.newPage()
      watch(page)
      const t0 = Date.now()
      await page.goto(demoURL(base + url), { waitUntil: 'commit' })
      const marks = []
      const tag = url === '/' ? 'root' : url.replace(/\W+/g, '-').replace(/^-|-$/g, '')
      for (const s of [0.5, 1.5, 3]) {
        await page.waitForTimeout(Math.max(0, s * 1000 - (Date.now() - t0)))
        // As in studio-boot.mjs: on a busy machine the page can have no body yet at the first mark; what it must find stays.
        if (!marks.length) await page.waitForFunction(() => document.body, null, { polling: 20 })
        const l = await looks(page)
        marks.push({ at: s, real: (Date.now() - t0) / 1000, ...l })
        if (shotDir) await page.screenshot({ path: path.join(shotDir, `boot-${tag}-${s}s.png`) })
      }
      await page.waitForFunction(() => document.querySelector('#field')?.dataset.ready === 'true', null, { timeout: 120000 })
      const readyAt = (Date.now() - t0) / 1000
      await page.evaluate(() => window.__studio?.ready).catch(() => {})
      const studioAt = (Date.now() - t0) / 1000
      await page.waitForTimeout(1500)
      marks.push({ at: 'ready', real: (Date.now() - t0) / 1000, ...(await looks(page)) })
      if (shotDir) await page.screenshot({ path: path.join(shotDir, `boot-${tag}-ready.png`) })
      report.timeline[url] = { canvasReady: readyAt, studioReady: studioAt, marks }
      for (const m of marks.slice(0, 3)) {
        if (m.hud || m.panel) note('visual', `at ${m.at} s the old game page shows (${['hud', 'panel', 'title'].filter((k) => m[k]).map((k) => '#' + k).join(', ')}) behind the loading screen`)
        if (m.words.length) note('visual', `at ${m.at} s old game words show: ${m.words.map((w) => `${w} (in ${m.where[w]})`).join(', ')}`)
        if (!m.studio) note('visual', `at ${m.at} s there is no Studio frame yet (#studio not shown)`)
      }
      if (readyAt * 1000 > SLOW) note('slow', `ready only at ${readyAt.toFixed(1)} s`, { ms: readyAt * 1000 })
      say(`boot ${url}: canvas ready ${readyAt.toFixed(1)} s, studio ready ${studioAt.toFixed(1)} s; ` + marks.map((m) => `${m.at}: ${['loading', 'hud', 'panel', 'studio'].filter((k) => m[k]).join('+') || '-'}${m.words.length ? ' [' + m.words.join(',') + ']' : ''}`).join(' | '))
      await context.close()
    }
  }

  // 2. Every ui target, then every item of the tree, on one page.
  if (parts.includes('ui') || parts.includes('items')) {
    const { page } = await open('/')
    const targets = await page.evaluate(() => window.__studio.ui.list())
    if (parts.includes('ui')) {
      for (const t of targets) {
        const ws = t.startsWith('ws:') ? t.slice(3) : null
        if (ws) current = ws
        const r = await timed('ui ' + t, () => page.evaluate((t) => window.__studio.ui.show(t), t))
        await page.waitForTimeout(350)
        await oldGame(page, current)
        report.ui.push({ id: t, ms: r.ms, error: r.error })
      }
      say(`ui: ${targets.length} targets`)
      // Studio v3 F1: each floating layer opened in each workspace is on top (layer()).
      const pops = POPS.filter((t) => targets.includes(t))
      for (const ws of targets.filter((t) => t.startsWith('ws:'))) {
        current = ws.slice(3)
        await page.evaluate((ws) => window.__studio.ui.show(ws), ws)
        await page.waitForTimeout(300)
        for (const t of pops) await layer(page, ws, t)
      }
      say(`layers: ${report.layers.map((x) => `${x.ws.slice(3)} ${x.id.slice(6)} ${x.result}`).join('; ')}`)
    }
    if (parts.includes('items')) {
      await page.evaluate(() => window.__studio.ui.show('ws:animation')).catch(() => {})
      current = 'animation'
      const items = await page.evaluate(() => [...document.querySelectorAll('#studio [data-item]')].map((e) => e.dataset.item).filter((v, i, a) => v && a.indexOf(v) === i))
      for (const id of items) {
        const r = await timed('item ' + id, () => page.evaluate((id) => Promise.resolve(window.__studio.choose(id)), id))
        await page.waitForTimeout(1200)
        const l = await oldGame(page, current)
        report.items.push({ id, ms: r.ms, error: r.error, hud: l?.hud ?? null })
        // Leave Xưởng nhân vật so the next item opens on the stage.
        await page.evaluate(() => { const c = window.__studio.avatar; if (c?.shown) return c.hide?.() }).catch(() => {})
      }
      say(`items: ${items.length} (${items.join(', ')})`)
    }
    await page.close()
  }

  // 3. Every command the palette offers, workspace by workspace, on a fresh page: those without an argument, and since
  // Studio v3 F1 every choice of those that take one (one row per argument its owner offers).
  if (parts.includes('commands')) {
    const { page } = await open('/')
    const workspaces = (await page.evaluate(() => window.__studio.ui.list())).filter((t) => t.startsWith('ws:'))
    const all = await page.evaluate(() => window.__studio.commands.list().map((c) => c.id))
    const canChoose = await page.evaluate(() => typeof window.__studio.palette.run === 'function')
    const done = new Set() // rows run: a command's id, or "<id> · <choice label>"
    const ran = new Set() // commands run at least once
    const offered = new Set()
    report.commands.gone = []
    for (const ws of workspaces) {
      current = ws.slice(3)
      await page.evaluate((ws) => window.__studio.ui.show(ws), ws)
      await page.waitForTimeout(500)
      const rows = await page.evaluate(() => { window.__studio.palette.open(); const r = window.__studio.palette.find(''); window.__studio.palette.close(); return r })
      for (const row of rows) {
        if (row.id.startsWith('recent:')) continue
        // A choice row ("camera.shot#1": a command with one of the arguments its owner offers) runs once per command
        // and label (Studio v3 F1); __studio.palette.run gives it its argument. Builds before F1 skip them.
        const cmd = row.id.split('#')[0]
        const key = row.id.includes('#') ? cmd + ' · ' + row.label : row.id
        if (row.id.includes('#') && !canChoose) continue
        offered.add(cmd)
        if (row.disabled || done.has(key)) continue
        const why = SKIP.find(([re]) => re.test(cmd))?.[1]
        if (why) { if (!report.commands.skipped.some((s) => s.id === cmd)) report.commands.skipped.push({ id: cmd, why }); continue }
        done.add(key)
        ran.add(cmd)
        // A choice is looked up again just before it runs: an earlier command may have changed the list (another
        // item, other moves), and a row that is gone or locked now is passed over, not counted as an error.
        let gone = false
        const r = await timed(`command ${key} (in ${ws})`, async () => {
          const out = await page.evaluate(async ({ id, label }) => {
            const s = window.__studio
            if (!id.includes('#')) return s.commands.run(id).then(() => null)
            s.palette.open()
            const now = s.palette.find('').find((x) => x.id === id)
            s.palette.close()
            if (!now || now.label !== label || now.disabled) return 'gone'
            return s.palette.run(id).then(() => null)
          }, { id: row.id, label: row.label })
          gone = out === 'gone'
        })
        if (gone) { report.commands.gone.push({ id: key, ws }); continue }
        report.commands.ran.push({ id: key, ws, ms: r.ms, error: r.error })
        await page.waitForTimeout(150)
        await oldGame(page, current)
        // A command may open a page of its own (the guide). Behind it Chrome draws one frame a second here.
        for (const other of page.context().pages()) if (other !== page) await other.close()
        await page.bringToFront()
        // Put back what a command may leave in front: the palette, a dialog; then back to this workspace.
        await page.evaluate((ws) => {
          if (window.__studio.palette.shown) window.__studio.palette.close()
          for (const d of document.querySelectorAll('dialog[open]')) d.close()
          return window.__studio.ui.show(ws)
        }, ws).catch(() => {})
      }
    }
    report.commands.disabled = all.filter((id) => !ran.has(id) && !report.commands.skipped.some((s) => s.id === id))
    const choices = report.commands.ran.filter((c) => c.id.includes(' · ')).length
    say(`commands: ${all.length} registered, ${ran.size} run (${report.commands.ran.length} rows, ${choices} of them choices; ${report.commands.gone.length} choices gone by their turn), ${report.commands.skipped.length} skipped, ${report.commands.disabled.length} never offered or never enabled`)
    for (const id of report.commands.disabled) say(`  not run ${id}`)
    for (const s of report.commands.skipped) say(`  skipped ${s.id}: ${s.why}`)
    await page.close()
  }

  // 4. The controls of every panel: what the palette cannot run, because the argument comes from the panel. A slider, a
  // list and a switch are moved as a hand does (input, then change) and put back; a button with a command is pressed
  // once per command. Xưởng nhân vật's steps have tests of their own (tests/studio-avatar*.mjs).
  if (parts.includes('controls')) {
    const { page } = await open('/?item=' + item)
    page.on('filechooser', () => {})
    const targets = await page.evaluate(() => window.__studio.ui.list())
    // Other parts and tests do these: the items and the panels themselves, and Xưởng nhân vật.
    const ELSEWHERE = [/^item\.choose$/, /^ui\.(show|toggle)$/, /^(avatar|wizard)\./]
    const done = new Set()
    const count = { slider: 0, list: 0, switch: 0, button: 0 }
    const each = async (where) => {
      for (;;) {
        // One control at a time: pressing one may redraw the panel. The next is the first one not done yet.
        const next = await page.evaluate(({ done, skip }) => {
          const seen = new Set(done), off = skip.map(([s, f]) => new RegExp(s, f))
          const areas = ['browser', 'viewport', 'transport', 'inspector', 'dock', 'panel:scene', 'panel:audio'].map((id) => `#studio [data-ui="${id}"]`).join(', ')
          for (const root of document.querySelectorAll(areas)) for (const el of root.querySelectorAll('input[type="range"], input[type="checkbox"], select, [data-cmd]')) {
            if (el.disabled || !el.checkVisibility({ visibilityProperty: true }) || el.closest('[inert], [data-pane="charakuru"]')) continue
            // A row or a card with a command counts as a button; a box around fields does not.
            if (!el.matches('input, select, button') && el.querySelector('input, select, textarea')) continue
            const kind = el.tagName === 'SELECT' ? 'list' : el.type === 'range' ? 'slider' : el.type === 'checkbox' ? 'switch' : 'button'
            const cmd = el.dataset.cmd || el.closest('[data-cmd]')?.dataset.cmd || ''
            const name = cmd || el.getAttribute('aria-label') || el.labels?.[0]?.textContent?.trim() || el.id || el.name || '?'
            const key = kind + ' ' + name
            if (seen.has(key) || (cmd && off.some((r) => r.test(cmd)))) continue
            document.querySelector('[data-sweep]')?.removeAttribute('data-sweep')
            el.dataset.sweep = ''
            return { kind, key }
          }
          return null
        }, { done: [...done], skip: [...SKIP.map(([re]) => re), ...ELSEWHERE].map((re) => [re.source, re.flags]) })
        if (!next) return
        done.add(next.key)
        count[next.kind]++
        const r = await timed(`control ${next.key} (in ${where})`, () => page.evaluate(async (kind) => {
          const el = document.querySelector('[data-sweep]')
          if (!el) return
          const frame = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)))
          const say = async () => { for (const t of ['input', 'change']) el.dispatchEvent(new Event(t, { bubbles: true })); await frame() }
          if (kind === 'button') { el.click(); await frame(); return }
          if (kind === 'switch') { el.click(); await frame(); if (el.isConnected) { el.click(); await frame() } return }
          const was = el.value
          if (kind === 'slider') { if (el.value === el.max) el.stepDown(); else el.stepUp() } else {
            const other = [...el.options].find((o) => !o.disabled && o.value !== was)
            if (!other) return
            el.value = other.value
          }
          await say()
          if (el.isConnected) { el.value = was; await say() }
        }, next.kind))
        report.controls.push({ id: next.key, where, ms: r.ms, error: r.error })
        await page.waitForTimeout(80)
        // Esc closes a dialog, the palette or a menu it opened, as a user would.
        for (let i = 0; i < 3 && await page.evaluate(() => window.__studio.palette.shown || !!document.querySelector('dialog[open], [aria-modal="true"]')); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(120) }
      }
    }
    for (const t of targets) {
      if (t.startsWith('ws:')) current = t.slice(3)
      if (current === 'charakuru' && t.startsWith('ws:')) continue
      // Each panel over the same character, whatever the one before put on the stage; its own file may still load.
      await page.evaluate(async ([t, item]) => { await window.__studio.choose(item); await window.__studio.ui.show(t) }, [t, item])
      await page.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => {})
      await page.waitForTimeout(350)
      await each(t)
      // A card pressed in Thư viện VFX has filled the Hiệu ứng tab, or opened a room with controls of its own.
      if (t === 'ws:library') {
        await page.evaluate(() => window.__studio.ui.show('tab:effect'))
        await page.waitForTimeout(1500)
        await each('tab:effect')
      }
      await oldGame(page, current)
    }
    const ran = new Set([...report.commands.ran.map((c) => c.id.split(' · ')[0]), ...report.controls.map((c) => c.id.split(' ')[1])])
    const left = (await page.evaluate(() => window.__studio.commands.list().map((c) => c.id))).filter((id) => !ran.has(id) && !SKIP.some(([re]) => re.test(id)) && !/^(avatar|wizard)\./.test(id))
    say(`controls: ${count.slider} sliders, ${count.list} lists, ${count.switch} switches moved and put back; ${count.button} buttons pressed`)
    say(`  commands reached by neither part: ${left.join(', ') || 'none'}`)
    await page.close()
  }

  // 5. One picture of each workspace at 1366x768 and 1920x1080.
  if (parts.includes('shots')) {
    const { page } = await open('/')
    const workspaces = (await page.evaluate(() => window.__studio.ui.list())).filter((t) => t.startsWith('ws:'))
    for (const size of [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }]) {
      await page.setViewportSize(size)
      await page.waitForTimeout(800)
      for (const ws of workspaces) {
        current = ws.slice(3)
        await timed('shot ' + ws, () => page.evaluate((ws) => window.__studio.ui.show(ws), ws))
        await page.waitForTimeout(1500)
        const file = path.join(shotDir, `${ws.slice(3)}-${size.width}x${size.height}.png`)
        await page.screenshot({ path: file })
        report.shots.push(file)
      }
    }
    say(`shots: ${report.shots.length} in ${shotDir}`)
    await page.close()
  }

  // 6. The dev server once: the Studio, then Xưởng nhân vật on the project's routes (tools/vite-avatars.ts).
  if (parts.includes('dev')) {
    const DEV = 14297
    step = 'dev server'
    const t0 = Date.now()
    // preview() above set NODE_ENV to production, and Vite reads it for import.meta.env.DEV: without this the dev
    // server compiles the Studio as the build does (no Charakuru row, no skill rows).
    process.env.NODE_ENV = 'development'
    // An empty dependency cache, as after a clone: a library Vite finds only once the page is open answers 504.
    const dev = await createServer({ cacheDir: path.join(tmp, 'deps'), server: { host: '127.0.0.1', port: DEV, strictPort: true, hmr: false, watch: null }, logLevel: 'error' })
    await dev.listen()
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, colorScheme })
    watch(page)
    const d = { url: `http://127.0.0.1:${dev.httpServer.address().port}/` }
    try {
      step = 'dev load /'
      await page.goto(demoURL(d.url), { waitUntil: 'commit', timeout: 180000 })
      await page.waitForFunction(() => document.querySelector('#field')?.dataset.ready === 'true' && window.__studio, null, { timeout: 300000 })
      await page.evaluate(() => window.__studio.ready)
      d.readyS = (Date.now() - t0) / 1000
      await page.waitForTimeout(1500)
      await oldGame(page, 'animation')
      // Xưởng nhân vật on the project's real routes (the dev server's, tools/vite-avatars.ts).
      const row = page.locator('#studio [data-ui="ws:charakuru"]')
      d.tree = await page.evaluate(() => [...document.querySelectorAll('#studio [data-item]')].map((e) => e.dataset.item + (e.checkVisibility() ? '' : ' (hidden)')))
      if (!(await row.count())) note('missing', 'no Xưởng nhân vật workspace on the rail on the dev server')
      else {
        const r = await timed('dev workshop', async () => {
          await page.evaluate(() => window.__studio.ui.show('ws:charakuru'))
          await page.waitForFunction(() => window.__studio.avatar.state().loaded, null, { timeout: 20000 })
        })
        d.workshopMs = r.ms
        await page.waitForTimeout(1000)
        d.workshop = await page.evaluate(() => {
          const s = window.__studio.avatar.state()
          return { api: s.api, characters: s.characters.length, log: s.log.slice(-3) }
        })
        if (shotDir) await page.screenshot({ path: path.join(shotDir, 'dev-charakuru-1366x768.png') })
        // The floating layers over the workspace on the dev server.
        for (const t of POPS) await layer(page, 'ws:charakuru (dev workshop)', t)
        d.layers = report.layers.filter((x) => x.ws.includes('dev workshop')).map((x) => `${x.id} ${x.result}`)
      }
    } catch (e) {
      note('dev', 'dev server pass stopped: ' + (e instanceof Error ? e.message : String(e)).split('\n')[0])
    } finally {
      d.totalS = (Date.now() - t0) / 1000
      report.dev = d
      say('dev: ' + JSON.stringify(d).slice(0, 600))
      await page.close().catch(() => {})
      await dev.close()
    }
  }
} catch (e) {
  broke = (e instanceof Error ? e.stack || e.message : String(e)).split('\n').slice(0, 4).join('\n')
  note('sweep', 'the sweep stopped: ' + broke)
} finally {
  await browser.close().catch(() => {})
  await server.close().catch(() => {})
  fs.rmSync(tmp, { recursive: true, force: true })
}

report.finished = new Date().toISOString()
fs.mkdirSync(path.dirname(outFile), { recursive: true })
fs.writeFileSync(outFile, JSON.stringify(report, null, 1) + '\n')
const count = (k) => findings.filter((f) => f.kind === k).length
// What fails strict mode (Studio v3 F1). The old game's HUD or words outside the Phòng tập ("visual", audit rows 1-8,
// all closed) fail too, so they cannot come back. A step over 15 s ("slow": the cold load of `/` takes 12-19 s on a
// busy machine) is recorded; one still running after 25 s is a hang and fails.
const ERRORS = ['pageerror', 'console', 'http', 'hang', 'threw', 'dialog', 'download', 'missing', 'covered', 'escaped', 'visual', 'dev', 'sweep']
say(`findings: ${findings.length} (` + [...ERRORS, 'slow'].map((k) => `${k} ${count(k)}`).join(', ') + ')')
// The same finding at many steps is printed once, with how many steps had it.
const seen = new Map()
for (const f of findings) { const k = f.kind + ' ' + f.text; const s = seen.get(k); if (s) s.n++; else seen.set(k, { f, n: 1 }) }
for (const { f, n } of seen.values()) say(`  [${f.kind}] ${f.step}: ${f.text}${n > 1 ? ` (and at ${n - 1} more steps)` : ''}`)
say(`report: ${outFile}`)
const errors = findings.filter((f) => ERRORS.includes(f.kind)).length
if (strict && errors) { say(`studio-sweep: ${errors} errors (strict)`); process.exit(1) }
say(strict ? `studio-sweep: OK (${count('slow')} slow steps recorded)` : `studio-sweep: recorded (${errors} errors, ${count('slow')} slow; record mode does not fail)`)
}
