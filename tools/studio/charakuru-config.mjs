// Where the Studio finds the avatar engine.
// The engine (the Charakuru kit 2.0.0 brought into the repo in round A1) is in this repo:
// packages/avatar, apps/api/avatar and pipelines/avatar (see pipelines/avatar/layout.mjs). Since round A2 its data is
// per project in AAA_HOME (apps/api/avatar/studio.mjs); the kit's data folder (%APPDATA%\Charakuru) is no longer read,
// except by pipelines/avatar/import-legacy.mjs, which copies characters from it.
// A "kit" key in studio.local.json at the repo root (not in git), {"charakuru":{"kit"}}, or CHARAKURU_DIR only names the
// kit folder kept for reference: the old workshop shows the kit's logo from it until A9, and
// tools/studio/charakuru-check.mjs can check it; the engine never reads it.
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
  const reference = env.CHARAKURU_DIR || local.kit || ''
  return {
    // The engine's root: the repo plays the part of the kit folder (request texts, /api/app appRoot).
    kit: existsSync(resolve(ROOT, 'apps', 'api', 'avatar', 'server-requests.mjs')) ? ROOT : '',
    // The kit folder kept for reference (optional, never needed).
    reference: reference && existsSync(resolve(reference, 'RELEASE-MANIFEST.json')) ? resolve(reference) : '',
  }
}
