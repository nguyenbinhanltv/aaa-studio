// Round A5 (docs/planning/charakuru.md section 4): step 4 Tỉ lệ of Xưởng nhân vật saves the same measurements and
// positions as the Charakuru kit 2.0.0 on the same data. No browser. The kit's own code (read-only copy at
// CHARAKURU_KIT, default D:/METAGRIT/charakuru; skipped with a note when it is not there) and the Studio's
// (apps/studio/avatar/steps/proportion-data.ts, proportion-mock.ts) run side by side on the sample parts and pictures
// of proportion-sample.ts and on extra cases:
//   data       fromPlacements, toPlacements, clampPart, cleanPlacement, cleanThreeView, threeViewOf on placements with
//              and without parts, with rotations, and on refused values (both refuse)
//   pictures   characterRows on the three sample pictures and on an opaque picture with a plain background
//   placement  applyPlacement (models.mjs): the matrix of each placement
//   measure    the parts placed (place), the box, the shoulders and inseam (measureRest), the four measurements (dims)
//   frames     the front and side cameras (makeViews flat), the rulers' spots and marks (placeRulers, buildRuler), the
//              guides' base set on the first frame (frame), the guides in each camera (placeGuides)
//   gizmo      drags of the three arrows, the ring and the ball on the head and the body (PartGizmo start and move,
//              FitGizmo's parts), compared after every step of the mouse
//   numbers    the Nhập số boxes (input: height, size, offsets) and Về mặc định (eReset)
//   guides     the three-view settings (input, eTv, eTvReset)
//   saved      what the server stores (server-early.mjs PATCH: the check, toPlacements, cleanPlacement, cleanThreeView)
//              against the Studio's mock (patchProportion), and what it reads back (fromPlacements)
// Numbers must agree within 1e-9 (positions and sizes in metres). Prints how many were compared and the largest gap.
//   node tests/avatar-proportion.mjs
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import * as THREE from 'three'

const say = (...a) => console.log('[avatar-proportion]', ...a)
const kit = resolve(process.env.CHARAKURU_KIT || 'D:/METAGRIT/charakuru')
if (!existsSync(join(kit, 'public/app/steps/early-3d.mjs'))) {
  say('the kit is not at', kit, '(CHARAKURU_KIT): skipped')
  process.exit(0)
}
// The Studio's modules import each other without an extension, as Vite does.
registerHooks({
  resolve(spec, ctx, next) {
    try {
      return next(spec, ctx)
    } catch (e) {
      if (spec.startsWith('.') && !/\.[a-z]+$/.test(spec)) return next(spec + '.ts', ctx)
      throw e
    }
  },
})
const steps = new URL('../apps/studio/avatar/steps/', import.meta.url)
const my = await import(new URL('proportion-data.ts', steps))
const sample = await import(new URL('proportion-sample.ts', steps))
const mock = await import(new URL('proportion-mock.ts', steps))

/* ---------- the kit's code, read as it is ---------- */
const src = (p) => readFileSync(join(kit, p), 'utf8')
const kd = await import(pathToFileURL(join(kit, 'public/app/steps/early-data.mjs')).href)
const kib = await import(pathToFileURL(join(kit, 'public/image-background.mjs')).href)
/** The text of a function or method from its first line to its closing brace. */
function block(text, start) {
  const at = text.indexOf(start)
  assert(at >= 0, 'not in the kit: ' + start)
  let depth = 0
  for (let i = text.indexOf('{', at); i < text.length; i++) {
    if (text[i] === '{') depth++
    else if (text[i] === '}' && --depth === 0) return text.slice(at, i + 1)
  }
  throw Error('unclosed: ' + start)
}
/** A module's body with its imports given as arguments and `export` taken off; `tail` returns what the test reads. */
function evalModule(text, given, tail) {
  const names = []
  const body = text.replace(/^import\s+(.+?)\s+from\s+['"][^'"]+['"];?\s*$/gm, (_, what) => {
    const star = what.match(/\*\s+as\s+(\w+)/)
    if (star) names.push(star[1])
    else for (const part of what.replace(/[{}]/g, '').split(',')) names.push(part.trim().split(/\s+as\s+/).pop())
    return ''
  }).replace(/^export\s+(?=(function|const|let|class|async))/gm, '')
  const stub = () => undefined
  return new Function(...names, body + '\n' + tail)(...names.map((n) => (n in given ? given[n] : stub)))
}
const models = src('public/models.mjs')
const kitPlace = new Function('THREE', 'identity', [models.match(/^export const b2t=.*$/m)[0], models.match(/^const axis=.*$/m)[0], block(models, 'export function applyPlacement')].join('\n').replace(/^export /gm, '') + '\nreturn applyPlacement')(THREE, () => ({ position: [0, 0, 0], rotation: [0, 0, 0], scale: 1 }))
const { PartGizmo } = evalModule(src('public/app/three/part-gizmo.mjs'), { THREE, t: (k) => k }, 'return {PartGizmo}')
const stageText = src('public/app/three/stage.mjs')
const kitProject = new Function('THREE', `return {${block(stageText, ' toScreen(v){')},${block(stageText, ' worldPerPixel(at){')}}`)(THREE)
const server = src('server-early.mjs')
const kitCheck = new Function('body', server.match(/const v=body\.proportion,num=.*\r?\n.*throw Error.*$/m)[0] + '\nreturn v')
// The browser objects the kit's step touches: a canvas for the ruler's numbers, no number boxes.
const ctx2d = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => ((o[k] = v), true) })
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }), querySelectorAll: () => [], activeElement: null }
const A = { screen: 'char', view: 'proportion' }
const K = evalModule(src('public/app/steps/early-3d.mjs'), {
  THREE, t: (k) => k, A, openChar: () => ({ finished: false, step: 'proportion' }), lens: () => {}, PartGizmo,
  applyPlacement: kitPlace, characterRows: kib.characterRows, toPlacements: kd.toPlacements, clampPart: kd.clampPart, defaultThreeView: kd.defaultThreeView,
}, 'return {M, setH:(v)=>{H=v}, setStage:(v)=>{stage=v}, setViews:(v)=>{views=v}, place, fitBox, headBox, measureRest, dims, placeGuides, PARTS, input, ACT, frame, makeViews, rulers:()=>rulers}')

/* ---------- comparing ---------- */
const EPS = 1e-9
let compared = 0,
  worst = 0
function same(a, b, what) {
  if (typeof a === 'number' && typeof b === 'number') {
    const gap = Number.isNaN(a) && Number.isNaN(b) ? 0 : Math.abs(a - b)
    compared++
    worst = Math.max(worst, gap)
    assert(gap <= EPS, `${what}: kit ${a}, Studio ${b}`)
    return
  }
  if (a && typeof a === 'object' && b && typeof b === 'object') {
    const ka = Object.keys(a).sort(),
      kb = Object.keys(b).sort()
    assert.deepEqual(kb, ka, what + ': keys')
    for (const k of ka) same(a[k], b[k], `${what}.${k}`)
    return
  }
  compared++
  assert.equal(b, a, what)
}
/** Both refuse, or both give the same answer. */
function both(kitFn, myFn, what) {
  let ka, ma, ke, me
  try {
    ka = kitFn()
  } catch (e) {
    ke = e
  }
  try {
    ma = myFn()
  } catch (e) {
    me = e
  }
  assert.equal(!!me, !!ke, `${what}: kit ${ke ? 'refuses' : 'accepts'}, Studio ${me ? 'refuses' : 'accepts'}`)
  if (!ke) same(ka, ma, what)
  else compared++
}
const clone = structuredClone
const vec = (v) => ({ x: v.x, y: v.y, z: v.z })

/* ---------- data ---------- */
const P = sample.SAMPLE_PLACEMENTS
const placementCases = {
  sample: P,
  empty: {},
  'body only': { body: P.body },
  'head only': { head: P.head },
  rotated: { body: { ...P.body, rotation: [0, 0, 12] }, head: { ...P.head, rotation: [5, -3, 20], scale: 1.1 }, hair: P.hair },
  moved: { body: { position: [0.12, 0.3, 0.9], rotation: [0, 0, 0], scale: 1.3 }, head: { position: [0.2, 0.1, 2.4], rotation: [0, 0, 0], scale: 0.8 } },
}
for (const [name, pl] of Object.entries(placementCases)) {
  const kp = kd.fromPlacements(clone(pl)),
    mp = my.fromPlacements(clone(pl))
  same(kp, mp, `fromPlacements(${name})`)
  same(kd.toPlacements(kp, clone(pl)), my.toPlacements(mp, clone(pl)), `toPlacements(${name})`)
  for (const part of ['head', 'body'])
    for (const v of [{ scale: 1.2, off: { x: 0.1, y: -0.2, z: 0.05 } }, { scale: -3, off: { x: 0, y: 0, z: 0 } }, { scale: 1, off: { x: 99, y: 0, z: 0 } }, { scale: NaN, off: { x: 0, y: 0, z: 0 } }, { scale: 1, off: { x: 0, y: 1e9, z: 0 } }])
      same(kd.clampPart(part, clone(v), clone(kp)), my.clampPart(part, clone(v), clone(mp)), `clampPart(${name}, ${part}, ${JSON.stringify(v)})`)
}
for (const t of [P.head, { position: [0, 0, 101], rotation: [0, 0, 0], scale: 1 }, { position: [0, 0, 0], rotation: [0, 0], scale: 1 }, { position: [0, 0, 0], rotation: [0, 0, 0], scale: 0 }, { position: [0, 0, 0], rotation: [0, 0, 0], scale: 100 }, null])
  both(() => kd.cleanPlacement(clone(t)), () => my.cleanPlacement(clone(t)), `cleanPlacement(${JSON.stringify(t)})`)
const tvCases = [{}, { visible: false, opacity: 150, scale: 3, y: -2, x: { front: 0.3, side: -4 }, base: 1.7 }, { opacity: 'x', scale: 0.7, base: 25 }, { x: { side: 0.02 } }, null, 5]
for (const v of tvCases) {
  both(() => kd.cleanThreeView(clone(v)), () => my.cleanThreeView(clone(v)), `cleanThreeView(${JSON.stringify(v)})`)
  both(() => kd.cleanThreeView(clone(v), kd.threeViewOf({ app: { threeView: { opacity: 70, base: 1.6, x: { front: 0.1, side: 0 } } } })), () => my.cleanThreeView(clone(v), my.threeViewOf({ opacity: 70, base: 1.6, x: { front: 0.1, side: 0 } })), `cleanThreeView over stored (${JSON.stringify(v)})`)
}
same(kd.threeViewOf({ app: { threeView: { opacity: 55 } } }), my.threeViewOf({ opacity: 55 }), 'threeViewOf')
same(kd.defaultThreeView(), my.defaultThreeView(), 'defaultThreeView')
say('data:', compared, 'values')

/* ---------- pictures ---------- */
const before0 = compared
for (const view of ['front', 'side', 'back']) {
  const p = sample.samplePicture(view)
  same(kib.characterRows(p.data, p.width, p.height), my.characterRows(p.data, p.width, p.height), `characterRows(${view})`)
}
{
  // An opaque picture on a plain background with an enclosed patch of the same colour (kept as the character).
  const w = 64, h = 96, data = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) data.set([236, 238, 240, 255], i * 4)
  for (let y = 20; y < 80; y++) for (let x = 20; x < 44; x++) data.set(x > 26 && x < 38 && y > 30 && y < 40 ? [236, 238, 240, 255] : [60, 40, 90, 255], (y * w + x) * 4)
  same(kib.characterRows(data, w, h), my.characterRows(data, w, h), 'characterRows(opaque)')
  same(kib.characterRows(new Uint8ClampedArray(w * h * 4), w, h), my.characterRows(new Uint8ClampedArray(w * h * 4), w, h), 'characterRows(empty)')
}
say('pictures:', compared - before0, 'values')

/* ---------- placement ---------- */
const before1 = compared
for (const [name, pl] of Object.entries(placementCases))
  for (const [k, t] of Object.entries(pl)) {
    const a = new THREE.Group(), b = new THREE.Group()
    kitPlace(a, clone(t))
    my.applyPlacement(b, clone(t))
    same(a.matrixWorld.elements, b.matrixWorld.elements, `applyPlacement(${name}.${k})`)
  }
say('placement:', compared - before1, 'values')

/* ---------- the two scenes: the kit's step and the Studio's ---------- */
const RECT = { x: 296, y: 40, w: 766, h: 664 }
const camera = new THREE.PerspectiveCamera(35, RECT.w / RECT.h, 0.01, 100)
camera.position.set(0.7, 1.45, 3.1)
camera.lookAt(0, 1.15, 0)
camera.updateMatrixWorld(true)
camera.updateProjectionMatrix()
const geos = Object.fromEntries(sample.SAMPLE_ROLES.map((r) => [r, sample.sampleGeometry(r)]))
function fitTree() {
  const root = new THREE.Group(), groups = {}
  for (const role of sample.SAMPLE_ROLES) {
    const g = new THREE.Group()
    g.userData.role = role
    // loadModel: normalization (scale 1, no offset), no source orientation.
    const normal = new THREE.Group()
    normal.add(new THREE.Mesh(geos[role], new THREE.MeshBasicMaterial()))
    g.add(normal)
    groups[role] = g
    root.add(g)
  }
  return { root, groups }
}
const saves = []
const kitStage = { scene: new THREE.Scene(), camera, rect: RECT, dark: true, isOrtho: false, height: 0, focus() {}, controls: { domElement: { style: {} } }, ...kitProject }
const W = { part: 'head', tvView: 'front', zoom3d: false }
const H = { E: { local: null, data: null }, W, ro: () => false, save: (k) => saves.push(k), render() {}, L: (a) => a }
K.setStage(kitStage)
K.setH(H)
/** A character opened on both sides from stored placements and three-view settings. */
function open(placements, threeView = null) {
  const k = fitTree(), m = fitTree()
  kitStage.scene.add(k.root)
  H.E.data = { placements: clone(placements) }
  H.E.local = { proportion: kd.fromPlacements(clone(placements)), threeView: kd.threeViewOf({ app: { threeView: clone(threeView) } }) }
  K.M.fit = { root: k.root, groups: k.groups, box: null, key: 'sample' }
  K.place()
  K.M.fit.rest = K.measureRest()
  const s = { root: m.root, groups: m.groups, placements: clone(placements), p: my.fromPlacements(clone(placements)), tv: my.threeViewOf(clone(threeView)) }
  my.placeParts(s.groups, s.root, s.p, s.placements)
  s.rest = my.measureRest(my.bodyPoints(s.groups.body), s.p.bodyScale)
  return s
}
const close = () => {
  kitStage.scene.remove(K.M.fit.root)
  for (const r of K.rulers() ?? []) r.g.removeFromParent()
}
const myDims = (s) => my.dimsOf(s.p, my.fitBox(s.root), my.headBox(s.groups), s.rest)
const myPlace = (s, p) => {
  s.p = p
  my.placeParts(s.groups, s.root, s.p, s.placements)
}
const kitP = () => H.E.local.proportion

/* ---------- measure, frames, guides ---------- */
const before2 = compared
const pictures = Object.fromEntries(['front', 'side', 'back'].map((v) => {
  const p = sample.samplePicture(v), rows = kib.characterRows(p.data, p.width, p.height)
  return [v, { frame: { top: rows.top / p.height, bottom: rows.bottom / p.height }, aspect: p.width / p.height }]
}))
const tvMesh = () => new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true }))
const flatCams = {}
K.setViews({ addView: (name, f) => (flatCams[name] = f(name)) })
K.makeViews()
for (const [name, pl] of Object.entries({ sample: P, rotated: placementCases.rotated, moved: placementCases.moved })) {
  const s = open(pl)
  same(K.M.fit.rest && { sh: K.M.fit.rest.sh, leg: K.M.fit.rest.leg, lo: K.M.fit.rest.lo }, s.rest && { sh: s.rest.sh, leg: s.rest.leg, lo: s.rest.lo }, `measureRest(${name})`)
  const kdims = K.dims(), mdims = myDims(s)
  same(kdims, mdims, `dims(${name})`)
  const kbox = K.fitBox(), mbox = my.fitBox(s.root)
  same({ min: vec(kbox.min), max: vec(kbox.max) }, { min: vec(mbox.min), max: vec(mbox.max) }, `box(${name})`)
  // The first frame: rulers placed and built, the guides' base saved once.
  saves.length = 0
  K.frame(0)
  same(H.E.local.threeView.base, my.baseOf(mdims), `threeView.base(${name})`)
  assert.deepEqual(saves, ['threeView'], 'the kit saves the base once')
  s.tv = { ...s.tv, base: my.baseOf(mdims) }
  const [rf, rs] = K.rulers(), spots = my.rulerSpots(mbox, s.p.bodyOff.y)
  same({ x: rf.g.position.x, y: rf.g.position.y, z: rf.g.position.z, rotationY: rf.g.rotation.y }, spots.front, `front ruler(${name})`)
  same({ x: rs.g.position.x, y: rs.g.position.y, z: rs.g.position.z, rotationY: rs.g.rotation.y }, spots.side, `side ruler(${name})`)
  const marks = my.rulerMarks(mdims.h).marks
  const ticks = rf.g.children.filter((c) => !c.material.map).slice(3).map((c) => c.position.y)
  same(ticks, marks.map((m) => m.v), `ruler ticks(${name})`)
  same(rf.g.children.filter((c) => c.material.map).map((c) => c.position.y), marks.filter((m) => m.label).map((m) => m.v), `ruler numbers(${name})`)
  // The front and side frames.
  for (const [view, side] of [['efront', false], ['eside', true]])
    for (const r of [{ w: 214, h: 289 }, { w: 300, h: 300 }]) {
      flatCams[view].update(r)
      const mc = my.flatCamera(new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 50), side, mdims, r.w / r.h, s.p.bodyOff.y)
      const kc = flatCams[view].cam
      same([kc.left, kc.right, kc.top, kc.bottom, ...kc.position.toArray(), ...kc.quaternion.toArray()], [mc.left, mc.right, mc.top, mc.bottom, ...mc.position.toArray(), ...mc.quaternion.toArray()], `${view} camera(${name}, ${r.w}x${r.h})`)
    }
  // The guides, in the two frames and from behind and the other side, with several settings.
  for (const tv of [s.tv, { ...s.tv, scale: 1.1, y: -0.02, x: { front: 0.03, side: -0.01 }, opacity: 70 }, { ...s.tv, base: null }, { ...s.tv, visible: false }])
    for (const pics of [['front', 'side', 'back'], ['front']]) {
      K.M.tv = Object.fromEntries(pics.map((v) => [v, { ...pictures[v], mesh: tvMesh() }]))
      H.E.local.threeView = clone(tv)
      for (const dir of [[0, 0, -1], [-1, 0, 0], [1, 0, 0], [0, 0, 1], [0.3, -0.2, -0.9]]) {
        const cam = new THREE.PerspectiveCamera()
        cam.lookAt(...dir)
        cam.updateMatrixWorld(true)
        K.placeGuides(cam)
        const shownKit = Object.entries(K.M.tv).find(([, e]) => e.mesh.visible)
        const d = cam.getWorldDirection(new THREE.Vector3())
        const pose = my.guidePose(d, tv, mbox, s.p.bodyOff.y, Object.fromEntries(pics.map((v) => [v, pictures[v]])))
        const what = `guide(${name}, ${JSON.stringify(tv)}, ${pics}, ${dir})`
        assert.equal(!!pose, !!shownKit, what + ': shown')
        if (!pose) continue
        const m = shownKit[1].mesh
        same({ picture: shownKit[0], position: vec(m.position), rotationY: m.rotation.y, scale: { x: m.scale.x, y: m.scale.y }, opacity: m.material.opacity }, pose, what)
      }
    }
  K.M.tv = {}
  close()
}
say('measure, frames, guides:', compared - before2, 'values')

/* ---------- gizmo ---------- */
const before3 = compared
const AX = Object.fromEntries(my.AXES.map(([k, , dir]) => [k, dir]))
function kitGizmo(part) {
  const g = Object.create(PartGizmo.prototype)
  Object.assign(g, { stage: kitStage, ray: new THREE.Raycaster(), group: new THREE.Group(), part: K.PARTS[part], on: true, parts: [], onHover() {} })
  g.group.position.copy(g.part.anchor())
  return g
}
const myAnchor = (s, part) => (part === 'head' ? my.headBox(s.groups).getCenter(new THREE.Vector3()) : new THREE.Vector3(s.p.bodyOff.x, s.p.bodyOff.y, s.p.bodyOff.z))
const PATHS = { x: [[12, 0], [30, -6], [-18, 4]], y: [[0, 14], [-10, 30], [5, -12]], z: [[0, -16], [3, -42], [-2, 25]], s: [[20, 0], [55, 10], [-30, -5]], free: [[14, -9], [-26, 31], [40, 2]] }
const PRESS = { x: [40, 5], y: [-12, 18], z: [2, -50], s: [80, 0], free: [1, -1] }
for (const name of ['sample', 'moved'])
  for (const part of ['head', 'body']) {
    const s = open(placementCases[name])
    W.part = part
    for (const key of ['x', 'y', 'z', 's', 'free']) {
      const g = kitGizmo(part)
      const o = myAnchor(s, part)
      same(vec(g.group.position), vec(o), `anchor(${name}, ${part})`)
      const c = my.toScreen(o, camera, RECT), press = { clientX: c.x + PRESS[key][0], clientY: c.y + PRESS[key][1] }
      g.start({ key, dir: AX[key] ?? undefined }, press)
      const now = part === 'head' ? { scale: s.p.headScale, off: s.p.headOff } : { scale: s.p.bodyScale, off: s.p.bodyOff }
      const d = my.dragStart(key, AX[key] ?? null, press.clientX, press.clientY, o, now, camera, RECT)
      const was = clone(s.p)
      for (const [dx, dy] of PATHS[key]) {
        const e = { clientX: press.clientX + dx, clientY: press.clientY + dy }
        g.move(e)
        myPlace(s, my.withPart(s.p, part, my.dragMove(d, e.clientX, e.clientY, camera, RECT)))
        same(clone(kitP()), s.p, `drag ${key} (${name}, ${part}, ${dx},${dy})`)
      }
      same(K.dims(), myDims(s), `dims after drag ${key} (${name}, ${part})`)
      assert.notDeepEqual(s.p, was, `the drag ${key} (${name}, ${part}) changed nothing`)
    }
    close()
  }
say('gizmo:', compared - before3, 'values')

/* ---------- numbers and Về mặc định ---------- */
const before4 = compared
{
  const s = open(P)
  const typed = [['head', 's', 112], ['head', 'x', 1.5], ['head', 'y', -2.25], ['head', 'z', 0.75], ['body', 'h', 170], ['body', 's', 95], ['body', 'z', -3], ['body', 'y', 4], ['head', 'h', 182.5], ['body', 'x', 'abc'], ['head', 's', -40], ['body', 'y', 2000]]
  for (const [part, key, value] of typed) {
    W.part = part
    K.input({ dataset: { enum: key }, value: String(value) })
    const e = my.numberEdit(s.p, part, key, parseFloat(String(value)), myDims(s))
    if (e) myPlace(s, my.withPart(s.p, e.part, e))
    same(clone(kitP()), s.p, `number ${part}.${key} = ${value}`)
    same(K.dims(), myDims(s), `dims after ${part}.${key}`)
    for (const k of ['h', 's', 'x', 'y', 'z']) {
      const sc = part === 'body' ? kitP().bodyScale : kitP().headScale, off = part === 'body' ? kitP().bodyOff : kitP().headOff, dd = K.dims()
      same(k === 's' ? String(Math.round(sc * 100)) : k === 'h' ? (dd ? (dd.h * 100).toFixed(1) : '') : (off[k] * 100).toFixed(1), my.shown(s.p, part, k, myDims(s)), `box ${k} after ${part}.${key}`)
    }
  }
  for (const part of ['head', 'body']) {
    W.part = part
    K.ACT.eReset()
    K.place()
    myPlace(s, my.resetPart(s.p, part))
    same(clone(kitP()), s.p, `Về mặc định (${part})`)
    same(K.dims(), myDims(s), `dims after Về mặc định (${part})`)
  }
  close()
}
say('numbers:', compared - before4, 'values')

/* ---------- guides ---------- */
const before5 = compared
{
  const s = open(P, { opacity: 30, base: 1.75 })
  const out = { textContent: '' }
  const moves = [['scale', 110, 'front'], ['y', -1.5, 'front'], ['x', 2, 'front'], ['x', -3.5, 'side'], ['opacity', 65, 'side'], ['scale', 250, 'side'], ['y', 400, 'front']]
  for (const [key, value, view] of moves) {
    W.tvView = view
    if (key === 'opacity') K.input({ dataset: { etvop: '' }, value: String(value), nextElementSibling: out })
    else K.input({ dataset: { etvs: key }, value: String(value), nextElementSibling: out })
    s.tv = my.guideEdit(s.tv, key, value, view)
    same(clone(H.E.local.threeView), s.tv, `three-view ${key} ${value} (${view})`)
  }
  K.ACT.eTv()
  s.tv = { ...s.tv, visible: !s.tv.visible }
  same(clone(H.E.local.threeView), s.tv, 'three-view on and off')
  K.ACT.eTvReset()
  s.tv = my.guideReset(s.tv)
  same(clone(H.E.local.threeView), s.tv, 'three-view Về mặc định')
  close()
}
say('guides:', compared - before5, 'values')

/* ---------- saved: the server's store against the mock's ---------- */
const before6 = compared
{
  // What the gizmo, the numbers and the guides left, each sent as the step sends it.
  const stored = { placements: clone(P), threeView: { opacity: 30 } }
  const m = mock.mockProportion()
  m.threeView = { opacity: 30 }
  const sends = [
    { proportion: { bodyScale: 1.08, bodyOff: { x: 0.01, y: 0.02, z: -0.03 }, headScale: 0.93, headOff: { x: 0.004, y: -0.05, z: 0.012 } } },
    { threeView: { visible: true, opacity: 65, scale: 1.1, y: -0.015, x: { front: 0.02, side: -0.035 }, base: 1.7901 } },
    { proportion: { bodyScale: 2.5, bodyOff: { x: 9, y: -9.5, z: 10 }, headScale: 3, headOff: { x: -10, y: 10, z: 0 } } },
    { proportion: { bodyScale: 0, bodyOff: { x: 0, y: 0, z: 0 }, headScale: 1, headOff: { x: 0, y: 0, z: 0 } } },
    { proportion: { bodyScale: 1, bodyOff: { x: 10.5, y: 0, z: 0 }, headScale: 1, headOff: { x: 0, y: 0, z: 0 } } },
    { proportion: { bodyScale: 1, bodyOff: { x: 0, y: 0 }, headScale: 1, headOff: { x: 0, y: 0, z: 0 } } },
    { threeView: { scale: 9, opacity: -5, base: 40 } },
    { threeView: 'none', proportion: { bodyScale: 1, bodyOff: { x: 0, y: 0, z: 0 }, headScale: 1, headOff: { x: 0, y: 0, z: 0 } } },
    { proportion: { bodyScale: 1, bodyOff: { x: 0, y: 0, z: 0 }, headScale: 1, headOff: { x: 0, y: 0, z: 0 } } },
  ]
  for (const body of sends) {
    // The kit's PATCH, in its order: the check, then (in one update) the three-view settings and the placements.
    let kitError = null
    try {
      if ('proportion' in body) kitCheck(clone(body))
      const next = { ...stored, placements: clone(stored.placements) }
      if ('threeView' in body) next.threeView = kd.cleanThreeView(clone(body.threeView), kd.threeViewOf({ app: { threeView: stored.threeView } }))
      if ('proportion' in body) {
        const pl = kd.toPlacements(body.proportion, next.placements)
        for (const k of ['head', 'body', 'hair']) next.placements[k] = kd.cleanPlacement(pl[k])
      }
      Object.assign(stored, next)
    } catch (e) {
      kitError = e.message
    }
    const myError = mock.patchProportion(m, clone(body), true)
    assert.equal(!!myError, !!kitError, `PATCH ${JSON.stringify(body)}: kit ${kitError ?? 'stores'}, mock ${myError ?? 'stores'}`)
    same(stored.placements, m.placements, `stored placements after ${JSON.stringify(body)}`)
    same(kd.threeViewOf({ app: { threeView: stored.threeView } }), my.threeViewOf(m.threeView), `stored threeView after ${JSON.stringify(body)}`)
    const read = mock.proportionEarly(m, true)
    same(kd.fromPlacements(stored.placements), read.proportion, `read back after ${JSON.stringify(body)}`)
    same(kd.threeViewOf({ app: { threeView: stored.threeView } }), read.threeView, `read back threeView after ${JSON.stringify(body)}`)
  }
  // Before the assembly the kit refuses a proportion and stores nothing.
  const m2 = mock.mockProportion()
  assert(mock.patchProportion(m2, { proportion: kd.fromPlacements(P), threeView: { opacity: 10 } }, false), 'the mock stores a proportion before the assembly')
  assert.equal(m2.threeView, null, 'a refused PATCH stored the three-view settings')
}
say('saved:', compared - before6, 'values')

say(`passed: ${compared} values equal to the kit's (largest gap ${worst.toExponential(2)} m)`)
