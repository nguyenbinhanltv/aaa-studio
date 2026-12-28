// What a program that looks is answered, whoever asks: the local API with a project's read key (server.ts), and a hosted
// Studio with a key or a token of an account (remote.ts). Each answer belongs to the row of the same name in routes/store.ts.
import { z } from 'zod'
import { contractOf, inspect, list } from './catalog.ts'
import { settings } from './changes.ts'
import { contents } from './contents.ts'
import { ensure, fingerprint, type Store, type Tx } from './db.ts'
import { headOf, history, savedAt } from './editor.ts'
import { inWords, noStrays } from './form.ts'
import { signed, type Notes } from './notes.ts'
import { editableProject, projectInfo } from './packages.ts'
import { isBytes, type Route, type STORE } from './routes/index.ts'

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
/** The names of the row, and no other: one it does not have is refused (wrong.ts). */
export function givenTo(row: Pick<Route, 'params' | 'query' | 'example'>, params: Record<string, string>, query: URLSearchParams) {
  const take = (shape: Route['params'] = {}, given: Record<string, unknown>, example?: unknown) => {
    const form = z.strictObject(shape), r = form.safeParse(given)
    if (!r.success) throw inWords(r.error, form, given, example)
    return r.data
  }
  return {
    ...take(row.params, Object.fromEntries(Object.keys(row.params ?? {}).map((n) => [n, params[n]])), row.example.params),
    ...take(row.query, Object.fromEntries([...new Set(query.keys())].map((n) => [n, query.get(n)])), row.example.query),
  }
}
/** The work of a row that takes a body: a name it does not have is refused before anything is done, and a body of another
 *  form is told what to send. */
export async function withBody<T>(row: Pick<Route, 'body' | 'example'>, body: unknown, work: () => T): Promise<Awaited<T>> {
  const form = row.body
  if (!form || isBytes(form) || body === undefined) return await work()
  noStrays(form, body, row.example.body)
  try {
    return await work()
  } catch (e) {
    // An error over a body that is as the row says is about something else.
    throw form.safeParse(body).success ? e : inWords(e, form, body, row.example.body)
  }
}

export async function capabilities(s: Tx, p: string, access: 'owner' | 'read' | 'agent', storage: 'sqlite' | 'postgresql') {
  const info = await projectInfo(p, s)
  return { project: p, contract: fingerprint(contractOf(p)), version: 1, runners: ['verify'], storage, access, kind: info.kind ?? 'listed', editable: await editableProject(s, p), features: info.capabilities }
}

export const LOOKING = {
  contents: ({ s, p }: Look, { only, item }: Given<'contents'>) => contents(s, p, only, item),
  history: ({ s, p }: Look, { before }: Given<'history'>) => history(s, p, before),
  async 'changes.read'({ s, p, inbox }: Look, { motion }: Partial<Given<'changes.read'>> = {}) {
    ensure(await editableProject(s, p), 'NOT_EDITABLE')
    return s.look(async (t) => {
      const head = await headOf(t, p)
      return settings(t, p, await savedAt(t, p, head), head, inbox, motion)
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
