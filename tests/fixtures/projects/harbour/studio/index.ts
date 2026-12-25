// Harbour: the package the Studio's own tests run on (docs/development/testing.md). It stands in no build that is
// released: tools/test/harbour.mjs installs it in a copy of the tree. Everything in it is made in code here.
import type { Integration } from '../../../packages/project-api'
import { ROWS } from '../content/sounds'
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
    const { start } = await import('./stage')
    await start(services, sound)
  },
}
