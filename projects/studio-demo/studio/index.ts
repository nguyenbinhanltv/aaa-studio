import { connect } from './services'
import type { Integration } from '../../../packages/project-api'
import { TA_HOI_YEN } from '../content/characters/ta-hoi-yen'

export const integration: Integration = {
  async resources() {
    // The sound registry names every sound a project level may set (content/audio/registry.ts).
    const [{default: catalog}, {levelKeys}] = await Promise.all([
      import('../catalog/assets.json'), import('../content/audio/registry')
    ])
    return {
      levels(cues) { void import("../runtime/audio/combatAudioEngine").then(m=>m.setProjectLevels(cues)) },
      assets: catalog.assets,
      cues: await levelKeys(),
      pins: {[TA_HOI_YEN.sha256]: TA_HOI_YEN.id},
    }
  },
  async start(services) {
    connect(services)
    const scene=await import('./scene')
    await scene.start(services)
  },
}
