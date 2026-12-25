import { temporary } from './tmp.mjs'
process.env.AAA_HOME = temporary('studio-game-test-').path

// Explicit project selection for game scenarios. Launcher tests exercise / without a selection.
export function demoURL(input) {
  const url = new URL(input)
  if (!url.searchParams.has('project')) url.search += (url.search ? '&' : '?') + 'project=studio-demo'
  return url.href
}
