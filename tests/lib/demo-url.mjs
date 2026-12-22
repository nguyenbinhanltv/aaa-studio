import './tmp.mjs'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
process.env.AAA_HOME = mkdtempSync(join(tmpdir(), 'studio-game-test-'))

// Explicit project selection for game scenarios. Launcher tests exercise / without a selection.
export function demoURL(input) {
  const url = new URL(input)
  if (!url.searchParams.has('project')) url.search += (url.search ? '&' : '?') + 'project=studio-demo'
  return url.href
}
