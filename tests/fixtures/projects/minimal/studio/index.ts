// The smallest project a Studio must open: one model, and nothing else. No combat, HUD, avatar, audio or VFX, no
// capabilities, and no page of its own: the Studio supplies the page (tests/projects-matrix.mjs, config B).
import { emptyResources, type Integration } from '../../../packages/project-api'

export const integration: Integration = {
  async resources() {
    return {
      ...emptyResources(),
      assets: [{ id: 'triangle', category: 'models', source: 'projects/minimal/content/triangle.glb' }],
    }
  },
  async start(services) {
    // A trace for tests/projects-matrix.mjs: this integration, and no other, ran on the page.
    document.documentElement.dataset.fixture = 'minimal'
    services.boot.done()
  },
}
