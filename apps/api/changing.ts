// What a program changes, whoever serves it: the local API with a project's agent key (server.ts), and a hosted Studio with
// a key or a token that may edit (remote.ts). Each answer belongs to the row of the same name in routes/store.ts. Whether
// agents may change the project (changes.ts, mayEdit) was asked before.
import { ensure, type Store, type Tx } from './db.ts'
import { changesInput, undoInput } from './changes.ts'
import { noteOn } from './contents.ts'
import { agentWork } from './editor.ts'
import type { Look } from './looking.ts'
import { answerNote, newNote, signed } from './notes.ts'
import { context, editableProject } from './packages.ts'
import { insertProject, projectInput } from './projects.ts'
import { describeProjects } from './registry.ts'
import { STORE } from './routes/index.ts'

export interface Work extends Omit<Look, 'inbox'> {
  contract: string
  body: unknown
  /** The name of the program, as the user reads it. */
  by: string
}
const same = (name: string) => name.trim().toLowerCase()
const names = async (s: Store) => new Set(describeProjects(await context(s)).map((x) => same(x.name ?? x.id)))
/** Refuses a name that a project here has already: a program and a person would mean two different ones by it. */
export async function ensureNew(s: Store, name: string) {
  ensure(!(await names(s)).has(same(name)), 'NAME_TAKEN')
}
/** The name, or the same with a number after it when it was given to another project meanwhile. */
export async function freeName(s: Store, name: string) {
  const taken = await names(s)
  let free = name
  for (let n = 2; taken.has(same(free)); n++) free = `${name.slice(0, 75).replace(/[\ud800-\udbff]$/, '')} ${n}`
  return free
}

export const CHANGING = {
  async 'changes.make'({ s, p, contract, body, by }: Work) {
    ensure(await editableProject(s, p), 'NOT_EDITABLE')
    return agentWork(s, contract, p, { action: 'change', ...changesInput.parse(body) }, by, 'agent')
  },
  async 'changes.undo'({ s, p, contract, body, by }: Work) {
    ensure(await editableProject(s, p), 'NOT_EDITABLE')
    return agentWork(s, contract, p, { action: 'undo', ...undoInput.parse(body) }, by, 'agent')
  },
  async 'projects.add'({ s, p, body, by }: Work) {
    ensure(await editableProject(s, p), 'NOT_EDITABLE')
    const { name } = projectInput.parse(body)
    await ensureNew(s, name)
    return s.tx(async (t) => {
      const project = await insertProject(t, { name })
      await t.audit(project.id, 'created', project.id, { by, from: p })
      return project
    })
  },
  async 'notes.add'({ s, p, body, by, notes }: Work) {
    const { text, ...at } = STORE['notes.add'].body.parse(body)
    const place = await noteOn(s, p, at)
    return (await notes()).change((all) => (all.push(newNote(place, text, by, all)), signed(all.at(-1)!)))
  },
  async 'notes.answer'({ body, by, notes }: Work, { note }: { note: string }) {
    const { status, text } = STORE['notes.answer'].body.parse(body)
    return (await notes()).change((all) => {
      const n = all.find((x) => x.id === note)
      ensure(n, 'NOT_FOUND')
      return signed(answerNote(n, by, status, text))
    })
  },
}

/** A write that is done once: the same key with the same content gets the first answer again. `again`: makes it of what was
 *  written down, where that alone is not the answer. */
export async function once<T>(t: Pick<Store | Tx, 'get' | 'run'>, p: string, key: string, payload: string, work: () => Promise<T>, again: (was: any) => T | Promise<T> = (was) => was): Promise<T> {
  const prior = await t.get('select * from requests where project=? and key=?', p, key)
  if (prior) {
    ensure(prior.payload === payload, 'KEY_CONFLICT')
    return again(JSON.parse(prior.result))
  }
  const result = await work()
  await t.run('insert into requests(project,key,payload,result) values(?,?,?,?)', p, key, payload, JSON.stringify(result))
  return result
}
