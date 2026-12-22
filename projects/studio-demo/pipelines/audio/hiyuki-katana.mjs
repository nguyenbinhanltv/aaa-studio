// Offline audition of HIYUKI's katana skill sound (projects/studio-demo/content/characters/hiyuki-katana/sfx-cues.ts) on the clip clock.
// No audio device: writes WAV files and prints each cue's level.
//   node projects/studio-demo/pipelines/audio/hiyuki-katana.mjs [out-dir]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const out = process.argv[2] || 'work/vfx-ref/hiyuki/ue-katana-iai/audio'
mkdirSync(out, { recursive: true })
const { createServer } = await import('vite')
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  const { CUES } = await server.ssrLoadModule('/projects/studio-demo/content/characters/hiyuki-katana/sfx-cues.ts')
  const { render, loudest, SR } = await server.ssrLoadModule('/packages/audio/dsp.ts')
  const { mixFoley, unpack } = await server.ssrLoadModule('/projects/studio-demo/runtime/audio/recordings.ts')
  const bank = unpack(Uint8Array.from(readFileSync('projects/studio-demo/content/audio/foley-bank.wav')).buffer)
  const length = Math.ceil(10.2 * SR)
  const mix = [new Float32Array(length), new Float32Array(length)]
  const report = []
  for (const c of CUES) {
    const t0 = performance.now()
    const pcm = mixFoley(render(c.sec, c.make, c.o), bank, c.id)
    const ms = performance.now() - t0
    const start = Math.round((c.f / 30) * SR)
    for (const [ch, d] of [pcm.l, pcm.r].entries()) d.forEach((v, i) => { if (start + i < length) mix[ch][start + i] += v * 0.9 })
    const db = 20 * Math.log10(loudest(pcm.l, pcm.r) + 1e-9)
    report.push({ id: c.id, frame: +c.f.toFixed(1), sec: c.sec, loudDb: +db.toFixed(1), renderMs: Math.round(ms) })
  }
  let peak = 0
  for (const d of mix) for (const v of d) peak = Math.max(peak, Math.abs(v))
  const gain = Math.min(1, 0.8 / peak)
  save(join(out, 'hiyuki-katana-sfx.wav'), mix, gain)
  const total = report.reduce((a, r) => a + r.renderMs, 0)
  writeFileSync(join(out, 'cues.json'), JSON.stringify({ peak: +peak.toFixed(3), gain: +gain.toFixed(3), renderMs: total, cues: report }, null, 1))
  console.log('CUES', report.length, 'peak', peak.toFixed(3), 'gain', gain.toFixed(3), 'render ms', total)
  for (const r of report) console.log(r.id.padEnd(16), 'f', String(r.frame).padStart(6), 'loud', r.loudDb, 'dB', r.renderMs, 'ms')
} finally {
  await server.close()
}

function save(file, [l, r], gain) {
  const size = l.length * 4
  const b = Buffer.alloc(44 + size)
  b.write('RIFF'); b.writeUInt32LE(36 + size, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22)
  b.writeUInt32LE(48000, 24); b.writeUInt32LE(4 * 48000, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(size, 40)
  for (let k = 0; k < l.length; k++) {
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, l[k] * gain)) * 32767), 44 + 4 * k)
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, r[k] * gain)) * 32767), 46 + 4 * k)
  }
  writeFileSync(file, b)
}
