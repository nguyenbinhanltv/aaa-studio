// A clip by the name people use. A clip has an id ("slash_01") and labels ("S1 · Level slash"), and a person says "S1" or
// "level slash", in either language and without accents. One that fits alone is taken; of several, all are offered. The tools
// (apps/mcp) and the open window (apps/studio/agent/act.ts) read it here, so that a name means the same in both.

/** Lower case and without accents, so that a name is found however it is typed. */
export const bare = (s: unknown) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase().trim()
const asWritten = (s: unknown) => String(s ?? '').normalize('NFC').toLowerCase()
const words = (s: unknown, fold = bare) => fold(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean)

/** Words for what a clip is, in either language, that people put before its name. */
const KIND = new Set(['the', 'clip', 'move', 'animation', 'attack', 'don', 'chieu', 'dong', 'tac'])

export interface Named {
  name: string
  label?: string
  labelVi?: string
}
/** The clip meant, or those that fit as well as each other; `near`: none fits, these share a word with it. */
export function clipNamed<C extends Named>(clips: readonly C[], said: string): { clip?: C; fit: C[]; near: C[] } {
  const exact = clips.find((c) => c.name === said)
  if (exact) return { clip: exact, fit: [exact], near: [] }
  // As it is written first, then without accents: two names may differ by an accent alone, and typed without it either is meant.
  const folds = [asWritten, bare].map((fold) => ({
    asked: words(said, fold),
    names: clips.map((c) => {
      const parts = [c.name, c.label, c.labelVi].filter(Boolean)
      // "S1 · Level slash (Mist)" is also called "S1", "Level slash" and "Mist".
      const called = parts.flatMap((p) => [p, ...String(p).split(/ · |[()]/)]).map((p) => words(p, fold).join(' '))
      return { c, called, has: parts.flatMap((p) => words(p, fold)) }
    }),
  }))
  type Name = (typeof folds)[number]['names'][number]
  const levels = [
    (n: Name, asked: string[]) => n.called.includes(asked.join(' ')),
    (n: Name, asked: string[]) => asked.every((w) => n.has.includes(w)),
    // The beginning of a word, never its middle: "sheathe" is not "unsheathe".
    (n: Name, asked: string[]) => asked.every((w) => n.has.some((h) => h.startsWith(w))),
  ]
  const kindless = (all: string[]) => all.filter((w) => !KIND.has(bare(w)))
  // As it is said, then without the word for what it is: "the move S1".
  for (const only of [(all: string[]) => all, kindless])
    for (const is of levels)
      for (const { asked, names } of folds) {
        const those = only(asked)
        const fit = those.length ? names.filter((n) => is(n, those)).map((n) => n.c) : []
        if (fit.length) return { ...(fit.length === 1 && { clip: fit[0] }), fit, near: [] }
      }
  const { asked, names } = folds[1]
  return { fit: [], near: names.filter((n) => kindless(asked).some((w) => w.length > 1 && n.has.includes(w))).map((n) => n.c) }
}

const MOST = 8
/** Why no clip is meant, with those to choose from. */
export function notOne(item: string, said: string, { fit, near }: { fit: Named[]; near: Named[] }) {
  const from = fit.length ? fit : near
  const list = from.slice(0, MOST).map((c) => c.name + (c.label ? ` (${c.label})` : '')).join(', ') + (from.length > MOST ? ` and ${from.length - MOST} more` : '')
  return fit.length ? `${fit.length} clips of ${item} fit "${said}": ${list}. Take the name before the bracket.` : `${item} has no clip "${said}". ${from.length ? `Near it: ${list}.` : 'describe_item lists its clips, find looks for a word.'}`
}
