// A motion file of a project (docs/planning/motion-library.md, "How it is kept"): what it may be used for, who made it, and
// when it was taken out. On a person's computer the records are one list beside the files (avatar/store/folders.mjs), on the
// server they are the rows of the table "motions" (avatar/store/rows.mjs).
import { z } from 'zod'
import { digest } from './db.ts'
import { rights, UNSAID } from './rights.ts'

export const MOTION_ID = /^m_[0-9a-f]{10}$/
/** One record. A list written before there were rights says only the first three: such a file is only for here, and its
 *  SHA-256 is worked out from it. A field that a later Studio adds stays where it is. */
const record = z.looseObject({
  id: z.string().regex(MOTION_ID),
  name: z.string(),
  createdAt: z.string(),
  sha256: digest.optional(),
  rights: rights.default(UNSAID),
  takenOut: z.iso.datetime().optional(),
})
export type MotionFile = z.infer<typeof record>

// What the calls take (routes/workshop.ts). What is not said of a new file is written down as not said.
export const NewMotion = z.strictObject({
  name: z.string().optional().describe('Its name, cut at 80 characters; its id when left out.'),
  scope: rights.shape.scope.optional().describe('What the file may be used for; private when left out.'),
  author: rights.shape.author.optional().describe('Who made it.'),
  source: rights.shape.source.optional().describe('Where it is from, for example the address of a page.'),
  licence: rights.shape.licence.optional().describe('What its maker allows.'),
})
export const MotionChange = z.strictObject({ name: z.string().optional().describe('1 to 200 characters.'), rights: rights.optional() })
export const WhichMotions = z.strictObject({ takenOut: z.literal('1').optional().describe('Those that were taken out, in place of the others.') })

/** The list in its file; undefined when it cannot be read as one, also for a name in another encoding: written again it would
 *  be another name. */
export function motionsIn(file: Uint8Array): MotionFile[] | undefined {
  try {
    return z.array(record).parse(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(file)))
  } catch {
    return undefined
  }
}
