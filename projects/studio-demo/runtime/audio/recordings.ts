// Canonical mono PCM produced by projects/studio-demo/pipelines/audio/pack-foley.py. See LICENSES/foley.md.
import regions from '../../content/audio/foley-index.json'
import { loudest, SR, type Pcm } from '../../../../packages/audio/dsp'
import { rowOf, type FoleyName } from '../../content/audio/registry'

export type Bank = Int16Array | null
const index: Record<string, number[]> = regions
const samples = Object.values(regions).reduce((n, [, size]) => n + size, 0)

export function unpack(data: ArrayBuffer): Int16Array {
  const v = new DataView(data)
  if (data.byteLength !== 44 + 2 * samples || v.getUint32(0) !== 0x52494646 ||
      v.getUint32(8) !== 0x57415645 || v.getUint16(20, true) !== 1 ||
      v.getUint16(22, true) !== 1 || v.getUint32(24, true) !== SR ||
      v.getUint16(34, true) !== 16 || v.getUint32(36) !== 0x64617461 ||
      v.getUint32(40, true) !== 2 * samples) throw new Error('Invalid Foley bank')
  return new Int16Array(data, 44)
}

let pending: Promise<Bank> | undefined
/** The bank, or null after `limit` ms or an error. A bank that came is kept; one that did not is asked for again by the
 *  next caller. */
export function loadBank(limit = 2200): Promise<Bank> {
  return pending ??= (async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), limit)
    try {
      const res = await fetch(new URL('../../content/audio/foley-bank.wav', import.meta.url), { signal: controller.signal })
      if (!res.ok) throw new Error('HTTP ' + res.status)
      return unpack(await res.arrayBuffer())
    } catch (e) {
      console.warn('Foley unavailable, using synthesized effects', e)
      pending = undefined
      return null
    } finally {
      clearTimeout(timer)
    }
  })()
}

/** Adds one recorded cut: a region of the bank, its gain, rate, time (for wind the apex, for contact the leading
 *  edge), pan and travel across the field. */
type Add = (name: string, gain: number, rate?: number, time?: number, pan?: number, travel?: number) => void
/** A Foley map: the cuts one take of a sound layers in; returns the level the procedural take keeps (dry). `v` is the
 *  take, `sec` its length, `arg` the registry row's argument, `id` the sound's name. */
type FoleyMap = (add: Add, o: { v: number; sec: number; arg: number; id: string }) => number

/** The Foley maps a registry row names (content/audio/registry.ts, `foley`). */
export const FOLEY: Record<FoleyName, FoleyMap> = {
  whoosh(add, { v, sec }) {
    add('wind' + (6+v), 1, .79, sec * .46, 0, v ? -1 : 1)
    add('cloth' + v, .48, .85)
    return .25
  },
  'light-hit'(add, { v }) {
    add('tap' + v, .94, 1.09)
    add('edge' + (1+v%2), .28, .53 + .06*v)
    add('cloth' + v, .41, 1.16, .006)
    return .25
  },
  'heavy-hit'(add, { v }) {
    add('punch' + v, .83, 1.06)
    add('tap' + (3-v), .86, .89, .004)
    add('edge' + (1+v%2), .32, .42 + .045*v)
    add('cloth' + v%3, .34, .9, .013)
    return .25
  },
  parry(add, { v }) {
    add('blade' + v, 1, v ? .51 : .58)
    add('edge' + (v+1), .59, .71, .004, -.18)
    add('tap' + v, .78, .8)
    return .33
  },
  shatter(add, { v, id }) {
    add('rock' + (v+id.length)%4, .78, .87)
    add('ice2', .77, .64, .014, -.11)
    add('tap' + v, .62, 1.07)
    add('ice3', .32, .81, .07, .42)
    return .46
  },
  tile(add, { v }) {
    add('rock' + v, .69, 1.15)
    add('draw' + v, .66, .66)
    add('ice1', .38, .48, .04)
    return .25
  },
  step(add, { arg: k }) {
    add('boot' + k, .8, 1.08)
    add('foot' + k, .84, 1, .009, k%2 ? .1 : -.1)
    return .18
  },
  land(add) {
    add('jump', .8)
    add('foot2', 1, .78)
    add('punch1', .7)
    return .25
  },
  skid(add) {
    add('cloth2', .8)
    add('foot2', 1, .63)
    return .25
  },
}

// The HIYUKI katana cues (characters/hiyuki-katana/sfx-cues.ts) by their names: their cuts follow the cut's number
// and direction, so these read the name itself.
function cueFoley(id: string, add: Add, sec: number, v: number): number | null {
  const num = Number(id.split('-').at(-1)) || 0
  if (id.endsWith('-air')) {
    const k = id.startsWith('dome') ? Number(id.split('-')[2]) : id === 'cut2-air' ? 1 : 0
    const dir = k % 2 ? -1 : 1
    add('wind' + (10 + k % 4), 1, 1, sec * .45, 0, dir)
    add('wind' + (1 + k % 8), .6, 1.08, sec * .41, 0, dir)
    return .25
  }
  if (id.startsWith('space-cut-') || id.startsWith('dome-cut-')) {
    add('edge' + (1 + num % 2), .78, .67 + num % 5 * .065, 0, num % 2 ? .32 : -.32)
    add('ice' + (num % 3), num < 3 || num === 13 ? .78 : .36, .78 + num % 4 * .09, .008)
    return .45
  }
  switch (id) {
    case 'spin': case 'ground-slash': return FOLEY.whoosh(add, { v, sec, arg: 0, id })
    case 'flash': case 'starburst': case 'spin-burst': case 'iai-boom': return FOLEY.shatter(add, { v, sec, arg: 0, id })
    case 'cut1': case 'cut2': case 'sliver': case 'iai-draw': {
      const k = id==='cut1' ? 0 : id==='cut2' ? 1 : 2
      add('blade' + k, .78, .63 + k*.072)
      add('tap' + k, .83, 1.07, .004)
      add('ice' + k, .52, .89, .015, .18)
      return .25
    }
    case 'ice-charge': case 'crystal': case 'crumble': case 'iai-sparks':
      add(id==='crumble' ? 'ice4' : 'ice0', .95, id==='crystal' ? .62 : .94)
      add(id==='ice-charge' ? 'ice1' : 'ice3', .46, .76, .045, -.35)
      return .39
  }
  return null
}

// One voice owns the recorded attack, procedural body and tail. All layers
// share direction, distance, stealing, cancellation and reverb at playback.
/** Layers a procedural take with its Foley: the map its registry row names, else the katana cue rules by name. A sound
 *  with neither (or no bank) stays as it is. */
export function mixFoley(p: Pcm, bank: Bank, id: string, v = 0): Pcm {
  if (!bank) return p
  const {l,r} = p
  const n = l.length
  const sec = n / SR
  const cuts: [string, number, number, number, number, number][] = []
  const add: Add = (name, gain, rate = 1, time = 0, pan = 0, travel = 0) => {
    cuts.push([name,gain,rate,time,pan,travel])
  }
  const row = rowOf(id)
  let dry: number | null
  if (row) {
    const ref = row.source === 'recorded' ? null : row.foley
    if (!ref) return p
    const [name, arg] = typeof ref === 'string' ? [ref, 0] : ref
    dry = FOLEY[name](add, { v, sec, arg, id })
  } else dry = cueFoley(id, add, sec, v)
  if (dry === null) return p
  const level = loudest(l,r)
  for (let i=0;i<n;i++) {
    l[i] *= dry
    r[i] *= dry
  }
  for (const [key, gain, rate, time, pan, travel] of cuts) {
    const [offset, length, apex] = index[key]
    const first = Math.round(time*SR - apex/rate)
    const stop = Math.min(n, first + Math.floor((length-1)/rate))
    const fade = Math.min(1152,(stop-first)*.22)
    for (let i=Math.max(0,first); i<stop; i++) {
      const x = (i-first)*rate
      const j = Math.floor(x)
      const a = bank[offset+j]
      const mono = (a + (bank[offset+j+1]-a)*(x-j)) * (gain/32768)
      const val = mono * Math.min(1,i/38,(stop-1-i)/fade)
      const pos = pan + travel * Math.max(-.63, Math.min(.63,(i-time*SR)/3600))
      l[i] += val * Math.sqrt(1-pos)
      r[i] += val * Math.sqrt(1+pos)
    }
  }
  const trim = level / Math.max(1e-6,loudest(l,r))
  for (const channel of [l,r]) for (let i=0;i<n;i++) {
    const x = channel[i]*trim
    channel[i] = Math.abs(x)<.68 ? x : Math.sign(x)*(.68+.26*Math.tanh((Math.abs(x)-.68)/.26))
  }
  return p
}
