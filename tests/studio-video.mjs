// "Record video" (docs/planning/studio-next.md, VD1): a clip of the timeline as an MP4, on a build served by vite preview
// (headless, muted, port 14299, a temporary AAA_HOME). The file is read here box by box and decoded in the page, so the test
// needs no other program; ffprobe, when it is there, reads it too.
//   offer  the button on the camera's bar and its command: on with a clip on the stage, off with the reason in the Training
//          room, in an effect's room, while a move is held, without a clip and in a browser without an H.264 encoder; the
//          recorder's chunk is not asked for before the window opens
//   film   frames 10 to 69 of a clip at 1280x720: 60 frames at an even 60 a second, H.264 yuv420p in the limited range of
//          BT.709, the index before the frames; the first, the middle and the last one are the pictures that fixed steps
//          from the clip's start give (qa.sequence), nearer to them than to the step before and after; the size said before
//          is within a third of the real one; Save gives <character>-<clip>.mp4; a press beside the window does not drop the
//          film; a clip of 30 frames a second keeps its length; the skeleton, the bone paths and the joint points on the
//          stage are not in the film; clip, frame, speed, camera and size are as before, of a clip that was held and of one
//          that played with the camera turning; axe has nothing to say
//   steps  what moves by the frame is as on the stage from the middle of a clip too: an effect placed on it, hair on springs
//   stop   the window closed at once, Stop and Esc in the middle, and an encoder that fails: no film, the choices again, all
//          as before; no other job while the size is told, and none told while another job has the stage; a press beside the
//          window stops nothing
//   long   the 18 s of a move, upright, for a phone: every frame, drawn upright from the first one on, at most one picture
//          and a few in the encoder at a time, and the page gives the film back when the window closes
//   round  once round the character on black: as long as was asked, its end goes on into its first picture, seen from behind
//          half way, and nothing of the stage or of a move's own floor and sky behind it; several clips on green, a group by
//          one box: each clip whole, one after another, the bar back on the clip it was on; without a clip Record is off
//   sound  with the project muted: the film has AAC beside the picture, as long as it; every sound lies within a frame of its
//          place on the clip, of one clip, of two one after another and in a turn; the speakers get nothing, and the mute
//          button and what is stored stay; Stop and a covered page leave all as before; a clip that is silent
//          gives a film without the track and says so; with a sound laid on it, it has that one, as another clip does; unmuted, the stage sounds again; off with its reason in a browser
//          without the encoder
//   node tests/studio-video.mjs <buildDir> [offer|film|steps|stop|round|long|sound]
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { temporary } from './lib/tmp.mjs'
import { buildDir, launch, still } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/studio-video.mjs <buildDir> [offer|film|steps|stop|round|long|sound]', true)
const parts = process.argv.slice(3)
const wants = (part) => !parts.length || parts.includes(part)
const say = (...a) => console.log('[studio-video]', ...a)
const tmp = temporary('studio-video-').path
process.env.STUDIO_NOTES_DIR = join(tmp, 'notes')
process.env.STUDIO_QA_DIR = join(tmp, 'qa')
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14299, strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')

/** A page of its own on HIYUKI, and what it asked the server for. */
async function open(query, init) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true })
  const page = await context.newPage(), errors = [], asked = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => asked.push(new URL(r.url()).pathname))
  await page.addInitScript(() => {
    localStorage.setItem('aaa_studio_lang_v1', 'en')
    // What the recorder makes and gives back.
    const w = (window.__film = { open: 0, most: 0, made: 0, waiting: 0, urls: new Set() })
    const Frame = window.VideoFrame
    window.VideoFrame = class extends Frame {
      constructor(...a) { super(...a); w.made++; w.shape = `${a[0].width}x${a[0].height}`; w.most = Math.max(w.most, ++w.open); if (w.made === w.failAt) throw new DOMException('no more', 'EncodingError') }
      close() { w.open--; super.close() }
    }
    const encode = VideoEncoder.prototype.encode, make = URL.createObjectURL, drop = URL.revokeObjectURL
    VideoEncoder.prototype.encode = function (...a) { encode.apply(this, a); w.waiting = Math.max(w.waiting, this.encodeQueueSize) }
    URL.createObjectURL = (b) => { const u = make.call(URL, b); if (b.type === 'video/mp4') w.urls.add(u); return u }
    URL.revokeObjectURL = (u) => (w.urls.delete(u), drop.call(URL, u))
  })
  if (init) await page.addInitScript(init)
  await page.goto(demoURL(base + '?' + query))
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await page.evaluate(() => window.__studio.ready)
  // The picture's size changes only by the film: Sharpness held, as by itself it follows the frame rate.
  await page.evaluate(() => window.__studio.restore({ q: 'full' }))
  return { page, errors, asked, close: () => context.close() }
}
const run = (page, id, args) => page.evaluate(([id, args]) => window.__studio.commands.run(id, args), [id, args])
/** The clip on the bar, once the item's file is in. */
const pick = async (page, clip, at) => {
  await page.waitForFunction((c) => window.__studio.tl.list().some((x) => x.name === c), clip, { timeout: 60000 })
  await page.evaluate(([c, at]) => { window.__studio.tl.pick(c); if (at !== undefined) window.__studio.tl.seek(at) }, [clip, at])
}
const box = (page) => page.locator('[data-dialog="film"]')
const button = (page, name) => box(page).getByRole('button', { name, exact: true })
/** The window as it shows now: nothing for axe to say, and the keyboard goes on from the button that comes next. */
async function usable(page, next) {
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), next, 'the focus')
  await still(page)
  if (!(await page.evaluate(() => 'axe' in window))) await page.addScriptTag({ path: AXE })
  const found = await page.evaluate(async () => (await window.axe.run('[data-dialog="film"]', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => v.id + ': ' + v.nodes[0].html))
  assert.deepEqual(found, [], `axe, with ${next} next`)
}
/** All that a film must leave as it was; the time only of a clip that is held. */
const state = (page) => page.evaluate(() => {
  const s = window.__studio, { clip, t, speed, loop, still, shot, cam } = s.snapshot(), c = document.getElementById('field')
  return { clip, t: s.tl.stopped ? t : null, stopped: s.tl.stopped, speed, loop, still, shot, cam: s.tl.stopped ? cam : cam[2], spin: document.querySelector('[data-act="spin"]').getAttribute('aria-pressed'), size: [c.width, c.height], sound: localStorage.getItem('vesper_audio_mix_v1') }
})
/** The stage is as it was: at once but for the picture's size, which the next frame has. */
async function same(page, before, when) {
  await page.waitForFunction((size) => { const c = document.getElementById('field'); return c.width === size[0] && c.height === size[1] }, before.size, { timeout: 5000 }).catch(() => {})
  assert.deepEqual(await state(page), before, when)
}
/** Open the window, choose, and press Record. */
async function start(page, { range, clips, camera, ground, size, quality, heard = false }) {
  await page.locator('#studio [data-ui="camera"] [data-cmd="video.open"]').click()
  await box(page).waitFor()
  if (range) {
    await box(page).getByLabel('Range').selectOption('part')
    for (const [i, name] of ['From frame', 'To frame'].entries()) { await box(page).getByLabel(name).fill(String(range[i])); await box(page).getByLabel(name).press('Enter') }
  }
  if (clips) {
    await box(page).getByLabel('Range').selectOption('several')
    for (const name of clips) await box(page).locator('[data-hook="film-clips"] label').filter({ hasText: name }).first().click()
  }
  if (camera !== undefined) await box(page).getByLabel('Camera', { exact: true }).selectOption(camera)
  if (ground) await box(page).getByLabel('Background', { exact: true }).selectOption(ground)
  if (size) await box(page).getByLabel('Size').selectOption(size)
  if (quality) await box(page).getByLabel('Quality').selectOption(quality)
  const own = box(page).getByRole('checkbox', { name: "With the clip's sound" })
  if ((await own.count()) && ((await own.getAttribute('aria-checked')) === 'true') !== heard) await own.click()
  // The stage tells the size from a few pieces of the clip, and goes back each time.
  const line = box(page).locator('[data-hook="film-estimate"]')
  await line.filter({ hasText: / MB$/ }).waitFor({ timeout: 20000 })
  const about = await line.textContent()
  await page.evaluate(() => Object.assign(window.__film, { most: 0, made: 0, waiting: 0 }))
  await button(page, 'Record').click()
  return { seconds: Number(/^([\d.]+) s/.exec(about)[1]), mb: Number(/about ([\d.]+) MB/.exec(about)[1]) }
}
async function film(page, o) {
  const said = await start(page, o)
  // The film, or the choices again with what went wrong.
  await page.waitForFunction(() => ['video.save', 'video.record'].some((cmd) => document.querySelector(`[data-dialog="film"] [data-cmd="${cmd}"]`)?.checkVisibility()), null, { timeout: 90000 })
  assert(await button(page, 'Save').isVisible(), 'no film: ' + (await page.locator('[data-hook="toast"]').allTextContents()).join(' / '))
  const bytes = Buffer.from(await box(page).locator('video').evaluate(async (v) => {
    const b = new Uint8Array(await (await fetch(v.src)).arrayBuffer())
    let s = ''
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
    return btoa(s)
  }), 'base64')
  return { bytes, said, facts: await box(page).locator('[data-hook="film-facts"]').textContent() }
}

/** The boxes of the file: the frames with where they lie and how long they show, and what the picture is. */
function read(file) {
  const all = {}, order = [], tracks = []
  const INSIDE = ['moov', 'trak', 'edts', 'mdia', 'minf', 'stbl', 'dinf']
  const walk = (from, to, top) => {
    for (let at = from; at < to; ) {
      const size = file.readUInt32BE(at), type = file.toString('latin1', at + 4, at + 8)
      assert(size >= 8 && at + size <= to, `the box ${type} ends outside the one around it`)
      if (top) order.push(type)
      if (type === 'trak') tracks.push({})
      const of = tracks.at(-1) ?? all
      of[type] = file.subarray(at + 8, at + size)
      if (INSIDE.includes(type)) walk(at + 8, at + size)
      at += size
    }
  }
  walk(0, file.length, true)
  const table = (of, type, width, head = 8) => {
    const b = of[type], n = b.readUInt32BE(head - 4)
    return Array.from({ length: n }, (_, i) => Array.from({ length: width }, (_, k) => b.readUInt32BE(head + (i * width + k) * 4)))
  }
  const [picture, heard] = tracks.map((of) => {
    const sizes = table(of, 'stsz', 1, 12).flat(), chunks = table(of, 'stco', 1).flat(), runs = table(of, 'stsc', 3)
    const keys = of.stss && new Set(table(of, 'stss', 1).flat()), frames = []
    chunks.forEach((from, c) => {
      const held = runs.findLast(([first]) => first <= c + 1)[1]
      for (let k = 0, at = from; k < held; k++) { const size = sizes[frames.length]; frames.push({ at, size, key: !keys || keys.has(frames.length + 1) }); at += size }
    })
    const times = table(of, 'stts', 2)
    return { of, frames, times, scale: of.mdhd.readUInt32BE(12), long: of.mdhd.readUInt32BE(16), lasts: times.reduce((n, [many, long]) => n + many * long, 0) }
  })
  const { frames, times, scale } = picture
  // The picture's own boxes come after the 78 bytes of avc1, itself after 8 of stsd.
  const avc1 = picture.of.stsd.subarray(16), width = avc1.readUInt16BE(24), height = avc1.readUInt16BE(26)
  const own = {}
  for (let at = 78; at < avc1.length; at += avc1.readUInt32BE(at)) own[avc1.toString('latin1', at + 4, at + 8)] = avc1.subarray(at + 8, at + avc1.readUInt32BE(at))
  return { order, frames, heard, width, height, times, scale, avcC: own.avcC, colour: { kind: own.colr.toString('latin1', 0, 4), primaries: own.colr.readUInt16BE(4), matrix: own.colr.readUInt16BE(8), full: own.colr[10] >> 7 }, seconds: all.mvhd.readUInt32BE(16) / all.mvhd.readUInt32BE(12) }
}
/** What must hold of every film: `n` frames of w x h, evenly 60 a second, each inside the file. */
function whole(file, n, [w, h], heard = false) {
  const v = read(file)
  assert.equal(!!v.heard, heard, 'a track of sound')
  assert.deepEqual(v.order, ['ftyp', 'moov', 'mdat'], 'the index is not before the frames')
  assert.deepEqual([v.width, v.height, v.frames.length], [w, h, n], 'size and frames')
  assert.deepEqual(v.times, [[n, v.scale / 60]], 'the frames are not an even sixtieth of a second long')
  assert.equal(v.seconds, n / 60, 'the length of the film')
  assert.deepEqual(v.colour, { kind: 'nclx', primaries: 1, matrix: 1, full: 0 }, 'not the limited range of BT.709')
  const inOrder = [...v.frames, ...(v.heard?.frames ?? [])].sort((a, b) => a.at - b.at)
  assert.equal(inOrder.at(-1).at + inOrder.at(-1).size, file.length, 'the last frame does not end the file')
  assert(inOrder.every((f, i) => !i || f.at === inOrder[i - 1].at + inOrder[i - 1].size), 'a gap between two frames')
  let lead = 0
  if (v.heard) {
    // The encoder begins with some silence of its own. The file names it, and a player leaves it out.
    const [[long, before, speed], ...more] = v.heard.of.elst ? Array.from({ length: v.heard.of.elst.readUInt32BE(4) }, (_, i) => [0, 4, 8].map((k) => v.heard.of.elst.readUInt32BE(8 + i * 12 + k))) : [[n * 256, 0, 0x10000]]
    lead = before
    assert.deepEqual([long, speed, more], [n * 256, 0x10000, []], 'the sound is not as long as the film')
    assert.deepEqual([v.heard.scale, v.heard.long, v.heard.lasts], [48000, n * 800 + lead, n * 800 + lead], 'the sound and what the encoder put before it')
    assert(lead < 4800, 'a tenth of a second and more before the sound: ' + lead)
  }
  // One frame a second can be read alone; the encoder adds one where the picture becomes another altogether.
  assert(v.frames.every((f, i) => f.key || i % 60), 'not one frame a second that can be read alone')
  const probe = spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'stream=codec_name,pix_fmt,color_range,color_space,color_primaries,avg_frame_rate,nb_read_frames,width,height,has_b_frames', '-of', 'json', '-'], { input: file })
  if (probe.error) say('no ffprobe here: read by the test alone')
  else {
    assert.equal(probe.stderr.toString(), '', 'ffprobe complains')
    const [picture, ...more] = JSON.parse(probe.stdout).streams
    assert.deepEqual(more.map((x) => [x.codec_name, x.nb_read_frames]), heard ? [['aac', String(v.heard.frames.length - Math.floor(lead / 1024))]] : []) // it leaves out the frames that lie before the sound
    assert.deepEqual([picture], [{ codec_name: 'h264', width: w, height: h, has_b_frames: 0, pix_fmt: 'yuv420p', color_range: 'tv', color_space: 'bt709', color_primaries: 'bt709', avg_frame_rate: '60/1', nb_read_frames: String(n) }])
  }
  return v
}
/** The frames `at` of the film decoded in the page, each against a picture (`png`) or another frame (`to`): `found`, the mean
 *  difference of a channel, 0 to 255, and `apart`, how many pixels are clearly another colour. */
const compare = (page, file, v, pairs) => page.evaluate(async ({ file, frames, avcC, width, height, pairs }) => {
  const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
  const film = bytes(file), out = new Map(), g = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })
  const pixels = (x) => (g.drawImage(x, 0, 0), g.getImageData(0, 0, width, height).data)
  const wanted = new Set(pairs.flatMap((p) => [p.at, p.to]))
  let n = 0
  const d = new VideoDecoder({ output(f) { if (wanted.has(n)) out.set(n, pixels(f)); n++; f.close() }, error(e) { throw e } })
  d.configure({ codec: 'avc1.64002A', description: bytes(avcC), codedWidth: width, codedHeight: height })
  frames.forEach((f, i) => d.decode(new EncodedVideoChunk({ type: f.key ? 'key' : 'delta', timestamp: Math.round((i * 1e6) / 60), data: film.subarray(f.at, f.at + f.size) })))
  await d.flush()
  const far = (a, b) => { let sum = 0; for (let i = 0; i < a.length; i += 4) sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); return +(sum / (a.length * 0.75)).toFixed(3) }
  const other = (a, b) => { let sum = 0; for (let i = 0; i < a.length; i += 4) sum += Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 60; return sum }
  const found = [], apart = [], corners = [...out].map(([k, a]) => [k, ...[0, width - 1, (height - 1) * width, height * width - 1].flatMap((i) => [...a.slice(i * 4, i * 4 + 3)])])
  for (const { at, png, to } of pairs) {
    const b = png ? pixels(await createImageBitmap(new Blob([bytes(png)]))) : out.get(to)
    found.push(far(out.get(at), b)), apart.push(other(out.get(at), b))
  }
  return { decoded: n, found, apart, corners }
}, { file: file.toString('base64'), frames: v.frames, avcC: v.avcC.toString('base64'), width: v.width, height: v.height, pairs })

/** The first, the middle and the last frame of a film from step `from` of a clip are the pictures that fixed steps from the
 *  clip's start give (qa.sequence, at 1280x720), not those of the step before or after; gives those pictures. */
async function stage(page, file, v, from, of) {
  const n = v.frames.length, shots = await page.evaluate((n) => window.__studio.qa.sequence(n), from + n)
  const png = (step) => readFileSync(join(tmp, 'qa', shots[step - 1].file.split('/qa/').at(-1))).toString('base64')
  const tests = [0, Math.floor(n / 2), n - 1].flatMap((k) => [0, -1, 1].map((off) => [k, from + k + off]))
  const { decoded, found } = await compare(page, file, v, tests.map(([at, step]) => ({ at, png: png(step) })))
  say(of + ': frame, step, difference', JSON.stringify(tests.map((t, i) => [...t, found[i]])))
  assert.equal(decoded, n, 'frames decoded')
  for (const i of [0, 3, 6]) {
    assert(found[i] < 3, `${of}: frame ${tests[i][0]} is not the stage's picture: ${found[i]}`)
    assert(found[i] < found[i + 1] && found[i] < found[i + 2], `${of}: frame ${tests[i][0]} is nearer to another step: ${found.slice(i, i + 3)}`)
  }
  return png
}

try {
  if (wants('offer')) {
    const { page, asked, errors, close } = await open('ws=animation&item=hiyuki')
    const film = page.locator('#studio [data-ui="camera"] [data-cmd="video.open"]')
    const chunk = () => asked.some((p) => /\/film-[^/]+\.js$/.test(p))
    /** The command and the button say the same. */
    const off = async (why, shown = true) => {
      await page.waitForFunction(([why, shown]) => {
        const c = window.__studio.commands.list().find((c) => c.id === 'video.open'), b = document.querySelector('#studio [data-ui="camera"] [data-cmd="video.open"]')
        return !c.enabled && (!shown || (b.disabled && b.title.includes(why)))
      }, [why, shown], { timeout: 10000 })
    }
    await pick(page, 'greet')
    await page.waitForFunction(() => !document.querySelector('[data-ui="camera"] [data-cmd="video.open"]').disabled)
    assert.equal(await film.getAttribute('aria-label'), 'Record video')
    await run(page, 'ws.show', 'arena')
    await off('A fight cannot be recorded yet')
    await run(page, 'ws.show', 'animation')
    await page.waitForFunction(() => window.__studio.commands.list().find((c) => c.id === 'video.open').enabled)
    // A move the fight plays, held on a frame, would go on with the film.
    await run(page, 'item.choose', 'tacet')
    // It is on stage once the page has loaded the fight, and only then has this move: asked for earlier, nothing plays.
    await page.waitForFunction(() => window.__studio.snapshot().item === 'tacet')
    await run(page, 'ws.show', 'vfx')
    await run(page, 'fx.play', 'parry')
    // It plays once the fight is loaded.
    await page.waitForFunction(() => document.documentElement.dataset.studioFx === 'parry')
    await page.evaluate(() => window.__studio.vfx.seek(20))
    await off('A frame of the move is held')
    await run(page, 'vfx.resume')
    await run(page, 'ws.show', 'animation')
    await run(page, 'item.choose', 'w:xuyen-vu')
    await off('Choose a clip')
    await run(page, 'ws.show', 'library')
    await off('', false)
    const room = await page.evaluate(async () => { const v = await window.__studio.vfx.rooms(); return [v].flat()[0].id })
    await run(page, 'vfx.room.open', room)
    await page.waitForFunction((id) => window.__studio.snapshot().room?.id === id, room)
    await off('', false)
    // Ctrl+K has the command locked, with the reason beside it.
    await page.keyboard.press('Control+k')
    await page.locator('[data-hook="command-input"]').fill('Record video')
    await page.locator('[data-ui="palette"]').getByText("An effect's room cannot be recorded yet", { exact: false }).waitFor({ timeout: 10000 })
    assert.equal(chunk(), false, 'the recorder was loaded before anybody asked for a film')
    assert.deepEqual(errors, [])
    await close()

    const bare = await open('ws=animation&item=hiyuki', () => { delete window.VideoEncoder })
    await pick(bare.page, 'greet')
    await bare.page.waitForFunction(() => { const b = document.querySelector('[data-ui="camera"] [data-cmd="video.open"]'); return b.disabled && b.title.startsWith('This browser cannot make an H.264 film') }, null, { timeout: 10000 })
    await run(bare.page, 'video.open')
    assert.equal(await box(bare.page).count(), 0)
    assert.deepEqual(bare.errors, [])
    await bare.close()
    say('offer: on with a clip, off with its reason in the fight, a room, without a clip, without an encoder')
  }

  if (wants('film')) {
    const FROM = 10, N = 60
    const { page, errors, asked, close } = await open('ws=animation&item=hiyuki')
    await pick(page, 'HYK_CHAIN_2', 0.5)
    const before = await state(page)
    // The film first: what fixed steps give is asked for after it, so nothing of it can help.
    const { bytes, said, facts } = await film(page, { range: [FROM, FROM + N - 1], size: '1280x720', quality: 'full' })
    assert(asked.some((p) => /\/film-[^/]+\.js$/.test(p)))
    const v = whole(bytes, N, [1280, 720]), mb = bytes.length / 1e6
    assert.equal(said.seconds, 1)
    assert(Math.abs(said.mb - mb) <= mb / 3, `said ${said.mb} MB, it is ${mb}`)
    assert.equal(facts, `1 s, ${+mb.toFixed(1)} MB, 1280 × 720`)
    await same(page, before, 'after a film of a held clip')
    await usable(page, 'Save')
    await page.mouse.click(20, 400)
    assert(await button(page, 'Save').isVisible(), 'a press beside the window dropped the film')
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Save', 'the focus after a press beside the window')
    const down = page.waitForEvent('download')
    await button(page, 'Save').click()
    const file = await down
    assert.equal(file.suggestedFilename(), 'hiyuki-hyk_chain_2.mp4')
    assert.deepEqual(readFileSync(await file.path()), bytes)
    // Record again: the choices, as they were.
    await button(page, 'Record again').click()
    await button(page, 'Record').waitFor()
    await usable(page, 'Record')
    assert.equal(await box(page).getByLabel('From frame').inputValue(), String(FROM))
    assert.equal(await page.evaluate(() => window.__film.urls.size), 0, 'the film before is still held')
    await button(page, 'Cancel').click()

    const png = await stage(page, bytes, v, FROM, 'a move')

    // The Studio's own marks on the stage: none is in the film.
    const joints = page.getByLabel('Joint points')
    await run(page, 'rig.skeleton')
    await run(page, 'anim.markers.bones', true)
    await joints.check()
    const lined = await film(page, { range: [FROM, FROM + 19], size: '1280x720', quality: 'full' })
    const w = whole(lined.bytes, 20, [1280, 720]), pair = [{ at: 10, png: png(FROM + 10) }]
    const [marked, plain] = [(await compare(page, lined.bytes, w, pair)).apart[0], (await compare(page, bytes, v, pair)).apart[0]]
    say(`pixels of another colour than the stage: ${marked} with every mark on, ${plain} without`)
    assert(marked < plain + 150, `marks of the Studio in the film: ${marked} pixels, ${plain} without them`)
    await page.keyboard.press('Escape')
    await run(page, 'rig.skeleton')
    await run(page, 'anim.markers.bones', false)
    await joints.uncheck()

    // 30 frames a second of its own: 10 frames are a third of a second, and the film still has 60.
    await pick(page, 'ue_katana_iai')
    await page.evaluate(() => { window.__studio.tl.setSpeed(0.5); return window.__studio.commands.run('camera.spin') })
    const playing = await state(page)
    const slow = await film(page, { range: [10, 20], size: '1280x720', quality: 'phone' })
    whole(slow.bytes, 21, [1280, 720])
    await same(page, playing, 'after a film of a clip that plays, at half speed, with the camera turning')
    await page.keyboard.press('Escape')
    const t = () => page.evaluate(() => window.__studio.now().t)
    const at = await t()
    await page.waitForFunction((at) => window.__studio.now().t !== at, at)
    assert.deepEqual(errors, [])
    await close()
  }

  if (wants('steps')) {
    // Hair on springs: the sample VRM, saved in the project, on the workshop's walk of 30 frames a second.
    const { localEditor } = await import('../apps/api/editor.ts')
    const { sampleVRM } = await import('../packages/avatar/sample-vrm.mjs')
    const { state: doc, revision } = await localEditor()
    const saved = await localEditor({ action: 'save', base: revision, state: doc, upload: { label: 'Sample.vrm', base64: Buffer.from(sampleVRM({ name: 'Sample' })).toString('base64') } })
    const { page, errors, close } = await open('ws=animation&item=hiyuki')
    await pick(page, 'greet', 0)
    // An effect of the library on the clip, begun before the film does.
    await run(page, 'ws.show', 'library')
    await page.waitForFunction(() => window.__studio.commands.has('lib.place'))
    await run(page, 'lib.pick', 'fireball')
    await run(page, 'lib.place')
    await run(page, 'lib.start', { clip: 'greet', frame: 20 })
    await run(page, 'ws.show', 'animation')
    const [effect] = await page.evaluate(() => window.__studio.vfx.settled())
    assert.deepEqual([effect?.effect, effect?.here], ['fireball', true])
    const lit = await film(page, { range: [50, 70], size: '1280x720', quality: 'full' })
    await page.keyboard.press('Escape')
    await stage(page, lit.bytes, whole(lit.bytes, 21, [1280, 720]), 50, 'a placed effect')

    await page.evaluate((id) => window.__studio.choose(id), 'model:' + saved.state.models[0].id)
    await run(page, 'ws.show', 'animation')
    // On the stage once it has played a moment: the clips of the item before go as the model comes.
    await page.waitForFunction(() => { const s = window.__studio; if (s.tl.list().length < 5 && s.tl.clip !== 'walk') s.tl.pick('walk'); return s.tl.list().length < 5 && s.now().t > 0.5 })
    await page.evaluate(() => window.__studio.tl.seek(0))
    const swung = await film(page, { range: [20, 30], size: '1280x720', quality: 'full' })
    await page.keyboard.press('Escape')
    await stage(page, swung.bytes, whole(swung.bytes, 21, [1280, 720]), 40, 'hair on springs')
    assert.deepEqual(errors, [])
    await close()
  }

  if (wants('stop')) {
    const { page, errors, close } = await open('ws=animation&item=hiyuki')
    await pick(page, 'Hiyuki_Water', 3)
    const before = await state(page)
    const going = () => page.waitForFunction(() => (window.__studio.tasks.list()[0]?.done ?? 0) > 20, null, { timeout: 30000 })
    const chosen = async (when) => {
      await button(page, 'Record').waitFor()
      assert.equal(await box(page).locator('video').isVisible(), false, when + ': there is a film')
      assert.deepEqual(await page.evaluate(() => [window.__studio.tasks.list().length, window.__film.open]), [0, 0], when + ': a task or a picture is left')
      await same(page, before, when)
    }
    // Closed again while the stage still tells the size: a job like any other, but the film may be asked for.
    await run(page, 'video.open')
    const on = await page.waitForFunction(() => window.__film.made > 3 && Object.fromEntries(window.__studio.commands.list().filter((c) => ['video.record', 'qa.sequence'].includes(c.id)).map((c) => [c.id, c.enabled])))
    assert.deepEqual(await on.jsonValue(), { 'video.record': true, 'qa.sequence': false }, 'while the size is told')
    await page.keyboard.press('Escape')
    assert.equal(await box(page).count(), 0)
    await same(page, before, 'after closing at once')

    await start(page, {})
    await going()
    // Nothing else may take the stage meanwhile, and the film says how far it is.
    assert.equal(await page.evaluate(() => window.__studio.commands.list().find((c) => c.id === 'qa.sequence').enabled), false)
    assert.equal(await box(page).getByRole('progressbar').getAttribute('aria-valuemax'), String(18 * 60 + 1))
    await usable(page, 'Stop')
    await page.mouse.click(20, 400)
    await going()
    assert(await button(page, 'Stop').isVisible(), 'a press beside the window stopped the film')
    await button(page, 'Stop').click()
    await chosen('after Stop')
    await button(page, 'Record').click()
    await going()
    await page.keyboard.press('Escape')
    await chosen('after Esc')
    await page.evaluate(() => (window.__film.failAt = window.__film.made + 10))
    await button(page, 'Record').click()
    await page.getByText('The film could not be made', { exact: false }).first().waitFor({ timeout: 30000 })
    await page.evaluate(() => (window.__film.open = 0)) // the picture that failed was never given out
    await chosen('after a failure')
    // A job begun elsewhere, by an agent, with the window open: the stage is its own to its end, and tells the size then.
    const [shots, locked] = await page.evaluate(async () => {
      const job = window.__studio.qa.sequence(20), size = document.querySelector('[data-dialog="film"] select:has([value="1080x1920"])')
      size.value = '1080x1920'
      size.dispatchEvent(new Event('change', { bubbles: true }))
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const why = [...document.querySelectorAll('[data-dialog="film"] [data-cmd="video.record"]')].map((b) => b.getAttribute('aria-disabled') && b.title)[0]
      return [(await job).map((x) => `${x.w}x${x.h}`), why]
    })
    assert.deepEqual([...new Set(shots)], ['1280x720'], 'the size was told on top of another job')
    assert.match(String(locked), /^Frame sequence is running/, 'Record, while another job has the stage')
    await box(page).locator('[data-hook="film-estimate"]').filter({ hasText: / MB$/ }).waitFor({ timeout: 20000 })
    await page.keyboard.press('Escape')
    assert.equal(await box(page).count(), 0, 'Esc closes the window when no film is being taken')
    assert.equal(errors.filter((e) => !/could not be made/.test(e)).length, 0, errors.join('\n'))
    await close()
    say('stop: Stop, Esc and a failure leave the stage as it was')
  }

  if (wants('round')) {
    const { page, errors, close } = await open('ws=animation&item=hiyuki')
    // A move with a floor and a sky of its own; a turn takes it again and again.
    await pick(page, 'HYK_A1', 0.2)
    const before = await state(page), n = 4 * 60
    const { bytes, said } = await film(page, { range: [0, 1], camera: '4', ground: 'black', size: '1280x720', quality: 'phone' })
    assert.equal(said.seconds, 4)
    const v = whole(bytes, n, [1280, 720])
    const { found: [step, seam, half], corners } = await compare(page, bytes, v, [{ at: 0, to: 1 }, { at: n - 1, to: 0 }, { at: 0, to: n / 2 }])
    say(`round: a step ${step}, from the last frame to the first ${seam}, half way ${half}`)
    assert(seam < step * 2 + 0.3 && half > step * 3, `the turn is not closed, or none: ${[step, seam, half]}`)
    assert(corners.every((c) => c.slice(1).every((x) => x < 6)), 'something behind her on black: ' + JSON.stringify(corners))
    await same(page, before, 'after a turn')
    await page.keyboard.press('Escape')
    // Two groups by one box each, on green, from a clip of none of them.
    const list = await page.evaluate(() => window.__studio.tl.list().map(({ name, dur, fps = 30, group }) => ({ name, dur, fps, group })))
    const group = list.find((c) => c.name === 'HYK_A1').group, own = list.filter((c) => c.group === group), greet = list.find((c) => c.name === 'greet')
    await pick(page, 'greet', 1)
    const held = await state(page), length = (c) => Math.round((Math.round(c.dur * c.fps) * 60) / c.fps) + 1
    const clips = await film(page, { clips: [group], camera: '', ground: 'green', size: '1280x720', quality: 'phone' })
    const w = whole(clips.bytes, [greet, ...own].reduce((sum, c) => sum + length(c), 0), [1280, 720])
    const { corners: green } = await compare(page, clips.bytes, w, [{ at: 10, to: length(greet) + 20 }])
    assert(green.every((c) => [1, 4, 7, 10].every((i) => c[i + 1] > c[i] * 2 + 20 && c[i + 1] > c[i + 2] * 1.5)), 'not green behind her: ' + JSON.stringify(green))
    await same(page, held, 'after a film of several clips')
    const down = page.waitForEvent('download')
    await button(page, 'Save').click()
    assert.equal((await down).suggestedFilename(), 'hiyuki-clips.mp4')
    await page.keyboard.press('Escape')
    // Nothing chosen: no film, and the window says what is missing.
    await page.locator('#studio [data-ui="camera"] [data-cmd="video.open"]').click()
    await box(page).getByLabel('Range').selectOption('several')
    await box(page).locator('[data-hook="film-clips"] [aria-checked="true"]').click()
    await box(page).locator('[data-hook="film-estimate"]').filter({ hasText: 'Choose at least one clip' }).waitFor()
    assert(await button(page, 'Record').isDisabled(), 'Record without a clip')
    assert.deepEqual(errors, [])
    await close()
  }

  if (wants('long')) {
    const { page, errors, close } = await open('ws=animation&item=hiyuki')
    await pick(page, 'Hiyuki_Water', 1)
    const before = await state(page), n = 18 * 60 + 1
    const { bytes, said } = await film(page, { size: '1080x1920', quality: 'phone' })
    const v = whole(bytes, n, [1080, 1920])
    // The lens of an upright picture from the first frame on, in a page whose stage is wide.
    const { found: [step] } = await compare(page, bytes, { ...v, frames: v.frames.slice(0, 2) }, [{ at: 0, to: 1 }])
    assert(step < 1, 'the first frame is seen in another way than the second: ' + step)
    const mb = bytes.length / 1e6, w = await page.evaluate(() => ({ ...window.__film, urls: window.__film.urls.size }))
    say(`long: ${n} frames, ${mb.toFixed(1)} MB (said ${said.mb}), at most ${w.most} picture and ${w.waiting} in the encoder`)
    assert(Math.abs(said.mb - mb) <= mb / 3, `said ${said.mb} MB, it is ${mb}`)
    assert.deepEqual([w.made, w.open, w.most, w.urls], [n, 0, 1, 1])
    assert.equal(w.shape, '1080x1920', 'the stage is drawn in another shape than the film')
    assert(w.waiting <= 8, 'the encoder held ' + w.waiting)
    await same(page, before, 'after a long film')
    await page.keyboard.press('Escape')
    assert.equal(await page.evaluate(() => window.__film.urls.size), 0, 'the film is held after the window closed')
    assert.deepEqual(errors, [])
    await close()
  }
  if (wants('sound')) {
    const KEY = 'vesper_audio_mix_v1', STILL = 1000 / 60 + 1 // ms: a frame, and one for the rounding
    // Muted, as the user has it here. Every sound that starts is written down with the clip's second, and what the speakers get.
    const ears = () => {
      localStorage.setItem('vesper_audio_mix_v1', localStorage.getItem('vesper_audio_mix_v1') ?? JSON.stringify({ master: 0.85, sfx: 0.92, voice: 0.92, music: 0.92, muted: true }))
      const w = (window.__heard = { starts: [], loudest: 0 }), start = AudioBufferSourceNode.prototype.start, connect = AudioNode.prototype.connect
      AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0, ...more) {
        const now = this.context instanceof AudioContext && window.__studio?.now?.()
        if (now) w.starts.push({ clip: now.name, t: now.t + Math.max(0, when - this.context.currentTime), offset, rate: this.playbackRate.value, sr: this.buffer.sampleRate, pcm: this.buffer.getChannelData(0).slice(Math.floor(offset * this.buffer.sampleRate), Math.floor((offset + 0.4) * this.buffer.sampleRate)) })
        return start.call(this, when, offset, ...more)
      }
      AudioNode.prototype.connect = function (to, ...more) {
        if (to instanceof AudioDestinationNode && this.context instanceof AudioContext) {
          const ear = this.context.createAnalyser(), now = new Float32Array((ear.fftSize = 4096))
          connect.call(this, ear)
          const listen = () => { ear.getFloatTimeDomainData(now); for (const v of now) w.loudest = Math.max(w.loudest, Math.abs(v)); requestAnimationFrame(listen) }
          listen()
        }
        return connect.call(this, to, ...more)
      }
    }
    /** How far each sound that started lies in the film from where the clip had it (ms), and how much it is that sound: the
     *  sound's first 0.2 s are looked for 100 ms around. `takes`: what stands from which second. */
    const places = (page, bytes, takes) => page.evaluate(async ({ b64, takes }) => {
      const c = new OfflineAudioContext(2, 48000, 48000), film = await c.decodeAudioData(Uint8Array.from(atob(b64), (x) => x.charCodeAt(0)).buffer)
      const change = (z) => z.map((v, i) => v - (z[i - 1] ?? 0)), [l, r] = [0, 1].map((i) => film.getChannelData(i)), all = change(l.map((v, i) => (v + r[i]) / 2)), out = []
      const seen = new Map()
      // The clip begins twice: once for its sounds to be there. The last time counts.
      for (const s of window.__heard.starts) seen.set(s.clip + Math.round(s.t * 20) + s.pcm.length + s.pcm[2000], s)
      for (const s of seen.values()) for (const take of takes.filter((x) => x.clip === s.clip)) {
        const o = new OfflineAudioContext(1, 9600, 48000), own = new AudioBuffer({ numberOfChannels: 1, length: s.pcm.length, sampleRate: s.sr }), node = new AudioBufferSourceNode(o, { buffer: own, playbackRate: s.rate })
        own.copyToChannel(s.pcm, 0); node.connect(o.destination); node.start()
        const q = change((await o.startRendering()).getChannelData(0)), at = Math.round((take.at + s.t) * 48000), best = [0, 0]
        let mine = 0; for (const v of q) mine += v * v
        for (let lag = -4800; lag <= 4800; lag++) {
          if (at + lag < 0 || at + lag + q.length > all.length) continue
          let both = 0, its = 0
          for (let i = 0; i < q.length; i += 2) (both += q[i] * all[at + lag + i]), (its += all[at + lag + i] ** 2)
          const like = Math.abs(both * 2) / Math.sqrt(mine * its * 2 + 1e-12)
          if (like > best[1]) (best[0] = lag / 48), (best[1] = like)
        }
        out.push({ clip: s.clip, t: +s.t.toFixed(3), late: +best[0].toFixed(1), like: +best[1].toFixed(2) })
      }
      return out
    }, { b64: bytes.toString('base64'), takes })
    const reset = (page) => page.evaluate(() => Object.assign(window.__heard, { starts: [], loudest: 0 }))
    /** The user's own setting is as it was, and the speakers had nothing. */
    const silent = async (page, when) => assert.deepEqual(await page.evaluate((key) => [window.__heard.loudest, JSON.parse(localStorage.getItem(key)).muted, document.getElementById('mute').getAttribute('aria-pressed')], KEY), [0, true, 'true'], when)
    const { page, errors, close } = await open('ws=animation&item=hiyuki', ears)
    await pick(page, 'HYK_CHAIN_1', 0.5)
    const list = await page.evaluate(() => window.__studio.tl.list().map(({ name, dur, fps = 30 }) => ({ name, n: Math.round((Math.round(dur * fps) * 60) / fps) + 1 })))
    const length = (name) => list.find((c) => c.name === name).n
    const right = (found, least, when) => {
      say(`${when}: ` + found.map((x) => `${x.t} s ${x.late} ms (${x.like})`).join(', '))
      const sure = found.filter((x) => x.like > 0.7)
      assert(sure.length >= least, `${when}: only ${sure.length} sounds are found again`)
      assert(sure.every((x) => Math.abs(x.late) <= STILL), `${when}: a sound more than a frame from its place`)
    }
    const before = await state(page)
    await reset(page)
    const one = await film(page, { size: '1280x720', heard: true })
    whole(one.bytes, length('HYK_CHAIN_1'), [1280, 720], true)
    assert.match(one.facts, /1280 × 720$/)
    assert(Math.abs(one.said.mb - one.bytes.length / 1e6) <= one.bytes.length / 3e6, `said ${one.said.mb} MB, it is ${one.bytes.length / 1e6}`)
    right(await places(page, one.bytes, [{ clip: 'HYK_CHAIN_1', at: 0 }]), 3, 'one clip')
    await silent(page, 'after a film with sound')
    await same(page, before, 'after a film with sound')
    await page.keyboard.press('Escape')

    // Stop while the sound is taken; then a page that is covered meanwhile.
    const hearing = () => page.waitForFunction(() => { const t = window.__studio.tasks.list()[0]; return t?.done > 5 && !window.__film.made })
    await start(page, { size: '1280x720', heard: true })
    await hearing()
    await button(page, 'Stop').click()
    await button(page, 'Record').waitFor()
    await same(page, before, 'after Stop in the sound')
    await button(page, 'Record').click()
    await hearing()
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')) })
    await page.getByText('The page was covered while the sound was taken', { exact: false }).first().waitFor()
    await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')) })
    await button(page, 'Record').waitFor()
    await same(page, before, 'after a covered page')
    await silent(page, 'after Stop and a covered page')
    await page.keyboard.press('Escape')

    // Two clips, and a turn that has one again and again.
    await reset(page)
    const name = (clip) => page.evaluate((c) => document.querySelector(`#studio [data-clip="${c}"]`).textContent.replace(/[\d.]+ s.*$/, '').trim(), clip)
    const two = await film(page, { clips: [await name('HYK_CHAIN_3')], size: '1280x720', heard: true })
    whole(two.bytes, length('HYK_CHAIN_1') + length('HYK_CHAIN_3'), [1280, 720], true)
    right(await places(page, two.bytes, [{ clip: 'HYK_CHAIN_1', at: 0 }, { clip: 'HYK_CHAIN_3', at: length('HYK_CHAIN_1') / 60 }]), 4, 'two clips')
    await page.keyboard.press('Escape')
    await pick(page, 'HYK_CHAIN_3', 0.5)
    await reset(page)
    const n = length('HYK_CHAIN_3') / 60, round = await film(page, { camera: '4', size: '1280x720', heard: true })
    whole(round.bytes, 240, [1280, 720], true)
    right(await places(page, round.bytes, [0, 1, 2].map((k) => ({ clip: 'HYK_CHAIN_3', at: k * n }))), 3, 'a turn')
    await page.keyboard.press('Escape')

    // A move that sounds from one file, which an element plays on the stage.
    await pick(page, 'Hiyuki_Moon', 0.5)
    await reset(page)
    const own = await film(page, { range: [0, 89], camera: '', size: '1280x720', heard: true })
    whole(own.bytes, 90, [1280, 720], true)
    right(await places(page, own.bytes, [{ clip: 'Hiyuki_Moon', at: 0 }]), 1, 'a move with its own track')
    await page.keyboard.press('Escape')

    // A clip that says nothing.
    await pick(page, 'evade_side', 0.2)
    const still = await film(page, { camera: '', size: '1280x720', heard: true })
    whole(still.bytes, length('evade_side'), [1280, 720])
    assert.match(still.facts, /Nothing sounds in it\.$/)
    await page.keyboard.press('Escape')
    // The same clip and another, each with a sound laid on a frame (TL3): both are in the film, on their frames.
    await run(page, 'ws.show', 'sfx')
    await page.waitForFunction(() => window.__studio.commands.has?.('sfx.place') ?? document.querySelector('#studio [data-sfx]'))
    const slot = await page.locator('#studio [data-sfx^="slot:"]').nth(2).getAttribute('data-sfx')
    for (const [clip, frame] of [['evade_side', 12], ['HYK_CHAIN_1', 0]]) {
      await pick(page, clip, frame / 60)
      await run(page, 'sfx.pick', slot)
      await run(page, 'sfx.place')
    }
    assert.deepEqual((await page.evaluate(() => window.__studio.sounds.settled())).map((p) => [p.clip, p.frame]), [['evade_side', 12], ['HYK_CHAIN_1', 0]])
    await run(page, 'ws.show', 'animation')
    await pick(page, 'evade_side', 0.2)
    await reset(page)
    const laid = await film(page, { clips: [await name('HYK_CHAIN_1')], size: '1280x720', heard: true })
    whole(laid.bytes, length('evade_side') + length('HYK_CHAIN_1'), [1280, 720], true)
    const found = await places(page, laid.bytes, [{ clip: 'evade_side', at: 0 }, { clip: 'HYK_CHAIN_1', at: length('evade_side') / 60 }])
    right(found, 4, 'with sounds laid on two clips')
    for (const [clip, t] of [['evade_side', 0.2], ['HYK_CHAIN_1', 0]]) assert(found.some((x) => x.clip === clip && Math.abs(x.t - t) * 1000 <= STILL && x.like > 0.7), `the sound laid on ${clip} is not in the film`)
    await silent(page, 'after all of them')
    await page.keyboard.press('Escape')
    // The stage has its sounds back: unmuted (the browser itself stays silent), the speakers get the track again.
    await page.locator('#mute').click()
    await page.evaluate(() => window.__studio.tl.pick('Hiyuki_Moon'))
    await page.waitForFunction(() => window.__heard.loudest > 0.01, null, { timeout: 15000 })
    assert.deepEqual(errors.filter((e) => !/was covered/.test(e)), [])
    await close()

    // A browser without the encoder says why, and films without the sound.
    const none = await open('ws=animation&item=hiyuki&clip=evade_side', () => delete window.AudioEncoder)
    await none.page.locator('#studio [data-ui="camera"] [data-cmd="video.open"]').click()
    const off = box(none.page).getByRole('checkbox', { name: "With the clip's sound" })
    await none.page.waitForFunction(() => document.querySelector('[data-hook="film-sound"]')?.getAttribute('aria-checked') === 'false')
    assert.match(String(await off.getAttribute('title')), /cannot make the sound of a film/)
    await off.click({ force: true })
    assert.equal(await off.getAttribute('aria-checked'), 'false', 'the sound can be asked for without an encoder')
    await none.page.keyboard.press('Escape')
    assert.deepEqual(none.errors, [])
    await none.close()
    say('sound: in its place, for the film alone')
  }
  say('all good')
} finally {
  await browser.close()
  await server.close()
}
process.exit(0)
