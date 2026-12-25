// The notes people write in the Studio, on the server: a row each (postgres/002-workshop.sql), their pictures in the
// account's files. On a person's computer they are the folder of notes.ts, which says what both answer to.
import { nameOf, type Files, type Store, type Tx } from './db.ts'
import { NOTE_ID, notesStore, type Note, type Notes } from './notes.ts'
import { legacyProject } from './packages.ts'

/** `s`: the store, or an open transaction, in which nothing but the rows can be written. */
export function rowNotes(s: Store, p: string): Notes
export function rowNotes(s: Tx, p: string): Pick<Notes, 'load' | 'change'>
export function rowNotes(s: Store | Tx, p: string): Notes {
  const shot = (note: string) => nameOf(p, 'annotations', 'shots', note + '.jpg')
  const rows = 'select id,body from studio_notes where project=? order by seq'
  return {
    load: async () => (await s.all(rows, p)).map((r) => JSON.parse(r.body)),
    change: (edit) =>
      s.tx(async (t) => {
        const before = new Map((await t.all(rows, p)).map((r) => [String(r.id), String(r.body)]))
        const notes = [...before.values()].map((body) => JSON.parse(body) as Note)
        const out = edit(notes)
        await t.run('insert into projects values(?,?) on conflict do nothing', p, Date.now())
        for (const n of notes) {
          const body = JSON.stringify(n)
          if (!before.has(n.id)) await t.run('insert into studio_notes(project,id,body) values(?,?,?)', p, n.id, body)
          else if (before.get(n.id) !== body) await t.run('update studio_notes set body=? where project=? and id=?', body, p, n.id)
          before.delete(n.id)
        }
        for (const gone of before.keys()) await t.run('delete from studio_notes where project=? and id=?', p, gone)
        return out
      }),
    async picture(note) {
      return NOTE_ID.test(note) && (await s.files.has(shot(note))) ? s.files.get(shot(note)) : undefined
    },
    async keepPicture(note, jpeg) {
      await (s.files as Files).put(shot(note), jpeg)
      return `shots/${note}.jpg`
    },
  }
}
/** The notes of a project where its store keeps them: in rows on a server, in a file on this computer. */
export const notesOn = (s: Store, project: string): Notes => {
  const root = s.folder('')
  return root === undefined ? rowNotes(s, project) : notesStore(project, project === legacyProject(), root)
}
