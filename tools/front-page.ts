// The front page in two languages (docs/planning/landing.md, docs/planning/seo.md). A package writes one HTML file with
// both: `data-l="en"` and `data-l="vi"` side by side, an attribute in English with its Vietnamese in `data-vi`. A visitor,
// a search engine and an assistant get one language an address: English at `/`, Vietnamese at `/vi`.
import { keptLang } from '../apps/studio/lang/setting'

export type FrontLang = 'en' | 'vi'
export const FRONT_PATHS: Record<FrontLang, string> = { en: '/', vi: '/vi' }
const LANGS: FrontLang[] = ['en', 'vi']

/** The public address the build is for: AAA_SITE, an origin. Without one the pages name no address of their own. */
export function siteOf(value: string | undefined): string | undefined {
  if (!value) return
  const url = URL.canParse(value) ? new URL(value) : undefined
  if (!url || url.origin !== value) throw Error(`AAA_SITE is not an origin such as https://studio.example: ${value}`)
  return url.origin
}

/** The page in one language, out of the HTML that holds both. */
export function frontPage(html: string, lang: FrontLang, site?: string): string {
  const other = lang === 'en' ? 'vi' : 'en'
  // An element of the other language goes with all it holds; none holds another of its own name.
  const page = html
    .replace(new RegExp(`\\s*<(img|meta|link)\\b[^>]*\\sdata-l="${other}"[^>]*>`, 'g'), '')
    .replace(new RegExp(`(?:\\n\\s*)?<([a-z][a-z0-9]*)\\b[^>]*\\sdata-l="${other}"[^>]*>[\\s\\S]*?</\\1>`, 'g'), '')
    .replaceAll(` data-l="${lang}"`, '')
    .replace(/<[^<>]*\sdata-vi="[^"]*"[^<>]*>/g, (tag) => {
      const vi = /\sdata-vi="([^"]*)"/.exec(tag)![1]
      const plain = tag.replace(/\sdata-vi="[^"]*"/, '')
      return lang === 'vi' ? plain.replace(/(\s(?:alt|placeholder|aria-label)=")[^"]*"/, (_, at) => at + vi + '"') : plain
    })
    .replace(/(<html\b[^>]*\slang=")[^"]*"/, `$1${lang}"`)
  // Whoever chose Vietnamese before gets it at `/` too, unless they come from the Vietnamese page to read this one.
  const first = lang === 'en' ? `<head>\n    <script>${toKept(FRONT_PATHS.vi)}</script>` : '<head>'
  const last = !site
    ? []
    : [
        `<link rel="canonical" href="${site}${FRONT_PATHS[lang]}">`,
        ...LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${site}${FRONT_PATHS[l]}">`),
        `<link rel="alternate" hreflang="x-default" href="${site}${FRONT_PATHS.en}">`,
      ]
  return page.replace('<head>', () => first).replace('</head>', last.map((tag) => '  ' + tag + '\n  ').join('') + '</head>')
}
const toKept = (path: string) =>
  `(function(){try{if(${keptLang}==="vi"&&document.referrer!==location.origin+"${path}")location.replace("${path}"+location.hash)}catch(e){}})()`

/** What a public site tells crawlers. The Studio's addresses are behind a login; asking for them is wasted on both sides. */
export const robots = (site?: string) =>
  ['User-agent: *', ...LANGS.map((l) => `Allow: ${FRONT_PATHS[l]}$`), 'Allow: /landing/', 'Disallow: /', ...(site ? ['', `Sitemap: ${site}/sitemap.xml`] : []), ''].join('\n')

/** Each language's page, and in each the other: search engines ask for the pair both ways. */
export const sitemap = (site: string) => {
  const links = [...LANGS.map((l) => [l, FRONT_PATHS[l]]), ['x-default', FRONT_PATHS.en]].map(([l, p]) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${site}${p}"/>`)
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...LANGS.flatMap((l) => ['  <url>', `    <loc>${site}${FRONT_PATHS[l]}</loc>`, ...links, '  </url>']),
    '</urlset>',
    '',
  ].join('\n')
}
