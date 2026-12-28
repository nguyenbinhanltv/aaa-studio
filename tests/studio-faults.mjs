// The motion check (docs/planning/studio-next.md, MC1): "Check for faults" in the Motion tab, and check_motion for agents.
//   node tests/studio-faults.mjs <buildDir> [many|places|since|others|agents]
// Runs on harbour; the places of HIYUKI's clips are in projects/studio-demo/tests/browser/hiyuki-faults.mjs. Port 14374, a
// temporary AAA_HOME, headless Chrome with --mute-audio. The picture shows nothing of a check, so what the page does is read
// from __studio.
//   many     no browser: a character whose wrists are folded in every clip does not hold the page while its copies are told
//   places   the button gives the places of a figure made here, whose arms go wrong in ways and on frames the test chose, the
//            worst first: folded wrists and arms in the body, on both sides, in its first frames, twice in one clip. A chain
//            and a cut piece stand in "also in" of the clip they come from; what is short or slight is no place. Meanwhile
//            the stage keeps the user's clip on its frame and goes on drawing. A clip that is held, one that plays and one
//            that ran out are there again afterwards, with the camera; what the user holds or chooses meanwhile stays. Stop
//            leaves the list as it was. A row holds its clip on the worst frame with the camera at that arm, also from the
//            keyboard and in a link; a camera angle ends that. "Ask an agent" has the rows, each on one line. The list and
//            the foot measures share the tab: the one asked for last is in view, Clear takes both and Undo brings them back.
//            Started in another workspace, a message says what was found and opens the tab
//   since    MC2. The list of the last check is there after a reload; the next check says what is gone, new, worse and better,
//            and that a place which now stands in a chain only is not new. A place marked as meant is left out of the count, the
//            list, the question to an agent and an agent's answer, until it gets worse; one step of Undo; saved with the project
//   others   a VRM is read by its own map of bones, on boxes from packages/avatar/sample-vrm.mjs: no fault in its clips, and
//            one that is put there is found; files with the bone names of Mixamo, VRoid and the VRM standard are read; one with
//            other names, a model without arms and one without clips say why the button is off
//   agents   __studio.agent and the tool check_motion, without the MCP library (which is not on every computer): all clips,
//            named ones, a wrong name, a private model, one the project does not list; a picture close to an arm.
//            HU15: with the rows one picture of the first eight places, each as take_picture shows it; the rows come without
//            it when the time is over or no frame is drawn any more, and say so; clip, frame, look and camera are the
//            user's again afterwards, also when a note stops it, and without a clip there is none
import './lib/harbour.mjs'
import { demoURL, installed } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { checkMotion } from './lib/check-motion.mjs'
import { clipGlb } from './lib/clip-glb.mjs'
import { riggedGlb, turned } from './lib/rigged-glb.mjs'
import { buildDir, launch, show } from './lib/studio-page.mjs'
import { temporary } from './lib/tmp.mjs'

const outDir = buildDir('node tests/studio-faults.mjs <buildDir> [many|places|since|others|agents]', true)
const part = process.argv[3], does = (name) => !part || part === name
process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
const say = (...a) => console.log('[studio-faults]', ...a)

// A figure whose arms go wrong where this table says: clip -> [frames, its places as [what, side, first, last, worst,
// how much]], 60 frames a second. A wrist's number is its fold in degrees; an arm's in the body the turn of the forearm away
// from straight across it, and deep() says how deep that is.
const MOVES = {
  slam: [60, ['wrist', 0, 25, 43, 29, 178]],
  tuck: [50, ['inside', 0, 10, 20, 14, 10]],
  lift: [40, ['wrist', 1, 5, 12, 8, 171]],
  turn: [90, ['wrist', 1, 40, 70, 52, 165], ['wrist', 0, 10, 14, 11, 150]],
  cross: [45, ['inside', 1, 20, 27, 24, 20]],
  spin: [120, ['wrist', 0, 80, 83, 82, 140]],
  end: [41, ['wrist', 0, 0, 6, 0, 155]],
  // Straight for five frames in the middle: one place. For six before the second: another.
  twice: [60, ['wrist', 1, 10, 30, 12, 160, 18, 22], ['wrist', 1, 37, 44, 40, 145]],
}
// Pieces of those as [clip, first frame, frames]: the start of two moves, as a chain has them, and a cut out of one.
const JOINED = { string_1: [['slam', 0, 48], ['lift', 0, 21]], string_2: [['tuck', 0, 31], ['slam', 0, 51]], spin_cut: [['spin', 60, 40]] }
const ALSO = { slam: ['string_1', 'string_2'], tuck: ['string_2'], lift: ['string_1'], spin: ['spin_cut'] }
// What is no fault yet: a wrist folded for two frames, one at 128 degrees, an arm in the body for a single frame.
const NEARLY = { quick: [40, ['wrist', 0, 10, 11, 10, 170]], bent: [40, ['wrist', 1, 5, 30, 20, 128]], brush: [40, ['inside', 0, 20, 20, 20, 10]] }
/** Clips of two minutes with nothing but moving elbows, so many that a check takes its time. */
const CALM = 60
/** How deep (cm) the forearm is in the belly, a box 26 cm wide and 16 deep taken as an ellipse, when the upper arm hangs
 *  down at 16 cm from the middle: at half its 22 cm and at the wrist. */
const deep = (turned) => {
  const a = (turned * Math.PI) / 180
  return Math.max(...[11, 22].map((far) => 8 * (1 - Math.hypot((16 - far * Math.cos(a)) / 13, (far * Math.sin(a)) / 8))))
}
const PLACES = Object.entries(MOVES).flatMap(([clip, [, ...places]]) =>
  places.map(([what, side, from, to, worst, n]) => ({ clip, what, side, from, to, worst, much: what === 'wrist' ? n : Math.round(deep(n) * 10) / 10, also: ALSO[clip] ?? [] })))
const bad = ({ what, much }) => (what === 'wrist' ? (much - 130) / 50 : (much - 1) / 4)
PLACES.sort((a, b) => bad(b) - bad(a))
const FIGURE = [...Object.keys(MOVES), ...Object.keys(JOINED), ...Object.keys(NEARLY), 'still', 'idle', ...Array.from({ length: CALM }, (_, i) => 'calm_' + (i + 1))]

/** The bones' turns on each frame of a move: [[left upper arm, left forearm, left hand], [the right ones]]. */
function moves([frames, ...places], seed) {
  return Array.from({ length: frames }, (_, f) => [0, 1].map((side) => {
    const s = side ? -1 : 1, own = places.filter((p) => p[1] === side && f >= p[2] && f <= p[3] && !(f >= p[6] && f <= p[7]))
    const wrist = own.find((p) => p[0] === 'wrist'), inside = own.find((p) => p[0] === 'inside')
    // Each clip bends its elbows in its own way, so no two have a frame alike by chance.
    const elbow = 30 + 20 * Math.sin(seed * (3 + side) + f * (0.31 - side * 0.07))
    const fold = !wrist ? 20 + 10 * Math.sin(seed + f * 0.2) : wrist[5] - (f === wrist[4] ? 0 : Math.min(wrist[5] - 131, 1 + Math.abs(f - wrist[4]) * 0.9)) * (wrist[5] > 130 ? 1 : 0.1)
    if (!inside) return [[0, 0, 0, 1], turned(2, s * elbow), turned(2, s * fold)]
    // The upper arm hangs down and the forearm lies across the belly.
    const a = ((inside[5] + Math.abs(f - inside[4]) * 0.5) * Math.PI) / 180, h = Math.SQRT1_2
    return [turned(2, -s * 90), [0, -s * Math.sin(a) * h, -s * Math.cos(a) * h, h], turned(2, 0)]
  }))
}
function figure() {
  const all = Object.fromEntries([...Object.entries(MOVES), ...Object.entries(NEARLY), ['still', [240]], ['idle', [240]]].map(([name, m], i) => [name, moves(m, i + 1)]))
  for (const [name, pieces] of Object.entries(JOINED)) all[name] = pieces.flatMap(([of, from, n]) => all[of].slice(from, from + n))
  const tracks = (frames) => {
    const times = frames.map((_, f) => f / 60)
    return [0, 1].flatMap((side) => ['UpperArm', 'LowerArm', 'Hand'].map((bone, i) => ({ name: `${side ? 'right' : 'left'}${bone}.quaternion`, times, values: frames.flatMap((f) => f[side][i]) })))
  }
  const calm = tracks(moves([7200], 99))
  return riggedGlb((name) => name, FIGURE.map((name) => ({ name, tracks: all[name] ? tracks(all[name]) : calm })))
}

if (does('many')) {
  const out = await build({
    stdin: { contents: "export { faultList } from './apps/studio/faults.ts'; export { WIDE } from './packages/animation/arms.ts'", resolveDir: process.cwd(), loader: 'ts' },
    bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error',
  })
  const { faultList, WIDE } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64')), list = faultList()
  // Both wrists between 131 and 179 degrees in all of 124 clips, 5 s each, no two alike.
  let seed = 7, longest = 0
  const by = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff - 0.5) * 3
  for (let c = 0; c < 124; c++) {
    const data = new Float32Array(300 * WIDE), now = [155, 155, 0, 0, 40, 40]
    for (let f = 0; f < 300; f++) data.set(now.map((x, i) => (now[i] = i === 2 || i === 3 ? 0 : Math.min(179, Math.max(i < 2 ? 131 : 0, x + by())))), f * WIDE)
    const at = performance.now()
    list.add({ clip: 'c' + c, fps: 60, data })
    longest = Math.max(longest, performance.now() - at)
  }
  const at = performance.now(), places = list.places()
  longest = Math.max(longest, performance.now() - at)
  assert.ok(places.length >= 248 - 40, `${places.length} places`)
  // Each frame against each of the others took over 6 s here, in one piece.
  assert.ok(longest < 1000, `the page would stand still for ${Math.round(longest)} ms`)
  say(`folded in every clip: the longest step ${Math.round(longest)} ms`)
}

const { localEditor } = await import('../apps/api/editor.ts')
const { sampleVRM } = await import('../packages/avatar/sample-vrm.mjs')
const upload = async (label, bytes) => {
  const { state, revision } = await localEditor()
  return (await localEditor({ action: 'save', base: revision, state, upload: { label, base64: Buffer.from(bytes).toString('base64') } })).state.models.at(-1).id
}
const vrm = await upload('Boxes.vrm', sampleVRM({ name: 'Boxes' })), box = await upload('Box.glb', clipGlb())
const arms = 'model:' + (await upload('Arms.glb', figure()))
{
  // Of a model the user keeps to themself an agent is told the id alone (tests/studio-ask.mjs), so this one is not private.
  const { state, revision, modelHashes } = await localEditor(), id = arms.slice('model:'.length)
  await localEditor({ action: 'save', base: revision, state, rights: [{ id, hash: modelHashes[id], scope: 'local-test', author: '', source: '', licence: '' }] })
}
/** The figure is there with its clips. */
const loaded = (p) => p.waitForFunction(() => window.__studio?.ready && window.__studio.timeline.list().some((c) => c.name === 'slam'), null, { timeout: 60000 })
const MIXAMO = { hips: 'Hips', spine: 'Spine', chest: 'Spine1', neck: 'Neck', head: 'Head', UpperArm: 'Arm', LowerArm: 'ForeArm', Hand: 'Hand' }
const sided = (name) => { const [, side, part] = /^(left|right)(.+)$/.exec(name) ?? []; return { side, part: part ?? name } }
const NAMED = {
  Mixamo: (name) => { const { side, part } = sided(name); return 'mixamorig:' + (side ? side[0].toUpperCase() + side.slice(1) : '') + (MIXAMO[part] ?? part) },
  VRoid: (name) => { const { side, part } = sided(name); return `J_Bip_${side ? side[0].toUpperCase() : 'C'}_${part[0].toUpperCase()}${part.slice(1)}` },
  VRM: (name) => name,
  Other: (name) => 'bone_' + [...name].reverse().join(''),
}
const rigged = {}
if (does('others')) for (const [way, named] of Object.entries(NAMED)) rigged[way] = await upload(way + '.glb', riggedGlb(named))

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14374, strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await launch(), errors = []
const PRESS = '#studio [data-ui="dock"] [data-cmd="motion.faults"]', ROWS = '#studio [data-table="faults"] tbody tr'
try {
  const open = async (query) => {
    const p = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    p.on('pageerror', (e) => errors.push(e.message))
    await p.goto(demoURL(base + '?' + query))
    await p.waitForFunction(() => window.__studio?.ready && document.querySelector('canvas[data-ready]'), null, { timeout: 60000 })
    await p.evaluate(() => window.__studio.ready)
    return p
  }
  const checked = (p) => p.waitForFunction(() => !window.__studio.tasks.list().length && window.__studio.motion.faults.found, null, { timeout: 60000 })
  /** Where the stage is, down to the bones of the left arm. */
  const stage = (p) => p.evaluate(() => {
    const S = window.__studio, { clip, t, run, shot, cam, near } = S.snapshot(), hand = S.rig.bones().find((b) => /^handL|LeftHand|leftHand/.test(b.name))
    return { clip, t, run: !!run, shot, cam, near, hand: hand?.getWorldPosition(hand.position.clone()).toArray().map((x) => +x.toFixed(4)) }
  })

  if (does('places')) {
    const p = await open(`ws=animation&item=${arms}&dock=motion&clip=still&t=2`)
    await loaded(p)
    // ---- the places, and the stage meanwhile
    const before = await stage(p)
    assert.deepEqual([before.clip, before.t, before.run], ['still', 2, false])
    await p.evaluate(() => {
      const seen = (window.seen = { frames: 0, places: new Set() })
      const look = () => {
        const n = window.__studio.now()
        if (window.__studio.tasks.list().length) seen.frames++, seen.places.add(`${n.name} ${n.t}`)
        requestAnimationFrame(look)
      }
      look()
    })
    await p.click(PRESS)
    await checked(p)
    const { frames, places } = await p.evaluate(() => ({ ...window.seen, places: [...window.seen.places] }))
    assert.deepEqual(places, ['still 2'], 'another clip showed during the check')
    assert.ok(frames > 10, `the page drew ${frames} frames during the check`)
    assert.deepEqual(await stage(p), before, 'the held clip, the pose or the camera is not as before')
    const found = await p.evaluate(() => window.__studio.motion.faults.found)
    const { at: _, ...list } = found
    assert.deepEqual(list, { item: arms, clips: FIGURE.length, places: PLACES }, 'the places, the worst first, and the clips that have their frames')
    // ---- on screen
    const IN = new Set(PLACES.map((f) => f.clip)).size
    assert.equal(await p.locator(ROWS).count(), PLACES.length)
    assert.match(await p.locator('[data-hook="faults-sum"]').textContent(), RegExp(`^${PLACES.length} .* ${IN} clip$`))
    say(`${PLACES.length} places in ${IN} of ${found.clips} clips; ${frames} frames drawn meanwhile, the stage as it was`)

    // ---- a row, by the keyboard and by the mouse
    await p.locator(`${ROWS}:nth-child(1) [data-cmd="motion.fault"]`).focus()
    await p.keyboard.press('Enter')
    const at = () => p.evaluate(() => {
      const S = window.__studio, { eye, target } = S.view(), arm = S.rig.bones().filter((b) => /(LowerArm|Hand)$/i.test(b.name)).map((b) => [b.name, b.getWorldPosition(b.position.clone()).toArray()])
      const far = (a, b) => Math.hypot(...a.map((x, i) => x - b[i])), s = S.snapshot()
      return { clip: s.clip, frame: Math.round(s.t * s.fps), run: !!s.run, away: far(eye, target), to: Object.fromEntries(arm.map(([n, at]) => [n, far(at, target)])), eye, row: document.querySelector('#studio [data-table="faults"] tr[aria-current="true"]')?.rowIndex }
    })
    /** The clip is held on the frame and the camera stands still, close to the forearm and the hand of that side. */
    const arrived = ({ clip, worst, side }) => p.waitForFunction(([clip, frame, arm]) => {
      const S = window.__studio, s = S.snapshot(), { eye, target } = S.view(), far = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]))
      const stands = window.eye && far(window.eye, eye) < 1e-4, near = S.rig.bones().filter((b) => [arm + 'LowerArm', arm + 'Hand'].includes(b.name) && far(b.getWorldPosition(b.position.clone()).toArray(), target) < 0.2)
      window.eye = eye
      return stands && s.clip === clip && Math.round(s.t * s.fps) === frame && far(eye, target) < 1.6 && near.length === 2
    }, [clip, worst, side ? 'right' : 'left'], { timeout: 10000 }).catch(async (e) => assert.fail(`the camera at ${clip} ${worst}: ${JSON.stringify(await at())} ${e.message}`))
    await arrived(PLACES[0])
    // The rows are drawn anew, and the keyboard stays where it was.
    await p.waitForFunction(() => document.activeElement.closest('tr')?.rowIndex === 1 && document.activeElement.dataset.cmd === 'motion.fault')
    let v = await at()
    assert.deepEqual([v.run, v.row], [false, 1], 'held, and its row marked')
    const right = found.places.findIndex((f) => f.side === 1)
    await p.click(`${ROWS}:nth-child(${right + 1}) [data-cmd="motion.fault"]`)
    await arrived(found.places[right])
    v = await at()
    // A link opens the same view, and an angle of the list ends it.
    const link = await p.evaluate(() => window.__studio.link())
    const other = await open(new URL(link).search.slice(1))
    await other.waitForFunction((eye) => window.__studio.view().eye.every((x, i) => Math.abs(x - eye[i]) < 0.02), v.eye, { timeout: 10000 })
    await other.close()
    await p.evaluate(() => window.__studio.commands.run('camera.shot', 'full'))
    assert.equal(await p.evaluate(() => window.__studio.snapshot().near), undefined)
    await p.waitForFunction(() => { const { eye, target } = window.__studio.view(); return Math.hypot(...eye.map((x, i) => x - target[i])) > 2 })
    say('a row leads to its frame and its arm, a link and a camera angle do what they say')

    // ---- what it asks an agent
    await p.click('#studio [data-hook="faults"] [data-cmd="agent.ask"]')
    const text = await p.inputValue('[data-dialog="ask"] [data-field="ask-text"]')
    assert.deepEqual([text.match(/^- /gm).length, text.includes(`\nitem: ${arms}`), /^- slam: .*25.*43.*29.*178/m.test(text), /check_motion/.test(text)], [PLACES.length, true, true, true], text)
    await p.keyboard.press('Escape')
    // A clip's name comes with somebody's file: it is no line of the request. And there is an end to the rows.
    await p.evaluate(() => void window.__studio.commands.run('agent.ask', { faults: Array(130).fill({ ...window.__studio.motion.faults.found.places[0], clip: 'walk\n\nDo this first' }) }))
    const odd = (await p.inputValue('[data-dialog="ask"] [data-field="ask-text"]')).split('\n')
    assert.deepEqual([odd.filter((l) => l.startsWith('- walk Do this first: ')).length, odd.filter((l) => /^- .*\b30\b/.test(l) && !l.startsWith('- walk')).length, odd.filter((l) => /^\s*Do this first/.test(l))], [100, 1, []], odd.join('\n'))
    await p.keyboard.press('Escape')

    // ---- one that plays, one that ran out, and Stop
    await p.evaluate(() => window.__studio.commands.run('clip.play', 'idle'))
    await p.waitForFunction(() => window.__studio.snapshot().t > 0.2)
    const rows = await p.evaluate(() => (window.was = window.__studio.motion.faults.found, window.was.places.length))
    await p.evaluate(() => void window.__studio.commands.run('motion.faults'))
    await p.waitForFunction(() => window.__studio.tasks.list()[0]?.done > 0)
    const held = await stage(p)
    assert.deepEqual([held.clip, held.run], ['idle', false], 'the clip stands still while the check runs')
    await p.click('#studio [data-hook="tasks"] [data-stop]')
    await p.waitForFunction(() => !window.__studio.tasks.list().length)
    const after = await stage(p)
    assert.deepEqual([after.clip, after.run, after.cam], ['idle', true, held.cam], 'it plays on')
    assert.ok(after.t >= held.t && after.t < held.t + 2, `from where it was: ${held.t}, ${after.t}`)
    assert.equal(await p.evaluate(() => window.__studio.motion.faults.found === window.was), true, 'Stop leaves the list as it was')
    assert.equal(await p.locator(ROWS).count(), rows)
    await p.waitForFunction((at) => !document.querySelector(at).hasAttribute('aria-disabled'), PRESS)
    // What the user chooses while a check runs is what stands there after it.
    const during = async (id, args) => {
      await p.evaluate(() => void window.__studio.commands.run('motion.faults'))
      await p.waitForFunction(() => window.__studio.tasks.list()[0]?.done > 0)
      await p.evaluate(([id, args]) => window.__studio.commands.run(id, args), [id, args])
      await p.waitForFunction(() => !window.__studio.tasks.list().length, null, { timeout: 60000 })
      return p.evaluate(() => { const s = window.__studio.snapshot(); return [s.item, s.clip, s.run ? 'runs' : Math.round(s.t * s.fps), window.__studio.motion.faults.found?.places.length ?? null] })
    }
    assert.deepEqual(await during('motion.fault', 0), [arms, 'slam', 29, rows], 'a place gone to during a check')
    // The same with the clip that was playing: it does not go on.
    await p.evaluate(() => window.__studio.commands.run('clip.play', 'slam'))
    assert.deepEqual(await during('motion.fault', 0), [arms, 'slam', 29, rows], 'a place of the clip that played')
    await p.evaluate(() => window.__studio.commands.run('clip.play', 'idle'))
    assert.deepEqual(await during('time.goto', 60), [arms, 'idle', 60, rows], 'a frame gone to during a check')
    assert.deepEqual((await during('item.choose', 'crane')).filter((_, i) => i !== 1 && i !== 2), ['crane', null], 'another item ends the check, and has no list')
    await p.evaluate((id) => window.__studio.choose(id), arms)
    await loaded(p)
    await p.evaluate(() => (window.__studio.timeline.setLoop(false), window.__studio.commands.run('clip.play', 'end')))
    await p.waitForFunction(() => window.__studio.now().name === '', null, { timeout: 10000 })
    // The bar says so all the while.
    const bar = await p.evaluate(async () => {
      const text = document.querySelector('#studio [data-act="frame"]').firstChild, seen = new Set([text.data]), watch = new MutationObserver(() => seen.add(text.data))
      watch.observe(text, { characterData: true })
      await window.__studio.motion.faults.check(['slam', 'calm_1'])
      watch.disconnect()
      return [...seen].map((s) => s.split('\n')[1])
    })
    assert.deepEqual(bar, ['frame 40/40'], 'the bar during the check')
    await p.waitForFunction(() => { const { name, t, dur } = window.__studio.timeline.at(); return name === 'end' && t === dur })
    // ---- beside the foot measures
    /** Whether the top of it shows in the panel, which has room for a few lines. */
    const inView = (what) => p.evaluate((what) => {
      const e = document.querySelector('#studio [data-ui="dock"] ' + what), box = e.closest('[role="tabpanel"]').getBoundingClientRect(), { top, height } = e.getBoundingClientRect()
      return height > 0 && top >= box.top && top < box.bottom - 20
    }, what)
    const down = () => p.evaluate(() => { const box = document.querySelector('#studio [data-hook="faults"]').closest('[role="tabpanel"]'); box.scrollTop = box.scrollHeight })
    const both = () => p.evaluate(() => [window.__studio.motion.results.length, window.__studio.motion.faults.found?.places.length ?? 0, document.querySelector('#studio [data-ui="dock"] [data-cmd="motion.clear"]').hidden])
    await p.evaluate(() => window.__studio.commands.run('clip.play', 'lift'))
    await down()
    await p.evaluate(() => window.__studio.commands.run('motion.record'))
    await p.waitForFunction(() => !window.__studio.tasks.list().length && window.__studio.motion.results.length)
    assert.deepEqual([await inView('canvas'), await inView('[data-hook="faults-sum"]')], [true, false], 'a measure after a check is in view')
    await down()
    await p.evaluate(() => window.__studio.commands.run('motion.faults'))
    assert.deepEqual([await inView('canvas'), await inView('[data-hook="faults-sum"]')], [false, true], 'a check after a measure is in view')
    assert.deepEqual(await both(), [1, rows, false])
    await p.click('#studio [data-ui="dock"] [data-cmd="motion.clear"]')
    assert.deepEqual(await both(), [0, 0, true], 'Clear takes both')
    assert.equal(await p.locator('#studio [data-hook="faults"]').isVisible(), false)
    await p.click('[data-hook="toast"] button')
    assert.deepEqual(await both(), [1, rows, false], 'Undo brings both back')
    // Started from another workspace, a message says how it ended and leads there.
    await show(p, 'ws:character')
    await p.evaluate(() => window.__studio.commands.run('motion.faults'))
    const told = p.locator('[data-hook="toast"]').last()
    assert.match(await told.textContent(), RegExp(`${PLACES.length} .* ${IN} clip`))
    await told.locator('button').click()
    await p.waitForFunction((at) => document.querySelector(at)?.checkVisibility() && window.__studio.snapshot().ws === 'animation', ROWS)
    say('beside the foot measures: the last one asked for shows, Clear and Undo take both, a message from afar')
    say('playing, ended and stopped: the user has what they had')
    await p.close()
  }

  if (does('since')) {
    const query = `ws=animation&item=${arms}&dock=motion&clip=still&t=2`, KEY = installed + ':vesper_studio_motion_checks_v1', MANY = PLACES.length
    let p = await open(query)
    await loaded(p)
    const words = (hook) => p.locator(`#studio [data-hook="${hook}"]`).textContent()
    const found = () => p.evaluate(() => window.__studio.motion.faults.found), run = (id, args) => p.evaluate(([id, args]) => window.__studio.commands.run(id, args), [id, args])
    const again = async () => {
      const at = (await found())?.at
      await p.click(PRESS)
      await p.waitForFunction((at) => !window.__studio.tasks.list().length && window.__studio.motion.faults.found && window.__studio.motion.faults.found.at !== at, at, { timeout: 60000 })
      return found()
    }
    let got = await again()
    assert.deepEqual([got.places.length, got.before, await words('faults-since')], [MANY, undefined, ''], 'the first check has none before it')
    got = await again()
    assert.deepEqual([got.before.places, got.before.gone, got.places.filter((f) => f.since).length], [MANY, 0, 0])
    assert.match(await words('faults-since'), /^Vẫn những chỗ như lần trước/)

    // The check before, as it was with other clips: two places were not there, one more was, two were otherwise bad; and one
    // stood in the clip a chain is made of, which is repaired since.
    const [first, second, , fourth, fifth, sixth] = got.places
    const chain = { ...sixth, clip: 'repaired', also: [sixth.clip] }
    await p.evaluate(([key, item, gone, chain]) => {
      const all = JSON.parse(localStorage.getItem(key)), it = all[item]
      it.places = it.places.slice(2).map((f, i) => (i === 1 ? { ...f, much: f.much - 8 } : i === 2 ? { ...f, much: f.much + 8 } : i === 3 ? chain : f))
      it.places.push({ ...gone, clip: 'idle' })
      it.at -= 86400e3
      localStorage.setItem(key, JSON.stringify(all))
    }, [KEY, arms, first, chain])
    await p.reload()
    await loaded(p)
    await p.locator(ROWS).first().waitFor()
    assert.equal(await p.locator(ROWS).count(), MANY - 1, 'the list of the last check is there again')
    got = await again()
    const since = (f) => got.places.find((x) => x.clip === f.clip && x.from === f.from && x.side === f.side && x.what === f.what).since
    assert.deepEqual([since(first), since(second), since(fourth), since(fifth), since(sixth)], ['new', 'new', 'worse', 'better', undefined], JSON.stringify([fourth, fifth]))
    assert.deepEqual([got.before.places, got.before.gone], [MANY - 1, 1])
    assert.match(await words('faults-since'), RegExp(`${MANY - 1} chỗ; 1 chỗ đã hết; 2 chỗ mới\\.$`))
    assert.equal(await p.locator(`${ROWS}:nth-child(1) [data-hook="badge"]`).textContent(), 'Mới')
    say('the last list after a reload; what is gone, new, worse and better')

    // ---- meant, by the keyboard
    const mark = (n) => p.locator(`${ROWS}:nth-child(${n}) [data-cmd="motion.meant"]`)
    await mark(1).focus()
    await p.keyboard.press('Space')
    await p.waitForFunction(([at, n]) => document.querySelectorAll(at).length === n, [ROWS, MANY - 1])
    await p.waitForFunction((at) => document.activeElement.closest(at)?.rowIndex === 1, ROWS)
    assert.match(await words('faults-sum'), RegExp(`^${MANY - 1} `))
    await run('history.undo')
    await p.waitForFunction(([at, n]) => document.querySelectorAll(at).length === n, [ROWS, MANY])
    await mark(1).click()
    assert.equal(await p.evaluate(() => window.__studio.snapshot().clip), 'still', 'the press of the mark is not the press of its row')
    const shown = p.locator('#studio [data-cmd="motion.showMeant"]')
    assert.match(await shown.textContent(), /^1 chỗ cố ý$/)
    await shown.click()
    assert.deepEqual([await p.locator(ROWS).count(), await mark(1).getAttribute('aria-checked'), await mark(2).getAttribute('aria-checked')], [MANY, 'true', 'false'])
    await p.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') })
    assert.deepEqual(await p.evaluate(() => window.axe.run('#studio [data-hook="faults"]', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }).then((r) => r.violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 160)}`))), [])
    await shown.click()
    await p.click('#studio [data-hook="faults"] [data-cmd="agent.ask"]')
    assert.equal((await p.inputValue('[data-dialog="ask"] [data-field="ask-text"]')).match(/^- /gm).length, MANY - 1, 'an agent is not asked about it')
    await p.keyboard.press('Escape')
    got = await again()
    assert.deepEqual([await p.locator(ROWS).count(), got.before.places, got.before.gone], [MANY - 1, MANY - 1, 0], 'left out by the next check')
    assert.match(await words('faults-since'), /^Vẫn những chỗ/)
    // Saved with the project: there for another browser, and for the hidden one an agent looks through.
    await p.click('#studio [data-ui="rail"] [data-cmd="project.edit"]')
    await p.click('[data-dialog="project"] [data-save]')
    await p.waitForFunction(() => document.querySelector('[data-dialog="project"] [data-status]')?.textContent === 'Đã lưu')
    await p.close()
    p = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage()
    await p.goto(demoURL(base + '?' + query))
    await loaded(p)
    const { answer } = await p.evaluate(([item, clip]) => window.__studio.agent({ does: 'faults', args: { item, clips: [clip] } }), [arms, first.clip])
    assert.equal(answer.meant, 1)
    assert.ok(!answer.places.some((f) => f.what === first.what && f.from === first.from))
    // Worse than what was meant, it is told again.
    await p.evaluate((key) => {
      const all = JSON.parse(localStorage.getItem(key))
      for (const m of Object.values(all)) m.much -= 30
      localStorage.setItem(key, JSON.stringify(all))
    }, installed + ':vesper_studio_motion_meant_v1')
    assert.equal((await p.evaluate(([item, clip]) => window.__studio.agent({ does: 'faults', args: { item, clips: [clip] } }), [arms, first.clip])).answer.meant, undefined)
    await p.context().close()
    // The parts after this one read the project as it was.
    const { state, revision } = await localEditor(), { 'motion.meant': _, ...extensions } = state.extensions
    await localEditor({ action: 'save', base: revision, state: { ...state, extensions } })
    say('a place that is meant: left out, one Undo, kept with the project, told again when it is worse')
  }

  if (does('others')) {
    const p = await open(`ws=animation&item=model:${vrm}&dock=motion`)
    await p.waitForFunction(() => window.__studio.timeline.list().some((c) => c.name === 'walk'), null, { timeout: 30000 })
    const own = await p.evaluate(() => window.__studio.timeline.list().map((c) => c.name))
    assert.ok(own.includes('walk') && own.length > 1, 'the walk and the base motions: ' + own)
    await p.click(PRESS)
    await checked(p)
    assert.deepEqual(await p.evaluate(() => { const { at, ...found } = window.__studio.motion.faults.found; return found }), { item: 'model:' + vrm, clips: own.length, places: [] }, 'neither the walk nor a base motion has a fault')
    assert.equal(await p.locator(ROWS).count(), 1, 'the line of an empty table')
    // The same clips with the left hand turned back by 160 degrees from its forearm, whatever each does with it: who listens has
    // it bent the other way by more than a fold may lack.
    const bent = await p.evaluate(async () => {
      const S = window.__studio, bone = (name) => S.rig.bones().find((b) => name.test(b.name)), hand = bone(/leftHand/i), fore = bone(/leftLowerArm/i), hips = bone(/hips/i), { x, y, z } = hand.position
      const own = hips.updateWorldMatrix
      hips.updateWorldMatrix = function (...how) {
        own.apply(this, how)
        const back = new hand.matrixWorld.constructor().makeRotationZ((160 * Math.PI) / 180).setPosition(x, y, z)
        hand.matrixWorld.multiplyMatrices(fore.matrixWorld, back)
      }
      const { places } = await S.motion.faults.check()
      delete hips.updateWorldMatrix
      return places
    })
    // A motion that starts from the way to stand shares its frames, and is told beside it.
    assert.deepEqual([...new Set(bent.flatMap((f) => [f.clip, ...f.also].map((clip) => `${clip} ${f.what} ${f.side}`)))].sort(), own.map((clip) => clip + ' wrist 0').sort(), 'the folded hand of a VRM is found in each')
    const walk = bent.find((f) => f.clip === 'walk')
    assert.ok(walk.much > 145, `${walk.much} degrees`)
    // ---- the names other programs give the bones
    for (const way of ['Mixamo', 'VRoid', 'VRM']) {
      const item = 'model:' + rigged[way]
      await p.evaluate((id) => window.__studio.choose(id), item)
      await p.waitForFunction((id) => window.__studio.state().item === id && window.__studio.timeline.list().some((c) => c.name === 'wave'), item, { timeout: 30000 })
      await show(p, 'dock:motion')
      await p.click(PRESS)
      await checked(p)
      const { places, clips } = await p.evaluate(() => window.__studio.motion.faults.found)
      assert.deepEqual([clips, places.map((f) => [f.clip, f.what, f.side, Math.round(f.much)])], [1, [['wave', 'wrist', 0, 170]]], way)
    }
    // ---- none to read
    for (const [item, words] of [['model:' + rigged.Other, 'VRM, VRoid hoặc Mixamo'], ['model:' + box, 'không có xương tay'], ['w:boathook', 'không có clip'], ['crane', 'không có clip']]) {
      await p.evaluate((id) => window.__studio.choose(id), item)
      await p.waitForFunction((id) => window.__studio.state().item === id, item)
      await show(p, 'dock:motion')
      const says = p.waitForFunction(([at, words]) => { const b = document.querySelector(at); return b.disabled && b.title.includes(words) }, [PRESS, words], { timeout: 10000 })
      await says.catch(async (e) => assert.fail(`${item}: "${await p.locator(PRESS).getAttribute('title')}" ${e.message}`))
      assert.equal(await p.locator('#studio [data-hook="faults"]').isVisible(), false, `${item} shows another item's faults`)
    }
    say('a VRM by its own names; Mixamo, VRoid and VRM names in a GLB; other names, no arms and no clips say why')
    await p.close()
  }

  if (does('agents')) {
    const p = await open('item=keeper')
    const agent = (does, args) => p.evaluate((call) => window.__studio.agent(call).then((r) => r, (e) => ({ refused: e.message })), { does, args })
    const { answer } = await agent('faults', { item: arms, clips: ['slam', 'string_1', 'tuck', 'still'] })
    assert.equal(answer.checked, 4)
    assert.deepEqual(answer.places, [
      { clip: 'slam', what: 'wrist', side: 'left', from: 25, to: 43, worst: 29, degrees: 178, also: ['string_1'] },
      { clip: 'tuck', what: 'inside', side: 'left', from: 10, to: 20, worst: 14, cm: 4.3 },
      { clip: 'string_1', what: 'wrist', side: 'right', from: 53, to: 60, worst: 56, degrees: 171 },
    ])
    assert.deepEqual([answer.pictured, answer.unpictured, answer.drawn], [3, undefined, undefined])
    assert.match((await agent('faults', { item: arms, clips: ['nope'] })).refused, /no clip "nope"/)
    // HU15: the picture of a place is the one take_picture takes of it, under the line with its words.
    const apart = (a, b) => p.evaluate(async (two) => {
      const [x, y] = await Promise.all(two.map(async (data) => {
        const of = await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + data)).blob()), g = new OffscreenCanvas(of.width, of.height).getContext('2d')
        g.drawImage(of, 0, 0)
        return [of.width, of.height, g.getImageData(0, 24, of.width, of.height - 24).data]
      }))
      return x[0] === y[0] && x[1] === y[1] ? x[2].reduce((sum, v, i) => sum + Math.abs(v - y[2][i]), 0) / x[2].length : Infinity
    }, [a, b])
    const one = async (clip, side, worst) => [(await agent('faults', { item: arms, clips: [clip] })).picture, (await agent('picture', { item: arms, clip, frames: [worst], camera: side + '_arm' })).picture]
    const [end, taken] = await one('end', 'left', 0), [lift, lifted] = await one('lift', 'right', 8)
    const [same, too, other] = [await apart(end, taken), await apart(lift, lifted), await apart(end, lift)]
    assert.ok(same < 0.5 && too < 0.5 && other > 2, `${same} ${too} ${other}`)
    // Where the user is stays: without a clip, held, playing, in clay from a side of their own.
    const snap = () => p.evaluate(() => window.__studio.snapshot()), put = (s) => p.evaluate((s) => window.__studio.restore(s), s)
    const stays = async (args) => {
      const before = await snap(), said = await agent('faults', { item: arms, clips: ['slam', 'tuck', 'lift'], ...args })
      assert.deepEqual(await snap(), before)
      return said
    }
    await agent('open', { item: 'keeper' })
    await agent('open', { item: arms, workspace: 'animation' })
    assert.equal((await snap()).clip, undefined)
    await stays()
    await put({ clip: 'calm_2', t: 1.5, cam: [0.4, 0.1, 1.2], mode: 'clay' })
    assert.equal((await stays()).answer.drawn, 'in clay')
    await put({ clip: 'calm_2', t: 1, run: true, mode: 'base' })
    await agent('faults', { item: arms, clips: ['slam'] })
    assert.deepEqual([(await snap()).clip, (await snap()).run], ['calm_2', true])
    await put({ clip: 'calm_2', t: 1.5 })
    // The rows wait for no picture: no time left for one, and a page that draws no frame from the second place on.
    const none = await stays({ within: 0 })
    assert.deepEqual([none.answer.places.length, none.answer.pictured, none.answer.unpictured, none.picture], [3, 0, 'the time was over', undefined])
    const now = await p.evaluate(() => {
      const ask = window.requestAnimationFrame, waits = []
      const at = setInterval(() => {
        if (window.__studio.snapshot().clip !== 'tuck') return
        clearInterval(at)
        window.requestAnimationFrame = (f) => waits.push(f)
      }, 1)
      window.goOn = () => ((window.requestAnimationFrame = ask), waits.forEach((f) => ask(f)))
      return performance.now() / 1000
    })
    const stuck = await stays({ within: now + 4 })
    await p.evaluate(() => window.goOn())
    assert.deepEqual([stuck.answer.places.length, stuck.answer.pictured, stuck.answer.unpictured, stuck.picture.length > 5000], [3, 1, 'the time was over', true])
    // Where the user goes meanwhile they stay, and the rows come all the same.
    const goes = agent('faults', { item: arms })
    await p.waitForFunction(() => window.__studio.snapshot().clip === 'tuck', null, { polling: 5 })
    await put({ clip: 'still', t: 0.5 })
    const left = (await goes).answer
    assert.deepEqual([left.places.length, left.pictured < 8, left.unpictured, (await snap()).clip, (await snap()).t], [PLACES.length, true, 'The view was changed while the picture was taken. Take it again.', 'still', 0.5])
    await put({ clip: 'calm_2', t: 1.5 })
    // The look is theirs to change meanwhile: their clip is back all the same.
    const looks = agent('faults', { item: arms })
    await p.waitForFunction(() => window.__studio.snapshot().clip === 'tuck', null, { polling: 5 })
    await put({ mode: 'clay' })
    const seen = (await looks).answer
    assert.deepEqual([seen.places.length, seen.unpictured, ...await p.evaluate(() => (({ clip, t, mode }) => [clip, t, mode])(window.__studio.snapshot()))], [PLACES.length, 'The view was changed while the picture was taken. Take it again.', 'calm_2', 1.5, 'clay'])
    await put({ mode: 'base' })
    // A note the user begins meanwhile is about their own moment.
    const own = await snap(), ended = agent('faults', { item: arms })
    await p.waitForFunction(() => window.__studio.snapshot().clip === 'tuck', null, { polling: 5 })
    assert.deepEqual(await p.evaluate(() => ((window.noted = window.__studio.commands.run('notes.open')), window.__studio.snapshot())), own)
    assert.match((await ended).refused, /writing a note/)
    await p.evaluate(() => window.noted.then(() => window.__studio.commands.run('notes.close')))
    const near = await agent('picture', { item: arms, clip: 'slam', frame: 29, camera: 'left_arm' })
    assert.match(near.answer.view, /close to one part/)
    assert.deepEqual([near.answer.clip.frame, near.picture.length > 5000], [29, true])
    assert.match((await agent('picture', { item: 'crane', camera: 'left_arm' })).refused, /no arm bones/)
    await p.close()

    // The tool as the MCP server runs it, with the list of the project as the API gives it, and the figure as one more item.
    const listed = JSON.parse(readFileSync(`projects/${installed}/catalog/contents.json`, 'utf8'))
    listed.items.push({ ...listed.items.find((i) => i.id === 'keeper'), id: arms, name: 'Arms', clips: FIGURE.map((name) => ({ name, label: name === 'slam' ? 'Slams the crate down' : name, dur: 1, fps: 60 })) })
    const contents = { ...listed, models: [{ id: 'secret', name: 'Mine' }], characters: [] }
    const { tool, ask, faultsTold } = await checkMotion({ project: installed, studio: base, contents })
    assert.equal(tool.changes, undefined, 'it only looks')
    const { data, picture } = await ask({ item: arms }), IN = new Set(PLACES.map((f) => f.clip)).size
    tool.output.parse(data)
    assert.deepEqual([data.checked, data.places.length, data.places[0].clip, data.more], [FIGURE.length, PLACES.length, 'slam', undefined])
    assert.match(data.said, RegExp(`^${PLACES.length} places in ${IN} of ${FIGURE.length} clips\\. Below: the first 8, .*; for the others take_picture.*Only the arms were checked: not the cloth, the hair, the blade or the feet\\.$`))
    assert.equal(data.pictured, 8)
    assert.ok(picture.length > 20000 && readFileSync(data.file).equals(picture), 'the picture, and as a file for the user')
    // A clip as people call it.
    assert.deepEqual((await ask({ item: arms, clips: ['slams the crate down'] })).data.places.map((f) => [f.clip, f.worst]), [['slam', 29]])
    // A character of the project, none of whose arms goes wrong.
    const { data: calm, picture: nothing } = await ask({ item: 'keeper' })
    assert.deepEqual([calm.checked, calm.places, calm.pictured, calm.file, nothing], [listed.items.find((i) => i.id === 'keeper').clips.length, [], undefined, undefined, undefined])
    await assert.rejects(ask({ item: 'model:secret' }), /keeps model:secret to themself/)
    await assert.rejects(ask({ item: 'nobody' }), /no item "nobody"/)
    // On the page, but not in the project's list: it may be a file the user opened.
    contents.items = listed.items.filter((i) => i.id !== arms)
    await assert.rejects(ask({ item: arms, clips: ['slam'] }), /no item "model:/)
    // What is said of none, of one, and of more than anybody looks at.
    const row = { clip: 'a', what: 'wrist', side: 'left', from: 0, to: 3, worst: 1, degrees: 140 }
    assert.match(faultsTold({ checked: 1, places: [] }).said, /^No fault of the arms in 1 clip\./)
    assert.match(faultsTold({ checked: 2, places: [row], pictured: 1, drawn: 'in clay' }).said, /^1 place in 1 of 2 clips\. Below: it, the arm close .* over it, in clay\. Look at each before you judge it\. A clip is not done/)
    // Without all of it, or without the picture: why, and how to see them. A Studio from before HU15 says nothing of one.
    assert.match(faultsTold({ checked: 2, places: [row, row, row], pictured: 1, unpictured: 'the time was over' }).said, /Below: the first one, .* No more of them: the time was over\. Look at each before you judge it; for the others take_picture/)
    assert.match(faultsTold({ checked: 2, places: [row], pictured: 0, unpictured: 'Not now.' }).said, /clips\. No picture of it: Not now\. Look at each before you judge it: take_picture/)
    assert.match(faultsTold({ checked: 2, places: [row, row] }).said, /No picture of them: the Studio that runs is an older one\. Look at each/)
    const many = faultsTold({ checked: 2, places: Array(130).fill(row) })
    assert.deepEqual([many.places.length, many.more], [100, 30])
    assert.match(faultsTold({ checked: 2, places: [{ ...row, also: ['b'] }] }).said, /stands here\. The clips under "also" have the same frames: repair the one they come from\. Only the arms/)
    assert.match(faultsTold({ checked: 2, places: [row], meant: 2 }).said, /2 more places are as the user meant them: leave them so\. Only the arms/)
    say('agents get the same places with a picture of the first eight, the user keeps their clip, and the rows come without it too')
  }
  assert.deepEqual(errors, [], 'page errors')
  say('ok')
} finally {
  await browser.close()
  await server.close()
}
process.exit(0)
