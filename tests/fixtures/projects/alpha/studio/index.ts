// One of two independent projects for the isolation matrix (tests/projects-matrix.mjs, config C). Alpha owns no
// content: every note, asset, model, setting and revision the matrix writes must stay in Alpha's own store.
import { emptyResources, type Integration } from '../../../packages/project-api'

export const integration: Integration = {
  async resources() {
    return emptyResources()
  },
  async start(services) {
    document.documentElement.dataset.fixture = 'alpha'
    services.boot.done()
  },
}
