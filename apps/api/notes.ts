// The notes the user writes in the Studio, and what is answered on them: one list per project in its private folder,
// AAA_HOME/projects/<id>/annotations (the legacy package: $STUDIO_NOTES_DIR when set), as notes.json, notes.md (the same
// to read, by item) and shots/<id>.jpg (the frame a note was written on). The Studio's server (tools/vite-studio-notes.ts),
// the local API (server.ts) and the command line (tools/studio-note.mjs) keep them here, maybe at the same moment. On the
// server they are rows: notes-rows.ts, which answers to the same Notes.
//
// Nothing but Node: the Vite configuration bundles this file.
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { randomBytes, randomUUID } from 'node:crypto'
import { resolve } from 'node:path'
import { homeDir } from './registry.ts'

/** The Studio's own words for a note's states (apps/studio/notes.ts). */
export const STATUS = { new: 'New', working: 'Being fixed', fixed: 'Fixed, waiting for you', done: 'Done', reopened: 'Reopened' } as const
export type Status = keyof typeof STATUS
export interface Note {
  id: string
  created: string
  updated: string
  status: Status
  text: string
  item: string
  itemName: string
  shot?: string
  reply?: string
  /** What lies under each ring the user drew, from front to back, by the names in the model's file. */
  rings?: { material: string; mesh: string; bone?: string }[][]
  /** Values tried on the item's materials in the Studio, as its file would hold them. */
  tried?: { material: string; setting: string; value: number | string; linear?: number[]; reached: boolean }[]
  /** `by`: who wrote the entry; none for the user, in the Studio. */
  history?: { at: string; status: string; text?: string; by?: string }[]
  [key: string]: unknown
}
export const NOTE_ID = /^n\d{8}-\d{6}-[a-z0-9]{3}$/

// Where a note was written, in the words of its card (whereText() in apps/studio/notes.ts); the code stands beside each
// name, because the files and commands know the thing by its code. The palette stays in notes.json: a project has one.
const STAGE: Record<string, string> = { studio: 'Shared stage: Light', 'neutral-grid:dark': 'Shared stage: Dark' }
const roomOf = (n: any): string | undefined => (n.state?.room ?? n.vfx?.room)?.id
const named = (name: unknown, code: string) => (name ? `${name} (${code})` : code)

function markdown(notes: Note[]) {
  const lines = [
    '# Notes from the Studio',
    '',
    'Written again whenever a note changes. All of it, with the exact place: `notes.json`.',
    'To answer one: `node tools/studio-note.mjs set <id> fixed "what changed, in which file"`.',
    '',
  ]
  const groups = new Map<string, Note[]>()
  for (const n of notes) {
    // A test room's note is the room's, not the item's chosen before.
    const key = roomOf(n) ? 'Test room `' + roomOf(n) + '`' : n.itemName || n.item
    groups.set(key, [...(groups.get(key) ?? []), n])
  }
  for (const [name, list] of groups) {
    lines.push('## ' + name, '')
    for (const n of list) {
      const where = [
        n.clip && named(n.clipName, 'clip `' + n.clip + '`'),
        typeof n.t === 'number' && n.t.toFixed(2) + ' s',
        typeof n.frame === 'number' && `frame ${n.frame} (${n.fps ?? 30} fps)`, // the clip's own rate since Studio v2 L5; 30 before
        typeof n.speed === 'number' && n.speed !== 1 && n.speed + 'x',
        n.backdrop && named(STAGE[String(n.backdrop)], 'stage `' + n.backdrop + '`'),
      ]
        .filter(Boolean)
        .join(' · ')
      lines.push(`### ${n.id} · ${STATUS[n.status] ?? n.status}`, '')
      lines.push(String(n.text).trim(), '')
      if (where) lines.push('- Where: ' + where)
      for (const [first, ...behind] of (n.rings ?? []).filter(Boolean))
        if (first) lines.push('- Ringed: ' + ['material', 'mesh', 'bone'].filter((k) => first[k as 'mesh']).map((k) => `${k} \`${first[k as 'mesh']}\``).join(', ') + (behind.length ? '; behind it ' + behind.map((u) => `\`${u.material}\``).join(', ') : ''))
      for (const v of n.tried ?? []) lines.push(`- Tried: material \`${v.material}\`, \`${v.setting}\` ${v.value}${v.linear ? ` (linear ${v.linear.join(', ')})` : ''}${v.reached ? '' : ', the brightest the file can hold: what was tried is brighter'}`)
      if (n.shot) lines.push(`- Picture: [${n.shot}](${n.shot})`)
      lines.push('- Written: ' + String(n.created).replace('T', ' ').slice(0, 19))
      if (n.reply) lines.push('- Answer: ' + n.reply)
      lines.push('')
    }
  }
  return lines.join('\n')
}

/** Whole or not at all: whoever reads meanwhile gets the file before. */
function replace(file: string, data: string | Buffer) {
  const next = `${file}.${randomUUID()}.tmp`
  writeFileSync(next, data)
  renameSync(next, file)
}

export interface Notes {
  load(): Promise<Note[]>
  /** Read, change and write as one step: whoever does the same at that moment waits, and nothing is lost. */
  change<T>(edit: (notes: Note[]) => T): Promise<T>
  /** The picture a note was written on, or undefined. */
  picture(note: string): Promise<Buffer | undefined>
  /** The name it has in the note from now on. */
  keepPicture(note: string, jpeg: Buffer): Promise<string>
}
export function notesStore(id: string, legacy = false, home = homeDir()): Notes & { dir: string } {
  if (!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(id)) throw Error('Invalid project')
  const dir = resolve((legacy && process.env.STUDIO_NOTES_DIR) || resolve(home, 'projects', id, 'annotations'))
  const shots = resolve(dir, 'shots')
  const file = resolve(dir, 'notes.json')
  const lock = resolve(dir, 'notes.lock')

  function load(): Note[] {
    if (!existsSync(file)) return []
    const notes = JSON.parse(readFileSync(file, 'utf8'))
    if (!Array.isArray(notes)) throw Error('Invalid annotations')
    return notes
  }
  /** Another program that does the same waits its turn, some milliseconds. */
  function change<T>(edit: (notes: Note[]) => T): T {
    mkdirSync(shots, { recursive: true })
    for (const end = Date.now() + 5000; ; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10)) {
      try {
        closeSync(openSync(lock, 'wx'))
        break
      } catch (e) {
        if (Date.now() > end) throw e
        // Left by a program that was stopped in the middle.
        const since = statSync(lock, { throwIfNoEntry: false })?.mtimeMs
        if (since && Date.now() - since > 2000) rmSync(lock, { force: true })
      }
    }
    try {
      const notes = load()
      const out = edit(notes)
      replace(file, JSON.stringify(notes, null, 2))
      replace(resolve(dir, 'notes.md'), markdown(notes))
      return out
    } finally {
      rmSync(lock, { force: true })
    }
  }
  return {
    dir,
    load: async () => load(),
    change: async (edit) => change(edit),
    async picture(note) {
      const at = resolve(shots, note + '.jpg')
      return NOTE_ID.test(note) && existsSync(at) ? readFileSync(at) : undefined
    },
    async keepPicture(note, jpeg) {
      mkdirSync(shots, { recursive: true })
      replace(resolve(shots, note + '.jpg'), jpeg) // the one before may be on its way to the Studio online
      return `shots/${note}.jpg`
    },
  }
}

/** What can be written on, as the project's contents name it. */
export interface Listed {
  id: string
  name: string
  clips?: { name: string; label?: string; fps: number }[]
}
/** Where a note stands, from the ids alone; undefined when the list has no such item, or the item no such clip. */
export function placeOf(items: Listed[], { item, clip, frame, fps = 30 }: { item: string; clip?: string; frame?: number; fps?: number }) {
  const found = items.find((i) => i.id === item)
  const listed = found?.clips?.find((c) => c.name === clip)
  if (!found || (clip && found.clips?.length && !listed)) return undefined
  const rate = listed?.fps ?? fps
  return {
    item,
    itemName: found.name,
    ...(clip && { clip, ...(listed?.label && { clipName: listed.label }), ...(frame !== undefined && { frame, fps: rate, t: frame / rate }) }),
  }
}
/** `all`: the notes there are. Two of the same second may draw the same three signs, so it draws until the name is new. */
export function newNote(place: NonNullable<ReturnType<typeof placeOf>>, text: string, by: string, all: Note[]): Note {
  const at = new Date().toISOString(), digits = at.replace(/\D/g, '')
  let id: string
  do id = `n${digits.slice(0, 8)}-${digits.slice(8, 14)}-${randomBytes(2).toString('hex').slice(0, 3)}`
  while (all.some((n) => n.id === id))
  return { id, created: at, updated: at, status: 'new', text, ...place, history: [{ at, status: 'new', by }] }
}
type Entry = NonNullable<Note['history']>[number]
/** What was written on a note, one from another program without a history too. */
export const historyOf = (n: Note): Entry[] => (n.history?.length ? n.history : [{ at: n.created, status: 'new' }])
const ms = (at: string) => Date.parse(at) || 0
/** The time of what is written on a note now: the server's, or 1 ms after the last there is where a clock that was ahead wrote
 *  that. So the entries of every copy stand in the order of their times, and joinNotes() needs nothing else. */
const timeOn = (n: Note) => new Date(Math.max(Date.now(), ...[n.updated, ...historyOf(n).map((e) => e.at)].map((at) => ms(at) + 1))).toISOString()
/** An entry on a note: a new state, an answer, or both. */
export function answerNote(n: Note, by: string, status: Status = n.status, text?: string) {
  const at = timeOn(n)
  n.history = [...(n.history ?? [{ at: n.created, status: 'new' }]), { at, status, text: text || undefined, by }]
  n.status = status
  n.updated = at
  if (text) n.reply = text
  return n
}
const STATES = Object.keys(STATUS)
/** Two copies of one note, which were written on in two places: every entry of both, once, in the order of time, and those of
 *  one time in the order of their content, so it ends the same whichever copy is here. The words are those of the copy that was
 *  changed last (of two at one time, those that come later in the alphabet), and so is all the rest. What opened the note again
 *  is no answer to it. */
export function joinNotes(a: Note, b: Note): Note {
  const [old, last] = a.updated > b.updated || (a.updated === b.updated && a.text > b.text) ? [b, a] : [a, b], entries = new Map<string, Entry>()
  for (const n of [old, last]) for (const e of historyOf(n)) entries.set(JSON.stringify([e.at, e.status, e.text ?? null, e.by ?? null]), e)
  const history = [...entries].sort(([k, x], [l, y]) => ms(x.at) - ms(y.at) || STATES.indexOf(x.status) - STATES.indexOf(y.status) || (k < l ? -1 : 1)).map(([, e]) => e)
  const answer = history.findLast((e) => e.by && e.text && e.status !== 'reopened')
  const out: Note = { ...old, ...last, history, status: (history.at(-1)!.status in STATUS ? history.at(-1)!.status : last.status) as Status }
  if (answer) out.reply = answer.text
  return out
}
/** The last presses that pages sent, by the page's own time of each, and the time under which each was written here. A browser
 *  sends a save again by itself when the connection broke before the answer: that one has the same time of the page, and a
 *  second press never has. It is not kept on the note: a server of an older version takes no entry with a field it does not know. */
const written = new Map<string, string>()
/** What a page sends: its own copy of a note with what the user just did. It may not know the last answers: every stored entry
 *  stays as it is, its name too, and what is new in the page's copy comes after them, at the server's time. So the state is the
 *  one the user pressed. An answer stays the note's `reply` until another one comes. What a save brings a second time is there. */
export function saveNote(stored: Note, page: Note): Note {
  const said = (e: Entry) => JSON.stringify([e.at, e.status, e.text ?? null]), sent = page.history ?? []
  const was = historyOf(stored), known = new Set(was.map(said)), knows = new Set(sent.map(said))
  const fresh = sent.filter((e) => !known.has(said(e)))
  const press = (e: Entry) => JSON.stringify([stored.id, e.at, e.status])
  const twice = (e: Entry) => was.some((x) => x.at === written.get(press(e)) && x.status === e.status && (x.text || '') === (e.text || ''))
  const more = fresh.filter((e) => !twice(e))
  if (fresh.length && !more.length) return stored
  const out: Note = { ...stored, ...page, history: was, updated: stored.updated }
  for (const e of more) {
    out.updated = timeOn(out)
    out.history = [...out.history!, { ...e, at: out.updated }]
    if (ms(e.at)) written.set(press(e), out.updated) // one without a time of its own could be any press
    if (written.size > 1000) written.delete(written.keys().next().value!)
    if (e.status in STATUS) out.status = e.status as Status
  }
  const there = stored.text.split('\n\n'), here = page.text.split('\n\n')
  if (more.length) {
    out.reply = more.findLast((e) => e.by && e.text)?.text ?? stored.reply
    // The words only ever get a paragraph at their end (setStatus() in apps/studio/notes.ts): what the page put there goes
    // behind what another window did.
    const from = here.findIndex((words, i) => words !== there[i])
    out.text = [...there, ...(from < 0 ? [] : here.slice(from))].join('\n\n')
    return out
  }
  // Nothing new: a card that was sent again, with the words as they are now, or a program that sets a state without an entry.
  // From a copy that is older than the note, or does not know all that is on it, the state and the answer are not taken, nor
  // are words that only lack what came since.
  if ((page.updated && ms(page.updated) < ms(stored.updated)) || (page.history && stored.history?.some((e) => !knows.has(said(e))))) {
    out.status = stored.status
    out.reply = stored.reply
    if (here.every((words) => there.includes(words))) out.text = stored.text
  }
  out.updated = timeOn(stored)
  return out
}
/** A note with who wrote each entry: the Studio's own carry no name, for only the user writes there. */
export const signed = (n: Note) => ({ ...n, history: (n.history ?? [{ at: n.created, status: 'new' }]).map((e) => ({ ...e, by: e.by ?? 'user' })) })
