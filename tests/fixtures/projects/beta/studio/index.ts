// One of two independent projects for the isolation matrix (tests/projects-matrix.mjs, config C). Beta owns no
// content: every note, asset, model, setting and revision the matrix writes must stay in Beta's own store.
import { emptyResources, type Integration } from '../../../packages/project-api'

export const integration: Integration = {
  async resources() {
    return emptyResources()
  },
  async start(services) {
    document.documentElement.dataset.fixture = 'beta'
    services.boot.done()
  },
}
