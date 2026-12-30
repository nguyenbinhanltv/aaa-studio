// Studio v2, loop L6: the `fields` part of tests/studio-ui.mjs (node tests/studio-ui.mjs <buildDir> fields).
// The inspector's controls, the tree's roles, undo and redo (apps/studio/ui/field.ts, apps/studio/ui/history.ts,
// apps/studio/tree.ts):
//   axe       rules label, select-name, button-name in #studio: 0 violations, over every workspace, tab and panel of
//             __studio.ui.list() for the weapon Xuyên Vũ and for the item with blendshapes (the shader list scanned, the blendshape
//             groups open); every toggle button (shots, Xoay, arenas, ground, hình nộm, speeds, ½ ¼, loop rows, Lặp,
//             Tại chỗ, note filters) carries aria-pressed, and every shown button with `.on` says why (0 missing)
//   number    0.4321 typed into a uniform's number box and Enter: __studio.shader.value() within 1e-6; Enter in a uniform's
//             box and in a vector's with nothing typed, where the box says 0.037 for 0.0371234: nothing is set, no step
//   esc       half a value typed, then Esc, in a uniform's number box, a vector's, the seed's and the Volume panel's: the
//             text before comes back chosen, nothing is set or recorded, the focus stays and the panel stays open; the next
//             Esc goes on as ever; after Enter, Esc gives back the value entered
//   box       Ctrl+Z with the focus in a vector's, a uniform's and the Volume panel's box, after Enter: the box, its slider and the value go back together (a
//             uniform's is the history's step, the Volume panel's the box's own), and the focus stays; a digit after Enter, then
//             Ctrl+Z, only takes the digit; the number the box had as the focus came, typed again after Enter, is set by Tab
//   error     a preset's name left empty, then Enter: the reason shows as an alert that the box is described by, the focus
//             stays; Enter again writes nothing into it, so it is read once; the next key takes it away, Enter brings it back
//   wheel     over a number box with the focus the wheel moves the panel: the number, the focus and a value half typed stay
//   comma     0,4 typed and 0,25 pasted into a number box are 0.4 and 0.25 in a browser in English; 1,234.5 is 1234.5
//   over      a label over its box stands 5 to 9 px from it, in Soi clip and in Kỹ năng
//   spelling  on a Vietnamese page no box has the browser's spelling marks, and a name's box no list of old entries
//   undo      five edits (uniform number and colour in Kỹ năng VFX; blendshape, stage mode, speed by click in Nhân vật);
//             U4.4: five Ctrl+Z in Nhân vật give back its three values and leave the two uniforms (the last two presses
//             only say where those wait), two Ctrl+Z in Kỹ năng VFX give those back; Ctrl+Shift+Z applies them again
//             each in its workspace; 60 input events of one drag are 1 entry; Ctrl+Z in a text field is the field's own
//   give back the button that gives a row's value back is off, and says so, while the value is as it was: blendshapes, the
//             uniforms; on for the row that was set and for no other; pressed, the slider has the focus. Đọc lại keeps
//             what is held, and its button; another item lets it go
//   toasts    "Trả hết" and deleting a preset come back from the message's "Hoàn tác", and the message goes when
//             Ctrl+Z took the step back instead (Chuyển động's "Xóa"
//             is no longer checked: since 2026-12-21 no item left has feet the motion lab finds, so its table stays empty)
//             (Hiệu năng's "Xóa" is reported, not asserted: its table lives in perf.ts, which another round holds)
//   baseline  "Lưu ảnh mốc" on a move with a baseline opens a dialog with the old one's date; Hủy leaves it byte for byte
//   tree      exactly one treeitem with tabindex=0; ↑ ↓ move, ← → fold and open, Home and End, "can" finds Cần cẩu bến
// Writes <buildDir>/studio-ui-fields.json.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const TOGGLES = '[data-shot], [data-act="spin"], [data-arena], [data-ground], [data-act="dummy"], [data-speed], [data-slow], [data-loop], [data-act="loop"], [data-act="still"], [data-filter]'

export async function fields({ open, outDir, errors }) {
  const report = {}
  const page = await open(1366, 768)
  const ev = (fn, arg) => page.evaluate(fn, arg)
  const wait = (ms) => page.waitForTimeout(ms)
  const say = (...a) => console.log('  fields', ...a)
  const choose = async (id) => { await ev((i) => window.__studio.choose(i), id); await wait(1200) }
  const stack = () => ev(() => window.__studio.history.list())
  // U4.4: every entry of both stacks, with its workspace (list() is the scope now's only).
  const rows = () => ev(() => window.__studio.history.rows())
  await page.addScriptTag({ path: path.resolve('node_modules/axe-core/axe.min.js') })

  // The item with blendshapes for the rig rows (the keeper's face).
  let morphItem = null, morph = null
  for (const id of ['keeper']) {
    await choose(id)
    // The model may still be arriving on a busy computer.
    await page.waitForFunction(() => window.__studio.rig.info().meshes.some((m) => m.morphs.length), null, { timeout: 20000 }).catch(() => {})
    // A blendshape the game leaves still (no blink, no lip sync): not named for the eyes or the mouth, and the same value
    // over 4 s (a blink comes every few seconds, so 0.6 s could fall between two: gate 17 read Blink mid-blink).
    morph = await ev(async () => {
      const r = window.__studio.rig, meshes = r.info().meshes.filter((x) => x.morphs.length)
      const read = () => meshes.flatMap((m) => m.morphs.map((s) => r.value(m.name, s)))
      const takes = []
      for (let k = 0; k < 9; k++) { if (k) await new Promise((ok) => setTimeout(ok, 500)); takes.push(read()) }
      const moving = /blink|wink|eye|brow|mouth|lip|jaw|smile|vrc\.v_|^(a|i|u|e|o|aa|ih|ou|ee|oh)$/i
      let i = 0
      for (const m of meshes) for (const s of m.morphs) { if (!moving.test(s) && takes.every((t) => t[i] === takes[0][i])) return { mesh: m.name, shape: s, count: m.morphs.length }; i++ }
      return null
    })
    if (morph) { morphItem = id; break }
  }
  say('blendshapes on', morphItem, JSON.stringify(morph))
  assert(morphItem, 'no item with blendshapes')

  // ---- axe and aria-pressed --------------------------------------------------------------------------------------
  const axe = new Map(), noPressed = new Set()
  for (const item of new Set(['w:boathook', morphItem])) {
    await choose(item)
    for (const id of await ev(() => window.__studio.ui.list())) {
      await ev((id) => window.__studio.ui.show(id), id)
      if (id === 'tab:shader') await ev(() => window.__studio.commands.run('shader.scan'))
      if (id === 'tab:rig') await ev(() => document.querySelectorAll('#studio [data-pane="rig"] details').forEach((d) => (d.open = true)))
      await wait(120)
      const v = await ev(async () => (await window.axe.run(document.querySelector('#studio'), { runOnly: ['label', 'select-name', 'button-name'], resultTypes: ['violations'] })).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${n.target.join(' ')} | ${n.html.slice(0, 100)}`)))
      for (const x of v) if (!axe.has(x)) axe.set(x, `${item} ${id}`)
      const miss = await ev((sel) => [...document.querySelectorAll('#studio button')].filter((b) => b.checkVisibility() && (b.matches(sel) ? !b.hasAttribute('aria-pressed') : b.classList.contains('on') && !['aria-pressed', 'aria-selected', 'aria-current', 'aria-checked', 'aria-expanded'].some((a) => b.hasAttribute(a)))).map((b) => (b.dataset.cmd || '') + ' "' + b.textContent.trim().slice(0, 20) + '"'), TOGGLES)
      for (const x of miss) noPressed.add(`${item} ${id}: ${x}`)
    }
  }
  report.axe = [...axe].map(([k, w]) => `${w} :: ${k}`)
  report.noPressed = [...noPressed]
  say('axe', report.axe.length, 'violations; toggles without aria-pressed', report.noPressed.length)
  for (const x of report.axe) say('  ', x)
  for (const x of report.noPressed) say('  ', x)
  assert.equal(report.axe.length, 0, 'axe label, select-name, button-name in #studio')
  assert.equal(report.noPressed.length, 0, 'toggle buttons without aria-pressed')
  await ev(() => document.querySelectorAll('#studio [data-hook="pop"]').forEach((e) => e.checkVisibility() && window.__studio.ui.toggle(e.dataset.ui)))

  // ---- 0.4321 in a uniform's number box ----------------------------------------------------------------------------
  await choose('crane')
  await ev(() => window.__studio.fx('drop'))
  await wait(1000)
  const list = await ev(() => window.__studio.shader.scan())
  const prog = list.find((m) => m.uniforms.some((u) => u.name === 'uProgress')) ?? list.find((m) => m.uniforms.some((u) => u.kind === 'number'))
  const uname = prog.uniforms.find((u) => u.name === 'uProgress')?.name ?? prog.uniforms.find((u) => u.kind === 'number').name
  await ev(() => window.__studio.ui.show('tab:shader'))
  const pickMaterial = (key) => ev((key) => { const s = document.querySelector('#studio [data-hook="shader-material"]'); const sel = [...document.querySelectorAll('#studio select')].find((x) => [...x.options].some((o) => o.value === key) && x.closest('[role="tabpanel"]')?.checkVisibility()) ?? s; sel.value = key; sel.dispatchEvent(new Event('change', { bubbles: true })) }, key)
  await pickMaterial(prog.key)
  const box = page.locator(`#studio [data-uniform="${uname}"] input[type="number"]`)
  await box.evaluate((b) => { for (let d = b.closest('details'); d; d = d.parentElement.closest('details')) d.open = true })
  await box.fill('0.4321')
  await box.press('Enter')
  await wait(300)
  report.number = { material: prog.key, uniform: uname, value: await ev(([k, n]) => window.__studio.shader.value(k, n), [prog.key, uname]) }
  say('number box', JSON.stringify(report.number))
  assert(Math.abs(report.number.value - 0.4321) < 1e-6, '0.4321 typed: ' + JSON.stringify(report.number))
  // Enter with nothing typed: a box says fewer digits than the value has.
  const vec = list.flatMap((m) => m.uniforms.filter((u) => u.kind === 'vector').map((u) => ({ key: m.key, name: u.name })))[0]
  assert(vec, 'no uniform that is a vector')
  report.untouched = {}
  for (const [key, name, exact, says] of [[prog.key, uname, 0.0371234, '0.037'], [vec.key, vec.name, (await ev(([k, n]) => window.__studio.shader.value(k, n), [vec.key, vec.name])).map((x, i) => i + 0.0371234), '0.0371']]) {
    await ev(([k, n, v]) => window.__studio.shader.hold(k, n, v), [key, name, exact])
    await pickMaterial(list.find((m) => m.key !== key).key)
    await pickMaterial(key)
    const at = page.locator(`#studio [data-uniform="${name}"] input[type="number"]`).first()
    await at.evaluate((b) => { for (let d = b.closest('details'); d; d = d.parentElement.closest('details')) d.open = true })
    const now = async () => [await at.inputValue(), await ev(([k, n]) => window.__studio.shader.value(k, n), [key, name]), (await rows()).undo.length]
    const was = await now()
    assert.equal(was[0], says, `the box of ${name}: ` + JSON.stringify(was))
    await at.press('Enter'); await wait(150)
    report.untouched[name] = [was, await now()]
    assert.deepEqual(await now(), was, `Enter with nothing typed in the box of ${name}: ` + JSON.stringify(report.untouched[name]))
  }
  say('untouched', JSON.stringify(report.untouched))
  await ev(([key, name]) => window.__studio.commands.run('shader.release', { key, name }), [vec.key, vec.name])
  await pickMaterial(prog.key)

  // ---- Half a value typed, then Esc -------------------------------------------------------------------------------
  // Typed key by key: fill() sends no beforeinput. `value` reads what is really set.
  report.esc = {}
  const half = async (name, at, value, open = () => true) => {
    await at.evaluate((b) => { for (let d = b.closest('details'); d; d = d.parentElement.closest('details')) d.open = true })
    const now = async () => JSON.stringify([await at.inputValue(), await value(), (await rows()).undo.length])
    const was = await now()
    await at.focus()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type('7')
    const typed = await at.inputValue()
    await page.keyboard.press('Escape'); await wait(150)
    const kept = { back: (await now()) === was, focus: await at.evaluate((b) => b === document.activeElement), open: await open() }
    await page.keyboard.press('Escape'); await wait(150)
    report.esc[name] = { typed, ...kept, left: (await at.evaluate((b) => b !== document.activeElement)), after: (await now()) === was }
    assert.deepEqual(report.esc[name], { typed: '7', back: true, focus: true, open: true, left: true, after: true }, `half a value typed in ${name}, then Esc: ` + JSON.stringify([was, await now(), report.esc[name]]))
  }
  const uniform = (key, name) => () => ev(([k, n]) => window.__studio.shader.value(k, n), [key, name])
  await half('a uniform', box, uniform(prog.key, uname))
  await box.focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('0.25')
  await page.keyboard.press('Enter')
  await page.keyboard.type('9')
  await page.keyboard.press('Escape')
  report.esc.entered = [await box.inputValue(), await uniform(prog.key, uname)()]
  assert.deepEqual(report.esc.entered, ['0.25', 0.25], 'Enter, a digit more, then Esc: ' + JSON.stringify(report.esc.entered))
  await pickMaterial(vec.key)
  await half('a vector', page.locator(`#studio [data-uniform="${vec.name}"] input[type="number"]`).first(), uniform(vec.key, vec.name))
  await ev(() => window.__studio.ui.show('tab:skill'))
  await half('the seed', page.locator('#studio [data-skill="seed"]'), () => ev(() => window.__studio.link()))
  // Enter in the Seed and the speed curve box as they stand, and leaving them, add no step to the history.
  await ev(() => (document.querySelector('#studio [data-hook="skill-pane"] [data-fold="advanced"]').open = true))
  const stepsBefore = await ev(() => window.__studio.history.rows().undo.length)
  for (const box of ['seed', 'ramp']) {
    await page.focus(`#studio [data-skill="${box}"]`)
    await page.keyboard.press('Enter')
    await ev(() => document.activeElement.blur())
  }
  assert.equal(await ev(() => window.__studio.history.rows().undo.length), stepsBefore, 'Enter in an untouched Seed or speed curve box adds a step')
  await ev(() => window.__studio.ui.show('panel:audio'))
  const loud = page.locator('#studio [data-hook="control-range"] input[type="number"]').first()
  await half('the Volume panel', loud, () => ev(() => localStorage.getItem('vesper_audio_mix_v1')), () => loud.isVisible())
  assert(!(await loud.isVisible()), 'the second Esc does not close the Volume panel')
  say('esc', JSON.stringify(report.esc))

  // ---- Ctrl+Z in the box ------------------------------------------------------------------------------------------
  report.box = {}
  const type = async (at, text) => { await at.focus(); await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.type(text) }
  const within = async (name, at, value, by, steps) => {
    // What the box says, what its slider says (the box again without one), and what is set. A slider stands on its nearest
    // step: how far apart they are goes by the number the effect had when it was first held, so by the moment.
    const slid = (b) => { const r = b.parentElement.querySelector('input[type="range"]'); return !r || Math.abs(r.value - b.value) <= r.step / 2 + 1e-9 ? b.value : r.value }
    const now = async () => [+(await at.inputValue()), +(await at.evaluate(slid)), +(await value())]
    const depth = async () => (await rows()).undo.length
    const start = await now(), from = await depth()
    await type(at, by)
    await page.keyboard.press('Enter'); await wait(120)
    const entered = await now(), recorded = (await depth()) - from
    await page.keyboard.type('5')
    await page.keyboard.press('ControlOrMeta+z'); await wait(120)
    const digit = await now()
    await type(at, by)
    await page.keyboard.press('Enter')
    await page.keyboard.press('ControlOrMeta+z'); await wait(120)
    // The box's own undo: it may first give back the same number, typed twice, and Chrome makes one step of the digits or,
    // on a busy machine, one of each.
    for (let i = 0; !recorded && i < by.length && +(await at.inputValue()) !== start[0]; i++) { await page.keyboard.press('ControlOrMeta+z'); await wait(120) }
    const back = await now(), focus = await at.evaluate((b) => b === document.activeElement)
    await type(at, by)
    await page.keyboard.press('Enter')
    await type(at, String(start[0]))
    await page.keyboard.press('Tab'); await wait(120)
    const left = await now()
    report.box[name] = { start, entered, recorded, digit, back, focus, left }
    const to = [+by, +by, +by]
    assert.deepEqual(report.box[name], { start, entered: to, recorded: steps, digit: to, back: start, focus: true, left: start }, `Ctrl+Z in the box of ${name}: ` + JSON.stringify(report.box[name]))
  }
  await ev(() => window.__studio.ui.show('tab:shader'))
  await within('a vector', page.locator(`#studio [data-uniform="${vec.name}"] input[type="number"]`).first(), () => ev(([k, n]) => window.__studio.shader.value(k, n)[0], [vec.key, vec.name]), '0.75', 1)
  await pickMaterial(prog.key)
  await within('a uniform', box, uniform(prog.key, uname), '0.75', 1)
  await ev(() => window.__studio.ui.show('panel:audio'))
  await within('the Volume panel', loud, () => loud.evaluate((b) => b.parentElement.querySelector('input[type="range"]').value), '33', 0)
  // The slider beside a box says the box's number with its unit to a screen reader, typed, slid or set elsewhere.
  const spoken = () => loud.evaluate((b) => [b.parentElement.querySelector('input[type="range"]').getAttribute('aria-valuetext'), b.value + b.nextElementSibling.textContent])
  const was = await loud.inputValue()
  report.spoken = [await spoken()]
  await type(loud, '33')
  await page.keyboard.press('Enter')
  report.spoken.push(await spoken())
  await loud.evaluate((b) => b.parentElement.querySelector('input[type="range"]').focus())
  await page.keyboard.press('ArrowRight')
  report.spoken.push(await spoken())
  await type(loud, was)
  await page.keyboard.press('Enter')
  assert(report.spoken.every(([text, seen]) => text === seen) && new Set(report.spoken.flat()).size === 3, 'what the Volume slider says: ' + JSON.stringify(report.spoken))
  await page.keyboard.press('Escape')
  say('box', JSON.stringify(report.box), JSON.stringify(report.spoken))

  // ---- The reason under a field -----------------------------------------------------------------------------------
  await ev(() => void window.__studio.commands.run('shader.savePreset'))
  const nameBox = page.locator('[data-dialog="shader-preset"] input')
  await nameBox.waitFor()
  await nameBox.press('ControlOrMeta+a')
  await nameBox.press('Backspace')
  await ev(() => {
    const e = document.querySelector('[data-dialog="shader-preset"] [data-hook="field-error"]')
    window.__written = 0
    new MutationObserver((l) => (window.__written += l.length)).observe(e, { childList: true, characterData: true, subtree: true })
  })
  const reason = () => nameBox.evaluate((b) => {
    const e = document.querySelector('[data-dialog="shader-preset"] [data-hook="field-error"]')
    return { says: e.checkVisibility() && e.textContent, role: e.getAttribute('role'), described: (b.getAttribute('aria-describedby') ?? '').split(' ').includes(e.id), invalid: b.getAttribute('aria-invalid'), focus: b === document.activeElement, written: window.__written }
  })
  report.error = { before: await reason() }
  await nameBox.press('Enter')
  report.error.empty = await reason()
  await nameBox.press('Enter')
  report.error.again = await reason()
  await nameBox.press('Space')
  report.error.typing = await reason()
  await nameBox.press('Enter')
  report.error.blank = await reason()
  await page.keyboard.press('Escape')
  await nameBox.waitFor({ state: 'detached' })
  const told = { says: 'Cần một tên.', role: 'alert', described: true, invalid: 'true', focus: true, written: 1 }
  const none = { says: false, role: 'alert', described: false, invalid: null, focus: true, written: 0 }
  assert.deepEqual(report.error, { before: none, empty: told, again: told, typing: { ...none, written: 2 }, blank: { ...told, written: 3 } }, 'the reason under a name left empty: ' + JSON.stringify(report.error))
  say('error', JSON.stringify(report.error.empty))
  await ev(() => window.__studio.shader.release())

  // ---- Five edits, five undos, five redos -------------------------------------------------------------------------
  await choose(morphItem)
  await ev(() => document.activeElement?.blur())
  // A hidden (pooled) material the game does not write while it waits: a number and a colour that hold still.
  const all = await ev(() => window.__studio.shader.scan())
  const still = async (key, name) => { const a = await ev(([k, n]) => JSON.stringify(window.__studio.shader.value(k, n)), [key, name]); await wait(250); return a === (await ev(([k, n]) => JSON.stringify(window.__studio.shader.value(k, n)), [key, name])) }
  let num = null, col = null
  for (const m of all.filter((x) => !x.visible)) {
    const n = m.uniforms.find((u) => u.kind === 'number' && !/time|progress|seed/i.test(u.name))
    const c = m.uniforms.find((u) => u.kind === 'color')
    if (!num && n && (await still(m.key, n.name))) num = { key: m.key, name: n.name }
    if (!col && c && (await still(m.key, c.name))) col = { key: m.key, name: c.name }
    if (num && col) break
  }
  assert(num && col, 'no still number and colour uniforms: ' + JSON.stringify({ num, col }))
  const read = () => ev(([num, col, morph]) => {
    const s = window.__studio
    return { num: s.shader.value(num.key, num.name), col: s.shader.value(col.key, col.name), shape: s.rig.value(morph.mesh, morph.shape), arena: s.arena().key, speed: s.tl.speed }
  }, [num, col, morph])
  const first = await read()
  const depth0 = (await rows()).undo.length
  // (1) the number, typed in its box
  await ev(() => window.__studio.ui.show('tab:shader'))
  await pickMaterial(num.key)
  // UX10: a setting few effects share is under "Thông số khác".
  const unfold = () => ev(() => (document.querySelector('#studio [data-fold="uniforms"]').open = true))
  await unfold()
  const numBox = page.locator(`#studio [data-uniform="${num.name}"] input[type="number"]`)
  const numTo = +(first.num + 0.25).toFixed(4)
  await numBox.fill(String(numTo))
  await numBox.press('Enter')
  // (2) the colour, picked in its well (input events, then change, as the picker sends them)
  await pickMaterial(col.key)
  const colTo = first.col === '#13579b' ? '#2468ac' : '#13579b'
  await ev(([name, to]) => { const w = document.querySelector(`#studio [data-uniform="${name}"] input[type="color"]`); for (const v of ['#000000', to]) { w.value = v; w.dispatchEvent(new Event('input', { bubbles: true })) } w.dispatchEvent(new Event('change', { bubbles: true })) }, [col.name, colTo])
  // (3) the blendshape: one drag of its slider, 60 input events, then change
  await ev(() => window.__studio.ui.show('tab:rig'))
  await wait(400)
  const beforeDrag = (await stack()).undo.length
  const shapeTo = await ev(([mesh, shape]) => {
    const row = [...document.querySelectorAll('#studio [data-mesh] input[type="range"]')].find((r) => r.dataset.shape === shape && r.closest('[data-mesh]').dataset.mesh === mesh)
    row.closest('details').open = true
    let v = 0
    for (let i = 1; i <= 60; i++) { v = +(0.2 + i * 0.01).toFixed(2); row.value = String(v); row.dispatchEvent(new Event('input', { bubbles: true })) }
    row.dispatchEvent(new Event('change', { bubbles: true }))
    return v
  }, [morph.mesh, morph.shape])
  const dragEntries = (await stack()).undo.length - beforeDrag
  // (4) the shared stage's mode (Studio v3 N1: the arena keys work in the Phòng tập only; Sáng / Tối is the edit here)
  await ev(() => document.activeElement?.blur())
  await ev(() => window.__studio.commands.run('arena.ground'))
  // (5) the speed, chosen
  const speedTo = first.speed === 0.5 ? '0.25' : '0.5'
  await page.selectOption('#studio select[data-act="speed"]', speedTo)
  await ev(() => document.activeElement?.blur())
  await wait(200)
  const edited = await read()
  const made = (await rows()).undo.slice(depth0)
  const labels = made.map((r) => r.label)
  say('edits', JSON.stringify(made.map((r) => r.label + '@' + r.ws)), JSON.stringify(edited))
  assert.equal(dragEntries, 1, 'one drag of 60 input events makes ' + dragEntries + ' entries')
  assert.equal(labels.length, 5, 'five edits, five entries: ' + JSON.stringify(labels))
  assert.deepEqual(made.map((r) => r.ws), ['vfx', 'vfx', 'character', 'character', 'character'], 'the five entries\' workspaces')
  assert(Math.abs(edited.num - numTo) < 1e-6 && edited.col === colTo && Math.abs(edited.shape - shapeTo) < 1e-6 && edited.arena !== first.arena && edited.speed === +speedTo, 'the five edits did not take: ' + JSON.stringify({ first, edited }))
  const near = (a, b) => (typeof a === 'number' ? Math.abs(a - b) < 1e-6 : a === b)
  const keys = async (k, n) => { for (let i = 0; i < n; i++) { await page.keyboard.press(k); await wait(120) } await wait(300) }
  const NV = ['shape', 'arena', 'speed'], VFX = ['num', 'col']
  // U4.4: Ctrl+Z in Nhân vật takes back Nhân vật's three steps only; the uniforms wait for Kỹ năng VFX.
  await keys('Control+z', 5)
  const undoneHere = await read()
  for (const k of NV) assert(near(undoneHere[k], first[k]), `Ctrl+Z x5 in Nhân vật: ${k} is ${undoneHere[k]}, was ${first[k]}`)
  for (const k of VFX) assert(near(undoneHere[k], edited[k]), `Ctrl+Z x5 in Nhân vật undid ${k} of Kỹ năng VFX: ${undoneHere[k]}`)
  // Nhân vật has the Shader tab too (HU13), and its own steps.
  await ev(async () => (await window.__studio.ui.show('ws:vfx'), window.__studio.ui.show('tab:shader')))
  await ev(() => document.activeElement?.blur())
  await keys('Control+z', 2)
  const undone = await read()
  await keys('Control+Shift+z', 2)
  const redoneVfx = await read()
  await ev(() => window.__studio.ui.show('tab:rig'))
  await ev(() => document.activeElement?.blur())
  await keys('Control+Shift+z', 3)
  const redone = await read()
  report.undo = { num, col, morph, first, edited, undoneHere, undone, redoneVfx, redone, labels, dragEntries }
  say('undone', JSON.stringify(undone), 'redone', JSON.stringify(redone))
  for (const k of Object.keys(first)) assert(near(undone[k], first[k]), `Ctrl+Z, then Ctrl+Z in Kỹ năng VFX: ${k} is ${undone[k]}, was ${first[k]}`)
  for (const k of VFX) assert(near(redoneVfx[k], edited[k]), `Ctrl+Shift+Z x2 in Kỹ năng VFX: ${k} is ${redoneVfx[k]}, edited ${edited[k]}`)
  for (const k of NV) assert(near(redoneVfx[k], first[k]), `Ctrl+Shift+Z in Kỹ năng VFX redid ${k} of Nhân vật`)
  for (const k of Object.keys(first)) assert(near(redone[k], edited[k]), `Ctrl+Shift+Z x3 in Nhân vật: ${k} is ${redone[k]}, edited ${edited[k]}`)
  // Ctrl+Y redoes too, Ctrl+Z in a text field is the field's.
  await page.keyboard.press('ControlOrMeta+z'); await wait(100)
  await page.keyboard.press('ControlOrMeta+y'); await wait(100)
  report.ctrlY = (await read()).speed === edited.speed
  await page.focus('#studio [data-hook="tree-find"]')
  const inText = (await stack()).undo.length
  await page.keyboard.type('ab')
  await page.keyboard.press('ControlOrMeta+z')
  report.textField = { before: inText, after: (await stack()).undo.length, speed: (await read()).speed }
  await ev(() => { const f = document.querySelector('#studio [data-hook="tree-find"]'); f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true })); f.blur() })
  assert(report.ctrlY, 'Ctrl+Y does not redo')
  assert(report.textField.after === report.textField.before && report.textField.speed === edited.speed, 'Ctrl+Z in a text field reached the history: ' + JSON.stringify(report.textField))
  // Back to the first state for what follows.
  await ev(() => { window.__studio.shader.release(); window.__studio.arena('studio'); window.__studio.commands.run('play.speed', 1) })

  // ---- The button that gives a value back ----------------------------------------------------------------------
  // [on, off, the title of one that is off] of the shown buttons of a command, and the rows whose button is on.
  const backs = (cmd) => ev((cmd) => {
    const all = [...document.querySelectorAll(`#studio [data-cmd="${cmd}"]`)].filter((b) => b.querySelector('svg') && b.checkVisibility()), on = all.filter((b) => !b.disabled)
    return { on: on.map((b) => b.parentElement.querySelector('label').textContent), off: all.length - on.length, why: all.find((b) => b.disabled)?.title }
  }, cmd)
  const WHY = 'Chưa chỉnh: không có gì để trả lại'
  report.back = {}
  await ev(() => { window.__studio.ui.show('ws:vfx'); window.__studio.ui.show('tab:shader') })
  // One of the item on the stage now: the tab lists no material of an item that has gone.
  await pickMaterial(await ev(() => window.__studio.shader.scan().find((m) => m.visible && m.uniforms.some((u) => u.kind === 'number')).key)); await wait(200)
  report.back.uniforms = await backs('shader.release')
  await choose(morphItem)
  await ev(() => { window.__studio.ui.show('ws:character'); window.__studio.ui.show('tab:rig') })
  await wait(600)
  await ev((mesh) => (document.querySelector(`#studio details[data-mesh="${mesh}"]`).open = true), morph.mesh)
  // Nhìn gần mặt stands over the sliders of a face, follows the camera's angle, and goes back: at the whole body a blink is
  // a few pixels.
  const face = page.locator(`#studio details[data-mesh="${morph.mesh}"] [data-cmd="rig.face"]`)
  const angle = async () => [await ev(() => window.__studio.state().shot ?? 'full'), await face.getAttribute('aria-pressed')]
  report.face = [await face.count()]
  if (report.face[0]) {
    report.face.push(await angle())
    await face.click(); report.face.push(await angle())
    await ev(() => window.__studio.commands.run('camera.shot', 'back')); await wait(500); report.face.push(await angle())
    await face.click(); await face.click(); report.face.push(await angle())
  }
  say('face', JSON.stringify(report.face))
  assert.deepEqual(report.face, [1, ['full', 'false'], ['portrait', 'true'], ['back', 'false'], ['full', 'false']], 'Nhìn gần mặt: the angle, and the button')
  report.back.shapes = await backs('rig.release')
  const row = page.locator(`#studio details[data-mesh="${morph.mesh}"] [data-shape="${morph.shape}"]`)
  await row.focus()
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight')
  report.back.set = await backs('rig.release')
  await page.locator('#studio [data-cmd="rig.release"]:enabled').first().focus()
  await page.keyboard.press('Enter'); await wait(200)
  report.back.given = { ...(await backs('rig.release')), focus: await row.evaluate((s) => s === document.activeElement), value: await row.inputValue() }
  await page.keyboard.press('Control+z'); await wait(300)
  report.back.undone = await backs('rig.release')
  // The same body read again: the value stayed on the face, and its button went off.
  const value = () => ev(([m, s]) => window.__studio.rig.value(m, s), [morph.mesh, morph.shape])
  // Đọc lại and, in the Shader tab, Quét lại say what they found: most often nothing on the page moves.
  const answers = async (cmd, text) => {
    await ev((c) => { const b = document.querySelector(`#studio [role="tabpanel"] [data-cmd="${c}"]`); for (let d = b.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; b.click() }, cmd)
    await wait(400)
    const said = await ev(() => [...document.querySelectorAll('[data-hook="toast"]')].map((x) => x.textContent))
    assert(said.some((x) => text.test(x)), `${cmd} answers a press with nothing: ` + JSON.stringify(said))
    return said.find((x) => text.test(x))
  }
  report.answers = [await answers('rig.reread', /^Đã đọc lại: \d+ skin, [1-9][\d\u202f]* xương, [1-9]\d* blendshape\.$/)]
  report.back.reread = { ...(await backs('rig.release')), value: await value() }
  await ev((a) => window.__studio.commands.run('rig.release', a), { mesh: morph.mesh, name: morph.shape }); await wait(200)
  report.back.free = await value()
  await ev(([m, s]) => window.__studio.rig.hold(m, s, 0.9), [morph.mesh, morph.shape])
  await choose('crane'); await choose(morphItem); await wait(600)
  report.back.away = [await value(), (await backs('rig.release')).on]
  await ev(() => { window.__studio.ui.show('ws:vfx'); window.__studio.ui.show('tab:shader') }); await wait(400)
  report.answers.push(await answers('shader.scan', /^Đã quét: \d+ vật liệu shader đang hiện, \d+ đang ẩn\.$/))
  say('answers', JSON.stringify(report.answers))
  say('give back', JSON.stringify(report.back))
  const { uniforms, shapes, set: one, given, undone: held } = report.back
  for (const [what, x] of Object.entries({ uniforms, shapes })) assert(!x.on.length && x.off > 0 && x.why === WHY, `${what} as they were, and yet a button to give one back: ` + JSON.stringify(x))
  assert.deepEqual([one.on, one.off], [[morph.shape], shapes.off - 1], 'one blendshape set: the buttons that are on')
  assert(!given.on.length && given.focus, 'given back by the keyboard: ' + JSON.stringify(given))
  assert.deepEqual(held.on, [morph.shape], 'Ctrl+Z holds it again, its button stays off')
  const { reread, free, away } = report.back
  assert(reread.on.length === 1 && reread.value > free, 'Đọc lại forgets a blendshape that is held, and leaves it on the face: ' + JSON.stringify(reread))
  assert.deepEqual(away, [free, []], 'another item, and back: the blendshape is still held')

  // ---- "Hoàn tác" in the message --------------------------------------------------------------------------------
  const undoToast = (text) => page.locator('[data-ui="toasts"] [data-hook="toast"]', { hasText: text }).getByRole('button', { name: 'Hoàn tác' })
  report.toasts = {}
  // Trả hết
  await ev(([num, col]) => { window.__studio.shader.hold(num.key, num.name, 3.5); window.__studio.shader.hold(col.key, col.name, '#ff00ff') }, [num, col])
  await ev(() => window.__studio.ui.show('tab:shader'))
  await page.click('#studio [data-cmd="shader.releaseAll"]')
  const afterRelease = await ev(() => window.__studio.shader.held())
  await wait(2500)
  await undoToast('Đã trả mọi uniform').click()
  report.toasts.releaseAll = { afterRelease, back: await ev(() => window.__studio.shader.held()), value: await ev(([k, n]) => window.__studio.shader.value(k, n), [num.key, num.name]), colour: await ev(([k, n]) => window.__studio.shader.value(k, n), [col.key, col.name]) }
  // held() counts materials: the two uniforms may share one.
  assert(afterRelease === 0 && report.toasts.releaseAll.back >= 1 && Math.abs(report.toasts.releaseAll.value - 3.5) < 1e-6 && report.toasts.releaseAll.colour === '#ff00ff', 'Trả hết, Hoàn tác: ' + JSON.stringify(report.toasts.releaseAll))
  // Xóa preset
  await ev(() => { window.__studio.shader.save('l6-test'); window.__studio.shader.release() })
  await ev(() => window.__studio.ui.show('tab:shader'))
  await page.click('#studio [data-cmd="shader.removePreset"][aria-label="Xóa preset l6-test"]')
  const gone = !(await ev(() => window.__studio.shader.presets().includes('l6-test')))
  await wait(2500)
  await undoToast('Đã xóa preset').click()
  report.toasts.preset = { gone, back: await ev(() => window.__studio.shader.presets().includes('l6-test')) }
  assert(report.toasts.preset.gone && report.toasts.preset.back, 'Xóa preset, Hoàn tác: ' + JSON.stringify(report.toasts.preset))
  // Taken back with Ctrl+Z instead: the message goes, as its button would do nothing.
  await page.click('#studio [data-cmd="shader.removePreset"][aria-label="Xóa preset l6-test"]')
  const offered = await undoToast('Đã xóa preset').count()
  await ev(() => document.activeElement?.blur())
  await page.keyboard.press('ControlOrMeta+z')
  report.toasts.stale = { offered, back: await ev(() => window.__studio.shader.presets().includes('l6-test')), left: await undoToast('Đã xóa preset').count() }
  await ev(() => window.__studio.shader.remove('l6-test'))
  assert.deepEqual(report.toasts.stale, { offered: 1, back: true, left: 0 }, 'Xóa preset, Ctrl+Z: ' + JSON.stringify(report.toasts.stale))
  await choose('crane')
  // Hiệu năng's Xóa: the rows come back in their order, from the message and with Ctrl+Z; Ctrl+Shift+Z clears them again.
  await ev(() => window.__studio.ui.show('dock:performance'))
  const costs = () => ev(() => window.__studio.perf.costs().map((c) => c.label + ' ' + c.frames).join('|'))
  const clearCosts = async () => { await page.click('#studio [data-cmd="perf.clear"]'); return costs() }
  const measured = await costs()
  const perf = { rows: measured.split('|').length, cleared: await clearCosts() }
  await undoToast('số đo').click()
  perf.message = await costs()
  await clearCosts()
  await ev(() => document.activeElement?.blur())
  await page.keyboard.press('Control+KeyZ')
  perf.ctrlZ = await costs()
  await page.keyboard.press('Control+Shift+KeyZ')
  perf.redo = await costs()
  await page.keyboard.press('Control+KeyZ')
  report.toasts.perf = perf
  assert(measured && perf.cleared === '' && perf.message === measured && perf.ctrlZ === measured && perf.redo === '' && (await costs()) === measured, "Hiệu năng's Xóa does not come back: " + JSON.stringify({ rows, ...perf }))
  say('toasts', JSON.stringify(report.toasts))

  // ---- "Lưu ảnh mốc" over a baseline -------------------------------------------------------------------------------
  const base = () => ev(async () => {
    const db = await new Promise((ok, no) => { const r = indexedDB.open('harbour:studio-baselines', 1); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
    const all = await new Promise((ok) => { const r = db.transaction('frames').objectStore('frames').getAll(); r.onsuccess = () => ok(r.result) })
    db.close()
    const b = all.find((x) => x.key.startsWith('crane|raise|'))
    if (!b) return null
    const bytes = new Uint8Array(b.frames.reduce((n, f) => n + f.data.byteLength, 0))
    let at = 0
    for (const f of b.frames) { bytes.set(new Uint8Array(f.data), at); at += f.data.byteLength }
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((x) => x.toString(16).padStart(2, '0')).join('')
    return { key: b.key, at: b.at, date: new Date(b.at).toLocaleString('vi-VN'), steps: b.steps.join(), hash, kept: all.length }
  })
  await ev(() => window.__studio.compare.save('raise'))
  const old = await base()
  await ev(() => window.__studio.ui.show('dock:compare'))
  await ev(() => { const s = [...document.querySelectorAll('#studio select')].find((x) => x.closest('[role="tabpanel"]')?.checkVisibility() && [...x.options].some((o) => o.value === 'raise')); s.value = 'raise'; s.dispatchEvent(new Event('change', { bubbles: true })) })
  await page.click('#studio [data-cmd="compare.save"]')
  const dlg = page.locator('[data-dialog="baseline-overwrite"][role="alertdialog"]')
  await dlg.waitFor({ timeout: 5000 })
  const text = await dlg.textContent()
  await dlg.getByRole('button', { name: 'Hủy' }).click()
  await wait(1500)
  const after = await base()
  report.baseline = { old, dialog: text, after }
  say('baseline', JSON.stringify({ date: old?.date, same: old?.hash === after?.hash }))
  assert(old && text.includes(old.date), 'the dialog does not give the old date: ' + text)
  assert.deepEqual(after, old, 'Hủy changed the baseline')
  await page.click('#studio [data-cmd="compare.save"]')
  await dlg.getByRole('button', { name: 'Ghi đè' }).click()
  await page.waitForFunction((at) => window.__studio.compare.info('raise').then((b) => b && b.at !== at), old.at, { timeout: 60000 })
  assert.equal((await base()).kept, old.kept, 'Ghi đè keeps the old baseline, which nothing opens')
  // The picture is kept before the job is over, and it has the stage until then.
  await page.waitForFunction(() => !window.__studio.tasks.list().length, null, { timeout: 60000 })

  // ---- The wheel over a box with the focus -------------------------------------------------------------------------
  await ev((id) => window.__studio.choose(id), morphItem)
  await ev(() => (window.__studio.ui.show('ws:character'), window.__studio.ui.show('tab:rig')))
  // The folds are those of this item once its rows are there.
  await page.waitForFunction(() => {
    document.querySelectorAll('#studio [data-pane="rig"] details').forEach((d) => (d.open = true))
    return [...document.querySelectorAll('#studio [data-pane="rig"] input[type="number"]')].filter((e) => e.checkVisibility()).length > 4
  }, null, { timeout: 15000 })
  const wheelBox = page.locator('#studio [data-pane="rig"] input[type="number"]').filter({ visible: true }).nth(4)
  await wheelBox.click()
  const wheelNow = () => wheelBox.evaluate((n) => {
    let p = n.parentElement
    while (p && !(p.scrollHeight - p.clientHeight > 100 && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement
    return { says: n.value, focus: document.activeElement === n, scrolled: Math.round(p.scrollTop), writes: !n.readOnly }
  })
  const wheel = async (by) => { await wheelBox.hover(); await page.mouse.wheel(0, by); await page.waitForTimeout(250); return wheelNow() }
  report.wheel = { start: await wheelNow(), down: await wheel(80), up: await wheel(-40) }
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('0.4')
  report.wheel.half = await wheel(40)
  await page.keyboard.press('Escape')
  report.wheel.esc = await wheelNow()
  say('wheel over a number', JSON.stringify(report.wheel))
  const { says, scrolled } = report.wheel.start
  assert.deepEqual([report.wheel.down, report.wheel.up, report.wheel.half], [
    { says, focus: true, scrolled: scrolled + 80, writes: true },
    { says, focus: true, scrolled: scrolled + 40, writes: true },
    { says: '0.4', focus: true, scrolled: scrolled + 80, writes: true },
  ], 'the wheel over a number box turned the number, or did not move the panel')
  assert.equal(report.wheel.esc.says, says, 'Esc after the wheel lost the number before')

  // ---- A decimal comma ---------------------------------------------------------------------------------------------
  // A Chrome in English drops the comma in a number box: 0,4 was 04. One in Vietnamese drops the dot, so there 1,234.5 is
  // what the browser makes of it on any page.
  const comma = async (how) => { await wheelBox.focus(); await page.keyboard.press('ControlOrMeta+a'); await how(); const said = (await wheelNow()).says; await page.keyboard.press('Escape'); return said }
  const copied = async (text) => {
    await ev((text) => { const x = Object.assign(document.createElement('textarea'), { id: 'to-copy', value: text }); document.body.append(x); x.select() }, text)
    await page.keyboard.press('ControlOrMeta+c')
    await ev(() => document.getElementById('to-copy').remove())
  }
  report.comma = { typed: await comma(() => page.keyboard.type('0,4')) }
  await copied('0,25')
  report.comma.pasted = await comma(() => page.keyboard.press('ControlOrMeta+v'))
  await copied('1,234.5')
  report.comma.thousands = await comma(() => page.keyboard.press('ControlOrMeta+v'))
  report.comma.after = (await wheelNow()).says
  say('a decimal comma', JSON.stringify(report.comma))
  assert.deepEqual(report.comma, { typed: '0.4', pasted: '0.25', thousands: (await ev(() => (0.5).toLocaleString())) === '0,5' ? '1.2345' : '1234.5', after: says }, 'a decimal comma in a number box')

  // ---- A label over its box ----------------------------------------------------------------------------------------
  // One distance everywhere, ui/field.ts: two selects of Soi clip had their names 1 px over them.
  const over = async (...ids) => {
    for (const id of ids) await ev((id) => window.__studio.ui.show(id), id)
    await page.waitForTimeout(300)
    return ev(() => [...document.querySelectorAll('#studio [data-ui="inspector"] :is(input, select, textarea)')].filter((c) => c.checkVisibility()).flatMap((c) => [...(c.labels ?? [])].map((l) => {
      const r = document.createRange()
      r.selectNodeContents(l)
      return [l.textContent.trim(), Math.round(c.getBoundingClientRect().top - r.getBoundingClientRect().bottom)]
    })).filter(([, gap]) => gap >= 0))
  }
  report.over = { clip: await over('ws:animation', 'tab:clip'), skill: await over('ws:vfx', 'tab:skill') }
  say('labels over their boxes', JSON.stringify(report.over))
  assert(report.over.clip.length >= 2 && Object.values(report.over).flat().every(([, gap]) => gap >= 5 && gap <= 9), 'a label too near its box, or too far: ' + JSON.stringify(report.over))

  // ---- Spelling marks ----------------------------------------------------------------------------------------------
  // A browser marks what its dictionaries lack: names, and nearly every word of a Vietnamese note.
  const spelled = () => ev(() => [...document.querySelectorAll('input, textarea')].filter((e) => /^(text|search|textarea)$/.test(e.type) && e.spellcheck).map((e) => e.getAttribute('aria-label') || e.placeholder || e.outerHTML.slice(0, 90)))
  await ev(() => { for (const id of ['ws:animation', 'tab:notes', 'ws:vfx', 'tab:skill', 'dock:dossier']) window.__studio.ui.show(id) })
  await page.waitForSelector('#studio [data-hook="dossier-brief"]', { state: 'attached', timeout: 15000 })
  await ev(() => window.__studio.commands.run('project.edit'))
  await page.waitForSelector('[data-dialog="project"] [data-name]')
  report.spelled = await spelled()
  const oneLine = await page.locator('[data-dialog="project"] [data-name]').first().evaluate((e) => [e.spellcheck, e.autocomplete])
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-dialog="project"]', { state: 'detached' })
  say('boxes with spelling marks', JSON.stringify(report.spelled), 'a name', JSON.stringify(oneLine))
  assert.deepEqual([report.spelled, oneLine], [[], [false, 'off']], 'a box marks the spelling of a Vietnamese page, or lists what was typed before')

  // ---- The tree ------------------------------------------------------------------------------------------------
  // Studio v3 W4: in Nhân vật, which has the full tree (Hoạt ảnh has a one-row picker).
  await ev(() => window.__studio.ui.show('ws:character'))
  await ev(() => window.__studio.ui.show('panel:browser'))
  // The tree takes the workspace's rows in the next frame.
  await page.waitForSelector('#studio [data-view="grid"] [role="tree"]')
  const tree = () => ev(() => {
    const items = [...document.querySelectorAll('#studio [role="tree"] [role="treeitem"]')]
    const a = document.activeElement
    return { stops: items.filter((n) => n.tabIndex === 0).length, items: items.length, groups: document.querySelectorAll('#studio [role="tree"] [role="group"]').length, focus: a?.dataset.item ?? (a?.dataset.cmd === 'tree.fold' ? 'group:' + a.textContent.trim() : a?.tagName), expanded: a?.getAttribute('aria-expanded') }
  })
  const t0 = await tree()
  await ev(() => document.querySelector('#studio [role="tree"] [role="treeitem"][tabindex="0"]').focus())
  const t1 = await tree()
  await page.keyboard.press('ArrowDown'); const down = await tree()
  await page.keyboard.press('ArrowUp'); const up = await tree()
  await page.keyboard.press('Home'); const home = await tree()
  await page.keyboard.press('ArrowLeft'); const shut = await tree()
  await page.keyboard.press('ArrowRight'); const opened = await tree()
  await page.keyboard.press('ArrowRight'); const into = await tree()
  await page.keyboard.press('ArrowLeft'); const parent = await tree()
  await page.keyboard.press('End'); const end = await tree()
  await page.keyboard.press('Home')
  await page.keyboard.type('can', { delay: 60 }); const qi = await tree()
  report.tree = { t0, t1, down, up, home, shut, opened, into, parent, end, qi }
  say('tree', JSON.stringify(report.tree))
  assert(t0.stops === 1 && t0.groups >= 2, 'one Tab stop in the tree: ' + JSON.stringify(t0))
  assert(down.focus !== t1.focus && up.focus === t1.focus, '↓ ↑: ' + JSON.stringify([t1, down, up]))
  assert(String(home.focus).startsWith('group:') && home.expanded === 'true' && shut.expanded === 'false' && opened.expanded === 'true', '← → fold: ' + JSON.stringify([home, shut, opened]))
  assert(!String(into.focus).startsWith('group:') && parent.focus === home.focus, '→ into a group, ← up to it: ' + JSON.stringify([into, parent]))
  assert(end.focus !== home.focus, 'End: ' + JSON.stringify(end))
  assert.equal(qi.focus, 'crane', '"can" goes to Cần cẩu bến')
  assert((await tree()).stops === 1, 'still one Tab stop')
  await ev(() => document.activeElement?.blur())

  await page.close()
  assert.deepEqual(errors, [], 'page errors')
  fs.writeFileSync(path.join(outDir, 'studio-ui-fields.json'), JSON.stringify(report, null, 2))
  console.log('studio-ui fields ->', path.join(outDir, 'studio-ui-fields.json'))
}
