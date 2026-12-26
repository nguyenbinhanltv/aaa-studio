// The videos kept with the clips of a project (docs/planning/studio-next.md): what a move is compared with, and somebody
// else's work as often as not. They stay on this computer: nothing that goes to an account names them (packing.ts), and a
// hosted Studio has no route to them. A backup holds them (backup.ts).
//   projects/<id>/references/<sha256>.mp4 | .webm   a video, once, however many clips have it
//   projects/<id>/references/<sha256>.json          what a clip has, under the SHA-256 of the item and the clip
import { z } from 'zod'
import { digest, ensure, fingerprint, nameOf, type Files } from './db.ts'
import type { KeptFile } from './home.ts'
import { takeFile } from './uploads.ts'

/** The largest video. A model's limit is what an account's server takes; a video never goes there. */
export const VIDEO_LIMIT = 500e6
/** The most clips of a project with a video. */
const MOST = 500
const DAY = 24 * 3600 * 1000
const name = z.string().trim().min(1).max(200)
const place = { item: name, clip: name }
const kind = z.enum(['mp4', 'webm'])
const reference = z
  .object({
    ...place,
    hash: digest,
    type: kind,
    /** The file's own name. */
    name,
    /** Where the clip's first frame falls in the video, in seconds. */
    offset: z.number().min(-3600).max(36000),
    fps: z.number().min(1).max(240),
    /** The character's height in the video's own pixels, when it was measured. */
    tall: z.number().positive().max(20000).optional(),
    /** It lies over the figure and does not fill the stage: where the character stands, in the video's own pixels, and how
     *  tall the figure of the stage is, in metres (HU16). */
    laid: z.object({ x: z.number().min(0).max(20000), y: z.number().min(0).max(20000), m: z.number().positive().max(1000) }).strict().optional(),
  })
  .strict()
/** `agents`: an agent may be shown its pictures. Only the command of that name says so, never one that keeps or matches a
 *  video: a window that was open before the user took it back would else give it again. */
const kept = reference.extend({ agents: z.boolean(), removed: z.number().optional() })
export type Reference = Omit<z.infer<typeof kept>, 'removed'>
export const referenceCommand = z.discriminatedUnion('action', [
  z.object({ action: z.literal('keep'), reference }).strict(),
  // `hash`: the video the user said yes to, which may not be the clip's any more.
  z.object({ action: z.literal('agents'), ...place, hash: digest, agents: z.boolean() }).strict(),
  z.object({ action: z.literal('remove'), ...place }).strict(),
])
const folder = (project: string) => nameOf(project, 'references')
const entryOf = (project: string, { item, clip }: { item: string; clip: string }) => nameOf(project, 'references', fingerprint([item, clip]) + '.json')
const videoOf = (project: string, hash: string, type: string) => nameOf(project, 'references', digest.parse(hash) + '.' + kind.parse(type))

const read = async (files: Files, file: string) => kept.parse(JSON.parse((await files.get(file)).toString()))
/** The videos that clips of the project have. One that was taken away can come back for a day (Undo); then its file goes too. */
export async function references(files: Files, project: string, now = Date.now()): Promise<Reference[]> {
  const all = await files.list(folder(project)), named = new Set<string>(), out: Reference[] = []
  for (const { name: file } of all.filter((f) => f.name.endsWith('.json'))) {
    const { removed, ...it } = await read(files, file)
    if (removed !== undefined && removed < now - DAY) {
      await files.remove(file)
      continue
    }
    named.add(videoOf(project, it.hash, it.type))
    if (removed === undefined) out.push(it)
  }
  for (const f of all) if (/\.(?:mp4|webm)$/.test(f.name) && !named.has(f.name) && f.at < now - DAY) await files.remove(f.name)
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
  ensure(await files.has(videoOf(project, it.hash, it.type)), 'NOT_FOUND')
  ensure(was || (await files.list(folder(project))).filter((f) => f.name.endsWith('.json')).length < MOST, 'REFERENCES_FULL')
  return put({ ...it, agents: !!was && was.removed === undefined && was.hash === it.hash && was.agents })
}
/** A video on its way in, as the file it is. The command that follows names it. */
export async function takeVideo(files: Files, project: string, body: AsyncIterable<Buffer>, length?: string) {
  let type: z.infer<typeof kind> | undefined
  const { hash, bytes } = await takeFile(files, body, {
    most: VIDEO_LIMIT,
    length,
    async check(size, part) {
      const head = await part(0, Math.min(size, 12))
      type = head.toString('latin1', 4, 8) === 'ftyp' ? 'mp4' : head.toString('hex', 0, 4) === '1a45dfa3' ? 'webm' : undefined
      ensure(type, 'BAD_VIDEO')
    },
    to: (hash) => videoOf(project, hash, type!),
  })
  return { hash, type: type!, bytes }
}
export async function videoFile(files: Files, project: string, file: string): Promise<KeptFile> {
  const [hash, type] = file.split('.'), name = videoOf(project, hash, type)
  const it = (await files.list(folder(project))).find((f) => f.name === name)
  ensure(it, 'NOT_FOUND')
  return { files, name, hash, bytes: it.bytes }
}
