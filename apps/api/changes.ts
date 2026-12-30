// What an agent changes in a project, one thing at a time (docs/planning/agent-access.md, AX4): the level of a sound, a
// preset, the project's note, the name of a saved model, a model from the inbox, an effect on a character (AX5). A program that sent the whole document
// back would take the user's newer edits with it; a change is put on the newest document in one transaction, whoever
// saved in between.
//
// Whether an agent may is the user's to say, project by project, and stays as they leave it: mayEdit(). Each set of
// changes is a revision of its own that says who made it and what it did, so the revision before and the one it made are
// all undo needs. Undoing puts back only what is still as the change left it: what somebody changed since stays.
import { isDeepStrictEqual } from 'node:util'
import { z } from 'zod'
import { canonical, entriesFit, entriesOf, type Joinable } from '../../packages/project-api/join.ts'
import { ensure, hash, id, nameOf, objectOf, type Store, type Tx } from './db.ts'
import { inspect } from './catalog.ts'
import type { Doc } from './editor.ts'
import { clipsGiven, FIGURE, fromLibrary, Given, given, giving, inInbox, titleOf, writtenAs, VRMA, type Found, type Rows } from './giving.ts'
import { finished, heldModel, modelHash } from './models.ts'
import { PLACING, SETTINGS, SOUNDING, adjusting, placing, sounding, type Effect, type Placed, type PlacedSound, type Where } from './placing.ts'
import { ShaderPreset, SkillPreset } from './presets.ts'
import { STATE, shippedContents } from './registry.ts'
import { characterRights, gltfHead, rights, rightsOf } from './rights.ts'
import { MOTION_LIMIT } from './shelving.ts'
import { MODEL_LIMIT } from './uploads.ts'

const short = z.string().trim().min(1).max(120)
const file = z
  .string()
  .max(160)
  .regex(inInbox('glb|vrm'), 'The name of a .glb or .vrm file in the inbox, without a folder.')
const preset = short.describe('The name of the preset.')
const { author, source, licence } = rights.shape

/** The rows of the union are the tools of apps/mcp, so each field says what it is. */
export const CHANGES = {
  level: z.strictObject({
    change: z.literal('level'),
    sound: z.string().max(200).describe('The id of a sound, or its "level".'),
    level: z.number().min(0).max(2).nullable().describe('1 is as made, 0 is silent, 2 is twice as loud; null takes the project\'s own level away.'),
  }),
  name: z.strictObject({ change: z.literal('name'), model: id.describe('The id of a saved model.'), name: short.describe('The new name.') }),
  'skill-preset': z.strictObject({ change: z.literal('skill-preset'), name: preset, value: SkillPreset.nullable().describe('null deletes the preset.') }),
  'shader-preset': z.strictObject({ change: z.literal('shader-preset'), name: preset, value: ShaderPreset.nullable().describe('null deletes the preset.') }),
  note: z.strictObject({
    change: z.literal('note'),
    text: z.string().max(16000).describe('What to write.'),
    passage: z.string().min(1).max(16000).optional().describe('The words of the note that "text" takes the place of; they must stand there exactly once. Left out, "text" is added at the end.'),
  }),
  model: z.strictObject({
    change: z.literal('model'),
    file: file.describe('A file in the project\'s inbox. Of a file sent to "models" before: its "hash", with .glb after it.'),
    name: short.describe('Its name in the project.'),
    author: author.min(1).describe('Who made it, as you were told; "not stated" when you do not know.'),
    source: source.min(1).describe('Where it comes from; "not stated" when you do not know.'),
    licence: licence.min(1).describe('Its licence, as you were told or the file says; "not stated" when you do not know.'),
    replace: id.optional().describe('A saved model whose file it takes the place of, as a new version.'),
  }),
  'placed-effect': z.strictObject({ change: z.literal('placed-effect'), ...PLACING }),
  'placed-sound': z.strictObject({ change: z.literal('placed-sound'), ...SOUNDING }),
  effect: z.strictObject({
    change: z.literal('effect'),
    effect: z.string().max(120).describe('The id of an effect with "colors".'),
    settings: SETTINGS.nullable().describe('What it has in this project, wherever it is shown: what you leave out stays, null is as made. null for all of it: the effect as made.'),
  }),
  given: Given,
} as const
/** What is said of a model whose file comes to a hosted Studio by itself (deliveries.ts). */
export const SENT = CHANGES.model.omit({ change: true, file: true })
export type Sent = z.infer<typeof SENT>
const one = z.discriminatedUnion('change', [CHANGES.level, CHANGES.name, CHANGES['skill-preset'], CHANGES['shader-preset'], CHANGES.note, CHANGES.model, CHANGES['placed-effect'], CHANGES['placed-sound'], CHANGES.effect, CHANGES.given])
export type Change = z.infer<typeof one>

const test = z.boolean().optional().describe('true: say what it would do, and save nothing.')
/** An agent's own two calls. */
export const changesInput = z.strictObject({ changes: z.array(one).min(1).max(100).describe('Made together, in this order, or not at all.'), try: test })
export const undoInput = z.strictObject({ revision: z.number().int().positive().describe('The revision the changes made.'), try: test })
/** The user's, at the address of the working document. */
export const agentCommand = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('agents'), may: z.enum(['look', 'edit']).optional().describe('Left out: only read it.') }),
  undoInput.extend({ action: z.literal('undo') }),
])
export type Work = z.infer<typeof agentCommand> | ({ action: 'change' } & z.infer<typeof changesInput>)

/** What no tool changes, but a project that comes again does (delivery.ts): the name of an asset, whether an asset is in the
 *  project ("removed": it was taken out), the part of a tool as one value, and a place of the motion check marked as meant. */
const MORE = ['asset-name', 'asset', 'part', 'meant', 'motion-edit'] as const
/** One change as it is told and written down: what, of which thing, and from what to what where that is one value. */
export const Told = z
  .strictObject({
    change: z.enum([...(Object.keys(CHANGES) as (keyof typeof CHANGES)[]), ...MORE]),
    id: z.string().describe('The sound\'s level, the model, the name of the preset, the id of the placed effect or sound, of the mark, or the effect; a motion given, as "<item> <motion>", or the item alone for how far its arms hang from the body; the asset; the part of a tool; "note" for the project\'s note.'),
    name: z.string().optional(),
    where: z.strictObject({ effect: z.string().optional(), sound: z.string().optional(), item: z.string(), itemName: z.string().optional(), clip: z.string().optional(), frame: z.number().int().optional() }).optional().describe('Of a placed effect or sound: its id in the library, the item it is on, its clip, and the frame it begins at. Of a mark: the item, the clip and the worst frame. Of a motion given: the item.'),
    how: z.enum(['added', 'changed', 'removed']),
    from: z.union([z.string(), z.number()]).optional().describe('What it was: a level, a name, a version, or the words of the note.'),
    to: z.union([z.string(), z.number()]).optional(),
  })
  .meta({ id: 'Change', description: 'One thing that was changed.' })
export type Told = z.infer<typeof Told>

// ---- Whether agents may --------------------------------------------------------------------------------------------
export type May = 'look' | 'edit'
/** What the user said last; an agent only looks until then. */
export const mayEdit = async (s: Tx, p: string): Promise<May> =>
  (await s.get("select detail->>'may' may from audit_events where project=? and event='agents' order by seq desc limit 1", p))?.may === 'edit' ? 'edit' : 'look'

// ---- One value of the document --------------------------------------------------------------------------------------
type Kind = Told['change']
export type Key = { change: Kind; id: string }
/** A document, whatever tells the versions of its models apart. */
type Any = Joinable<any>
const PART = { level: 'cue-levels', 'skill-preset': 'vfx.presets', 'shader-preset': 'shader.presets', 'placed-effect': 'vfx.placed', effect: 'vfx.effects', 'placed-sound': 'sfx.placed', meant: 'motion.meant', given: 'motion.given', 'motion-edit': 'motion.team' } as const
const KIND = new Map(Object.entries(PART).map(([kind, part]) => [part as string, kind as keyof typeof PART]))
const inPart = (kind: Kind): kind is keyof typeof PART => kind in PART
/** What stands in a map of the document by its name. */
type InMap = keyof typeof PART | 'asset-name' | 'part'
const inMap = (kind: Kind): kind is InMap => inPart(kind) || kind === 'asset-name' || kind === 'part'

/** An entry of a part, by what it is. */
export const entryKey = (part: string, id: string): Key => ({ change: KIND.get(part)!, id })
/** Text that PostgreSQL gives back out of a JSON column: it has no NUL, and no half of a character. */
export const clean = (text: string) => text.replace(/\0|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '')
/** Each part is opened once: it may hold thousands of entries, and is asked for each of them. A part is never changed, put()
 *  makes another. One with a name that cannot be written down is no map: it counts as a whole. */
const opened = new WeakMap<object, { all: Record<string, unknown> | undefined }>()
export function open(held: Any['extensions'][string] | undefined) {
  if (!held) return {}
  let now = opened.get(held)
  if (!now) {
    const all = entriesOf(held)
    opened.set(held, (now = { all: all && Object.keys(all).every((k) => k === clean(k)) ? all : undefined }))
  }
  return now.all
}
/** What a part or an entry holds, as text; once for each, since a large one is compared again and again. */
const texts = new WeakMap<object, string>()
function textOf(v: unknown) {
  if (!v || typeof v !== 'object') return canonical(v)
  let text = texts.get(v)
  if (text === undefined) {
    text = canonical(v)
    texts.set(v, (text = text.length > 64 ? hash(text) : text))
  }
  return text
}
/** As `same`, for documents that nobody changes any more. */
export const alike = (a: unknown, b: unknown) => a === b || textOf(a) === textOf(b)
/** A part that is a map by name, whichever way it is written down. */
function entries(doc: Any, kind: keyof typeof PART): Record<string, unknown> {
  const held = partOf(doc, PART[kind])
  ensure(!held || held.version === 1, 'NEWER_PART')
  const all = open(held)
  ensure(all, 'BAD_EXTENSION')
  return all
}
const partOf = (doc: Any, id: string) => (Object.hasOwn(doc.extensions, id) ? doc.extensions[id] : undefined)
/** As it stands now, of a document that somebody may have changed since in a way that cannot be read entry by entry: another
 *  version of a part. That is nothing that a change left behind. */
function readNow(doc: Any, key: Key): unknown {
  try {
    return read(doc, key)
  } catch (e) {
    if (['NEWER_PART', 'BAD_EXTENSION'].includes((e as Error).message)) return UNREADABLE
    throw e
  }
}
const UNREADABLE = Symbol()
export function read(doc: Any, { change, id }: Key): unknown {
  if (inPart(change)) {
    const all = entries(doc, change)
    return Object.hasOwn(all, id) ? all[id] : undefined
  }
  const m = doc.models.find((x) => x.id === id)
  switch (change) {
    case 'note': return doc.note
    case 'asset-name': return Object.hasOwn(doc.labels, id) ? doc.labels[id] : undefined
    case 'asset': return doc.removed.includes(id) ? undefined : true
    case 'part': return partOf(doc, id)
    case 'name': return m?.label
    default: return m && { label: m.label, rev: m.rev }
  }
}
/** Everything that is not the same in two documents, but where the camera stood. */
export function touched(a: Any, b: Any): Key[] {
  const out: Key[] = [], ids = (...sides: object[]) => new Set(sides.flatMap((x) => Object.keys(x)))
  const add = (change: Kind, id: string) => { if (!alike(read(a, { change, id }), read(b, { change, id }))) out.push({ change, id }) }
  add('note', 'note')
  for (const id of ids(a.labels, b.labels)) add('asset-name', id)
  const [gone, goes] = [new Set(a.removed), new Set(b.removed)]
  for (const id of new Set([...gone, ...goes])) if (gone.has(id) !== goes.has(id)) out.push({ change: 'asset', id })
  const [was, now] = [a, b].map((d) => new Map(d.models.map((m) => [m.id, m.rev])))
  for (const id of new Set([...now.keys(), ...was.keys()])) add(was.has(id) && now.has(id) && was.get(id) === now.get(id) ? 'name' : 'model', id)
  for (const id of ids(a.extensions, b.extensions)) {
    const kind = KIND.get(id), [was, now] = [a, b].map((d) => (kind && (partOf(d, id)?.version ?? 1) === 1 ? open(partOf(d, id)) : undefined))
    if (kind && was && now) for (const key of ids(was, now)) add(kind, key)
    else add('part', id)
  }
  return out
}
function put(doc: Doc, { change, id }: Key, value: any): Doc {
  if (change === 'note') return { ...doc, note: value }
  if (change === 'asset') return { ...doc, removed: value ? doc.removed.filter((x) => x !== id) : [...doc.removed, id] }
  if (inMap(change)) return putEntries(doc, change, [[id, value]])
  if (change === 'name') return { ...doc, models: doc.models.map((m) => (m.id === id ? { ...m, label: value } : m)) }
  const at = doc.models.findIndex((m) => m.id === id)
  if (value === undefined) return { ...doc, models: doc.models.filter((m) => m.id !== id) }
  return { ...doc, models: at < 0 ? [...doc.models, { id, ...value }] : doc.models.map((m) => (m.id === id ? { id, ...value } : m)) }
}
/** Several entries of one map at once: each time the whole of it is written anew. */
function putEntries(doc: Doc, change: InMap, values: [string, unknown][]): Doc {
  const field = change === 'part' ? 'extensions' : 'labels', all = new Map<string, unknown>(Object.entries(inPart(change) ? entries(doc, change) : doc[field]))
  for (const [id, value] of values) {
    if (value === undefined) all.delete(id)
    else all.set(id, value)
  }
  const data = Object.fromEntries(all)
  if (!inPart(change)) return { ...doc, [field]: data }
  return { ...doc, extensions: { ...doc.extensions, [PART[change]]: { version: 1, data: change === 'level' ? data : all.size ? JSON.stringify(data) : '' } } }
}

// ---- In words -------------------------------------------------------------------------------------------------------
type Sound = { id: string; name: string; level?: string }
const sounds = (p: string): Sound[] => shippedContents(p)?.sounds ?? []
const effects = (p: string): Effect[] => shippedContents(p)?.effects ?? []
type Item = { id: string; name: string; private?: true; clips?: { name: string; frames: number }[] }
const items = (p: string): Item[] => shippedContents(p)?.items ?? []
/** Whether an item has a clip: one of the project's own by its list, a saved model or a finished character as it is said,
 *  for only the open Studio knows theirs. */
const whereIn = (t: Tx, p: string, doc: Doc): Where => async (item, clip) => {
  const [, kind, id] = /^(model|avatar):(.+)$/.exec(item) ?? []
  if (kind) return (kind === 'model' ? doc.models : await finished(t, p)).some((x) => x.id === id) ? {} : undefined
  const found = items(p).find((i) => i.id === item)
  if (!found?.clips?.length || clip === undefined) return found && {}
  // The clip of a motion it was given; how long a file is only the file says.
  const rows = entries(doc, 'given')
  return found.clips.find((c) => c.name === clip) ?? clipsGiven(rows, item, new Map()).find((c) => c.name === clip) ?? (given(rows).some((x) => x.item === item && x.id === clip && x.kind === 'file') ? {} : undefined)
}
/** Refuses an item that takes no motions: those that do are the grey figure, a character finished in the workshop, and a saved
 *  model that is a VRM. */
async function takesMotions(t: Tx, p: string, doc: Doc, item: string) {
  ensure(await whereIn(t, p, doc)(item), 'UNKNOWN_ITEM')
  const model = item.startsWith('model:') && doc.models.find((m) => 'model:' + m.id === item), { extensions = {} } = (model && (await gltfHead(t, p, await modelHash(t, p, model)))) || {}
  ensure(item === FIGURE || item.startsWith('avatar:') || extensions.VRM || extensions.VRMC_vrm, 'NO_MOTIONS')
}
/** Whether the user keeps an item to themself: then no more is told of it than its name. */
async function onlyHere(t: Tx, p: string, doc: Doc, item: string) {
  const [, kind, id] = /^(model|avatar):(.+)$/.exec(item) ?? []
  if (!kind) return !!items(p).find((i) => i.id === item)?.private
  const model = doc.models.find((m) => m.id === id), character = kind === 'avatar' ? (await finished(t, p)).find((c) => c.id === id) : undefined
  if (kind === 'model' ? !model : !character) return true
  return (model && kind === 'model' ? await rightsOf(t, p, await inspect(t, p, model.id, model.rev)) : await characterRights(t, p, id, character!.used.hash)).scope === 'private'
}
const brief = (text: string) => (text.length > 200 ? text.slice(0, 199).replace(/[\ud800-\udbff]$/, '') + '…' : text)
/** What differs of two texts: the words between what they begin and end with alike. */
function differing(a: string, b: string): [string, string] {
  let start = 0, end = 0
  while (start < a.length && a[start] === b[start]) start++
  while (end < Math.min(a.length, b.length) - start && a.at(-1 - end) === b.at(-1 - end)) end++
  // Whole words.
  while (start && /\S/.test(a[start - 1])) start--
  while (end && /\S/.test(a.at(-end)!)) end--
  return [a.slice(start, a.length - end), b.slice(start, b.length - end)].map((t) => brief(t.trim())) as [string, string]
}
/** Two notes side by side: whole when both are short, else what differs, with a mark where more of it stands. */
export function choiceOf(a: string, b: string): [string, string] {
  if (a.length <= 200 && b.length <= 200) return [a, b]
  return differing(a, b).map((t, i) => (t === [a, b][i].trim() ? t : t ? `… ${t} …` : '…')) as [string, string]
}
/** A placed effect or sound, or a mark, as far as it is one: the server never looks at what a tool's part holds. */
function placedAs(value: unknown) {
  const { effect, sound, item, clip, frame } = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>, text = (v: unknown) => (typeof v === 'string' ? clean(v) : undefined)
  return { effect: text(effect), sound: text(sound), item: text(item), clip: text(clip), frame: Number.isSafeInteger(frame) ? (frame as number) : undefined }
}
/** What the characters of the workshop are called, by their ids. */
export type Names = ReadonlyMap<string, { label: string }>
/** What it says can always be written down (Told), whatever stands in the document: else a revision could not be undone. */
function told(p: string, key: Key, was: any, now: any, models: Any['models'] = [], characters?: Names): Told {
  const how = was === undefined ? 'added' : now === undefined ? 'removed' : 'changed'
  const words = (v: unknown) => (typeof v === 'string' ? clean(v) : v)
  const say = (name: string | undefined, from: unknown, to: unknown) =>
    ({ ...key, ...(name !== undefined && { name: words(name) }), how, ...(from !== undefined && { from: words(from) }), ...(to !== undefined && { to: words(to) }) }) as Told
  const on = (item: string) => {
    const name = items(p).find((i) => i.id === item)?.name ?? models.find((m) => 'model:' + m.id === item)?.label ?? characters?.get(item.replace(/^avatar:/, ''))?.label
    return { item, ...(name && { itemName: clean(name) }) }
  }
  switch (key.change) {
    case 'note':
      return say(undefined, ...(differing(was, now).map((t) => t || undefined) as [unknown, unknown]))
    case 'asset-name':
      return say(undefined, was, now)
    case 'asset':
    case 'part':
      return say(undefined, undefined, undefined)
    case 'level':
      return say(sounds(p).find((x) => x.level === key.id)?.name, ...([was, now].map((v) => (Number.isFinite(v) ? v : undefined)) as [unknown, unknown]))
    case 'name':
      return say(now ?? was, was, now)
    case 'model':
      return say((now ?? was).label, was?.rev, now?.rev)
    case 'meant':
    case 'placed-effect':
    case 'placed-sound': {
      const { item, clip, frame, ...of } = placedAs(now ?? was), kind = key.change === 'placed-effect' ? 'effect' : key.change === 'placed-sound' ? 'sound' : undefined, id = kind && of[kind]
      if ((kind && !id) || !item) return say(undefined, undefined, undefined)
      return { ...say((kind === 'effect' ? effects(p) : sounds(p)).find((x) => x.id === id)?.name ?? id, undefined, undefined), where: { ...(kind && { [kind]: id }), ...on(item), ...(clip && { clip, ...(frame !== undefined && { frame }) }) } }
    }
    case 'motion-edit': {
      const row = now ?? was
      return { ...say(typeof row?.name === 'string' ? row.name : undefined, undefined, undefined),
        ...(typeof row?.item === 'string' && { where: on(row.item) }) }
    }
    case 'given': {
      // Its key says whose it is and which, whatever stands under it; the item alone is how far the arms hang (motions.ts).
      const [item, motion] = key.id.split(/ (.*)/s)
      return { ...say(motion && titleOf({ id: motion, row: now ?? was ?? {} }), undefined, undefined), where: on(item) }
    }
    case 'effect':
      return say(effects(p).find((e) => e.id === key.id)?.name, undefined, undefined)
    default:
      return say(key.id, undefined, undefined)
  }
}

/** Each of these things in words: from what it was to what it is. */
export const tell = (p: string, keys: Key[], a: Any, b: Any, characters?: Names) => keys.map((key) => told(p, key, read(a, key), read(b, key), b.models, characters))

// ---- The inbox ------------------------------------------------------------------------------------------------------
/** Where files for a project are put, for add_model and give_motion to take one by its name: no tool takes a path. */
export const inboxOf = (p: string) => nameOf(p, 'inbox')
/** The files in it by their names; one in a folder of its own is not among them, nor is a link. */
const lying = async (s: Tx, p: string) =>
  new Map((await s.files.list(inboxOf(p))).map((f) => [f.name.slice(inboxOf(p).length + 1), f] as const).filter(([name]) => !name.includes('/')))
/** The files that changes ask for, by the name they are asked for by. */
export async function inboxFiles(s: Store, p: string, changes: Change[]) {
  const asked = new Map(changes.flatMap((c) => (c.change === 'model' ? [[c.file, MODEL_LIMIT]] : c.change === 'given' && !c.remove && c.motion && VRMA.test(c.motion) ? [[c.motion, MOTION_LIMIT]] : [])))
  const files = new Map<string, Buffer>()
  if (!asked.size) return files
  // A disk may write an accent in another way than whoever asks.
  const there = new Map([...(await lying(s, p))].map(([name, f]) => [name.normalize(), f]))
  for (const [name, most] of asked) {
    const [, sent] = /^([0-9a-f]{64})\.(?:glb|vrm)$/.exec(name) ?? []
    if (sent && (await s.files.has(objectOf(p, sent)))) {
      files.set(name, await s.files.get(objectOf(p, sent)))
      continue
    }
    const found = there.get(name.normalize())
    ensure(found, 'NOT_IN_INBOX')
    ensure(found.bytes <= most, 'BODY_LIMIT')
    files.set(name, await s.files.get(found.name))
  }
  return files
}
/** What add_model and give_motion take of what lies there. */
const FILES = inInbox('glb|vrm|vrma|fbx|gltf')
/** What lies there, and which of it the project has already. */
async function inbox(s: Tx, p: string, doc: Doc) {
  const held = new Map<string, string>()
  for (const m of doc.models) held.set(await modelHash(s, p, m), m.id)
  const files: { name: string; bytes: number; tooLarge?: true; model?: string }[] = []
  for (const [name, { name: at, bytes }] of [...(await lying(s, p))].filter(([name]) => name.length <= 160 && FILES.test(name)).slice(0, 100)) {
    const isModel = file.safeParse(name).success
    if (bytes > (isModel ? MODEL_LIMIT : MOTION_LIMIT)) files.push({ name, bytes, tooLarge: true })
    else if (!isModel) files.push({ name, bytes })
    else {
      const model = held.size ? held.get(hash(await s.files.get(at))) : undefined
      files.push({ name, bytes, ...(model && { model }) })
    }
  }
  return files
}

// ---- The commands ---------------------------------------------------------------------------------------------------
/** What editor.ts lends: the document at a revision, and its newest one. */
export interface Reads {
  at(revision: number): Promise<Doc>
  head(): Promise<number>
}
/** And for a change whose call it is, and the two ways to write. */
export interface Desk extends Reads {
  who: 'user' | 'agent'
  /** Writes the next revision; its number. */
  write(doc: Doc, metadata: Record<string, unknown>): Promise<number>
  /** Keeps a model's file, after checking that it is one: the entry for the document. With `test` it only checks. `nth`: which
   *  of the changes asks. */
  model(nth: number, bytes: Buffer, label: string, r: { author: string; source: string; licence: string }, replace: string | undefined, test: boolean): Promise<{ id: string; label: string; rev: number }>
  /** What the change with this number names, a picture or a motion file, as it was found before (shelving.ts). */
  found?(nth: number): Found | undefined
  /** The motion that the change with this number gave; `seen`: the SHA-256 of the picture that its text was written after. */
  gave?(nth: number, motion: string, seen?: string): void
}

/** Put one change on the document; what it touched. */
async function apply(t: Tx, p: string, doc: Doc, c: Change, nth: number, files: Map<string, Buffer>, desk: Desk, test: boolean, head: number, by: string): Promise<{ doc: Doc; key: Key }> {
  const to = (id: string, value: unknown) => {
    const key = { change: c.change, id }
    return { doc: put(doc, key, value), key }
  }
  switch (c.change) {
    case 'level': {
      const found = sounds(p).find((x) => x.level && (x.level === c.sound || x.id === c.sound))
      ensure(found, 'UNKNOWN_SOUND')
      return to(found.level!, c.level ?? undefined)
    }
    case 'name':
      ensure(doc.models.some((m) => m.id === c.model), 'UNKNOWN_MODEL')
      return to(c.model, c.name)
    case 'note': {
      if (c.passage === undefined) return to('note', doc.note.trim() ? doc.note.trimEnd() + '\n\n' + c.text : c.text)
      const parts = doc.note.split(c.passage)
      ensure(parts.length === 2, 'NO_SUCH_PASSAGE')
      return to('note', parts.join(c.text))
    }
    case 'model': {
      ensure(!c.replace || doc.models.some((m) => m.id === c.replace), 'UNKNOWN_MODEL')
      const { id, ...entry } = await desk.model(nth, files.get(c.file)!, c.name, c, c.replace, test)
      return to(id, entry)
    }
    case 'placed-effect': {
      const { change: _, ...asked } = c
      const all = entries(doc, 'placed-effect') as Record<string, Placed>
      // The same for a try and for the change itself, and when keeping() runs the work again.
      const at = c.placed ?? hash([p, head, nth, JSON.stringify(c)].join('\n')).slice(0, 8)
      const { [at]: was, ...others } = all
      return to(at, await placing(was, asked, Object.values(others), effects(p), whereIn(t, p, doc)))
    }
    case 'placed-sound': {
      const { change: _, ...asked } = c, all = entries(doc, 'placed-sound') as Record<string, PlacedSound>, at = c.placed ?? hash([p, head, nth, JSON.stringify(c)].join('\n')).slice(0, 8), { [at]: was, ...others } = all
      return to(at, await sounding(was, asked, Object.values(others), sounds(p), whereIn(t, p, doc)))
    }
    case 'effect': {
      const was = read(doc, { change: 'effect', id: c.effect }) as Parameters<typeof adjusting>[0]
      return to(c.effect, adjusting(was, c.settings, effects(p).find((e) => e.id === c.effect)))
    }
    case 'given': {
      if (!c.remove) await takesMotions(t, p, doc, c.item)
      const { id, row } = giving(entries(doc, 'given'), c, desk.found?.(nth) ?? {}, by), done = to(`${c.item} ${id}`, row)
      // A try is told so too: only a write looks at the whole document.
      ensure(entriesFit(PART.given, done.doc.extensions[PART.given]), 'EXTENSION_LIMIT')
      if (row) desk.gave?.(nth, id, (row.from as { seen?: string } | undefined)?.seen)
      return done
    }
    default: {
      const key = { change: c.change, id: c.name }
      ensure(c.value !== null || read(doc, key) !== undefined, 'UNKNOWN_PRESET')
      return { doc: put(doc, key, c.value ?? undefined), key }
    }
  }
}
const keyOf = (k: Key) => k.change + ' ' + k.id
/** The changes written down with a revision, or none. */
const written = (metadata: any): Told[] | undefined => (metadata?.changes && z.array(Told).safeParse(metadata.changes).data) || undefined
const metadataOf = async (s: Tx, p: string, revision: number) => {
  const row = await s.get('select metadata from asset_versions where project=? and asset=? and rev=?', p, STATE, revision)
  ensure(row, 'NOT_FOUND')
  return JSON.parse(row.metadata)
}

/** Whether agents may, said anew when `may` is given, and what they did last. */
export async function agents(s: Store, p: string, may: May | undefined, reads: (t: Tx) => Reads) {
  if (may)
    await s.tx(async (t) => {
      if (may !== (await mayEdit(t, p))) await t.audit(p, 'agents', STATE, { may })
    })
  if (may === 'edit') s.folder(inboxOf(p), true)
  // A hosted Studio (AAA_ORIGIN, apps/host) lets programs in only where it knows its people (programs.ts).
  return s.look(async (t) => ({ may: await mayEdit(t, p), tools: !process.env.AAA_ORIGIN || !!process.env.AAA_AUTH_SECRET, changes: await recent(t, p, reads(t)) }))
}
/** Make changes, or undo a set of them, inside a transaction. `files`: the ones they ask for (inboxFiles). */
export async function change(t: Tx, p: string, cmd: Exclude<Work, { action: 'agents' }>, by: string | undefined, files: Map<string, Buffer>, desk: Desk) {
  const head = await desk.head()
  const before = await desk.at(head)
  let doc = before
  const keys = new Map<string, Key>()
  let left: Told[] | undefined
  if (cmd.action === 'change')
    for (const [nth, c] of cmd.changes.entries()) {
      const done = await apply(t, p, doc, c, nth, files, desk, !!cmd.try, head, by ?? 'agent')
      doc = done.doc
      keys.set(keyOf(done.key), done.key)
    }
  else {
    const metadata = await metadataOf(t, p, cmd.revision), did = written(metadata)
    // What the user took back stays taken back: only the user undoes an undoing.
    ensure(did && (desk.who === 'user' || !metadata.undoes), 'NOT_A_CHANGE')
    const was = await desk.at(cmd.revision - 1), made = await desk.at(cmd.revision)
    left = []
    const back = new Map<InMap, [string, unknown][]>()
    // The last first: a model that was added and then renamed goes in one step either way.
    for (const { change, id } of did.toReversed()) {
      const key = { change, id }
      const old = read(was, key), now = readNow(before, key)
      if (isDeepStrictEqual(now, old)) continue
      if (!isDeepStrictEqual(now, read(made, key))) left.push(told(p, key, read(made, key), now === UNREADABLE ? undefined : now, before.models))
      else {
        if (inMap(change)) {
          if (!back.has(change)) back.set(change, [])
          back.get(change)!.push([id, old])
        } else doc = put(doc, key, old)
        keys.set(keyOf(key), key)
      }
    }
    for (const [kind, values] of back) doc = putEntries(doc, kind, values)
    ensure(keys.size, left.length ? 'CHANGED_SINCE' : 'ALREADY_UNDONE')
    for (const m of doc.models) ensure(await heldModel(t, p, m), 'UNKNOWN_MODEL')
  }
  // What the characters of the workshop are called stands in no document.
  const characters: Names | undefined = [...keys.values()].some((k) => k.change === 'given' && k.id.startsWith('avatar:')) ? new Map((await finished(t, p)).map((c) => [c.id, { label: c.name }])) : undefined
  const changes = [...keys.values()].flatMap((key) => {
    const was = read(before, key), now = read(doc, key)
    return isDeepStrictEqual(was, now) ? [] : [told(p, key, was, now, doc.models, characters)]
  })
  const saved = !cmd.try && changes.length > 0
  const revision = saved ? await desk.write(doc, { action: cmd.action, changes, ...(by && { by }), ...(cmd.action === 'undo' && { undoes: cmd.revision }) }) : head
  return { project: p, revision, saved, changes, ...(left && { left }) }
}

const RECENT = 10
/** The newest sets of changes, for the user: what each did, whether it was undone, and whether undo still has something to
 *  put back. */
async function recent(s: Tx, p: string, desk: Reads) {
  // One whose revision before is gone (tidy.ts) can no longer be compared, or undone.
  const rows = await s.all("select rev, created, metadata from asset_versions v where project=? and asset=? and metadata->>'changes' is not null and (rev=1 or exists(select 1 from asset_versions b where b.project=v.project and b.asset=v.asset and b.rev=v.rev-1)) order by rev desc limit ?", p, STATE, RECENT)
  if (!rows.length) return []
  const now = await desk.at(await desk.head())
  const sets = rows.map(({ rev, created, metadata }) => ({ rev, created, ...JSON.parse(metadata) }))
  const out = []
  for (const { rev, created, by, undoes, ...rest } of sets) {
    const changes = written(rest)
    if (!changes || undoes) continue
    const made = await desk.at(Number(rev)), was = await desk.at(Number(rev) - 1)
    const undo = changes.some((k) => {
      const it = readNow(now, k)
      return isDeepStrictEqual(it, read(made, k)) && !isDeepStrictEqual(it, read(was, k))
    })
    out.push({ revision: Number(rev), at: Number(created), by: (by as string) ?? null, changes, undo, undone: sets.some((x) => x.undoes === rev) })
  }
  return out
}

/** The motions the items were given, but for what every character has by itself. */
async function motionsGiven(s: Tx, p: string, doc: Doc, rows: Rows) {
  const all = given(rows).filter(({ id, kind }) => kind !== 'library' || !fromLibrary(id)?.base), kept = new Map<string, boolean>()
  for (const { item } of all) if (!kept.has(item)) kept.set(item, await onlyHere(s, p, doc, item))
  return all.map(({ item, id, kind, row }) => ({ item, id, ...(!kept.get(item) && { name: clean(titleOf({ id, row })) }), kind }))
}
/** What can be changed, as it is now: for an agent, which may not read the document itself. `folder`: where the inbox is.
 *  `motion`: the one whose text is asked for. */
export async function settings(s: Tx, p: string, doc: Doc, revision: number, folder: string, motion?: string) {
  const rows = entries(doc, 'given'), asked = motion === undefined ? undefined : writtenAs(rows, motion)
  return {
    project: p,
    revision,
    agents: await mayEdit(s, p),
    note: doc.note,
    levels: entries(doc, 'level') as Record<string, number>,
    skillPresets: entries(doc, 'skill-preset'),
    shaderPresets: entries(doc, 'shader-preset'),
    placedEffects: entries(doc, 'placed-effect'),
    placedSounds: entries(doc, 'placed-sound'),
    effects: entries(doc, 'effect'),
    motions: await motionsGiven(s, p, doc, rows),
    ...(asked && { motion: { id: asked.id, ...(!(asked.item && (await onlyHere(s, p, doc, asked.item))) && { name: asked.name }), text: asked.text } }),
    inbox: { folder, files: await inbox(s, p, doc) },
  }
}
