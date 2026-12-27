// The VFX player's two hosts (Studio upgrade U4.3, apps/studio/vfx/player.ts and labhost.ts).
//   node tests/studio-vfx-hosts.mjs              in Node with TypeScript's checker: no build or browser
//   node tests/studio-vfx-hosts.mjs <buildDir>   the same, then the Studio page headless and muted, on
//                                                harbour (tests/lib/harbour.mjs)
// Proves:
//   hosts   studioVfx takes two hosts, PlayerHost and RoomHost, of at most 10 members each. They share no member, so
//           nothing is handed over twice. A group inside a host has at most 10 members, holds no group of its own and is
//           no bag: it is typed by the module that uses it (GROUPS below names it), and a new group fails until it is
//           listed with that module. labShell takes the same RoomHost. Planted hosts (11 members, an unlisted group,
//           a shared member) are caught
//   stage   the pre-shell `.vx-stage` box is gone from the code, the styles, the tests and the skills
//   page    a room draws in the shell's viewport cell and nowhere else, follows the cell when a panel folds, and asks
//           for no animation frame of its own while it stands still
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

if (process.argv[2]) await import('./lib/harbour.mjs')
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MAX = 10
/** The groups a host may hold: host.member → the module whose interface types it (the user of the group). */
const GROUPS = {
  'PlayerHost.stage': 'apps/studio/vfx/place.ts',
  'PlayerHost.moves': 'apps/studio/vfx/adapters/game.ts',
  'PlayerHost.clips': 'apps/studio/vfx/adapters/clip.ts',
  'PlayerHost.replay': 'apps/studio/vfx/player.ts',
}

// ---- hosts -------------------------------------------------------------------------------------------------------
const options = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, strict: true, skipLibCheck: true, noEmit: true, resolveJsonModule: true }
const rel = (f) => path.relative(root, f).split(path.sep).join('/')
const parsed = new Map() // files on disk are parsed once for every program below
/** The checker over `entries`; `planted` (path → text) stands in for files that are not on disk. */
function program(entries, planted = {}) {
  const host = ts.createCompilerHost(options)
  const plant = Object.fromEntries(Object.entries(planted).map(([f, text]) => [path.join(root, f), text]))
  const own = (f) => plant[path.normalize(f)]
  const { getSourceFile, fileExists, readFile } = host
  host.fileExists = (f) => own(f) !== undefined || fileExists.call(host, f)
  host.readFile = (f) => own(f) ?? readFile.call(host, f)
  host.getSourceFile = (f, v, ...rest) => {
    if (own(f) !== undefined) return ts.createSourceFile(f, own(f), v, true)
    if (!parsed.has(f)) parsed.set(f, getSourceFile.call(host, f, v, ...rest))
    return parsed.get(f)
  }
  return ts.createProgram(entries.map((f) => path.join(root, f)), options, host)
}
/** The parameters of the exported function `name` of `file`: each its type's name and members (name, its file, and the
 *  members of a group: an object of the Studio's own that is no function, list or signal). */
function hostsOf(p, file, name) {
  const checker = p.getTypeChecker(),
    source = p.getSourceFile(path.join(root, file))
  assert(source, 'no such file: ' + file)
  const symbol = checker.getExportsOfModule(checker.getSymbolAtLocation(source)).find((s) => s.name === name)
  assert(symbol, `${file} exports no ${name}`)
  const [call] = checker.getTypeOfSymbolAtLocation(symbol, source).getCallSignatures()
  const studio = (s) => (s.declarations ?? []).some((d) => rel(d.getSourceFile().fileName).startsWith('apps/studio/'))
  const members = (type, deep) =>
    checker.getPropertiesOfType(type).map((s) => {
      const t = checker.getNonNullableType(checker.getTypeOfSymbolAtLocation(s, source))
      const inner = t.getCallSignatures().length || checker.isArrayLikeType(t) || !(t.flags & (ts.TypeFlags.Object | ts.TypeFlags.Intersection)) ? [] : checker.getPropertiesOfType(t)
      const group = inner.length > 0 && inner.some(studio)
      // An intersection (`GameHost & { list(): Fx[] }`) is typed by the named interface in it.
      const named = (t.isIntersection() ? t.types : [t]).map((x) => x.aliasSymbol ?? x.symbol).filter((x) => x && !x.name.startsWith('__'))
      return { name: s.name, group: group && { from: named.flatMap((x) => x.declarations ?? []).map((d) => rel(d.getSourceFile().fileName)), members: deep ? members(t, false) : [] } }
    })
  return call.getParameters().map((s) => {
    const t = checker.getTypeOfSymbolAtLocation(s, source)
    return { host: t.symbol.name, members: members(t, true) }
  })
}
/** What is wrong with the two hosts of `studioVfx`, in words; none when they keep the rules above. */
function faults(hosts, groups) {
  const out = []
  if (hosts.length !== 2) out.push(`${hosts.length} hosts, not 2`)
  const seen = new Map()
  for (const { host, members } of hosts) {
    if (members.length > MAX) out.push(`${host} has ${members.length} members`)
    for (const m of members) {
      if (seen.has(m.name)) out.push(`${m.name} is in ${seen.get(m.name)} and ${host}`)
      seen.set(m.name, host)
      if (!m.group) continue
      const at = `${host}.${m.name}`
      if (!groups[at]) out.push(`${at} is a group with no module listed`)
      else if (!m.group.from.includes(groups[at])) out.push(`${at} is typed by ${m.group.from.join(', ') || 'no named interface'}, not ${groups[at]}`)
      if (m.group.members.length > MAX) out.push(`${at} has ${m.group.members.length} members`)
      for (const x of m.group.members) if (x.group) out.push(`${at}.${x.name} is a group in a group`)
    }
  }
  return out
}
{
  const p = program(['apps/studio/vfx/player.ts'])
  const hosts = hostsOf(p, 'apps/studio/vfx/player.ts', 'studioVfx')
  assert.deepEqual(hosts.map((h) => h.host), ['PlayerHost', 'RoomHost'])
  assert.deepEqual(faults(hosts, GROUPS), [])
  // The list is not stale: each group listed is still one.
  const groups = hosts.flatMap(({ host, members }) => members.filter((m) => m.group).map((m) => `${host}.${m.name}`))
  assert.deepEqual(groups.sort(), Object.keys(GROUPS).sort(), 'GROUPS lists a group that is gone')
  assert.equal(hostsOf(p, 'apps/studio/vfx/labhost.ts', 'labShell')[0].host, 'RoomHost', 'labShell does not take the RoomHost as it is')
  for (const { host, members } of hosts) console.log(`${host}: ${members.length} members: ${members.map((m) => m.name + (m.group ? `(${m.group.members.length})` : '')).join(' ')}`)
}
{
  const at = 'apps/studio/vfx/planted.ts'
  const flat = (n, a = 'm') => Array.from({ length: n }, (_, i) => `${a}${i}(): void`).join('; ')
  const check = (text, groups = {}) => faults(hostsOf(program([at], { [at]: text }), at, 'studioVfx'), groups)
  const take = 'export function studioVfx(a: A, b: B) { return [a, b]; }'
  assert.deepEqual(check(`interface A { ${flat(10)} } interface B { x: HTMLElement; list: readonly string[] } ${take}`), [])
  assert.deepEqual(check(`interface A { ${flat(11)} } interface B { x(): void } ${take}`), ['A has 11 members'])
  assert.deepEqual(check(`interface A { x(): void } interface B { x(): void } ${take}`), ['x is in A and B'])
  assert.deepEqual(check(`interface A { bag: { ${flat(12)} } } interface B { x(): void } ${take}`), ['A.bag is a group with no module listed', 'A.bag has 12 members'])
  assert.deepEqual(check(`interface A { bag: { x(): void } } interface B { y(): void } ${take}`, { 'A.bag': at }), ['A.bag is typed by no named interface, not ' + at])
  assert.deepEqual(check(`interface G { in: { x(): void } } interface A { g: G } interface B { y(): void } ${take}`, { 'A.g': at }), ['A.g.in is a group in a group'])
  assert.deepEqual(check(`interface A { ${flat(3)} } export function studioVfx(a: A) { return a; }`), ['1 hosts, not 2'])
  console.log('hosts: two of at most 10, groups typed by their users; the planted ones are caught')
}

// ---- stage -------------------------------------------------------------------------------------------------------
{
  const SKIP = new Set(['node_modules', 'dist', 'work', 'out', 'vendor']),
    // This test, and the hooks check, which lists the class among the ones that stay gone.
    says = new Set([rel(fileURLToPath(import.meta.url)), 'tools/test/studio-hooks.mjs']),
    found = []
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name)
      if (e.isDirectory()) SKIP.has(e.name) || walk(p)
      else if (/\.(ts|tsx|js|mjs|css|html|md)$/.test(e.name) && !says.has(rel(p)) && fs.readFileSync(p, 'utf8').includes('vx-stage')) found.push(rel(p))
    }
  }
  // test:studio runs with no projects/ installed.
  for (const top of ['apps', 'packages', 'projects', 'tests', 'tools', '.agents/skills']) if (fs.existsSync(path.join(root, top))) walk(path.join(root, top))
  assert.deepEqual(found, [], 'the pre-shell .vx-stage box is back')
  console.log('stage: no .vx-stage in the code, the styles, the tests or the skills')
}

// ---- page --------------------------------------------------------------------------------------------------------
const outDir = process.argv[2]
if (outDir) {
  const { launch } = await import('./lib/studio-page.mjs')
  const { demoURL } = await import('./lib/demo-url.mjs')
  const { preview } = await import('vite')
  const server = await preview({ build: { outDir: path.resolve(outDir) }, preview: { host: '127.0.0.1', port: 14293 } })
  const browser = await launch()
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    // Counts the animation frames asked for, from the page's first script on.
    await page.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window)
      window.__asked = 0
      window.requestAnimationFrame = (f) => (window.__asked++, raf(f))
      /** Animation frames asked for per frame drawn, over n frames. */
      window.__perFrame = (n) => new Promise((done) => {
        const from = window.__asked
        let k = 0
        const go = () => (++k > n ? done((window.__asked - from) / n) : raf(go))
        raf(go)
      })
    })
    await page.goto(demoURL(server.resolvedUrls.local[0] + 'studio?ws=library'))
    await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
    await page.waitForFunction(() => window.__studio?.vfx && window.__studio.ready, null, { timeout: 60000 })
    await page.evaluate(() => window.__studio.ready)
    await page.waitForTimeout(1500)
    const before = await page.evaluate(() => window.__perFrame(60))
    await page.evaluate(() => window.__studio.vfx.open('eclipse'))
    await page.evaluate(() => window.__studio.tl.stop(true))
    await page.waitForTimeout(500)
    const open = await page.evaluate(() => window.__perFrame(60))
    const look = () => page.evaluate(() => {
      const c = document.querySelectorAll('canvas[data-hook="view"]'), cell = document.querySelector('#studio > [data-ui="viewport"]')
      const box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round) }
      return { count: c.length, inCell: c[0]?.parentElement === cell, canvas: box(c[0]), cell: box(cell), drawn: [c[0].width, c[0].height], old: document.querySelectorAll('.vx-stage').length }
    })
    const wide = await look()
    assert.deepEqual({ count: wide.count, inCell: wide.inCell, old: wide.old }, { count: 1, inCell: true, old: 0 }, 'the room does not draw in the viewport cell alone')
    assert.deepEqual(wide.canvas, wide.cell, 'the room does not fill the viewport cell')
    // A panel folds: the cell grows, and the room's canvas and picture with it.
    await page.evaluate(() => window.__studio.commands.run('panel.toggle', 'inspector'))
    await page.waitForTimeout(500)
    const folded = await look()
    assert.notDeepEqual(folded.cell, wide.cell, 'the inspector did not change the cell')
    assert.deepEqual(folded.canvas, folded.cell, 'the room did not follow the cell')
    assert.notDeepEqual(folded.drawn, wide.drawn, 'the picture kept its old size')
    await page.evaluate(() => window.__studio.vfx.close())
    assert.equal(await page.evaluate(() => document.querySelectorAll('canvas[data-hook="view"]').length), 0)
    assert(open <= before + 0.1, `a room standing still asks for ${open} animation frames a frame, ${before} without one`)
    assert.deepEqual(errors, [], 'page errors')
    console.log(`page: the room fills the cell ${wide.cell.slice(2).join('x')} and ${folded.cell.slice(2).join('x')}; animation frames a frame: ${before.toFixed(2)} without a room, ${open.toFixed(2)} with one held`)
  } finally {
    await browser.close()
    await server.httpServer.close()
  }
}
console.log('studio-vfx-hosts: ok')
