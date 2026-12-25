// The front page in two languages (docs/planning/landing.md, docs/planning/seo.md). A package writes one HTML file with
// both: `data-l="en"` and `data-l="vi"` side by side, an attribute in English with its Vietnamese in `data-vi`. A visitor,
// a search engine and an assistant get one language an address: English at `/`, Vietnamese at `/vi`.
// The page for agents is made the same way out of apps/host/agents.html, for a site that knows its own address: every
// command on it names one (docs/planning/agent-access.md, AX8).
import { keptLang } from '../apps/studio/lang/setting.ts'

export type FrontLang = 'en' | 'vi'
type Paths = Record<FrontLang, string>
const FRONT_PATHS: Paths = { en: '/', vi: '/vi' }
const AGENT_PATHS: Paths = { en: '/agents', vi: '/vi/agents' }
const LANGS: FrontLang[] = ['en', 'vi']
/** The pages of a site that are for everyone, each in its languages. */
const pagesOf = (site?: string) => (site ? [FRONT_PATHS, AGENT_PATHS] : [FRONT_PATHS])

/** The public address the build is for: AAA_SITE, an origin. Without one the pages name no address of their own. */
export function siteOf(value: string | undefined): string | undefined {
  if (!value) return
  const url = URL.canParse(value) ? new URL(value) : undefined
  if (!url || url.origin !== value) throw Error(`AAA_SITE is not an origin such as https://studio.example: ${value}`)
  return url.origin
}

/** What is marked with one of two values stays, without the mark. What is marked with the other goes with all it holds;
 *  none holds another element of its own name. */
const only = (html: string, mark: string, kept: string, other: string) =>
  html
    .replace(new RegExp(`\\s*<(img|meta|link)\\b[^>]*\\s${mark}="${other}"[^>]*>`, 'g'), '')
    .replace(new RegExp(`(?:\\n\\s*)?<([a-z][a-z0-9]*)\\b[^>]*\\s${mark}="${other}"[^>]*>[\\s\\S]*?</\\1>`, 'g'), '')
    .replaceAll(` ${mark}="${kept}"`, '')

/** The page in one language, out of the HTML that holds both. */
export function frontPage(html: string, lang: FrontLang, site?: string, paths = FRONT_PATHS): string {
  const page = only(html, 'data-l', lang, lang === 'en' ? 'vi' : 'en')
    .replace(/<[^<>]*\sdata-vi="[^"]*"[^<>]*>/g, (tag) => {
      const vi = /\sdata-vi="([^"]*)"/.exec(tag)![1]
      const plain = tag.replace(/\sdata-vi="[^"]*"/, '')
      return lang === 'vi' ? plain.replace(/(\s(?:alt|placeholder|aria-label)=")[^"]*"/, (_, at) => at + vi + '"') : plain
    })
    .replace(/(<html\b[^>]*\slang=")[^"]*"/, `$1${lang}"`)
  // Whoever chose Vietnamese before gets it at `/` too, unless they come from the Vietnamese page to read this one.
  const first = lang === 'en' ? `<head>\n    <script>${toKept(paths.vi)}</script>` : '<head>'
  const last = !site
    ? []
    : [
        `<link rel="canonical" href="${site}${paths[lang]}">`,
        ...LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${site}${paths[l]}">`),
        `<link rel="alternate" hreflang="x-default" href="${site}${paths.en}">`,
      ]
  return page.replace('<head>', () => first).replace('</head>', last.map((tag) => '  ' + tag + '\n  ').join('') + '</head>')
}
const toKept = (path: string) =>
  `(function(){try{if(${keptLang}==="vi"&&document.referrer!==location.origin+"${path}")location.replace("${path}"+location.hash)}catch(e){}})()`

/** The page for agents, by the file each language is served from: the address and `.html` (apps/host/server.ts). `look`:
 *  its links to an icon and a style sheet. `packaged`: the tools' address in the package of plugins/, which is one site's. */
export function agentPages(html: string, look: string, site: string, packaged: string) {
  const [kept, other] = packaged === site + '/mcp' ? ['package', 'address'] : ['address', 'package']
  const page = only(html, 'data-for', kept, other).replaceAll('{{site}}', site).replace('<!-- look -->', () => look)
  return LANGS.map((l) => ({ file: AGENT_PATHS[l].slice(1) + '.html', html: frontPage(page, l, site, AGENT_PATHS) }))
}

/** What a public site tells crawlers. The Studio's addresses are behind a login; asking for them is wasted on both sides.
 *  The docs are a site of their own (apps/docs), with a sitemap of their own. */
export const robots = (site?: string) =>
  ['User-agent: *', ...pagesOf(site).flatMap((paths) => LANGS.map((l) => `Allow: ${paths[l]}$`)), 'Allow: /landing/', 'Allow: /docs$', 'Allow: /docs/', 'Allow: /llms.txt$', 'Disallow: /', ...(site ? ['', `Sitemap: ${site}/sitemap.xml`, `Sitemap: ${site}/docs/sitemap-index.xml`] : []), ''].join('\n')

/** Each language's page, and in each the other: search engines ask for the pair both ways. */
export const sitemap = (site: string) => {
  const links = (paths: Paths) => [...LANGS.map((l) => [l, paths[l]]), ['x-default', paths.en]].map(([l, p]) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${site}${p}"/>`)
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...pagesOf(site).flatMap((paths) => LANGS.flatMap((l) => ['  <url>', `    <loc>${site}${paths[l]}</loc>`, ...links(paths), '  </url>'])),
    '</urlset>',
    '',
  ].join('\n')
}
