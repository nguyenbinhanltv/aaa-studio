// Which page an address of the Studio opens. One rule for the Vite servers (vite.config.ts studioRoute) and the hosted
// server (apps/host/server.ts), so a link means the same everywhere.
import type { Package } from '../apps/api/registry.ts'

/** `front`: the page a package brings, English for `/` and Vietnamese for `/vi`. `list`: where this server keeps the
 *  project list. */
export interface Pages {
  installed: Pick<Package, 'id' | 'entry' | 'legacy'>[]
  front?: { en: string; vi: string }
  list: string
}

/** Whether the query after `/` is the Studio's own. Any other stays on the front page: other sites add words of theirs to
 *  the links people follow (`?fbclid=…`, `?utm_source=…`). The Studio's links always name their project; old ones may
 *  have only the item, the test pages' words or a one-time flag (apps/studio/project/links.ts). */
export const opensStudio = (query: string) => /(?:^|[?&])(?:project|ws|item|qa|teamQA|practice|model|manage)(?:=|&|$)/.test(query)

/** The file and query `target` opens; undefined when the address already names a file.
 *  Both routes start with an empty session unless given an explicit project. The one kept default: ?qa or ?teamQA
 *  without a project opens the legacy package, for the QA hooks written before projects (docs/architecture/local.md). */
export function pageFor(target: string, { installed, front, list }: Pages): string | undefined {
  const m = /^\/studio\/?(\?.*)?$/.test(target)
  const url = new URL(target || '/', 'http://localhost')
  const project = url.searchParams.get('project')
  if (/^\/projects\/[^/]+\/(?:index\.html)?$/.test(url.pathname)) {
    const pack = installed.find((p) => p.entry === url.pathname || p.entry === url.pathname + 'index.html')
    return !pack || (project && project !== pack.id) ? list + url.search : undefined
  }
  if (m || url.pathname === '/' || url.pathname === '/index.html') {
    const pack =
      installed.find((p) => p.id === project) ??
      (!project && (url.searchParams.has('qa') || url.searchParams.has('teamQA')) ? installed.find((p) => p.legacy) : undefined)
    if (pack) return pack.entry + url.search
    if (project?.startsWith('local-')) return '/editor.html' + url.search
    return front && !m && !opensStudio(url.search) ? front.en : list + url.search
  }
  if (front && url.pathname === '/vi') return front.vi
  // The page of the projects made in the Studio: an installed one has its own.
  if (url.pathname === '/editor.html') {
    const pack = installed.find((p) => p.id === project)
    if (pack) return pack.entry + url.search
  }
}
