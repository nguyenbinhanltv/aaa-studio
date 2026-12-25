// The files for assistants (llmstxt.org): what there is, each page as Markdown behind its link, and all of it in one file.
// English only: the Vietnamese pages say the same.
import { getCollection } from 'astro:content'
import { NAV, REFERENCE, GUIDE } from '../nav.mjs'
import { addressOf, markdownOf, type Page } from './markdown'

const all = async () => new Map((await getCollection('docs')).map((e) => [e.id, e]))
const get = (pages: Map<string, Page>, slug: string) => {
  const page = pages.get(slug)
  if (!page) throw Error(`nav.mjs names ${slug}, which is no page`)
  return page
}
const written = NAV.flatMap((g) => g.items)
const copied = [...GUIDE.pages.map((p) => p.slug), ...REFERENCE.flatMap((g) => g.pages.map(([, slug]) => slug))]
const INTRO = `# AAA Studio

> An editor for 3D game characters, their motion, combat effects and sounds. It runs in the browser from a server on your own computer, keeps projects in a store of its own, and lets agents work in it through MCP and an HTTP API.
`

/** The list of pages. */
export async function list(site = ''): Promise<string> {
  const pages = await all()
  const row = (slug: string) => `- [${get(pages, slug).data.title}](${site}${addressOf(slug).replace(/^\/docs$/, '/docs/index')}.md): ${get(pages, slug).data.description}`
  return [
    INTRO,
    `Work with the Studio through its MCP server \`aaa-studio\` when you have it: begin with the tool \`studio_start\`. To write a program, read the HTTP API. To make a project's files by hand, read the JSON contracts; each has a JSON Schema.

- [All written pages in one file](${site}/docs/llms-small.txt): guides, pipeline and contracts
- [Everything in one file](${site}/docs/llms-full.txt): the same and the whole reference
- [How to connect an agent to the hosted Studio](${site}/agents)
`,
    ...NAV.map((g) => `## ${g.label}\n\n${g.items.map(row).join('\n')}\n`),
    `## ${GUIDE.label}\n\n${GUIDE.pages.map((p) => row(p.slug)).join('\n')}\n`,
    ...REFERENCE.map((g) => `## ${g.label}\n\n${g.pages.map(([, slug]) => row(slug)).join('\n')}\n`),
  ].join('\n')
}
/** Pages one after the other: the written ones, or with the reference. */
export async function whole(site = '', reference = false): Promise<string> {
  const pages = await all()
  return [INTRO, ...[...written, ...(reference ? copied : [])].map((slug) => `<!-- ${site}${addressOf(slug)} -->\n\n${markdownOf(get(pages, slug), site)}`)].join('\n')
}
