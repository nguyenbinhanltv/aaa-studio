import { connect } from './services'
import type { Integration } from '../../../packages/project-api'
import { TA_HOI_YEN } from '../content/characters/ta-hoi-yen'

export const integration: Integration = {
  async resources() {
    const [{default: catalog}, {COMBAT_AUDIO_SLOTS, SLOT_NAMES}] = await Promise.all([
      import('../catalog/assets.json'), import('../content/audio/combatAudioSlots')
    ])
    return {
      levels(cues) { void import("../runtime/audio/combatAudioEngine").then(m=>m.setProjectLevels(cues)) },
      assets: catalog.assets,
      cues: Object.fromEntries(Object.keys(COMBAT_AUDIO_SLOTS).map(key => [key, SLOT_NAMES[key] ?? key])),
      pins: {[TA_HOI_YEN.sha256]: TA_HOI_YEN.id},
    }
  },
  async start(services) {
    connect(services)
    const scene=await import('./scene')
    await scene.start(services.boot)
  },
}
