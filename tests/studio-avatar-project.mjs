// Round A8 of docs/planning/charakuru.md (section 3.4): a character finished in Xưởng nhân vật opens in Nhân vật and
// Hoạt ảnh, and going back to an earlier version works. On a build served by vite preview (headless, muted), with the
// project's real routes (`?avatars=http`) on a temporary AAA_HOME (tests/lib/demo-url.mjs): no mock, no paid service.
//   setup     a sample character of harbour (tests/lib/avatar-sample.mjs, a real VRM from
//             packages/avatar/sample-vrm.mjs) at Chạy thử, Thông tin VRM named "Mẫu một"
//   finish 1  in the workshop: the character chosen, four quick changes of Thông tin VRM all saved, Hoàn tất
//             (avatar.finish): version 1 in the project's index
//   finish 2  Thông tin VRM renamed "Mẫu hai", then a change in Đã xong (the agent's free request through
//             pipelines/avatar/agent-session.mjs, a new review VRM): version 2, in use
//   Nhân vật  the item avatar:<id> is in the item tree and in Sổ nhân vật's "Trong sổ"; on stage it shows version 2 (the
//             VRM's meta name), its model numbers come from the VRM; "Phiên bản" has Bản 2 (pressed) and Bản 1
//   Hoạt ảnh  the same item lists the walk; clip.play runs it: the clip time goes on and the legs move
//   take back (HU10) the job taken back in the workshop: version 1 in use, on stage in Hoạt ảnh and Nhân vật; Ctrl+Z, 2
//   back     a click on Bản 1 picks version 1: the index says 1, the stage shows "Mẫu một" (the VRM of version 2 given
//             back, the renderer's geometries back where they were); Hoạt ảnh shows version 1 and plays the walk on it
//   look      (U2.7) the same VRM, version 1, in Nhân vật and in the workshop's Đã xong: the same MToon colours, and the
//             blue cloth's mean colour in the 16:9 frame within 14 of 255 (the file's own colours, the look before, burn
//             the cloth out of the blue pixels)
//   levels    pipelines/avatar/lod.mjs makes the lower levels of version 1 (into the character's work folder): the versions
//             route names them, the LOD tab lists LOD0 to LOD2 with their distances, far away the T.LOD draws LOD2 (one set
//             of bones and materials for all, a blink reaches LOD2), and version 2, which has none, lists one level; the
//             renderer's geometries come back
//   reopen    a new page with ?item=avatar:<id> opens on version 1
//   copies    a copy, and one made to go back on, are named in the page's language, each with a name of its own
// No page error. Writes <buildDir>/studio-avatar-project.json and .png.
//   node tests/studio-avatar-project.mjs <buildDir>
// On harbour (tests/lib/harbour.mjs).
import './lib/harbour.mjs'
import { demoURL } from './lib/demo-url.mjs'
import { agent } from './lib/avatar-agent.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { buildDir, launch } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/studio-avatar-project.mjs <buildDir>', true)
const say = (...a) => console.log('[studio-avatar-project]', ...a)
const home = process.env.AAA_HOME // a temporary folder, from demo-url.mjs
const P = 'harbour'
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
  // Thông tin VRM changed faster than it is saved: every change is kept, the last one of a field wins, none is refused.
  await v(() => window.__studio.ui.show('tab:vrm'))
  // The list says the step before the details are read: until then the fields are empty and off.
  await page.waitForFunction(() => !document.querySelector('#studio [data-info="avatar"]').disabled, null, { timeout: 20000 })
  const kept = async () => (await api('GET', `${base}/${A}`)).json.info
  const first = await kept()
  const refused = []
  const watch = (r) => { if (/\/info$/.test(r.url()) && r.status() >= 400) refused.push(r.status()) }
  page.on('response', watch)
  const wanted = await v(() => {
    const set = (key, value) => { const e = document.querySelector(`#studio [data-info="${key}"]`); e.value = value; e.dispatchEvent(new Event('change', { bubbles: true })) }
    const other = (key) => { const e = document.querySelector(`#studio [data-info="${key}"]`); return [...e.options].find((o) => o.value !== e.value).value }
    const was = document.querySelector('#studio [data-info="avatar"]').value, next = { avatar: was, commercial: other('commercial'), modify: other('modify') }
    set('avatar', other('avatar')); set('commercial', next.commercial); set('modify', next.modify); set('avatar', was)
    return next
  })
  // One save after another: on a busy machine the last one takes its time.
  for (let i = 0; i < 60 && !refused.length && JSON.stringify(await kept()) !== JSON.stringify({ ...first, ...wanted }); i++) await page.waitForTimeout(250)
  same({ refused, ...(await kept()) }, { refused: [], ...first, ...wanted }, 'workshop: Thông tin VRM changed quickly')
  same(await v(() => Object.fromEntries(['avatar', 'commercial', 'modify'].map((k) => [k, document.querySelector(`#studio [data-info="${k}"]`).value]))), wanted, 'workshop: Thông tin VRM shows what was chosen')
  page.off('response', watch)
  same((await api('PATCH', `${base}/${A}/info`, first)).status, 200, 'workshop: Thông tin VRM as before')
  await v(() => window.__studio.avatar.refresh())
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
  same(await v((i) => !!document.querySelector(`[data-ui="browser"] [data-hook="tree-item"][data-item="${i}"]`), ITEM), true, 'Nhân vật: the item is in the tree')
  await v((i) => window.__studio.choose(i), ITEM)
  let p = await showing(2)
  same([p.name, p.versions, p.error], ['Mẫu hai', [2, 1], ''], 'Nhân vật: version 2 on stage')
  await v(() => window.__studio.ui.show('tab:book'))
  const book = async () => {
    await page.waitForFunction((i) => document.querySelector(`[data-versions="${i}"] [data-version="1"]`)?.checkVisibility(), ITEM, { timeout: 10000 })
    return v((i) => ({
      inBook: !!document.querySelector(`[data-ui="browser"] [data-hook="tree-item"][data-item="${i}"]`),
      versions: [...document.querySelectorAll(`[data-versions="${i}"] [data-version]`)].map((b) => [b.dataset.version, b.getAttribute('aria-pressed')]),
      model: window.__studio.characters.model(),
    }), ITEM)
  }
  let b = await book()
  same([b.inBook, b.versions], [true, [['2', 'true'], ['1', 'false']]], 'Sổ nhân vật: in the list, Bản 2 pressed, Bản 1')
  ok(b.model.meshes > 0 && b.model.bones > 0 && b.model.morphs > 0, 'Sổ nhân vật: the model numbers come from the VRM ' + JSON.stringify({ meshes: b.model.meshes, bones: b.model.bones, morphs: b.model.morphs }))
  report.character = { version2: p, model: { meshes: b.model.meshes, triangles: b.model.triangles, bones: b.model.bones } }

  // ---- take back (HU10): the free request taken back in the workshop puts version 1 in use, in Hoạt ảnh and Nhân vật too;
  // Ctrl+Z there, version 2 again. The list keeps both.
  const lastJobOf = async (side) => {
    await ws('charakuru')
    await v(() => window.__studio.avatar.refresh())
    await run('avatar.pick', A)
    await page.waitForFunction((s) => window.__studio.avatar.lastJob().kept?.side === s, side, { timeout: 15000 })
  }
  await lastJobOf('after')
  same(await run('avatar.takeBack', true), true, 'take back: done')
  same((await versions()).map((c) => [c.current, c.versions.map((x) => x.version)]), [[1, [2, 1]]], 'take back: version 1 in use, both kept')
  for (const where of ['animation', 'character']) {
    await ws(where)
    await v((i) => window.__studio.choose(i), ITEM)
    same((await showing(1)).current, 1, `take back: version 1 on stage in ${where}`)
  }
  await lastJobOf('before')
  await v(() => document.activeElement?.blur())
  await page.keyboard.press('Control+z')
  await page.waitForFunction(() => window.__studio.avatar.lastJob().kept?.side === 'after', null, { timeout: 15000 })
  same((await versions())[0].current, 2, 'take back: Ctrl+Z puts version 2 in use')
  await ws('character')
  await v((i) => window.__studio.choose(i), ITEM)
  await showing(2)

  // ---- Hoạt ảnh: the walk on version 2.
  report.animation2 = await walks('Hoạt ảnh, version 2')
  const before = await geometries()

  // ---- back: Bản 1.
  await ws('character')
  await v((i) => window.__studio.choose(i), ITEM)
  await v(() => window.__studio.ui.show('tab:book'))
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

  // ---- look (U2.7): the same VRM (version 1) in Nhân vật and in Xưởng nhân vật's Đã xong. The MToon colours are the
  // same (apps/studio/characters/vrm.ts studioLook), and so is the picture: the blue cloth's pixels in the 16:9 frame
  // (b - r > 30 of 255) average the same colour within LOOK_LIMIT of 255 per channel. Dimming the stand's MToon back
  // to the file's colours (the look before U2.7 in the workshop) must fail it (the cloth burns out of the blue pixels),
// so it measures the look.
  const LOOK_LIMIT = 14
  const cloth = () =>
    v(async () => {
      const f = await window.__studio.replay.grab()
      let n = 0, r = 0, g = 0, b = 0
      for (let i = 0; i < f.data.length; i += 4)
        if (f.data[i + 2] - f.data[i] > 30 && f.data[i + 2] > f.data[i + 1]) n++, (r += f.data[i]), (g += f.data[i + 1]), (b += f.data[i + 2])
      return n ? { n, rgb: [r / n, g / n, b / n].map((x) => +x.toFixed(1)) } : { n, rgb: [0, 0, 0] }
    })
  const standLook = () =>
    v((i) => {
      const out = {}
      window.__studio.characters.project.stand(i)?.vrm?.scene.traverse((o) => {
        for (const m of [o.material].flat()) if (m?.shadeColorFactor && !(m.name in out)) out[m.name] = m.color.toArray().map((x) => +x.toFixed(4))
      })
      return out
    }, ITEM)
  const apart = (a, b) => Math.max(...a.rgb.map((x, k) => Math.abs(x - b.rgb[k])))
  await ws('character')
  await v((i) => window.__studio.choose(i), ITEM)
  await showing(1)
  await page.waitForTimeout(1500)
  const inCharacter = { colours: await standLook(), cloth: await cloth() }
  // The look before U2.7, for the measure's own check: the stand's MToon at the file's colours.
  await v((i) => window.__studio.characters.project.stand(i)?.vrm?.scene.traverse((o) => { for (const m of [o.material].flat()) if (m?.shadeColorFactor) m.color.multiplyScalar(1 / 0.55) }), ITEM)
  const undimmed = await cloth()
  await v((i) => window.__studio.characters.project.stand(i)?.vrm?.scene.traverse((o) => { for (const m of [o.material].flat()) if (m?.shadeColorFactor) m.color.multiplyScalar(0.55) }), ITEM)
  await ws('charakuru')
  await v(() => window.__studio.avatar.refresh())
  same(await run('avatar.pick', A), true, 'look: the character chosen in the workshop')
  await page.waitForFunction(() => {
    const s = window.__studio.avatar.stage(), pr = window.__studio.avatar.late.probe()
    return s.place === 'finished' && !s.loading && pr?.place === 'finished' && pr.look
  }, null, { timeout: 20000 })
  await page.waitForTimeout(1500)
  const inWorkshop = { colours: (await v(() => window.__studio.avatar.late.probe())).look, cloth: await cloth() }
  report.look = { limit: LOOK_LIMIT, inCharacter, inWorkshop, undimmed, apart: apart(inCharacter.cloth, inWorkshop.cloth), undimmedApart: apart(inCharacter.cloth, undimmed) }
  say('look', JSON.stringify(report.look))
  same(inWorkshop.colours, inCharacter.colours, 'look: the same MToon colours in Xưởng nhân vật and Nhân vật')
  ok(inCharacter.cloth.n > 200 && inWorkshop.cloth.n > 200, `look: the cloth shows in both (${inCharacter.cloth.n}, ${inWorkshop.cloth.n} px)`)
  ok(report.look.apart <= LOOK_LIMIT, `look: the cloth's colour matches within ${LOOK_LIMIT} (${report.look.apart})`)
  // At the file's colours the cloth burns towards white: it leaves the blue pixels (most of them) or shifts their colour.
  ok(undimmed.n < inCharacter.cloth.n / 2 || report.look.undimmedApart > LOOK_LIMIT, `look: the measure tells the look before U2.7 (${undimmed.n} of ${inCharacter.cloth.n} blue px, ${report.look.undimmedApart} apart)`)

  // ---- levels: the lower levels of version 1 on the stage and in the LOD tab.
  const { makeLevels, lodFolder } = await import('../pipelines/avatar/lod.mjs')
  const one = (await versions())[0].versions.find((x) => x.version === 1)
  ok(!one.levels, 'levels: none before the tool ran')
  const bytes = Buffer.from(await (await fetch(origin + one.url)).arrayBuffer())
  await makeLevels(bytes, lodFolder(characterFolder(A, store), one.hash), { images: false })
  const named = (await versions())[0].versions
  same(named.map((x) => [x.version, x.levels?.map((l) => l.distance) ?? null]), [[2, null], [1, [6, 15]]], 'levels: the versions route names them')
  const file = await fetch(origin + named[1].levels[1].url)
  same([file.status, (await fetch(origin + named[1].levels[1].url, { headers: { 'If-None-Match': file.headers.get('etag') } })).status], [200, 304], 'levels: the file, then not modified')
  same((await fetch(origin + named[0].url.replace('.vrm', '/lod/1.glb'))).status, 404, 'levels: version 2 has none')
  await ws('character')
  await v((i) => window.__studio.choose(i), ITEM)
  await showing(1)
  const plain = await geometries()
  await v(() => window.__studio.characters.project.refresh())
  const lodOf = () =>
    v((i) => {
      const lod = window.__studio.characters.project.stand(i)?.vrm?.scene.children.find((o) => o.isLOD)
      return lod ? { level: lod.getCurrentLevel(), shown: lod.levels.map((l) => l.object.visible), meshes: lod.levels.map((l) => l.object.children.length) } : null
    }, ITEM)
  await page.waitForFunction((i) => window.__studio.characters.project.stand(i)?.vrm?.scene.children.some((o) => o.isLOD), ITEM, { timeout: 20000 })
  await v(() => window.__studio.ui.show('dock:lod'))
  await page.waitForFunction(() => document.querySelectorAll('[data-table="char-lod"] tbody tr:not([data-hook="table-empty"])').length === 3, null, { timeout: 10000 })
  report.levels = await v(() => [...document.querySelectorAll('[data-table="char-lod"] tbody tr')].map((tr) => [...tr.children].map((c) => c.textContent)))
  same(report.levels.map((r) => r[0]), ['VRM · LOD0', 'VRM · LOD1', 'VRM · LOD2'], 'levels: the LOD tab lists three')
  same((await lodOf()).shown, [true, false, false], 'levels: near, the full model')
  // Far away, and a blink on the full model's face, in the walk: a base motion moves the lids itself.
  await run('clip.play', 'walk')
  const far = await v((i) => {
    const vrm = window.__studio.characters.project.stand(i).vrm
    const lod = vrm.scene.children.find((o) => o.isLOD)
    vrm.expressionManager.setValue('blink', 1)
    lod.levels.forEach((l, k) => (l.distance = k * 0.01)) // the stage's camera stays: the limits come to it
    return new Promise((done) => setTimeout(() => {
      const used = (o) => o.children.flatMap((m) => [...(m.morphTargetInfluences ?? [])]).filter((x) => x > 0.99).length
      done({ level: lod.getCurrentLevel(), shown: lod.levels.map((l) => l.object.visible), blink: lod.levels.map((l) => used(l.object)), bones: new Set(lod.levels.flatMap((l) => l.object.children.map((m) => m.skeleton.uuid))).size === new Set(lod.levels[0].object.children.map((m) => m.skeleton.uuid)).size })
    }, 600))
  }, ITEM)
  same([far.level, far.shown, far.bones], [2, [false, false, true], true], 'levels: far away LOD2 is drawn, on the same bones')
  ok(far.blink[0] > 0 && far.blink[2] === far.blink[0], 'levels: the blink reaches LOD2 ' + JSON.stringify(far.blink))
  await page.screenshot({ path: path.join(outDir, 'studio-avatar-levels.png') })
  await run('char.version', { item: ITEM, version: 2 })
  await showing(2)
  same(await lodOf(), null, 'levels: version 2 has no LOD')
  await page.waitForFunction(() => document.querySelectorAll('[data-table="char-lod"] tbody tr:not([data-hook="table-empty"])').length === 1, null, { timeout: 10000 })
  const back = await geometries()
  ok(plain === null || back <= plain, `levels: given back with the version (geometries ${plain} → ${back})`)
  await run('char.version', { item: ITEM, version: 1 })
  await showing(1)

  // ---- reopen: the address opens the item at the version in use.
  await open(`avatars=http&item=${encodeURIComponent(ITEM)}`)
  p = await showing(1)
  same([p.version, p.name], [1, 'Mẫu một'], 'reopen: version 1')

  // ---- copies: the Studio names them, not the store, which writes English.
  await ws('charakuru')
  await v(() => window.__studio.avatar.refresh())
  const names = () => v(() => window.__studio.avatar.state().characters.map((c) => c.name).sort())
  const [own] = await names()
  await run('avatar.pick', A)
  ok(await run('avatar.duplicate'), 'copies: made')
  await run('avatar.pick', A)
  await run('avatar.step', 'rig')
  ok(await run('avatar.remake', { from: 'rig', copy: true }), 'copies: made to go back on')
  same(await names(), [own, `${own} (bản sao 2)`, `${own} (bản sao)`], 'copies: their names')
  await page.close()
  same(errors, [], 'no page error')
} finally {
  await browser.close()
  await server.close()
}
fs.writeFileSync(path.join(outDir, 'studio-avatar-project.json'), JSON.stringify({ checks, ...report }, null, 1))
console.log(`studio-avatar-project: ${checks} checks OK`)
