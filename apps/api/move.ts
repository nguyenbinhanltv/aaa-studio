// A store of folders moves to an account on the server (docs/planning/hosted-accounts.md, "Moving the user's hosted store").
//
//   node apps/api/move.ts import  <snapshot> [<private folder>]   then compares by itself
//   node apps/api/move.ts compare <snapshot> [<private folder>]
//
// The snapshot is one of backup.ts; the live store is never read. It is restored into a temporary folder first, which checks
// every file of it. The private folder holds files that are in no build, laid out as in public/ (AAA_PRIVATE); each has to
// be the one a project's catalogue means. The environment says where to (serversOf in account.ts) and to whom (AAA_ACCOUNT),
// signed in as the tables' owner, who may move the counters on.
//
// What a store holds is written down in one form for both kinds ("Held"). The import writes the folder's to the server; the
// comparison reads the server's back, every file from the bucket, and looks for differences.
import { existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { accountOn, homeOn, privateOf, serversOf } from './account.ts'
import { Bucket } from './bucket.ts'
import { restore } from './backup.ts'
import { hash, nameOf, type Row, type Tx, type Value } from './db.ts'
import type { Home } from './home.ts'
import { LocalStore } from './local.ts'
import { motionsIn } from './motions.ts'
import { notesStore } from './notes.ts'
import { connect, ServerStore } from './postgres.ts'

interface File {
  hash: string
  read(): Promise<Buffer>
}
/** Everything a store holds: the rows by table, in the order the tables need each other, and the files by the server's name. */
export interface Held {
  rows: Map<string, Row[]>
  files: Map<string, File>
}
/** Tables only the server has; on a computer these are folders. */
const FOLDERS = ['characters', 'character_files', 'workshop_papers', 'motions', 'studio_notes', 'private_files']
/** Lists in the order they were made, by the column that says it. The number itself is each store's own, and not compared. */
const ORDER: Record<string, string> = { motions: 'seq', studio_notes: 'seq', jobs: 'rowid', editor_projects: 'rowid' }
/** When a file was written: a snapshot does not keep it, so it is the hour of the restore. A character says itself when it was saved. */
const TIMES: Record<string, string> = { characters: 'updated', character_files: 'written' }
/** What a project that comes with the Studio writes when it is opened for the first time, on whichever side that is. */
const OPENED = ['project_profiles', 'move_contracts']
const STATES: Record<string, string> = { 'project.json': 'state', 'project.prev.json': 'previous', 'project.request.json': 'base' }
const CHARACTER = /^(\.trash\/)?(c_[0-9a-z]{8})(?:-(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d))?\/(.+)$/

/** What the folder's store holds, in the server's form. A file it does not know stops the move: nothing is left behind unsaid. */
export async function heldInFolder(s: LocalStore, own = new Map<string, string>()): Promise<Held> {
  const rows = new Map<string, Row[]>(), files = new Map<string, File>()
  const tables = await s.all("select name from sqlite_master where type='table' and name not like 'sqlite_%' and name<>'schema_migrations' order by rowid")
  for (const { name } of tables) rows.set(name, await s.all(`select * from ${name} order by rowid`))
  for (const table of FOLDERS) rows.set(table, [])
  const add = (table: string, row: Row) => rows.get(table)!.push(row)
  /** A file, under the name the server gives it. */
  const keep = async (from: string, as: (hash: string) => string) => {
    const h = hash(await s.files.get(from))
    files.set(as(h), { hash: h, read: () => s.files.get(from) })
    return h
  }
  for (const { id: project } of await s.all('select id from projects')) {
    const folder = 'projects/' + project + '/'
    const byContent = (h: string) => nameOf(project, 'avatars', 'files', h)
    const characters = new Map<string, Row>()
    let requests: { current?: { stage: string; characterId: string; wizard?: unknown } | null; back?: unknown } | undefined
    for (const { name, bytes, at } of (await s.files.list('projects/' + project)).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const rest = name.slice(folder.length)
      const workshop = rest.startsWith('avatars/') ? rest.slice('avatars/'.length) : ''
      const found = CHARACTER.exec(workshop)
      if (/^(?:objects\/[a-f0-9]{64}|backups\/[a-f0-9-]{36}\.json|published\.json|pictures\/[a-f0-9]{64}|releases\/.+|annotations\/shots\/[^/]+\.jpg)$/.test(rest)) await keep(name, () => name)
      else if (rest === 'annotations/notes.json') {
        for (const n of await notesStore(project, false, s.root).load()) add('studio_notes', { project, id: n.id, body: JSON.stringify(n) })
      } else if (found && !!found[1] === !!found[3]) {
        const [, bin, id, y, month, d, h, min, sec, path] = found
        const trashed = bin ? Date.UTC(+y, +month - 1, +d, +h, +min, +sec) : null
        const row = characters.get(id) ?? { project, id, state: '', previous: null, base: null, updated: 0, trashed }
        if (row.trashed !== trashed) throw Error(`${project}: the character ${id} is there twice, and the server keeps one`)
        characters.set(id, row)
        if (STATES[path]) row[STATES[path]] = (await s.files.get(name)).toString()
        if (path === 'project.json') row.updated = Math.round(at)
        // Of an exchange that was stopped (avatar/store/folders.mjs); no job runs then, so no state from before one goes along.
        if (!STATES[path] && path !== 'project.json.lock' && path !== 'project.aside.json') add('character_files', { project, character: id, path, hash: await keep(name, byContent), bytes, written: Math.round(at) })
      } else if (workshop === 'settings.json') add('workshop_papers', { project, name: workshop, body: (await s.files.get(name)).toString() })
      else if (workshop === 'request.json') requests = JSON.parse((await s.files.get(name)).toString()) as typeof requests
      else if (workshop === 'motions/motions.json') {
        const list = motionsIn((await s.files.get(name)).toString())
        if (!list) throw Error('The list of motions cannot be read: ' + name)
        for (const m of list) {
          const file = folder + `avatars/motions/${m.id}.vrma`, h = await keep(file, byContent)
          if (m.sha256 && m.sha256 !== h) throw Error('CHECKSUM_FAILED: ' + file)
          add('motions', { project, id: m.id, name: m.name, hash: h, bytes: (await s.files.get(file)).length, created: m.createdAt, ...m.rights, trashed: m.takenOut ? Date.parse(m.takenOut) : null })
        }
      } else if (rest === 'annotations/notes.md' || /^motions\/[^/]+\.vrma$/.test(workshop) || /^\.new-[0-9a-f]{8}\//.test(workshop)) {
        // Written from the notes; counted with the list of motions; a character that never came to be.
      } else if (workshop.startsWith('wizard/')) {
        // Private references, comparisons, decisions and scratch folders belong to this computer.
      } else if (rest.startsWith('references/')) {
        // The videos kept with clips stay on this computer (references.ts).
      } else throw Error('A file this program does not know: ' + name)
    }
    // No agent works in an account: the state from before a character's last job stays behind, unless the job goes on.
    if (requests?.current?.wizard) requests.current = null
    const { back: _, ...papers } = requests ?? {}, running = papers.current && ['lock', 'run'].includes(papers.current.stage) ? papers.current.characterId : undefined
    if (requests) add('workshop_papers', { project, name: 'request.json', body: JSON.stringify(papers, null, 2) })
    for (const row of characters.values()) add('characters', { ...row, base: row.id === running ? row.base : null })
  }
  for (const [name, path] of own) {
    const data = readFileSync(path), h = hash(data)
    files.set(privateOf(h), { hash: h, read: async () => data })
    add('private_files', { name, hash: h, bytes: data.length })
  }
  return { rows, files }
}

/** The same of an account on the server, with files that no row names too. */
export async function heldOnServer(s: ServerStore, tables: Iterable<string>): Promise<Held> {
  const rows = new Map<string, Row[]>(), files = new Map<string, File>()
  await s.look(async (t) => {
    for (const table of tables) {
      const all = await t.all(`select * from ${table}${ORDER[table] ? ' order by ' + ORDER[table] : ''}`)
      if (ORDER[table] === 'seq') for (const r of all) delete r.seq
      rows.set(table, all)
    }
  })
  const folders = [...rows.get('projects')!.map((p) => 'projects/' + p.id), 'private']
  const names = (await Promise.all(folders.map((f) => s.files.list(f)))).flat().map((f) => f.name)
  await each(names, async (name) => void files.set(name, { hash: hash(await s.files.get(name)), read: () => s.files.get(name) }))
  return { rows, files }
}

/** Several at once: most of the time is spent waiting for the other side. */
async function each<T>(all: Iterable<T>, work: (one: T) => Promise<void>, lanes = 8) {
  const left = [...all]
  const lane = async () => {
    while (left.length) await work(left.shift()!)
  }
  await Promise.all(Array.from({ length: lanes }, lane))
}

const ROWS = 200
/** Write it all to an empty account: the files first, each checked against its SHA-256 by the server, then every row in one
 *  transaction. Stopped in the middle it leaves files and no row, and is simply started again. */
export async function put(held: Held, to: ServerStore) {
  await each(held.files, async ([name, file]) => {
    const data = await file.read()
    if (hash(data) !== file.hash) throw Error('CHECKSUM_FAILED: ' + name)
    await to.files.put(name, data)
  })
  await to.tx(async (t) => {
    if (await t.get('select 1 from projects')) throw Error('The account is not empty')
    await writeRows(t, held.rows)
  })
}
/** Tables in the order they need each other. */
export async function writeRows(t: Tx, all: Map<string, Row[]>) {
  for (const [table, rows] of all) {
    for (let at = 0; at < rows.length; at += ROWS) {
      const some = rows.slice(at, at + ROWS), columns = Object.keys(some[0])
      const values = some.map(() => `(${columns.map(() => '?').join(',')})`).join(',')
      await t.run(`insert into ${table}(${columns.join(',')}) overriding system value values ${values}`, ...some.flatMap((r) => columns.map((c) => r[c] as Value)))
    }
    // The numbers that came along are taken: the next one is above them.
    const counter = `pg_get_serial_sequence('${table}','seq')`
    if (rows.length && 'seq' in rows[0]) await t.get(`select setval(${counter},greatest(nextval(${counter}),cast(? as bigint)))`, Math.max(...rows.map((r) => Number(r.seq))))
  }
}

const line = (r: Row, without?: string) => JSON.stringify(Object.entries(r).filter(([k]) => k !== without).sort(([a], [b]) => (a < b ? -1 : 1)))
/** What is not the same, in words; nothing when all of it is. */
export function differences(from: Held, to: Held) {
  const out: string[] = []
  for (const [table, rows] of from.rows) {
    const theirs = (to.rows.get(table) ?? []).filter((r) => !OPENED.includes(table) || rows.some((h) => h.project === r.project))
    const [here, there] = [rows, theirs].map((all) => all.map((r) => line(r, TIMES[table])))
    if (!ORDER[table]) for (const all of [here, there]) all.sort()
    if (here.length !== there.length) out.push(`${table}: ${here.length} rows, ${there.length} on the server`)
    const other = here.find((l, i) => l !== there[i])
    if (other) out.push(`${table}: a row is not the same: ${other.slice(0, 200)}`)
  }
  for (const [name, { hash }] of from.files) {
    const there = to.files.get(name)
    if (there?.hash !== hash) out.push((there ? 'other bytes on the server: ' : 'not on the server: ') + name)
  }
  return out
}

/** The answers the Studio's page gets for what it reads of every project. */
async function answers(home: Home, projects: string[]) {
  const out = new Map<string, unknown>([['the list of projects', await home.projects()]])
  for (const p of projects) {
    const ask = async (what: string, input?: unknown) => {
      const said = (await home.editor(input, p, undefined)) as Record<string, any>
      out.set(`${what} of ${p}`, said)
      return said
    }
    const { state } = await ask('the document')
    const { characters } = await ask('the characters', { action: 'characters' })
    const { deleted } = await ask('the deleted models', { action: 'deleted' })
    for (const { id, rev } of [...state.models, ...characters, ...deleted]) {
      await ask(`the versions of ${id}`, { action: 'versions', id })
      const { hash, bytes } = await home.model(p, id, rev)
      out.set(`the file of ${id} of ${p}`, { hash, bytes })
    }
    out.set(`the notes of ${p}`, await home.notes(p, false).load())
  }
  return out
}
/** Rows, files and answers of the two. */
export async function compare(from: LocalStore, to: ServerStore, own?: Map<string, string>) {
  const here = await heldInFolder(from, own)
  const there = await heldOnServer(to, here.rows.keys())
  const wrong = differences(here, there)
  const projects = here.rows.get('projects')!.map((r) => String(r.id))
  const folder = homeOn(from, (p) => notesStore(p, false, from.root), (p) => join(from.root, 'projects', p, 'avatars'))
  const old = await answers(folder, projects)
  const now = wrong.length ? undefined : await answers(accountOn(to), projects)
  for (const [what, said] of old) if (now && !isDeepStrictEqual(said, now.get(what))) wrong.push('another answer: ' + what)
  return {
    wrong,
    rows: Object.fromEntries([...here.rows].filter(([, r]) => r.length).map(([table, r]) => [table, r.length])),
    files: here.files.size,
    answers: old.size,
    /** Files on the server that this store does not have: from a run that was stopped, or saved there since. */
    more: [...there.files.keys()].filter((name) => !here.files.has(name)).length,
  }
}

/** The files of a private folder that a catalogue means, by the address they are asked for under. */
export function privateIn(folder: string, projects = 'projects') {
  const own = new Map<string, string>()
  for (const id of readdirSync(projects)) {
    const [sources, assets] = ['sources.json', 'assets.json'].map((f) => join(projects, id, 'catalog', f)).map((f) => existsSync(f) && JSON.parse(readFileSync(f, 'utf8')))
    for (const source of (sources && assets && sources.optional) || []) {
      const name = source.replace(/^public\//, ''), path = join(folder, name)
      if (!existsSync(path)) throw Error('The private folder does not have ' + name)
      if (hash(readFileSync(path)) !== assets.assets.find((a: { source: string }) => a.source === source)?.sha256) throw Error("Its SHA-256 is not the catalogue's: " + name)
      own.set(name, path)
    }
  }
  return own
}

if (import.meta.main) {
  const [cmd, snapshot, folder] = process.argv.slice(2)
  if (!['import', 'compare'].includes(cmd) || !snapshot) throw Error('node apps/api/move.ts import|compare <snapshot> [<private folder>]')
  const at = serversOf(), tenant = process.env.AAA_ACCOUNT ?? ''
  const own = folder ? privateIn(resolve(folder)) : undefined
  const tmp = mkdtempSync(join(realpathSync(tmpdir()), 'aaa-move-')), pool = connect(at.database, 2)
  try {
    const to = new ServerStore(pool, tenant, new Bucket(at.bucket, tenant))
    await restore(resolve(snapshot), join(tmp, 'store'))
    const from = await LocalStore.open(join(tmp, 'store'))
    try {
      if (cmd === 'import' && (await to.get('select 1 from projects'))) console.log('the account has projects: nothing is written, only compared')
      else if (cmd === 'import') await put(await heldInFolder(from, own), to)
      const { wrong, ...told } = await compare(from, to, own)
      console.log(told)
      for (const w of wrong) console.error('DIFFERENT ' + w)
      console.log(wrong.length ? `${wrong.length} differences` : 'the same')
      if (wrong.length) process.exitCode = 1
    } finally {
      await from.close()
    }
  } finally {
    await pool.end()
    rmSync(tmp, { recursive: true, force: true })
  }
}
