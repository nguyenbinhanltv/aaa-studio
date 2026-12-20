// Golden frames for the loops that must not change behaviour (STUDIO_PLAN_V2.md section 4: G7, G8, G10). On a build,
// headless and muted, at 1366x768: every VFX entry of every Studio item (the rows of the VFX drawer: Rin, Qingxiao,
// Suhsin, Tacet Construct) is played from rest in fixed steps through the Studio's own baseline capture
// (`__studio.compare.save`, src/studio/compare.ts over src/studio/replay.ts: Math.random seeded, 1/60 s a frame, held at
// steps 15, 30, 45 and 60, read back at 320x180 from IndexedDB), and each cutscene is sought to two points on its
// timeline (1/3 and 2/3 of its length, Math.random seeded the same way) and read back the same way. Frames are written
// as lossless PNG to work/<name>/golden/ (<name> = the build folder's last part) with golden.json.
//   node tools/studio/golden.mjs <build> [--compare <otherBuild>] [--threshold 0.02] [--only rin,qing,s:intro]
// --compare (alias --against) reads work/<other>/golden/ before anything is written, so a build may be compared with
// its own previous run, then reports per frame the share of pixels `changed` (any channel off by more than 8/255, as
// in src/studio/replay.ts and tests/studio-lab.mjs) and exits 1 when one is above the threshold (0.02: the bar
// tests/studio-lab.mjs part `compare` sets for a move against its own baseline) or a frame is missing on one side.
// Not every frame is reproducible on one build (boss entries and cutscenes run partly on real time: STUDIO_LOOP_LOG.md,
// G7 and G8 preparation). A build compared with itself (`--compare` naming its own folder) keeps what differed per frame
// in noise.json, the largest over every such run; a later comparison against that build judges each frame on
// max(threshold, 2 x noise + 0.002), the rule of tests/studio-lab.mjs part `replay`. So, around a G7 or G8 commit:
//   golden.mjs work/<before>; golden.mjs work/<before> --compare work/<before>; golden.mjs work/<after> --compare work/<before>
// Port 14214. Run by hand around G7, G8 and G10, inside tools/test/locked.sh; not part of the gate.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import { deflateSync, inflateSync, crc32 } from 'node:zlib'

const args = process.argv.slice(2)
const opt = (name, alias) => { const i = args.findIndex((a) => a === name || a === alias); return i >= 0 ? args.splice(i, 2)[1] : undefined }
const against = opt('--compare', '--against')
const threshold = Number(opt('--threshold') ?? 0.02)
const only = opt('--only')?.split(',')
const build = args[0]
if (!build || !fs.existsSync(path.join(build, 'index.html'))) {
  console.error('usage: node tools/studio/golden.mjs <build> [--compare <otherBuild>] [--threshold 0.02] [--only rin,qing,s:intro]\n  <build> must hold index.html (a vite build such as work/<name>)')
  process.exit(2)
}
const goldenOf = (dir) => path.join('work', path.basename(path.resolve(dir)), 'golden')
const out = goldenOf(build)

// ---- PNG, 8-bit RGBA, enough for the files this tool writes ----
const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}
function encodePng(w, h, rgba) {
  const head = Buffer.alloc(13)
  head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 6
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4)
  return Buffer.concat([SIG, chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}
function decodePng(buf) {
  let at = 8, w = 0, h = 0
  const idat = []
  while (at < buf.length) {
    const len = buf.readUInt32BE(at), type = buf.toString('ascii', at + 4, at + 8), data = buf.subarray(at + 8, at + 8 + len)
    if (type === 'IHDR') {
      w = data.readUInt32BE(0); h = data.readUInt32BE(4)
      if (data[8] !== 8 || data[9] !== 6 || data[12]) throw new Error('only 8-bit RGBA, not interlaced')
    } else if (type === 'IDAT') idat.push(data)
    at += 12 + len
  }
  const raw = inflateSync(Buffer.concat(idat)), stride = w * 4, px = Buffer.alloc(stride * h)
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), o = y * stride
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? px[o + x - 4] : 0, b = y ? px[o - stride + x] : 0, c = x >= 4 && y ? px[o - stride + x - 4] : 0
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c)
      const pred = f === 0 ? 0 : f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      px[o + x] = (row[x] + pred) & 255
    }
  }
  return { width: w, height: h, data: px }
}
/** The metric of src/studio/replay.ts `compare()`. */
function difference(a, b) {
  let sum = 0, changed = 0
  for (let i = 0; i < a.data.length; i += 4) {
    const d0 = Math.abs(a.data[i] - b.data[i]), d1 = Math.abs(a.data[i + 1] - b.data[i + 1]), d2 = Math.abs(a.data[i + 2] - b.data[i + 2])
    sum += d0 + d1 + d2
    if (Math.max(d0, d1, d2) > 8) changed++
  }
  const px = a.data.length / 4
  return { mean: +(sum / (px * 3)).toFixed(3), changed: +(changed / px).toFixed(4) }
}

// The reference, read in full before this run writes anything.
let reference = null
if (against) {
  const dir = goldenOf(against), index = path.join(dir, 'golden.json')
  if (!fs.existsSync(index)) { console.error(`no golden frames for ${against}: ${index} is missing (run this tool on that build first)`); process.exit(2) }
  const meta = JSON.parse(fs.readFileSync(index, 'utf8'))
  const noiseFile = path.join(dir, 'noise.json')
  reference = { dir, meta, frames: new Map(meta.frames.map((f) => [f.file, decodePng(fs.readFileSync(path.join(dir, f.file)))])), noise: fs.existsSync(noiseFile) ? JSON.parse(fs.readFileSync(noiseFile, 'utf8')) : null }
}

fs.rmSync(out, { recursive: true, force: true })
fs.mkdirSync(out, { recursive: true })
const t0 = Date.now()
const say = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s]`, ...a)
const { preview } = await import('vite')
const server = await preview({ build: { outDir: build }, preview: { host: '127.0.0.1', port: 14214 } })
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
const frames = []
const errors = []
let failed = false
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto(server.resolvedUrls.local[0] + 'studio')
  await page.waitForSelector('canvas[data-ready]', { timeout: 120000 })
  // Studio v2 G9b: a page without ?item loads Rin and Suhsin; __studio.ready settles once the first item is on stage.
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 30000 })
  await page.evaluate(() => window.__studio.ready)
  await page.waitForTimeout(1500)
  const choose = async (id) => { await page.evaluate((id) => window.__studio.choose(id), id); await page.waitForTimeout(900) }
  const save = (file, f) => {
    const png = encodePng(f.width, f.height, Buffer.from(f.b64, 'base64'))
    fs.writeFileSync(path.join(out, file), png)
  }
  const wanted = (id) => !only || only.includes(id)

  // ---- Moves: every row of the VFX drawer, from rest, at the baseline's fixed steps ----
  for (const item of ['rin', 'qing', 'suhsin', 'tacet'].filter(wanted)) {
    await choose(item)
    const moves = await page.$$eval('#studio .st-fx[data-fx]', (b) => b.map((x) => x.dataset.fx).filter((id) => id !== 'hand'))
    for (const fx of moves) {
      const t = Date.now()
      const got = await page.evaluate(async ([item, fx]) => {
        const c = window.__studio.compare
        const n = await c.save(fx)
        const key = `${item}|${fx}|${c.steps.join(',')}`
        const db = await new Promise((ok, fail) => { const r = indexedDB.open('studio-baselines'); r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error) })
        const base = await new Promise((ok, fail) => { const r = db.transaction('frames').objectStore('frames').get(key); r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error) })
        db.close()
        const b64 = (buf) => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s) }
        return { n, steps: c.steps, frames: base ? base.frames.map((f) => ({ width: f.width, height: f.height, b64: b64(f.data) })) : [] }
      }, [item, fx])
      if (got.frames.length !== got.steps.length) throw new Error(`${item} ${fx}: ${got.frames.length} frames of ${got.steps.length}`)
      got.frames.forEach((f, i) => {
        const file = `${item}__${fx}__s${got.steps[i]}.png`
        save(file, f)
        frames.push({ file, item, fx, step: got.steps[i] })
      })
      say(item, fx, got.frames.length, 'frames', ((Date.now() - t) / 1000).toFixed(1) + ' s')
    }
  }

  // ---- Cutscenes: two seek points each, Math.random seeded as in replay.ts, read back after the hold ----
  for (const scene of ['intro', 'phase2', 'clash', 'victory'].map((s) => 's:' + s).filter(wanted)) {
    await choose(scene)
    const dur = await page.evaluate(() => window.__studio.now().dur)
    if (!dur) throw new Error(`${scene}: no length on the timeline`)
    for (const share of [1 / 3, 2 / 3]) {
      const at = +(dur * share).toFixed(3)
      const got = await page.evaluate(async (at) => {
        const raf = (n) => new Promise((r) => { const go = () => (n-- > 0 ? requestAnimationFrame(go) : r()); go() })
        // Mulberry32 with the seed of src/studio/replay.ts.
        let a = 0x9e3779b9 >>> 0
        const random = Math.random
        Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
        const small = document.createElement('canvas')
        small.width = 320; small.height = 180
        const g = small.getContext('2d', { willReadFrequently: true })
        const canvas = document.querySelector('canvas[data-ready]')
        const grab = async () => { await raf(2); g.drawImage(canvas, 0, 0, 320, 180); return g.getImageData(0, 0, 320, 180).data }
        try {
          // From the start of the scene: the first seek restarts it (the scene has been playing in real time since it
          // was chosen), the second steps it forward at 60 Hz from there.
          window.__studio.tl.seek(0)
          await raf(3)
          window.__studio.tl.seek(at)
          await raf(30)
          const one = await grab()
          await raf(10)
          const two = await grab()
          let changed = 0
          for (let i = 0; i < one.length; i += 4) if (Math.max(Math.abs(one[i] - two[i]), Math.abs(one[i + 1] - two[i + 1]), Math.abs(one[i + 2] - two[i + 2])) > 8) changed++
          let s = ''
          for (let i = 0; i < one.length; i += 0x8000) s += String.fromCharCode(...one.subarray(i, i + 0x8000))
          return { width: 320, height: 180, b64: btoa(s), still: +(changed / (one.length / 4)).toFixed(4) }
        } finally {
          Math.random = random
        }
      }, at)
      const file = `${scene.replace(':', '-')}__t${at.toFixed(2)}.png`
      save(file, got)
      frames.push({ file, item: scene, at, still: got.still })
      say(scene, 't', at, 'still', got.still)
    }
  }
  const seconds = +((Date.now() - t0) / 1000).toFixed(1)
  fs.writeFileSync(path.join(out, 'golden.json'), JSON.stringify({ build, at: new Date().toISOString(), seconds, viewport: [1366, 768], size: [320, 180], frames }, null, 1))
  say(`${frames.length} frames in ${seconds} s -> ${out}`)
  if (errors.length) { console.error('page errors:\n  ' + errors.join('\n  ')); failed = true }

  // ---- Compare ----
  if (reference) {
    const rows = []
    const mine = new Set(frames.map((f) => f.file))
    for (const f of frames) {
      const ref = reference.frames.get(f.file)
      if (!ref) { rows.push({ file: f.file, missing: 'reference' }); continue }
      const now = decodePng(fs.readFileSync(path.join(out, f.file)))
      rows.push({ file: f.file, ...difference(ref, now) })
    }
    for (const f of reference.meta.frames) if (!mine.has(f.file) && (!only || only.includes(f.item))) rows.push({ file: f.file, missing: 'this run' })
    // The bar per frame: the threshold, or, where the reference build was compared with itself before (noise.json), the
    // rule of tests/studio-lab.mjs part `replay`: twice the frame's own noise plus 0.002, whichever is higher.
    const self = path.resolve(reference.dir) === path.resolve(out)
    const noise = reference.noise?.frames ?? {}
    for (const r of rows) r.bar = +Math.max(threshold, 2 * (noise[r.file] ?? 0) + 0.002).toFixed(4)
    const bad = rows.filter((r) => r.missing || r.changed > r.bar)
    const changed = rows.filter((r) => !r.missing && r.changed > 0)
    for (const r of changed) console.log(`${r.changed > r.bar ? 'FAIL' : '    '} ${r.file.padEnd(36)} changed ${r.changed} mean ${r.mean}${r.bar > threshold ? ' (noise bar ' + r.bar + ')' : ''}`)
    if (reference.noise) console.log(`noise floor from ${reference.noise.runs} earlier self-comparison(s) of ${reference.dir}: ${rows.filter((r) => r.bar > threshold).length} frames judged on their own noise`)
    // Compared with itself: what differs is noise; kept (the largest seen) for later comparisons against this build.
    if (self) {
      const frames = { ...noise }
      for (const r of rows) if (!r.missing) frames[r.file] = Math.max(frames[r.file] ?? 0, r.changed)
      fs.writeFileSync(path.join(out, 'noise.json'), JSON.stringify({ runs: (reference.noise?.runs ?? 0) + 1, frames }, null, 1))
    }
    for (const r of rows.filter((r) => r.missing)) console.log(`FAIL ${r.file.padEnd(36)} missing in ${r.missing}`)
    const worst = rows.filter((r) => !r.missing).reduce((m, r) => Math.max(m, r.changed), 0)
    console.log(`compared with ${reference.dir}: ${rows.length} frames, ${rows.length - changed.length - rows.filter((r) => r.missing).length} identical, ${changed.length} changed, worst ${worst}, ${bad.length} above their bar (threshold ${threshold})`)
    fs.writeFileSync(path.join(out, 'compare.json'), JSON.stringify({ against: reference.dir, threshold, worst, above: bad.map((r) => r.file), rows }, null, 1))
    if (bad.length) failed = true
  }
} finally {
  await browser.close()
  await server.close()
}
process.exit(failed ? 1 : 0)
