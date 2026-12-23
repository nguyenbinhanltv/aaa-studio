// The page for agents that use the Studio (docs/studio/agents.md) does what it says: its commands and scripts are run as
// they are printed there, against a development server with an empty store of its own.
//   node tests/agent-guide.mjs          headless and muted; port 14283
//   commands  every ```bash block of the page ends well: the items, the clips, the sounds, two pictures, the notes
//   scripts   every ```js file=<name> block, saved under that name: a note, one level, a model with its rights, a project
//   numbers   the page's counts of effects are the manifests', and the cue it names is a cue of the project
//   refusals  look.mjs says why at once: no server, an unknown project, another computer; a script that never ends is
//             given up at --limit, with the step it was at
import './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempDisposableSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const PAGE = 'docs/studio/agents.md'
const text = readFileSync(PAGE, 'utf8')
const blocks = [...text.matchAll(/^```(\w+)(?: file=(\S+))?\n([\s\S]*?)^```$/gm)].map(([, kind, file, body]) => ({ kind, file, body }))
using tmp = mkdtempDisposableSync(join(tmpdir(), 'agent-guide-'))
process.env.AAA_HOME = join(tmp.path, 'store')
delete process.env.STUDIO_NOTES_DIR
const work = join(tmp.path, 'work')
mkdirSync(work)

const { createServer } = await import('vite')
const server = await createServer({ logLevel: 'error', clearScreen: false, cacheDir: join(tmp.path, 'deps'), server: { host: '127.0.0.1', port: 14283, strictPort: true, hmr: false, watch: null } })
await server.listen()
const env = { ...process.env, STUDIO: server.resolvedUrls.local[0].replace(/\/$/, '') }
const say = (...a) => console.log('[agent-guide]', ...a)
const run = (file, args) => new Promise((done) => execFile(file, args, { env, timeout: 110000, maxBuffer: 1 << 24 }, (e, out, err) => done({ code: e ? (e.code ?? 1) : 0, out, err })))
const ok = async (file, args) => {
  const r = await run(file, args)
  assert.equal(r.code, 0, `${args.join(' ').slice(0, 200)}\n${r.err || r.out}`)
  return r.out
}
const look = (query, script) => ok(process.execPath, ['tools/studio/look.mjs', query, '--run', script]).then(JSON.parse)
try {
  // The pictures go to the temporary folder instead of work/.
  const bash = blocks.filter((b) => b.kind === 'bash').flatMap((b) => b.body.trim().split(/\n(?=node )/))
  assert.ok(bash.length >= 8, 'the page lost its commands')
  // Vite prepares its packages on the first visit and reloads the page then: once, before the commands that count.
  await run(process.execPath, ['tools/studio/look.mjs', '?project=studio-demo&ws=library', '--run', 'return 1'])
  const outs = []
  for (const line of bash) outs.push(await ok('bash', ['-c', line.replaceAll(' work/', ` ${work}/`)]))
  const [items, clips] = outs.slice(0, 2).map((o) => JSON.parse(o))
  const effects = outs[2].trim().split('\n'), cues = JSON.parse(outs[3])
  assert.ok(items.some((i) => i.id === 'hiyuki' && i.kind === 'character') && items.some((i) => i.id === 'tacet'), 'items')
  assert.ok(clips.length > 50 && clips.every((c) => /^[\w-]+ \| .+ \| \d+ \| \d+\.\d\d$/.test(c)), 'clips: ' + clips[0])
  assert.ok(effects.length === 220 && effects.every((e) => e.split(' | ').length === 4 && !e.includes('undefined')), 'effects: ' + effects[0])
  assert.ok(JSON.parse(outs.at(-1)).some((p) => p.id === 'studio-demo' && p.status === 'available'), 'projects')
  assert.ok(Object.keys(cues).length > 20, 'sounds')
  for (const picture of ['look.png', 'effect.png']) assert.ok(statSync(join(work, picture)).size > 20000, picture)
  const placed = JSON.parse(outs.find((o) => o.includes('"anchor"')))
  assert.deepEqual([placed.id, placed.anchor.kind], ['fireball', 'socket'])
  say('commands', bash.length, 'items', items.length, 'clips', clips.length, 'sounds', Object.keys(cues).length)

  for (const b of blocks.filter((x) => x.file)) writeFileSync(join(work, b.file), b.body)
  const script = (name, ...args) => ok(process.execPath, [join(work, name), ...args])
  const [status, note] = (await script('note.mjs')).trim().split(' ')
  assert.equal(status, '200')
  const cli = (...a) => ok(process.execPath, ['tools/studio-note.mjs', ...a, '--project', 'studio-demo'])
  assert.match(await cli('list', 'new'), new RegExp(note + '[\\s\\S]*The left foot slides here'))
  await cli('set', note, 'fixed', 'the foot is held')
  assert.match(await cli('list', 'fixed'), new RegExp(note))
  const cue = /\['cue-levels'\]\.data\['([^']+)'\]/.exec(text)[1]
  assert.ok(cue in cues, `the page changes the level of "${cue}", which is no sound of the project`)
  assert.match(await script('level.mjs'), /revision 1 .*0\.8/)
  const triangle = 'tests/fixtures/projects/minimal/content/triangle.glb'
  assert.notEqual((await run(process.execPath, [join(work, 'model.mjs'), triangle, 'Crate'])).code, 0, 'a model without a licence is refused')
  const added = (await script('model.mjs', triangle, 'Crate', 'The tests', triangle, 'not stated')).trim(), link = added.split(' ').at(-1)
  assert.match(added, /^revision 3 \/\?project=/)
  const doc = await (await fetch(env.STUDIO + '/__studio/projects/studio-demo/editor', { headers: { 'X-Studio': '1' } })).json()
  assert.equal(doc.state.cues[cue], 0.8, 'the model took the level away')
  assert.equal(Object.values(doc.modelRights)[0].licence, 'not stated')
  const id = (await script('project.mjs')).trim()
  const [model, project] = await Promise.all([
    look(link, 'return document.querySelector(`[data-item="${new URLSearchParams(location.search).get("item")}"]`)?.textContent'),
    look('?project=' + id, 'return { project: studio.project, ws: studio.ui.workspace().id }'),
  ])
  assert.match(model, /Crate/)
  assert.deepEqual(project, { project: id, ws: 'character' })
  say('scripts', blocks.filter((x) => x.file).length, link)

  const count = (v) => JSON.parse(readFileSync(`vendor/${v}/manifest.json`, 'utf8')).assets.length
  for (const v of ['00gamedevs', 'eteru']) assert.ok(text.includes(`\`vendor/${v}/manifest.json\` (${count(v)})`), `${v} has ${count(v)} effects`)
  assert.ok(text.includes(`the ${count('00gamedevs') + count('eteru')} reference effects`))

  for (const [args, code, why] of [
    [['?project=nobody'], 1, /PROJECT_NOT_FOUND/],
    [['?project=studio-demo', '--at', 'http://127.0.0.1:9'], 1, /nothing answers/],
    [['?project=studio-demo', '--at', 'https://example.com'], 2, /only a Studio on this computer/],
    [['?ws=vfx'], 2, /names no project/],
    [['?project=studio-demo', '--limit', '15', '--run', 'await new Promise(() => {})'], 1, /no end after 15 s, while running the script/],
  ]) {
    const r = await run(process.execPath, ['tools/studio/look.mjs', ...args])
    assert.equal(r.code, code, args.join(' '))
    assert.match(r.err, why)
  }
  assert.ok(!existsSync(join(work, 'project.png')))
  say('ok')
} finally {
  await server.close()
}
process.exit(0)
