import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('../../projects/', import.meta.url))
export function selectedPackage() {
  const args = process.argv.slice(2)
  const pos = args.indexOf('--project')
  const requested = pos < 0 ? process.env.AAA_PROJECT : args[pos + 1]
  if (pos >= 0 && !requested) throw Error('Missing project id')
  for (const id of existsSync(root) ? readdirSync(root) : []) {
    if (!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(id) || (requested && requested !== id)) continue
    const file = join(root, id, 'project.json')
    if (!existsSync(file)) continue
    const meta = JSON.parse(readFileSync(file, 'utf8'))
    if (!meta.integration || meta.id !== id || (!requested && !meta.legacy)) continue
    const config = JSON.parse(readFileSync(join(root, id, 'catalog/sources.json'), 'utf8'))
    return { id, base: 'projects/' + id, config }
  }
  throw Error('Select an installed package with --project <id>')
}
