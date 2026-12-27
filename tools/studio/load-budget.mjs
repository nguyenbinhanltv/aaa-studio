// Studio v2 G9a: bytes, file list and load time of each page, measured before G9b changes what a page loads.
//   node tools/studio/load-budget.mjs <buildDir>                  bytes and files (the gate), against the `load` block of the project catalog’s budgets.json
//   node tools/studio/load-budget.mjs <buildDir> --write          the same, then writes today's numbers into that block and bumps
//                                                                 its `rev` (Studio v3 B2: a new baseline is a deliberate step)
//   node tools/studio/load-budget.mjs <buildDir> --timed [runs]   not in the gate: seconds to first paint and to ready, unthrottled and
//                                                                 at 50 Mbps, median of runs (3); writes <buildDir>/load-budget.json
//   --page '/?item=<id>'                                          any mode on one page only (Git Bash rewrites a bare `/`:
//                                                                 set MSYS_NO_PATHCONV=1)
// Byte mode writes <buildDir>/load-bytes.json. Headless Chrome with --mute-audio, a fresh context per load (cold cache), port 14215.
// Ready is `canvas[data-ready]` and, on every page but the ?qa test hook, `__studio.ready` settled (Studio v2 G9b: the first
// item on stage and the address applied), the same signal the Studio tests wait for. A request counts when the page asked
// for it before ready; what it asks for in the next 1.5 s is listed as `late`, outside the gate. Since Studio v2 G6 `/`
// is the Studio (/studio is its alias). The pages are the project's own list, `pages` in its catalog/sources.json, and
// the project is --project or AAA_PROJECT (tools/project-cli.mjs; with neither, the legacy package, said on stderr).
// Bytes are what crossed the wire (headers included; vite preview gzips text, so JS counts compressed).
// Build file names lose their hash (`/assets/index-[hash].js`), so the list survives a rebuild.
import { temporary } from '../../tests/lib/tmp.mjs'
import {selectedPackage} from './selected-package.mjs'
import { repoPackages, sourceFile } from '../../apps/api/registry.ts'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright-core'

const args = process.argv.slice(2)
const outDir = args[0] && !args[0].startsWith('--') ? args[0] : ''
if (!outDir || !existsSync(join(outDir, 'index.html'))) {
  console.error('usage: node tools/studio/load-budget.mjs <buildDir> [--write | --timed [runs]] [--page <url>]  (a vite build; dist/ is never assumed)')
  process.exit(2)
}
const timed = args.includes('--timed')
const write = args.includes('--write')
const runs = timed ? +(args[args.indexOf('--timed') + 1] || 3) || 3 : 1
const root = resolve(import.meta.dirname, '../..')
const {id,base,config}=selectedPackage()
const budgetsPath=join(root,base,'catalog/budgets.json')
const ALL_PAGES = config.pages
const PAGES = args.includes('--page') ? [args[args.indexOf('--page') + 1]] : ALL_PAGES
if (!PAGES.every((p) => p?.startsWith('/'))) { console.error(`--page takes a path such as ${ALL_PAGES.at(-1) ?? '/'}, got ${PAGES[0]}`); process.exit(2) }
const MARK = '/__load-budget-ready'
const SPEEDS = { unthrottled: 0, '50mbps': 50 }

// The notes plugin serves the user's notes on preview: an empty folder keeps the bytes the same from run to run.
process.env.AAA_HOME = temporary("load-budget-store-").path
process.env.STUDIO_NOTES_DIR = temporary('load-budget-notes-').path
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14215, strictPort: true } })
const origin = server.resolvedUrls.local[0].replace(/\/$/, '')
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', args: ['--mute-audio'] })

const TYPES = [
  ['js', /\.m?js$/], ['css', /\.css$/], ['model', /\.(glb|gltf)$/], ['bin', /\.bin$/], ['json', /\.json$/],
  ['image', /\.(png|jpe?g|webp|avif|ktx2|hdr|exr|svg)$/], ['audio', /\.(ogg|mp3|wav|m4a)$/], ['wasm', /\.wasm$/],
  ['font', /\.(woff2?|ttf|otf)$/], ['html', /(^\/$|^\/studio\/?$|\.html$)/], ['api', /^\/__/],
]
const typeOf = (path) => TYPES.find(([, re]) => re.test(path))?.[0] ?? 'other'
/** A build file without its hash; the files a package serves keep their name. */
function name(path) {
  if (repoPackages().packages.some((p) => existsSync(sourceFile(p.id, 'public' + path)))) return path
  return path.replace(/^(\/assets\/.+)-[\w-]{8}(\.[a-z0-9]+)$/i, '$1-[hash]$2')
}

/** One cold load of `page`: every request with its bytes, split at the ready signal. */
async function load(page, mbps) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  await ctx.addInitScript((mark) => {
    const studio = !new URLSearchParams(location.search).has('qa')
    const done = () => {
      window.__loadReady = performance.now()
      fetch(mark, { cache: 'no-store' }).catch(() => {})
    }
    const check = () => {
      const s = window.__studio
      if (!document.querySelector('canvas[data-ready]') || (studio && !s)) return requestAnimationFrame(check)
      if (!studio) return done()
      if (s.ready) return void Promise.resolve(s.ready).catch(() => {}).then(done)
      requestAnimationFrame(check)
    }
    requestAnimationFrame(check)
  }, MARK)
  const tab = await ctx.newPage()
  const errors = []
  tab.on('pageerror', (e) => errors.push(e.message.slice(0, 200)))
  const cdp = await ctx.newCDPSession(tab)
  await cdp.send('Network.enable')
  if (mbps) {
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false, latency: 40, downloadThroughput: (mbps * 1e6) / 8, uploadThroughput: (20 * 1e6) / 8,
    })
  }
  const reqs = new Map()
  let markAt = Infinity
  cdp.on('Network.requestWillBeSent', (e) => {
    if (!e.request.url.startsWith(origin)) return
    const path = decodeURIComponent(new URL(e.request.url).pathname)
    if (path === MARK) { markAt = Math.min(markAt, e.timestamp); return }
    if (!reqs.has(e.requestId)) reqs.set(e.requestId, { url: e.request.url, path, at: e.timestamp, bytes: 0, status: 0, done: false })
  })
  cdp.on('Network.responseReceived', (e) => { const r = reqs.get(e.requestId); if (r) r.status = e.response.status })
  cdp.on('Network.loadingFinished', (e) => { const r = reqs.get(e.requestId); if (r) { r.bytes = e.encodedDataLength; r.done = true } })
  cdp.on('Network.loadingFailed', (e) => { const r = reqs.get(e.requestId); if (r) { r.failed = e.errorText; r.done = true } })
  // A dedicated worker's script is announced to the page but finishes on the worker's own target, which this session does
  // not see: Playwright follows workers, so it fills in what CDP leaves open. It reports no body size for a worker's
  // script, so that body counts decoded (27 KB for sfxSynth.worker, against about 10 KB gzipped).
  const finished = new Map()
  ctx.on('requestfinished', async (q) => {
    const z = await q.sizes().catch(() => null)
    if (!z) return
    const body = z.responseBodySize || (await q.response().then((r) => r?.body()).catch(() => null))?.length || 0
    finished.set(q.url(), z.responseHeadersSize + body)
  })
  ctx.on('requestfailed', (q) => finished.set(q.url(), -1))
  const open = () => {
    for (const r of reqs.values()) {
      if (r.done || !finished.has(r.url)) continue
      const n = finished.get(r.url)
      if (n < 0) r.failed = 'failed'; else { r.bytes = n; r.status ||= 200 }
      r.done = true
    }
    return [...reqs.values()].filter((r) => !r.done)
  }
  try {
    const url=new URL(origin+page)
    url.searchParams.set('project',id)
    await tab.goto(url.href, { waitUntil: 'commit' })
    await tab.waitForFunction(() => window.__loadReady, null, { timeout: 300000, polling: 100 })
    const times = await tab.evaluate(() => ({
      shell: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null,
      ready: window.__loadReady,
    }))
    const until = async (ok, ms) => { const end = Date.now() + ms; while (!ok() && Date.now() < end) await tab.waitForTimeout(50) }
    await until(() => markAt < Infinity, 10000)
    await until(() => open().every((r) => r.at >= markAt), 60000)
    // Late requests: wait until nothing new has started for 1.5 s and everything started has ended (at most 20 s).
    let last = reqs.size, quiet = Date.now()
    const end = Date.now() + 20000
    while (Date.now() < end && (Date.now() - quiet < 1500 || open().length)) {
      await tab.waitForTimeout(100)
      if (reqs.size !== last) { last = reqs.size; quiet = Date.now() }
    }
    for (const r of open()) r.failed = 'never finished'
    return { times, all: [...reqs.values()], markAt, errors }
  } finally {
    await ctx.close()
  }
}

/** Bytes by type and per file for the requests of one load. */
function summary({ all, markAt, errors }) {
  const files = {}
  const byType = {}
  let bytes = 0
  const failed = []
  for (const r of all.filter((r) => r.at < markAt)) {
    const n = name(r.path)
    const f = (files[n] ??= { type: typeOf(r.path), bytes: 0, requests: 0 })
    f.bytes += r.bytes
    f.requests++
    byType[f.type] = (byType[f.type] ?? 0) + r.bytes
    bytes += r.bytes
    if (r.failed || r.status >= 400) failed.push(`${n} ${r.failed ?? r.status}`)
  }
  const late = [...new Set(all.filter((r) => r.at >= markAt).map((r) => name(r.path)))].sort()
  return { bytes, byType: Object.fromEntries(Object.entries(byType).sort()), files: Object.fromEntries(Object.entries(files).sort()), late, failed, errors }
}

const median = (xs) => { const s = xs.filter((x) => x != null).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null }
const secs = (ms) => (ms == null ? null : +(ms / 1000).toFixed(2))
const MB = (b) => (b / 1e6).toFixed(2) + ' MB'

let exit = 0
try {
  if (timed) {
    const report = { written: new Date().toISOString(), build: outDir, runs, pages: {} }
    for (const page of PAGES) {
      report.pages[page] = {}
      for (const [speed, mbps] of Object.entries(SPEEDS)) {
        const loads = []
        for (let i = 0; i < runs; i++) loads.push(await load(page, mbps))
        const s = summary(loads[0])
        report.pages[page][speed] = {
          shell: secs(median(loads.map((l) => l.times.shell))),
          ready: secs(median(loads.map((l) => l.times.ready))),
          shellRuns: loads.map((l) => secs(l.times.shell)),
          readyRuns: loads.map((l) => secs(l.times.ready)),
          bytes: s.bytes, byType: s.byType, files: s.files, late: s.late,
        }
        const r = report.pages[page][speed]
        console.log(`${page.padEnd(22)} ${speed.padEnd(11)} first paint ${r.shell} s  ready ${r.ready} s  (${r.readyRuns.join(', ')})  ${MB(r.bytes)}`)
      }
    }
    writeFileSync(join(outDir, 'load-budget.json'), JSON.stringify(report, null, 2) + '\n')
    console.log('wrote ' + join(outDir, 'load-budget.json'))
  } else {
    const measured = {}
    for (const page of PAGES) measured[page] = summary(await load(page, 0))
    writeFileSync(join(outDir, 'load-bytes.json'), JSON.stringify({ written: new Date().toISOString(), build: outDir, pages: measured }, null, 2) + '\n')
    const budgets = JSON.parse(readFileSync(budgetsPath, 'utf8'))
    const block = budgets.load ?? { pages: {} }
    for (const page of PAGES) {
      const m = measured[page], b = block.pages[page]
      const names = Object.keys(m.files)
      const problems = []
      for (const f of m.failed) problems.push('failed request ' + f)
      for (const e of m.errors) problems.push('page error ' + e)
      if (b && !write) {
        if (m.bytes > b.maxBytes) problems.push(`${m.bytes} B over the budget of ${b.maxBytes} B`)
        for (const n of names) if (!b.files.includes(n)) problems.push('new file ' + n)
        for (const n of b.forbid ?? []) if (names.includes(n)) problems.push('forbidden file ' + n)
      } else if (!b && !write) problems.push('no budget for this page (run with --write)')
      const gone = b ? b.files.filter((n) => !names.includes(n)) : []
      const types = Object.entries(m.byType).map(([t, n]) => `${t} ${MB(n)}`).join(', ')
      console.log(`${problems.length ? 'FAIL' : 'ok  '} ${page.padEnd(22)} ${MB(m.bytes)}  ${names.length} files  (${types})${m.late.length ? `  late: ${m.late.length}` : ''}`)
      for (const p of problems) console.log('       ' + p)
      if (gone.length && !write) console.log('       no longer loaded (update the budget with --write): ' + gone.join(', '))
      if (problems.length) exit = 1
    }
    if (write && !exit) {
      const headroom = block.headroom ?? 0.1
      const pages = Object.fromEntries(ALL_PAGES.filter((p) => block.pages[p]).map((p) => [p, block.pages[p]]))
      for (const page of PAGES) {
        const m = measured[page]
        pages[page] = {
          bytes: m.bytes,
          maxBytes: Math.ceil(m.bytes * (1 + headroom)),
          byType: m.byType,
          ...(block.pages[page]?.forbid ? { forbid: block.pages[page].forbid } : {}),
          files: Object.keys(m.files),
        }
      }
      const rev = (block.rev ?? 0) + 1
      const fresh = { ...(block._about && { _about: block._about }), rev, measured: new Date().toISOString().slice(0, 10), headroom, pages }
      // Only the load block is rewritten (it stays the last key); the rest of the file keeps its hand-made layout.
      let text = readFileSync(budgetsPath, 'utf8')
      const at = text.indexOf('\n  "load": ')
      text = (at >= 0 ? text.slice(0, at).replace(/,$/, '') : text.replace(/\n\}\s*$/, '')) + ',\n  "load": ' + format(fresh, '  ') + '\n}\n'
      writeFileSync(budgetsPath, text)
      console.log(`wrote the load block of ${budgetsPath}, rev ${rev}`)
    }
  }
} finally {
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
}
process.exit(exit)

/** JSON with short values on one line, the way budgets.json is written by hand. */
function format(v, indent = '') {
  if (typeof v !== 'object' || v === null) return JSON.stringify(v)
  const one = (x) => (typeof x !== 'object' || x === null ? JSON.stringify(x) : Array.isArray(x) ? `[${x.map(one).join(', ')}]` : `{ ${Object.entries(x).map(([k, y]) => `${JSON.stringify(k)}: ${one(y)}`).join(', ')} }`)
  const flat = one(v)
  if (indent.length + flat.length <= 150) return flat
  const inner = indent + '  '
  const items = Array.isArray(v) ? v.map((x) => inner + format(x, inner)) : Object.entries(v).map(([k, x]) => `${inner}${JSON.stringify(k)}: ${format(x, inner)}`)
  return (Array.isArray(v) ? '[\n' : '{\n') + items.join(',\n') + '\n' + indent + (Array.isArray(v) ? ']' : '}')
}
