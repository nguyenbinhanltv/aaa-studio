// The page for agents that use the Studio (docs/studio/agents.md) does what it says: its commands and scripts are run as
// they are printed there, against a development server with an empty store of its own.
//   node tests/agent-guide.mjs          headless and muted; port 14283
//   commands  every ```bash block of the page ends well: the clips, the effects, the sounds, two pictures, a note
//   scripts   every ```js file=<name> block, saved under that name: one level, a model with its rights, a project
//   names     every tool the page names is one of the MCP server's; the page's count of effects is the list's, and the
//             cue it names is a cue of the project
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
const shipped = JSON.parse(readFileSync('projects/studio-demo/catalog/contents.json', 'utf8'))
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
  const [clips, effects, sounds] = outs.slice(0, 3).map((o) => o.trim().split('\n').map((l) => l.split(' | ')))
  assert.ok(clips.length > 100 && clips.every((c) => c.length === 5 && +c[3] > 0 && +c[4] > 0) && clips.some((c) => c[0] === 'tacet'), 'clips: ' + clips[0])
  assert.ok(effects.length === shipped.effects.length && effects.every((e) => e.length === 5 && !e.includes('undefined')), 'effects: ' + effects[0])
  const cues = sounds.map((x) => x[2]).filter((k) => k !== '-')
  assert.ok(cues.length > 100, 'sounds')
  assert.ok(JSON.parse(outs.at(-1)).some((p) => p.id === 'studio-demo' && p.status === 'available'), 'projects')
  for (const picture of ['look.png', 'effect.png']) assert.ok(statSync(join(work, picture)).size > 20000, picture)
  const placed = JSON.parse(outs.find((o) => o.includes('"anchor"')))
  assert.deepEqual([placed.id, placed.anchor.kind], ['fireball', 'socket'])
  say('commands', bash.length, 'clips', clips.length, 'effects', effects.length, 'sounds', sounds.length)

  for (const b of blocks.filter((x) => x.file)) writeFileSync(join(work, b.file), b.body)
  const script = (name, ...args) => ok(process.execPath, [join(work, name), ...args])
  const note = outs.map((o) => o.trim()).find((o) => /^n\d{8}-\d{6}-\w{3}$/.test(o))
  assert.ok(note, 'the command that writes a note prints its id')
  const cli = (...a) => ok(process.execPath, ['tools/studio-note.mjs', ...a, '--project', 'studio-demo'])
  assert.match(await cli('list', 'new'), new RegExp(note + '[\\s\\S]*The left foot slides here'))
  await cli('set', note, 'fixed', 'the foot is held')
  assert.match(await cli('list', 'fixed'), new RegExp(note))
  const cue = /\['cue-levels'\]\.data\['([^']+)'\]/.exec(text)[1]
  assert.ok(cues.includes(cue), `the page changes the level of "${cue}", which is no sound of the project`)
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

  assert.ok(text.includes(`the ${shipped.effects.length} reference effects`))
  const { TOOLS } = await import('../apps/mcp/tools.ts')
  const named = new Set([...text.matchAll(/`(studio_start|(?:list|describe|read|project|workshop)_\w+|find)`/g)].map((m) => m[1]))
  assert.ok(named.size >= 6 && [...named].every((n) => TOOLS.some((t) => t.name === n)), 'tools: ' + [...named].join(', '))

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
