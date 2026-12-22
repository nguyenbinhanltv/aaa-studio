// The project matrix: the same Studio in three physical copies of this checkout, each built and checked on its own.
//   A  no projects at all: no projects/, no integrations/, no public/ (every file there belongs to a project)
//   B  only tests/fixtures/projects/minimal: one model, no combat, HUD, avatar, audio or VFX, no page of its own
//   C  only tests/fixtures/projects/alpha and beta: two independent projects, the local API off, on by default and on
//      with an explicit allow list; switching, two tabs, and every store either one writes kept apart
//
//   node tests/projects-matrix.mjs [A] [B] [C] [--keep] [--no-browser]
//   npm run test:matrix
// Copies go to MATRIX_TMP (default: the system temp folder) and are deleted at the end unless --keep. Each copy
// links node_modules and apps/node_modules from this checkout; nothing else is shared, and AAA_HOME is a fresh folder
// per configuration. Takes several minutes; holds one headless, muted Chrome at a time, so run it in one test slot:
//   LOCK_NAME=matrix bash tools/test/queued.sh node tests/projects-matrix.mjs
// Every check prints "ok" or "FAIL" with what leaked or broke; the run exits 1 on any FAIL and writes the whole result
// to work/logs/projects-matrix.json. What the matrix does not cover yet is printed under "not covered".
import './lib/tmp.mjs'
import { spawn, spawnSync, execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync, copyFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { launch } from './lib/studio-page.mjs'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const wanted = ['A', 'B', 'C'].filter((c) => args.includes(c))
const configs = wanted.length ? wanted : ['A', 'B', 'C']
const keep = args.includes('--keep')
const browser = !args.includes('--no-browser')
const TMP = process.env.MATRIX_TMP || tmpdir()
const results = []
const cleanup = []
function record(config, check, ok, detail = '') {
  results.push({ config, check, ok, detail })
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${config} ${check}${detail ? ': ' + String(detail).replace(/\n/g, '\n       ') : ''}`)
}
const tail = (s, n = 14) => s.trim().split(/\r?\n/).slice(-n).join('\n')

// ---------------------------------------------------------------- copies
function sources() {
  return execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { cwd: repo, encoding: 'utf8', maxBuffer: 64 << 20 })
    .split('\0')
    .filter((f) => f && !/^(projects|integrations|public|work|dist|exports|node_modules)\//.test(f) && !f.includes('/node_modules/') && existsSync(join(repo, f)) && statSync(join(repo, f)).isFile())
}
function makeCopy(name, fixtures) {
  mkdirSync(TMP, { recursive: true })
  const dir = mkdtempSync(join(TMP, `aaa-matrix-${name}-`))
  const links = ['node_modules', 'apps/node_modules'].map((m) => join(dir, m))
  // Remove the links to the checkout's node_modules first, so deleting the copy never reaches into the checkout.
  if (!keep) cleanup.push(() => (links.forEach((l) => existsSync(l) && unlinkSync(l)), rmSync(dir, { recursive: true, force: true, maxRetries: 5 })))
  for (const f of sources()) {
    mkdirSync(dirname(join(dir, f)), { recursive: true })
    copyFileSync(join(repo, f), join(dir, f))
  }
  for (const m of ['node_modules', 'apps/node_modules'])
    if (existsSync(join(repo, m))) symlinkSync(resolve(repo, m), join(dir, m), 'junction')
  for (const id of fixtures) cpSync(join(repo, 'tests/fixtures/projects', id), join(dir, 'projects', id), { recursive: true })
  return dir
}
// The page an installed package opens at: the registry's entry, /projects/<id>/index.html, the Studio's own page when the
// package has none (apps/studio/home.ts links the same URL).
const entryOf = (id) => `projects/${id}/index.html?project=${id}`
// AAA_HOME for one configuration: a fresh folder outside the copy (the store refuses a folder inside a repository).
function storeDir() {
  const dir = mkdtempSync(join(TMP, 'aaa-matrix-home-'))
  if (!keep) cleanup.push(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5 }))
  return dir
}
function node(cwd, script, extra = [], env = {}, timeout = 600000) {
  const r = spawnSync(process.execPath, [script, ...extra], { cwd, env: { ...process.env, ...env }, encoding: 'utf8', timeout, maxBuffer: 64 << 20 })
  return { status: r.status ?? (r.error ? -1 : r.signal), out: (r.stdout ?? '') + (r.stderr ?? '') + (r.error ? '\n' + r.error.message : '') }
}

// The checks every copy gets: they must pass with whatever set of projects the copy has.
function staticChecks(config, dir, home) {
  const env = { AAA_HOME: home }
  const steps = [
    ['tsc', 'node_modules/typescript/bin/tsc', ['--noEmit', '-p', '.']],
    ['docs', 'tools/test/docs.mjs'],
    ['layout', 'tools/test/layout.mjs'],
    ['deadcode', 'tools/test/deadcode.mjs'],
    ['per-project checks', 'tools/test/projects.mjs'],
    ['boundary self-test', 'tools/test/project-boundary.mjs', ['--self-test']],
  ]
  for (const [name, script, extra = []] of steps) {
    const r = node(dir, script, extra, env)
    record(config, name, r.status === 0, r.status === 0 ? tail(r.out, 1) : tail(r.out))
  }
  const b = node(dir, 'tools/test/project-boundary.mjs', ['--json'], env)
  try {
    const j = JSON.parse(b.out.slice(b.out.indexOf('{')))
    const by = Object.entries(j.violations.reduce((m, h) => ((m[h.rule] = (m[h.rule] ?? 0) + 1), m), {}))
    record(config, 'boundary', j.violations.length === 0 && j.stale.length === 0, j.violations.length ? by.map(([r, n]) => `${r} ${n}`).join(', ') + '\n' + j.violations.slice(0, 8).map((h) => `${h.rule} ${h.file}:${h.line} ${h.detail}`).join('\n') : `projects [${j.projects}]`)
  } catch {
    record(config, 'boundary', false, tail(b.out))
  }
  const out = join(dir, 'work/matrix-build')
  const r = node(dir, 'node_modules/vite/bin/vite.js', ['build', '--outDir', out, '--emptyOutDir', '--logLevel', 'error'], env)
  record(config, 'production build', r.status === 0 && existsSync(join(out, 'index.html')), r.status === 0 ? '' : tail(r.out))
  return existsSync(join(out, 'index.html')) ? out : null
}

// ---------------------------------------------------------------- servers
const freePort = () =>
  new Promise((ok) => {
    const s = createServer()
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address()
      s.close(() => ok(port))
    })
  })
function child(cwd, script, extra, env, ready) {
  const p = spawn(process.execPath, [script, ...extra], { cwd, env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0', ...env }, stdio: ['ignore', 'pipe', 'pipe'] })
  let out = ''
  const stop = () => new Promise((ok) => (p.exitCode !== null || p.signalCode !== null ? ok() : (p.once('exit', ok), p.kill())))
  cleanup.push(stop)
  return new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(Error('did not start in 60 s:\n' + tail(out))), 60000)
    const look = (d) => {
      out += String(d).replace(/\x1b\[[0-9;]*m/g, '')
      if (ready(out)) {
        clearTimeout(timer)
        ok({ stop, log: () => out })
      }
    }
    p.stdout.on('data', look)
    p.stderr.on('data', (d) => (out += d))
    p.once('exit', (code) => fail(Error('exited ' + code + ':\n' + tail(out))))
  })
}
async function preview(dir, out, env) {
  const port = await freePort()
  const s = await child(dir, 'node_modules/vite/bin/vite.js', ['preview', '--outDir', out, '--host', '127.0.0.1', '--port', String(port), '--strictPort'], env, (o) => o.includes(':' + port))
  return { ...s, base: `http://127.0.0.1:${port}/` }
}
async function writer(dir, env) {
  const s = await child(dir, 'apps/api/server.ts', [], env, (o) => o.includes('AAA Studio http'))
  return s
}

// ---------------------------------------------------------------- GLB with a marker in it
function triangle(marker) {
  const data = Buffer.from(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer)
  const json = JSON.stringify({
    asset: { version: '2.0', generator: marker },
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: marker }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    buffers: [{ byteLength: data.length }],
    bufferViews: [{ buffer: 0, byteLength: 36 }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] }],
  })
  const doc = Buffer.from(json.padEnd(Math.ceil(json.length / 4) * 4))
  const words = (...v) => Buffer.from(new Uint32Array(v).buffer)
  return Buffer.concat([words(0x46546c67, 2, 28 + doc.length + data.length, doc.length, 0x4e4f534a), doc, words(data.length, 0x004e4942), data])
}

// ---------------------------------------------------------------- browser helpers
async function open(ctx, url, project) {
  const page = await ctx.newPage()
  const seen = { errors: [], requests: [] }
  page.on('pageerror', (e) => seen.errors.push(e.message))
  page.on('response', (r) => r.status() >= 400 && seen.errors.push(r.status() + ' ' + r.url()))
  page.on('request', (r) => seen.requests.push(r.url()))
  page.on('console', (m) => m.type() === 'error' && seen.errors.push('console: ' + m.text().slice(0, 200)))
  await page.goto(url)
  const ready = await reachReady(page, project, seen)
  return { page, seen, ready }
}
// '' once the Studio is ready; otherwise what stopped it, in words: an integration that started and finished its
// boot screen without ever handing the Studio a host (services.mount) leaves no window.__studio at all.
async function reachReady(page, project, seen = { errors: [] }) {
  try {
    await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 45000 })
    await page.evaluate(() => window.__studio.ready)
    return ''
  } catch (e) {
    const state = await page
      .evaluate(() => ({
        studio: typeof window.__studio,
        fixture: document.documentElement.dataset.fixture ?? '',
        text: (document.body?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 200),
      }))
      .catch(() => ({ studio: '?', fixture: '', text: '' }))
    const why =
      state.studio === 'undefined' && state.fixture === project
        ? `its integration ran (start() and boot.done()) but the Studio never mounted: window.__studio is undefined. StudioServices offers only mount(host: StudioHost), and StudioHost requires combat members this project does not have (see project-boundary optional-api)`
        : state.fixture !== project
          ? `its integration never started (no start() trace on the page); window.__studio is ${state.studio}`
          : `window.__studio is ${state.studio}; ${e.message.split('\n')[0]}`
    return `${project} did not reach __studio.ready: ${why}${state.text ? '; page says: ' + state.text : ''}${seen.errors.length ? '; errors: ' + seen.errors.slice(0, 3).join(' | ') : ''}`
  }
}
/** localStorage and every IndexedDB record of this origin, as [where, text] pairs. */
const dumpStorage = (page) =>
  page.evaluate(async () => {
    const rows = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      rows.push(['localStorage ' + k, k + ' ' + localStorage.getItem(k)])
    }
    for (const info of (await indexedDB.databases?.()) ?? []) {
      const db = await new Promise((ok, fail) => {
        const r = indexedDB.open(info.name)
        r.onsuccess = () => ok(r.result)
        r.onerror = () => fail(r.error)
      })
      for (const store of db.objectStoreNames) {
        const all = await new Promise((ok) => {
          const r = db.transaction(store).objectStore(store).getAll()
          r.onsuccess = () => ok(r.result)
          r.onerror = () => ok([])
        })
        const keys = await new Promise((ok) => {
          const r = db.transaction(store).objectStore(store).getAllKeys()
          r.onsuccess = () => ok(r.result)
          r.onerror = () => ok([])
        })
        all.forEach((v, i) => {
          let text
          try {
            text = JSON.stringify(v)
          } catch {
            text = String(v)
          }
          rows.push([`IndexedDB ${info.name}/${store}/${JSON.stringify(keys[i])}`, String(keys[i]) + ' ' + text])
        })
      }
      db.close()
    }
    return rows
  })

// ---------------------------------------------------------------- A: no projects
async function configA() {
  const dir = makeCopy('a', [])
  const home = storeDir()
  record('A', 'copy has no projects/, integrations/ or public/', ['projects', 'integrations', 'public'].every((d) => !existsSync(join(dir, d))))
  const out = staticChecks('A', dir, home)
  if (!out) return
  const leak = []
  for (const f of readdirSync(out, { recursive: true }))
    if (/\.(js|html|css)$/.test(f)) {
      const m = /studio-demo|hiyuki\/HIYUKI|ta-hoi-yen|sanctuary\.glb|tutien3d/i.exec(readFileSync(join(out, f), 'utf8'))
      if (m) leak.push(`${f} contains "${m[0]}"`)
    }
  record('A', 'build output names no project', !leak.length, leak.slice(0, 5).join('\n'))
  if (!browser) return
  // Launcher, empty project, GLB import, inspector, camera, playback, timeline, save, reopen, avatar workshop.
  const r = node(dir, 'tests/independent.mjs', [out], { AAA_HOME: home }, 300000)
  record('A', 'editor in the no-project build (tests/independent.mjs)', r.status === 0, tail(r.out, r.status === 0 ? 1 : 14))
}

// ---------------------------------------------------------------- B: one minimal project
async function configB() {
  const dir = makeCopy('b', ['minimal'])
  const home = storeDir()
  const out = staticChecks('B', dir, home)
  if (!out || !browser) return
  const server = await preview(dir, out, { AAA_HOME: home }).catch((e) => record('B', 'preview starts', false, e.message))
  if (!server) return
  const b = await launch()
  try {
    const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } })
    const doc = await fetch(server.base + '__studio/projects/minimal', { headers: { 'X-Studio': '1' } })
    const decision = await doc.json().catch(() => ({}))
    record('B', 'the registry accepts minimal (no page, no capabilities)', doc.status === 200 && decision.status === 'available', `${doc.status} ${decision.code ?? ''} ${decision.message ?? ''}`)
    const { page, seen, ready } = await open(ctx, server.base + entryOf('minimal'), 'minimal')
    record('B', 'minimal opens to ready', !ready && !seen.errors.length, ready || seen.errors.slice(0, 5).join('\n'))
    if (!ready) {
      const api = await page.evaluate(() => ({ timeline: !!window.__studio.timeline, snapshot: typeof window.__studio.snapshot === 'function', project: window.__studio.project }))
      record('B', 'timeline and state hooks without combat', api.timeline && api.snapshot, JSON.stringify(api))
      // No controls capability: no project control, none of its commands, the link fields at their defaults.
      const ctl = await page.evaluate(() => {
        const s = window.__studio, x = s.snapshot()
        return {
          commands: ['scene.bloom', 'scene.quality', 'scene.reduceFlash', 'fight.test', 'fight.reset', 'audio.mixMute'].filter((c) => s.commands.has(c)),
          elements: [...document.querySelectorAll('#studio .st-ctl-range, #studio .st-ctl-check, #studio .st-ctl-switch')].length,
          bloom: x.bloom, q: x.q,
        }
      })
      record('B', 'no project controls without the capability', !ctl.commands.length && !ctl.elements && ctl.bloom === true && ctl.q === 'auto', JSON.stringify(ctl))
      const res = await page.evaluate(async () => {
        const r = await fetch('/__studio/projects/minimal/editor', { headers: { 'X-Studio': '1' } })
        return r.status
      })
      record('B', 'minimal has a working document', res === 200, 'status ' + res)
    }
    const foreign = seen.requests.filter((u) => /studio-demo|\/projects\/(?!minimal\/)[^/]+\//.test(u))
    record('B', 'minimal asks for nothing of another project', !foreign.length, foreign.slice(0, 5).join('\n'))
    await ctx.close()
  } finally {
    await b.close()
    await server.stop()
  }
}

// ---------------------------------------------------------------- C: alpha and beta
async function configC() {
  const dir = makeCopy('c', ['alpha', 'beta'])
  const home = storeDir()
  const out = staticChecks('C', dir, home)
  if (!out) return
  const wport = await freePort()
  const H = { 'X-Studio': '1', 'Content-Type': 'application/json' }
  const marker = { alpha: 'ALPHA' + Date.now().toString(36), beta: 'BETA' + Date.now().toString(36) }
  const other = { alpha: 'beta', beta: 'alpha' }
  const get = async (base, path) => {
    const r = await fetch(base + path, { headers: H })
    const text = await r.text()
    let json = null
    try {
      json = JSON.parse(text)
    } catch {}
    return { status: r.status, text, json }
  }
  const post = async (base, path, body) => {
    const r = await fetch(base + path, { method: 'POST', headers: H, body: JSON.stringify(body) })
    const text = await r.text()
    let json = null
    try {
      json = JSON.parse(text)
    } catch {}
    return { status: r.status, text, json }
  }

  // Authorization in every backend mode: the editor document and the avatar list of each project.
  const modes = [
    ['backend off', null, {}, { alpha: 200, beta: 200 }],
    ['backend default', true, {}, { alpha: 200, beta: 200 }],
    ['backend AAA_PROJECTS=alpha,beta', true, { AAA_PROJECTS: 'alpha,beta' }, { alpha: 200, beta: 200 }],
    ['backend AAA_PROJECTS=alpha', true, { AAA_PROJECTS: 'alpha' }, { alpha: 200, beta: 403 }],
  ]
  for (const [name, api, extra, want] of modes) {
    const env = { AAA_HOME: home, AAA_PORT: String(wport), ...extra }
    let w, s
    try {
      if (api) w = await writer(dir, env)
      s = await preview(dir, out, env)
      for (const id of ['alpha', 'beta']) {
        const doc = await get(s.base, `__studio/projects/${id}/editor`)
        record('C', `${name}: ${id} editor document ${want[id]}`, doc.status === want[id], `${doc.status} ${doc.json?.code ?? doc.json?.project ?? ''} ${doc.json?.message ?? ''}`)
        const av = await get(s.base, `studio-api/v1/projects/${id}/avatars`)
        record('C', `${name}: ${id} avatar list agrees with the editor`, (av.status === 200) === (want[id] === 200), `avatars ${av.status}, editor wants ${want[id]}`)
      }
      // Write everything each project can keep, through the same routes the Studio uses, in the first two modes:
      // directly into the store (off) and through the local API (default).
      if (name === 'backend off' || name === 'backend default') {
        const tag = name === 'backend off' ? 'off' : 'api'
        for (const id of ['alpha', 'beta']) {
          const m = marker[id] + tag
          const path = `__studio/projects/${id}/editor`
          let doc = (await get(s.base, path)).json
          const state = (extraNote) => ({ note: m + extraNote, removed: [], labels: { ['l-' + m.toLowerCase()]: m }, cues: {}, presets: JSON.stringify({ preset: m }), shaders: JSON.stringify({ shader: m }), prism: '', view: '', models: doc.state.models })
          const saved = await post(s.base, path, { action: 'save', base: doc.revision, state: state(' first'), upload: { label: m + '.glb', base64: triangle(m).toString('base64') } })
          record('C', `${name}: ${id} saves a note, presets, settings and a model`, saved.status === 200, saved.status === 200 ? '' : saved.text.slice(0, 300))
          if (saved.status !== 200) continue
          doc = saved.json
          const second = await post(s.base, path, { action: 'save', base: doc.revision, state: state(' second') })
          const reset = second.status === 200 ? await post(s.base, path, { action: 'reset', base: second.json.revision }) : second
          const restored = reset.status === 200 ? await post(s.base, path, { action: 'restore', base: reset.json.revision, revision: second.json.revision }) : reset
          record('C', `${name}: ${id} revisions, backup (reset) and recovery (restore)`, restored.status === 200 && restored.json.state.note.includes('second') && restored.json.backups.length > 0, restored.text.slice(0, 300))
          const model = doc.state.models.find((x) => x.label.startsWith(m))
          const bytes = model && (await post(s.base, path, { action: 'model', id: model.id }))
          record('C', `${name}: ${id} reads its own model back`, !!bytes && Buffer.from(bytes.json?.base64 ?? '', 'base64').toString('latin1').includes(m), model ? bytes.text.slice(0, 120) : 'the saved model is not listed')
          const note = { id: 'n20261222-000000-' + (id === 'alpha' ? 'aaa' : 'bbb'), text: 'note ' + m, item: 'local', itemName: m, created: '2026-12-22', status: 'new' }
          const n = await post(s.base, `__studio/projects/${id}/notes`, { note })
          record('C', `${name}: ${id} keeps a Studio note`, n.status === 200, n.text.slice(0, 200))
        }
      }
      // What each project can read back must hold none of the other's markers.
      for (const id of ['alpha', 'beta']) {
        for (const path of [`__studio/projects/${id}/editor`, `__studio/projects/${id}/notes`, `__studio/projects/${id}/qa`, `__studio/projects/${id}/assets`, `studio-api/v1/projects/${id}/avatars`]) {
          const r = await get(s.base, path)
          const bad = r.text.includes(marker[other[id]])
          record('C', `${name}: ${path} holds nothing of ${other[id]}`, !bad, bad ? `${path} (${r.status}) contains ${other[id]}'s marker: ${r.text.slice(Math.max(0, r.text.indexOf(marker[other[id]]) - 80), r.text.indexOf(marker[other[id]]) + 40)}` : '')
        }
      }
    } catch (e) {
      record('C', `${name}: servers`, false, e.message)
    } finally {
      await s?.stop()
      await w?.stop()
    }
  }

  // On disk: a file under AAA_HOME/projects/<id>/ and a row with project=<id> hold only <id>'s markers.
  const disk = []
  const walk = (d) => {
    if (!existsSync(d)) return
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name)
      if (e.isDirectory()) walk(p)
      else if (statSync(p).size < 64 << 20) {
        const rel = p.slice(home.length + 1).replaceAll('\\', '/')
        const text = readFileSync(p, 'latin1')
        for (const id of ['alpha', 'beta']) {
          const owner = /(?:^|\/)(alpha|beta)(?:\/|$)/.exec(rel)?.[1]
          if (owner && owner !== id && text.includes(marker[id])) disk.push(`${rel} (${owner}'s) contains ${id}'s marker`)
        }
        if (/\.(db|sqlite)$/.test(e.name)) {
          let db
          try {
            db = new DatabaseSync(p, { readOnly: true })
            for (const { name } of db.prepare("select name from sqlite_master where type='table'").all()) {
              const cols = db.prepare(`pragma table_info("${name}")`).all().map((c) => c.name)
              if (!cols.includes('project')) continue
              for (const row of db.prepare(`select * from "${name}"`).all()) {
                const text = JSON.stringify(row, (_, v) => (v instanceof Uint8Array ? Buffer.from(v).toString('latin1') : typeof v === 'bigint' ? String(v) : v))
                for (const id of ['alpha', 'beta']) if (row.project !== id && text.includes(marker[id])) disk.push(`${rel} table ${name}: a row of project "${row.project}" contains ${id}'s marker`)
              }
            }
          } catch (e) {
            disk.push(`${rel}: could not read (${e.message})`)
          } finally {
            db?.close()
          }
        }
      }
    }
  }
  walk(home)
  record('C', 'AAA_HOME files and database rows stay with their project', !disk.length, disk.slice(0, 10).join('\n'))

  if (!browser) return
  const s = await preview(dir, out, { AAA_HOME: home, AAA_PORT: String(wport) }).catch((e) => record('C', 'preview starts', false, e.message))
  if (!s) return
  const b = await launch()
  try {
    const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } })
    // Two tabs, one per project, at the same time.
    const tabs = {}
    for (const id of ['alpha', 'beta']) {
      tabs[id] = await open(ctx, s.base + entryOf(id), id)
      record('C', `two tabs: ${id} opens to ready`, !tabs[id].ready && !tabs[id].seen.errors.length, tabs[id].ready || tabs[id].seen.errors.slice(0, 5).join('\n'))
    }
    for (const id of ['alpha', 'beta']) {
      const { page, seen, ready } = tabs[id]
      if (!ready) {
        const shown = await page.evaluate(() => [document.documentElement.dataset.fixture, window.__studio.project])
        record('C', `two tabs: ${id}'s tab runs ${id}'s integration`, shown[0] === id, `integration ${shown[0]}, __studio.project ${shown[1]}`)
      }
      const foreign = seen.requests.filter((u) => u.includes('/projects/' + other[id] + '/') || u.includes('project=' + other[id]))
      record('C', `two tabs: ${id} asks for nothing of ${other[id]}`, !foreign.length, foreign.slice(0, 5).join('\n'))
    }
    // Browser storage is one per origin: whatever holds a project's marker must be keyed by that project.
    const rows = await dumpStorage(tabs.alpha.page)
    const leaks = []
    for (const [where, text] of rows)
      for (const id of ['alpha', 'beta'])
        if (text.includes(marker[id]) && !where.toLowerCase().includes(id)) leaks.push(`${where} holds ${id}'s data but is not keyed by "${id}"`)
    record('C', 'localStorage and IndexedDB keep each project under its own key', !leaks.length, leaks.slice(0, 10).join('\n'))
    const shared = rows.filter(([where]) => where.startsWith('localStorage') && !/alpha|beta/i.test(where)).map(([w]) => w.slice(13))
    if (shared.length) console.log(`     note C: localStorage keys shared by every project (settings meant per origin?): ${shared.join(', ')}`)
    // Switching: the alpha tab goes to beta and back.
    const page = tabs.alpha.page
    for (const id of ['beta', 'alpha']) {
      const asked = []
      const listen = (r) => r.url().includes('/__studio/projects/') && asked.push(r.url())
      page.on('request', listen)
      await page.goto(s.base + entryOf(id))
      const ok = await reachReady(page, id)
      page.off('request', listen)
      const wrong = asked.filter((u) => !u.includes('/projects/' + id + '/') && /\/projects\/[^/]+\//.test(u))
      const fixture = await page.evaluate(() => document.documentElement.dataset.fixture)
      record('C', `switching: the tab opens ${id}`, !ok && fixture === id && !wrong.length, ok || (wrong.length ? `asked for another project: ${wrong.join(', ')}` : `integration ${fixture}`))
    }
    await ctx.close()
  } finally {
    await b.close()
    await s.stop()
  }
}

// ---------------------------------------------------------------- run
const started = Date.now()
try {
  for (const c of configs) {
    console.log(`=== ${c}`)
    try {
      await { A: configA, B: configB, C: configC }[c]()
    } catch (e) {
      record(c, 'harness', false, e.stack)
    }
  }
} finally {
  for (const f of cleanup.reverse()) await f()
}
console.log('not covered: worker jobs and their outputs, QA bundles written by a run, VFX jobs, presets edited in the panels (only through the document)')
const failed = results.filter((r) => !r.ok)
mkdirSync(join(repo, 'work/logs'), { recursive: true })
writeFileSync(join(repo, 'work/logs/projects-matrix.json'), JSON.stringify({ configs, seconds: Math.round((Date.now() - started) / 1000), results }, null, 1))
console.log(`${results.length - failed.length} of ${results.length} checks passed in ${Math.round((Date.now() - started) / 1000)} s${keep ? '; copies kept in ' + TMP : ''}`)
for (const f of failed) console.log(`  FAIL ${f.config} ${f.check}`)
process.exitCode = failed.length ? 1 : 0
