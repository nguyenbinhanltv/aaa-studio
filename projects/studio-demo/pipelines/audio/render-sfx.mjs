// Render every procedural sound effect to a WAV file, without a browser and
// without playing anything. Use it to listen to a change, or to compare levels.
//
//   node projects/studio-demo/pipelines/audio/render-sfx.mjs [outDir] [filter]
//
// outDir defaults to work/audio-preview. `filter` is a substring of the slot id.
// Prints one line per sound: length, time to synthesize, peak, RMS, the RMS of
// its loudest 100 ms, and the left/right correlation (1 = mono, 0 = fully wide).
import { build } from 'esbuild'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const out = resolve(process.argv[2] || 'work/audio-preview')
const filter = process.argv[3] || ''
mkdirSync(out, { recursive: true })

const bundle = join(out, '_synth.mjs')
await build({
  stdin: {
    contents:
      "export { mixFoley, unpack } from './projects/studio-demo/runtime/audio/recordings.ts'\nexport * from './projects/studio-demo/content/audio/sfxSynth.ts'\nexport { COMBAT_AUDIO_SLOTS } from './projects/studio-demo/content/audio/combatAudioSlots.ts'\n",
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: bundle,
  logLevel: 'error',
})
const synth = await import(pathToFileURL(bundle).href + '?t=' + Date.now())
const { COMBAT_AUDIO_SLOTS, mixFoley, unpack } = synth
const bank = unpack(Uint8Array.from(readFileSync('projects/studio-demo/content/audio/foley-bank.wav')).buffer)

function wav(pcm) {
  const n = pcm.l.length
  const buf = Buffer.alloc(44 + n * 4)
  buf.write('RIFF', 0)
  buf.writeUInt32LE(36 + n * 4, 4)
  buf.write('WAVEfmt ', 8)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(2, 22)
  buf.writeUInt32LE(pcm.sr, 24)
  buf.writeUInt32LE(pcm.sr * 4, 28)
  buf.writeUInt16LE(4, 32)
  buf.writeUInt16LE(16, 34)
  buf.write('data', 36)
  buf.writeUInt32LE(n * 4, 40)
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, pcm.l[i])) * 32767), 44 + i * 4)
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, pcm.r[i])) * 32767), 46 + i * 4)
  }
  return buf
}

function stats(pcm) {
  const n = pcm.l.length
  let peak = 0
  let sq = 0
  let ll = 0
  let rr = 0
  let lr = 0
  let bad = 0
  for (let i = 0; i < n; i++) {
    const l = pcm.l[i]
    const r = pcm.r[i]
    if (!Number.isFinite(l) || !Number.isFinite(r)) bad++
    peak = Math.max(peak, Math.abs(l), Math.abs(r))
    sq += (l * l + r * r) / 2
    ll += l * l
    rr += r * r
    lr += l * r
  }
  const win = Math.min(n, Math.round(pcm.sr * 0.1))
  let acc = 0
  let loud = 0
  for (let i = 0; i < n; i++) {
    acc += (pcm.l[i] ** 2 + pcm.r[i] ** 2) / 2
    if (i >= win) acc -= (pcm.l[i - win] ** 2 + pcm.r[i - win] ** 2) / 2
    if (i >= win - 1) loud = Math.max(loud, acc / win)
  }
  return {
    sec: n / pcm.sr,
    peak,
    rms: Math.sqrt(sq / n),
    loud: Math.sqrt(loud),
    corr: lr / Math.sqrt(ll * rr || 1),
    bad,
  }
}

const rows = []
let total = 0
const add = (name, make) => {
  if (filter && !name.includes(filter)) return
  const t0 = performance.now()
  const pcm = make()
  const ms = performance.now() - t0
  total += ms
  writeFileSync(join(out, name + '.wav'), wav(pcm))
  rows.push({ name, ms, ...stats(pcm) })
}

for (const id of synth.SFX_SLOTS) {
  for (let v = 0; v < COMBAT_AUDIO_SLOTS[id].variants; v++) {
    add(`${id}_${v + 1}`, () => mixFoley(synth.synthSfx(id, v), bank, id, v))
  }
}
for (const name of synth.EXTRAS) add('extra_' + name, () => mixFoley(synth.synthExtra(name), bank, name))

const db = (x) => (20 * Math.log10(Math.max(x, 1e-9))).toFixed(1).padStart(6)
console.log('sound'.padEnd(36), '   sec     ms   peak  rmsdB loud100  corr')
for (const r of rows) {
  console.log(
    r.name.padEnd(36),
    r.sec.toFixed(2).padStart(6),
    r.ms.toFixed(0).padStart(6),
    r.peak.toFixed(2).padStart(6),
    db(r.rms),
    db(r.loud),
    r.corr.toFixed(2).padStart(6),
    r.bad ? `  NaN x${r.bad}` : '',
  )
}
const secs = rows.reduce((a, r) => a + r.sec, 0)
console.log(`\n${rows.length} sounds, ${secs.toFixed(1)} s of audio, synthesized in ${total.toFixed(0)} ms -> ${out}`)
writeFileSync(join(out, '_stats.json'), JSON.stringify(rows, null, 1))
// A page to listen to them: open work/audio-preview/index.html in a browser.
if (!filter) {
  const groups = {}
  for (const r of rows) (groups[r.name.replace(/^sfx_/, '').split('_')[0]] ??= []).push(r)
  const html = `<!doctype html><meta charset="utf-8"><title>Vesper SFX preview</title>
<style>body{font:14px system-ui;background:#14161a;color:#dde;margin:24px}h2{margin:22px 0 8px;font-size:15px;color:#9ab}
.row{display:flex;align-items:center;gap:12px;margin:3px 0}.row span{width:290px}audio{height:30px;width:340px}small{color:#789}</style>
<h1>Vesper · Hybrid Foley</h1><p>${rows.length} sounds, rendered by <code>node projects/studio-demo/pipelines/audio/render-sfx.mjs</code>. Dry: the game adds a shared reverb.</p>
${Object.entries(groups)
  .map(
    ([g, list]) =>
      `<h2>${g}</h2>` +
      list
        .map(
          (r) =>
            `<div class="row"><span>${r.name}</span><audio controls preload="none" src="${r.name}.wav"></audio><small>${r.sec.toFixed(2)} s</small></div>`,
        )
        .join('\n'),
  )
  .join('\n')}`
  writeFileSync(join(out, 'index.html'), html)
}
if (rows.some((r) => r.bad || r.peak > 1 || r.peak < 0.05)) {
  console.error('FAIL: a sound is silent, clipped or not finite')
  process.exit(1)
}
