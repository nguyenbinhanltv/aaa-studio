// The sword in the hand on the stand (docs/planning/motion-library.md, ML10): the ten moves of the one-handed sword and their chain on
// a character of the stage. On harbour, a build served by vite preview, a temporary AAA_HOME, headless Chrome with --mute-audio. What
// the page shows is held against the package run here in Node, and no frame number of the set is written down in this file. The other
// bodies and the motion files are made in code; no private model is read.
//   node tests/studio-sword.mjs <buildDir> [hand|chain|gone|own|file|said]
//   hand    in each of the ten moves the grey sword hangs in the hand of the grey figure: guard and point where the package has them,
//           within 1 mm; the row says the blows, when the move may be left, when the blade cuts and which blade it is. The Studio's own
//           mark is on its meshes and not on what holds them, so a film shows it
//   chain   three attacks as one clip, by the numbers of the package; ten frames sought are as they were played; the camera goes where
//           the hips go, the floor lies under all of the way, and hair does not swing when the chain is sought from its end to its start
//   gone    no sword after Back, on another item, and after the character is another file; played again it is there again
//   own     a character with a weapon in that hand, a thing that hangs on it or a part of the skin, shows that one and no grey sword, and
//           its row names no blade; with that weapon put away the grey one comes
//   file    a recorded file shows its sword only in the frames in which it is drawn, in the hand the file names and turned as it says;
//           a move and the chain saved as files say how the sword is held, and opened again they hold it alike
//   said    the chain says the first fault of its moves with the name of the move, and nothing on a body that takes them all, once
//           every one of them has been looked at, also when the chain was kept before that; which sword is in the hand stands there also
//           after the last frame
import './lib/harbour.mjs'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { build } from 'esbuild'
import { demoURL } from './lib/demo-url.mjs'
import { buildDir, launch } from './lib/studio-page.mjs'
import { temporary } from './lib/tmp.mjs'
import { bodyVRM, wide } from './lib/vrm-bodies.mjs'
import { chunks, join, vrmOf } from './lib/vrm-kinds.mjs'

const PARTS = ['hand', 'chain', 'gone', 'own', 'file', 'said']
const outDir = buildDir(`node tests/studio-sword.mjs <buildDir> [${PARTS.join('|')}]`, true)
const part = process.argv[3], does = (name) => !part || part === name
if (part && !PARTS.includes(part)) throw Error('unknown part ' + part)
process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
const say = (...a) => console.log('[studio-sword]', ...a), same = assert.deepEqual
const P = 'harbour', FPS = 60

/** The package itself. */
const from = (list) => list.map(([file, names]) => `export { ${names} } from './packages/animation/${file}'`).join('\n')
const out = await build({
  stdin: { resolveDir: process.cwd(), contents: from([['gate/set', 'BODIES, chainOf, dressed, library, SWORD_SET'], ['shelf/sword', 'SWORDPLAY'], ['weapon', 'bladeOf, inHand, noteOf, SWORD'], ['body', 'carry'], ['evaluate', 'sample'], ['file', 'fileOf, openMotion'], ['recorded', 'recordingOf']]) },
  bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error',
})
const pack = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'))
const { SWORD_SET, SWORDPLAY, SWORD } = pack, SET = SWORD_SET.id, PINNED = JSON.parse(readFileSync('packages/animation/shelf/sword-set.json', 'utf8'))
const body = pack.dressed(pack.BODIES.figure()), motionOf = pack.library(body), held = pack.inHand(body, 'right')
/** Guard and point of the sword in that frame of a motion on the grey figure, in the axes of the character. */
const bladeAt = (motion, frame, holds = held) => ((b) => [b.guard.toArray(), b.tip.toArray()])(pack.bladeOf(holds, [pack.carry(body, motion.frames[frame])])[0])
const apart = (a, b) => Math.max(...a.map((p, i) => Math.hypot(...p.map((x, k) => x - b[i][k]))))

/** The sample character with fingers and, on its right hand, a blade 0.9 m long: a `thing` that hangs on the bone, or `skin` that goes
 *  with it. */
function armed(how) {
  const { json, bin } = chunks(vrmOf('1', how)), hand = json.extensions.VRMC_vrm.humanoid.humanBones.rightHand.node
  const [x, y, z] = [0.02, 0.05, 0.9], centre = how === 'skin' ? [-0.7, 1.34, 0.4] : [-0.08, 0, 0.4], corner = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i & 1, (i >> 1) & 1, (i >> 2) & 1])
  // Eight corners along the blade three times, so that there are as many spots as a blade has.
  const spots = [0.6, 0.8, 1].flatMap((long) => corner.map(([a, b, c]) => [centre[0] + (a - 0.5) * x, centre[1] + (b - 0.5) * y, centre[2] + (c - 0.5) * z * long]))
  const faces = [0, 8, 16].flatMap((o) => [[0, 2, 1], [1, 2, 3], [4, 5, 6], [5, 7, 6], [0, 1, 4], [1, 5, 4], [2, 6, 3], [3, 6, 7], [0, 4, 2], [2, 4, 6], [1, 3, 5], [3, 7, 5]].flat().map((i) => o + i))
  const more = [], begin = bin.length + (-bin.length & 3)
  let at = begin
  const put = (array, accessor) => {
    const bytes = Buffer.from(array.buffer), view = json.bufferViews.push({ buffer: 0, byteOffset: at, byteLength: bytes.length }) - 1
    more.push(bytes, Buffer.alloc(-bytes.length & 3))
    at += bytes.length + (-bytes.length & 3)
    return json.accessors.push({ bufferView: view, ...accessor }) - 1
  }
  const count = spots.length, bound = (pick) => [0, 1, 2].map((k) => Math.fround(pick(...spots.map((p) => p[k]))))
  const attributes = { POSITION: put(Float32Array.from(spots.flat()), { componentType: 5126, count, type: 'VEC3', min: bound(Math.min), max: bound(Math.max) }) }
  if (how === 'skin') {
    attributes.JOINTS_0 = put(Uint16Array.from(spots.flatMap(() => [json.skins[0].joints.indexOf(hand), 0, 0, 0])), { componentType: 5123, count, type: 'VEC4' })
    attributes.WEIGHTS_0 = put(Float32Array.from(spots.flatMap(() => [1, 0, 0, 0])), { componentType: 5126, count, type: 'VEC4' })
  }
  const material = json.materials.push({ ...json.materials[1], name: 'Blade' }) - 1
  const mesh = json.meshes.push({ name: 'Own blade', primitives: [{ attributes, indices: put(Uint16Array.from(faces), { componentType: 5123, count: faces.length, type: 'SCALAR' }), material }] }) - 1
  const node = json.nodes.push({ name: 'OwnBlade', mesh, ...(how === 'skin' && { skin: 0 }) }) - 1
  const holder = json.nodes[how === 'skin' ? 0 : hand]
  ;(holder.children ??= []).push(node)
  json.buffers[0].byteLength = at
  return join(json, Buffer.concat([bin, Buffer.alloc(begin - bin.length), ...more]))
}

const { localEditor } = await import('../apps/api/editor.ts')
const { sampleVRM } = await import('../packages/avatar/sample-vrm.mjs')
const upload = async (label, bytes) => {
  const { state, revision } = await localEditor()
  const { id } = (await localEditor({ action: 'save', base: revision, state, upload: { label, base64: Buffer.from(bytes).toString('base64') } })).state.models.at(-1)
  return 'model:' + id
}
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14471, strictPort: false }, logLevel: 'error' })
const base = server.resolvedUrls.local[0], origin = base.replace(/\/$/, '')
const shelve = async (name, bytes) => {
  const r = await fetch(`${origin}/studio-api/v1/projects/${P}/avatars/motions?name=${encodeURIComponent(name)}`, { method: 'POST', headers: { 'X-Studio': '1', 'Content-Type': 'application/octet-stream' }, body: bytes }), json = await r.json()
  assert.ok(r.ok, JSON.stringify(json))
  return json.id
}
const browser = await launch(), errors = []
const open = async (item, ws = 'animation') => {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 }, acceptDownloads: true })
  p.on('pageerror', (e) => errors.push(e.message))
  await p.addInitScript(() => {
    window.__THREE_DEVTOOLS__ = new EventTarget()
    window.scenes = []
    window.__THREE_DEVTOOLS__.addEventListener('observe', (e) => e.detail.isScene && window.scenes.push(e.detail))
    // Only what looks at motions asks for the page's idle time, and as long as something waits it asks again.
    const idle = window.requestIdleCallback.bind(window)
    window.looks = { waiting: 0, longest: 0 }
    window.requestIdleCallback = (run, options) => {
      window.looks.waiting++
      return idle((left) => {
        const from = performance.now()
        window.looks.waiting--
        run(left)
        window.looks.longest = Math.max(window.looks.longest, performance.now() - from)
      }, options)
    }
    /** The stand of an item, by the name of its node; all that is seen of a sword of the Studio on it. */
    window.standOf = (item = window.__studio.state().item) => window.scenes.map((s) => s.getObjectByName('studio_' + item)).find(Boolean)
    window.sword = (item) => {
      const found = []
      let on
      standOf(item)?.traverseVisible((o) => o.name === 'sword' && o.children.some((c) => c.userData.studio) && found.push(o))
      if (found.length > 1) throw Error('two swords')
      if (!found.length) return null
      // The nearest thing above it that stands in the axes of the character: a VRM's scene.
      for (on = found[0]; on.parent && on.parent.parent !== standOf(item); ) on = on.parent
      on.updateWorldMatrix(true, true)
      const to = on.matrixWorld.clone().invert(), at = (z) => on.position.clone().set(0, 0, z).applyMatrix4(found[0].matrixWorld).applyMatrix4(to).toArray()
      return { bone: found[0].parent.name, at: [at(-0.055), at(-0.8)], marks: [found[0].userData.studio === true, ...found[0].children.map((c) => c.userData.studio === true)] }
    }
    /** Under the hips, in the world. */
    window.hips = (item) => {
      const top = standOf(item)
      top.updateMatrixWorld(true)
      let bone
      top.traverse((o) => o.isBone && /^(J_Bip_C_)?Hips$/i.test(o.name) && (bone ??= o))
      const e = bone.matrixWorld.elements
      return [e[12], e[14]]
    }
  })
  await p.goto(demoURL(`${base}?ws=${ws}&item=${item}`))
  await p.waitForFunction(() => window.__studio?.ready && document.querySelector('canvas[data-ready]'), null, { timeout: 60000 })
  await p.evaluate(() => window.__studio.ready)
  await p.waitForFunction((item) => window.__studio.state().item === item && window.__studio.tl.clip, item, { timeout: 40000 })
  return p
}
const run = (p, id, args) => p.evaluate(([id, args]) => window.__studio.commands.run(id, args), [id, args])
const plays = (p, clip) => p.waitForFunction((c) => window.__studio.now().name === c && window.__studio.tl.clip === c, clip, { timeout: 30000 })
const tries = async (p, id) => {
  await run(p, 'clip.add', id)
  await plays(p, id)
}
/** The clip held at a second of it, and what the page then shows. */
const seek = (p, t) => p.evaluate(async (t) => {
  window.__studio.tl.seek(t)
  await new Promise(requestAnimationFrame)
  return sword()
}, t)
/** What the timeline says of the clip on the bar. */
const rowOf = (p) => p.evaluate(() => {
  const s = window.__studio.characters.saved.stand(window.__studio.state().item), c = window.__studio.tl.clip
  return s ? (s.hidden(c) ?? s.clips().find((x) => x.name === c)) : null
})
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} and ${b}`)

try {
  const BODY = await upload('sample.vrm', sampleVRM({ name: 'Sample' }))

  if (does('hand')) {
    const p = await open('figure')
    let most = 0
    same(await p.evaluate(() => sword()), null, 'a sword before a motion with one plays')
    for (const { id } of SWORDPLAY) {
      await tries(p, id)
      const motion = motionOf(id), last = motion.frames.length - 1
      for (const frame of [0, ...(motion.hits ?? [Math.round(last / 3)]), last - 1]) {
        const is = await seek(p, frame / FPS)
        assert.ok(is, `${id}: no sword at frame ${frame}`)
        same(is.marks, [false, true, true, true, true], 'the Studio\'s mark')
        most = Math.max(most, apart(is.at, bladeAt(motion, frame)))
      }
    }
    assert.ok(most < 0.001, `the sword is ${(most * 1000).toFixed(2)} mm off`)
    // The rows, on a character whose stand a test can ask.
    const q = await open(BODY), moves = Object.values(SWORD_SET.moves)
    for (const { id } of SWORDPLAY) {
      await tries(q, id)
      const row = await rowOf(q), { hits = [], sword } = motionOf(id), { leaves } = moves.find((m) => m.motion === id) ?? {}
      same([row.blade, row.hits ?? [], row.cancel ?? null], [{ node: 'sword', hand: sword }, hits.map((f) => f / FPS), leaves ?? null], id)
      same((row.swings ?? []).length, hits.length, `${id}: a swing for each blow`)
      for (const [i, [a, b]] of (row.swings ?? []).entries()) assert.ok(a < row.hits[i] && row.hits[i] <= b, `${id}: the blow lies in its swing`)
    }
    await tries(q, 'wave-1')
    const wave = await rowOf(q)
    same(['blade', 'hits', 'swings', 'cancel'].filter((k) => k in wave), [], 'a motion without a sword says nothing of one')
    same(await q.evaluate(() => sword()), null, 'a motion without a sword')
    await p.close()
    await q.close()
    say(`hand: the sword in ten moves where the package has it, within ${(most * 1000).toFixed(3)} mm; each row says its blows, cuts and when it may be left`)
  }

  if (does('chain')) {
    const p = await open('figure')
    await tries(p, SET)
    const chain = pack.chainOf(SWORD_SET, body, motionOf, PINNED.presses)
    let most = 0
    for (const frame of [0, ...chain.motion.hits, ...chain.leaves, chain.motion.frames.length - 1]) most = Math.max(most, apart((await seek(p, Math.min(frame, chain.motion.frames.length - 1) / FPS)).at, bladeAt(chain.motion, frame)))
    assert.ok(most < 0.001, `the sword is ${(most * 1000).toFixed(2)} mm off in the chain`)
    // Played at a quarter of its speed, then sought at ten of those moments.
    const [played, sought] = await p.evaluate(async (set) => {
      const { tl, now } = window.__studio, all = [], read = () => ({ t: now().t, sword: sword().at, hips: hips(), at: window.__studio.view().at })
      tl.setSpeed(0.25)
      tl.pick(set)
      await new Promise(requestAnimationFrame)
      for (let was = -1; now().name === set && now().t > was; await new Promise(requestAnimationFrame)) all.push(read()), (was = now().t)
      tl.setSpeed(1)
      const ten = Array.from({ length: 10 }, (_, i) => all[Math.round((i * (all.length - 1)) / 9)]), again = []
      for (const { t } of ten) {
        tl.seek(t)
        again.push(read())
      }
      return [ten, again]
    }, SET)
    assert.ok(played.at(-1).t - played[0].t > 0.8 * (PINNED.frames / FPS), 'the chain was not played: ' + played.map(({ t }) => t.toFixed(2)))
    // Between keys the bones rotate. A straight line between two tips cuts inside the arc of the swing.
    const checkPoint = (what, { t, sword }) => {
      const frame = pack.sample(body, chain.motion, t)
      const blade = pack.bladeOf(held, [pack.carry(body, frame)])[0]
      const off = apart([blade.guard.toArray(), blade.tip.toArray()], sword)
      assert.ok(off < 0.001, `${what} at ${t}: the sword is ${(1000 * off).toFixed(3)} mm off`)
    }
    for (const [i, a] of played.entries()) {
      const b = sought[i]
      near(a.t, b.t, 0.5 / FPS + 1e-6, 'the second that was sought')
      checkPoint('played', a)
      checkPoint('sought', b)
      for (const is of [a, b]) assert.ok(Math.hypot(is.hips[0] - is.at[0], is.hips[1] - is.at[2]) < 0.005, `the camera stands ${is.at} and the hips ${is.hips}`)
    }
    // Exercise a fast subframe on every run, independently of the display's refresh rate.
    for (const hit of chain.motion.hits) {
      const t = (hit + 0.5) / FPS
      checkPoint('half a frame after impact', { t, sword: (await seek(p, t)).at })
    }
    const went = Math.max(...played.map(({ hips: [x, z] }) => Math.hypot(x - played[0].hips[0], z - played[0].hips[1])))
    assert.ok(went > 1, `the chain goes ${went} m`)
    // The round floor of the stand reaches under the furthest place, with room for the feet.
    const reach = await p.evaluate(async (t) => {
      window.__studio.tl.seek(t)
      await new Promise(requestAnimationFrame)
      const top = standOf(), disc = top.children.find((o) => o.userData.floor && o.geometry.type === 'CircleGeometry'), [x, z] = hips(), e = disc.matrixWorld.elements
      return Math.hypot((x - e[12]) / disc.scale.x, (z - e[14]) / disc.scale.y) / disc.geometry.parameters.radius
    }, PINNED.frames / FPS)
    assert.ok(reach < 0.7, 'the way ends at the rim of the floor: ' + reach)

    const q = await open(BODY)
    await tries(q, SET)
    const row = await rowOf(q), s = (f) => f / FPS
    same([row.dur, row.hits, row.cancel, row.cancels, row.blade], [s(PINNED.frames), PINNED.hits.map(s), s(PINNED.leaves[0]), PINNED.leaves.map(s), { node: 'sword', hand: 'right' }])
    same(row.parts, PINNED.parts.map((x) => ({ clip: x.motion, from: s(x.from), to: s(x.to), at: s(x.at) })))
    same(row.swings.length, PINNED.hits.length)
    // Where the ends of the hair hang from its root: sought from the end of the chain to its beginning they stay as they hung.
    const hair = await q.evaluate(async (end) => {
      const hangs = () => {
        const bones = []
        standOf().traverse((o) => o.isBone && /^Hair/.test(o.name) && bones.push(o))
        bones.forEach((b) => b.updateWorldMatrix(true, true))
        const at = (b) => b.getWorldPosition(b.position.clone())
        return at(bones.at(-1)).sub(at(bones[0])).toArray()
      }
      window.__studio.tl.seek(0)
      const first = hangs(), was = hips()
      window.__studio.tl.seek(end)
      const far = hips()
      window.__studio.tl.seek(0)
      return { first, again: hangs(), went: Math.hypot(far[0] - was[0], far[1] - was[1]) }
    }, s(PINNED.frames))
    assert.ok(hair.went > 1 && apart([hair.first], [hair.again]) < 0.05, 'the hair swings when the chain is sought back: ' + JSON.stringify(hair))
    await p.close()
    await q.close()
    say(`chain: ${PINNED.frames} frames as pinned, ten sought as played, the camera ${went.toFixed(2)} m with the hips, the hair ${(100 * apart([hair.first], [hair.again])).toFixed(1)} cm off after a jump back`)
  }

  if (does('gone')) {
    const p = await open('figure'), [slash] = Object.values(SWORD_SET.moves)
    await tries(p, slash.motion)
    assert.ok(await p.evaluate(() => sword()))
    await run(p, 'clip.back')
    await p.waitForFunction((c) => window.__studio.now().name !== c, slash.motion)
    same(await p.evaluate(() => sword()), null, 'after Back')
    await tries(p, slash.motion)
    await p.evaluate(() => window.__studio.choose('keeper'))
    await p.waitForFunction(() => window.__studio.state().item === 'keeper')
    same(await p.evaluate(() => [standOf('figure').visible && !!sword('figure'), !!sword('keeper')]), [false, false], 'on another item')
    await p.close()

    const q = await open(BODY)
    await tries(q, slash.motion)
    assert.ok(await q.evaluate(() => sword()))
    const other = await q.evaluate(async (bytes) => {
      const { characters, state } = window.__studio, stand = characters.saved.stand(state().item), before = []
      standOf().traverse((o) => o.name === 'sword' && before.push(o))
      let freed = 0
      for (const { geometry } of before[0].children) geometry.addEventListener('dispose', () => freed++)
      stand.swap(() => Promise.resolve(Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0)).buffer))
      await stand.load()
      const after = []
      window.scenes.forEach((s) => s.traverse((o) => o.name === 'sword' && after.push(o)))
      return [before.length, freed, after.length, stand.sword(), stand.ready]
    }, Buffer.from(vrmOf('1', 'other')).toString('base64'))
    same(other, [1, 4, 0, null, true], 'the character is another file: how many swords before, their shapes given back, swords after')
    await tries(q, slash.motion)
    assert.ok(await q.evaluate(() => sword()), 'no sword on the other file')
    await q.close()
    say('gone: no sword after Back, on another item and on another file, whose own is there when it plays')
  }

  if (does('own')) {
    for (const how of ['thing', 'skin']) {
      const p = await open(await upload(`armed-${how}.vrm`, armed(how)))
      const looks = () => p.evaluate(() => {
        const s = window.__studio.characters.saved.stand(window.__studio.state().item)
        return [s.sword(), !!sword(), 'blade' in (s.hidden(window.__studio.tl.clip) ?? {})]
      })
      await tries(p, SET)
      same(await looks(), ['own', false, false], `${how}: its own weapon`)
      // Its user cuts with it too.
      await p.evaluate((id) => window.__studio.commands.run('control.take', id), SET)
      await p.waitForSelector('[data-hook="take-bar"]', { timeout: 60000 })
      const none = await p.locator('[data-hook="take-hits"]').innerText()
      await p.keyboard.press('q')
      await p.waitForFunction((none) => document.querySelector('[data-hook="take-hits"]').innerText !== none, none, { timeout: 15000 })
      same(await looks(), ['own', false, false], `${how}: its own weapon in the hands of the user`)
      await p.keyboard.press('Escape')
      await p.waitForSelector('[data-hook="take-bar"]', { state: 'detached' })
      same(await looks(), ['own', false, false], `${how}: its own weapon afterwards`)
      await p.evaluate(async () => {
        window.__studio.characters.saved.stand(window.__studio.state().item).vrm.scene.getObjectByName('OwnBlade').visible = false
        for (let n = 0; n < 2; n++) await new Promise(requestAnimationFrame)
      })
      same(await looks(), ['grey', true, true], `${how}: its own weapon put away`)
      await p.close()
    }
    const p = await open(BODY)
    await tries(p, SET)
    same(await p.evaluate(() => window.__studio.characters.saved.stand(window.__studio.state().item).sword()), 'grey', 'bare hands')
    await p.close()
    say('own: a weapon that hangs on the hand and one that is part of the skin each stand for the grey sword, until they are put away')
  }

  if (does('file')) {
    // In the left hand, 3 cm further out and turned by 25 degrees from how the Studio's own lies there; drawn, put away, drawn again.
    const cut = motionOf(SWORD_SET.moves.heavy.motion), last = cut.frames.length - 1, note = pack.noteOf(body, held, last), DRAWN = [[0, 20], [40, last]]
    const plain = pack.inHand(body, 'left'), own = pack.noteOf(body, plain, last), [x, y, z, w] = own.turn, [sin, cos] = [Math.sin(Math.PI * 25 / 360), Math.cos(Math.PI * 25 / 360)]
    const left = { ...own, at: own.at.map((v, i) => v + (i ? 0 : 0.03)), turn: [w * sin + x * cos, y * cos + z * sin, z * cos - y * sin, w * cos - x * sin], drawn: DRAWN }, lies = pack.inHand(body, 'left', left)
    assert.ok(apart(bladeAt(cut, 0, lies), bladeAt(cut, 0, plain)) > 0.2, 'the file holds it as the Studio does')
    const rights = { scope: 'private', author: 'test', source: 'test', licence: 'CC0-1.0' }
    const bytes = pack.fileOf(pack.recordingOf(cut, body), { rights, sword: left })
    const id = await shelve('Rút kiếm', bytes), p = await open('figure')
    await tries(p, id)
    const seen = []
    for (const frame of [0, 10, 20, 21, 30, 39, 40, last - 1]) {
      const is = await seek(p, frame / FPS)
      seen.push(!!is)
      if (is) assert.ok(apart(is.at, bladeAt(cut, frame, lies)) < 0.02, `at frame ${frame} the sword is ${(100 * apart(is.at, bladeAt(cut, frame, lies))).toFixed(1)} cm off`)
    }
    same(seen, [true, true, true, false, false, false, true, true], 'drawn')
    const q = await open(BODY)
    await tries(q, id)
    const row = await rowOf(q)
    same([row.blade.node, row.blade.hand, row.blade.drawn.map((x) => x.map((t) => Math.round(t * FPS)))], ['sword', 'left', DRAWN], 'its row')
    await q.close()

    // Saved from the page, and opened again as anybody's file.
    const dir = mkdtempSync(path.join(os.tmpdir(), 'studio-sword-'))
    try {
      for (const [clip, motion] of [[SWORD_SET.moves.slash.motion, motionOf(SWORD_SET.moves.slash.motion)], [SET, pack.chainOf(SWORD_SET, body, motionOf, PINNED.presses).motion]]) {
        await tries(p, clip)
        const [d] = await Promise.all([p.waitForEvent('download', { timeout: 40000 }), run(p, 'clip.saveFile', clip)])
        const file = path.join(dir, clip + '.vrma'), saved = readFileSync(await d.path()), is = pack.openMotion(new Uint8Array(saved)), end = motion.frames.length - 1
        writeFileSync(file, saved)
        same([is.notes.sword.hand, is.notes.sword.drawn, is.notes.inPlace, is.notes.rights.scope, is.notes.rights.licence, is.recorded.frames.length], ['right', [[0, end]], false, 'redistributable', 'CC0-1.0', end + 1], clip)
        assert.ok(apart([is.notes.sword.at], [note.at]) < 1e-4, `${clip}: where the sword lies: ${is.notes.sword.at}`)
        // The two signs of a turn say the same.
        const turned = 2 * Math.acos(Math.min(1, Math.abs(is.notes.sword.turn.reduce((sum, x, i) => sum + x * note.turn[i], 0))))
        assert.ok(turned < 1e-4, `${clip}: the sword is turned by ${turned} rad in the hand`)
        await p.locator('input[type="file"][accept*=".vrma"]').first().setInputFiles(file)
        await p.waitForFunction((c) => window.__studio.now().name && window.__studio.now().name !== c, clip, { timeout: 40000 })
        for (const frame of [0, motion.hits[0], end - 1]) {
          const again = await seek(p, frame / FPS)
          assert.ok(again && apart(again.at, bladeAt(motion, frame)) < 0.02, `${clip} opened again, frame ${frame}: ${again && (100 * apart(again.at, bladeAt(motion, frame))).toFixed(1)} cm off`)
        }
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
    await p.close()
    say('file: drawn only where the file says so; a move and the chain saved, opened again, hold it alike')
  }

  if (does('said')) {
    /** What the page of motions says of the chain on a body, once each of its moves has been worked out and looked at. `first`: what
     *  the user does before that, `then` after it. */
    const saidOn = async (item, { first, then } = {}) => {
      const p = await open(item, 'motions'), from = Date.now()
      await run(p, 'motions.try', { id: SET })
      await plays(p, SET)
      await first?.(p)
      await p.waitForFunction(() => !window.looks.waiting, null, { timeout: 120000 })
      const took = Date.now() - from, facts = p.locator('[data-hook="motion-facts"]')
      assert.equal(await facts.locator('[data-fact="sword"]').innerText(), 'Kiếm xám', 'the page speaks of the chain')
      await p.waitForTimeout(300)
      const is = { took, wrong: await facts.locator('[data-fact="wrong"]').allInnerTexts(), longest: await p.evaluate(() => window.looks.longest) }
      await then?.(p, facts)
      await p.close()
      return is
    }
    const body = await upload('wide.vrm', bodyVRM(wide, { name: 'Wide' })), bad = await saidOn(body), names = SWORDPLAY.map(({ name }) => name.vi)
    assert.ok(bad.wrong.length === 1 && names.some((name) => bad.wrong[0].startsWith(`Không hợp cơ thể này: Ở chiêu ${name}: `)), 'what the chain says of a body with a wide trunk: ' + bad.wrong)
    // Kept as soon as it plays: what is found of its moves after that stands there too.
    // The page chooses the card in the frame after that, which a program that keeps at once would forestall.
    const kept = await saidOn(body, {
      async first(p) {
        await p.waitForSelector('[data-hook="motion-facts"] [data-fact="sword"]')
        await run(p, 'clip.keep')
      },
    })
    same(kept.wrong, bad.wrong, 'what the page says of a chain that was kept before its moves were looked at')
    // Held on its last frame once it has run out, the character has the sword in its hand, and the page says so when it draws anew.
    const good = await saidOn('figure', {
      async then(p, facts) {
        await run(p, 'play.loop')
        await p.waitForFunction(() => window.__studio.now().name === '' && window.__studio.tl.clip, null, { timeout: 20000 })
        await run(p, 'clip.keep')
        await p.waitForSelector(`[data-hook="motions-own"] [data-own="${SET}"]`)
        same(await facts.locator('[data-fact="sword"]').allInnerTexts(), ['Kiếm xám'], 'what is in the hand after the last frame')
      },
    })
    same(good.wrong, [], 'what the chain says of the grey figure, which takes all its moves')
    say(`said: "${bad.wrong[0]}" on a wide trunk, nothing on the grey figure; all ten moves looked at after ${(good.took / 1000).toFixed(1)} s, no more than ${good.longest.toFixed(0)} ms at a time`)
  }
  same(errors, [])
} finally {
  await browser.close()
  await server.close()
}
say('ok')
process.exit(0)
