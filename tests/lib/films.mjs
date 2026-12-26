// A film the Studio records of a clip (apps/studio/video), for tests: the window as a person uses it, and the MP4 read box
// by box and decoded in the page, so no other program is needed; ffprobe, when it is there, reads it too. Used by
// tests/studio-video.mjs and by a project's own test of what it alone has. English is the page's language here.
//   films({ browser, base, say }) -> { open, whole, right }
//       open(query, init)    a page of its own that counts what the recorder makes, and what it asked the server for
//       whole(file, n, size, heard)   what must hold of every film of n frames
//       right(found, least, when)     the sounds of places() lie within a frame of their places
//   film(page, choices), start(page, choices), taken(page)   the window: choose, press Record, take the file
//   state(page), same(page, before, when)       all that a film must leave as it was
//   read(file), compare(page, file, read, pairs)   the boxes of a file; its frames against pictures or each other
//   ears, reset(page), places(page, bytes, takes), silent(page, when)   the sounds that start, looked for in the film
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { demoURL } from './demo-url.mjs'

export const run = (page, id, args) => page.evaluate(([id, args]) => window.__studio.commands.run(id, args), [id, args])
/** The clip on the bar, once the item's file is in. */
export const pick = async (page, clip, at) => {
  await page.waitForFunction((c) => window.__studio.tl.list().some((x) => x.name === c), clip, { timeout: 60000 })
  await page.evaluate(([c, at]) => { window.__studio.tl.pick(c); if (at !== undefined) window.__studio.tl.seek(at) }, [clip, at])
}
export const box = (page) => page.locator('[data-dialog="film"]')
export const button = (page, name) => box(page).getByRole('button', { name, exact: true })
/** All that a film must leave as it was; the time only of a clip that is held. */
export const state = (page) => page.evaluate(() => {
  const s = window.__studio, { clip, t, speed, loop, still, shot, cam } = s.snapshot(), c = document.getElementById('field')
  return { clip, t: s.tl.stopped ? t : null, stopped: s.tl.stopped, speed, loop, still, shot, cam: s.tl.stopped ? cam : cam[2], spin: document.querySelector('[data-act="spin"]').getAttribute('aria-pressed'), size: [c.width, c.height], sound: localStorage.getItem('vesper_audio_mix_v1') }
})
/** The stage is as it was: at once but for the picture's size, which the next frame has. */
export async function same(page, before, when) {
  await page.waitForFunction((size) => { const c = document.getElementById('field'); return c.width === size[0] && c.height === size[1] }, before.size, { timeout: 5000 }).catch(() => {})
  assert.deepEqual(await state(page), before, when)
}
/** Open the window, choose, and press Record. */
export async function start(page, { range, clips, camera, ground, size, quality, heard = false }) {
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
export async function film(page, o) {
  const said = await start(page, o)
  return { said, ...(await taken(page)) }
}
/** The film that is being taken, once it is there. */
export async function taken(page) {
  // The film, or the choices again with what went wrong.
  await page.waitForFunction(() => ['video.save', 'video.record'].some((cmd) => document.querySelector(`[data-dialog="film"] [data-cmd="${cmd}"]`)?.checkVisibility()), null, { timeout: 90000 })
  assert(await button(page, 'Save').isVisible(), 'no film: ' + (await page.locator('[data-hook="toast"]').allTextContents()).join(' / '))
  const bytes = Buffer.from(await box(page).locator('video').evaluate(async (v) => {
    const b = new Uint8Array(await (await fetch(v.src)).arrayBuffer())
    let s = ''
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
    return btoa(s)
  }), 'base64')
  return { bytes, facts: await box(page).locator('[data-hook="film-facts"]').textContent() }
}


/** The boxes of the file: the frames with where they lie and how long they show, and what the picture is. */
export function read(file) {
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
/** The frames `at` of the film decoded in the page, each against a picture (`png`) or another frame (`to`): `found`, the mean
 *  difference of a channel, 0 to 255, and `apart`, how many pixels are clearly another colour. */
export const compare = (page, file, v, pairs) => page.evaluate(async ({ file, frames, avcC, width, height, pairs }) => {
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

// ---- What sounds
export const KEY = 'vesper_audio_mix_v1', STILL = 1000 / 60 + 1 // ms: a frame, and one for the rounding
// Muted, as the user has it here. Every sound that starts is written down with the clip's second, and what the speakers get.
export const ears = () => {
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
export const places = (page, bytes, takes) => page.evaluate(async ({ b64, takes }) => {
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
export const reset = (page) => page.evaluate(() => Object.assign(window.__heard, { starts: [], loudest: 0 }))
/** The user's own setting is as it was, and the speakers had nothing. */
export const silent = async (page, when) => assert.deepEqual(await page.evaluate((key) => [window.__heard.loudest, JSON.parse(localStorage.getItem(key)).muted, document.getElementById('mute').getAttribute('aria-pressed')], KEY), [0, true, 'true'], when)

export function films({ browser, base, say }) {
  /** A page of its own on the project, and what it asked the server for. */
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
  const right = (found, least, when) => {
    say(`${when}: ` + found.map((x) => `${x.t} s ${x.late} ms (${x.like})`).join(', '))
    const sure = found.filter((x) => x.like > 0.7)
    assert(sure.length >= least, `${when}: only ${sure.length} sounds are found again`)
    assert(sure.every((x) => Math.abs(x.late) <= STILL), `${when}: a sound more than a frame from its place`)
  }
  return { open, whole, right }
}
