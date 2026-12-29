// How large each effect of the VFX library is, in metres, as it stands on an item at scale 1: `size` in
// tools/studio/vfx-size.json, which contents.mjs puts into a project's contents. An agent that places one tells the user, so
// nobody guesses that it is too large (docs/planning/agent-access.md, AX10). No build is needed.
//   bash tools/test/queued.sh node tools/studio/vfx-size.mjs [--write] [--only <id,id>] [--moments]
// Each is built as the Studio's scene builds it (adapters/vendor.ts with `placed`) and drawn alone, from the front and from
// above, at 24 moments of its length, before grey: dark smoke counts as light does. A picture is as large as what holds
// 98 in 100 parts of all that differs from the grey, so a few sparks do not make it larger. Of the moments that show
// something, the middle one is its size, wide and high; the largest is told too where it is more than half as large again.
// Without --write: exit 1 when an effect differs by more than a quarter from the file (some draw by chance), or is
// missing there.
import http from 'node:http'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join, posix } from 'node:path'
import { build } from 'esbuild'
import spells from '../../packages/vfx/spells/catalog.json' with { type: 'json' }
import { launch } from '../../tests/lib/studio-page.mjs'
import { eteruCatalog, vendorCatalog } from '../vite-vfx-vendor.ts'

const args = process.argv.slice(2), WRITE = args.includes('--write'), only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null
const FILE = 'tools/studio/vfx-size.json', PAGES = 3
const eteru = eteruCatalog(), games = vendorCatalog()
const all = [...games.assets.map((e) => ({ ...e, from: '00gamedevs' })), ...eteru.assets.map((e) => ({ ...e, from: 'eteru' })), ...spells.map((e) => ({ ...e, from: 'studio', seconds: e.frames / 60 }))]
const { ok } = JSON.parse(readFileSync('tools/studio/vfx-scene-ok.json', 'utf8'))
const wanted = all.filter((e) => ok.includes(e.id) && (!only || only.includes(e.id)))

const adapters = await build({
  stdin: { contents: "export { vendorSource } from './apps/studio/vfx/adapters/vendor.ts'; export { eteruSource } from './apps/studio/vfx/adapters/eteru.ts'; export { studioSource } from './apps/studio/vfx/adapters/studio.ts'", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', write: false, external: ['three', 'three/addons/*'],
})
const js = 'text/javascript'
const files = {
  '/': ['text/html', '<!doctype html><link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><canvas></canvas>'],
  '/adapters.js': [js, adapters.outputFiles[0].text],
  '/eteru.mjs': [js, eteru.served['effect.mjs'].body],
  '/presets.json': ['application/json', eteru.served['presets.json'].body],
}
const server = http.createServer((q, r) => {
  const path = posix.normalize(q.url.split('?')[0].replaceAll('\\', '/'))
  const at = path.startsWith('/three/') ? join('node_modules', path) : path.startsWith('/games/') ? join('vendor/00gamedevs', path.slice(7)) : ''
  const f = files[path] ?? (extname(at) === '.js' && existsSync(at) ? [js, readFileSync(at)] : undefined)
  r.writeHead(f ? 200 : 404, { 'content-type': f?.[0] ?? 'text/plain' })
  r.end(f?.[1])
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))

/** In the page: the sizes of one effect at its moments. */
async function measure(entry) {
  const T = await import('three'), { vendorSource, eteruSource, studioSource } = await import('/adapters.js')
  const PIXELS = 256, FOV = 20, GREY = 0.18
  const it = (window.kit ??= (() => {
    const gl = new T.WebGLRenderer({ canvas: document.querySelector('canvas') })
    gl.setPixelRatio(1)
    gl.setSize(PIXELS, PIXELS, false)
    return { gl, target: new T.WebGLRenderTarget(PIXELS, PIXELS, { type: T.FloatType }), pixels: new Float32Array(PIXELS * PIXELS * 4) }
  })())
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, 0.1, 2000), origin = new T.Vector3()
  scene.background = new T.Color().setRGB(GREY, GREY, GREY, T.LinearSRGBColorSpace)
  let scale0 = 1
  const placed = {
    origin, ground: () => true, blade: () => false,
    after(group) {
      group.position.copy(origin)
      group.scale.setScalar(scale0)
      group.traverse((o) => o.isLight && (o.visible = false))
      group.updateMatrixWorld(true)
    },
  }
  const src = entry.from === 'studio'
    ? studioSource(entry, scene, it.gl, camera, () => {}, placed)
    : entry.from === 'eteru'
    ? eteruSource(entry, await import('/eteru.mjs'), (window.presets ??= await (await fetch('/presets.json')).json())[entry.preset], {}, scene, it.gl, camera, () => {}, placed)
    : vendorSource(entry, (await import(`/games/${entry.id}.js`)).default, scene, it.gl, camera, () => {}, placed)
  scale0 = src.root.scale.x
  /** What holds 98 in 100 parts of the difference along one side of the picture: how wide, and whether it meets the edge. */
  const span = (sums, total) => {
    let from = 0, to = sums.length - 1
    for (let n = sums[0]; n < total * 0.01; n += sums[++from]);
    for (let n = sums[to]; n < total * 0.01; n += sums[--to]);
    return { wide: to - from + 1, cut: from < 2 || to > sums.length - 3 }
  }
  const look = (above, cover) => {
    const far = cover / 2 / Math.tan((FOV * Math.PI) / 360)
    camera.position.set(0, above ? far : 0, above ? 0 : far)
    camera.up.set(0, above ? 0 : 1, above ? -1 : 0)
    camera.far = far * 4
    camera.near = far / 100
    camera.updateProjectionMatrix()
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld(true)
    it.gl.setRenderTarget(it.target)
    it.gl.render(scene, camera)
    it.gl.readRenderTargetPixels(it.target, 0, 0, PIXELS, PIXELS, it.pixels)
    it.gl.setRenderTarget(null)
    const x = new Float64Array(PIXELS), y = new Float64Array(PIXELS)
    let total = 0
    for (let i = 0; i < PIXELS * PIXELS; i++) {
      const d = Math.min(1, Math.max(...[0, 1, 2].map((k) => Math.abs(it.pixels[i * 4 + k] - GREY))))
      if (!(d > 0.03)) continue
      x[i % PIXELS] += d
      y[Math.floor(i / PIXELS)] += d
      total += d
    }
    if (!total) return null
    const w = span(x, total), h = span(y, total), m = cover / PIXELS
    return { wide: w.wide * m, high: h.wide * m, cut: w.cut || h.cut, small: Math.max(w.wide, h.wide) < PIXELS / 5, seen: total * m * m }
  }
  const moments = []
  let cover = 8
  const N = 24
  for (let k = 0; k < N; k++) {
    src.pose(((k + 0.5) / N) * src.duration)
    const from = (above) => {
      for (let tries = 0; ; tries++) {
        const got = look(above, cover)
        if (!got || tries > 8) return got
        if (got.cut && cover < 512) cover *= 2
        else if (got.small && cover > 1) cover /= 2
        else return got
      }
    }
    const [front, above] = [from(false), from(true)]
    if (front || above) moments.push({ wide: Math.max(front?.wide ?? 0, above?.wide ?? 0, above?.high ?? 0), high: front?.high ?? 0, seen: Math.max(front?.seen ?? 0, above?.seen ?? 0) })
    if (k % 6 === 5) await new Promise((r) => setTimeout(r))
  }
  src.dispose()
  return moments
}

const browser = await launch()
const found = {}, failed = []
try {
  const rest = [...wanted]
  await Promise.all(Array.from({ length: PAGES }, async () => {
    const page = await browser.newPage()
    await page.goto(`http://127.0.0.1:${server.address().port}/`)
    for (let e; (e = rest.shift()); ) {
      try {
        const moments = await page.evaluate(measure, e)
        // What is all but gone, at its beginning or its end, has no say.
        const most = Math.max(...moments.map((m) => m.seen)), shown = moments.filter((m) => m.seen > most * 0.02)
        // Fog that only shows where something stands in it has no size of its own.
        if (!shown.length) { console.log(`${e.id}: nothing to see where it is alone`); continue }
        const middle = (k) => shown.map((m) => m[k]).sort((a, b) => a - b)[shown.length >> 1], top = (k) => Math.max(...shown.map((m) => m[k]))
        const round = (x) => +(x < 1 ? x.toFixed(2) : x.toFixed(1))
        const size = [middle('wide'), middle('high')].map(round), largest = [top('wide'), top('high')].map(round)
        found[e.id] = { size, ...(largest.some((x, i) => x > Math.max(size[i], 0.2) * 1.5) && { largest }) }
        if (args.includes('--moments')) console.log(e.id.padEnd(34), shown.map((m) => `${round(m.wide)}x${round(m.high)}`).join(' '))
      } catch (err) {
        failed.push(`${e.id}: ${err.message.split('\n')[0]}`)
      }
    }
    await page.close()
  }))
} finally {
  await browser.close()
  server.close()
}
for (const f of failed) console.error('FAILED', f)
const was = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : { sizes: {} }
const sizes = Object.fromEntries(all.flatMap(({ id }) => (found[id] ?? (only && ok.includes(id) && was.sizes[id]) ? [[id, found[id] ?? was.sizes[id]]] : [])))
const apart = (a, b) => !b || ['size', 'largest'].some((k) => !!a[k] !== !!b[k] || a[k]?.some((x, i) => Math.abs(x - b[k][i]) > 0.25 * Math.max(x, b[k][i], 0.5)))
const other = Object.keys(found).filter((id) => apart(found[id], was.sizes[id]))
if (WRITE) {
  const about = 'How large each effect is that may stand in the Studio scene, in metres at scale 1, wide and high: most of its time, and at its largest where that is much more. Written by tools/studio/vfx-size.mjs; tools/studio/contents.mjs puts it into the contents of a project.'
  writeFileSync(FILE, `{\n "about": ${JSON.stringify(about)},\n "sizes": {\n${Object.entries(sizes).map(([id, s]) => `  ${JSON.stringify(id)}: ${JSON.stringify(s)}`).join(',\n')}\n }\n}\n`)
}
console.log(`vfx-size: ${Object.keys(found).length} of ${wanted.length} measured, ${WRITE ? 'written to ' + FILE : `${other.length} differ from ${FILE}`}`)
if (!WRITE) for (const id of other.slice(0, 20)) console.log(' ', id, JSON.stringify(found[id]), 'was', JSON.stringify(was.sizes[id]))
process.exit(failed.length || (!WRITE && other.length) ? 1 : 0)
