import { combatAudio, type PlayOptions, type AudioVoiceHandle } from './combatAudioEngine'
import {
  ALIASES,
  COMBAT_AUDIO_SLOTS,
  EXTRA_ROWS,
  type ExtraSound,
  type SfxSlot,
} from '../../content/audio/registry'

const EXTRAS = new Set<string>(EXTRA_ROWS.map((r) => r.key))

export { combatAudio }
export type { SfxSlot }
export type { AudioEngineStatus, AudioMixState } from './combatAudioEngine'
export { ALL_COMBAT_AUDIO_SLOTS, COMBAT_AUDIO_SLOTS } from '../../content/audio/registry'

export let muted = combatAudio.isMuted

combatAudio.subscribe((state) => {
  muted = state.muted
})

export function prepare() {
  combatAudio.prepare()
}

export function context() {
  return combatAudio.context()
}

export function unlock() {
  combatAudio.unlock()
}

export function mute() {
  muted = combatAudio.toggleMute()
}

export async function warmAudio() {
  await combatAudio.warm()
}

export function playSlot(
  slot: SfxSlot,
  rate = 1,
  gain = 1,
  opts?: PlayOptions,
): AudioVoiceHandle {
  return combatAudio.play(slot, rate, gain, opts)
}

/** Any sound of the registry played by name: a slot, an extra (a pool by its name), or a slot's older alias. */
export function sound(type: string, rate = 1, gain = 1): AudioVoiceHandle {
  if (type in COMBAT_AUDIO_SLOTS) {
    return playSlot(type as SfxSlot, rate, gain)
  }
  if (EXTRAS.has(type)) return combatAudio.playExtra(type as ExtraSound, rate, gain)
  const mapped = ALIASES[type]
  if (mapped) return playSlot(mapped, rate, gain)
  return { stop() {} }
}

export function dilate(seconds: number) {
  combatAudio.dilate(seconds)
}
