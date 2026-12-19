// Canonical mono PCM produced by tools/audio/pack-foley.py. See LICENSES/foley.md.
import regions from './foley-index.json'
import { loudest, SR, type Pcm } from './dsp'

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
export function loadBank(): Promise<Bank> {
  return pending ??= (async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 2200)
    try {
      const res = await fetch(new URL('./foley-bank.wav', import.meta.url), { signal: controller.signal })
      if (!res.ok) throw new Error('HTTP ' + res.status)
      return unpack(await res.arrayBuffer())
    } catch (e) {
      console.warn('Foley unavailable, using synthesized effects', e)
      return null
    } finally {
      clearTimeout(timer)
    }
  })()
}

// One voice owns the recorded attack, procedural body and tail. All layers
// share direction, distance, stealing, cancellation and reverb at playback.
export function mixFoley(p: Pcm, bank: Bank, id: string, v = 0): Pcm {
  if (!bank) return p
  const {l,r} = p
  const n = l.length
  const sec = n / SR
  const cuts: [string, number, number, number, number, number][] = []
  // For wind, time marks the apex. For contact it marks the leading edge.
  function add(name: string, gain: number, rate = 1, time = 0, pan = 0, travel = 0) {
    cuts.push([name,gain,rate,time,pan,travel])
  }
  let dry = .25
  const num = Number(id.split('-').at(-1)) || 0
  if (id.endsWith('-air')) {
    const k = id.startsWith('dome') ? Number(id.split('-')[2]) : id === 'cut2-air' ? 1 : 0
    const dir = k % 2 ? -1 : 1
    add('wind' + (10 + k % 4), 1, 1, sec * .45, 0, dir)
    add('wind' + (1 + k % 8), .6, 1.08, sec * .41, 0, dir)
  } else if (id.startsWith('space-cut-') || id.startsWith('dome-cut-')) {
    add('edge' + (1 + num % 2), .78, .67 + num % 5 * .065, 0, num % 2 ? .32 : -.32)
    add('ice' + (num % 3), num < 3 || num === 13 ? .78 : .36, .78 + num % 4 * .09, .008)
    dry = .45
  } else switch (id) {
    case 'sfx_rin_slash_light':
    case 'sfx_rin_slash_heavy': {
      const heavy = id.endsWith('heavy')
      add('wind' + (heavy ? [7,9][v] : [4,5,2][v]), 1, heavy ? .8 : 1.12, sec * .39, 0, 1)
      add('wind' + (10 + v), .62, heavy ? .85 : 1.16, sec * .44, 0, 1)
      add('buckle', heavy ? .42 : .27, .88 + .12*v, sec * .52, .34)
      add('cloth' + v, .21, 1.08)
      break
    }
    case 'sfx_qing_aero_slash':
    case 'sfx_qing_flying_sword_volley':
      add('wind' + (11+v), 1, 1.25, .105, 0, 1)
      add('draw' + v, .39, 1.08, .012, .2)
      dry = .4
      break
    case 'sfx_dodge_whoosh':
    case 'sfx_eclipse_rush':
    case 'sfx_cutscene_whoosh':
    case 'spin':
    case 'ground-slash':
      add('wind' + (6+v), 1, .79, sec * .46, 0, v ? -1 : 1)
      add('cloth' + v, .48, .85)
      break
    case 'sfx_hit_light':
      add('tap' + v, .94, 1.09)
      add('edge' + (1+v%2), .28, .53 + .06*v)
      add('cloth' + v, .41, 1.16, .006)
      break
    case 'sfx_hit_heavy':
    case 'sfx_player_hurt':
      add('punch' + v, .83, 1.06)
      add('tap' + (3-v), .86, .89, .004)
      add('edge' + (1+v%2), .32, .42 + .045*v)
      add('cloth' + v%3, .34, .9, .013)
      break
    case 'sfx_parry_clang':
      add('blade' + v, 1, v ? .51 : .58)
      add('edge' + (v+1), .59, .71, .004, -.18)
      add('tap' + v, .78, .8)
      dry = .33
      break
    case 'sfx_stagger_break':
    case 'sfx_boss_cataclysm_slam':
    case 'sfx_boss_vortex_monolith':
    case 'sfx_eclipse_drop':
    case 'sfx_qing_heavens_reckoning':
    case 'sfx_qing_liberation_burst':
    case 'flash':
    case 'starburst':
    case 'spin-burst':
    case 'iai-boom':
      add('rock' + (v+id.length)%4, .78, .87)
      add('ice2', .77, .64, .014, -.11)
      add('tap' + v, .62, 1.07)
      add('ice3', .32, .81, .07, .42)
      dry = .46
      break
    case 'sfx_env_tile_shift':
    case 'sfx_boss_claw_dash':
      add('rock' + v, .69, 1.15)
      add('draw' + v, .66, .66)
      add('ice1', .38, .48, .04)
      break
    case 'step': case 'stepB': case 'stepC': case 'stepD': {
      const k = ['step','stepB','stepC','stepD'].indexOf(id)
      add('boot' + k, .8, 1.08)
      add('foot' + k, .84, 1, .009, k%2 ? .1 : -.1)
      dry = .18
      break
    }
    case 'skid': case 'land':
      add(id==='land' ? 'jump' : 'cloth2', .8)
      add('foot2', 1, id==='land' ? .78 : .63)
      if (id==='land') add('punch1', .7)
      break
    case 'cut1': case 'cut2': case 'sliver': case 'iai-draw': {
      const k = id==='cut1' ? 0 : id==='cut2' ? 1 : 2
      add('blade' + k, .78, .63 + k*.072)
      add('tap' + k, .83, 1.07, .004)
      add('ice' + k, .52, .89, .015, .18)
      break
    }
    case 'ice-charge': case 'crystal': case 'crumble': case 'iai-sparks':
      add(id==='crumble' ? 'ice4' : 'ice0', .95, id==='crystal' ? .62 : .94)
      add(id==='ice-charge' ? 'ice1' : 'ice3', .46, .76, .045, -.35)
      dry = .39
      break
    default: return p
  }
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
