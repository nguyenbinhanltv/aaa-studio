// An agent writes a motion that is missing and gives it to the user's character (docs/studio/agents/poses.md, ML9): the whole
// way through the real MCP server, while the user has the Studio open and never lets an agent into the window.
//   node tests/studio-give-motion.mjs <buildDir> [write|give|set|picture]     on harbour (tests/lib/harbour.mjs)
// Port 14438, a temporary AAA_HOME, headless Chrome with --mute-audio, every request off the machine refused. The character is
// made by the workshop's own steps from packages/avatar/sample-vrm.mjs; no private model is read. SHOTS=<folder> keeps what the
// agent saw, to be looked at.
//   write    looked for among the motions first; a text that is wrong is refused with the place and what it has to be, and nothing
//            is kept of it, nor of a try; the wave of the page goes on the grey figure and stands in the user's list by itself, its
//            hand up and down on the figure's bones when the text says so; pictures of three moments and of three sides, the check
//            and a film show it; a correction keeps the clip, and the user's stage has it without a reload
//   give     to a character that the workshop finished, by the id alone: the agent is told that it cannot look there, and gets no
//            picture; on the character's own bones the hand goes over the shoulder too. Each change is taken back by its own
//            undo, the last one first, and one that somebody built on since is not
//   set      a set of moves of the library, found by its name: its chain and its ten moves are in the user's list at once and gone with one
//            undo, and the rules are asked of it by its name; a cut written after one of its moves has the grey sword in the user's
//            window, and the frame of its blow
//   picture  a pose written after the user's picture: the picture stands beside the clip in the user's window, the agent has it
//            beside the figure, and once it is taken from the figure and written anew nothing of it is lost
import './lib/harbour.mjs'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempDisposableSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import * as sample from './lib/avatar-sample.mjs'
import { buildDir, launch } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/studio-give-motion.mjs <buildDir> [write|give|set|picture]', true), parts = process.argv.slice(3)
const wants = (part) => !parts.length || parts.includes(part)
const repo = resolve(import.meta.dirname, '..'), P = 'harbour'
using tmp = mkdtempDisposableSync(join(tmpdir(), 'studio-give-motion-'))
process.env.AAA_HOME = join(tmp.path, 'store')
process.env.STUDIO_NOTES_DIR = join(tmp.path, 'notes')
delete process.env.CHARAKURU_DATA_DIR
// For the API the MCP server starts: a free port the queue does not move (tests/lib/slot-ports.mjs).
const free = createServer().listen(0, '127.0.0.1')
await once(free, 'listening')
process.env.AAA_PORT = String(free.address().port)
await new Promise((ok) => free.close(ok))
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14438, strictPort: false }, logLevel: 'error' })
const base = server.resolvedUrls.local[0], say = (...a) => console.log('[studio-give-motion]', ...a), same = assert.deepEqual
const sent = async (method, path, body) => {
  const r = await fetch(new URL(path, base), { method, headers: { 'Content-Type': 'application/json', 'X-Studio': '1' }, body: body && JSON.stringify(body) }), said = await r.json()
  assert.ok(r.ok, `${method} ${path}: ${JSON.stringify(said).slice(0, 300)}`)
  return said
}
const editor = (body) => sent('POST', `__studio/projects/${P}/editor`, body)
const mcp = (file) => import(pathToFileURL(join(repo, 'apps/node_modules/@modelcontextprotocol/client/dist', file)).href)
/** The texts of the page an agent reads, in their order: a hand up, sitting, a wave. */
const [UP, , WAVE] = [...readFileSync(join(repo, 'docs/studio/agents/poses.md'), 'utf8').replaceAll('\r\n', '\n').matchAll(/```json\n(.*?)\n```/gs)].map((m) => JSON.parse(m[1]))
const FRAMES = 1.8 * 60

let browser, client, films
try {
  browser = await launch()
  const errors = [], leaks = []
  const { Client } = await mcp('index.mjs'), { StdioClientTransport } = await mcp('stdio.mjs')
  client = new Client({ name: 'codex-mcp-client', version: '1' })
  await client.connect(new StdioClientTransport({ command: 'node', args: [join(repo, 'apps/mcp/index.mjs')], cwd: tmp.path, env: { ...process.env, STUDIO: base }, stderr: 'ignore' }))
  const call = async (name, args = {}) => {
    const r = await client.callTool({ name, arguments: args }, { timeout: 120000 }), text = r.content[0].text
    return { bad: r.isError ? text : undefined, data: r.isError ? undefined : JSON.parse(text), picture: r.content.find((c) => c.type === 'image')?.data }
  }
  let shots = 0
  const good = async (name, args = {}) => {
    let r = await call(name, args)
    // A busy computer may need longer than an agent's program waits: the tool says so, and the second one comes sooner.
    if (/not ready in time.*Try once more/.test(r.bad)) r = await call(name, args)
    assert.equal(r.bad, undefined, `${name} ${JSON.stringify(args).slice(0, 200)}: ${r.bad}`)
    if (process.env.SHOTS && r.picture) writeFileSync(join(process.env.SHOTS, `give-${++shots}-${name}.jpg`), Buffer.from(r.picture, 'base64'))
    return r
  }
  const bad = async (name, args, words) => {
    const r = await call(name, args)
    assert.match(r.bad ?? 'done: ' + JSON.stringify(r.data).slice(0, 200), words, JSON.stringify(args).slice(0, 200))
    assert.equal(r.picture, undefined)
  }
  const motions = async () => (await good('read_settings')).data.motions
  assert.equal((await editor({ action: 'agents', may: 'edit' })).may, 'edit')

  const open = async (query) => {
    const p = await browser.newPage({ viewport: { width: 1366, height: 768 }, serviceWorkers: 'block' })
    await p.route('**/*', (route) => {
      const url = route.request().url()
      return !url.startsWith(base) && /^https?:/.test(url) ? (leaks.push(url), route.abort()) : route.continue()
    })
    p.on('pageerror', (e) => errors.push(e.message))
    await p.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget()
      window.scenes = []
      window.__THREE_DEVTOOLS__.addEventListener('observe', (e) => e.detail.isScene && window.scenes.push(e.detail))
    })
    await p.goto(base + `?project=${P}&ws=animation&` + query)
    await p.waitForFunction(() => window.__studio?.ready && document.querySelector('canvas[data-ready]'), null, { timeout: 60000 })
    await p.evaluate(() => window.__studio.ready)
    return p
  }
  const run = (p, id, args) => p.evaluate(([id, args]) => window.__studio.commands.run(id, args), [id, args])
  /** The user's list has the clip by itself, under this name. */
  const listed = (p, clip, label) => p.waitForFunction(([clip, label]) => window.__studio.tl.list().find((c) => c.name === clip)?.label === label, [clip, label], { timeout: 30000 })
  const gone = (p, clip) => p.waitForFunction((clip) => !window.__studio.tl.list().some((c) => c.name === clip), clip, { timeout: 30000 })
  const plays = async (p, clip) => {
    await run(p, 'clip.play', clip)
    await p.waitForFunction((c) => window.__studio.now().name === c && window.__studio.tl.clip === c, clip, { timeout: 20000 })
  }
  /** How high its right hand is over its shoulder at frames of the clip, in metres, on the bones that carry the skin. */
  const hand = (p, frames) => p.evaluate(async (frames) => {
    const S = window.__studio, all = [], seen = (o) => !o || (o.visible && seen(o.parent))
    for (const scene of window.scenes) scene.traverse((o) => o.isSkinnedMesh && seen(o) && all.push(...o.skeleton.bones))
    const at = (is) => all.find((b) => is.test(b.name)) ?? (() => { throw Error('no such bone: ' + [...new Set(all.map((b) => b.name))].join(' ')) })()
    const wrist = at(/^(right_?hand|J_Bip_R_Hand|mixamorig:?RightHand)$/i), shoulder = at(/^(right_?upper_?arm|J_Bip_R_UpperArm|mixamorig:?RightArm)$/i), out = []
    for (const frame of frames) {
      S.tl.stop(true)
      S.tl.seek(frame / 60)
      for (let n = 0; n < 4; n++) await new Promise(requestAnimationFrame)
      const y = (b) => (b.updateWorldMatrix(true, false), b.matrixWorld.elements[13])
      out.push(+(y(wrist) - y(shoulder)).toFixed(3))
    }
    return out
  }, frames)
  const user = await open('item=figure')
  const write = (args) => good('give_motion', { item: 'figure', ...args })

  if (wants('write')) {
    // Is it there already? One like it is; what nobody has is told so.
    const found = (await good('find', { words: 'vẫy tay', list: 'motions' })).data.found
    assert.ok(found.some((m) => m.id === 'wave-1'), JSON.stringify(found).slice(0, 300))
    const near = (await good('read_settings', { motion: 'wave-1' })).data.motion
    assert.ok(near.text.keys.length > 2 && near.name, JSON.stringify(near).slice(0, 200))

    // Wrong at first: what is said is enough to put it right.
    const spoilt = structuredClone(WAVE)
    spoilt.keys[1].pose.R.from = 'sholder'
    await bad('give_motion', { item: 'figure', name: 'Wave', text: spoilt }, /"text\.keys\.1\.pose\.R\.from" is the text "sholder": it has to be .*shoulder/)
    await bad('give_motion', { item: 'figure', name: 'Wave', text: { keys: [] } }, /"text\.keys"/)
    await bad('give_motion', { item: 'figure', name: 'Wave', text: { keys: WAVE.keys.toReversed() } }, /"text\.keys/)
    const tried = (await write({ name: 'Wave', text: WAVE, try: true })).data
    same([tried.saved, await motions()], [false, []], 'nothing is kept of a try')

    const { clip, open: link, changes } = (await write({ name: 'Wave', text: WAVE })).data
    same([clip, changes], [tried.clip, tried.changes])
    same([...new URL(link).searchParams].slice(1), [['item', 'figure'], ['clip', clip]])
    await listed(user, clip, 'Wave')
    await plays(user, clip)
    const [rest, high, low, end] = await hand(user, [0, 24, 39, FRAMES - 1])
    assert.ok(rest < -0.3 && end < -0.3 && high > 0.08 && low > 0.02 && high > low, `the hand over the shoulder: ${[rest, high, low, end]} m`)

    // Looked at, checked, filmed.
    const three = await good('take_picture', { item: 'figure', clip, frames: [0, 24, 39] })
    same(three.data.moments.map((m) => m.frame), [0, 24, 39])
    const sides = await good('take_picture', { item: 'figure', clip, frame: 24, round: [0, 90, 180] })
    same(sides.data.sides.map((s) => s.degrees), [0, 90, 180])
    const checked = (await good('check_motion', { item: 'figure', clips: [clip] })).data
    same([checked.checked, checked.places, checked.rules, checked.ruled], [1, [], undefined, [clip]], checked.said)
    const { film, file, moments } = (await good('take_video', { item: 'figure', clip })).data
    films = dirname(file)
    const mp4 = readFileSync(file)
    same([film.frames, film.from, mp4.toString('latin1', 4, 8), mp4.readUInt32BE(mp4.indexOf('stsz', 0, 'latin1') + 12), moments.length], [FRAMES + 1, 0, 'ftyp', film.frames, 8], JSON.stringify(film))

    // Put right: the same clip, on the user's stage at the same moment.
    const higher = structuredClone(WAVE)
    for (const { pose } of higher.keys) if (pose.R) pose.R.at = [pose.R.at[0], 0.75, 0.2]
    const again = (await write({ motion: clip, text: higher })).data
    same([again.clip, again.changes[0].how, again.changes[0].name], [clip, 'changed', 'Wave'])
    await until('the correction did not reach the stage of the user', async () => (await hand(user, [24]))[0] > high + 0.05)
    const better = await good('take_picture', { item: 'figure', clip, frame: 24 })
    assert.ok(better.picture.length > 5000 && better.picture !== sides.picture)
    same((await good('read_settings', { motion: clip })).data.motion, { id: clip, name: 'Wave', text: higher })
    // One undo gives the first back, the next one takes it off, in the user's window too.
    await good('undo_changes', { revision: again.revision })
    await until('the first one did not come back', async () => Math.abs((await hand(user, [24]))[0] - high) < 0.01)
    const { revision } = (await write({ motion: clip, text: WAVE, name: 'Wave again' })).data
    await listed(user, clip, 'Wave again')
    await good('undo_changes', { revision })
    await listed(user, clip, 'Wave')
    await good('give_motion', { item: 'figure', motion: clip, remove: true })
    await gone(user, clip)
    same(await motions(), [])
    say(`write: refused in words three times, given, seen, checked and filmed (${film.frames} frames); the hand ${high} m over the shoulder, corrected and put back while the user looks on`)
  }

  if (wants('give')) {
    const api = `studio-api/v1/projects/${P}/avatars`, root = join(process.env.AAA_HOME, 'projects', P, 'avatars')
    const { updateCharacter } = await import('../pipelines/avatar/early-store.mjs'), { characterFolder } = await import('../apps/api/avatar/store/characters.mjs'), { sampleVRM } = await import('../packages/avatar/sample-vrm.mjs')
    const { id } = await sent('POST', api, { name: 'Kept' }), her = 'avatar:' + id
    await updateCharacter(characterFolder(id, root), (p, f) => {
      sample.models(p, f)
      sample.materials(p, f)
      sample.rig(p, f, sampleVRM({ name: 'Kept', expressions: false }))
      sample.expressions(p, f, sampleVRM({ name: 'Kept' }))
      p.app = { ...p.app, step: 'expressions' }
    }, { root })
    await sent('PATCH', `${api}/${id}/info`, { name: 'Kept', author: 'Maker', version: '1', contact: '', avatar: 'onlyAuthor', commercial: 'personalNonProfit', modify: 'prohibited', credit: 'required' })
    await bad('give_motion', { item: her, motion: 'folded-1' }, /./)
    await sent('POST', `${api}/${id}/review`, {})
    await sent('POST', `${api}/${id}/finish`, {})
    const p = await open('item=' + encodeURIComponent(her))
    await p.waitForFunction((i) => window.__studio.characters.project.probe(i)?.loaded, her, { timeout: 40000 })

    const first = (await write({ name: 'Wave', text: WAVE })).data, { clip } = first
    const given = (await good('give_motion', { item: her, motion: clip })).data
    assert.match(given.says, /^The user keeps this character to themself/)
    same([given.clip, given.changes[0].where], [clip, { item: her, itemName: 'Kept' }], 'her name is all that is told of her')
    same(await motions(), [{ item: 'figure', id: clip, name: 'Wave', kind: 'text' }, { item: her, id: clip, kind: 'text' }])
    await listed(p, clip, 'Wave')
    await plays(p, clip)
    const [rest, high, low] = await hand(p, [0, 24, 39])
    assert.ok(rest < -0.2 && high > 0.05 && high > low, `on her bones: ${[rest, high, low]} m`)
    for (const tool of ['take_picture', 'check_motion', 'take_video']) await bad(tool, tool === 'check_motion' ? { item: her, clips: [clip] } : { item: her, clip }, /keeps (this model|avatar:\w+) to themself/)

    // Corrected on the figure, she has the first one until it is given to her again.
    const lower = { pose: UP.pose }, fixed = (await write({ motion: clip, text: lower })).data
    await good('read_settings', { motion: clip })
    same((await hand(p, [39]))[0], low, 'hers is another')
    const twice = (await good('give_motion', { item: her, motion: clip })).data
    assert.equal(twice.changes[0].how, 'changed')
    await until('she did not get the new one', async () => Math.abs((await hand(p, [39]))[0] - low) > 0.02)
    // What somebody built on is not taken back under them.
    await bad('undo_changes', { revision: given.revision }, /./)
    for (const { revision } of [twice, fixed]) await good('undo_changes', { revision })
    await until('hers did not come back', async () => Math.abs((await hand(p, [39]))[0] - low) < 0.01)
    await good('undo_changes', { revision: given.revision })
    await gone(p, clip)
    await good('undo_changes', { revision: first.revision })
    same(await motions(), [])
    await p.close()
    say(`give: to a character of the workshop, ${high} m over her shoulder, and no picture of her; four undone, the last first`)
  }

  if (wants('set')) {
    const all = (await good('find', { words: 'one-handed sword', list: 'motions' })).data.found, SET = all[0].id
    const { moves } = JSON.parse(readFileSync(join(repo, 'apps/api/motion-library.json'), 'utf8')).sets.find((m) => m.id === SET)
    same([SET, moves.length, all[0].group], ['one-handed-sword-1', 10, 'Movesets'], JSON.stringify(all).slice(0, 300))
    await bad('give_motion', { item: 'figure', motion: SET }, /This is a set of moves: give it as "set"/)
    await bad('give_motion', { item: 'figure', set: moves[0] }, /There is no such set of moves/)
    const given = (await good('give_motion', { item: 'figure', set: SET })).data
    same([given.clip, given.changes.length, await motions()], [SET, 1, [{ item: 'figure', id: SET, name: 'One-handed sword', kind: 'set' }]])
    await listed(user, SET, 'Kiếm một tay')
    const has = (ids) => user.evaluate((ids) => window.__studio.tl.list().flatMap((c) => (ids.includes(c.name) ? [c.name] : [])), ids)
    same(await has([SET, ...moves]), [SET, ...moves], 'the set and its moves, in its order')
    same((await good('describe_item', { item: 'figure', clip: SET })).data.clips[0].hits, [42, 64, 93], 'the blows as the chain has them')
    const checked = (await good('check_motion', { item: 'figure', clips: [SET, moves[1]] })).data
    same([checked.ruled, (checked.rules ?? []).filter((r) => r.clip !== SET && r.clip !== moves[1])], [[SET, moves[1]], []], checked.said)

    // A cut of its own, with a sword and a blow.
    const { text } = (await good('read_settings', { motion: moves[1] })).data.motion, sword = () => user.evaluate(() => { const found = []; for (const scene of window.scenes) scene.traverseVisible((o) => o.name === 'sword' && o.children.some((c) => c.userData.studio) && found.push(o.parent.name)); return found.length })
    same([text.sword, text.keys.filter((k) => k.hit).length], ['right', 1])
    const { clip } = (await write({ name: 'Cut', text })).data
    await listed(user, clip, 'Cut')
    await plays(user, clip)
    await until('no sword is in the hand', async () => (await sword()) === 1)
    same(await user.evaluate((clip) => window.__studio.tl.list().find((c) => c.name === clip).hits.map((s) => Math.round(s * 60)), clip), [18])
    await good('take_picture', { item: 'figure', clip, frame: 18 })
    await plays(user, 'stand-1')
    await until('the sword stays in the hand', async () => !(await sword()))
    await good('give_motion', { item: 'figure', motion: clip, remove: true })
    await good('undo_changes', { revision: given.revision })
    await gone(user, SET)
    same([await has([SET, ...moves]), await motions()], [[], []], 'the moves went with the set')
    say('set: one row brings the chain and ten moves, one undo takes them; a cut of the agent has the grey sword and its blow')
  }

  if (wants('picture')) {
    const png = sample.png(300, 400, 0xb0), file = async (bytes) => (await fetch(new URL(`__studio/projects/${P}/references/file`, base), { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-Studio': '1' }, body: bytes })).json()
    const { hash, type } = await file(png), keeps = (body) => sent('POST', `__studio/projects/${P}/references`, body), reference = 'ref-' + hash.slice(0, 10), place = { item: 'figure', clip: 'stand-1', hash }
    await keeps({ action: 'keep', reference: { ...place, type, name: 'pose.png', offset: 0, fps: 30 } })
    await bad('give_motion', { item: 'figure', name: 'Like it', text: UP, reference }, /./)
    await keeps({ action: 'agents', ...place, agents: true })
    const { clip } = (await write({ name: 'Like it', text: UP, reference })).data
    await listed(user, clip, 'Like it')
    await plays(user, clip)
    await until('the picture does not stand beside the clip', () => user.evaluate(() => { const r = window.__studio.ref.state(); return r.loaded && r.picture && r.name === 'pose.png' && r.kept && !r.agents }))
    const seen = await good('take_picture', { item: 'figure', clip, frame: 30, reference })
    same([seen.data.beside, seen.data.moments], [{ id: reference, name: 'pose.png' }, [{ frame: 30 }]])
    say('picture: refused while it is closed; then written after it, beside the clip for the user and beside the figure for the agent')
  }

  await user.close()
  same([errors, leaks], [[], []])
} finally {
  await client?.close().catch(() => {})
  await browser?.close()
  await server.close()
  if (films) rmSync(films, { recursive: true, force: true })
}

async function until(what, is, ms = 30000) {
  for (const end = Date.now() + ms; !(await is()); await new Promise((ok) => setTimeout(ok, 100))) assert.ok(Date.now() < end, what)
}
