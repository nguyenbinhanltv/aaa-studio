// One project registry for Vite, the local API and the avatar routes (apps/api/registry.ts, docs/architecture/local.md#projects).
//   node tests/project-registry.mjs [endpoints|build|broken]        temp folders only, nothing played; `broken` opens a browser
// endpoints: two non-legacy packages (alpha, beta), a folder with only project.json (plain), an unknown id and a bad id,
//   through the Vite routes (editor, avatars, notes, VFX jobs) with the API off, on with its default policy, and on with
//   an allow list. Editor and avatar routes must give the same answer for every id, open-save-reopen must keep each
//   project's own data, and the API must open exactly what Vite opens.
// build: a full Studio build of a tree holding only alpha, beta and gamma (no page of its own: the Studio supplies it),
//   passes, and every page has the library of effects; a missing vendor manifest or a file with a wrong SHA-256 stops it.
// broken: one right package beside one for each rule a package can break. The development server and the local API start, say
//   folder and reason in one line each, and open the right one; the project list has a card for each, in both languages and
//   both themes, that is no link and says the reason and the file to repair, and the addresses of a broken one lead there.
//   A build and the hosted server stop.
import './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { launch } from './lib/studio-page.mjs'
import { cloneTree, removeTree } from './lib/tree-clone.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
process.chdir(ROOT)
const only = process.argv[2]
const want = (part) => !only || only === part
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'project-registry-'))
const FIXTURE = path.join(tmp, 'projects')
const LOCAL_ONLY = ['AAA_PROJECT', 'AAA_PROJECTS', 'AAA_PORT']
for (const k of LOCAL_ONLY) delete process.env[k]
process.env.AAA_HOME = path.join(tmp, 'home')
let checks = 0
const same = (a, b, what) => (checks++, assert.deepEqual(a, b, what))

/** A minimal package: project.json, index.html with the Studio's entry comment, studio/index.ts. */
function pack(root, id, extra = {}, code = true) {
  fs.mkdirSync(path.join(root, id, 'studio'), { recursive: true })
  const meta = code ? { id, name: id[0].toUpperCase() + id.slice(1), entry: `/projects/${id}/index.html`, integration: 'studio/index.ts', ...extra } : { id, name: 'Plain' }
  fs.writeFileSync(path.join(root, id, 'project.json'), JSON.stringify(meta, null, 1))
  if (!code) return
  fs.writeFileSync(path.join(root, id, 'index.html'), '<!doctype html>\n<html lang="vi"><head><meta charset="utf-8"><title>Studio</title></head>\n<body><div id="studio"></div><!-- studio entry --></body></html>\n')
  fs.writeFileSync(
    path.join(root, id, 'studio', 'index.ts'),
    `import { emptyResources, type Integration } from '../../../packages/project-api'\n` +
      `export const integration: Integration = {\n  async resources() { return emptyResources() },\n  async start(s) { s.boot.done(); document.body.dataset.started = '${id}' },\n}\n`,
  )
}
pack(FIXTURE, 'alpha')
pack(FIXTURE, 'beta', { capabilities: ['practice'] })
pack(FIXTURE, 'plain', {}, false)

const report = {}
try {
  if (want('endpoints')) await endpoints()
  if (want('build')) build()
  if (want('broken')) await broken()
  console.log(JSON.stringify(report, null, 1))
  console.log(`project-registry: ${checks} checks passed`)
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}

async function endpoints() {
  const registry = await import('../apps/api/registry.ts')
  registry.useProjectsRootForTests(FIXTURE)
  const { LocalStore } = await import('../apps/api/local.ts')
  const { start, configuredProjects } = await import('../apps/api/server.ts')
  const { client, keyPath } = await import('../apps/api/client.ts')
  const { preview } = await import('vite')
  // The Vite routes as vite.config.ts builds them, on the fixture's packages (a config file in the temp folder that
  // imports tools/ by absolute path: work/ may be a link to another checkout).
  const scratch = path.join(tmp, 'config')
  fs.mkdirSync(scratch)
  const tool = (f) => JSON.stringify(path.join(ROOT, 'tools', f).replaceAll('\\', '/'))
  const dist = path.join(tmp, 'dist')
  fs.mkdirSync(dist)
  fs.writeFileSync(path.join(dist, 'index.html'), '<!doctype html><title>home</title>')
  const config = path.join(scratch, 'vite.config.mjs')
  fs.writeFileSync(
    config,
    [
      `import { studioRegistry } from ${tool('project-packages.ts')}`,
      `import { projectEditor } from ${tool('vite-project.ts')}`,
      `import { projectScope } from ${tool('project-scope.ts')}`,
      `import { studioAvatars } from ${tool('vite-avatars.ts')}`,
      `import { studioNotes } from ${tool('vite-studio-notes.ts')}`,
      `const registry = studioRegistry(false, ${JSON.stringify(FIXTURE)})`,
      `export default { logLevel: 'error', plugins: [projectEditor(registry), projectScope(registry), studioNotes(), studioAvatars(registry)] }`,
    ].join('\n'),
  )
  const vite = await preview({ configFile: config, cacheDir: path.join(tmp, 'vite'), build: { outDir: dist }, preview: { host: '127.0.0.1', port: 0 } })
  const origin = vite.resolvedUrls.local[0].replace(/\/$/, '')
  const ask = async (route, body) => {
    const r = await fetch(origin + route, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'X-Studio': '1', ...(body !== undefined && { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await r.text()
    let doc = null
    try {
      doc = JSON.parse(text)
    } catch {}
    return { status: r.status, doc }
  }
  const code = (r) => r.doc?.code ?? r.doc?.error?.code?.toUpperCase() ?? (Array.isArray(r.doc) ? 'OK' : r.doc?.project ? 'OK' : String(r.status))
  const IDS = ['alpha', 'beta', 'plain', 'nope', 'Bad']
  /** Every id through the editor and the avatar route; the two must agree on every one. */
  async function matrix(mode) {
    const rows = (report[mode] = {})
    for (const id of IDS) {
      const editor = await ask(`/__studio/projects/${id}/editor`)
      const avatar = await ask(`/studio-api/v1/projects/${id}/avatars`)
      rows[id] = { editor: [editor.status, code(editor)], avatar: [avatar.status, code(avatar)] }
    }
    return rows
  }
  /** Open, save, open again: the note this mode wrote is read back, and the other project keeps its own. */
  async function saveReopen(mode, id, other) {
    const before = await ask(`/__studio/projects/${id}/editor`)
    same(before.status, 200, `${mode}: ${id} opens`)
    const saved = await ask(`/__studio/projects/${id}/editor`, { action: 'save', base: before.doc.revision, state: { ...before.doc.state, note: `${id} in ${mode}` } })
    same([saved.status, saved.doc.revision], [200, before.doc.revision + 1], `${mode}: ${id} saves`)
    const again = await ask(`/__studio/projects/${id}/editor`)
    same([again.doc.project, again.doc.state.note], [id, `${id} in ${mode}`], `${mode}: ${id} reopens with its note`)
    if (other) {
      const theirs = await ask(`/__studio/projects/${other}/editor`)
      same(theirs.doc.state.note.includes(id), false, `${mode}: ${other} does not see ${id}'s note`)
    }
    return before.doc.state.note
  }
  const expectAgree = (rows, mode) => {
    for (const id of IDS) {
      const { editor, avatar } = rows[id]
      if (rows[id].listed) continue
      same(editor[0], avatar[0], `${mode}: ${id}: editor ${editor} and avatar ${avatar} agree`)
    }
  }
  try {
    // ---- API off ----
    let rows = await matrix('off')
    same(rows.alpha, { editor: [200, 'OK'], avatar: [200, 'OK'] }, 'off: alpha')
    same(rows.beta, { editor: [200, 'OK'], avatar: [200, 'OK'] }, 'off: beta')
    same(rows.plain, { editor: [404, 'PROJECT_UNSUPPORTED'], avatar: [404, 'PROJECT_UNSUPPORTED'] }, 'off: a manifest alone opens neither route')
    same(rows.nope, { editor: [404, 'PROJECT_NOT_FOUND'], avatar: [404, 'PROJECT_NOT_FOUND'] }, 'off: unknown id')
    same(rows.Bad, { editor: [400, 'BAD_PROJECT_ID'], avatar: [400, 'BAD_PROJECT_ID'] }, 'off: bad id')
    expectAgree(rows, 'off')
    await saveReopen('off', 'alpha', 'beta')
    await saveReopen('off', 'beta', 'alpha')
    const made = await ask('/studio-api/v1/projects/alpha/avatars', { name: 'Một' })
    same(made.status < 300, true, 'off: alpha makes a character ' + made.status)
    same((await ask('/studio-api/v1/projects/alpha/avatars')).doc.length, 1, 'off: alpha lists its character')
    same((await ask('/studio-api/v1/projects/beta/avatars')).doc.length, 0, 'off: beta lists none')
    same([(await ask('/__studio/projects/alpha/notes')).status, code(await ask('/__studio/projects/plain/notes'))], [200, 'PROJECT_UNSUPPORTED'], 'off: notes follow the registry')
    same(code(await ask('/__studio/projects/alpha/vfx/job')), 'CAPABILITY_MISSING', 'off: VFX jobs need the capability')
    same(code(await ask('/__studio/projects/plain')), 'PROJECT_UNSUPPORTED', 'off: the decision route explains')
    report.registry = (await ask('/__studio/registry')).doc.map((r) => [r.id, r.status, r.kind ?? null])

    // ---- API on: default policy, then the owner's allow lists ----
    for (const [mode, list] of [['default', ''], ['explicit', 'alpha'], ['data', 'alpha,plain']]) {
      if (list) process.env.AAA_PROJECTS = list
      else delete process.env.AAA_PROJECTS
      const s = await LocalStore.open()
      let api
      try {
        const opened = await configuredProjects(s)
        report[mode + '_opened'] = opened
        api = await start(s, opened, 0)
        const port = api.address().port
        process.env.AAA_PORT = String(port)
        rows = await matrix(mode)
        if (mode === 'default') {
          same(opened, ['alpha', 'beta'], 'default: the API opens both installed packages')
          same(rows.alpha, { editor: [200, 'OK'], avatar: [200, 'OK'] }, 'default: alpha through the API')
          same(rows.beta, { editor: [200, 'OK'], avatar: [200, 'OK'] }, 'default: beta through the API')
          const note = await saveReopen(mode, 'alpha', 'beta')
          same(note, 'alpha in off', 'default: alpha reopens with what was saved while the API was off')
          same((await ask('/studio-api/v1/projects/alpha/avatars')).doc.length, 1, 'default: alpha\'s character through the API')
          const read = (p) => client('read', p, fs.readFileSync(keyPath('read', p, process.env.AAA_HOME), 'utf8'), port)
          same((await read('alpha')('capabilities')).features, ['vfx-library'], 'default: alpha declares nothing, and has the library')
          same((await read('beta')('capabilities')).features, ['vfx-library', 'practice'], 'default: beta declares practice')
        } else if (mode === 'explicit') {
          same(opened, ['alpha'], 'explicit: the API opens the allow list')
          same(rows.alpha, { editor: [200, 'OK'], avatar: [200, 'OK'] }, 'explicit: alpha')
          same(rows.beta, { editor: [403, 'PROJECT_NOT_AUTHORIZED'], avatar: [403, 'PROJECT_NOT_AUTHORIZED'] }, 'explicit: beta is refused by both routes')
          same(code(await ask('/__studio/projects/beta/notes')), 'PROJECT_NOT_AUTHORIZED', 'explicit: and by the tool routes')
          await saveReopen(mode, 'alpha')
        } else {
          same(opened, ['alpha', 'plain'], 'data: a listed data-only id is opened by the API')
          same(rows.plain, { editor: [403, 'NOT_EDITABLE'], avatar: [200, 'OK'] }, 'data: listed data-only: characters, no workspace')
          rows.plain.listed = true
          const owner = client('owner', 'plain', fs.readFileSync(keyPath('owner', 'plain', process.env.AAA_HOME), 'utf8'), port)
          await assert.rejects(owner('editor'), /FORBIDDEN/, 'data: the API refuses its workspace too')
          checks++
        }
        expectAgree(rows, mode)
      } finally {
        if (api) await new Promise((done) => api.close(done))
        await s.close()
      }
    }
  } finally {
    delete process.env.AAA_PROJECTS
    delete process.env.AAA_PORT
    await vite.close()
  }
}

function build() {
  // A tree with only the fixture's packages: the Studio's own folders are linked, the pages copied.
  const sandbox = path.join(tmp, 'sandbox')
  fs.mkdirSync(sandbox)
  const links = ['node_modules', 'apps', 'packages', 'tools', 'LICENSES', 'vendor']
  for (const dir of links) fs.symlinkSync(path.join(ROOT, dir), path.join(sandbox, dir), 'junction')
  for (const f of ['index.html', 'editor.html', 'vite.config.ts', 'tsconfig.json']) fs.copyFileSync(path.join(ROOT, f), path.join(sandbox, f))
  const projects = path.join(sandbox, 'projects')
  pack(projects, 'alpha')
  pack(projects, 'beta', { capabilities: ['practice'] })
  pack(projects, 'gamma')
  fs.rmSync(path.join(projects, 'gamma', 'index.html'))
  fs.writeFileSync(path.join(projects, 'gamma', 'project.json'), JSON.stringify({ id: 'gamma', name: 'Gamma', integration: 'studio/index.ts' }))
  // Beta serves a file of its own, out of its own folder.
  const source = 'public/assets/beta/mark.json', mark = '{"mark":"beta"}\n', sha256 = crypto.createHash('sha256').update(mark).digest('hex')
  for (const [f, text] of [[source, mark], ['catalog/sources.json', JSON.stringify({ public: [source] })], ['catalog/assets.json', JSON.stringify({ project: 'beta', scope: 'private', assets: [{ id: 'mark', source, sha256 }] })]]) {
    fs.mkdirSync(path.dirname(path.join(projects, 'beta', f)), { recursive: true })
    fs.writeFileSync(path.join(projects, 'beta', f), text)
  }
  const run = (label) => {
    const out = path.join(tmp, 'out-' + label)
    const r = spawnSync(process.execPath, ['-e', `import('vite').then((v) => v.build({ logLevel: 'error', build: { outDir: ${JSON.stringify(out)}, emptyOutDir: true } })).catch((e) => { console.error(String(e && e.message || e)); process.exit(1) })`], {
      cwd: sandbox,
      encoding: 'utf8',
      timeout: 300000,
      env: { ...process.env, VITE_EDITOR_ONLY: '' },
    })
    return { code: r.status, err: (r.stderr || '') + (r.stdout || ''), out }
  }
  try {
    const plain = run('plain')
    same(plain.code, 0, 'build: packages without capabilities build\n' + plain.err.slice(-2000))
    const page = fs.readFileSync(path.join(plain.out, 'projects', 'alpha', 'index.html'), 'utf8')
    same([page.includes('importmap'), page.includes('/apps/studio/boot.ts') || page.includes('<script type="module"')], [true, true], 'build: alpha\'s page has the Studio, and the import map of the library\'s effects')
    const supplied = fs.readFileSync(path.join(plain.out, 'projects', 'gamma', 'index.html'), 'utf8')
    same([/<title>Gamma · Studio<\/title>/.test(supplied), /<script type="module"[^>]*src="\/assets\//.test(supplied)], [true, true], 'build: gamma gets the Studio\'s page with the Studio in it')
    same(fs.existsSync(path.join(projects, 'gamma', 'index.html')), false, 'build: nothing written into the package')
    same(fs.readFileSync(path.join(plain.out, 'assets/beta/mark.json'), 'utf8'), mark, 'build: beta\'s own public file, at its address')
    // The dev server answers the same URL with the same page (no file on disk).
    const dev = spawnSync(
      process.execPath,
      [
        '-e',
        `import('vite').then(async (v) => { const s = await v.createServer({ logLevel: 'error', cacheDir: ${JSON.stringify(path.join(tmp, 'dev-deps'))}, optimizeDeps: { noDiscovery: true, include: [] }, server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } }); await s.listen(); const base = s.resolvedUrls.local[0]; const out = {}; for (const u of ['projects/gamma/', '?project=gamma', 'projects/alpha/index.html', 'assets/beta/mark.json']) { const r = await fetch(base + u); out[u] = [r.status, await r.text()] } await s.close(); console.log(JSON.stringify(out)); process.exit(0) }).catch((e) => { console.error(String(e && e.message || e)); process.exit(1) })`,
      ],
      { cwd: sandbox, encoding: 'utf8', timeout: 120000, env: { ...process.env, AAA_HOME: path.join(tmp, 'dev-home') } },
    )
    same(dev.status, 0, 'dev: the server starts\n' + dev.stderr.slice(-800))
    const pages = JSON.parse(dev.stdout.trim().split('\n').pop())
    for (const u of ['projects/gamma/', '?project=gamma'])
      same([pages[u][0], pages[u][1].includes('Gamma · Studio'), pages[u][1].includes('/apps/studio/boot.ts')], [200, true, true], 'dev: ' + u + ' is the Studio\'s page for gamma')
    same(pages['projects/alpha/index.html'][1].includes('/apps/studio/boot.ts'), true, 'dev: alpha keeps its own page')
    same(pages['assets/beta/mark.json'], [200, mark], 'dev: beta\'s own public file, at the same address')
    report.build = { plain: 'built', pageless: 'built', dev: 'served' }
    fs.unlinkSync(path.join(sandbox, links.pop())) // vendor: from here on it is not there, then a folder of its own
    const missing = run('missing')
    same(missing.code !== 0 && /00gamedevs[\\/]manifest\.json/.test(missing.err), true, 'build: without vendor/ it stops\n' + missing.err.slice(-800))
    const vendor = path.join(sandbox, 'vendor', '00gamedevs')
    fs.mkdirSync(vendor, { recursive: true })
    fs.writeFileSync(path.join(vendor, 'fx.js'), '/* The MIT License */ export default () => {}\n')
    fs.writeFileSync(path.join(vendor, 'manifest.json'), JSON.stringify({ assets: [{ id: 'fx', name: 'fx', category: 'x', seconds: 1, page: '', sha256: '0'.repeat(64) }] }))
    const tampered = run('tampered')
    same(tampered.code !== 0 && /fx\.js does not match manifest\.json/.test(tampered.err), true, 'build: a wrong SHA-256 stops the build\n' + tampered.err.slice(-800))
    report.build.vfx = { missing: 'stopped', tampered: 'stopped' }
  } finally {
    // Remove the links themselves before the folder, so nothing is followed into the repository.
    for (const dir of links) {
      const link = path.join(sandbox, dir)
      try {
        fs.unlinkSync(link)
      } catch {
        fs.rmdirSync(link)
      }
      assert.equal(fs.existsSync(link), false, 'link removed: ' + dir)
    }
    for (const dir of links) assert.ok(fs.existsSync(path.join(ROOT, dir)), 'repository folder intact: ' + dir)
  }
}

async function broken() {
  const copy = path.join(tmp, 'broken'), links = ['node_modules', 'apps/node_modules'], projects = path.join(copy, 'projects')
  fs.mkdirSync(copy)
  const running = new Set()
  /** A program that stays open, from the copy: what it wrote until `ready` finds what it waits for. */
  const open = (args, env, ready) =>
    new Promise((ok, fail) => {
      const child = spawn(process.execPath, args, { cwd: copy, env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0', ...env }, stdio: ['ignore', 'pipe', 'pipe'] })
      const it = { said: '', stop: () => new Promise((r) => (child.exitCode !== null || child.signalCode ? r() : (child.once('exit', r), child.kill()))) }
      running.add(it)
      const late = setTimeout(() => fail(Error('did not start in 60 s:\n' + it.said)), 60000)
      const look = (d) => {
        it.said += d
        const m = ready.exec(it.said)
        if (m) (clearTimeout(late), ok(Object.assign(it, { at: m[1] })))
      }
      child.stdout.on('data', look)
      child.stderr.on('data', look)
      child.once('exit', (code) => (clearTimeout(late), fail(Error(`ended with ${code}:\n${it.said}`))))
    })
  const ends = (args, env = {}) => {
    const r = spawnSync(process.execPath, args, { cwd: copy, encoding: 'utf8', timeout: 300000, env: { ...process.env, VITE_EDITOR_ONLY: '', ...env } })
    return { code: r.status, said: (r.stderr || '') + (r.stdout || '') }
  }
  const vite = (call) => ['-e', `import('vite').then(async (v) => { ${call} }).catch((e) => { console.error(e); process.exit(1) })`]
  let browser
  try {
    cloneTree(copy, [], links)
    pack(projects, 'alpha')
    // A folder for each rule: its project.json, or that and one more file.
    const EVIL = '<img src=x onerror="window.hit=1">'
    const good = (id, more) => ({ id, name: 'Nice ' + id, integration: 'studio/index.ts', ...more })
    // Win32 forbids C0 controls in a path. Keep the line break and terminal control hazards
    // with the Unicode line separator and C1 CSI there. The manifest cases still use LF and ESC.
    const twoLines = process.platform === 'win32' ? 'two\u2028lines \u009b31mred' : 'two\nlines \u001b[31mred'
    const cases = {
      torn: 'no JSON\r\nat all', list: [good('list'), 'catalog/assets.json', '{ "assets": ['], array: [[]], twin: good('alpha', { name: 'Alpha' }), nameless: good('nameless', { name: undefined }),
      field: good('field', { [EVIL + '\n\u001b[31m']: 1 }), typo: good('typo', { name: 'Typo ' + EVIL, capabilities: ['practice', EVIL] }), twice: good('twice', { capabilities: ['audio', 'audio'] }),
      schema: good('schema', { $schema: 1 }), qa: good('qa', { qa: { silver: [] } }), golden: good('golden', { qa: { golden: 'crane' } }), old: good('old', { legacy: 'true' }), light: good('light', { lightItem: 'A B' }),
      cloud: good('cloud', { storage: 'cloud' }), away: good('away', { catalog: '../x.json' }), home: good('home'), module: good('module', { integration: 'studio/main.ts' }), empty: good('empty'),
      entry: good('entry', { entry: '/x.html' }), pageless: good('pageless', { entry: '/projects/pageless/index.html' }), budgets: good('budgets', { capabilities: ['asset-budgets'] }),
      'Nice copy': good('nice'), [twoLines]: good('two'), 'local-copy': good('local-copy'), first: good('first', { legacy: true }), second: good('second', { legacy: true }),
    }
    for (const [id, given] of Object.entries(cases)) {
      const [manifest, file, text] = Array.isArray(given) ? given : [given]
      fs.mkdirSync(path.join(projects, id, 'studio'), { recursive: true })
      if (id !== 'empty') fs.writeFileSync(path.join(projects, id, 'studio', 'index.ts'), 'export const integration = {}\n')
      if (file) (fs.mkdirSync(path.dirname(path.join(projects, id, file)), { recursive: true }), fs.writeFileSync(path.join(projects, id, file), text))
      fs.writeFileSync(path.join(projects, id, 'project.json'), typeof manifest === 'string' ? manifest : JSON.stringify(manifest))
    }
    fs.mkdirSync(path.join(projects, 'folder', 'project.json'), { recursive: true })
    const { scanPackages } = await import('../apps/api/registry.ts')
    const { packages, problems } = scanPackages(projects)
    same([packages.map((p) => p.id), problems.map((p) => p.id).sort()], [['alpha'], [...Object.keys(cases), 'folder'].sort()], 'broken: the registry finds each')
    const env = { AAA_HOME: path.join(tmp, 'home-of-broken') }
    /** What a person reads in the terminal: a line for each broken folder with its reason, and no stack trace. */
    const terminal = (what, said) => {
      const lines = said.split('\n')
      for (const { id, reason } of problems) {
        const own = lines.filter((l) => l.includes(`projects/${id.replace(/[\n \u001b\u2028\u009b]+/g, ' ')} `))
        same([own.length, own[0]?.includes(reason)], [1, true], `${what}: one line for ${id}: ${reason}\n${said.slice(0, 3000)}`)
      }
      same([/^\s+at /m.test(said), /\u001b\[31m|\u009b31m/.test(said)], [false, false], what + ': no stack trace, and no sign of the file that colours the terminal')
    }

    const dev = await open(vite(`const s = await v.createServer({ cacheDir: ${JSON.stringify(path.join(tmp, 'broken-deps'))}, server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } }); await s.listen(); console.log('at ' + s.resolvedUrls.local[0] + ' .')`), env, /^at (\S+) \.$/m)
    terminal('dev', dev.said)
    const ask = async (url) => {
      const r = await fetch(dev.at + url, { headers: { 'X-Studio': '1' } })
      return [r.status, await r.json()]
    }
    for (const route of ['__studio/projects/typo', '__studio/projects/typo/editor', '__studio/projects/typo/notes', 'studio-api/v1/projects/typo/avatars']) {
      const [status, said] = await ask(route)
      same([status, JSON.stringify(said).includes('capabilities')], [422, true], `broken: ${route} says why: ${JSON.stringify(said)}`)
    }
    same((await ask('__studio/projects/alpha/editor'))[0], 200, 'broken: the right one has its document')

    browser = await launch()
    const errors = [], english = new Map()
    for (const lang of ['en', 'vi']) {
      const p = await browser.newPage({ studioLang: lang, viewport: { width: 1366, height: 900 } })
      p.on('pageerror', (e) => errors.push(e.message))
      const cards = () =>
        p.$$eval('[data-broken]', (all) =>
          all.map((c) => ({
            id: c.dataset.broken, name: c.querySelector('h2').textContent, why: c.querySelector('[data-why]').textContent, english: !!c.querySelector('[data-why][lang="en"]'),
            repair: c.querySelector('[data-repair]').textContent, active: c.matches('a') || c.querySelectorAll('a,button,input,[tabindex]').length > 0, read: c.checkVisibility() && !c.closest('[aria-hidden="true"]'),
            cut: c.scrollWidth > c.clientWidth || c.scrollHeight > c.clientHeight,
          })),
        )
      // A fresh Vite cache transforms the whole Studio graph on the first navigation. On Windows
      // this can outlast Playwright's 30 s default. All page, keyboard and repair checks are unchanged.
      const cold = process.platform === 'win32' && lang === 'en'
      const opened = performance.now()
      await p.goto(dev.at + 'studio', cold ? { timeout: 120_000 } : {})
      if (cold) console.log('[registry] cold Vite navigation', Math.round(performance.now() - opened), 'ms')
      await p.waitForSelector('[data-broken]')
      const shown = await cards()
      same([shown.map((c) => c.id).sort(), await p.$$eval('[data-project]', (all) => all.map((c) => c.dataset.project))], [problems.map((x) => x.id).sort(), ['alpha']], `list ${lang}: a card for each, and the right one as ever`)
      for (const c of shown) {
        const { name, reason, file } = problems.find((x) => x.id === c.id)
        same([c.name, c.active, c.read, c.cut], [name, false, true, false], `list ${lang}: ${c.id} is no link, can be read, and is not cut off`)
        same([c.repair.includes(file), c.english], [true, false], `list ${lang}: ${c.id} names the file, and the page has words for "${reason}"`)
        if (lang === 'en') english.set(c.id, c.why)
        else same(c.why === english.get(c.id), false, `list ${lang}: ${c.id} says it in Vietnamese: ${c.why}`)
      }
      for (const [id, text] of [['field', EVIL], ['typo', JSON.stringify(EVIL)]]) same(shown.find((c) => c.id === id).why.includes(text), true, `list ${lang}: ${id}: what the file says stands there as text`)
      const page = await p.evaluate(() => ({ html: document.body.outerHTML, hit: window.hit, img: document.querySelectorAll('#project-list img').length }))
      same([page.hit, page.img, page.html.includes(copy) || page.html.includes(ROOT)], [undefined, 0, false], `list ${lang}: words of a file are never markup, and no path of this computer is on the page`)
      // A reader finds each by its heading; Tab goes from the right card to the form and stops at no broken one.
      same(await p.getByRole('heading', { level: 2, name: 'Typo ' + EVIL, exact: true }).count(), 1, `list ${lang}: a heading for a screen reader`)
      await p.focus('[data-project="alpha"] a')
      const stops = []
      for (let i = 0; i < 2; i++) (await p.keyboard.press('Tab'), stops.push(await p.evaluate(() => document.activeElement.id || document.activeElement.textContent.trim())))
      same(stops[1], 'project-name', `list ${lang}: Tab goes on to the form: ${stops}`)
      // Every address of a broken one says so, with its card first.
      for (const at of ['?project=typo', 'studio?project=typo&ws=vfx', 'editor.html?project=typo', 'projects/typo/', 'projects/typo/index.html?project=typo']) {
        await p.goto(dev.at + at)
        await p.waitForSelector('[data-broken]')
        const said = await p.evaluate(() => [document.querySelector('#home-hint').textContent, document.querySelector('#project-list > *').dataset.broken])
        same([said[0].includes('Typo ' + EVIL), said[1]], [true, 'typo'], `address ${lang}: ${at}: ${said[0]}`)
      }
      // A name that begins like the id of a project made in the Studio, and one that an address has to encode.
      for (const [at, id] of [['?project=local-copy', 'local-copy'], ['editor.html?project=local-copy', 'local-copy'], ['projects/local-copy/', 'local-copy'], ['projects/Nice%20copy/', 'Nice copy'], ['?project=Nice%20copy', 'Nice copy']]) {
        await p.goto(dev.at + at)
        await p.waitForSelector('[data-broken]')
        same(await p.evaluate(() => document.querySelector('#project-list > *').dataset.broken), id, `address ${lang}: ${at}`)
      }
      // A new project may not take the name of one that only waits for its repair.
      await p.fill('#project-name', 'nice CLOUD')
      await p.press('#project-name', 'Enter')
      same(await p.isVisible('#create-problem'), true, `list ${lang}: the name of a broken one is taken`)
      for (let theme = 0; theme < 3; theme++) {
        await p.click('#home-theme')
        await p.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') })
        const bad = await p.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations.map((v) => v.id + ' ' + v.nodes[0].html))
        same(bad, [], `list ${lang}: axe`)
      }
      await p.close()
    }
    // The right one opens beside them.
    const p = await browser.newPage()
    p.on('pageerror', (e) => errors.push(e.message))
    await p.goto(dev.at + '?project=alpha')
    await p.waitForFunction(() => document.body.dataset.started === 'alpha', null, { timeout: 60000 })
    same(errors, [], 'broken: no error on any page')
    await browser.close()
    await dev.stop()

    // The local API says the same at its start. It asks for the port itself, so a free one is found first.
    const free = await new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => r(port)) }) })
    const api = await open(['apps/api/server.ts'], { ...env, AAA_PORT: String(free) }, /^(typo) PROJECT_INVALID .*\n/m)
    await new Promise((r) => setTimeout(r, 200))
    // "Nice copy", "home" and the name of two lines can be no id at all: the API says that of them.
    const told = api.said.split('\n').filter((l) => / (PROJECT_INVALID|BAD_PROJECT_ID) /.test(l))
    same([/^alpha \S/m.test(api.said), told.length], [true, problems.length], 'api: opens the right one, and has one line for each other: ' + api.said)
    for (const { id, reason } of problems) if (!['Nice copy', 'home', twoLines].includes(id)) same(told.some((l) => l.startsWith(id + ' PROJECT_INVALID ') && l.endsWith(reason)), true, `api: ${id}: ${reason}`)
    await api.stop()

    // The tool that writes a catalogue opens the package whose catalogue is broken: that is the repair.
    fs.writeFileSync(path.join(projects, 'list', 'catalog', 'sources.json'), JSON.stringify({ public: [] }))
    const wrote = ends(['tools/studio/project-catalog.mjs', '--project', 'list', '--write'])
    same([wrote.code, scanPackages(projects).packages.map((x) => x.id)], [0, ['alpha', 'list']], 'broken: its catalogue is written again\n' + wrote.said)

    // What people are given is whole or not at all.
    const out = path.join(tmp, 'broken-out')
    const built = ends(vite(`await v.build({ logLevel: 'error', build: { outDir: ${JSON.stringify(out)} } })`))
    same([built.code, /Invalid project package: .*projects\/typo: "capabilities"/.test(built.said), fs.existsSync(out)], [1, true, false], 'build: stops\n' + built.said.slice(-1500))
    const { build: bundle } = await import('esbuild')
    await bundle({ absWorkingDir: copy, entryPoints: ['apps/host/server.ts'], bundle: true, platform: 'node', format: 'esm', loader: { '.css': 'text' }, outfile: path.join(copy, 'server.mjs'), logLevel: 'error' })
    const hosted = ends(['server.mjs', 'studio'], { ...env, AAA_ORIGIN: 'http://studio.test', PORT: '0', HEALTH_PORT: '0' })
    same([hosted.code, /Invalid project package: .*projects\/typo: "capabilities"/.test(hosted.said)], [1, true], 'hosted: stops\n' + hosted.said.slice(-1500))
    report.broken = { packages: problems.length, dev: 'opens the others', api: 'opens the others', build: 'stopped', hosted: 'stopped' }
  } finally {
    await browser?.close()
    for (const it of running) await it.stop()
    removeTree(copy, links)
  }
}
