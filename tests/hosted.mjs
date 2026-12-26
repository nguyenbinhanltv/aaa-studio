// The Studio on a server (docs/planning/deploy.md, apps/host/server.ts): the two programs as they run there, on
// temporary folders: the folder tools/host-image.mjs makes for the image, run from there. Headless and muted.
//   node tests/hosted.mjs [serve|page]   both parts, or one, on harbour (tests/lib/harbour.mjs)
//   serve   what each program answers and refuses, what keeps it from starting, the private folder, a restart
//   page    in Chrome, at one public address with the two behind it as the cluster's ingress has them: the front page for
//           everyone, its scene and the way from it into the Studio, an address that names a frame,
//           a project made, saved and there again, an agent's step refused in words
import './lib/harbour.mjs'
import './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempDisposableSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import net from 'node:net'
import { networkInterfaces, tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { answerNote, notesStore } from '../apps/api/notes.ts'
import { sourceFile } from '../apps/api/registry.ts'
import { eteruCatalog } from '../tools/vite-vfx-vendor.ts'
import { ask, clean, image, killAll, listen, own, ports, SITE, STOPPED, write } from './lib/hosted.mjs'

const part = process.argv[2]
using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-hosted-'))
const at = (...p) => join(tmp.path, ...p)
// The model that is private on purpose is on this machine when the image is made, and may not be in it.
execFileSync(process.execPath, ['projects/harbour/pipelines/keeper.mjs', '--private'])
const MODEL = 'assets/harbour/harbourmaster.glb', MODEL_HERE = sourceFile('harbour', 'public/' + MODEL)
const start = image(at('app'))
assert(existsSync(MODEL_HERE) && !readdirSync(at('app'), { recursive: true }).some((f) => f.endsWith('harbourmaster.glb')), 'the private model is in the image')
const studioEnv = { AAA_ORIGIN: SITE, AAA_HOME: at('home'), AAA_PRIVATE: at('private') }
const answers = (host, port) =>
  new Promise((r) => {
    const s = net.connect({ host, port, timeout: 1500 }, () => (s.destroy(), r(true)))
    s.on('error', () => r(false)).on('timeout', () => (s.destroy(), r(false)))
  })
const editor = '/__studio/projects/harbour/editor'
const avatars = '/studio-api/v1/projects/harbour/avatars'

async function serve() {
  // What keeps it from starting: no address, an address with a path, no store named, no build.
  for (const [env, why] of [
    [{ ...studioEnv, AAA_ORIGIN: '' }, /AAA_ORIGIN is not set/],
    [{ ...studioEnv, AAA_ORIGIN: SITE + '/studio' }, /not an origin/],
    [{ ...studioEnv, AAA_HOME: '' }, /AAA_HOME is not set/],
    [{ ...studioEnv, AAA_HOME: 'home' }, /not a full path/],
    [{ ...studioEnv, AAA_BUILD: at('nothing') }, /no build in/],
  ]) {
    const it = start('studio', env)
    assert.equal(await it.ended, 1, it.said)
    assert.match(it.said, why)
  }
  assert(!existsSync(at('home')), 'a program that did not start made a store')

  // A private file with other bytes than the catalogue's is not served.
  mkdirSync(at('private', 'assets/harbour'), { recursive: true })
  writeFileSync(at('private', MODEL), 'another file')
  let it = start('studio', studioEnv)
  let [{ host, port }, health] = await ports(it, 'Studio for', 'health')
  assert.match(it.said, /private file refused/)
  assert.equal((await ask(port, '/' + MODEL)).status, 404)

  // Only this machine reaches the Studio's port; the health port says one thing.
  assert.equal(host, '127.0.0.1')
  const outside = Object.values(networkInterfaces()).flat().find((a) => a.family === 'IPv4' && !a.internal)?.address
  if (outside) assert.equal(await answers(outside, port), false, 'the Studio answers on the network, past its login')
  assert.deepEqual([(await ask(health.port, '/healthz')).status, (await ask(health.port, '/studio')).status, (await ask(health.port, editor, { headers: own })).status], [200, 404, 404])

  // Pages and files.
  assert.match((await ask(port, '/studio')).text, /id="create-project"/)
  assert.match((await ask(port, '/studio?project=harbour&ws=vfx')).text, /assets\/boot-|assets\/harbour|type="module"/)
  assert.doesNotMatch((await ask(port, '/studio?project=harbour')).text, /id="create-project"/)
  const script = /src="(\/assets\/[^"]+\.js)"/.exec((await ask(port, '/studio')).text)[1]
  const js = await ask(port, script)
  assert.deepEqual([js.status, js.headers['cache-control'], js.headers['x-content-type-options']], [200, 'private, max-age=31536000, immutable', 'nosniff'])
  assert.equal((await ask(port, script, { headers: { 'If-None-Match': js.headers.etag } })).status, 304)
  const piece = await ask(port, script, { headers: { Range: 'bytes=2-5' } })
  assert.deepEqual([piece.status, piece.text, piece.headers['content-range']], [206, js.text.slice(2, 6), `bytes 2-5/${js.bytes.length}`])
  assert.equal((await ask(port, script, { headers: { Range: `bytes=${js.bytes.length}-` } })).status, 416)
  assert.equal((await ask(port, script, { method: 'HEAD' })).bytes.length, 0)
  // The licences of the packages in the build, beside the code they are for.
  const notices = await ask(port, '/assets/licenses.md')
  assert.deepEqual([notices.status, notices.headers['content-type']], [200, 'text/markdown; charset=utf-8'])
  for (const words of [/^## three - /m, /^## @pixiv\/three-vrm - /m, /Copyright © 2010-\d+ three\.js authors/, /Copyright \(c\) 2019-\d+ pixiv Inc\./, /Arseny Kapoulkine/, /Arjun Barrett/, /Lucide Contributors/, /Permission is hereby granted/]) assert.match(notices.text, words)
  // Every answer is for this reader's browser alone: a cache on the way would hand it to people without the login.
  for (const p of ['/studio', script, '/editor.html', '/nothing', editor, avatars, '/vfx-vendor/thumbs/thumbs.json'])
    assert.match((await ask(port, p, { headers: own })).headers['cache-control'], /private|no-store/, p)
  // The reference effects run here; the material samples do not (vendor/README.md).
  const effects = JSON.parse(readFileSync('vendor/00gamedevs/manifest.json', 'utf8')).assets
  const effect = await ask(port, `/vfx-vendor/00gamedevs/${effects[0].id}.js`)
  assert.deepEqual([effect.status, effect.bytes.equals(readFileSync(`vendor/00gamedevs/${effects[0].id}.js`))], [200, true])
  assert.equal((await ask(port, '/vfx-vendor/00gamedevs-materials/shared.js')).status, 404)
  // Eteru's engine is answered from memory, its placeholder filled (tools/vite-vfx-vendor.ts), whole and in pieces.
  const { served } = eteruCatalog()
  for (const [name, { type, body }] of Object.entries(served)) {
    const got = await ask(port, '/vfx-vendor/eteru/' + name)
    assert.deepEqual([got.status, got.headers['content-type'], got.text === body], [200, type, true], name)
  }
  assert.equal((await ask(port, '/vfx-vendor/eteru/effect.mjs', { headers: { Range: 'bytes=3-12' } })).text, served['effect.mjs'].body.slice(3, 13))
  for (const p of ['manifest.json', 'LICENSE', '../eteru/manifest.json']) assert.equal((await ask(port, '/vfx-vendor/eteru/' + p)).status, 404, p)
  // Outside the build there is nothing, however it is written.
  for (const p of ['/package.json', '/../package.json', '/assets/../../package.json', '/%2e%2e/package.json', '/..%2fpackage.json', '/assets/%00', '/%zz', '//etc/passwd', '/apps/host/server.ts', '/vfx-vendor/00gamedevs/../../package.json', '/__studio/nothing'])
    assert.equal((await ask(port, p, { headers: own })).status, 404, p)

  // An address that is no URL ends its own request, not the program.
  for (const p of ['//', '///', '/\\', '//:99999/']) assert((await ask(port, p, { headers: own })).status >= 400, p)
  assert.equal((await ask(port, '/studio')).status, 200)

  // Who may ask: the one Host, the one Origin, the Studio's own header on every store address.
  for (const p of ['/studio', script, editor, avatars]) {
    for (const Host of ['127.0.0.1:' + port, 'localhost', 'studio.test.evil.example', 'studio.test:8080', ''])
      assert.equal((await ask(port, p, { headers: { ...own, Host } })).status, 403, `${p} for ${Host}`)
  }
  for (const p of [editor, avatars, '/__studio/projects', '/__studio/registry', '/__studio/projects/harbour/notes']) {
    const got = async (headers) => (await ask(port, p, { headers })).status
    assert.equal(await got(own), 200, p)
    assert.equal(await got({ ...own, Origin: SITE }), 200, p)
    // Pictures of characters and notes are read by plain <img>, so reading there needs the right address only; writing asks
    // for the header too.
    if (p !== avatars && !p.endsWith('/notes')) assert.equal(await got({}), 403, p + ' without X-Studio')
    for (const Origin of ['https://evil.example', 'null', 'https://studio.test', 'http://127.0.0.1:' + port]) assert.equal(await got({ ...own, Origin }), 403, `${p} from ${Origin}`)
    assert.equal(await got({ ...own, 'Sec-Fetch-Site': 'cross-site' }), 403, p)
  }
  const doc = (await ask(port, editor, { headers: own })).json
  const save = { action: 'save', base: doc.revision, state: { ...doc.state, note: 'kept' } }
  assert.equal((await ask(port, editor, { ...write(save), headers: { 'Content-Type': 'application/json' } })).status, 403)
  assert.equal((await ask(port, editor, write(save, { Origin: 'https://evil.example' }))).status, 403)
  // The one kind of body another site's page can send without asking first.
  for (const p of [avatars, '/__studio/projects/harbour/notes', '/__studio/projects', editor])
    assert.equal((await ask(port, p, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{}' })).status, 403, p)
  const preflight = await ask(port, editor, { method: 'OPTIONS', headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'POST' } })
  assert.deepEqual([preflight.status >= 400, preflight.headers['access-control-allow-origin']], [true, undefined])
  assert.equal((await ask(port, editor, { headers: own })).json.revision, doc.revision, 'a refused save was kept')
  assert.equal((await ask(port, editor, write(save, { Origin: SITE }))).status, 200)
  const note = { id: 'n20261223-101500-abc', item: 'keeper', text: 'a note' }
  const notes = '/__studio/projects/harbour/notes'
  assert.equal((await ask(port, notes, write({ note }))).status, 200)
  // An agent answers twice; the page that sends "Not yet" knows the first answer alone, and its clock is an hour late.
  const answer = (text) => notesStore('harbour', false, at('home')).change((all) => answerNote(all[0], 'Helper', 'fixed', text))
  await answer('once')
  const [older] = (await ask(port, notes, { headers: own })).json
  await answer('twice')
  const pressed = await ask(port, notes, write({ note: { ...older, status: 'reopened', history: [...older.history, { at: new Date(Date.now() - 3600_000).toISOString(), status: 'reopened' }] } }))
  const [stored] = (await ask(port, notes, { headers: own })).json
  assert.deepEqual([stored.status, stored.reply, stored.history.map((h) => h.text ?? h.status)], ['reopened', 'twice', ['new', 'once', 'twice', 'reopened']])
  assert.deepEqual(pressed.json, stored, 'the page is not told what is stored')
  const made = await ask(port, avatars, write({ name: 'Một' }))
  assert.equal(made.status, 201)

  // What needs the user's own machine is refused here, and nothing is written for it.
  const requests = avatars + '/requests'
  for (const p of [requests, requests.replace('requests', '%72equests'), requests + '/r1/begin', avatars + '/settings/open-folder']) {
    const no = await ask(port, p, write({ characterId: made.json.id, kind: 'images' }))
    assert.deepEqual([no.status, no.json.error?.code], [403, 'hosted'], p)
    assert.equal((await ask(port, p, { method: 'POST' })).json.error, undefined, p + ' tells a stranger')
  }
  assert.equal((await ask(port, requests + '/current', { headers: own })).text, 'null')

  // The line that tells of saves: for the Studio's own page, which cannot send a header with it, and no other site's.
  const events = '/__studio/projects/harbour/events'
  for (const headers of [{ Origin: 'https://evil.example' }, { 'Sec-Fetch-Site': 'cross-site' }, { Host: 'localhost' }]) assert.equal((await ask(port, events, { headers })).status, 403)
  const line = await listen(port, events)
  assert.deepEqual([line.type, line.cache], ['text/event-stream', 'private, no-store, no-transform'])
  await line.has('"by":null')
  const now = (await ask(port, editor, { headers: own })).json
  assert.equal((await ask(port, editor, write({ action: 'save', base: now.revision, state: now.state }, { 'X-Studio-By': 'Helper' }))).status, 200)
  await line.has('"by":"Helper"')

  // Stopped as the cluster stops it, and started again with the right private file: all of it is still there.
  // Nor does the open line keep it.
  const asked = Date.now()
  it.child.kill('SIGTERM')
  assert.equal(await it.ended, STOPPED, it.said)
  await line.ended
  assert(Date.now() - asked < 5000, `stopped after ${Date.now() - asked} ms`)
  copyFileSync(MODEL_HERE, at('private', MODEL))
  // Now with a place for nightly copies: seven old ones are there, and one that was cut off.
  const old = [1, 2, 3, 4, 5, 6, 7].map((d) => `2026-01-0${d}T19-00-00Z`)
  for (const name of [...old, '2026-01-08T19-00-00Z.partial-1', 'mine']) mkdirSync(at('backups', name), { recursive: true })
  it = start('studio', { ...studioEnv, AAA_BACKUPS: at('backups') })
  ;[{ port }] = await ports(it, 'Studio for')
  // Asked while the copy is being made: the page at once, the store when it is done.
  assert.equal((await ask(port, '/studio')).status, 200)
  assert.equal((await ask(port, editor, { headers: own })).json.state.note, 'kept')
  const [, copy] = /backup (\S+): /.exec(it.said) ?? assert.fail('no copy was made: ' + it.said)
  assert.deepEqual(readdirSync(at('backups')).sort(), [...old.slice(1), copy, 'mine'].sort())
  const files = Object.keys(JSON.parse(readFileSync(at('backups', copy, 'backup.json'), 'utf8')).files)
  assert(files.includes(`projects/harbour/avatars/${made.json.id}/project.json`) && files.some((f) => f.endsWith('annotations/notes.json')), files.join('\n'))
  assert.deepEqual((await ask(port, '/__studio/projects/harbour/notes', { headers: own })).json.map((n) => n.text), ['a note'])
  assert.deepEqual((await ask(port, avatars, { headers: own })).json.map((c) => c.name), ['Một'])
  const model = await ask(port, '/' + MODEL)
  assert.deepEqual([model.status, model.headers['content-type'], model.headers['cache-control'], model.bytes.equals(readFileSync(MODEL_HERE))], [200, 'model/gltf-binary', 'private, no-cache', true])
  it.child.kill('SIGTERM')
  await it.ended
  // The copy, restored into a folder of its own, is the same Studio; and tonight's copy is not made twice.
  execFileSync(process.execPath, ['apps/api/backup.ts', 'restore', at('backups', copy)], { cwd: at('app'), env: { ...clean, AAA_HOME: at('again') }, stdio: 'pipe' })
  it = start('studio', { ...studioEnv, AAA_HOME: at('again'), AAA_BACKUPS: at('backups') })
  ;[{ port }] = await ports(it, 'Studio for')
  assert.equal((await ask(port, editor, { headers: own })).json.state.note, 'kept')
  assert.deepEqual((await ask(port, '/__studio/projects/harbour/notes', { headers: own })).json.map((n) => n.text), ['a note'])
  assert.equal((await ask(port, `${avatars}/${made.json.id}`, { headers: own })).json.name, 'Một')
  assert.doesNotMatch(it.said, /backup 2|BACKUP FAILED/)
  it.child.kill('SIGTERM')
  await it.ended
  // A copy that cannot be made is said in the log, and the Studio goes on.
  writeFileSync(at('a file'), '')
  it = start('studio', { ...studioEnv, AAA_BACKUPS: at('a file') })
  ;[{ port }] = await ports(it, 'Studio for')
  assert.equal((await ask(port, editor, { headers: own })).json.state.note, 'kept')
  assert.match(it.said, /BACKUP FAILED/)
  it.child.kill('SIGTERM')
  await it.ended

  // The front page's program: its page, its files, the way to the Studio, nothing else.
  const front = start('landing', {})
  const [{ port: open }] = await ports(front, 'front page')
  const [page, vi] = await Promise.all(['/', '/vi'].map((p) => ask(open, p)))
  for (const [it, lang, at] of [[page, 'en', SITE + '/'], [vi, 'vi', SITE + '/vi']]) {
    assert(it.text.includes(`<html data-site lang="${lang}">`), lang)
    assert.deepEqual([it.status, it.headers['cache-control']], [200, 'public, no-cache'])
    // Each names its own address, and both languages the same way: a search engine asks for the pair both ways.
    assert.deepEqual([...it.text.matchAll(/<link rel="(?:canonical|alternate)"(?: hreflang="([\w-]+)")? href="([^"]+)"/g)].map((m) => [m[1], m[2]]), [[undefined, at], ['en', SITE + '/'], ['vi', SITE + '/vi'], ['x-default', SITE + '/']])
  }
  const named = [...new Set([...(page.text + vi.text).matchAll(/(?:src|href|poster)="(\/[^"?]+)"/g)].map((m) => m[1]))].filter((p) => !['/studio', '/', '/vi'].includes(p))
  assert(named.some((p) => p.endsWith('.js')) && named.some((p) => p.endsWith('.css')))
  assert.equal((await ask(open, '/robots.txt')).headers['cache-control'], 'no-store') // Cloudflare keeps a text file otherwise
  // The scene's files are named by the scripts and the styles, so each file read adds the ones it names.
  for (const p of named) {
    if (/^\/docs(\/|$)|^(\/vi)?\/agents$/.test(p)) { assert.equal((await ask(open, p)).status, 200, p); continue }
    assert(p.startsWith('/landing/'), p + ' would go to the Studio behind the login')
    const file = await ask(open, p)
    assert.deepEqual([file.status, file.headers['cache-control']], [200, 'public, max-age=31536000, immutable'], p)
    if (/\.(js|css)$/.test(p)) for (const [, f] of file.text.matchAll(/["'(](?:\.\/|\/?landing\/)([\w.-]+\.(?:js|css|woff2))["')]/g)) if (!named.includes('/landing/' + f)) named.push('/landing/' + f)
  }
  assert(named.some((p) => /\/webgl-/.test(p)) && named.some((p) => p.endsWith('.woff2')), 'the scene or the type is not among the files: ' + named)
  // The page for agents, made the same way: this site's own address, not the one of the package in plugins/.
  for (const [p, other, lang, title] of [['/agents', '/vi/agents', 'en', 'Connect an agent'], ['/vi/agents', '/agents', 'vi', 'Kết nối agent']]) {
    const it = await ask(open, p)
    assert.deepEqual([it.status, it.headers['content-type'], it.headers['cache-control']], [200, 'text/html; charset=utf-8', 'public, no-cache'], p)
    assert(it.text.includes(`<html lang="${lang}">`) && it.text.includes(`<h1>${title}`), p)
    assert.deepEqual([...it.text.matchAll(/<link rel="(?:canonical|alternate)"(?: hreflang="([\w-]+)")? href="([^"]+)"/g)].map((m) => [m[1], m[2]]), [[undefined, SITE + p], ['en', SITE + '/agents'], ['vi', SITE + '/vi/agents'], ['x-default', SITE + '/agents']])
    assert(it.text.includes(`claude mcp add --scope user --transport http aaa-studio-online ${SITE}/mcp`) && it.text.includes(`codex mcp add aaa-studio-online --url ${SITE}/mcp`), p + ' does not name its own address')
    assert.doesNotMatch(it.text, /\{\{|data-l=|data-for=|alandev|<img|plugin install/, p)
    assert.equal(/[ạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹđơư]/.test(it.text.replaceAll('Tiếng Việt', '')), lang === 'vi', p + ' speaks two languages')
    for (const [, file] of it.text.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)) assert.deepEqual([(await ask(open, file)).status, (await ask(open, file)).headers['cache-control']], [200, 'public, max-age=31536000, immutable'], file)
    assert(it.text.includes(`href="${other}"`))
    assert.equal((await ask(open, /href="(\/docs\/[^"]+)"/.exec(it.text)[1])).status, 200, p + ' leads to a page of the docs that is not there')
  }
  const link = await ask(open, '/?project=harbour&ws=animation&t=0.2')
  assert.deepEqual([link.status, link.headers.location], [302, '/studio?project=harbour&ws=animation&t=0.2'])
  for (const q of ['practice', 'model=x', 'manage', 'item=keeper', 'qa']) assert.deepEqual([(await ask(open, '/?' + q)).headers.location, q], ['/studio?' + q, q])
  // Words another site adds to its link are not the Studio's.
  for (const p of ['/?fbclid=x', '/?utm_source=chatgpt.com&utm_medium=x', '/?', '/?projects=1']) assert.deepEqual([(await ask(open, p)).text === page.text, p], [true, p])
  assert.equal((await ask(open, '/vi?fbclid=x')).text, vi.text)
  const robots = await ask(open, '/robots.txt')
  assert.deepEqual([robots.headers['content-type'], robots.text.split('\n').filter(Boolean)], ['text/plain; charset=utf-8', ['User-agent: *', 'Allow: /$', 'Allow: /vi$', 'Allow: /agents$', 'Allow: /vi/agents$', 'Allow: /landing/', 'Allow: /docs$', 'Allow: /docs/', 'Allow: /llms.txt$', 'Disallow: /', `Sitemap: ${SITE}/sitemap.xml`, `Sitemap: ${SITE}/docs/sitemap-index.xml`]])
  const map = await ask(open, '/sitemap.xml')
  assert.deepEqual([map.headers['content-type'], [...map.text.matchAll(/<loc>([^<]+)/g)].map((m) => m[1]), map.text.match(/hreflang="/g).length], ['application/xml; charset=utf-8', ['/', '/vi', '/agents', '/vi/agents'].map((p) => SITE + p), 12])
  for (const p of ['/studio', editor, '/' + MODEL, '/index.htm', '/vi/', '/vi/x', '/agents/', '/agents/x', '/landing/../package.json', '/landing/', '//evil.example']) assert.equal((await ask(open, p, { headers: own })).status, 404, p)
  assert.equal((await ask(open, '/', { method: 'POST' })).status, 405)
  // The docs are in the image, on this site's address (all of them: tests/docs-site.mjs), and in the Studio's build there is nothing of them.
  for (const [p, lang] of [['/docs', 'en'], ['/docs/vi', 'vi']]) {
    const it = await ask(open, p)
    assert.deepEqual([it.status, it.headers['cache-control']], [200, 'public, no-cache'], p)
    assert(it.text.includes(`<link rel="canonical" href="${SITE}${p}"`) && new RegExp(`<html[^>]*lang="${lang}"`).test(it.text), p)
  }
  assert.equal((await ask(open, '/llms.txt')).text, (await ask(open, '/docs/llms.txt')).text)
  assert(!existsSync(at('app', 'dist/studio/docs')) && !existsSync(at('app', 'docs/start')), 'the docs site is in the Studio')
  front.child.kill('SIGTERM')
  assert.equal(await front.ended, STOPPED)
  console.log(`serve ok: ${named.length} public files; Host, Origin and X-Studio asked; saved work there after a restart and out of the night's copy; the private model by its SHA-256`)
}

async function inChrome() {
  mkdirSync(at('private', 'assets/harbour'), { recursive: true })
  copyFileSync(MODEL_HERE, at('private', MODEL))
  const studio = start('studio', { ...studioEnv, AAA_HOME: at('home-page') })
  const front = start('landing', {})
  const [[a], [b]] = await Promise.all([ports(studio, 'Studio for'), ports(front, 'front page')])
  // The ingress's own rule, read from its file: an exact path first, then the longest prefix by whole parts.
  const rules = [...readFileSync('k8s/ingress.yaml', 'utf8').matchAll(/path: (\S+), pathType: (\w+), backend: \{ service: \{ name: (\w+)/g)].map(([, path, type, name]) => ({ path, type, name }))
  assert.deepEqual(rules.filter((r) => r.name === 'landing').map((r) => r.type + ' ' + r.path), ['Exact /', 'Exact /vi', 'Exact /agents', 'Exact /vi/agents', 'Exact /robots.txt', 'Exact /sitemap.xml', 'Exact /llms.txt', 'Prefix /docs', 'Prefix /landing'])
  const goesTo = (path) =>
    (rules.find((r) => r.type === 'Exact' && r.path === path) ??
      rules.filter((r) => r.type === 'Prefix' && (r.path === '/' || path === r.path || path.startsWith(r.path + '/'))).sort((a, b) => b.path.length - a.path.length)[0]).name
  assert.deepEqual(['/', '/vi', '/vi/x', '/agents', '/vi/agents', '/agents/x', '/landing/a.jpg', '/landingx', '/docs', '/docs/vi/start/quickstart', '/docsx', '/llms.txt', '/studio', '/index.html', '/assets/a.js', '/projects/harbour/index.html'].map(goesTo), ['landing', 'landing', 'studio', 'landing', 'landing', 'studio', 'landing', 'studio', 'landing', 'landing', 'studio', 'landing', 'studio', 'studio', 'studio', 'studio'])
  const asked = []
  const ingress = http.createServer((req, res) => {
    const path = req.url.split('?')[0]
    const isPublic = goesTo(path) === 'landing'
    asked.push([isPublic ? 'public' : 'studio', path])
    req.pipe(http.request({ host: '127.0.0.1', port: (isPublic ? b : a).port, path: req.url, method: req.method, headers: req.headers }, (up) => {
      res.writeHead(up.statusCode, up.headers)
      up.pipe(res)
    }).on('error', () => res.destroy()))
  })
  await new Promise((r) => ingress.listen(0, '127.0.0.1', r))
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--mute-audio', `--host-resolver-rules=MAP studio.test 127.0.0.1:${ingress.address().port}`, '--unsafely-treat-insecure-origin-as-secure=' + SITE],
  })
  try {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, studioLang: 'en' })).newPage()
    const wrong = []
    page.on('pageerror', (e) => wrong.push(e.message))
    page.on('response', (r) => r.status() >= 400 && wrong.push(r.status() + ' ' + new URL(r.url()).pathname))

    // `?scene`: also where WebGL is computed, without a graphics card.
    await page.goto(SITE + '/?scene')
    await page.waitForFunction(() => document.documentElement.classList.contains('live'), null, { timeout: 30000 })
    await page.waitForLoadState('networkidle')
    assert.match(await page.locator('#get .say').textContent(), /private/)
    assert.deepEqual(asked.filter(([to]) => to === 'studio'), [], 'the front page asks for something behind the login')

    // The page for agents: nothing behind the login, the commands inside a phone's width, no serious fault of axe.
    await page.setViewportSize({ width: 360, height: 740 })
    for (const p of ['/agents', '/vi/agents']) {
      await page.goto(SITE + p)
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360, p + ' is wider than a phone')
      await page.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' })
      const faults = await page.evaluate(async () => (await window.axe.run()).violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => v.id))
      assert.deepEqual(faults, [], p)
    }
    await page.click('a[hreflang="en"]')
    await page.waitForURL(SITE + '/agents')
    assert.deepEqual(asked.filter(([to]) => to === 'studio'), [], 'the page for agents asks for something behind the login')
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(SITE + '/')
    await page.locator('header a[href="/studio"]').click()
    await page.waitForURL(SITE + '/studio')

    // An address that names a room and a moment, as they were given before the Studio had one of its own, is led one
    // further on and keeps both.
    const frame = new URL(SITE + '/?project=harbour&ws=library&item=keeper&room=wyrm&clip=lib:wyrm&src=lib:wyrm&t=2.2')
    wrong.length = 0
    await page.goto(frame.href)
    await page.waitForURL(/\/studio\?project=harbour&.*room=wyrm/)
    await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
    await page.evaluate(() => window.__studio.ready)
    // The room itself, not only its name in the address, which an unknown one would leave there too.
    await page.waitForFunction(() => window.__studio.tl.clip === 'lib:wyrm' && window.__studio.tl.stopped, null, { timeout: 30000 })
    const held = await page.evaluate(() => Number(document.querySelector('[data-cmd="time.goto"]').textContent.match(/[\d.]+/)[0]))
    assert(Math.abs(held - Number(frame.searchParams.get('t'))) < 0.02, `the address asks for ${frame.searchParams.get('t')}, the room holds ${held}`)
    assert.deepEqual(wrong, [], 'opening the Studio')

    // An agent's step: the reason in words, from the page's own client.
    const said = await page.evaluate(async (url) => (await fetch(url, { method: 'POST', headers: { 'X-Studio': '1', 'Content-Type': 'application/json' }, body: '{}' })).json(), avatars + '/requests')
    assert.equal(said.error.code, 'hosted')
    wrong.length = 0

    // A project made on the list, saved, and there after the page is opened again.
    await page.goto(SITE + '/studio')
    await page.fill('#project-name', 'On the server')
    await page.locator('#create-project button').click()
    await page.waitForURL(/\/editor\.html\?project=local-/)
    await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
    await page.evaluate(() => window.__studio.ready)
    const id = new URL(page.url()).searchParams.get('project')
    const saved = await page.evaluate(async (url) => {
      const headers = { 'X-Studio': '1', 'Content-Type': 'application/json' }
      const doc = await (await fetch(url, { headers })).json()
      return (await fetch(url, { headers, method: 'POST', body: JSON.stringify({ action: 'save', base: doc.revision, state: { ...doc.state, note: 'from the page' } }) })).status
    }, `/__studio/projects/${id}/editor`)
    assert.equal(saved, 200)
    await page.goto(SITE + '/studio')
    await page.locator(`[data-project="${id}"]`).waitFor({ timeout: 10000 })
    assert.match(await page.locator(`[data-project="${id}"]`).innerText(), /On the server/)
    assert.deepEqual(wrong, [], 'making and saving a project')
    console.log('page ok: front page, from it into the Studio, a project made and saved at', SITE)
  } finally {
    await browser.close()
    ingress.closeAllConnections()
    ingress.close()
    for (const it of [studio, front]) it.child.kill('SIGTERM')
    await Promise.all([studio.ended, front.ended])
  }
}

try {
  if (!part || part === 'serve') await serve()
  if (!part || part === 'page') await inChrome()
} finally {
  killAll()
}
