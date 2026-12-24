// Studio v2 A4: part skill of tests/studio-workshops.mjs (the Kỹ năng VFX workshop: apps/studio/vfx/layers.ts, skill.ts,
// preset.ts; the seed of apps/studio/replay.ts).
//
// Since 2026-12-21 the stand-in fighter has no moves: the game moves left are the Tacet Construct's two strikes
// (projects/studio-demo/studio/effects/moves.ts, game:tacet:parry and game:tacet:dodge), and no blade style is in the scene.
// Names: every object of the shockwave layer's name table (projects/studio-demo/studio/effects/catalog.ts LAYERS) is found in the scene once both strikes have played (the
// impact kit's shapes, which only Qingxiao's dodge and Echo Slam drew, are logged). Layers: the parry playing, each layer
// switched off and on again (blade, trail, shockwave, shake): 0 shader programs linked, the lights the same; the shake off
// keeps its gain. No blade: blade() and progressKey() are null, holding uProgress holds nothing and the blade's fields are
// disabled. Seed: runs() of the parry with one seed twice and with two seeds come back, the seed as it was after them
// (the construct's strikes do not give the same picture twice in fixed steps, before this branch too, so the pictures are
// only logged); the seed goes into the link and comes back through restore(). Speed curve
// [[0,1],[0.4,0.25],[0.6,1],[1,1]]: a fixed-step run of the parry takes exactly the frames worked out before (here and by
// the page). Presets: "Lưu tệp" writes the preset of now (layers, shake gain, seed, curve); on a new page "Mở tệp" puts it
// back, every number within 1e-6; a version 2 file is refused with its reason and changes nothing; undo takes an opened
// file back. The browser's own presets, and the Shader tab's old ones read as "<name> (shader)"; the name offered is a
// free one, and a preset replaced by name is told and undone.
// U2.5: on the construct the Lớp section shows and the Kiếm section (no blade style) is hidden.
// U2.2 and U2.5 on HIYUKI, whose effects are takes (pure sources, apps/studio/vfx/sources.ts): the speed curve on the take
// HYK_CHAIN_1 (1.9 s, 113 steps) takes exactly the frames worked out; the seed's two runs of it come back the same (a
// take draws from no Math.random); Hình nộm, Hit-stop, Rung, the Lớp and Kiếm sections are hidden, every control left
// in the move head, the takes and the Kỹ năng tab is enabled, the tab names the take, and Phát lại plays it again.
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

  // ---- The shockwave name table ----
  await ev(() => window.__studio.choose('tacet'))
  await page.waitForFunction(() => window.__studio.now().name === 'Idle', null, { timeout: 60000 })
  await wait(900)
  for (const id of ['parry', 'dodge']) {
    assert(await ev((id) => window.__studio.fx(id), id), 'no move ' + id + ' on the Tacet Construct')
    await page.waitForFunction(() => window.__studio.skill.names().every((n) => n.found || n.kind === 'geometry'), null, { timeout: 4000 }).catch(() => {})
    await wait(1500)
  }
  r.names = await ev(() => window.__studio.skill.names())
  console.log('names', JSON.stringify(r.names.map((n) => `${n.name} (${n.file}) ${n.found ? 'found' : n.kind === 'geometry' ? 'not drawn' : 'MISSING'}`)))
  assert.deepEqual(r.names.filter((n) => !n.found && n.kind === 'object').map((n) => n.name), [], 'shockwave names no longer in the game')

  // ---- Seeds (the construct's parry) ----
  r.seed = {}
  const ran = (x, seeds) => x && x.frames === 30 && JSON.stringify(x.seeds) === JSON.stringify(seeds) && x.still.length === 2 && Number.isFinite(x.runs.changed)
  r.seed.same = await ev(([s]) => window.__studio.skill.runs('parry', 30, [s, s]), [SEED])
  console.log('seed same', JSON.stringify(r.seed.same?.runs), 'still', JSON.stringify(r.seed.same?.still))
  assert(ran(r.seed.same, [SEED, SEED]), 'one seed twice did not run: ' + JSON.stringify(r.seed.same))
  r.seed.other = await ev(() => window.__studio.skill.runs('parry', 30, [1, 2]))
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

  // ---- The speed curve (the construct's parry) ----
  await ev((r) => window.__studio.skill.setRamp(r), RAMP)
  r.ramp = await ev(() => window.__studio.skill.measure('parry'))
  r.ramp.mine = framesFor(RAMP, r.ramp.steps)
  console.log('ramp', JSON.stringify(RAMP), JSON.stringify(r.ramp))
  assert.equal(r.ramp.expected, r.ramp.mine, 'the page and this test work out other frame counts')
  assert.equal(r.ramp.frames, r.ramp.expected, 'the curve took other frames than worked out')
  await ev(() => window.__studio.commands.run('skill.rampReset'))
  assert.deepEqual(await ev(() => window.__studio.skill.ramp()), [[0, 1], [1, 1]], 'the curve is not flat again')

  // ---- Layers on the construct's parry ----
  const look = () => ev(() => ({ programs: window.__studio.vfx.programs(), lights: JSON.stringify(window.__studio.arena().lights) }))
  await ev(() => window.__studio.fx('parry'))
  await raf(20)
  const l0 = await look()
  const ids = await ev(() => window.__studio.skill.layers().map((l) => l.id))
  r.layers = { ids, ...l0, toggled: [] }
  assert.deepEqual(ids, ['blade', 'trail', 'shockwave', 'shake'], 'layers of game:tacet:parry')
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

  // ---- No blade style in the scene: nothing to read, hold or set ----
  r.blade = await ev(async () => {
    const s = window.__studio, k = s.skill
    await k.hold(0.5)
    const fields = ['erosion: số', 'ink (r g b) x', 'qi (r g b) z'].map((l) => document.querySelector(`#studio [data-ui="inspector"] [data-hook="skill-pane"] [aria-label="${l}"]`)?.disabled)
    return { blade: k.blade(), key: k.progressKey(), held: s.shader.heldValues(), uniforms: k.current().uniforms ?? null, fields }
  })
  console.log('blade', JSON.stringify(r.blade))
  assert.deepEqual(r.blade, { blade: null, key: null, held: {}, uniforms: null, fields: [true, true, true] }, 'a blade without a blade style in the scene')
  // U2.5: the fight's item shows its layers and shake; no blade style, no Kiếm section.
  r.sections = await ev(() => [...document.querySelectorAll('#studio [data-ui="inspector"] [data-hook="skill-pane"] [data-hook="skill-section"]')].map((x) => [x.querySelector('h3').textContent, x.checkVisibility()]))
  assert.deepEqual(r.sections.filter(([n]) => n === 'Lớp' || n === 'Kiếm'), [['Lớp', true], ['Kiếm', false]], 'sections on the construct: ' + JSON.stringify(r.sections))
  // A part of one box has the box's label for its heading, and no other over it that says the same.
  r.once = await ev(() => { const pane = document.querySelector('#studio [data-ui="inspector"] [data-hook="skill-pane"]'), box = pane.querySelector('[data-skill="seed"]'); return [[...pane.querySelectorAll('h3, h4, label')].filter((e) => e.textContent.trim() === 'Seed').length, box.labels.length] })
  assert.deepEqual(r.once, [1, 1], 'Seed is said more than once, or its box has no label: ' + r.once)
  await ev(() => window.__studio.skill.hold(null))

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
    await s.commands.run('skill.layer', { id: 'trail', on: false })
    await s.commands.run('skill.layer', { id: 'shockwave', on: false })
    await s.commands.run('skill.gain', 0.4)
    await k.seed(4242)
    await k.setRamp([[0, 1], [0.4, 0.25], [0.6, 1], [1, 1]])
  })
  const want = await ev(() => window.__studio.skill.current())
  assert(!want.layers.trail.on && !want.layers.shockwave.on && Math.abs(want.layers.shake.gain - 0.4) < 1e-9 && want.seed === 4242 && want.ramp.length === 4, 'the preset of now: ' + JSON.stringify(want))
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
  await ev(() => window.__studio.choose('tacet'))
  await page.waitForFunction(() => window.__studio.now().name === 'Idle', null, { timeout: 60000 })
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

  // ---- U2.2, U2.5: HIYUKI's takes ----
  const take = 'clip:hiyuki:HYK_CHAIN_1'
  await ev(() => window.__studio.choose('hiyuki'))
  await page.waitForFunction((id) => window.__studio.vfx.sources('clip').some((s) => s.id === id), take, { timeout: 60000 })
  await showTab()
  await ev((r) => window.__studio.skill.setRamp(r), RAMP)
  r.take = { ramp: await ev((id) => window.__studio.skill.measure(id), take) }
  console.log('take ramp', JSON.stringify(r.take.ramp))
  assert(r.take.ramp, 'the curve does not take ' + take)
  const src = await ev((id) => window.__studio.vfx.sources('clip').find((s) => s.id === id), take)
  assert.equal(r.take.ramp.steps, Math.round((src.frames / src.fps) * 60), 'the take\'s length in steps')
  assert.equal(r.take.ramp.expected, framesFor(RAMP, r.take.ramp.steps), 'the page and this test work out other frame counts for the take')
  assert.equal(r.take.ramp.frames, r.take.ramp.expected, 'the curve took other frames on the take than worked out')
  await ev(() => window.__studio.commands.run('skill.rampReset'))
  r.take.seed = await ev((id) => window.__studio.skill.runs(id, 30, [1, 2]), take)
  console.log('take seeds 1 and 2', JSON.stringify(r.take.seed?.runs))
  assert(ran(r.take.seed, [1, 2]), 'two seeds did not run the take: ' + JSON.stringify(r.take.seed))
  assert(r.take.seed.runs.changed < 0.02, 'the take differs between two seeds: ' + JSON.stringify(r.take.seed.runs))
  // The take on the bar, played from the list.
  await ev((id) => window.__studio.vfx.pick(id), take)
  await raf(10)
  r.inert = await ev(() => {
    const seen = (el) => !!el && el.checkVisibility()
    const head = document.querySelector('#studio [data-hook="moves-head"]'), moves = head.parentElement
    const pane = document.querySelector('#studio [data-ui="inspector"] [data-hook="skill-pane"]')
    const off = (b) => b.disabled || b.getAttribute('aria-disabled') === 'true'
    const controls = [...moves.querySelectorAll('button, input'), ...pane.querySelectorAll('button, input')].filter(seen)
    return {
      order: [...moves.children].map((c) => c.className.split(' ').find((k) => /^(st-fxhead|vx-panel|st-fxlist)$/.test(k)) ?? c.tagName),
      hidden: { dummy: !seen(head.querySelector('[data-act="dummy"]')), hitstop: !seen(head.querySelector('[data-cmd="arena.hitstop"]')), shake: !seen(head.querySelector('[data-cmd="arena.shake"]')), layers: !pane.querySelector('[data-cmd="skill.layer"]')?.checkVisibility(), gain: !seen(pane.querySelector('[data-skill="gain"]')), hold: !seen(pane.querySelector('[data-skill="hold"]')) },
      off: controls.filter(off).map((b) => b.dataset.cmd || b.dataset.skill || b.getAttribute('aria-label') || b.textContent.trim().slice(0, 20)),
      count: controls.length,
      source: pane.querySelector('[data-hook="skill-source"]').textContent,
      note: seen(pane.querySelector('[data-hook="skill-fight-note"]')),
    }
  })
  console.log('HIYUKI in Kỹ năng VFX', JSON.stringify(r.inert))
  assert.deepEqual(r.inert.order.slice(0, 3), ['st-fxhead', 'vx-panel', 'st-fxlist'], 'the move head is not above the source head and the takes')
  assert.deepEqual(r.inert.hidden, { dummy: true, hitstop: true, shake: true, layers: true, gain: true, hold: true }, 'fight-only controls show on HIYUKI')
  assert.deepEqual(r.inert.off, [], 'controls that do nothing on HIYUKI')
  assert(r.inert.count > 5 && r.inert.note, 'the Kỹ năng tab on HIYUKI: ' + JSON.stringify(r.inert))
  assert.match(r.inert.source, /^Nguồn: /)
  assert.notEqual(r.inert.source, 'Nguồn: Chưa chọn chiêu', 'the Kỹ năng tab does not name the take')
  // Phát lại plays the take again from its start.
  await page.waitForFunction(() => (window.__studio.now().t ?? 0) > 0.6, null, { timeout: 10000 })
  await ev(() => window.__studio.commands.run('fx.again'))
  await raf(3)
  r.again = await ev(() => window.__studio.now())
  assert(r.again.name === 'HYK_CHAIN_1' && r.again.t !== undefined && r.again.t < 0.5, 'Phát lại does not play the take again: ' + JSON.stringify(r.again))
  await page.close()
  console.log('skill', JSON.stringify({ names: r.names.length, seedSame: r.seed.same.runs, seedOther: r.seed.other.runs, ramp: { expected: r.ramp.expected, frames: r.ramp.frames }, layers: r.layers.ids.length }))
}
