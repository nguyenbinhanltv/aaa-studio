// How the pages of a hosted Studio (pages.ts) are put together: text is escaped unless it came out of h itself.
export type Lang = 'en' | 'vi'
export type Html = { html: string }
type Part = Html | string | number | false | null | undefined | Part[]
const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const text = (p: Part): string => (Array.isArray(p) ? p.map(text).join('') : p && typeof p === 'object' ? p.html : p || p === 0 ? escape(String(p)) : '')
/** What stands in it is text, unless it came out of h itself. */
export const h = (parts: TemplateStringsArray, ...values: Part[]): Html => ({ html: parts.reduce((all, part, i) => all + text(values[i - 1]) + part) })
