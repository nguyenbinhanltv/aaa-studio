// What Git may hold (docs/production/assets.md#what-git-may-hold). This repository is public: what was pushed once can be
// read by anybody, also after it is deleted. tools/test/layout.mjs asks here for every file that Git holds, has staged or
// has in a commit of this branch: no model, scene or archive file, no key file and nothing of 5 MB or more, except the
// files of ALLOWED. It sees names and sizes, not contents: a picture or a text of a private character passes.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

const LIMIT = 5e6
const MODEL = /\.(vrma?|glb|gltf|fbx|obj|psd|blend1?|charakit|zip)(\.(gz|br|zst|xz))?$/i
const KEY = /(^|\/)(\.npmrc|\.env(\.(?!example$)[^/]+)?|id_(rsa|dsa|ecdsa|ed25519))$|\.(pem|key|p12|pfx|ppk|jks|keystore)$/i

/** The files of these kinds that Git may hold, each with the page that says where it comes from and who may use it.
 *  .gitignore names the same ones as its exceptions. */
const ALLOWED = {
  'packages/avatar/assets/donor/weighted-body.blend': 'LICENSES/charakuru.md',
  'packages/avatar/assets/elyth-base-walk.vrma': 'LICENSES/charakuru.md',
  'public/assets/dummy.glb': 'LICENSES/user-models.md',
  'public/assets/hiyuki/katana.glb': 'LICENSES/user-models.md',
  'public/assets/hiyuki/saya.glb': 'LICENSES/user-models.md',
  'public/assets/env/sanctuary.glb': 'projects/studio-demo/catalog/sources.json',
  'public/assets/vfx/vfx_meshes.glb': 'projects/studio-demo/catalog/sources.json',
  'tests/fixtures/avatar-fbx/assembled-part.fbx': 'docs/production/assets.md',
  'tests/fixtures/avatar-fbx/rigged-cube.fbx': 'docs/production/assets.md',
  'tests/fixtures/projects/harbour/public/assets/harbour/keeper.glb': 'docs/production/assets.md',
  'tests/fixtures/projects/minimal/content/triangle.glb': 'docs/production/assets.md',
}

/** One line for each file that may not be there, with its path and the reason. `root`: the top of a Git checkout. */
export function trackedFaults(root) {
  const git = (args, input) => execFileSync('git', args, { cwd: root, encoding: 'utf8', input, maxBuffer: 256 << 20, stdio: ['pipe', 'pipe', 'pipe'] })
  /** path -> the objects under that name, and whether it is there now or only in the history of the branch. */
  const files = new Map()
  for (const row of git(['ls-files', '-s', '-z']).split('\0')) {
    const [, id, path] = /^\d+ ([0-9a-f]+) \d\t([^]*)$/.exec(row) ?? []
    if (path) files.set(path, { ids: [...(files.get(path)?.ids ?? []), id], now: true })
  }
  // A file that one commit of the branch adds and a later one deletes is pushed all the same.
  let base = ''
  try {
    base = git(['rev-parse', '--verify', '--quiet', 'origin/main^{commit}']).trim()
  } catch {}
  // Commit by commit and by path: `rev-list --objects` names one path only for two files of the same bytes.
  if (base) {
    const rows = git(['log', '--raw', '-z', '--no-renames', '--no-abbrev', '--format=', base + '..HEAD']).split('\0')
    for (let i = 0; i + 1 < rows.length; i++) {
      const [, id, change] = /:\d+ \d+ [0-9a-f]+ ([0-9a-f]+) ([A-Z])$/.exec(rows[i]) ?? []
      if (!change) continue
      const path = rows[++i]
      if (change === 'D') continue
      const known = files.get(path)
      if (!known) files.set(path, { ids: [id], now: false })
      else if (!known.ids.includes(id)) known.ids.push(id)
    }
  }
  const ids = [...new Set([...files.values()].flatMap((f) => f.ids))]
  const size = new Map()
  for (const row of git(['cat-file', '--batch-check=%(objectname) %(objecttype) %(objectsize)'], ids.join('\n') + '\n').split('\n')) {
    const [id, type, bytes] = row.split(' ')
    if (type === 'blob') size.set(id, Number(bytes))
  }
  const faults = []
  for (const [path, { ids, now }] of files) {
    const sizes = ids.filter((id) => size.has(id)).map((id) => size.get(id))
    if (!sizes.length || Object.hasOwn(ALLOWED, path)) continue
    const largest = Math.max(...sizes)
    const why = KEY.test(path) ? 'a key file' : MODEL.test(path) ? 'a model, scene or archive file' : largest >= LIMIT ? `${(largest / 1e6).toFixed(1)} MB, and 5 MB is the limit` : ''
    if (!why) continue
    faults.push(
      now
        ? `Not for Git: ${path} (${why}). Take it out before you push: git rm --cached "${path}"; what may stay is in tools/test/tracked.mjs`
        : `Not for Git: ${path} (${why}) is gone from the files but not from the commits of this branch, and a push would publish it. Make the branch again without that commit`,
    )
  }
  // The exceptions are written twice, here with their record and in .gitignore: they have to be the same.
  const open = new Set(readFileSync(join(root, '.gitignore'), 'utf8').split(/\r?\n/).filter((l) => l.startsWith('!/')).map((l) => l.slice(2)))
  for (const [path, record] of Object.entries(ALLOWED)) {
    if (!open.delete(path)) faults.push(`.gitignore has no line !/${path}, which tools/test/tracked.mjs allows`)
    if (files.get(path)?.now && !(existsSync(join(root, record)) && readFileSync(join(root, record), 'utf8').includes(path)))
      faults.push(`${path} may be in Git by the record in ${record}, which does not name it`)
  }
  for (const path of open) faults.push(`.gitignore lets ${path} in, and tools/test/tracked.mjs has no record of it`)
  return faults
}

/** The guard on files planted in a repository of its own, with this one's .gitignore. Throws where it lets one through. */
export function selfTest(root) {
  const dir = mkdtempSync(join(tmpdir(), 'tracked-'))
  try {
    const git = (...args) => execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], { cwd: dir, encoding: 'utf8', stdio: 'pipe' })
    const put = (path, bytes = 'x') => (mkdirSync(dirname(join(dir, path)), { recursive: true }), writeFileSync(join(dir, path), bytes))
    const found = () => trackedFaults(dir).map((f) => /(?:for Git: )(\S+) \((.*?)\)/.exec(f)?.slice(1).join(' | ') ?? f)
    git('init', '-q', '-b', 'main')
    copyFileSync(join(root, '.gitignore'), join(dir, '.gitignore'))
    for (const record of new Set(Object.values(ALLOWED))) if (existsSync(join(root, record))) put(record, readFileSync(join(root, record)))
    put('docs/page.md', 'nothing private')
    for (const path of Object.keys(ALLOWED)) if (existsSync(join(root, path))) put(path)
    git('add', '.')
    git('commit', '-q', '-m', 'as it is')
    git('update-ref', 'refs/remotes/origin/main', 'HEAD')
    assert.deepEqual(found(), [], "today's files pass")

    // A plain "git add" leaves models and keys alone, wherever they lie and however their ending is written.
    const model = 'a model, scene or archive file', key = 'a key file'
    const planted = { 'a/Hero.vrm': model, 'projects/p/hero.VRM': model, 'b.glb': model, 'tests/fixtures/projects/harbour/public/assets/harbour/other.glb': model, 'c/d.fbx': model, 'e.charakit': model, 'f.zip': model, 'k/server.pem': key, 'k/id.key': key, '.env': key, 'apps/.env.local': key, 'apps/.npmrc': key }
    for (const path of Object.keys(planted)) put(path)
    put('apps/.env.example')
    git('add', '.')
    const staged = git('diff', '--cached', '--name-only').trim().split('\n')
    // Only a system that tells capitals apart takes the one in capitals; the check below finds it there as well.
    assert.deepEqual(staged.filter((f) => f !== 'projects/p/hero.VRM'), ['apps/.env.example'], 'git add takes none of them')
    assert.deepEqual(found().filter((f) => !f.includes('hero.VRM')), [])

    // By force: each is named, with its reason. A large file of any ending too, by its staged size.
    git('add', '-f', '.')
    put('film.bin', Buffer.alloc(6e6))
    put('k/id_ed25519')
    put('packed.glb.gz')
    git('add', '.')
    put('film.bin', 'small again, but not staged')
    assert.deepEqual(found().sort(), Object.entries({ ...planted, 'film.bin': '6.0 MB, and 5 MB is the limit', 'k/id_ed25519': key, 'packed.glb.gz': model }).map((f) => f.join(' | ')).sort())

    // Committed and deleted again: gone from the files, not from what a push would publish.
    git('commit', '-q', '-m', 'by mistake')
    git('rm', '-q', '-r', '--cached', '.')
    git('add', '.gitignore', 'docs', 'LICENSES')
    git('commit', '-q', '-m', 'taken out')
    const late = trackedFaults(dir)
    assert.equal(late.length, Object.keys(planted).length + 3)
    assert.ok(late.every((f) => f.includes('not from the commits of this branch')), late.join('\n'))

    // An exception in one of the two lists only.
    git('reset', '-q', '--hard', 'origin/main')
    writeFileSync(join(dir, '.gitignore'), readFileSync(join(root, '.gitignore'), 'utf8').replace('!/public/assets/dummy.glb', '!/public/assets/hero.glb'))
    assert.deepEqual(trackedFaults(dir).map((f) => /dummy|hero/.exec(f)?.[0]), ['dummy', 'hero'])
    return 'what Git may hold: ' + (Object.keys(planted).length + 3) + ' planted files found, by name, by size and in the history of the branch'
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
