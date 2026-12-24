// The interface's words in the page's language (docs/planning/languages.md). The English stands in the code; vi.json
// maps it to Vietnamese. A text without a Vietnamese entry shows its English, never a key or a blank.
//   t("Timeline")                                   a text
//   t("Light", "stage")                             the same English with another meaning: vi.json has "Light @stage"
//   t("{n} frames at {fps} FPS", { n, fps })        values, in the order each language wants
//   tn("{n} frame", "{n} frames", n)                one or many; Vietnamese has one form, kept under the second text
//   num(12.5), when(date, options)                  a number, 12.5 in both languages; a date as the language writes it
// A text is a literal, so tools/test/words.mjs can check it against vi.json. Write whole sentences: never join two t().
// The words are here before any module runs, so t() also works in a constant at the top of a file.
import { int, otherWords as projectWords } from '../../../packages/project-api/words'
import { langNow, LONG } from './setting'

export type Values = Record<string, string | number>
const LOCALE = { en: 'en-US', vi: 'vi-VN' }[langNow()]

/** vi.json without its blocks, there before the first module (langBoot in setting.ts, studioWords in vite.config.ts). */
const words = (globalThis as { studioWords?: Record<string, string> }).studioWords ?? {}
// The front page never asks for them: its words stand in its HTML.
if (langNow() === 'vi' && 'studioWordsAt' in globalThis && !('studioWords' in globalThis))
  console.error('The Vietnamese words did not load; the interface stays in English')

const put = (text: string, values?: Values) =>
  values ? text.replace(/\{(\w+)\}/g, (whole, k: string) => (k in values ? String(values[k]) : whole)) : text
const long = (text: string) => (LONG ? `⟦${text}${'·'.repeat(Math.ceil(text.length * 0.3))}⟧` : text)

export function t(english: string, values?: Values): string
export function t(english: string, meaning: string, values?: Values): string
export function t(english: string, a?: string | Values, b?: Values): string {
  const meaning = typeof a === 'string' ? a : null
  return long(put(words[meaning === null ? english : `${english} @${meaning}`] ?? english, meaning === null ? (a as Values) : b))
}

const plural = new Intl.PluralRules(LOCALE)
export function tn(one: string, other: string, n: number, values?: Values): string {
  const english = langNow() === 'en' && plural.select(n) === 'one' ? one : other
  return long(put(words[other] ?? english, { n: int(n), ...values }))
}

/** The same words in the other language, for the search box: a command is found by either name. A text with values, or one
 *  not in vi.json, has none. An English page gets the words only when `loadOther` asks for them. */
let others: Map<string, string> | undefined
const pairs = (vi: Record<string, string>) => Object.entries(vi).map(([key, there]) => [key.replace(/ @\w[^@]*$/, ''), there] as const)
export function otherWords(shown: string): string {
  others ??= new Map(langNow() === 'vi' ? pairs(words).map(([en, vi]) => [vi, en]) : pairs(words))
  return others.get(shown) ?? projectWords(shown) ?? ''
}
/** Bring the Vietnamese words to an English page; false when there is nothing to bring. */
export function loadOther(): Promise<boolean> {
  const at = (globalThis as { studioWordsAt?: string }).studioWordsAt
  if (langNow() === 'vi' || !at || others?.size) return Promise.resolve(false)
  return new Promise((done) => {
    const s = document.createElement('script')
    s.src = at
    s.onload = () => {
      others = new Map(pairs((globalThis as { studioWords?: Record<string, string> }).studioWords ?? {}))
      done(true)
    }
    s.onerror = () => done(false)
    document.head.append(s)
  })
}

/** A number with a decimal point in both languages, as every measure and every box to type in has it (docs/studio/guide.md,
 *  Data tables). A count goes through int(). */
export const num = (n: number, o?: Intl.NumberFormatOptions) => n.toLocaleString('en', { useGrouping: false, ...o })
/** Whole numbers, 123 456: the projects write theirs the same way. */
export { int }
export const when = (d: Date | number | string, o?: Intl.DateTimeFormatOptions) => new Date(d).toLocaleString(LOCALE, o)

/** An error whose message is already the interface's own words, through t(): it may be shown as it is. Any other error's
 *  message is a developer's, for the console. */
export class SaidError extends Error {}
