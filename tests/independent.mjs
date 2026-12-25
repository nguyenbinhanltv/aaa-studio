// No input from the sample project. A project made in the Studio (data only, U4.8) in the one docked shell, in a build
// without packages installed.
//   node tests/independent.mjs           builds the Studio alone (VITE_EDITOR_ONLY=1) into a temporary folder
//   node tests/independent.mjs <build>   an existing build: with packages (it has projects/) or of a checkout that has
//                                        none (tests/projects-matrix.mjs, config A), which gets the no-project checks too
// Launcher, an empty project, GLB import, Sổ nhân vật's figures, the camera, playback and the timeline, save, the
// workshop, notes kept per project, and reopening where the user left off. The library of effects is off there and says why;
// a build with it has it in the same project. (tests/studio-one-shell.mjs has the rest of
// such a project, in the build with Studio Demo beside it.)
import './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { mkdtempDisposableSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { launch } from './lib/studio-page.mjs'
import { build, preview } from 'vite'

using tmp = mkdtempDisposableSync(join(tmpdir(), 'studio-independent-'))
process.env.AAA_HOME = join(tmp.path, 'store')
const existing = process.argv[2]
const outDir = existing || join(tmp.path, 'editor')
// A build with no project in it, made here or by a checkout without projects/.
const standalone = !existing || !readdirSync(outDir).includes('projects')
if (!existing) {
  process.env.VITE_EDITOR_ONLY = '1'
  await build({
    logLevel: 'error',
    build: { outDir },
    plugins: [
      {
        name: 'assert-no-project',
        enforce: 'pre',
        load(id) {
          assert.ok(!id.replaceAll('\\', '/').includes('/projects/'), id)
        },
      },
    ],
  })
}
if (standalone) {
  for (const file of readdirSync(outDir, { recursive: true })) {
    if (/\.(js|html|css)$/.test(file)) {
      const leak = /ta-hoi-yen|hiyuki\/HIYUKI|studio-demo|boss_fox|sanctuary\.glb/i.exec(readFileSync(join(outDir, file), 'utf8'))
      assert.ok(!leak, `the build without projects carries project content: ${file} contains "${leak?.[0]}"`)
    }
  }
}
function triangle() {
  const data = Buffer.from(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0]).buffer)
  const json = JSON.stringify({
    asset: { version: '2.0' },
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: 'Triangle' }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    buffers: [{ byteLength: data.length }],
    bufferViews: [
      { buffer: 0, byteLength: 36 },
      { buffer: 0, byteOffset: 36, byteLength: 8 },
      { buffer: 0, byteOffset: 44, byteLength: 24 },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] },
      { bufferView: 1, componentType: 5126, count: 2, type: 'SCALAR', min: [0], max: [1] },
      { bufferView: 2, componentType: 5126, count: 2, type: 'VEC3' },
    ],
    animations: [
      {
        name: 'Rise',
        samplers: [{ input: 1, output: 2 }],
        channels: [{ sampler: 0, target: { node: 0, path: 'translation' } }],
      },
    ],
  })
  const doc = Buffer.from(json.padEnd(Math.ceil(json.length / 4) * 4))
  const words = (...v) => Buffer.from(new Uint32Array(v).buffer)
  return Buffer.concat([
    words(0x46546c67, 2, 28 + doc.length + data.length, doc.length, 0x4e4f534a),
    doc,
    words(data.length, 0x004e4942),
    data,
  ])
}
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14389 } })
let browser
try {
  const base = server.resolvedUrls.local[0]
  browser = await launch()
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const errors = []
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push([r.status(), r.url()])
  })
  p.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  p.on('console', (e) => {
    if (e.type() === 'error') console.error(e.text().slice(0, 180))
  })
  await p.route('**/*', (route) => {
    const url = route.request().url()
    if (/^https?:/.test(url) && (!url.startsWith(base) || url.includes('studio-demo'))) {
      errors.push(url)
      return route.abort()
    }
    return route.continue()
  })
  const ready = async () => {
    await p.waitForFunction(() => window.__studio?.ready, null, { timeout: 45000 })
    await p.evaluate(() => window.__studio.ready)
  }
  const items = () => p.$$eval('[data-hook="tree"] [data-item]', (rows) => rows.map((r) => r.dataset.item))
  const workspace = async (id) => {
    await p.click(`#studio [data-ui="ws:${id}"]`)
    await p.waitForFunction((id) => document.querySelector('#studio').dataset.ws === id, id)
  }
  /** Make a project on the launcher; gives its plain address, which opens it on the saved view. */
  async function create(name) {
    await p.goto(base + 'studio')
    await p.fill('#project-name', name)
    await p.click('#create-project button')
    await p.waitForURL((url) => url.pathname === '/editor.html' && url.searchParams.has('project'))
    await ready()
    // Its one row is its empty stage, and the picture says where a model comes from.
    assert.deepEqual(await items(), ['stage'])
    assert.ok(await p.isVisible('[data-ui="stage-empty"] [data-cmd="project.edit"]'))
    assert.doesNotMatch(await p.textContent('[data-ui="stage-empty"]'), /có sẵn/, 'an empty project offers an item to choose')
    return base + 'editor.html?project=' + (await p.evaluate(() => window.__studio.project))
  }
  const a = await create('Sân A')
  // It opens where its first model will stand, and Vật liệu says once that there is none.
  assert.equal(await p.evaluate(() => document.querySelector('#studio').dataset.ws), 'character')
  await p.click('#studio [data-ui="tab:materials"]')
  // The tab draws its numbers in the turn after it opens; a fast machine reads it before that.
  await p.waitForSelector('#studio [data-pane="materials"] [data-hook="item-hint"]')
  assert.equal(await p.evaluate(() => document.querySelector('#studio [data-pane="materials"]').innerText.trim().split(/\s*\n\s*/).join(' | ')), 'Vật liệu của model | Chưa có model trên sân.')
  // The library of effects is the Studio's own: every project has it where the build has it, and else the workspace says why not.
  await p.evaluate(() => window.__studio.ui.show('ws:library'))
  const library = await p.evaluate(() => ({ rail: document.querySelector('#studio [data-ui="ws:library"]').checkVisibility(), at: document.querySelector('#studio').dataset.ws, says: document.querySelector('[data-ui="toasts"]').textContent }))
  assert.deepEqual(library, standalone ? { rail: false, at: 'character', says: 'Bản Studio này không có thư viện hiệu ứng' } : { rail: true, at: 'library', says: '' })
  // At 1024 px the list opens over the picture: the cards that say how to begin stand beside it.
  await p.setViewportSize({ width: 1024, height: 768 })
  for (const [id, card] of [['charakuru', 'avatar-start'], ['animation', 'stage-empty'], ['character', 'stage-empty']]) {
    await workspace(id)
    await p.waitForFunction((c) => document.querySelector(`[data-ui="${c}"]`).checkVisibility(), card)
    const at = await p.evaluate((c) => { const list = document.querySelector('#studio [data-ui="browser"]'), r = (e) => e.getBoundingClientRect(); return { open: list.checkVisibility(), list: r(list).right, card: r(document.querySelector(`[data-ui="${c}"] > div`)).left, wide: document.querySelector(`[data-ui="${c}"]`).scrollWidth - document.querySelector(`[data-ui="${c}"]`).clientWidth } }, card)
    assert.ok(at.open && at.card >= at.list && !at.wide, `the list covers the card of ${id}: ` + JSON.stringify(at))
  }
  await p.setViewportSize({ width: 1366, height: 768 })
  // Nothing on stage: Hoạt ảnh has no clip to search and no tool for bones it has not.
  await workspace('animation')
  await p.waitForSelector('#studio [data-hook="clip-without"]:visible')
  assert.equal(await p.evaluate(() => [...document.querySelectorAll('#studio :is([data-part="clips"], [data-pane="clip"]) :is(input, select, button)')].filter((e) => e.checkVisibility()).length), 0, 'dead tools on an empty stage')
  await workspace('character')
  // Looking around an empty stage is nothing to save.
  await p.click('[data-ui="stage-empty"] [data-cmd="project.edit"]')
  await p.waitForSelector('[data-note]')
  assert.equal(await p.textContent('[data-status]'), 'Sẵn sàng chỉnh sửa')
  await p.setInputFiles('[data-file]', {
    name: 'actor.glb',
    mimeType: 'model/gltf-binary',
    buffer: triangle(),
  })
  await p.fill('[data-note]', 'A only')
  await p.click('[data-save]')
  await p.waitForFunction(() => document.querySelector('[data-status]')?.textContent.includes('Đã lưu'))
  await p.click('[data-done]')
  await workspace('character')
  await p.click('[data-hook="tree"] [data-item^="model:"]')
  await p.waitForFunction(() => window.__studio.characters.model().triangles === 1)
  assert.ok(await p.isHidden('[data-ui="stage-empty"]'))
  // The browser's head names the model, Sổ nhân vật shows its own figures.
  assert.match(await p.textContent('#studio [data-hook="title"]'), /actor\.glb/)
  await p.waitForFunction(() => document.querySelector('[data-hook="item-figures"] [data-stat="triangles"]')?.textContent === '1')
  await workspace('animation')
  await p.click('[data-clip="Rise"]')
  await p.evaluate(() => window.__studio.timeline.seek(0.5))
  // The camera answers a drag on the viewport, with the clip held.
  const eye = () => p.evaluate(() => window.__studio.view().eye)
  const before = await eye()
  const box = await p.locator('#studio [data-ui="viewport"]').boundingBox()
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await p.mouse.down()
  await p.mouse.move(box.x + box.width / 2 + 160, box.y + box.height / 2 + 40, { steps: 8 })
  await p.mouse.up()
  await p.waitForTimeout(600)
  const after = await eye()
  assert.ok(Math.hypot(...after.map((v, i) => v - before[i])) > 0.3, `the view did not turn when the picture was dragged: ${before} to ${after}`)
  await p.click('[data-cmd="project.edit"]')
  await p.fill('[data-note]', 'A saved')
  await p.click('[data-save]')
  await p.waitForFunction(() => document.querySelector('[data-status]')?.textContent.includes('Đã lưu'))
  await p.click('[data-home]')
  await p.waitForURL(base + 'studio')
  // On a phone the header's words stand whole in both themes, nothing runs off the side, and its mark is the way to the
  // front page (this list again in a build without one).
  await p.goto(base + 'studio')
  for (const width of [390, 320]) {
    await p.setViewportSize({ width, height: 844 })
    for (let theme = 0; theme < 3; theme++) {
      const at = await p.evaluate(() => ({ side: document.documentElement.scrollWidth - innerWidth, cut: [...document.querySelectorAll('header button')].filter((e) => e.scrollWidth > e.clientWidth || e.scrollHeight > e.clientHeight).map((e) => e.textContent) }))
      assert.deepEqual(at, { side: 0, cut: [] }, `the list of projects at ${width} px`)
      await p.click('#home-theme')
    }
  }
  await p.click('header a')
  await p.waitForURL(standalone ? base : base + 'vi') // the front page of the page's language
  assert.equal(await p.locator('#project-list').count(), standalone ? 1 : 0, 'the mark does not lead to the front page')
  await p.setViewportSize({ width: 1366, height: 768 })
  // A name in use makes no second project: the form says so under the name, and typing takes the words away.
  await p.goto(base + 'studio')
  await p.waitForFunction(() => [...document.querySelectorAll('[data-project] h2')].some((e) => e.textContent === 'Sân A'))
  await p.fill('#project-name', '  sân a ')
  await p.press('#project-name', 'Enter')
  const refused = () => p.evaluate(() => { const e = document.querySelector('#create-problem'); return { says: e.checkVisibility() ? e.textContent : '', invalid: document.querySelector('#project-name').getAttribute('aria-invalid'), cards: document.querySelectorAll('[data-project]').length, at: location.pathname } })
  const cards = standalone ? 1 : 2
  assert.deepEqual(await refused(), { says: 'Đã có dự án tên “sân a”. Đặt tên khác cho dự án này.', invalid: 'true', cards, at: '/studio' })
  await p.fill('#project-name', 'sân ab')
  assert.deepEqual(await refused(), { says: '', invalid: 'false', cards, at: '/studio' })
  // Two projects of one name, made before the form refused it: their cards show the start of the id, the others do not.
  const twins = []
  for (const name of ['Sân đôi', 'sân đôi ']) {
    const made = await fetch(base + '__studio/projects', { method: 'POST', headers: { 'X-Studio': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) })
    twins.push((await made.json()).id)
  }
  await p.goto(base + 'studio')
  await p.waitForSelector(`[data-project="${twins[1]}"]`)
  const told = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-project]')].map((c) => [c.dataset.project, [c.querySelector('[data-twin]').checkVisibility() && c.querySelector('[data-twin]').textContent, c.querySelector('a').getAttribute('aria-label')]])))
  for (const [i, id] of twins.entries()) assert.deepEqual(told[id], ['Mã dự án: ' + id.slice(6, 14), `Mở dự án ${['Sân đôi', 'sân đôi'][i]} (${id.slice(6, 14)})`])
  assert.deepEqual(told[new URL(a).searchParams.get('project')], [false, 'Mở dự án Sân A'])
  const b = await create('Sân B')
  assert.notEqual(a, b)
  function notes(url) {
    return base + '__studio/projects/' + new URL(url).searchParams.get('project') + '/notes'
  }
  const note = {
    id: 'n20261221-000000-abc',
    text: 'Only A',
    item: 'local',
    itemName: 'Triangle',
    created: '2026-12-21',
    status: 'new',
  }
  const saved = await fetch(notes(a), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ note }),
  })
  assert.equal(saved.status, 200)
  assert.equal((await (await fetch(notes(a))).json())[0].text, note.text)
  assert.deepEqual(await (await fetch(notes(b))).json(), [])
  assert.equal((await fetch(base + '__studio/projects/unknown/notes')).status, 404)
  if (standalone) {
    assert.equal(
      (await fetch(base + '__studio/projects/studio-demo/editor', { headers: { 'X-Studio': '1' } })).status,
      404,
    )
    assert.equal((await fetch(base + 'studio-api/v1/projects/studio-demo/avatars')).status, 404)
  }
  await p.click('[data-cmd="project.edit"]')
  await p.waitForSelector('[data-note]')
  assert.equal(await p.inputValue('[data-note]'), '')
  await p.click('[data-done]')
  await workspace('charakuru')
  await p.waitForSelector('[data-ui="avatar-start"]:visible')
  await workspace('animation')
  await p.goto(a)
  await ready()
  assert.equal(await p.evaluate(() => window.__studio.timeline.clip), 'Rise')
  assert.equal(await p.evaluate(() => window.__studio.snapshot().t), 0.5)
  assert.deepEqual(errors, [])
  console.log('Standalone editor, workshop, timeline, project isolation and restore passed')
} finally {
  await browser?.close()
  await server.close()
}
