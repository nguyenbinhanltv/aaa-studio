// Studio v2 V6: the VFX job endpoint of tools/vite-studio-vfx.ts on a preview server (port 14243), on harbour
// (tests/lib/harbour.mjs). No browser.
//   bash tools/test/locked.sh node tests/vfx-job.mjs
// Run it inside the lock: it then checks that measure (which takes the lock as capture does) answers 409 with locked.sh's own
// lock content, within 1 s, and starts nothing. Also: unknown tools (rm, __proto__) 400; a character missing from
// capture.json 400 (since 2026-12-20, R0, it has no character at all, so capture always refuses); --out ../x, an absolute
// path elsewhere, a flag given twice, a flag the script does not take, a word for a number: 400; a second job while one runs
// 409; audit on the skill's trace.json and compare --dry-run on a sample folder run to the end, with their log returned and
// --out resolved under work/vfx-ref; a POST another site could send (text/plain) 403. With STUDIO_VFX_LOCK pointed at a
// file of its own: measure takes the lock with locked.sh's format and removes it after, and leaves it alone when someone
// else's content replaced it during the job. Writes only under work/vfx-ref/_v6-test (removed at the end) and a temp folder.
import './lib/harbour.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const at = (p) => path.join(root, p)
const SKILL = '.agents/skills/aaa-combat-vfx'
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vfx-job-'))
fs.writeFileSync(path.join(tmp, 'index.html'), '<!doctype html><title>vfx-job</title>')
const sample = at('work/vfx-ref/_v6-test')
fs.rmSync(sample, { recursive: true, force: true })
fs.mkdirSync(sample, { recursive: true })
fs.copyFileSync(at(SKILL + '/assets/spec.sample.json'), path.join(sample, 'spec.json'))
for (const f of ['ref.mp4', 'clean.mp4', 'take.mp4']) fs.writeFileSync(path.join(sample, f), '')
const S = 'work/vfx-ref/_v6-test/'

const { preview } = await import('vite')
const server = await preview({ root, build: { outDir: tmp }, preview: { host: '127.0.0.1', port: 14243, strictPort: true }, logLevel: 'silent' })
const URL_ = new URL('__studio/vfx/job', server.resolvedUrls.local[0]).href // the port moves in a second test slot
const post = async (tool, args, type = 'application/json') => {
  const r = await fetch(URL_, { method: 'POST', headers: { 'content-type': type }, body: JSON.stringify({ tool, args }) })
  return { status: r.status, body: await r.json().catch(() => ({})) }
}
const state = async () => (await fetch(URL_)).json()
async function settle(ms = 60000) {
  const end = Date.now() + ms
  for (;;) {
    const s = await state()
    if (s.state !== 'running') return s
    if (Date.now() > end) throw Error('job still running after ' + ms + ' ms')
    await new Promise((r) => setTimeout(r, 50))
  }
}
const results = []
const check = async (name, fn) => {
  await fn()
  results.push(name)
  console.log('ok  ' + name)
}

let failed = false
try {
  await check('unknown tools are refused', async () => {
    for (const tool of ['rm', '__proto__', 'constructor', 'test', '']) {
      const r = await post(tool, ['-rf', '.'])
      assert.equal(r.status, 400, tool)
    }
    assert.equal((await state()).state, 'idle')
  })

  await check('capture: the character must be in capture.json; its flags are checked', async () => {
    assert.equal((await post('capture', ['--character', 'nobody', '--move', 'E', '--out', 'x'])).status, 400)
    assert.equal((await post('capture', ['--character', 'keeper', '--move', 'E', '--out', 'x'])).status, 400, 'capture.json has no character')
    assert.equal((await post('capture', ['--character', 'toString', '--move', 'E', '--out', 'x'])).status, 400)
    // The flags are read in order, so each bad one comes before --character.
    assert.equal((await post('capture', ['--config', 'other.json', '--character', 'keeper', '--move', 'E', '--out', 'x'])).status, 400, '--config')
    assert.equal((await post('capture', ['--move', 'E', '--move', 'K', '--character', 'keeper', '--out', 'x'])).status, 400, 'twice')
    assert.equal((await post('capture', ['--distance', 'far', '--character', 'keeper', '--move', 'E', '--out', 'x'])).status, 400, 'number')
    assert.equal((await post('capture', ['--port', '80', '--character', 'keeper', '--move', 'E', '--out', 'x'])).status, 400, '--port')
  })

  await check('--out outside work/vfx-ref is refused', async () => {
    for (const out of ['../x', '../../x', 'a/../../x', 'work/vfx-ref/../x', path.join(os.tmpdir(), 'x'), at('work/x'), '-x', '']) {
      const r = await post('compare', ['--spec', SKILL + '/assets/spec.sample.json', '--measure', S + 'spec.json', '--out', out])
      assert.equal(r.status, 400, out)
    }
    assert.ok(!fs.existsSync(at('work/x')))
    assert.equal((await post('audit', ['../package.json'])).status, 400, 'read path outside the project')
    assert.equal((await post('audit', [S + 'missing.json'])).status, 400, 'missing file')
    assert.equal((await post('audit', [])).status, 400, 'no file')
    assert.equal((await post('audit', [SKILL + '/assets/trace.json', 'second'])).status, 400, 'two files')
  })

  await check('a POST another site could send is refused', async () => {
    assert.equal((await post('audit', [SKILL + '/assets/trace.json'], 'text/plain')).status, 403)
  })

  await check('audit runs to the end and returns its log', async () => {
    const r = await post('audit', [SKILL + '/assets/trace.json'])
    assert.equal(r.status, 200, JSON.stringify(r.body))
    assert.equal(r.body.state, 'running')
    assert.equal(r.body.locked, false)
    const s = await settle()
    assert.equal(s.state, 'done', JSON.stringify(s))
    assert.equal(s.code, 0)
    assert.ok(s.log.some((l) => l.includes('"casts": 2')), s.log.join('\n'))
    assert.ok(s.log.length <= 200)
  })

  await check('compare --dry-run on a sample folder; --out taken from work/vfx-ref, numbers read again', async () => {
    const r = await post('compare', ['--spec', S + 'spec.json', '--ref', S + 'ref.mp4', '--take', S + 'take.mp4', '--out', '_v6-test/out', '--height', '2.7e2', '--take-lead', '0x2', '--dry-run'])
    assert.equal(r.status, 200, JSON.stringify(r.body))
    assert.deepEqual(r.body.args, ['--spec', S + 'spec.json', '--ref', S + 'ref.mp4', '--take', S + 'take.mp4', '--out', S + 'out', '--height', '270', '--take-lead', '2', '--dry-run'])
    const s = await settle()
    assert.equal(s.state, 'done', JSON.stringify(s))
    assert.ok(s.log.some((l) => l.includes('compare.mp4')), s.log.join('\n'))
    assert.ok(!fs.existsSync(path.join(sample, 'out')), 'dry run writes nothing')
  })

  await check('a second job while one runs gets 409', async () => {
    const [a, b] = await Promise.all([post('audit', [SKILL + '/assets/trace.json']), post('audit', [SKILL + '/assets/trace.json'])])
    assert.deepEqual([a.status, b.status].sort(), [200, 409], JSON.stringify([a, b]))
    assert.equal((a.status === 409 ? a : b).body.error, 'busy')
    assert.equal((await settle()).state, 'done')
  })

  await check('measure under a held lock: 409 at once with the lock content, nothing started', async () => {
    const real = at('work/.perf-lock')
    if (!fs.existsSync(real)) {
      // Not run through locked.sh: hold a lock of our own in a temp file instead.
      process.env.STUDIO_VFX_LOCK = path.join(tmp, 'held.lock')
      fs.writeFileSync(process.env.STUDIO_VFX_LOCK, `vfx-job-test ${process.pid} now\n`)
      console.log('    (work/.perf-lock is free: run inside tools/test/locked.sh to check the real lock)')
    }
    const lockFile = process.env.STUDIO_VFX_LOCK || real
    const before = await state()
    const t = Date.now()
    const r = await post('measure', ['--spec', S + 'spec.json', '--clean', S + 'clean.mp4', '--take', S + 'take.mp4', '--out', '_v6-test/held.json'])
    const took = Date.now() - t
    assert.equal(r.status, 409, JSON.stringify(r.body))
    assert.equal(r.body.error, 'locked')
    assert.equal(r.body.lock, fs.readFileSync(lockFile, 'utf8').trim())
    assert.ok(took < 1000, took + ' ms')
    assert.deepEqual(await state(), before, 'no job started')
    assert.ok(!fs.existsSync(path.join(sample, 'held.json')))
    delete process.env.STUDIO_VFX_LOCK
    console.log(`    409 in ${took} ms, lock "${r.body.lock}"`)
  })

  await check('measure takes a free lock with locked.sh format and gives it back', async () => {
    const lockFile = path.join(tmp, 'perf.lock')
    process.env.STUDIO_VFX_LOCK = lockFile
    const r = await post('measure', ['--spec', S + 'spec.json', '--clean', S + 'clean.mp4', '--take', S + 'take.mp4', '--out', '_v6-test/m.json'])
    assert.equal(r.status, 200, JSON.stringify(r.body))
    assert.equal(r.body.locked, true)
    assert.match(fs.readFileSync(lockFile, 'utf8'), /^studio-vfx \d+ \d{4}-\d\d-\d\d \d\d:\d\d:\d\d\n$/)
    const s = await settle()
    assert.notEqual(s.state, 'running')
    assert.ok(!fs.existsSync(lockFile), 'lock removed after the job')
    // Someone else's lock content written while the job still runs stays after it.
    let during = 0
    for (let i = 0; i < 3 && !during; i++) {
      fs.rmSync(lockFile, { force: true })
      const r2 = await post('measure', ['--spec', S + 'spec.json', '--clean', S + 'clean.mp4', '--take', S + 'take.mp4', '--out', '_v6-test/m.json'])
      assert.equal(r2.status, 200)
      fs.writeFileSync(lockFile, 'someone-else 1 now\n')
      if ((await state()).state === 'running') during++
      await settle()
      assert.equal(fs.readFileSync(lockFile, 'utf8'), 'someone-else 1 now\n')
    }
    assert.ok(during, 'the job always ended before the foreign lock was written')
    fs.rmSync(lockFile, { force: true })
    delete process.env.STUDIO_VFX_LOCK
  })
} catch (e) {
  failed = true
  console.error('FAILED: ' + (e?.stack || e))
} finally {
  delete process.env.STUDIO_VFX_LOCK
  await settle().catch(() => {})
  await server.close()
  fs.rmSync(sample, { recursive: true, force: true })
  fs.rmSync(tmp, { recursive: true, force: true })
}
console.log(failed ? 'vfx-job: FAILED' : `vfx-job: all ${results.length} checks passed`)
process.exit(failed ? 1 : 0)
