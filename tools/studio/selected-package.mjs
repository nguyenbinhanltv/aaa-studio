import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { cliProject } from '../project-cli.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
// The installed package a catalog tool works on: --project <id> or AAA_PROJECT, checked by the project registry
// (tools/project-cli.mjs). Kept for the tools written before projects: with neither, the legacy package, said on stderr.
export function selectedPackage() {
  const p = cliProject({ tool: 'studio', fallback: 'legacy', quiet: process.argv.includes('--quiet') })
  const file = join(root, p.base, 'catalog/sources.json')
  if (!existsSync(file)) throw Error(`Project ${p.id} has no catalog/sources.json`)
  return { id: p.id, base: p.base, config: JSON.parse(readFileSync(file, 'utf8')) }
}
