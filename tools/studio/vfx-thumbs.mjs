// Studio v2 V4: thumbnails of the reference effects of one source, for the card grid of the "Thư viện VFX" workspace
// (apps/studio/ui/thumbgrid.ts, apps/studio/vfx/library.ts): 00GameDevs (vendor/00gamedevs) Eteru (SOURCE=eteru) or AAA Studio (SOURCE=studio).
//   [SOURCE=eteru|studio] node tools/studio/vfx-thumbs.mjs <buildDir> [--project <id>]   headless, muted, port 14244; run it inside tools/test/locked.sh
// The Studio is opened for an installed project (tools/project-cli.mjs: --project or AAA_PROJECT; with neither, the
// legacy package, said on stderr), on the first item of its project.json "qa": {"golden": [...]} when it has one.
// Each effect is opened in the Studio's reference room on a build served by vite preview, moved to the moment the old
// gallery previewed it (shots.ts), and its room picture is cut to 16:9 and drawn at 256 x 144 into one atlas of ten
// cells a row. Writes vendor/thumbs/00gamedevs.webp and thumbs.json, or eteru.webp and eteru.json (cell size, columns, the
// vendor's three, and per effect its id, cell and a sha256: of its file, checked against manifest.json, or of its preset).
// The atlas must stay under 1.5 MB: the quality steps down until it does.
//   node tools/studio/vfx-thumbs.mjs <buildDir> --rooms [--project <id>]
// The project's test rooms instead, for the cards of the rooms not opened yet: each opened as it is made, held 5 frames
// after its impact (or at 40 %), in one picture of 5 columns under 200 kB. Writes rooms.webp and rooms.json in
// projects/<id>/studio/effects/, where the project names them (RoomInfo.picture in packages/project-api/effects.ts). A room
// that tells more at another moment has its frame written by hand in rooms.json; the next run keeps it.
import { temporary } from '../../tests/lib/tmp.mjs'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { launch } from '../../tests/lib/studio-page.mjs'
import { cliProject, orExit } from '../project-cli.mjs'

const ROOMS = process.argv.includes('--rooms')
const project = orExit(() => cliProject({ tool: 'vfx-thumbs', args: process.argv.slice(2).filter((a) => a !== '--rooms'), fallback: 'legacy' }))
const outDir = project.args[0]
if (!outDir || !existsSync(join(outDir, 'index.html'))) {
  console.error('usage: node tools/studio/vfx-thumbs.mjs <buildDir> [--rooms] [--project <id>]  (a vite build holding index.html)')
  process.exit(2)
}
// The page's server-side store is a fresh folder, never the user's.
process.env.AAA_HOME = temporary('vfx-thumbs-store-').path
const item = project.package.qa?.golden?.[0]
const studioPage = 'studio?project=' + encodeURIComponent(project.id) + (item ? '&item=' + encodeURIComponent(item) : '')
const W = 256, H = 144, LIMIT = ROOMS ? 200 * 1024 : 1.5 * 1024 * 1024
const SOURCE = process.env.SOURCE || '00gamedevs', OUT = ROOMS ? project.base + '/studio/effects' : 'vendor/thumbs', NAME = ROOMS ? 'rooms' : SOURCE
const STUDIO = SOURCE === 'studio'
const VENDOR = STUDIO ? 'packages/vfx/spells' : 'vendor/' + SOURCE
const manifest = STUDIO ? (await import('./vfx-spells.mjs')).studioSpells() : JSON.parse(readFileSync(join(VENDOR, 'manifest.json'), 'utf8'))
const COLS = ROOMS ? 5 : Math.min(10, manifest.assets.length)
const presets = SOURCE === 'eteru' ? JSON.parse(readFileSync(join(VENDOR, 'presets.json'), 'utf8')) : null
const sums = Object.fromEntries(manifest.assets.map((e) => {
  if (STUDIO) return [e.id, e.sha256]
  if (presets) return [e.id, createHash('sha256').update(JSON.stringify(presets[e.preset])).digest('hex')]
  const sum = createHash('sha256').update(readFileSync(join(VENDOR, e.id + '.js'))).digest('hex')
  if (sum !== e.sha256) throw Error(`${e.id}.js does not match manifest.json`)
  return [e.id, sum]
}))

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14244, strictPort: true } })
const base = server.resolvedUrls.local[0]
const browser = await launch()
let page
// A fresh page every BATCH effects: one page through all of them at this size runs the GPU process out of memory.
const BATCH = 16
const open = async (room = 'vendor') => {
  await page?.close()
  page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(base + studioPage)
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio?.vfx, null, { timeout: 30000 })
  await page.evaluate(async (id) => {
    if (id) await window.__studio.vfx.open(id)
    await window.__studio.tl.stop(true)
  }, room)
}
/** The picture of the open room at a frame of what it plays, cut to 16:9. */
const shoot = (frame) =>
  page.evaluate(async ([frame, w, h]) => {
    const x = window.__studio.vfx
    x.seek(frame)
    // The room draws on demand: two frames, then the kept drawing buffer is read.
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    const view = document.querySelector('canvas[data-hook="view"]')
    const vw = view.width, vh = view.height
    const sw = Math.min(vw, (vh * w) / h), sh = (sw * h) / w
    const cell = document.createElement('canvas')
    cell.width = w
    cell.height = h
    cell.getContext('2d').drawImage(view, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, w, h)
    return { id: x.active().id, frame: x.active().frame, size: [vw, vh], png: cell.toDataURL('image/png') }
  }, [frame, W, H])
const cells = [], pictures = []
async function shootEffects() {
  await open()
  const list = await page.evaluate((from) => window.__studio.vfx.catalog().then((all) => all.filter((e) => e.from === from)), SOURCE)
  if (list.length !== manifest.assets.length) throw Error(`catalogue ${list.length}, manifest ${manifest.assets.length}`)
  for (const [i, e] of list.entries()) {
    if (i && i % BATCH === 0) await open()
    const frame = await page.evaluate(async ([id, shot]) => {
      await window.__studio.vfx.shelf(id)
      const s = window.__studio.vfx.active()
      return Math.min(s.frames - 1, Math.round(shot * s.fps))
    }, [e.id, e.shot])
    const r = await shoot(frame)
    if (r.id !== 'vendor:' + e.id) throw Error('active ' + r.id + ' for ' + e.id)
    cells.push({ id: e.id, cell: i, sha256: sums[e.id] })
    pictures.push(r.png)
    console.log(String(i + 1).padStart(2), e.id.padEnd(34), 'frame', r.frame, r.size.join('x'))
  }
}
async function shootRooms() {
  const at = existsSync(join(OUT, NAME + '.json')) ? JSON.parse(readFileSync(join(OUT, NAME + '.json'), 'utf8')).rooms : []
  await open(null)
  const ids = await page.evaluate(async () => (await window.__studio.vfx.rooms()).filter((r) => r.ready && !r.shared).map((r) => r.id))
  if (!ids.length) throw Error(project.id + ' has no test room')
  for (const id of ids) {
    // A page of its own: a room starts as it is made.
    await open(id)
    const frame = at.find((r) => r.id === id)?.frame ?? (await page.evaluate(() => {
      const s = window.__studio.vfx.active(), hit = s.markers.find((m) => m.kind === 'impact')
      return hit ? Math.min(s.frames - 1, Math.round(hit.frame) + 5) : Math.round(s.frames * 0.4)
    }))
    const r = await shoot(frame)
    cells.push({ id, frame: r.frame })
    pictures.push(r.png)
    console.log(id.padEnd(24), r.id.padEnd(30), 'frame', r.frame, r.size.join('x'))
  }
}
const errors = []
try {
  // A wide window: the room fills the viewport cell, which is then wider than 16:9 and cut at the sides.
  await (ROOMS ? shootRooms() : shootEffects())
  if (errors.length) throw Error('page errors: ' + errors.slice(0, 3).join(' | '))
  // The atlas, put together on a blank page and encoded there.
  await page.close()
  page = await browser.newPage()
  let quality = 0.82, bytes
  for (;;) {
    const url = await page.evaluate(async ([pics, w, h, cols, q]) => {
      const atlas = document.createElement('canvas')
      atlas.width = w * cols
      atlas.height = h * Math.ceil(pics.length / cols)
      const g = atlas.getContext('2d')
      g.fillStyle = '#070b14'
      g.fillRect(0, 0, atlas.width, atlas.height)
      for (const [i, src] of pics.entries()) {
        const img = new Image()
        img.src = src
        await img.decode()
        g.drawImage(img, (i % cols) * w, Math.floor(i / cols) * h)
      }
      return atlas.toDataURL('image/webp', q)
    }, [pictures, W, H, COLS, quality])
    if (!url.startsWith('data:image/webp')) throw Error('the browser did not encode WebP')
    bytes = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')
    if (bytes.length <= LIMIT || quality < 0.4) break
    quality = +(quality - 0.08).toFixed(2)
  }
  if (bytes.length > LIMIT) throw Error(`atlas ${bytes.length} B over ${LIMIT}`)
  mkdirSync(OUT, { recursive: true })
  writeFileSync(join(OUT, NAME + '.webp'), bytes)
  const about = ROOMS ? "Pictures of the test rooms in rooms.webp, written by tools/studio/vfx-thumbs.mjs --rooms" : 'Thumbnails of ' + VENDOR + ', written by tools/studio/vfx-thumbs.mjs'
  const json = { about, width: W, height: H, columns: COLS, quality, ...(ROOMS ? { rooms: cells } : { three: manifest.three, effects: cells }) }
  writeFileSync(join(OUT, ROOMS || presets || STUDIO ? NAME + '.json' : 'thumbs.json'), JSON.stringify(json, null, 1) + '\n')
  console.log(`vfx-thumbs: ${cells.length} cells, ${bytes.length} B at quality ${quality} -> ${OUT}/${NAME}.webp`)
} catch (e) {
  console.error('FAILED', e.message)
  process.exitCode = 1
} finally {
  await page?.close()
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
}
