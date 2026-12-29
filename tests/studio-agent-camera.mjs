// The camera of an agent's pictures (docs/planning/humanoit.md, HU6), on harbour, headless and muted:
//   node tests/studio-agent-camera.mjs <buildDir> [round|back|theirs|private|beside|spot|note|show|parts|tools]     (or DIST=<buildDir>)
// Port 14353, a temporary AAA_HOME. The numbers of the camera itself are tests/studio-camera.mjs's.
//   round    four sides in one picture: each cell is what the exact side of the camera's list shows, with its words over it,
//            within half a degree of the keeper's own front, the crane's with the dummy out, the boathook's as its turntable
//            has turned it; round the head, a hand and the feet too; a move that plays shows one moment on every side and
//            goes on
//   back     afterwards the camera stands where it was: after a picture, a refusal, an error in the middle, a stop, and with
//            two calls at once; meanwhile a note, a link and a closed window have the user's view; a clip that played plays
//            on, and no shader program is linked for it. What the user does meanwhile stays: another item, another side, a
//            note, which has their own view in its picture. A call that never ends is out after 20 s, and the next one runs
//   theirs   the user goes elsewhere while a picture is taken: into the Character workshop, at any frame, or to another item and
//            back between the cells of several moments; no picture shows what the answer does not name. A file that comes after
//            the agent was stopped, or after the user chose another item or began a note, stays off the stage, and the address
//            follows the user at once. What they do ends a picture within a moment, also with In place off, when the camera goes
//            with a figure that walks. A clip that plays is held for the picture, a hand is in it, a save says that it
//            plays and Pause pauses it; the camera does not turn meanwhile. An effect room, a page over the stage and a held mouse button go on
//            as without an agent; a clip that has run out does so too. A long job of theirs ends the picture and says its name
//   private  a file the user keeps to themself, whose programs link slowly, chosen while a public one stands on the stage: no
//            frame, no picture of an agent and no card of an item shows it before the Studio names it; also the other way
//            round, from and to a VRM, the crane, the keeper and a weapon, and when the user goes on while an agent's loads
//   beside   what is the user's while an agent looks from another side: the first card of an item, a capture (P), also with
//            the agent's picture in clay, and the clock after a clip they attach
//   spot     each picture says where it was taken; given back after another item stood there, eye and target are there within
//            1 mm, also in a window of another size and with the dummy out; a clip on dark ground too, a weapon its
//            turntable has turned since, and a move at a step
//   note     the item, the clip, the frame, the ground and the camera of the note; a note of an agent has only the frame; what
//            is gone is named, a removed item and a note from the Training room are refused. In the user's window the shader
//            values they hold, a drawing in an effect room, the speed, the settings and the panels stay as they are
//   show     the item in clay, as a wireframe or in its own look, for one picture, also from several sides, at several moments
//            and from a spot: the answer says what it is drawn in, a link and a note have the user's mode meanwhile, and that
//            mode is there again afterwards, also after an error; one the user chooses in the middle stays. A mode the user has on
//            is named in every picture, and so is a kept version that stands on the stage with the clip. A note brings the mode it was written in. What the Studio cannot draw so is refused
//   parts    hands and feet of a VRM, a VRoid and a Mixamo file, on boxes made here, whole in the picture, also a hand that is
//            folded back; in several moments the camera goes with a hand or an arm and stands still at the feet; the crane, the
//            boathook and a box are refused with the words that work
//   tools    take_picture as the MCP server runs it, in hidden browsers: a spot from one to the next, the four sides, a note,
//            how large the picture is and that the side bar and the panel at the foot are folded
import './lib/harbour.mjs'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { sampleVRM } from '../packages/avatar/sample-vrm.mjs'
import { clipGlb, glb, tracksGlb } from './lib/clip-glb.mjs'
import { demoURL, installed } from './lib/demo-url.mjs'
import { riggedGlb } from './lib/rigged-glb.mjs'
import { buildDir, launch } from './lib/studio-page.mjs'
import { temporary } from './lib/tmp.mjs'
import { inRoom } from './lib/vfx-room.mjs'

const outDir = buildDir('node tests/studio-agent-camera.mjs <buildDir> [round|back|theirs|private|beside|spot|note|show|parts|tools]', true)
const parts = process.argv.slice(3), wants = (part) => !parts.length || parts.includes(part)
process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
process.env.STUDIO_QA_DIR = temporary('studio-qa-').path
const say = (...a) => console.log('[studio-agent-camera]', ...a)
const { PI, abs, atan2, hypot, max, sin, cos, tan } = Math
const near0 = (a) => atan2(sin(a), cos(a))
const SHOTS = process.env.STUDIO_AGENT_SHOTS
const keep = (name, picture) => SHOTS && writeFileSync(join(SHOTS, name + '.jpg'), Buffer.from(picture, 'base64'))

const { localEditor } = await import('../apps/api/editor.ts')
/** A model of the project, not private unless it is `kept`: an agent is told of it (tests/studio-faults.mjs). */
async function upload(label, bytes, kept = false) {
  let { state, revision } = await localEditor()
  const made = await localEditor({ action: 'save', base: revision, state, upload: { label, base64: Buffer.from(bytes).toString('base64') } }), { id } = made.state.models.at(-1)
  if (kept) return 'model:' + id
  ;({ state, revision } = await localEditor())
  await localEditor({ action: 'save', base: revision, state, rights: [{ id, hash: made.modelHashes[id], scope: 'local-test', author: '', source: '', licence: '' }] })
  return 'model:' + id
}
const big = (s) => s[0].toUpperCase() + s.slice(1), sided = (name) => { const [, side, part] = /^(left|right)(.+)$/.exec(name) ?? []; return { side, part: part ?? name } }
const MIXAMO = { UpperArm: 'Arm', LowerArm: 'ForeArm', chest: 'Spine1', UpperLeg: 'UpLeg', LowerLeg: 'Leg', Toes: 'ToeBase', IndexProximal: 'HandIndex1', MiddleProximal: 'HandMiddle1', LittleProximal: 'HandPinky1' }
const NAMED = {
  Mixamo: (name) => { const { side, part } = sided(name); return 'mixamorig:' + (side ? big(side) : '') + (MIXAMO[part] ?? big(part)) },
  VRoid: (name) => { const { side, part } = sided(name); return `J_Bip_${side ? big(side)[0] : 'C'}_${big(part).replace('Proximal', '1').replace('Toes', 'ToeBase')}` },
}
/** The file with all of it in magenta, which nothing else on the stage is; a .glb as six posts beside each other, each with a
 *  material of another kind, so that each has a program of its own. */
function magenta(file, posts = false) {
  const b = Buffer.from(file), length = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + length).toString())
  const colour = (m) => ({ ...m, emissiveFactor: [1, 0, 1], pbrMetallicRoughness: { ...m.pbrMetallicRoughness, baseColorFactor: [1, 0, 1, 1], metallicFactor: 0 } })
  if (posts) {
    const kinds = [{}, { doubleSided: true }, { alphaMode: 'MASK' }, { alphaMode: 'BLEND' }, { extensions: { KHR_materials_clearcoat: { clearcoatFactor: 1 } } }, { extensions: { KHR_materials_sheen: { sheenRoughnessFactor: 0.5 } } }], all = [...kinds.keys()]
    delete json.animations
    Object.assign(json, {
      extensionsUsed: ['KHR_materials_clearcoat', 'KHR_materials_sheen'],
      materials: kinds.map((kind, i) => ({ name: 'kind' + i, ...kind })),
      meshes: all.map((material) => ({ primitives: [{ ...json.meshes[0].primitives[0], material }] })),
      nodes: all.map((mesh) => ({ mesh, translation: [mesh - 2.5, 0, 0] })), scenes: [{ nodes: all }],
    })
  }
  json.materials = json.materials.map(colour)
  for (const { extensions: e } of json.materials) if (e?.VRMC_materials_mtoon) Object.assign(e.VRMC_materials_mtoon, { shadeColorFactor: [1, 0, 1] })
  return glb(json, b.subarray(28 + length))
}
const FILES = {
  VRM: (wants('show') || wants('parts')) && (await upload('Boxes.vrm', sampleVRM({ name: 'Boxes' }))),
  box: ['back', 'theirs', 'private', 'parts'].some(wants) && (await upload('Box.glb', clipGlb())),
  ...(wants('parts') && { Mixamo: await upload('Mixamo.glb', riggedGlb(NAMED.Mixamo, undefined, true)), VRoid: await upload('VRoid.glb', riggedGlb(NAMED.VRoid, undefined, true)) }),
  ...(wants('private') && { secret: await upload('Secret.glb', magenta(clipGlb(), true), true), secretVRM: await upload('Secret.vrm', magenta(sampleVRM({ name: 'Secret' })), true) }),
}

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14353, strictPort: false }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await launch(), errors = []
async function open(query, viewport = { width: 1366, height: 768 }, before) {
  const p = await browser.newPage({ viewport })
  p.on('pageerror', (e) => errors.push(e.message))
  if (before) await p.addInitScript(before)
  await p.addInitScript(() => {
    window.__links = 0
    const link = WebGL2RenderingContext.prototype.linkProgram
    WebGL2RenderingContext.prototype.linkProgram = function (...a) {
      window.__links++
      return link.apply(this, a)
    }
  })
  await p.goto(demoURL(base + '?' + query))
  await p.waitForFunction(() => window.__studio?.ready && document.querySelector('canvas[data-ready]'), null, { timeout: 60000 })
  await p.evaluate(() => window.__studio.ready)
  return p
}
const agent = (p, does, args = {}) => p.evaluate((call) => window.__studio.agent(call).then((r) => r, (e) => ({ refused: e.message })), { does, args })
/** A picture that has to be there. */
async function take(p, args) {
  const r = await agent(p, 'picture', args)
  assert.equal(r.refused, undefined, JSON.stringify(args))
  assert.ok(r.picture.length > 5000, 'an empty picture for ' + JSON.stringify(args))
  return r
}
const refused = async (p, args, words) => assert.match((await agent(p, 'picture', args)).refused ?? 'taken', words, JSON.stringify(args))
const run = (p, id, args) => p.evaluate(([id, args]) => window.__studio.commands.run(id, args), [id, args])
const view = (p) => p.evaluate(() => { const v = window.__studio.view(); return [...v.eye, ...v.target] })
/** The view once the camera stands still. */
async function rests(p) {
  let was = ''
  for (let i = 0; i < 80; i++) {
    const v = await view(p), now = v.map((x) => x.toFixed(6)).join()
    if (now === was) return v
    was = now
    await p.waitForTimeout(120)
  }
  throw Error('the camera does not come to rest')
}
const apart = (a, b) => max(hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), hypot(a[3] - b[3], a[4] - b[4], a[5] - b[5]))
const round = ([x, , z, tx, , tz]) => (atan2(x - tx, z - tz) * 180) / PI
const beside = (degrees, want) => abs(near0(((degrees - want) * PI) / 180)) * (180 / PI)
/** Of pictures in the page: their size, each as light and dark on a grid, of the whole or a cell of it. */
const looks = (p, picture, cell) => p.evaluate(async ([src, cell]) => {
  const i = await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + src)).blob()), [x, y, w, h] = cell ?? [0, 0, i.width, i.height]
  const g = new OffscreenCanvas(48, 32).getContext('2d')
  g.drawImage(i, x, y, w, h, 0, 0, 48, 32)
  const d = g.getImageData(0, 0, 48, 32).data
  return { width: i.width, height: i.height, grey: Array.from({ length: 48 * 32 }, (_, n) => (d[n * 4] + d[n * 4 + 1] + d[n * 4 + 2]) / 3) }
}, [picture, cell])
/** The cells of several sides, without the words over them. */
const cells = async (p, { picture, answer }) => {
  const { width, height } = await looks(p, picture), n = answer.sides.length, across = n > 1 ? 2 : 1, down = Math.ceil(n / across), w = (width - 8 * (across - 1)) / across, h = (height - 8 * (down - 1)) / down
  return Promise.all(answer.sides.map((_, i) => looks(p, picture, [(i % across) * (w + 8), Math.floor(i / across) * (h + 8) + 24, w, h - 24])))
}
/** A program of the user's computer asks the window that is open to agents. */
const ask = (does, args) => fetch(base + '__studio/windows/call', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Studio': '1' }, body: JSON.stringify({ does, args, by: 'Codex' }) }).then((r) => r.json())
const differs = (a, b) => a.grey.reduce((sum, x, i) => sum + abs(x - b.grey[i]), 0) / a.grey.length

/** In the page, so that a frame can be hit: once `when` is true of the Studio while the picture is taken, `does`. */
const during = (p, args, when, does, call = 'picture') => p.evaluate(`(async () => {
  const S = window.__studio, frames = async (n = 1) => { while (n-- > 0) await new Promise(requestAnimationFrame) }
  let over = false
  const call = S.agent(${JSON.stringify({ does: call, args })}).then((r) => r, (e) => ({ refused: e.message })).finally(() => (over = true))
  const was = S.view(), eye = () => Math.hypot(...S.view().eye.map((x, i) => x - was.eye[i]))
  while (!over && !(${when})) await frames()
  const early = over
  await (${does})()
  return { early, ...(await call) }
})()`)

const WALK = 'ws=animation&item=keeper&clip=walk&t=0.4', HELD = { item: 'keeper', clip: 'walk', frame: 24 }
const FOUR = [0, 90, 180, 270]
try {
  if (wants('round')) {
    const p = await open(WALK)
    // The exact sides of the camera's list, one by one, and the four of them in one.
    const single = {}
    for (const side of ['front', 'left', 'behind', 'right']) {
      await run(p, 'camera.from.' + side)
      await rests(p)
      single[side] = await looks(p, (await take(p, {})).picture)
    }
    await run(p, 'camera.shot', 'full')
    const { answer, picture } = await take(p, { ...HELD, round: FOUR })
    keep('round', picture)
    assert.deepEqual(answer.sides.map((s) => [s.degrees, s.from]), [[0, 'from the front'], [90, 'from its left side'], [180, 'from behind'], [270, 'from its right side']])
    for (const s of answer.sides) assert.ok(beside(round(s.spot), s.degrees) < 0.5, `${s.degrees}: ${round(s.spot)}`)
    const all = await looks(p, picture), LINE = 24, GAP = 8
    const w = (all.width - GAP) / 2, h = (all.height - GAP) / 2
    for (const [i, side] of ['front', 'left', 'behind', 'right'].entries()) {
      const [x, y] = [(i % 2) * (w + GAP), Math.floor(i / 2) * (h + GAP)], cell = await looks(p, picture, [x, y + LINE, w, h - LINE])
      const off = Object.entries(single).map(([name, of]) => [name, differs(cell, of)]).sort((a, b) => a[1] - b[1])
      assert.ok(off[0][0] === side && off[0][1] < 6, `the cell of ${side} looks like ${JSON.stringify(off)}`)
      const words = await looks(p, picture, [x, y, w / 2, LINE])
      assert.ok(max(...words.grey) > 90 && words.grey.reduce((a, b) => a + b) / words.grey.length < 60, `no words over the cell of ${side}`)
    }
    // With the dummy out, a weapon that was turned, another height, and an angle between.
    await agent(p, 'open', { item: 'crane' })
    await run(p, 'fx.dummy', true)
    await p.waitForTimeout(400)
    const front = await p.evaluate(() => window.__studio.snapshot().dummy)
    assert.equal(front, true, 'the dummy is not out')
    for (const s of (await take(p, { round: FOUR })).answer.sides) assert.ok(beside(round(s.spot), s.degrees) < 0.5, `the crane beside the dummy, ${s.degrees}: ${round(s.spot)}`)
    assert.deepEqual((await take(p, { item: 'keeper', round: [45, 200.5] })).answer.sides.map((s) => [s.degrees, s.from, beside(round(s.spot), s.degrees) < 0.5]), [[45, 'from the front and its left', true], [200.5, 'from behind', true]])
    // Round a part: near it, on each side.
    const whole = hypot(...answer.sides[0].spot.slice(0, 3).map((x, i) => x - answer.sides[0].spot[i + 3]))
    for (const camera of ['portrait', 'left_arm', 'right_hand', 'feet', 'full']) {
      const r = await take(p, { ...HELD, camera, round: [0, 90] })
      keep('round-' + camera, r.picture)
      for (const { spot, degrees } of r.answer.sides) {
        const far = hypot(...spot.slice(0, 3).map((x, i) => x - spot[i + 3]))
        assert.ok(beside(round(spot), degrees) < 0.5 && (camera === 'full' ? abs(far - whole) < 1e-3 : far < whole * 0.8), `${camera} from ${degrees}: ${far} m of ${whole}`)
      }
    }
    // A move that plays is held for the four, and goes on.
    await run(p, 'fx.dummy', false)
    await p.evaluate(() => window.__studio.restore({ item: 'crane', ws: 'vfx', shot: 'full', fx: 'raise' }))
    await p.waitForTimeout(150)
    const plays = await take(p, { round: [0, 0, 0, 0] }), [held, ...rest] = await cells(p, plays), [later] = await cells(p, await take(p, { round: [0] }))
    keep('round-move', plays.picture)
    assert.deepEqual([plays.answer.move.id, plays.answer.move.step], ['raise', undefined])
    assert.ok(rest.every((c) => differs(c, held) < 0.5), 'a move that plays, at four moments: ' + rest.map((c) => differs(c, held).toFixed(2)))
    assert.ok(differs(later, held) > 0.5, 'the move does not go on after the picture')
    // One that is held at a step stays there.
    assert.deepEqual((await take(p, { item: 'crane', move: 'raise', step: 20, round: [0, 90] })).answer.move, { id: 'raise', step: 20 })
    await refused(p, { ...HELD, camera: 'back', round: [0] }, /a side itself: 180/)
    await refused(p, { ...HELD, camera: 'above', round: [0] }, /nothing to go round called "above"\. Take "full", "portrait", "left_arm"/)
    await refused(p, { item: 'crane', camera: 'left_hand', round: [0] }, /^crane has no hand bones the Studio can read, so there is no "left_hand"\. Take "full", "portrait", "back"\.$/)
    await p.close()
    say('round: four sides, each what the exact side shows, with its words')
  }

  if (wants('back')) {
    const p = await open(WALK + '&cam=0.31,0.15,1&near=0.31,1.12,0.2,0.9')
    const was = await rests(p), state = () => p.evaluate(() => JSON.stringify([window.__studio.snapshot(), window.__studio.link(), document.querySelector('#studio [data-act="shot"]').value]))
    const before = await state()
    const same = async (what) => {
      await p.waitForTimeout(150)
      assert.ok(apart(await view(p), was) < 1e-5, `${what}: the camera is ${apart(await view(p), was)} m away from where it was`)
      assert.equal(await state(), before, what)
    }
    // Meanwhile the user's view is told to whoever asks: a note, a link, a save, the page that is closed.
    await p.evaluate(() => {
      window.told = new Set()
      window.stood = new Set()
      const look = () => {
        const S = window.__studio, { cam, near, shot } = S.snapshot()
        window.told.add(JSON.stringify([cam, near, shot, S.link()]))
        window.stood.add(S.view().eye.map((x) => x.toFixed(2)).join())
        window.on = requestAnimationFrame(look)
      }
      look()
    })
    const begun = Date.now()
    await take(p, { round: FOUR })
    const took = Date.now() - begun, seen = await p.evaluate(() => (cancelAnimationFrame(window.on), { told: window.told.size, stood: window.stood.size }))
    assert.equal(seen.told, 1, 'the turned camera was told as the user\'s view')
    assert.ok(seen.stood >= 4, 'it did not go round')
    await same('after four sides')
    await take(p, { camera: 'left_hand', round: [0, 90] })
    await same('after a hand from two sides')
    // Refused, before and in the middle.
    for (const args of [{ round: [0, 90], frames: [1] }, { camera: 'nothing', round: [0] }, { camera: 'nothing' }, { spot: [0, 0, 0, 0, 0, 0] }, { camera: 'portrait', clip: 'nope' }, { camera: 'back', clip: 'walk', frame: 9999 }, { note: 'n-none' }]) {
      await refused(p, args, /./)
      await same('refused: ' + JSON.stringify(args))
    }
    const broken = await p.evaluate(async () => {
      const own = CanvasRenderingContext2D.prototype.fillText
      CanvasRenderingContext2D.prototype.fillText = () => { throw Error('no words') }
      try {
        return await window.__studio.agent({ does: 'picture', args: { round: [0, 90, 180] } }).then(() => 'taken', (e) => e.message)
      } finally {
        CanvasRenderingContext2D.prototype.fillText = own
      }
    })
    assert.equal(broken, 'no words')
    await same('an error as the picture is put together')
    // Two at once, in the one order and in the other: each picture is its own, and the last one's view stays.
    const two = await p.evaluate(() => Promise.all([{ round: [180, 270] }, { round: [0] }].map((args) => window.__studio.agent({ does: 'picture', args }).then((r) => r.answer.sides.map((s) => s.spot)))))
    assert.deepEqual(two.map((sides) => sides.map((s) => Math.round((round(s) + 360) % 360))), [[180, 270], [0]])
    await same('two at once')
    const [one, other] = await p.evaluate(() => Promise.all([{ camera: 'portrait' }, { round: [90] }].map((args) => window.__studio.agent({ does: 'picture', args }).then((r) => r.answer))))
    assert.ok(beside(round(one.spot), 16) < 1 && beside(round(other.sides[0].spot), 90) < 0.5, 'a portrait and a round at once: ' + JSON.stringify([one.spot, other.sides]))
    assert.equal(await p.evaluate(() => window.__studio.snapshot().shot), 'portrait', 'the view of the portrait does not stay')
    // Stopped by the user in the middle, and the next call begins from their view.
    await run(p, 'camera.shot', 'back')
    const behind = await rests(p)
    assert.equal(await run(p, 'agent.window', true), true)
    const long = ask('picture', { round: FOUR })
    await p.waitForFunction((x) => Math.abs(window.__studio.view().eye[0] - x) > 0.5, behind[0])
    await p.keyboard.press('Escape')
    assert.match((await long).error, /The user stopped you/)
    const stopped = await rests(p)
    assert.ok(apart(stopped, behind) < 1e-5, `stopped, the camera is ${apart(stopped, behind)} m away from where it was`)
    // A clip that plays is held for the four and plays on.
    await run(p, 'camera.shot', 'full')
    await run(p, 'clip.play', 'walk')
    await p.waitForFunction(() => window.__studio.snapshot().run)
    await rests(p)
    const links = await p.evaluate(() => window.__links)
    const played = await take(p, { round: [0, 90, 180] })
    await take(p, { spot: played.answer.sides[1].spot })
    assert.ok(links > 0 && (await p.evaluate(() => window.__links)) === links, 'a shader program was linked for the pictures while a clip plays')
    await run(p, 'camera.shot', 'full')
    assert.equal(played.answer.clip.playing, true)
    const t = await p.evaluate(() => window.__studio.snapshot().t)
    await p.waitForFunction((t) => window.__studio.snapshot().t !== t, t)
    // What the user does in the middle is theirs: the agent hears of it, and nothing is put back over it.
    const seenAs = () => p.evaluate(() => { const { item, shot, cam, near } = window.__studio.snapshot(); return { item, shot, cam, near } })
    const meanwhile = async (does) => {
      await agent(p, 'open', { ...HELD, camera: 'left_hand' })
      const [x] = await rests(p), all = agent(p, 'picture', { round: [180, 90, 270, 180] })
      await p.waitForFunction((x) => Math.abs(window.__studio.view().eye[0] - x) > 0.3, x)
      await does()
      const { refused } = await all, at = await rests(p)
      return { refused: refused ?? 'taken', at, is: await seenAs() }
    }
    for (const [what, does] of [['another item', () => p.evaluate(() => window.__studio.choose('crane'))], ['another side', () => run(p, 'camera.from.behind')], ['a step to the side', () => run(p, 'camera.left')]]) {
      await agent(p, 'open', { ...HELD, camera: 'left_hand' })
      await rests(p)
      await does()
      const [at, is] = [await rests(p), await seenAs()], now = await meanwhile(does)
      assert.deepEqual(now.is, is, `${what} in the middle of four sides`)
      assert.ok(apart(now.at, at) < 1e-5, `${what} in the middle: the camera is ${apart(now.at, at)} m away from where it is without an agent`)
      assert.match(now.refused, /The view was changed while the picture was taken/, what)
    }
    // Another moment too: the picture would show two. The clip stays where the user put it.
    for (const [what, does, is] of [['the first frame', () => run(p, 'time.start'), ['walk', 0, undefined]], ['another clip', () => run(p, 'clip.play', 'idle'), ['idle', undefined, true]]]) {
      await run(p, 'clip.play', 'walk')
      await rests(p)
      const [x] = await view(p), all = agent(p, 'picture', { round: [0, 90, 270, 180] })
      await p.waitForFunction((x) => Math.abs(window.__studio.view().eye[0] - x) > 0.3, x)
      await does()
      assert.match((await all).refused ?? 'taken', /The view was changed while the picture was taken/, what)
      assert.deepEqual(await p.evaluate(() => { const { clip, t, run } = window.__studio.snapshot(); return [clip, run ? undefined : t, run] }), is, what + ' in the middle')
    }
    // A note begun in the middle, while a clip plays: its picture is the user's view, and time stands still for it.
    await agent(p, 'open', { ...HELD, camera: 'back' })
    await rests(p)
    const mine = await looks(p, (await take(p, {})).picture), front = await looks(p, (await take(p, { ...HELD, camera: 'full' })).picture)
    await agent(p, 'open', { ...HELD, camera: 'back' })
    const [x0] = await rests(p), sides = agent(p, 'picture', { round: [0, 90, 270, 0] })
    await p.waitForFunction((x) => Math.abs(window.__studio.view().eye[0] - x) > 0.3, x0)
    await run(p, 'notes.open')
    assert.match((await sides).refused ?? 'taken', /The user is writing a note in this window/)
    await p.locator('[data-dialog="note"] textarea').fill('in the middle')
    await run(p, 'notes.save')
    await p.waitForFunction(() => !window.__studio.notes.writing && window.__studio.notes.notes.some((n) => n.text === 'in the middle'))
    const note = await p.evaluate(() => window.__studio.notes.notes.find((n) => n.text === 'in the middle')), drawn = await looks(p, readFileSync(join(process.env.STUDIO_NOTES_DIR, note.shot)).toString('base64'))
    assert.equal(note.camera.shot, 'back')
    assert.ok(differs(drawn, mine) < 2 && differs(drawn, front) > 2, `the picture of a note begun meanwhile: ${differs(drawn, mine).toFixed(2)} beside the user's view, ${differs(drawn, front).toFixed(2)} beside the agent's`)
    await run(p, 'clip.play', 'walk')
    await rests(p)
    const [x1] = await view(p), running = agent(p, 'picture', { round: [0, 90, 270, 0] })
    await p.waitForFunction((x) => Math.abs(window.__studio.view().eye[0] - x) > 0.3, x1)
    await run(p, 'notes.open')
    await running
    const clock = () => p.evaluate(() => window.__studio.now().t), stands = await clock()
    await p.waitForTimeout(300)
    assert.equal(await clock(), stands, 'the clip plays behind a note begun meanwhile')
    await run(p, 'notes.close')
    await p.waitForFunction((t) => window.__studio.now().t !== t, stands)
    // Two calls that never end, one before anything stands there and one in the middle of its sides: each is out after its
    // 20 s, the camera is the user's again, and the calls after them run as ever.
    await agent(p, 'open', { ...HELD, camera: 'left_hand' })
    const theirs = await rests(p)
    await p.route((u) => /\/models\//.test(u.pathname), () => {})
    const never = agent(p, 'picture', { item: FILES.box })
    await p.waitForTimeout(300)
    await p.evaluate(() => {
      // The frame it waits for is lost.
      const own = CanvasRenderingContext2D.prototype.drawImage
      CanvasRenderingContext2D.prototype.drawImage = function () {
        CanvasRenderingContext2D.prototype.drawImage = own
        throw Error('a lost frame')
      }
    })
    const halfway = agent(p, 'picture', { round: [180, 90] }), asked = Date.now(), next = agent(p, 'picture', { round: [0] }).then((r) => ({ ...r, took: Date.now() - asked }))
    const first = await next
    assert.equal(first.refused, undefined, 'the call after two that never end')
    assert.ok(first.took < 55_000 && beside(round(first.answer.sides[0].spot), 0) < 0.5, `after ${first.took} ms: ${JSON.stringify(first.answer.sides)}`)
    for (const lost of [never, halfway]) assert.match((await lost).refused ?? 'taken', /did not end in time/)
    assert.ok(apart(await rests(p), theirs) < 1e-5, 'after a call that never ended the camera is not the user\'s')
    const again = Date.now()
    await take(p, HELD)
    assert.ok(Date.now() - again < 15_000, `the next one waits ${Date.now() - again} ms`)
    assert.deepEqual(errors.splice(0), ['a lost frame'])
    await p.unroute((u) => /\/models\//.test(u.pathname)).catch(() => {})
    say(`back: another item, another side and a note meanwhile; two calls that never end cost ${(first.took / 1000).toFixed(0)} s`)
    // The page is closed in the middle: what it keeps for the next one is the user's view.
    await run(p, 'clip.play', 'walk')
    await run(p, 'play.toggle')
    await run(p, 'camera.shot', 'full')
    await run(p, 'camera.up')
    const [stood] = await rests(p), saved = await p.evaluate(() => window.__studio.snapshot().cam)
    await p.evaluate(() => void window.__studio.agent({ does: 'picture', args: { round: [180, 90, 270, 180] } }).catch(() => 0))
    await p.waitForFunction((x) => Math.abs(window.__studio.view().eye[0] - x) > 0.5, stood)
    await p.route('**/nothing', (r) => r.fulfill({ body: '<p>', contentType: 'text/html' }))
    await p.goto(base + 'nothing')
    const kept = await p.evaluate(() => Object.entries(localStorage).find(([k]) => k.endsWith('vesper_studio_left_v1'))?.[1])
    assert.deepEqual([JSON.parse(kept ?? '{}').shot, JSON.parse(kept ?? '{}').cam], ['full', saved], 'the page that was closed kept ' + kept)
    await p.close()
    say(`back: after a picture (four sides in ${(took / 1000).toFixed(1)} s), a refusal, an error, a stop, two at once; nobody is told meanwhile`)
  }

  if (wants('theirs')) {
    // Each on its own, so that one that fails does not hide the next.
    const bad = [], part = (name, does) => does().catch((e) => bad.push(`${name}: ${e.message}`))
    const PRIVATE = /private/, OTHER = /The view was changed while|went to another place/
    const snap = (p, ...keys) => p.evaluate((keys) => { const s = window.__studio.snapshot(); return keys.map((k) => s[k]) }, keys)

    // The Character workshop, entered while a public item is asked for: at each frame of the call the answer is no picture of
    // who stands there. A finished character of the stand-in for the tests is what is private here.
    await part('the workshop', async () => {
      const p = await open('ws=character&item=keeper&avatars=mock')
      const HOOK = { item: 'w:boathook', camera: 'back' }
      const mine = async () => {
        await run(p, 'ws.show', 'charakuru')
        await p.waitForFunction(() => window.__studio.avatar.state().loaded)
        await p.evaluate(() => window.__studio.commands.run('avatar.pick', window.__studio.avatar.state().characters.find((x) => x.name === 'Nhân vật mẫu C').id))
        await p.waitForFunction(() => { const s = window.__studio.avatar.stage(); return s.place === 'finished' && !s.loading })
        await rests(p)
      }
      await mine()
      await run(p, 'ws.show', 'character')
      const hook = await looks(p, (await take(p, HOOK)).picture)
      // Open to agents, the window has frames of its own (apps/studio/agent/frames.ts).
      for (const shared of [false, true]) {
        const ends = []
        if (shared) assert.equal(await run(p, 'agent.window', true), true)
        for (let n = 0; n < 16; n++) {
          await agent(p, 'open', { item: 'keeper', workspace: 'character', camera: 'full' })
          const r = await during(p, HOOK, "S.snapshot().item === 'w:boathook'", `async () => { await frames(${n}); await S.commands.run('ws.show', 'charakuru') }`)
          if (r.refused) assert.match(r.refused, n ? /private|went to another place/ : /./, `the workshop entered after ${n} frames`)
          else {
            keep('workshop-' + n, r.picture)
            assert.ok(differs(await looks(p, r.picture), hook) < 1.5, `the workshop entered ${n} frames after the boathook came: the picture of ${r.answer.item.id} is ${differs(await looks(p, r.picture), hook).toFixed(1)} beside it`)
          }
          ends.push(r.refused ? (PRIVATE.test(r.refused) ? 'private' : 'refused') : 'taken')
          await p.waitForFunction(() => window.__studio.avatar.stage().place === 'finished')
        }
        assert.ok(ends.includes('private'), 'never entered in the middle: ' + ends)
        say(`theirs: the workshop entered at each of 16 frames${shared ? ', open to agents' : ''}: ` + ends.join(' '))
      }
      // On the way out of it, and what a frame there costs.
      for (const n of [0, 1, 2, 3]) {
        const r = await p.evaluate(async (n) => {
          const S = window.__studio
          await S.commands.run('ws.show', 'charakuru')
          for (let i = 0; i < 30; i++) await new Promise(requestAnimationFrame)
          await S.commands.run('ws.show', 'character')
          for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame)
          return S.agent({ does: 'picture', args: {} }).then((r) => r, (e) => ({ refused: e.message }))
        }, n)
        if (r.refused) assert.match(r.refused, /private|The view was changed/)
        else assert.ok(differs(await looks(p, r.picture), await looks(p, (await take(p, {})).picture)) < 1.5, `${n} frames after the workshop was left`)
      }
      await run(p, 'ws.show', 'charakuru')
      await p.waitForFunction(() => window.__studio.avatar.stage().place === 'finished')
      for (const does of ['picture', 'cost']) assert.match((await agent(p, does)).refused ?? 'done', PRIVATE, does)
      // A place asked for from there: as from anywhere else.
      const held = await take(p, { ...HELD, camera: 'back' })
      assert.deepEqual([held.answer.item.id, held.answer.clip?.name, held.answer.clip?.frame, held.answer.camera], ['keeper', 'walk', 24, 'back'], 'a place from the workshop')
      await run(p, 'notes.open')
      await p.locator('[data-dialog="note"] textarea').fill('from the workshop')
      await run(p, 'notes.save')
      await p.waitForFunction(() => !window.__studio.notes.writing && window.__studio.notes.notes.some((n) => n.text === 'from the workshop'))
      const id = await p.evaluate(() => window.__studio.notes.notes.find((n) => n.text === 'from the workshop').id)
      await run(p, 'ws.show', 'charakuru')
      await p.waitForFunction(() => window.__studio.avatar.stage().place === 'finished')
      const noted = (await take(p, { note: id })).answer
      assert.deepEqual([noted.clip.name, noted.clip.frame, noted.clip.playing, noted.gone], ['walk', 24, false, undefined], 'the place of a note from the workshop')
      await p.close()
    })

    const p = await open(WALK)
    const fresh = async () => {
      await p.goto(demoURL(base + '?' + WALK))
      await p.waitForFunction(() => window.__studio?.ready && document.querySelector('canvas[data-ready]'))
      await p.evaluate(() => window.__studio.ready)
    }
    const EIGHT = { item: 'keeper', clip: 'walk', frames: [0, 6, 12, 18, 24, 30, 36, 42], camera: 'full' }
    // Another item between two moments, and back again before the end; and another clip, which stays.
    await part('moments', async () => {
      const there = await during(p, EIGHT, "Math.round(S.snapshot().t * 60) === 12", "async () => { await S.choose('crane'); await frames(10); await S.choose('keeper') }")
      assert.deepEqual([there.early, OTHER.test(there.refused)], [false, true], 'another item and back in the middle of eight moments: ' + (there.refused ?? 'taken'))
      const other = await during(p, EIGHT, "Math.round(S.snapshot().t * 60) === 12", "() => S.commands.run('clip.play', 'idle')")
      assert.deepEqual([OTHER.test(other.refused), ...(await snap(p, 'clip', 'run'))], [true, 'idle', true], 'another clip in the middle of eight moments: ' + (other.refused ?? 'taken'))
    })

    // Another item while the picture of one is taken, and while its place is opened.
    await part('another item', async () => {
      for (const [when, call] of [["S.snapshot().shot === 'back'", 'picture'], ["S.snapshot().shot === 'back'", 'open']]) {
        const r = await during(p, { ...HELD, camera: 'back' }, when, "() => S.choose('crane')", call)
        assert.ok(r.early || OTHER.test(r.refused), `another item during ${call}: ${r.refused ?? r.answer.item.id}`)
        assert.deepEqual(await snap(p, 'item'), ['crane'])
        await run(p, 'camera.shot', 'full')
      }
    })

    // A file that does not come yet: what the user does meanwhile stays.
    const isModel = (u) => /\/models\//.test(u.pathname)
    for (const [what, does, stands, words] of [
      ['the agent was stopped', async () => { await run(p, 'camera.shot', 'portrait'); await p.keyboard.press('Escape') }, 'keeper', /The user stopped you/],
      ['another item was chosen', () => p.evaluate(() => window.__studio.choose('crane')), 'crane', OTHER],
      ['a note was begun', () => run(p, 'notes.open'), 'keeper', /The user is writing a note in this window/],
      ['a long job was begun', () => run(p, 'motion.scanAll'), 'keeper', /^"[^"]+" is running in this window/],
    ])
      await part('a file that comes after ' + what, async () => {
        await fresh()
        assert.equal(await run(p, 'agent.window', true), true)
        const asked = Promise.withResolvers(), comes = Promise.withResolvers()
        await p.route(isModel, async (route) => (asked.resolve(), await comes.promise, route.continue()))
        const call = ask('picture', { item: FILES.box })
        await asked.promise
        await does()
        // Whoever was stopped hears of it now, and the address is the user's again.
        const now = stands === 'keeper' && (await call)
        if (what.includes('stopped')) await p.waitForFunction(() => new URLSearchParams(location.search).get('shot') === 'portrait', null, { timeout: 5000 }).catch(() => assert.fail('the address does not follow the user'))
        comes.resolve()
        await p.waitForFunction((id) => window.__studio.characters.saved.probe(id)?.loaded, FILES.box)
        await p.evaluate(async () => { for (let i = 0; i < 20; i++) await new Promise(requestAnimationFrame) })
        assert.deepEqual(await snap(p, 'item'), [stands])
        assert.match((now || (await call)).error ?? 'taken', words)
        await p.unroute(isModel)
        await run(p, 'notes.close')
        for (const { id } of await p.evaluate(() => window.__studio.tasks.list())) await run(p, 'task.cancel', id)
        await run(p, 'agent.window', false)
      })

    // A clip that plays: the hand is in the picture, which says its frame, and the clip plays on. Meanwhile a save says so.
    await part('a clip that plays', async () => {
      await fresh()
      await agent(p, 'open', { item: 'keeper', workspace: 'animation', camera: 'full' })
      const off = []
      for (const wait of [80, 210, 340, 445, 485]) {
        await run(p, 'clip.play', 'HBR_H1')
        await p.waitForFunction(() => window.__studio.snapshot().run)
        await p.waitForTimeout(wait)
        // Drawing the exact pose must not seek the clock used for the clip's cues.
        const watch = await p.evaluateHandle(() => {
          const times = [], tick = () => {
            times.push(window.__studio.now().t)
            request = requestAnimationFrame(tick)
          }
          let request = requestAnimationFrame(tick)
          return () => (cancelAnimationFrame(request), times)
        })
        let answer, times
        try {
          answer = (await take(p, { camera: 'right_hand' })).answer
        } finally {
          times = await watch.evaluate((stop) => stop())
          await watch.dispose()
        }
        assert.ok(times.length && times.every((t, i) => !i || t >= times[i - 1]), 'the clock went backwards during a close-up')
        assert.deepEqual([answer.clip.playing, ...(await snap(p, 'run'))], [true, true], 'the clip does not play on')
        const want = (await take(p, { item: 'keeper', clip: 'HBR_H1', frame: answer.clip.frame, camera: 'right_hand' })).answer.spot
        off.push(hypot(...[3, 4, 5].map((i) => answer.spot[i] - want[i])))
      }
      assert.ok(max(...off) < 0.002, 'a hand of a clip that plays: the camera looks ' + off.map((x) => (x * 1000).toFixed(1) + ' mm') + ' beside it')
      say('theirs: a hand of a clip that plays, at most ' + (max(...off) * 1000).toFixed(1) + ' mm beside it')
    })
    // Paused by the user in the middle: it stays paused.
    await part('Pause meanwhile', async () => {
      await fresh()
      await run(p, 'clip.play', 'walk')
      await p.waitForFunction(() => window.__studio.snapshot().run)
      await rests(p)
      const paused = await during(p, { round: FOUR }, 'eye() > 0.3', "() => S.commands.run('play.toggle')")
      assert.deepEqual([paused.early, ...(await snap(p, 'clip', 'run'))], [false, 'walk', undefined], 'the clip plays on though the user paused it')
    })
    // With In place off the user's camera goes with a figure that walks, and never stands still: what they do in the middle ends
    // the picture all the same, and the view is theirs within a moment.
    await part('a figure that travels', async () => {
      const slow = [], TURNED = "(() => { const at = ({ eye, target }) => Math.atan2(eye[0] - target[0], eye[2] - target[2]), d = at(S.view()) - at(was); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) > 1 })()"
      for (const [what, does] of [['Play', "S.commands.run('play.toggle')"], ['another clip', "S.commands.run('clip.play', 'jog')"], ['a measure', "S.commands.run('motion.record')"]]) {
        await fresh()
        await run(p, 'play.still')
        assert.equal(await p.evaluate(() => window.__studio.timeline.still), false)
        if (what !== 'Play') await run(p, 'clip.play', 'walk')
        // Not by how far the eye went: the walk moves it before the camera is lent.
        const r = await during(p, { round: FOUR }, TURNED, `() => { window.acted = performance.now(); return ${does} }`)
        const ms = await p.evaluate(() => Math.round(performance.now() - window.acted))
        assert.deepEqual([r.early, OTHER.test(r.refused)], [false, true], `${what} in the middle: ${r.refused ?? 'taken'}`)
        if (ms > 1500) slow.push(`${what}: ${ms} ms`)
      }
      await run(p, 'play.still')
      assert.deepEqual(slow, [], 'the user has the camera of an agent for so long')
    })
    await part('a save meanwhile', async () => {
      await fresh()
      await run(p, 'clip.play', 'walk')
      await p.waitForFunction(() => window.__studio.snapshot().run)
      await rests(p)
      const runs = await during(p, { round: FOUR }, 'eye() > 0.3', "async () => { window.runs = new Set(); while (!over) window.runs.add(!!S.snapshot().run), await frames() }")
      assert.deepEqual([runs.refused, await p.evaluate(() => [...window.runs])], [undefined, [true]], 'a save, meanwhile, holds a clip that plays')
    })

    // While the camera turns by itself: a view that is asked for is taken from where it is, at once, and stays.
    await part('it turns', async () => {
      await fresh()
      const turns = () => p.evaluate(() => document.querySelector('#studio [data-cmd="camera.spin"]').getAttribute('aria-pressed'))
      for (const camera of ['back', 'left_hand', 'feet']) {
        await agent(p, 'open', { ...HELD, camera: 'full' })
        const still = (await take(p, { ...HELD, camera })).answer
        await agent(p, 'open', { ...HELD, camera: 'full' })
        await run(p, 'camera.spin')
        await p.waitForTimeout(400)
        const now = await take(p, { ...HELD, camera })
        assert.ok(apart(now.answer.spot, still.spot) < 0.01, `${camera} while it turns: ${apart(now.answer.spot, still.spot).toFixed(2)} m beside it`)
        assert.equal(await turns(), 'false', camera)
        assert.ok(apart(await rests(p), await view(p)) < 1e-5)
      }
      await run(p, 'camera.shot', 'full')
      await run(p, 'camera.spin')
      await take(p, {})
      assert.equal(await turns(), 'true', 'it turns on after a picture of no view in particular')
      await refused(p, { spot: [0, 0, 0, 0, 0, 0], camera: 'full' }, /./)
      assert.equal(await turns(), 'true', 'it turns on after a refusal')
      await run(p, 'camera.spin')
    })

    // An effect room opened in the middle: the clip plays on when the room is closed.
    await part('an effect room', async () => {
      await fresh()
      await agent(p, 'open', { ...HELD, camera: 'full' })
      await run(p, 'clip.play', 'walk')
      await p.waitForFunction(() => window.__studio.snapshot().run)
      await rests(p)
      const room = await during(p, { round: FOUR }, 'eye() > 0.3', "() => S.vfx.open('brush')")
      assert.deepEqual([room.early, OTHER.test(room.refused)], [false, true], 'an effect room in the middle: ' + (room.refused ?? 'taken'))
      await p.waitForFunction(() => window.__studio.vfx.room()?.id === 'brush')
      await run(p, 'ws.show', 'animation')
      await p.waitForFunction(() => !window.__studio.vfx.room())
      const clock = () => p.evaluate(() => window.__studio.now().t), then = await clock()
      await p.waitForFunction((t) => window.__studio.now().t !== t, then, { timeout: 5000 }).catch(() => assert.fail('the clip stands still after a room that was opened during a picture'))
    })

    // The page of the VFX library over the stage: opened in the middle, it stays.
    await part('the page of the library', async () => {
      await fresh()
      const over = () => p.evaluate(() => document.querySelector('#studio').dataset.main)
      await run(p, 'ws.show', 'library')
      await p.waitForFunction(() => document.querySelector('#studio').dataset.main === 'library')
      await rests(p)
      const page = await during(p, { round: FOUR }, "!document.querySelector('#studio').dataset.main && eye() > 0.3", "() => S.commands.run('lib.grid')")
      assert.deepEqual([page.early, await over()], [false, 'library'], 'the page of the library went away again')
      await run(p, 'ws.show', 'animation')
      const away = await during(p, { round: FOUR }, 'eye() > 0.3', "() => S.commands.run('ws.show', 'library')")
      assert.match(away.refused ?? 'taken', OTHER, 'another workspace in the middle')
      await p.waitForFunction(() => document.querySelector('#studio').dataset.main === 'library', null, { timeout: 5000 }).catch(() => assert.fail('the page of another workspace went away again'))
    })

    // A clip that has run out with Loop off, for a picture and after it.
    await part('a clip that has run out', async () => {
      await fresh()
      const ended = () => p.waitForFunction(() => { const { timeline: t } = window.__studio, n = t.at(); return !t.stopped && n.name === 'HBR_H1' && n.t === n.dur && window.__studio.now().name !== n.name })
      await run(p, 'play.loop')
      await run(p, 'clip.play', 'HBR_H1')
      await ended()
      const last = await agent(p, 'picture', { round: [0, 90] })
      assert.equal(last.refused, undefined, 'a clip that has run out')
      await take(p, {})
      await ended()
      await run(p, 'play.toggle')
      await p.waitForFunction(() => window.__studio.now().name === 'HBR_H1', null, { timeout: 3000 }).catch(() => assert.fail('Play does nothing after a picture of a clip that had run out'))
      await run(p, 'play.loop')
    })

    // A mouse button held since before the picture: the camera follows the hand afterwards, from the user's view.
    await part('a held button', async () => {
      await fresh()
      await agent(p, 'open', { ...HELD, camera: 'full' })
      await rests(p)
      const [x, y] = await p.evaluate(() => { const r = document.querySelector('canvas[data-ready]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }), turned = () => p.evaluate(() => window.__studio.snapshot().cam[0]), yaw = await turned()
      await p.mouse.move(x, y)
      await p.mouse.down()
      const drag = during(p, { round: FOUR }, 'eye() > 0.3', '() => 0')
      await p.waitForFunction((x) => Math.abs(window.__studio.view().eye[0] - x) > 0.3, (await view(p))[0]).catch(() => {})
      assert.equal((await drag).refused, undefined)
      await p.mouse.move(x + 50, y)
      assert.ok(abs(near0(yaw - 50 * 0.008 - (await turned()))) < 0.01, `a button held over a picture: the camera turned ${near0((await turned()) - yaw).toFixed(2)} rad`)
      await p.mouse.up()
    })

    // The camera moved during a picture from a spot: that is no picture from there.
    await part('a spot', async () => {
      await fresh()
      await agent(p, 'open', { ...HELD, camera: 'back' })
      const { spot } = (await take(p, { ...HELD, camera: 'back' })).answer
      await agent(p, 'open', { ...HELD, camera: 'full' })
      await rests(p)
      const moved = await during(p, { spot }, 'eye() > 0.3', "() => S.commands.run('camera.left')")
      assert.deepEqual([moved.early, moved.refused], [false, 'The view was changed while the picture was taken. Take it again.'], 'moved away from the spot: ' + moved.answer?.view)
    })

    await p.close()
    assert.deepEqual(bad, [])
    say('theirs: another item, clip, room, page and view meanwhile; files that come too late; what plays, turns and is held goes on')
  }

  if (wants('private')) {
    // Magenta is in the files the user keeps to themself and nowhere else. Each frame of the stage is read as it is drawn, with
    // the item the Studio names in it. A program is linked a third of a second after it was asked for, as those of a large model
    // are, and none while `window.links` is off.
    const slowly = () => {
      const gl = WebGL2RenderingContext.prototype, link = gl.linkProgram, ask = gl.getProgramParameter, since = new WeakMap(), READY = 0x91b1
      gl.linkProgram = function (p) { since.set(p, performance.now()); return link.call(this, p) }
      gl.getProgramParameter = function (p, what) { return what === READY && (!window.links || performance.now() - since.get(p) < 300) ? false : ask.call(this, p, what) }
      const small = Object.assign(document.createElement('canvas'), { width: 64, height: 36 }), g = small.getContext('2d', { willReadFrequently: true })
      const magenta = (from) => {
        g.clearRect(0, 0, 64, 36)
        g.drawImage(from, 0, 0, 64, 36)
        const d = g.getImageData(0, 0, 64, 36).data
        let n = 0
        for (let i = 0; i < d.length; i += 4) n += d[i] > 120 && d[i + 2] > 120 && d[i + 1] < 0.6 * Math.min(d[i], d[i + 2])
        return n
      }
      const inPicture = async (src) => magenta(await createImageBitmap(await (await fetch(src)).blob()))
      Object.assign(window, { inPicture, frames: [], links: true })
      window.__THREE_DEVTOOLS__ = new EventTarget()
      window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail: d }) => {
        if (!d.info || !d.domElement) return
        const draw = d.render
        d.render = function () {
          const out = draw.apply(this, arguments)
          if (d.getRenderTarget() === null && d.domElement.dataset.ready !== undefined && window.__studio?.snapshot) window.frames.push([window.__studio.snapshot().item, magenta(d.domElement)])
          return out
        }
      })
      /** `asks` for an item, and once its programs are asked for does `then`; they are not linked before that is done. */
      window.whileItLinks = async (asks, then) => {
        const was = window.__links
        window.links = false
        const comes = asks().catch((e) => e.message)
        while (window.__links === was) await new Promise(requestAnimationFrame)
        const got = await then()
        window.links = true
        return [got, await comes]
      }
    }
    const KEPT = [FILES.secret, FILES.secretVRM], BOX = 'ws=character&item=' + encodeURIComponent(FILES.box)
    // The crane is drawn by the project, which gives no numbers of it and so has no card.
    const shown = (p, id) => p.waitForFunction((id) => window.__studio.snapshot().item === id && (id === 'crane' || window.__studio.characters.model().meshes > 0), id)
    const p = await open(BOX, undefined, slowly)
    /** How many frames each item had, how many of them with magenta in it, and the most of it. */
    const seen = () => p.evaluate(() => Object.entries(Object.groupBy(window.frames.splice(0), ([item]) => item)).map(([item, all]) => ({ item, frames: all.length, with: all.filter(([, n]) => n).length, most: Math.max(...all.map(([, n]) => n)) })))
    const none = async (when) => assert.deepEqual((await seen()).filter((x) => x.with && !KEPT.includes(x.item)), [], when + ': frames of one item show a model the user keeps to themself')
    await shown(p, FILES.box)
    await rests(p)
    await seen()
    // The user chooses a .glb of theirs while a public one stands there, and an agent takes pictures until it is ready.
    const [said] = await p.evaluate((id) => window.whileItLinks(() => window.__studio.choose(id), async () => {
      const all = []
      for (const args of [{}, { camera: 'full' }, { round: [0, 180] }]) {
        const { picture, answer } = await window.__studio.agent({ does: 'picture', args })
        all.push([answer.item.id, await window.inPicture('data:image/jpeg;base64,' + picture)])
      }
      return all
    }), FILES.secret)
    assert.deepEqual(said, Array(3).fill([FILES.box, 0]), 'an agent gets the model the user keeps to themself under the name of the public one')
    await none('a .glb over another')
    // Once it is the item it does show, or nothing here would be seen.
    await shown(p, FILES.secret)
    await rests(p)
    assert.ok((await seen()).at(-1).most > 100, 'the model that is looked for is not seen when it is the item')
    // From one stand to the next, there and back: the .glb files share one; a VRM, the keeper, the crane and the weapon have their own.
    for (const id of [FILES.box, FILES.secretVRM, 'keeper', FILES.secret, 'crane', FILES.secretVRM, 'w:boathook', FILES.secret, FILES.box]) {
      await p.evaluate((id) => window.__studio.choose(id), id)
      await shown(p, id)
      if (id === 'crane' || KEPT.includes(id)) await rests(p)
      // Its card is taken once it has stood there for a second.
      else await p.waitForFunction((id) => document.querySelector(`#studio [data-item="${id}"] img`)?.src, id)
      await none('on the way to ' + id)
    }
    const cards = await p.evaluate(() => Promise.all(JSON.parse(Object.entries(localStorage).find(([k]) => k.endsWith('vesper_studio_item_pictures_v1'))[1]).map(async ([id, src]) => [id, await window.inPicture(src)])))
    assert.deepEqual(cards.filter(([id, n]) => n && !KEPT.includes(id)), [], 'the card of an item shows a model the user keeps to themself')
    assert.ok(cards.length > 3)
    await p.close()
    // An agent asks for a .glb while another item stands there, and the user goes on to one that is ready: that one stays.
    const q = await open(BOX, undefined, slowly)
    await shown(q, FILES.box)
    await rests(q)
    const alone = await looks(q, (await take(q, {})).picture)
    await q.evaluate(() => window.__studio.choose('keeper'))
    await shown(q, 'keeper')
    const [, went] = await q.evaluate(([item, box]) => window.whileItLinks(() => window.__studio.agent({ does: 'open', args: { item } }), () => window.__studio.choose(box)), [FILES.secret, FILES.box])
    assert.match(String(went), /The user went to another place/)
    await rests(q)
    const { picture, answer } = await take(q, {})
    keep('private-user', picture)
    assert.equal(answer.item.id, FILES.box)
    assert.ok(differs(await looks(q, picture), alone) < 1.5, `the model the user went on to is not on the stage: ${differs(await looks(q, picture), alone).toFixed(1)} beside it`)
    await q.close()
    say('private: no frame, picture or card of an item shows another model, one that is being made ready least of all')
  }

  if (wants('beside')) {
    // The card of an item that has none yet, while an agent takes one picture from several sides after another.
    const card = async (meanwhile) => {
      const p = await open('ws=character&item=keeper'), src = () => document.querySelector('#studio [data-item="keeper"] img')?.src
      if (meanwhile) await p.evaluate(async () => { for (const end = Date.now() + 8000; Date.now() < end && !document.querySelector('#studio [data-item="keeper"] img'); ) await window.__studio.agent({ does: 'picture', args: { round: [180, 90, 270, 180] } }) })
      const taken = await (await p.waitForFunction(src)).jsonValue(), picture = await looks(p, taken.split(',')[1])
      keep('card-' + (meanwhile ? 'meanwhile' : 'alone'), taken.split(',')[1])
      await p.close()
      return picture
    }
    const off = differs(await card(true), await card(false))
    say(`beside: the card is ${off.toFixed(1)} beside the one without an agent`)
    assert.ok(off < 2, `the card of an item was taken from an agent's camera: ${off.toFixed(1)} beside it`)

    // The user captures the picture (P) in the middle: it is their view, in their look, and the agent asks again.
    const p = await open(WALK), HAS = 'eye() > 0.3', OTHER = /^The view was changed while the picture was taken/
    const shot = async () => looks(p, readFileSync(join(process.env.STUDIO_QA_DIR, (await p.evaluate(() => window.__shot)).file.split('/qa/').at(-1))).toString('base64'))
    const P = 'async () => { window.__shot = await S.commands.run("qa.shot") }'
    await rests(p)
    await p.evaluate(async () => { window.__shot = await window.__studio.commands.run('qa.shot') })
    const mine = await shot()
    for (const args of [{ round: FOUR }, { round: FOUR, show: 'clay' }]) {
      const r = await during(p, args, HAS, P), got = differs(await shot(), mine)
      assert.ok(!r.early && got < 0.5, `a capture during ${JSON.stringify(args)} is ${got.toFixed(2)} beside the user's view`)
      assert.match(r.refused ?? 'taken', OTHER)
    }

    // The user attaches a clip while the one that plays is held for a picture. Going on to another item takes it off, and the
    // clock it stopped runs again.
    const nod = tracksGlb('nod', ['Hips', 'Head'].map((bone) => ({ name: bone + '.quaternion', times: [0, 0.5, 1], values: [0, 0, 0, 1, 0.1, 0, 0, 0.995, 0, 0, 0, 1] })))
    await p.evaluate(async (file) => void (window.__nod = (await window.__studio.inspect.load(new File([Uint8Array.from(file)], 'nod.glb')))[0]), [...nod])
    await run(p, 'clip.play', 'walk')
    await p.waitForFunction(() => window.__studio.snapshot().run)
    await rests(p)
    const r = await during(p, { round: FOUR }, HAS, '() => { window.__on = S.inspect.attach(window.__nod).ok }')
    assert.deepEqual([r.early, await p.evaluate(() => window.__on), OTHER.test(r.refused)], [false, true, true], 'a clip attached in the middle: ' + (r.refused ?? 'taken'))
    await p.evaluate(() => window.__studio.choose('crane'))
    await p.waitForFunction(() => !window.__studio.inspect.attached())
    assert.equal(await p.evaluate(() => window.__studio.vfx.gameRate()), 1, 'the clock stands still after a clip that was attached during a picture')
    await p.close()
    say('beside: the card of an item, a capture and an attached clip are the user\'s while an agent looks')
  }

  if (wants('spot')) {
    const p = await open(WALK), small = await open('ws=character&item=crane', { width: 900, height: 900 })
    for (const [how, go, more] of [
      ['the whole body', () => run(p, 'camera.shot', 'full'), {}],
      ['a hand', () => {}, { camera: 'left_hand' }],
      ['from above', () => run(p, 'camera.from.above'), {}],
      ['moved and turned', async () => { await run(p, 'camera.shot', 'full'); for (const id of ['camera.left', 'camera.up', 'camera.closer', 'camera.move.left', 'camera.move.up']) await run(p, id) }, { ground: 'dark' }],
    ]) {
      await go()
      await rests(p)
      const first = await take(p, { ...HELD, ...more }), { spot } = first.answer, was = await view(p), picture = await looks(p, first.picture)
      assert.equal(spot.length, 6)
      await take(p, { item: 'crane' })
      await take(p, { item: 'keeper', clip: 'idle', camera: 'back' })
      const again = await take(p, { ...HELD, spot, ...(more.ground && { ground: more.ground }) })
      assert.ok(apart(await view(p), was) < 1e-3, `${how}: ${apart(await view(p), was) * 1000} mm beside it`)
      assert.ok(apart(again.answer.spot, spot) < 1e-3)
      assert.match(again.answer.view, /, from the spot that was given$/)
      assert.ok(differs(await looks(p, again.picture), picture) < 1.5, `${how}: another picture, ${differs(await looks(p, again.picture), picture)}`)
      // A window of another size that shows something else.
      await take(small, { item: 'crane', camera: 'portrait' })
      await take(small, { ...HELD, spot })
      assert.ok(apart(await view(small), was) < 1e-3, `${how}, in another window: ${apart(await view(small), was) * 1000} mm beside it`)
    }
    // A fighter whose dummy is out in one of them.
    await run(small, 'camera.shot', 'full')
    const { spot } = (await take(small, { item: 'crane', camera: 'portrait' })).answer, was = await view(small)
    await agent(p, 'open', { item: 'crane' })
    await run(p, 'fx.dummy', true)
    await p.waitForTimeout(300)
    await take(p, { item: 'crane', spot })
    assert.ok(apart(await view(p), was) < 1e-3, `beside the dummy: ${apart(await view(p), was) * 1000} mm`)
    // A weapon its turntable has turned meanwhile: the camera goes round with it, and its hook looks as it did, but for the
    // light, which is the room's.
    {
      const BOATHOOK = { item: 'w:boathook' }
      const side = () => p.evaluate(() => { const { eye, target } = window.__studio.view(); return ((Math.atan2(eye[0] - target[0], eye[2] - target[2]) - window.__studio.weapon().turned) * 180) / Math.PI })
      const hook = async ({ picture }) => { const { width, height } = await looks(p, picture); return looks(p, picture, [width * 0.44, height * 0.07, width * 0.12, height * 0.11]) }
      const behind = await take(p, { ...BOATHOOK, camera: 'back' })
      // A picture may be a millimetre before the camera has come to rest: the side is read of one that was taken at rest.
      await take(p, { ...BOATHOOK, camera: 'full' })
      await rests(p)
      const still = await take(p, { ...BOATHOOK, camera: 'full' }), was = await side()
      await run(p, 'camera.spin')
      await p.waitForTimeout(2500)
      await run(p, 'camera.spin')
      assert.ok(beside(await side(), was) > 10, 'the turntable stands still')
      const turned = await take(p, { ...BOATHOOK, spot: still.answer.spot }), [then, now, other] = await Promise.all([still, turned, behind].map(hook))
      keep('weapon', still.picture), keep('weapon-turned', turned.picture)
      assert.ok(beside(await side(), was) < 0.01 && apart(turned.answer.spot, still.answer.spot) < 1e-3, `the spot of a weapon that was turned: ${beside(await side(), was)} degrees beside it`)
      assert.equal(turned.answer.view.split(',')[0], still.answer.view.split(',')[0])
      assert.ok(differs(now, then) < 0.5 * differs(other, then), `the hook of a turned weapon: ${differs(now, then).toFixed(2)} off, from behind ${differs(other, then).toFixed(2)}`)
      for (const s of (await take(p, { ...BOATHOOK, round: FOUR })).answer.sides) assert.ok(beside(round(s.spot), s.degrees) < 0.5, `the boathook, turned, from ${s.degrees}: ${round(s.spot)}`)
    }
    // A move at a step has a spot as well, to look at it again after a repair.
    const RAISED = { item: 'crane', move: 'raise', step: 20 }, raised = await take(p, { ...RAISED, camera: 'back' })
    await take(p, { ...HELD, camera: 'portrait' })
    const raisedAgain = await take(p, { ...RAISED, spot: raised.answer.spot })
    assert.deepEqual([raisedAgain.answer.move, apart(raisedAgain.answer.spot, raised.answer.spot) < 1e-3], [{ id: 'raise', step: 20 }, true])
    assert.ok(differs(await looks(p, raisedAgain.picture), await looks(p, raised.picture)) < 1.5, 'the spot of a move: another picture')
    // Several moments from one place say it once.
    const many = (await take(p, { item: 'keeper', clip: 'walk', frames: [0, 10, 20], camera: 'full' })).answer
    assert.deepEqual([many.spot.length, many.moments], [6, [{ frame: 0 }, { frame: 10 }, { frame: 20 }]])
    await refused(p, { ...HELD, spot, camera: 'full' }, /"spot" does not go with "camera"/)
    await p.close()
    await small.close()
    say('spot: the same eye and target after other items, in a window of another size, beside the dummy')
  }

  if (wants('note')) {
    const p = await open(WALK + '&arena=neutral-grid:dark')
    for (const id of ['camera.left', 'camera.up', 'camera.closer']) await run(p, id)
    const was = await rests(p), before = await p.evaluate(() => window.__studio.snapshot())
    const write = async (words) => {
      await run(p, 'notes.open')
      await p.locator('[data-dialog="note"] textarea').fill(words)
      await run(p, 'notes.save')
      await p.waitForFunction((words) => !window.__studio.notes.writing && window.__studio.notes.notes.some((n) => n.text === words), words)
      return p.evaluate((words) => window.__studio.notes.notes.find((n) => n.text === words).id, words)
    }
    const id = await write('the hand here')
    await agent(p, 'open', { item: 'crane', camera: 'portrait', ground: 'light' })
    const other = await open('ws=character&item=crane', { width: 1590, height: 990 })
    for (const w of [p, other]) {
      const { answer, picture } = await take(w, { note: id }), now = await w.evaluate(() => window.__studio.snapshot())
      keep('note', picture)
      assert.deepEqual([answer.note, answer.gone, answer.item.id, answer.clip.name, answer.clip.frame, answer.clip.playing, answer.ground], [id, undefined, 'keeper', 'walk', Math.round(before.t * before.fps), false, 'dark'])
      assert.deepEqual([now.shot, now.cam, now.near], [before.shot, before.cam, before.near], 'the camera of the note')
      if (w === p) assert.ok(apart(await view(w), was) < 0.01, `the camera is ${apart(await view(w), was)} m beside the note's`)
    }
    // What it was written on and is no more; and one of a clip that is shorter now.
    const store = (change) => p.evaluate(async ([id, change]) => { const all = window.__studio.notes.notes, n = structuredClone(all.find((x) => x.id === id)); return { n, ...change } }, [id, change])
    const { notesStore } = await import('../apps/api/notes.ts'), { n } = await store({})
    const notes = notesStore(installed, true, process.env.AAA_HOME), add = async (more) => { const it = { ...n, shot: undefined, ...more }; await notes.change((all) => void all.push(it)); return it.id }
    const gone = await take(p, { note: await add({ id: 'n20260101-000000-aaa', clip: 'waltz', state: { ...n.state, clip: 'waltz', held: { 'none|uNone': 1 } } }) })
    assert.deepEqual(gone.answer.gone, ['the clip "waltz"', 'the held shader values'])
    const short = await take(p, { note: await add({ id: 'n20260101-000000-aab', frame: 900, t: 15, state: { ...n.state, t: 15 } }) })
    assert.deepEqual(short.answer.gone, ['frame 900 of the clip'])
    // One an agent wrote has the item and the frame alone.
    const { state: _, camera: __, vfx: ___, backdrop: ____, ...bare } = n
    await run(p, 'camera.shot', 'portrait')
    const plain = await take(p, { note: await add({ ...bare, state: undefined, camera: undefined, vfx: undefined, backdrop: undefined, t: undefined, id: 'n20260101-000000-aac', frame: 12, fps: 60 }) })
    assert.deepEqual([plain.answer.clip.frame, plain.answer.camera, plain.answer.gone], [12, 'full', undefined])
    const here = await rests(p)
    await refused(p, { note: await add({ id: 'n20260101-000000-aad', item: 'gone', itemName: 'Old crate', state: { ...n.state, item: 'gone' } }) }, /about "Old crate" \(gone\), which is not in the project any more/)
    await refused(p, { note: await add({ id: 'n20260101-000000-aae', state: { ...n.state, ws: 'arena' } }) }, /written in the Training room, where only the user plays/)
    await refused(p, { note: await add({ id: 'n20260101-000000-aaf', state: { ...n.state, ws: 'charakuru' } }) }, /written in the Character workshop/)
    await refused(p, { note: id, clip: 'idle' }, /"note" does not go with "clip"/)
    assert.ok(apart(await rests(p), here) < 1e-5, 'a refused note moved the camera')
    // How they played, their settings and their panels then are no part of the place.
    const LIKED = { speed: 0.25, loop: false, still: false, bloom: false, q: '75', seed: 7, tab: 'rig', dock: 'performance' }, liked = (w) => w.evaluate((keys) => { const s = window.__studio.snapshot(); return keys.map((k) => [k, s[k]]) }, Object.keys(LIKED))
    const set = await add({ id: 'n20260101-000000-aag', state: { ...n.state, ...LIKED } }), large = await looks(other, (await take(other, HELD)).picture)
    for (const w of [p, other]) {
      const had = await liked(w), r = await take(w, { note: set })
      assert.deepEqual([await liked(w), r.answer.gone], [had, undefined], 'the picture of a note changed how the window is set')
      if (w === other) assert.deepEqual((({ width, height }) => [width, height])(await looks(w, r.picture)), [large.width, large.height], 'the picture of a note is of another size')
    }
    // Values held in the Shader tab: a browser of the agent's own shows those of the note. In the user's window theirs stay, held
    // or not, and the answer says so; also while agents may only look at the project.
    const value = (w) => w.evaluate(() => window.__studio.snapshot().held ?? null), hold = (w, v) => w.evaluate((v) => {
      const { shader } = window.__studio, m = shader.scan().find((e) => e.uniforms.some((u) => u.kind === 'number'))
      shader.hold(m.key, m.uniforms.find((u) => u.kind === 'number').name, v)
      return window.__studio.snapshot().held
    }, v)
    const then = await hold(p, 0.25), withHeld = await add({ id: 'n20260101-000000-aah', state: { ...n.state, held: then } })
    assert.deepEqual([(await take(other, { note: withHeld })).answer.gone, await value(other)], [undefined, then], 'the held values of a note in a hidden browser')
    assert.equal(await run(p, 'agent.window', true), true)
    assert.equal((await ask('picture', { note: withHeld })).answer.gone, undefined, 'the user holds the values of the note')
    const now = await hold(p, 0.75), unsaved = (await ask('state', {})).answer.unsaved
    assert.match((await ask('run', { command: 'shader.releaseAll' })).error ?? 'done', /they let agents only look at this project/)
    const OWN = /^the held shader values \(this window keeps its own/
    let r = await ask('picture', { note: withHeld })
    assert.deepEqual([await value(p), (await ask('state', {})).answer.unsaved], [now, unsaved], 'the picture of a note took the place of the values the user holds')
    assert.ok(r.answer.gone.length === 1 && OWN.test(r.answer.gone[0]), JSON.stringify(r.answer.gone))
    await run(p, 'shader.releaseAll')
    r = await ask('picture', { note: withHeld })
    assert.deepEqual([await value(p), (await ask('state', {})).answer.unsaved, r.answer.gone.length], [null, [], 1], 'the picture of a note left values held in the user\'s window')
    // Parts that were hidden: the same, and a note from before there were any is of the whole model.
    const parts = (w) => w.evaluate(() => window.__studio.snapshot().hide ?? null), [coat, skin] = await p.evaluate(() => window.__studio.characters.model().materials.map((m) => m.id))
    const without = await add({ id: 'n20260101-000000-aaj', state: { ...n.state, hide: [coat] } })
    assert.deepEqual([(await take(other, { note: without })).answer.gone, await parts(other)], [undefined, [coat]], 'the hidden parts of a note in a hidden browser')
    await take(other, { note: id })
    assert.equal(await parts(other), null, 'a note of the whole model shows half of it')
    const HID = /^the parts that were hidden \(this window keeps its own/
    for (const [mine, note, gone] of [[null, without, 1], [skin, without, 1], [skin, id, 1], [coat, without, 0]]) {
      await run(p, 'parts.all').catch(() => {})
      if (mine) await run(p, 'parts.toggle', mine)
      const told = (await ask('picture', { note })).answer
      assert.deepEqual([(told.gone ?? []).filter((g) => HID.test(g)).length, await parts(p), !!told.away], [gone, mine && [mine], !!mine], `the user hides ${mine}, the note ${note}`)
    }
    await run(p, 'parts.all')
    // A drawing in an effect room, which only this window has: a note from that room would open it without it.
    const inBrush = await add({ id: 'n20260101-000000-aai', clip: undefined, state: { v: 2, ws: 'library', item: 'keeper', room: { id: 'brush', state: null } } }), painted = () => p.evaluate(() => window.__studio.vfx.pad())
    await run(p, 'ui.show', 'ws:library')
    await p.evaluate(() => window.__studio.vfx.open('brush'))
    await p.evaluate(() => document.querySelectorAll('#studio [data-hook="room-panel"] details').forEach((d) => (d.open = true)))
    await inRoom(p).stroke(0.3, 0.12, 0.9, 0.12)
    await p.waitForFunction(() => window.__studio.vfx.pad().changes > 0)
    const { hash } = await painted()
    assert.match((await ask('picture', { note: inBrush })).error ?? 'taken', /written in an effect room.*only this window has.*"hidden"/)
    assert.equal((await painted()).hash, hash, 'the drawing is gone from the room')
    await ask('picture', HELD)
    assert.match((await ask('picture', { note: inBrush })).error ?? 'taken', /only this window has/)
    await p.evaluate(() => window.__studio.vfx.open('brush'))
    assert.equal((await painted()).hash, hash, 'the drawing is gone from a room that was left')
    await p.close()
    await other.close()
    say('note: its place in two windows, what is gone by name, one from an agent; what the user holds, drew and set stays')
  }

  if (wants('show')) {
    const p = await open(WALK + '&cam=0.31,0.15,1&near=0.31,1.12,0.2,0.9')
    await rests(p)
    const mode = () => p.evaluate(() => { const { mode, bone } = window.__studio.snapshot(); return [window.__studio.rig.mode(), mode, bone] })
    const set = async (m, bone) => { await p.evaluate(([m, bone]) => (bone ? window.__studio.rig.weight(true, bone) : window.__studio.rig.mode(m), window.__studio.rig.ready()), [m, bone]); await p.waitForTimeout(100) }
    const got = async (args, w = p) => { const r = await take(w, args); return { ...(await looks(w, r.picture)), drawn: r.answer.drawn, answer: r.answer } }
    const alike = (a, b, what) => assert.ok(differs(a, b) < 0.5, `${what}: not the same picture, ${differs(a, b).toFixed(2)}`), other = (a, b, what) => assert.ok(differs(a, b) > 1, `${what}: the same picture, ${differs(a, b).toFixed(2)}`)
    // As the user sees each mode, which the picture names without being asked.
    const user = {}
    for (const [m, bone, words] of [['base'], ['clay', undefined, 'in clay'], ['wire', undefined, 'as a wireframe'], ['segment', undefined, 'in the colours of the bones that lead it'], ['weight', 'Head', 'in the weights of the bone Head']]) {
      await set(m, bone)
      user[m] = await got({})
      assert.equal(user[m].drawn, words, m)
      assert.equal((await agent(p, 'state')).answer.drawn, words, m)
      if (m !== 'base') other(user[m], user.base, m)
    }
    // For one picture: what is told meanwhile is the user's mode, and so is what stands there afterwards.
    await p.evaluate(() => {
      window.told = new Set()
      window.stood = new Set()
      const look = () => {
        const S = window.__studio, { mode, bone } = S.snapshot()
        window.told.add(JSON.stringify([mode, bone, S.link()]))
        window.stood.add(S.rig.mode())
        window.on = requestAnimationFrame(look)
      }
      window.watch = (on) => { if (!on) return cancelAnimationFrame(window.on), [window.told.size, [...window.stood].sort()]; window.told.clear(), window.stood.clear(), look() }
    })
    const MODES = { clay: 'clay', wireframe: 'wire', original: 'base' }
    for (const [m, bone] of [['weight', 'Head'], ['clay'], ['base']]) {
      await set(m, bone)
      const was = await mode()
      for (const [show, drawn] of Object.entries(MODES)) {
        await p.evaluate(() => window.watch(true))
        const one = await got({ show })
        assert.deepEqual(await p.evaluate(() => window.watch(false)), [1, [...new Set([m, drawn])].sort()], `${show}, for a user in ${m}`)
        alike(one, user[drawn], `${show}, for a user in ${m}`)
        assert.deepEqual([one.drawn, await mode()], [user[drawn].drawn, was], `${show}, for a user in ${m}`)
      }
      await p.waitForTimeout(100)
      alike(await got({}), user[m], `the user's ${m} after the agent's pictures`)
    }
    // With the rest of a picture.
    const four = await take(p, { ...HELD, show: 'clay', round: [0, 180] }), plain = await take(p, { ...HELD, round: [0, 180] })
    keep('show-round', four.picture)
    const [clays, plains] = [await cells(p, four), await cells(p, plain)]
    for (const i of [0, 1]) other(clays[i], plains[i], 'side ' + i)
    assert.deepEqual([four.answer.drawn, plain.answer.drawn], ['in clay', undefined])
    const several = await take(p, { item: 'keeper', clip: 'walk', frames: [0, 24], show: 'wireframe' })
    keep('show-frames', several.picture)
    assert.deepEqual([several.answer.moments.length, several.answer.drawn], [2, 'as a wireframe'])
    const from = await take(p, { ...HELD, camera: 'left_hand' }), again = await take(p, { ...HELD, spot: from.answer.spot, show: 'clay' })
    assert.ok(apart(again.answer.spot, from.answer.spot) < 1e-3 && again.answer.drawn === 'in clay', 'clay from the spot of an earlier picture')
    // The user types a number on the Rig tab meanwhile: the box stays, and so does what they have typed.
    await run(p, 'ui.show', 'tab:rig')
    await p.evaluate(() => document.querySelectorAll('#studio [data-pane="rig"] details').forEach((d) => (d.open = true)))
    const row = p.locator('#studio [data-pane="rig"] details [data-mesh]:has([data-shape])').first(), box = row.locator('input[type="number"]')
    const blink = await row.evaluate((e) => ({ mesh: e.dataset.mesh, name: e.querySelector('[data-shape]').dataset.shape }))
    await box.fill('')
    await box.pressSequentially('0.6')
    await take(p, { show: 'clay' })
    await p.keyboard.type('2')
    await p.keyboard.press('Enter')
    assert.equal(await box.inputValue(), '0.62', 'a number typed while an agent took a picture')
    await run(p, 'rig.release', blink)
    // An error in the middle; a mode, a note and another item of the user's in the middle.
    await set('segment')
    const own = await mode()
    const broken = await p.evaluate(async () => {
      const own = CanvasRenderingContext2D.prototype.fillText
      CanvasRenderingContext2D.prototype.fillText = () => { throw Error('no words') }
      try {
        return await window.__studio.agent({ does: 'picture', args: { round: [0, 90], show: 'clay' } }).then(() => 'taken', (e) => e.message)
      } finally {
        CanvasRenderingContext2D.prototype.fillText = own
      }
    })
    assert.deepEqual([broken, await mode()], ['no words', own])
    const meanwhile = async (does) => {
      const all = agent(p, 'picture', { round: [0, 90, 270, 180], show: 'clay' }).catch((e) => ({ refused: e.message }))
      await p.waitForFunction(() => window.__studio.rig.mode() === 'clay')
      await does()
      return (await all).refused ?? 'taken'
    }
    assert.match(await meanwhile(() => p.evaluate(() => void window.__studio.rig.mode('wire'))), /The view was changed while the picture was taken/)
    assert.deepEqual(await mode(), ['wire', 'wire', undefined], 'the mode the user chose in the middle')
    await set('base')
    assert.match(await meanwhile(() => run(p, 'notes.open')), /The user is writing a note in this window/)
    await p.locator('[data-dialog="note"] textarea').fill('in my own look')
    await run(p, 'notes.save')
    await p.waitForFunction(() => !window.__studio.notes.writing && window.__studio.notes.notes.some((n) => n.text === 'in my own look'))
    const note = await p.evaluate(() => window.__studio.notes.notes.find((n) => n.text === 'in my own look'))
    assert.deepEqual([note.state.mode, await mode()], [undefined, ['base', undefined, undefined]], 'a note begun in the middle')
    alike(await looks(p, readFileSync(join(process.env.STUDIO_NOTES_DIR, note.shot)).toString('base64')), await looks(p, (await take(p, { note: note.id })).picture), 'the picture of a note begun in the middle')
    assert.match(await meanwhile(() => p.evaluate(() => window.__studio.choose('w:boathook'))), /The view was changed while the picture was taken/)
    assert.equal((await mode())[0], 'base', 'another item in the middle')
    // A note's place in the mode it was written in, whatever is on now; and that is on again afterwards.
    await agent(p, 'open', HELD)
    await set('weight', 'Head')
    await run(p, 'notes.open')
    await p.locator('[data-dialog="note"] textarea').fill('its neck')
    await run(p, 'notes.save')
    await p.waitForFunction(() => !window.__studio.notes.writing && window.__studio.notes.notes.some((n) => n.text === 'its neck'))
    const neck = await p.evaluate(() => window.__studio.notes.notes.find((n) => n.text === 'its neck').id)
    await set('clay')
    assert.deepEqual([(await got({ note: neck })).drawn, (await got({ note: note.id })).drawn, await mode()], ['in the weights of the bone Head', undefined, ['clay', 'clay', undefined]])
    // What cannot be drawn so; Clay waits on for the next item. And what is no look at all.
    await refused(p, { item: 'crane', show: 'wireframe' }, /^crane can only be shown in its own look here: leave "show" out\./)
    assert.deepEqual([(await got({ item: 'crane' })).drawn, (await got({ item: 'crane', show: 'original' })).drawn, await mode()], [undefined, undefined, ['clay', undefined, undefined]])
    await refused(p, { ...HELD, show: 'marble' }, /^"show" is one of "original", "clay", "wireframe"\.$/)
    await refused(p, { note: neck, show: 'clay' }, /"note" does not go with "show"/)
    // Whatever the user does in the middle is what they have afterwards, and no picture shows two looks.
    const middle = async (args, does) => {
      const at = await view(p), all = agent(p, 'picture', { round: [90, 180, 270, 45], ...args })
      await p.waitForFunction((at) => { const { eye } = window.__studio.view(); return Math.hypot(eye[0] - at[0], eye[1] - at[1], eye[2] - at[2]) > 0.3 }, at)
      await does()
      return (await all).refused ?? 'taken'
    }
    const CHANGED = /^The view was changed while the picture was taken/, theirs = (m) => () => run(p, 'rig.mode', m)
    for (const [m, bone, show, after] of [['weight', 'Head', 'clay', 'base'], ['wire', undefined, 'original', 'base'], ['clay', undefined, 'wireframe', 'clay']]) {
      await agent(p, 'open', HELD)
      await set(m, bone)
      assert.match(await middle({ show }, () => p.evaluate((id) => window.__studio.choose(id), FILES.VRM)), CHANGED)
      await p.waitForTimeout(400)
      assert.deepEqual([(await mode())[0], (await agent(p, 'state')).answer.drawn], [after, after === 'clay' ? 'in clay' : undefined], `another item for a user in ${m}, while ${show} was lent`)
    }
    await agent(p, 'open', HELD)
    for (const [m, show, to] of [['clay', 'clay', 'base'], ['base', 'original', 'clay'], ['clay', undefined, 'base'], ['base', 'clay', 'clay'], ['weight', 'clay', 'clay']]) {
      await set(m, m === 'weight' ? 'Head' : undefined)
      assert.match(await middle({ show }, theirs(to)), CHANGED, `${m} to ${to} in the middle, show ${show}`)
      assert.equal((await mode())[0], to, `${m} to ${to} in the middle, show ${show}`)
    }
    // A note in a look that is not there any more is seen in its own, and the answer says so.
    const { notesStore } = await import('../apps/api/notes.ts'), written = await p.evaluate((id) => window.__studio.notes.notes.find((n) => n.id === id), neck)
    const store = notesStore(installed, true, process.env.AAA_HOME), add = async (id, more, state) => { await store.change((all) => void all.push({ ...written, shot: undefined, id, ...more, state: { ...written.state, ...state } })); return id }
    await set('weight', 'Hips')
    for (const [note, gone] of [
      [await add('n20260101-000000-baa', {}, { bone: 'Tail' }), 'its look then (in the weights of the bone Tail)'],
      [await add('n20260101-000000-bab', { item: 'w:boathook' }, { item: 'w:boathook', clip: undefined, t: undefined }), 'its look then (in the weights of the bone Head)'],
      [await add('n20260101-000000-bac', {}, { mode: 'marble', bone: undefined }), 'its look then (marble)'],
    ]) {
      const { answer } = await take(p, { note })
      assert.deepEqual([answer.drawn, answer.gone], [undefined, [gone]])
    }
    // The link of a picture opens it as it is drawn there.
    await agent(p, 'open', HELD)
    await set('base')
    const opens = async (args) => { const q = new URL((await take(p, args)).answer.open).searchParams; return [q.get('mode'), q.get('bone')] }
    assert.deepEqual([await opens({ ...HELD, show: 'clay' }), await opens({ note: neck }), await opens(HELD)], [['clay', null], ['weight', 'Head'], [null, null]])
    // An effect room has a look of its own.
    await set('clay')
    await run(p, 'ui.show', 'ws:library')
    await p.evaluate(() => window.__studio.vfx.open('brush'))
    assert.deepEqual([(await agent(p, 'state')).answer.drawn, (await got({})).drawn], [undefined, undefined], 'an effect room in clay')
    for (const show of ['clay', 'original', 'wireframe']) await refused(p, { show }, /^An effect room is open in this window/)
    await p.close()

    // Two bodies while the user compares versions of a clip: the words of the picture say which one is the clip.
    const v = await open(WALK + '&dock=versions'), seen = async () => (await take(v, HELD)).answer.view
    await run(v, 'version.keep')
    await v.waitForFunction(() => window.__studio.versions.shown.chosen)
    await run(v, 'version.view', 'off')
    await rests(v)
    const alone = await seen()
    assert.doesNotMatch(alone, /version/)
    const compares = async (as) => (await run(v, 'version.view', as), await v.waitForFunction((ghost) => !!window.__studio.versions.shown.ghost === ghost, as !== 'off'))
    // An effect a few frames before the one that is held.
    await run(v, 'ws.show', 'library')
    await v.waitForFunction(() => window.__studio.commands.has('lib.pick'))
    await run(v, 'lib.pick', 'eteru-weapon-clash')
    await run(v, 'lib.place')
    await v.waitForFunction(() => window.__studio.vfx.placed().length === 1)
    await run(v, 'ws.show', 'animation')
    const LATER = { ...HELD, frame: 28 }, effect = async () => (({ effects: [{ placed, shows, meshes }] }) => ({ placed, shows, drawn: meshes > 0 }))((await take(v, LATER)).answer)
    const { placed, ...drawn } = await effect()
    assert.deepEqual(drawn, { shows: true, drawn: true }, 'the effect')
    assert.ok((await agent(v, 'cost', { placed })).answer.adds.calls > 0, 'what the effect costs')
    const BESIDE = ', with another version of the clip on the left of the picture and the clip itself on the right', OVER = ', with another version of the clip over it, in one colour where the two differ', BARE = ', effects hidden'
    for (const [as, words] of [['beside', BESIDE], ['over', OVER]]) {
      await compares(as)
      assert.equal((await seen()).replace(/^.*?(?=, with another|$)/, ''), words + BARE)
      assert.ok((await agent(v, 'state')).answer.view.endsWith(words + BARE), 'the state')
      assert.deepEqual(await effect(), { placed, shows: false, drawn: false }, 'an effect that is hidden: ' + as)
      assert.match((await agent(v, 'cost', { placed })).refused ?? 'measured', /no effects are drawn meanwhile/)
    }
    // From a spot too, and with the effects shown.
    await run(v, 'version.effects', false)
    const { spot } = (await take(v, HELD)).answer
    assert.equal((await take(v, { ...HELD, spot })).answer.view, 'from the front, from the spot that was given' + OVER)
    assert.deepEqual(await effect(), { placed, ...drawn }, 'an effect the user shows with both')
    // The tab finds the versions of a clip a moment after it was chosen, which can be between two sides.
    await compares('off')
    const late = await during(v, { round: FOUR }, "(() => { const at = ({ eye, target }) => Math.atan2(eye[0] - target[0], eye[2] - target[2]), d = at(S.view()) - at(was); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) > 1 })()", "() => S.commands.run('version.view', 'beside')")
    assert.deepEqual([late.early, late.refused, late.answer.view.endsWith(BESIDE), late.answer.sides[0].from, late.answer.sides[3].from.endsWith(BESIDE)], [false, undefined, true, 'from the front', true], 'a second body that comes between two sides')
    await run(v, 'ui.show', 'dock:motion')
    await v.waitForFunction(() => !window.__studio.versions.shown.ghost)
    assert.doesNotMatch(await seen(), /version/, 'the tab is not on the screen')
    await v.close()
    say('show: clay, wireframe and the own look for one picture; the user keeps their mode')
  }

  if (wants('parts')) {
    const p = await open('ws=animation&item=keeper')
    // What hangs on a hand and on a foot, in the bone's own space (packages/avatar/sample-vrm.mjs): the hand 10 cm long, and
    // the foot with its toes.
    const corners = ([cx, cy, cz], [w, h, d]) => [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [cx + (x * w) / 2, cy + (y * h) / 2, cz + (z * d) / 2])))
    const BOX = { left_hand: [['lefthand', corners([0.06, 0, 0], [0.1, 0.05, 0.08])]], right_hand: [['righthand', corners([-0.06, 0, 0], [0.1, 0.05, 0.08])]], feet: ['left', 'right'].map((s) => [s + 'foot', corners([0, -0.04, 0.04], [0.1, 0.08, 0.2])]) }
    const plain = (name) => name.replace(/^mixamorig\d*:?/i, '').replace(/^J_Bip_(\w)_/, (_, s) => ({ L: 'left', R: 'right', C: '' })[s]).toLowerCase()
    for (const [kind, item, clips] of [['harbour', 'keeper', ['HBR_H1', 'walk']], ['VRM', FILES.VRM, ['walk']], ['Mixamo', FILES.Mixamo, ['wave']], ['VRoid', FILES.VRoid, ['wave']]]) {
      const tall = []
      for (const clip of clips)
        for (const frame of clip === 'wave' ? [0] : [0, 13, 30])
          for (const camera of ['left_hand', 'right_hand', 'feet']) {
            const { answer, picture } = await take(p, { item, clip, frame, camera }), what = `${camera} of ${kind}, frame ${frame} of ${clip}`
            keep(`${kind}-${camera}-${clip}-${frame}`, picture)
            assert.match(answer.view, /close to one part/, what)
            const { width, height } = await looks(p, picture), v = await view(p), bones = await p.evaluate(() => window.__studio.rig.bones().map((b) => [b.name, b.matrixWorld.elements.slice()]))
            const by = [0, 1, 2].map((i) => v[i] - v[i + 3]), far = hypot(...by), [dx, dy, dz] = by.map((x) => x / far), a = atan2(dx, dz), right = [cos(a), 0, -sin(a)], up = [-sin(a) * dy, hypot(dx, dz), -cos(a) * dy]
            const out = BOX[camera].flatMap(([bone, points]) => {
              const m = bones.find(([name]) => plain(name) === bone)?.[1] ?? assert.fail(`${what}: no bone ${bone} in ${bones.map((b) => b[0])}`)
              return points.map(([x, y, z]) => {
                const q = [0, 1, 2].map((i) => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i] - v[3 + i]), dot = (k) => q[0] * k[0] + q[1] * k[1] + q[2] * k[2], deep = far - dot([dx, dy, dz])
                return max(abs(dot(up)), abs(dot(right)) / (width / height)) / deep / tan(PI / 12)
              })
            })
            assert.ok(max(...out) < 1, `${what}: a corner at ${max(...out).toFixed(2)} of the way to the edge`)
            tall.push(max(...out))
          }
      say(`parts: ${kind}, whole, at most ${max(...tall).toFixed(2)} of the way to the edge`)
    }
    // In several moments the camera goes with a hand and an arm, and stands still at the feet: there a foot that slides shows.
    for (const camera of ['right_hand', 'left_arm', 'feet']) {
      const frames = [0, 13, 30], { answer, picture } = await take(p, { item: 'keeper', clip: 'HBR_H1', frames, camera }), one = await take(p, { item: 'keeper', clip: 'HBR_H1', frame: 0, camera })
      keep('moments-' + camera, picture)
      if (camera === 'feet') assert.ok(answer.spot && apart(answer.spot, one.answer.spot) < 1e-3, 'the feet: ' + JSON.stringify(answer.moments))
      else for (const { frame, spot } of answer.moments) assert.ok(spot && apart(spot, (await take(p, { item: 'keeper', clip: 'HBR_H1', frame, camera })).answer.spot) < 1e-3, `${camera}, frame ${frame} of several: ${spot}`)
    }
    // An agent's view of the feet is between two exact sides, and the list says so.
    assert.equal(await p.evaluate(() => document.querySelector('#studio [data-act="shot"]').value), '')
    for (const [item, part, words] of [
      ['crane', 'left_hand', /^crane has no hand bones .*so there is no "left_hand"\. Take "full", "portrait", "back"\.$/],
      ['w:boathook', 'feet', /^w:boathook has no foot bones .*Take "full", "portrait", "back"\.$/],
      [FILES.box, 'right_arm', /has no arm bones .*Take "full", "portrait", "back"\.$/],
    ]) for (const does of ['picture', 'open', 'cost']) assert.match((await agent(p, does, { item, camera: part })).refused ?? 'done', words)
    // The user's list has the hands, from the side they look from.
    await agent(p, 'open', { ...HELD, camera: 'full' })
    await run(p, 'camera.from.left')
    await rests(p)
    await p.selectOption('#studio [data-act="shot"]', 'left_hand')
    const hand = await rests(p)
    assert.ok(beside(round(hand), 90) < 0.1 && hypot(...[0, 1, 2].map((i) => hand[i] - hand[i + 3])) < 0.8, 'the list does not go close to the hand from the left')
    await p.close()
    say('parts: refused by name with what works; the hands in the list')
  }

  if (wants('tools')) {
    const { WINDOW } = await import('../apps/mcp/window.ts'), { within } = await import('../apps/mcp/reach.ts'), { notesStore } = await import('../apps/api/notes.ts')
    const tool = WINDOW.find((t) => t.name === 'take_picture'), contents = { ...JSON.parse(readFileSync(`projects/${installed}/catalog/contents.json`, 'utf8')), models: [{ id: 'secret', name: 'Mine' }], characters: [] }
    const note = { id: 'n20260101-000000-abc', created: '', updated: '', status: 'new', text: 'here', item: 'keeper', itemName: 'Harbour keeper', clip: 'walk', frame: 24, fps: 60, t: 0.4 }
    await notesStore(installed, true, process.env.AAA_HOME).change((all) => void all.push({ ...note, state: { v: 2, ws: 'animation', item: 'keeper', arena: 'neutral-grid:dark', clip: 'walk', t: 0.4, shot: 'back', cam: [2.9, 0.4, 0.8] } }))
    const answers = { contents, 'notes.list': [note, { ...note, id: 'n-mine', state: { item: 'keeper', src: 'model:secret' } }, { ...note, id: 'n-old', item: 'old', itemName: 'Old crate' }] }
    const call = async (args) => {
      const begun = Date.now(), r = await within({ ask: async (name) => answers[name] ?? assert.fail(name), here: async () => ({ projects: [] }), studio: base, where: '', shown: async () => '', lookOnly: '', project: installed }, () => tool.run(tool.input.parse(args), 'test'))
      tool.output.parse(r.data)
      return { ...r, took: Date.now() - begun, picture: r.picture?.toString('base64') }
    }
    const p = await open('ws=character&item=crane')
    const first = await call({ ...HELD, camera: 'back' }), size = await looks(p, first.picture)
    keep('hidden', first.picture)
    say(`tools: a picture of ${size.width}x${size.height} in ${(first.took / 1000).toFixed(1)} s`)
    // The side bar and the panel at the foot are folded: most of 1590x990 is the stage.
    assert.ok(size.width >= 900 && size.height >= 800, `the picture has ${size.width}x${size.height}`)
    const { spot } = first.data
    const second = await call({ ...HELD, spot })
    assert.ok(apart(second.data.spot, spot) < 1e-3 && differs(await looks(p, second.picture), size) < 1.5, 'a spot from one hidden browser to the next')
    assert.match(second.data.shown, /from behind, from the spot that was given, on the light ground/)
    const sides = await call({ ...HELD, round: FOUR, camera: 'left_hand' })
    assert.match(sides.data.shown, /^Below: Harbour keeper at frame 24 of walk, from 4 sides in one picture \(0°: from the front; 90°: from its left side; 180°: from behind; 270°: from its right side\), on the light ground\./)
    assert.equal(sides.data.sides.length, 4)
    say(`tools: four sides in ${(sides.took / 1000).toFixed(1)} s`)
    const clay = await call({ ...HELD, show: 'clay' })
    assert.match(clay.data.shown, /^Below: Harbour keeper at frame 24 of walk, in clay, from the front, .* on the light ground\. Taken in a hidden browser/)
    const noted = await call({ note: note.id })
    assert.match(noted.data.shown, /^Below: Harbour keeper, as the note n20260101-000000-abc has it at frame 24 of walk, from behind, .* on the dark ground\. Taken in a hidden browser/)
    await assert.rejects(call({ note: 'n-mine' }), /^Error: No picture: the user keeps this model to themself|No picture: the user keeps/)
    await assert.rejects(call({ note: 'n-old' }), /No picture: the note is about Old crate, which is not in the project any more/)
    await assert.rejects(call({ item: 'model:secret', round: FOUR }), /No picture: the user keeps/)
    await assert.rejects(call({ item: 'model:secret', spot }), /No picture: the user keeps/)
    await p.close()
    say('tools: a spot, four sides and a note in hidden browsers; nothing of a private model')
  }
  assert.deepEqual(errors, [], 'page errors')
  say('ok')
} finally {
  await browser.close()
  await server.close()
}
process.exit(0)
