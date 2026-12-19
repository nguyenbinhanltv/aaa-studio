// Where the Studio finds the Charakuru kit (engine) and its character data.
// The kit stays outside this repo. Local builds mount its JSON API on the Studio
// Vite server; the public build carries none of it.
// From the environment (CHARAKURU_DIR, CHARAKURU_DATA_DIR, CHARAKURU_PORT), or from
// studio.local.json at the repo root (not in git): {"charakuru":{"kit","data","port"}}.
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
  const kit = env.CHARAKURU_DIR || local.kit || ''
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
    kit: kit && existsSync(resolve(kit, 'server.mjs')) ? resolve(kit) : '',
    data,
    port: Number(env.CHARAKURU_PORT || local.port || 8766),
  }
}
