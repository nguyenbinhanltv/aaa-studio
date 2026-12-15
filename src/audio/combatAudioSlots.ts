export type BgmSlot =
  | 'bgm_phase1_duel'
  | 'bgm_chase_intermission'
  | 'bgm_phase2_colossal'
  | 'bgm_victory_ambient'

export type CoreCombatSlot =
  | 'sfx_dodge_whoosh'
  | 'sfx_perfect_dodge_slowmo'
  | 'sfx_parry_clang'
  | 'sfx_hit_light'
  | 'sfx_hit_heavy'
  | 'sfx_hit_crit_spark'
  | 'sfx_stagger_break'
  | 'sfx_player_hurt'
  | 'sfx_quick_swap_burst'

export type RinKitSlot =
  | 'sfx_rin_slash_light'
  | 'sfx_rin_slash_heavy'
  | 'sfx_rin_rift_dash'
  | 'sfx_rin_sword_shadow_summon'
  | 'sfx_rin_plunge_recall'
  | 'sfx_rin_manifest_transform'
  | 'sfx_rin_greatsword_cleave'
  | 'sfx_rin_tidal_vortex'
  | 'sfx_rin_sky_cleave_finisher'

export type QingxiaoKitSlot =
  | 'sfx_qing_sheathe_draw'
  | 'sfx_qing_guqin_pluck_single'
  | 'sfx_qing_guqin_chord_gliss'
  | 'sfx_qing_aero_slash'
  | 'sfx_qing_sword_flight_wind'
  | 'sfx_qing_flying_sword_volley'
  | 'sfx_qing_heavens_reckoning'
  | 'sfx_qing_liberation_burst'

export type BossEnvUiSlot =
  | 'sfx_boss_telegraph_parry'
  | 'sfx_boss_telegraph_dodge'
  | 'sfx_boss_claw_dash'
  | 'sfx_boss_colossal_roar'
  | 'sfx_boss_vortex_monolith'
  | 'sfx_boss_cataclysm_slam'
  | 'sfx_env_tile_shift'
  | 'sfx_env_grapple_hook'
  | 'sfx_ui_click_confirm'
  | 'sfx_ui_skill_ready'
  | 'sfx_cutscene_whoosh'

export type SfxSlot = CoreCombatSlot | RinKitSlot | QingxiaoKitSlot | BossEnvUiSlot
export type CombatAudioSlot = BgmSlot | SfxSlot

export type AudioCategory = 'bgm' | 'core' | 'rin' | 'qingxiao' | 'boss_env_ui'
export type AudioBusName = 'bgm' | 'sfx' | 'loop'

export interface AudioSlotSpec {
  readonly id: CombatAudioSlot
  readonly category: AudioCategory
  readonly bus: AudioBusName
  readonly gain: number
  readonly pitchSpread: number
  readonly gainSpread: number
  readonly variants: number
  readonly maxVoices: number
  readonly cooldownMs: number
  readonly duckDb?: number
  readonly duckReleaseSec?: number
  readonly loop?: boolean
}

export const BGM_SLOTS: readonly BgmSlot[] = [
  'bgm_phase1_duel',
  'bgm_chase_intermission',
  'bgm_phase2_colossal',
  'bgm_victory_ambient',
] as const

export const COMBAT_AUDIO_SLOTS: Readonly<Record<CombatAudioSlot, AudioSlotSpec>> = {
  // ---- 1. BGM (4 looping tracks; the only slots that play audio files)
  bgm_phase1_duel: {
    id: 'bgm_phase1_duel',
    category: 'bgm',
    bus: 'bgm',
    gain: 0.48,
    pitchSpread: 0,
    gainSpread: 0,
    variants: 1,
    maxVoices: 1,
    cooldownMs: 0,
    loop: true,
  },
  bgm_chase_intermission: {
    id: 'bgm_chase_intermission',
    category: 'bgm',
    bus: 'bgm',
    gain: 0.50,
    pitchSpread: 0,
    gainSpread: 0,
    variants: 1,
    maxVoices: 1,
    cooldownMs: 0,
    loop: true,
  },
  bgm_phase2_colossal: {
    id: 'bgm_phase2_colossal',
    category: 'bgm',
    bus: 'bgm',
    gain: 0.52,
    pitchSpread: 0,
    gainSpread: 0,
    variants: 1,
    maxVoices: 1,
    cooldownMs: 0,
    loop: true,
  },
  bgm_victory_ambient: {
    id: 'bgm_victory_ambient',
    category: 'bgm',
    bus: 'bgm',
    gain: 0.44,
    pitchSpread: 0,
    gainSpread: 0,
    variants: 1,
    maxVoices: 1,
    cooldownMs: 0,
    loop: true,
  },

  // ---- 2. Core Combat & Defense (9 SFX)
  sfx_dodge_whoosh: {
    id: 'sfx_dodge_whoosh',
    category: 'core',
    bus: 'sfx',
    gain: 0.85,
    pitchSpread: 0.06,
    gainSpread: 0.06,
    variants: 2,
    maxVoices: 3,
    cooldownMs: 35,
  },
  sfx_perfect_dodge_slowmo: {
    id: 'sfx_perfect_dodge_slowmo',
    category: 'core',
    bus: 'sfx',
    gain: 0.96,
    pitchSpread: 0.02,
    gainSpread: 0.03,
    variants: 1,
    maxVoices: 2,
    cooldownMs: 90,
    duckDb: -5,
    duckReleaseSec: 0.42,
  },
  sfx_parry_clang: {
    id: 'sfx_parry_clang',
    category: 'core',
    bus: 'sfx',
    gain: 1.05,
    pitchSpread: 0.035,
    gainSpread: 0.04,
    variants: 2,
    maxVoices: 2,
    cooldownMs: 55,
    duckDb: -6,
    duckReleaseSec: 0.36,
  },
  sfx_hit_light: {
    id: 'sfx_hit_light',
    category: 'core',
    bus: 'sfx',
    gain: 0.84,
    pitchSpread: 0.065,
    gainSpread: 0.08,
    variants: 3,
    maxVoices: 4,
    cooldownMs: 24,
  },
  sfx_hit_heavy: {
    id: 'sfx_hit_heavy',
    category: 'core',
    bus: 'sfx',
    gain: 1.0,
    pitchSpread: 0.045,
    gainSpread: 0.06,
    variants: 2,
    maxVoices: 3,
    cooldownMs: 35,
    duckDb: -3.5,
    duckReleaseSec: 0.28,
  },
  sfx_hit_crit_spark: {
    id: 'sfx_hit_crit_spark',
    category: 'core',
    bus: 'sfx',
    gain: 0.72,
    pitchSpread: 0.07,
    gainSpread: 0.06,
    variants: 2,
    maxVoices: 3,
    cooldownMs: 30,
  },
  sfx_stagger_break: {
    id: 'sfx_stagger_break',
    category: 'core',
    bus: 'sfx',
    gain: 1.08,
    pitchSpread: 0.02,
    gainSpread: 0.04,
    variants: 1,
    maxVoices: 2,
    cooldownMs: 120,
    duckDb: -6,
    duckReleaseSec: 0.45,
  },
  sfx_player_hurt: {
    id: 'sfx_player_hurt',
    category: 'core',
    bus: 'sfx',
    gain: 0.92,
    pitchSpread: 0.05,
    gainSpread: 0.05,
    variants: 2,
    maxVoices: 2,
    cooldownMs: 65,
    duckDb: -3,
    duckReleaseSec: 0.25,
  },
  sfx_quick_swap_burst: {
    id: 'sfx_quick_swap_burst',
    category: 'core',
    bus: 'sfx',
    gain: 0.88,
    pitchSpread: 0.04,
    gainSpread: 0.05,
    variants: 2,
    maxVoices: 2,
    cooldownMs: 80,
    duckDb: -3,
    duckReleaseSec: 0.26,
  },

  // ---- 3. Rin Dual-Form Kit (9 SFX)
  sfx_rin_slash_light: {
    id: 'sfx_rin_slash_light',
    category: 'rin',
    bus: 'sfx',
    gain: 0.86,
    pitchSpread: 0.07,
    gainSpread: 0.08,
    variants: 3,
    maxVoices: 4,
    cooldownMs: 25,
  },
  sfx_rin_slash_heavy: {
    id: 'sfx_rin_slash_heavy',
    category: 'rin',
    bus: 'sfx',
    gain: 0.96,
    pitchSpread: 0.05,
    gainSpread: 0.06,
    variants: 2,
    maxVoices: 3,
    cooldownMs: 35,
  },
  sfx_rin_rift_dash: {
    id: 'sfx_rin_rift_dash',
    category: 'rin',
    bus: 'sfx',
    gain: 0.94,
    pitchSpread: 0.04,
    gainSpread: 0.05,
    variants: 2,
    maxVoices: 2,
    cooldownMs: 55,
  },
  sfx_rin_sword_shadow_summon: {
    id: 'sfx_rin_sword_shadow_summon',
    category: 'rin',
    bus: 'sfx',
    gain: 0.82,
    pitchSpread: 0.055,
    gainSpread: 0.05,
    variants: 2,
    maxVoices: 4,
    cooldownMs: 30,
  },
  sfx_rin_plunge_recall: {
    id: 'sfx_rin_plunge_recall',
    category: 'rin',
    bus: 'sfx',
    gain: 0.98,
    pitchSpread: 0.03,
    gainSpread: 0.05,
    variants: 1,
    maxVoices: 2,
    cooldownMs: 80,
    duckDb: -4,
    duckReleaseSec: 0.34,
  },
  sfx_rin_manifest_transform: {
    id: 'sfx_rin_manifest_transform',
    category: 'rin',
    bus: 'sfx',
    gain: 1.05,
    pitchSpread: 0.02,
    gainSpread: 0.03,
    variants: 1,
    maxVoices: 2,
    cooldownMs: 140,
    duckDb: -5.5,
    duckReleaseSec: 0.45,
  },
  sfx_rin_greatsword_cleave: {
    id: 'sfx_rin_greatsword_cleave',
    category: 'rin',
    bus: 'sfx',
    gain: 0.96,
    pitchSpread: 0.055,
    gainSpread: 0.06,
    variants: 2,
    maxVoices: 3,
    cooldownMs: 35,
    duckDb: -2.5,
    duckReleaseSec: 0.24,
  },
  sfx_rin_tidal_vortex: {
    id: 'sfx_rin_tidal_vortex',
    category: 'rin',
    bus: 'sfx',
    gain: 0.94,
    pitchSpread: 0.035,
    gainSpread: 0.05,
    variants: 1,
    maxVoices: 2,
    cooldownMs: 90,
    duckDb: -3.5,
    duckReleaseSec: 0.35,
  },
  sfx_rin_sky_cleave_finisher: {
    id: 'sfx_rin_sky_cleave_finisher',
    category: 'rin',
    bus: 'sfx',
    gain: 1.15,
    pitchSpread: 0.02,
    gainSpread: 0.03,
    variants: 1,
    maxVoices: 2,
    cooldownMs: 150,
    duckDb: -6,
    duckReleaseSec: 0.48,
  },

  // ---- 4. Qingxiao Xianxia / Guqin Kit (8 SFX)
  sfx_qing_sheathe_draw: {
    id: 'sfx_qing_sheathe_draw',
    category: 'qingxiao',
    bus: 'sfx',
    gain: 0.76,
    pitchSpread: 0.045,
    gainSpread: 0.05,
    variants: 2,
    maxVoices: 3,
    cooldownMs: 40,
  },
  sfx_qing_guqin_pluck_single: {
    id: 'sfx_qing_guqin_pluck_single',
    category: 'qingxiao',
    bus: 'sfx',
    gain: 0.82,
    pitchSpread: 0.012,
    gainSpread: 0.04,
    variants: 2,
    maxVoices: 6,
    cooldownMs: 18,
  },
  sfx_qing_guqin_chord_gliss: {
    id: 'sfx_qing_guqin_chord_gliss',
    category: 'qingxiao',
    bus: 'sfx',
    gain: 0.88,
    pitchSpread: 0.015,
    gainSpread: 0.04,
    variants: 2,
    maxVoices: 3,
    cooldownMs: 65,
    duckDb: -2.5,
    duckReleaseSec: 0.30,
  },
  sfx_qing_aero_slash: {
    id: 'sfx_qing_aero_slash',
    category: 'qingxiao',
    bus: 'sfx',
    gain: 0.84,
    pitchSpread: 0.065,
    gainSpread: 0.07,
    variants: 3,
    maxVoices: 4,
    cooldownMs: 24,
  },
  sfx_qing_sword_flight_wind: {
    id: 'sfx_qing_sword_flight_wind',
    category: 'qingxiao',
    bus: 'loop',
    gain: 0.42,
    pitchSpread: 0,
    gainSpread: 0,
    variants: 1,
    maxVoices: 1,
    cooldownMs: 0,
    loop: true,
  },
  sfx_qing_flying_sword_volley: {
    id: 'sfx_qing_flying_sword_volley',
    category: 'qingxiao',
    bus: 'sfx',
    gain: 0.78,
    pitchSpread: 0.07,
    gainSpread: 0.06,
    variants: 3,
    maxVoices: 4,
    cooldownMs: 28,
  },
  sfx_qing_heavens_reckoning: {
    id: 'sfx_qing_heavens_reckoning',
    category: 'qingxiao',
    bus: 'sfx',
    gain: 1.06,
    pitchSpread: 0.025,
    gainSpread: 0.04,
    variants: 1,
    maxVoices: 2,
    cooldownMs: 120,
    duckDb: -5.5,
    duckReleaseSec: 0.44,
  },
  sfx_qing_liberation_burst: {
    id: 'sfx_qing_liberation_burst',
    category: 'qingxiao',
    bus: 'sfx',
    gain: 1.14,
    pitchSpread: 0.02,
    gainSpread: 0.03,
    variants: 1,
    maxVoices: 2,
    cooldownMs: 150,
    duckDb: -6,
    duckReleaseSec: 0.48,
  },

  // ---- 5. Suhsin Fox Boss, Environment & UI (11 SFX)
  sfx_boss_telegraph_parry: {
    id: 'sfx_boss_telegraph_parry',
    category: 'boss_env_ui',
    bus: 'sfx',
    gain: 0.88,
    pitchSpread: 0.02,
    gainSpread: 0.03,
    variants: 1,
    maxVoices: 2,
    cooldownMs: 90,
  },
  sfx_boss_telegraph_dodge: {
    id: 'sfx_boss_telegraph_dodge',
    category: 'boss_env_ui',
    bus: 'sfx',
    gain: 0.90,
    pitchSpread: 0.02,
    gainSpread: 0.03,
    variants: 1,
    maxVoices: 2,
    cooldownMs: 90,
  },
  sfx_boss_claw_dash: {
    id: 'sfx_boss_claw_dash',
    category: 'boss_env_ui',
    bus: 'sfx',
    gain: 0.94,
    pitchSpread: 0.06,
    gainSpread: 0.06,
    variants: 2,
    maxVoices: 3,
    cooldownMs: 45,
  },
  sfx_boss_colossal_roar: {
    id: 'sfx_boss_colossal_roar',
    category: 'boss_env_ui',
    bus: 'sfx',
    gain: 1.10,
    pitchSpread: 0.03,
    gainSpread: 0.04,
    variants: 1,
    maxVoices: 2,
    cooldownMs: 220,
    duckDb: -5.5,
    duckReleaseSec: 0.48,
  },
  sfx_boss_vortex_monolith: {
    id: 'sfx_boss_vortex_monolith',
    category: 'boss_env_ui',
    bus: 'sfx',
    gain: 0.88,
    pitchSpread: 0.065,
    gainSpread: 0.06,
    variants: 2,
    maxVoices: 3,
    cooldownMs: 55,
    duckDb: -2.5,
    duckReleaseSec: 0.28,
  },
  sfx_boss_cataclysm_slam: {
    id: 'sfx_boss_cataclysm_slam',
    category: 'boss_env_ui',
    bus: 'sfx',
    gain: 1.15,
    pitchSpread: 0.02,
    gainSpread: 0.03,
    variants: 1,
    maxVoices: 2,
    cooldownMs: 180,
    duckDb: -6,
    duckReleaseSec: 0.50,
  },
  sfx_env_tile_shift: {
    id: 'sfx_env_tile_shift',
    category: 'boss_env_ui',
    bus: 'sfx',
    gain: 0.72,
    pitchSpread: 0.07,
    gainSpread: 0.08,
    variants: 3,
    maxVoices: 3,
    cooldownMs: 65,
  },
  sfx_env_grapple_hook: {
    id: 'sfx_env_grapple_hook',
    category: 'boss_env_ui',
    bus: 'sfx',
    gain: 0.90,
    pitchSpread: 0.045,
    gainSpread: 0.05,
    variants: 2,
    maxVoices: 2,
    cooldownMs: 60,
  },
  sfx_ui_click_confirm: {
    id: 'sfx_ui_click_confirm',
    category: 'boss_env_ui',
    bus: 'sfx',
    gain: 0.48,
    pitchSpread: 0.03,
    gainSpread: 0.03,
    variants: 2,
    maxVoices: 3,
    cooldownMs: 35,
  },
  sfx_ui_skill_ready: {
    id: 'sfx_ui_skill_ready',
    category: 'boss_env_ui',
    bus: 'sfx',
    gain: 0.62,
    pitchSpread: 0.015,
    gainSpread: 0.02,
    variants: 1,
    maxVoices: 2,
    cooldownMs: 180,
  },
  sfx_cutscene_whoosh: {
    id: 'sfx_cutscene_whoosh',
    category: 'boss_env_ui',
    bus: 'sfx',
    gain: 0.86,
    pitchSpread: 0.035,
    gainSpread: 0.04,
    variants: 2,
    maxVoices: 2,
    cooldownMs: 70,
    duckDb: -3,
    duckReleaseSec: 0.30,
  },
} as const

export const ALL_COMBAT_AUDIO_SLOTS: readonly CombatAudioSlot[] = Object.keys(
  COMBAT_AUDIO_SLOTS,
) as CombatAudioSlot[]

export const LEGACY_SOUND_MAP: Readonly<Record<string, SfxSlot>> = {
  slash: 'sfx_rin_slash_light',
  hit: 'sfx_hit_light',
  boom: 'sfx_hit_heavy',
  parry: 'sfx_parry_clang',
  warn: 'sfx_boss_telegraph_dodge',
  slow: 'sfx_perfect_dodge_slowmo',
  lunge: 'sfx_rin_rift_dash',
  qin: 'sfx_qing_guqin_pluck_single',
  windblade: 'sfx_qing_aero_slash',
  drop: 'sfx_rin_sky_cleave_finisher',
}
