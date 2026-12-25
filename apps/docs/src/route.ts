import { defineRouteMiddleware } from '@astrojs/starlight/route-data'
import { getCollection } from 'astro:content'

let written: Promise<Set<string>> | undefined
const pages = () => (written ??= getCollection('docs').then((all) => new Set(all.map((e) => e.id))))

// Starlight calls the first page '' here, and 'vi' in Vietnamese.
// A page with no Vietnamese is shown in English under /docs/vi. Its address is then the English one, and neither names the
// other as a translation: a search engine would find one text twice.
export const onRequest = defineRouteMiddleware(async (context) => {
  const route = context.locals.starlightRoute
  const { entry, isFallback, locale } = route
  if (entry.id === '404') return
  const alone = isFallback || (!locale && !(await pages()).has(entry.id ? 'vi/' + entry.id : 'vi'))
  route.head = route.head.filter((h) => !(alone && h.tag === 'link' && h.attrs?.hreflang))
  if (isFallback)
    for (const h of route.head) {
      if (h.tag === 'link' && h.attrs?.rel === 'canonical') h.attrs.href = String(h.attrs.href).replace(/\/docs\/vi(?=\/|$)/, '/docs')
      if (h.tag === 'meta' && h.attrs?.property === 'og:url') h.attrs.content = String(h.attrs.content).replace(/\/docs\/vi(?=\/|$)/, '/docs')
    }
  route.head.push({ tag: 'link', attrs: { rel: 'alternate', type: 'text/markdown', href: markdownOf(entry.id) }, content: '' })
  if (context.site) route.head.push(...shared(context.site.origin, isFallback ? 'en' : route.lang, entry))
})

/** What a shared link and a search engine show: the picture (share.mjs), and what the page is. Only with an address. */
function shared(site: string, lang: string, entry: { id: string; data: { title: string; description?: string } }) {
  const vi = lang === 'vi', slug = entry.id.replace(/^(vi|index)$/, '')
  const picture = `${site}/docs/share-${vi ? 'vi' : 'en'}.jpg`, home = `${site}/docs${vi ? '/vi' : ''}`, url = slug ? `${site}/docs/${slug}` : home
  const meta = (property: string, content: string) => ({ tag: 'meta' as const, attrs: { property, content }, content: '' })
  const path = [[vi ? 'Tài liệu AAA Studio' : 'AAA Studio Docs', home], ...(slug ? [[entry.data.title, url]] : [])]
  const about = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'TechArticle', headline: entry.data.title, description: entry.data.description, inLanguage: lang, url, image: picture, isPartOf: { '@type': 'WebSite', name: 'AAA Studio', url: `${site}/` } },
      { '@type': 'BreadcrumbList', itemListElement: path.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) },
    ],
  }
  return [
    meta('og:image', picture),
    meta('og:image:width', '1200'),
    meta('og:image:height', '630'),
    meta('og:image:alt', vi ? 'Studio đang mở một chiêu của HIYUKI' : 'The Studio with a move of HIYUKI open'),
    // "<" would let a title end the script.
    { tag: 'script' as const, attrs: { type: 'application/ld+json' }, content: JSON.stringify(about).replaceAll('<', '\\u003c') },
  ]
}

/** The address of a page as Markdown (src/pages/[...page].md.ts). */
export const markdownOf = (id: string) => `/docs/${id === 'vi' ? 'vi/index' : id || 'index'}.md`
