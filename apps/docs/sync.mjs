// Copies the documents nav.mjs names from docs/ into src/content/docs/reference/, which git ignores: the reference has one
// home, docs/, and the site shows what stands there at the time of the build. Runs before every dev, build and check.
//   node sync.mjs
// A link to a document that is a page here leads to that page, any other link to the file on GitHub.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, posix, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { ABOUT, API, GUIDE, REFERENCE } from './nav.mjs'
import { apiPages } from './project-api.mjs'

const root = resolve(import.meta.dirname, '../..'), out = resolve(import.meta.dirname, 'src/content/docs')
const REPO = 'https://github.com/nguyenbinhanltv/aaa-studio/blob/main/'
// The package Astro makes its headings' anchors with.
const { default: Slugger } = await import(pathToFileURL(createRequire(import.meta.resolve('astro')).resolve('github-slugger')).href)

const pages = REFERENCE.flatMap((g) => g.pages)
const address = new Map(pages)
/** What holds outside of fenced code only. */
const outside = (text, change) => text.split(/^(```[\s\S]*?^```[^\n]*)$/m).map((part, i) => (i % 2 ? part : change(part))).join('')
const plain = (text) => text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*`]/g, '').replace(/\s+/g, ' ').trim()
// Where each heading of the guide went.
const guide = readFileSync(resolve(root, GUIDE.document), 'utf8').replaceAll('\r\n', '\n')
const [, ...chunks] = guide.split(/^(?=## )/m)
const parts = new Map(chunks.map((c) => [/^## (.*)/.exec(c)[1].trim(), c]))
const named = GUIDE.pages.flatMap((p) => p.parts)
const lost = [...parts.keys()].filter((p) => !named.includes(p)), gone = named.filter((p) => !parts.has(p))
if (lost.length || gone.length) throw Error(`${GUIDE.document} and GUIDE in apps/docs/nav.mjs differ. Not on a page: ${lost.join(', ') || 'none'}. No longer in the guide: ${gone.join(', ') || 'none'}`)
const anchors = new Map()
{
  const slugger = new Slugger(), of = new Map(GUIDE.pages.flatMap((p) => p.parts.map((name) => [name, p])))
  for (const [name, chunk] of parts)
    outside(chunk, (t) => (t.replace(/^#{2,6} (.*)$/gm, (_, h) => anchors.set(slugger.slug(plain(h)), { page: of.get(name), whole: of.get(name).parts.length === 1 && h.trim() === name })), t))
}

const links = (text, from) =>
  outside(text, (t) =>
    t.replace(/(\]\()([^)\s]+)(\))/g, (all, open, to, close) => {
      if (/^[a-z]+:|^\/(?!(?:docs|packages)\/.*\.(?:md|ts)\b)/i.test(to)) return all
      const [path, hash = ''] = to.split(/(?=#)/)
      const file = path ? posix.join(path.startsWith('/') ? '.' : posix.dirname(from), path) : from
      if (file === GUIDE.document) {
        const at = anchors.get(hash.slice(1))
        if (hash && !at) throw Error(`${from} links to ${to}, which is no heading of the guide`)
        return `${open}/docs/${(at?.page ?? GUIDE.pages[0]).slug}${at && !at.whole ? hash : ''}${close}`
      }
      return open + (address.has(file) ? '/docs/' + address.get(file) + hash : REPO + file + hash) + close
    }),
  )

function write(slug, title, about, text, from) {
  // An address with its port left open would become a link to nowhere.
  const body = text.replace(/<!--[\s\S]*?-->\n*/g, '').replace(/(https?:\/\/[\d.]+:)`(<\w+>)`/g, '`$1$2`').trim() + '\n'
  const at = resolve(out, slug + '.md')
  mkdirSync(dirname(at), { recursive: true })
  const said = { title, description: about, editUrl: REPO.replace('/blob/', '/edit/') + from }
  writeFileSync(at, `---\n${Object.entries(said).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join('\n')}\n---\n\n${links(body, from)}`)
}

rmSync(resolve(out, 'reference'), { recursive: true, force: true })
for (const [from, slug] of pages) {
  const text = readFileSync(resolve(root, from), 'utf8').replaceAll('\r\n', '\n')
  const title = plain(/^# (.*)$/m.exec(text)[1]), calls = [...text.matchAll(/^## (\w+\.\w+)$/gm)].map((m) => m[1])
  const about = ABOUT[slug] ?? (calls.length ? `HTTP API, ${title}: ${calls.slice(0, 6).join(', ')}${calls.length > 6 ? ' and ' + (calls.length - 6) + ' more' : ''}.` : `HTTP API, ${title}.`)
  write(slug, title, about, text.replace(/^# .*\n/m, ''), from)
}
for (const p of GUIDE.pages) {
  const whole = p.parts.length === 1
  const text = p.parts.map((name) => (whole ? outside(parts.get(name).replace(/^## .*\n/, ''), (t) => t.replace(/^###/gm, '##')) : parts.get(name))).join('\n')
  write(p.slug, p.title, p.about, text, GUIDE.document)
}
for (const p of apiPages()) write(p.slug, p.title, p.about, p.text, p.from)
console.log(`docs: ${pages.length} documents and the guide's ${parts.size} parts on ${pages.length + GUIDE.pages.length} reference pages, the project API on ${API.pages.length}`)
