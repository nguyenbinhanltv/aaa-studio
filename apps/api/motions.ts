// The motions of a project (docs/planning/motion-library.md, "How it is kept").
//
// A motion file: what it may be used for, who made it, and when it was taken out. On a person's computer the records are one
// list beside the files (avatar/store/folders.mjs), on the server they are the rows of the table "motions"
// (avatar/store/rows.mjs).
//
// The part "motion.given" of the document: the motions that each character was given. The store keeps it as every part,
// without a look inside (editor.ts). It is read here where a project goes to somebody who does not get the files: into a link
// (shared.ts), and to another Studio of the same person (packing.ts).
import { z } from 'zod'
import { entriesOf, MAPS, type Part, type Parts } from '../../packages/project-api/join.ts'
import { digest } from './db.ts'
import type { WholeText } from './motion-text.ts'
import { rights, SCOPES, UNSAID, type Rights } from './rights.ts'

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

/** Each on one line, whoever says it: the server's tables keep no zero byte. */
export const oneLine = <Some extends Partial<Rights>>(said: Some): Some =>
  Object.fromEntries(Object.entries(said).map(([k, v]) => [k, v.replace(/[\x00-\x1f\x7f]/g, ' ').trim()])) as Some

/** What is said of a new file, beside what a file of the Studio says of itself (packages/animation/file.ts, `extras.motion`): the
 *  stricter word counts, and the file answers what nobody said. */
export function withOwn(said: Rights, file: { extras?: { motion?: { rights?: unknown } } }): Rights {
  const own = oneLine(rights.partial().catch({}).parse(file.extras?.motion?.rights ?? {})),
    scope = own.scope && SCOPES.indexOf(own.scope) < SCOPES.indexOf(said.scope) ? own.scope : said.scope
  return { scope, author: said.author || own.author || '', source: said.source || own.source || '', licence: said.licence || own.licence || '' }
}

/** The list in its file; undefined when it cannot be read as one, also for a name in another encoding: written again it would
 *  be another name. */
export function motionsIn(file: Uint8Array): MotionFile[] | undefined {
  try {
    return z.array(record).parse(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(file)))
  } catch {
    return undefined
  }
}

// ---- The motions of the characters -----------------------------------------------------------------------------------
export const GIVEN = 'motion.given'
const word = z.string().min(1).max(200)
/** A motion that a character was given, under "<item> <id of the motion>"; its clip on the stage is called as that id. It names
 *  an entry of the library, or a set of moves with all that belongs to it, or holds a text, which only the page reads. This is
 *  what a link says of it. In the project it may name a `file` of the shelf in their place, and `from.seen`, the picture or film
 *  that a text was written after. */
const Given = z.object({
  item: word,
  motion: word.optional(),
  set: word.optional(),
  text: z.record(z.string(), z.unknown()).optional(),
  name: word.optional(),
  from: rights.pick({ author: true, source: true, licence: true }).strip().optional(),
  as: z.enum(['stand', 'walk', 'run', 'jump']).optional(),
  order: z.number(),
})
/** The id of a motion that was written for the project, and of its clip. */
export const OWN_ID = /^own-[0-9a-f]{8}$/
/** The row of such a motion, as an agent's change writes it (giving.ts). The same text has the same id on every item. */
export interface Written {
  item: string
  text: WholeText
  name: string
  /** `author`: the program that wrote it. `seen`: the SHA-256 of the picture it was written after, which no link tells. */
  from: { author: string; source: string; licence: string; seen?: string }
  /** Its place among the motions of the project. */
  order: number
  as?: 'stand' | 'walk' | 'run' | 'jump'
}
/** How far the arms of a character hang from its body, in centimetres, corrected by hand: under the item alone. */
const Fit = z.object({ item: word, arms: z.number() })

/** The parts whose entries lie on an item, and as a rule on a clip of it. */
export const ON_CLIPS = ['vfx.placed', 'sfx.placed', 'motion.meant']
type OnClip = { item?: unknown; clip?: unknown } | null | undefined
// Reserved ids remain private after an edit is removed, and even if its part cannot be parsed.
export const editedClip = (s: unknown) => typeof s === 'string' && /(?:^|[\s"/:?=])edit-[0-9a-f]{8,32}(?![0-9a-f])/i.test(s)
const playsFile = (row: unknown) => (row as { file?: unknown } | null)?.file !== undefined
/** Tells of an effect, a sound, a mark or a view whether it lies on a clip that plays a file of the shelf. Such a clip is called
 *  as the file is, so it is known also after the motion was taken off the character, which leaves the effects where they were. */
export function onFiles(parts: Parts) {
  const files = new Set(Object.entries(entriesOf(parts[GIVEN]) ?? {}).flatMap(([key, row]) => (playsFile(row) ? [key] : [])))
  return (it: OnClip) => typeof it?.clip === 'string' && (editedClip(it.clip) || MOTION_ID.test(it.clip) || files.has(`${it.item} ${it.clip}`))
}
/** Private tools and the team's edits stay in their own project, including when an owner moves a copy. */
export const PROJECT_ONLY_PARTS: ReadonlySet<string> = new Set(['motion.layers', 'motion.team', 'shader.actors'])
/** Entry-by-entry joins in a working document also support motion.team. A delivery cannot contain it. */
export const DELIVERY_MAPS: ReadonlySet<string> = new Set([...MAPS].filter(id => !PROJECT_ONLY_PARTS.has(id)))

/** The parts of a document for a place where the files of the shelf do not come along: without the motions that play one, and
 *  without what lies on their clips. The project itself keeps them. A part that cannot be read stays as it is. */
export function withoutFiles(parts: Parts): Parts {
  const lies = onFiles(parts), out = { ...parts }
  for (const id of PROJECT_ONLY_PARTS) delete out[id]
  for (const id of [GIVEN, ...ON_CLIPS]) {
    const entries = entriesOf(parts[id])
    if (!entries) {
      if (editedClip(parts[id]?.data) || editedClip(JSON.stringify(parts[id]?.data))) delete out[id]
      continue
    }
    const all = Object.entries(entries), kept = all.filter(([key, it]) =>
      !editedClip(key) && !editedClip(JSON.stringify(it)) && !(id === GIVEN ? playsFile(it) : lies(it as OnClip)))
    if (kept.length < all.length) out[id] = asPart(parts[id], kept)
  }
  return out
}
/** The entries of the part, none where it cannot be read. */
export const givenIn = (parts: Parts): Record<string, unknown> => (parts[GIVEN]?.version === 1 && entriesOf(parts[GIVEN])) || {}
/** The part with these entries and no others. */
export const asPart = (part: Part, entries: [string, unknown][]): Part => ({ ...part, data: entries.length ? JSON.stringify(Object.fromEntries(entries)) : '' })
/** The motions of these items for somebody who only looks: what this server knows of a row and nothing else. */
export function givenOn(part: Part, items: ReadonlySet<string>): Part {
  const all = (part.version === 1 && entriesOf(part)) || {}
  return asPart(part, Object.entries(all).flatMap(([key, row]) => {
    const [item, motion] = key.split(/ (.*)/s), known = (motion === undefined ? Fit : Given).safeParse(row).data
    return known?.item === item && items.has(item) && !playsFile(row) ? [[key, known]] : []
  }))
}
