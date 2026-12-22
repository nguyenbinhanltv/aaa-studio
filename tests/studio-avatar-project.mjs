// Round A8 of docs/planning/charakuru.md (section 3.4): a character finished in Xưởng nhân vật opens in Nhân vật and
// Hoạt ảnh, and going back to an earlier version works. On a build served by vite preview (headless, muted), with the
// project's real routes (`?avatars=http`) on a temporary AAA_HOME (tests/lib/demo-url.mjs): no mock, no paid service.
//   setup     a sample character of studio-demo (tests/lib/avatar-sample.mjs, a real VRM from
//             packages/avatar/sample-vrm.mjs) at Chạy thử, Thông tin VRM named "Mẫu một"
//   finish 1  in the workshop: the character chosen, Hoàn tất (avatar.finish): version 1 in the project's index
//   finish 2  Thông tin VRM renamed "Mẫu hai", then a change in Đã xong (the agent's free request through
//             pipelines/avatar/agent-session.mjs, a new review VRM): version 2, in use
//   Nhân vật  the item avatar:<id> is in the item tree and in Sổ nhân vật's "Trong sổ"; on stage it shows version 2 (the
//             VRM's meta name), its model numbers come from the VRM; "Phiên bản" has Bản 2 (pressed) and Bản 1
//   Hoạt ảnh  the same item lists the walk; clip.play runs it: the clip time goes on and the legs move
//   back     a click on Bản 1 picks version 1: the index says 1, the stage shows "Mẫu một" (the VRM of version 2 given
//             back, the renderer's geometries back where they were); Hoạt ảnh shows version 1 and plays the walk on it
//   reopen    a new page with ?item=avatar:<id> opens on version 1
// No page error. Writes <buildDir>/studio-avatar-project.json and .png.
//   node tests/studio-avatar-project.mjs <buildDir>
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { buildDir, launch } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/studio-avatar-project.mjs <buildDir>', true)
const ROOT = path.resolve(import.meta.dirname, '..')
const say = (...a) => console.log('[studio-avatar-project]', ...a)
const home = process.env.AAA_HOME // a temporary folder, from demo-url.mjs
const P = 'studio-demo'
const store = path.join(home, 'projects', P, 'avatars')
delete process.env.CHARAKURU_DATA_DIR
const { updateCharacter } = await import('../pipelines/avatar/early-store.mjs')
const { characterFolder } = await import('../apps/api/avatar/store/characters.mjs')
const { sampleVRM } = await import('../packages/avatar/sample-vrm.mjs')
const sample = await import('./lib/avatar-sample.mjs')

let checks = 0
const same = (a, b, what) => (checks++, assert.deepEqual(a, b, what))
const ok = (v, what) => (checks++, assert.ok(v, what))
const report = {}

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14318, strictPort: false }, logLevel: 'error' })
const origin = server.resolvedUrls.local[0].replace(/\/$/, '')
const base = `/studio-api/v1/projects/${P}/avatars`
async function api(method, route, body) {
  const r = await fetch(origin + route, {
    method,
    headers: { ...(method === 'GET' ? {} : { 'X-Studio': '1' }), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return { status: r.status, json: (r.headers.get('content-type') || '').includes('json') ? await r.json() : null }
}
const agent = (...args) =>
  new Promise((done) =>
    execFile(process.execPath, [path.join(ROOT, 'pipelines/avatar/agent-session.mjs'), ...args], { cwd: ROOT, encoding: 'utf8', timeout: 30000, env: process.env }, (e, out, err) =>
      done({ code: e ? (e.code ?? 1) : 0, out, err }),
    ),
  )
const info = (name) => ({ name, author: 'Vesper Studio', version: '1', contact: '', avatar: 'onlyAuthor', commercial: 'personalNonProfit', modify: 'prohibited', credit: 'required' })
const versions = async () => (await api('GET', `${base}/versions`)).json

const browser = await launch()
const errors = []
try {
  // ---- setup: a sample character at Chạy thử.
  const created = await api('POST', base, { name: 'Mẫu' })
  same(created.status, 201, 'setup: create')
  const A = created.json.id
  const ITEM = 'avatar:' + A
  await updateCharacter(characterFolder(A, store), (p, f) => {
    sample.models(p, f)
    sample.materials(p, f)
    sample.rig(p, f, sampleVRM({ name: 'Mẫu', expressions: false }))
    sample.expressions(p, f, sampleVRM({ name: 'Mẫu' }))
    p.app = { ...p.app, step: 'expressions' }
  }, { root: store })
  same((await api('PATCH', `${base}/${A}/info`, info('Mẫu một'))).status, 200, 'setup: Thông tin VRM')
  same((await api('POST', `${base}/${A}/review`, {})).json?.step, 'review', 'setup: Sang Chạy thử')

  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(e.message))
  const open = async (query) => {
    await page.goto(demoURL(origin + '/?' + query))
    await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
    await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
    await page.evaluate(() => window.__studio.ready)
  }
  const v = (fn, arg) => page.evaluate(fn, arg)
  const run = (id, args) => v(([i, a]) => window.__studio.commands.run(i, a), [id, args])
  const probe = () => v((i) => window.__studio.characters.project.probe(i), ITEM)
  const ws = (id) => v((w) => window.__studio.ui.show('ws:' + w), id)
  /** The stand shows `version` of the character, loaded. */
  const showing = async (version) => {
    await page
      .waitForFunction(([i, n]) => {
        const p = window.__studio.characters.project.probe(i)
        return p && p.version === n && p.loaded && window.__studio.state().item === i
      }, [ITEM, version], { timeout: 30000 })
      .catch(async (e) => {
        throw new Error(`version ${version} not shown: ${JSON.stringify(await probe())} item ${await v(() => window.__studio.state().item)} ws ${await v(() => document.querySelector('[data-ui^="ws:"][aria-selected="true"], [data-ui^="ws:"][aria-pressed="true"]')?.dataset.ui)} ${e.message}`)
      })
    return probe()
  }
  const geometries = () => v(() => window.__studio.perf.memory().geometries)
  const legTurn = () =>
    v((i) => {
      const n = window.__studio.characters.project.stand(i)?.vrm?.humanoid.getNormalizedBoneNode('leftUpperLeg')
      return n ? n.quaternion.toArray() : null
    }, ITEM)
  /** Play the walk in Hoạt ảnh: the clip time goes on and the left leg turns. */
  async function walks(what) {
    await ws('animation')
    await v((i) => window.__studio.choose(i), ITEM)
    await page.waitForFunction((i) => window.__studio.characters.project.probe(i)?.loaded, ITEM, { timeout: 30000 })
    await run('clip.play', 'walk')
    await page.waitForFunction(() => window.__studio.now().name === 'walk', null, { timeout: 10000 })
    const t0 = (await v(() => window.__studio.now())).t
    const q0 = await legTurn()
    await page.waitForTimeout(700)
    const t1 = (await v(() => window.__studio.now())).t
    const q1 = await legTurn()
    ok(t1 > t0 || t1 < t0 - 0.2, `${what}: the walk's clock goes on (${t0} → ${t1})`)
    const moved = q0 && q1 ? Math.max(...q0.map((x, k) => Math.abs(x - q1[k]))) : 0
    ok(moved > 0.01, `${what}: the legs move (${moved.toFixed(3)})`)
    return { t0, t1, moved }
  }

  // ---- finish 1: Hoàn tất in the workshop.
  await open('avatars=http&ws=charakuru')
  await v(() => window.__studio.avatar.refresh())
  same(await run('avatar.pick', A), true, 'workshop: the character is chosen')
  await page.waitForFunction(() => window.__studio.avatar.state().place === 'review', null, { timeout: 20000 })
  same(await versions(), [], 'workshop: no version before Hoàn tất')
  await run('avatar.finish', true) // sure: the confirm is tests/studio-avatar-steps57.mjs's (U0.5)
  await page.waitForFunction((a) => window.__studio.avatar.state().characters.find((c) => c.id === a)?.place === 'finished', A, { timeout: 20000 })
  let list = await versions()
  same(list.map((c) => [c.id, c.current, c.versions.map((x) => x.version)]), [[A, 1, [1]]], 'finish 1: version 1 in the index')

  // ---- finish 2: a change in Đã xong.
  same((await api('PATCH', `${base}/${A}/info`, info('Mẫu hai'))).status, 200, 'finish 2: Thông tin VRM renamed')
  const made = await api('POST', `${base}/requests`, { characterId: A, kind: 'free', input: { skill: 'color', text: 'Đổi màu tóc', attach: false } })
  same(made.status, 201, 'finish 2: the free request is copied')
  same((await agent('begin', origin + base, made.json.request.id)).code, 0, 'finish 2: agent begin')
  await updateCharacter(characterFolder(A, store), (p, f) => sample.expressions(p, f, sampleVRM({ name: 'Đổi màu tóc' })), { root: store })
  const done = await agent('complete', origin + base, made.json.request.id)
  same(done.code, 0, 'finish 2: agent complete ' + done.err)
  list = await versions()
  same([list[0].current, list[0].versions.map((x) => x.version)], [2, [2, 1]], 'finish 2: version 2 in use')
  report.versions = list[0].versions.map((x) => ({ version: x.version, hash: x.hash, bytes: x.bytes }))

  // ---- Nhân vật: the item, version 2 on stage, the book.
  await ws('character')
  await page.waitForFunction((i) => window.__studio.characters.project.probe(i)?.current === 2, ITEM, { timeout: 20000 })
  same(await v((i) => !!document.querySelector(`[data-ui="browser"] .st-item[data-item="${i}"]`), ITEM), true, 'Nhân vật: the item is in the tree')
  await v((i) => window.__studio.choose(i), ITEM)
  let p = await showing(2)
  same([p.name, p.versions, p.error], ['Mẫu hai', [2, 1], ''], 'Nhân vật: version 2 on stage')
  await v(() => window.__studio.ui.show('tab:Sổ nhân vật'))
  const book = async () => {
    await page.waitForFunction((i) => document.querySelector(`[data-versions="${i}"] [data-version="1"]`)?.checkVisibility(), ITEM, { timeout: 10000 })
    return v((i) => ({
      inBook: !!document.querySelector(`[data-ui="browser"] .st-item[data-item="${i}"]`),
      versions: [...document.querySelectorAll(`[data-versions="${i}"] [data-version]`)].map((b) => [b.dataset.version, b.getAttribute('aria-pressed')]),
      model: window.__studio.characters.model(),
    }), ITEM)
  }
  let b = await book()
  same([b.inBook, b.versions], [true, [['2', 'true'], ['1', 'false']]], 'Sổ nhân vật: in the list, Bản 2 pressed, Bản 1')
  ok(b.model.meshes > 0 && b.model.bones > 0 && b.model.morphs > 0, 'Sổ nhân vật: the model numbers come from the VRM ' + JSON.stringify({ meshes: b.model.meshes, bones: b.model.bones, morphs: b.model.morphs }))
  report.character = { version2: p, model: { meshes: b.model.meshes, triangles: b.model.triangles, bones: b.model.bones } }

  // ---- Hoạt ảnh: the walk on version 2.
  report.animation2 = await walks('Hoạt ảnh, version 2')
  const before = await geometries()

  // ---- back: Bản 1.
  await ws('character')
  await v((i) => window.__studio.choose(i), ITEM)
  await v(() => window.__studio.ui.show('tab:Sổ nhân vật'))
  await book()
  await page.click(`[data-versions="${ITEM}"] [data-version="1"]`)
  p = await showing(1)
  same([p.current, p.name, p.error], [1, 'Mẫu một', ''], 'back: version 1 on stage')
  same((await versions())[0].current, 1, 'back: the index uses version 1')
  b = await book()
  same(b.versions, [['2', 'false'], ['1', 'true']], 'back: Bản 1 pressed')
  report.back = { version1: p }
  report.animation1 = await walks('Hoạt ảnh, version 1')
  const after = await geometries()
  ok(before === null || after <= before, `back: version 2 given back (geometries ${before} → ${after})`)
  await page.screenshot({ path: path.join(outDir, 'studio-avatar-project.png') })

  // ---- reopen: the address opens the item at the version in use.
  await open(`avatars=http&item=${encodeURIComponent(ITEM)}`)
  p = await showing(1)
  same([p.version, p.name], [1, 'Mẫu một'], 'reopen: version 1')
  await page.close()
  same(errors, [], 'no page error')
} finally {
  await browser.close()
  await server.close()
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 3 })
}
fs.writeFileSync(path.join(outDir, 'studio-avatar-project.json'), JSON.stringify({ checks, ...report }, null, 1))
console.log(`studio-avatar-project: ${checks} checks OK`)
