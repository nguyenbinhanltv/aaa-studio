// A page as plain Markdown, for an agent and for "Copy page". The pages are nearly Markdown as they are written: they use
// few components, and each has its words here. An unknown one stops the build.
import type { CollectionEntry } from 'astro:content'
import { fieldsOf, tableOf } from './schemas'
import { shotOf } from './shots'

export type Page = CollectionEntry<'docs'>
export const langOf = (id: string) => (id === 'vi' || id.startsWith('vi/') ? 'vi' : 'en')
/** /docs/start/quickstart, the page; with `.md` behind it, its Markdown. */
export const addressOf = (id: string) => (id === 'index' ? '/docs' : '/docs/' + id)

const attribute = (tag: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1]
const NOTES: Record<string, [string, string]> = { note: ['Note', 'Ghi chú'], tip: ['Tip', 'Mẹo'], caution: ['Caution', 'Cẩn thận'], danger: ['Danger', 'Nguy hiểm'] }

export function markdownOf(page: Page, site = ''): string {
  const lang = langOf(page.id)
  const text = (page.body ?? '').split(/^(```[\s\S]*?^```[^\n]*)$/m).map((part, i) => {
    if (i % 2) return part
    return part
      .replace(/^(import|export) .*\n/gm, '')
      .replace(/\{\/\*[\s\S]*?\*\/\}\n*/g, '')
      .replace(/^:::(\w+)(?:\[([^\]]*)\])?\n([\s\S]*?)\n:::$/gm, (_, kind, title, body) => [`**${title ?? NOTES[kind][lang === 'vi' ? 1 : 0]}**`, '', ...body.split('\n')].map((l) => ('> ' + l).trimEnd()).join('\n'))
      .replace(/^[ \t]*<\/?(Steps|CardGrid)>\n?/gm, '')
      .replace(/^[ \t]*<LinkCard\b[\s\S]*?\/>/gm, (tag) => `- [${attribute(tag, 'title')}](${attribute(tag, 'href')}): ${attribute(tag, 'description')}`)
      .replace(/^[ \t]*<Fields\b[^>]*\/>/gm, (tag) => tableOf(fieldsOf(attribute(tag, 'of')!, attribute(tag, 'at'), lang), lang))
      .replace(/^[ \t]*<Shot\b[^>]*\/>/gm, (tag) => `![${attribute(tag, 'alt')}](${shotOf(attribute(tag, 'of')!, lang, 'light')})`)
      .replace(/(\]\()(\/[^)]*\))/g, `$1${site}$2`)
  })
  const body = text.join('').replace(/\n{3,}/g, '\n\n').trim()
  const left = /^[ \t]*<\/?[A-Z]\w*/m.exec(body.replace(/^```[\s\S]*?^```/gm, ''))
  if (left) throw Error(`${page.id}: ${left[0]} has no Markdown in src/markdown.ts`)
  return `# ${page.data.title}\n\n${page.data.description}\n\n${body}\n`
}
