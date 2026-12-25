// The characters of the workshop (avatar/) on their way from one Studio to another of the same person
// (docs/planning/project-online.md): what goes of one, what tells it from the one that is there, and how it is put on the
// shelf there, in the transaction that ends the delivery (delivery.ts). A server keeps its characters in rows, this computer in
// folders, which no transaction covers: a character's project.json is written last there.
//
// One goes as a whole: its project.json, the files that names, its own picture, and the finished VRM that is in use. What
// scripts made beside them (work/), the state before, the requests and the older finished versions stay where they are. It
// keeps its id, because the project's document and its notes call it by that.
import { canonical } from '../../packages/project-api/join.ts'
import { randomBytes, randomUUID } from 'node:crypto'
import { cp, mkdir, rename, rm } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { avatarIndex, numberAvatarVersion } from './avatars.ts'
import { clean } from './changes.ts'
import { ensure, Fault, hash, nameOf, objectOf, type FileReads, type Store, type Tx } from './db.ts'
import { openJson } from './json.ts'
import { MODEL_LIMIT } from './uploads.ts'

// The workshop is JavaScript, so loaded by URL.
const load = (file: string) => import(new URL(`./avatar/${file}`, import.meta.url).href)
const { safePath } = (await import(new URL('../../packages/avatar/archive.mjs', import.meta.url).href)) as { safePath(name: string): string }
const [{ RowShelf }, folders, projects, { fileDescriptors }, { NAME_LIMIT, sniffThumbnail }, { PROJECT_FILE, PREVIOUS_FILE }, { requestStore }, { syncIndex }] = await Promise.all(
  ['store/rows.mjs', 'store/folders.mjs', 'store/project-folder.mjs', 'store/prune.mjs', 'store/characters.mjs', 'store/paths.mjs', 'requests/store.mjs', 'studio.mjs'].map(load),
)
/** What is read there is read in the transaction, where it is kept in rows. */
const within = <T>(on: any, t: Tx, work: () => Promise<T>): Promise<T> => (on instanceof RowShelf ? on.within(t, work) : work())
/** A project.json as the workshop's own functions open it; only its files are looked at here. */
type Project = Record<string, unknown> & { name: string }
type Descriptor = { path: string; sha256: string; model: boolean }
const filesIn = (p: Project) => fileDescriptors(p) as Descriptor[]
/** Every file it names stands in one of its own folders, and there are no more than a .charakit takes. */
function namesWell(files: Descriptor[]) {
  try {
    return files.length <= FILES && files.every(({ path }) => /^(assets|images|documents)\//.test(safePath(path)))
  } catch {
    return false
  }
}
const finished = (p: Project) => !!(p.app as { finished?: boolean } | undefined)?.finished || !!p.vrmExport
const THUMB = /^thumb\/((?:custom|snapshot)\.(?:png|jpg|webp|gif|mp4|webm))$/

export const CHARACTER = /^c_[0-9a-z]{8}$/
export const STATE_LIMIT: number = projects.STATE_LIMIT
/** The most files of one: what a .charakit may hold (KIT_ENTRIES), without its project.json. */
export const FILES: number = projects.KIT_ENTRIES - 1
interface Sized { hash: string; bytes: number }
/** What a list says of one. `print`: what tells it from what the other side has under this id. */
export interface Travelling {
  id: string
  label: string
  print: string
  finished: boolean
  state: Sized
  /** Those that its project.json names, each content once. */
  files: Sized[]
  /** The picture the person chose for it, and the one the workshop took. */
  thumbs: (Sized & { name: string })[]
  /** The finished VRM that is in use. */
  vrm?: Sized
}
/** All that is sent of one: what each file is, by its SHA-256. */
export const filesOf = (c: Travelling): (Sized & { as: 'state' | 'part' | 'model' })[] => [
  { ...c.state, as: 'state' }, ...[...c.files, ...c.thumbs].map(({ hash, bytes }) => ({ hash, bytes, as: 'part' as const })), ...(c.vrm ? [{ ...c.vrm, as: 'model' as const }] : []),
]
/** Where the server's shelf keeps a file of its characters. */
export const partOf = (project: string, h: string) => nameOf(project, 'avatars', 'files', h)

const shelfOf = (s: Store, project: string) => {
  const dir = s.folder(nameOf(project, 'avatars'))
  return dir === undefined ? new RowShelf(s, project) : folders.shelfOf(dir)
}
/** Every save writes another revision and time, also one that changed nothing. The picture that the workshop takes by itself
 *  is no change either. */
function printOf(state: unknown, custom: string | undefined, vrm: string | undefined) {
  const { revision, savedAt, ...rest } = state as Record<string, unknown>
  return hash(canonical([rest, custom ?? null, vrm ?? null]))
}
const customOf = async (c: any): Promise<string | undefined> => {
  const [file] = (await c.list('thumb')).filter((f: { name: string }) => THUMB.exec(f.name)?.[1].startsWith('custom.'))
  return file && c.hashOf(file.name)
}
const save = (p: Project) => projects.prepareForSave(p, { keepRevision: true }) as Project, text = (p: Project) => JSON.stringify(p, null, 2)
/** The same project.json gives the same bytes on every side, and stays the revision it is. What nothing names is left out,
 *  until nothing more is: one thing that goes may have been the last to name another. That ends after two or three times; one
 *  that was made to go on for long is no character of the workshop. */
function written(p: Project): Buffer {
  let was = text((p = save(p)))
  for (let i = 0; i < 8; i++) {
    const now = text((p = save(p)))
    if (now === was) break
    was = now
  }
  return Buffer.from(was)
}
const used = async (t: Tx, project: string) =>
  new Map((await avatarIndex(t, project)).map((c) => [c.id, c.versions.find((v) => v.version === c.current)]))

/** Whether this computer's shelf has it. */
export const standsHere = async (s: Store, project: string, id: string): Promise<boolean> => (await shelfOf(s, project).ids()).includes(id)

// ---- What goes ----

/** One that is there, and what of it would go; or why it cannot. */
export interface Going {
  id: string
  label: string
  bytes: number
  finished: boolean
  goes?: Travelling
  /** Its files on this computer: what is held of its project.json, and the names of the others. */
  from: Map<string, Buffer | string>
  cannot?: 'CHARACTER_BUSY' | 'CHARACTER_BROKEN' | 'BODY_LIMIT'
}
/** The characters of a project of this computer, without those that stay here. */
export async function going(s: Store, project: string, without: string[]): Promise<Going[]> {
  const on = shelfOf(s, project), versions = await s.look((t) => used(t, project)), requests = requestStore(on), out: Going[] = []
  const name = (id: string, path: string, h: string) => (s.folder('') === undefined ? partOf(project, h) : nameOf(project, 'avatars', id, ...path.split('/')))
  for (const id of ((await on.ids()) as string[]).sort()) if (!without.includes(id)) out.push(await one(on.character(id), id, versions.get(id), await requests.isLocked(id), project, name))
  return out
}
async function one(c: any, id: string, version: Sized | undefined, busy: boolean, project: string, name: (id: string, path: string, h: string) => string): Promise<Going> {
  const out: Going = { id, label: id, bytes: 0, finished: false, from: new Map() }
  try {
    const state = written(((await projects.readProject(c)) as { project: Project }).project), p = projects.parseProject(state) as Project, listed = filesIn(p)
    const thumbs: { name: string; size: number }[] = (await c.list('thumb')).filter((f: { name: string }) => THUMB.test(f.name))
    const there: Map<string, { size: number }> = await c.stats(listed.map((d) => d.path))
    ensure(listed.every((d) => there.get(d.path)?.size) && thumbs.every((f) => f.size), 'CHARACTER_BROKEN')
    out.label = [...p.name.trim()].slice(0, 200).join('') || id
    out.finished = finished(p)
    const files = new Map(listed.map((d) => [d.sha256, there.get(d.path)!.size])), held = [] as Travelling['thumbs']
    for (const f of thumbs) await c.file(f.name) // refuses one that is a link to somewhere else
    for (const f of thumbs) held.push({ name: THUMB.exec(f.name)![1], hash: await c.hashOf(f.name), bytes: f.size })
    out.goes = {
      id, label: out.label, finished: out.finished, state: { hash: hash(state), bytes: state.length }, files: [...files].map(([hash, bytes]) => ({ hash, bytes })), thumbs: held,
      ...(version && { vrm: { hash: version.hash, bytes: version.bytes } }), print: printOf(JSON.parse(state.toString()), held.find((f) => f.name.startsWith('custom.'))?.hash, version?.hash),
    }
    out.from = new Map<string, Buffer | string>([...listed.map((d) => [d.sha256, name(id, d.path, d.sha256)] as const), ...held.map((f) => [f.hash, name(id, 'thumb/' + f.name, f.hash)] as const), ...(version ? [[version.hash, objectOf(project, version.hash)] as const] : []), [hash(state), state]])
    out.bytes = [...new Map(filesOf(out.goes).map((f) => [f.hash, f.bytes])).values()].reduce((sum, n) => sum + n, 0)
    ensure(!busy, 'CHARACTER_BUSY')
    ensure(namesWell(listed) || listed.length > FILES, 'CHARACTER_BROKEN')
    ensure(state.length <= STATE_LIMIT && listed.length <= FILES && filesOf(out.goes).every((f) => f.bytes <= MODEL_LIMIT), 'BODY_LIMIT')
    return out
  } catch (e) {
    const known = e instanceof Fault ? (e.message as Going['cannot']) : 'CHARACTER_BROKEN'
    if (!(e instanceof Fault) && (e as Error).name !== 'Error') console.error('a character cannot be read:', (e as Error).message)
    return { ...out, goes: undefined, cannot: known }
  }
}

// ---- Where it arrives ----

/** Its project.json as it came: one that this Studio reads, naming the files of the list and no others. The files are the
 *  answer: the rest of it can take much more memory than its bytes. */
export function readState(json: Buffer, c: Travelling): Descriptor[] {
  let p: Project
  try {
    openJson(json)
    p = projects.parseProject(json)
  } catch {
    throw new Fault('DELIVERY_NEWER')
  }
  const files = filesIn(p), named = new Set(files.map((d) => d.sha256)), { savedAt } = p as { savedAt?: unknown }
  ensure(namesWell(files) && finished(p) === c.finished && (savedAt === undefined || (typeof savedAt === 'string' && savedAt === clean(savedAt))), 'DELIVERY_MISMATCH')
  // Written once more it is the same: nothing in it is left out, so nothing goes that the list does not say.
  ensure(Buffer.from(text(save(p))).equals(json) && named.size === c.files.length && c.files.every((f) => named.has(f.hash)) && (p.name.trim() ? [...p.name.trim()].slice(0, 200).join('') : c.id) === c.label, 'DELIVERY_MISMATCH')
  ensure(printOf(JSON.parse(json.toString()), c.thumbs.find((f) => f.name.startsWith('custom.'))?.hash, c.vrm?.hash) === c.print, 'DELIVERY_MISMATCH')
  return files
}
/** What an FBX is known by, and the pictures by their first bytes: each file came before it was known what it is for. */
export async function checkParts(files: FileReads, project: string, c: Travelling, named: Descriptor[]) {
  const head = (h: string) => files.part(partOf(project, h), 0, 4096)
  for (const h of new Set(named.filter((d) => d.model).map((d) => d.sha256))) {
    const bytes = await head(h)
    try {
      projects.checkModel(bytes, h)
    } catch {
      throw new Fault('DELIVERY_MISMATCH')
    }
  }
  for (const f of c.thumbs) ensure(sniffThumbnail(await head(f.hash))?.ext === f.name.split('.')[1], 'DELIVERY_MISMATCH')
}

/** By how many characters the project here grows at the least: those that are not on the list, and are not said to stay, may
 *  all have been deleted there. */
export async function grows(s: Store, project: string, all: Travelling[], stay: string[]): Promise<number> {
  const there = (await shelfOf(s, project).ids()) as string[], comes = new Set(all.map((c) => c.id))
  return all.filter((c) => !there.includes(c.id)).length - there.filter((id) => !comes.has(id) && !stay.includes(id)).length
}
/** What stands on the shelf: each character by its name and its print. */
export async function standing(s: Store, t: Tx, project: string): Promise<Map<string, { label: string; print: string }>> {
  const on = shelfOf(s, project), versions = await used(t, project)
  return within(on, t, async () => {
    const out = new Map<string, { label: string; print: string }>()
    for (const id of (await on.ids()) as string[]) {
      const c = on.character(id), state: Buffer | null = await c.state(), custom = await customOf(c), vrm = versions.get(id)?.hash
      // One that cannot be read is like no other, and is there all the same.
      let p: Project | undefined
      try {
        p = projects.parseProject(state)
      } catch {}
      out.set(id, p ? { label: p.name || id, print: printOf(JSON.parse(written(p).toString()), custom, vrm) } : { label: id, print: hash(state ?? '') })
    }
    return out
  })
}
export interface Taken {
  character: Travelling
  /** Its project.json, which readState has read. One at a time: a small one can be large in memory. */
  state(): Promise<Buffer>
  /** Changed on both sides, and the person chose the one that comes: the one that was here stays as a copy, with this day
   *  after its name. */
  copy?: string
}
/** On this computer: the character with this id, filled, and on the shelf as a whole when it is new. */
async function filled(on: any, id: string, fill: (c: any) => Promise<void>) {
  const there = on.character(id)
  if (await there.state()) return there.held(() => fill(there))
  const dir = join(on.dir, '.new-' + randomBytes(4).toString('hex'))
  await mkdir(dir, { recursive: true })
  try {
    await fill(on.character(basename(dir)))
    await rename(dir, there.folder)
  } catch (e) {
    await rm(dir, { recursive: true, force: true }).catch(() => {})
    throw e
  }
}
async function putInFolders(s: Store, t: Tx, project: string, comes: Taken[], goes: string[], copies: Map<string, string>) {
  const on = shelfOf(s, project), at = (h: string) => s.folder(partOf(project, h))!
  for (const { character: it, state, copy } of comes) {
    const json = await state(), had = on.character(it.id)
    if (copy && (await had.state()))
      copies.set(it.id, await on.add(async (c: any) => {
        await cp(had.folder, c.folder, { recursive: true, filter: (from) => !/\.(?:lock|tmp)$/.test(from) })
        await c.keepState(PROJECT_FILE, Buffer.from(copied((await had.state()).toString(), ` (${copy})`)))
      }))
    await filled(on, it.id, async (c) => {
      const was = await c.state()
      for (const [name, h] of [...filesIn(projects.parseProject(json)).map((d) => [d.path, d.sha256]), ...it.thumbs.map((f) => ['thumb/' + f.name, f.hash])]) if ((await c.hashOf(name)) !== h) await c.take(name, at(h))
      for (const f of (await c.list('thumb')) as { name: string }[]) if (!it.thumbs.some((mine) => 'thumb/' + mine.name === f.name)) await c.remove(f.name)
      if (was) await c.keepState(PREVIOUS_FILE, was)
      await c.keepState(PROJECT_FILE, json)
      await projects.sweep(c)
    })
  }
  for (const id of goes) await on.trash(id)
  await syncIndex((write: (t: Tx) => Promise<unknown>) => write(t), project, on)
}
/** In the transaction `t`: `comes` are put on the shelf, `goes` into its bin. Their files are here already. */
export async function put(s: Store, t: Tx, project: string, comes: Taken[], goes: string[]) {
  const on = shelfOf(s, project), versions = await used(t, project), copies = new Map<string, string>()
  if (!(on instanceof RowShelf)) await putInFolders(s, t, project, comes, goes, copies)
  else await on.within(t, async () => {
    for (const { character: it, state, copy } of comes) {
      if (copy) copies.set(it.id, await on.copy(it.id, (json: string) => copied(json, ` (${copy})`)))
      const json = await state(), c = await on.take(it.id), sizes = new Map([...it.files, ...it.thumbs].map((f) => [f.hash, f.bytes])), was = await c.state()
      const file = (name: string, h: string) => ({ name, hash: h, bytes: sizes.get(h)! })
      await c.unpackAll([...filesIn(projects.parseProject(json)).map((d) => file(d.path, d.sha256)), ...it.thumbs.map((f) => file('thumb/' + f.name, f.hash))])
      for (const f of (await c.list('thumb')) as { name: string }[]) if (!it.thumbs.some((mine) => 'thumb/' + mine.name === f.name)) await c.remove(f.name)
      if (was) await c.keepState(PREVIOUS_FILE, was)
      await c.keepState(PROJECT_FILE, json)
      await projects.sweep(c)
    }
    for (const id of goes) await on.trash(id)
    await syncIndex(undefined, project, on)
  })
  // The finished version goes on with the copy. The other one has it no more when it is not finished where it comes from.
  for (const { character: { id, vrm } } of comes) {
    const copy = copies.get(id), had = versions.get(id)
    if (copy && had) await numberAvatarVersion(t, project, copy, had)
    if (copy && had && !vrm) for (const table of ['avatar_current', 'avatar_versions']) await t.run(`delete from ${table} where project=? and avatar=?`, project, id)
    if (vrm) {
      ensure(await t.files.has(objectOf(project, vrm.hash)), 'DELIVERY_FILES')
      await numberAvatarVersion(t, project, id, vrm)
    }
  }
}
/** The project.json of a copy, as the workshop names one. One that cannot be read is kept as it is. */
function copied(json: string, suffix: string): string {
  try {
    const p = projects.parseProject(Buffer.from(json)) as Project
    return text({ ...p, id: randomUUID(), name: p.name.slice(0, NAME_LIMIT - suffix.length) + suffix })
  } catch {
    return json
  }
}
