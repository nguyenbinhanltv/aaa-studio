// The interface's words in the page's language (docs/planning/languages.md). The English stands in the code; vi.json
// maps it to Vietnamese. A text without a Vietnamese entry shows its English, never a key or a blank.
//   t("Timeline")                                   a text
//   t("Light", "stage")                             the same English with another meaning: vi.json has "Light @stage"
//   t("{n} frames at {fps} FPS", { n, fps })        values, in the order each language wants
//   tn("{n} frame", "{n} frames", n)                one or many; Vietnamese has one form, kept under the second text
//   num(12.5), when(date, options)                  numbers and dates as the language writes them
// A text is a literal, so tools/test/words.mjs can check it against vi.json. Write whole sentences: never join two t().
// A module that imports this one runs after the words are here, so t() also works in a constant at the top of a file.
import { langNow, LONG } from './setting'

export type Values = Record<string, string | number>
const LOCALE = { en: 'en-US', vi: 'vi-VN' }[langNow()]

let words: Record<string, string> = {}
if (langNow() === 'vi' && typeof document !== 'undefined') {
  try {
    // An asset by address, not an import: an awaited chunk could wait for a chunk that waits for this one.
    const file = await fetch(new URL('./vi.json', import.meta.url))
    words = Object.assign({}, ...Object.values((await file.json()) as Record<string, Record<string, string>>))
  } catch (e) {
    console.error('The Vietnamese words did not load; the interface stays in English', e)
  }
}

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
  return long(put(words[other] ?? english, { n: num(n), ...values }))
}

export const num = (n: number, o?: Intl.NumberFormatOptions) => n.toLocaleString(LOCALE, o)
export const when = (d: Date | number | string, o?: Intl.DateTimeFormatOptions) => new Date(d).toLocaleString(LOCALE, o)
