import { backup, DatabaseSync } from 'node:sqlite'
import { join, resolve, dirname } from 'node:path'
import { mkdirSync, existsSync, readFileSync, statSync, renameSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { ensure, hash, nameOf, objectOf, type Tx } from './db.ts'
import { atomic, createFile, guardPath, home, LocalStore } from './local.ts'
import { KEPT } from './reference-kinds.ts'
import { releaseOf, checkRelease, reconcile } from './release.ts'
import { expire } from './jobs.ts'

const extraFile =
  /^projects\/[a-z0-9][a-z0-9_-]{0,63}\/(annotations\/(notes\.(md|json)|shots\/n\d{8}-\d{6}-[a-z0-9]{3}\.jpg)|backups\/[a-f0-9-]{36}\.json)$/
// The characters' own folders (apps/api/avatar/store), whatever they hold; not a file that is just being written.
const avatarFile = /^projects\/[a-z0-9][a-z0-9_-]{0,63}\/avatars\/(?!.*\.(?:tmp|part)$)[^\\\0]+$/
/** The videos and pictures kept with clips (references.ts). */
const referenceFile = new RegExp(`^projects/[a-z0-9][a-z0-9_-]{0,63}/references/(?:[a-f0-9]{64}\\.json|${KEPT})$`)
const plain = (file: string) => file.split('/').every((part) => part && part !== '.' && part !== '..')
async function flatFiles(s: Tx) {
  const result = new Map<string, string>()
  for (const { id } of await s.all('select id from projects'))
    for (const [part, wanted] of [['annotations', extraFile], ['backups', extraFile], ['avatars', avatarFile], ['references', referenceFile]] as const)
      for (const { name } of await s.files.list(nameOf(id, part))) if (wanted.test(name)) result.set(name, hash(await s.files.get(name)))
  for (const b of await s.all('select * from blobs')) {
    ensure((await s.bytes(b.project, b.hash)).length === b.bytes, 'BAD_BYTES')
    result.set(objectOf(b.project, b.hash), b.hash)
  }
  for (const r of await s.all("select * from releases where status<>'publishing'")) {
    const folder = releaseOf(r.project, r.name, r.version)
    const m = await checkRelease(s, folder, r.hash)
    result.set(folder + '/manifest.json', r.hash)
    for (const f of m.files) result.set(folder + '/' + f.path, f.sha256)
  }
  return result
}
export async function verifyStore(s: Tx) {
  ensure(
    (await s.one('pragma integrity_check')).integrity_check === 'ok' && !(await s.all('pragma foreign_key_check')).length,
    'INTEGRITY_FAILED',
  )
  const tables = [
    'projects',
    'editor_projects',
    'assets',
    'asset_versions',
    'rights',
    'blobs',
    'version_files',
    'dependencies',
    'approvals',
    'releases',
    'release_pins',
    'jobs',
    'notes',
    'qa_runs',
    'audit_events',
    'avatars',
    'avatar_versions',
    'avatar_current',
    'schema_migrations',
  ]
  const counts: Record<string, number> = {}
  for (const t of tables) counts[t] = (await s.one('select count(*) n from ' + t)).n
  return { counts, files: (await flatFiles(s)).size }
}
function fresh(path: string) {
  const target = guardPath(path)
  ensure(!existsSync(target) && !target.startsWith('\\\\'), 'NEW_LOCAL_DIRECTORY_REQUIRED')
  mkdirSync(dirname(target), { recursive: true })
  const stage = target + '.partial-' + randomUUID()
  mkdirSync(stage)
  return { target, stage }
}
export async function snapshot(s: LocalStore, path: string) {
  ensure(!(await s.get("select 1 from releases where status='publishing'")), 'PUBLISH_PENDING')
  const state = await verifyStore(s)
  const { target, stage } = fresh(path)
  const db = join(stage, 'studio.sqlite')
  await backup(s.db, db)
  const files = await flatFiles(s)
  for (const [file, expected] of files) {
    const dest = join(stage, file)
    createFile(dest, await s.files.get(file))
    ensure(hash(readFileSync(dest)) === expected, 'BACKUP_FAILED')
  }
  files.set('studio.sqlite', hash(readFileSync(db)))
  createFile(
    join(stage, 'backup.json'),
    JSON.stringify({ schema: 1, state, files: Object.fromEntries(files) }),
  )
  renameSync(stage, target)
  atomic(join(s.root, 'last-backup.json'), JSON.stringify({ time: Date.now() }))
  return state
}
export async function restore(path: string, to: string) {
  const src = guardPath(path)
  const index = JSON.parse(readFileSync(guardPath(join(src, 'backup.json')), 'utf8'))
  ensure(index.schema === 1 && index.files['studio.sqlite'], 'BAD_BACKUP')
  const { target, stage } = fresh(to)
  for (const [file, expected] of Object.entries(index.files)) {
    ensure(
      file === 'studio.sqlite' ||
        extraFile.test(file) ||
        referenceFile.test(file) ||
        (avatarFile.test(file) && plain(file)) ||
        /^projects\/[a-z0-9_-]+\/(objects\/[a-f0-9]{64}|releases\/[a-z0-9_-]+\/[0-9]+\/[a-z0-9_-]+\.[a-z0-9]+)$/.test(
          file,
        ),
      'BAD_BACKUP_PATH',
    )
    const data = readFileSync(guardPath(join(src, file)))
    ensure(hash(data) === expected, 'BACKUP_CHECKSUM')
    createFile(join(stage, file), data)
  }
  // A pre-directory snapshot checked out at migration 006 gains an empty table when Store opens it.
  // Verify the source schema before allowing exactly that delta.
  const previous = new DatabaseSync(join(stage, 'studio.sqlite'), { readOnly: true })
  try {
    if (
      index.state.counts.schema_migrations === 6 &&
      !Object.hasOwn(index.state.counts, 'editor_projects')
    ) {
      ensure(
        previous.prepare('select max(version) as version from schema_migrations').get()?.version === 6 &&
          !previous.prepare("select 1 from sqlite_master where name='editor_projects'").get(),
        'RESTORE_MISMATCH',
      )
      index.state.counts.editor_projects = 0
      index.state.counts.schema_migrations = 7
    }
  } finally {
    previous.close()
  }
  const s = await LocalStore.open(stage)
  try {
    const check = await verifyStore(s)
    ensure(
      check.files === index.state.files &&
        Object.keys(index.state.counts).length === Object.keys(check.counts).length &&
        Object.entries(check.counts).every(([name, n]) => index.state.counts[name] === n),
      'RESTORE_MISMATCH',
    )
    await s.run("update job_attempts set expires=0 where status='running'")
    await expire(s)
    await reconcile(s)
  } finally {
    await s.close()
  }
  renameSync(stage, target)
  return index.state
}
export async function diagnostics(s: LocalStore) {
  const wal = join(s.root, 'studio.sqlite-wal')
  const stamp = join(s.root, 'last-backup.json')
  const missing = [],
    orphan = []
  for (const { id: p } of await s.all('select id from projects')) {
    const known = new Set((await s.all('select hash from blobs where project=?', p)).map((r) => String(r.hash)))
    const here = new Set((await s.files.list(nameOf(p, 'objects'))).map((f) => f.name.slice(nameOf(p, 'objects').length + 1)))
    for (const h of known) if (!here.has(h)) missing.push([p, h])
    for (const h of here) if (!known.has(h)) orphan.push([p, h])
  }
  return {
    free: await s.files.free(),
    walBytes: existsSync(wal) ? statSync(wal).size : 0,
    lastBackup: existsSync(stamp) ? statSync(stamp).mtime : null,
    expired: (await s.one("select count(*) n from job_attempts where status='running' and expires<=?", Date.now())).n,
    missing,
    orphan,
  }
}
if (import.meta.main) {
  const [cmd, path] = process.argv.slice(2)
  if (cmd === 'restore') console.log(await restore(resolve(path), home()))
  else {
    ensure(existsSync(join(home(), 'studio.sqlite')), 'NO_DATABASE')
    const s = await LocalStore.open()
    try {
      console.log(
        cmd === 'check' ? { ...(await diagnostics(s)), ...(await verifyStore(s)) } : await snapshot(s, resolve(cmd)),
      )
    } finally {
      await s.close()
    }
  }
}
