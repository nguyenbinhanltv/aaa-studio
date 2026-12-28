// The motions of a character that the project made or saved (docs/planning/motion-library.md, ML3): one is tried on it, kept,
// moved in the list, taken out, and chosen as the way to stand; how far the arms hang is corrected by hand. On harbour, a build
// served by vite preview, a temporary AAA_HOME, headless Chrome with --mute-audio. The bodies are made from
// packages/avatar/sample-vrm.mjs and the motion files in tests/lib/vrma.mjs; no private model is read.
//   node tests/studio-motions.mjs <buildDir> [try|keep|order|arms|windows|version|lost|full|set|give|file|open|text]
//   try      the window lists the project's files before the base motions and finds them by name; a press plays one there and
//            writes nothing: no store, no unsaved work, the clip before in a link. Previous and Next go through the files, Back
//            and Esc give the clip and its frame back, and so do another workspace and another item. A model that is no
//            character of the project has no such button, and the command says why
//   keep     Keep puts it in the list, where it plays on; one Undo takes it out, Redo brings it back; it is there after a
//            reload, in a link to a frame of it, on the timeline with its own rate, for an agent by its name, and in Ctrl+K
//   order    Use as: the character opens in it, in Animation and in Character, and once more gives the library's back. Up and
//            down inside a group; a base motion cannot be taken out, a file can, with Undo in the message
//   arms     the number takes the hands off the body in every base motion; a drag is one Undo; the measured value comes back
//   windows  two browsers keep a file each and save: both have both
//   version  a character finished once more in the workshop has its motions still
//   lost     a file that is gone: its row says so, the others play, a link to it opens on the way to stand, it can be taken
//            out; put back on the shelf it plays again
//   full     a full browser store refuses in words, the motion stays tried, and nothing kept before is lost
//   set      a set of moves: Keep the set writes one row and one Undo leaves the document as it was, byte for byte; its chain and its
//            moves are there after a reload and in a link; no effect and no sound can be laid on it before it is kept; a move kept
//            alone before is in the list once, and there by itself again when the set is taken out; its stance as the way to stand outlives it; the menu and the card say why a move does not go by
//            itself; a set that nobody here knows stays in the document and is not in the list; a full store writes nothing of it; the
//            set, and one of its moves, given to another character
//   give     a clip of the keeper's rig is given to another character: it stands there with the same turns, the bar says how far
//            its feet slide, and nothing is written before Keep, neither in the project nor in the browser; Back returns to the
//            keeper, its clip and frame; Keep makes one file of the shelf, only for here; from there a third character takes the
//            same file; a clip that is its character's alone and a model without a skeleton are refused in words
//   file     a clip saved as a file says what it was made from and how the boathook is held, and opens again as the same motion;
//            one of the library names its maker, and a file that says "only here" stays that whatever is asked
//   open     a motion from this computer: a .vrma, a .glb, a .gltf and an .fbx that hold the library's wave as other programs would
//            write it move the hand as our own file of it does; a file with two clips shows both; Back leaves nothing; Keep asks who
//            made it, with what the file says filled in, and makes one file of the shelf that names the file it came from; a
//            .vrma is kept as it came; an .fbx can be dropped on the stage; what is no motion of a person, or stands beside a
//            character that takes none, is refused in one sentence and changes nothing
//   text     a motion that another program wrote as text for the project: the window lists it once, it is tried and kept like the
//            others and is there after a reload; a link opens it where the project was never open; a file of it is only for here.
//            Written anew under its id it goes on from the same frame, on whoever plays or tries it, and so does the text before
//            when that is put back. One that nobody can read says so and plays nothing, and the others play; a first key within
//            half a frame of the start is at the start, as the server has it. What the library's rules find in one is told in
//            English, with its frame. Given to another character it is the text of who gives it, also where the grey figure has
//            another version under the same id
import './lib/harbour.mjs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { build } from 'esbuild'
import { agent } from './lib/avatar-agent.mjs'
import { clipGlb } from './lib/clip-glb.mjs'
import { demoURL } from './lib/demo-url.mjs'
import { fbxOf, glbOf } from './lib/motion-files.mjs'
import { buildDir, launch } from './lib/studio-page.mjs'
import { temporary } from './lib/tmp.mjs'
import { bodyVRM, longer } from './lib/vrm-bodies.mjs'
import { vrma } from './lib/vrma.mjs'

const PARTS = ['try', 'keep', 'order', 'arms', 'windows', 'version', 'lost', 'full', 'set', 'give', 'file', 'open', 'text']
const outDir = buildDir(`node tests/studio-motions.mjs <buildDir> [${PARTS.join('|')}]`, true)
const part = process.argv[3], does = (name) => !part || part === name
if (part && !PARTS.includes(part)) throw Error('unknown part ' + part)
process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
process.env.STUDIO_QA_DIR = temporary('studio-qa-').path
delete process.env.CHARAKURU_DATA_DIR
const say = (...a) => console.log('[studio-motions]', ...a)
const same = assert.deepEqual
const STAND = 'stand-1', EASE = 'ease-1', RUN = 'run-1', P = 'harbour'

const { localEditor } = await import('../apps/api/editor.ts')
const { sampleVRM } = await import('../packages/avatar/sample-vrm.mjs')
const upload = async (label, bytes) => {
  const { state, revision } = await localEditor()
  const { id } = (await localEditor({ action: 'save', base: revision, state, upload: { label, base64: Buffer.from(bytes).toString('base64') } })).state.models.at(-1)
  return 'model:' + id
}
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14437, strictPort: false }, logLevel: 'error' })
const base = server.resolvedUrls.local[0], origin = base.replace(/\/$/, ''), api = `/studio-api/v1/projects/${P}/avatars`
const ask = async (method, route, body) => {
  const bytes = body instanceof Uint8Array, type = bytes ? 'application/octet-stream' : 'application/json'
  const r = await fetch(origin + api + route, { method, headers: { ...(method === 'GET' ? {} : { 'X-Studio': '1' }), ...(body !== undefined && { 'Content-Type': type }) }, body: body === undefined || bytes ? body : JSON.stringify(body) })
  const json = await r.json()
  assert.ok(r.ok, `${method} ${route}: ${JSON.stringify(json)}`)
  return json
}
const shelve = async (name, bytes) => (await ask('POST', `/motions?name=${encodeURIComponent(name)}`, new Uint8Array(bytes))).id
const WAVE = await shelve('Giơ tay phải', vrma()), WALK = await shelve('Đi thử', readFileSync('packages/avatar/assets/elyth-base-walk.vrma')), POINT = await shelve('Chỉ lên', vrma({ ends: true, degrees: 80, seconds: 2 }))
const BODY = await upload('sample.vrm', sampleVRM({ name: 'Sample' }))

const browser = await launch(), errors = []
const ready = async (p) => {
  await p.waitForFunction(() => window.__studio?.ready && document.querySelector('canvas[data-ready]'), null, { timeout: 60000 })
  await p.evaluate(() => window.__studio.ready)
}
/** A page of a browser of its own, unless it is given one. */
const open = async (query = `ws=animation&item=${BODY}`, context) => {
  const p = await (context ?? browser).newPage({ ...(!context && { viewport: { width: 1366, height: 768 } }) })
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(demoURL(base + '?' + query))
  await ready(p)
  await p.waitForFunction(() => window.__studio.tl.list().some((c) => c.name === 'walk') && window.__studio.tl.clip, null, { timeout: 30000 })
  return p
}
/** The keeper of the project on the stage, whose clips a program plays. */
const keeper = async (clip, t) => {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 }, acceptDownloads: true })
  p.on('pageerror', (e) => errors.push(e.message))
  await p.addInitScript(() => {
    window.__THREE_DEVTOOLS__ = new EventTarget()
    window.scenes = []
    window.__THREE_DEVTOOLS__.addEventListener('observe', (e) => e.detail.isScene && window.scenes.push(e.detail))
  })
  await p.goto(demoURL(base + `?ws=animation&item=keeper&clip=${clip}&t=${t}`))
  await ready(p)
  await plays(p, clip)
  return p
}
const run = (p, id, args) => p.evaluate(([id, args]) => window.__studio.commands.run(id, args), [id, args])
const plays = (p, clip) => p.waitForFunction((c) => window.__studio.now().name === c && window.__studio.tl.clip === c, clip, { timeout: 20000 })
const frames = (p, n = 3) => p.evaluate(async (n) => { while (n--) await new Promise(requestAnimationFrame) }, n)
const kept = (p) => p.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.endsWith('motion_given_v1')).flatMap(([, v]) => Object.entries(JSON.parse(v))).map(([k, v]) => [k.replace(/^\S+ ?/, ''), v])))
const listed = (p) => p.evaluate(() => window.__studio.tl.list().map((c) => c.name))
/** Those of the project in the list, after the character's own. */
const files = async (p) => ((all) => all.slice(all.indexOf('walk') + 1))(await listed(p))
const label = (p, clip) => p.evaluate((c) => window.__studio.tl.list().find((x) => x.name === c)?.label, clip)
const bar = (p) => p.evaluate(() => ((b) => (b.hidden ? null : b.dataset.motion))(document.querySelector('[data-ui="trying"]')))
/** The bar over the picture names it, or is away (null): drawn a frame after the clip. */
const shows = (p, id) => p.waitForFunction((id) => { const b = document.querySelector('[data-ui="trying"]'); return id ? !b.hidden && b.dataset.motion === id : b.hidden }, id, { timeout: 5000 })
const unsaved = (p) => p.evaluate(() => !document.querySelector('#studio [data-hook="unsaved"]').hidden)
const state = (p) => p.evaluate(() => window.__studio.snapshot())
const tries = async (p, id) => {
  await run(p, 'clip.add', id)
  await plays(p, id)
  await shows(p, id)
}
const keeps = async (p, id) => {
  await tries(p, id)
  await p.click('[data-cmd="clip.keep"]')
  await p.waitForFunction((id) => window.__studio.tl.list().some((c) => c.name === id), id)
}
/** Where a bone is, on the character on the stage. */
const bone = (p, name) => p.evaluate((name) => {
  const S = window.__studio, { vrm } = S.characters.saved.stand(S.state().item) ?? S.characters.project.stand(S.state().item)
  vrm.scene.updateMatrixWorld(true)
  return vrm.humanoid.getRawBoneNode(name).getWorldPosition(vrm.scene.position.clone()).toArray()
}, name)

try {
  if (does('try')) {
    const p = await open()
    await plays(p, STAND)
    await p.evaluate(() => (window.__studio.tl.stop(true), window.__studio.tl.seek(1.5)))
    await p.waitForTimeout(1300)
    same([await unsaved(p), await kept(p)], [false, {}], 'nothing yet')

    await p.click('[data-cmd="clip.add"]')
    const box = p.locator('[data-dialog="motions"]'), rows = () => box.locator('[data-motion]').evaluateAll((l) => l.map((e) => e.dataset.motion))
    await box.locator(`[data-motion="${WAVE}"]`).waitFor()
    const [first, ...rest] = await rows()
    same([first, ...rest.slice(0, 2)], [WAVE, WALK, POINT], 'the project\'s files lead')
    same([rest[42], rest.slice(2, 53).includes(STAND), rest[53]], ['one-handed-sword-1', false, STAND], 'then the forty poses, the sword set with its ten moves, then the base motions')
    assert.match(await box.locator(`[data-motion="${STAND}"]`).innerText(), /Đã có trong danh sách/)
    assert.doesNotMatch(await box.locator(`[data-motion="${WAVE}"]`).innerText(), /Đã có/)
    const finds = async (words, want, why) => {
      await box.locator('input').fill(words)
      await frames(p)
      same(await rows(), want, why)
    }
    await finds('gio tay phai', [WAVE], 'found without its marks')
    await box.locator('input').fill('gio tay')
    await frames(p)
    const raised = await rows()
    same([raised[0], raised.includes('hands-up-1'), raised.includes(WALK), raised.includes(STAND)], [WAVE, true, false, false], 'what the words name leads, and what does it follows')
    await finds('at ease', [EASE], 'found in English')
    await finds('không có gì', [])
    assert.match(await box.locator('[data-hook="motions-none"]').innerText(), /Không có động tác nào khớp/)
    await box.locator('[data-cmd="clip.addClear"]').click()
    await box.locator(`[data-motion="${WAVE}"]`).click()
    await plays(p, WAVE)
    await shows(p, WAVE)
    same(await box.count(), 0, 'a press closes the window and plays it')

    const before = (await state(p)).t
    same([(await state(p)).clip, Math.round(before * 10), (await listed(p)).includes(WAVE), await kept(p)], [STAND, 15, false, {}], 'a link has the clip before, the list has it not, nothing is written')
    const up = async () => ((await bone(p, 'rightHand'))[1] - (await bone(p, 'rightUpperArm'))[1])
    await p.evaluate(() => (window.__studio.tl.stop(true), window.__studio.tl.seek(0.5)))
    await frames(p)
    const mid = await up()
    await p.evaluate(() => window.__studio.tl.seek(0))
    await frames(p)
    assert.ok(mid < (await up()) - 0.2 || mid > (await up()) + 0.2, 'the arm does not move')
    await p.waitForTimeout(1300)
    same(await unsaved(p), false, 'trying is not unsaved work')

    same(await p.locator('[data-cmd="clip.tryPrev"]').isDisabled(), true)
    await p.click('[data-cmd="clip.tryNext"]')
    await plays(p, WALK)
    await p.click('[data-cmd="clip.tryNext"]')
    await plays(p, POINT)
    same(await p.locator('[data-cmd="clip.tryNext"]').isDisabled(), true, 'the last file is not followed by a pose')
    await p.click('[data-cmd="clip.back"]')
    await plays(p, STAND)
    await shows(p, null)
    same([await bar(p), await p.evaluate(() => [window.__studio.tl.stopped, Math.round(window.__studio.now().t * 60)])], [null, [true, 90]], 'Back gives the clip and its frame back')

    await tries(p, WALK)
    await p.evaluate(() => document.activeElement?.blur())
    await p.keyboard.press('Escape')
    await plays(p, STAND)
    await shows(p, null)
    // What the user had was running: it runs on.
    await p.evaluate(() => window.__studio.tl.stop(false))
    await tries(p, WALK)
    await run(p, 'clip.back')
    await plays(p, STAND)
    same(await p.evaluate(() => window.__studio.tl.stopped), false)
    await tries(p, WALK)
    await run(p, 'ws.show', 'character')
    await plays(p, STAND)
    await shows(p, null)
    same([await bar(p), (await state(p)).clip], [null, STAND], 'another workspace ends it')
    await run(p, 'ws.show', 'animation')
    await tries(p, WALK)
    await run(p, 'clip.play', RUN)
    await plays(p, RUN)
    await frames(p)
    await shows(p, null)
    same([await bar(p), (await state(p)).clip], [null, RUN], 'another clip ends it')
    const second = await upload('second.vrm', sampleVRM({ name: 'Second' })), glb = await upload('box.glb', clipGlb())
    await p.reload()
    await ready(p)
    await tries(p, WALK)
    await p.evaluate((i) => window.__studio.choose(i), second)
    await p.waitForFunction((i) => window.__studio.state().item === i && window.__studio.tl.clip === 'stand-1', second, { timeout: 30000 })
    await frames(p)
    await shows(p, null)
    same([await bar(p), await kept(p)], [null, {}], 'another character ends it')
    await p.evaluate((i) => window.__studio.choose(i), glb)
    await p.waitForFunction((i) => window.__studio.state().item === i, glb)
    await frames(p, 6)
    same([await p.locator('[data-cmd="clip.add"]').first().isVisible(), await p.locator('[data-ui="clip-motion"]').isVisible()], [false, false], 'a GLB takes none')
    await p.close()
    say('try: the window, its search, Previous, Next, Back, Esc, another workspace, clip and character; nothing is written')
  }

  if (does('keep')) {
    const p = await open()
    await keeps(p, WALK)
    await plays(p, WALK)
    await shows(p, null)
    same([await bar(p), await files(p), await label(p, WALK), Object.keys(await kept(p))], [null, [WALK], 'Đi thử', [WALK]], 'kept')
    same(await p.evaluate((id) => window.__studio.tl.list().find((c) => c.name === id).fps, WALK), 24, 'the rate of its file')
    assert.equal(await p.locator(`[data-clip="${WALK}"]`).isVisible(), true)
    await run(p, 'history.undo')
    await p.waitForFunction((id) => !window.__studio.tl.list().some((c) => c.name === id), WALK)
    await plays(p, STAND)
    same([await kept(p), await bar(p)], [{}, null], 'one Undo')
    await run(p, 'history.redo')
    await p.waitForFunction((id) => window.__studio.tl.list().some((c) => c.name === id), WALK)
    await keeps(p, WAVE)
    same(await files(p), [WALK, WAVE], 'the next one stands after it')

    // A link to a frame of it, and a reload.
    await p.evaluate(() => (window.__studio.tl.stop(true), window.__studio.tl.seek(0.5)))
    await frames(p)
    const link = await p.evaluate(() => window.__studio.link())
    await p.goto(link)
    await ready(p)
    await plays(p, WAVE)
    same([await p.evaluate(() => Math.round(window.__studio.now().t * 30)), await files(p)], [15, [WALK, WAVE]], 'a link to its frame 15')
    await p.goto(demoURL(base + `?ws=animation&item=${BODY}`))
    await ready(p)
    // Each comes in by itself.
    await p.waitForFunction((ids) => ids.every((id) => window.__studio.tl.list().some((c) => c.name === id)), [WALK, WAVE])
    same([await p.evaluate(() => window.__studio.tl.clip), await files(p)], [STAND, [WALK, WAVE]], 'after a reload the character stands, and has them')

    await run(p, 'palette.open')
    await p.fill('[data-dialog="palette"] [data-hook="command-input"]', 'giơ tay phải')
    await p.waitForFunction(() => /Giơ tay phải/.test(document.querySelector('[data-dialog="palette"] [data-hook="command-item"]:not([hidden])')?.textContent), null, { timeout: 10000 })
    await p.keyboard.press('Enter')
    await plays(p, WAVE)
    const told = await p.evaluate(async (id) => {
      const say = async (does, args = {}) => window.__studio.agent({ does, args })
      const state = JSON.stringify((await say('state', { commands: 'clip.play' })).answer), held = (await say('open', { clip: 'Đi thử', frame: 3 })).answer && window.__studio.snapshot().clip
      let refused = ''
      try { refused = JSON.stringify(await say('command', { id: 'clip.add', args: id })) } catch (e) { refused = e.message }
      return { state, held, refused }
    }, POINT)
    assert.ok(told.state.includes(WALK) && told.state.includes('Đi thử'), 'an agent has its name: ' + told.state.slice(0, 500))
    same([told.held, await bar(p), await files(p)], [WALK, null, [WALK, WAVE]], 'an agent opens it by its name, and tries none: ' + told.refused)
    // An effect on it, and the check for faults, take it as any other clip.
    await run(p, 'motion.faults')
    await p.waitForTimeout(500)
    await p.close()
    say('keep: list, Undo, Redo, a link to a frame, a reload, Ctrl+K, an agent')
  }

  if (does('order')) {
    const p = await open()
    for (const id of [WAVE, WALK, POINT]) await keeps(p, id)
    await run(p, 'clip.play', POINT)
    await p.evaluate(() => window.__studio.ui.show('tab:clip'))
    same(await p.locator('[data-ui="clip-motion"] [data-cmd="clip.down"]').isDisabled(), true, 'the last one goes no further')
    await p.click('[data-ui="clip-motion"] [data-cmd="clip.up"]')
    await p.click('[data-ui="clip-motion"] [data-cmd="clip.up"]')
    same([await files(p), await p.locator('[data-ui="clip-motion"] [data-cmd="clip.up"]').isDisabled()], [[POINT, WAVE, WALK], true])
    await run(p, 'clip.down', STAND)
    same((await listed(p)).slice(0, 2), [EASE, STAND], 'a base motion moves in its own group')
    await run(p, 'history.undo')
    same((await listed(p)).slice(0, 2), [STAND, EASE])
    same([await run(p, 'clip.up', STAND), await run(p, 'clip.takeOut', STAND)], [false, false], 'the first goes no higher; a base motion cannot be taken out')

    // The way to stand.
    await run(p, 'clip.play', WAVE)
    await p.click('[data-ui="clip-motion"] [data-cmd="clip.useAs"]')
    same(await p.locator('[data-ui="clip-motion"] [data-cmd="clip.useAs"]').getAttribute('aria-pressed'), 'true')
    for (const ws of ['animation', 'character']) {
      await p.goto(demoURL(base + `?ws=${ws}&item=${BODY}`))
      await ready(p)
      await plays(p, WAVE)
    }
    await run(p, 'ws.show', 'animation')
    await run(p, 'clip.useAs', EASE)
    same(Object.entries(await kept(p)).filter(([, v]) => v.as).map(([k]) => k), [EASE], 'one way to stand at a time')
    await run(p, 'clip.useAs', EASE)
    same([Object.values(await kept(p)).filter((v) => v.as), Object.keys(await kept(p)).sort()], [[], [WAVE, WALK, POINT].sort()], 'pressed again the library\'s is back, and nothing is left of it')

    // The menu of a row, and Take out with its message.
    await p.locator(`[data-clip="${WALK}"]`).click({ button: 'right' })
    await p.getByRole('menuitem', { name: 'Lên', exact: true }).click()
    same(await files(p), [POINT, WALK, WAVE], 'from the menu')
    await p.locator(`[data-clip="${WALK}"]`).click({ button: 'right' })
    await p.getByRole('menuitem', { name: 'Bỏ ra', exact: true }).click()
    await p.waitForFunction((id) => !window.__studio.tl.list().some((c) => c.name === id), WALK)
    same(Object.keys(await kept(p)).includes(WALK), false)
    await p.locator('[data-ui="toasts"]').getByRole('button', { name: 'Hoàn tác' }).click()
    await p.waitForFunction((id) => window.__studio.tl.list().some((c) => c.name === id), WALK)
    same(await files(p), [POINT, WALK, WAVE], 'where it was')
    // The clip on the bar taken out: the character stands.
    await run(p, 'clip.play', WALK)
    await plays(p, WALK)
    await run(p, 'clip.takeOut')
    await plays(p, STAND)
    await p.close()
    say('order: up, down, the way to stand on every page, the menu, Take out and back')
  }

  if (does('arms')) {
    const p = await open(`ws=animation&item=${BODY}&clip=${STAND}&t=1`)
    await plays(p, STAND)
    const apart = async (clip) => {
      await p.evaluate((c) => (window.__studio.tl.pick(c), window.__studio.tl.stop(true), window.__studio.tl.seek(0.2)), clip)
      await frames(p, 4)
      return Math.abs((await bone(p, 'leftHand'))[0] - (await bone(p, 'rightHand'))[0])
    }
    const first = [await apart(STAND), await apart(RUN)]
    await run(p, 'clip.arms', 12)
    await frames(p, 4)
    const wide = [await apart(STAND), await apart(RUN)]
    assert.ok(wide.every((x, i) => x > first[i] + 0.05), `the hands go off the body: ${first} to ${wide}`)
    same(Object.values(await kept(p)).map((v) => v.arms), [12])
    await p.reload()
    await ready(p)
    await p.waitForFunction(() => window.__studio.tl.clip && window.__studio.now().name === window.__studio.tl.clip)
    assert.ok(Math.abs((await apart(STAND)) - wide[0]) < 1e-3, 'after a reload')
    await p.evaluate(() => window.__studio.ui.show('tab:clip'))
    const slider = p.locator('[data-ui="clip-motion"] input[type="range"]'), at = await slider.boundingBox()
    await p.mouse.move(at.x + at.width * 0.6, at.y + at.height / 2)
    await p.mouse.down()
    for (const x of [0.65, 0.7, 0.75, 0.8, 0.85, 0.9]) await p.mouse.move(at.x + at.width * x, at.y + at.height / 2)
    await p.mouse.up()
    const dragged = Object.values(await kept(p))[0].arms
    assert.ok(dragged > 15, 'dragged to ' + dragged)
    await run(p, 'history.undo')
    same(Object.values(await kept(p)).map((v) => v.arms), [12], 'a drag is one step')
    await run(p, 'clip.arms')
    await frames(p, 4)
    same(await kept(p), {}, 'as measured, nothing is written')
    assert.ok(Math.abs((await apart(STAND)) - first[0]) < 1e-3, 'the measured value')
    same([await run(p, 'clip.arms', 21), await run(p, 'clip.arms', -1)], [false, false])
    await p.close()
    say(`arms: the hands ${first.map((x) => x.toFixed(2))} m apart, ${wide.map((x) => x.toFixed(2))} m with 12 cm`)
  }

  const save = async (p) => {
    await run(p, 'project.save')
    await p.waitForFunction(() => document.querySelector('#studio [data-hook="unsaved"]').hidden, null, { timeout: 20000 })
  }
  const back = async () => {
    // The parts share one project: what one saved is taken out again.
    const { state, revision } = await localEditor(), { 'motion.given': _, ...extensions } = state.extensions ?? {}
    await localEditor({ action: 'save', base: revision, state: { ...state, extensions } })
  }

  if (does('windows')) {
    const a = await open(), b = await open()
    await keeps(a, WAVE)
    await keeps(b, POINT)
    // Which clip the project opens on is a question of its own (tests/project-windows.mjs).
    for (const p of [a, b]) await run(p, 'clip.play', STAND)
    await save(a)
    await save(b)
    await b.waitForFunction((id) => window.__studio.tl.list().some((c) => c.name === id), WAVE, { timeout: 20000 })
    same((await files(b)).sort(), [WAVE, POINT].sort(), 'the second browser has the first one\'s, and its own')
    await a.waitForFunction((id) => window.__studio.tl.list().some((c) => c.name === id), POINT, { timeout: 20000 })
    same((await files(a)).sort(), [WAVE, POINT].sort())
    const c = await open()
    await c.waitForFunction((n) => window.__studio.tl.list().filter((x) => x.name.startsWith('m_')).length === n, 2, { timeout: 20000 })
    same((await files(c)).sort(), [WAVE, POINT].sort(), 'a third one opens with both')
    for (const p of [a, b, c]) await p.close()
    await back()
    say('windows: two browsers keep one each, and all have both')
  }

  if (does('version')) {
    const root = path.join(process.env.AAA_HOME, 'projects', P, 'avatars')
    const { updateCharacter } = await import('../pipelines/avatar/early-store.mjs'), { characterFolder } = await import('../apps/api/avatar/store/characters.mjs'), sample = await import('./lib/avatar-sample.mjs')
    const { id } = await ask('POST', '', { name: 'Mẫu' }), MINE = 'avatar:' + id
    await updateCharacter(characterFolder(id, root), (p, f) => {
      sample.models(p, f)
      sample.materials(p, f)
      sample.rig(p, f, sampleVRM({ name: 'Mẫu', expressions: false }))
      sample.expressions(p, f, sampleVRM({ name: 'Mẫu' }))
      p.app = { ...p.app, step: 'expressions' }
    }, { root })
    await ask('PATCH', `/${id}/info`, { name: 'Mẫu', author: 'Vesper Studio', version: '1', contact: '', avatar: 'onlyAuthor', commercial: 'personalNonProfit', modify: 'prohibited', credit: 'required' })
    await ask('POST', `/${id}/review`, {})
    await ask('POST', `/${id}/finish`, {})
    const p = await open(`ws=animation&item=${MINE}`)
    await keeps(p, WAVE)
    await run(p, 'clip.useAs', WAVE)
    await run(p, 'clip.arms', 6)
    const before = await kept(p)
    const { request } = await ask('POST', '/requests', { characterId: id, kind: 'free', input: { skill: 'color', text: 'Chân dài hơn', attach: false } })
    same((await agent('begin', origin + api, request.id)).code, 0)
    await updateCharacter(characterFolder(id, root), (p, f) => sample.expressions(p, f, bodyVRM(longer, { name: 'Chân dài hơn' })), { root })
    const done = await agent('complete', origin + api, request.id)
    same(done.code, 0, done.err)
    await p.goto(demoURL(base + `?ws=animation&item=${MINE}`))
    await ready(p)
    await p.waitForFunction((i) => window.__studio.characters.project.probe(i)?.version === 2 && window.__studio.characters.project.probe(i).loaded, MINE, { timeout: 30000 })
    await plays(p, WAVE)
    same([await files(p), await kept(p)], [[WAVE], before], 'the next version stands in it, with the arms as they were')
    await p.close()
    say('version: a new version of a character has its motions, its way to stand and its arms')
  }

  if (does('lost')) {
    const p = await open()
    for (const id of [WAVE, WALK]) await keeps(p, id)
    await run(p, 'clip.useAs', WAVE)
    await ask('DELETE', `/motions/${WAVE}`)
    await p.goto(demoURL(base + `?ws=animation&item=${BODY}&clip=${WAVE}&t=0.5`))
    await ready(p)
    await plays(p, STAND)
    const row = p.locator(`[data-clip="${WAVE}"]`)
    await row.locator('[data-hook="clip-lost"]').waitFor()
    assert.match(await row.innerText(), /Giơ tay phải[\s\S]*Thiếu động tác này: tệp không còn trong dự án nữa/)
    same([await row.isDisabled(), await run(p, 'clip.play', WALK)].map(String)[0], 'true', 'it cannot be chosen')
    await plays(p, WALK)
    same(Object.keys(await kept(p)).sort(), [WAVE, WALK].sort(), 'nothing of it is lost')
    await ask('POST', `/motions/${WAVE}/restore`)
    await p.reload()
    await ready(p)
    await p.goto(demoURL(base + `?ws=animation&item=${BODY}`))
    await ready(p)
    await plays(p, WAVE)
    await ask('DELETE', `/motions/${WAVE}`)
    await p.reload()
    await ready(p)
    await p.getByRole('button', { name: 'Bỏ Giơ tay phải ra' }).click()
    await p.waitForFunction((id) => !document.querySelector(`[data-clip="${id}"]`), WAVE)
    same([await files(p), Object.keys(await kept(p))], [[WALK], [WALK]], 'taken out')
    await ask('POST', `/motions/${WAVE}/restore`)
    await p.close()
    say('lost: a missing file says so, the others play, it can be taken out, and comes back with its file')
  }

  if (does('full')) {
    const p = await open()
    await keeps(p, WALK)
    const before = await kept(p)
    await tries(p, WAVE)
    await p.evaluate(() => {
      for (let size = 1 << 20; size; size = size >> 1)
        for (;;) {
          try { localStorage.setItem('filler' + Object.keys(localStorage).length, 'x'.repeat(size)) } catch { break }
        }
    })
    await p.click('[data-cmd="clip.keep"]')
    await p.locator('[data-ui="toasts"]').getByText('Bộ nhớ của trình duyệt đã đầy').waitFor()
    same([await kept(p), await bar(p), await files(p)], [before, WAVE, [WALK]], 'nothing is lost, and it is still tried')
    // It goes on past the message, as every fault does.
    same(errors.splice(0).map((e) => e.slice(0, 32)), ['Bộ nhớ của trình duyệt đã đầy nê'])
    await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('filler')).forEach((k) => localStorage.removeItem(k)))
    await p.click('[data-cmd="clip.keep"]')
    await p.waitForFunction((id) => window.__studio.tl.list().some((c) => c.name === id), WAVE)
    await p.close()
    say('full: a full browser store refuses in words and loses nothing')
  }
  if (does('set')) {
    const SET = 'one-handed-sword-1', STANCE = 'sword-ready-1', SLASH = 'sword-slash-1', CUT = 'sword-backhand-1'
    const p = await open()
    /** The document's part as it lies in the browser. */
    const part = () => p.evaluate(() => Object.entries(localStorage).find(([k]) => k.endsWith('motion_given_v1'))?.[1])
    const there = (id, yes = true) => p.waitForFunction(([id, yes]) => window.__studio.tl.list().some((c) => c.name === id) === yes, [id, yes], { timeout: 20000 })
    const moves = async () => (await files(p)).filter((x) => /^(sword|one-handed)-/.test(x))
    // One move alone, then the set.
    await keeps(p, SLASH)
    const before = await part()
    await tries(p, SET)
    same(await p.locator('[data-ui="trying"] [data-cmd="clip.keep"]').innerText(), 'Giữ cả bộ')
    same(await part(), before, 'nothing is written before Keep')
    // The try ends where an effect or a sound is chosen: it would lie on the clip before.
    const laying = (why) => p.waitForFunction((why) => ['time.effect', 'time.sound'].every((cmd) => ((b) => b.disabled === !!why && b.title === why)(document.querySelector(`#studio [data-cmd="${cmd}"]`))), why, { timeout: 5000 })
    await laying('giữ động tác này trước')
    await p.click('[data-cmd="clip.keep"]')
    await there(SET)
    await laying('')
    const { [SET]: row, ...rest } = await kept(p)
    same([row, Object.keys(rest)], [{ item: BODY, set: SET, order: 2000 }, [SLASH]], 'one row')
    const all = await moves()
    same([all.length, all.slice(0, 3), all.filter((x) => x === SLASH).length], [11, [SET, STANCE, SLASH], 1], 'the chain, then its moves, each once')
    await run(p, 'history.undo')
    await there(SET, false)
    same([await part(), await moves()], [before, [SLASH]], 'one Undo, byte for byte')
    await run(p, 'history.redo')
    await there(SET)

    // One of its list pressed on the library's page is tried too, with no Keep: in Animation an effect or a sound is laid on it as on any clip.
    await run(p, 'ws.show', 'motions')
    await run(p, 'motions.try', CUT)
    await plays(p, CUT)
    await run(p, 'ws.show', 'animation')
    await laying('')
    await run(p, 'time.sound')
    await p.waitForFunction(() => document.querySelector('#studio').dataset.ws === 'sfx', null, { timeout: 20000 })
    same(await p.evaluate(() => window.__studio.tl.clip), CUT, 'and lies on it, not on the clip before')
    await run(p, 'ws.show', 'animation')

    // The card and the menu of one of its moves.
    await run(p, 'clip.play', CUT)
    await plays(p, CUT)
    await p.evaluate(() => window.__studio.ui.show('tab:clip'))
    const on = (cmd) => p.locator(`[data-ui="clip-motion"] [data-cmd="${cmd}"]`), WHY = 'Nằm trong bộ Kiếm một tay'
    /** The reasons in the menu that is open: the line under the name of each entry that is off with one. */
    const reasons = () => p.locator('[role="menu"] [data-why]').evaluateAll((l) => l.map((x) => x.innerText.split('\n').at(-1)))
    for (const cmd of ['clip.up', 'clip.down', 'clip.takeOut']) same([await on(cmd).isDisabled(), await on(cmd).getAttribute('title')], [true, WHY], cmd)
    same([await on('clip.useAs').isDisabled(), await run(p, 'clip.takeOut'), await run(p, 'clip.down', CUT)], [false, false, false])
    await p.locator(`[data-clip="${CUT}"]`).click({ button: 'right' })
    same(await reasons(), [WHY, WHY, WHY])
    await p.keyboard.press('Escape')
    await p.locator(`[data-clip="${SET}"]`).click({ button: 'right' })
    same(await reasons(), ['không dùng cả bộ làm dáng đứng được: hãy dùng Thế thủ kiếm'])
    await p.keyboard.press('Escape')

    // A link to a frame of the chain, and a reload.
    await run(p, 'clip.play', SET)
    await plays(p, SET)
    await p.evaluate(() => (window.__studio.tl.stop(true), window.__studio.tl.seek(1)))
    await frames(p)
    const link = await p.evaluate(() => window.__studio.link())
    await p.goto(link)
    await ready(p)
    await plays(p, SET)
    same([Math.round((await p.evaluate(() => window.__studio.now().t)) * 60), await moves()], [60, all], 'a link to its frame 60')
    await p.goto(demoURL(base + `?ws=animation&item=${BODY}`))
    await ready(p)
    await there(SET)
    same(await moves(), all, 'after a reload')

    // Its stance as the way to stand; the set goes, and leaves what was kept by itself.
    await run(p, 'clip.useAs', STANCE)
    same([(await kept(p))[STANCE].as, await moves()], ['stand', all])
    await run(p, 'clip.play', SET)
    await plays(p, SET)
    await run(p, 'clip.takeOut', SET)
    await there(SET, false)
    await plays(p, STANCE)
    same([(await moves()).sort(), Object.keys(await kept(p)).sort()], [[STANCE, SLASH].sort(), [STANCE, SLASH].sort()], 'the move that was kept and the way to stand')
    await run(p, 'history.undo')
    await there(SET)

    // Given away: the whole set, and one move of it.
    const second = await upload('second.vrm', sampleVRM({ name: 'Second' }))
    await p.reload()
    await ready(p)
    await there(SET)
    for (const [id, says] of [[CUT, 'Giữ'], [SET, 'Giữ cả bộ']]) {
      await p.evaluate((i) => window.__studio.choose(i), BODY)
      await p.waitForFunction((i) => window.__studio.state().item === i && window.__studio.tl.clip, BODY)
      await there(id)
      await run(p, 'clip.play', id)
      await plays(p, id)
      await run(p, 'clip.give', { to: second })
      await p.waitForFunction((i) => window.__studio.state().item === i, second, { timeout: 30000 })
      await plays(p, id)
      await shows(p, id)
      same([await p.locator('[data-ui="trying"] [data-cmd="clip.keep"]').innerText(), await p.evaluate((i) => window.__studio.characters.saved.stand(i).sword(), second)], [says, 'grey'], 'with the sword in the hand')
      await p.click('[data-cmd="clip.keep"]')
      await there(id)
    }
    const hers = await p.evaluate((i) => Object.values(JSON.parse(Object.entries(localStorage).find(([k]) => k.endsWith('motion_given_v1'))[1])).filter((v) => v.item === i), second)
    same([hers, (await moves()).length], [[{ item: second, motion: CUT, order: 1000 }, { item: second, set: SET, order: 2000 }], 11], 'the other character has a row each')

    // A set that a later Studio wrote, and a full store.
    const odd = JSON.stringify({ [`${BODY} halberd-1`]: { item: BODY, set: 'halberd-1', order: 1000, later: true } })
    await p.evaluate((odd) => localStorage.setItem(Object.keys(localStorage).find((k) => k.endsWith('motion_given_v1')), odd), odd)
    await p.goto(demoURL(base + `?ws=animation&item=${BODY}`))
    await ready(p)
    await plays(p, STAND)
    same([await moves(), await part()], [[], odd], 'in the document as it was, and not in the list')
    await tries(p, SET)
    await p.evaluate(() => {
      for (let size = 1 << 20; size; size = size >> 1)
        for (;;) {
          try { localStorage.setItem('filler' + Object.keys(localStorage).length, 'x'.repeat(size)) } catch { break }
        }
    })
    await p.click('[data-cmd="clip.keep"]')
    await p.locator('[data-ui="toasts"]').getByText('Bộ nhớ của trình duyệt đã đầy').waitFor()
    same([await part(), await bar(p), await moves()], [odd, SET, []], 'a full store writes nothing of it')
    same(errors.splice(0).map((e) => e.slice(0, 32)), ['Bộ nhớ của trình duyệt đã đầy nê'])
    await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('filler')).forEach((k) => localStorage.removeItem(k)))
    await p.click('[data-cmd="clip.keep"]')
    await there(SET)
    same([Object.keys(await kept(p)).sort(), (await kept(p))['halberd-1'].later], [['halberd-1', SET].sort(), true], 'kept beside what nobody here knows')
    await p.close()
    say('set: one row, one Undo; a link, a reload, a move kept alone, the way to stand, given away, a set nobody knows, a full store')
  }
  if (does('give')) {
    const shelf = async () => (await ask('GET', '/motions')).length, had = await shelf()
    const second = await upload('second.vrm', sampleVRM({ name: 'Second' })), glb = await upload('box.glb', clipGlb())
    const p = await keeper('HBR_ROPE_1', 1)
    await p.evaluate(() => (window.__studio.tl.stop(true), window.__studio.tl.seek(1)))
    /** How the arms lie in the world, whoever has them. */
    const arms = async () => {
      await frames(p, 4)
      return p.evaluate(() => {
        // The keeper and the sample call their bones alike; of all the bodies one is seen.
        const seen = (o) => !o || (o.visible && seen(o.parent)), found = new Map()
        for (const s of window.scenes) s.traverse((o) => /^(Left|Right)(UpperArm|LowerArm|Hand)$/.test(o.name) && seen(o) && found.set(o.name, o))
        const at = (b) => ((o) => (o.updateWorldMatrix(true, false), o.position.clone().setFromMatrixPosition(o.matrixWorld)))(found.get(b))
        return ['Left', 'Right'].flatMap((s) => [['UpperArm', 'LowerArm'], ['LowerArm', 'Hand']].map(([a, b]) => at(s + b).sub(at(s + a)).normalize().toArray()))
      })
    }
    const there = await arms()
    await p.click('[data-ui="clip-motion"] [data-cmd="clip.give"]')
    const box = p.locator('[data-dialog="takers"]')
    await box.locator(`[data-taker="${BODY}"]`).waitFor()
    assert.match(await box.innerText(), /Đưa Cuộn dây cho nhân vật khác/)
    same(await box.locator('[data-taker="keeper"], [data-taker="crane"], [data-taker="w:boathook"]').count(), 0, 'neither itself nor what has no skeleton')
    const tried = async (to) => {
      await p.waitForFunction((i) => window.__studio.state().item === i && /^new:/.test(window.__studio.tl.clip) && window.__studio.now().name === window.__studio.tl.clip, to, { timeout: 40000 })
      const id = await p.evaluate(() => window.__studio.tl.clip)
      await shows(p, id)
      return id
    }
    await box.locator(`[data-taker="${BODY}"]`).click()
    const id = await tried(BODY)
    await p.evaluate(() => (window.__studio.tl.stop(true), window.__studio.tl.seek(1)))
    const angle = (a, b) => (Math.acos(Math.min(1, a.reduce((s, x, i) => s + x * b[i], 0))) * 180) / Math.PI
    const apart = (await arms()).map((a, i) => angle(a, there[i]))
    assert.ok(Math.max(...apart) < 6, 'the arms lie as the keeper\'s: ' + apart.map((x) => x.toFixed(1)))
    assert.match(await p.locator('[data-ui="trying"]').innerText(), /Đang thử: Cuộn dây[\s\S]*Chân trượt \d+\smm, ở bản gốc \d+\smm/)
    await p.waitForTimeout(1300)
    same([await kept(p), await shelf(), await unsaved(p), (await listed(p)).includes(id)], [{}, had, false, false], 'nothing is written before Keep')
    await p.click('[data-cmd="clip.back"]')
    await p.waitForFunction(() => window.__studio.state().item === 'keeper')
    await plays(p, 'HBR_ROPE_1')
    await shows(p, null)
    same(await p.evaluate(() => [window.__studio.tl.stopped, Math.round(window.__studio.now().t * 60)]), [true, 60], 'Back returns to the keeper, its clip and frame')

    // Kept: one file of the shelf, only for here.
    await run(p, 'clip.give', { to: BODY })
    await tried(BODY)
    await p.click('[data-cmd="clip.keep"]')
    await p.waitForFunction(() => /^m_/.test(window.__studio.tl.clip) && window.__studio.now().name === window.__studio.tl.clip, null, { timeout: 20000 })
    await shows(p, null)
    const made = (await ask('GET', '/motions')).at(-1)
    same([await shelf(), await p.evaluate(() => window.__studio.tl.clip), await files(p), Object.keys(await kept(p))], [had + 1, made.id, [made.id], [made.id]], 'one file, in the list, on the bar')
    same([made.name, made.rights], ['Cuộn dây', { scope: 'private', author: '', source: 'Người gác cảng: Cuộn dây', licence: '' }])
    // It is a file of the project now: another character takes the same one.
    await run(p, 'clip.give', { to: second })
    await p.waitForFunction((i) => window.__studio.state().item === i, second, { timeout: 30000 })
    await plays(p, made.id)
    await shows(p, made.id)
    await p.click('[data-cmd="clip.keep"]')
    await shows(p, null)
    same([await shelf(), await files(p)], [had + 1, [made.id]], 'no second file')
    await run(p, 'history.undo')
    await p.waitForFunction((i) => !window.__studio.tl.list().some((c) => c.name === i), made.id)

    // Refused in words, and the keeper is back.
    await p.evaluate(() => window.__studio.choose('keeper'))
    await p.waitForFunction(() => window.__studio.state().item === 'keeper')
    await run(p, 'clip.play', 'HBR_ROPE_2')
    await plays(p, 'HBR_ROPE_2')
    await run(p, 'clip.give', { to: glb })
    await p.locator('[data-ui="toasts"]').getByText('không nhận được động tác: khung xương không phải của người').waitFor({ timeout: 40000 })
    await p.waitForFunction(() => window.__studio.state().item === 'keeper' && window.__studio.tl.clip === 'HBR_ROPE_2', null, { timeout: 20000 })
    same([await bar(p), await shelf()], [null, had + 1])
    await run(p, 'clip.play', 'HBR_BELL')
    await plays(p, 'HBR_BELL')
    await frames(p)
    const give = p.locator('[data-ui="clip-motion"] [data-cmd="clip.give"]')
    same([await give.getAttribute('aria-disabled') ?? String(await give.isDisabled()), await run(p, 'clip.give', { to: BODY }), await run(p, 'clip.saveFile')], ['true', undefined, undefined], 'the bell stays with its keeper')
    await p.close()
    say(`give: the arms ${Math.max(...apart).toFixed(1)}° beside the keeper's; Back, Keep, a third character, and two refusals`)
  }

  if (does('file')) {
    const out = await build({ entryPoints: ['packages/animation/file.ts'], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error' })
    const { openMotion } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'))
    const save = async (p) => {
      const [d] = await Promise.all([p.waitForEvent('download', { timeout: 40000 }), p.click('[data-ui="clip-motion"] [data-cmd="clip.saveFile"]')])
      const bytes = readFileSync(await d.path())
      return { name: d.suggestedFilename(), bytes, is: openMotion(new Uint8Array(bytes)) }
    }
    const p = await keeper('HBR_H1', 0)
    const hook = await save(p)
    same(hook.name, 'H1 · Bổ sào nặng.vrma')
    const { rights, of, sword } = hook.is.notes
    same([rights, of], [{ scope: 'private', author: '', source: 'Người gác cảng: H1 · Bổ sào nặng', licence: '' }, { clip: 'HBR_H1', sha256: createHash('sha256').update(readFileSync('tests/fixtures/projects/harbour/public/assets/harbour/keeper.glb')).digest('hex') }], 'what it was made from')
    same([sword.hand, sword.drawn], ['right', [[0, 90]]])
    assert.ok(Math.hypot(...sword.at) < 0.3, 'the boathook lies in the hand: ' + sword.at)
    assert.ok(Math.abs(hook.is.recorded.frames.length - 91) <= 1, 'its frames: ' + hook.is.recorded.frames.length)
    await p.close()

    // Somebody says more of it than the file does: the file's own word stands, on a shelf that never saw the keeper.
    const again = await ask('POST', '/motions?' + new URLSearchParams({ name: 'Bổ sào', scope: 'local-test', author: 'Ai đó' }), new Uint8Array(hook.bytes))
    same(again.rights, { scope: 'private', author: 'Ai đó', source: 'Người gác cảng: H1 · Bổ sào nặng', licence: '' })
    const far = await ask('POST', '/motions?' + new URLSearchParams({ name: 'Sang trái' }), new Uint8Array(vrma({ side: 3, ends: true, seconds: 2 })))
    const q = await open()
    await keeps(q, again.id)
    await q.evaluate(() => window.__studio.ui.show('tab:clip'))
    const back = await save(q)
    same([back.name, back.is.notes], ['Bổ sào.vrma', { ...hook.is.notes, rights: again.rights }], 'saved from there it says the same, and what was said since')
    let most = 0
    for (const [i, { turn }] of hook.is.recorded.frames.entries()) for (const [bone, q] of turn) most = Math.max(most, q.angleTo(back.is.recorded.frames[i].turn.get(bone)))
    assert.ok(most < 0.01, `the same turns: ${most} rad`)
    // Hips that go inside the clip: "In place" holds them, and without it the picture goes with them.
    await keeps(q, far.id)
    const places = async (inPlace) => {
      if ((await q.locator('[data-cmd="play.still"]').first().getAttribute('aria-pressed') === 'true') !== inPlace) await run(q, 'play.still')
      const out = []
      for (const t of [0, 1.9]) {
        await q.evaluate((t) => (window.__studio.tl.stop(true), window.__studio.tl.seek(t)), t)
        await frames(q, 4)
        out.push([(await bone(q, 'hips'))[0], await q.evaluate(() => window.__studio.view().at[0])])
      }
      return [out[1][0] - out[0][0], out[1][1] - out[0][1]]
    }
    const [held, free] = [await places(true), await places(false)]
    assert.ok(Math.max(...held.map(Math.abs)) < 0.01 && free[0] > 1 && Math.abs(free[0] - free[1]) < 0.05, `the hips and the picture go, m: ${held} held, ${free} free`)

    // One of the library: its maker, and that anybody may have it.
    await run(q, 'clip.play', 'wave-1')
    await plays(q, 'wave-1')
    const wave = await save(q)
    same([wave.name, wave.is.notes.rights.scope, wave.is.notes.rights.author, wave.is.notes.rights.licence], ['Vẫy tay.vrma', 'redistributable', 'AAA Studio', 'CC0-1.0'])
    const { rights: said } = await ask('POST', '/motions?name=Vẫy', new Uint8Array(wave.bytes))
    same([said.scope, said.author, said.licence], ['private', 'AAA Studio', 'CC0-1.0'], 'nobody said more of it here')
    const mine = q.locator('[data-ui="clip-motion"] [data-cmd="clip.give"]')
    same(await mine.getAttribute('aria-disabled') ?? String(await mine.isDisabled()), 'true', 'everybody has it')
    // Who sits down goes back with the hips and keeps the feet where they are, so "In place" must not hold the hips of its file.
    const inPlace = []
    for (const id of ['sit-down-1', 'start-1', 'walk-1']) {
      await run(q, 'clip.play', id)
      await plays(q, id)
      inPlace.push((await save(q)).is.notes.inPlace ?? null)
    }
    same(inPlace, [false, null, null], 'only the file of who sits down says that "In place" leaves it alone')
    await q.close()
    say(`file: the boathook in the hand, what it was made from, the same turns within ${most.toFixed(4)} rad, the library's own`)
  }

  if (does('open')) {
    const out = await build({ entryPoints: ['packages/animation/gate/given.ts'], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error' })
    const gate = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'))
    const figure = gate.dressed(gate.BODIES.figure())
    const foreign = (id, name, shape) => {
      const { root, clip } = gate.foreign(gate.motionOf(gate.BASE.find((e) => e.id === id).is, figure), figure, shape)
      clip.name = name
      return { root, clip }
    }
    const mixamo = { names: 'mixamo', units: 100, axes: [90, 0, 0] }, wave = (shape) => foreign('wave-1', 'mixamo.com', shape)
    const of = ({ root, clip }, make, o) => make(root, [clip], o)
    // Two clips of one skeleton, and what a shop writes of its maker.
    const pair = wave(mixamo), jump = foreign('jump-1', 'Jump', mixamo)
    pair.clip.name = 'Wave'
    for (const track of jump.clip.tracks) track.name = pair.root.getObjectByName(jump.root.getObjectByProperty('uuid', track.name.split('.')[0]).name).uuid + '.' + track.name.split('.')[1]
    const bent = clipGlb(), apart = JSON.parse(new TextDecoder().decode(of(wave(mixamo), glbOf, { gltf: true })))
    apart.buffers[0].uri = 'wave.bin'
    // The same wave as one of ours: what the others are held against.
    const own = gate.motionOf(gate.BASE.find((e) => e.id === 'wave-1').is, figure)
    const FILES = {
      'Vẫy.vrma': gate.fileOf(gate.recordingOf(own, figure), { rights: { scope: 'redistributable', author: 'AAA Studio', source: 'packages/animation', licence: 'CC0-1.0' } }),
      'Vẫy.fbx': of(wave(mixamo), fbxOf, { late: 1 / 30 }),
      'Vẫy.glb': of(wave({ names: 'blender', back: 2, lies: 'rest', axes: [0, 0, 90] }), glbOf),
      'Vẫy.gltf': of(wave({ names: 'unreal', units: 100, back: 5, axes: [0, 90, 90], arms: 45 }), glbOf, { gltf: true }),
      'Hai.glb': glbOf(pair.root, [pair.clip, jump.clip], { asset: { extras: { author: 'Ai đó', license: 'CC-BY-4.0', source: 'https://example.com/m' } } }),
      'Giơ tay.vrma': vrma(),
      'Hộp.glb': bent,
      'Thiếu.gltf': new TextEncoder().encode(JSON.stringify(apart)),
      'ảnh.fbx': new TextEncoder().encode('not a model'),
    }
    const dir = mkdtempSync(path.join(os.tmpdir(), 'studio-open-')), at = (name) => path.join(dir, name)
    for (const [name, bytes] of Object.entries(FILES)) writeFileSync(at(name), bytes)
    const shelf = () => ask('GET', '/motions'), had = (await shelf()).length
    const p = await open()
    const taken = async (name) => {
      await p.setInputFiles('[data-hook="motion-files"]', at(name))
      await p.waitForFunction((was) => /^new:/.test(window.__studio.tl.clip) && window.__studio.tl.clip !== was && window.__studio.now().name === window.__studio.tl.clip, opened, { timeout: 40000 })
      opened = await p.evaluate(() => window.__studio.tl.clip)
      await shows(p, opened)
      return opened
    }
    const said = (words) => p.locator('[data-ui="toasts"]').getByText(words).waitFor({ timeout: 20000 })
    let opened = null
    /** The hand at moments of the clip. */
    const hand = async () => {
      const out = []
      for (const t of [0.1, 0.7, 1.1]) {
        await p.evaluate((t) => (window.__studio.tl.stop(true), window.__studio.tl.seek(t)), t)
        await frames(p, 4)
        out.push(await bone(p, 'rightHand'))
      }
      return out
    }
    const far = (a, b) => Math.max(...a.map((x, i) => Math.hypot(...x.map((v, c) => v - b[i][c]))))

    await run(p, 'clip.play', 'wave-1')
    await plays(p, 'wave-1')
    const beside = []
    let ours
    // The window has the way to a file, and the browser asks for one.
    await run(p, 'clip.add')
    const [chooser] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-dialog="motions"] [data-cmd="clip.open"]')])
    same(chooser.isMultiple(), true)
    for (const name of ['Vẫy.vrma', 'Vẫy.fbx', 'Vẫy.glb', 'Vẫy.gltf']) {
      const id = await taken(name)
      same([await p.locator('[data-dialog="motions"]').count(), (await p.locator('[data-ui="trying"]').innerText()).split('\n')[0]], [0, 'Đang thử: Vẫy'], name)
      const is = await hand()
      ours ??= is
      assert.ok(far([is[0]], [is[1]]) > 0.2, name + ' waves')
      beside.push(100 * far(is, ours))
      assert.ok(beside.at(-1) < 1, `${name}: the hand ${beside.at(-1).toFixed(2)} cm beside our own file's`)
      await p.click('[data-cmd="clip.back"]')
      await plays(p, 'wave-1')
      await shows(p, null)
      assert.ok(!(await listed(p)).includes(id))
    }
    await p.waitForTimeout(1300)
    same([await kept(p), (await shelf()).length, await unsaved(p)], [{}, had, false], 'nothing is written before Keep')

    // Two clips: a list. What the file says of its maker stands in the window, and Keep makes one file.
    await p.setInputFiles('[data-hook="motion-files"]', at('Hai.glb'))
    const list = p.locator('[data-dialog="motions"]')
    await list.waitFor({ timeout: 40000 })
    assert.match(await list.innerText(), /Động tác trong Hai\.glb[\s\S]*Wave\s*2\.15\s*s\s*Jump\s*1\.85\s*s/)
    await list.locator('[data-motion]', { hasText: 'Jump' }).click()
    await p.waitForFunction(() => /^new:/.test(window.__studio.tl.clip) && window.__studio.now().name === window.__studio.tl.clip, null, { timeout: 40000 })
    await shows(p, await p.evaluate(() => window.__studio.tl.clip))
    await p.click('[data-cmd="clip.tryPrev"]')
    await p.locator('[data-ui="trying"]').getByText('Đang thử: Wave').waitFor()
    const asks = p.locator('[data-dialog="motion-credit"]'), fields = () => asks.locator('[data-credit]').evaluateAll((all) => all.map((x) => [x.value, x.disabled]))
    await p.click('[data-cmd="clip.keep"]')
    await asks.waitFor()
    same(await fields(), [['Ai đó', false], ['https://example.com/m', false], ['CC-BY-4.0', false]])
    await asks.locator('[data-credit="author"]').fill('Người khác')
    await p.keyboard.press('Enter')
    await p.waitForFunction(() => /^m_/.test(window.__studio.tl.clip) && window.__studio.now().name === window.__studio.tl.clip, null, { timeout: 20000 })
    const made = (await shelf()).at(-1)
    same([(await shelf()).length, made.name, made.rights, await files(p)], [had + 1, 'Wave', { scope: 'private', author: 'Người khác', source: 'https://example.com/m', licence: 'CC-BY-4.0' }, [made.id]])
    const file = gate.openMotion(new Uint8Array(await (await fetch(origin + made.url)).arrayBuffer()))
    same(file.notes.of, { clip: 'Wave', sha256: createHash('sha256').update(FILES['Hai.glb']).digest('hex') }, 'the file it came from')
    // The other clip is still there to be tried.
    await run(p, 'clip.add')
    same(await list.locator('[data-motion^="new:"]').allInnerTexts().then((all) => all.map((x) => x.split('\n')[0])), ['Jump'])
    await p.keyboard.press('Escape')

    // A .vrma is kept as it came. Not to know is an answer.
    await taken('Giơ tay.vrma')
    await p.click('[data-cmd="clip.keep"]')
    await asks.locator('[data-hook="credit-keep"]').click()
    await p.waitForFunction((had) => /^m_/.test(window.__studio.tl.clip) && window.__studio.tl.clip !== had, made.id, { timeout: 20000 })
    const plain = (await shelf()).at(-1)
    same([plain.name, plain.rights, plain.sha256], ['Giơ tay', { scope: 'private', author: '', source: '', licence: '' }, createHash('sha256').update(FILES['Giơ tay.vrma']).digest('hex')])

    // Dropped on the picture.
    const cdp = await p.context().newCDPSession(p), [x, y] = await p.evaluate(() => { const r = window.__studio.ui.viewport(); return [r.x + 60, r.y + 90] })
    const drop = async (name) => {
      for (const type of ['dragEnter', 'dragOver', 'drop']) await cdp.send('Input.dispatchDragEvent', { type, x, y, data: { items: [], files: [at(name)], dragOperationsMask: 1 } })
    }
    await drop('Vẫy.fbx')
    await p.locator('[data-ui="trying"]').getByText('Đang thử: Vẫy').waitFor({ timeout: 40000 })
    await p.click('[data-cmd="clip.back"]')
    await shows(p, null)

    // Refused in a sentence, and all is as it was.
    const was = [await p.evaluate(() => window.__studio.tl.clip), await kept(p), (await shelf()).length]
    for (const [name, words] of [['Hộp.glb', 'Không mở được Hộp.glb: khung xương không phải của người'], ['Thiếu.gltf', 'Không mở được Thiếu.gltf: một phần của nó nằm ở tệp khác bên cạnh'], ['ảnh.fbx', 'Không mở được ảnh.fbx: không phải tệp .vrma, .fbx, .glb hay .gltf']]) {
      await p.setInputFiles('[data-hook="motion-files"]', at(name))
      await said(words)
      await shows(p, null)
    }
    same([await p.evaluate(() => window.__studio.tl.clip), await kept(p), (await shelf()).length], was)
    await p.evaluate(() => window.__studio.choose('keeper'))
    await p.waitForFunction(() => window.__studio.state().item === 'keeper')
    await drop('Vẫy.fbx')
    await said('Không mở được Vẫy.fbx: chỉ dùng cho nhân vật của Xưởng nhân vật')
    same(await p.evaluate(() => window.__studio.state().item), 'keeper')
    await p.close()
    rmSync(dir, { recursive: true, force: true })
    say(`open: the hand at most ${Math.max(...beside).toFixed(2)} cm beside our own file's in .fbx, .glb and .gltf; a list, who made it, a .vrma as it came, a drop, and four refusals`)
  }
  if (does('text')) {
    const { stand } = JSON.parse(readFileSync('apps/api/motion-library.json', 'utf8')), ID = 'own-0a1b2c3d', ODD = 'own-0dd0dd00', SUNK = 'own-50000000', NOW = 'own-11111111'
    const seen = 'f'.repeat(64), from = { author: 'Claude Code', source: '', licence: '', seen }
    const raises = (high) => {
      const up = (at) => ({ ...stand, R: { from: 'shoulder', at, elbow: [-0.8, -0.7, 0], fingers: [0.03, 1, 0.05], palm: [0.05, 0, 1], curl: 0.1 } })
      return { keys: [{ t: 0, pose: stand }, { t: 1, pose: up([-0.36, high, 0.32]) }, { t: 2, pose: up([-0.36, high, 0.32]) }, { t: 3, pose: stand }] }
    }
    const HIGH = raises(0.6), LOW = raises(-0.2)
    /** Another program writes rows of the document. */
    const write = async (rows) => {
      const { state, revision } = await localEditor(), was = JSON.parse(state.extensions['motion.given']?.data || '{}')
      await localEditor({ action: 'save', base: revision, state: { ...state, extensions: { ...state.extensions, 'motion.given': { version: 1, data: JSON.stringify({ ...was, ...rows }) } } } })
    }
    const row = (item, id, text, name = 'Chào cao', order = 1000) => ({ [`${item} ${id}`]: { item, text, name, from, order } })
    const second = await upload('second.vrm', sampleVRM({ name: 'Second' }))
    await write(row('figure', ID, HIGH))
    // A link to it, in a browser that never had the project open.
    const fresh = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    fresh.on('pageerror', (e) => errors.push(e.message))
    await fresh.goto(demoURL(base + `?ws=animation&item=figure&clip=${ID}&t=1.5`))
    await ready(fresh)
    await plays(fresh, ID)
    same(await fresh.evaluate(() => Math.round(window.__studio.now().t * 60)), 90, 'the link opens it at its frame')
    await fresh.close()
    const p = await open()
    await p.click('[data-cmd="clip.add"]')
    const box = p.locator('[data-dialog="motions"]'), its = box.locator(`[data-motion="${ID}"]`)
    await its.waitFor()
    same([await its.count(), (await its.innerText()).split('\n').filter(Boolean)], [1, ['Chào cao', 'Viết cho dự án này']])
    await its.click()
    await plays(p, ID)
    await shows(p, ID)
    // Its hand over the shoulder at a frame, and which frame that is.
    const hand = async () => {
      await frames(p)
      return [((await bone(p, 'rightHand'))[1] - (await bone(p, 'rightUpperArm'))[1]) > 0 ? 'high' : 'low', await p.evaluate(() => [window.__studio.tl.clip, Math.round(window.__studio.now().t * 60)])]
    }
    await p.evaluate(() => (window.__studio.tl.stop(true), window.__studio.tl.seek(1.5)))
    same([await hand(), await kept(p)], [['high', [ID, 90]], { [ID]: { item: 'figure', text: HIGH, name: 'Chào cao', from, order: 1000 } }], 'tried from the grey figure\'s row, and nothing is written')
    // While it is tried it is written anew on the figure.
    const turnsTo = (want) => p.waitForFunction((want) => {
      const S = window.__studio, { vrm } = S.characters.saved.stand(S.state().item), at = (b) => vrm.humanoid.getRawBoneNode(b).getWorldPosition(vrm.scene.position.clone()).y
      return at('rightHand') > at('rightUpperArm') === (want === 'high')
    }, want, { timeout: 30000 })
    await write(row('figure', ID, LOW))
    await turnsTo('low')
    same(await hand(), ['low', [ID, 90]], 'the one that is tried goes on from its frame')
    await p.click('[data-cmd="clip.keep"]')
    await p.waitForFunction((id) => window.__studio.tl.list().some((c) => c.name === id), ID)
    same((await p.evaluate(() => Object.values(localStorage).flatMap((v) => { try { return Object.entries(JSON.parse(v)) } catch { return [] } }).filter(([k]) => k.startsWith('model:') && / own-/.test(k)).map(([, v]) => v))), [{ item: BODY, text: LOW, name: 'Chào cao', from, order: 1000 }], 'kept as it is written now')
    await plays(p, ID)

    const link = await p.evaluate(() => (window.__studio.tl.stop(true), window.__studio.tl.seek(1.5), new Promise(requestAnimationFrame).then(() => window.__studio.link())))
    await p.goto(link)
    await ready(p)
    await plays(p, ID)
    same([await hand(), await files(p), await label(p, ID)], [['low', [ID, 90]], [ID], 'Chào cao'], 'after a reload')
    await save(p)
    // On the character itself: written anew, and put back.
    await write(row(BODY, ID, HIGH))
    await turnsTo('high')
    same([await hand(), await files(p), await bar(p)], [['high', [ID, 90]], [ID], null], 'written anew')
    await write(row(BODY, ID, LOW))
    await turnsTo('low')
    same(await hand(), ['low', [ID, 90]], 'put back')
    // Another name is no other motion.
    await write(row(BODY, ID, LOW, 'Chào thấp'))
    await p.waitForFunction((id) => window.__studio.tl.list().find((c) => c.name === id)?.label === 'Chào thấp', ID, { timeout: 30000 })
    same(await hand(), ['low', [ID, 90]])

    const [d] = await Promise.all([p.waitForEvent('download', { timeout: 40000 }), p.click('[data-ui="clip-motion"] [data-cmd="clip.saveFile"]')])
    const file = readFileSync(await d.path()), { extras } = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString())
    same([d.suggestedFilename(), extras.motion.rights], ['Chào thấp.vrma', { scope: 'private', author: 'Claude Code', source: '', licence: '' }], 'a file of it is only for here')

    // One that says nothing of itself, two that never end, and one no body can do; the others play.
    const MARKUP = '<img src="x" onerror="odd = 1">', Foot = { pose: { ...stand, l: { ankle: [0.1, 0.05, 0.05], yaw: 13 } } }, never = { keys: [{ t: 0, pose: stand }, { t: 1e9, pose: stand }, { t: 1, pose: stand }] }
    const ROUND = 'own-77777777', round = { stand: { pose: stand }, turn: 1e9 }, HILT = 'own-88888888'
    await write({ ...row(BODY, ROUND, round, 'Xoay mãi', 1000), ...row(BODY, HILT, { pose: stand, sword: 'both\nitem: keeper' }, 'Hai kiếm', 1500), [`${BODY} own-99999999`]: { item: BODY, set: 'one-handed-sword-1', text: LOW, name: 'Cả hai', order: 1 }, ...row(BODY, ODD, { keys: [] }, 'Hỏng', 2000), ...row(BODY, NOW, never, 'Không dứt', 3000), ...row(BODY, SUNK, Foot, 'Lún sàn', 4000), ...row(BODY, 'own-22222222', { pose: { L: {}, R: {}, l: {}, r: {} } }, 'Thiếu', 5000), ...row(BODY, 'own-44444444\nitem: model:boss', LOW, 'Lạ', 7000), ...row(BODY, 'own-66666666', LOW, MARKUP, 8000) })
    await p.waitForFunction(() => window.__studio.tl.list().some((c) => c.name === 'own-22222222'), null, { timeout: 30000 })
    // What stands under an id that no server gives is no motion, and a name is only words.
    same(await p.evaluate(() => [window.__studio.tl.list().flatMap((c) => (/^own-[469]/.test(c.name) ? [[c.name, c.label]] : [])), document.querySelectorAll('#studio [src="x"]').length, window.odd]), [[['own-66666666', MARKUP]], 0, undefined], 'an id with a line of its own, or a name that is markup')
    for (const id of [ODD, NOW, ROUND, HILT]) {
      const its = p.locator(`[data-clip="${id}"]`)
      assert.match(await its.innerText(), /(Hỏng|Không dứt|Xoay mãi|Hai kiếm)\s+Không đọc được động tác này\./)
      same(await its.isDisabled(), true)
    }
    // No body can do it, which shows when somebody wants to see it.
    await run(p, 'clip.play', 'own-22222222')
    await p.waitForFunction(() => /Không hợp cơ thể này: không tính được trên bộ xương này/.test(document.querySelector('[data-clip="own-22222222"]').innerText))
    await plays(p, ID)
    await run(p, 'clip.play', SUNK)
    await plays(p, SUNK)
    const judged = (id) => p.evaluate(([item, id]) => window.__studio.characters.saved.stand(item).judged(id), [BODY, id])
    const sunk = await judged(SUNK), first = sunk.find((x) => x.rule === 'floor')
    assert.ok(first && first.side === 'left' && first.much > first.limit && first.unit === 'mm' && first.frame >= 0 && first.frame <= 288 && /foot is in the floor/.test(first.says), 'the foot in the floor: ' + JSON.stringify(sunk))
    const clean = await judged(STAND), nobody = await judged(ODD)
    same([clean.filter((x) => !x.unread), nobody.map((x) => [x.rule, x.says, x.much, x.unread])], [[], [['all', 'its text cannot be solved: a motion by keys has two of them at least', null, true]]], 'nothing of the way to stand, and why nobody can look at the broken one')
    await p.waitForFunction((id) => /chân trái lún/.test(document.querySelector(`[data-clip="${id}"]`).innerText), SUNK)

    // The grey figure has another version by now; who takes it takes the one it saw.
    const EARLY = 'own-33333333'
    await write({ ...row('figure', ID, HIGH), ...row(BODY, EARLY, { keys: HIGH.keys.map((k, i) => (i ? k : { ...k, t: 0.004 })) }, 'Sớm', 6000) })
    await p.waitForFunction((id) => window.__studio.tl.list().some((c) => c.name === id), EARLY, { timeout: 30000 })
    await run(p, 'clip.play', EARLY)
    await plays(p, EARLY)
    await run(p, 'clip.play', ID)
    await plays(p, ID)
    await run(p, 'clip.give', { to: second })
    await p.waitForFunction((i) => window.__studio.state().item === i, second, { timeout: 40000 })
    await plays(p, ID)
    await shows(p, ID)
    await p.evaluate(() => (window.__studio.tl.stop(true), window.__studio.tl.seek(1.5)))
    same(await hand(), ['low', [ID, 90]], 'as who gave it has it')
    await p.click('[data-cmd="clip.keep"]')
    await shows(p, null)
    same(await p.evaluate(([item, id]) => Object.values(localStorage).flatMap((v) => { try { return JSON.parse(v)[`${item} ${id}`]?.text ?? [] } catch { return [] } }), [second, ID]), [LOW], 'and that one is kept')
    await p.close()
    await back()
    say(`text: tried, kept, written anew and put back at the same frame; four that nobody can read; a foot ${first.much} mm in the floor`)
  }

  same(errors, [])
} finally {
  await browser.close()
  await server.close()
}
say('ok')
process.exit(0)
