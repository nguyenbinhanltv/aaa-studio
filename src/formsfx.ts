// Rin's dual-form audio bridge: routes every dual-form cue into the combat
// audio engine, so voice caps, pitch spread, reverb and BGM ducking apply.
// The sounds themselves are synthesized in src/audio/sfxSynth.ts.
import { playSlot, type SfxSlot } from './sound'

const FORM_SLOT_MAP = {
  gust: 'sfx_rin_slash_light',
  cleave: 'sfx_rin_greatsword_cleave',
  chime: 'sfx_rin_sword_shadow_summon',
  chord: 'sfx_rin_plunge_recall',
  tick: 'sfx_hit_crit_spark',
  shift: 'sfx_quick_swap_burst',
  surge: 'sfx_rin_tidal_vortex',
  drop: 'sfx_rin_manifest_transform',
  shatter: 'sfx_rin_sky_cleave_finisher',
} as const satisfies Record<string, SfxSlot>

export type Sfx = keyof typeof FORM_SLOT_MAP

export function warmSfx() {
  // Nothing to do: warmAudio() synthesizes every slot.
}

export function sfx(name: string, rate = 1, gain = 1, spread = 0.06) {
  const slot = FORM_SLOT_MAP[name as Sfx]
  if (slot) playSlot(slot, rate, gain, { spread })
}
