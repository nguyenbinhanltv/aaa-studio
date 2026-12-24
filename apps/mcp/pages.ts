// The documents about using the Studio, for an agent that reads them through MCP: by path, a long one by its headings. How
// the Studio is built and planned is in docs/ too; that is for who changes its code, and has the repository.
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
/** More than this comes in parts: about 6,000 tokens. */
const WHOLE = 24_000

export interface Page {
  page: string
  title: string
}
const read = (page: string) => readFileSync(root + page, 'utf8')
const titleOf = (text: string) => /^# (.+)$/m.exec(text)?.[1].trim() ?? ''
/** What is offered: the pages for using it, and the references of the tools and of the API. */
const OFFERED = /^docs\/(studio\/|reference\/(mcp-tools|http-api)(\.md$|\/))/
/** Those, the one to begin with first. Only these can be asked for. */
export function pages(): Page[] {
  const all = readdirSync(root + 'docs', { recursive: true, encoding: 'utf8' })
    .map((f) => 'docs/' + f.replaceAll('\\', '/'))
    .filter((f) => f.endsWith('.md') && OFFERED.test(f))
    .sort()
  const start = 'docs/studio/agents.md', beside = all.filter((p) => p.startsWith('docs/studio/agents/'))
  const first = [start, ...beside, 'docs/studio/guide.md']
  return [...first, ...all.filter((p) => !first.includes(p))].map((page) => ({ page, title: titleOf(read(page)) }))
}
/** The page meant: by its path, or as a page links to it ("agents/effects.md"), where only one is called so. */
export function pageNamed(said: string) {
  const name = said.replace(/^studio:\/\//, '').replace(/#.*$/, '').replace(/^(\.{1,2}\/)+/, '')
  const all = pages().map((p) => p.page), fits = all.filter((p) => p.endsWith('/' + name))
  return all.includes(name) ? name : fits.length === 1 ? fits[0] : undefined
}

/** The sections of a page: each heading with all that stands under it, deeper headings too. */
function sections(text: string) {
  const lines = text.split('\n')
  const heads: { heading: string; level: number; at: number }[] = []
  let code = false
  lines.forEach((line, at) => {
    if (/^\s*(```|~~~)/.test(line)) code = !code
    const m = !code && /^(#{1,6}) (.+)$/.exec(line)
    if (m) heads.push({ heading: m[2].trim(), level: m[1].length, at })
  })
  return heads.map((h, i) => {
    const end = heads.slice(i + 1).find((n) => n.level <= h.level)?.at ?? lines.length
    return { ...h, text: lines.slice(h.at, end).join('\n').trim() }
  })
}
const plain = (s: string) => s.toLowerCase().replace(/[`*_]/g, '').trim()

/** A page that pageNamed gave, or the part under one heading; too long, its headings with their sizes instead. */
export function readPage(page: string, heading?: string): { text: string } | { headings: { heading: string; characters: number }[] } {
  const text = read(page)
  const all = sections(text)
  const wanted = heading === undefined ? undefined : (all.find((s) => plain(s.heading) === plain(heading)) ?? all.find((s) => plain(s.heading).includes(plain(heading))))
  if (heading !== undefined && !wanted) return { headings: all.map((s) => ({ heading: s.heading, characters: s.text.length })) }
  const out = wanted?.text ?? text
  if (out.length <= WHOLE) return { text: out }
  const inside = all.filter((s) => s !== wanted && s.level > (wanted?.level ?? 1) && (!wanted || wanted.text.includes(s.text)))
  // One long part without headings of its own is given up to the limit.
  return inside.length ? { headings: inside.map((s) => ({ heading: s.heading, characters: s.text.length })) } : { text: out.slice(0, WHOLE) + '\n…' }
}
export const pageText = read
