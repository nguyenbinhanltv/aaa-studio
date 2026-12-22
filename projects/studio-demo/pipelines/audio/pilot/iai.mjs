// Local Iai audition. Bake replacements for individual cues, retaining the Studio clock,
// the speed-dependent wind layer, the existing stereo field and Sora's separate channel.
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const root = 'work/sfx-pilot'
const out = root + '/iai'
mkdirSync(out, { recursive: true })
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { render, loudest, SR } from './packages/audio/dsp'
    export { mixFoley, unpack } from './projects/studio-demo/runtime/audio/recordings'
    export { CUES } from './projects/studio-demo/content/characters/hiyuki-katana/sfx-cues'
  ` },
  write: false, globalName: 'lib', format: 'iife', bundle: true, logLevel: 'silent',
})
const scope = {}
runInNewContext(outputFiles[0].text, scope)
const { CUES, render, loudest, mixFoley, unpack, SR } = scope.lib
const bank = unpack(Uint8Array.from(readFileSync('projects/studio-demo/content/audio/foley-bank.wav')).buffer)
const originals = new Map(CUES.map(c => [c.id, mixFoley(render(c.sec, c.make, c.o), bank, c.id)]))
const samples = ms => Math.round(ms * SR / 1000)

function take(file, lowCut) {
  const dir = root + '/private/' + (file.endsWith('.wav') ? 'explore' : 'katana')
  const manifest = JSON.parse(readFileSync(dir + '/manifest.json', 'utf8').replace(/^\uFEFF/, ''))
  const row = manifest.find(r => r.name === file || r.name + '.mp3' === file)
  const path = dir + '/' + file
  assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'), row.sha256.toLowerCase())
  const bytes = execFileSync('ffmpeg', ['-v','error','-i',path,'-af','highpass=f='+lowCut,'-ar',String(SR),'-ac','1','-f','f32le','-'])
  return new Float32Array(Uint8Array.from(bytes).buffer)
}
const fast = take('WEAPSwrd-Fast_single_katana_s-Elevenlabs.wav', 135)
const dash = take('WHSH-Fast_samurai_dash_sl-Elevenlabs.wav', 125)
const steel = take('WEAPSwrd-A_single_perfect_swo-Elevenlabs.wav', 190)
const stab = take('FGHTImpt-Sword_stab_hitting_a-Elevenlabs.wav', 65)
const draw = take('draw.mp3', 150)
const patches = new Map()

// Position the recorded transient within the existing buffer. Negative start trims
// the wind-up on a contact; the paired air cue already covers that interval.
function blend(id, source, peakMs, atMs, rate, dry, pan, travel=0, key=id) {
  const original = originals.get(id)
  const n = original.l.length
  const l = new Float32Array(n), r = new Float32Array(n)
  const start = samples(atMs) - samples(peakMs)/rate
  const stop = Math.min(n, start + (source.length-1)/rate)
  const fade = Math.min(samples(55), stop*.22)
  for (let i = Math.max(0, Math.ceil(start)); i < stop; ++i) {
    const k = (i-start)*rate, j = Math.floor(k)
    const x = (source[j]+(source[j+1]-source[j])*(k-j))*Math.min(1,(i-start)/55,i/48,(stop-i)/fade)
    const pos = pan + travel*Math.max(-.58, Math.min(.58,(i-samples(atMs))/samples(120)))
    l[i] = x*Math.sqrt(1-pos)
    r[i] = x*Math.sqrt(1+pos)
  }
  const level = loudest(original.l,original.r)
  const gain = level/loudest(l,r)
  for (let i=0;i<n;i++) {
    l[i] = l[i]*gain + original.l[i]*dry
    r[i] = r[i]*gain + original.r[i]*dry
  }
  // Leave room for intersample peaks where air and contact overlap.
  const trim = level/loudest(l,r) * 10**(-.6/20)
  const pcm = new Int16Array(n*2)
  for (const [ch, data] of [l,r].entries()) for (let i=0;i<n;i++) {
    const x = data[i]*trim
    const y = Math.abs(x)<.74 ? x : Math.sign(x)*(.74+.21*Math.tanh((Math.abs(x)-.74)/.21))
    assert(Number.isFinite(y))
    pcm[i*2+ch] = Math.round(y*32767)
    data[i] = pcm[i*2+ch]/32768
  }
  assert(Math.abs(20*Math.log10(loudest(l,r)/level)) < 1, key)
  patches.set(key, {l,r,pcm})
}

// Wind crests on the two cuts at f17.5 and f28. The ballot changes only the opener.
blend('cut1-air',fast,105,128,1,.32,0,1)
blend('cut1-air',draw,210,128,1.18,.32,0,1,'opener')
blend('cut1',stab,75,8,1.12,.56,.13)
blend('cut2-air',dash,30,97,1.09,.43,0,-1)
blend('cut2',steel,90,7,1.16,.49,-.15)
blend('spin',dash,30,300,.85,.68,0,1)
blend('sliver',fast,105,5,1.32,.52,.18)
blend('iai-draw-air',dash,30,82,.94,.31,0,-1)
blend('iai-draw',steel,90,6,.95,.34,-.12)
blend('ground-slash',stab,75,12,.91,.82,.16)
// Short edges at the dome turns. Keep the middle of the 14-cut lattice light.
for (let k=0;k<8;k++) blend('dome-cut-'+k,fast,105,5,1.02+.08*(k%4),.76,k%2?-.3:.3)
for (const k of [0,2,13]) {
  const last = k === 13
  blend('space-cut-'+k, last ? steel : fast, last ? 90 : 105, 4, last ? .94 : 1.28, .61, k%2 ? -.23 : .23)
}

// Compare the three complete dry SFX renders, with the same playback gain.
const metrics = {}
for (const mode of ['original','explore','vote']) {
  const mix = new Float32Array(Math.round(10.2*SR)*2)
  for (const c of CUES) {
    const key = mode==='vote' && c.id==='cut1-air' ? 'opener' : c.id
    const p = mode==='original' ? originals.get(c.id) : patches.get(key) ?? originals.get(c.id)
    const start = Math.round(c.f*SR/30)
    for (let i=0;i<p.l.length && start+i<mix.length/2;i++) {
      mix[2*(start+i)] += .9*p.l[i]
      mix[2*(start+i)+1] += .9*p.r[i]
    }
  }
  const result = spawnSync('ffmpeg', ['-nostats','-hide_banner','-f','f32le','-ar',String(SR),'-ac','2',
    '-i','-','-af','ebur128=peak=true:framelog=verbose','-f','null','-'], { input: Buffer.from(mix.buffer) })
  const report = result.stderr.toString()
  assert.equal(result.status, 0, report)
  const lufs = Number(report.match(/I:\s+(-?[\d.]+) LUFS/)?.[1])
  const dBTP = Number(report.match(/Peak:\s+(-?[\d.]+) dBFS/)?.[1])
  assert(Number.isFinite(lufs) && Number.isFinite(dBTP), report)
  metrics[mode] = { lufs, dBTP }
  if (mode !== 'original') {
    assert(Math.abs(lufs - metrics.original.lufs) <= .5, JSON.stringify(metrics))
    assert(dBTP <= -1, JSON.stringify(metrics))
  }
}
const rows = [...patches].map(([id,p])=>[id,p.l.length])
const header = Buffer.from(JSON.stringify({format:'iai-1',sr:SR,rows}))
const length = Buffer.alloc(4)
length.writeUInt32LE(header.length)
const data = Buffer.concat([length,header,...[...patches.values()].map(p=>Buffer.from(p.pcm.buffer))])
writeFileSync(out+'/mix.bin',data)
console.log({cues:CUES.length, replacements:patches.size-1, bytes:data.length,metrics})
