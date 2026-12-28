// The videos and pictures kept with the clips of a project (docs/planning/studio-next.md): what a move or a pose is compared
// with, and somebody else's work as often as not. They stay on this computer: nothing that goes to an account names them
// (packing.ts), and a hosted Studio has no route to them. A backup holds them (backup.ts).
//   projects/<id>/references/<sha256>.<kind>   a file, once, however many clips have it (reference-kinds.ts)
//   projects/<id>/references/<sha256>.json     what a clip has, under the SHA-256 of the item and the clip
import { z } from 'zod'
import { digest, ensure, Fault, fingerprint, nameOf, type Files } from './db.ts'
import type { KeptFile } from './home.ts'
import { idOf, isPicture, KEPT, KINDS, PICTURE_LIMIT, VIDEO_LIMIT, type Kind } from './reference-kinds.ts'
import { takeFile } from './uploads.ts'

/** The kind and the sides of a picture, read off its head; it throws for a broken one and for a side over 8192. */
const { imageInfo } = (await import(new URL('../../packages/avatar/image-info.mjs', import.meta.url).href)) as { imageInfo(bytes: Buffer): { mime: string } }
/** The most clips of a project with a video or a picture. */
const MOST = 500
const DAY = 24 * 3600 * 1000
const name = z.string().trim().min(1).max(200)
const place = { item: name, clip: name }
const kind = z.enum(Object.keys(KINDS) as Kind[])
const reference = z
  .object({
    ...place,
    hash: digest,
    type: kind,
    /** The file's own name. */
    name,
    /** Where the clip's first frame falls in the video, in seconds; 0 for a picture. */
    offset: z.number().min(-3600).max(36000),
    fps: z.number().min(1).max(240),
    /** The character's height in the file's own pixels, when it was measured. */
    tall: z.number().positive().max(20000).optional(),
    /** It lies over the figure and does not fill the stage: where the character stands, in the file's own pixels, and how
     *  tall the figure of the stage is, in metres (HU16). */
    laid: z.object({ x: z.number().min(0).max(20000), y: z.number().min(0).max(20000), m: z.number().positive().max(1000) }).strict().optional(),
  })
  .strict()
/** `agents`: an agent may be shown it. Only the command of that name says so, never one that keeps or matches a file: a
 *  window that was open before the user took it back would else give it again. */
const kept = reference.extend({ agents: z.boolean(), removed: z.number().optional() })
export type Reference = Omit<z.infer<typeof kept>, 'removed'>
export const referenceCommand = z.discriminatedUnion('action', [
  z.object({ action: z.literal('keep'), reference }).strict(),
  // `hash`: the file the user said yes to, which may not be the clip's any more.
  z.object({ action: z.literal('agents'), ...place, hash: digest, agents: z.boolean() }).strict(),
  z.object({ action: z.literal('remove'), ...place }).strict(),
])
const folder = (project: string) => nameOf(project, 'references')
const entryOf = (project: string, { item, clip }: { item: string; clip: string }) => nameOf(project, 'references', fingerprint([item, clip]) + '.json')
const fileOf = (project: string, hash: string, type: string) => nameOf(project, 'references', digest.parse(hash) + '.' + kind.parse(type))
const isFile = new RegExp(`/${KEPT}$`)

const read = async (files: Files, file: string) => kept.parse(JSON.parse((await files.get(file)).toString()))
/** What the clips of the project have. One that was taken away can come back for a day (Undo); then its file goes too. */
export async function references(files: Files, project: string, now = Date.now()): Promise<Reference[]> {
  const all = await files.list(folder(project)), named = new Set<string>(), out: Reference[] = []
  for (const { name: file } of all.filter((f) => f.name.endsWith('.json'))) {
    const { removed, ...it } = await read(files, file)
    if (removed !== undefined && removed < now - DAY) {
      await files.remove(file)
      continue
    }
    named.add(fileOf(project, it.hash, it.type))
    if (removed === undefined) out.push(it)
  }
  for (const f of all) if (isFile.test(f.name) && !named.has(f.name) && f.at < now - DAY) await files.remove(f.name)
  return out.sort((a, b) => (a.item + '\n' + a.clip < b.item + '\n' + b.clip ? -1 : 1))
}
export async function changeReference(files: Files, project: string, input: unknown) {
  const cmd = referenceCommand.parse(input), file = entryOf(project, cmd.action === 'keep' ? cmd.reference : cmd)
  const was = (await files.has(file)) ? await read(files, file) : undefined
  const put = async (now: z.infer<typeof kept>) => {
    await files.put(file, JSON.stringify(now))
    return now
  }
  if (cmd.action === 'remove') {
    if (was) await put({ ...was, agents: false, removed: Date.now() })
    return { removed: true }
  }
  if (cmd.action === 'agents') {
    if (cmd.agents) ensure(was && was.removed === undefined && was.hash === cmd.hash, 'NOT_FOUND')
    return was ? put({ ...was, agents: cmd.agents }) : { removed: true }
  }
  const { reference: it } = cmd
  ensure(await files.has(fileOf(project, it.hash, it.type)), 'NOT_FOUND')
  ensure(was || (await files.list(folder(project))).filter((f) => f.name.endsWith('.json')).length < MOST, 'REFERENCES_FULL')
  return put({ ...it, agents: !!was && was.removed === undefined && was.hash === it.hash && was.agents })
}
/** The picture an agent names by its id: one that the user keeps with a clip, whichever, and lets agents see. */
export async function pictureNamed(files: Files, project: string, id: string): Promise<Pick<Reference, 'hash' | 'type' | 'name'>> {
  const it = (await references(files, project)).find((r) => r.agents && isPicture(r) && idOf(r) === id)
  ensure(it, 'UNKNOWN_PICTURE')
  return { hash: it.hash, type: it.type, name: it.name }
}
/** The picture of this content, on whichever clip it lies: a motion that is given on takes it along. Nobody is shown it by that. */
export async function pictureOf(files: Files, project: string, hash: string): Promise<Pick<Reference, 'hash' | 'type' | 'name'> | undefined> {
  const it = (await references(files, project)).find((r) => isPicture(r) && r.hash === hash)
  return it && { hash: it.hash, type: it.type, name: it.name }
}
/** A motion was written after this picture, which stands beside its clip from now on, shut to agents there. What the user put
 *  beside that clip stays, unless another clip has it too, and so does what they took away. The motion is saved by then, so a
 *  project that has no room for one more is no failure. */
export async function standsBeside(files: Files, project: string, { item, clip }: { item: string; clip: string }, { hash, type, name }: Pick<Reference, 'hash' | 'type' | 'name'>) {
  const file = entryOf(project, { item, clip }), was = (await files.has(file)) ? await read(files, file) : undefined
  if (was?.hash === hash) return
  if (was && was.removed === undefined && (await references(files, project)).filter((r) => r.hash === was.hash).length < 2) return
  await changeReference(files, project, { action: 'keep', reference: { item, clip, hash, type, name, offset: 0, fps: 30 } }).catch((e) => {
    if (!(e instanceof Fault)) throw e
  })
}
/** What the first bytes of a file say it is. */
function kindOf(head: Buffer): Kind | undefined {
  const text = head.toString('latin1'), hex = head.toString('hex')
  if (text.slice(4, 8) === 'ftyp') return 'mp4'
  if (hex.startsWith('1a45dfa3')) return 'webm'
  if (hex.startsWith('89504e470d0a1a0a')) return 'png'
  if (hex.startsWith('ffd8ff')) return 'jpeg'
  return text.startsWith('RIFF') && text.slice(8, 12) === 'WEBP' ? 'webp' : undefined
}
/** One that is whole as far as its head says, and that a browser can draw. */
function isSound(bytes: Buffer, type: Kind) {
  try {
    return imageInfo(bytes).mime === KINDS[type]
  } catch {
    return false
  }
}
/** A video or a picture on its way in, as the file it is. The command that follows names it. */
export async function takeReference(files: Files, project: string, body: AsyncIterable<Buffer>, length?: string) {
  let type: Kind | undefined
  const { hash, bytes } = await takeFile(files, body, {
    most: VIDEO_LIMIT,
    length,
    async check(size, part) {
      type = kindOf(await part(0, Math.min(size, 12)))
      ensure(type, 'BAD_VIDEO')
      if (!isPicture({ type })) return
      ensure(size <= PICTURE_LIMIT, 'BODY_LIMIT')
      ensure(isSound(await part(0, size), type), 'BAD_VIDEO')
    },
    to: (hash) => fileOf(project, hash, type!),
  })
  return { hash, type: type!, bytes }
}
export async function referenceFile(files: Files, project: string, file: string): Promise<KeptFile> {
  const [hash, type] = file.split('.'), name = fileOf(project, hash, type)
  const it = (await files.list(folder(project))).find((f) => f.name === name)
  ensure(it, 'NOT_FOUND')
  return { files, name, hash, bytes: it.bytes }
}
