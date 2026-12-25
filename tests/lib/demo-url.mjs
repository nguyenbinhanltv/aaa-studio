import { temporary } from './tmp.mjs'
import { join } from 'node:path'
import { scanPackages } from '../../apps/api/registry.ts'
import { repo } from './tree-clone.mjs'
process.env.AAA_HOME = temporary('studio-game-test-').path

/** The package this checkout has installed as its own: the one its project.json calls "legacy". */
export const installed = scanPackages(join(repo, 'projects')).packages.find((p) => p.legacy)?.id
// Explicit project selection for game scenarios. Launcher tests exercise / without a selection.
export function demoURL(input) {
  if (!installed) throw Error('no package in projects/ is "legacy": there is no project to open (tools/test/harbour.mjs runs a command where harbour is installed)')
  const url = new URL(input)
  if (!url.searchParams.has('project')) url.search += (url.search ? '&' : '?') + 'project=' + installed
  return url.href
}
