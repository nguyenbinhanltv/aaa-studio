// Harbour's sounds, made in code by packages/audio: no recording.
import { at, highNoise, lowNoise, metalModes, modal, mul, render, swell, thump, type Pcm } from '../../../packages/audio/dsp'
import { bladeAir, contact } from '../../../packages/audio/foley'
import { say } from '../../../packages/project-api/words'

interface Row {
  label: string
  group: string
  /** Takes of it: each is another seed. */
  variants?: number
  gain?: number
  /** Heard in other sounds, not by itself in a move. */
  sample?: boolean
  /** The samples it mixes in. */
  mixes?: string[]
  make(seed: number): Pcm
}
const quay = say('Quay', 'Bến cảng'), hook = say('Boathook', 'Sào móc'), crane = say('Crane', 'Cần cẩu'), water = say('Water', 'Nước')
const wave = (seed: number) => mul(lowNoise(seed, 700), (t) => swell(t / 0.9, 0.3))

export const SOUNDS = {
  bell: { label: say('Harbour bell', 'Chuông cảng'), group: quay, variants: 2,
    make: (seed) => render(1.2, (ch) => modal(metalModes({ base: 620, ratios: [1, 2.1, 2.9, 4.3], seed, decay: 3.2 }), ch)) },
  rope: { label: say('Rope lands', 'Dây rơi xuống'), group: quay, gain: 0.8, mixes: ['wave'],
    make: (seed) => render(0.9, (ch) => { const body = contact('body', seed, ch, 4), sea = wave(seed + ch); return (t) => body(t) + 0.4 * sea(t) }) },
  swing: { label: say('Hook swings', 'Sào vung'), group: hook, variants: 3, gain: 0.7, make: (seed) => render(0.45, (ch) => bladeAir(seed, ch, 0.18, 1500, 1)) },
  clang: { label: say('Hook strikes (clang)', 'Sào chạm (keng)'), group: hook, make: (seed) => render(0.7, (ch) => contact('steel', seed, ch, 0.8)) },
  winch: { label: say('Winch turns', 'Tời quay'), group: crane, gain: 0.6, make: (seed) => render(1, (ch) => mul(highNoise(seed + ch, 900), (t) => 0.5 + 0.5 * Math.sin(t * 90))) },
  crate: { label: say('Crate lands', 'Thùng chạm đất'), group: crane, make: (seed) => render(0.8, (ch) => { const low = thump(120, 45, 0.08, 9), skin = at(0.01, contact('stone', seed, ch, 2)); return (t) => low(t) + 0.5 * skin(t) }) },
  wave: { label: say('Small wave', 'Sóng nhỏ'), group: water, sample: true, make: (seed) => render(0.9, (ch) => wave(seed + ch)) },
} satisfies Record<string, Row>
export type SoundKey = keyof typeof SOUNDS
export const ROWS = Object.entries(SOUNDS) as [SoundKey, Row][]
