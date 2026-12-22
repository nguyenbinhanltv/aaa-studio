// Server-side discovery. Only checked-in manifests and optional integration code under the repository
// are trusted. AAA_HOME can supply data but never executable modules.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import type { z } from 'zod'
import { id, type ensure, type fingerprint, type Store } from './db.ts'

export type Validation = { ensure: typeof ensure; fingerprint: typeof fingerprint; z: typeof z }
interface Connector {
  profile: string
  contract: unknown
  validate(files: Map<string, Buffer>, contract: Record<string, unknown>, api: Validation): string
}
const requireModule = createRequire(import.meta.url)
const root = new URL('../../projects/', import.meta.url)
const packs = new Map<string, boolean>()
if (existsSync(root))
  for (const p of readdirSync(root)) {
    if (!id.safeParse(p).success) continue
    const file = new URL(p + '/project.json', root)
    if (!existsSync(file)) continue
    const data = JSON.parse(readFileSync(file, 'utf8'))
    if (
      data.id === p &&
      data.integration === 'studio/index.ts' &&
      existsSync(new URL(p + '/studio/index.ts', root))
    ) {
      packs.set(p, data.legacy === true)
    }
  }
export const legacyProject = [...packs].find(([, legacy]) => legacy)?.[0]
export function editableProject(s: Store, p: string) {
  return packs.has(p) || !!s.get('select 1 from editor_projects where project=?', p)
}
export function connector(p: string): Connector | undefined {
  id.parse(p)
  const file = new URL('../../integrations/' + p + '/index.ts', import.meta.url)
  return existsSync(file) ? (requireModule(fileURLToPath(file)) as Connector) : undefined
}
