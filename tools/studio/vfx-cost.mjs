// What each Eteru effect of the VFX library costs the GPU, watched as close as a fight is (docs/planning/vfx-library.md):
// 1920 x 1080, four samples, the camera 7 m away, the effect alone, at 16 moments of its length. No build is needed.
//   LOCK_EXCLUSIVE=1 LOCK_NAME=<x> bash tools/test/queued.sh node tools/test/step.mjs --timeout 240 -- node tools/studio/vfx-cost.mjs [--write] [--only <id,id>] [--all-details] [--moments]
// The GPU changes its clock as it likes, and the same picture then takes up to three times as long. So each picture of the effect
// is timed together with one of the empty scene right after it, which meets the same clock: the effect costs their difference as
// a share of the empty one, times what the empty one takes at the full clock (the quickest of many at the start). Of 24
// such pairs a moment, taken in turn, the middle one is kept. Two runs agree within about a quarter. --write puts the middle and the highest of the 16 moments into
// vendor/eteru/manifest.json (`gpu`, ms; `sceneGpu` at the detail level the Studio's scene uses). An effect over 2 ms is
// measured at its engine's lower detail levels too (--all-details: every one). --moments prints all 16.
import http from 'node:http'
import { readFileSync, writeFileSync } from 'node:fs'
import { launch } from '../../tests/lib/studio-page.mjs'
import { eteruCatalog } from '../vite-vfx-vendor.ts'

const args = process.argv.slice(2), only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null
const FILE = 'vendor/eteru/manifest.json', LIMIT = 2
const { served, assets } = eteruCatalog()
const presets = JSON.parse(served['presets.json'].body)
const files = {
  '/': ['text/html', '<!doctype html><link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/three.module.js"}}</script><body style="margin:0;background:#000"><canvas width=1920 height=1080 style="width:1280px"></canvas>'],
  '/effect.mjs': ['text/javascript', served['effect.mjs'].body],
  '/three.module.js': ['text/javascript', readFileSync('node_modules/three/build/three.module.js')],
  '/three.core.js': ['text/javascript', readFileSync('node_modules/three/build/three.core.js')],
}
const server = http.createServer((q, r) => { const f = files[q.url.split('?')[0]]; r.writeHead(f ? 200 : 404, { 'content-type': f?.[0] ?? 'text/plain' }); r.end(f?.[1]) })
await new Promise((r) => server.listen(14246, '127.0.0.1', r))
const browser = await launch()
const manifest = JSON.parse(readFileSync(FILE, 'utf8'))
let failed = false
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', (e) => ((failed = true), console.error('FAILED', e.message)))
  await page.goto('http://127.0.0.1:14246/')
  await page.evaluate(async () => {
    const T = await import('three'), E = await import('/effect.mjs')
    const gl = new T.WebGLRenderer({ canvas: document.querySelector('canvas'), antialias: true })
    gl.setPixelRatio(1)
    gl.setSize(1920, 1080, false)
    const c = gl.getContext(), ext = c.getExtension('EXT_disjoint_timer_query_webgl2')
    if (!ext) throw Error('no timer query in this browser')
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(42, 16 / 9, 0.07, 400)
    scene.background = new T.Color(0x070b14)
    camera.position.set(3, 2.4, 6.5)
    camera.lookAt(0, 1.3, 0)
    const target = new T.WebGLRenderTarget(1920, 1080, { type: T.HalfFloatType, samples: 4 })
    // The next turn of the page's loop: a message, which unlike a frame waits for no screen and unlike a timer for no 4 ms.
    const line = new MessageChannel(), waiting = []
    line.port1.onmessage = () => waiting.shift()()
    const turn = () => new Promise((r) => { waiting.push(r); line.port2.postMessage(0) })
    const middle = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)]
    const open = []
    const take = () => {
      while (open.length && c.getQueryParameter(open[0].q, c.QUERY_RESULT_AVAILABLE)) {
        const { q, done } = open.shift()
        done(c.getParameter(ext.GPU_DISJOINT_EXT) ? NaN : c.getQueryParameter(q, c.QUERY_RESULT) / 1e6)
        c.deleteQuery(q)
      }
    }
    /** Draw the scene as it stands; its GPU time in ms goes to `done`. */
    const timed = async (pose, done) => {
      do { await turn(); take() } while (open.length)
      pose()
      const q = c.createQuery()
      c.beginQuery(ext.TIME_ELAPSED_EXT, q)
      gl.setRenderTarget(target)
      gl.render(scene, camera)
      gl.setRenderTarget(null)
      c.endQuery(ext.TIME_ELAPSED_EXT)
      open.push({ q, done })
    }
    const settle = async () => { for (const end = performance.now() + 3000; open.length && performance.now() < end; ) await turn(), take() }
    let best = Infinity
    for (let i = 0; i < 600; i++) await timed(() => {}, (x) => (best = Math.min(best, x || Infinity)))
    await settle()
    window.empty = +best.toFixed(2)
    window.cost = async (s, detail) => {
      const fx = E.createEffect(s)
      if (detail) fx.setLOD(detail)
      scene.add(fx.group)
      gl.setRenderTarget(target)
      await gl.compileAsync(fx.group, camera, scene)
      gl.setRenderTarget(null)
      const N = 16, pose = (k) => { fx.group.visible = k < N; if (k < N) fx.update(((k + 0.5) / N) * fx.duration) }
      let draws = 0
      for (let k = 0; k < N; k++) pose(k), gl.setRenderTarget(target), gl.render(scene, camera), gl.setRenderTarget(null), (draws = Math.max(draws, gl.info.render.calls))
      const pairs = Array.from({ length: N }, () => [])
      for (let round = 0; round < 24; round++) for (let k = 0; k < N; k++) {
        let a
        await timed(() => pose(k), (x) => (a = x))
        await timed(() => pose(N), (x) => a > 0 && x > 0 && pairs[k].push(a / x - 1))
      }
      await settle()
      const own = pairs.map((p) => Math.max(0, middle(p)) * best)
      scene.remove(fx.group)
      fx.dispose()
      return { gpu: [middle([...own]), Math.max(...own)].map((x) => +x.toFixed(1)), at: own.indexOf(Math.max(...own)) / N, draws, own: own.map((x) => +x.toFixed(1)) }
    }
  })
  console.log('the empty scene:', await page.evaluate(() => window.empty), 'ms')
  for (const e of assets.filter((x) => !only || only.includes(x.id))) {
    const row = manifest.assets.find((x) => x.id === e.id), at = {}
    const measure = async (d) => (at[d] = await page.evaluate(([s, d]) => window.cost(s, d), [presets[e.preset], d]))
    await measure(0)
    if (at[0].gpu[1] > LIMIT || args.includes('--all-details')) for (const d of [1, 2, 3]) await measure(d)
    else if (row.sceneDetail) await measure(row.sceneDetail)
    row.gpu = at[0].gpu
    if (row.sceneDetail) row.sceneGpu = at[row.sceneDetail].gpu
    console.log(e.id.padEnd(34), 'draws', String(at[0].draws).padStart(2), Object.entries(at).map(([d, x]) => `detail ${d}: ${x.gpu.join(', ')} ms${args.includes('--moments') ? ': ' + x.own.join(' ') : ''}`).join(' | '), at[0].gpu[1] > LIMIT ? `OVER, most at ${(at[0].at * 100).toFixed(0)} %` : '', row.sceneDetail ? `(scene uses ${row.sceneDetail})` : '')
  }
} finally {
  await browser.close()
  server.close()
}
if (args.includes('--write')) writeFileSync(FILE, JSON.stringify(manifest, null, 2) + '\n')
process.exit(failed ? 1 : 0)
