// What the sound library lists of harbour: its sounds, where each is heard and what it mixes in.
import type { Sound, SoundLibrary } from '../../../packages/project-api/audio'
import { say } from '../../../packages/project-api/words'
import { CRANE_SOUNDS } from '../content/crane'
import { TAKES } from '../content/keeper'
import { ROWS, SOUNDS, type SoundKey } from '../content/sounds'

export const SOURCES = { slot: say('Made in code', 'Dựng bằng mã'), sample: say('Samples', 'Mẫu âm') }
const list: Sound[] = ROWS.map(([key, row]) => ({
  id: `${row.sample ? 'sample' : 'slot'}:${key}`, key, source: row.sample ? 'sample' : 'slot', group: row.group, label: row.label,
  variants: row.variants ?? 1, params: [], sample: row.sample, gain: row.gain,
}))
const uses = [
  ...TAKES.flatMap((t) => (t.sounds ?? []).map(([, key]) => ({ key, who: say('Harbour keeper', 'Người gác cảng'), move: t.label, file: 'projects/harbour/content/keeper.ts' }))),
  ...CRANE_SOUNDS.map(([move, key]) => ({ key, who: say('Quay crane', 'Cần cẩu bến'), move, file: 'projects/harbour/content/crane.ts' })),
]
export const catalogue: SoundLibrary['catalogue'] = () => list
export const usesOf: SoundLibrary['usesOf'] = (key) => uses.filter((u) => u.key === key)
export const samplesOf: SoundLibrary['samplesOf'] = (key) => ((SOUNDS[key as SoundKey] as { mixes?: string[] } | undefined)?.mixes ?? []).map((k) => 'sample:' + k)
