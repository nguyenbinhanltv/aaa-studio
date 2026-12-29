// An agent in a window of the Studio (docs/planning/agent-access.md, AX6): the switch, the calls, the end of them.
//   node tests/studio-agent.mjs <buildDir> [marks|switch|calls|stop|covered|film|told|proposals|tools|reference|own]     on harbour (tests/lib/harbour.mjs)
// Port 14292 (or STUDIO_AGENT_PORT, to run parts beside each other), a temporary AAA_HOME, headless Chrome with --mute-audio, every request off the machine refused.
//   marks    each command the Studio has, in every workspace and effect room, says in apps/studio/agent/marks.ts whether an
//            agent may look with it, change with it or not use it, and no mark is left of a command that went
//   switch   off after every load, and nothing reaches the window then; on only by the user's press in Tài nguyên or the
//            palette, no command an agent may run opens it; the bar says so in either theme; three windows at most; off again
//            by the same switch, by a reload and by closing; the bar is lit while an agent works, in a narrow window too, where
//            its words are for a screen reader only
//   calls    a place, a command, a picture of the stage alone, a frame's cost; a command that changes work only once the user
//            lets agents edit; the user's own commands refused with what to do instead; silent, without touching the mix the
//            user set; left alone while the user writes a note
//   stop     Esc in the middle of a call, with a card open too: the call and the one after it hear that the user stopped them,
//            the long job it began ends, also in the middle of the command that began it, the window is closed to agents; Esc
//            between two calls on the bare stage does the same. While a long job runs, whoever began it, only the state answers,
//            and one the user began goes on after the agent was stopped
//   covered  a window the browser draws no frames for opens a place and gives its picture all the same, and says why it has
//            no speed; a long job goes on there, an agent's and one the user began before, also when the window is looked at
//            in between, and the next picture comes when it is done or stopped; without a call and a job it rests, and so it
//            does once it is closed to agents in the middle of one; what a move costs there has no times between its frames
//   film     a clip as an MP4 in a browser of the agent's own: as many frames as asked for, 60 a second, its moments as one
//            picture; once round on plain green; with sound; too long for who waits is refused soon, with the command that
//            makes it, which works; what is no film of a clip is refused, a model the user keeps to themself too
//   told     after a model the user keeps to themself another one stands on the stage: nothing an agent hears has a material, a
//            held value, a clip or a job of the one before, and no picture has the path of its clip, in the state, its link, a scan, the choices of every command and
//            the refusals, while the user's own link and list keep them; a refusal says whether it is about who stands there
//   proposals   read, offer and review motion changes. Expired requests and disconnected callers leave no draft.
//   tools    the task T2 of the plan through the MCP server: an effect placed at frame 20 of a clip, saved, seen in the
//            user's window, and in a hidden browser when none is open
//   reference  ML9: the user's reference picture beside the stage, by its id also from the clip of a model they keep to themself,
//            whose name nobody hears; beside one moment, after several and after the sides; closed, unknown, a video or taken back
//            in the middle it does not come; and check_motion reads a motion written as text by the rules of the Motion library
//   own      no Studio runs (AX12): the picture comes from one the tools start themselves, its link names the user's, and
//            nothing goes on once the program has ended; without a browser there is the link in place of the picture
import './lib/harbour.mjs'
import './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { execFile, execFileSync, spawnSync } from 'node:child_process'
import { mkdtempDisposableSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { markOf } from '../apps/studio/agent/marks.ts'
import { sampleVRM } from '../packages/avatar/sample-vrm.mjs'
import { clipGlb, glb } from './lib/clip-glb.mjs'
import { riggedGlb, turned } from './lib/rigged-glb.mjs'
import { buildDir, launch, still } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/studio-agent.mjs <buildDir> [marks|switch|calls|stop|covered|film|told|proposals|tools|reference|own]', true)
const parts = process.argv.slice(3)
const wants = (part) => !parts.length || parts.includes(part)
const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const repo = resolve(import.meta.dirname, '..'), P = 'harbour', PORT = Number(process.env.STUDIO_AGENT_PORT || 14292)
using tmp = mkdtempDisposableSync(join(tmpdir(), 'studio-agent-'))
process.env.AAA_HOME = join(tmp.path, 'store')
process.env.STUDIO_NOTES_DIR = join(tmp.path, 'notes')
// For the API the MCP server starts: a free port the queue does not move (tests/lib/slot-ports.mjs).
const free = createServer().listen(0, '127.0.0.1')
await once(free, 'listening')
process.env.AAA_PORT = String(free.address().port)
await new Promise((ok) => free.close(ok))
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: PORT, strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const say = (...a) => console.log('[studio-agent]', ...a)

const post = async (path, body) => {
  const r = await fetch(base + '__studio/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Studio': '1' }, body: JSON.stringify(body) })
  return { status: r.status, ...(await r.json()) }
}
const windows = async () => (await fetch(base + '__studio/windows')).json()
const ask = (does, args = {}, more = {}) => post('windows/call', { does, args, by: 'Codex', ...more })
/** An answer that has to be good. */
const get = async (does, args, more) => {
  const r = await ask(does, args, more)
  assert.equal(r.status, 200, `${does} ${JSON.stringify(args)}: ${r.error}`)
  return r
}
const refused = async (does, args, words, status = 409) => {
  const r = await ask(does, args)
  assert.equal(r.status, status, `${does} ${JSON.stringify(args)}: ${JSON.stringify(r).slice(0, 300)}`)
  assert.match(r.error, words)
}
const until = async (what, is, ms = 10000) => {
  for (const end = Date.now() + ms; !(await is()); await new Promise((ok) => setTimeout(ok, 50))) assert.ok(Date.now() < end, what)
}

const alive = (pid) => {
  try {
    return process.kill(pid, 0)
  } catch {
    return false
  }
}
/** The MCP library's client, from the packages of apps/. */
const at = (file) => import(pathToFileURL(join(repo, 'apps/node_modules/@modelcontextprotocol/client/dist', file)).href)

let browser
const clients = []
try {
  browser = await launch()
  const errors = [], leaks = []
  const page = async (at = '?project=harbour&ws=animation&item=keeper', before) => {
    const p = await browser.newPage({ viewport: { width: 1366, height: 768 }, serviceWorkers: 'block' })
    await p.route('**/*', (route) => {
      const url = route.request().url()
      return !url.startsWith(base) && /^https?:/.test(url) ? (leaks.push(url), route.abort()) : route.continue()
    })
    p.on('pageerror', (e) => errors.push(e.message))
    if (before) await p.addInitScript(before)
    await p.goto(base + at)
    await ready(p)
    return p
  }
  const ready = async (p) => {
    await p.waitForFunction(() => window.__studio?.ready && document.querySelector('canvas[data-ready]'), null, { timeout: 60000 })
    await p.evaluate(() => window.__studio.ready)
  }
  const run = (p, id, args) => p.evaluate(([id, args]) => window.__studio.commands.run(id, args), [id, args])
  /** A command that ends with the long job it begins: begun, not waited for. */
  const begin = (p, id) => p.evaluate((id) => void window.__studio.commands.run(id), id)
  /** The user's press, from the palette or the panel; here by its command. */
  const open = async (p) => assert.equal(await run(p, 'agent.window', true), true, 'the window did not open')
  const mark = (p) => p.locator('[data-ui="agent"]')

  if (wants('marks')) {
    const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', 'apps/studio', 'packages', 'projects/harbour'], { cwd: repo, encoding: 'utf8' }).split('\n').filter((f) => f.endsWith('.ts') && !f.endsWith('agent/marks.ts'))
    const source = files.map((f) => readFileSync(join(repo, f), 'utf8')).join('\n')
    // The buttons of effect rooms, which need the room open to be asked for.
    const seen = new Map([...source.matchAll(/\b(?:id|cmd): "((?:room|pad|dossier|lib|sfx|vfx|skill|anim)\.[\w.-]*\w)"/g)].map((m) => [m[1], 'the source']))
    const p = await page('?project=harbour&ws=character&avatars=mock')
    const take = async (where) => {
      for (const id of await p.evaluate(() => window.__studio.commands.list().map((c) => c.id))) if (!seen.has(id)) seen.set(id, where)
    }
    for (const ws of ['charakuru', 'animation', 'motions', 'vfx', 'sfx', 'library', 'arena', 'character']) {
      await run(p, 'ws.show', ws)
      await p.waitForFunction(() => !document.querySelector('[data-lazy="loading"]'))
      await take('the workspace ' + ws)
    }
    await run(p, 'ws.show', 'library')
    // Every room of the Studio's library opens by its id, listed or not.
    const rooms = readdirSync(join(repo, 'apps/studio/vfx/rooms')).map((f) => f.replace(/\.ts$/, '')).filter((id) => id !== 'names')
    assert.ok(rooms.length > 10, `${rooms.length} rooms`)
    for (const id of rooms) {
      await run(p, 'vfx.room.open', id)
      await p.waitForFunction((id) => window.__studio.snapshot().room?.id === id, id)
      await take('the room ' + id)
    }
    // What a workspace brings with its own chunk is there now.
    for (const id of ['lib.place', 'sfx.pick', 'avatar.pick', 'motions.search']) assert.ok(seen.get(id), id + ' was not found')
    const bare = [...seen].filter(([id]) => !markOf(id)).map(([id, where]) => `${id} (${where})`)
    assert.deepEqual(bare, [], 'commands without a mark: say in apps/studio/agent/marks.ts what an agent may do with them')
    // Those with names put together where they are made (`ws.${id}`) were seen in the page.
    const marked = [...readFileSync(join(repo, 'apps/studio/agent/marks.ts'), 'utf8').matchAll(/\w+(?:\.\w+)+/g)].map((m) => m[0]).filter(markOf)
    assert.ok(marked.length > 200, `${marked.length} marks read`)
    const gone = marked.filter((id) => !seen.has(id) && !source.includes(`"${id}"`) && !source.includes(`'${id}'`))
    // Of a project's own practice and rooms: that Studio Demo has them is asked in its own browser test (studio-ui.mjs clips).
    const DEMO = ['arena.ink', 'arena.legacy', 'room.rose.peak', 'room.rose.reset', 'room.cast.reset', 'room.cast.beat', 'room.cast.sfx', 'fight.reset']
    assert.deepEqual(gone, DEMO, 'marks of commands that are gone')
    assert.deepEqual(marked.filter((id) => markOf(id).use === 'never' && !markOf(id).why), [])
    say(`${seen.size} commands, each with its mark: ${['look', 'edit', 'never'].map((u) => `${[...seen.keys()].filter((id) => markOf(id).use === u).length} ${u}`).join(', ')}`)
    await p.close()
  }

  if (wants('switch')) {
    const p = await page()
    assert.deepEqual(await windows(), [])
    await refused('state', {}, /Only the user opens one/, 404)
    for (const id of ['agent.window', 'agent.stop']) assert.equal(markOf(id).use, 'never')
    // In Tài nguyên, beside "Được sửa".
    await p.click('[data-cmd="project.edit"]')
    const row = p.locator('[data-dialog="project"] [data-agents-window]')
    await row.waitFor()
    assert.equal(await row.getAttribute('aria-checked'), 'false')
    await row.focus()
    await p.keyboard.press('Space')
    await mark(p).waitFor()
    assert.equal(await row.getAttribute('aria-checked'), 'true')
    assert.deepEqual((await windows()).map(({ project, busy }) => [project, busy]), [[P, false]])
    await p.addScriptTag({ path: AXE })
    for (const theme of ['light', 'dark']) {
      await p.evaluate((t) => void (document.documentElement.dataset.theme = t), theme)
      await p.waitForTimeout(250)
      await still(p)
      for (const part of ['[data-dialog="project"] [data-agents]', '[data-ui="agent"]']) {
        const bad = await p.evaluate(async (at) => (await window.axe.run(at, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${n.target}`)), part)
        assert.deepEqual(bad, [], `${part} in ${theme}`)
      }
      if (process.env.STUDIO_AGENT_SHOTS) await p.screenshot({ path: join(process.env.STUDIO_AGENT_SHOTS, `agent-${theme}.png`) })
    }
    await row.click()
    await until('the switch did not close it', async () => !(await windows()).length)
    assert.equal(await mark(p).count(), 0)
    await refused('state', {}, /Only the user opens one/, 404)
    // Three windows; a fourth is told so and stays closed.
    await p.keyboard.press('Escape')
    await open(p)
    const more = [await page(), await page(), await page()]
    await open(more[0])
    await open(more[1])
    assert.equal(await run(more[2], 'agent.window', true), false)
    await more[2].locator('[data-ui="toasts"] [data-hook="toast"]').filter({ hasText: 'ba cửa sổ khác' }).first().waitFor()
    assert.equal((await windows()).length, 3)
    await refused('state', {}, /Say which as "window"/)
    const ids = (await windows()).map((w) => w.window)
    assert.equal((await get('state', {}, { window: ids[1] })).window, ids[1])
    // A reload and closing the window close the line; nothing opens it again.
    await more[0].reload()
    await ready(more[0])
    await more[1].close()
    await until('a reload or a closed window kept its line', async () => (await windows()).length === 1)
    assert.equal(await mark(more[0]).count(), 0)
    for (const w of [p, more[0], more[2]]) await w.close()
    await until('a line outlived its window', async () => !(await windows()).length)
    say('off until the user presses it, off again by itself; at most three')
  }

  if (wants('calls')) {
    const p = await page()
    const mix = () => p.evaluate(() => localStorage.getItem('vesper_audio_mix_v1'))
    const before = await mix()
    await open(p)
    // Lit while a call runs and for a moment after, in either theme; at 1024 px, where no words show, that is all that tells it.
    await p.addScriptTag({ path: AXE })
    await p.setViewportSize({ width: 1024, height: 768 })
    const looks = () => mark(p).evaluate((e) => { const s = getComputedStyle(e); return [e.dataset.works, s.backgroundColor, s.borderColor, getComputedStyle(e.querySelector('svg')).color] })
    for (const theme of ['light', 'dark']) {
      await p.evaluate((t) => void (document.documentElement.dataset.theme = t), theme)
      await p.waitForFunction(() => document.querySelector('[data-ui="agent"]').dataset.works === 'false')
      await still(p)
      const rest = await looks()
      await get('state')
      // The bar is painted a frame after the answer is sent, and stays lit for 4 s.
      await until(`the bar is not lit in ${theme}`, async () => (await looks())[0] === 'true')
      await still(p)
      const works = await looks(), title = await mark(p).getAttribute('title')
      const bad = await p.evaluate(async () => (await window.axe.run('[data-ui="agent"]', { runOnly: ['color-contrast'] })).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${n.target}`)))
      assert.deepEqual([rest[0], works[0], bad], ['false', 'true', []], `the bar in ${theme}`)
      assert(works.slice(1).every((x, i) => x !== rest[i + 1]), `in ${theme} the bar looks the same at work as at rest: ` + JSON.stringify([rest, works]))
      assert.match(title, /^Codex: /, 'pointed at, the bar says who works')
    }
    await p.evaluate(() => delete document.documentElement.dataset.theme)
    await p.setViewportSize({ width: 1366, height: 768 })
    const clips = await p.evaluate(() => window.__studio.timeline.list().map(({ name, dur, fps = 30 }) => ({ name, frames: Math.round(dur * fps) })))
    const clip = clips.find((c) => c.frames > 40)
    const { answer: at } = await get('open', { item: 'keeper', clip: clip.name, frame: 20 })
    assert.deepEqual([at.project, at.workspace, at.item.id, at.clip.name, at.clip.frame, at.clip.frames, at.clip.playing], [P, 'animation', 'keeper', clip.name, 20, clip.frames, false])
    assert.match(await mark(p).textContent(), /Codex/)
    assert.equal(await p.evaluate(() => window.__studio.snapshot().clip), clip.name)
    // The bar calls them what the lists call them: "Người gác cảng · Rung chuông", not "keeper · HBR_BELL"; an item that was not on
    // the stage, once it is.
    const says = (what) => until(`the bar does not say "${what}"`, async () => (await mark(p).locator('[data-hook="agent-words"]').textContent()) === what)
    await get('open', { item: 'crane', move: 'raise' })
    await says('Codex: mở Cần cẩu bến · Nhấc thùng')
    await get('open', { item: 'keeper', clip: 'HBR_BELL' })
    await says('Codex: mở Người gác cảng · ' + (await p.evaluate(() => document.querySelector('#studio [data-clip="HBR_BELL"] span').textContent)))
    await get('open', { item: 'keeper', clip: clip.name, frame: 20 })
    assert.match(at.open, new RegExp(`clip=${clip.name}`))
    await refused('open', { item: 'nobody' }, /There is no item "nobody"/)
    await refused('open', { clip: 'none' }, /has no clip "none"/)
    // By what people call it, in either language; of several, those are told.
    for (const said of ['H1', 'bổ sào nặng']) assert.equal((await get('open', { clip: said, frame: 3 })).answer.clip.name, 'HBR_H1')
    await refused('open', { clip: 'dây' }, /3 clips of keeper fit "dây": HBR_ROPE_1/)
    await refused('open', { clip: clip.name, frame: clip.frames + 1 }, new RegExp(`frames 0 to ${clip.frames}`))
    await refused('open', { clip: clip.name, move: 'x' }, /not both/)
    await refused('dance', {}, /"does" is one of/, 400)

    const { answer: found } = await get('state', { commands: 'goc may' }) // Vietnamese words without their marks
    assert.ok(found.commands.some((c) => c.command === 'camera.shot') && found.commands.every((c) => markOf(c.command).use !== 'never'))
    const { answer: one } = await get('state', { commands: 'camera.shot' })
    assert.deepEqual(one.commands.map((c) => c.command), ['camera.shot'])
    assert.deepEqual(one.commands[0].choices.map((c) => c.takes), ['full', 'portrait', 'back'])
    const { answer: ran } = await get('run', { command: 'camera.shot', args: 'portrait' })
    assert.deepEqual([ran.ran, ran.window.camera, ran.saved], ['camera.shot', 'portrait', undefined])
    // Said as it is seen: by the angle asked for, and by the hand that turned it since. The ground is the stage's own two.
    assert.deepEqual([ran.window.view, ran.window.ground], ['from the front, close to the head', 'light'])
    const { answer: behind } = await get('open', { camera: 'back', ground: 'dark' })
    assert.deepEqual([behind.view, behind.ground, await p.evaluate(() => window.__studio.snapshot().arena)], ['from behind, all of it', 'dark', 'neutral-grid:dark'])
    for (let n = 0; n < 6; n++) await run(p, 'camera.left')
    await p.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
    const { answer: turned } = await get('state')
    assert.match(turned.view, /^from its (left|right) side, all of it$/)
    assert.equal(turned.camera, 'back')
    await refused('open', { ground: 'red' }, /There is no ground "red"\. There are: light, dark/)
    assert.equal((await get('open', { ground: 'light', camera: 'full' })).answer.ground, 'light')
    // HU7: what the window has and the project does not, in the user's words and at once, though no look a second later is due.
    const unsaved = async () => (await get('state')).answer.unsaved
    assert.deepEqual(await unsaved(), [], 'something is unsaved in a window just opened')
    const held = await p.evaluate(() => {
      const { shader } = window.__studio, m = shader.scan().find((e) => e.uniforms.some((u) => u.kind === 'number')), u = m.uniforms.find((x) => x.kind === 'number')
      return shader.hold(m.key, u.name, u.value + 0.25), [m.key, u.name]
    })
    assert.deepEqual(await unsaved(), ['Giá trị shader đang giữ'], 'a value held')
    await p.evaluate(() => window.__studio.commands.run('shader.releaseAll'))
    assert.deepEqual([held.length, await unsaved()], [2, []], 'given back')
    await refused('run', { command: 'camera.shot' }, /needs "args"/)
    await refused('run', { command: 'nothing.here' }, /has no command/)
    await refused('run', { command: 'lib.place' }, /they let agents only look|is not here yet/)
    for (const [command, words] of [['sfx.play', /stays silent/], ['project.edit', /Saving is the user's/], ['agent.window', /Only the user opens/], ['notes.save', /add_note/], ['qa.shot', /take_picture/], ['practice.enter', /user's to play/]])
      await refused('run', { command }, words)

    // The stage without what lies over it, as a JPEG.
    const { picture } = await get('picture', {})
    const jpeg = Buffer.from(picture, 'base64')
    assert.deepEqual([...jpeg.subarray(0, 3)], [0xff, 0xd8, 0xff])
    const [w, h, colours] = await p.evaluate(async (src) => {
      const i = new Image()
      i.src = 'data:image/jpeg;base64,' + src
      await i.decode()
      const c = new OffscreenCanvas(32, 32).getContext('2d')
      c.drawImage(i, 0, 0, 32, 32)
      const d = c.getImageData(0, 0, 32, 32).data
      return [i.width, i.height, new Set(Array.from({ length: 1024 }, (_, n) => `${d[n * 4] >> 4},${d[n * 4 + 1] >> 4},${d[n * 4 + 2] >> 4}`)).size]
    }, picture)
    const canvas = await p.evaluate(() => { const r = document.querySelector('canvas[data-ready]').getBoundingClientRect(); return r.width / r.height })
    assert.ok(Math.abs(w / h - canvas) < 0.02 && w <= 1280 && colours > 12, `${w}x${h}, ${colours} colours`)
    // A workspace with a page of its own over the stage gives the stage too; the workshop gives none.
    await run(p, 'ws.show', 'library')
    assert.ok((await get('picture', {})).picture.length > 5000)
    await run(p, 'ws.show', 'charakuru')
    await refused('picture', {}, /private/)

    // The keeper alone has 312 triangles.
    const { answer: cost } = await get('cost', { item: 'keeper', clip: clip.name })
    assert.ok(cost.frame.calls > 0 && cost.frame.triangles > 312 && cost.gpuMegabytes > 0 && cost.speed.fps > 0, JSON.stringify(cost))

    // What changes the user's work waits for "Được sửa".
    await run(p, 'ws.show', 'library')
    await p.waitForFunction(() => window.__studio.commands.has('lib.pick'))
    const effect = JSON.parse(readFileSync(join(repo, 'apps/api/library.json'), 'utf8')).effects[0].id
    await get('run', { command: 'lib.pick', args: effect })
    await refused('run', { command: 'lib.place' }, /they let agents only look at this project/)
    assert.equal((await post(`projects/${P}/editor`, { action: 'agents', may: 'edit' })).may, 'edit')
    await get('run', { command: 'lib.room', args: effect })
    const { answer: placed } = await get('run', { command: 'lib.place' })
    assert.match(placed.saved, /Not saved/)
    await until('the effect was not placed', () => p.evaluate(() => window.__studio.vfx.placed().length === 1))
    await run(p, 'history.undo')
    await until('it could not be undone', () => p.evaluate(() => window.__studio.vfx.placed().length === 0))

    // Silent since the first call, for the user too, until they press something; what they set stays.
    await run(p, 'ws.show', 'sfx')
    const sounds = () => p.evaluate(() => window.__studio.commands.run('sfx.play'))
    await p.waitForFunction(() => window.__studio.commands.has('sfx.play'))
    await get('run', { command: 'sfx.pick', args: JSON.parse(readFileSync(join(repo, 'projects/harbour/catalog/contents.json'), 'utf8')).sounds[0].id })
    assert.equal(await sounds(), false)
    assert.equal(await mix(), before)
    await p.locator('[data-ui="status"]').click({ position: { x: 4, y: 4 } })
    assert.notEqual(await sounds(), false)

    // A note being written is not disturbed.
    await run(p, 'ws.show', 'animation')
    await run(p, 'notes.open')
    await p.waitForFunction(() => window.__studio.notes.writing)
    assert.equal((await ask('state')).status, 200)
    await refused('open', { item: 'keeper' }, /writing a note/)
    await p.close()
    say('places, commands, pictures and costs, silent; the user\'s own stays theirs')
  }

  if (wants('stop')) {
    const p = await page()
    // Its long job takes two frames for each of the clip, and has to outlast the 20 s that a call waits for it, on a screen of
    // any speed: so the page gets its frames later until that job has ended.
    await p.evaluate(() => {
      const own = window.requestAnimationFrame
      window.requestAnimationFrame = (f) => own.call(window, () => setTimeout(() => f(performance.now()), 12))
      window.__fast = () => void (window.requestAnimationFrame = own)
    })
    await open(p)
    const clip = await p.evaluate(() => window.__studio.timeline.list().find((c) => c.dur > 8).name)
    await get('open', { clip })
    // A long job of its own has the stage: whatever would move it is refused, and the state answers.
    await get('run', { command: 'anim.markers.feet', args: true })
    await get('run', { command: 'anim.markers.bake' })
    const jobs = () => p.evaluate(() => window.__studio.tasks.list().map((x) => x.label))
    const [label] = await jobs(), RUNS = /^"(.+)" is running in this window and has the stage until it is done\. .*under "running"/
    for (const [does, args] of [['open', { item: 'crane' }], ['picture', { round: [0, 90] }], ['cost', {}], ['run', { command: 'camera.shot', args: 'back' }]]) {
      const r = await ask(does, args)
      assert.deepEqual([r.status, RUNS.exec(r.error)?.[1]], [409, label], `${does} beside a long job: ${r.error}`)
    }
    const { item: { id }, camera, running } = (await get('state')).answer
    assert.deepEqual([id, camera, running.map((x) => x.name)], ['keeper', 'full', [label]])
    // Esc ends it, and a call that takes two seconds.
    await run(p, 'agent.stop')
    await until('its long job went on', async () => !(await jobs()).length)
    await p.evaluate(() => window.__fast())
    await open(p)
    const long = ask('cost'), next = ask('state')
    await p.waitForFunction(() => document.querySelector('[data-ui="agent"]')?.dataset.works === 'true')
    await run(p, 'guide.toggle') // a card over the page has Esc for itself, but not while an agent works
    await p.keyboard.press('Escape')
    for (const r of [await long, await next]) {
      assert.equal(r.status, 409)
      assert.match(r.error, /The user stopped you/)
    }
    assert.deepEqual(await windows(), [])
    assert.equal(await mark(p).count(), 0)
    assert.equal(await p.evaluate(() => /native code/.test(window.requestAnimationFrame.toString())), true, 'the browser has its frames back')
    await refused('state', {}, /Only the user opens one/, 404)
    // Esc while the command of an agent is still at work ends the job it began.
    await run(p, 'guide.toggle')
    await open(p)
    await get('run', { command: 'anim.markers.feet', args: true })
    const bakes = ask('run', { command: 'anim.markers.bake' })
    await until('the job did not begin', async () => (await jobs()).length === 1)
    await p.keyboard.press('Escape')
    assert.match((await bakes).error, /The user stopped you/)
    await until('the job of a command that was stopped went on', async () => !(await jobs()).length)
    await run(p, 'anim.markers.feet', false)
    // A job the user begins while an agent measures ends that call, and goes on when the agent is stopped.
    await open(p)
    const measures = ask('cost')
    await p.waitForFunction(() => document.querySelector('[data-ui="agent"]')?.dataset.works === 'true')
    await run(p, 'anim.markers.feet', true)
    await begin(p, 'anim.markers.bake')
    const [theirs] = await jobs(), ended = await measures
    assert.deepEqual([ended.status, RUNS.exec(ended.error)?.[1]], [409, theirs], 'a job of the user\'s, begun while an agent measures: ' + ended.error)
    await run(p, 'agent.stop')
    await p.waitForTimeout(1000)
    assert.deepEqual(await jobs(), [theirs], 'the user\'s own job ended with the agent')
    await p.evaluate(() => window.__studio.commands.run('task.cancel', window.__studio.tasks.list()[0].id))
    await until('the user\'s own job did not end', async () => !(await jobs()).length)
    await run(p, 'anim.markers.feet', false)
    // Between two calls: Esc on the bare stage.
    await open(p)
    await get('state')
    await p.waitForFunction(() => document.querySelector('[data-ui="agent"]')?.dataset.works === 'false', null, { timeout: 8000 })
    await p.evaluate(() => document.activeElement?.blur())
    await p.keyboard.press('Escape')
    await until('Esc between two calls did not close it', async () => !(await windows()).length)
    // The button does the same.
    await open(p)
    await mark(p).locator('button').click()
    await until('the button did not close it', async () => !(await windows()).length)
    await p.close()
    // Stopped in the middle of several steps, while the keeper's file is on its way: the steps that are left are not done.
    const q = await page('?project=harbour&ws=animation&item=crane')
    let arrives, asked
    const way = new Promise((r) => (arrives = r)), wanted = new Promise((r) => (asked = r))
    await q.route('**/keeper.glb', async (route) => { asked(); await way; await route.continue() })
    await open(q)
    const shot = await q.evaluate(() => window.__studio.snapshot().shot)
    const steps = ask('open', { item: 'keeper', camera: 'back' })
    await wanted
    await q.keyboard.press('Escape')
    assert.equal((await steps).status, 409)
    arrives()
    await until('the item that was on its way did not come', () => q.evaluate(() => window.__studio.characters.model().meshes > 0 && window.__studio.snapshot().item === 'keeper'))
    await q.waitForTimeout(800)
    assert.equal(await q.evaluate(() => window.__studio.snapshot().shot), shot, 'the camera was moved after Esc')
    await q.close()
    say('Esc and the button stop it, whatever is open')
  }

  if (wants('covered')) {
    // As Chrome does with a window another one covers: the page is hidden and is given no frame.
    const p = await page(undefined, () => {
      const ask = window.requestAnimationFrame.bind(window)
      const held = []
      window.covered = false
      window.requestAnimationFrame = (f) => (window.covered ? held.push(f) : ask((now) => (window.covered ? held.push(f) : f(now))))
      window.cover = (on) => {
        window.covered = on
        document.dispatchEvent(new Event('visibilitychange'))
        if (!on) for (const f of held.splice(0)) ask(f)
      }
      Object.defineProperty(document, 'hidden', { get: () => window.covered })
      // A computer with more to do: the clock of the covered window (apps/studio/agent/frames.ts) comes late.
      window.Worker = class extends Worker {
        postMessage(...m) {
          if (window.slow && m[0] === 0) setTimeout(() => super.postMessage(...m), 700)
          else super.postMessage(...m)
        }
      }
    })
    await open(p)
    const clip = await p.evaluate(() => window.__studio.timeline.list()[1].name)
    await p.evaluate(() => window.cover(true))
    const { answer: at } = await get('open', { item: 'crane' })
    assert.deepEqual([at.item.id, at.seen], ['crane', false])
    const { picture, answer } = await get('picture', { item: 'keeper', clip, frame: 5 })
    if (process.env.STUDIO_AGENT_SHOTS) writeFileSync(join(process.env.STUDIO_AGENT_SHOTS, 'covered.jpg'), Buffer.from(picture, 'base64'))
    assert.ok(picture.length > 5000, `an empty picture, ${picture.length}`)
    assert.deepEqual([answer.item.id, answer.clip.frame], ['keeper', 5])
    await p.evaluate(() => (window.slow = true))
    const { picture: late } = await get('picture')
    assert.ok(late.length > picture.length / 2, `a frame that came late gave an empty picture, ${late.length} of ${picture.length}`)
    await p.evaluate(() => (window.slow = false))
    const { answer: cost } = await get('cost', {})
    assert.equal(cost.speed, null)
    assert.match(cost.why, /in the background/)
    const drawn = () => p.evaluate(async () => { let n = 0; const go = () => (n++, requestAnimationFrame(go)); go(); await new Promise((r) => setTimeout(r, 400)); return n })
    assert.equal(await drawn(), 1, 'a covered window without a call draws nothing')
    // A long job has the stage until it is done, so it has to go on where nobody looks: the command that began it answered at once.
    const jobs = () => p.evaluate(() => window.__studio.tasks.list().map(({ id, done }) => ({ id, done }))), covers = (on) => p.evaluate((on) => window.cover(on), on)
    // One that takes every frame of a clip as it is drawn.
    const goes = async (how) => {
      const [{ done }] = await jobs()
      await until(`an agent's job stands still ${how}`, async () => (await jobs())[0].done > done + 5, 30000)
    }
    const long = await p.evaluate(() => window.__studio.timeline.list().find((c) => c.dur > 8).name)
    await get('open', { clip: long })
    await get('run', { command: 'anim.markers.feet', args: true })
    await get('run', { command: 'anim.markers.bake' })
    await goes('in a covered window')
    await refused('picture', {}, /has the stage until it is done/)
    await covers(false)
    await goes('once the window is looked at')
    await covers(true)
    await goes('once the window is covered again')
    await p.evaluate(() => window.__studio.tasks.cancel(window.__studio.tasks.list()[0].id))
    await until('a job that was stopped in a covered window did not end', async () => !(await jobs()).length)
    assert.ok((await get('picture', {})).picture.length > 5000, 'no picture after a long job')
    assert.equal(await drawn(), 1, 'a covered window draws on after a long job')
    // One the user began, and then went to the agent's window.
    await covers(false)
    await run(p, 'clip.play', clip)
    await p.evaluate(() => {
      window.taken = 0
      void window.__studio.inspect.bake().then((all) => (window.taken = all.length))
    })
    assert.equal((await jobs()).length, 1)
    await covers(true)
    await until('a job of the user\'s stands still once the window is covered', async () => !(await jobs()).length, 30000)
    assert.ok(await p.evaluate(() => window.taken >= Math.round(window.__studio.tl.current.dur * window.__studio.tl.fps)), 'it has not every frame')
    assert.equal(await drawn(), 1, 'a covered window draws on after a job of the user\'s')
    // Its frames are the window's own then, as slow as they come: what a move costs is told, and no time between two frames.
    await covers(false)
    const before = await p.evaluate(() => window.__studio.state().item)
    await p.evaluate(async () => (window.__studio.ui.show('ws:vfx'), await window.__studio.choose('crane')))
    await until('the crane has no moves to measure', () => p.evaluate(() => window.__studio.state().item === 'crane' && window.__studio.commands.list().some((c) => c.id === 'perf.measureAll' && c.enabled)))
    await run(p, 'perf.measureAll')
    await until('"Measure all" did not begin', async () => (await jobs()).length)
    await covers(true)
    await until('"Measure all" stands still in a covered window', async () => !(await jobs()).length, 40000)
    const rows = await p.evaluate(() => window.__studio.perf.costs())
    // The first may have begun before the window was covered.
    assert.ok(rows.length > 1, 'the moves of the crane')
    assert.deepEqual([rows[0].ms, rows[0].slow, rows[0].calls.max > 0], [null, 0, true], JSON.stringify(rows))
    await covers(false)
    await p.evaluate((item) => (window.__studio.ui.show('ws:animation'), window.__studio.choose(item)), before)
    await until('the item is not back', () => p.evaluate((item) => window.__studio.state().item === item && window.__studio.commands.list().some((c) => c.id === 'anim.markers.feet' && c.enabled), before))
    await run(p, 'clip.play', long)
    await run(p, 'anim.markers.feet', true)
    await covers(true)
    // Closed to agents in the middle of one: nobody works in it any more, so it rests, and the job is over when it is seen again.
    await get('run', { command: 'anim.markers.bake' })
    await run(p, 'agent.stop')
    assert.equal(await drawn(), 1, 'a covered window that is closed to agents draws on')
    await covers(false)
    await until('the job of an agent that was stopped went on', async () => !(await jobs()).length)
    assert.ok((await drawn()) > 5)
    await p.close()
    say('a covered window works for the agent and ends what was begun in it, and rests without it')
  }

  if (wants('film')) {
    const { WINDOW } = await import('../apps/mcp/window.ts'), { within } = await import('../apps/mcp/reach.ts')
    const tool = WINDOW.find((t) => t.name === 'take_video'), listed = JSON.parse(readFileSync(join(repo, 'projects/harbour/catalog/contents.json'), 'utf8'))
    assert.equal(tool.changes, undefined, 'it only looks')
    const contents = { ...listed, models: [{ id: 'secret', name: 'Mine' }], characters: [] }
    const take = async (args) => {
      const r = await within({ ask: async () => contents, here: async () => ({ projects: [] }), studio: base, where: '', shown: async () => '', lookOnly: '', project: P }, () => tool.run(tool.input.parse(args), 'test'))
      tool.output.parse(r.data)
      return r
    }
    /** Of an MP4: the frames of its picture, its size, and whether it has sound. */
    const read = (file) => {
      const b = readFileSync(file), box = (name) => b.indexOf(name, 0, 'latin1'), avc1 = box('avc1\0'), first = box('stsz')
      assert.equal(b.toString('latin1', 4, 8), 'ftyp', 'no MP4: ' + file)
      return { frames: b.readUInt32BE(first + 12), size: [b.readUInt16BE(avc1 + 28), b.readUInt16BE(avc1 + 30)], sound: box('mp4a') > 0, bytes: b.length }
    }
    const clip = (name) => listed.items.find((i) => i.id === 'keeper').clips.find((c) => c.name === name)
    const files = []
    try {
      // A part of a clip as people call it, with what there is to say about it.
      const { data, picture } = await take({ item: 'keeper', clip: 'heavy downward hook', from: 30, to: 59 })
      files.push(data.file)
      const per = 60 / clip('HBR_H1').fps, frames = 30 * per
      assert.deepEqual([data.clip, data.film.from, data.film.to, data.film.frames, data.film.seconds, data.film.width, data.film.height], ['HBR_H1', 30, 59, frames, frames / 60, 1280, 720])
      assert.deepEqual(read(data.file), { frames, size: [1280, 720], sound: false, bytes: read(data.file).bytes })
      assert.ok(Math.abs(read(data.file).bytes / 1e6 - data.film.megabytes) <= 0.051, `${data.film.megabytes} MB said`)
      assert.match(data.shown, /^Harbour keeper, HBR_H1, frames 30 to 59, from the front.*: 0\.5 s, 1280x720, [\d.]+ MB, silent\. Below: 8 moments of it\.$/)
      assert.deepEqual([data.moments.length, data.moments[0], data.moments.at(-1).frame], [8, { second: 0, frame: 30 }, 59])
      assert.ok(picture.length > 20000 && picture.equals(readFileSync(data.file.replace(/mp4$/, 'jpg'))), 'the picture of its moments')
      assert.ok(data.open.startsWith(base + '?') && data.open.includes('item=keeper'), data.open)

      // Once round on green, upright: the corners of a moment are that green, the middle is not.
      const round = await take({ item: 'keeper', clip: 'HBR_A1', turn: 3, ground: 'green', size: '1080x1920', quality: 'phone' })
      files.push(round.data.file)
      assert.deepEqual([read(round.data.file).frames, read(round.data.file).size, round.data.film.turn, round.data.film.ground], [180, [1080, 1920], 3, 'green'])
      const p = await page()
      const colours = await p.evaluate(async (b64) => {
        const image = await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + b64)).blob())
        const g = new OffscreenCanvas(image.width, image.height).getContext('2d')
        g.drawImage(image, 0, 0)
        const { data } = g.getImageData(0, 0, image.width, image.height)
        let green = 0, other = 0
        for (let i = 0; i < data.length; i += 4) data[i + 1] > 150 && data[i] < 90 && data[i + 2] < 110 ? green++ : other++
        return green / (green + other)
      }, round.picture.toString('base64'))
      assert.ok(colours > 0.4 && colours < 0.98, `${colours} of the moments is green`)

      // With the clip's sound, and a clip that has none.
      const heard = await take({ item: 'keeper', clip: 'HBR_BELL', from: 0, to: 40, sound: true })
      files.push(heard.data.file)
      assert.deepEqual([read(heard.data.file).sound, heard.data.film.sounds], [true, true])
      assert.match(heard.data.shown, /MB, with sound\./)
      const mute = await take({ item: 'keeper', clip: 'HBR_HALT_1', from: 0, to: 10, sound: true })
      files.push(mute.data.file)
      assert.deepEqual([read(mute.data.file).sound, mute.data.film.sounds], [false, false])
      assert.match(mute.data.shown, /; nothing sounds in this clip\./)

      // What the page itself refuses, and what its time is up to.
      const film = (args) => p.evaluate((args) => window.__studio.agent({ does: 'film', args }).then((r) => r.answer.film, (e) => e.message), args)
      const long = await film({ item: 'keeper', clip: 'HBR_ROUND', size: '1920x1080', within: 1 })
      const [, at, script] = /takes about \d+ s here.*node tools\/studio\/look\.mjs '([^']+)' --limit 900 --out film\.mp4 --run '([^']+)'/s.exec(long) ?? assert.fail(long)
      assert.ok(!script.includes('within'), script)
      for (const [args, words] of [
        [{ item: 'keeper', clip: 'HBR_A1', from: 20, to: 5 }, /"from" and "to" are frames of HBR_A1, 0 to \d+/],
        [{ item: 'keeper', clip: 'HBR_A1', to: 9000 }, /"from" and "to" are frames/],
        [{ item: 'keeper', clip: 'HBR_A1', turn: 2 }, /"turn" is the seconds of one round, 3 to 20/],
        [{ item: 'keeper', clip: 'HBR_A1', size: '640x480' }, /"size" is one of 1920x1080, 1280x720/],
        [{ item: 'keeper', clip: 'nope' }, /no clip "nope"/],
        [{ item: 'keeper', move: 'raise' }, /of a clip, not of a move/],
        [{ item: 'w:boathook' }, /w:boathook has no clips/],
      ]) assert.match(String(await film(args)), words)
      // A clip is called whatever its file says, and a shell takes the command as it stands: no quote of the name ends it early.
      const odd = "wave'; echo ‘out’ $(id) #"
      await p.setInputFiles('#studio input[type=file][data-local]', { name: 'odd.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from(clipGlb({ turns: odd })) })
      await p.waitForFunction(() => window.__studio.state().item !== 'keeper' && window.__studio.subject().clips === 2)
      const given = await film({ clip: odd, turn: 20, size: '1920x1080', within: 1 }), [, inside] = / --run '(.*)'$/s.exec(given) ?? assert.fail(JSON.stringify(given))
      assert.doesNotMatch(inside, /['\u2018-\u201b$`]/)
      assert.equal(new Function('studio', inside)({ agent: ({ args }) => args.clip }), odd)
      // The stage is free again after a refusal, and the command that was given makes the film; here of a shorter piece.
      assert.equal((await film({ item: 'keeper', clip: 'HBR_A1', from: 0, to: 4 })).from, 0)
      await p.close()
      const out = join(tmp.path, 'film.mp4')
      const shell = await promisify(execFile)(process.execPath, ['tools/studio/look.mjs', at, '--at', base, '--limit', '100', '--out', out, '--run', script.replace('"clip":"HBR_ROUND"', '"clip":"HBR_ROUND","from":0,"to":20')], { cwd: repo })
      const said = JSON.parse(shell.stdout)
      assert.deepEqual([said.film, said.picture, said.answer.film.width, read(out).frames], [undefined, undefined, 1920, said.answer.film.frames])

      // Not in the user's own window, and nothing of a model they keep to themself or that the project does not list.
      await refused('film', { item: 'keeper', clip: 'HBR_A1' }, /"does" is one of/, 400)
      await assert.rejects(take({ item: 'model:secret', clip: 'wave' }), /No film: the user keeps model:secret to themself/)
      await assert.rejects(take({ item: 'nobody', clip: 'wave' }), /no item "nobody"/)
    } finally {
      if (files.length) rmSync(dirname(files[0]), { recursive: true })
    }
    say('film: a part of a clip, once round on green, with its sound; too long is told in time, with the command')
  }

  if (wants('told')) {
    // A project made in the Studio, whose own stage is empty: nothing of it stands before the models in a list that is cut.
    const { id } = await post('projects', { name: 'Told' }), editor = (body) => post(`projects/${id}/editor`, body)
    const upload = async (label, bytes, open, over) => {
      const now = async () => (await fetch(`${base}__studio/projects/${id}/editor`, { headers: { 'X-Studio': '1' } })).json()
      const { revision, state } = await now()
      const made = await editor({ action: 'save', base: revision, state, upload: { label, base64: Buffer.from(bytes).toString('base64'), ...(over && { replace: over.slice('model:'.length) }) } })
      assert.equal(made.status, 200, JSON.stringify(made).slice(0, 300))
      const { id: model } = over ? { id: over.slice('model:'.length) } : made.state.models.at(-1)
      if (open) assert.equal((await editor({ action: 'save', base: made.revision, state: made.state, rights: [{ id: model, hash: made.modelHashes[model], scope: 'local-test', author: '', source: '', licence: '' }] })).status, 200)
      return 'model:' + model
    }
    /** The sample figure, all whose own names begin with a word. */
    const figure = (word) => {
      const b = Buffer.from(sampleVRM({ name: word })), length = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + length).toString())
      for (const list of ['nodes', 'meshes', 'materials', 'scenes']) for (const x of json[list] ?? []) x.name = `${word}_${x.name ?? ''}`
      return glb(json, b.subarray(28 + length, 28 + length + b.readUInt32LE(20 + length)))
    }
    const mine = await upload('Mine.vrm', figure('SECRET')), moves = await upload('Moves.glb', riggedGlb((n) => n, [{ name: 'SECRET_wave', tracks: [{ name: 'leftHand.quaternion', times: [0, 600], values: [...turned(2, 170), ...turned(2, 170)] }] }]))
    const shown = await upload('Open.vrm', figure('OPEN'), true)
    const p = await page(`?project=${id}&ws=animation`)
    await open(p)
    const choose = async (item) => {
      await p.evaluate((id) => window.__studio.choose(id), item)
      await p.waitForFunction((id) => window.__studio.state().item === id, item)
    }
    /** Nothing an agent hears has a name of the model that stood there. */
    const clean = (r, what) => (assert.doesNotMatch(JSON.stringify(r), /SECRET/, what), r)

    // A clip of the one before: the job that measures it has its name, the check found places in it, and it is no clip of the next.
    await choose(moves)
    await run(p, 'clip.play', 'SECRET_wave')
    await run(p, 'motion.faults')
    await p.waitForFunction(() => !window.__studio.tasks.list().length)
    // A fast machine can read the whole clip in one slice. Advance the clock through the first slice
    // so the real measurement pauses for a frame, then keep that frame until the user goes on.
    const measures = (then) => p.evaluate((then) => {
      const draws = window.requestAnimationFrame, held = []
      let time = performance.now()
      try {
        window.requestAnimationFrame = (f) => held.push(f)
        performance.now = () => (time += 100)
        void window.__studio.commands.run('motion.record')
      } finally {
        delete performance.now
        window.requestAnimationFrame = draws
      }
      window.goOn = () => held.splice(0).forEach((f) => draws(f))
      return then && window.__studio.choose(then)
    }, then)
    const jobEnds = async () => {
      await p.evaluate(() => window.goOn())
      await p.waitForFunction(() => !window.__studio.tasks.list().length)
    }
    await measures()
    assert.match((await get('state')).answer.running[0].name, /SECRET.wave/, 'the name of a job of the one that stands there')
    await jobEnds()
    // The user goes on in the middle of it.
    await measures(shown)
    const { answer: during } = await get('state')
    assert.deepEqual([during.item.id, during.running.length], [shown, 1], 'the job went on')
    clean(during, 'a job')
    // Why another command waits for it has its name too.
    const { off } = clean(await get('state', { commands: 'motion.scanAll' }), 'a command that waits for a job').answer.commands[0]
    assert.match(off, /a long job/)
    const inWay = clean(await ask('run', { command: 'camera.shot', args: 'full' }), 'a job in the way')
    assert.match(inWay.error, /^A long job is running in this window and has the stage until it is done\. /)
    assert.equal(inWay.plain, true)
    await jobEnds()
    await choose(moves)
    await run(p, 'clip.play', 'SECRET_wave')
    const other = clean(await ask('open', { item: shown, frame: 3 }), 'the clip of the one before')
    assert.deepEqual([other.status, other.error, other.plain], [409, 'Name the "clip" the frame is of.', true])

    // The path of a clip that was measured is drawn on its own item, and is there again with it.
    const trail = () => p.evaluate(async () => {
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
      return document.querySelector('#studio [data-cmd="motion.trail"]').getAttribute('aria-pressed') === 'true'
    })
    await choose(moves)
    await run(p, 'clip.play', 'SECRET_wave')
    await run(p, 'motion.record')
    await p.waitForFunction(() => !window.__studio.tasks.list().length && window.__studio.motion.samples().length > 2, null, { timeout: 20000 })
    await get('run', { command: 'motion.trail' })
    assert.equal(await trail(), true, 'the path of a measured clip')
    await choose(shown)
    assert.deepEqual([await trail(), (await get('state', { commands: 'motion.trail' })).answer.commands[0].off !== undefined, await p.evaluate(() => window.__studio.motion.trail(true))], [false, true, false], 'the path of the clip of another item')
    await choose(moves)
    assert.equal(await trail(), true, 'the path is not there again with its item')
    // Its file replaced by one the user lets agents see: under the same id stands another model.
    await upload('Moves.glb', riggedGlb((n) => n, [{ name: 'OPEN_nod', tracks: [{ name: 'leftHand.quaternion', times: [0, 1], values: [...turned(2, 170), ...turned(2, 170)] }] }]), true, moves)
    await p.waitForFunction(() => window.__studio.timeline.list().some((c) => c.name === 'OPEN_nod'), null, { timeout: 20000 })
    assert.equal(await trail(), false, 'the path of the file before this one')
    await run(p, 'clip.play', 'OPEN_nod')
    await run(p, 'motion.record')
    assert.equal(await trail(), true, 'the path of the new file')
    await get('run', { command: 'motion.trail' })
    // Told true or false, a command does that, also when it is so already.
    const traces = async (args) => (await get('run', { command: 'anim.markers.bones', args })).answer.gave
    assert.deepEqual([await traces(true), await traces(true), await traces(false), await traces(false)], [true, true, false, false], 'the traces of the bones')

    // Values the user holds on a material of each.
    const hold = async (word) => {
      const key = await (await p.waitForFunction((word) => window.__studio.shader.scan().find((e) => e.visible && e.key.includes(word))?.key, word)).jsonValue()
      assert.ok(await p.evaluate((key) => window.__studio.shader.hold(key, 'opacity', 0.5), key), key)
      return key
    }
    await choose(mine)
    const theirs = await hold('SECRET')
    await run(p, 'rig.mode', 'weight')
    await choose(shown)
    const key = await hold('OPEN')
    // The Studio's own material for the weights is on both; it goes by where it was first.
    await run(p, 'rig.mode', 'weight')
    const { answer: scanned } = await get('run', { command: 'shader.scan' })
    clean(scanned, 'the scan')
    const list = JSON.stringify(scanned.gave)
    assert.ok(list.includes(key.slice(0, 60)) && !/"visible\\*":false/.test(list), list.slice(0, 300))
    const { answer: now } = await get('state')
    clean(now, 'where the window is')
    assert.deepEqual(JSON.parse(new URL(now.open).searchParams.get('held')), { [`${key}|opacity`]: 0.5 })
    // The user's own link and list have both.
    const own = await p.evaluate(() => [window.__studio.snapshot().held, new URL(window.__studio.link(), location.href).searchParams.get('held'), window.__studio.shader.scan().map((e) => e.key)])
    for (const all of [own[0], JSON.parse(own[1])]) assert.deepEqual(Object.keys(all).sort(), [`${key}|opacity`, `${theirs}|opacity`].sort())
    assert.ok(own[2].includes(theirs))
    // Every command an agent may run, with its choices and why it is off.
    const ids = (await p.evaluate(() => window.__studio.commands.list().map((c) => c.id))).filter((id) => ['look', 'edit'].includes(markOf(id)?.use))
    for (const id of ids) clean(await get('state', { commands: id }), id)
    clean(await get('picture', { camera: 'full' }).then(({ picture: _, ...r }) => r), 'a picture')
    clean(await get('cost'), 'a cost')

    // What a refusal is about is marked by the page: nothing of who stands there, what a command says of itself, or neither.
    for (const [does, args, plain] of [
      ['open', { item: shown, clip: 'x', move: 'y' }, true], ['open', { camera: 'sideways' }, true], ['open', { item: 'nobody' }, true], ['open', { clip: 'no-such-clip' }, false], ['open', { move: 'x' }, false],
      ['picture', { item: shown, frame: 1, frames: [1, 2] }, true], ['picture', { move: 'x', frames: [1] }, true], ['picture', { note: 'n-none' }, true],
      ['run', { command: 'arena.neutral' }, 'arena.neutral'], ['run', { command: 'nothing' }, true], ['run', { command: 'page.reload' }, true], ['run', { command: 'clip.play' }, true],
    ]) {
      const r = await ask(does, args)
      assert.deepEqual([r.status, r.plain], [409, plain], `${does} ${JSON.stringify(args)}: ${r.error}`)
    }
    assert.equal((await ask('state', {}, { window: 'w1000' })).plain, true, "the server's own words")
    await p.close()
    say(`what an agent is told is of who stands there: ${ids.length} commands with their choices`)
  }

  if (wants('proposals')) {
    const { Client } = await at('index.mjs'), { StdioClientTransport } = await at('stdio.mjs')
    const client = new Client({ name: 'codex-mcp-client', version: '1' })
    clients.push(client)
    await client.connect(new StdioClientTransport({ command: 'node', args: [join(repo, 'apps/mcp/index.mjs')], cwd: tmp.path, env: { ...process.env, STUDIO: base }, stderr: 'ignore' }))
    const call = async (name, args = {}) => {
      const r = await client.callTool({ name, arguments: args }, { timeout: 90000 })
      return { bad: r.isError ? r.content[0].text : undefined, data: r.isError ? undefined : JSON.parse(r.content[0].text), picture: r.content.find((c) => c.type === 'image')?.data }
    }
    const good = async (name, args) => {
      const r = await call(name, args)
      assert.equal(r.bad, undefined, `${name}: ${r.bad}`)
      return r
    }
    await good('studio_start')
    const set = async (may) => assert.equal((await post(`projects/${P}/editor`, { action: 'agents', may })).may, may)
    await set('look')
    const p = await page('?project=harbour&ws=animation&item=figure')
    const item = 'figure', clip = 'stand-1'
    await open(p)
    const windowRun = async (command, args) => (await good('window_run', { command, args })).data.gave
    const place = () => good('window_open', { item, clip, frame: 12, workspace: 'animation' })
    await place()
    const review = await windowRun('motion.review')
    assert.deepEqual([review.project, review.item, review.clip, review.fps], [P, item, clip, 60])
    const args = { request: 'offer_001', project: P, item, clip, revision: review.revision,
      changes: [{ op: 'offset', frame: 5, to: 50, metres: [0, 0.1, 0], fade: 2 },
        { op: 'pin', frame: 7, to: 18, bone: 'leftFoot', floor: true }] }
    const offer = (newer = {}) => windowRun('motion.propose', { ...args, ...newer })
    assert.match((await call('window_run', { command: 'motion.propose', args })).bad, /only look/)
    await set('edit')
    assert.equal((await offer({ revision: 'old' })).code, 'stale')
    assert.equal((await offer({ changes: [{ op: 'pin', frame: -1 }] })).code, 'range')
    assert.equal((await offer({ changes: [{ op: 'pin', frame: 0, bone: 'bad' }] })).code, 'missing_bone')
    assert.equal((await offer({ project: 'elsewhere' })).code, 'permission')
    assert.equal((await offer({ changes: [{ op: 'keep', frame: 1 }] })).code, 'invalid')
    assert.equal((await offer({ changes: Array(9).fill(args.changes[0]) })).code, 'too_large')
    assert.equal((await offer({ revision: '角'.repeat(5500) })).code, 'too_large', 'bound the UTF-8 payload')
    const before = (await good('take_picture', {})).picture
    const made = await offer()
    assert.equal(made.code, 'pending_review', JSON.stringify(made))
    assert.equal(made.maxError.bone, 'leftFoot')
    assert.equal((await offer()).code, 'already_reviewed')
    assert.equal((await offer({ changes: [] })).code, 'reused')
    assert.equal(await run(p, 'clip.keep'), false, 'review comes before Keep')
    assert.match((await call('window_run', { command: 'clip.keep' })).bad, /user/i)
    assert.match((await call('window_run', { command: 'edit.change', args: { op: 'accept' } })).bad, /user/i)
    const after = (await good('take_picture', {})).picture
    assert.ok(before && after && before !== after)
    await p.screenshot({ path: join(outDir, 'author-proposal.png') })
    const clipNow = () => p.evaluate(() => window.__studio.tl.clip)
    const kept = () => p.evaluate(() => window.__studio.tl.list().filter((c) => c.name.startsWith('edit-')).length)
    await set('look')
    await until('revoked proposal did not clear', async () => (await clipNow()) === clip, 15000)
    assert.equal(await kept(), 0)
    await set('edit')
    assert.equal((await offer({ request: 'offer_002' })).code, 'pending_review')
    const accept = p.locator('[data-hook="edit-motion"] [data-edit="accept"]')
    await accept.click()
    await accept.waitFor({ state: 'detached' })
    const proposedPin = () => p.locator('[data-hook="edit-lanes"] [data-pin]')
    const proposalId = await clipNow()
    assert.equal(await proposedPin().count(), 1)
    assert.equal(await run(p, 'history.undo'), true)
    await proposedPin().waitFor({ state: 'detached' })
    assert.equal(await run(p, 'history.undo'), undefined, 'one draft step for the pin and the offset')
    assert.equal(await kept(), 0)
    assert.equal(await run(p, 'history.redo'), true)
    await proposedPin().waitFor({ state: 'attached' })
    assert.equal(await clipNow(), proposalId)
    assert.equal(await run(p, 'clip.keep'), true)
    assert.equal(await kept(), 1)
    assert.equal(await run(p, 'history.undo'), true)
    assert.equal(await kept(), 0)
    await place()
    // One calibrated OpenPose record from the same format that Fit pose saves. Do not allow an image or file path.
    const person = { pose_keypoints_2d: [[250, 72], [250, 129], [204, 140], [184, 211], [172, 284],
      [296, 140], [345, 212], [387, 144], [226, 302], [225, 418], [219, 541],
      [274, 302], [275, 418], [281, 541], null, null, null, null].flatMap(q => q ? [...q, 1] : [0, 0, 0]),
      hand_left_keypoints_2d: [], hand_right_keypoints_2d: [], studio_camera: { cx: 250, cy: 558, yaw: 0, scale: 300 },
      studio_depths: { leftHand: 0.16 } }
    const view = { version: 1.3, canvas_width: 500, canvas_height: 600, normalized: false, people: [person] }
    const fit = { op: 'fit', frame: 9, views: [view] }
    const layer = { op: 'layer', frame: 10, to: 48, clip: 'walk-1', mask: 'lower', weight: 0.5 }
    assert.equal((await offer({ request: 'badfit', changes: [{ ...fit, views: [{ ...view, image: 'photo.png' }] }] })).code, 'invalid')
    assert.equal((await offer({ request: 'badlayer', changes: [{ ...layer, clip: 'unknown' }] })).code, 'permission')
    const mix = await offer({ request: 'fitted', changes: [fit, layer] })
    assert.equal(mix.code, 'pending_review', JSON.stringify(mix))
    assert.match(mix.diff, /walk-1/)
    assert.match(await clipNow(), /^edit-/)
    await p.locator('[data-hook="edit-motion"] [data-edit="reject"]').click()
    await until('discarded fit left a trial', async () => (await clipNow()) === clip)
    assert.equal(await kept(), 0)
    assert.equal((await windowRun('motion.review')).revision, review.revision)
    // Delay the final permission read after the trial has reached the timeline. An interrupted call must
    // remove the proposed copy and must not put it back when the slow result becomes available.
    for (const mode of ['disconnect', 'timeout']) {
      const path = '**/__studio/projects/*/editor'
      let resume
      const pause = async route => {
        const req = route.request()
        if (!resume && req.method() === 'POST' && req.postDataJSON()?.action === 'agents' && /^edit-/.test(await clipNow()))
          await new Promise(done => { resume = done })
        await route.fallback()
      }
      await p.route(path, pause)
      const ctrl = new AbortController()
      const answer = fetch(base + '__studio/windows/call', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Studio': '1' },
        signal: ctrl.signal, body: JSON.stringify({ does: 'run', by: 'Codex', args: { command: 'motion.propose', args: { ...args, request: mode } } }),
      }).then(r => r.json(), e => ({ error: e.name }))
      try {
        await until('expected a permission check before delivery', () => !!resume, 20000)
        assert.match(await clipNow(), /^edit-/)
        if (mode === 'disconnect') ctrl.abort()
        const interrupted = await answer
        assert.match(interrupted.error, mode === 'disconnect' ? /AbortError/ : /proposal timed out/i)
        await until(mode + ' must restore the original', async () => (await clipNow()) === clip)
      } finally {
        ctrl.abort()
        resume?.()
        await p.unroute(path, pause)
      }
      assert.equal((await windowRun('motion.review')).revision, review.revision)
      assert.equal(await kept(), 0)
    }
    assert.equal((await offer({ request: 'offer_003', changes: [{ op: 'retime', frame: 0, to: 12, rate: 0.5 }] })).code, 'pending_review')
    await run(p, 'agent.stop')
    await until('closing access must discard the proposal', async () => (await clipNow()) === clip)
    assert.equal(await kept(), 0)
    await p.close()
    await client.close()
    clients.pop()
    say('proposals: real MCP, permission, revision, before and after pictures, timeout, disconnect, review, revoke, Keep and Undo')
  }

  if (wants('tools')) {
    const { Client } = await at('index.mjs'), { StdioClientTransport } = await at('stdio.mjs')
    const client = new Client({ name: 'codex-mcp-client', version: '1' })
    clients.push(client)
    await client.connect(new StdioClientTransport({ command: 'node', args: [join(repo, 'apps/mcp/index.mjs')], cwd: tmp.path, env: { ...process.env, STUDIO: base }, stderr: 'ignore' }))
    const call = async (name, args = {}) => {
      const r = await client.callTool({ name, arguments: args }, { timeout: 90000 })
      return { bad: r.isError ? r.content[0].text : undefined, data: r.isError ? undefined : JSON.parse(r.content[0].text), picture: r.content.find((c) => c.type === 'image')?.data }
    }
    const good = async (name, args) => {
      const r = await call(name, args)
      assert.equal(r.bad, undefined, `${name}: ${r.bad}`)
      return r
    }
    assert.match((await call('window_state')).bad, /Only the user opens one/)
    await good('studio_start')
    assert.equal((await post(`projects/${P}/editor`, { action: 'agents', may: 'edit' })).may, 'edit')
    const p = await page()
    const clip = await p.evaluate(() => window.__studio.timeline.list().find((c) => c.dur > 3 && c.name !== window.__studio.snapshot().clip).name)
    const effect = JSON.parse(readFileSync(join(repo, 'apps/api/library.json'), 'utf8')).effects[0].id
    const place = { item: 'keeper', clip, frame: 20 }
    const { data: made } = await good('place_effect', { ...place, effect })
    assert.equal(made.saved, true)
    // No window is open to it: a hidden browser, the user's window stays where it is.
    const alone = await good('take_picture', { ...place, frame: 30, camera: 'back', ground: 'dark' })
    assert.match(alone.data.shown, new RegExp(`^Below: Harbour keeper at frame 30 of ${clip}, from behind, all of it, on the dark ground\\. Taken in a hidden browser`))
    assert.deepEqual([alone.data.item.id, alone.data.clip.frame, alone.data.effects.length, alone.data.effects[0].shows, alone.data.window], ['keeper', 30, 1, true, undefined])
    assert.ok(alone.picture.length > 5000)
    assert.notEqual(await p.evaluate(() => window.__studio.snapshot().clip), clip)
    // And in the user's window once it is open.
    await open(p)
    const { data, picture } = await good('take_picture', { ...place, frame: 30 })
    assert.match(data.shown, /the user's window/)
    assert.deepEqual([data.item.id, data.clip.name, data.clip.frame, data.effects.length, data.effects[0].shows], ['keeper', clip, 30, 1, true])
    assert.ok(picture.length > 5000)
    assert.match(await mark(p).textContent(), /Codex/)
    assert.equal((await good('window_open', { move: undefined, camera: 'back' })).data.camera, 'back')
    assert.equal((await good('window_run', { command: 'arena.ground', args: 'dark' })).data.ran, 'arena.ground')
    assert.ok((await good('window_state', { commands: 'camera angle' })).data.commands.length)
    assert.ok((await good('window_cost', {})).data.frame.calls > 0)
    // With the effect and without it, in one call; it is on the stage again after it.
    const { data: paid } = await good('window_cost', { ...place, frame: 30, placed: data.effects[0].placed })
    assert.ok(paid.adds.calls > 0 && paid.adds.triangles > 0 && paid.without.frame.calls === paid.frame.calls - paid.adds.calls, JSON.stringify(paid))
    assert.deepEqual(paid.now.effects, data.effects)
    assert.equal((await good('window_cost', { ...place, frame: 30 })).data.without, undefined)
    assert.match((await call('window_cost', { ...place, frame: 5, placed: data.effects[0].placed })).bad, /does not show at this frame/)
    assert.match((await call('window_cost', { ...place, frame: 30, placed: 'none' })).bad, new RegExp(`No effect "none" is placed on .* There: ${data.effects[0].placed} `))
    for (const tool of ['take_picture', 'window_open']) assert.match((await call(tool, { item: 'keeper', clip: 'rope' })).bad, /3 clips of keeper fit "rope"/)
    assert.equal((await good('window_open', { item: 'keeper', clip: 'heavy downward hook', frame: 40 })).data.clip.name, 'HBR_H1')
    assert.match((await call('take_picture', { item: 'harbourmaster' })).bad, /keeps this model to themself/)
    await p.close()
    say('T2: placed, saved and seen in two calls, with a window and without')
  }

  if (wants('reference')) {
    const { Client } = await at('index.mjs'), { StdioClientTransport } = await at('stdio.mjs')
    const client = new Client({ name: 'codex-mcp-client', version: '1' })
    clients.push(client)
    await client.connect(new StdioClientTransport({ command: 'node', args: [join(repo, 'apps/mcp/index.mjs')], cwd: tmp.path, env: { ...process.env, STUDIO: base }, stderr: 'ignore' }))
    const call = async (name, args = {}) => {
      const r = await client.callTool({ name, arguments: args }, { timeout: 90000 }), text = r.content[0].text
      return { bad: r.isError ? text : undefined, data: r.isError ? undefined : JSON.parse(text), text, picture: r.content.find((c) => c.type === 'image')?.data }
    }
    let shots = 0
    const good = async (name, args) => {
      const r = await call(name, args)
      assert.equal(r.bad, undefined, `${name} ${JSON.stringify(args)}: ${r.bad}`)
      if (process.env.SHOTS && r.picture) writeFileSync(join(process.env.SHOTS, `reference-${++shots}.jpg`), Buffer.from(r.picture, 'base64'))
      return r
    }
    const editor = (body) => post(`projects/${P}/editor`, body), keeps = (body) => post(`projects/${P}/references`, body)
    const now = async () => (await fetch(`${base}__studio/projects/${P}/editor`, { headers: { 'X-Studio': '1' } })).json()
    assert.equal((await editor({ action: 'agents', may: 'edit' })).may, 'edit')
    // A character the user keeps to themself.
    const { revision, state } = await now(), added = await editor({ action: 'save', base: revision, state, upload: { label: 'SECRET.vrm', base64: Buffer.from(sampleVRM({ name: 'SECRET' })).toString('base64') } })
    assert.equal(added.status, 200, JSON.stringify(added).slice(0, 300))
    const secret = 'model:' + added.state.models.at(-1).id

    // A motion written on the grey figure, and one whose left foot goes into the floor.
    const up = JSON.parse(/```json\n(\{"pose".*?)\n```/s.exec(readFileSync(join(repo, 'docs/studio/agents/poses.md'), 'utf8'))[1])
    const write = async (name, text) => (await good('give_motion', { item: 'figure', name, text })).data.clip
    const HIGH = await write('Hand up', up), SUNK = await write('Sunk', { pose: { l: { ankle: [0.1, 0.05, 0.05], yaw: 13 } } })

    /** A picture nobody else has: a red square over a blue one, with nothing behind them. */
    const p = await page('?project=harbour&ws=animation&item=figure')
    const drawn = Buffer.from(await p.evaluate(async () => {
      const c = new OffscreenCanvas(240, 600), g = c.getContext('2d')
      g.fillStyle = '#ff0000'
      g.fillRect(20, 20, 200, 200)
      g.fillStyle = '#0000ff'
      g.fillRect(20, 380, 200, 200)
      return btoa(String.fromCharCode(...new Uint8Array(await (await c.convertToBlob()).arrayBuffer())))
    }), 'base64')
    const file = async (bytes) => (await fetch(`${base}__studio/projects/${P}/references/file`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-Studio': '1' }, body: bytes })).json()
    const keep = async (place, name, bytes, agents, offset = 0) => {
      const { hash, type } = await file(bytes)
      assert.equal((await keeps({ action: 'keep', reference: { ...place, hash, type, name, offset, fps: 30 } })).status, 200)
      if (agents) assert.equal((await keeps({ action: 'agents', ...place, hash, agents })).status, 200)
      return { hash, id: 'ref-' + hash.slice(0, 10) }
    }
    const theirs = { item: secret, clip: 'stand-1' }, { id, hash } = await keep(theirs, 'pose.png', drawn, true)
    /** Where the two squares are in a picture, in parts of it, and what is between them. */
    const squares = (picture) => p.evaluate(async (data) => {
      const image = Object.assign(new Image(), { src: 'data:image/jpeg;base64,' + data })
      await image.decode()
      const { width, height } = image, g = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d')
      g.drawImage(image, 0, 0)
      const { data: all } = g.getImageData(0, 0, width, height)
      const box = (is) => {
        let [l, t, r, b, n] = [width, height, 0, 0, 0]
        for (let i = 0; i < all.length; i += 4) if (is(all[i], all[i + 1], all[i + 2])) {
          const x = (i / 4) % width, y = Math.floor(i / 4 / width)
          ;[l, t, r, b, n] = [Math.min(l, x), Math.min(t, y), Math.max(r, x), Math.max(b, y), n + 1]
        }
        return n > 50 ? { l: l / width, t: t / height, r: r / width, b: b / height, w: r - l + 1, h: b - t + 1 } : null
      }
      const red = box((r, g, b) => r > 200 && g < 60 && b < 60), blue = box((r, g, b) => b > 200 && r < 60 && g < 60)
      return { red, blue, between: red && blue && [...g.getImageData(Math.round(((red.l + red.r) / 2) * width), Math.round(((red.b + blue.t) / 2) * height), 1, 1).data].slice(0, 3) }
    }, picture)
    /** The whole picture stands there once, as it was drawn, on a grey that shows what has nothing behind it. */
    const whole = async ({ picture }, right, low, what) => {
      const { red, blue, between } = await squares(picture)
      assert.ok(red && blue, what + ': the picture is not there')
      for (const { w, h } of [red, blue]) assert.ok(Math.abs(w / h - 1) < 0.06, `${what}: ${w} x ${h}`)
      assert.ok(Math.abs(red.l - blue.l) < 0.01 && red.b < blue.t && red.l > right && red.t > low, `${what}: ${JSON.stringify([red, blue])}`)
      assert.ok(between.every((x) => Math.abs(x - 128) < 8), `${what}: ${between} behind it`)
    }
    /** Nothing says on whose clip it lies. */
    const clean = (r, what) => (assert.ok(!/SECRET/.test(r.text) && !r.text.includes(secret), `${what}: ${r.text}`), r)

    // Beside one moment, after some, after the sides: by its id alone, on whatever clip it lies.
    const place = { item: 'figure', clip: HIGH, frame: 30 }
    const one = clean(await good('take_picture', { ...place, reference: id }), 'one moment')
    assert.deepEqual([one.data.beside, one.data.moments, one.data.reference], [{ id, name: 'pose.png' }, [{ frame: 30 }], undefined])
    assert.match(one.data.shown, new RegExp(`^Below: .* at frame 30 of ${HIGH}, .*ground, and beside it the user's picture "pose\\.png"\\. Taken in a hidden browser`))
    await whole(one, 0.5, 0, 'one moment')
    const some = clean(await good('take_picture', { item: 'figure', clip: HIGH, frames: [0, 96, 192], reference: id }), 'three moments')
    assert.deepEqual([some.data.beside.id, some.data.moments.map((m) => m.frame)], [id, [0, 96, 192]])
    assert.match(some.data.shown, /at frames 0, 96 and 192 of own-.*, and beside them the user's picture "pose\.png"\./)
    await whole(some, 0.5, 0.5, 'three moments')
    const round = clean(await good('take_picture', { ...place, round: [0, 90, 180], reference: id }), 'three sides')
    assert.deepEqual([round.data.beside.id, round.data.sides.map((s) => s.degrees), round.data.moments], [id, [0, 90, 180], undefined])
    assert.match(round.data.shown, /from 3 sides in one picture .*, and beside them the user's picture "pose\.png"\./)
    await whole(round, 0.5, 0.5, 'three sides')

    // What is no picture that agents may see: closed, unknown, a video. All are told in one sentence.
    const bytes = readFileSync(join(repo, 'tests/fixtures/studio-ref.webm')), video = await keep({ item: 'figure', clip: SUNK }, 'film.webm', bytes, true)
    await keep({ item: 'figure', clip: HIGH }, 'pose.png', drawn, false)
    for (const [args, words] of [
      [{ ...place, reference: 'ref-0123456789' }, /^No picture "ref-0123456789" is open to agents\. The user keeps one with a clip in Animation, Reference, and turns on "Agents may see it"\. A video cannot be named here/],
      [{ ...place, reference: video.id }, /^No picture "ref-\w+" is open to agents\./],
      [{ ...place, reference: 'pose.png' }, /^"reference" is true, for what the user keeps with the clip, or the "id" of a picture/],
      [{ ...place, reference: true }, /^The user keeps a reference picture with this clip and does not let agents see it\. They allow it in the Studio/],
      [{ item: 'figure', clip: SUNK, round: [0, 90], reference: true }, /^"round" goes with a reference picture, not with a video/],
      [{ item: 'figure', move: 'x', reference: id }, /^"frames" and "reference" are of a clip/],
      [{ item: secret, clip: 'stand-1', reference: id }, /^No picture: the user keeps this model to themself/],
    ]) assert.match((await call('take_picture', args)).bad ?? 'taken', words, JSON.stringify(args))
    // A video goes with its own clip as before.
    const filmed = await good('take_picture', { item: 'figure', clip: SUNK, frame: 60, reference: true })
    assert.deepEqual([filmed.data.reference, filmed.data.moments, filmed.data.beside], [{ open: true, name: 'film.webm' }, [{ frame: 60, video: 30 }], undefined])
    say('reference: a picture by its id beside one moment, after three and after three sides; six that are not to be had')

    // In the user's window: what the state says of it, and by "true" the one of the clip.
    await p.waitForFunction((id) => window.__studio.tl.list().some((c) => c.name === id), HIGH, { timeout: 20000 })
    await run(p, 'clip.play', HIGH)
    await open(p)
    assert.deepEqual((await good('window_state')).data.reference, { open: false, picture: true }, 'one that is closed is told of, not its name')
    assert.equal((await keeps({ action: 'agents', item: 'figure', clip: HIGH, hash, agents: true })).status, 200)
    assert.deepEqual((await good('window_state')).data.reference, { open: true, name: 'pose.png', id, picture: true })
    const eye = () => p.evaluate(() => JSON.stringify(window.__studio.state().cam)), was = await eye()
    const here = await good('take_picture', { round: [0, 180], reference: true })
    assert.match(here.data.shown, /and beside them the user's picture "pose\.png"\. Taken in the user's window/)
    await whole(here, 0, 0.5, 'in the window')
    assert.equal(await eye(), was, "the user's camera")
    // Taken back while the picture is made, as soon as it was read: what was taken is not given.
    const agents = async (on) => {
      for (const place of [theirs, { item: 'figure', clip: HIGH }]) assert.equal((await keeps({ action: 'agents', ...place, hash, agents: on })).status, 200)
    }
    await p.exposeFunction('closes', () => agents(false))
    await p.evaluate(() => {
      const { decode } = HTMLImageElement.prototype
      HTMLImageElement.prototype.decode = async function () {
        await decode.call(this)
        await window.closes()
      }
    })
    for (const [args, words] of [[{ reference: true }, /does not let agents see it/], [{ round: [0], reference: id }, /^No picture "ref-\w+" is open to agents/]]) {
      await agents(true)
      const r = await call('take_picture', args)
      assert.match(r.bad ?? 'taken', words, JSON.stringify(args))
      assert.equal(r.picture, undefined)
    }
    await p.close()
    say('reference: told of in the window, closed and open; taken back in the middle it is not shown')

    // ---- check_motion reads a motion written as text by the rules of the library too ----
    const sunk = (await good('check_motion', { item: 'figure', clips: [SUNK] })).data
    const floor = sunk.rules?.find((r) => r.rule === 'floor')
    assert.ok(floor && floor.clip === SUNK && floor.side === 'left' && floor.much > floor.limit && floor.unit === 'mm' && floor.frame >= 0 && floor.frame <= 288, JSON.stringify(sunk))
    assert.match(floor.says, /foot is in the floor/)
    assert.deepEqual([sunk.checked, sunk.places, sunk.ruled, sunk.unruled], [1, [], [SUNK], undefined])
    assert.match(sunk.said, /^No fault of the arms in 1 clip\. The motion written as text was also read for the feet, .*: \d+ rules? (is|are) broken, under "rules"\. Look at each: take_picture /)
    assert.equal(sunk.editing?.clip, SUNK)
    assert.ok(sunk.editing?.revision)
    const clear = (await good('check_motion', { item: 'figure', clips: ['Hand up'] })).data
    assert.deepEqual([clear.checked, clear.places, clear.rules, clear.ruled], [1, [], undefined, [HIGH]], JSON.stringify(clear))
    assert.match(clear.said, /was also read for the feet, .*: no rule is broken\. No check sees a hand that stops short/)
    // All of it: the texts of the project are read, the library's only by name; and nothing of a character that is the user's own.
    const all = (await good('check_motion', { item: 'figure' })).data
    assert.deepEqual([all.ruled.toSorted(), all.rules.some((r) => r.clip === HIGH), all.checked > 10], [[HIGH, SUNK].sort(), false, true])
    assert.match(all.said, /The 2 motions written as text were also read .* Of the other clips only the arms were checked: not the cloth/)
    const named = (await good('check_motion', { item: 'figure', clips: ['stand-1'] })).data
    assert.deepEqual([named.ruled, named.rules], [['stand-1'], undefined], JSON.stringify(named))
    assert.match((await call('check_motion', { item: secret, clips: ['stand-1'] })).bad, /^Not checked: the user keeps model:.* to themself/)
    // One whose text no body can be asked of, as an older version may have left it: told as unread, not as sound.
    const doc = await now(), LOST = 'own-dddddddd', given = JSON.parse(doc.state.extensions['motion.given'].data)
    const never = { keys: [{ t: 0, pose: up.pose }, { t: 1e9, pose: up.pose }, { t: 1, pose: up.pose }] }, row = { ...given[`figure ${HIGH}`], text: never, name: 'Lost' }
    assert.equal((await editor({ action: 'save', base: doc.revision, state: { ...doc.state, extensions: { ...doc.state.extensions, 'motion.given': { version: 1, data: JSON.stringify({ ...given, [`figure ${LOST}`]: row }) } } } })).status, 200)
    const lost = (await good('check_motion', { item: 'figure' })).data, unread = lost.rules.filter((r) => r.unread)
    assert.deepEqual([lost.checked, unread.map((r) => [r.clip, r.rule, r.much]), lost.ruled.length, lost.rules.length], [all.checked, [[LOST, 'all', null]], 3, all.rules.length + 1], JSON.stringify(lost))
    assert.match(lost.said, /The 3 motions written as text .* One could not be looked at: /)
    say(`reference: a foot ${floor.much} mm in the floor is found, a motion that is sound is told so`)
  }

  if (wants('own')) {
    // No Studio runs at the address: a picture all the same, from one of the agents' own, which ends with them (AX12).
    const NOWHERE = 'http://127.0.0.1:9'
    const { Client } = await at('index.mjs'), { StdioClientTransport } = await at('stdio.mjs')
    const start = async (env) => {
      const client = new Client({ name: 'claude-code', version: '1' }, {})
      clients.push(client)
      const line = new StdioClientTransport({ command: 'node', args: [join(repo, 'apps/mcp/index.mjs')], cwd: tmp.path, env: { ...process.env, STUDIO: NOWHERE, ...env }, stderr: 'ignore' })
      await client.connect(line)
      return { client, pid: line.pid, call: (name, args) => client.callTool({ name, arguments: args }, { timeout: 90000 }) }
    }
    // What this program started, as its children's command lines.
    const children = (pid) => (process.platform === 'win32' ? '' : spawnSync('pgrep', ['-P', String(pid)]).stdout.toString()).split('\n').filter(Boolean)
    const a = await start({})
    const place = { item: 'keeper', clip: 'HBR_BELL', frame: 20, camera: 'back', ground: 'dark' }
    // A busy computer may need longer for the first than an agent's program waits: it says so, and the second comes sooner.
    let r = await a.call('take_picture', place)
    if (r.isError) assert.match(r.content[0].text, /not ready in time.*Try once more.*The link to that place, for the user: http:\/\/127\.0\.0\.1:9\/\?/), (r = await a.call('take_picture', place))
    assert.ok(!r.isError, r.content[0].text)
    const data = JSON.parse(r.content[0].text)
    assert.match(data.shown, /^Below: Harbour keeper at frame 20 of HBR_BELL, from behind, all of it, on the dark ground\. Taken in a hidden browser.*The user's Studio does not run: for the link they start it first/)
    const taken = Buffer.from(r.content.find((c) => c.type === 'image').data, 'base64')
    assert.ok(data.open.startsWith(NOWHERE + '/?') && taken.length > 5000, data.open)
    // The same picture as a file, for a user whose program shows it to the agent alone.
    assert.ok(/keeper-HBR_BELL-20-back.*\.jpg$/.test(data.file) && readFileSync(data.file).equals(taken), data.file)
    rmSync(dirname(data.file), { recursive: true })
    assert.match((await a.call('window_state', {})).content[0].text, /The Studio does not run at/)
    // What a frame costs needs no window either; a speed would say nothing there.
    let c = await a.call('window_cost', { item: 'keeper', clip: 'HBR_BELL', frame: 20 })
    if (c.isError) assert.match(c.content[0].text, /not ready in time/), (c = await a.call('window_cost', { item: 'keeper', clip: 'HBR_BELL', frame: 20 }))
    const cost = JSON.parse(c.content[0].text)
    assert.ok(cost.frame.calls > 0 && cost.frame.triangles > 312 && cost.speed === null && /hidden browser/.test(cost.why), c.content[0].text)
    const mine = children(a.pid)
    await a.client.close()
    for (let n = 0; n < 50 && mine.some((pid) => alive(+pid)); n++) await new Promise((done) => setTimeout(done, 100))
    assert.deepEqual(mine.filter((pid) => alive(+pid)), [], 'something the program started goes on without it')
    // No browser may start: the link, and nothing said about how it looks.
    const b = await start({ CHROME_CHANNEL: 'chrome-canary' })
    const blind = await b.call('take_picture', { item: 'keeper', clip: 'HBR_BELL', frame: 20 })
    if (blind.isError) assert.match(blind.content[0].text, /did not take the picture\..*The link to that place, for the user: http:\/\/127\.0\.0\.1:9\/\?project=harbour&item=keeper&clip=HBR_BELL&t=0\.3333$/)
    else say('own: this computer has Chrome Canary, so the refusal is not tried')
    say('own: a picture without a Studio, the link without a browser, nothing left running')
  }

  assert.deepEqual(leaks, [], 'the page asked for something off this machine')
  assert.deepEqual(errors, [])
  console.log('Studio agent OK')
} finally {
  for (const c of clients) await c.close()
  await browser?.close()
  await server.close()
}
