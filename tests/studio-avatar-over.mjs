// HU9 (docs/planning/humanoit.md): the approved picture over the model in Xưởng nhân vật (apps/studio/avatar/steps/
// reference.ts), on a build served by vite preview with the in-browser mock API. The right answer is known, because the
// test draws the pictures itself: it reads the sample VRM (packages/avatar/sample-vrm.mjs), makes its left hand four times
// as tall, and draws the triangles that do not hang on the head from the four sides, as the agent's contract has the body's
// pictures (no head, "left" is the character's own left). Each is drawn at another size and place in its picture, once on
// white and once on nothing. Then it compares what is on the screen, pixel by pixel. Checks:
//   reach   (in Node) where the body of a figure ends: made of a mesh for each part, in one piece, without a skin, turned,
//           scaled, without a head bone, and with the Studio's own drawings on it
//   place   Rig, from four sides: the picture's first and last row lie on the top of the neck and the soles, and its sides
//           on the hands, the feet and the back, within 1 % of the figure's height; the tall hand is on the same side of
//           the picture and of the model, so no two sides are mixed up
//   slider  0 is the picture alone, 1 the model alone, by the command and by the slider's keys
//   off     a joint turned, a motion that plays and Biểu cảm each say why the picture cannot lie over the model, and it
//           stands beside meanwhile, with the reason in words; at rest it lies over the model again by itself, in the very
//           place it had. Put away, it stands beside the next time
//   shot    a picture taken of the stage meanwhile shows the model once, without the flat one
//   read    pictures that could not be read are said to be so, and are read again by themselves
//   mesh    Kiểm mesh, head and body from four sides, and turned between two sides: both ends of the picture on both ends
//           of the mesh, within 1 %; one slow turn changes the picture four times, and nothing is written in between
//   room    the frame stands clear of the step's frame and of the camera's bar, at 1366x768 and 1024x700, in two languages,
//           and beside the model in the narrowest viewport too
//   cost    laying it over compiles no shader program and makes no geometry and no texture; after Rig is left and entered
//           again, with the picture put away, there are as many as before
// Writes <buildDir>/studio-avatar-over.json and .png.
//   node tests/studio-avatar-over.mjs <buildDir>
// On harbour (tests/lib/harbour.mjs).
import './lib/harbour.mjs'
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import * as T from 'three'
import './lib/studio-modules.mjs'
import { sampleVRM } from '../packages/avatar/sample-vrm.mjs'
import { buildDir, launch } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/studio-avatar-over.mjs <buildDir>', true)
const say = (...a) => console.log('[studio-avatar-over]', ...a)
const report = {}
const SIDES = ['front', 'left', 'back', 'right']

// ---- reach: where the body ends -------------------------------------------------------------------------------------
{
  const { reachOf } = await import('../apps/studio/avatar/steps/flat-view.ts')
  // A figure of three boxes, soles at 0: the body to 1.4 m, its neck to 1.5, the head from there to 1.8, its hair behind.
  const PARTS = [[0.7, 1.4, 0, 0.5], [1.45, 0.1, 0, 0.1], [1.65, 0.3, 0, 0.2], [1.6, 0.4, -0.15, 0.1]]
  const figure = (groups, { skin = true, scale = 1, turn = 0 } = {}) => {
    const root = new T.Group(), hips = new T.Bone(), neck = new T.Bone(), head = new T.Bone(), hair = new T.Bone()
    neck.position.y = 1.4; head.position.y = 0.1; hair.position.y = 0.1
    hips.add(neck); neck.add(head); head.add(hair)
    root.add(hips)
    const bones = [hips, neck, head, hair], made = []
    root.updateMatrixWorld(true)
    const skeleton = new T.Skeleton(bones)
    for (const parts of groups) {
      const position = [], index = [], skinIndex = []
      for (const p of parts) {
        const [y, high, z, wide] = PARTS[p], g = new T.BoxGeometry(wide, high, 0.2).translate(0, y, z), n = position.length / 3
        position.push(...g.attributes.position.array); index.push(...[...g.index.array].map((i) => i + n))
        for (let i = 0; i < g.attributes.position.count; i++) skinIndex.push(p, 0, 0, 0)
      }
      const g = new T.BufferGeometry().setIndex(index).setAttribute('position', new T.Float32BufferAttribute(position, 3))
      if (!skin) { bones[parts[0]].attach(new T.Mesh(g)); continue }
      g.setAttribute('skinIndex', new T.Uint16BufferAttribute(skinIndex, 4)).setAttribute('skinWeight', new T.Float32BufferAttribute(skinIndex.flatMap((_, i) => (i % 4 ? [] : [1, 0, 0, 0])), 4))
      const m = new T.SkinnedMesh(g)
      root.add(m); m.bind(skeleton, new T.Matrix4()); made.push(m)
    }
    // What the Studio draws on it: far out, and not to be counted.
    const aid = new T.Mesh(new T.BoxGeometry(9, 9, 9)); aid.userData.aid = true; hips.add(aid)
    root.scale.setScalar(scale); root.rotation.y = turn; root.position.set(3, 1, -180)
    root.updateMatrixWorld(true)
    return { root, head, at: new T.Vector3(3, 1, -180), turn }
  }
  const all = [[0], [1], [2], [3]], one = [[0, 1, 2, 3]]
  for (const [what, groups, o = {}, headless] of [['a mesh for each part', all], ['skin and head in one mesh', [[0, 1, 2], [3]]], ['one piece', one], ['no skin', all, { skin: false }], ['turned', one, { turn: 1.1 }], ['scaled', one, { scale: 0.5 }], ['without a head bone', one, {}, true]]) {
    const f = figure(groups, o), k = o.scale ?? 1, r = reachOf(f.root, f.at, f.turn, headless ? null : f.head)
    const got = [r.all.min.y, r.all.max.y, r.body.min.y, r.body.max.y, r.all.min.z, r.body.min.z].map((n) => +(n / k).toFixed(4))
    assert.deepEqual(got, headless ? [0, 1.8, 0, 1.8, -0.25, -0.25] : [0, 1.8, 0, 1.5, -0.25, -0.1], `${what}: all from, all to, body from, body to, and how far back`)
  }
  say('reach: the body ends at the neck, however the figure is made')
}

// ---- the figure, and what of it each picture shows -------------------------------------------------------------------
const glb = Buffer.from(sampleVRM())
const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString())
const bin = 20 + glb.readUInt32LE(12) + 8
const numbers = (i) => {
  const a = json.accessors[i], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], size = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[a.componentType]
  const from = bin + (json.bufferViews[a.bufferView].byteOffset ?? 0) + (a.byteOffset ?? 0)
  return { n, at: (k) => from + k * size, get: (k) => ({ 1: () => glb.readUInt8(from + k), 2: () => glb.readUInt16LE(from + 2 * k), 4: () => (a.componentType === 5126 ? glb.readFloatLE(from + 4 * k) : glb.readUInt32LE(from + 4 * k)) })[size](), count: a.count * n }
}
const headNode = json.nodes.findIndex((n) => n.name === 'Head')
const onHead = new Set()
;(function under(i) { onHead.add(i); (json.nodes[i].children ?? []).forEach(under) })(headNode)
const triangles = { body: [], all: [] }
for (const mesh of json.meshes)
  for (const p of mesh.primitives) {
    const pos = numbers(p.attributes.POSITION), bone = numbers(p.attributes.JOINTS_0), index = numbers(p.indices)
    for (let i = 0; i < pos.count; i += 3) if (pos.get(i) > 0.62) glb.writeFloatLE(1.34 + (pos.get(i + 1) - 1.34) * 4, pos.at(i + 1))
    for (let i = 0; i < index.count; i += 3) {
      const three = [0, 1, 2].map((k) => index.get(i + k)), points = three.map((v) => [0, 1, 2].map((c) => pos.get(v * 3 + c)))
      triangles.all.push(points)
      if (!onHead.has(json.skins[0].joints[bone.get(three[0] * 4)])) triangles.body.push(points)
    }
  }
/** To the right in a picture of each side, for a figure that faces +Z. */
const RIGHT = { front: (p) => p[0], left: (p) => -p[2], back: (p) => -p[0], right: (p) => p[2] }
const reach = (list, of) => list.flat().reduce(([a, b], p) => [Math.min(a, of(p)), Math.max(b, of(p))], [Infinity, -Infinity])
const [foot, crown] = reach(triangles.all, (p) => p[1]), [, neck] = reach(triangles.body, (p) => p[1])
const TALL = crown - foot

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14396, strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const errors = []
async function open(lang, size) {
  const page = await (await browser.newContext({ viewport: size, studioLang: lang })).newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(demoURL(base + '?ws=animation&avatars=mock'))
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  // Draws the pictures, and has the mock give them and the figure with the tall hand to the finished character.
  await page.evaluate(async ({ vrm, views }) => {
    const s = window.__studio, api = s.avatar.api, { getCharacter, getEarly } = api
    await s.ready
    const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(vrm), (c) => c.charCodeAt(0))])), drawn = {}
    for (const { key, width, height, scale, x, y, ground, list } of views) {
      const c = Object.assign(document.createElement('canvas'), { width, height }), g = c.getContext('2d')
      if (ground) (g.fillStyle = ground), g.fillRect(0, 0, width, height)
      g.fillStyle = g.strokeStyle = '#101418'
      g.lineWidth = 0.6
      for (const t of list) {
        g.beginPath()
        t.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x + a * scale, y - b * scale))
        g.closePath()
        g.fill()
      }
      drawn[key] = { url: URL.createObjectURL(await new Promise((r) => c.toBlob(r, 'image/png'))), width, height, id: key }
    }
    const finished = (id) => s.avatar.state().characters.find((c) => c.id === id)?.place === 'finished'
    api.getCharacter = async (id) => {
      const d = await getCharacter.call(api, id)
      return finished(id) && d.files.vrm ? { ...d, files: { ...d.files, vrm: url } } : d
    }
    const shapes = {}
    for (const [i, key] of ['head', 'body'].flatMap((p) => ['front', 'left', 'back', 'right'].map((s) => p + '-' + s)).entries()) {
      const c = Object.assign(document.createElement('canvas'), { width: 700 + 60 * i, height: 900 - 40 * i }), g = c.getContext('2d')
      if (i % 2) (g.fillStyle = '#f4f4f4'), g.fillRect(0, 0, c.width, c.height)
      g.fillStyle = '#101418'
      g.fillRect(100 + 25 * i, 60 + 10 * i, 300, 420)
      shapes[key] = { url: URL.createObjectURL(await new Promise((r) => c.toBlob(r, 'image/png'))), width: c.width, height: c.height, id: 'shape-' + key }
    }
    api.getEarly = async (id) => {
      const e = await getEarly.call(api, id)
      return { ...e, images: { ...e.images, ...(finished(id) ? drawn : shapes) } }
    }
    s.ui.show('ws:charakuru')
    await s.avatar.refresh()
  }, {
    vrm: glb.toString('base64'),
    views: SIDES.map((side, i) => ({
      key: 'body-' + side, width: 1100 + 90 * i, height: 1300 - 120 * i, scale: 560 - 40 * i, x: 540 + 60 * i, y: 1180 - 130 * i, ground: i % 2 ? null : '#ffffff',
      list: triangles.body.map((t) => t.map((p) => [RIGHT[side](p), p[1] - foot])),
    })),
  })
  const v = (fn, arg) => page.evaluate(fn, arg)
  const run = (id, args) => v(([i, a]) => window.__studio.commands.run(i, a), [id, args])
  const beside = () => v(() => window.__studio.avatar.beside())
  const pick = (place) => v((p) => window.__studio.commands.run('avatar.pick', window.__studio.avatar.state().characters.find((c) => c.place === p).id), place)
  const step = async (place) => {
    await run('avatar.step', place)
    await page.waitForFunction((p) => { const s = window.__studio.avatar.stage(); return s.place === p && !s.loading && window.__studio.avatar.late.probe()?.place === p && window.__studio.avatar.late.state().facts }, place, { timeout: 30000 })
  }
  /** The picture `key` lies over the model: read, placed, and nothing moves any more. */
  const settled = async (key) => {
    await page.waitForFunction((k) => {
      const b = window.__studio.avatar.beside(), img = document.querySelector('[data-hook="avatar-beside"] img')
      const at = img && JSON.stringify([img.getBoundingClientRect(), img.style.cssText, window.__studio.avatar.stage()])
      const same = window.__was === at
      window.__was = at
      window.__held = same ? (window.__held ?? 0) + 1 : 0
      return img && b.over && b.key === k && img.naturalWidth && img.style.width && !img.style.visibility && window.__held > 8
    }, key, { timeout: 10000, polling: 'raf' })
  }
  return { page, v, run, beside, pick, step, settled }
}

const frames = (p) => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))

/** The pixels of the frame that `is(r, g, b, the pixel at the left edge of its row)` takes: rows and columns, first and
 *  last, those of the rows between two shares of the height, and how tall it is at its two sides. Without the words at the top and the slider at the foot. */
async function pixels({ page }, is, part = [0, 1]) {
  const box = await page.evaluate(() => {
    const r = (s) => document.querySelector(s).getBoundingClientRect(), b = r('[data-hook="avatar-beside"]'), words = Math.ceil(r('[data-hook="avatar-beside"] figcaption').bottom)
    return { x: b.x + 2, y: words + 1, width: b.width - 4, height: Math.floor(r('[data-hook="avatar-over-mix"]').top) - words - 2 }
  })
  const png = (await page.screenshot({ clip: box })).toString('base64')
  return page.evaluate(async ({ png, is, part }) => {
    const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob())
    const c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext('2d')
    g.drawImage(bmp, 0, 0)
    const { data, width, height } = g.getImageData(0, 0, c.width, c.height), test = (0, eval)(is)
    const out = { top: Infinity, foot: -1, left: Infinity, right: -1, width, height }
    const hit = (x, y) => test(...data.subarray((y * width + x) * 4, (y * width + x) * 4 + 3), ...data.subarray(y * width * 4, y * width * 4 + 3))
    const rows = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => hit(x, y)))
    // A row counts from three pixels on: one alone is the edge of something else.
    const full = rows.map((r) => r.filter(Boolean).length > 2)
    out.top = full.indexOf(true)
    out.foot = full.lastIndexOf(true) + 1
    const tall = out.foot - out.top
    rows.slice(Math.round(out.top + tall * part[0]), Math.round(out.top + tall * part[1])).forEach((r) => r.forEach((on, x) => on && ((out.left = Math.min(out.left, x)), (out.right = Math.max(out.right, x + 1)))))
    // How tall it is near its two sides: the columns 3 % of its height in from them.
    const column = (x) => rows.filter((r) => r[Math.round(x)]).length
    out.ends = [column(out.left + tall * 0.03), column(out.right - tall * 0.03)]
    return out
  }, { png, is: is.toString(), part })
}
const DRAWN = (r, g, b) => r + g + b < 200 // the pictures' figure is nearly black
const WIRED = (r, g, b, R, G, B) => Math.abs(r + g + b - R - G - B) > 70 // its foot is as grey as the ground: the dark wireframe shows there; a glow is less
const MODEL = (r, g, b, R, G, B) => Math.abs(r - R) + Math.abs(g - G) + Math.abs(b - B) > 36 // anything but the ground

try {
  const vi = await open('vi', { width: 1366, height: 768 })
  const { page, v, run, beside, pick, step, settled } = vi
  const command = (id) => v((id) => { const c = window.__studio.commands.list().find((c) => c.id === id); return { enabled: c.enabled, title: c.title } }, id)
  const button = () => v(() => { const b = document.querySelector('#studio [data-ui="avatar-frame"] [data-cmd="avatar.over"]'); return { off: b.disabled, on: b.getAttribute('aria-pressed'), title: b.title } })
  const held = async () => { const { programs, geometries, textures } = await v(() => window.__studio.perf.memory()); return { programs, geometries, textures } }

  /** The frame stands clear of everything else that lies over the picture. */
  const room = async (what, p = page) => {
    const under = await p.evaluate(() => {
      const fig = document.querySelector('[data-hook="avatar-beside"]'), a = fig.getBoundingClientRect(), all = fig.parentElement.getBoundingClientRect()
      const hit = (b) => b.width && b.height && b.left < a.right - 1 && b.right > a.left + 1 && b.top < a.bottom - 1 && b.bottom > a.top + 1
      const over = [...fig.parentElement.children].filter((e) => e !== fig && !e.contains(fig) && getComputedStyle(e).visibility !== 'hidden')
        .filter((e) => { const b = e.getBoundingClientRect(); return hit(b) && !(b.width >= all.width - 2 && b.height >= all.height - 2) })
      return { over: over.map((e) => e.className || e.outerHTML.slice(0, 80)), inside: a.left >= all.left && a.right <= all.right && a.top >= all.top && a.bottom <= all.bottom, wide: Math.round(a.width), high: Math.round(a.height) }
    })
    assert(!under.over.length && under.inside && under.wide > 150 && under.high > 200, `${what}: the frame lies over something else: ` + JSON.stringify(under))
    return under
  }

  // ---- place, slider, cost: the whole figure in Rig ----
  await pick('finished')
  await step('rig')
  await run('avatar.rigBones')
  await run('avatar.rigSprings')
  // Left and entered once, so that what Rig holds is counted without the bones it drew first.
  await step('finished')
  await step('rig')
  await run('camera.from.front')
  await page.waitForFunction(() => window.__studio.commands.list().find((c) => c.id === 'avatar.over').enabled, null, { timeout: 10000 })
  await run('avatar.compare')
  await page.waitForFunction(() => document.querySelector('[data-hook="avatar-beside"] img')?.naturalWidth)
  await page.waitForTimeout(400)
  const before = await held()
  assert.equal(await run('avatar.over'), true)
  await settled('body-front')
  assert.deepEqual(await held(), before, 'laying the picture over the model compiles or makes something')
  report.room = [await room('1366x768')]
  report.place = {}
  for (const [side, from] of [['front', 'front'], ['left', 'left'], ['back', 'behind'], ['right', 'right']]) {
    await run('camera.from.' + from)
    await settled('body-' + side)
    // The lowest part is the feet's: their toes show which way the figure looks.
    const look = async (mix, is) => {
      await run('avatar.overMix', mix)
      await page.waitForTimeout(120)
      return { ...(await pixels(vi, is)), feet: await pixels(vi, is, [0.95, 1]) }
    }
    const model = await look(1, MODEL), drawn = await look(0, DRAWN)
    const tall = model.foot - model.top, px = TALL / tall
    const off = {
      neck: drawn.top - (model.foot - (neck - foot) / px),
      soles: drawn.foot - model.foot,
      toesOne: drawn.feet.left - model.feet.left,
      toesOther: drawn.feet.right - model.feet.right,
      ...((side === 'front' || side === 'back') && { left: drawn.left - model.left, right: drawn.right - model.right }),
    }
    const at = (report.place[side] = Object.fromEntries(Object.entries(off).map(([k, n]) => [k, +((100 * n) / tall).toFixed(2)])))
    assert(tall > 250 && Object.values(at).every((n) => Math.abs(n) <= 1), `the picture over the model from ${side}, in % of its height (${tall} px): ` + JSON.stringify(at))
    // The tall hand: on the character's left, so to the right from the front and to the left from behind, in both.
    if (off.left !== undefined) {
      const hands = [model, drawn].map((x) => x.ends.map((n) => +(n / tall).toFixed(3)))
      const [small, big] = side === 'front' ? [0, 1] : [1, 0]
      assert(hands.every((h) => h[big] > 2 * h[small]), `the tall hand from ${side} (model, picture): ` + JSON.stringify(hands))
    }
  }
  say('place, % of the height:', JSON.stringify(report.place))
  await run('camera.from.front')
  await run('avatar.overMix', 0.5)
  await settled('body-front')
  await page.screenshot({ path: path.join(outDir, 'studio-avatar-over.png') })

  // The slider by hand: its keys, and what it says.
  const slide = () => v(() => {
    const i = document.querySelector('[data-hook="avatar-beside"] input[type="range"]'), img = document.querySelector('[data-hook="avatar-beside"] img')
    return { mix: window.__studio.avatar.beside().mix, value: i.value, says: i.getAttribute('aria-valuetext'), opacity: +getComputedStyle(img).opacity }
  })
  await page.focus('[data-hook="avatar-beside"] input[type="range"]')
  report.slider = []
  for (const key of ['Home', 'PageUp', 'End']) {
    await page.keyboard.press(key)
    await page.waitForTimeout(60)
    report.slider.push(await slide())
  }
  assert.deepEqual(report.slider, [
    { mix: 0, value: '0', says: '0% model', opacity: 1 },
    { mix: 0.1, value: '10', says: '10% model', opacity: 0.9 },
    { mix: 1, value: '100', says: '100% model', opacity: 0 },
  ], 'the slider')
  assert.equal(await run('avatar.overMix', 2), false, 'a value past the end is taken')
  await run('avatar.overMix', 0.5)
  await page.evaluate(() => document.activeElement.blur())

  // ---- shot: a picture taken now has the model alone ----
  const { file } = await v(() => window.__studio.qa.shot())
  const png = fs.readFileSync(file).toString('base64')
  report.shot = await v(async (png) => {
    const from = document.querySelector('[data-hook="avatar-beside"]').getBoundingClientRect(), canvas = document.querySelector('canvas[data-ready]'), all = canvas.getBoundingClientRect()
    const inFrame = (source) => {
      const c = new OffscreenCanvas(60, 90), g = c.getContext('2d'), kx = source.width / all.width, ky = source.height / all.height
      g.drawImage(source, (from.x - all.x) * kx, (from.y - all.y) * ky, from.width * kx, from.height * ky, 0, 0, 60, 90)
      const { data } = g.getImageData(0, 0, 60, 90)
      let n = 0
      for (let y = 0; y < 90; y++) for (let x = 0; x < 60; x++) n += [0, 1, 2].reduce((s, k) => s + Math.abs(data[(y * 60 + x) * 4 + k] - data[y * 240 + k]), 0) > 36
      return n
    }
    const live = await new Promise((r) => requestAnimationFrame(() => createImageBitmap(canvas).then(r)))
    const taken = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob())
    return { live: inFrame(live), taken: inFrame(taken) }
  }, png)
  assert(report.shot.live > 300 && report.shot.taken < 30, 'the picture taken has the flat model in it (pixels of 5400): ' + JSON.stringify(report.shot))
  await settled('body-front')

  // ---- off: why the picture stands beside only ----
  const only = async (what, words) => {
    await page.waitForFunction((w) => {
      const why = document.querySelector('[data-hook="avatar-over-why"]')
      return !window.__studio.avatar.beside().over && document.querySelector('#studio [data-ui="avatar-frame"] [data-cmd="avatar.over"]').disabled && why.checkVisibility() && why.textContent.includes(w)
    }, words, { timeout: 5000 })
    const b = await beside(), c = await command('avatar.over'), u = await button()
    assert(b.on && b.shown && !b.over && !c.enabled && u.off && u.on === 'false' && u.title.includes(words), `${what}: ` + JSON.stringify({ b, c, u }))
    assert.equal(await v(() => document.querySelector('[data-hook="avatar-beside"] img').getAttribute('style')), null, what + ': the picture beside keeps its place over the model')
    assert(!(await v(() => document.querySelector('[data-hook="avatar-over-mix"]').checkVisibility())), what + ': the slider shows')
  }
  // Its place in the frame, in shares of it, before a joint is turned and just after the first pose is back.
  const place = () => v(() => ['left', 'top', 'width', 'height'].map((k) => parseFloat(document.querySelector('[data-hook="avatar-beside"] img').style[k])))
  const was = await place()
  assert.equal(await run('avatar.rigJoint', { joint: 'arm', value: 40 }), true)
  await only('a joint is turned', 'có khớp đang xoay')
  await run('avatar.rigReset')
  await settled('body-front')
  report.back = (await place()).map((n, i) => +(n - was[i]).toFixed(3))
  assert(report.back.every((n) => Math.abs(n) < 0.3), 'back in the first pose the picture lies elsewhere, in % of the frame: ' + report.back)
  // Out of a pose the figure is on its way for 0.4 s: no picture lies over it at a height that is not its own.
  assert.equal(await run('avatar.rigStance', 'up'), true)
  await only('a pose', 'có khớp đang xoay')
  await page.waitForTimeout(800)
  report.out = await v(async () => {
    const { commands, avatar } = window.__studio, img = document.querySelector('[data-hook="avatar-beside"] img'), seen = []
    await commands.run('avatar.rigReset')
    for (const t0 = performance.now(); performance.now() - t0 < 2200; ) {
      await new Promise((r) => requestAnimationFrame(r))
      if (avatar.beside().over && img.style.height && img.style.visibility !== 'hidden') seen.push([Math.round(performance.now() - t0), parseFloat(img.style.height)])
    }
    return { first: seen[0]?.[0], least: Math.min(...seen.map((x) => x[1])), most: Math.max(...seen.map((x) => x[1])) }
  })
  assert(report.out.first < 1000 && Math.abs(report.out.least - was[3]) < 0.5 && Math.abs(report.out.most - was[3]) < 0.5, `out of a pose the picture is not ${was[3]} % high: ` + JSON.stringify(report.out))
  await settled('body-front')
  await step('review')
  await run('avatar.motion', 'walk')
  await only('the walk plays', 'chuyển động đang chạy')
  await run('avatar.motion', 'pose')
  await settled('body-front')
  await step('expressions')
  await only('Biểu cảm', 'ảnh đầu chỉ đặt được bên cạnh')
  await step('finished')
  await run('avatar.motion', 'pose')
  await settled('body-front')
  // The same step again, with the picture put away: nothing more is held than before it was first laid over.
  await run('avatar.compare')
  await step('rig')
  await page.waitForTimeout(400)
  const after = await held()
  report.held = { before, after }
  assert.deepEqual([after.geometries, after.textures], [before.geometries, before.textures], 'something is left behind: ' + JSON.stringify(report.held))
  // The next time it stands beside, as the key says.
  await run('avatar.compare')
  await frames(page)
  assert.deepEqual(await beside().then(({ on, over }) => ({ on, over })), { on: true, over: false }, 'put away over the model, it comes back over it')

  // ---- read: the pictures could not be read ----
  await v(() => { const api = window.__studio.avatar.api; window.__early = api.getEarly; api.getEarly = () => Promise.reject(new Error('gone')) })
  await pick('candidates')
  await frames(page)
  await pick('finished')
  await step('rig')
  await page.waitForFunction(() => { const c = window.__studio.commands.list().find((c) => c.id === 'avatar.compare'); return !c.enabled && c.title.includes('chưa đọc được') || !c.enabled && document.querySelector('#studio [data-ui="avatar-frame"] [data-cmd="avatar.compare"]').title.includes('chưa đọc được') }, null, { timeout: 5000 })
  await v(() => (window.__studio.avatar.api.getEarly = window.__early))
  await page.waitForFunction(() => window.__studio.avatar.beside().shown, null, { timeout: 10000 })
  await run('avatar.over')
  await settled('body-front')

  // Beside again by the same button, and away with the other.
  await page.click('#studio [data-cmd="avatar.over"]')
  await frames(page)
  assert.deepEqual(await beside().then(({ on, shown, over }) => ({ on, shown, over })), { on: true, shown: true, over: false }, 'the button does not lay the picture beside again')
  await page.click('#studio [data-cmd="avatar.over"]')
  await settled('body-front')

  // ---- mesh: head and body, on a picture of a black shape of known ends ----
  await pick('candidates')
  await page.waitForFunction(() => Object.values(window.__studio.avatar.early.state().meshes).every((m) => m.state === 'ready'), null, { timeout: 15000 })
  await run('avatar.meshFront')
  await run('avatar.meshWire')
  // The word about the picture taken above lies over the frame until it goes.
  await page.waitForFunction(() => !document.querySelector('[data-ui="toasts"] [data-hook="toast"]')?.checkVisibility(), null, { timeout: 15000 })
  report.mesh = {}
  let side90
  for (const part of ['head', 'body']) {
    await run('avatar.meshPart', part)
    for (const [side, from] of [['front', 'front'], ['left', 'left'], ['back', 'behind'], ['right', 'right']]) {
      await run('camera.from.' + from)
      await settled(part + '-' + side)
      await run('avatar.overMix', 1)
      await page.waitForTimeout(120)
      const model = await pixels(vi, WIRED)
      await run('avatar.overMix', 0)
      await page.waitForTimeout(120)
      const drawn = await pixels(vi, DRAWN), tall = model.foot - model.top
      side90 = model // the last one, from the right
      const at = (report.mesh[part + '-' + side] = Object.fromEntries(Object.entries({ top: drawn.top - model.top, foot: drawn.foot - model.foot, middle: (drawn.left + drawn.right - model.left - model.right) / 2 }).map(([k, n]) => [k, +((100 * n) / tall).toFixed(2)])))
      assert(tall > 200 && Object.values(at).every((n) => Math.abs(n) <= 1), `the ${part} mesh from ${side}, in % of its height (${tall} px): ` + JSON.stringify(at))
    }
  }
  // Turned some way between two sides, as a slow turn leaves it: the picture is still seen from its own side exactly.
  await run('camera.from.front')
  await settled('body-front')
  await run('avatar.meshSpin')
  await page.waitForFunction(() => window.__studio.avatar.beside().side === 'right', null, { timeout: 30000, polling: 'raf' })
  await page.waitForTimeout(700)
  await run('avatar.meshSpin')
  await settled('body-right')
  await run('avatar.overMix', 1)
  await page.waitForTimeout(120)
  const turned = await pixels(vi, WIRED)
  report.mesh.turned = Object.fromEntries(Object.entries({ wide: turned.right - turned.left - side90.right + side90.left, high: turned.foot - turned.top - side90.foot + side90.top }).map(([k, n]) => [k, +((100 * n) / (turned.foot - turned.top)).toFixed(2)]))
  assert(Object.values(report.mesh.turned).every((n) => Math.abs(n) <= 1), 'the turned mesh is not seen from its side: ' + JSON.stringify(report.mesh.turned))
  await run('avatar.meshFront')
  say('mesh, % of the height:', JSON.stringify(report.mesh))
  await run('avatar.meshWire')
  await run('camera.from.front')
  await settled('body-front')
  await room('Kiểm mesh')
  assert.equal(await run('avatar.meshSpin'), true)
  report.turn = await v(() => new Promise((done) => {
    const fig = document.querySelector('[data-hook="avatar-beside"]'), seen = [window.__studio.avatar.beside().key], end = performance.now() + 60000
    let writes = 0
    const o = new MutationObserver((l) => (writes += l.length))
    o.observe(fig, { subtree: true, childList: true, attributes: true, characterData: true })
    const look = () => {
      const k = window.__studio.avatar.beside().key
      if (k !== seen.at(-1)) seen.push(k)
      if (seen.length < 5 && performance.now() < end) return requestAnimationFrame(look)
      setTimeout(() => (o.disconnect(), done({ seen, writes })), 300)
    }
    look()
  }))
  await run('avatar.meshSpin')
  assert.deepEqual(report.turn.seen, ['front', 'right', 'back', 'left', 'front'].map((s) => 'body-' + s), 'one slow turn over the model: ' + JSON.stringify(report.turn))
  assert(report.turn.writes <= 24, 'something is written between two sides: ' + JSON.stringify(report.turn))

  // ---- cost: nothing is left behind; room: a small window, and the words of the other language ----
  await run('avatar.compare')
  await frames(page)
  assert.deepEqual(await v(() => ({ hidden: document.querySelector('[data-hook="avatar-beside"]').hidden, imgs: document.querySelectorAll('[data-hook="avatar-beside"] img').length })), { hidden: true, imgs: 0 }, 'put away, a picture stays')
  await page.context().close()
  const en = await open('en', { width: 1024, height: 700 })
  await en.pick('finished')
  for (const place of ['rig', 'review', 'finished']) {
    await en.step(place)
    if (place !== 'rig') await en.run('avatar.motion', 'pose')
    await en.run('camera.from.front')
    if (!(await en.beside()).over) await en.page.waitForFunction(() => window.__studio.commands.list().find((c) => c.id === 'avatar.over').enabled), await en.run('avatar.over')
    await en.settled('body-front')
    report.room.push(await room('1024x700 ' + place, en.page))
  }
  await en.run('avatar.over')
  for (const width of [1024, 860]) {
    await en.page.setViewportSize({ width, height: 700 })
    await en.page.waitForTimeout(500)
    report.room.push(await room(`${width}x700, beside`, en.page))
  }
  await en.page.context().close()
  fs.writeFileSync(path.join(outDir, 'studio-avatar-over.json'), JSON.stringify(report, null, 2))
  assert.deepEqual(errors, [], 'page errors')
  say('passed ->', path.join(outDir, 'studio-avatar-over.json'))
} finally {
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
}
