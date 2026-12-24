// What a program that looks is answered, whoever asks: the local API with a project's read key (server.ts), and a hosted
// Studio with a key or a token of an account (remote.ts). Each answer belongs to the row of the same name in routes/store.ts.
import type { z } from 'zod'
import { contractOf, inspect, list } from './catalog.ts'
import { inboxOf, settings } from './changes.ts'
import { contents, history } from './contents.ts'
import { ensure, fingerprint, type Store, type Tx } from './db.ts'
import { headOf, savedAt } from './editor.ts'
import { signed, type Notes } from './notes.ts'
import { editableProject, projectInfo } from './packages.ts'
import type { Route, STORE } from './routes/index.ts'

/** A look into one project. */
export interface Look {
  s: Store
  p: string
  /** The notes the user wrote in it; refuses a project without a Studio workspace. */
  notes(): Promise<Notes>
  /** The folder of its inbox as a person finds it; empty on a server, which has none. */
  inbox: string
}
type Rows = typeof STORE
type Out<T> = T extends Record<string, z.ZodType> ? { [K in keyof T]: z.output<T[K]> } : {}
/** What came in the path and the query of a row, as the row says it is. */
export type Given<N extends keyof Rows> = Out<Rows[N] extends { params: infer T } ? T : {}> & Out<Rows[N] extends { query: infer T } ? T : {}>
export const givenTo = (row: Pick<Route, 'params' | 'query'>, params: Record<string, string>, query: URLSearchParams) =>
  Object.fromEntries(
    [[row.params, (n: string) => params[n]], [row.query, (n: string) => query.get(n) ?? undefined]].flatMap(([shape, value]) =>
      Object.entries((shape ?? {}) as NonNullable<Route['params']>).map(([name, form]) => [name, form.parse((value as (n: string) => unknown)(name))])),
  )

export async function capabilities(s: Tx, p: string, access: 'owner' | 'read' | 'agent', storage: 'sqlite' | 'postgresql') {
  const info = await projectInfo(p, s)
  return { project: p, contract: fingerprint(contractOf(p)), version: 1, runners: ['verify'], storage, access, kind: info.kind ?? 'listed', editable: await editableProject(s, p), features: info.capabilities }
}

export const LOOKING = {
  contents: ({ s, p }: Look, { only, item }: Given<'contents'>) => contents(s, p, only, item),
  history: ({ s, p }: Look, { before }: Given<'history'>) => history(s, p, before),
  async 'changes.read'({ s, p, inbox }: Look) {
    ensure(await editableProject(s, p), 'NOT_EDITABLE')
    return s.look(async (t) => {
      const head = await headOf(t, p)
      return settings(t, p, await savedAt(t, p, head), head, inbox)
    })
  },
  'assets.list': ({ s, p }: Look, { q, cursor }: Given<'assets.list'>) => list(s, p, q, cursor),
  'assets.read': ({ s, p }: Look, { asset, rev }: Given<'assets.read'>) => inspect(s, p, asset, rev),
  'notes.list': async ({ notes }: Look, { status, item }: Given<'notes.list'>) => (await (await notes()).load()).filter((n) => (!status || n.status === status) && (!item || n.item === item)).map(signed),
  async 'notes.picture'({ notes }: Look, { note }: Given<'notes.picture'>) {
    const picture = await (await notes()).picture(note)
    ensure(picture, 'NOT_FOUND')
    return picture
  },
}
