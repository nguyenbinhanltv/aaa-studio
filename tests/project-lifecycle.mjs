// P6 required checks (docs/planning/studio-demo.md, "Bộ kiểm nghiệm bắt buộc") that tests/project.mjs does not reach:
// the public files a default build copies, a cold launch with the models missing and the API off, a save whose
// answer is lost after the store wrote it, the API stopped and started again under a pending save, 10 rounds of
// opening the Studio and closing it from the project menu with nothing of the closed session left (frames, workers,
// WebGL, audio, documents, listeners, heap), closing while a model loads then opening an empty test project, and
// restarting both the app and the API before reopening the project.
//   node tests/project-lifecycle.mjs <buildDir>      a build with harbour (tests/lib/harbour.mjs)
// Port 14275, a temporary AAA_HOME, headless Chrome with --mute-audio, every request off the machine refused.
import './lib/harbour.mjs'
import './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempDisposableSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { sourceFile } from '../apps/api/registry.ts'
import { installed } from './lib/demo-url.mjs'
import { launch, buildDir } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/project-lifecycle.mjs <buildDir>', true)
using tmp = mkdtempDisposableSync(join(tmpdir(), 'studio-life-'))
process.env.AAA_HOME = join(tmp.path, 'store')
process.env.STUDIO_NOTES_DIR = join(tmp.path, 'notes')

// Default build: of the public files, the repository's and the package's own, exactly those of the package's catalog are
// copied, byte for byte.
const list = (name) => JSON.parse(readFileSync(`projects/${installed}/catalog/${name}.json`, 'utf8'))
const listed = new Map(
  list('assets').assets.filter((a) => a.source.startsWith('public/')).map((a) => [a.source.slice(7), a.sha256]),
)
const { optional = [] } = list('sources')
const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex')
let copied = 0
for (const e of readdirSync(outDir, { recursive: true, withFileTypes: true })) {
  if (!e.isFile()) continue
  const rel = join(e.parentPath, e.name).slice(outDir.length).replace(/^[\\/]+/, '').replaceAll('\\', '/')
  if (!existsSync(sourceFile(installed, 'public/' + rel))) continue
  assert.ok(listed.has(rel), rel + ' is copied from public/ but is not in the catalog')
  copied++
}
for (const [rel, hash] of listed) {
  if (optional.includes('public/' + rel) && !existsSync(sourceFile(installed, 'public/' + rel))) continue // made outside Git
  assert.equal(sha(join(outDir, rel)), hash, rel)
}
assert.ok(copied, 'the build has no public file at all')
console.log('Build copies ' + copied + ' catalog files from public/ and nothing else')

const { preview } = await import('vite')
const start = () => preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14275, strictPort: true } })
let server = await start()
const base = server.resolvedUrls.local[0]
let browser
try {
  browser = await launch()
  const leaks = [],
    errors = []
  let offline = false,
    lose = false,
    missing = false
  const context = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, serviceWorkers: 'block' })
    await ctx.route('**/*', async (route) => {
      const q = route.request(),
        url = q.url()
      if (!url.startsWith(base) && /^https?:/.test(url)) {
        leaks.push(url)
        return route.abort()
      }
      const editor = url.endsWith('/__studio/projects/' + installed + '/editor')
      if (offline && editor) return route.abort()
      if (missing && /\.(glb|gltf|vrm)(\?|$)/.test(url)) return route.fulfill({ status: 404, body: '' })
      if (lose && editor && q.method() === 'POST') {
        // The store writes the save; the answer never reaches the page.
        lose = false
        await route.fetch()
        return route.abort('connectionreset')
      }
      return route.continue()
    })
    await ctx.addInitScript(() => {
      window.activity = []
      for (const k of ['AudioContext', 'OfflineAudioContext', 'Worker', 'SharedWorker', 'WebGLRenderingContext', 'WebGL2RenderingContext']) {
        if (window[k])
          window[k] = new Proxy(window[k], {
            construct(t, args) {
              window.activity.push(k)
              return Reflect.construct(t, args)
            },
          })
      }
      const raf = window.requestAnimationFrame
      window.requestAnimationFrame = (cb) => {
        window.activity.push('frame')
        return raf(cb)
      }
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (...args) {
        window.activity.push(args[0])
        return get.apply(this, args)
      }
    })
    const p = await ctx.newPage()
    p.on('pageerror', (e) => errors.push(e.message))
    return { ctx, p }
  }
  let { ctx, p } = await context()
  const el = (name) => p.locator('[data-dialog="project"] [data-' + name + ']')
  const check = async (message) => {
    try {
      await p.waitForFunction(
        (msg) => document.querySelector('[data-dialog="project"] [data-status]')?.textContent.includes(msg),
        message,
        { timeout: 15000 },
      )
    } catch {
      throw Error(message + ' expected, got ' + (await el('status').textContent()) + ' ' + errors.join(','))
    }
  }
  const panel = async (inStudio = false) => {
    await p.click(inStudio ? '[data-cmd="project.edit"]' : '#manage-project')
    await el('status').waitFor({ timeout: 15000 })
  }
  const pending = async () => {
    // A failed save leaves the edits pending: closing the panel asks first.
    await el('done').click()
    await check('Bạn có thay đổi chưa lưu')
    await el('cancel').click()
  }
  const stored = () =>
    p.evaluate(async (id) => (await fetch(`/__studio/projects/${id}/editor`, { headers: { 'X-Studio': '1' } })).json(), installed)
  const quiet = async () => {
    await p.waitForTimeout(3000)
    assert.deepEqual(await p.evaluate(() => window.activity), [])
    assert.equal(await p.evaluate(() => Boolean(window.__studio) || !!document.querySelector('canvas')), false)
    assert.equal(p.workers().length, 0)
  }

  // Cold launch with the models missing and the API off, then the API back.
  missing = offline = true
  await p.goto(base + 'studio')
  await p.waitForTimeout(5100)
  assert.deepEqual(await p.evaluate(() => window.activity), [])
  assert.equal(await p.locator('[data-project]:visible').count(), 1)
  await panel()
  await check('Chưa kết nối')
  offline = false
  await el('save').click()
  await check('Sẵn sàng')
  await el('note').waitFor()
  missing = false
  console.log('Cold launch without models and without the API, then retry, passed')

  // A save the store wrote but whose answer was lost: the retry must not report another window or write twice, also
  // when the store's news of that very save came first and the retry starts from it.
  await el('note').fill('Vòng đời P6')
  await el('gain').press('ArrowLeft')
  await el('remove').click() // the first asset is the chosen one
  await el('file').setInputFiles('tests/fixtures/projects/minimal/content/triangle.glb')
  lose = true
  const heard = p.waitForResponse(async (r) => r.url().endsWith('/editor') && r.request().method() === 'GET' && (await r.json()).revision === 1, { timeout: 15000 })
  await el('save').click()
  await check('Chưa kết nối')
  await pending()
  await heard
  await el('save').click()
  await check('Đã lưu')
  let doc = await stored()
  assert.equal(doc.revision, 1)
  assert.equal(doc.state.note, 'Vòng đời P6')
  assert.equal(doc.state.models.length, 1)
  assert.equal(doc.state.removed.length, 1)
  // The API stopped under a pending save, then started again.
  await el('note').fill('Vòng đời P6 sau khi API dừng')
  await server.close()
  await el('save').click()
  await check('Chưa kết nối')
  await pending()
  server = await start()
  await el('save').click()
  await check('Đã lưu')
  doc = await stored()
  assert.equal(doc.revision, 2)
  assert.equal(doc.state.note, 'Vòng đời P6 sau khi API dừng')
  assert.equal(doc.state.models.length, 1)
  await el('done').click()
  console.log('Lost answer and stopped API keep the edits pending; retries save once')

  // 10 rounds: open the Studio, wait until ready, close it from the project menu. Nothing of it stays on the home page.
  const cdp = await ctx.newCDPSession(p)
  await cdp.send('Performance.enable')
  const settle = async () => {
    await cdp.send('HeapProfiler.collectGarbage')
    await p.waitForTimeout(300)
    await cdp.send('HeapProfiler.collectGarbage')
    const { metrics } = await cdp.send('Performance.getMetrics')
    return Object.fromEntries(metrics.map((m) => [m.name, m.value]))
  }
  const home = await settle()
  const rounds = []
  for (let i = 0; i < 10; i++) {
    await p.click('#open-project')
    await p.waitForFunction(() => !!window.__studio?.ready, null, { timeout: 180000 })
    await p.evaluate(() => window.__studio.ready)
    if (i === 0) {
      // The saved project reaches the Studio after ready (studio.ts resumeProject) and replaces its presets: the panel
      // resolves only once that happened, so a preset saved now is not wiped by the late apply.
      await panel(true)
      await el('note').waitFor()
      await el('done').click()
      await p.evaluate(async () => {
        const api = window.__studio
        await api.choose('crane')
        await api.ui.show('ws:vfx')
        await api.ui.show('tab:skill')
        await api.fx('drop')
      })
      await p.waitForFunction(() => !!window.__studio.skill?.current())
      await p.evaluate(() => window.__studio.skill.save('p6-life'))
    }
    await panel(true)
    if (i === 0) {
      assert.equal(await el('remove').textContent(), 'Xóa') // the model added above comes first
      await el('remove').click()
      await el('save').click()
      await check('Đã lưu')
    }
    await el('home').click()
    await p.waitForURL(base + 'studio')
    await quiet()
    rounds.push(await settle())
  }
  const last = rounds.at(-1)
  const mb = (n) => (n / 1048576).toFixed(1) + ' MB'
  console.log(
    'Home after 10 rounds: heap ' + mb(home.JSHeapUsedSize) + ' → ' + mb(rounds[0].JSHeapUsedSize) + ' → ' + mb(last.JSHeapUsedSize) +
      ', documents ' + home.Documents + ' → ' + last.Documents + ', listeners ' + home.JSEventListeners + ' → ' + last.JSEventListeners +
      ', nodes ' + home.Nodes + ' → ' + last.Nodes,
  )
  assert.ok(last.Documents <= home.Documents + 1, 'documents of closed sessions stay alive')
  assert.ok(last.JSEventListeners <= home.JSEventListeners + 20, 'listeners of closed sessions stay registered')
  assert.ok(last.JSHeapUsedSize < home.JSHeapUsedSize + 8 * 1048576, 'heap keeps growing after the Studio closed')
  assert.ok(last.JSHeapUsedSize < rounds[0].JSHeapUsedSize + 4 * 1048576, 'heap grows from round to round')
  await cdp.detach()
  console.log('10 rounds of open and close leave no frame, worker, context, document or heap behind')

  // Close while a model is loading, then open an empty test project: no old callback reaches the new page.
  const model = p.waitForRequest((r) => /\.(glb|vrm)(\?|$)/.test(r.url()), { timeout: 120000 })
  await p.goto(base + '?project=' + installed, { waitUntil: 'commit' })
  await model
  await p.goto(base + '?project=p6-trong')
  await p.locator('#home-hint').getByText('Không tìm thấy dự án').waitFor()
  await quiet()
  assert.equal(await p.locator('[data-project]:visible').count(), 1)
  console.log('Closing during a model load, then an empty test project, passed')

  // Restart the app and the API, reopen the project.
  await ctx.close()
  await server.close()
  server = await start()
  ;({ ctx, p } = await context())
  await p.goto(base + 'studio')
  assert.equal(await p.locator('[data-project]:visible').count(), 1)
  await panel()
  await check('Đã lưu')
  assert.equal(await el('note').inputValue(), 'Vòng đời P6 sau khi API dừng')
  assert.equal(await el('gain').inputValue(), '99')
  assert.equal(await el('bin').textContent(), 'Đã gỡ (2)') // the sample asset taken off the catalog, and the model deleted above
  assert.equal(await p.getByText('Xem 3D', { exact: true }).count(), 0)
  doc = await stored()
  assert.equal(doc.revision, 3)
  assert.ok(JSON.parse(doc.state.presets)['p6-life'])
  assert.deepEqual(leaks, [])
  assert.deepEqual(errors, [])
  console.log('Restarted app and API reopen the same edits, the deleted model stays deleted, loopback only')
} finally {
  await browser?.close()
  await server.close()
}
