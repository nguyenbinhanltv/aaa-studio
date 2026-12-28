// What an agent can look at, tool by tool. Each says what it is for, what it takes and what it answers; build.ts serves them,
// and docs/reference/mcp-tools.md is written from this list and the one of changes.ts, where the tools are that change
// something. A hosted Studio serves them too (hosted.ts), so what is said here has to be true in both places.
import { z } from 'zod'
import { Told as ApiChange } from '../api/changes.ts'
import { bare, clipNamed, notOne } from '../api/clip-name.ts'
import { pageNamed, pages, readPage } from './pages.ts'
import { Refused, ask, here, reached } from './reach.ts'

/** What a tool answers: the described data, and maybe a picture beside it. */
export interface Tool {
  name: string
  title: string
  description: string
  input: z.ZodObject
  output: z.ZodObject
  /** Arguments that are right: a call with others is told them. */
  example: Record<string, unknown>
  /** Of several forms the one that such a call seems to mean: it says what is wrong, and shows its own example. */
  formFor?: (args: Record<string, unknown>) => { input: z.ZodObject; example: Record<string, unknown> } | undefined
  /** Another form of the arguments that says the same, put into the one of `input`. */
  means?: (args: Record<string, unknown>) => Record<string, unknown>
  /** It may answer with a picture. A program that takes the described data leaves pictures out, so these answers are
   *  sent as text and picture only. */
  pictures?: true
  /** It changes something: `sets` what is there, so that the same call again changes nothing, or `adds` something new. */
  changes?: 'sets' | 'adds'
  /** Something of the user's leaves this computer with it. */
  leaves?: true
  /** `by`: the program that calls, for what is written down. */
  run: (args: any, by: string) => Promise<{ data: unknown; picture?: Buffer }>
}
export const tool = <I extends z.ZodObject, O extends z.ZodObject>(t: {
  name: string
  title: string
  description: string
  input: I
  output: O
  example: z.input<I>
  formFor?: Tool['formFor']
  means?: Tool['means']
  pictures?: true
  changes?: 'sets' | 'adds'
  leaves?: true
  run: (args: z.output<I>, by: string) => Promise<z.input<O> | { data: z.input<O>; picture?: Buffer }>
}): Tool => ({
  ...t,
  // A name it does not have is refused: a program that is not told believes that it was heard.
  input: t.input.strict(),
  run: async (args, by) => {
    const said = await t.run(args, by)
    return 'data' in said ? (said as { data: unknown; picture?: Buffer }) : { data: said }
  },
})

// ---- The project a call means -------------------------------------------------------------------------------------
export const project = z.string().max(64).optional().describe('Left out: the one studio_start names.').meta({ sameAs: 'See studio_start.' })
const NONE = 'No project is here yet: the user makes the first one on the page of projects, with "New project".'
/** The one a call means when it names none. Nothing when there is no project, or several and nothing says which. */
function meant(projects: Awaited<ReturnType<typeof here>>['projects']) {
  const made = reached().account ? projects.filter((p) => p.kind === 'local') : [], shipped = projects.filter((p) => p.kind === 'package')
  const first = made.length ? made : shipped
  return (first.length === 1 ? first[0] : projects.length === 1 ? projects[0] : undefined)?.id
}
export async function chosen(id?: string) {
  const named = id ?? reached().project
  if (named) return named
  const { projects } = await here(), one = meant(projects)
  if (!one) throw new Refused(projects.length ? `Say which project. Open here: ${projects.map((p) => `${p.id} (${p.name})`).join(', ')}.` : NONE)
  return one
}

// ---- Lists --------------------------------------------------------------------------------------------------------
const PAGE = 100
/** Of what a word found, the best come first: the rest is seldom asked for. */
const FOUND = 30
const page = z.number().int().positive().default(1).describe('Long lists come in pages, from 1.')
const paged = { total: z.number().int(), page: z.number().int(), pages: z.number().int().describe('Ask for the next page while "page" is below this.') }
function cut<T>(all: T[], n: number, size = PAGE) {
  const count = Math.max(1, Math.ceil(all.length / size))
  if (n > count) throw new Refused(count === 1 ? 'There is only page 1.' : `There are ${count} pages.`)
  return { total: all.length, page: n, pages: count, rows: all.slice((n - 1) * size, n * size) }
}
/** The lists as an agent sees them, and as the API names them: two would be taken for the characters on the stage. */
const LISTS = ['items', 'effects', 'sounds', 'arenas', 'rooms', 'motions', 'saved_models', 'workshop_characters'] as const
type List = (typeof LISTS)[number]
const API = { items: 'items', effects: 'effects', sounds: 'sounds', arenas: 'arenas', rooms: 'rooms', motions: 'motions', saved_models: 'models', workshop_characters: 'characters' } as const
type Contents = Awaited<ReturnType<typeof ask<'contents'>>>
type Item = NonNullable<Contents['items']>[number]
type Clip = Item['clips'][number]

const PLACEABLE = z.literal(true).optional().describe('The effect can stand in the scene, on a character: place_effect. The others cannot.')
const SIZE = z.array(z.number()).optional().describe('How wide and how high an effect is most of the time, in metres, at scale 1.')
const COLORS = z.array(z.string()).optional().describe('The three colours of an effect that adjust_effect can change, as made.')
const LEVEL = z.string().optional().describe('The key of a sound\'s level, which set_sound_levels takes; without one the level cannot be changed.')
const Entry = z.strictObject({
  id: z.string(),
  name: z.string(),
  nameVi: z.string().optional().describe('Its name in Vietnamese, where that differs.'),
  kind: z.string().optional().describe('Of an item: character, boss, weapon.'),
  group: z.string().optional(),
  about: z.string().optional(),
  private: z.literal(true).optional().describe('The user keeps it to themself: nothing more is told.'),
  clips: z.number().int().optional().describe('How many clips it has; describe_item lists them.'),
  moves: z.number().int().optional(),
  seconds: z.number().optional(),
  from: z.string().optional().describe('The library an effect comes from.'),
  tall: z.number().optional().describe('How high an item is, in metres.'),
  placeable: PLACEABLE,
  size: SIZE,
  largest: z.array(z.number()).optional().describe('The same at its largest, where that is much more, as when it bursts.'),
  follows: z.literal(true).optional().describe('The effect can go along the swings, steps or throws of a move.'),
  colors: COLORS,
  fixed: z.array(z.string()).optional().describe('What adjust_effect changes nothing with in this effect; "colors.0" is its first colour.'),
  level: LEVEL,
  rev: z.number().int().optional(),
  scope: z.string().optional().describe('Who may have it: local-test or redistributable.'),
  triangles: z.number().int().optional(),
  bones: z.number().int().optional(),
})
/** What there is of an item: it is no effect and no sound. */
const ItemEntry = Entry.omit({ group: true, seconds: true, from: true, placeable: true, size: true, largest: true, follows: true, colors: true, fixed: true, level: true })
const FIELDS = Object.keys(Entry.shape) as (keyof typeof Entry.shape)[]
/** A line of a list: what tells one entry from another. */
function entry(list: List, x: Record<string, unknown>): z.input<typeof Entry> {
  const out: Record<string, unknown> = {}
  for (const k of FIELDS) if (x[k] !== undefined) out[k] = k === 'clips' || k === 'moves' ? (x[k] as unknown[] | undefined)?.length || undefined : x[k]
  if ((list === 'saved_models' || list === 'workshop_characters') && !x.scope) out.private = true
  // The id under which the stage and a note know it.
  if (list === 'saved_models') out.id = 'model:' + x.id
  if (list === 'workshop_characters') out.id = 'avatar:' + x.id
  return JSON.parse(JSON.stringify(out))
}
const listed = (c: Contents, list: List) => (c[API[list]] ?? []).map((x) => ({ list, x: x as Record<string, unknown>, e: entry(list, x) }))

// ---- Words --------------------------------------------------------------------------------------------------------
/** How well an entry fits all the words: 0 not at all, 3 its id or a name exactly. */
function fits(words: string, names: unknown[], rest: unknown[]) {
  const all = bare(words).split(/\s+/).filter(Boolean)
  const n = names.filter(Boolean).map(bare)
  const text = [...n, ...rest.filter(Boolean).map(bare)].join(' ')
  if (!all.every((w) => text.includes(w))) return 0
  return n.includes(all.join(' ')) ? 3 : all.every((w) => n.some((x) => x.includes(w))) ? 2 : 1
}

// ---- Clips --------------------------------------------------------------------------------------------------------
const Shown = z.strictObject({
  name: z.string().describe('What a link and a note call it.'),
  label: z.string().optional(),
  labelVi: z.string().optional(),
  group: z.string().optional(),
  fps: z.number(),
  frames: z.number().int(),
  seconds: z.number(),
  hits: z.array(z.number().int()).optional().describe('The frames its blows land on.'),
  phases: z.array(z.string()).optional().describe('What begins at which frame.'),
})
/** A clip in a list: short, for an item may have more than a hundred; the rest comes with the clip that is named. */
const short = ({ name, label, group, fps, frames, seconds, hits }: Clip): z.input<typeof Shown> => ({ name, label, group, fps, frames, seconds, hits })
const whole = ({ groupVi, phases, ...c }: Clip): z.input<typeof Shown> => ({ ...c, ...(phases && { phases: phases.map((p) => `${p.frame}: ${p.label}`) }) })
/** What an answer about an item may weigh, in bytes: an item with a hundred clips tells its groups first. */
const HEAVIEST = 4096
/** The clips in pages of what is left beside the rest. */
function byWeight(clips: z.input<typeof Shown>[], room: number) {
  const pages: (typeof clips)[] = [[]]
  let left = room
  for (const c of clips) {
    const weight = Buffer.byteLength(JSON.stringify(c)) + 1
    if (weight > left && pages.at(-1)!.length) pages.push([]), (left = room)
    pages.at(-1)!.push(c)
    left -= weight
  }
  return pages
}
/** What a tool says of the clip it takes. */
export const CLIP = 'One of its clips, by its name or as people call it: "slash_01", "level slash".'
/** Said once in the list, by describe_item. */
export const CLIPS = { sameAs: 'See describe_item.' }
/** The clip that is meant by its name or by what people call it; refused with those that fit when it is not one. */
export function clipOf<C extends { name: string }>(item: string, clips: C[], said: string) {
  const r = clipNamed(clips, said)
  if (!r.clip) throw new Refused(clips.length ? notOne(item, said, r) : `The clips of ${item} are not listed: only the open Studio knows them.`)
  return r.clip
}
/** The same for a tool that hands it on: of an item whose clips are not listed it is handed on as it is said. */
export async function clipIn(project: string, item: string | undefined, said: string) {
  const clips = (await ask('contents', project, { query: { only: 'items' } })).items?.find((i) => i.id === item)?.clips
  return clips?.length ? clipOf(item!, clips, said).name : said
}
/** A link that opens the Studio there. */
const OPENS = 'on the user\'s own computer once the Studio runs (npm run dev), on a hosted Studio where they are signed in'
export const link = (project: string, at: Record<string, string | undefined> = {}) => `${reached().studio}?${new URLSearchParams(Object.entries({ project, ...at }).filter((e): e is [string, string] => e[1] !== undefined))}`

// ---- Notes --------------------------------------------------------------------------------------------------------
type Note = Awaited<ReturnType<typeof ask<'notes.list'>>>[number]
export const Told = z.strictObject({
  id: z.string(),
  status: z.enum(['new', 'working', 'fixed', 'done', 'reopened']).describe('"fixed" is an agent\'s word, "done" only the user\'s.'),
  text: z.string().describe('What the user wrote.'),
  item: z.string(),
  itemName: z.string(),
  clip: z.string().optional(),
  frame: z.number().optional(),
  fps: z.number().optional(),
  written: z.string(),
  answer: z.string().optional().describe('The last answer.'),
  picture: z.boolean().describe('read_note shows it.'),
  open: z.string().describe(`The link that opens the place it is about; ${OPENS}. "t" is in seconds.`),
})
export const seconds = (frame: number, fps: number) => String(+(frame / fps).toFixed(4))
export const told = (project: string, n: Note): z.input<typeof Told> => ({
  id: n.id, status: n.status, text: n.text, item: n.item, itemName: n.itemName, clip: n.clip, frame: n.frame, fps: n.fps, written: n.created, answer: n.reply, picture: !!n.shot,
  open: link(project, { item: n.item, clip: n.clip, t: n.clip && n.frame !== undefined ? seconds(n.frame, n.fps ?? 30) : undefined }),
})

/** The stage of a project without an item, which nobody stands on (apps/studio/workspaces.ts STAGE_ITEM). */
export const NOBODY = 'stage'
/** What can stand on the stage, by the ids the tools take. */
export const onStage = (c: Awaited<ReturnType<typeof ask<'contents'>>>) => [...(c.items ?? []).map((i) => i.id), ...(c.models ?? []).map((m) => 'model:' + m.id), ...(c.characters ?? []).map((m) => 'avatar:' + m.id)]
/** The ids of what the user keeps to themself, a saved model's and a character's without the word before it. */
const keptIds = (c: Awaited<ReturnType<typeof ask<'contents'>>>) => [...(c.items ?? []).filter((i) => i.private), ...(c.models ?? []).filter((m) => !m.scope), ...(c.characters ?? []).filter((m) => !m.scope)].map((m) => m.id)
/** Whether what stands on the stage under an id is the user's own: a private model, or one the project does not know, such
 *  as a file they opened. */
export function privately(c: Awaited<ReturnType<typeof ask<'contents'>>>) {
  const kept = new Set(keptIds(c))
  const known = new Set([...onStage(c), NOBODY])
  return (id: string) => !known.has(id) || kept.has(id) || kept.has(id.replace(/^(model|avatar):/, ''))
}

/** A preset without the values held on a model the user keeps to themself, and how many those are. The key of a value says whom it
 *  is held on: "/studio_model:<id>/<material>|<uniform>" (apps/studio/shaderkeys.ts); of a file they opened it does not say which. */
function openPreset(c: Awaited<ReturnType<typeof ask<'contents'>>>, kind: 'skill' | 'shader', value: unknown) {
  const mine = privately(c), kept = keptIds(c), out = new Set<string>()
  const theirs = (key: string) => {
    const who = /^\/studio_([^/]+)\//.exec(key)?.[1]
    // A layer of the project's own has a plain name.
    // All weapons stand on one stand, whose name does not say which.
    return (!!who && (who === 'weapon' ? kept.some((id) => id.startsWith('w:')) : mine(who))) || (/[/|]/.test(key) && kept.some((id) => key.includes(id)))
  }
  /** `held`: the values an entry stands for. */
  const open = (all: object | undefined, held: (key: string) => string[]) =>
    all && Object.fromEntries(Object.entries(all).filter(([key]) => {
      const values = held(key), no = theirs(values[0] ?? key)
      if (no) for (const v of values) out.add(v)
      return !no
    }))
  const v = value as Record<string, object | undefined>
  const told = kind === 'shader' ? open(v, (key) => Object.keys(v[key] ?? {}).map((name) => `${key}|${name}`)) : { ...v, layers: open(v.layers, (key) => [key.replace(/^shader:/, '')]), uniforms: open(v.uniforms, (key) => [key]) }
  return { kind, value: told, ...(out.size && { leftOut: out.size }) }
}

/** Whether a note has to do with one of these anywhere: then nothing it shows leaves this computer. */
export const keptIn = (c: Awaited<ReturnType<typeof ask<'contents'>>>, n: unknown) => {
  const all = JSON.stringify(n)
  return keptIds(c).some((m) => all.includes(m))
}
/** The note of an id. */
export async function noteOf(project: string, note: string) {
  const n = (await ask('notes.list', project)).find((x) => x.id === note)
  if (!n) throw new Refused(`No note "${note}" in ${project}. list_notes gives the ids.`)
  return n
}

// ---- Changes ------------------------------------------------------------------------------------------------------
export const Change = z.strictObject({
  ...ApiChange.shape,
  id: z.string().describe('The level of a sound, "model:<id>", the name of a preset, the id place_effect or place_sound takes as "placed", or an effect; "note" for the project\'s note.'),
})
/** A change as the API tells it, with a model named as the stage names it. */
export const inWords = (c: z.output<typeof ApiChange>) => ({ ...c, ...((c.change === 'model' || c.change === 'name') && { id: 'model:' + c.id }) })

const iso = (ms: number) => new Date(ms).toISOString()

export const TOOLS: Tool[] = [
  tool({
    name: 'studio_start',
    title: 'What is here',
    description: 'Call this first. It says which Studio this is, which projects are open to you and whether you may change them, how much the chosen one contains, when it was last saved, how many notes wait, and what the user\'s open window shows: that is what "here" and "this" mean.',
    input: z.object({ project: z.string().max(64).optional().describe('An id of "projects". Left out, here and in every tool: the one this answers as "project".') }),
    example: {},
    output: z.strictObject({
      studio: z.string().describe('Which Studio this is: the one on this computer, or the one online.'),
      here: z.string().describe('What the windows show that the user opened to you, or that there is none.'),
      project: z.string().optional().describe('The project the other tools mean when none is named. Left out when there is none, or several: then name one in every call.'),
      projects: z.array(z.strictObject({ id: z.string(), name: z.string(), kind: z.string().describe('package: installed with this Studio, with code of its own; local: made in the Studio.') })),
      contains: z.record(z.string(), z.number().int()).describe('How many entries each list of list_contents has.'),
      notes: z.record(z.string(), z.number().int()).describe('The user\'s notes by state.'),
      saved: z.strictObject({ revision: z.number().int(), at: z.string(), by: z.string().nullable() }).nullable().describe('The last save; null for a project never saved.'),
      open: z.string().describe(`The link that opens the project, or the page of projects; ${OPENS}.`),
      agents: z.enum(['look', 'edit']).optional().describe('"edit": the user lets agents change this project. "look": the tools that change something refuse. None for a project that is not edited here.'),
      next: z.string(),
    }),
    async run(a, by) {
      const { where, shown } = reached()
      const [{ projects }, seen] = await Promise.all([here(), shown(by)]), id = a.project ?? reached().project ?? meant(projects)
      const same = { studio: `AAA Studio ${where}`, here: seen, projects: projects.map((p) => ({ id: p.id, name: p.name, kind: p.kind })) }
      if (!id) return { ...same, contains: {}, notes: {}, saved: null, open: reached().studio, next: projects.length ? 'Several projects are here. Ask the user which one they mean when they did not say, and call this again with its id.' : NONE }
      const info = await ask('capabilities', id)
      const [c, h, notes, now] = await Promise.all([ask('contents', id), ask('history', id), info.editable ? ask('notes.list', id) : [], info.editable ? ask('changes.read', id) : undefined])
      const count: Record<string, number> = {}
      for (const n of notes) count[n.status] = (count[n.status] ?? 0) + 1
      const last = h.revisions[0]
      return {
        ...same,
        project: id,
        contains: Object.fromEntries(LISTS.map((l) => [l, c[API[l]]?.length ?? 0])),
        notes: count,
        saved: last ? { revision: last.revision, at: iso(last.at), by: last.by } : null,
        open: link(id),
        agents: now?.agents,
        next:
          'read_page with page "docs/studio/agents.md" says what is never an agent\'s to do, and names the short page for each kind of work. ' +
          (now?.agents === 'edit' ? 'The user lets agents change this project; each change can be undone.' : reached().lookOnly),
      }
    },
  }),
  tool({
    name: 'list_contents',
    title: 'List what a project contains',
    description:
      'One list of a project, with ids and how many there are: "items" (characters, bosses, weapons), "effects" (those with "placeable" can stand on a character), "sounds", "arenas", "rooms" (test rooms of effects), "motions" (of the library; read_settings shows how one is written), "saved_models" (added by the user) or "workshop_characters" (finished in the character workshop). "private" marks a model the user keeps to themself. find looks by name; describe_item has an item\'s clips.',
    input: z.object({ list: z.enum(LISTS).describe('Which list.'), group: z.string().max(80).optional().describe('Only the groups whose name contains this, such as "Projectile".'), page, project }),
    example: { list: 'effects', group: 'Projectile' },
    means(a) {
      // Programs look for a word here too; the other tool does that, over all lists.
      const word = ['words', 'query', 'search', 'q', 'text', 'name'].find((k) => typeof a[k] === 'string')
      if (word) throw new Refused(`list_contents did nothing: it gives a whole list. To look for a word use find: ${JSON.stringify({ words: a[word], ...(typeof a.list === 'string' && { list: a.list }) })}`)
      return a
    },
    output: z.strictObject({ project: z.string(), list: z.enum(LISTS), ...paged, groups: z.record(z.string(), z.number().int()).optional().describe('How many entries each group has, on the first page.'), entries: z.array(Entry) }),
    async run(a) {
      const id = await chosen(a.project)
      const all = listed(await ask('contents', id, { query: { only: API[a.list] } }), a.list)
      const groups: Record<string, number> = {}
      for (const { x } of all) if (x.group) groups[String(x.group)] = (groups[String(x.group)] ?? 0) + 1
      const { rows, ...n } = cut(all.filter(({ x }) => !a.group || bare(x.group).includes(bare(a.group)) || bare(x.groupVi).includes(bare(a.group))), a.page)
      return { project: id, list: a.list, ...n, ...(Object.keys(groups).length && !a.group && a.page === 1 && { groups }), entries: rows.map((r) => r.e) }
    },
  }),
  tool({
    name: 'find',
    title: 'Find by name',
    description: 'Looks for words in the ids and names of everything a project contains, clips too, in English or Vietnamese, with or without accents. The best matches come first. Of an effect it says whether place_effect can place it and adjust_effect give it other "colors", of a sound the "level" that set_sound_levels takes.',
    input: z.object({ words: z.string().trim().min(1).max(80).describe('All of them must fit, such as "parry" or "ice lance".'), list: z.enum([...LISTS, 'clips']).optional().describe('Only in this list.'), page, project }),
    example: { words: 'fireball' },
    output: z.strictObject({
      project: z.string(),
      ...paged,
      found: z.array(z.strictObject({ list: z.enum([...LISTS, 'clips']), id: z.string().describe('Of a clip, its name.'), name: z.string().optional(), nameVi: z.string().optional(), group: z.string().optional(), about: z.string().optional().describe('Where the words were found, when not in a name.'), placeable: PLACEABLE, size: SIZE, colors: COLORS, level: LEVEL, item: z.string().optional().describe('The item a clip belongs to.') })),
    }),
    async run(a) {
      const id = await chosen(a.project)
      const c = await ask('contents', id)
      const hits = [
        ...LISTS.flatMap((l) => (a.list && a.list !== l ? [] : listed(c, l)).map(({ x, e }) => ({ fit: fits(a.words, [e.id, x.id, x.name, x.nameVi], [x.group, x.groupVi, x.about, x.aboutVi, x.kind]), list: l as List | 'clips', id: e.id, name: e.name, nameVi: e.nameVi, group: e.group, about: e.about, placeable: e.placeable, size: e.size, colors: e.colors, level: e.level }))),
        // The name of an item finds the item; its clips too only where clips are asked for.
        ...(a.list && a.list !== 'clips' ? [] : (c.items ?? []).filter((i) => a.list || !fits(a.words, [i.id, i.name], []))).flatMap((i) => i.clips.map((k) => ({ fit: fits(a.words, [k.name, k.label, k.labelVi], [k.group, k.groupVi, i.id, i.name]), list: 'clips' as const, id: k.name, name: k.label, nameVi: k.labelVi, group: k.group, about: undefined, item: i.id }))),
      ]
        .filter((h) => h.fit)
        .sort((x, y) => y.fit - x.fit)
      const { rows, ...n } = cut(hits, a.page, FOUND)
      return { project: id, ...n, found: rows.map(({ fit, about, ...h }) => ({ ...h, ...(fit === 1 && about && { about }) })) }
    },
  }),
  tool({
    name: 'describe_item',
    title: 'One item and its clips',
    description: 'What an item is, the groups of its clips and how many each has, and a link that opens it in the Studio. With "group" the clips of that group, with their frames a second, length and the frames blows land on; with "clip" all about that one, its phases too, and a link to a frame of it.',
    input: z.object({
      item: z.string().max(120).describe('Its id, as list_contents or find gives it. A saved model is "model:<id>", a character of the workshop "avatar:<id>".'),
      clip: z.string().max(120).optional().describe(CLIP),
      frame: z.number().int().nonnegative().optional().describe('Of the clip, for the link.'),
      group: z.string().max(80).optional().describe('Only the clips of groups whose name contains this.'),
      page: z.number().int().positive().optional().describe('Of the clips, from 1; without a group, of all of them.'),
      project,
    }),
    example: { item: 'knight', clip: 'slash_01' },
    output: z.strictObject({
      project: z.string(),
      item: ItemEntry.meta({ sameAs: 'As an entry of "items" in list_contents.' }),
      groups: z.record(z.string(), z.number().int()).optional().describe('How many clips each group has.'),
      rates: z.record(z.string(), z.number().int()).optional().describe('How many clips play at each number of frames a second.'),
      moves: z.array(z.strictObject({ id: z.string(), name: z.string(), nameVi: z.string().optional(), fps: z.number(), frames: z.number().int() })).optional().describe('Attacks that bring their own effects.'),
      total: z.number().int().describe('How many clips there are in what was asked for.'),
      page: z.number().int().describe('0: too many to list here. Ask with a group, a clip or a page.'),
      pages: paged.pages,
      clips: z.array(Shown),
      open: z.string().describe(`The link that opens it; ${OPENS}.`),
    }),
    async run(a) {
      const id = await chosen(a.project)
      const list: List = a.item.startsWith('model:') ? 'saved_models' : a.item.startsWith('avatar:') ? 'workshop_characters' : 'items'
      const found = listed(await ask('contents', id, { query: { only: API[list] } }), list).find((r) => r.e.id === a.item)
      if (!found) throw new Refused(`No item "${a.item}" in ${id}. list_contents gives the ids.`)
      const item = found.x as Partial<Item>
      const clips = list === 'items' ? (item.clips ?? []) : []
      const one = a.clip === undefined ? undefined : clipOf(a.item, clips, a.clip)
      if (a.frame !== undefined && !(one && a.frame < one.frames)) throw new Refused(one ? `"${one.name}" has the frames 0 to ${one.frames - 1}.` : 'A frame needs its clip.')
      const count = (of: (c: Clip) => unknown) => {
        const n: Record<string, number> = {}
        for (const c of clips) if (of(c)) n[String(of(c))] = (n[String(of(c))] ?? 0) + 1
        return n
      }
      const groups = count((c) => c.group)
      const wanted = one ? [one] : clips.filter((c) => !a.group || bare(c.group).includes(bare(a.group)) || bare(c.groupVi).includes(bare(a.group)))
      if (a.group && !wanted.length) throw new Refused(clips.length ? `${a.item} has no group "${a.group}". Its groups: ${Object.keys(groups).join(', ') || 'none'}.` : `The clips of ${a.item} are not listed: only the open Studio knows them.`)
      const overview = !one && !a.group && a.page === undefined
      const about = { project: id, item: found.e }
      const first = {
        ...about,
        ...(overview && clips.length && { ...(Object.keys(groups).length && { groups }), rates: count((c) => c.fps) }),
        ...(item.moves?.length && list === 'items' && overview && { moves: item.moves }),
      }
      const open = link(id, { item: a.item, clip: one?.name, t: one && a.frame !== undefined ? seconds(a.frame, one.fps) : undefined })
      const rows = wanted.map(one ? whole : short)
      const paged = (beside: object) => byWeight(rows, HEAVIEST - Buffer.byteLength(JSON.stringify({ ...beside, total: 9999, page: 999, pages: 999, clips: [], open })))
      // Beside its groups all of them or none.
      if (overview) {
        const [all, ...more] = paged(first)
        return more.length ? { ...first, total: rows.length, page: 0, pages: paged(about).length, clips: [], open } : { ...first, total: rows.length, page: 1, pages: 1, clips: all, open }
      }
      const pages = paged(about), page = a.page ?? 1
      if (page > pages.length) throw new Refused(pages.length === 1 ? 'There is only page 1.' : `There are ${pages.length} pages.`)
      return { ...about, total: wanted.length, page, pages: pages.length, clips: pages[page - 1] ?? [], open }
    },
  }),
  tool({
    name: 'list_notes',
    title: 'The user\'s notes',
    description: 'The notes the user wrote in the Studio, the newest first, each with the item, clip and frame it is about and the last answer. A note tells what the user saw; what to do about it, the user decides in the conversation with you.',
    input: z.object({ status: z.enum(['waiting', 'new', 'working', 'fixed', 'done', 'reopened']).optional().describe('Left out: all. "waiting" is new and reopened together: those that wait for an answer.'), item: z.string().max(120).optional().describe('Only the notes about this item.'), page, project }),
    example: { status: 'waiting' },
    output: z.strictObject({ project: z.string(), ...paged, notes: z.array(Told) }),
    async run(a) {
      const id = await chosen(a.project)
      const { rows, ...n } = cut((await ask('notes.list', id, { query: { status: a.status === 'waiting' ? undefined : a.status, item: a.item } })).filter((x) => a.status !== 'waiting' || x.status === 'new' || x.status === 'reopened').reverse(), a.page, 30)
      return { project: id, ...n, notes: rows.map((x) => told(id, x)) }
    },
  }),
  tool({
    name: 'read_note',
    pictures: true,
    title: 'One note with its picture',
    description: 'One note: every answer on it with who wrote it, and the picture of the moment it was written on, with what the user drew.',
    input: z.object({ note: z.string().max(40).describe('An id of list_notes, such as "n20261224-093000-k3f".'), project }),
    example: { note: 'n20261224-093000-k3f' },
    output: z.strictObject({
      project: z.string(),
      note: Told,
      history: z.array(z.strictObject({ at: z.string(), by: z.string().describe('"user" for the user.'), status: z.string(), text: z.string().optional() })),
      shown: z.string().describe('Whether the picture is here, and why not.'),
      rings: z.array(z.array(z.strictObject({ material: z.string(), mesh: z.string(), bone: z.string().optional() }))).optional().describe('What lies under each ring the user drew, front to back, by the names in the model\'s file.'),
      tried: z.array(z.strictObject({ material: z.string(), setting: z.string(), value: z.union([z.number(), z.string()]), linear: z.array(z.number()).optional(), reached: z.boolean() })).optional().describe('Values the user tried on materials, as the file would hold them (docs/studio/agents/models.md).'),
    }),
    async run(a) {
      const id = await chosen(a.project)
      const n = await noteOf(id, a.note)
      const shot = n.shot ? await ask('notes.picture', id, { params: { note: n.id } }) : undefined
      // A picture goes to whoever runs the agent's model, so one with a model the user keeps to themself stays here: asked
      // once it is here, for they may take a model back at any moment.
      const kept = keptIn(await ask('contents', id), n), picture = kept ? undefined : shot
      const history = n.history.map((h) => ({ at: h.at, by: h.by, status: h.status, text: h.text }))
      return {
        data: {
          project: id,
          note: told(id, n),
          history,
          shown: picture ? 'Yes, below.' : kept && n.shot ? 'No: the user keeps a model in it to themself. Ask the user what it shows.' : 'The note has no picture.',
          // The names of its meshes and materials, and what was tried on them, stay with the model.
          ...(!kept && n.rings?.length && { rings: n.rings.map((ring) => ring.map(({ material, mesh, bone }) => ({ material, mesh, bone }))) }),
          ...(!kept && n.tried?.length && { tried: n.tried.map(({ material, setting, value, linear, reached }) => ({ material, setting, value, linear, reached })) }),
        },
        picture,
      }
    },
  }),
  tool({
    name: 'project_history',
    title: 'When a project was saved',
    description: 'The saves of a project, newest first: revision, time and who said they saved it. What an agent changed stands beside it, and undo_changes takes that revision; of a save of the user\'s it does not tell what changed.',
    input: z.object({ before: z.number().int().positive().optional().describe('"next" of the answer before, for older saves.'), project }),
    example: { before: 9 },
    output: z.strictObject({
      project: z.string(),
      saves: z.array(
        z.strictObject({
          revision: z.number().int(),
          at: z.string(),
          by: z.string().nullable().describe('"Studio" for the user\'s window; null when no name was given.'),
          action: z.string().nullable().describe('"change" and "undo" are single changes of an agent and their undoing; "deliver" brought the project here.'),
          changes: z.array(Change).optional(),
          undoes: z.number().int().optional().describe('The revision this one undid.'),
        }),
      ),
      next: z.number().int().nullable(),
    }),
    async run(a) {
      const id = await chosen(a.project)
      const h = await ask('history', id, { query: { before: a.before } })
      return { project: id, saves: h.revisions.map((r) => ({ ...r, at: iso(r.at), changes: r.changes?.map(inWords) })), next: h.next }
    },
  }),
  tool({
    name: 'read_settings',
    title: 'What can be changed, as it is now',
    description: 'The project\'s note, the levels of its sounds, its presets by name, the effects and sounds placed on its items, the effects with colours of their own, the motions given to characters, and the files in its inbox: what the changing tools change. Name a preset or a motion to get its values.',
    input: z.object({ preset: z.string().max(120).optional().describe('The name of a skill or shader preset.'), motion: z.string().max(200).optional().describe('The id of a motion, for its text.'), project }),
    example: {},
    output: z.strictObject({
      project: z.string(),
      agents: z.enum(['look', 'edit']).describe('"edit": the user lets agents change this project.'),
      note: z.string().describe('The project\'s note, one for the whole project. The user\'s notes on items are in list_notes.'),
      levels: z.record(z.string(), z.number()).describe('The sounds that are not as made: 1 is as made, 0 silent, 2 twice as loud.'),
      skillPresets: z.array(z.string()).describe('Presets of the look of one move: speed, layers, colours.'),
      shaderPresets: z.array(z.string()).describe('Presets of held shader values.'),
      placed: z.array(z.looseObject({ id: z.string() })).describe('The effects placed on items: which, on what, from which frame of which clip, and where. place_effect takes the id as "placed".'),
      sounds: z.array(z.looseObject({ id: z.string() })).describe('The sounds placed on clips, so for place_sound.'),
      effects: z.record(z.string(), z.unknown()).describe('The effects that have colours or numbers of their own here: adjust_effect.'),
      motions: z.array(z.looseObject({ item: z.string(), id: z.string() })).describe('The motions given to characters, beside those that every character has: give_motion. The id is the clip\'s name. "library", "set", "file" or "text".'),
      motion: z.strictObject({ id: z.string(), name: z.string().optional(), text: z.unknown().describe('What a pose leaves out is as in standing.') }).optional(),
      preset: z.array(z.strictObject({ kind: z.enum(['skill', 'shader']), value: z.unknown(), leftOut: z.number().int().optional().describe('So many values are held on a model the user keeps to themself, or do not say on which. Save this under another name: under its own they are lost.') })).optional(),
      inbox: z.strictObject({
        folder: z.string().describe('Put a .glb or .vrm file here for add_model, a .vrma, .fbx, .glb or .gltf for give_motion. A hosted Studio has none.'),
        files: z.array(z.strictObject({ name: z.string(), bytes: z.number().int(), tooLarge: z.literal(true).optional().describe('A model above 90 MB, a motion above 64 MB.'), model: z.string().optional().describe('The saved model that has this very file.') })),
      }),
    }),
    async run(a) {
      const id = await chosen(a.project)
      const s = await ask('changes.read', id, { query: { motion: a.motion } })
      // Asked after the values: the user may take a model back at any moment.
      const c = a.preset === undefined ? undefined : await ask('contents', id)
      const held = ([['skill', s.skillPresets], ['shader', s.shaderPresets]] as const).flatMap(([kind, all]) => (a.preset !== undefined && Object.hasOwn(all, a.preset) ? [openPreset(c!, kind, all[a.preset])] : []))
      if (a.preset !== undefined && !held.length) throw new Refused(`No preset "${a.preset}" in ${id}. Call this without a name for the list.`)
      return {
        project: id, agents: s.agents, note: s.note, levels: s.levels, skillPresets: Object.keys(s.skillPresets), shaderPresets: Object.keys(s.shaderPresets), ...(held.length && { preset: held }),
        placed: Object.entries(s.placedEffects).map(([id, p]) => ({ id, ...(p as object) })), sounds: Object.entries(s.placedSounds).map(([id, p]) => ({ id, ...(p as object) })), effects: s.effects,
        motions: s.motions, ...(s.motion && { motion: s.motion }),
        inbox: { ...s.inbox, files: s.inbox.files.map((f) => ({ ...f, ...(f.model && { model: 'model:' + f.model }) })) },
      }
    },
  }),
  tool({
    name: 'workshop_status',
    title: 'The character workshop',
    description: 'The characters being made in the workshop, each with the step it has reached, and the request an agent is working on now, if there is one.',
    input: z.object({ page, project }),
    example: {},
    output: z.strictObject({
      project: z.string(),
      ...paged,
      characters: z.array(z.strictObject({ id: z.string(), name: z.string(), step: z.string().describe('source, images, candidates, proportion, rig, expressions, review or finished.'), changed: z.string(), error: z.string().optional(), ended: z.looseObject({ end: z.string() }).optional().describe('How its last job ended, and what came back unchanged ("same").') })),
      request: z.strictObject({ id: z.string(), character: z.string(), kind: z.string(), stage: z.string(), asked: z.string(), reported: z.string().optional() }).nullable(),
    }),
    async run(a) {
      const id = await chosen(a.project)
      const { features } = await ask('capabilities', id)
      if (!(features as string[]).includes('avatar')) throw new Refused(`${id} has no character workshop.`)
      const [all, r] = await Promise.all([ask('characters.list', id), ask('requests.current', id)])
      const { rows, ...n } = cut(all, a.page)
      return {
        project: id,
        ...n,
        characters: rows.map((c) => ({ id: c.id, name: c.name, step: c.step, changed: c.updatedAt, error: c.error, ended: c.ended?.[0] })),
        // Until an agent has begun, the last sign is the user's own.
        request: r && { id: r.id, character: r.characterId, kind: r.kind, stage: r.stage, asked: r.createdAt, reported: r.stage === 'copied' ? undefined : (r.seenAt as string) },
      }
    },
  }),
  tool({
    name: 'read_page',
    title: 'Read the documents',
    description: 'The documents about using the Studio. Without a page: the list. Begin with "docs/studio/agents.md": it is short, and names the short page for each kind of work. A long page answers with its headings: ask again with one of them.',
    input: z.object({ page: z.string().max(120).optional().describe('A path from the list, such as "docs/studio/agents.md".'), heading: z.string().max(200).optional().describe('Only the part under this heading.') }),
    example: { page: 'docs/studio/agents.md' },
    output: z.strictObject({
      page: z.string().optional(),
      pages: z.array(z.strictObject({ page: z.string(), title: z.string() })).optional(),
      headings: z.array(z.strictObject({ heading: z.string(), characters: z.number().int() })).optional().describe('The page is long, or has no such heading: ask again with one of these.'),
      text: z.string().optional(),
    }),
    async run(a) {
      if (!a.page) return { pages: pages() }
      const page = pageNamed(a.page)
      if (!page) throw new Refused(`No page "${a.page}" about using the Studio. Call read_page without a page for the list.`)
      return { page, ...readPage(page, a.heading) }
    },
  }),
]
