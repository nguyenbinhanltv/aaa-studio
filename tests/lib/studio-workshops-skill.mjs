// Studio v2 A4: part skill of tests/studio-workshops.mjs (the Kỹ năng VFX workshop: apps/studio/vfx/layers.ts, skill.ts,
// preset.ts; the seed of apps/studio/replay.ts).
//
// Names: every name of the shockwave table (layers.ts SHOCK) is found in the scene, the impact kit's shapes once
// Qingxiao's dodge and Echo Slam have drawn them. Layers: Qingxiao's R (game:qing:R) playing, each layer switched off and on again
// (the six of the move, and a held uniform's shader:<k>): 0 shader programs linked, the lights the same; held on one frame
// of the move, the blade and its rig switched off change the picture, and switched on again give it back. Hold: the sword
// rig's uProgress held at 0.5 reads 0.5 on every one of 120 frames of the move playing, with 0 childList records in the
// inspector. Seed: two runs of one seed differ no more than the replay part of tests/studio-lab.mjs allows (2 x the held
// frame's own change + 0.002); two seeds on Echo Slam (Q, havoc's sparks) differ (changed > 0); the seed goes into the link
// and comes back through restore(). Speed curve [[0,1],[0.4,0.25],[0.6,1],[1,1]]: a fixed-step run takes exactly the
// frames worked out before (here and by the page), and two runs under it give the same picture. Presets: "Lưu tệp" writes
// the preset of now (layers, shake gain, seed, curve, blade, held uniforms); on a new page "Mở tệp" puts it back, every
// number within 1e-6; a version 2 file is refused with its reason and changes nothing; undo takes an opened file back.
// The browser's own presets, and the Shader tab's old ones read as "<name> (shader)".
import { demoURL } from './demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const SEED = 0x9e3779b9
const RAMP = [[0, 1], [0.4, 0.25], [0.6, 1], [1, 1]]
/** The same count as apps/studio/vfx/preset.ts rampSteps, written again here. */
function framesFor(ramp, steps) {
  const rate = (u) => {
    if (u <= ramp[0][0]) return ramp[0][1]
    for (let i = 1; i < ramp.length; i++) if (u <= ramp[i][0]) { const [t0, r0] = ramp[i - 1], [t1, r1] = ramp[i]; return r0 + ((r1 - r0) * (u - t0)) / (t1 - t0) }
    return ramp.at(-1)[1]
  }
  let done = 0, acc = 0, frames = 0
  while (done < steps) { acc += rate(done / steps); const n = Math.min(steps - done, Math.floor(acc + 1e-9)); acc -= n; done += n; frames++ }
  return frames
}
const close = (a, b, where) => {
  if (typeof a === 'number' && typeof b === 'number') return assert(Math.abs(a - b) < 1e-6, `${where}: ${a} != ${b}`)
  if (Array.isArray(a) && Array.isArray(b)) { assert.equal(a.length, b.length, where + ': length'); return a.forEach((x, i) => close(x, b[i], `${where}[${i}]`)) }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort(), where + ': keys')
    for (const k of Object.keys(a)) close(a[k], b[k], `${where}.${k}`)
    return
  }
  assert.equal(a, b, where)
}

export async function skillPart({ open, base, report }) {
  const r = (report.skill = {})
  const page = await open(base + 'studio')
  const ev = (fn, arg) => page.evaluate(fn, arg)
  const wait = (ms) => page.waitForTimeout(ms)
  const raf = (n = 1) => ev((n) => new Promise((f) => { const go = () => (n-- > 0 ? requestAnimationFrame(go) : f()); go() }), n)
  const showTab = async () => {
    await ev(() => window.__studio.ui.show('ws:vfx'))
    await ev(() => window.__studio.ui.show('tab:Kỹ năng'))
    await wait(300)
  }
  await showTab()
  assert(await ev(() => !!document.querySelector('#studio [data-ui="inspector"] .sk-pane')?.checkVisibility()), 'no Kỹ năng tab in the inspector of Kỹ năng VFX')

  // ---- The shockwave name table ----
  await ev(() => window.__studio.choose('qing'))
  await wait(900)
  for (const id of ['dodge', 'Q']) {
    await ev((id) => window.__studio.fx(id), id)
    await page.waitForFunction(() => window.__studio.skill.names().every((n) => n.found), null, { timeout: 4000 }).catch(() => {})
    await wait(300)
  }
  r.names = await ev(() => window.__studio.skill.names())
  console.log('names', JSON.stringify(r.names.map((n) => `${n.name} (${n.file}) ${n.found ? 'found' : 'MISSING'}`)))
  assert.deepEqual(r.names.filter((n) => !n.found).map((n) => n.name), [], 'shockwave names no longer in the game')

  // ---- Seeds (Qingxiao) ----
  // Echo Slam 30 steps in: its fissures and havoc's sparks are drawn from Math.random (E 45 steps in has none left).
  const same = (x) => x.runs.changed <= 2 * Math.max(...x.still.map((s) => s.changed)) + 0.002
  r.seed = {}
  r.seed.same = await ev(([s]) => window.__studio.skill.runs('Q', 30, [s, s]), [SEED])
  console.log('seed same', JSON.stringify(r.seed.same.runs), 'still', JSON.stringify(r.seed.same.still))
  assert(same(r.seed.same), 'one seed twice is not the same: ' + JSON.stringify(r.seed.same))
  r.seed.other = await ev(() => window.__studio.skill.runs('Q', 30, [1, 2]))
  console.log('seeds 1 and 2', JSON.stringify(r.seed.other.runs))
  assert(r.seed.other.runs.changed > 0, 'two seeds give the same picture of Qingxiao Q: ' + JSON.stringify(r.seed.other))
  assert.equal(await ev(() => window.__studio.skill.seed()), SEED, 'the seed is not back after the runs')
  // In the Studio's state: the link carries it, restore() gives it back.
  await ev(() => window.__studio.skill.seed(1234))
  r.seed.link = await ev(() => window.__studio.link())
  assert(/[?&]seed=1234(&|$)/.test(r.seed.link), 'the link has no seed: ' + r.seed.link)
  const back = await ev(async () => ({ r: await window.__studio.restore({ seed: 99 }), seed: window.__studio.skill.seed(), box: document.querySelector('#studio [data-skill="seed"]').value }))
  assert(back.r.applied.includes('seed') && back.seed === 99 && back.box === '99', 'restore({ seed }) ' + JSON.stringify(back))
  await ev((s) => window.__studio.skill.seed(s), SEED)
  assert(!/[?&]seed=/.test(await ev(() => window.__studio.link())), 'the default seed is in the link')

  // ---- The speed curve (Qingxiao E) ----
  await ev((r) => window.__studio.skill.setRamp(r), RAMP)
  r.ramp = await ev(() => window.__studio.skill.measure('E'))
  r.ramp.mine = framesFor(RAMP, r.ramp.steps)
  console.log('ramp', JSON.stringify(RAMP), JSON.stringify(r.ramp))
  assert.equal(r.ramp.expected, r.ramp.mine, 'the page and this test work out other frame counts')
  assert.equal(r.ramp.frames, r.ramp.expected, 'the curve took other frames than worked out')
  r.ramp.twice = await ev(() => window.__studio.replay.check('E', 70))
  console.log('ramp twice', JSON.stringify(r.ramp.twice.runs), 'still', JSON.stringify(r.ramp.twice.still))
  assert(same(r.ramp.twice), 'two runs under the curve differ: ' + JSON.stringify(r.ramp.twice))
  await ev(() => window.__studio.commands.run('skill.rampReset'))
  assert.deepEqual(await ev(() => window.__studio.skill.ramp()), [[0, 1], [1, 1]], 'the curve is not flat again')

  // ---- Layers on Qingxiao's R ----
  const look = () => ev(() => ({ programs: window.__studio.vfx.programs(), lights: JSON.stringify(window.__studio.arena().lights) }))
  // A held uniform for the shader:<k> layer, then the move playing.
  await ev(() => window.__studio.skill.hold(0.3))
  await ev(() => window.__studio.fx('R'))
  await raf(20)
  const l0 = await look()
  const ids = await ev(() => window.__studio.skill.layers().map((l) => l.id))
  r.layers = { ids, ...l0, toggled: [] }
  assert(['blade', 'sword-rig', 'trail', 'shockwave', 'shake'].every((id) => ids.includes(id)) && ids.some((id) => id.startsWith('shader:')), 'layers of game:qing:R: ' + ids)
  assert.equal(await ev(() => window.__studio.vfx.active()?.id), 'game:qing:R', 'the active source is not game:qing:R')
  assert.deepEqual(await ev(() => window.__studio.vfx.layers().map((l) => l.id)), ids, "the player's rows are not the move's layers")
  for (const id of ids) {
    await ev((id) => window.__studio.skill.setLayer(id, false), id)
    await raf(8)
    const offNow = await ev((id) => window.__studio.skill.layers().find((l) => l.id === id)?.on, id)
    await ev((id) => window.__studio.skill.setLayer(id, true), id)
    await raf(8)
    const l = await look()
    r.layers.toggled.push({ id, off: offNow === false, ...l })
    assert.equal(offNow, false, id + ' did not switch off')
    assert.equal(l.programs, l0.programs, `${id}: ${l.programs - l0.programs} shader programs linked`)
    assert.equal(l.lights, l0.lights, id + ': the lights changed')
  }
  const shakeOff = await ev(async () => {
    await window.__studio.skill.setLayer('shake', false)
    const t = window.__studio.skill.current().layers.shake
    await window.__studio.skill.setLayer('shake', true)
    return { t }
  })
  assert(shakeOff.t.on === false && shakeOff.t.gain === 1, 'the shake layer off keeps its gain: ' + JSON.stringify(shakeOff))
  console.log('layers', ids.join(' '), 'programs', l0.programs)
  // Held on one frame: the blade and its rig hidden change the picture; shown again, the picture comes back.
  await ev(() => window.__studio.skill.hold(null))
  await raf(4)
  await ev(() => window.__studio.vfx.pick('game:qing:R'))
  await ev(() => window.__studio.vfx.seek(150))
  await page.waitForFunction(() => window.__studio.replay.fixed() && window.__studio.vfx.active()?.id === 'game:qing:R', null, { timeout: 20000 })
  await raf(40)
  r.layers.pictures = await ev(async () => {
    const v = window.__studio.vfx, k = window.__studio.skill
    v.forget()
    const a = await v.shot()
    await k.setLayer('blade', false)
    await k.setLayer('sword-rig', false)
    const b = await v.shot()
    await k.setLayer('blade', true)
    await k.setLayer('sword-rig', true)
    const c = await v.shot()
    const still = await v.shot()
    await window.__studio.commands.run('vfx.resume')
    return { hidden: v.diff(a, b), shown: v.diff(a, c), still: v.diff(c, still) }
  })
  console.log('blade hidden', JSON.stringify(r.layers.pictures))
  assert(r.layers.pictures.hidden.changed > r.layers.pictures.still.changed + 0.0005, 'hiding the blade and its rig changes nothing: ' + JSON.stringify(r.layers.pictures))
  assert(r.layers.pictures.shown.changed <= 2 * r.layers.pictures.still.changed + 0.002, 'the picture is not back with the layers on: ' + JSON.stringify(r.layers.pictures))

  // ---- uProgress held at 0.5 over 120 frames of the move ----
  await wait(500)
  r.hold = await ev(async () => {
    const s = window.__studio, k = s.skill
    await k.hold(0.5)
    const key = k.progressKey()
    await s.fx('R')
    const frame = () => new Promise((f) => requestAnimationFrame(f))
    for (let i = 0; i < 10; i++) await frame()
    const ins = document.querySelector('#studio [data-ui="inspector"]')
    let child = 0
    const mo = new MutationObserver((rs) => (child += rs.filter((x) => x.type === 'childList').length))
    mo.observe(ins, { childList: true, subtree: true })
    const seen = []
    for (let i = 0; i < 120; i++) {
      await frame()
      seen.push(s.shader.value(key, 'uProgress'))
    }
    await new Promise((f) => setTimeout(f, 0))
    mo.disconnect()
    const bad = seen.filter((x) => x !== 0.5)
    await k.hold(null)
    return { key, frames: seen.length, bad: bad.length, first: bad.slice(0, 5), child, game: s.shader.value(key, 'uProgress') }
  })
  console.log('hold', JSON.stringify(r.hold))
  assert.equal(r.hold.frames, 120)
  assert.equal(r.hold.bad, 0, 'uProgress was not 0.5 on every frame: ' + JSON.stringify(r.hold.first))
  assert.equal(r.hold.child, 0, r.hold.child + ' childList records in the inspector while the move played')

  // ---- Presets: the browser's own, the Shader tab's old ones ----
  r.presets = await ev(async () => {
    const k = window.__studio.skill
    localStorage.setItem('studio-demo:studio_shader_presets_v1', JSON.stringify({ cũ: { 'no-such-material': { uTime: 1 } } }))
    k.save('a4-test')
    const list = k.presets()
    await k.remove('a4-test')
    const after = k.presets()
    localStorage.removeItem('studio-demo:studio_shader_presets_v1')
    return { list, after }
  })
  assert(r.presets.list.includes('a4-test') && r.presets.list.includes('cũ (shader)') && !r.presets.after.includes('a4-test'), 'stored presets ' + JSON.stringify(r.presets))

  // ---- Lưu tệp, reload, Mở tệp ----
  await ev(async () => {
    const s = window.__studio, k = s.skill
    await s.commands.run('skill.layer', { id: 'trail', on: false })
    await s.commands.run('skill.layer', { id: 'shockwave', on: false })
    await s.commands.run('skill.gain', 0.4)
    await k.seed(4242)
    await k.setRamp([[0, 1], [0.4, 0.25], [0.6, 1], [1, 1]])
    await k.hold(0.5)
  })
  // The blade through its fields, as a hand would.
  const setBox = async (sel, v) => {
    await page.fill(sel, String(v))
    await page.press(sel, 'Enter')
  }
  await setBox('#studio [data-ui="inspector"] .sk-pane [aria-label="erosion: số"]', 0.0725)
  await setBox('#studio [data-ui="inspector"] .sk-pane [aria-label="ink (r g b) x"]', 0.03)
  await setBox('#studio [data-ui="inspector"] .sk-pane [aria-label="qi (r g b) z"]', 1.5)
  const want = await ev(() => window.__studio.skill.current())
  assert(want.blade && Math.abs(want.blade.erosion - 0.0725) < 1e-9 && Math.abs(want.blade.ink[0] - 0.03) < 1e-6 && Math.abs(want.blade.qi[2] - 1.5) < 1e-6, 'the blade fields did not set the blade: ' + JSON.stringify(want.blade))
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.click('#studio [data-ui="inspector"] [data-cmd="skill.download"]')])
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-skill-'))
  const file = path.join(dir, download.suggestedFilename())
  await download.saveAs(file)
  const saved = JSON.parse(fs.readFileSync(file, 'utf8'))
  r.file = { name: download.suggestedFilename(), saved }
  console.log('file', download.suggestedFilename(), JSON.stringify(saved))
  close(saved, want, 'the file')
  assert.equal(saved.schema, 'vesper-skill-preset')
  assert.equal(saved.version, 1)
  // A new page on the bare address: the old one's address bar follows the Studio (L7), and its seed and held uniforms
  // would come back through the link without the file.
  await page.goto(demoURL(base + 'studio'))
  await page.waitForSelector('canvas[data-ready]', { timeout: 120000 })
  await page.waitForFunction(() => window.__studio?.skill && window.__fox?.studio, null, { timeout: 60000 })
  await ev(() => window.__studio.choose('qing'))
  await wait(1200)
  await showTab()
  const fresh = await ev(() => window.__studio.skill.current())
  assert(fresh.seed === SEED && fresh.layers.trail.on && !fresh.uniforms, 'a reloaded page starts from the defaults: ' + JSON.stringify(fresh))
  await page.setInputFiles('#studio [data-skill="file"]', file)
  await page.waitForFunction(() => window.__studio.skill.lastOpen(), null, { timeout: 10000 })
  const opened = await ev(() => ({ last: window.__studio.skill.lastOpen(), now: window.__studio.skill.current(), seedBox: document.querySelector('#studio [data-skill="seed"]').value, held: window.__studio.shader.heldValues() }))
  assert(opened.last.ok, 'the file was not opened: ' + JSON.stringify(opened.last))
  const { source: _a, ...nowRest } = opened.now
  const { source: _b, ...savedRest } = saved
  close(nowRest, savedRest, 'opened after a reload')
  assert.equal(opened.now.source, saved.source, 'the source')
  assert.equal(opened.seedBox, '4242', 'the seed box')
  r.file.opened = opened.now
  // A version 2 file: refused, with its reason; nothing changes.
  const v2 = path.join(dir, 'v2.json')
  fs.writeFileSync(v2, JSON.stringify({ ...saved, version: 2, seed: 7 }))
  await page.setInputFiles('#studio [data-skill="file"]', v2)
  await page.waitForFunction(() => window.__studio.skill.lastOpen()?.ok === false, null, { timeout: 10000 })
  const refused = await ev(() => ({ last: window.__studio.skill.lastOpen(), now: window.__studio.skill.current() }))
  console.log('version 2:', JSON.stringify(refused.last))
  assert(/phiên bản 2/.test(refused.last.reason), 'the reason does not name the version: ' + refused.last.reason)
  close(refused.now, opened.now, 'after the version 2 file')
  r.file.refused = refused.last
  // Undo takes the opened file back to the defaults.
  const undone = await ev(() => (window.__studio.history.undo(), window.__studio.skill.current()))
  assert(undone.seed === SEED && undone.layers.trail.on && !undone.uniforms, 'undo does not take the opened file back: ' + JSON.stringify(undone))
  fs.rmSync(dir, { recursive: true, force: true })
  await page.close()
  console.log('skill', JSON.stringify({ names: r.names.length, seedSame: r.seed.same.runs, seedOther: r.seed.other.runs, ramp: { expected: r.ramp.expected, frames: r.ramp.frames }, layers: r.layers.ids.length, hold: r.hold.bad }))
}
