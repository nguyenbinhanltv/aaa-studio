// A motion that an agent gives to a character or to the grey figure, or takes off (docs/studio/agents/poses.md): the change
// "given", and what it makes of the part "motion.given". These are the rules alone. What the store has to be asked for, the
// picture and the file that a change names, was looked up before (shelving.ts), and who can take a motion changes.ts asks.
import { z } from 'zod'
import { canonical, same } from '../../packages/project-api/join.ts'
import { ensure, hash } from './db.ts'
import { OWN_ID, type Written } from './motions.ts'
import { brief, framesOf, FPS, hitsOf, libraryMotions, librarySets, MotionText, whole, type WholeText } from './motion-text.ts'
import { rights } from './rights.ts'

/** The grey figure, an item of every project (apps/studio/workspaces.ts FIGURE_ITEM). */
export const FIGURE = 'figure'
/** Between two rows that were put one after the other, as the page has it (apps/studio/motions/given.ts). */
const STEP = 1000

// ---- The form of the change ------------------------------------------------------------------------------------------
const word = z.string().trim().min(1).max(200)
const { author, source, licence } = rights.shape
/** A name in the inbox, without a folder. */
export const inInbox = (kinds: string) => new RegExp(`^[^\\\\/:*?"<>|\\p{Cc}.][^\\\\/:*?"<>|\\p{Cc}]*\\.(${kinds})$`, 'iu')
/** A motion file as this server takes it. The other kinds are made into one by the agents' tools (tools/motion/vrma.mjs). */
export const VRMA = inInbox('vrma')
const FOREIGN = /\.(fbx|glb|gltf)(:.*)?$/i

export const GIVING = {
  item: z.string().min(1).max(200).describe('"figure", or the id of a character.'),
  motion: z
    .string()
    .min(1)
    .max(200)
    .optional()
    .describe('The id of a motion: of the library ("motions" of the contents), of a text ("own-…"; without "text" it is copied from the grey figure, or from whoever has it), or of the project\'s shelf ("m_…"); or a .vrma file in the inbox. With "text": the own one it corrects.'),
  set: z.string().min(1).max(200).optional().describe('In place of "motion": the id of a set of moves of the library, one with "moves" in the list "motions" of the contents. All of them come with it.'),
  text: MotionText.optional().describe('One pose or key poses. docs/studio/agents/poses.md says how a text is written.'),
  name: word.optional().describe('What the user calls it. A new text needs one; a file is called as it is when this is left out.'),
  reference: z.string().max(20).optional().describe('The id of the reference picture the text was written after, "ref-…". It stands beside the clip from then on.'),
  rights: z
    .strictObject({ author: author.min(1), source: source.min(1), licence: licence.min(1) })
    .optional()
    .describe('Of a file: who made it, where it is from, and its licence, as you were told or the file says; "not stated" when you do not know.'),
  remove: z.literal(true).optional().describe('Takes "motion", or "set" with all its moves, off "item".'),
}
export type Giving = z.output<z.ZodObject<typeof GIVING>>
/** What of these goes together. `file`: which names are files, for whoever takes more kinds of them. */
export const goesTogether =
  (isFile: (motion: string) => boolean) =>
  ({ motion, set, text, name, reference, rights, remove }: Omit<Giving, 'item'>, c: z.RefinementCtx) => {
    const no = (message: string, ...path: string[]) => void c.addIssue({ code: 'custom', path, message }),
      own = !!motion && OWN_ID.test(motion),
      file = !!motion && isFile(motion)
    if (motion && fromSets(motion)) return no('This is a set of moves: give it as "set"', 'motion')
    if (remove) return !motion === !set || text || name !== undefined || reference !== undefined || rights ? no('"remove" goes with "motion" or "set" alone') : undefined
    if (set) return motion || text || name !== undefined || reference !== undefined || rights ? no('"set" goes with "item" alone: its moves and its name come with it') : undefined
    if (!motion && !text) return no('Give a "motion", a "set", a "text", or a "motion" with a "text" to correct it')
    if (text && motion && !own) return no('With "text" this is the own motion that it corrects, "own-…"', 'motion')
    if (text && !motion && name === undefined) return no('A new text needs a "name"')
    if (reference !== undefined && !text) no('A picture goes with the "text" that was written after it', 'reference')
    if (rights && !file) no('They are of a file in the inbox', 'rights')
    if (file && !rights) no('A file needs its "rights": author, source and licence, "not stated" where nobody says')
    if (name !== undefined && motion && !own && !file) no('A motion that is there already has its name', 'name')
  }
export const Given = z
  .strictObject({ change: z.literal('given'), ...GIVING })
  .superRefine((c, issues) => (c.motion && FOREIGN.test(c.motion) ? issues.addIssue({ code: 'custom', path: ['motion'], message: 'Only a .vrma comes this way; give_motion of the agents\' tools reads .fbx, .glb and .gltf' }) : goesTogether((m) => VRMA.test(m))(c, issues)))

// ---- The rows of the part --------------------------------------------------------------------------------------------
/** A row as somebody saved it: the page may have written more, and nothing in it was looked at. */
export type Rows = Record<string, unknown>
interface Row extends Record<string, unknown> {
  item?: unknown
  motion?: unknown
  file?: unknown
  set?: unknown
  text?: unknown
  name?: unknown
}
/** The motions given to the items, by who has them and their ids. How far the arms of an item hang is none, and a row that names two
 *  things is none on the page either (apps/studio/motions/given.ts). One without a number for its place is in no list there: it has no
 *  `order` here, and can be read, taken off or given anew. */
export function given(rows: Rows) {
  return Object.entries(rows).flatMap(([key, value]) => {
    const [item, id] = key.split(/ (.*)/s), row = (value && typeof value === 'object' ? value : {}) as Row
    if (!id || row.item !== item || [row.motion, row.file, row.set, row.text].filter(Boolean).length !== 1) return []
    const kind = row.text && typeof row.text === 'object' && OWN_ID.test(id) ? ('text' as const) : row.file === id ? ('file' as const) : row.motion === id ? ('library' as const) : row.set === id ? ('set' as const) : undefined
    const order = typeof row.order === 'number' && Math.abs(row.order) <= 1e9 ? row.order : undefined
    return kind ? [{ item, id, kind, order, row }] : []
  })
}
type Has = ReturnType<typeof given>[number]
const named = (v: unknown) => (typeof v === 'string' && v ? v : undefined)
export const fromLibrary = (id: string) => libraryMotions().find((m) => m.id === id)
const fromSets = (id: string) => librarySets().find((s) => s.id === id)
/** What a motion is called. */
export const titleOf = ({ id, row }: Pick<Has, 'id' | 'row'>) => (fromLibrary(id) ?? fromSets(id))?.name ?? named(row.name) ?? id
/** Of all that have it the one whose text is meant: the item itself for a text of its own, else the grey figure, where agents write. */
const having = (all: Has[], id: string) => all.find((x) => x.id === id && x.item === FIGURE) ?? all.find((x) => x.id === id)

/** The id of a text: that of the same text where somebody has it, else made of the text, so that a try and the call itself say
 *  the same one. */
function idOf(rows: Rows, item: string, text: WholeText) {
  const alike = given(rows).filter((x) => x.kind === 'text' && same(x.row.text, text))
  if (alike.length) return (alike.find((x) => x.item === item) ?? alike.find((x) => x.item === FIGURE) ?? alike[0]).id
  for (let n = 0; ; n++) {
    const id = 'own-' + hash(canonical(n ? [text, n] : text)).slice(0, 8)
    if (!Object.keys(rows).some((key) => key.endsWith(' ' + id))) return id
  }
}
/** What was looked up for one of these changes before the document was opened (shelving.ts). */
export interface Found {
  /** The SHA-256 of the picture that "reference" names. */
  seen?: string
  /** The motion file: its id on the project's shelf, and its name there. */
  file?: { id: string; name: string }
}
/** One change, put on the rows: the id of the motion and its row on the item, none when it is taken off. `by`: the program. */
export function giving(rows: Rows, c: Giving, { seen, file }: Found, by: string): { id: string; row?: Row } {
  const all = given(rows), mine = all.filter((x) => x.item === c.item)
  /** The row it has under this id. Somebody else's project may hold another thing under it, which the page does not list. */
  const at = (id: string, kind: Has['kind']) => mine.find((x) => x.id === id && x.kind === kind && x.order !== undefined)
  /** A move that came with a set, written down only for what it is used as (apps/studio/motions/given.ts): it was not given by itself. */
  const came = (id: string) => at(id, 'library')?.row.used === true && setsOn(mine).some((s) => s.moves.includes(id))
  if (c.remove) {
    const id = c.motion ?? c.set!
    ensure(!fromLibrary(id)?.base, 'HAS_BY_ITSELF')
    ensure(mine.some((x) => x.id === id && (x.kind === 'set') === !!c.set) && !came(id), 'NOT_GIVEN')
    return { id }
  }
  const last = (library: boolean) => Math.max(0, ...mine.flatMap(({ id, kind, order }) => ((kind === 'library' || kind === 'set') === library && !fromLibrary(id)?.base && order !== undefined ? [order] : []))) + STEP
  /** What the item keeps of one that another text takes the place of: its place in the list, what it is used for. */
  const kept = (id: string) => ({ ...at(id, 'text')?.row, item: c.item, order: at(id, 'text')?.order ?? last(false) })
  if (file) return { id: file.id, row: at(file.id, 'file')?.row ?? { item: c.item, file: file.id, name: file.name, order: last(false) } }
  if (c.set) {
    const set = fromSets(c.set)
    ensure(set, 'UNKNOWN_SET')
    return { id: set.id, row: at(set.id, 'set')?.row ?? { item: c.item, set: set.id, order: last(true) } }
  }
  if (c.motion && !OWN_ID.test(c.motion)) {
    const motion = fromLibrary(c.motion)
    ensure(motion, 'UNKNOWN_MOTION')
    ensure(!motion.base, 'HAS_BY_ITSELF')
    const { used, ...had } = at(motion.id, 'library')?.row ?? { item: c.item, motion: motion.id, order: last(true) }
    return { id: motion.id, row: had }
  }
  const text = c.text && (JSON.parse(canonical(whole(c.text))) as WholeText), id = c.motion ?? idOf(rows, c.item, text!), texts = all.filter((x) => x.kind === 'text'), of = c.text ? (at(id, 'text') ?? having(texts, id)) : having(texts, id)
  ensure(!c.motion || of, 'UNKNOWN_MOTION')
  // The same text again was written by whoever wrote it first; one that is corrected was still written after its picture.
  const wrote = of?.row.from as Partial<Written['from']> | undefined, before = !text || (of && same(of.row.text, text)) ? wrote : wrote?.seen && { seen: wrote.seen }
  return { id, row: { ...kept(id), text: text ?? of!.row.text, name: c.name ?? named(of?.row.name) ?? id, from: { author: by, source: '', licence: '', ...before, ...(seen && { seen }) } } }
}

// ---- What is told of them --------------------------------------------------------------------------------------------
/** A motion of the library or a text of the project as an agent reads it, to begin from: without what is as in standing. */
export function writtenAs(rows: Rows, id: string) {
  const own = having(given(rows).filter((x) => x.kind === 'text'), id), library = fromLibrary(id)
  ensure(own || library, 'UNKNOWN_MOTION')
  const is = own ? MotionText.safeParse(own.row.text) : { success: true as const, data: library!.text }
  return { id, name: own ? titleOf(own) : library!.name, text: is.success ? brief(whole(is.data)) : own!.row.text, ...(own && { item: own.item }) }
}
const setsOn = (mine: Has[]) => mine.flatMap(({ id, kind }) => (kind === 'set' ? (fromSets(id) ?? []) : []))
/** The clips an item has of the motions it was given, in the order of the page's list (apps/studio/motions/given.ts): after a set its
 *  moves. A file's length stands only in the file: `lengths`, by its id. */
export function clipsGiven(rows: Rows, item: string, lengths: ReadonlyMap<string, { fps: number; seconds: number }>) {
  const project = { group: 'In this project', groupVi: 'Của dự án này' } // words: both
  const poses = { group: 'Poses', groupVi: 'Dáng' } // words: both
  const mine = given(rows).filter((x) => x.item === item && x.order !== undefined), sets = setsOn(mine), swordplay = new Set(librarySets().flatMap((s) => s.moves)), come = new Set(sets.flatMap((s) => s.moves))
  /** The poses, the sets and the moves by themselves, what is of the project. */
  const shelf = ({ id, kind }: Has) => (kind === 'set' || swordplay.has(id) ? 1 : kind === 'library' ? 0 : 2)
  const say = (name: string, label: string, fps: number, frames: number, hits: number[], more: { labelVi?: string; group: string; groupVi: string }) => [{ name, label, ...more, fps, frames, seconds: +(frames / fps).toFixed(3), ...(hits.length && { hits }) }]
  const move = (id: string) => ((m) => (m ? say(id, m.name, m.fps, m.frames, hitsOf(m.text), { labelVi: m.nameVi, group: sword.group, groupVi: sword.groupVi }) : []))(fromLibrary(id))
  const [sword] = librarySets()
  return mine
    .sort((a, b) => shelf(a) - shelf(b) || a.order! - b.order!)
    .flatMap(({ id, kind, row }) => {
      const motion = fromLibrary(id), is = kind === 'text' ? MotionText.safeParse(row.text).data : undefined, long = lengths.get(id)
      if (kind === 'set') return ((s) => (s ? [...say(id, s.name, s.fps, s.frames, s.hits, { labelVi: s.nameVi, group: s.group, groupVi: s.groupVi }), ...s.moves.flatMap(move)] : []))(fromSets(id))
      if (kind === 'library' && swordplay.has(id)) return come.has(id) ? [] : move(id)
      if (kind === 'library') return motion && !motion.base ? say(id, motion.name, motion.fps, motion.frames, hitsOf(motion.text), { labelVi: motion.nameVi, ...poses }) : []
      if (is) return say(id, titleOf({ id, row }), FPS, framesOf(is), hitsOf(is), project)
      return kind === 'file' && long ? say(id, titleOf({ id, row }), long.fps, Math.round(long.seconds * long.fps), [], project) : []
    })
}
