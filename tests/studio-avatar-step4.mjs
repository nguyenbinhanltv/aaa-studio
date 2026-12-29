// Round A5 (docs/planning/charakuru.md section 4): Xưởng nhân vật, step 4 Tỉ lệ, on a build served by vite preview
// (headless, muted, port 14353) with the in-browser mock API (apps/studio/avatar/mock.ts, sample parts and three-view
// pictures from apps/studio/avatar/steps/proportion-sample.ts). Checks:
//   open      a character moved to Tỉ lệ by the agent (materials) opens with its head, body and hair, the four
//             measurements (Chiều cao, Cao đầu, Ngang vai, Dài chân) and the guides' base saved once, as the kit does
//   frames    the front and side frames are drawn by the one renderer into their boxes (Chính diện, Bên phải); the
//             free frame keeps the Studio camera, and shows the whole figure clear of the strip, the step's frame and
//             the two frames at 1024x700 and 1366x768, and for another character
//   gizmo     a drag of the up arrow, of the ring and of the ball with the mouse moves or sizes the head, is saved
//             when the drag ends and is one history entry; the Studio camera does not move with it; a click on the
//             body chooses the body
//   numbers   Chiều cao, Cỡ and the offsets typed into Nhập số; Về mặc định puts the part back
//   guides    Ảnh ba mặt on and off (Shift+H), its size, height and sideways (per picture) and Về mặc định, each saved
//   list      a read of the list that began before a save and ends after it does not load the model again
//   undo      Ctrl+Z and redo take the last change back and forth, on screen and in the saved data
//   keys      Shift+P changes the part
//   readonly  a step already passed (character C, review) shows the step without the gizmo; its commands refuse
//   a11y      axe on the page in the step: 0 serious or critical
//   webgl     one WebGL context; entering and leaving the step three times leaves geometries and textures where they were
// Writes <buildDir>/studio-avatar-step4.json and studio-avatar-step4.png.
//   node tests/studio-avatar-step4.mjs <buildDir>
// On harbour (tests/lib/harbour.mjs).
import './lib/harbour.mjs'
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { buildDir, launch, still } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/studio-avatar-step4.mjs <buildDir>', true)
const say = (...a) => console.log('[studio-avatar-step4]', ...a)
const report = {}
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps
/** Saved and shown values agree: the saved placements are rounded to 1e-8 as the kit's server stores them. */
const same = (a, b, what) => {
  const flat = (o, k = '') => (o && typeof o === 'object' ? Object.entries(o).flatMap(([n, x]) => flat(x, k + '.' + n)) : [[k, o]])
  const fa = flat(a), fb = Object.fromEntries(flat(b))
  assert.equal(fa.length, Object.keys(fb).length, what)
  for (const [k, x] of fa) assert(typeof x === 'number' ? near(x, fb[k], 1e-6) : x === fb[k], `${what}: ${k} ${x} != ${fb[k]}`)
}

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14353, strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    window.__gl = []
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
      const c = get.call(this, kind, ...rest)
      if (c && /webgl/.test(kind) && !window.__gl.some((x) => x.c === c)) window.__gl.push({ c, canvas: this })
      return c
    }
  })
  await page.goto(demoURL(base + '?ws=animation&avatars=mock'))
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await page.evaluate(() => window.__studio.ready)
  await page.waitForTimeout(600)
  const v = (fn, arg) => page.evaluate(fn, arg)
  const run = (id, args) => v(([i, a]) => window.__studio.commands.run(i, a), [id, args])
  const enabled = (id) => v((i) => window.__studio.commands.list().find((c) => c.id === i)?.enabled, id)
  const frames = () => v(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  const ps = () => v(() => window.__studio.avatar.proportion.state())
  const settled = () => v(() => window.__studio.avatar.proportion.settled())
  const glBefore = await v(() => window.__gl.length)

  await v(() => window.__studio.ui.show('panel:inspector'))
  await v(() => window.__studio.ui.show('ws:charakuru'))
  await page.waitForFunction(() => window.__studio.avatar.state().loaded, null, { timeout: 15000 })
  await v(() => window.__studio.ui.show('tab:step'))
  const byName = (name) => v((n) => window.__studio.avatar.state().characters.find((c) => c.name === n), name)
  const b = (await byName('Nhân vật mẫu B')).id
  const c = (await byName('Nhân vật mẫu C')).id
  // B to Tỉ lệ: the agent's Tách phần, UV, texture và ghép, begun and completed.
  await v(async (id) => {
    const { api, agent } = window.__studio.avatar
    const { request } = await api.requestJob(id, 'materials')
    await agent.begin(request.id)
    await agent.complete(request.id)
    await window.__studio.avatar.refresh()
  }, b)
  await run('avatar.pick', b)
  await page.waitForFunction(() => window.__studio.avatar.proportion.state().status === 'ready', null, { timeout: 15000 })
  await settled()
  await frames()
  const early = () => v((id) => window.__studio.avatar.api.getEarly(id), b)

  // ---- open ----
  let s = await ps()
  let e = await early()
  const ui = await v(() => {
    const root = document.querySelector('#studio [data-ui="avatar-proportion"]')
    return {
      shown: !!root?.checkVisibility(),
      dims: Object.fromEntries([...root.querySelectorAll('[data-dim]')].map((d) => [d.dataset.dim, d.textContent])),
      note: document.querySelector('#studio [data-hook="avatar-frame-note"]')?.textContent,
      views: [...document.querySelectorAll('#studio [data-ui="avatar-views"] figcaption')].map((f) => f.textContent),
    }
  })
  report.open = { state: s, ui, threeView: e.threeView }
  say('open:', s.status, '· dims', JSON.stringify(ui.dims), '· base', e.threeView.base, '· guides', s.guides.join(','))
  assert(ui.shown, 'the step tools are not shown')
  assert.equal(s.readOnly, false)
  assert.deepEqual(s.guides.sort(), ['back', 'front', 'side'])
  assert(s.dims && s.dims.h > 1.5 && s.dims.h < 1.9, 'height: ' + JSON.stringify(s.dims))
  assert.equal(ui.dims.h, `${(s.dims.h * 100).toFixed(1)} cm`)
  assert.equal(e.threeView.base, Math.round(s.dims.h * 1e4) / 1e4, 'the guides base is not saved as the kit sets it')
  assert.deepEqual(ui.views, ['Chính diện', 'Bên phải'])
  assert(/Kéo mũi tên/.test(ui.note), 'the frame note: ' + ui.note)
  const historyAt = await v(() => window.__studio.history.list().undo.length)

  // ---- frames ----
  const drawn0 = s.views.drawn
  await page.waitForTimeout(400)
  s = await ps()
  report.frames = s.views
  say('frames: drawn', s.views.drawn - drawn0, 'times in 0.4 s; shares', JSON.stringify(s.views.shares))
  assert(s.views.shares && s.views.shares.front.w > 0.05 && s.views.shares.side.h > 0.1, 'no frame boxes')
  assert(s.views.drawn > drawn0, 'the front and side frames are not drawn')
  // The first look at Tự do shows the whole figure: none of it under the strip, the step's frame or the two frames.
  const whole = () =>
    v(() => {
      const box = (ui) => document.querySelector(`#studio [data-ui="${ui}"]`).getBoundingClientRect()
      const f = window.__studio.avatar.proportion.figure(), over = { strip: box('avatar-steps').bottom - f.top, frame: f.bottom - box('avatar-frame').top, views: f.right - box('avatar-views').left, left: box('viewport').left - f.left }
      return { height: Math.round(f.bottom - f.top), over: Object.entries(over).filter(([, px]) => px > 0).map(([k, px]) => `${k} ${Math.round(px)} px`) }
    })
  report.whole = {}
  for (const [width, height] of [[1024, 700], [1366, 768]]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(900)
    const w = (report.whole[width] = await whole())
    assert(!w.over.length && w.height > 250, `the figure in Tự do at ${width}x${height}: ` + JSON.stringify(w))
  }
  say('whole figure in Tự do:', JSON.stringify(report.whole))

  // ---- gizmo ----
  const cam = () => v(() => window.__studio.state().cam)
  const handles = () => v(() => window.__studio.avatar.proportion.handles())
  const drag = async (key, dx, dy) => {
    const h = (await handles())[key]
    assert(h, 'no handle ' + key)
    await page.mouse.move(h.x, h.y)
    await page.waitForTimeout(80)
    const hot = (await ps()).gizmo.hot
    await page.mouse.down()
    for (let i = 1; i <= 6; i++) await page.mouse.move(h.x + (dx * i) / 6, h.y + (dy * i) / 6)
    await page.mouse.up()
    await page.mouse.move(5, 400)
    await settled()
    return hot
  }
  const cam0 = await cam()
  const before = (await ps()).proportion
  assert((await ps()).gizmo.on, 'the gizmo is off')
  assert.equal(await drag('z', 0, -40), 'z', 'the up arrow is not under the mouse')
  s = await ps()
  e = await early()
  report.gizmo = { before, up: s.proportion.headOff }
  assert(s.proportion.headOff.y > before.headOff.y + 0.005, 'the up arrow did not lift the head: ' + JSON.stringify(s.proportion.headOff))
  assert(near(s.proportion.headOff.x, before.headOff.x) && near(s.proportion.headOff.z, before.headOff.z), 'the up arrow moved the head sideways')
  same(e.proportion, s.proportion, 'the drag is not saved')
  assert.equal(await v(() => window.__studio.history.list().undo.length), historyAt + 1, 'a drag is not one history entry')
  assert.deepEqual(await cam(), cam0, 'the Studio camera moved with the drag')
  const sized = s.proportion.headScale
  assert.equal(await drag('s', 30, 0), 's', 'the ring is not under the mouse')
  s = await ps()
  assert(Math.abs(s.proportion.headScale - sized) > 0.02, 'the ring did not size the head')
  assert.equal(await drag('free', -25, 10), 'free', 'the ball is not under the mouse')
  s = await ps()
  same((await early()).proportion, s.proportion, 'the free drag is not saved')
  // A click on the body chooses it.
  const parts = await v(() => window.__studio.avatar.proportion.parts())
  await page.mouse.click(parts.body.x, parts.body.y)
  await frames()
  assert.equal((await ps()).part, 'body', 'a click on the body does not choose it')
  say('gizmo: up arrow, ring, ball; each saved, one entry each; a click chose the body')

  // ---- numbers ----
  assert(await run('avatar.propSet', { part: 'body', key: 'h', value: 170 }))
  await settled()
  s = await ps()
  assert(near(s.dims.h, 1.7, 2e-3), 'Chiều cao 170 cm: ' + s.dims.h)
  const typeNum = (key, value) => v(([k, val]) => {
    const n = document.querySelector(`#studio [data-ui="avatar-proportion"] [data-num="${k}"] input[type="number"]`)
    n.value = String(val)
    n.dispatchEvent(new Event('input', { bubbles: true }))
    n.dispatchEvent(new Event('change', { bubbles: true }))
  }, [key, value])
  await typeNum('x', 3)
  await settled()
  s = await ps()
  assert(near(s.proportion.bodyOff.x, 0.03, 1e-9), 'Trái phải 3 cm: ' + s.proportion.bodyOff.x)
  same((await early()).proportion, s.proportion, 'a typed number is not saved')
  assert(await run('avatar.propReset'))
  await settled()
  s = await ps()
  report.numbers = s.proportion
  assert.equal(s.proportion.bodyScale, 1, 'Về mặc định keeps the body size')
  say('numbers: height 170 cm, sideways 3 cm, reset:', JSON.stringify(s.proportion.bodyOff))

  // The list is read every 2 s: one asked before a save and answered after it does not load the model again.
  report.lateList = await v(async () => {
    const a = window.__studio.avatar, list = a.api.listCharacters, seen = new Set(), wait = (ms) => new Promise((r) => setTimeout(r, ms))
    a.api.listCharacters = async (...x) => { const r = await list.apply(a.api, x); await wait(400); return r }
    const watch = setInterval(() => seen.add(a.proportion.state().status), 5)
    const read = a.refresh()
    await wait(100)
    window.__studio.commands.run('avatar.propSet', { part: 'body', key: 'z', value: 1 })
    await a.proportion.settled()
    await read
    await wait(300)
    clearInterval(watch)
    a.api.listCharacters = list
    window.__studio.history.undo()
    await a.proportion.settled()
    return [...seen]
  })
  assert.deepEqual(report.lateList, ['ready'], 'a late list loads the model again')

  // ---- undo ----
  await v(() => document.activeElement?.blur())
  await page.keyboard.press('Control+z')
  await settled()
  await frames()
  s = await ps()
  assert(near(s.proportion.bodyOff.x, 0.03, 1e-9), 'Ctrl+Z does not take the reset back: ' + JSON.stringify(s.proportion.bodyOff))
  same((await early()).proportion, s.proportion, 'the undo is not saved')
  assert(await v(() => window.__studio.history.redo()))
  await settled()
  s = await ps()
  assert.equal(s.proportion.bodyOff.x, 0, 'redo')
  say('undo: reset undone and redone, saved each time')

  // ---- guides and keys ----
  await v(() => document.activeElement?.blur())
  const vis = (await ps()).threeView.visible
  await page.keyboard.press('Shift+H')
  await settled()
  assert.equal((await early()).threeView.visible, !vis, 'Shift+H does not switch the guides')
  await page.keyboard.press('Shift+H')
  await settled()
  assert(await run('avatar.guideSet', { key: 'scale', value: 110 }))
  assert(await run('avatar.guideSet', { key: 'x', value: 2, view: 'side' }))
  assert(await run('avatar.guideSet', { key: 'y', value: -1.5 }))
  assert(await run('avatar.guideSet', { key: 'opacity', value: 60 }))
  await settled()
  e = await early()
  report.guides = e.threeView
  assert(near(e.threeView.scale, 1.1) && near(e.threeView.x.side, 0.02) && e.threeView.x.front === 0 && near(e.threeView.y, -0.015) && e.threeView.opacity === 60, 'the guides: ' + JSON.stringify(e.threeView))
  assert(await run('avatar.guideReset'))
  await settled()
  e = await early()
  assert(e.threeView.scale === 1 && e.threeView.y === 0 && e.threeView.x.side === 0 && e.threeView.opacity === 60, 'Ảnh về mặc định: ' + JSON.stringify(e.threeView))
  const part0 = (await ps()).part
  await page.keyboard.press('Shift+P')
  await frames()
  assert.notEqual((await ps()).part, part0, 'Shift+P does not change the part')
  say('guides: on and off, size 110 %, side 2 cm, height -1.5 cm, 60 %, reset; Shift+P')

  // The image notes are local to the view and its pixels. This is never a change to the chosen assembly.
  const measure = (op, value) => run('avatar.measure', { op, value })
  assert(await run('avatar.measure'))
  const beforeMeasurement = await measure('state')
  assert(beforeMeasurement.view.startsWith('three-'))
  assert(beforeMeasurement.comparison?.iou >= 0)
  for (const point of [[0.5, 0.1], [0.5, 0.2], [0.5, 0.9], [0.52, 0.45]]) assert(await measure('point', point))
  const front = await measure('state')
  assert(near(front.ratios.heads, 8) && near(front.ratios.legs, 0.5625))
  assert.equal(await measure('point', [0.2, -3]), false)
  assert(await measure('undo'))
  assert.equal((await measure('state')).ratios.legs, undefined)
  assert(await measure('view', front.view === 'three-side' ? 'three-front' : 'three-side'))
  const otherView = await measure('state')
  assert.notEqual(otherView.image, front.image)
  assert.deepEqual(otherView.dots, {})
  assert(await measure('view', front.view))
  assert(near((await measure('state')).ratios.heads, 8))
  await page.screenshot({ path: path.join(outDir, 'author-measure.png') })
  await page.keyboard.press('Escape')
  await frames()
  assert.equal(await measure('state'), false)
  assert.deepEqual(await early(), e)
  say('measure: landmark ratios, an overlay per image, Undo and Esc without changing the assembly')

  // ---- a11y ----
  await page.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') })
  await still(page)
  const axe = await v(async () => {
    const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })
    return r.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => ({ id: x.id, nodes: x.nodes.slice(0, 3).map((n) => n.target.join(' ')) }))
  })
  report.a11y = axe
  say('a11y: serious or critical', axe.length, axe.length ? JSON.stringify(axe) : '')
  assert.deepEqual(axe, [], 'axe')
  await page.screenshot({ path: path.join(outDir, 'studio-avatar-step4.png') })

  // ---- readonly ----
  // The figure stands beside the two frames from the first picture of it: it never shows without them, or under them.
  await v(() => {
    window.__jumps = []
    const look = () => {
      const f = window.__studio.avatar.proportion.figure(), side = document.querySelector('#studio [data-ui="avatar-views"]')
      if (f && !side.checkVisibility()) window.__jumps.push('no frames')
      else if (f && f.right > side.getBoundingClientRect().left) window.__jumps.push('under them')
      window.__watch = requestAnimationFrame(look)
    }
    look()
  })
  await run('avatar.pick', c)
  await run('avatar.step', 'proportion')
  await page.waitForFunction(() => window.__studio.avatar.proportion.state().status === 'ready', null, { timeout: 15000 })
  await frames()
  s = await ps()
  report.readonly = { readOnly: s.readOnly, gizmo: s.gizmo }
  assert(s.readOnly && !s.gizmo.on, 'a step already passed is not read-only: ' + JSON.stringify(s))
  report.jumps = await v(() => (cancelAnimationFrame(window.__watch), [...new Set(window.__jumps)]))
  assert.deepEqual(report.jumps, [], 'the figure moved aside after it was drawn')
  report.whole.review = await whole()
  assert.deepEqual(report.whole.review.over, [], 'the figure of another character in Tự do')
  assert.equal(await enabled('avatar.propSet'), false)
  assert.equal(await enabled('avatar.guides'), false)
  assert.equal(await run('avatar.propSet', { key: 'h', value: 150 }), undefined, 'a refused command ran')
  say('readonly: review of C shows the step without the gizmo; commands refused')

  // ---- webgl and memory ----
  const mem = () => v(() => window.__studio.perf.memory())
  await run('avatar.pick', b)
  await page.waitForFunction(() => window.__studio.avatar.proportion.state().status === 'ready', null, { timeout: 15000 })
  await run('avatar.step', 'images')
  await frames()
  const m0 = await mem()
  for (let i = 0; i < 3; i++) {
    await run('avatar.step', 'proportion')
    await page.waitForFunction(() => window.__studio.avatar.proportion.state().status === 'ready', null, { timeout: 15000 })
    await page.waitForTimeout(150)
    await run('avatar.step', 'images')
    await frames()
  }
  await page.waitForTimeout(150)
  const m1 = await mem()
  const gl = await v(() => ({ made: window.__gl.length, canvases: [...document.querySelectorAll('canvas')].filter((c) => window.__gl.some((x) => x.canvas === c)).length }))
  report.memory = { before: m0, after: m1, webgl: { before: glBefore, ...gl } }
  say('memory: geometries', m0.geometries, '->', m1.geometries, '· textures', m0.textures, '->', m1.textures, '· WebGL contexts', gl.made, 'canvases', gl.canvases)
  assert.equal(m1.geometries, m0.geometries, 'geometries grew going in and out of the step')
  assert.equal(m1.textures, m0.textures, 'textures grew going in and out of the step')
  assert.equal(gl.made, glBefore, 'the step made a WebGL context')
  assert.equal(gl.canvases, 1)
  await page.close()
  assert.deepEqual(errors, [], 'page errors')
} finally {
  fs.writeFileSync(path.join(outDir, 'studio-avatar-step4.json'), JSON.stringify(report, null, 2))
  await browser.close()
  await server.close()
}
say('passed ->', path.join(outDir, 'studio-avatar-step4.json'))
