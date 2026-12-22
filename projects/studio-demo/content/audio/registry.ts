// Studio Demo's sound registry (U4.7): one row per sound the project plays. A row says where the sound comes from (a
// procedural recipe in sfxSynth.ts, or a recorded file), how it is mixed (its reverb send, the Foley it layers in, its
// level and its voice rules), who owns it and which moves play it. Everything else is read from here: the engine's
// slot specs and reverb sends (runtime/audio/combatAudioEngine.ts), the bake (sfxSynth.ts synthJobs), the Foley mix
// (runtime/audio/recordings.ts), the Thư viện SFX catalogue and its "Ai dùng" (studio/audio/), and the keys the
// project's levels (the "cue-levels" part of the working document) may name. A fighter names the sounds of its moves
// and actions in its own data (FighterData), by these keys; the project's Studio layer lists the sounds it plays itself
// (studio/audio/catalogue.ts), since content does not name Studio files. Adding a sound is one row here (plus, for a
// new procedural sound, its recipe). The HIYUKI katana cues keep their own table, one row per cue, in
// characters/hiyuki-katana/sfx-cues.ts; CUE_TABLES joins it in.
//
// Pure data: no audio code is imported, so the page can read the names and levels without loading any synthesis.
import { say } from '../../../../packages/project-api/words'
import type { Cue } from '../characters/hiyuki-katana/sfx-cues'

/** How much of a sound goes to the shared reverb: an index into the engine's REVERB_SENDS (dry, 0.1, 0.2, 0.34). */
export type Reverb = 0 | 1 | 2 | 3
/** A named Foley map of runtime/audio/recordings.ts (FOLEY): the recorded cuts a procedural take is layered with. A
 *  pair gives the map an argument (the footstep's boot and sole pair). */
export type FoleyName = 'whoosh' | 'light-hit' | 'heavy-hit' | 'parry' | 'shatter' | 'tile' | 'step' | 'land' | 'skid'
export type FoleyRef = FoleyName | readonly [FoleyName, number]

/** One place a sound is played: who plays it, the move, the file that calls it, and the name that file calls it by
 *  when that is not the row's key (an alias, a voice line's short name). tests/sound-registry.mjs reads the file. */
export interface Use {
  who: string
  move: string
  file: string
  as?: string
}

interface Base {
  /** The name the code plays it by, unique in the project; also its key in the project's levels (lowercase letters,
   *  digits, "_" and "-": the cue-levels document's rule). */
  key: string
  label: string
  /** Its group in the Thư viện SFX. */
  group: string
  /** Who the sound belongs to. */
  owner: string
  reverb: Reverb
  uses: readonly Use[]
}

/** A procedural combat sound, played by name (playSlot) with variation, a voice cap and a cooldown. */
export interface SlotRow extends Base {
  source: 'slot'
  /** The recipe in sfxSynth.ts RECIPES; the key when absent. */
  recipe?: string
  /** Loudest 100 ms of the rendered take, dB RMS (the bake normalises to it); `gain` applies on top at play time. */
  loud: number
  foley: FoleyRef | null
  /** 'detail' joins the ducked tail bus; 'loop' the loop bus. */
  bus: 'sfx' | 'loop' | 'detail'
  gain: number
  pitchSpread: number
  gainSpread: number
  variants: number
  maxVoices: number
  cooldownMs: number
  duckDb?: number
  duckReleaseSec?: number
  loop?: boolean
  /** Older names that still play it (sound('warn')). */
  aliases?: readonly string[]
}

/** A procedural sound played without slot rules (playExtra): footsteps, landing, skid, riser. */
export interface ExtraRow extends Base {
  source: 'extra'
  recipe: 'step' | 'land' | 'skid' | 'rise'
  loud: number
  foley: FoleyRef | null
  bus: 'sfx' | 'detail'
  /** Pitch spread per play, ± fraction. */
  spread: number
  maxVoices: number
  /** Rows that share a pool play in turn when the pool's name is asked for (the four footsteps answer "step"). */
  pool?: string
}

/** A recorded file: a spoken line or a clip's soundtrack. Only these are files; effects are synthesized. */
export interface RecordedRow extends Base {
  source: 'recorded'
  /** Path from projects/studio-demo/content/characters/. */
  file: string
  kind: 'line' | 'track'
}

export type SoundRow = SlotRow | ExtraRow | RecordedRow

const ARENA = say('Training room', 'Phòng tập')
const ALL = say('Every character', 'Mọi nhân vật')
const UI = say('Interface', 'Giao diện')
const HIYUKI = 'HIYUKI'
const CORE = say('Shared combat', 'Chiến đấu chung')
const BOSS = say('Boss, surroundings, interface', 'Boss, môi trường, giao diện')
const COMBAT = 'projects/studio-demo/content/practice/combat.ts'
const HIYUKI_COMBAT = 'projects/studio-demo/content/characters/hiyuki-combat/sound.ts'

const use = (who: string, move: string, file: string, as?: string): Use => (as ? { who, move, file, as } : { who, move, file })

const line = (folder: string, name: string, label: string, group: string, uses: readonly Use[] = []): RecordedRow => ({
  source: 'recorded', key: `${folder}-${name}`, file: `${folder}/${name}.wav`, kind: 'line', label, group, owner: HIYUKI, reverb: 0, uses,
})
const track = (folder: string, name: string, ext: string, label: string, uses: readonly Use[] = []): RecordedRow => ({
  source: 'recorded', key: `${folder}-${name}`, file: `${folder}/${name}.${ext}`, kind: 'track', label, group: say('Clip music', 'Nhạc của clip'), owner: HIYUKI, reverb: 0, uses,
})
const VOICE = say('Lines in the fight', 'Lời thoại trong trận')
const ACTING = say('Acted lines', 'Lời diễn')
const R1 = 'projects/studio-demo/content/characters/hiyuki-r1/index.ts'
const PERFORMANCE = 'projects/studio-demo/content/characters/hiyuki-performance/index.ts'
/** The acting clips play every take of their folder, each on the clip of its name. */
const acted = (name: string) => [use(HIYUKI, say(`Acting clip ${name}`, `Clip diễn ${name}`), PERFORMANCE, '*.wav')]
const TWIN = 'projects/studio-demo/content/characters/hiyuki-twin/index.ts'

export const SOUNDS = [
  // ---- procedural combat slots: core combat and defence
  {
    source: 'slot', key: 'sfx_dodge_whoosh', label: say('Dodge whoosh', 'Gió né'), group: CORE, owner: ARENA, loud: -12.5, foley: 'whoosh', reverb: 1,
    bus: 'sfx', gain: 0.85, pitchSpread: 0.06, gainSpread: 0.06, variants: 2, maxVoices: 3, cooldownMs: 35,
    // The fighters' moves and actions add their own uses (their data files, joined by the library).
    uses: [],
  },
  {
    source: 'slot', key: 'sfx_perfect_dodge_slowmo', label: say('Perfect dodge (slow)', 'Né hoàn hảo (chậm)'), group: CORE, owner: ARENA, loud: -9, foley: null, reverb: 3,
    bus: 'sfx', gain: 0.96, pitchSpread: 0.02, gainSpread: 0.03, variants: 1, maxVoices: 2, cooldownMs: 90, duckDb: -5, duckReleaseSec: 0.42,
    aliases: ['slow'], uses: [],
  },
  {
    source: 'slot', key: 'sfx_parry_clang', label: say('Parry (clang)', 'Đỡ đòn (keng)'), group: CORE, owner: ARENA, loud: -10, foley: 'parry', reverb: 3,
    bus: 'sfx', gain: 1.05, pitchSpread: 0.035, gainSpread: 0.04, variants: 2, maxVoices: 2, cooldownMs: 55, duckDb: -6, duckReleaseSec: 0.36,
    aliases: ['parry'], uses: [use(HIYUKI, say("HIYUKI's parry in the fight", 'Đỡ đòn trong trận của HIYUKI'), HIYUKI_COMBAT)],
  },
  {
    source: 'slot', key: 'sfx_hit_light', label: say('Light hit', 'Trúng nhẹ'), group: CORE, owner: ARENA, loud: -13.3, foley: 'light-hit', reverb: 1,
    bus: 'sfx', gain: 0.84, pitchSpread: 0.065, gainSpread: 0.08, variants: 3, maxVoices: 4, cooldownMs: 24,
    aliases: ['hit'], uses: [use(ALL, say('A light hit', 'Trúng đòn nhẹ'), COMBAT)],
  },
  {
    source: 'slot', key: 'sfx_hit_heavy', label: say('Heavy hit', 'Trúng nặng'), group: CORE, owner: ARENA, loud: -10.5, foley: 'heavy-hit', reverb: 2,
    bus: 'sfx', gain: 1.0, pitchSpread: 0.045, gainSpread: 0.06, variants: 4, maxVoices: 3, cooldownMs: 35, duckDb: -3.5, duckReleaseSec: 0.28,
    aliases: ['boom'], uses: [use(ALL, say('A heavy hit', 'Trúng đòn nặng'), COMBAT)],
  },
  {
    source: 'slot', key: 'sfx_hit_crit_spark', label: say('Critical (sparks)', 'Chí mạng (tia lửa)'), group: CORE, owner: ARENA, loud: -16.5, foley: null, reverb: 2,
    bus: 'detail', gain: 0.72, pitchSpread: 0.07, gainSpread: 0.06, variants: 2, maxVoices: 3, cooldownMs: 30,
    uses: [],
  },
  {
    source: 'slot', key: 'sfx_stagger_break', label: say('Guard break', 'Phá thế'), group: CORE, owner: ARENA, loud: -9.5, foley: 'shatter', reverb: 3,
    bus: 'sfx', gain: 1.08, pitchSpread: 0.02, gainSpread: 0.04, variants: 1, maxVoices: 2, cooldownMs: 120, duckDb: -6, duckReleaseSec: 0.45,
    uses: [use(ALL, say("Breaks the opponent's guard", 'Phá thế đối thủ'), COMBAT)],
  },
  {
    source: 'slot', key: 'sfx_player_hurt', label: say('Hurt', 'Bị thương'), group: CORE, owner: ARENA, loud: -10, foley: 'heavy-hit', reverb: 1,
    bus: 'sfx', gain: 0.92, pitchSpread: 0.05, gainSpread: 0.05, variants: 2, maxVoices: 2, cooldownMs: 65, duckDb: -3, duckReleaseSec: 0.25,
    uses: [use(ALL, say('Takes a hit', 'Bị trúng đòn'), COMBAT)],
  },
  {
    source: 'slot', key: 'sfx_quick_swap_burst', label: say('Character change', 'Đổi nhân vật'), group: CORE, owner: ARENA, loud: -12.3, foley: null, reverb: 2,
    bus: 'sfx', gain: 0.88, pitchSpread: 0.04, gainSpread: 0.05, variants: 2, maxVoices: 2, cooldownMs: 80, duckDb: -3, duckReleaseSec: 0.26,
    uses: [],
  },
  // ---- procedural combat slots: boss telegraphs, environment and interface
  {
    source: 'slot', key: 'sfx_boss_telegraph_parry', label: say('Warning: parry', 'Báo hiệu: đỡ'), group: BOSS, owner: ARENA, loud: -15.5, foley: null, reverb: 2,
    bus: 'sfx', gain: 0.88, pitchSpread: 0.02, gainSpread: 0.03, variants: 1, maxVoices: 2, cooldownMs: 90,
    uses: [use(ALL, say('Warns of an attack to parry', 'Báo hiệu đòn phải đỡ'), COMBAT)],
  },
  {
    source: 'slot', key: 'sfx_boss_telegraph_dodge', label: say('Warning: dodge', 'Báo hiệu: né'), group: BOSS, owner: ARENA, loud: -12.3, foley: null, reverb: 1,
    bus: 'sfx', gain: 0.9, pitchSpread: 0.02, gainSpread: 0.03, variants: 1, maxVoices: 2, cooldownMs: 90,
    aliases: ['warn'],
    uses: [use(ALL, say('Warns of an attack to dodge', 'Báo hiệu đòn phải né'), COMBAT), use('Tacet Construct', say('The shadow (Q) appears', 'Bóng (Q) hiện ra'), 'projects/studio-demo/content/practice/skills.ts', 'warn')],
  },
  {
    source: 'slot', key: 'sfx_env_tile_shift', label: say('Floor tile moves', 'Ô sàn dịch chuyển'), group: BOSS, owner: ARENA, loud: -9.8, foley: 'tile', reverb: 2,
    bus: 'detail', gain: 0.72, pitchSpread: 0.07, gainSpread: 0.08, variants: 3, maxVoices: 3, cooldownMs: 65,
    uses: [],
  },
  {
    source: 'slot', key: 'sfx_env_grapple_hook', label: say('Grapple', 'Móc kéo'), group: BOSS, owner: ARENA, loud: -13, foley: null, reverb: 1,
    bus: 'sfx', gain: 0.9, pitchSpread: 0.045, gainSpread: 0.05, variants: 2, maxVoices: 2, cooldownMs: 60,
    uses: [],
  },
  {
    source: 'slot', key: 'sfx_ui_click_confirm', label: say('Confirm click', 'Bấm xác nhận'), group: BOSS, owner: UI, loud: -21, foley: null, reverb: 0,
    bus: 'sfx', gain: 0.48, pitchSpread: 0.03, gainSpread: 0.03, variants: 2, maxVoices: 3, cooldownMs: 35,
    // Played only by the project's Studio layer: its uses are listed there (studio/audio/catalogue.ts STUDIO_USES).
    uses: [],
  },
  {
    source: 'slot', key: 'sfx_ui_skill_ready', label: say('Skill ready', 'Kỹ năng sẵn sàng'), group: BOSS, owner: UI, loud: -13.4, foley: null, reverb: 0,
    bus: 'sfx', gain: 0.62, pitchSpread: 0.015, gainSpread: 0.02, variants: 1, maxVoices: 2, cooldownMs: 180,
    uses: [],
  },

  // ---- procedural extras: footsteps take turns as "step"
  { source: 'extra', key: 'step', label: say('Footstep 1', 'Bước chân 1'), group: say('Footsteps', 'Bước chân'), owner: ARENA, recipe: 'step', loud: -17, foley: ['step', 0], reverb: 1, bus: 'detail', spread: 0.045, maxVoices: 3, pool: 'step', uses: [] },
  { source: 'extra', key: 'stepB', label: say('Footstep 2', 'Bước chân 2'), group: say('Footsteps', 'Bước chân'), owner: ARENA, recipe: 'step', loud: -17, foley: ['step', 1], reverb: 1, bus: 'detail', spread: 0.045, maxVoices: 3, pool: 'step', uses: [] },
  { source: 'extra', key: 'stepC', label: say('Footstep 3', 'Bước chân 3'), group: say('Footsteps', 'Bước chân'), owner: ARENA, recipe: 'step', loud: -17, foley: ['step', 2], reverb: 1, bus: 'detail', spread: 0.045, maxVoices: 3, pool: 'step', uses: [] },
  { source: 'extra', key: 'stepD', label: say('Footstep 4', 'Bước chân 4'), group: say('Footsteps', 'Bước chân'), owner: ARENA, recipe: 'step', loud: -17, foley: ['step', 3], reverb: 1, bus: 'detail', spread: 0.045, maxVoices: 3, pool: 'step', uses: [] },
  { source: 'extra', key: 'land', label: say('Landing', 'Tiếp đất'), group: say('Extra sounds', 'Âm phụ'), owner: ARENA, recipe: 'land', loud: -14, foley: 'land', reverb: 1, bus: 'detail', spread: 0, maxVoices: 2, uses: [] },
  { source: 'extra', key: 'skid', label: say('Skid', 'Trượt chân'), group: say('Extra sounds', 'Âm phụ'), owner: ARENA, recipe: 'skid', loud: -18, foley: 'skid', reverb: 1, bus: 'detail', spread: 0, maxVoices: 2, uses: [] },
  { source: 'extra', key: 'rise', label: say('Riser', 'Âm dâng'), group: say('Extra sounds', 'Âm phụ'), owner: ARENA, recipe: 'rise', loud: -12, foley: null, reverb: 1, bus: 'sfx', spread: 0, maxVoices: 2, uses: [] },

  // ---- recorded: HIYUKI's spoken lines (VOICEVOX 九州そら) and her clips' soundtracks
  line('hiyuki-combat', 'breath', say('Breath', 'Hơi thở'), VOICE, [use(HIYUKI, say('First cut of the chain', 'Đòn đầu chuỗi chém'), HIYUKI_COMBAT, 'breath')]),
  line('hiyuki-combat', 'parry', say('Parry!', 'Đỡ!'), VOICE, [use(HIYUKI, say('Parry', 'Đỡ đòn'), HIYUKI_COMBAT, 'parry')]),
  line('hiyuki-combat', 'counter', say('Counter', 'Phản đòn'), VOICE, [use(HIYUKI, say('Counter after a parry', 'Phản đòn sau khi đỡ'), HIYUKI_COMBAT, 'counter')]),
  line('hiyuki-combat', 'heavy', say('Heavy attack', 'Đòn nặng'), VOICE, [use(HIYUKI, say('Heavy cut', 'Chém nặng'), HIYUKI_COMBAT, 'heavy')]),
  line('hiyuki-combat', 'jump', say('Jump', 'Nhảy'), VOICE, [use(HIYUKI, say('Cut in the air', 'Chém trên không'), HIYUKI_COMBAT, 'jump')]),
  line('hiyuki-combat', 'thunder', say('Thunder', 'Lôi'), VOICE, [use(HIYUKI, say('Lôi Giáng (Falling Thunder)', 'Lôi Giáng'), R1, 'thunder')]),
  line('hiyuki-combat', 'shadow', say('Picture', 'Ảnh'), VOICE, [use(HIYUKI, say('Ảnh Liệt (Shadow Rend)', 'Ảnh Liệt'), R1, 'shadow')]),
  line('hiyuki-combat', 'fire', say('Fire', 'Hỏa'), VOICE, [use(HIYUKI, say('Hỏa Luân (Fire Wheel)', 'Hỏa Luân'), R1, 'fire')]),
  line('hiyuki-katana', 'sora-freeze', '凍れ。', VOICE, [use(HIYUKI, say('Iai sword, frame 128', 'Kiếm Iai, khung 128'), 'projects/studio-demo/content/characters/hiyuki-katana/sfx.ts', 'sora-freeze')]),
  line('hiyuki-performance', 'allure_bye', 'allure_bye', ACTING, acted('allure_bye')),
  line('hiyuki-performance', 'allure_glance', 'allure_glance', ACTING, acted('allure_glance')),
  line('hiyuki-performance', 'allure_hair', 'allure_hair', ACTING, acted('allure_hair')),
  line('hiyuki-performance', 'allure_lean', 'allure_lean', ACTING, acted('allure_lean')),
  line('hiyuki-performance', 'allure_secret', 'allure_secret', ACTING, acted('allure_secret')),
  line('hiyuki-performance', 'allure_tease', 'allure_tease', ACTING, acted('allure_tease')),
  line('hiyuki-performance', 'cheer', 'cheer', ACTING, acted('cheer')),
  line('hiyuki-performance', 'greet', 'greet', ACTING, acted('greet')),
  line('hiyuki-performance', 'listen', 'listen', ACTING, acted('listen')),
  line('hiyuki-performance', 'ready', 'ready', ACTING, acted('ready')),
  line('hiyuki-performance', 'victory', 'victory', ACTING, acted('victory')),
  line('hiyuki-performance', 'wave_goodbye_01', 'wave_goodbye_01', ACTING, acted('wave_goodbye_01')),
  track('hiyuki-r1', 'loi-giang', 'ogg', say('Lôi Giáng (Falling Thunder)', 'Lôi Giáng'), [use(HIYUKI, say('Lôi Giáng (Falling Thunder)', 'Lôi Giáng'), R1, 'loi-giang.ogg')]),
  track('hiyuki-r1', 'anh-liet', 'ogg', say('Ảnh Liệt (Shadow Rend)', 'Ảnh Liệt'), [use(HIYUKI, say('Ảnh Liệt (Shadow Rend)', 'Ảnh Liệt'), R1, 'anh-liet.ogg')]),
  track('hiyuki-r1', 'hoa-luan', 'ogg', say('Hỏa Luân (Fire Wheel)', 'Hỏa Luân'), [use(HIYUKI, say('Hỏa Luân (Fire Wheel)', 'Hỏa Luân'), R1, 'hoa-luan.ogg')]),
  track('hiyuki-r1', 'hoa-luan-a', 'ogg', say('Hỏa Luân (Fire Wheel), mix A', 'Hỏa Luân (bản A)'), [use(HIYUKI, say('Hỏa Luân (Fire Wheel), mix A', 'Hỏa Luân, bản phối A'), R1, 'hoa-luan-a.ogg')]),
  track('hiyuki-twin', 'violet', 'mp3', 'Violet', [use(HIYUKI, 'Violet', TWIN, 'violet.mp3')]),
  track('hiyuki-twin', 'moon', 'mp3', 'Moon', [use(HIYUKI, 'Moon', TWIN, 'moon.mp3')]),
  track('hiyuki-twin', 'star', 'mp3', 'Star', [use(HIYUKI, 'Star', TWIN, 'star.mp3')]),
  track('hiyuki-twin', 'unity', 'mp3', 'Unity', [use(HIYUKI, 'Unity', TWIN, 'unity.mp3')]),
  track('hiyuki-twin', 'jade', 'mp3', 'Jade', [use(HIYUKI, 'Jade', TWIN, 'jade.mp3')]),
  track('hiyuki-twin', 'lightning', 'ogg', 'Lightning', [use(HIYUKI, 'Lightning', TWIN, 'lightning.ogg')]),
  track('hiyuki-twin', 'water', 'ogg', 'Water', [use(HIYUKI, 'Water', TWIN, 'water.ogg')]),
] as const satisfies readonly SoundRow[]

/** A character's own cue table (one row per cue, with its recipe and its frame on the clip), joined to the registry
 *  under its owner and group. Loaded when asked for: the recipes are code. */
export interface CueTable {
  owner: string
  group: string
  load(): Promise<{ cues: readonly Cue[]; /** The gain its player plays each cue at. */ gain: number }>
}
export const CUE_TABLES: readonly CueTable[] = [
  { owner: HIYUKI, group: say('Iai sword', 'Kiếm Iai'), load: () => import('../characters/hiyuki-katana/sfx-cues').then((m) => ({ cues: m.CUES, gain: m.CUE_GAIN })) },
]

type Row = (typeof SOUNDS)[number]
export type SfxSlot = Extract<Row, { source: 'slot' }>['key']
export type ExtraSound = Extract<Row, { source: 'extra' }>['key']
export type RecordedSound = Extract<Row, { source: 'recorded' }>['key']

const byKey = new Map<string, SoundRow>(SOUNDS.map((r) => [r.key, r]))
/** The row of a key, or undefined (a katana cue, a sound that went). */
export const rowOf = (key: string): SoundRow | undefined => byKey.get(key)
export const SLOT_ROWS: readonly SlotRow[] = SOUNDS.filter((r): r is Extract<Row, { source: 'slot' }> => r.source === 'slot')
export const EXTRA_ROWS: readonly ExtraRow[] = SOUNDS.filter((r): r is Extract<Row, { source: 'extra' }> => r.source === 'extra')
export const RECORDED_ROWS: readonly RecordedRow[] = SOUNDS.filter((r): r is Extract<Row, { source: 'recorded' }> => r.source === 'recorded')

/** The slot's spec as the engine reads it. */
export type AudioSlotSpec = SlotRow & { readonly id: SfxSlot }
export const COMBAT_AUDIO_SLOTS = Object.fromEntries(SLOT_ROWS.map((r) => [r.key, { ...r, id: r.key }])) as unknown as Readonly<Record<SfxSlot, AudioSlotSpec>>
export const ALL_COMBAT_AUDIO_SLOTS = SLOT_ROWS.map((r) => r.key) as readonly SfxSlot[]
/** Older names (sound('warn')) and the slot each plays. */
/** Each pool's members in order, by the pool's name (the four footsteps under "step"). */
export const POOLS: Readonly<Record<string, readonly ExtraSound[]>> = EXTRA_ROWS.reduce<Record<string, ExtraSound[]>>((o, r) => {
  if (r.pool) (o[r.pool] ??= []).push(r.key as ExtraSound)
  return o
}, {})
export const ALIASES = Object.fromEntries(SLOT_ROWS.flatMap((r) => (r.aliases ?? []).map((a) => [a, r.key]))) as Readonly<Record<string, SfxSlot>>

/** The keys a project level may name, with their labels: every row played by its own name (a pool's members answer
 *  to the pool's name) and every cue of the cue tables. */
export async function levelKeys(): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  for (const r of SOUNDS) if (!('pool' in r) || r.pool === r.key) out[r.key] = r.label
  for (const t of CUE_TABLES) for (const c of (await t.load()).cues) out[c.id] = `${t.owner} · ${t.group}: ${c.id}`
  return out
}
