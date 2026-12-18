import { combatAudio, type AudioVoiceHandle } from './audio/combatAudioEngine'
import {
  BGM_SLOTS,
  COMBAT_AUDIO_SLOTS,
  LEGACY_SOUND_MAP,
  type BgmSlot,
  type SfxSlot,
} from './audio/combatAudioSlots'

export { combatAudio }
export type { BgmSlot, SfxSlot }
export type { AudioEngineStatus, AudioMixState } from './audio/combatAudioEngine'
export { ALL_COMBAT_AUDIO_SLOTS, BGM_SLOTS, COMBAT_AUDIO_SLOTS } from './audio/combatAudioSlots'

export let muted = combatAudio.isMuted

combatAudio.subscribe((state) => {
  muted = state.muted
})

// Seeking a Studio cutscene steps the game unseen (src/main.ts sceneSeek): nothing may play meanwhile.
export const quiet = { on: false }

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
  opts?: { spread?: number; ignoreCooldown?: boolean },
): AudioVoiceHandle {
  if (quiet.on) return { stop() {} }
  return combatAudio.play(slot, rate, gain, opts)
}

export function sound(type: string, rate = 1, gain = 1): AudioVoiceHandle {
  if (type in COMBAT_AUDIO_SLOTS) {
    return playSlot(type as SfxSlot, rate, gain)
  }
  if (type === 'step' || type === 'rise') {
    if (quiet.on) return { stop() {} }
    return combatAudio.playExtra(type, rate, gain)
  }
  const mapped = LEGACY_SOUND_MAP[type]
  if (mapped) return playSlot(mapped, rate, gain)
  return { stop() {} }
}

export function setBgm(slot: BgmSlot, fadeSec = 0.35) {
  if (quiet.on) return
  combatAudio.setBgm(slot, fadeSec)
}

export function soundtrack(stage: number) {
  if (quiet.on) return
  const slot = BGM_SLOTS[Math.max(0, Math.min(BGM_SLOTS.length - 1, Math.floor(stage)))]
  if (slot) combatAudio.setBgm(slot, 0.34)
}

export function setFlightWind(active: boolean, glideIntensity = 0) {
  if (quiet.on) return
  combatAudio.setFlightWind(active, glideIntensity)
}

export function dilate(seconds: number) {
  if (quiet.on) return
  combatAudio.dilate(seconds)
}
