// The kept versions of a clip (docs/planning/studio-next.md, CP3): the Versions tab of Animation, a clip as it was on the
// character as it is now.
//   node tests/clip-versions.mjs <buildDir> [motion|tab|notes|vrm]
// Runs on harbour; the same for a clip of the project's own fighter is in projects/studio-demo/tests/browser/
// hiyuki-versions.mjs. Port 14376, a temporary AAA_HOME, headless Chrome with --mute-audio. The clip is one of a figure made
// here and saved as a model. It changes as it does for a user: a new file takes the model's place. In the file before, the
// right hand is turned 20° in all of the clip, the elbow up to 12° around frame 120, and the hips are 6 cm up from frame 200.
//   motion   no browser: what is kept is the motion to 0.05° and 0.1 mm, its size, and the time between two frames
//   tab      Keep, then the clip changes: the tab says which bones, how much, on which frames, and nothing else. The old body
//            is on the frame of the new one at 1x, 0.25x and 2x, the same in every bone that did not change, also held in
//            place; what it tells is the same with In place off. Over it only the old body's colour, beside it its own look
//            (or the material mode the model is in) with both inside the picture, also close up; effects are drawn only when asked for. The clip kept twice is one.
//            A row holds its frame. Delete and Undo. A clip in a file, one for other bones. axe
//   notes    a note on a clip keeps it, and once it is answered its card shows before and now
//   vrm      a VRM's hair swings by itself: the same clip read twice is the same
import './lib/harbour.mjs'
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { clipGlb, tracksGlb } from './lib/clip-glb.mjs'
import { riggedGlb, turned } from './lib/rigged-glb.mjs'
import { buildDir, launch, show, still } from './lib/studio-page.mjs'
import { temporary } from './lib/tmp.mjs'

const outDir = buildDir('node tests/clip-versions.mjs <buildDir> [motion|tab|notes|vrm]', true)
const part = process.argv[3], does = (name) => !part || part === name
process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
const say = (...a) => console.log('[clip-versions]', ...a)
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, not ${b}`)

// ---- the clip before its change ------------------------------------------------------------------------------------------
const CLIP = 'heave', HAND = 20, ELBOW = 12
const times = Array.from({ length: 361 }, (_, f) => f / 60), bend = (axis, deg) => times.flatMap((_, f) => turned(axis, deg(f)))
// Six seconds in which the whole right arm moves and the figure walks 3 m on.
const now = { clip: { name: CLIP, tracks: [
  { name: 'rightUpperArm.quaternion', times, values: bend(2, (f) => 40 + 25 * Math.sin(f * 0.05)) },
  { name: 'rightLowerArm.quaternion', times, values: bend(1, (f) => 50 + 30 * Math.cos(f * 0.07)) },
  { name: 'rightHand.quaternion', times, values: bend(2, (f) => 30 * Math.sin(f * 0.11)) },
  { name: 'hips.position', times, values: times.flatMap((t) => [0, 0.92 + 0.02 * Math.sin(t * 5), t / 2]) },
] } }
const before = structuredClone(now)
const track = (d, name) => d.clip.tracks.find((t) => t.name === name)
const bump = (f) => (Math.abs(f - 120) < 20 ? Math.cos(((f - 120) / 40) * Math.PI) ** 2 : 0)
/** The bone turned by `deg(frame)` about its own `axis`. */
const turn = (name, axis, deg) => {
  const { values: v } = track(before, name + '.quaternion')
  for (let f = 0; f < v.length / 4; f++) {
    const a = (deg(f) * Math.PI) / 360, r = [0, 0, 0, Math.cos(a)], [x, y, z, w] = v.slice(f * 4, f * 4 + 4)
    r[axis] = Math.sin(a)
    v.splice(f * 4, 4, w * r[0] + x * r[3] + y * r[2] - z * r[1], w * r[1] - x * r[2] + y * r[3] + z * r[0], w * r[2] + x * r[1] - y * r[0] + z * r[3], w * r[3] - x * r[0] - y * r[1] - z * r[2])
  }
}
turn('rightHand', 0, () => HAND)
turn('rightLowerArm', 2, (f) => ELBOW * bump(f))
{
  const { values: v, times } = track(before, 'hips.position')
  times.forEach((t, k) => t * 60 >= 199.5 && (v[k * 3 + 1] += 0.06))
}

if (does('motion')) {
  const T = await import('three')
  const { differences, motionOf, nodeAt, pack, unpack } = await import('../apps/studio/versions/pose.ts')
  const bone = Object.assign(new T.Bone(), { name: 'arm' }), face = Object.assign(new T.Mesh(), { name: 'face', morphTargetInfluences: [0], morphTargetDictionary: { Smile: 0 } })
  /** An arm that turns once round in 2 s, `off` degrees ahead, and a face that smiles. */
  const made = (fps, off = 0, smile = 1) => {
    const frames = 2 * fps + 1, { motion, take } = motionOf({ nodes: new Map([['arm', bone]]), faces: [face] }, fps, frames)
    for (let f = 0; f < frames; f++) {
      bone.quaternion.setFromAxisAngle(new T.Vector3(0, 1, 0), (f / fps) * Math.PI + (off * Math.PI) / 180)
      bone.position.set(0, Math.sin(f / fps), 0)
      face.morphTargetInfluences[0] = (smile * f) / frames
      take(f)
    }
    return motion
  }
  const is = made(60), back = await unpack(await pack(is)), a = [], b = []
  assert.deepEqual([back.fps, back.frames, back.nodes, back.faces], [60, 121, ['arm'], [{ mesh: 'face', shapes: ['Smile'] }]])
  for (let f = 0; f < 121; f++) {
    nodeAt(is, 0, f / 60, a), nodeAt(back, 0, f / 60, b)
    near(2 * Math.acos(Math.min(1, a.slice(3, 7).reduce((s, x, i) => s + x * b[i + 3], 0))) * (180 / Math.PI), 0, 0.05, `turn at ${f}`)
    near(a[1], b[1], 1e-4, `place at ${f}`)
  }
  assert.deepEqual(differences(is, back, new Set()), [], 'what is kept is what was read')
  // Between two of its frames: a clip at 30 frames a second against the same at 60.
  assert.deepEqual(differences(is, made(30), new Set()).filter((p) => p.kind !== 'shape'), [], 'other rates of one motion')
  const [smile, arm, ...none] = differences(is, made(60, 9, 0.5), new Set())
  assert.deepEqual([smile.name, smile.kind, smile.worst, arm.name, arm.kind, arm.from, arm.to, none.length], ['Smile', 'shape', 120, 'arm', 'turn', 0, 120, 0], 'half a smile less stands before 9 degrees')
  near(arm.much, 9, 0.05, 'degrees')
  assert.deepEqual(differences(is, made(60, 9), new Set(['arm'])), [], 'what swings by itself')
  say('a motion is kept as it was read, and compared at any rate')
}

const { localEditor } = await import('../apps/api/editor.ts')
const { sampleVRM } = await import('../packages/avatar/sample-vrm.mjs')
/** A file saved as a model, or in the place of one. */
const upload = async (label, bytes, replace) => {
  const { state, revision } = await localEditor()
  return (await localEditor({ action: 'save', base: revision, state, upload: { label, base64: Buffer.from(bytes).toString('base64'), replace } })).state.models.at(-1).id
}
const vrm = await upload('Boxes.vrm', sampleVRM({ name: 'Boxes' }))
/** The figure with the clip as `d` has it, one that lifts an arm and one that hardly moves. */
const figure = (d) => riggedGlb((name) => name, [d.clip, { name: 'salute', tracks: [{ name: 'leftUpperArm.quaternion', times, values: bend(2, (f) => Math.min(60, f)) }] }, { name: 'still', tracks: [{ name: 'neck.quaternion', times, values: bend(1, (f) => 5 * Math.sin(f / 30)) }] }])
const PLACED = 'a1b2c3d4'

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14376, strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await launch(), errors = []
const TAB = '#studio [data-ui="versions"]', ROWS = `${TAB} [data-table="versions"] tbody tr`
try {
  /** A page of a browser of its own, on the figure whose clip is as it was until `changed` is called and the page
   *  is loaded again; or on another item. */
  const open = async (query, other) => {
    const id = other ?? (await upload('Figure.glb', figure(before))), at = `item=model:${id}&${query}`
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 } }), p = await context.newPage()
    p.on('pageerror', (e) => errors.push(e.message))
    await p.addInitScript(() => {
      window.__THREE_DEVTOOLS__ = new EventTarget()
      window.scenes = []
      window.__THREE_DEVTOOLS__.addEventListener('observe', (e) => e.detail.isScene && window.scenes.push(e.detail))
      /** The bodies on stage: a bone of the clip as it is and the same one as it was. */
      window.two = (name) => {
        const found = []
        for (const s of window.scenes) s.traverse((o) => o.name === name && found.push(o))
        const kept = (o) => { for (; o; o = o.parent) if (o.matrixAutoUpdate === false && o.parent?.isScene) return true; return false }
        return [found.find((o) => !kept(o)), found.find(kept)]
      }
    })
    const go = async (url) => {
      await p.goto(url)
      await p.waitForFunction(() => window.__studio?.ready && document.querySelector('canvas[data-ready]'), null, { timeout: 60000 })
      await p.evaluate(() => window.__studio.ready)
    }
    await go(demoURL(base + '?' + at))
    return { p, id, at, go, changed: () => upload('Figure.glb', figure(now), id), run: (id, args) => p.evaluate(([id, args]) => window.__studio.commands.run(id, args), [id, args]) }
  }
  const shown = (p) => p.evaluate(() => window.__studio.versions.shown)
  const until = (p, test, arg) => p.waitForFunction(test, arg, { timeout: 20000 })
  const words = (p, hook) => p.locator(`${TAB} [data-hook="${hook}"]`).textContent()

  if (does('tab')) {
    const { p, id, at, go, changed, run } = await open(`ws=animation&dock=versions&clip=${CLIP}&t=2`)
    await until(p, (clip) => window.__studio.snapshot().clip === clip, CLIP)
    // ---- keep
    await p.locator(`${TAB} [data-cmd="version.keep"]`).click()
    await until(p, () => window.__studio.versions.shown.chosen)
    assert.equal(await words(p, 'versions-sum'), 'Clip vẫn như cũ')
    const first = (await shown(p)).rows
    await run('version.keep')
    assert.deepEqual((await shown(p)).rows, first, 'the same clip kept twice is one version')
    assert.deepEqual(await p.evaluate(() => { const s = window.__studio.snapshot(); return [s.clip, s.t, !!s.run] }), [CLIP, 2, false], 'the held clip stands where it was')

    // ---- the clip changes, and what is different is told
    await changed()
    await go(demoURL(base + '?' + at))
    await until(p, () => window.__studio.versions.shown.chosen)
    const { chosen, rows, view } = await shown(p)
    assert.deepEqual([rows, view], [first, 'over'])
    const from = [...Array(361).keys()].filter((f) => ELBOW * bump(f) >= 1)
    const told = chosen.parts.map((x) => [x.name, x.kind, x.from, x.to])
    assert.deepEqual(told.sort(), [['hips', 'place', 200, 360], ['rightHand', 'turn', 0, 360], ['rightLowerArm', 'turn', from[0], from.at(-1)]])
    const of = (name) => chosen.parts.find((x) => x.name === name)
    near(of('rightHand').much, HAND, 0.1, 'the hand'), near(of('rightLowerArm').much, ELBOW, 0.1, 'the elbow'), near(of('hips').much, 6, 0.1, 'the hips')
    assert.equal(of('rightLowerArm').worst, 120)
    assert.match(await words(p, 'versions-sum'), /^3 chỗ khác, nhiều nhất là rightHand: 20° ở frame \d+$/)
    assert.equal(await p.locator(ROWS).count(), 3)
    say('the bones, degrees, centimetres and frames of a change')

    // ---- one clock: the hand moves in the clip, so another frame would be another angle
    const clocks = (speed) => p.evaluate(async (speed) => {
      const S = window.__studio, seen = []
      S.tl.setSpeed(speed)
      await S.commands.run('time.goto', 60)
      await S.commands.run('play.toggle')
      const [a, b] = window.two('rightHand'), [c, d] = window.two('rightUpperArm'), [e, f] = window.two('hips')
      for (let k = 0; k < 40; k++) {
        await new Promise((r) => requestAnimationFrame(r))
        seen.push([a.quaternion.angleTo(b.quaternion) * (180 / Math.PI), c.quaternion.angleTo(d.quaternion) * (180 / Math.PI), e.position.distanceTo(f.position), S.now().t])
      }
      S.tl.stop(true)
      S.tl.setSpeed(1)
      return seen
    }, speed)
    for (const speed of [1, 0.25, 2]) {
      const seen = await clocks(speed)
      for (const [hand, arm, hips, t] of seen) {
        near(hand, HAND, 0.3, `the hand at ${speed}x`), near(arm, 0, 0.05, `the upper arm at ${speed}x`)
        if (Math.abs(t * 60 - 199.5) > 1.5) near(hips, t * 60 > 200 ? 0.06 : 0, 1e-3, `the hips at frame ${t * 60}, ${speed}x`)
      }
      assert.ok(new Set(seen.map((x) => x[3])).size > 10, 'the clip played')
    }
    // Held on a frame after 200, in place or not, the old hips are 6 cm up and no more.
    let spot
    for (const still of [true, false]) {
      await run('play.still', still)
      await run('time.goto', 300)
      await p.waitForTimeout(150)
      const { apart: [x, y, z], walked } = await p.evaluate(() => { const [a, b] = window.two('hips'); return { apart: b.position.clone().sub(a.position).toArray(), walked: a.getWorldPosition(a.position.clone()).z } })
      near(Math.hypot(x, y, z), 0.06, 2e-3, `the hips, in place ${still}`)
      // The clip has walked 2.5 m by then: In place takes that away, or this said nothing.
      if (still) spot = walked
      else near(Math.abs(walked - spot), 2.5, 0.05, 'the walk with In place off')
    }
    // Kept with In place off, compared with it on: the same. The one that differs stays the one to look at.
    await run('version.keep')
    await run('play.still', true)
    await run('version.keep')
    assert.deepEqual([(await shown(p)).rows.length, (await shown(p)).chosen.id], [2, first[0]], 'In place does not make another version')
    assert.deepEqual((await p.locator(`${TAB} [data-hook="versions-list"] small`).allTextContents()), ['Như bây giờ', 'Có khác'])
    say('one clock at every speed; In place does not matter')

    // ---- the views
    // An effect of the library is placed on the clip, and is there at frame 120.
    const doc = await localEditor()
    await localEditor({ action: 'save', base: doc.revision, state: { ...doc.state, extensions: { ...doc.state.extensions, 'vfx.placed': { version: 1, data: JSON.stringify({ [PLACED]: { effect: 'eteru-weapon-clash', item: 'model:' + id, clip: CLIP, frame: 110, rated: true, offset: [0, 1, 0], scale: 1 } }) } } } })
    await go(demoURL(base + '?' + at))
    await until(p, () => window.__studio.versions.shown.chosen)
    const drawn = () => p.evaluate(async () => {
      await window.__studio.vfx.settled()
      const fx = []
      let n = 0
      for (const s of window.scenes) s.getObjectByName('vfx.placed')?.traverse((o) => (o.isMesh || o.isPoints) && fx.push(o))
      if (!fx.length) throw Error('no effect stands on the clip')
      for (const o of fx) o.onAfterRender = () => n++
      for (let k = 0; k < 5; k++) await new Promise((r) => requestAnimationFrame(r))
      for (const o of fx) o.onAfterRender = () => {}
      return n
    })
    await run('time.goto', 120)
    await p.waitForTimeout(200)
    assert.equal(await drawn(), 0, 'effects are left out')
    await p.locator(`${TAB} [data-cmd="version.effects"]`).click()
    assert.ok((await drawn()) > 0, 'effects are drawn when asked for')
    await run('version.effects', true)
    const looks = () => p.evaluate(() => { const [, b] = window.two('hips'); const all = new Set(); let top = b; while (!top.parent.isScene) top = top.parent; top.traverse((o) => o.isMesh && o.visible && [].concat(o.material).forEach((m) => m.visible && all.add(m.name))); return [...all] })
    assert.deepEqual(await looks(), ['studio_then'], 'over it: one colour')
    const inside = () => p.evaluate(() => {
      const { eye, target } = window.__studio.view(), c = document.querySelector('canvas[data-ready]'), out = []
      for (const o of window.two('head')) {
        o.updateWorldMatrix(true, false)
        const p = o.getWorldPosition(o.position.clone()), at = (v) => [v[0] - eye[0], v[1] - eye[1], v[2] - eye[2]], d = at(target), l = Math.hypot(...d), w = at(p.toArray())
        const ahead = d.map((x) => x / l), right = [-ahead[2], 0, ahead[0]], r = Math.hypot(...right)
        out.push(right.reduce((s, x, i) => s + (x / r) * w[i], 0) / ahead.reduce((s, x, i) => s + x * w[i], 0))
      }
      return { x: out, half: 0.268 * (c.clientWidth / c.clientHeight) }
    })
    await p.locator(`${TAB} [data-view="beside"]`).click()
    const own = await looks()
    assert.ok(!own.includes('studio_then'), 'beside it: its own look')
    // In a material mode both are in it (the material of the weights has no name).
    const modeOf = async (m) => {
      await run('rig.mode', m)
      await p.evaluate(() => window.__studio.rig.ready())
      await p.waitForTimeout(400)
      return looks()
    }
    assert.deepEqual([await modeOf('clay'), await modeOf('weight'), await modeOf('base')], [['studio_clay'], [''], own], 'beside it, in clay, in weights and as it was')
    // This clip walks out of a portrait, with one body or two.
    await run('clip.play', 'salute')
    await until(p, () => !window.__studio.versions.shown.chosen)
    await run('time.goto', 0)
    await run('version.keep')
    for (const shot of ['full', 'portrait', 'back']) {
      await run('camera.shot', shot)
      await p.waitForTimeout(1500)
      const { x: [is, was], half } = await inside()
      assert.ok(was < is && was > -half && is < half, `${shot}: as it was at ${was}, as it is at ${is} of ${half}`)
    }
    await run('camera.shot', 'full')
    await run('clip.play', CLIP)
    await until(p, () => window.__studio.versions.shown.rows.length === 2)
    await run('version.view', 'off')
    assert.equal((await p.evaluate(async () => { await new Promise((r) => setTimeout(r, 100)); return window.__studio.versions.shown.ghost })), null, 'off: nothing')
    await run('version.view', 'over')
    // Another tab on screen: the stage is the user's again.
    await show(p, 'dock:motion')
    await p.waitForTimeout(100)
    assert.equal((await shown(p)).ghost, null, 'the other body goes with the tab')
    await show(p, 'dock:versions')
    say('over it, beside it and off; the effects; both bodies in the picture')

    // ---- a row, by the keyboard
    const row = p.locator(ROWS).filter({ hasText: 'rightLowerArm' }).locator('button')
    await row.focus()
    await p.keyboard.press('Enter')
    await until(p, () => Math.round(window.__studio.snapshot().t * 60) === 120)
    await still(p)
    await p.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') })
    const bad = await p.evaluate((tab) => window.axe.run(tab, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }).then((r) => r.violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 160)}`)), TAB)
    assert.deepEqual(bad, [])

    // ---- delete, undo
    await p.locator(`${TAB} [data-version="${first[0]}"] [data-cmd="version.drop"]`).click()
    await until(p, () => window.__studio.versions.shown.rows.length === 1)
    await run('history.undo')
    await until(p, () => window.__studio.versions.shown.rows.length === 2)
    assert.equal((await shown(p)).chosen.id, first[0], 'the one that differs is the one to look at')
    say('a row holds its frame; delete and undo')

    // ---- one in a file
    const file = (name, bytes) => p.setInputFiles(`${TAB} [data-hook="versions-file"]`, { name, mimeType: 'model/gltf-binary', buffer: Buffer.from(bytes) })
    const some = ['rightHand.quaternion', 'rightUpperArm.quaternion', 'hips.position'].map((n) => track(before, n))
    await file('hand.glb', tracksGlb(CLIP, some))
    await until(p, () => window.__studio.versions.shown.chosen?.id === 'file')
    assert.deepEqual((await shown(p)).chosen.parts.map((x) => [x.name, x.kind]).sort(), [['hips', 'place'], ['rightHand', 'turn']], 'what the file does not say is not different')
    await file('box.glb', clipGlb())
    await until(p, () => !window.__studio.versions.shown.rows.includes('file'))
    assert.match(await words(p, 'versions-sum'), /dành cho bộ xương khác/)
    // Another clip: its own versions, of which there are none; and back.
    await run('clip.play', 'still')
    await until(p, () => !window.__studio.versions.shown.rows.length)
    // The tab is drawn once the store has said that there are none.
    await p.locator(`${TAB} [data-cmd="version.view"]`).first().waitFor({ state: 'hidden' })
    await run('clip.play', CLIP)
    await until(p, () => window.__studio.versions.shown.rows.length === 2)
    say('a clip in a file, one for other bones, another clip')
    await p.context().close()
  }

  if (does('notes')) {
    const { p, id: model, go, changed, run } = await open(`ws=animation&dock=timeline&clip=${CLIP}&t=2`)
    await until(p, (clip) => window.__studio.snapshot().clip === clip, CLIP)
    await run('notes.open')
    await p.fill('[data-dialog="note"] textarea', 'Cổ tay gập quá')
    await run('notes.save')
    await until(p, () => window.__studio.notes.notes.length === 1)
    const id = await p.evaluate(() => window.__studio.notes.notes[0].id)
    await until(p, async () => (await indexedDB.databases()).some((d) => /versions/.test(d.name)))
    await until(p, (id) => window.__studio.versions.of(id), id)
    await show(p, 'tab:notes')
    const card = `[data-note="${id}"]`
    assert.equal(await p.locator(`${card} [data-cmd="version.note"]`).count(), 0, 'nothing to compare before it is answered')
    execFileSync('node', ['tools/studio-note.mjs', 'set', id, 'fixed', 'đã chỉnh cổ tay'], { env: process.env })
    await changed()
    await go(demoURL(base + '?ws=character&item=model:' + model))
    await show(p, 'tab:notes')
    await p.locator(`${card} [data-cmd="version.note"]`).click()
    await until(p, () => window.__studio.versions.shown.chosen?.parts.length === 3)
    assert.deepEqual(await p.evaluate(() => { const s = window.__studio.snapshot(); return [s.ws, s.clip, Math.round(s.t * 60), window.__studio.versions.shown.ghost?.turned] }), ['animation', CLIP, 120, 3])
    say('a note keeps the clip, and its answer is seen over it')
    await p.context().close()
  }

  if (does('vrm')) {
    const { p, run } = await open('ws=animation&dock=versions', vrm)
    await until(p, () => window.__studio.timeline.list().some((c) => c.name === 'walk'))
    await run('clip.play', 'walk')
    await p.waitForTimeout(700)
    await run('version.keep')
    await p.waitForTimeout(900)
    await run('version.keep')
    assert.equal((await shown(p)).rows.length, 1, 'the hair fell another way: the clip is the same')
    assert.match(await p.locator(TAB).textContent(), /tóc và vải/)
    say('the hair of a VRM is left out')
    await p.context().close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
say('OK')
process.exit(0)
