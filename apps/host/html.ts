// How the pages of a hosted Studio (pages.ts) are put together: text is escaped unless it came out of h itself.
export type Lang = 'en' | 'vi'
/** Only h makes one: an object of the same form that came with a document is no markup. */
class Made {
  readonly html: string
  constructor(html: string) {
    this.html = html
  }
}
export type Html = Made
type Part = Html | string | number | false | null | undefined | Part[]
const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const text = (p: Part): string => (Array.isArray(p) ? p.map(text).join('') : p instanceof Made ? p.html : (typeof p === 'string' || typeof p === 'number') ? escape(String(p)) : '')
/** What stands in it is text, unless it came out of h itself. */
export const h = (parts: TemplateStringsArray, ...values: Part[]): Html => new Made(parts.reduce((all, part, i) => all + text(values[i - 1]) + part))
