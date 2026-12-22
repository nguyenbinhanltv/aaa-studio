import type { Integration, StudioHost } from '../../../packages/project-api'
const host: StudioHost = { stage: {} }
export const integration: Integration = {
  async start(mount) {
    mount(host)
  },
}
