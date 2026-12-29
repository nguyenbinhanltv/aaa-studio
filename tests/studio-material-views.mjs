// Offline render probe for the material hooks. No project, network, user model or game session.
// node tests/studio-material-views.mjs [--webgpu]
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { build } from 'esbuild'
import { launch } from './lib/studio-page.mjs'

const js = async (contents) => (await build({ stdin: { contents, resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'iife', platform: 'browser', write: false, logLevel: 'error',
  define: { 'import.meta.env': '{}' } })).outputFiles[0].text

function check(compare) {
  const { T, MToonMaterial, accent, supported, eyeProfile, eyePose, releaseEyes } = window.study
  const renderer = new T.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true })
  const gl = renderer.getContext()
  renderer.setClearColor(0x00ff00)
  const scene = new T.Scene()
  scene.add(new T.AmbientLight(0xffffff, Math.PI))
  const camera = new T.PerspectiveCamera(35, 16 / 9, 0.01, 20)
  const geo = new T.SphereGeometry(0.55, 128, 96)
  const profile = { role: 'cloth', mask: 'material', u: 50, v: 50, radius: 50,
    shade: 0, gloss: 0, rim: 0, line: 4, profile: 50, back: 10 }
  function actor() {
    const root = new T.Group()
    const base = new MToonMaterial({ color: new T.Color(0x777777) })
    const line = new MToonMaterial({ side: T.BackSide, isOutline: true,
      outlineWidthMode: 'screenCoordinates', outlineWidthFactor: 0.001, outlineColorFactor: new T.Color(0, 0, 0) })
    const outline = new T.Mesh(geo, line)
    root.add(new T.Mesh(geo, base), outline)
    scene.add(root)
    if (!supported(base) || !supported(line)) throw Error('the MToon variant no longer matches')
    let blink = 0
    const vrm = { scene: root, meta: { metaVersion: '1' }, humanoid: { getNormalizedBoneNode: () => root },
      lookAt: { yaw: 0, pitch: 0 }, expressionManager: { getExpression: (name) => name === 'blink',
        getExpressionTrackName: name => 'EXP_' + name + '.weight', getValue: () => blink, setValue: (_, v) => { blink = v } } }
    const change = [accent(base, vrm), accent(line, vrm)]
    return { root, outline, vrm, read: () => [blink, vrm.lookAt.yaw, vrm.lookAt.pitch],
      set(p) { for (const put of change) put(p) }, dispose() { base.dispose(); line.dispose() } }
  }
  const a = actor(), b = actor()
  b.root.visible = false
  a.set(profile)
  const view = (angle = 0) => {
    camera.position.set(3 * Math.sin(angle), 0, 3 * Math.cos(angle))
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
  }
  const scan = (w, h) => {
    const data = new Uint8Array(w * 4)
    gl.readPixels(0, h / 2, w, 1, gl.RGBA, gl.UNSIGNED_BYTE, data)
    const green = i => data[4*i+1] > 245 && data[4*i] < 10 && data[4*i+2] < 10
    let first = 0, last = w - 1
    while (first < w && green(first)) first++
    while (last >= 0 && green(last)) last--
    if (first > last || first < 8) throw Error('missing reference silhouette')
    return { first, last, red: data[Math.floor(w / 2) * 4] }
  }
  const lines = []
  for (const [size, dpr, split] of [[1080, 1, 1], [1080, 1, 2], [1080, 2, 1], [2160, 1, 2]]) {
    const width = Math.round(size * 16 / 9) / split
    renderer.setPixelRatio(dpr)
    renderer.setSize(width * split, size, false)
    renderer.setViewport(0, 0, width, size)
    camera.aspect = width / size
    for (const line of [1, 4, 8]) {
      a.set({ ...profile, line })
      a.outline.visible = false
      view()
      const one = scan(width * dpr, size * dpr)
      a.outline.visible = true
      view()
      const both = scan(width * dpr, size * dpr)
      lines.push({ size, dpr, split, line, left: one.first - both.first, right: both.last - one.last })
    }
  }
  renderer.setPixelRatio(1)
  renderer.setSize(480, 480, false)
  renderer.setViewport(0, 0, 480, 480)
  camera.aspect = 1
  const sample = (who, yaw) => {
    a.root.visible = who === a
    b.root.visible = who === b
    view(yaw)
    return scan(480,480).red
  }
  a.set({ ...profile, role: 'eye', shade: 65, gloss: 100 })
  b.set({ ...profile, role: 'skin', shade: -55 })
  const front = sample(a, 0), back = sample(a, Math.PI), side = sample(a, Math.PI / 2)
  const another = sample(b, 0), again = sample(a, 0)
  a.set()
  const original = sample(a, 0)
  a.set({ ...profile, role: 'metal', shade: 100, mask: 'red' })
  const missing = sample(a, 0)
  const link = gl.linkProgram
  let links = 0
  gl.linkProgram = function (...args) { links++; return link.apply(this, args) }
  try {
    for (const role of ['skin','cloth','hair','metal','eye']) for (let frame = 0; frame < 10; frame++) {
      a.set({ ...profile, role, gloss: frame * 10, rim: 100 - frame * 10 })
      view(Math.PI * frame / 10)
    }
  } finally { gl.linkProgram = link }
  const blink = { ...profile, role: 'eye', blink: 100, gaze: 90 }
  const clip = { duration: 3, tracks: [] }
  eyeProfile(a.vrm, [blink])
  const move = (frame, take = clip) => {
    releaseEyes(a.vrm)
    eyePose(a.vrm, take, frame / 60)
    return a.read()
  }
  const lid = move(68), last = move(180), replay = move(68)
  const keyed = move(68, { ...clip, tracks: [{ name: 'EXP_blink.weight' }, { name: 'LeftEye.quaternion' }] })
  releaseEyes(a.vrm)
  if (compare) {
    const settings = { ...profile, role: 'metal', shade: 37, gloss: 52, rim: 21, line: 0 }
    a.set(settings)
    a.outline.visible = false
    const views = [0, Math.PI / 4, Math.PI / 2, Math.PI].map(yaw => {
      sample(a, yaw)
      return { yaw, expected: renderer.domElement.toDataURL() }
    })
    window.comparison = { views, settings, size: 480, radius: 0.55, distance: 3, colour: 0x777777 }
  }
  a.dispose()
  b.dispose()
  geo.dispose()
  renderer.dispose()
  return { lines, front, back, side, another, again, original, missing, links, lid, last, replay, keyed, neutral: b.read() }
}

const browser = await launch()
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.stack || e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 1500)) })
  await page.route('**/*', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Material QA</title>' }))
  await page.goto('http://127.0.0.1/')
  await page.addScriptTag({ content: await js(`
    import * as T from 'three'
    import { MToonMaterial } from '@pixiv/three-vrm'
    import { accent, supported } from './apps/studio/characters/stylize'
    import { eyeProfile, eyePose, releaseEyes } from './apps/studio/characters/eyelids'
    window.study = { T, MToonMaterial, accent, supported, eyeProfile, eyePose, releaseEyes }
  `) })
  assert.deepEqual(errors, [])
  const compare = process.argv.includes('--webgpu')
  const view = await page.evaluate(check, compare)
  console.log('[material-views]', JSON.stringify(view))
  assert.deepEqual(errors, [])
  for (const { line, left, right } of view.lines) assert.ok(Math.max(Math.abs(left-line), Math.abs(right-line)) <= 1)
  assert.equal(view.links, 0)
  assert.equal(view.front, view.again)
  assert.equal(view.original, view.missing)
  assert.equal(view.back, view.original)
  assert.equal(view.side, view.original)
  assert.ok(view.front > view.original && view.another < view.original)
  assert.deepEqual(view.lid, view.replay)
  assert.ok(view.lid[0] >= 0.99 && Math.abs(view.lid[1]) > 1)
  for (const key of ['last', 'keyed', 'neutral']) assert.ok(view[key].every(n => Math.abs(n) < 1e-9))
  if (compare) {
    await page.addScriptTag({ content: await js("import { trial } from './tests/lib/material-gpu.mjs'; window.trial = trial") })
    const { image, ...report } = await page.evaluate(() => window.trial(window.comparison))
    console.log('[webgpu]', JSON.stringify(report))
    assert.deepEqual(errors, [])
    if (!report.skipped) {
      await mkdir('work/material-views', { recursive: true })
      await writeFile('work/material-views/metal.png', Buffer.from(image.split(',')[1], 'base64'))
      await writeFile('work/material-views/metal.json', JSON.stringify(report, null, 2))
      for (const view of report.results) {
        assert.ok(view.overlap > 50000 && view.iou >= 0.995 && view.mean <= 1)
      }
    }
  }
} finally { await browser.close() }
