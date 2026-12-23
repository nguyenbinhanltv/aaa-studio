// The one table of the API's addresses: who may call each, what it is for, what goes in, what comes out, its refusals and an
// example. The store's server answers from it (server.ts), the workshop lets through only what is in it
// (avatar/studio.mjs), and the description of the API is written from it (openapi.ts). An agent's tools read it too.
//
//   ROUTES[name]            a row (route.ts)
//   find(server, method, path)   the row of a call, on the local API ('api') or the Studio's server ('studio')
import { STORE } from './store.ts'
import { STUDIO } from './studio.ts'
import { WORKSHOP } from './workshop.ts'
import { matcher, type Route } from './route.ts'

export * from './route.ts'
export { STORE, STUDIO, WORKSHOP }
const table = { ...STORE, ...WORKSHOP, ...STUDIO }
export type RouteName = keyof typeof table
export const ROUTES: Record<RouteName, Route> = table
export const NAMES = Object.keys(table) as RouteName[]

const LIST = NAMES.flatMap((name) => {
  const r = ROUTES[name]
  return (['api', 'studio', 'old'] as const).flatMap((k) => {
    const at = r[k]
    return at ? [{ name, server: k === 'api' ? 'api' : 'studio', method: r.method, at, parts: at.split('{').length, match: matcher(at) }] : []
  })
}).sort((a, b) => a.parts - b.parts)
/** The row a call means and the parts of its path. Several rows only for the working document's address, where "action" in
 *  the body says which. An address with fewer named parts goes first: avatars/versions is no character called "versions". */
export function find(server: 'api' | 'studio', method: string, path: string) {
  const called = method === 'HEAD' ? 'GET' : method
  const hits = LIST.flatMap((r) => {
    const params = r.server === server && r.method === called && r.match(path)
    return params ? [{ name: r.name, at: r.at, params }] : []
  })
  return hits.filter((h) => h.at === hits[0].at)
}
