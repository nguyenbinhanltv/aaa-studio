// Studio v2 A4: part skill of tests/studio-workshops.mjs (the Kỹ năng VFX workshop: apps/studio/vfx/layers.ts, skill.ts,
// preset.ts; the seed of apps/studio/replay.ts), on harbour's crane, whose two moves are worked out from their second
// (tests/fixtures/projects/harbour/content/crane.ts); the moves of a fight are in the tests of Studio Demo.
//
// Names: what a layer finds by a checked name, an object and a pool's geometry, is found once both moves have played. Seed:
// runs() of a move with one seed twice and with two seeds come back with the same pictures, the seed as it was after them; the
// seed goes into the link and comes back through restore(). Speed curve [[0,1],[0.4,0.25],[0.6,1],[1,1]]: a fixed-step run
// takes exactly the frames worked out before (here and by the page). Layers: a move playing, each layer (lamp, dust, sparks,
// shake) switched off and on again: 0 shader programs linked, the lights the same; the shake off keeps its gain. The tuned
// shader (the dust): its values are read, its fields are enabled, holding `fade` holds that uniform and null gives it back.
// Presets: "Lưu tệp" writes the preset of now (layers, shake gain, seed, curve, the tuned and held values); on a new page "Mở
// tệp" puts it back, every number within 1e-6; a version 2 file is refused with its reason and changes nothing; undo takes an
// opened file back. The browser's own presets, and the Shader tab's old ones read as "<name> (shader)"; the name offered is a
// free one, and a preset replaced by name is told and undone.
// U2.5 on the boathook, which has no moves: Hình nộm, Hit-stop, Rung and the Lớp section are hidden, and the tab says that no move is
// chosen. The takes of a project's own avatar, which this workshop also plays, are in the tests of Studio Demo.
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
    await ev(() => window.__studio.ui.show('tab:skill'))
    // UX10: the seed, the curve's points, the tuned fields and the JSON file are folded under Nâng cao.
    await ev(() => (document.querySelector('#studio [data-hook="skill-pane"] [data-fold="advanced"]').open = true))
    await wait(300)
  }
  await showTab()
  assert(await ev(() => !!document.querySelector('#studio [data-ui="inspector"] [data-hook="skill-pane"]')?.checkVisibility()), 'no Kỹ năng tab in the inspector of Kỹ năng VFX')

  // ---- The names the layers look for ----
  await ev(() => window.__studio.choose('crane'))
  await page.waitForFunction(() => window.__studio.state().item === 'crane', null, { timeout: 60000 })
  await wait(900)
  for (const id of ['raise', 'drop']) {
    assert(await ev((id) => window.__studio.fx(id), id), 'no move ' + id + ' on the crane')
    await wait(1900)
  }
  r.names = await ev(() => window.__studio.skill.names())
  console.log('names', JSON.stringify(r.names))
  assert.deepEqual(r.names.map((n) => [n.name, n.kind, n.found]), [['crane_lamp', 'object', true], ['winch_sparks', 'geometry', true]], 'the names the layers look for')

  // ---- Seeds ----
  r.seed = {}
  // The crane's moves draw from no Math.random: any two runs are one picture.
  const ran = (x, seeds) => x && x.runs.changed < 0.02 && x.frames === 30 && JSON.stringify(x.seeds) === JSON.stringify(seeds) && x.still.length === 2 && Number.isFinite(x.runs.changed)
  r.seed.same = await ev(([s]) => window.__studio.skill.runs('drop', 30, [s, s]), [SEED])
  console.log('seed same', JSON.stringify(r.seed.same?.runs), 'still', JSON.stringify(r.seed.same?.still))
  assert(ran(r.seed.same, [SEED, SEED]), 'one seed twice did not run: ' + JSON.stringify(r.seed.same))
  r.seed.other = await ev(() => window.__studio.skill.runs('drop', 30, [1, 2]))
  console.log('seeds 1 and 2', JSON.stringify(r.seed.other?.runs))
  assert(ran(r.seed.other, [1, 2]), 'two seeds did not run: ' + JSON.stringify(r.seed.other))
  assert.equal(await ev(() => window.__studio.skill.seed()), SEED, 'the seed is not back after the runs')
  // In the Studio's state: the link carries it, restore() gives it back.
  await ev(() => window.__studio.skill.seed(1234))
  r.seed.link = await ev(() => window.__studio.link())
  assert(/[?&]seed=1234(&|$)/.test(r.seed.link), 'the link has no seed: ' + r.seed.link)
  const back = await ev(async () => ({ r: await window.__studio.restore({ seed: 99 }), seed: window.__studio.skill.seed(), box: document.querySelector('#studio [data-skill="seed"]').value }))
  assert(back.r.applied.includes('seed') && back.seed === 99 && back.box === '99', 'restore({ seed }) ' + JSON.stringify(back))
  await ev((s) => window.__studio.skill.seed(s), SEED)
  assert(!/[?&]seed=/.test(await ev(() => window.__studio.link())), 'the default seed is in the link')

  // ---- The speed curve ----
  await ev((r) => window.__studio.skill.setRamp(r), RAMP)
  r.ramp = await ev(() => window.__studio.skill.measure('raise'))
  r.ramp.mine = framesFor(RAMP, r.ramp.steps)
  console.log('ramp', JSON.stringify(RAMP), JSON.stringify(r.ramp))
  assert.equal(r.ramp.expected, r.ramp.mine, 'the page and this test work out other frame counts')
  assert.equal(r.ramp.frames, r.ramp.expected, 'the curve took other frames than worked out')
  await ev(() => window.__studio.commands.run('skill.rampReset'))
  assert.deepEqual(await ev(() => window.__studio.skill.ramp()), [[0, 1], [1, 1]], 'the curve is not flat again')

  // ---- Layers of a move ----
  const look = () => ev(() => ({ programs: window.__studio.vfx.programs(), lights: JSON.stringify(window.__studio.arena().lights) }))
  await ev(() => window.__studio.fx('raise'))
  await raf(20)
  const l0 = await look()
  const ids = await ev(() => window.__studio.skill.layers().map((l) => l.id))
  r.layers = { ids, ...l0, toggled: [] }
  assert.deepEqual(ids, ['lamp', 'dust', 'sparks', 'shake'], "the crane's layers")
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

  // ---- The tuned shader: read, held, given back ----
  r.tuned = await ev(async () => {
    const s = window.__studio, k = s.skill, held = () => Object.entries(s.shader.heldValues())
    const fields = ['thick: số', 'tint (r g b) x'].map((l) => document.querySelector(`#studio [data-ui="inspector"] [data-hook="skill-pane"] [aria-label="${l}"]`)?.disabled)
    const { tint, thick, fade: was } = k.blade(), key = k.progressKey()
    const back = () => document.querySelector('#studio [data-ui="inspector"] [data-hook="skill-pane"] [data-cmd="skill.hold"]')?.title.replace(/[\d.]+$/, (n) => (Math.abs(n - was) < 0.001 ? 'its own' : n))
    await k.hold(0.5)
    const on = held()
    await new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)))
    const fade = k.blade().fade
    await new Promise((f) => setTimeout(f, 300))
    const says = back()
    await k.hold(null)
    return { tint, thick, key, on, fade, says, off: held(), fields }
  })
  console.log('tuned', JSON.stringify(r.tuned))
  assert(r.tuned.key, 'the Shader tab has no key for the tuned shader')
  assert.deepEqual(r.tuned, { tint: [0.75, 0.68, 0.58], thick: 1, key: r.tuned.key, on: [[r.tuned.key + '|fade', 0.5]], fade: 0.5, says: 'Trả lại: its own', off: [], fields: [false, false] }, 'the tuned shader')
  r.sections = await ev(() => [...document.querySelectorAll('#studio [data-ui="inspector"] [data-hook="skill-pane"] [data-hook="skill-section"]')].map((x) => [x.querySelector('h3').textContent, x.checkVisibility()]))
  assert.deepEqual(r.sections.filter(([n]) => n === 'Lớp' || n === 'Bụi'), [['Lớp', true], ['Bụi', true]], 'sections on the crane: ' + JSON.stringify(r.sections))
  // A part of one box has the box's label for its heading, and no other over it that says the same.
  r.once = await ev(() => { const pane = document.querySelector('#studio [data-ui="inspector"] [data-hook="skill-pane"]'), box = pane.querySelector('[data-skill="seed"]'); return [[...pane.querySelectorAll('h3, h4, label')].filter((e) => e.textContent.trim() === 'Seed').length, box.labels.length] })
  assert.deepEqual(r.once, [1, 1], 'Seed is said more than once, or its box has no label: ' + r.once)

  // ---- Presets: the browser's own, the Shader tab's old ones ----
  r.presets = await ev(async () => {
    const k = window.__studio.skill
    localStorage.setItem('harbour:studio_shader_presets_v1', JSON.stringify({ cũ: { 'no-such-material': { uTime: 1 } } }))
    k.save('a4-test')
    const list = k.presets()
    await k.remove('a4-test')
    const after = k.presets()
    localStorage.removeItem('harbour:studio_shader_presets_v1')
    return { list, after }
  })
  assert(r.presets.list.includes('a4-test') && r.presets.list.includes('cũ (shader)') && !r.presets.after.includes('a4-test'), 'stored presets ' + JSON.stringify(r.presets))
  // Saving never loses an older preset: the dialog offers a free name, and a name used twice is told and undone.
  r.kept = await ev(async () => {
    const k = window.__studio.skill, run = window.__studio.commands.run, tick = () => new Promise((d) => setTimeout(d, 250)), out = {}
    const seedOf = (name) => (run('skill.preset', name), window.__studio.replay.seed ?? +document.querySelector('#studio input[data-skill="seed"]').value)
    const was = seedOf('') || +document.querySelector('#studio input[data-skill="seed"]').value
    run('skill.seed', 21); k.save('kỹ năng 1'); k.save('kỹ năng 2')
    run('skill.removePreset', 'kỹ năng 1')
    run('skill.seed', 77)
    run('skill.savePreset'); await tick()
    out.offered = document.querySelector('[data-dialog="skill-preset"] input').value
    document.querySelector('[data-dialog="skill-preset"] [data-hook="dialog-footer"] button').click(); await tick()
    run('skill.savePreset', 'kỹ năng 2'); await tick()
    out.toast = [...document.querySelectorAll('[data-hook="toast"]')].at(-1)?.textContent ?? ''
    out.replaced = seedOf('kỹ năng 2')
    ;[...document.querySelectorAll('[data-hook="toast"] button')].at(-1).click(); await tick()
    out.undone = seedOf('kỹ năng 2')
    run('skill.removePreset', 'kỹ năng 2'); run('skill.seed', was)
    return out
  })
  assert.deepEqual({ ...r.kept, toast: /kỹ năng 2/.test(r.kept.toast) }, { offered: 'kỹ năng 1', toast: true, replaced: 77, undone: 21 }, 'a skill preset is lost: ' + JSON.stringify(r.kept))

  // ---- Lưu tệp, reload, Mở tệp ----
  await ev(async () => {
    const s = window.__studio, k = s.skill
    await s.commands.run('skill.layer', { id: 'lamp', on: false })
    await s.commands.run('skill.layer', { id: 'dust', on: false })
    await s.commands.run('skill.gain', 0.4)
    await k.seed(4242)
    await k.hold(0.25)
    await k.setRamp([[0, 1], [0.4, 0.25], [0.6, 1], [1, 1]])
  })
  const want = await ev(() => window.__studio.skill.current())
  assert(!want.layers.lamp.on && !want.layers.dust.on && Math.abs(want.layers.shake.gain - 0.4) < 1e-9 && want.seed === 4242 && want.ramp.length === 4 && want.blade.thick === 1 && Object.values(want.uniforms).join() === '0.25', 'the preset of now: ' + JSON.stringify(want))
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
  await page.waitForFunction(() => window.__studio?.skill && window.__studio.ready, null, { timeout: 60000 })
  await ev(() => window.__studio.ready)
  await ev(() => window.__studio.choose('crane'))
  await page.waitForFunction(() => window.__studio.state().item === 'crane', null, { timeout: 60000 })
  await wait(1200)
  await showTab()
  const fresh = await ev(() => window.__studio.skill.current())
  assert(fresh.seed === SEED && fresh.layers.lamp.on && !fresh.uniforms, 'a reloaded page starts from the defaults: ' + JSON.stringify(fresh))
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
  assert(undone.seed === SEED && undone.layers.lamp.on && !undone.uniforms, 'undo does not take the opened file back: ' + JSON.stringify(undone))
  fs.rmSync(dir, { recursive: true, force: true })

  // ---- U2.5: an item without moves ----
  await ev(() => window.__studio.choose('w:boathook'))
  await page.waitForFunction(() => window.__studio.state().item === 'w:boathook', null, { timeout: 60000 })
  await wait(600)
  await showTab()
  r.inert = await ev(() => {
    const seen = (el) => !!el && el.checkVisibility()
    const head = document.querySelector('#studio [data-hook="moves-head"]'), pane = document.querySelector('#studio [data-ui="inspector"] [data-hook="skill-pane"]')
    return {
      hidden: { dummy: !seen(head.querySelector('[data-act="dummy"]')), hitstop: !seen(head.querySelector('[data-cmd="arena.hitstop"]')), shake: !seen(head.querySelector('[data-cmd="arena.shake"]')), layers: !seen(pane.querySelector('[data-cmd="skill.layer"]')), gain: !seen(pane.querySelector('[data-skill="gain"]')) },
      source: pane.querySelector('[data-hook="skill-source"]').textContent,
      note: seen(pane.querySelector('[data-hook="skill-fight-note"]')),
    }
  })
  console.log('the boathook in Kỹ năng VFX', JSON.stringify(r.inert))
  assert.deepEqual(r.inert, { hidden: { dummy: true, hitstop: true, shake: true, layers: true, gain: true }, source: 'Nguồn: Chưa chọn chiêu', note: true }, 'an item without moves')
  await page.close()
  console.log('skill', JSON.stringify({ names: r.names.length, seedSame: r.seed.same.runs, seedOther: r.seed.other.runs, ramp: { expected: r.ramp.expected, frames: r.ramp.frames }, layers: r.layers.ids.length }))
}
