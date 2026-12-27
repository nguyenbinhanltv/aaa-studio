// Everything of an account in one file it can take away: a .tar, which every computer opens, with each project in a folder
// under its name. It is made while it is sent, a file at a time, so a full account needs no room on the server.
import type { Account } from './account.ts'
import { nameOf, objectOf, type Row } from './db.ts'
import { documentsOf } from './editor.ts'
import type { Person } from './people.ts'
import { STATE } from './registry.ts'

const README = `Everything of your account in AAA Studio.

account.json               who you are here, your plan, the times you had Premium, what you paid, whom you let into your projects, and
                           which projects a program brought here
projects/<name>/
  document.json            the project as you see it in the Studio
  history/                 its older revisions, as far as your plan keeps them
  models/                  your models, every version
  characters/              the characters of the workshop: their files, and the finished ones as VRM
  motions/                 the motion files of the workshop; motions.json says of each who made it, where it is from, its licence
                           and what it may be used for
  notes.json, notes/       the notes and their pictures
  other/                   copies from before a reset, and packages you made
files/                     files that are yours alone
rows/                      the same as the database has it: every table, every row
`
type Say = string | (() => Promise<Buffer>)

/** One entry's head, in the form every tar reads ("ustar"); a long name goes before it in an entry of its own ("pax"). */
function head(name: string, bytes: number, at: number, kind = '0') {
  const b = Buffer.alloc(512), put = (text: string, from: number) => b.write(text, from, 'latin1')
  put(name, 0)
  put('0000644\0' + '0000000\0' + '0000000\0' + bytes.toString(8).padStart(11, '0') + '\0' + Math.floor(at / 1000).toString(8).padStart(11, '0') + '\0' + ' '.repeat(8) + kind, 100)
  put('ustar\x0000', 257)
  put(b.reduce((a, c) => a + c, 0).toString(8).padStart(6, '0') + '\0 ', 148)
  return b
}
const full = (bytes: number) => Buffer.alloc((512 - (bytes % 512)) % 512)
function* entry(name: string, data: Buffer, at: number) {
  // The length of a record counts its own digits.
  const said = ` path=${name}\n`, long = Buffer.byteLength(said)
  let size = long + 1
  while (String(size).length + long !== size) size = String(size).length + long
  const pax = Buffer.from(size + said)
  yield Buffer.concat([head('name', pax.length, at, 'x'), pax, full(pax.length), head(name.replace(/[^\x20-\x7e]/g, '_').slice(0, 99), data.length, at)])
  yield data
  yield full(data.length)
}
/** A name a person gave, as the name of a file on any computer. */
const plain = (name: string) => name.normalize('NFC').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/^[. ]+|[. ]+$/g, '').slice(0, 80) || '_'

export async function* takeAway({ store: s, bucket }: Account, person: Person & { premium?: unknown; sharing?: unknown; payments?: unknown; arrived?: unknown }, now = Date.now()) {
  const names = new Set<string>()
  /** One file of the archive; answers the name it got there. */
  const out = async function* (name: string, what: Say) {
    let free = name
    for (let n = 2; names.has(free.toLowerCase()); n++) free = name.replace(/(\.[a-z0-9]+)?$/i, ` (${n})$1`)
    names.add(free.toLowerCase())
    yield* entry('aaa-studio/' + free, typeof what === 'string' ? Buffer.from(what) : await what(), now)
    return free
  }
  yield* out('README.txt', README)
  yield* out('account.json', JSON.stringify(person, null, 2))
  const named = new Map((await s.all('select project,name from editor_projects')).map((r) => [r.project, r.name]))
  for (const { id: p } of await s.all('select id from projects order by created')) {
    const at = `projects/${plain(named.get(p) ?? p)}/`, object = (h: string) => () => s.files.get(objectOf(p, h))
    const { labels, revisions, assets, finished, characters, files, motions, notes } = await s.look(async (t) => {
      const docs = await documentsOf(t, p), labels = new Map<string, string>()
      for (const r of docs.revisions) for (const m of await docs.models(r)) if (!labels.has(m.id)) labels.set(m.id, m.label)
      return {
        labels,
        revisions: docs.revisions,
        assets: await t.all('select v.asset,v.rev,f.name,f.hash from asset_versions v join version_files f using(tenant,project,asset,rev) where v.project=? order by v.asset,v.rev', p),
        finished: await t.all('select v.avatar,v.version,v.hash,a.name from avatar_versions v join avatars a using(tenant,project,avatar) where v.project=? order by v.avatar,v.version', p),
        characters: await t.all('select id,state,trashed from characters where project=? order by id', p),
        files: await t.all('select character,path,hash from character_files where project=? order by character,path', p),
        motions: await t.all('select name,hash,scope,author,source,licence,trashed from motions where project=? order by seq', p),
        notes: await t.all('select id,body from studio_notes where project=? order by seq', p),
      }
    })
    const names = new Map(finished.map((f) => [f.avatar, f.name]))
    for (const c of characters) names.set(c.id, JSON.parse(c.state || '{}').name ?? names.get(c.id))
    const character = (id: string) => `${at}characters/${plain(String(names.get(id) ?? id))} ${id}/`
    for (const { asset, rev, name, hash } of assets)
      yield* out(asset !== STATE ? `${at}models/${plain(labels.get(asset) ?? asset)} v${rev}.${name.split('.').at(-1)}` : rev === revisions[0] ? at + 'document.json' : `${at}history/${rev}.json`, object(hash))
    for (const { avatar, version, hash } of finished) yield* out(`${character(avatar)}finished v${version}.vrm`, object(hash))
    for (const { id, state } of characters) yield* out(character(id) + 'project.json', state)
    for (const { character: id, path, hash } of files) yield* out(character(id) + path, () => s.files.get(nameOf(p, 'avatars', 'files', hash)))
    const records = []
    for (const { name, hash: sha256, trashed, ...rights } of motions) {
      const file = yield* out(`${at}motions/${plain(name)}.vrma`, () => s.files.get(nameOf(p, 'avatars', 'files', sha256)))
      records.push({ file: file.split('/').at(-1), name, ...rights, sha256, ...(trashed === null ? {} : { takenOut: new Date(Number(trashed)).toISOString() }) })
    }
    if (records.length) yield* out(at + 'motions/motions.json', JSON.stringify(records, null, 2))
    if (notes.length) yield* out(at + 'notes.json', '[' + notes.map((n) => n.body).join(',\n') + ']')
    for (const [folder, as] of [['annotations/shots', 'notes'], ['backups', 'other/before a reset'], ['releases', 'other/packages']])
      for (const f of await s.files.list(nameOf(p, ...folder.split('/')))) yield* out(`${at}${as}/${f.name.slice(nameOf(p, folder).length + 1)}`, () => s.files.get(f.name))
  }
  for (const { name, hash } of await s.all('select name,hash from private_files')) yield* out('files/' + name, () => bucket.get('private/' + hash))
  const tables = await s.all("select c.relname::text name from pg_class c join pg_attribute a on a.attrelid=c.oid and a.attname='tenant' where c.relnamespace='public'::regnamespace and c.relkind='r' order by c.oid")
  for (const { name } of tables) {
    const rows: Row[] = await s.all(`select * from "${name}"`)
    if (rows.length) yield* out(`rows/${name}.json`, JSON.stringify(rows, null, 1))
  }
  yield Buffer.alloc(1024)
}
