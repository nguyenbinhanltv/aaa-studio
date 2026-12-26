// Which Node.js the Studio takes: up to the newest one its tests pass on. `engines` in apps/package.json tells npm the same.
// The rule is asked about a version, so that tests/mcp.mjs can try it with ones that are not on this computer. Plain JavaScript
// without packages, for the reason index.mjs gives.
export const NEEDED = 'Node.js 24.14 or newer, below 27'

/** What to do about a version it does not take, in one sentence; '' for one it takes. */
export function refusal(version, path) {
  const [major, minor] = version.split('.').map(Number)
  if (major > 24 ? major < 27 : major === 24 && minor >= 14) return ''
  return `AAA Studio needs ${NEEDED}: install Node.js 26 from https://nodejs.org and start this again with it, not with ${version} (${path}).`
}
