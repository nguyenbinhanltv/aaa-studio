// Which of its settings change the picture of each Eteru effect of the VFX library. The author's engine takes every setting
// for every effect and does not say which ones a kind leaves unused; the library's Adjust (apps/studio/vfx/library-tweaks.ts)
// shows no control for those that change nothing: `fixed` in vendor/eteru/manifest.json.
//   node tools/studio/vfx-settings.mjs <buildDir> [--write] [--only <id,id>] [--port n]   headless, muted; inside tools/test/queued.sh
// Each effect is opened in the reference room, one setting at a time is moved to both its ends (a colour to its opposite)
// and the picture is compared at five moments of the effect. A setting that never changes more than one pixel in a
// thousand is fixed. Without --write: exit 1 when the manifest says otherwise.
import '../../tests/lib/vietnamese.mjs'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { demoURL } from '../../tests/lib/demo-url.mjs'
import { launch } from '../../tests/lib/studio-page.mjs'

const args = process.argv.slice(2), outDir = args[0]
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null)
if (!outDir || !existsSync(join(outDir, 'index.html'))) {
  console.error('usage: node tools/studio/vfx-settings.mjs <buildDir> [--write] [--only <id,id>] [--port n]')
  process.exit(2)
}
const FILE = 'vendor/eteru/manifest.json', LIMIT = 0.001
const only = option('--only')?.split(',')
const manifest = JSON.parse(readFileSync(FILE, 'utf8'))
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: Number(option('--port') ?? 14245), strictPort: true } })
const browser = await launch()
const found = {}, errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1100, height: 700 } })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(demoURL(server.resolvedUrls.local[0] + 'studio?item=hiyuki'))
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio?.vfx, null, { timeout: 30000 })
  await page.evaluate(() => window.__studio.ui.show('ws:library'))
  await page.waitForFunction(() => window.__studio.vfx.library(), null, { timeout: 30000 })
  for (const e of manifest.assets.filter((x) => !only || only.includes(x.id))) {
    const share = await page.evaluate(async (id) => {
      const x = window.__studio, run = (args) => x.commands.run('lib.tweak', args)
      if (!(await x.vfx.library().view(id))) throw Error(id + ' does not open')
      await x.tl.stop(true)
      const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const view = document.querySelector('canvas[data-hook="view"]'), W = 480, H = Math.round((480 * view.height) / view.width)
      const c = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true })
      const pictures = () => [0.08, 0.25, 0.45, 0.65, 0.85].map((u) => {
        x.vfx.seek(u * (x.vfx.active().frames - 1))
        c.drawImage(view, 0, 0, W, H)
        return c.getImageData(0, 0, W, H).data
      })
      const from = pictures()
      const apart = (now) => Math.max(...now.map((b, k) => {
        const a = from[k]
        let n = 0
        for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 6) n++
        return n / (W * H)
      }))
      const tries = { density: [2, 0.2], turbulence: [2, 0], rate: [2], scale: [1.5], seed: [7, 4321], 'colors.0': ['#00ff66'], 'colors.1': ['#00ff66'], 'colors.2': ['#00ff66'] }
      const out = {}
      for (const [name, values] of Object.entries(tries)) {
        const [key, at] = name.split('.')
        out[name] = 0
        for (const value of values) {
          const from = x.vfx.active().frames
          await run({ key, value, at: Number(at ?? 0) })
          await frames()
          out[name] = Math.max(out[name], key === 'rate' ? Number(x.vfx.active().frames !== from) : apart(pictures()))
        }
        await run({ key, at: Number(at ?? 0) })
        await frames()
      }
      out.back = apart(pictures())
      return out
    }, e.id)
    found[e.id] = Object.keys(share).filter((k) => k !== 'back' && share[k] <= LIMIT)
    console.log(e.id.padEnd(34), Object.entries(share).map(([k, v]) => `${k} ${(v * 100).toFixed(2)}%`).join('  '), found[e.id].length ? ' FIXED ' + found[e.id] : '')
    if (share.back > LIMIT) errors.push(e.id + ': every setting taken back is another picture')
  }
} finally {
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
}
let text = readFileSync(FILE, 'utf8')
const wrong = manifest.assets.filter((e) => found[e.id] && JSON.stringify(e.fixed ?? []) !== JSON.stringify(found[e.id]))
if (args.includes('--write')) {
  for (const e of manifest.assets) if (found[e.id]) (found[e.id].length ? (e.fixed = found[e.id]) : delete e.fixed)
  text = JSON.stringify(manifest, null, 2) + '\n'
  writeFileSync(FILE, text)
} else for (const e of wrong) errors.push(`${e.id}: the manifest says ${JSON.stringify(e.fixed ?? [])}, measured ${JSON.stringify(found[e.id])}`)
for (const e of errors) console.error('FAILED ' + e)
process.exit(errors.length ? 1 : 0)
