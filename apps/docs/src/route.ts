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
})

/** The address of a page as Markdown (src/pages/[...page].md.ts). */
export const markdownOf = (id: string) => `/docs/${id === 'vi' ? 'vi/index' : id || 'index'}.md`
