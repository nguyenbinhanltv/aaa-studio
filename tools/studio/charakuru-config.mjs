// Where the Studio finds the Charakuru kit and its data. Both live outside this repo: the
// kit's licence does not allow building it into another product, so the Studio only starts
// and opens the kit's own app, as it is.
// From the environment (CHARAKURU_DIR, CHARAKURU_DATA_DIR, CHARAKURU_PORT), or from
// studio.local.json at the repo root (not in git): {"charakuru":{"kit","data","port"}}.
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..', '..')

export function charakuruConfig(env = process.env) {
  let local = {}
  const file = resolve(ROOT, 'studio.local.json')
  if (existsSync(file)) {
    try {
      local = JSON.parse(readFileSync(file, 'utf8')).charakuru ?? {}
    } catch {
      local = {}
    }
  }
  const kit = env.CHARAKURU_DIR || local.kit || ''
  return {
    kit: kit && existsSync(resolve(kit, 'server.mjs')) ? resolve(kit) : '',
    data: env.CHARAKURU_DATA_DIR || local.data || '',
    port: Number(env.CHARAKURU_PORT || local.port || 8766),
  }
}
