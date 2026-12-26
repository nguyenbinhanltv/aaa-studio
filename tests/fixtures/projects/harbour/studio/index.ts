// Harbour: the package the Studio's own tests run on (docs/development/testing.md). It stands in no build that is
// released: tools/test/harbour.mjs installs it in a copy of the tree. Everything in it is made in code here.
import type { Integration } from '../../../packages/project-api'
import { ROWS } from '../content/sounds'
import { KEEPER } from './characters'
import { mixer } from './mixer'

let sound: ReturnType<typeof mixer> | undefined
export const integration: Integration = {
  async resources() {
    const { default: catalog } = await import('../catalog/assets.json')
    return {
      assets: catalog.assets,
      cues: Object.fromEntries(ROWS.filter(([, row]) => !row.sample).map(([key, row]) => [key, row.label])),
      pins: {},
      levels: (to) => sound?.levels(to),
    }
  },
  async start(services) {
    sound = mixer()
    // The keeper is fetched while the Studio starts, so that the loading screen has bytes to count and says so when the
    // file is not there; the stand takes it from the browser's cache.
    services.boot.step('cast')
    const [{ start }] = await Promise.all([import('./stage'), fetch(KEEPER.url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(Error(`${KEEPER.url}: ${r.status}`))))])
    await start(services, sound)
  },
}
