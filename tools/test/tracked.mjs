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
/** Also packed, or a copy that an editor leaves behind (`hero.vrm.bak`, `hero.vrm~`). */
const MODEL = /\.(vrma?|vroid|glb|gltf|fbx|obj|psd|blend\d*|charakit|usd[acz]?|stl|dae|ply|3mf|3ds|max|m[ab]|pmx|unitypackage|zip|7z|rar|tar|tgz)(\.(gz|br|zst|xz|bak|old|orig|tmp)|~|\s)*$/i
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

/** One line for each file that may not be there, with its path and the reason. `root`: the top of a Git checkout. `say` hears
 *  what was not looked at. Where Git gives no answer this throws: a guard that sees nothing has not passed. */
export function trackedFaults(root, say = () => {}, env = process.env) {
  const git = (args, input) => execFileSync('git', args, { cwd: root, encoding: 'utf8', input, env, maxBuffer: 256 << 20, stdio: ['pipe', 'pipe', 'pipe'] })
  /** path -> the objects under that name, the ones that are there now, and whether it is only in the history of the branch. */
  const files = new Map()
  for (const row of git(['ls-files', '-s', '-z']).split('\0')) {
    const [, id, path] = /^\d+ ([0-9a-f]+) \d\t([^]*)$/.exec(row) ?? []
    if (path) files.set(path, { ids: [...(files.get(path)?.ids ?? []), id], now: [...(files.get(path)?.now ?? []), id] })
  }
  // A file that one commit of the branch adds and a later one deletes is pushed all the same.
  let base = ''
  try {
    base = git(['rev-parse', '--verify', '--quiet', 'origin/main^{commit}']).trim()
  } catch {
    say('the commits of this branch were not looked at: there is no origin/main here')
  }
  // Commit by commit and by path: `rev-list --objects` names one path only for two files of the same bytes. `-c`: also what
  // a merge commit brings in itself; its row has a mode and an object for each parent, and the result last.
  if (base) {
    const rows = git(['log', '-c', '--raw', '-z', '--no-renames', '--no-abbrev', '--format=', base + '..HEAD']).split('\0')
    for (let i = 0; i + 1 < rows.length; i++) {
      const id = /:(?:\d{6} )+(?:[0-9a-f]{40,} )*([0-9a-f]{40,}) [A-Z]+$/.exec(rows[i])?.[1]
      if (!id) continue
      const path = rows[++i]
      if (/^0+$/.test(id)) continue // deleted
      const known = files.get(path)
      if (!known) files.set(path, { ids: [id], now: [] })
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
    const largest = (of) => Math.max(0, ...of.map((id) => size.get(id) ?? 0))
    if (!ids.some((id) => size.has(id))) continue // a submodule
    const kind = Object.hasOwn(ALLOWED, path) ? '' : KEY.test(path) ? 'a key file' : MODEL.test(path) ? 'a model, scene or archive file' : ''
    // A file that is small again was large in a commit that a push would publish.
    const there = now.length && (kind || largest(now) >= LIMIT)
    const why = kind || (largest(ids) >= LIMIT ? `${(largest(ids) / 1e6).toFixed(1)} MB, and 5 MB is the limit` : '')
    if (!why) continue
    faults.push(
      there
        ? `Not for Git: ${path} (${why}). Take it out before you push: git rm --cached "${path}"; what may stay is in tools/test/tracked.mjs`
        : `Not for Git: ${path} (${why}) is in an earlier commit of this branch, and a push would publish it. Make the branch again without that commit`,
    )
  }
  // With Git LFS a push sends the large file elsewhere, and what lies here is a text of a few lines.
  for (const [path, { now }] of files)
    if (/(^|\/)\.gitattributes$/.test(path) && now.some((id) => git(['cat-file', 'blob', id]).includes('filter=lfs'))) faults.push(`Not for Git: ${path} (Git LFS) sends files past this check`)
  // The exceptions are written twice, here with their record and in .gitignore: they have to be the same.
  const open = new Set(readFileSync(join(root, '.gitignore'), 'utf8').split(/\r?\n/).filter((l) => l.startsWith('!/')).map((l) => l.slice(2)))
  for (const [path, record] of Object.entries(ALLOWED)) {
    if (!open.delete(path)) faults.push(`.gitignore has no line !/${path}, which tools/test/tracked.mjs allows`)
    if (files.get(path)?.now.length && !(existsSync(join(root, record)) && readFileSync(join(root, record), 'utf8').includes(path)))
      faults.push(`${path} may be in Git by the record in ${record}, which does not name it`)
  }
  for (const path of open) faults.push(`.gitignore lets ${path} in, and tools/test/tracked.mjs has no record of it`)
  return faults
}

/** The guard on files planted in a repository of its own, with this one's .gitignore. Throws where it lets one through. */
export function selfTest(root) {
  const dir = mkdtempSync(join(tmpdir(), 'tracked-'))
  // Git tells what it starts, a hook or `rebase -x`, which repository it is in, and that goes before the folder: without this
  // the commits below would land in the repository somebody is working on.
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')))
  try {
    const git = (...args) => execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', '-c', 'core.safecrlf=false', ...args], { cwd: dir, encoding: 'utf8', stdio: 'pipe', env })
    const faults = () => trackedFaults(dir, undefined, env)
    const back = () => (git('reset', '-q', '--hard', 'origin/main'), git('clean', '-q', '-f', '-d', '-x'))
    const put = (path, bytes = 'x') => (mkdirSync(dirname(join(dir, path)), { recursive: true }), writeFileSync(join(dir, path), bytes))
    const found = () => faults().map((f) => /(?:for Git: )(\S+) \((.*?)\)/.exec(f)?.slice(1).join(' | ') ?? f)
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
    const planted = { 'a/Hero.vrm': model, 'projects/p/hero.VRM': model, 'b.glb': model, 'tests/fixtures/projects/harbour/public/assets/harbour/other.glb': model, 'c/d.fbx': model, 'e.charakit': model, 'f.zip': model, 'g.vroid': model, 'g.usdz': model, 'g.blend2': model, 'h.tar.gz': model, 'k/server.pem': key, 'k/id.key': key, 'k/id_ed25519': key, 'k/store.jks': key, '.env': key, 'apps/.env.local': key, 'apps/.npmrc': key }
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
    put('hero.vrm.bak')
    put('packed.glb.gz')
    git('add', '.')
    put('film.bin', 'small again, but not staged')
    assert.deepEqual(found().sort(), Object.entries({ ...planted, 'film.bin': '6.0 MB, and 5 MB is the limit', 'hero.vrm.bak': model, 'packed.glb.gz': model }).map((f) => f.join(' | ')).sort())

    // Committed and deleted again: gone from the files, not from what a push would publish.
    git('commit', '-q', '-m', 'by mistake')
    git('rm', '-q', '-r', '--cached', '.')
    git('add', '.gitignore', 'docs', 'LICENSES')
    git('commit', '-q', '-m', 'taken out')
    const late = faults()
    assert.equal(late.length, Object.keys(planted).length + 3)
    assert.ok(late.every((f) => f.includes('in an earlier commit of this branch')), late.join('\n'))

    // Large in one commit and small in the next one: the file may stay, its commit may not.
    back()
    put('film.bin', Buffer.alloc(6e6))
    git('add', '.')
    git('commit', '-q', '-m', 'large')
    put('film.bin')
    git('commit', '-q', '-a', '-m', 'small')
    assert.match(faults().join('\n'), /^Not for Git: film\.bin \(6\.0 MB.*in an earlier commit of this branch[^\n]*$/)

    // Brought in by a merge commit itself, and taken out again.
    back()
    git('switch', '-q', '-c', 'side')
    put('docs/side.md')
    git('add', '.')
    git('commit', '-q', '-m', 'side')
    git('switch', '-q', 'main')
    git('merge', '-q', '--no-ff', '--no-commit', 'side')
    put('evil.vrm')
    git('add', '-f', '.')
    git('commit', '-q', '-m', 'merge')
    git('rm', '-q', 'evil.vrm')
    git('commit', '-q', '-m', 'taken out')
    assert.match(faults().join('\n'), /^Not for Git: evil\.vrm [^\n]*in an earlier commit of this branch[^\n]*$/)

    // One of the exceptions grown past the limit, and Git LFS.
    back()
    put('public/assets/dummy.glb', Buffer.alloc(6e6))
    put('.gitattributes', '*.bin filter=lfs diff=lfs merge=lfs -text\n')
    git('add', '.')
    assert.deepEqual(found().sort(), ['.gitattributes | Git LFS', 'public/assets/dummy.glb | 6.0 MB, and 5 MB is the limit'])

    // Without origin/main the commits are not looked at, and that is said.
    back()
    git('update-ref', '-d', 'refs/remotes/origin/main')
    const said = []
    assert.deepEqual([trackedFaults(dir, (what) => said.push(what), env), said.length], [[], 1])
    git('update-ref', 'refs/remotes/origin/main', 'HEAD')

    // An exception in one of the two lists only.
    back()
    writeFileSync(join(dir, '.gitignore'), readFileSync(join(root, '.gitignore'), 'utf8').replace('!/public/assets/dummy.glb', '!/public/assets/hero.glb'))
    assert.deepEqual(faults().map((f) => /dummy|hero/.exec(f)?.[0]), ['dummy', 'hero'])
    return 'what Git may hold: ' + (Object.keys(planted).length + 3) + ' planted files found, by name, by size and in the history of the branch'
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
