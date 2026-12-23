// The library's pictures (docs/planning/model-library.md, M1): one small picture of a model, named by the SHA-256 of the
// model's file, so a file used twice has one and a replaced file asks for its own. The Studio draws them
// (apps/studio/project/portrait.ts). They are derived: no version, no blob and no part of a backup; a lost one is drawn
// again.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync } from 'node:fs'
import { dirname } from 'node:path'
import { z } from 'zod'
import { Store, atomic, digest, ensure } from './db.ts'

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

export function pictures(s: Store, p: string, cmd: z.infer<typeof pictureCommand>) {
  if (cmd.action === 'pictures') {
    const found: Record<string, string> = {}
    for (const hash of cmd.hashes) {
      const file = s.file(p, 'pictures', hash)
      if (!existsSync(file)) continue
      const data = readFileSync(file)
      const type = kind(data)
      if (type) found[hash] = `data:image/${type};base64,${data.toString('base64')}`
    }
    return { pictures: found }
  }
  const data = Buffer.from(cmd.base64, 'base64')
  ensure(data.length <= LIMIT, 'BODY_LIMIT', 413)
  ensure(kind(data), 'BAD_PICTURE', 422)
  const file = s.file(p, 'pictures', cmd.hash)
  const dir = dirname(file)
  mkdirSync(dir, { recursive: true })
  const others = readdirSync(dir).filter((name) => digest.safeParse(name).success && name !== cmd.hash)
  if (others.length >= KEEP)
    others
      .map((name) => ({ file: s.file(p, 'pictures', name), at: statSync(s.file(p, 'pictures', name)).mtimeMs }))
      .sort((a, b) => a.at - b.at)
      .slice(0, others.length - KEEP + 1)
      .forEach((old) => unlinkSync(old.file))
  atomic(file, data)
  return { saved: cmd.hash }
}
