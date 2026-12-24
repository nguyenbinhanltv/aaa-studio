// JSON that somebody else wrote, looked at before it is opened. 30 MB of nothing but "{}," are 600 MB once they are objects,
// more than the server has, and it serves every account. Its bytes are counted first, which takes no memory. No import: the
// server's own part has it too (tools/vite-project.ts).

/** Objects, lists and texts together: HIYUKI's file has 48,000, a project's document a few hundred. */
export const PIECES = 500_000
/** What stands between two commas, numbers too. */
export const VALUES = 4_000_000
/** How deep they stand in each other: what walks through them calls itself at each step. */
export const DEPTH = 100

export function openJson(bytes: Buffer): unknown {
  let pieces = 0, values = 0, depth = 0, deepest = 0
  for (let i = 0; i < bytes.length && pieces <= PIECES && values <= VALUES && deepest <= DEPTH; i++) {
    const c = bytes[i]
    if (c === 0x22) {
      pieces++
      while (++i < bytes.length && bytes[i] !== 0x22) if (bytes[i] === 0x5c) i++
    } else if (c === 0x7b || c === 0x5b) {
      pieces++
      if (++depth > deepest) deepest = depth
    } else if (c === 0x7d || c === 0x5d) depth--
    else if (c === 0x2c) values++
  }
  if (pieces > PIECES || values > VALUES || deepest > DEPTH) throw Error('JSON_LIMIT')
  return JSON.parse(bytes.toString())
}
