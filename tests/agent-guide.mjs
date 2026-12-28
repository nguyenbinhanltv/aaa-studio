// The pages for agents that use the Studio (docs/studio/agents.md and the short ones in docs/studio/agents/) do what they
// say: their commands and scripts are run as they are printed there, against a development server with an empty store.
//   node tests/agent-guide.mjs          on harbour (tests/lib/harbour.mjs), whose names the examples use; headless and muted;
//             port 14283
//   pages     the start names every page, each names the start and stays short, and a link to a heading finds it
//   commands  every ```bash block ends well: the clips, the effects and the sounds are those of the lists, the page gives the
//             same items and clips, two pictures, a film, the motion check, the camera's commands, a note
//   harbour   no example names another package: a reader's clone holds none
//   names     every tool the pages name is one of the MCP server's, and none that changes something is left out; the
//             count of effects is the list's. What those tools do is tried in tests/mcp.mjs
//   refusals  look.mjs says why at once: no server, an unknown project, another computer; a script that never ends is
//             given up at --limit, with the step it was at
import './lib/harbour.mjs'
import { temporary } from './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, posix } from 'node:path'

const START = 'docs/studio/agents.md', FOLDER = 'docs/studio/agents/'
const PAGES = [START, ...readdirSync(FOLDER).sort().map((f) => FOLDER + f)]
const read = (page) => readFileSync(page, 'utf8').replaceAll('\r\n', '\n')
// An agent reads a page whole, and the start before every piece of work.
for (const page of PAGES) {
  const size = Buffer.byteLength(read(page)), most = page === START ? 5120 : 4300
  assert.ok(size <= most, `${page} has ${size} bytes, more than ${most}: move something to the page of its own work`)
  if (page !== START) assert.ok(read(START).includes(`](${page.slice('docs/studio/'.length)})`), `${START} does not name ${page}`)
  if (page !== START) assert.ok(read(page).includes('](../agents.md)'), `${page} does not lead back to the start`)
  for (const [, to, heading] of read(page).matchAll(/\]\(([^)#\s:]*)#([^)]+)\)/g)) {
    const there = to ? posix.join(dirname(page), to) : page
    const slugs = [...read(there).matchAll(/^#+ (.+)$/gm)].map(([, h]) => h.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, '').replaceAll(' ', '-'))
    assert.ok(slugs.includes(heading), `${page} points at #${heading}, which ${there} does not have`)
  }
}
const text = PAGES.map(read).join('\n')
const P = 'harbour'
assert.deepEqual([...new Set([...text.matchAll(/(?:[?&]project=|--project |projects\/)([\w-]+)/g)].map((m) => m[1]))], [P], 'the examples name another package')
const blocks = [...text.matchAll(/^```(\w+)\n([\s\S]*?)^```$/gm)].map(([, kind, body]) => ({ kind, body }))
const tmp = temporary('agent-guide-').path
process.env.AAA_HOME = join(tmp, 'store')
delete process.env.STUDIO_NOTES_DIR
const work = join(tmp, 'work')
mkdirSync(work)

const { createServer } = await import('vite')
const server = await createServer({ logLevel: 'error', clearScreen: false, cacheDir: join(tmp, 'deps'), server: { host: '127.0.0.1', port: 14283, strictPort: true, hmr: false, watch: null } })
await server.listen()
const [mine, library] = [`projects/${P}/catalog/contents.json`, 'apps/api/library.json'].map((f) => JSON.parse(readFileSync(f, 'utf8')))
const shipped = { ...mine, ...library, items: [...mine.items, ...library.items] }
// A name that is not there opens the Studio all the same, with something else on the stage.
for (const [address] of text.matchAll(/\/?\?project=[^\s'`]+/g)) {
  const q = new URLSearchParams(address.replace(/^\/?\?/, '')), item = shipped.items.find((i) => i.id === q.get('item'))
  assert.ok(item || !q.has('item'), `${address}: no such item`)
  for (const [key, list] of [['clip', item?.clips.map((c) => c.name)], ['fx', item?.moves.map((m) => m.id)]]) assert.ok(!q.has(key) || list?.includes(q.get(key)), `${address}: ${q.get('item')} has no ${key} "${q.get(key)}"`)
}
const env = { ...process.env, STUDIO: server.resolvedUrls.local[0].replace(/\/$/, '') }
const say = (...a) => console.log('[agent-guide]', ...a)
const run = (file, args) => new Promise((done) => execFile(file, args, { env, timeout: 110000, maxBuffer: 1 << 24 }, (e, out, err) => done({ code: e ? (e.code ?? 1) : 0, out, err })))
const ok = async (file, args) => {
  const r = await run(file, args)
  assert.equal(r.code, 0, `${args.join(' ').slice(0, 200)}\n${r.err || r.out}`)
  return r.out
}
try {
  // The pictures go to the temporary folder instead of work/, by a path that a shell on Windows takes too.
  const bash = blocks.filter((b) => b.kind === 'bash').flatMap((b) => b.body.trim().split(/\n(?=node )/))
  assert.ok(bash.length >= 8, 'the pages lost their commands')
  // Vite prepares its packages on the first visit and reloads the page then: once, before the commands that count.
  await run(process.execPath, ['tools/studio/look.mjs', `?project=${P}&ws=library`, '--run', 'return 1'])
  // A script knows how long it has: what was spent before the page was there is gone.
  const spent = performance.now(), [left, open] = JSON.parse(await ok(process.execPath, ['tools/studio/look.mjs', `?project=${P}&ws=library`, '--limit', '90', '--run', 'return [left, performance.now() / 1000]']))
  assert.ok(left < 90 - open && left > 90 - (performance.now() - spent) / 1000, `${left} s left of 90 when the page had been open for ${open} s`)
  const outs = []
  for (const line of bash) outs.push(await ok('bash', ['-c', line.replaceAll(' work/', ` ${work.replaceAll('\\', '/')}/`)]))
  const [clips, effects, sounds] = outs.filter((_, i) => /contents\.json|library\.json/.test(bash[i])).map((o) => o.trim().split('\n').map((l) => l.split(' | ')))
  assert.ok(shipped.items.some((i) => i.clips.length > 20) && shipped.sounds.length > 4, 'harbour lost its lists')
  assert.deepEqual(clips, shipped.items.flatMap((i) => i.clips.map((c) => [i.id, c.name, c.label, c.fps, c.seconds].map(String))), 'clips')
  assert.ok(effects.length === shipped.effects.length && effects.every((e) => e.length === 5 && !e.includes('undefined')), 'effects: ' + effects[0])
  assert.deepEqual(sounds, shipped.sounds.map((s) => [s.id, s.name, s.level ?? '-']), 'sounds')
  // The page itself, for a project without such a file: every item of the list, and the clips of the one on the stage.
  const shown = JSON.parse(outs.find((o) => o.includes('"items"')))
  assert.deepEqual(shipped.items.map((i) => i.id).filter((id) => !shown.items.includes(id)), ['figure'], 'the page leaves out the grey figure alone, until somebody asks for it')
  assert.deepEqual(shown.clips.map((c) => c[0]).sort(), shipped.items.find((i) => i.id === 'keeper').clips.map((c) => c.name).sort(), 'the clips of the page')
  assert.ok(shown.clips.every(([, fps, seconds]) => fps > 0 && seconds > 0), 'the clips of the page have no length')
  for (const picture of ['look.png', 'effect.png', 'film.mp4', 'film.jpg']) assert.ok(statSync(join(work, picture)).size > 20000, picture)
  const placed = JSON.parse(outs.find((o) => o.includes('"anchor"')))
  assert.deepEqual([placed.id, placed.anchor.kind, placed.clip, placed.frame], ['fireball', 'socket', 'HBR_BELL', 20])
  assert.equal(JSON.parse(outs.find((o) => o.includes('"places"'))).checked, 1, 'the motion check read the clip it was given')
  assert.ok(JSON.parse(outs.find((o) => o.includes('"camera.shot"'))).every((c) => c.startsWith('camera.')), 'the commands of the camera')
  say('pages', PAGES.length, 'commands', bash.length, 'clips', clips.length, 'effects', effects.length, 'sounds', sounds.length)

  const note = outs.map((o) => o.trim()).find((o) => /^n\d{8}-\d{6}-\w{3}$/.test(o))
  assert.ok(note, 'the command that writes a note prints its id')
  const cli = (...a) => ok(process.execPath, ['tools/studio-note.mjs', ...a, '--project', P])
  assert.match(await cli('list', 'new'), new RegExp(note + '[\\s\\S]*The left foot slides here'))
  await cli('set', note, 'fixed', 'the foot is held')
  assert.match(await cli('list', 'fixed'), new RegExp(note))
  assert.ok(text.includes(`the ${shipped.effects.length} reference effects`))
  const { TOOLS } = await import('../apps/mcp/tools.ts'), { CHANGING } = await import('../apps/mcp/changes.ts'), { WINDOW } = await import('../apps/mcp/window.ts'), { SEND } = await import('../apps/mcp/send.ts'), { RECEIVE } = await import('../apps/mcp/receive.ts')
  const named = new Set([...text.matchAll(/`(\w+_\w+|find)`/g)].map((m) => m[1]).filter((n) => n === n.toLowerCase()))
  const all = [...TOOLS, ...CHANGING, SEND, ...WINDOW, RECEIVE].map((t) => t.name)
  assert.deepEqual([...named].filter((n) => !all.includes(n)), [], 'no such tools')
  // The workshop's requests bring their own words (apps/api/avatar/requests/text.mjs).
  assert.deepEqual([...CHANGING, SEND, ...WINDOW, RECEIVE].map((t) => t.name).filter((n) => !named.has(n)), ['workshop_request'], 'tools the pages leave out')

  for (const [args, code, why] of [
    [['?project=nobody'], 1, /PROJECT_NOT_FOUND/],
    [[`?project=${P}`, '--at', 'http://127.0.0.1:9'], 1, /nothing answers/],
    [[`?project=${P}`, '--at', 'https://example.com'], 2, /only a Studio on this computer/],
    [['?ws=vfx'], 2, /names no project/],
    [[`?project=${P}`, '--limit', '15', '--run', 'await new Promise((done) => setTimeout(done, 60000))'], 1, /no end after 15 s, while running the script/],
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
