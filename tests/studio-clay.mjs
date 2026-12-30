// HU5: Clay, the fifth way to look at a model (apps/studio/rig.ts, apps/studio/characters/clay.ts), what every mode must keep
// to, and the materials as the file has them (apps/studio/characters/model.ts, materials.ts). On a build, headless and muted,
// on harbour: the keeper, the boathook, and models made here (a VRM with a drawn edge, crates without a skeleton, layers one
// sees through).
//   node tests/studio-clay.mjs <buildDir> [first|gone|same|live|look|layers|levels|fade|air|cards|pictures|stage|workshop|narrow|place|film|away|apart|whole]
//   first    the first change to each mode on a page where no tab was opened: no program is linked in a frame that has the mode
//            or after it, and in no frame is the body missing
//   gone     a model taken away while its clay is compiled, a program that is never said to be linked and a compile that fails:
//            the next item is in clay all the same; the program is waited for once, not by each item
//   same     in every mode of a skinned model, a VRM, a weapon and a model without bones: the numbers of the model, its
//            materials and the lights stay, something is drawn, and after Original the picture is the same pixel for pixel
//   live     more and fewer instances of a mesh, and another geometry, while a mode is on: drawn as in Original
//   look     the clay on the light and the dark ground: apart from the ground, and shaded; the same on both; the light is the
//            camera's, so it is the same from the front and the back of a box
//   layers   what is cut out of a picture stays cut out, by another picture too, what lets most of the light through (a
//            blush) is not drawn, a drawn edge is not either, what is only light (additive) stays as it is, and the model's own
//            materials are untouched
//   levels   a character's lower levels that come while a mode is on are taken, and every mode is seen on each of them; the
//            clay all models share outlives a character that gives way to another version, and a model whose file is replaced
//   fade     clay goes and comes with a body that its own code fades or hides, and links nothing in a frame then; one that
//            its code makes only light has its own look back
//   air      fog, and one light more: the first change to each mode after it links nothing in a frame either
//   cards    a colour or a small picture on every card; the colours are the file's, and those on the stage, within 1 of 255;
//            an edge gets no card; the ids are the same after a reload and after another model of the same names, and one of
//            each; numbers that are not bytes make no picture
//   pictures the cards of many large textures are there at once and their pictures follow, asked of the browser a few a
//            frame, and no more once another tab or another item is on view
//   stage    the bar on the picture and the tab Rig on a weapon and a model without bones; clay stays with the next item and
//            the weights go back; nothing of the Studio's is left after Original; on an item the Studio cannot draw another way
//            the tab says so; keyboard and axe in both themes; in Animation the bar gets Skeleton once the skeleton is there
//   workshop what is left on reaches nothing of the Character workshop: not its model, no lines beside it, and no bar over its
//            boxes; clay is back with the item
//   narrow   every switch of the bar can be pressed at 1366, 1280, 1100 and 1024 px, in both languages, and the camera's bar too
//   place    a link, a note and a QA bundle bring the mode and the bone back; a whole state from before there was one is
//            Original; what a link names and the model has not is said; a bone alone keeps the mode; in Animation the bar
//            comes with the mode
//   film     the window says that the film shows the clay, and says nothing without it
//   away     HU12, a coat put away from its card in Materials: in every mode the picture is, pixel for pixel, the one with the
//            coat's own meshes hidden, edge and shadow with it, and no program is made; Show all and another item bring the
//            first picture back; the eye with the keyboard, Show only, the line on the picture, axe in both themes
//   apart    the same at a character's lower level, whose materials are the same ones or its own; what the game writes to a part
//            that is away counts when it comes back; the older version of a clip goes without it too
//   whole    a link and a state bring the parts that are away back, a whole state without them shows all, and what the item has
//            not is named; the film window and an agent's window count them; a project does not keep them
// Its pictures go to <buildDir>/studio-clay/, the numbers to <buildDir>/studio-clay.json.
import './lib/harbour.mjs'
import { temporary } from './lib/tmp.mjs'
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { buildDir, launch, still } from './lib/studio-page.mjs'
import { axe, loadAxe } from './lib/studio-ui-a11y.mjs'
import { clipGlb, glb } from './lib/clip-glb.mjs'
import { sampleVRM } from '../packages/avatar/sample-vrm.mjs'
import { sourceFile } from '../apps/api/registry.ts'

const PARTS = { first, gone, same, live, look, layers, levels, fade, air, cards, pictures, stage, workshop, narrow, place, film, away, apart, whole }
const outDir = buildDir('node tests/studio-clay.mjs <buildDir> [' + Object.keys(PARTS).join('|') + ']', true)
const parts = process.argv.slice(3).length ? process.argv.slice(3) : Object.keys(PARTS)
for (const p of parts) if (!PARTS[p]) { console.error('unknown part ' + p); process.exit(2) }
process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14305, strictPort: false }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const errors = []
const report = {}
const shots = path.join(outDir, 'studio-clay')
fs.mkdirSync(shots, { recursive: true })
const say = (...a) => console.log('[studio-clay]', ...a)
const same_ = assert.deepEqual

// ---- Models made here -----------------------------------------------------------------------------------------------
const parts2 = (file) => {
  const b = Buffer.from(file), length = b.readUInt32LE(12)
  return { json: JSON.parse(b.subarray(20, 20 + length).toString()), bin: b.subarray(28 + length) }
}
/** The sample VRM with a drawn edge on its clothes and a face one sees through (as a blush is). */
function edgedVrm() {
  const { json, bin } = parts2(sampleVRM())
  const toon = (name) => json.materials.find((m) => m.name === name)
  Object.assign(toon('Cloth').extensions.VRMC_materials_mtoon, { outlineWidthMode: 'worldCoordinates', outlineWidthFactor: 0.006, outlineColorFactor: [0.4, 0.05, 0.1] })
  Object.assign(toon('Face'), { alphaMode: 'BLEND', pbrMetallicRoughness: { ...toon('Face').pbrMetallicRoughness, baseColorFactor: [0.9, 0.3, 0.3, 0.3] } })
  return glb(json, bin)
}
/** The same with a body under the clothes, in the colour of the skin: they are a coat then. */
function coatedVrm() {
  const { json, bin } = parts2(edgedVrm()), body = json.meshes.find((m) => m.name === 'Body')
  const cloth = json.materials.findIndex((m) => m.name === 'Cloth'), coat = body.primitives.find((p) => p.material === cloth)
  const read = (i) => { const a = json.accessors[i], v = json.bufferViews[a.bufferView]; return new Float32Array(bin.buffer.slice(bin.byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0)), 0, a.count * 3) }
  const at = read(coat.attributes.POSITION), out = read(coat.attributes.NORMAL), under = Buffer.from(new Float32Array(at.map((x, i) => x - 0.02 * out[i])).buffer)
  const view = json.bufferViews.push({ buffer: 0, byteOffset: bin.length, byteLength: under.length }) - 1
  const { bufferView: _, byteOffset: __, ...of } = json.accessors[coat.attributes.POSITION]
  const POSITION = json.accessors.push({ ...of, bufferView: view }) - 1
  body.primitives.push({ ...coat, attributes: { ...coat.attributes, POSITION }, material: json.materials.findIndex((m) => m.name === 'Skin') })
  json.buffers[0].byteLength = bin.length + under.length
  return glb(json, Buffer.concat([bin, under]))
}
/** Four boards side by side, 0.3 m wide, 1.2 m up: left of each picture nothing, right of it the colour (`lash` a cut-out,
 *  `iris` a layer that is solid there, `blush` one that lets most through, `glow` like iris). A post stands behind the middle. */
async function layersGlb(page) {
  const picture = (left, right) => page.evaluate(([l, r]) => {
    const c = document.createElement('canvas'), g = c.getContext('2d')
    c.width = c.height = 64
    for (const [x, colour] of [[0, l], [32, r]]) (g.fillStyle = colour), g.fillRect(x, 0, 32, 64)
    return c.toDataURL('image/png').split(',')[1]
  }, [left, right]).then((s) => Buffer.from(s, 'base64'))
  const images = [await picture('rgba(200,40,40,0)', 'rgba(200,40,40,1)'), await picture('rgba(40,80,200,0)', 'rgba(40,80,200,1)'), await picture('rgba(230,90,110,.3)', 'rgba(230,90,110,.3)')]
  const chunks = [], views = [], accessors = []
  let length = 0
  const view = (bytes) => {
    views.push({ buffer: 0, byteOffset: length, byteLength: bytes.byteLength })
    const padded = Buffer.alloc(Math.ceil(bytes.byteLength / 4) * 4)
    Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).copy(padded)
    chunks.push(padded)
    length += padded.length
    return views.length - 1
  }
  const f32 = (a, type, extra) => accessors.push({ bufferView: view(new Float32Array(a)), componentType: 5126, count: a.length / { VEC3: 3, VEC2: 2 }[type], type, ...extra }) - 1
  const board = (x, w, h, y, z) => {
    const p = [x - w / 2, y, z, x + w / 2, y, z, x + w / 2, y + h, z, x - w / 2, y + h, z]
    return { POSITION: f32(p, 'VEC3', { min: [x - w / 2, y, z], max: [x + w / 2, y + h, z] }), NORMAL: f32([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 'VEC3'), TEXCOORD_0: f32([0, 1, 1, 1, 1, 0, 0, 0], 'VEC2') }
  }
  const index = accessors.push({ bufferView: view(new Uint16Array([0, 1, 2, 0, 2, 3])), componentType: 5123, count: 6, type: 'SCALAR' }) - 1
  const at = { lash: -0.6, iris: -0.2, blush: 0.2, glow: 0.6 }
  const materials = [
    { name: 'lash', alphaMode: 'MASK', alphaCutoff: 0.5, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0 } },
    { name: 'iris', alphaMode: 'BLEND', pbrMetallicRoughness: { baseColorTexture: { index: 1 }, metallicFactor: 0 } },
    { name: 'blush', alphaMode: 'BLEND', pbrMetallicRoughness: { baseColorTexture: { index: 2 }, metallicFactor: 0 } },
    { name: 'glow', alphaMode: 'BLEND', pbrMetallicRoughness: { baseColorTexture: { index: 1 }, metallicFactor: 0 } },
    { name: 'post', pbrMetallicRoughness: { baseColorFactor: [0.1, 0.5, 0.2, 1], metallicFactor: 0 } },
  ]
  const meshes = Object.entries(at).map(([name, x], i) => ({ name, primitives: [{ attributes: board(x, 0.3, 0.5, 1.2, 0), indices: index, material: i }] }))
  meshes.push({ name: 'post', primitives: [{ attributes: board(0, 1.6, 0.9, 0.1, -0.2), indices: index, material: 4 }] })
  const pictures = images.map((b) => ({ bufferView: view(b), mimeType: 'image/png' }))
  return glb({
    asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: meshes.map((_, i) => i) }], nodes: meshes.map((m, i) => ({ name: m.name, mesh: i })), meshes, materials,
    textures: pictures.map((_, source) => ({ source })), images: pictures, accessors, bufferViews: views, buffers: [{ byteLength: length }],
  }, Buffer.concat(chunks))
}

/** `n` boards, each with a texture of its own, `side` pixels wide. */
async function manyGlb(page, n, side) {
  const { json, bin } = parts2(clipGlb())
  const picture = Buffer.from(await page.evaluate((side) => {
    const c = Object.assign(document.createElement('canvas'), { width: side, height: side }), g = c.getContext('2d')
    g.fillStyle = 'rgb(200, 40, 40)'
    g.fillRect(0, 0, side, side)
    return c.toDataURL('image/jpeg').split(',')[1]
  }, side), 'base64')
  const uv = Buffer.from(new Float32Array(json.accessors[0].count * 2).fill(0.5).buffer), all = [...Array(n).keys()], at = json.accessors.length
  json.accessors.push({ bufferView: json.bufferViews.push({ buffer: 0, byteOffset: bin.length, byteLength: uv.length }) - 1, componentType: 5126, count: uv.length / 8, type: 'VEC2' })
  // The same bytes under a view for each: three reads one texture for one view.
  const views = all.map(() => json.bufferViews.push({ buffer: 0, byteOffset: bin.length + uv.length, byteLength: picture.length }) - 1)
  json.buffers[0].byteLength = bin.length + uv.length + picture.length
  delete json.animations
  return glb({
    ...json,
    images: views.map((bufferView) => ({ bufferView, mimeType: 'image/jpeg' })), textures: all.map((source) => ({ source })),
    materials: all.map((index) => ({ name: 'm' + index, pbrMetallicRoughness: { baseColorTexture: { index }, metallicFactor: 0 } })),
    meshes: all.map((material) => ({ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: at }, indices: 2, material }] })),
    nodes: all.map((mesh) => ({ name: 'n' + mesh, mesh, translation: [mesh * 0.7, 0, 0] })), scenes: [{ nodes: all }],
  }, Buffer.concat([bin, uv, picture]))
}
/** A character finished in the workshop, as its routes answer: two versions, the first with a lower level from 2 m on once
 *  `made.levels` says so (the same figure: which one is drawn is read from the stage). */
const FINISHED = 'avatar:c_made0001'
const finished = (made) => async (page) => {
  const row = () => ({ id: FINISHED.slice(7), name: 'Mẫu', status: 'active', current: made.current, versions: [2, 1].map((version) => ({ version, hash: String(version).repeat(64), bytes: 1, created: 1, url: `/made/${version}.vrm`, ...(version === 1 && made.levels && { levels: [{ url: '/made/level.vrm', distance: 2 }] }) })) })
  await page.route('**/avatars/versions', (r) => r.fulfill({ json: [row()] }))
  await page.route('**/versions/*/pick', (r) => ((made.current = +r.request().url().split('/').at(-2)), r.fulfill({ json: row() })))
  await page.route('**/made/*.vrm', (r) => r.fulfill({ body: Buffer.from(sampleVRM()), contentType: 'model/gltf-binary' }))
}

/** Five posts of one mesh side by side, as instances. */
function crowdGlb() {
  const { json, bin } = parts2(clipGlb()), at = Buffer.from(new Float32Array([-1.6, 0, 0, -0.8, 0, 0, 0, 0, 0, 0.8, 0, 0, 1.6, 0, 0]).buffer)
  json.bufferViews.push({ buffer: 0, byteOffset: bin.length, byteLength: at.length })
  json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType: 5126, count: 5, type: 'VEC3' })
  json.nodes[1].extensions = { EXT_mesh_gpu_instancing: { attributes: { TRANSLATION: json.accessors.length - 1 } } }
  json.buffers[0].byteLength = bin.length + at.length
  delete json.animations
  return glb({ ...json, extensionsUsed: ['EXT_mesh_gpu_instancing'] }, Buffer.concat([bin, at]))
}

// ---- The page --------------------------------------------------------------------------------------------------------
/** A page of its own that keeps the scene, the renderer and the camera of the stage for the test, and reads each picture as
 *  it is drawn. */
async function open(query, { slow = false, before, ...o } = {}) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, ...o })
  await before?.(page)
  page.on('pageerror', (e) => errors.push(query + ' ' + e.message))
  await page.addInitScript(() => {
    const stage = (window.stage = { eye: null, r: null, scene: null, each: null, next: [], waiting: null })
    window.__THREE_DEVTOOLS__ = new EventTarget()
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: d }) => {
      if (!d.info || !d.domElement) return
      const draw = d.render
      d.render = function (scene, camera) {
        // Before a frame draws anything: what a mode is about to draw with and is not linked yet. It would hold the frame up.
        if (d === stage.r && stage.waiting === null) {
          stage.waiting = 0
          stage.scene.traverseVisible((o) => {
            if (o.userData.studio && o.isMesh) for (const m of [o.material].flat()) if (m.visible && ![...(d.properties.get(m).programs?.values() ?? [{ isReady: () => false }])].every((p) => p.isReady())) stage.waiting++
          })
        }
        const out = draw.apply(this, arguments)
        if (camera.isPerspectiveCamera && scene.children.length > 4) Object.assign(stage, { eye: camera, r: d, scene })
        // The last pass of the frame draws on the page's canvas.
        if (d === stage.r && d.getRenderTarget() === null) {
          stage.each?.()
          stage.waiting = null
          for (const fn of stage.next.splice(0)) fn()
        }
        return out
      }
    })
    const cut = document.createElement('canvas'), g = cut.getContext('2d', { willReadFrequently: true })
    /** The picture now, in this size. */
    stage.read = (w, h) => {
      if (cut.width !== w || cut.height !== h) [cut.width, cut.height] = [w, h]
      g.clearRect(0, 0, w, h)
      g.drawImage(stage.r.domElement, 0, 0, w, h)
      return g.getImageData(0, 0, w, h).data
    }
    stage.frame = () => new Promise((done) => stage.next.push(done))
    stage.frames = async (n) => { for (let i = 0; i < n; i++) await stage.frame() }
    /** The next picture as it is drawn, whole or in this size. */
    stage.picture = async (w, h) => { await stage.frame(); return stage.read(w ?? stage.r.domElement.width, h ?? stage.r.domElement.height) }
    // Check stability before picking a reference and again on returning to Original. Even with
    // unchanged matrices a single channel can vary by one level on an otherwise identical draw.
    stage.still = async () => {
      const camera = () => [...stage.eye.matrixWorldInverse.elements, ...stage.eye.projectionMatrix.elements]
      for (const end = performance.now() + 15000; performance.now() < end; ) {
        const was = await stage.picture(), view = camera()
        await stage.frames(20)
        const now = await stage.picture()
        if (camera().every((x, i) => x === view[i]) && now.length === was.length && now.every((v, i) => v === was[i])) return now
      }
      throw Error('The camera and picture did not come to rest.')
    }
    /** Every mesh of the item on stage that is not the Studio's own, by the root the Studio reads. */
    stage.root = () => stage.scene.getObjectByName(window.__studio.characters.model().roots[0])
    stage.meshes = () => {
      const all = []
      const walk = (o) => { if (o.userData.studio || o.geometry?.type === 'CircleGeometry') return; if (o.isMesh) all.push(o); o.children.forEach(walk) }
      walk(stage.root())
      return all
    }
    /** The picture without the item. */
    stage.empty = async (w, h) => {
      const away = stage.root().children.filter((o) => o.visible && o.geometry?.type !== 'CircleGeometry')
      for (const o of away) o.visible = false
      await stage.frames(2)
      const d = await stage.picture(w, h)
      for (const o of away) o.visible = true
      await stage.frames(2)
      return d
    }
    /** How many points of the picture the item takes. */
    stage.points = async (w = 640, h = 360) => {
      const empty = (await stage.empty(w, h)).slice(), d = await stage.picture(w, h)
      let n = 0
      for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - empty[i]) + Math.abs(d[i + 1] - empty[i + 1]) + Math.abs(d[i + 2] - empty[i + 2]) > 24) n++
      return n
    }
    /** Each frame until this returns: what the rig has added, the programs there are, and those not linked yet. */
    stage.watch = () => {
      const seen = [], before = stage.r.info.programs.length
      stage.each = () => seen.push([window.__studio.rig.added(), stage.r.info.programs.length, stage.waiting])
      return () => {
        stage.each = null
        const on = seen.findIndex(([n]) => n), held = on > 0 ? seen[on - 1][1] : before
        return { on: on >= 0, linked: seen.at(-1)[1] - held, waiting: Math.max(0, ...seen.slice(Math.max(0, on)).map((x) => x[2])) }
      }
    }
    /** The clay and its lit ball, and how often either is given back from now on. */
    stage.shared = () => {
      const all = new Set()
      stage.gone = 0
      stage.root().traverse((o) => { if (o.userData.studio && o.isMesh) for (const m of [o.material].flat()) if (m.name === 'studio_clay' && m.matcap) all.add(m).add(m.matcap) })
      for (const x of all) x.addEventListener('dispose', () => stage.gone++)
      return all.size
    }
    /** Where a point of the world lies in the picture, 0 to 1 from its top left corner. */
    stage.at = (x, y, z) => {
      const by = (e, [a, b, c, d]) => [0, 1, 2, 3].map((i) => e[i] * a + e[i + 4] * b + e[i + 8] * c + e[i + 12] * d)
      const p = by(stage.eye.projectionMatrix.elements, by(stage.eye.matrixWorldInverse.elements, [x, y, z, 1]))
      return [(p[0] / p[3] + 1) / 2, (1 - p[1] / p[3]) / 2]
    }
  })
  // A computer that takes its time to link: each program half a second.
  if (slow)
    await page.addInitScript(() => {
      const gl = WebGL2RenderingContext.prototype, link = gl.linkProgram, ask = gl.getProgramParameter, since = new WeakMap(), READY = 0x91b1
      gl.linkProgram = function (p) { since.set(p, performance.now()); return link.call(this, p) }
      gl.getProgramParameter = function (p, what) { return what === READY && performance.now() - since.get(p) < 500 ? false : ask.call(this, p, what) }
    })
  await page.goto(demoURL(base + 'studio' + query))
  await page.waitForSelector('canvas[data-ready]', { timeout: 120000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await page.evaluate(() => window.__studio.ready)
  await page.waitForFunction(() => window.stage.scene, null, { timeout: 30000 })
  const v = (fn, arg) => page.evaluate(fn, arg)
  /** A mode as a person sets it; on once nothing is left to compile. */
  const mode = async (m) => {
    await v((m) => window.__studio.commands.run('rig.mode', m), m)
    await v(() => window.__studio.rig.ready().then(() => window.stage.frames(3)))
    return v(() => window.__studio.rig.mode())
  }
  const item = async (id) => {
    await v((i) => window.__studio.choose(i), id)
    await page.waitForFunction(() => window.__studio.characters.model().meshes > 0, null, { timeout: 60000 })
    await page.waitForTimeout(700)
  }
  const local = async (name, bytes) => {
    await v(() => window.__studio.ui.show('ws:character'))
    const n = await v(() => window.__studio.characters.local().length)
    await page.setInputFiles('#studio input[type=file][data-local]', { name, mimeType: 'model/gltf-binary', buffer: Buffer.from(bytes) })
    await page.waitForFunction((n) => window.__studio.characters.local().length > n && window.__studio.state().item.startsWith('local:') && window.__studio.characters.model().meshes > 0, n, { timeout: 30000 })
    await page.waitForTimeout(900)
  }
  /** The switches on the picture, null while the bar is away. */
  const bar = () => v(() => { const b = document.querySelector('#studio [data-ui="rig"]'); return b.checkVisibility() ? [...b.querySelectorAll('button')].filter((x) => x.checkVisibility()).map((x) => `${x.dataset.cmd} ${x.getAttribute('aria-pressed')}`) : null })
  const toasts = () => v(() => [...document.querySelectorAll('[data-hook="toast"] > span')].map((e) => e.textContent))
  return { page, v, mode, item, local, bar, toasts, close: () => page.close() }
}
const SKINNED = ['wire', 'clay', 'weight', 'segment'], PLAIN = ['wire', 'clay']

// ---- first -----------------------------------------------------------------------------------------------------------
async function first() {
  const r = (report.first = {})
  const layered = await browser.newPage(), boards = await layersGlb(layered)
  await layered.close()
  // `soon`: in the moment the item is there. The Studio reads the rig of what stands on stage and compiles for it by itself,
  // which here is not done yet. The page came with the weapon, so nothing for a skin is there either.
  const cases = [...['wire', 'clay', 'weight'].map((m) => ['soon', m]), ...SKINNED.map((m) => ['keeper', m]), ...PLAIN.map((m) => ['w:boathook', m]), ['boards.glb', 'clay'], ['vrm', 'clay']]
  for (const [id, m] of cases) {
    const p = await open('?ws=animation&item=' + (id === 'soon' ? 'w:boathook' : id.includes('.') || id === 'vrm' ? 'keeper' : id), { slow: true })
    if (id === 'boards.glb') await p.local(id, boards)
    else if (id === 'vrm') await p.local('edged.vrm', edgedVrm())
    await p.page.waitForTimeout(1500)
    const rows = await p.v(async ([m, soon]) => {
      const s = window.__studio, W = 320, H = 180, rows = [], pictures = []
      if (soon) {
        await s.commands.run('rig.mode', 'base')
        void s.choose('keeper')
        while (!s.characters.model().bones) await window.stage.frame()
        await window.stage.frame()
      }
      let last = performance.now()
      const before = window.stage.r.info.programs.length
      window.stage.each = () => {
        const now = performance.now()
        rows.push({ ms: Math.round(now - last), on: s.rig.added(), programs: window.stage.r.info.programs.length, waiting: window.stage.waiting })
        pictures.push(window.stage.read(W, H))
        last = now
      }
      void s.commands.run('rig.mode', m)
      const end = performance.now() + 4000
      while (performance.now() < end && rows.filter((x) => x.on).length < 60) await window.stage.frame()
      window.stage.each = null
      const mode = s.rig.mode()
      // Where the body is: what differs from the stage without it.
      await s.commands.run('rig.mode', 'base')
      const empty = await window.stage.empty(W, H), was = await window.stage.picture(W, H)
      const far = (a, b, i) => Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])
      const body = []
      for (let i = 0; i < was.length; i += 4) if (far(was, empty, i) > 40) body.push(i)
      pictures.forEach((d, k) => (rows[k].seen = body.filter((i) => far(d, empty, i) > 40).length / body.length))
      return { before, body: body.length, rows, mode }
    }, [m, id === 'soon'])
    const on = rows.rows.findIndex((x) => x.on > 0), held = on > 0 ? rows.rows[on - 1].programs : rows.before
    const seen = Math.min(...rows.rows.map((x) => x.seen))
    r[id + ' ' + m] = { programs: [rows.before, held, rows.rows.at(-1)?.programs], waiting: rows.rows[on]?.waiting, frame: on, longest: Math.max(...rows.rows.map((x) => x.ms)), least: +seen.toFixed(3) }
    say('first', id, m, JSON.stringify(r[id + ' ' + m]))
    assert(on >= 0, `${id}: the mode ${m} draws nothing (it is ${rows.mode})`)
    same_(rows.rows.slice(on).filter((x) => x.programs !== held).length, 0, `${id} ${m}: ${rows.rows.at(-1).programs - held} programs linked in a frame of the mode`)
    same_(rows.rows.slice(on).filter((x) => x.waiting).length, 0, `${id} ${m}: ${rows.rows[on].waiting} programs were not linked when the mode was drawn`)
    assert(rows.rows.every((x) => x.seen > 0.08), `${id} ${m}: the body is missing in ${rows.rows.filter((x) => x.seen <= 0.08).length} frames`)
    await p.close()
  }
}

// ---- gone -----------------------------------------------------------------------------------------------------------
async function gone() {
  const r = (report.gone = {})
  const p = await open('?ws=character&item=keeper', { slow: true })
  const boards = await layersGlb(p.page)
  /** How long until the item on stage is drawn in the mode that is on, in ms; null when it never is. */
  const drawn = (ms) => p.v(async (ms) => {
    const from = performance.now()
    while (performance.now() - from < ms) {
      if (window.__studio.rig.added()) return Math.round(performance.now() - from)
      await window.stage.frame()
    }
    return null
  }, ms)
  await p.page.setInputFiles('#studio input[type=file][data-local]', { name: 'boards.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from(boards) })
  // In the moment the clay of what is cut out is being linked, before any mode was used.
  const busy = await p.v(async () => {
    const s = window.__studio, linking = () => window.stage.r.info.programs.some((x) => x.cacheKey.includes('studio_clay') && !x.isReady())
    for (const end = performance.now() + 20000; performance.now() < end; ) {
      if (s.state().item.startsWith('local:') && linking()) return void s.commands.run('char.drop', s.state().item) ?? true
      await window.stage.frame()
    }
    return false
  })
  assert(busy, 'the clay of the boards was not seen being linked, so nothing is shown here')
  await p.v(() => window.__studio.choose('w:boathook'))
  await p.page.waitForTimeout(1200)
  await p.page.click('#studio [data-ui="rig"] [data-cmd="rig.clay"]')
  r.removed = await drawn(8000)
  say('gone removed', r.removed)
  assert(r.removed !== null, 'after a model was taken away while its clay was linked, no other item is in clay: ' + JSON.stringify([await p.bar(), errors.slice(-1)]))
  // A program the computer never says a word about: the mode comes, if later.
  await p.v(() => window.stage.r.info.programs.push({ name: 'never', cacheKey: 'never', isReady: () => false }))
  await p.local('crates.glb', clipGlb({ boxes: 2 }))
  r.silent = await drawn(15000)
  // Once: the next item does not wait for the same one again.
  await p.local('crates.glb', clipGlb({ boxes: 4 }))
  r.again = await drawn(15000)
  await p.v(() => { const list = window.stage.r.info.programs; list.splice(list.findIndex((x) => x.name === 'never'), 1) })
  say('gone silent', r.silent, r.again)
  assert(r.silent !== null, 'a program that is never linked keeps the clay away for good')
  assert(r.again !== null && r.again < 3000, `the next item waits ${r.again} ms for the same program again`)
  // A compile that fails is said in the console, and is no reason to keep the mode from the next item.
  const told = p.page.waitForEvent('console', { predicate: (m) => m.type() === 'warning' && m.text().includes('no such program'), timeout: 20000 }).catch(() => null)
  await p.v(() => {
    const { r } = window.stage, own = r.compile
    r.compile = function (o, ...rest) {
      if (!o.children.some((c) => c.name.endsWith('(warm)'))) return own.call(this, o, ...rest)
      r.compile = own
      throw new Error('no such program')
    }
  })
  await p.local('boards.glb', boards)
  assert(await told, 'the compile did not fail, or nothing says so')
  await p.local('crates.glb', clipGlb({ boxes: 3 }))
  r.failed = await drawn(8000)
  say('gone failed', r.failed)
  assert(r.failed !== null, 'a compile that fails keeps the clay from every other item')
  await p.close()
}

// ---- same -----------------------------------------------------------------------------------------------------------
async function same() {
  const r = (report.same = {})
  const p = await open('?ws=character&item=keeper')
  const cases = [
    ['keeper', () => p.item('keeper'), SKINNED],
    ['w:boathook', () => p.item('w:boathook'), PLAIN],
    ['edged.vrm', () => p.local('edged.vrm', edgedVrm()), SKINNED],
    ['crates.glb', () => p.local('crates.glb', clipGlb({ boxes: 2 })), PLAIN],
  ]
  for (const [id, go, modes] of cases) {
    await go()
    await p.v(() => window.__studio.rig.ready())
    // What moves by itself on the stage would make two pictures of the same thing differ: the clip is held, and the camera
    // and what sways get their time to come to rest.
    // A fresh Character view can have no current clip. Its hair still moves until we hold a pose.
    const held = await p.v(() => {
      const { tl } = window.__studio
      if (tl.pick('idle') || tl.current) tl.seek(0)
      return [tl.clip, tl.stopped, tl.at().t]
    })
    if (id === 'keeper') same_(held, ['idle', true, 0], 'hold the keeper at the start of idle')
    const now = () => p.v(async () => {
      const m = window.__studio.characters.model()
      return { model: JSON.stringify(m), lights: JSON.stringify(window.__studio.arena().lights), programs: window.stage.r.info.programs.length, geometries: window.__studio.perf.memory().parts.sceneGeometries }
    })
    await p.v(async () => { window.kept = await window.stage.still() })
    const differs = (original = false) => p.v(async (original) => {
      const d = original ? await window.stage.still() : await window.stage.picture()
      if (d.length !== window.kept.length) throw Error('The picture size changed.')
      let n = 0
      for (let i = 0; i < d.length; i += 4) if (d[i] !== window.kept[i] || d[i + 1] !== window.kept[i + 1] || d[i + 2] !== window.kept[i + 2]) n++
      return n
    }, original)
    const before = await now(), rows = (r[id] = {})
    for (const m of modes) {
      same_(await p.mode(m), m, `${id}: ${m}`)
      const drawn = await differs(), at = await now()
      rows[m] = { added: await p.v(() => window.__studio.rig.added()), changed: drawn, programs: at.programs - before.programs }
      assert(rows[m].added > 0 && drawn > 200, `${id}: ${m} draws nothing`)
      same_(at, before, `${id}: ${m} changed the numbers, the lights or the programs`)
      await p.mode('base')
      rows[m].after = await differs(true)
      same_([await p.v(() => window.__studio.rig.added()), rows[m].after], [0, 0], `${id}: not the same picture after ${m} and Original`)
    }
    // From one straight to the next.
    for (const m of [...modes, ...modes].slice(1)) await p.mode(m)
    await p.mode('base')
    same_([await differs(true), await now()], [0, before], `${id}: after all of them in a row`)
    say('same', id, JSON.stringify(rows))
  }
  await p.close()
}

// ---- live -----------------------------------------------------------------------------------------------------------
async function live() {
  const r = (report.live = {})
  const p = await open('?ws=character&item=keeper')
  await p.local('crowd.glb', crowdGlb())
  // As a game has it: left out of the picture when what it reaches is out of it.
  const kind = await p.v(() => { const [m] = window.stage.meshes(); m.frustumCulled = true; window.body = m; window.shapes = [m.geometry, m.geometry.clone().scale(1, 0.5, 1)]; return [m.isInstancedMesh, m.count] })
  same_(kind, [true, 5], 'the model of the test')
  /** So many of them, in this shape; the points of the picture they take two frames later. */
  const show = (count, shape) => p.v(async ([count, shape]) => {
    const { body, shapes, stage } = window, W = 640, H = 360, empty = (await stage.empty(W, H)).slice()
    Object.assign(body, { count, geometry: shapes[shape] })
    body.computeBoundingSphere()
    await stage.frames(2)
    const d = await stage.picture(W, H)
    let n = 0
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - empty[i]) + Math.abs(d[i + 1] - empty[i + 1]) + Math.abs(d[i + 2] - empty[i + 2]) > 24) n++
    return n
  }, [count, shape])
  const steps = [[5, 0], [0, 0], [2, 0], [5, 1], [0, 1]]
  for (const m of ['base', 'clay', 'wire']) {
    // The mode comes while there is none of them.
    await show(0, 0)
    same_(await p.mode(m), m)
    r[m] = []
    for (const s of steps) r[m].push(await show(...s))
    await p.mode('base')
  }
  say('live', JSON.stringify(r))
  assert(r.base[0] > 2000 && !r.base[1] && r.base[2] < r.base[0] * 0.6 && r.base[3] < r.base[0] * 0.8 && !r.base[4], 'the crowd in its own look: ' + r.base)
  // The shadow on the floor is a little lighter or darker beside it: a few points more or less.
  r.clay.forEach((n, i) => assert(Math.abs(n - r.base[i]) <= r.base[0] * 0.06, `in clay ${steps[i]} takes ${n} points, in Original ${r.base[i]}`))
  same_(r.wire.map((n) => n > 0), r.base.map((n) => n > 0), 'the wireframe of what is there')
  assert(r.wire[2] < r.wire[0] * 0.7 && r.wire[3] < r.wire[0], 'the wireframe keeps what it began with: ' + r.wire)
  await p.close()
}

// ---- look -----------------------------------------------------------------------------------------------------------
async function look() {
  const r = (report.look = {})
  const p = await open('?ws=character&item=keeper')
  /** The clay of the model on stage: its light and dark, and how far it is from the ground round it. */
  const measure = () => p.v(async () => {
    const W = 640, H = 360, empty = (await window.stage.empty(W, H)).slice(), d = await window.stage.picture(W, H)
    const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), light = (a, i) => 0.2126 * lin(a[i]) + 0.7152 * lin(a[i + 1]) + 0.0722 * lin(a[i + 2])
    const inside = new Uint8Array(W * H), own = [], edge = []
    for (let i = 0; i < W * H; i++) inside[i] = Math.abs(d[i * 4] - empty[i * 4]) + Math.abs(d[i * 4 + 1] - empty[i * 4 + 1]) + Math.abs(d[i * 4 + 2] - empty[i * 4 + 2]) > 24 && i < W * H * 0.8 ? 1 : 0
    let colour = [0, 0, 0]
    for (let i = W + 1; i < W * H - W - 1; i++) {
      if (!inside[i]) continue
      own.push(light(d, i * 4))
      for (let k = 0; k < 3; k++) colour[k] += d[i * 4 + k]
      if (!inside[i - 1] || !inside[i + 1] || !inside[i - W] || !inside[i + W]) { const a = light(d, i * 4), b = light(empty, i * 4); edge.push((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) }
    }
    const q = (list, at) => list.sort((a, b) => a - b)[Math.floor(list.length * at)]
    return { pixels: own.length, colour: colour.map((v) => Math.round(v / own.length)), dark: +q(own, 0.1).toFixed(3), bright: +q(own, 0.9).toFixed(3), apart: +q(edge, 0.5).toFixed(2), least: +q(edge, 0.2).toFixed(2) }
  })
  await p.local('edged.vrm', edgedVrm())
  for (const ground of ['studio', 'neutral-grid:dark']) {
    same_((await p.v((a) => window.__studio.restore({ arena: a }), ground)).skipped, [])
    same_(await p.mode('clay'), 'clay')
    await p.page.waitForTimeout(500)
    r[ground] = await measure()
    fs.writeFileSync(path.join(shots, `clay-${ground.replace(/\W/g, '-')}.png`), await p.page.locator('canvas[data-ready]').screenshot())
    say('look', ground, JSON.stringify(r[ground]))
    assert(r[ground].apart >= 1.5, `${ground}: the clay stands ${r[ground].apart} to 1 from the ground`)
    assert(r[ground].bright / r[ground].dark >= 1.6, `${ground}: the clay is flat: ${r[ground].dark} to ${r[ground].bright}`)
  }
  const [a, b] = [r.studio.colour, r['neutral-grid:dark'].colour]
  assert(a.every((v, i) => Math.abs(v - b[i]) <= 6), `another clay on the dark ground: ${a} and ${b}`)
  // A box from the front and from the back: the light goes with the camera.
  await p.local('crates.glb', clipGlb())
  same_(await p.mode('clay'), 'clay')
  await p.v(() => { const { tl } = window.__studio; if (tl.current) tl.seek(0) })
  const sides = []
  for (const turn of [0, Math.PI]) {
    await p.v((turn) => { const s = window.__studio, c = s.snapshot().cam; return s.restore({ cam: [turn, c[1], c[2]] }) }, turn)
    await p.page.waitForTimeout(700)
    sides.push(await p.v(async () => {
      const box = window.stage.meshes()[0], at = box.getWorldPosition(new box.position.constructor()), [x, y] = window.stage.at(at.x, at.y + 0.8, at.z), W = 640, H = 360, d = await window.stage.picture(W, H), i = (Math.round(y * H) * W + Math.round(x * W)) * 4
      return [d[i], d[i + 1], d[i + 2]]
    }))
  }
  r.sides = sides
  say('look sides', JSON.stringify(sides))
  assert(sides[0].every((v, i) => Math.abs(v - sides[1][i]) <= 2), 'the clay is lit from the stage, not from the camera: ' + JSON.stringify(sides))
  await p.close()
}

// ---- layers ---------------------------------------------------------------------------------------------------------
async function layers() {
  const r = (report.layers = {})
  const p = await open('?ws=character&item=keeper')
  await p.local('boards.glb', await layersGlb(p.page))
  // Only light: no file says it, so it is set here, before the Studio looks.
  await p.v(() => { const m = window.stage.meshes().find((m) => m.name === 'glow').material; m.blending = 2; m.needsUpdate = true })
  await p.v(() => window.stage.frames(4))
  const kept = () => p.v(() => window.stage.meshes().map((m) => [m.name, m.material.uuid, m.material.version, m.visible, m.layers.mask, JSON.stringify(m.material.toJSON())]))
  const materials = await kept()
  /** The colours of the left and the right half of each board, against the ground without them. */
  const halves = () => p.v(async () => {
    const W = 960, H = 540, empty = (await window.stage.empty(W, H)).slice(), d = await window.stage.picture(W, H), out = {}
    for (const m of window.stage.meshes()) {
      const g = m.geometry
      g.computeBoundingBox()
      const { min, max } = g.boundingBox
      out[m.name] = [0.25, 0.75].map((f) => {
        const w = m.localToWorld(min.clone().set(min.x + (max.x - min.x) * f, m.name === 'post' ? 0.5 : (min.y + max.y) / 2, max.z)), [x, y] = window.stage.at(w.x, w.y, w.z), i = (Math.round(y * H) * W + Math.round(x * W)) * 4
        const far = Math.abs(d[i] - empty[i]) + Math.abs(d[i + 1] - empty[i + 1]) + Math.abs(d[i + 2] - empty[i + 2])
        return { rgb: [d[i], d[i + 1], d[i + 2]], drawn: far > 20 }
      })
    }
    return out
  })
  const own = await halves()
  same_(await p.mode('clay'), 'clay')
  const clay = await halves()
  fs.writeFileSync(path.join(shots, 'layers.png'), await p.page.locator('canvas[data-ready]').screenshot())
  Object.assign(r, { own, clay })
  say('layers', JSON.stringify(clay))
  const drawn = (o) => Object.fromEntries(Object.entries(o).map(([k, h]) => [k, h.map((x) => x.drawn)]))
  same_(drawn(own), { lash: [false, true], iris: [false, true], blush: [true, true], glow: [false, true], post: [true, true] }, 'the boards in their own materials')
  same_(drawn(clay), { lash: [false, true], iris: [false, true], blush: [false, false], glow: [false, true], post: [true, true] }, 'the boards in clay')
  const near = (a, b, by) => a.every((v, i) => Math.abs(v - b[i]) <= by)
  // The post stands lower and is lit from there: the same colour, not as light.
  const tint = ([a, b, c]) => [a / b, a / c]
  assert(near(clay.lash[1].rgb, clay.iris[1].rgb, 3) && near(tint(clay.lash[1].rgb), tint(clay.post[0].rgb), 0.12), 'the boards are not all of one clay: ' + JSON.stringify(clay))
  assert(near(clay.glow[1].rgb, own.glow[1].rgb, 2), 'what is only light changed')
  // Another picture in a cut-out material, as a face changes its lashes: the holes are those of the new one. So are its sides.
  const swapped = await p.v(() => {
    const m = window.stage.meshes().find((m) => m.name === 'lash'), { material } = m, own = window.own = [material.map, material.side], c = document.createElement('canvas'), g = c.getContext('2d')
    c.width = c.height = 64
    g.fillRect(0, 0, 32, 64)
    const map = new own[0].constructor(c)
    Object.assign(map, { flipY: own[0].flipY, colorSpace: own[0].colorSpace, needsUpdate: true })
    Object.assign(material, { map, side: 2, needsUpdate: true })
    return new Promise((done) => setTimeout(() => done(window.__studio.rig.ready().then(() => window.__studio.rig.paint(m).side)), 400))
  })
  const other = await halves()
  say('layers swapped', JSON.stringify([swapped, other.lash]))
  same_([swapped, other.lash.map((x) => x.drawn)], [2, [true, false]], 'the clay of a cut-out material with another picture')
  await p.v(() => { const { material } = window.stage.meshes().find((m) => m.name === 'lash'); material.map.dispose(); [material.map, material.side] = window.own; material.needsUpdate = true })
  // As the page set it, and not the Studio.
  materials.find(([name]) => name === 'lash')[2] += 2
  await p.page.waitForTimeout(400)
  same_(drawn(await halves()), drawn(clay), 'its own picture again')
  await p.mode('base')
  same_(await kept(), materials, "the model's own materials were touched")
  // An edge is drawn round the clothes in the VRM's own look, in its own colour; the clay has none.
  await p.local('edged.vrm', edgedVrm())
  const reds = () => p.v(async () => { const d = await window.stage.picture(960, 540); let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > d[i + 1] * 1.9 && d[i] > d[i + 2] * 1.5) n++; return n })
  const edges = [await reds()]
  await p.v(() => window.__studio.commands.run('camera.shot', 'portrait'))
  await p.page.waitForTimeout(900)
  fs.writeFileSync(path.join(shots, 'face-original.png'), await p.page.locator('canvas[data-ready]').screenshot())
  same_(await p.mode('clay'), 'clay')
  fs.writeFileSync(path.join(shots, 'face-clay.png'), await p.page.locator('canvas[data-ready]').screenshot())
  await p.v(() => window.__studio.commands.run('camera.shot', 'full'))
  await p.page.waitForTimeout(900)
  edges.push(await reds())
  r.edges = edges
  say('layers edge', JSON.stringify(edges))
  assert(edges[0] > 60 && edges[1] === 0, 'pixels of the drawn edge, in Original and in clay: ' + edges)
  await p.close()
}

// ---- levels ---------------------------------------------------------------------------------------------------------
async function levels() {
  const r = (report.levels = {}), made = { current: 1, levels: false }, N = parts2(sampleVRM()).json.meshes.flatMap((m) => m.primitives).length
  const p = await open('?ws=character&item=' + FINISHED, { before: finished(made) })
  await p.page.waitForFunction(() => window.__studio.characters.model().bones > 0, null, { timeout: 30000 })
  // They are made while the character stands there in clay, and the list is read again.
  same_(await p.mode('clay'), 'clay')
  made.levels = true
  await p.v(() => window.__studio.characters.project.refresh())
  await p.page.waitForFunction(() => window.__studio.characters.model().lods.length, null, { timeout: 5000 }).catch(() => {})
  same_(await p.v(() => window.__studio.characters.model().lods.map((l) => l.levels.map((x) => x.meshes))), [[N, N]], 'the lower levels that came while clay was on')
  /** The level drawn, its bodies, and how many of them have something of the Studio's in their place or over them. */
  const drawn = () => p.v(async () => {
    await window.stage.frames(12)
    let lod
    window.stage.root().traverse((o) => { if (o.isLOD) lod = o })
    const level = lod.getCurrentLevel(), bodies = lod.levels[level].object.children
    return [level, bodies.length, bodies.filter((b) => b.children.some((c) => c.userData.studio && c.isMesh && c.visible && c.layers.mask & 1)).length]
  })
  for (const far of [false, true]) {
    await p.v((far) => window.stage.root().traverse((o) => { if (o.isLOD) o.levels[1].distance = far ? 0.01 : 1000 }), far)
    for (const m of SKINNED) {
      same_(await p.mode(m), m)
      r[`${far ? 'far' : 'near'} ${m}`] = await drawn()
    }
  }
  say('levels', JSON.stringify(r))
  for (const [k, seen] of Object.entries(r)) same_(seen, [k.startsWith('far') ? 1 : 0, N, N], `the mode ${k}: level, its bodies, those in the mode`)
  // Another version takes its place in clay: what the clay is made of is every model's, and stays.
  same_(await p.mode('clay'), 'clay')
  assert(await p.v(() => window.stage.shared()), 'no clay on the character')
  await p.v((item) => window.__studio.commands.run('char.version', { item, version: 2 }), FINISHED)
  await p.page.waitForFunction((item) => { const s = window.__studio.characters.project.probe(item); return s?.version === 2 && s.loaded }, FINISHED, { timeout: 20000 })
  await p.v(() => window.__studio.rig.ready().then(() => window.stage.frames(12)))
  r.version = await p.v(() => [window.stage.gone, window.__studio.rig.added() > 0])
  await p.close()
  // And a model of the project, its file replaced in Assets while it stands there in clay.
  const { localEditor } = await import('../apps/api/editor.ts'), was = await localEditor()
  const file = (boxes) => ({ name: 'crates.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from(clipGlb({ boxes })) })
  const { id } = (await localEditor({ action: 'save', base: was.revision, state: was.state, upload: { label: 'crates.glb', base64: file(2).buffer.toString('base64') } })).state.models.at(-1)
  const q = await open('?ws=character&item=model:' + id), d = (s) => q.page.locator('[data-dialog="project"] ' + s)
  const stands = (rev) => q.page.waitForFunction(([i, rev]) => { const s = window.__studio.characters.saved.probe(i); return s?.rev === rev && s.loaded && window.__studio.characters.model().meshes > 0 }, ['model:' + id, rev], { timeout: 20000 })
  await stands(1)
  same_(await q.mode('clay'), 'clay')
  assert(await q.v(() => window.__studio.rig.ready().then(() => window.stage.frames(12)).then(() => window.stage.shared())), 'no clay on the crates')
  await q.v(() => void window.__studio.commands.run('project.edit'))
  await d(`[data-asset="${id}"]`).click()
  const chooser = q.page.waitForEvent('filechooser')
  await d('[data-replace]').click()
  await (await chooser).setFiles(file(3))
  await d('[data-save]').click()
  await stands(2)
  await q.v(() => window.__studio.rig.ready().then(() => window.stage.frames(12)))
  r.replaced = await q.v(() => [window.stage.gone, window.__studio.rig.added() > 0])
  await q.close()
  const now = await localEditor()
  await localEditor({ action: 'save', base: now.revision, state: { ...now.state, models: now.state.models.filter((m) => m.id !== id) } })
  say('levels given back', JSON.stringify([r.version, r.replaced]))
  same_([r.version, r.replaced], [[0, true], [0, true]], 'the clay of all models was given back with one of them')
}

// ---- fade -----------------------------------------------------------------------------------------------------------
async function fade() {
  const r = (report.fade = {})
  const p = await open('?ws=character&item=w:boathook', { slow: true })
  await p.v(() => window.__studio.rig.ready())
  /** As the item's own code sets its materials. The points the item takes a second later, and what was linked meanwhile. */
  const set = (o, m) => p.v(async ([o, m]) => {
    const { stage } = window, seen = stage.watch()
    for (const b of stage.meshes()) Object.assign(b.material, o)
    if (m) await window.__studio.commands.run('rig.mode', m)
    await new Promise((done) => setTimeout(done, 1500))
    await window.__studio.rig.ready()
    const { linked, waiting } = seen()
    return { points: await stage.points(), linked, waiting }
  }, [o, m])
  r.gone = await set({ transparent: true, opacity: 0.05 }, 'clay')
  r.back = await set({ opacity: 1 })
  r.away = await set({ opacity: 0 })
  r.again = await set({ opacity: 0.9 })
  r.hidden = await set({ visible: false })
  r.shown = await set({ visible: true })
  // Its own code makes it only light, which no mode draws in another way, and a body again.
  const LIGHT = { blending: 2, opacity: 0.03, needsUpdate: true }, BODY = { blending: 1, opacity: 1, needsUpdate: true }, light = {}
  light.clay = await set(LIGHT), light.body = await set(BODY), light.wires = await set({}, 'wire'), light.wire = await set(LIGHT), light.own = await set({}, 'base')
  await set(BODY, 'clay')
  say('fade light', JSON.stringify(light))
  assert(light.body.points > 300 && light.wires.points > 2 * light.own.points, 'the body in clay and as a wireframe: ' + JSON.stringify(light))
  same_([light.clay.points, light.wire.points], [light.own.points, light.own.points], 'a body that is only light now is drawn in its own look: ' + JSON.stringify(light))
  say('fade', JSON.stringify(r))
  same_(Object.fromEntries(Object.entries(r).map(([k, x]) => [k, x.points > 300])), { gone: false, back: true, away: false, again: true, hidden: false, shown: true }, 'the clay of a body that fades: ' + JSON.stringify(r))
  for (const [k, x] of Object.entries(r)) same_([x.linked, x.waiting], [0, 0], `programs linked in a frame of the clay: ${k}`)
  // What is cut out by a picture has a clay of its own: as much of it shows as of the material.
  await p.mode('base')
  await p.local('boards.glb', await layersGlb(p.page))
  const iris = (opacity) => p.v(async (opacity) => {
    const m = window.stage.meshes().find((b) => b.name === 'iris')
    m.material.opacity = opacity
    if (window.__studio.rig.mode() !== 'clay') await window.__studio.commands.run('rig.mode', 'clay')
    await window.__studio.rig.ready()
    await new Promise((done) => setTimeout(done, 1200))
    const own = m.children.find((c) => c.userData.studio).material
    return own.visible && own.opacity
  }, opacity)
  r.iris = [await iris(0.6), await iris(1), await iris(0.3), await iris(0.8)]
  same_(r.iris, [0.6, 1, false, 0.8], 'how much of a cut-out layer the clay lets through')
  await p.close()
}

// ---- air ------------------------------------------------------------------------------------------------------------
async function air() {
  const r = (report.air = {})
  const p = await open('?ws=character&item=keeper', { slow: true })
  await p.v(() => window.__studio.rig.ready())
  const each = async (what) => {
    for (const [item, modes] of [['w:boathook', PLAIN], ['keeper', SKINNED]]) {
      await p.item(item)
      // The item's own materials are linked again for the new stage, and what the Studio compiles by itself is there.
      await p.page.waitForTimeout(2500)
      for (const m of modes) {
        r[`${what}: ${item} ${m}`] = await p.v(async (m) => {
          const seen = window.stage.watch()
          await window.__studio.commands.run('rig.mode', m)
          await window.__studio.rig.ready()
          await window.stage.frames(20)
          return seen()
        }, m)
        await p.mode('base')
      }
    }
  }
  await each('before')
  // As an arena of a project's own has it, while the item stands there.
  await p.v(() => {
    const { scene } = window.stage, { color } = window.stage.meshes()[0].material
    scene.fog = { isFog: true, name: '', color: color.clone().set(0x99aabb), near: 40, far: 400 }
  })
  await p.page.waitForTimeout(2500)
  for (const m of SKINNED) {
    r['fog, on stage: ' + m] = await p.v(async (m) => {
      const seen = window.stage.watch()
      await window.__studio.commands.run('rig.mode', m)
      await window.__studio.rig.ready()
      await window.stage.frames(20)
      return seen()
    }, m)
    await p.mode('base')
  }
  await each('fog')
  await p.v(() => { const { scene } = window.stage; let sun; scene.traverse((o) => { if (o.isDirectionalLight && !o.castShadow) sun ??= o }); scene.add(sun.clone()) })
  await p.page.waitForTimeout(2500)
  await each('a light more')
  // Back in the air of before nothing is compiled anew.
  await p.v(() => { window.stage.scene.fog = null })
  await each('no fog')
  say('air', JSON.stringify(r))
  same_(Object.entries(r).filter(([, x]) => !x.on || x.linked || x.waiting), [], 'linked in a frame of the mode')
  await p.close()
}

// ---- cards ----------------------------------------------------------------------------------------------------------
const srgb = (c) => Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055))
const bytes = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
/** Within 1 of 255 of the file's colour, times how much of it the stage draws. */
const right = (hex, linear, times = 1) => /^#[0-9a-f]{6}$/.test(hex ?? '') && bytes(hex).every((v, i) => Math.abs(v - srgb(linear[i] * times)) <= 1)
async function cards() {
  const r = (report.cards = {})
  const p = await open('?ws=character&item=keeper')
  await p.v(() => window.__studio.ui.show('tab:materials'))
  const read = async () => {
    await p.page.waitForTimeout(1300)
    return p.v(() => [...document.querySelectorAll('#studio [data-pane="materials"] [data-material]')].map((c) => ({
      name: c.dataset.material, id: c.dataset.materialId,
      colours: [...c.querySelectorAll('[data-colour]')].map((x) => ({ slot: x.dataset.slot, file: x.dataset.colour, stage: x.dataset.onStage ?? '', text: x.innerText.replace(/\s+/g, ' ').trim(), paint: [...x.querySelectorAll('[data-swatch]')].map((s) => getComputedStyle(s).backgroundColor) })),
      pictures: [...c.querySelectorAll('[data-hook="texture-picture"]')].map((x) => { const g = x.getContext?.('2d'), m = g && g.getImageData(x.width >> 1, x.height >> 1, 1, 1).data; return { of: x.dataset.slot, name: x.getAttribute('aria-label'), size: [x.width, x.height], middle: m && [...m] } }),
    })))
  }
  /** Every card has a colour or a picture, each has its own id, and what the page's paint is is what it writes. */
  const whole = (list, id) => {
    assert(list.length > 0, id + ': no cards')
    for (const c of list) {
      assert(c.colours.length || c.pictures.length, `${id}: the card of ${c.name} has neither a colour nor a picture`)
      for (const x of c.colours) {
        assert(x.text.includes(x.file) && (!x.stage || x.text.includes(x.stage)), `${id} ${c.name}: the code is not written: ${JSON.stringify(x)}`)
        same_(x.paint, [x.file, x.stage].filter(Boolean).map((h) => `rgb(${bytes(h).join(', ')})`), `${id} ${c.name}: the swatch has another colour than its code`)
      }
    }
    same_(new Set(list.map((c) => c.id)).size, list.length, id + ': two cards of one id')
  }
  // The keeper: MToon colours of her file, drawn at 0.55 of it on the Studio's stage.
  const keeper = await read()
  whole(keeper, 'keeper')
  const file = parts2(fs.readFileSync(sourceFile('harbour', 'public/assets/harbour/keeper.glb'))).json.materials
  same_(keeper.map((c) => c.name).sort(), file.map((m) => m.name).sort())
  for (const m of file) {
    const c = keeper.find((x) => x.name === m.name), [main, shade] = ['color', 'shadeColorFactor'].map((s) => c.colours.find((x) => x.slot === s))
    assert(right(main?.file, m.pbrMetallicRoughness.baseColorFactor), `${m.name}: ${main?.file} is not the file's colour`)
    assert(right(main?.stage, m.pbrMetallicRoughness.baseColorFactor, 0.55), `${m.name}: ${main?.stage} is not what the stage draws`)
    const toon = m.extensions.VRMC_materials_mtoon.shadeColorFactor
    assert(right(shade?.file, toon) && right(shade?.stage, toon, 0.55), `${m.name}: the shade ${JSON.stringify(shade)}`)
  }
  r.keeper = keeper
  say('cards', JSON.stringify(keeper.map((c) => [c.id, c.colours.map((x) => x.text)])))
  // Clay changes none of it.
  await p.mode('clay')
  same_(await read(), keeper, 'the cards in clay')
  await p.mode('base')
  // The ids after a reload, in the model's own answer too.
  const ids = () => p.v(() => window.__studio.characters.model().materials.map((m) => m.id))
  const before = await ids()
  same_(before, keeper.map((c) => c.id))
  // The address follows a third of a second behind, and holds the mode too.
  await p.page.waitForFunction(() => !location.search.includes('mode='))
  await p.page.reload()
  await p.page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await p.v(() => window.__studio.ready)
  await p.page.waitForFunction(() => window.__studio.characters.model().meshes > 0, null, { timeout: 60000 })
  same_(await ids(), before, 'the ids after a reload')
  await p.v(() => window.__studio.ui.show('tab:materials'))
  // A weapon: the file and the stage are one, so one colour each.
  await p.item('w:boathook')
  const hook = await read()
  whole(hook, 'w:boathook')
  same_(hook.map((c) => [c.name, c.colours.map((x) => [x.slot, x.file, x.stage])]), [['hook_pole', [['color', '#9b7748', '']]], ['hook_iron', [['color', '#5d6670', '']]]])
  // A drawn edge is a copy of its material: no card of its own, its colour stands with the material's.
  await p.local('edged.vrm', edgedVrm())
  const vrm = await read()
  whole(vrm, 'edged.vrm')
  same_(vrm.map((c) => c.name).sort(), ['Cloth', 'Face', 'Hair', 'Skin'], 'the cards of a VRM with a drawn edge')
  assert(right(vrm.find((c) => c.name === 'Cloth').colours.find((x) => x.slot === 'outlineColorFactor')?.file, [0.4, 0.05, 0.1]), 'the colour of the edge')
  // Pictures: small, of their own colour, once per slot.
  await p.local('boards.glb', await layersGlb(p.page))
  const boards = await read()
  whole(boards, 'boards.glb')
  const lash = boards.find((c) => c.name === 'lash')
  same_([lash.pictures.length, lash.pictures[0]?.of], [1, 'map'], 'the small picture of a texture')
  assert(lash.pictures[0].size.every((n) => n > 0 && n <= 128) && lash.pictures[0].name, 'its size and its name: ' + JSON.stringify(lash.pictures))
  const [red, green] = lash.pictures[0].middle
  assert(Math.abs(red - 200) < 12 && Math.abs(green - 40) < 12, 'the colour of the small picture: ' + lash.pictures[0].middle)
  await p.page.screenshot({ path: path.join(shots, 'cards.png') })
  // Numbers of a project's own material: bytes make a picture, others none, as they would be read wrong.
  await p.v(() => {
    const { material } = window.stage.meshes().find((m) => m.name === 'post'), Texture = window.stage.meshes().find((m) => m.name === 'lash').material.map.constructor
    const of = (Kind, half, type) => Object.assign(new Texture({ data: new Kind(16 * 16 * 4).fill(half), width: 16, height: 16 }), { isDataTexture: true, type })
    Object.assign(material, { bytes: of(Uint8Array, 128, 1009), floats: of(Float32Array, 0.5, 1015), halves: of(Uint16Array, 0x3800, 1016) })
  })
  const post = (await read()).find((c) => c.name === 'post')
  same_(post.pictures.map((x) => [x.of, x.middle]), [['bytes', [128, 128, 128, 128]]], 'the small pictures of numbers')
  // Two models of the same names, one after the other: each has the ids it has alone.
  const alone = []
  for (const boxes of [1, 2]) {
    await p.local('crates.glb', clipGlb({ boxes }))
    alone.push(await ids())
  }
  same_(alone, [['/studio_local/Root/Body/Clay'], ['/studio_local/Root/Body/Clay']], 'the ids of two models of the same names')
  await p.close()
}

// ---- pictures -------------------------------------------------------------------------------------------------------
async function pictures() {
  const r = (report.pictures = {}), N = 12
  const p = await open('?ws=character&item=keeper')
  // What is made small from something large, counted frame by frame: asked of the browser, which does it beside the page's work.
  // Drawn on a canvas it holds up the frame.
  await p.v(() => {
    const own = CanvasRenderingContext2D.prototype.drawImage, make = window.createImageBitmap
    window.large = window.held = 0
    window.createImageBitmap = function (from, ...rest) {
      if (from.width >= 1024) window.large++
      return make.call(this, from, ...rest)
    }
    CanvasRenderingContext2D.prototype.drawImage = function (from, ...rest) {
      if (from.width >= 1024 && this.canvas.width <= 128) window.held++
      return own.call(this, from, ...rest)
    }
    /** The cards, the pictures that are painted and those drawn since the frame before, for `n` frames after `fn`. */
    window.follow = async (n, fn) => {
      const rows = []
      let was = window.large
      fn()
      for (let i = 0; i < n; i++) {
        await new Promise((done) => requestAnimationFrame(done))
        const cards = [...document.querySelectorAll('#studio [data-pane="materials"] [data-material^="m"]')]
        rows.push([cards.length, cards.filter((c) => { const g = c.querySelector('[data-hook="texture-picture"]'); return g && g.getContext('2d').getImageData(g.width >> 1, g.height >> 1, 1, 1).data[0] > 150 }).length, window.large - was])
        was = window.large
      }
      return rows
    }
  })
  await p.v(() => window.__studio.ui.show('tab:rig'))
  const many = await manyGlb(p.page, N, 2048)
  await p.local('many.glb', many)
  const rows = await p.v(() => window.follow(60, () => window.__studio.ui.show('tab:materials')))
  const first = rows.find(([cards]) => cards)
  Object.assign(r, { first, most: Math.max(...rows.map((x) => x[2])), last: rows.at(-1) })
  say('pictures', JSON.stringify(r))
  same_([first?.[0], rows.at(-1).slice(0, 2)], [N, [N, N]], 'the cards at once, and all their pictures in a second')
  assert(r.most <= 3, `${r.most} pictures of large textures were asked for in one frame`)
  same_(await p.v(() => [window.large, window.held]), [N, 0], 'large textures made small beside the page, and drawn on a canvas')
  // Another tab, or another item, while they come: no more of them is drawn.
  for (const [what, away] of [['tab', () => window.__studio.ui.show('tab:rig')], ['item', () => void window.__studio.choose('w:boathook')]]) {
    await p.v(() => window.__studio.ui.show('tab:rig'))
    await p.local('many.glb', many)
    const [then, after] = await p.v(async (away) => {
      await window.follow(3, () => window.__studio.ui.show('tab:materials'))
      await window.follow(3, new Function('return (' + away + ')()'))
      const then = window.large
      await window.follow(30, () => {})
      return [then, window.large]
    }, String(away))
    r['left by ' + what] = after - then
  }
  say('pictures left', JSON.stringify(r))
  same_([r['left by tab'], r['left by item']], [0, 0], 'pictures drawn after the tab, and after the item, was left')
  await p.close()
}

// ---- stage ----------------------------------------------------------------------------------------------------------
async function stage() {
  const r = (report.stage = {})
  const p = await open('?ws=character&item=w:boathook')
  await p.page.waitForTimeout(1300)
  const { bar } = p
  const tab = () => p.v(() => Object.fromEntries([...document.querySelectorAll('#studio [data-hook="rig-modes"] button')].map((b) => [b.dataset.mode, b.disabled ? b.title : b.getAttribute('aria-pressed')])))
  const drawn = () => p.v(() => window.stage.frames(3).then(() => window.__studio.rig.added()))
  // On the picture, for a weapon: no Skeleton, as there is none.
  same_(await bar(), ['rig.wire false', 'rig.clay false'], 'the bar on a weapon')
  await p.page.click('#studio [data-ui="rig"] [data-cmd="rig.clay"]')
  await p.v(() => window.__studio.rig.ready())
  same_([await bar(), await p.v(() => window.__studio.rig.mode())], [['rig.wire false', 'rig.clay true'], 'clay'])
  const hook = await drawn()
  assert(hook > 0, 'no clay on the weapon')
  await p.v(() => window.__studio.ui.show('tab:rig'))
  await p.page.waitForTimeout(500)
  const why = 'Mục này không có khung xương'
  same_(await tab(), { base: 'false', wire: 'false', clay: 'true', weight: why, segment: why }, 'the modes of a weapon in the tab')
  assert(await p.v(() => document.querySelector('#studio [data-hook="rig-missing"]').textContent.length > 20), 'the tab does not say why some are off')
  // Asked for by a program all the same: it stays as it is.
  same_([await p.v(() => window.__studio.commands.run('rig.mode', 'weight')), await p.v(() => window.__studio.rig.mode())], ['clay', 'clay'], 'weights without a skeleton')
  same_(await p.v(() => { const { rig } = window.__studio, was = rig.mode('weight'); return [was, rig.mode('clay')] }), ['base', 'clay'], 'the same through the API')
  // Clay stays with the next item, so that two can be compared; each is lit the same.
  await p.item('keeper')
  await p.v(() => window.__studio.rig.ready())
  // The bar looks at the model once a second.
  await p.page.waitForTimeout(1200)
  same_([await p.v(() => window.__studio.rig.mode()), await bar()], ['clay', ['rig.skeleton false', 'rig.wire false', 'rig.clay true']], 'clay on the next item')
  const bodies = () => p.v(() => window.stage.meshes().filter((m) => m.visible && m.layers.mask).length)
  same_([(await drawn()) > 0, await bodies()], [true, 0], 'the next item is not in clay')
  // One that comes later, from a file.
  await p.local('crates.glb', clipGlb({ boxes: 2 }))
  await p.v(() => window.__studio.rig.ready())
  same_([await p.v(() => window.__studio.rig.mode()), (await drawn()) > 0, await bodies()], ['clay', true, 0], 'a model opened in clay')
  // Weights go back: their bone is gone. The wireframe too.
  await p.item('keeper')
  for (const m of ['weight', 'wire']) {
    same_(await p.mode(m), m)
    await p.item('w:boathook')
    same_([await p.v(() => window.__studio.rig.mode()), await drawn()], ['base', 0], m + ' stays on another item')
    await p.item('keeper')
  }
  // On one the Studio cannot draw another way (the crane draws itself) clay stays on for the next item, and the tab says both.
  // What it is not seen in is in no link.
  same_(await p.mode('clay'), 'clay')
  await p.v(() => window.__studio.ui.show('tab:rig'))
  await p.v(() => window.__studio.choose('crane'))
  await p.page.waitForTimeout(1500)
  const crane = (r.crane = { bar: await bar(), drawn: await drawn(), tab: await tab(), says: await p.v(() => document.querySelector('#studio [data-hook="rig-missing"]').textContent), mode: await p.v(() => window.__studio.snapshot().mode ?? ''), label: await p.v(() => window.__studio.rig.label()) })
  say('stage crane', JSON.stringify(crane))
  const cannot = 'Studio không đổi được cách hiện của mục này'
  same_([crane.bar, crane.drawn, crane.mode, crane.label], [['rig.wire false', 'rig.clay true'], 0, '', ''], 'clay left on, on an item it cannot be seen on')
  same_(crane.tab, { base: 'false', wire: cannot, clay: cannot, weight: why, segment: why }, 'the modes of the crane in the tab')
  assert(crane.says.includes('Đất sét') && crane.says.includes('mục sau'), 'the tab does not say that clay is not seen here and stays on: ' + crane.says)
  same_(await p.v(() => { const { rig } = window.__studio, was = rig.mode('weight'); return [was, rig.mode('clay')] }), ['base', 'clay'], 'weights on the crane')
  await p.item('w:boathook')
  await p.v(() => window.__studio.rig.ready())
  same_([await p.v(() => window.__studio.rig.mode()), (await drawn()) > 0], ['clay', true], 'clay on the item after the crane')
  await p.mode('base')
  await p.item('keeper')
  // Changed again before the first one is there: the last word counts.
  await p.v(() => { const c = window.__studio.commands; void c.run('rig.mode', 'clay'); void c.run('rig.mode', 'wire'); void c.run('rig.mode', 'base') })
  await p.v(() => window.__studio.rig.ready())
  same_([await p.v(() => window.__studio.rig.mode()), await drawn()], ['base', 0])
  // In Original nothing is looked for and nothing is written.
  const written = await p.v(async () => { let n = 0; const w = new MutationObserver((l) => (n += l.length)); w.observe(document.querySelector('#studio [data-ui="rig"]'), { subtree: true, attributes: true, childList: true, characterData: true }); await window.stage.frames(60); w.disconnect(); return n })
  same_(written, 0, 'the bar is written while nothing changes')
  // By keyboard, and in both themes.
  await loadAxe(p.page)
  for (const theme of ['light', 'dark']) {
    await p.v((t) => window.__studio.commands.run('theme.set', t), theme)
    await p.v(() => window.__studio.ui.show('tab:rig'))
    await p.page.focus('#studio [data-ui="rig"] [data-cmd="rig.clay"]')
    await p.page.keyboard.press('Enter')
    await p.v(() => window.__studio.rig.ready())
    same_(await p.v(() => window.__studio.rig.mode()), 'clay', 'Enter on Clay')
    for (const t of ['tab:rig', 'tab:materials']) {
      await p.v((t) => window.__studio.ui.show(t), t)
      await p.page.waitForTimeout(500)
      const found = await axe(p.page, '[data-ui="inspector"], [data-ui="rig"]')
      same_([found.bad, found.contrastIncomplete], [[], []], `axe in ${theme}, ${t}`)
    }
    await p.page.screenshot({ path: path.join(shots, `materials-${theme}.png`) })
    await p.page.focus('#studio [data-ui="rig"] [data-cmd="rig.clay"]')
    await p.page.keyboard.press('Space')
    same_(await p.v(() => window.__studio.rig.mode()), 'base', 'Space on Clay')
  }
  r.hook = hook
  await p.close()
  // In Animation, from one without a skeleton to one whose file is read for the first time.
  const q = await open('?ws=character&item=w:boathook', { before: (page) => page.route('**/keeper.glb', async (route) => { await new Promise((done) => setTimeout(done, 700)); await route.continue() }) })
  same_(await q.mode('clay'), 'clay')
  await q.v(() => window.__studio.ui.show('ws:animation'))
  await q.item('keeper')
  await q.page.waitForTimeout(1300)
  same_(await q.bar(), ['rig.skeleton false', 'rig.wire false', 'rig.clay true'], 'the bar in Animation once the skeleton is there')
  await q.close()
}

// ---- workshop -------------------------------------------------------------------------------------------------------
async function workshop() {
  const r = (report.workshop = {})
  const p = await open('?ws=character&item=w:boathook&avatars=mock')
  /** What of the Studio's hangs in the workshop's model, and the bar. */
  const reached = async () => [await p.v(async () => {
    let n = 0
    await window.stage.frames(20)
    window.stage.scene.getObjectByName('studio_avatar_workshop').traverse((o) => { if (o.userData.studio || o.userData.studioHidden) n++ })
    return n
  }), await p.bar()]
  const finishedOne = async () => {
    await p.page.waitForFunction(() => window.__studio.avatar.state().loaded, null, { timeout: 15000 })
    await p.v(() => window.__studio.commands.run('avatar.pick', window.__studio.avatar.state().characters.find((x) => x.name === 'Nhân vật mẫu C').id))
    await p.page.waitForFunction(() => { const s = window.__studio.avatar.stage(); return s.place === 'finished' && !s.loading && window.__studio.avatar.late.state().facts }, null, { timeout: 20000 })
    await p.page.waitForTimeout(700)
  }
  for (const [item, m, first] of [['w:boathook', 'clay', true], ['w:boathook', 'wire'], ['keeper', 'clay'], ['keeper', 'weight']]) {
    await p.v(() => window.__studio.ui.show('ws:character'))
    await p.item(item)
    same_(await p.mode(m), m)
    await p.v(() => window.__studio.ui.show('ws:charakuru'))
    if (first) {
      await p.page.waitForTimeout(500)
      report.workshopFirst = await p.bar()
    }
    await finishedOne()
    r[`${item} ${m}`] = await reached()
    if (first) await p.page.screenshot({ path: path.join(shots, 'workshop.png') })
  }
  // The lines too: they stand in the scene, not on the item.
  const lines = () => p.v(async () => {
    let n = 0
    await window.stage.frames(20)
    window.stage.scene.traverseVisible((o) => { if (o.isLine && o.userData.studio && o.layers.mask & 1) n++ })
    return [n > 0, !!document.querySelector('#studio [data-hook="gaze-ring"]')?.checkVisibility()]
  })
  await p.v(() => window.__studio.ui.show('ws:character'))
  await p.item('keeper')
  for (const id of ['rig.skeleton', 'rig.sockets', 'rig.gaze']) await p.v((id) => window.__studio.commands.run(id), id)
  const seen = [await lines()]
  await p.v(() => window.__studio.ui.show('ws:charakuru'))
  await finishedOne()
  seen.push(await lines())
  await p.page.screenshot({ path: path.join(shots, 'workshop-lines.png') })
  await p.v(() => window.__studio.ui.show('ws:character'))
  await p.page.waitForTimeout(900)
  seen.push(await lines(), await p.bar())
  say('workshop', JSON.stringify([report.workshopFirst, r, seen]))
  same_(report.workshopFirst, null, "the bar on the workshop's first page")
  for (const [k, x] of Object.entries(r)) same_(x, [0, null], `${k} left on, in the workshop: what hangs in its model, and the bar`)
  same_(seen, [[true, true], [false, false], [false, false], ['rig.skeleton false', 'rig.wire false', 'rig.clay false']], 'skeleton, attachment points and facing at the item, in the workshop and at the item again, and the bar there')
  // Back at the item it is as it was left.
  await p.item('w:boathook')
  same_(await p.mode('clay'), 'clay')
  await p.v(() => window.__studio.ui.show('ws:charakuru'))
  await p.page.waitForTimeout(500)
  await p.v(() => window.__studio.ui.show('ws:character'))
  await p.page.waitForTimeout(900)
  same_([await p.v(() => window.stage.frames(3).then(() => window.__studio.rig.added() > 0)), await p.bar()], [true, ['rig.wire false', 'rig.clay true']], 'clay at the item, after the workshop')
  await p.close()
}

// ---- narrow ---------------------------------------------------------------------------------------------------------
async function narrow() {
  const r = (report.narrow = {})
  for (const lang of ['vi', 'en']) for (const colorScheme of ['light', 'dark']) {
    const p = await open('?ws=character&item=keeper', { viewport: { width: 1280, height: 800 }, studioLang: lang, colorScheme })
    for (const id of ['rig.skeleton', 'rig.sockets', 'rig.gaze']) await p.v((id) => window.__studio.commands.run(id), id)
    same_(await p.mode('segment'), 'segment')
    // Without perspective the bar of the camera has one button more. The stage of harbour always has it: shown here for its room.
    for (const [width, height, flat] of [[1280, 800], [1366, 768], [1100, 768], [1024, 700], [1024, 700, true], [1280, 800, true]]) {
      await p.page.setViewportSize({ width, height })
      if (flat) await p.v(() => (document.querySelector('#studio [data-act="flat"]').hidden = false))
      await p.page.waitForTimeout(500)
      const seen = await p.v(() => {
        const bars = ['rig', 'camera'].map((ui) => document.querySelector(`#studio [data-ui="${ui}"]`)), [a, b] = bars.map((x) => x.getBoundingClientRect()), cell = document.querySelector('#studio [data-ui="viewport"]').getBoundingClientRect()
        /** The middle and both ends of a control are its own. */
        const free = (el) => { const q = el.getBoundingClientRect(); return [0.1, 0.5, 0.9].every((k) => el.contains(document.elementFromPoint(q.left + q.width * k, q.top + q.height / 2))) }
        const controls = bars.flatMap((x) => [...x.querySelectorAll('button, select')]).filter((x) => x.checkVisibility())
        return { covered: controls.filter((c) => !free(c)).map((c) => c.textContent.trim().slice(0, 20) || c.title), apart: Math.round(Math.max(b.left - a.right, b.top - a.bottom)), flat: !!document.querySelector('#studio [data-act="flat"]').checkVisibility(), inside: a.left >= cell.left && a.right <= cell.right && a.top >= cell.top, switches: controls.length, wide: [a, b, cell].map((q) => Math.round(q.width)), tall: Math.round(a.height) }
      })
      r[`${lang} ${colorScheme} ${width}${flat ? ' flat' : ''}`] = seen
      if (width === 1280) await p.page.screenshot({ path: path.join(shots, `narrow-${lang}-${colorScheme}${flat ? '-flat' : ''}.png`) })
    }
    await p.close()
  }
  say('narrow', JSON.stringify(r))
  for (const [k, x] of Object.entries(r)) same_([x.covered, x.apart >= 4, x.inside, x.flat], [[], true, true, k.endsWith('flat')], `the bar on the picture, ${k}: ${JSON.stringify(x)}`)
}

// ---- place ----------------------------------------------------------------------------------------------------------
async function place() {
  const r = (report.place = {})
  const p = await open('?ws=character&item=keeper')
  const now = (q = p) => q.v(async () => { await window.__studio.rig.ready(); await window.stage.frames(3); const s = window.__studio.snapshot(); return { mode: s.mode ?? '', bone: s.bone ?? '', drawn: window.__studio.rig.added() > 0 } })
  const params = (link) => { const u = new URL(link).searchParams; return [u.get('mode'), u.get('bone')] }
  const plain = await p.v(() => [window.__studio.link(), window.__studio.snapshot()])
  same_(params(plain[0]), [null, null], 'a link in Original')
  const bones = await p.v(() => window.__studio.rig.bones().map((b) => b.name)), bone = bones.find((b) => /head/i.test(b))
  const links = {}
  for (const [m, b] of [['clay'], ['wire'], ['weight', bone], ['segment']]) {
    const back = await p.v((s) => window.__studio.restore(s), { mode: m, bone: b })
    same_([back.skipped, await now()], [[], { mode: m, bone: b ?? '', drawn: true }], 'restore ' + m)
    links[m] = await p.v(() => window.__studio.link())
    same_(params(links[m]), [m, b ?? null], 'the link in ' + m)
  }
  r.links = links
  // A person picks another bone: the link follows.
  await p.v(() => window.__studio.ui.show('tab:rig'))
  await p.mode('weight')
  await p.page.locator('#studio [data-hook="rig-bone"] select').selectOption(bones[3])
  same_(await now(), { mode: 'weight', bone: bones[3], drawn: true }, 'the bone picked in the tab')
  // The links, each in a page of its own.
  for (const [m, link] of Object.entries(links)) {
    const q = await open(new URL(link).search)
    same_(await now(q), { mode: m, bone: m === 'weight' ? bone : '', drawn: true }, 'the link opened in ' + m)
    if (m === 'weight') {
      await q.v(() => window.__studio.ui.show('tab:rig'))
      await q.page.waitForTimeout(400)
      same_([await q.v(() => document.querySelector('#studio [data-hook="rig-bone"] select').value), await now(q)], [bone, { mode: 'weight', bone, drawn: true }], 'the tab shows another bone')
    }
    same_(await q.toasts(), [])
    await q.close()
  }
  // What is not there is said, and the rest applies.
  const said = async (q) => { const link = await open(q); await link.page.waitForFunction(() => document.querySelector('[data-hook="toast"]'), null, { timeout: 8000 }).catch(() => {}); const got = [await now(link), await link.toasts()]; await link.close(); return got }
  // In Animation, which has no Rig tab, the bar comes with the mode: it is the way to turn it off.
  for (const m of SKINNED) {
    const q = await open(`?ws=animation&item=keeper&clip=idle&mode=${m}`), on = ['rig.skeleton false', `rig.wire ${m === 'wire'}`, `rig.clay ${m === 'clay'}`, ...(['weight', 'segment'].includes(m) ? ['rig.mode true'] : [])]
    same_([(await now(q)).mode, await q.v(() => window.__studio.snapshot().ws), await q.bar()], [m, 'animation', on], `a link to ${m} in Animation has no switch on the picture`)
    if (m === 'clay') {
      // Off and on again there: by the switch, which stays, and by a command alone.
      await q.page.focus('#studio [data-ui="rig"] [data-cmd="rig.clay"]')
      await q.page.keyboard.press('Enter')
      same_([(await now(q)).mode, (await q.bar())?.[2], await q.v(() => document.activeElement?.dataset.cmd)], ['', 'rig.clay false', 'rig.clay'], 'the switch turned off in Animation')
      await q.item('w:boathook')
      same_(await q.bar(), null, 'the bar in Animation while nothing is on')
      await q.v(() => window.__studio.commands.run('rig.wire'))
      same_([(await now(q)).mode, await q.bar()], ['wire', ['rig.wire true', 'rig.clay false']], 'Wireframe from Ctrl+K in Animation')
    }
    await q.close()
  }
  r.said = { bone: await said('?ws=character&item=keeper&mode=weight&bone=Tail'), mode: await said('?ws=character&item=keeper&mode=gypsum'), skeleton: await said('?ws=character&item=w:boathook&mode=weight&bone=Head') }
  for (const m of ['clay', 'wire', 'weight&bone=Head', 'segment']) r.said['crane ' + m] = await said('?ws=character&item=crane&mode=' + m)
  say('place said', JSON.stringify(r.said))
  same_([r.said.bone[0].mode, r.said.bone[0].drawn], ['weight', true])
  for (const [k, word] of [['bone', 'Tail'], ['mode', 'gypsum'], ['skeleton', 'khung xương'], ['crane clay', 'không đổi được cách hiện'], ['crane wire', 'không đổi được cách hiện'], ['crane weight&bone=Head', 'khung xương'], ['crane segment', 'khung xương']]) assert(r.said[k][1].length === 1 && r.said[k][1][0].includes(word), `not said: ${k} ${JSON.stringify(r.said[k])}`)
  for (const [k, [state]] of Object.entries(r.said)) if (k !== 'bone') same_(state, { mode: '', bone: '', drawn: false }, `what is not there is not Original: ${k}`)
  // A whole state from before there were modes, as a note of last week has it, is Original.
  await p.mode('clay')
  const old = plain[1]
  same_('mode' in old, false, 'a state in Original names a mode')
  same_([(await p.v((s) => window.__studio.restore(s), old)).skipped, await now()], [[], { mode: '', bone: '', drawn: false }], 'a whole state without a mode')
  // A part of one leaves the mode alone.
  await p.mode('clay')
  await p.v(() => window.__studio.restore({ shot: 'back' }))
  same_((await now()).mode, 'clay', 'a camera alone took the clay away')
  // A bone alone is another bone of the mode that is on.
  await p.mode('weight')
  same_([await p.v((b) => window.__studio.restore({ bone: b }), bone), await now()], [{ applied: ['mode'], skipped: [], late: false }, { mode: 'weight', bone, drawn: true }], 'a bone alone')
  await p.mode('clay')
  // A note, written and gone back to as a person does.
  await p.v(() => window.__studio.commands.run('notes.open'))
  await p.page.locator('[data-dialog="note"] textarea').fill('đất sét')
  await p.page.keyboard.press('Control+Enter')
  await p.page.waitForFunction(() => !window.__studio.notes.writing)
  await p.v(() => window.__studio.ui.show('tab:notes'))
  await p.mode('base')
  await p.page.locator('#studio [data-pane="notes"] [data-cmd="notes.go"]').first().click()
  await p.page.waitForFunction(() => window.__studio.rig.mode() === 'clay', null, { timeout: 5000 }).catch(() => {})
  same_(await now(), { mode: 'clay', bone: '', drawn: true }, 'back to a note written in clay')
  // One written in Animation, gone back to there.
  await p.v(() => window.__studio.ui.show('ws:animation'))
  await p.v(() => window.__studio.commands.run('notes.open'))
  await p.page.locator('[data-dialog="note"] textarea').fill('đất sét ở Hoạt ảnh')
  await p.page.keyboard.press('Control+Enter')
  await p.page.waitForFunction(() => !window.__studio.notes.writing)
  await p.mode('base')
  await p.item('w:boathook')
  same_(await p.bar(), null, 'the bar in Animation while nothing is on')
  await p.v(() => { const { notes, commands } = window.__studio; void commands.run('notes.go', notes.notes.find((n) => n.text.includes('Hoạt ảnh')).id) })
  await p.page.waitForFunction(() => window.__studio.rig.mode() === 'clay', null, { timeout: 5000 }).catch(() => {})
  same_([await now(), (await p.bar())?.[2], await p.v(() => window.__studio.snapshot().ws)], [{ mode: 'clay', bone: '', drawn: true }, 'rig.clay true', 'animation'], 'back to a note written in clay in Animation')
  // The bundle of the testing tools.
  const bundle = await p.v(() => ({ schema: 'vesper-studio-qa', version: 1, state: window.__studio.snapshot(), shots: [] }))
  same_(bundle.state.mode, 'clay')
  await p.mode('base')
  await p.v((b) => window.__studio.qa.load(b), bundle)
  same_((await now()).mode, 'clay', 'the bundle opened again')
  await p.close()
}

// ---- film -----------------------------------------------------------------------------------------------------------
async function film() {
  const p = await open('?ws=animation&item=keeper&clip=idle')
  const line = async () => {
    // Closing the last window aborts its estimate. Wait for the button to be enabled again while it releases the stage.
    await p.page.locator('#studio [data-ui="camera"] [data-cmd="video.open"]').click()
    const box = p.page.locator('[data-dialog="film"]')
    await box.waitFor()
    const l = box.locator('[data-hook="film-mode"]'), said = (await l.count()) && (await l.isVisible()) ? await l.textContent() : ''
    if (said) {
      await still(p.page)
      await loadAxe(p.page)
      same_((await axe(p.page, '[data-dialog="film"]')).bad, [], 'axe on the film window')
      await p.page.screenshot({ path: path.join(shots, 'film.png') })
    }
    await p.page.keyboard.press('Escape')
    await box.waitFor({ state: 'detached' })
    return said
  }
  same_(await line(), '', 'the window speaks of a mode that is off')
  for (const [m, word] of [['clay', 'Đất sét'], ['wire', 'Wireframe']]) {
    await p.mode(m)
    const said = await line()
    assert(said.includes(word), `the film window does not say ${word}: "${said}"`)
  }
  await p.close()
}

// ---- HU12: parts put away -------------------------------------------------------------------------------------------
const CARD = (name) => `#studio [data-material-id][data-material="${name}"]`
/** The picture now against the one with the meshes of a material hidden themselves, where they differ, and the programs made. */
const without = (p, name) => p.v(async (name) => {
  await window.stage.still()
  const s = window.stage, meshes = s.meshes().filter((m) => [m.material].flat()[0].name === name)
  await s.frames(3)
  const now = (await s.picture()).slice()
  for (const m of meshes) m.visible = false
  await s.frames(3)
  const truth = (await s.picture()).slice()
  for (const m of meshes) m.visible = true
  await s.frames(3)
  let off = 0, first
  for (let i = 0; i < now.length; i += 4) if (now[i] !== truth[i] || now[i + 1] !== truth[i + 1] || now[i + 2] !== truth[i + 2]) off++, (first ??= [(i / 4) % s.r.domElement.width, (i / 4 / s.r.domElement.width) | 0, [...now.slice(i, i + 3)], [...truth.slice(i, i + 3)]])
  return { meshes: meshes.length, off, first, programs: s.r.info.programs.length }
}, name)
const keep = (p, as) => p.v(async (as) => { await window.stage.frames(4); window[as] = (await window.stage.picture()).slice() }, as)
const apartFrom = (p, as) => p.v(async (as) => {
  await window.stage.frames(4)
  const a = window[as], b = await window.stage.picture()
  let n = 0
  for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++
  return n
}, as)
const settled = (p) => p.v(() => window.__studio.rig.ready().then(() => window.stage.frames(3)))
const line = (p) => p.v(() => { const l = document.querySelector('#studio [data-hook="parts-away"]'); return l.checkVisibility() ? l.querySelector('[role="status"]').textContent : '' })
const hidden = (p) => p.v(() => (window.__studio.snapshot().hide ?? []).map((x) => x.split('/').at(-1)))

async function away() {
  const r = (report.away = {}), p = await open('?ws=character&item=keeper')
  await p.local('coated.vrm', coatedVrm())
  await p.v(() => window.__studio.ui.show('tab:materials'))
  await p.page.locator(CARD('Cloth')).waitFor()
  for (const m of SKINNED) await p.mode(m)
  await p.mode('base')
  await p.v(async () => { await window.stage.still() })
  await keep(p, 'first')
  // The interface draws what a press changed in the next frame.
  const press = async (x) => (typeof x === 'string' ? await p.page.keyboard.press(x) : await x.click(), await settled(p))
  const eye = p.page.locator(CARD('Cloth') + ' [data-cmd="parts.toggle"]'), programs = await p.v(() => window.stage.r.info.programs.length)
  same_([await eye.getAttribute('aria-pressed'), await line(p)], ['false', ''], 'before')
  const numbers = () => p.v(() => JSON.stringify(window.__studio.characters.model())), all = await numbers()
  await press(eye)
  same_([await eye.getAttribute('aria-pressed'), await line(p), await hidden(p)], ['true', 'Đang ẩn 1 bộ phận', ['Cloth']], 'the coat put away')
  same_(await numbers(), all, 'the numbers of the model with the coat away')
  r.gone = await apartFrom(p, 'first')
  assert(r.gone > 3000, `with the coat away only ${r.gone} points of the picture are others`)
  await p.page.screenshot({ path: path.join(shots, 'coat-away.png') })
  for (const m of ['base', ...SKINNED]) {
    // Put away in the mode, and the mode put on while it is away.
    await p.mode(m)
    await settled(p)
    const on = await without(p, 'Cloth')
    await p.v(() => window.__studio.commands.run('parts.all'))
    await settled(p)
    if (m === 'base') same_(await apartFrom(p, 'first'), 0, 'Show all in Original')
    await press(eye)
    r[m] = [on, await without(p, 'Cloth')]
    if (m !== 'base') await p.page.screenshot({ path: path.join(shots, `coat-away-${m}.png`) })
  }
  say('away', JSON.stringify(r))
  for (const m of ['base', ...SKINNED]) for (const x of r[m]) same_([x.meshes, x.off, x.programs], [1, 0, programs], `${m}: meshes of the coat, points that differ from the picture without them, programs`)
  await p.mode('base')
  // With the keyboard: the eye stays where the hand is.
  await eye.focus()
  await press('Enter')
  same_([await eye.getAttribute('aria-pressed'), await line(p), await p.v(() => document.activeElement?.dataset.cmd)], ['false', '', 'parts.toggle'], 'Enter on the eye')
  same_(await apartFrom(p, 'first'), 0, 'the coat back')
  same_(await p.v(() => { const list = document.querySelector('#studio [data-material-id]').parentElement, right = list.getBoundingClientRect().right + 0.5; return [...list.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().right > right).map((b) => b.dataset.cmd) }), [], 'buttons beyond the edge of the tab')
  // Only one: every other part goes, and once more brings all of them back.
  const only = p.page.locator(CARD('Skin') + ' [data-cmd="parts.only"]')
  await press(only)
  same_([await line(p), (await hidden(p)).sort()], ['Đang ẩn 3 bộ phận', ['Cloth', 'Face', 'Hair']], 'Show only')
  for (const theme of ['light', 'dark']) {
    await p.v((t) => window.__studio.commands.run('theme.set', t), theme)
    await still(p.page)
    await loadAxe(p.page)
    for (const where of ['#studio [data-ui="inspector"]', '#studio [data-ui="rig"]']) same_((await axe(p.page, where)).bad, [], `axe on ${where}, ${theme}`)
    await p.page.screenshot({ path: path.join(shots, `parts-${theme}.png`) })
  }
  await p.v(() => window.__studio.commands.run('theme.set', 'light'))
  await press(only)
  same_([await line(p), await hidden(p)], ['', []], 'Show only once more')
  // Show all from the picture: the keyboard goes on to the next switch there.
  await press(eye)
  await p.page.focus('#studio [data-ui="rig"] [data-cmd="parts.all"]')
  await press('Enter')
  same_([await line(p), await p.v(() => !!document.activeElement?.closest('[data-ui="rig"]'))], ['', true], 'Show all on the picture')
  // Another item has all of its parts, and so has this one after it.
  await press(eye)
  const id = await p.v(() => window.__studio.state().item)
  await p.item('keeper')
  same_([await line(p), await hidden(p)], ['', []], 'another item')
  await p.item(id)
  await settled(p)
  same_([await line(p), await p.v(() => window.stage.meshes().every((m) => [m.material].flat().every((x) => x.visible)))], ['', true], 'the item again')
  // In Animation the line comes with what is left away, and goes with it.
  await p.v(() => window.__studio.commands.run('parts.toggle', window.__studio.characters.model().materials.find((m) => m.name === 'Cloth').id))
  await p.v(() => window.__studio.ui.show('ws:animation'))
  await settled(p)
  same_(await line(p), 'Đang ẩn 1 bộ phận', 'the line in Animation')
  await p.v(() => window.__studio.ui.show('ws:charakuru'))
  await p.page.waitForTimeout(500)
  same_(await hidden(p), [], 'in the Character workshop')
  await p.close()
}

async function apart() {
  const r = (report.apart = {}), made = { current: 1, levels: true }
  const p = await open('?ws=character&item=' + FINISHED, { before: finished(made) })
  await p.page.waitForFunction(() => window.__studio.characters.model().lods.length, null, { timeout: 30000 })
  // It opens standing and breathing: the clip is held. The hair sways, and in wireframe it is seen through the body: without
  // it the picture rests.
  same_(await p.v(() => { const { tl } = window.__studio; tl.stop(true), tl.seek(0); return tl.clip }), 'stand-1', 'the clip that is held')
  const hair = (on) => p.v((on) => window.stage.root().traverse((o) => { if (o.isMesh && !o.userData.studio && [o.material].flat()[0].name === 'Hair') o.visible = on }), on)
  await hair(false)
  const far = (on) => p.v(async (on) => { window.stage.root().traverse((o) => { if (o.isLOD) o.levels[1].distance = on ? 0.01 : 1000 }); await window.stage.frames(12) }, on)
  const toggle = (name) => p.v((name) => window.__studio.commands.run('parts.toggle', window.__studio.characters.model().materials.find((m) => m.name === name).id), name)
  for (const own of [false, true]) {
    // Materials of its own for the lower level, as another file may bring: the same names.
    if (own) await p.v(() => window.stage.root().traverse((o) => { if (o.isLOD) o.levels[1].object.traverse((m) => { if (m.isMesh) m.material = [m.material].flat().map((x) => x.clone()) }) }))
    for (const [from, to] of [[false, true], [true, false]]) {
      await far(from)
      await toggle('Cloth')
      for (const at of [from, to]) {
        await far(at)
        for (const m of ['base', 'clay', 'wire']) {
          await p.mode(m)
          await settled(p)
          const got = await without(p, 'Cloth')
          r[`${own ? 'own' : 'same'} from ${from ? 'far' : 'near'} at ${at ? 'far' : 'near'} ${m}`] = got.off && [got.off, ...got.first]
        }
        await p.mode('base')
        same_(await line(p), 'Đang ẩn 1 bộ phận', 'one part, whichever level is drawn')
      }
      // From the other level's card.
      await toggle('Cloth')
      await settled(p)
      same_([await hidden(p), await p.v(() => window.stage.meshes().every((m) => [m.material].flat().every((x) => x.visible)))], [[], true], 'back again at the other level')
    }
  }
  say('apart', JSON.stringify(r))
  same_(Object.entries(r).filter(([, off]) => off), [], 'points that differ from the picture without the coat')
  await hair(true)
  // The game fades the hair out while it is away, and the coat in: each comes back as the game has it by then.
  const kept = await p.v(async () => {
    const s = window.__studio, all = window.stage.meshes().flatMap((m) => [m.material].flat()), of = (n) => all.filter((x) => x.name === n)
    const id = (n) => s.characters.model().materials.find((m) => m.name === n).id
    for (const n of ['Hair', 'Cloth']) await s.commands.run('parts.toggle', id(n))
    for (const x of of('Hair')) x.visible = false
    for (const x of of('Cloth')) x.visible = false, x.visible = true
    const meanwhile = [...of('Hair'), ...of('Cloth')].some((x) => x.visible)
    await s.commands.run('parts.all')
    const after = [of('Hair').every((x) => !x.visible), of('Cloth').every((x) => x.visible), Object.getOwnPropertyDescriptor(of('Cloth')[0], 'visible').writable]
    for (const x of of('Hair')) x.visible = true
    return [meanwhile, ...after]
  })
  same_(kept, [false, true, true, true], 'what the game wrote meanwhile')
  await p.close()
}

async function whole() {
  const r = (report.whole = {})
  // The film window counts them.
  const f = await open('?ws=animation&item=keeper&clip=idle')
  await f.v(() => window.__studio.commands.run('parts.toggle', window.__studio.characters.model().materials[0].id))
  await f.v(() => void window.__studio.commands.run('video.open'))
  r.film = await f.page.locator('[data-dialog="film"] [data-hook="film-hidden"]').textContent()
  assert(r.film.startsWith('1 bộ phận của model đang ẩn'), r.film)
  await f.close()
  const made = { current: 1, levels: false }, asked = { before: finished(made) }
  const p = await open('?ws=character&item=' + FINISHED, asked)
  await p.page.waitForFunction(() => window.__studio.characters.model().bones > 0, null, { timeout: 30000 })
  const { id } = await p.v(() => window.__studio.characters.model().materials.find((m) => m.name === 'Cloth'))
  same_(await p.v(() => [new URL(window.__studio.link()).searchParams.get('hide'), 'hide' in window.__studio.snapshot()]), [null, false], 'a link to the whole item')
  await p.v((id) => window.__studio.commands.run('parts.toggle', id), id)
  const [link, state] = await p.v(() => [window.__studio.link(), window.__studio.snapshot()])
  same_([JSON.parse(new URL(link).searchParams.get('hide')), state.hide], [[id], [id]], 'the link')
  // An agent is told how many, and no name.
  r.agent = (await p.v(() => window.__studio.agent({ does: 'state', args: {} }))).answer.away
  say('whole', JSON.stringify(r))
  same_(r.agent, '1 part of the model put away, which no picture or film here shows')
  // The link in a page of its own, and the state in this one.
  const q = await open(new URL(link).search, asked)
  await q.page.waitForFunction(() => window.__studio.snapshot().hide, null, { timeout: 15000 }).catch(() => {})
  await settled(q)
  same_([await q.v(() => window.__studio.snapshot().hide), await line(q), await q.toasts()], [[id], 'Đang ẩn 1 bộ phận', []], 'the link opened')
  await q.close()
  const back = (s) => p.v((s) => window.__studio.restore(s).then((x) => [x.skipped, window.__studio.snapshot().hide ?? null]), s)
  same_(await back({ ...state, hide: undefined }), [[], null], 'a whole state from before there was one')
  same_(await back(state), [[], [id]], 'the state')
  same_(await back({ shot: 'back' }), [[], [id]], 'a state that says nothing of the parts')
  same_(await back({ hide: [id, '/nowhere/Cape'] }), [['hide'], [id]], 'a part the item has not')
  assert((await p.toasts()).some((x) => x.includes('các bộ phận đang ẩn (Cape)')), JSON.stringify(await p.toasts()))
  await p.close()
}

const failed = []
try {
  for (const name of parts) {
    const from = errors.length
    try {
      await PARTS[name]()
      assert.deepEqual(errors.slice(from), [], 'page errors')
      say(name + ': PASS')
    } catch (e) {
      failed.push(name)
      console.error(`[studio-clay] ${name}: FAIL ${e.stack ?? e}`)
    }
  }
} finally {
  fs.writeFileSync(path.join(outDir, 'studio-clay.json'), JSON.stringify(report, null, 2))
  await browser.close()
  await server.close()
}
if (failed.length) { console.error('studio-clay: failed: ' + failed.join(', ')); process.exit(1) }
console.log('studio-clay: PASS')
process.exit(0)
