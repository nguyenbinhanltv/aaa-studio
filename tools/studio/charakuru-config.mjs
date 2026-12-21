// Where the Studio finds the avatar engine and its character data.
// The engine (the Charakuru kit 2.0.0 brought into the repo in round A1) is in this repo:
// packages/avatar, apps/api/avatar and pipelines/avatar (see pipelines/avatar/layout.mjs). Local
// builds mount its JSON API on the Studio Vite server; the public build carries none of it.
// The data folder comes from the environment (CHARAKURU_DATA_DIR, CHARAKURU_PORT), or from
// studio.local.json at the repo root (not in git): {"charakuru":{"data","port"}}. A "kit" key there
// (or CHARAKURU_DIR) only names the kit folder kept for reference: the old workshop shows the kit's logo
// from it until A3/A9, and tools/studio/charakuru-check.mjs can check it; the engine never reads it.
// If the configured data folder has no characters, the kit default is used:
// %APPDATA%\Charakuru on Windows.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..', '..')
const ID = /^c_[0-9a-z]{8}$/

function appDataRoot(env = process.env) {
  if (process.platform === 'win32') return resolve(env.APPDATA || resolve(homedir(), 'AppData', 'Roaming'), 'Charakuru')
  if (process.platform === 'darwin') return resolve(homedir(), 'Library', 'Application Support', 'Charakuru')
  return resolve(env.XDG_DATA_HOME || resolve(homedir(), '.local', 'share'), 'Charakuru')
}

function hasCharacters(dir) {
  const folder = resolve(dir, 'characters')
  if (!dir || !existsSync(folder)) return false
  try {
    return readdirSync(folder).some((name) => ID.test(name))
  } catch {
    return false
  }
}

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
  const configured = env.CHARAKURU_DATA_DIR || local.data || ''
  const fallback = appDataRoot(env)
  const data = env.CHARAKURU_DATA_DIR
    ? resolve(env.CHARAKURU_DATA_DIR)
    : configured && hasCharacters(configured)
      ? resolve(configured)
      : hasCharacters(fallback)
        ? fallback
        : configured
          ? resolve(configured)
          : fallback
  return {
    // The engine's root: the repo plays the part of the kit folder (request texts, /api/app appRoot).
    kit: existsSync(resolve(ROOT, 'apps', 'api', 'avatar', 'server-requests.mjs')) ? ROOT : '',
    // The kit folder kept for reference (optional, never needed).
    reference: reference && existsSync(resolve(reference, 'RELEASE-MANIFEST.json')) ? resolve(reference) : '',
    data,
    port: Number(env.CHARAKURU_PORT || local.port || 8766),
  }
}
