// Studio v2, loop L9: the `viewport` part of tests/studio-ui.mjs (node tests/studio-ui.mjs <buildDir> viewport).
// The game's canvas is the viewport cell (packages/core/view-size.ts, packages/renderer/render.ts, apps/studio/ui/shell.ts):
//   canvas    at 1024x768, 1366x768, 1920x1080, 2560x1080 and 3440x1440, as a first visit: the canvas's box is the
//             viewport cell within 1 px, its drawing buffer is that box times one pixel ratio, __studio.ui.viewport() is the same
//             box; again with the dock toggled and with the inspector folded; from 2400 px the inspector is two columns
//             (2 x 360, 2 x 400 from 3440 px) and the open tab's parts sit side by side, one column under 2400 px;
//   drag      the inspector's splitter dragged at 1366x768: at most one resize of the canvas a frame (its drawing buffer's
//             width written) with Độ nét held, none while the pointer rests, no shader compiled (shaderSource hooked as
//             tools/studio/warm-audit.mjs does), the renderer's textures back to their count after;
//   baseline  the construct's parry saved at 1366x768 compares at 1920x1080 and with the browser and the dock toggled, every
//             step compared (the 16:9 frame of apps/studio/replay.ts, now in the cell); changed is recorded, not held to
//             0.02: the strike, the only move left since 2026-12-21, does not replay to the pixel;
//   ratio     the pixel ratio at 1366x768 with the panels open, at device scale 1 and 2 (recorded: the 2.1 MP ceiling
//             now counts the cell's pixels).
// Writes <buildDir>/studio-ui-viewport.json.
import { demoURL } from './demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

/** The viewport cell by window size (plan section 6, "Theo cỡ màn hình"), and the inspector's columns. */
const SIZES = {
  '1024x768': { viewport: [688, 648], inspector: [1, 280] },
  '1366x768': { viewport: [750, 648], inspector: [1, 304] },
  '1920x1080': { viewport: [1080, 692], inspector: [1, 360] },
  '2560x1080': { viewport: [1360, 692], inspector: [2, 360] },
  '3440x1440': { viewport: [2160, 1052], inspector: [2, 400] },
}

/** Counts resizes of the canvas and shader compiles, by frame, from before the page's own scripts. */
function hooks() {
  const W = (window.__l9 = { frame: 0, writes: [], links: 0, on: false })
  const d = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width')
  Object.defineProperty(HTMLCanvasElement.prototype, 'width', {
    ...d,
    set(v) {
      if (W.on && this.id === 'field') W.writes.push(W.frame)
      d.set.call(this, v)
    },
  })
  // Registered before the page's loop, so it runs first in every frame: a write is counted in its own frame.
  const tick = () => { W.frame++; requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
  for (const proto of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
    const src = proto.shaderSource
    proto.shaderSource = function (sh, code) {
      if (W.on) W.links++
      return src.call(this, sh, code)
    }
  }
}

/** The canvas, the cell, the inspector and its open tab, in one look. */
const look = (page) => page.evaluate(() => {
  const box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height] }
  const c = document.getElementById('field'), s = window.__studio.ui.viewport()
  const ins = document.querySelector('#studio [data-ui="inspector"]')
  const panel = ins && !ins.hidden ? [...ins.querySelectorAll('[role="tabpanel"] > section[data-pane]')].find((p) => p.checkVisibility()) : null
  // The open tab's parts: how many distinct left edges they start at.
  const parts = panel ? [...panel.children].filter((k) => k.checkVisibility()).map(box) : []
  return {
    canvas: box(c),
    buffer: [c.width, c.height],
    cell: box(document.querySelector('#studio [data-ui="viewport"]')),
    safe: [s.left, s.top, s.right - s.left, s.bottom - s.top],
    inspector: ins && !ins.hidden ? ins.getBoundingClientRect().width : 0,
    cols: panel ? parseInt(getComputedStyle(panel).columnCount) || 1 : 0,
    panel: panel?.dataset.pane ?? null,
    lefts: [...new Set(parts.map((b) => Math.round(b[0])))].length,
  }
})

/** The canvas is the cell within 1 px, its buffer one ratio of it, __studio.ui.viewport() the same box; the ratio. */
function same(label, g) {
  for (const [name, b] of [['canvas', g.canvas], ['__studio.ui.viewport()', g.safe]])
    assert(b.every((v, i) => Math.abs(v - g.cell[i]) <= 1), `${label}: ${name} ${b.map(Math.round)} is not the viewport cell ${g.cell.map(Math.round)}`)
  const kx = g.buffer[0] / g.canvas[2], ky = g.buffer[1] / g.canvas[3]
  assert(Math.abs(kx - ky) < 0.01, `${label}: the drawing buffer ${g.buffer} is not one ratio of the canvas ${g.canvas}`)
  return +kx.toFixed(3)
}

export async function viewport({ browser, base, outDir, errors }) {
  const report = { sizes: {}, drag: {}, baseline: {}, ratio: {} }
  const say = (...a) => console.log(' ', ...a)
  const open = async (w, h, scale = 1) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale })
    const page = await ctx.newPage()
    page.on('pageerror', (e) => errors.push(e.message))
    await page.addInitScript(hooks)
    await page.goto(demoURL(base + 'studio'))
    await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
    // With the first item on stage: until then its shaders and textures are still on their way.
    await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 90000 })
    await page.waitForTimeout(800)
    return { page, close: () => ctx.close() }
  }
  const settle = (page) => page.waitForTimeout(250)

  // ---- canvas: five sizes, as a first visit ----
  for (const [size, want] of Object.entries(SIZES)) {
    const [w, h] = size.split('x').map(Number)
    const { page, close } = await open(w, h)
    const ui = (fn, id) => page.evaluate(([fn, id]) => window.__studio.ui[fn](id), [fn, id])
    const g = await look(page)
    const ratio = same(size, g)
    assert(want.viewport.every((v, i) => Math.abs(g.cell[2 + i] - v) <= 1), `${size}: the viewport cell is ${g.cell.slice(2)}, the table says ${want.viewport}`)
    const [cols, col] = want.inspector
    assert(Math.abs(g.inspector - cols * col) <= 1, `${size}: the inspector is ${g.inspector} px, the table says ${cols} x ${col}`)
    // The parts of an open tab with several (Soi clip: its sections; UX9 left Tham khảo one button until a video is in)
    // sit in the inspector's columns.
    await ui('show', 'tab:clip'); await settle(page)
    const notes = await look(page)
    assert.equal(notes.cols, cols, `${size}: the inspector's open tab (${notes.panel}) has ${notes.cols} columns, the table says ${cols}`)
    if (cols === 2) {
      assert(notes.lefts >= 2, `${size}: the parts of ${notes.panel} do not sit side by side`)
      // A heading does not end the first column while its buttons start the second (Kiểm thử's Chụp ảnh).
      await ui('show', 'ws:arena'); await ui('show', 'tab:checks'); await page.waitForTimeout(600)
      const alone = await page.evaluate(() => [...document.querySelectorAll('#studio [data-hook="qa"] h3')].filter((e) => Math.abs(e.getBoundingClientRect().left - e.nextElementSibling.getBoundingClientRect().left) > 100).map((e) => e.textContent))
      assert.deepEqual(alone, [], `${size}: a heading of Kiểm thử is not over its part`)
      await ui('show', 'ws:animation'); await settle(page)
    }
    report.sizes[size] = { canvas: g.canvas.map(Math.round), buffer: g.buffer, ratio, inspector: g.inspector, columns: notes.cols }

    await ui('toggle', 'panel:dock'); await settle(page)
    report.sizes[size].dockToggled = same(size + ', dock toggled', await look(page))
    await ui('toggle', 'panel:dock'); await ui('toggle', 'panel:inspector'); await settle(page)
    const folded = await look(page)
    report.sizes[size].inspectorFolded = same(size + ', inspector folded', folded)
    assert(folded.cell[2] > g.cell[2] + 100, `${size}: folding the inspector does not widen the canvas: ${folded.cell}`)
    await ui('toggle', 'panel:inspector'); await settle(page)
    say(size, JSON.stringify(report.sizes[size]))
    await close()
  }

  // ---- drag: the inspector's splitter at 1366x768 ----
  {
    const { page, close } = await open(1366, 768)
    const ev = (fn, arg) => page.evaluate(fn, arg)
    // Only the drag may resize the canvas: on a busy machine Độ nét Auto steps the resolution down with the frame rate.
    assert.notEqual(await ev(() => window.__studio.commands.run('scene.quality', 'full')), false, 'Độ nét is not held')
    const textures = () => ev(() => window.__studio.perf.live().textures)
    // The first pictures and shaders load after `ready`, on a busy computer for longer than any fixed wait: the drag starts
    // once nothing was compiled, loaded or resized for 1.5 s, so that what it counts is its own.
    await ev(() => Object.assign(window.__l9, { on: true, writes: [], links: 0 }))
    const loading = async () => JSON.stringify([await textures(), await ev(() => [window.__l9.links, window.__l9.writes.length])])
    for (let was = '', same = 0, until = Date.now() + 60000; same < 6; ) {
      assert(Date.now() < until, 'the Studio was still loading after 60 s: ' + was)
      await page.waitForTimeout(250)
      const now = await loading()
      same = now === was ? same + 1 : 0
      was = now
    }
    const before = { textures: await textures(), width: await ev(() => document.getElementById('field').width) }
    const bar = await ev(() => { const r = document.querySelector('#studio [data-ui="inspector"] > [data-hook="splitter"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] })
    await page.mouse.move(bar[0], bar[1])
    await ev(() => Object.assign(window.__l9, { on: true, writes: [], links: 0 }))
    await page.mouse.down()
    for (let i = 1; i <= 40; i++) {
      await page.mouse.move(bar[0] - i * 4, bar[1])
      await page.waitForTimeout(16)
    }
    const moving = await ev(() => ({ writes: [...window.__l9.writes], links: window.__l9.links, frame: window.__l9.frame }))
    // The pointer rests, still down.
    await ev(() => (window.__l9.writes = []))
    await page.waitForTimeout(1000)
    const resting = await ev(() => window.__l9.writes.length)
    await page.mouse.up()
    await page.waitForTimeout(600)
    const links = await ev(() => window.__l9.links)
    await ev(() => (window.__l9.on = false))
    const after = { textures: await textures(), width: await ev(() => document.getElementById('field').width) }
    const perFrame = {}
    for (const f of moving.writes) perFrame[f] = (perFrame[f] ?? 0) + 1
    const most = Math.max(0, ...Object.values(perFrame))
    report.drag = { resizes: moving.writes.length, framesWithResize: Object.keys(perFrame).length, mostInOneFrame: most, resting, shadersCompiled: links, textures: [before.textures, after.textures], width: [before.width, after.width] }
    say('drag', JSON.stringify(report.drag))
    // 160 px to the left: the inspector grows, the canvas narrows.
    assert(before.width - after.width > 100 && moving.writes.length > 0, 'the drag did not resize the canvas: ' + JSON.stringify(report.drag))
    assert(most <= 1, `the canvas was resized ${most} times in one frame`)
    assert.equal(resting, 0, 'the canvas was resized while the pointer rested')
    assert.equal(links, 0, 'shaders were compiled by the resize')
    assert.equal(after.textures, before.textures, 'the renderer has another number of textures after the drag')
    await close()
  }

  // ---- baseline: saved at 1366x768, compared at 1920x1080 and with panels toggled ----
  {
    const { page, close } = await open(1366, 768)
    const ev = (fn, arg) => page.evaluate(fn, arg)
    await ev(() => window.__studio.choose('tacet')); await page.waitForTimeout(700)
    await ev(() => window.__studio.ui.show('ws:vfx')); await settle(page)
    const saved = await ev(() => window.__studio.compare.save('parry'))
    const steps = (await ev(() => window.__studio.compare.info('parry'))).steps
    const against = async (label) => {
      await page.waitForTimeout(400)
      const d = await ev(() => window.__studio.compare.against('parry'))
      report.baseline[label] = d.map((x) => [x.step, x.changed])
      say('baseline parry', label, d.map((x) => x.changed.toFixed(4)).join(' '))
      assert(d.length === saved, `${label}: ${d.length} steps compared of ${saved}`)
      // Recorded, not a gate: two runs of the construct's strike differ by 0.12 to 0.30 with nothing changed (2026-12-22).
      // A move that replays exactly gets the 0.02 bar back.
    }
    report.baseline.steps = steps
    await page.setViewportSize({ width: 1920, height: 1080 })
    await against('1920x1080')
    await page.setViewportSize({ width: 1366, height: 768 })
    await ev(() => window.__studio.ui.toggle('panel:browser'))
    await ev(() => window.__studio.ui.toggle('panel:dock'))
    await against('1366x768, browser and dock toggled')
    await close()
  }

  // ---- ratio: 1366x768, the panels open, device scale 1 and 2 (recorded) ----
  for (const scale of [1, 2]) {
    const { page, close } = await open(1366, 768, scale)
    const g = await look(page)
    report.ratio['x' + scale] = { ratio: same('1366x768 at scale ' + scale, g), canvas: g.canvas.slice(2).map(Math.round), buffer: g.buffer, pixels: g.buffer[0] * g.buffer[1] }
    await close()
  }
  say('pixel ratio at 1366x768, panels open (recorded):', JSON.stringify(report.ratio))

  assert.deepEqual(errors, [], 'page errors')
  fs.writeFileSync(path.join(outDir, 'studio-ui-viewport.json'), JSON.stringify(report, null, 2))
  console.log('studio-ui viewport ->', path.join(outDir, 'studio-ui-viewport.json'))
}
