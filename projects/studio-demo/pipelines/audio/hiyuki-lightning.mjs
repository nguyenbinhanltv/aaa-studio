// Offline audition on the two-angle reference clock. No game assets or audio device.
// Node 24: node projects/studio-demo/pipelines/audio/hiyuki-lightning.mjs [review-directory]
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { SR, ar, at, band, bell, crackle, glide, lowNoise, metalModes, modal, osc,
  panSweep, render, swell, thump } from '../../../../packages/audio/dsp.ts'

const out = process.argv[2] || 'work/hiyuki-lightning/r3/audio'
mkdirSync(out, { recursive: true })
const fps = 60
const samples = SR / fps
const length = 326 * samples
// Proposed contact accents, independent of damage or playback logic.
// name, frame, lead frames, air direction, blade fundamental, loudest 100 ms dB RMS
const cuts = [
  ['draw', 38, 10, 1, 1175, -18],
  ['return', 58, 7, -1, 1568, -20],
  ['sweep', 80, 9, 1, 988, -18],
  ['lift', 104, 10, -1, 1319, -17],
  ['leap', 130, 12, 1, 1760, -16],
  ['thunder', 158, 10, -1, 587, -13.5],
]
const track = () => [new Float32Array(length), new Float32Array(length)]
const air = track(), hits = track()

function layer(bus, name, start, seconds, loud, make) {
  const pcm = render(seconds, make, { loud, drive: 1.55, width: .66, fadeOut: .04 })
  const channels = [pcm.l, pcm.r]
  for (const [ch, data] of channels.entries()) {
    if (start < 0 || start * samples + data.length > length) throw Error(name)
    data.forEach((v, i) => { bus[ch][start * samples + i] += v })
  }
  save(name, channels)
}

// Static gathers at the guard. Leave a short pocket before the first swing.
layer(air, 'charge', 2, .45, -27, ch => {
  const arc = band(191 + ch, 2, t => glide(680, 4800, t / .42))
  const gate = crackle(131, 66, 280)
  const wire = osc(t => glide(294, 1175, t / .43))
  return t => swell(t / .45, .87, 1, 2) * (arc(t) * (.06 + gate(t)) + .22 * wire(t))
})

cuts.forEach(([name, frame, lead, direction, pitch, level], i) => {
  const end = i === 5, up = i === 4, seed = 870 + 53 * i
  const attack = lead / fps
  layer(air, name + '-air', frame - lead, attack + .25, level - 5, ch => {
    const move = panSweep(ch, -.48 * direction, .48 * direction, attack + .04)
    const centre = t => glide(up ? 190 : 490, end ? 850 : pitch, t / attack)
    const hiss = band(seed + ch, 1.4, t => centre(t) * 2.5)
    const rush = band(seed + 5 + ch, .85, t => centre(t) * .37)
    const zing = osc(t => glide(pitch * 1.6, pitch * .45, t / attack))
    return t => {
      const dt = t - attack
      const shape = dt < 0 ? (t / attack) ** 1.6 : Math.exp(-dt * 29)
      return move(t) * shape * (.58 * rush(t) + .25 * hiss(t) + .14 * zing(t))
    }
  })
  layer(hits, name + '-strike', frame, end ? 2.6 : up ? .62 : .46, level, ch => {
    const steel = modal(metalModes({ base: pitch, ratios: [1, 1.48, 2.69, 3.97, 5.18],
      seed, decay: end ? 3.6 : 13, tilt: .83, spread: .47 }), ch)
    const core = thump(end ? 165 : 285, end ? 43 : 86 + i * 5, end ? .11 : .041, end ? 6 : 23, 1.65)
    const snap = band(seed + 9 + ch, .72, t => glide(5350, 950, t / .043))
    const arc = band(seed + 18 + ch, 2, t => glide(6200, 2100, t / .19))
    const ticks = crackle(seed + 3, end ? 54 : 90, 510)
    const bolt = osc(t => glide(2550, 145, t / .033))
    return t => .78 * core(t) + .19 * steel(t) + ar(t, .0007, 90) * (.57 * snap(t) + .32 * bolt(t))
      + .41 * arc(t) * ticks(t) * ar(t, .006, end ? 2.7 : 13)
  })
})

// Delayed shock front and a scattering of discharges down the ground fissure.
layer(hits, 'ground', 160, 2.55, -20, ch => {
  const rumble = lowNoise(777 + ch, t => glide(360, 72, t / .68))
  const pulse = thump(86, 39, .37, 3)
  const debris = band(925 + ch, .9, 1740)
  const sparks = crackle(210 + ch, 32, 360)
  const echo = at(.17, thump(107, 49, .085, 5))
  return t => ar(t, .019, 2.3) * (.48 * rumble(t) + .35 * pulse(t))
    + ar(t, .03, 2) * .52 * debris(t) * sparks(t) + .19 * echo(t)
})
// Soft lateral air passes as the blade returns, followed by a longer suspended ring.
for (const [frame, seconds, db] of [[63,.195,-33],[88,.19,-32],[113,.21,-31],[180,.26,-28]]) {
  layer(air, 'turn-' + frame, frame, seconds, db, ch => {
    const move = panSweep(ch,.54,-.54,seconds)
    const wind = band(641 + frame + ch,1.1,t => glide(2380,540,t/seconds))
    const glint = osc(t => glide(3150,1770,t/seconds))
    return t => move(t) * bell(t/seconds) * (.56*wind(t)+.044*glint(t))
  })
}
layer(air,'suspend',134,.38,-31,ch => {
  const air = band(351+ch,1.7,t => glide(480,2620,t/.38))
  const hum = osc(t => glide(587,1175,t/.38))
  return t => bell(t/.38)*(.46*air(t)+.098*hum(t))
})
layer(air, 'settle', 201, 1.1, -33, ch => {
  const silk = band(40 + ch, .8, 620)
  const ring = modal(metalModes({ seed: 17, base: 1175, ratios: [1, 2.69, 4.13], decay: 5, at: .085 }), ch)
  return t => .2 * silk(t) * bell(t / .26) + .14 * ring(t)
})

const mix = track()
let peak = 0
for (let c = 0; c < 2; c++) for (let k = 0; k < length; k++) {
  mix[c][k] = air[c][k] + hits[c][k]
  peak = Math.max(peak, Math.abs(mix[c][k]))
}
const gain = Math.min(1, .79 / peak)
save('swing-only', air, gain)
save('contact-only', hits, gain)
save('hiyuki-lightning', mix, gain)
writeFileSync(join(out, 'cues.json'), JSON.stringify({ fps, gain, cuts: cuts.map(([id, frame, lead]) =>
  ({ id, air: frame - lead, contact: frame })) }, null, 2))

function save(name, [l, r], gain = 1) {
  const size = l.length * 4
  const b = Buffer.alloc(44 + size)
  b.write('RIFF')
  b.writeUInt32LE(36 + size, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(2, 22)
  b.writeUInt32LE(SR, 24)
  b.writeUInt32LE(4 * SR, 28)
  b.writeUInt16LE(4, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(size, 40)
  for (const [c, channel] of [l, r].entries()) channel.forEach((sample, k) => {
    const v = sample * gain
    if (!Number.isFinite(v) || Math.abs(v) > 1) throw Error(name + ' invalid level')
    b.writeInt16LE(Math.round(v * 32767), 44 + 4 * k + 2 * c)
  })
  writeFileSync(join(out, name + '.wav'), b)
}
