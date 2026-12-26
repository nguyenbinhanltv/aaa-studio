// One project registry for Vite, the local API and the avatar routes (apps/api/registry.ts, docs/architecture/local.md#projects).
//   node tests/project-registry.mjs [endpoints|build|broken]        nothing played; temp folders only
// endpoints: two non-legacy packages (alpha, beta), a folder with only project.json (plain), an unknown id and a bad id,
//   through the Vite routes (editor, avatars, notes, VFX jobs) with the API off, on with its default policy, and on with
//   an allow list. Editor and avatar routes must give the same answer for every id, open-save-reopen must keep each
//   project's own data, and the API must open exactly what Vite opens.
// build: a full Studio build of a tree holding only alpha, beta and gamma (no page of its own: the Studio supplies it),
//   passes, and every page has the library of effects; a missing vendor manifest or a file with a wrong SHA-256 stops it.
// broken: in a copy of the checkout with harbour and two packages nobody can read, `vite` (npm run dev) starts, the terminal
//   names each in one line, and in a browser the project list has harbour to open and a card for each with the reason and
//   the file to repair, in both languages; a build and the hosted server refuse. Repaired, the package is there again.
import './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { cloneTree, removeTree } from './lib/tree-clone.mjs'
import { launch } from './lib/studio-page.mjs'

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
      `const registry = studioRegistry(false, { root: ${JSON.stringify(FIXTURE)} })`,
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
  const links = ['node_modules', 'apps', 'packages', 'tools', 'vendor']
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
  const LINKS = ['node_modules', 'apps/node_modules']
  const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'project-registry-broken-'))
  const cache = path.join(ROOT, 'node_modules/.vite', path.basename(dir)) // vite.config.ts names it so, in the shared node_modules
  const env = { ...process.env, AAA_HOME: path.join(tmp, 'broken-home'), VITE_EDITOR_ONLY: '', VITE_FRONT_ONLY: '', NO_COLOR: '1' }
  const vite = path.join(ROOT, 'node_modules/vite/bin/vite.js')
  let dev, browser
  /** Vite as `npm run dev` starts it; `said`: all it wrote until it answered. */
  const start = () =>
    new Promise((done, fail) => {
      let said = ''
      dev = spawn(process.execPath, [vite, '--host', '127.0.0.1', '--port', '0'], { cwd: dir, env, stdio: ['ignore', 'pipe', 'pipe'] })
      const late = setTimeout(() => fail(Error('dev: it does not start\n' + said)), 60000)
      for (const out of [dev.stdout, dev.stderr])
        out.on('data', (d) => {
          said += d
          const at = /http:\/\/127\.0\.0\.1:\d+/.exec(said)
          if (at) clearTimeout(late), done({ base: at[0], said })
        })
      dev.once('exit', (code) => fail(Error(`dev: it ended with ${code}\n` + said)))
    })
  const stop = () =>
    new Promise((done) => {
      if (!dev || dev.exitCode !== null) return done()
      dev.removeAllListeners('exit').once('exit', done)
      dev.kill()
    })
  try {
    cloneTree(dir, ['harbour'], LINKS)
    pack(path.join(dir, 'projects'), 'lantern', { capabilities: ['practice', 'vfx-library'] })
    const right = JSON.parse(fs.readFileSync(path.join(dir, 'projects/lantern/project.json'), 'utf8'))
    pack(path.join(dir, 'projects'), 'mast')
    fs.mkdirSync(path.join(dir, 'projects/mast/catalog'))
    fs.writeFileSync(path.join(dir, 'projects/mast/catalog/assets.json'), '{\n  "project": mast\n}\n')
    const LEFT_OUT = [
      ['lantern', 'project.json', /"capabilities" may list only .*, not "vfx-library"/],
      ['mast', 'catalog/assets.json', /catalog\/assets\.json does not parse: /],
    ]
    let { base, said } = await start()
    for (const [id, file, why] of LEFT_OUT) {
      const lines = said.split('\n').filter((l) => l.includes('projects/' + id))
      same([lines.length, why.test(lines[0]), lines[0].includes(`Repair projects/${id}/${file}`)], [1, true, true], `dev: one line names ${id}, the reason and the file\n` + said)
    }
    same(/\n\s+at /.test(said), false, 'dev: no stack trace\n' + said)
    browser = await launch()
    const cards = async (studioLang, query = '') => {
      const p = await browser.newPage({ studioLang, viewport: { width: 1366, height: 768 } })
      await p.goto(base + '/' + query)
      await p.waitForSelector('[data-broken]')
      const out = await p.evaluate(() => ({
        open: [...document.querySelectorAll('[data-project]')].map((c) => c.dataset.project),
        main: document.querySelectorAll('[data-main="true"]').length,
        hint: document.querySelector('#home-hint').innerText,
        left: [...document.querySelectorAll('[data-broken]')].map((c) => [c.dataset.broken, c.innerText]),
        wide: document.documentElement.scrollWidth - innerWidth,
      }))
      if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `broken-${studioLang}.png`) })
      await p.close()
      return out
    }
    for (const [lang, says, repair] of [['en', 'Left out', 'Repair'], ['vi', 'Không mở được', 'Sửa']]) {
      const list = await cards(lang)
      same([list.open, list.main, list.left.map(([id]) => id), list.wide], [['harbour'], 1, ['lantern', 'mast'], 0], `list, ${lang}: harbour to open, and a card for each broken one`)
      for (const [i, [id, file, why]] of LEFT_OUT.entries()) {
        const text = list.left[i][1]
        same([text.includes(says), why.test(text), text.includes(`${repair} projects/${id}/${file}`)], [true, true, true], `list, ${lang}: ${id}\n` + text)
      }
    }
    same((await cards('en', '?project=lantern')).hint, 'That project is broken. Its card says what to repair.', 'list: an old link to the broken project')
    const decision = await fetch(base + '/__studio/projects/lantern', { headers: { 'X-Studio': '1' } })
    same([decision.status, (await decision.json()).code], [422, 'PROJECT_INVALID'], 'dev: its address says the same')
    same((await fetch(base + '/projects/harbour/index.html')).status, 200, 'dev: the right one opens')
    await stop()

    const built = spawnSync(process.execPath, [vite, 'build', '--outDir', path.join(tmp, 'broken-out')], { cwd: dir, env, encoding: 'utf8', timeout: 120000 })
    same([built.status !== 0, /Invalid project package: projects\/lantern: .*projects\/mast: /.test(built.stderr)], [true, true], 'build: it refuses\n' + built.stderr.slice(-800))
    const { build: bundle } = await import('esbuild')
    await bundle({ entryPoints: [path.join(ROOT, 'apps/host/server.ts')], bundle: true, platform: 'node', format: 'esm', target: 'node24', loader: { '.css': 'text' }, outfile: path.join(dir, 'server.mjs'), logLevel: 'error' })
    const hosted = spawnSync(process.execPath, ['server.mjs', 'studio'], { cwd: dir, env: { ...env, AAA_ORIGIN: 'https://studio.example', PORT: '0', HEALTH_PORT: '0' }, encoding: 'utf8', timeout: 60000 })
    same([hosted.status !== 0 && hosted.signal === null, /Invalid project package: projects\/lantern: /.test(hosted.stderr)], [true, true], 'hosted: it refuses\n' + hosted.stderr.slice(-800))

    fs.writeFileSync(path.join(dir, 'projects/lantern/project.json'), JSON.stringify({ ...right, capabilities: ['practice'] }))
    fs.rmSync(path.join(dir, 'projects/mast'), { recursive: true })
    ;({ base, said } = await start())
    same(said.includes('left out'), false, 'dev: repaired, nothing is left out\n' + said)
    const p = await browser.newPage()
    await p.goto(base)
    await p.waitForSelector('[data-project="lantern"]')
    same(await p.locator('[data-broken]').count(), 0, 'list: repaired, it has its own card again')
    report.broken = { dev: 'started', list: 'named', build: 'refused', hosted: 'refused' }
  } finally {
    await browser?.close()
    await stop()
    removeTree(dir, LINKS)
    fs.rmSync(cache, { recursive: true, force: true })
  }
}
