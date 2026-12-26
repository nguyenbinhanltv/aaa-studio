// Which Node.js the Studio takes: up to the newest one its tests pass on. `engines` in apps/package.json tells npm the same.
// The rule is asked about a version, so that tests/mcp.mjs can try it with ones that are not on this computer. Plain JavaScript
// without packages, for the reason index.mjs gives.
import { realpathSync } from 'node:fs'

export const NEEDED = 'Node.js 24.14 or newer, below 27'

/** What to do about a version it does not take, in one sentence; '' for one it takes. A connection names its Node.js
 *  (tools/studio/connect.mjs), so installing another is not enough. */
export function refusal(version, path, root) {
  const [major, minor] = version.split('.').map(Number)
  if (major > 24 ? major < 27 : major === 24 && minor >= 14) return ''
  return `AAA Studio needs ${NEEDED}, and this was started with ${version} (${path}): install Node.js 26 from https://nodejs.org, then run "node tools/studio/connect.mjs" with it in ${root}.`
}

/** The address of a Node.js that outlives its next update. Homebrew has each version in a folder of its own, which goes then,
 *  and a link in opt/ that leads to the one it has. What nvm, fnm or the installer of nodejs.org puts down keeps its address. */
export function lasting(path) {
  const link = path.replace(/\/Cellar\/([^/]+)\/[^/]+\//, '/opt/$1/')
  try {
    return realpathSync(link) === realpathSync(path) ? link : path
  } catch {
    return path // no such link
  }
}
