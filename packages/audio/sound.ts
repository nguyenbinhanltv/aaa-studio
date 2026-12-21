import { combatAudio, type PlayOptions, type AudioVoiceHandle } from './combatAudioEngine'
import {
  COMBAT_AUDIO_SLOTS,
  LEGACY_SOUND_MAP,
  type SfxSlot,
} from '../../projects/studio-demo/content/audio/combatAudioSlots'

export { combatAudio }
export type { SfxSlot }
export type { AudioEngineStatus, AudioMixState } from './combatAudioEngine'
export { ALL_COMBAT_AUDIO_SLOTS, COMBAT_AUDIO_SLOTS } from '../../projects/studio-demo/content/audio/combatAudioSlots'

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

export function sound(type: string, rate = 1, gain = 1): AudioVoiceHandle {
  if (type in COMBAT_AUDIO_SLOTS) {
    return playSlot(type as SfxSlot, rate, gain)
  }
  if (type === 'step' || type === 'land' || type === 'skid' || type === 'rise') {
    return combatAudio.playExtra(type, rate, gain)
  }
  const mapped = LEGACY_SOUND_MAP[type]
  if (mapped) return playSlot(mapped, rate, gain)
  return { stop() {} }
}

export function setFlightWind(active: boolean, glideIntensity = 0) {
  combatAudio.setFlightWind(active, glideIntensity)
}

export function dilate(seconds: number) {
  combatAudio.dilate(seconds)
}
