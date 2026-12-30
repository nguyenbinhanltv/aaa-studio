// A project of somebody else, as the one it is shared with finds it (sharing.ts): the home of its owner (home.ts) with that
// one project in it. Who has a link looks; a member edits. What the owner alone may do is refused here, whatever the page
// shows. The addresses are the same as in one's own account, so nothing else has to know.
import { entriesOf, type Parts } from '../../packages/project-api/join.ts'
import type { Account } from './account.ts'
import { inspect } from './catalog.ts'
import { ensure, Fault, type Tx } from './db.ts'
import { documentsOf } from './editor.ts'
import type { Home, Row } from './home.ts'
import { finished, modelHash } from './models.ts'
import { asPart, DELIVERY_MAPS, editedClip, GIVEN, givenOn, ON_CLIPS, onFiles, withoutFiles } from './motions.ts'
import { historyOf, type Notes } from './notes.ts'
import { characterRights, rightsOf } from './rights.ts'

export interface Guest {
  project: string
  /** The name of the one who edits; whoever only looks has none here. */
  by?: string
  /** Who looks finds the models marked "Only here" too. */
  everyModel: boolean
}

/** What a member may ask of the document (editor.ts). The rest is the owner's: the project as a whole, what is gone for good,
 *  and what a model may be used for, as that says who else sees it. */
const MEMBERS = new Set(['save', 'picture', 'pictures', 'model', 'versions', 'deleted', 'characters', 'undo', 'agents'])
const allowed = (cmd: { action?: string; may?: unknown; rights?: unknown[] }) => MEMBERS.has(cmd.action ?? '') && cmd.may === undefined && !cmd.rights?.length

/** What a link shows: the files of the document's models and of the finished characters, each at the version in use, and the
 *  characters by their item on the stage. */
async function shownFiles(t: Tx, project: string, everyModel: boolean) {
  const files = new Set<string>(), characters = new Set<string>(), documents = await documentsOf(t, project)
  for (const m of documents.head ? await documents.models(documents.head) : [])
    if (everyModel || (await rightsOf(t, project, await inspect(t, project, m.id, m.rev))).scope !== 'private') files.add(await modelHash(t, project, m))
  for (const c of await finished(t, project)) if (everyModel || (await characterRights(t, project, c.id, c.used.hash)).scope !== 'private') files.add(c.used.hash), characters.add('avatar:' + c.id)
  return { files, characters }
}
type Shown = Awaited<ReturnType<typeof shownFiles>>
type Document = { motionTeam?: boolean; state: { note: string; view: string; models: { id: string }[]; extensions: Parts }; modelHashes: Record<string, string>; modelRights: Record<string, unknown>; backups: number[]; backupTimes: number[] }
/** The parts a link may hand on: a tool that this server does not know may have written anything into its own. */
const KNOWN: ReadonlySet<string> = new Set([...DELIVERY_MAPS, 'prism.presets'])
/** The motions, the effects, the sounds and the marks on what is shown: one on a model that is left out would name it and its
 *  clip. No file of the motion shelf goes into a link, so what plays or lies on one is left out too. */
function partsOn(parts: Parts, items: Set<string>): Parts {
  const out: Parts = {}
  for (const [id, part] of Object.entries(withoutFiles(parts))) {
    if (!KNOWN.has(id)) continue
    if (id === GIVEN) out[id] = givenOn(part, items)
    else if (ON_CLIPS.includes(id)) out[id] = asPart(part, Object.entries(entriesOf(part) ?? {}).filter(([, p]) => items.has(String((p as { item?: unknown } | null)?.item))))
    else out[id] = part
  }
  return out
}
/** The view as it was saved, unless it stands on a model or a character that is left out, or on a clip that is: it would name
 *  it. */
function viewOn(view: string, items: Set<string>, leftOut: ReturnType<typeof onFiles>) {
  let out = false
  try {
    JSON.parse(view, (_, v) => {
      if (typeof v === 'string' ? editedClip(v) || (/^(model|avatar):/.test(v) && !items.has(v)) : v && typeof v === 'object' && leftOut(v)) out = true
      return v
    })
  } catch {
    out = true
  }
  return out ? '' : view
}
/** The document without what a link does not show: the project's note, the models left out and what is placed on them, the
 *  motions that play a file, and the copies before a reset. */
function shown(doc: Document, { files, characters }: Shown): Document {
  const models = doc.state.models.filter((m) => files.has(doc.modelHashes[m.id])), here = new Set(models.map((m) => m.id))
  const only = <T>(of: Record<string, T>) => Object.fromEntries(Object.entries(of).filter(([id]) => here.has(id)))
  const gone = doc.state.models.some((m) => !here.has(m.id) && doc.state.view.includes(m.id))
  const items = new Set([...characters, ...models.map((m) => 'model:' + m.id)])
  const { motionTeam: _team, ...visible } = doc
  return { ...visible, state: { ...doc.state, note: '', view: gone ? '' : viewOn(doc.state.view, items, onFiles(doc.state.extensions)), models, extensions: partsOn(doc.state.extensions, items) }, modelHashes: only(doc.modelHashes), modelRights: only(doc.modelRights), backups: [], backupTimes: [] }
}
/** What is written on a note from now on carries the name of who wrote it, and what was written stays as it was. */
const signedBy = (notes: Notes, by: string): Notes => ({
  ...notes,
  change: (edit) =>
    notes.change((list) => {
      const before = new Map(list.map((n) => [n.id, structuredClone(historyOf(n))]))
      const out = edit(list)
      for (const n of list) {
        if (!n.history) continue // one that another program wrote without
        const old = before.get(n.id) ?? []
        n.history = [...old, ...n.history.slice(old.length).map((e) => ({ ...e, by }))]
      }
      return out
    }),
})

/** A home with nothing in it but a list of projects. */
export function listOf(rows: Row[]): Home {
  const no = async (): Promise<never> => {
    throw new Fault('SIGN_IN')
  }
  return { projects: async () => rows, create: no, editor: no, model: no, files: no, workshop: no, notes: () => ({ load: no, change: no, picture: no, keepPicture: no }) }
}
export function sharedHome(of: Account, { project, by, everyModel }: Guest): Home {
  const here = (id: string) => ensure(id === project, 'NOT_FOUND')
  const seen = () => of.store.look((t) => shownFiles(t, project, everyModel))
  const no = (): never => {
    throw new Fault('LOOK_ONLY')
  }
  /** What the page of somebody who looks asks for besides the document. */
  async function looked(cmd: { action?: unknown; hashes?: unknown }) {
    const { files } = await seen()
    if (cmd.action === 'pictures' && Array.isArray(cmd.hashes)) return of.editor({ ...cmd, hashes: cmd.hashes.filter((h) => files.has(h)) }, project, undefined)
    if (cmd.action !== 'characters') return no()
    const { characters } = (await of.editor(cmd, project, undefined)) as { characters: { hash: string }[] }
    return { characters: characters.filter((c) => files.has(c.hash)).map((c) => ({ ...c, versions: 1 })) }
  }
  return {
    projects: async () => (await of.projects()).filter((p) => p.id === project),
    async create() {
      throw new Fault('OWNER_ONLY')
    },
    async editor(input, id) {
      here(id)
      if (by !== undefined) {
        ensure(input === undefined || allowed(Object(input)), 'OWNER_ONLY')
        return of.editor(input, id, encodeURIComponent(by), 'invitation')
      }
      if (input !== undefined) return looked(Object(input))
      const there = await seen() // first: a model that comes in between is left out
      return shown((await of.editor(undefined, id, undefined)) as Document, there)
    },
    async model(id, model, rev) {
      here(id)
      const file = await of.model(id, model, rev)
      ensure(by !== undefined || (await seen()).files.has(file.hash), 'NOT_FOUND')
      return file
    },
    files: () => (by === undefined ? no() : of.files()),
    saves: of.saves && {
      add(id, tell) {
        here(id)
        return of.saves!.add(id, by === undefined ? (saved) => tell({ ...saved, by: null }) : tell)
      },
    },
    notes(id, legacy) {
      here(id)
      if (by !== undefined) return signedBy(of.notes(id, legacy), by)
      return { load: async () => [], change: async () => no(), picture: async () => undefined, keepPicture: async () => no() }
    },
    async workshop(req, res, at) {
      here(at.project)
      return of.workshop(req, res, by === undefined ? { ...at, only: (await seen()).files } : { ...at, member: true })
    },
  }
}
