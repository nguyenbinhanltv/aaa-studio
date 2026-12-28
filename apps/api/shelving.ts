// What the change "given" (giving.ts) needs before the project's document is opened (editor.ts): the picture it names, and the
// motion file. A file of the inbox goes on the project's shelf, where those the user opened stand (avatar/store), and is only
// for here as they are. The same bytes are one file there: a try, the call after it and a second character name the same one.
import { rateOf } from '../../packages/core/clip-rate.ts'
import type { Change } from './changes.ts'
import { ensure, Fault, hash, nameOf, type Store } from './db.ts'
import { VRMA, type Found } from './giving.ts'
import { MOTION_ID, type MotionFile } from './motions.ts'
import { pictureNamed } from './references.ts'
import type { Rights } from './rights.ts'

/** The largest motion file, as the workshop takes them (avatar/server-late.mjs). */
export const MOTION_LIMIT = 64 * 1024 ** 2

interface Shelf {
  motions(): Promise<(MotionFile & { sha256: string })[]>
  motion(id: string): Promise<Buffer | null>
}
interface Late {
  checkVRMA(bytes: Buffer): Gltf
  motionName(name: string, id: string): string
  addMotion(shelf: Shelf, file: Buffer, name: string, rights: Rights, id: string): Promise<MotionFile>
}
// The workshop is JavaScript, so loaded by URL; and only when a motion file is asked for.
const load = (file: string) => import(new URL(`./avatar/${file}`, import.meta.url).href)
const late = () => load('server-late.mjs') as Promise<Late>
async function shelfOf(s: Store, p: string): Promise<Shelf> {
  const dir = s.folder(nameOf(p, 'avatars'))
  if (dir !== undefined) return (await load('store/folders.mjs')).shelfOf(dir)
  return new (await load('store/rows.mjs')).RowShelf(s, p)
}
/** A list that cannot be read is damaged, and nothing is written over it. */
const motionsOn = (shelf: Shelf) =>
  shelf.motions().catch((e) => {
    throw e.code === 'broken_motions' ? new Fault('CHECKSUM_FAILED') : e
  })

/** Where nobody knows, the file may say it itself (motions.ts, withOwn). */
const said = (word: string) => (/^not stated\.?$/i.test(word) ? '' : word)
export interface Brought extends Found {
  picture?: Awaited<ReturnType<typeof pictureNamed>>
  /** Not on the shelf yet. */
  fresh?: { bytes: Buffer; rights: Rights }
}
/** For each of the changes what it names; nothing is written. `files`: those of the inbox, by the names they were asked by. */
export async function bring(s: Store, p: string, changes: Change[], files: Map<string, Buffer>): Promise<(Brought | undefined)[]> {
  let there: Promise<Awaited<ReturnType<Shelf['motions']>>> | undefined
  const onShelf = () => (there ??= shelfOf(s, p).then(motionsOn)), fresh = new Map<string, Brought>()
  async function file({ motion = '', name, rights }: Extract<Change, { change: 'given' }>): Promise<Brought> {
    if (MOTION_ID.test(motion)) {
      const held = (await onShelf()).find((m) => m.id === motion && !m.takenOut)
      ensure(held, 'UNKNOWN_MOTION')
      return { file: { id: held.id, name: held.name } }
    }
    if (!VRMA.test(motion)) return {}
    const bytes = files.get(motion)!, sha = hash(bytes), all = await onShelf(), held = all.find((m) => m.sha256 === sha && !m.takenOut)
    if (held) return { file: { id: held.id, name: held.name } }
    const { checkVRMA, motionName } = await late()
    try {
      checkVRMA(bytes)
    } catch {
      throw new Fault('NOT_A_MOTION')
    }
    if (!fresh.has(sha)) {
      // One that was taken out may have the id.
      let id = '', n = 0
      do id = 'm_' + (n ? hash(sha + n) : sha).slice(0, 10)
      while (n++, all.some((m) => m.id === id))
      fresh.set(sha, { file: { id, name: motionName(name ?? motion, id) }, fresh: { bytes, rights: { scope: 'private', author: said(rights!.author), source: said(rights!.source), licence: said(rights!.licence) } } })
    }
    return fresh.get(sha)!
  }
  const out: (Brought | undefined)[] = []
  for (const c of changes) {
    if (c.change !== 'given' || c.remove) {
      out.push(undefined)
      continue
    }
    const picture = c.reference === undefined ? undefined : await pictureNamed(s.files, p, c.reference)
    out.push({ ...(await file(c)), ...(picture && { picture, seen: picture.hash }) })
  }
  return out
}
/** Puts the files on the shelf that are not there. */
export async function shelve(s: Store, p: string, all: (Brought | undefined)[]) {
  const shelf = await shelfOf(s, p), { addMotion } = await late()
  for (const { file, fresh } of new Map(all.flatMap((b) => (b?.fresh ? [[b.file!.id, b]] : []))).values()) await addMotion(shelf, fresh!.bytes, file!.name, fresh!.rights, file!.id)
}

// ---- How long a file is ----------------------------------------------------------------------------------------------
interface Gltf {
  animations?: { samplers?: { input?: number }[]; channels?: { sampler?: number }[] }[]
  accessors?: { bufferView?: number; byteOffset?: number; componentType?: number; count?: number }[]
  bufferViews?: { byteOffset?: number }[]
}
export interface Long {
  fps: number
  seconds: number
}
/** Read off its keys, as the page does. None for a file that does not hold what it says. */
export function longOf(bytes: Buffer, { animations: [clip] = [], accessors = [], bufferViews = [] }: Gltf): Long | undefined {
  const from = 28 + bytes.readUInt32LE(12)
  try {
    const tracks = clip.channels!.map(({ sampler }) => {
      const { bufferView, byteOffset = 0, componentType, count = 0 } = accessors[clip.samplers![sampler!].input!], at = from + (bufferViews[bufferView!].byteOffset ?? 0) + byteOffset
      if (componentType !== 5126 || !(count <= 1e6)) throw Error('no times')
      return Float32Array.from({ length: count }, (_, i) => bytes.readFloatLE(at + i * 4))
    })
    const seconds = tracks.reduce((most, times) => Math.max(most, times.at(-1) ?? 0), 0)
    return Number.isFinite(seconds) && seconds > 0 ? { fps: rateOf(tracks), seconds } : undefined
  } catch {
    return undefined
  }
}
/** By the bytes, which never change. */
const known = new Map<string, Long | undefined>()
/** Of the files with these ids; one that is not there, or cannot be read, has no length. */
export async function lengthsOf(s: Store, p: string, ids: string[]): Promise<Map<string, Long>> {
  const out = new Map<string, Long>()
  if (!ids.length) return out
  const shelf = await shelfOf(s, p)
  for (const { id, sha256, takenOut } of await shelf.motions().catch(() => [])) {
    if (takenOut || !ids.includes(id)) continue
    if (!known.has(sha256)) {
      const bytes = await shelf.motion(id), { checkVRMA } = await late()
      try {
        known.set(sha256, bytes ? longOf(bytes, checkVRMA(bytes)) : undefined)
      } catch {
        known.set(sha256, undefined)
      }
    }
    const long = known.get(sha256)
    if (long) out.set(id, long)
  }
  return out
}
