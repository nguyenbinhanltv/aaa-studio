// The library's pictures (docs/planning/model-library.md, M1): one small picture of a model, named by the SHA-256 of the
// model's file, so a file used twice has one and a replaced file asks for its own. The Studio draws them
// (apps/studio/project/portrait.ts). They are derived: no version, no blob and no part of a backup; a lost one is drawn
// again.
import { z } from 'zod'
import { digest, ensure, nameOf, type Store } from './db.ts'

const LIMIT = 128 * 1024
/** At most this many a project; the oldest goes first. A project holds 100 models at most, each with its versions. */
const KEEP = 1000
export const pictureCommand = z.discriminatedUnion('action', [
  z.object({ action: z.literal('pictures'), hashes: z.array(digest).max(200) }).strict(),
  z.object({ action: z.literal('picture'), hash: digest, base64: z.string().base64() }).strict(),
])

const starts = (b: Buffer, hex: string, at = 0) => b.subarray(at, at + hex.length / 2).toString('hex') === hex
const kind = (b: Buffer) =>
  starts(b, '89504e470d0a1a0a') ? 'png' : starts(b, 'ffd8ff') ? 'jpeg' : starts(b, '52494646') && starts(b, '57454250', 8) ? 'webp' : undefined

export async function pictures(s: Store, p: string, cmd: z.infer<typeof pictureCommand>) {
  if (cmd.action === 'pictures') {
    const found: Record<string, string> = {}
    for (const hash of cmd.hashes) {
      const file = nameOf(p, 'pictures', hash)
      if (!(await s.files.has(file))) continue
      const data = await s.files.get(file)
      const type = kind(data)
      if (type) found[hash] = `data:image/${type};base64,${data.toString('base64')}`
    }
    return { pictures: found }
  }
  const data = Buffer.from(cmd.base64, 'base64')
  ensure(data.length <= LIMIT, 'BODY_LIMIT')
  ensure(kind(data), 'BAD_PICTURE')
  const file = nameOf(p, 'pictures', cmd.hash)
  const others = (await s.files.list(nameOf(p, 'pictures'))).filter((f) => f.name !== file && digest.safeParse(f.name.split('/').at(-1)).success)
  for (const old of others.sort((a, b) => a.at - b.at).slice(0, Math.max(0, others.length - KEEP + 1))) await s.files.remove(old.name)
  await s.files.put(file, data)
  return { saved: cmd.hash }
}
