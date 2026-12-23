// Read, write and answer the notes of the Studio from the command line.
//   node tools/studio-note.mjs list [status]
//   node tools/studio-note.mjs add <item> "what needs doing" [--clip <name> [--frame <n>]]
//   node tools/studio-note.mjs set <id> <new|working|fixed|done|reopened> ["what changed, where"]
//   --project <id> (or AAA_PROJECT)  the project, as in every tool (tools/project-cli.mjs)
//   --at <address> (or STUDIO)       ask the Studio running there, whichever store it has; without it, the store in AAA_HOME
//   --by <name>                      who writes ("agent"); the note keeps it
// Items and clips are named by id, as `/?item=…&clip=…` does; a shipped project's stand in its catalog/contents.json.
import { parseArgs } from 'node:util'
import { STATUS, answerNote, newNote, notesStore, placeOf } from '../apps/api/notes.ts'
import { packageContents } from '../apps/api/registry.ts'
import { cliProject, orExit, projectArg } from './project-cli.mjs'

const stop = (why) => (console.error('studio-note: ' + why), process.exit(1))
const usage = () => stop(`list [status] | add <item> "text" [--clip <name> [--frame <n>]] | set <id> <${Object.keys(STATUS).join('|')}> ["text"]; each with [--project <id>] [--at <address>] [--by <name>]`)
const { id: picked, rest } = orExit(() => projectArg())
let given
try {
  given = parseArgs({ args: rest, allowPositionals: true, options: { at: { type: 'string', default: process.env.STUDIO }, by: { type: 'string', default: 'agent' }, clip: { type: 'string' }, frame: { type: 'string' } } })
} catch {
  usage()
}
const { values: opt, positionals: [cmd = 'list', id, ...words] } = given
const by = opt.by.trim()
if (!by || by.length > 80) usage()

/** The notes in the store, or those of the Studio at an address. */
function open() {
  if (!opt.at) {
    const p = orExit(() => cliProject({ tool: 'studio-note', fallback: 'legacy', local: true, env: picked ? { ...process.env, AAA_PROJECT: picked } : process.env, args: [] }))
    const store = notesStore(p.id, p.package?.legacy === true)
    return { project: p.id, load: store.load, change: async (edit) => store.change(edit) }
  }
  const project = picked ?? process.env.AAA_PROJECT ?? stop('name a project with --project <id> or AAA_PROJECT')
  const url = new URL(`/__studio/projects/${encodeURIComponent(project)}/notes`, opt.at)
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) stop('only a Studio on this computer: ' + url.hostname)
  const ask = async (note) => {
    const r = await fetch(url, note && { method: 'POST', headers: { 'X-Studio': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ note }) }).catch(() => stop(`nothing answers at ${url.origin}: start the Studio with npm run dev, or leave --at and STUDIO out`))
    const said = await r.json().catch(() => ({}))
    return r.ok ? said : stop(said.message ?? said.error ?? `${r.status} from ${url.origin}`)
  }
  return {
    project,
    load: () => ask(),
    async change(edit) {
      const notes = await ask()
      const note = edit(notes)
      return note && ask(note)
    },
  }
}
const notes = open()

if (cmd === 'list') {
  if (id && !(id in STATUS)) usage()
  for (const n of await notes.load())
    if (!id || n.status === id) {
      const at = [n.itemName, n.clip, typeof n.frame === 'number' && `frame ${n.frame}`].filter(Boolean).join(' · ')
      console.log(`${n.id}  [${STATUS[n.status] ?? n.status}]  ${at}\n    ${String(n.text).replace(/\n/g, '\n    ')}`)
    }
} else if (cmd === 'add') {
  const text = words.join(' ').trim(), frame = opt.frame === undefined ? undefined : Number(opt.frame)
  if (!id || !text || (frame !== undefined && !(opt.clip && Number.isInteger(frame) && frame >= 0))) usage()
  // A model, a finished character or a project made in the Studio: only its store knows them.
  const items = packageContents(notes.project)?.items
  const place = placeOf(items && !/^(model|avatar|skill):/.test(id) ? items : [{ id, name: id }], { item: id, clip: opt.clip, frame })
  if (!place) stop(`no item "${id}"${opt.clip ? ` with a clip "${opt.clip}"` : ''} in ${notes.project}: projects/${notes.project}/catalog/contents.json lists them`)
  const note = await notes.change((all) => (all.push(newNote(place, text, by)), all.at(-1)))
  console.log(note.id)
} else if (cmd === 'set') {
  const [status, ...reply] = words
  if (!id || !(status in STATUS)) usage()
  const note = await notes.change((all) => {
    const n = all.find((x) => x.id === id)
    return n && answerNote(n, by, status, reply.join(' ').trim())
  })
  if (!note) stop(`no note ${id} in ${notes.project}`)
  console.log(`${id} -> ${STATUS[status]}`)
} else usage()
