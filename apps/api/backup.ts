import { backup, DatabaseSync } from 'node:sqlite'
import { join, relative, resolve, dirname } from 'node:path'
import { mkdirSync, existsSync, readFileSync, readdirSync, statSync, statfsSync, renameSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { Store, createFile, ensure, guardPath, hash, home, atomic } from './db.ts'
import { releaseDir, checkRelease, reconcile } from './release.ts'
import { expire } from './jobs.ts'

const extraFile =
  /^projects\/[a-z0-9][a-z0-9_-]{0,63}\/(annotations\/(notes\.(md|json)|shots\/n\d{8}-\d{6}-[a-z0-9]{3}\.jpg)|backups\/[a-f0-9-]{36}\.json)$/
// The characters' own folders (apps/api/avatar/store), whatever they hold; not a file that is just being written.
const avatarFile = /^projects\/[a-z0-9][a-z0-9_-]{0,63}\/avatars\/(?!.*\.(?:tmp|part)$)[^\\\0]+$/
const plain = (file: string) => file.split('/').every((part) => part && part !== '.' && part !== '..')
function flatFiles(s: Store) {
  const result = new Map<string, string>()
  for (const { id } of s.all('select id from projects')) {
    for (const part of ['annotations', 'annotations/shots', 'backups']) {
      const dir = s.file(id, part)
      if (!existsSync(dir)) continue
      for (const name of readdirSync(dir)) {
        const key = 'projects/' + id + '/' + part + '/' + name
        if (extraFile.test(key)) result.set(key, hash(readFileSync(s.file(id, part, name))))
      }
    }
    const avatars = s.file(id, 'avatars')
    if (existsSync(avatars))
      for (const e of readdirSync(avatars, { recursive: true, withFileTypes: true })) {
        const path = join(e.parentPath, e.name)
        const key = relative(s.root, path).replaceAll('\\', '/')
        if (e.isFile() && avatarFile.test(key)) result.set(key, hash(readFileSync(guardPath(path))))
      }
  }
  for (const b of s.all('select * from blobs')) {
    ensure(s.bytes(b.project, b.hash).length === b.bytes, 'BAD_BYTES')
    result.set('projects/' + b.project + '/objects/' + b.hash, b.hash)
  }
  for (const r of s.all("select * from releases where status<>'publishing'")) {
    const dir = releaseDir(s, r.project, r.name, r.version)
    const m = checkRelease(dir, r.hash)
    const prefix = 'projects/' + r.project + '/releases/' + r.name + '/' + r.version + '/'
    result.set(prefix + 'manifest.json', r.hash)
    for (const f of m.files) result.set(prefix + f.path, f.sha256)
  }
  return result
}
export function verifyStore(s: Store) {
  ensure(
    s.one('pragma integrity_check').integrity_check === 'ok' && !s.all('pragma foreign_key_check').length,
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
  const counts = Object.fromEntries(tables.map((t) => [t, s.one('select count(*) n from ' + t).n]))
  const files = flatFiles(s)
  return { counts, files: files.size }
}
function fresh(path: string) {
  const target = guardPath(path)
  ensure(!existsSync(target) && !target.startsWith('\\\\'), 'NEW_LOCAL_DIRECTORY_REQUIRED')
  mkdirSync(dirname(target), { recursive: true })
  const stage = target + '.partial-' + randomUUID()
  mkdirSync(stage)
  return { target, stage }
}
export async function snapshot(s: Store, path: string) {
  ensure(!s.get("select 1 from releases where status='publishing'"), 'PUBLISH_PENDING')
  const state = verifyStore(s)
  const { target, stage } = fresh(path)
  const db = join(stage, 'studio.sqlite')
  await backup(s.db, db)
  const files = flatFiles(s)
  for (const [file, expected] of files) {
    const dest = join(stage, file)
    createFile(dest, readFileSync(guardPath(join(s.root, file))))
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
export function restore(path: string, to: string) {
  const src = guardPath(path)
  const index = JSON.parse(readFileSync(guardPath(join(src, 'backup.json')), 'utf8'))
  ensure(index.schema === 1 && index.files['studio.sqlite'], 'BAD_BACKUP')
  const { target, stage } = fresh(to)
  for (const [file, expected] of Object.entries(index.files)) {
    ensure(
      file === 'studio.sqlite' ||
        extraFile.test(file) ||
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
  const s = new Store(stage)
  try {
    const check = verifyStore(s)
    ensure(
      check.files === index.state.files &&
        Object.keys(index.state.counts).length === Object.keys(check.counts).length &&
        Object.entries(check.counts).every(([name, n]) => index.state.counts[name] === n),
      'RESTORE_MISMATCH',
    )
    s.run("update job_attempts set expires=0 where status='running'")
    expire(s)
    reconcile(s)
  } finally {
    s.close()
  }
  renameSync(stage, target)
  return index.state
}
export function diagnostics(s: Store) {
  const disk = statfsSync(s.root)
  const wal = join(s.root, 'studio.sqlite-wal')
  const stamp = join(s.root, 'last-backup.json')
  const missing = [],
    orphan = []
  for (const { id: p } of s.all('select id from projects')) {
    const dir = s.file(p, 'objects')
    const known = new Set(s.all('select hash from blobs where project=?', p).map((r) => r.hash))
    for (const h of known) if (!existsSync(s.object(p, h))) missing.push([p, h])
    if (existsSync(dir)) for (const h of readdirSync(dir)) if (!known.has(h)) orphan.push([p, h])
  }
  return {
    free: disk.bavail * disk.bsize,
    walBytes: existsSync(wal) ? statSync(wal).size : 0,
    lastBackup: existsSync(stamp) ? statSync(stamp).mtime : null,
    expired: s.one("select count(*) n from job_attempts where status='running' and expires<=?", Date.now())
      .n,
    missing,
    orphan,
  }
}
if (import.meta.main) {
  const [cmd, path] = process.argv.slice(2)
  if (cmd === 'restore') console.log(restore(resolve(path), home()))
  else {
    ensure(existsSync(join(home(), 'studio.sqlite')), 'NO_DATABASE')
    const s = new Store()
    try {
      console.log(
        cmd === 'check' ? { ...diagnostics(s), ...verifyStore(s) } : await snapshot(s, resolve(cmd)),
      )
    } finally {
      s.close()
    }
  }
}
