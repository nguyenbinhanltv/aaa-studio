// Optional, isolated measurements on the same Studio build and generated VRM. No models on disk.
// node tests/studio-animation-profile.mjs <harbour build> <scene> [seconds=60] [sessions=5]
// scenes: empty, off, body, heavy, pins, paths, effects, pair, long, switch, bake, paired
import './lib/harbour.mjs'
import { animationPage, command, frames, pick } from './lib/animation-page.mjs'
import { actorLoad } from './lib/animation-load.mjs'
import { privateNotes } from './lib/animation.mjs'
import { fixture, library } from './lib/edits.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { platform, release, arch, cpus } from 'node:os'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

const [, , dir, scene, seconds = '60', sessions = '5'] = process.argv
const out = join(dir, 'animation-profile')
mkdirSync(out, { recursive: true })
const oneOf = (...which) => which.includes(scene)
assert.ok(oneOf('empty', 'off', 'body', 'heavy', 'pins', 'paths', 'effects', 'pair', 'long', 'switch', 'bake', 'paired'))
assert.ok(+sessions > 0 && +sessions <= 20 && +seconds > 0 && +seconds <= 300)
const report = { scene, node: process.version, os: [platform(), release(), arch()], cpu: cpus()[0].model.trim(), seconds: +seconds, runs: [] }
const add = (r) => {
  report.runs.push(r)
  writeFileSync(join(out, scene + '.json'), JSON.stringify(report, null, 2))
  console.log('[profile]', scene, report.runs.length, r.ms ?? r.switches ?? r.bake ?? r.paths?.ms)
}
const summary = (list) => {
  if (!list.length) return null
  const times = [...list].sort((a, b) => a - b)
  const at = (pct) => times[Math.ceil(times.length * pct / 100) - 1]
  return { n: times.length, p50: at(50), p95: at(95), p99: at(99), worst: times.at(-1), mean: times.reduce((s, x) => s + x, 0) / times.length }
}
const gpu = () => {
  try {
    const [name, driver, used, total] = execFileSync('nvidia-smi', ['--query-gpu=name,driver_version,memory.used,memory.total', '--format=csv,noheader,nounits'], { encoding: 'utf8', windowsHide: true, timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] }).split('\n')[0].split(',').map((v) => v.trim())
    return { name, driver, systemMiB: Number(used), totalMiB: Number(total) }
  } catch { return null }
}
// WDDM counts dedicated and shared bytes of this isolated browser's GPU process, including its
// compositor. It is still a snapshot, not the GPU peak or the sum of per-texture allocations.
async function gpuProcess(browser) {
  if (platform() !== 'win32') return null
  const connection = await browser.newBrowserCDPSession()
  try {
    const { processInfo } = await connection.send('SystemInfo.getProcessInfo')
    const id = processInfo.find(p => p.type.toLowerCase() === 'gpu')?.id
    if (!Number.isSafeInteger(id) || id < 1) return null
    const query = "$ErrorActionPreference='Stop'; $g=Get-CimInstance -ClassName Win32_PerfFormattedData_GPUPerformanceCounters_GPUProcessMemory -Filter \"Name LIKE 'pid_" + id + "_%'\" | Where-Object Name -Like 'pid_" + id + "_*'; if($g){($g|Measure-Object DedicatedUsage -Sum).Sum;($g|Measure-Object SharedUsage -Sum).Sum}"
    const lines = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', query],
      { encoding: 'utf8', timeout: 25000, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }).trim().split(/\s+/)
    if (lines.length !== 2 || !lines.every(v => /^\d+$/.test(v))) return null
    return { dedicatedBytes: Number(lines[0]), sharedBytes: Number(lines[1]) }
  } catch { return null }
  finally { await connection.detach() }
}
async function timings(cdp) {
  const { metrics } = await cdp.send('Performance.getMetrics')
  return Object.fromEntries(metrics.filter(({ name }) =>
    ['Timestamp','TaskDuration','ScriptDuration','LayoutDuration','RecalcStyleDuration','Nodes',
      'JSHeapUsedSize','JSHeapTotalSize','LayoutCount','RecalcStyleCount'].includes(name)
  ).map(({ name, value }) => [name, value]))
}
async function bake() {
  const lib = await library(), { body, source, edit } = fixture(lib, 'wave-1')
  const range = { start: 0, end: 10, fade: 0 }
  edit.clock = [{ time: 0, source: 0 }, { time: 10, source: edit.duration }]
  edit.pins = lib.ENDS.map((bone, i) => lib.pinAt(body, source.frames[0], lib.travel(source, 0), bone, range, 'pin-' + i))
  assert.ok(lib.validEdit(edit))
  const program = lib.compileEdit(body, source, edit), solve = [], times = [], encode = [], cpu = []
  for (let i = 0; i < 3300; i++) {
    const start = performance.now()
    program.pose(i % 600)
    if (i >= 300) solve.push(performance.now() - start)
  }
  let size
  for (let i = 0; i < 33; i++) {
    const used = process.cpuUsage(), start = performance.now()
    const { motion } = lib.evaluateEdited(body, source, edit)
    const done = performance.now()
    const bytes = lib.fileOf(lib.bakeOf(motion, body), privateNotes)
    const end = performance.now(), took = process.cpuUsage(used)
    assert.equal(motion.frames.length, 601)
    assert.ok(bytes.byteLength > 1024)
    if (i >= 3) {
      times.push(end - start)
      encode.push(end - done)
      cpu.push((took.user + took.system) / 1000)
    }
    size = bytes.byteLength
  }
  add({ solve: summary(solve), encode: summary(encode), bake: summary(times), processMs: summary(cpu), size })
}

// Collect timer queries separately, with no synchronous GPU readback inside the frame-time run.
// If the browser withholds the extension (or the GPU is disjoint), report an unavailable measurement.
async function timer() {
  const gl = document.querySelector('canvas[data-ready]').getContext('webgl2'), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
  if (!ext || gl.getQuery(ext.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) return []
  const s = window.__studio
  let stage = s.characters.saved.stand(s.state().item).holder
  while (stage.parent && !stage.isScene) stage = stage.parent
  if (!stage.isScene) return []
  const before = stage.onBeforeRender, after = stage.onAfterRender
  const held = [], times = [], tick = () => new Promise(requestAnimationFrame)
  let active
  // Measure the stage pass only. Bracketing two animation callbacks would include display idle time.
  stage.onBeforeRender = function (...args) {
    before.apply(this, args)
    if (active || args[0].getContext() !== gl || held.length >= 50 || gl.getQuery(ext.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) return
    active = gl.createQuery()
    gl.beginQuery(ext.TIME_ELAPSED_EXT, active)
  }
  const end = () => {
    if (!active) return
    gl.endQuery(ext.TIME_ELAPSED_EXT)
    held.push(active)
    active = null
  }
  stage.onAfterRender = function (...args) {
    end()
    return after.apply(this, args)
  }
  try {
    for (let i = 0; i < 60 && held.length < 50; i++) await tick()
    if (!held.length) return []
    for (let n = 0; n < 60 && !gl.getQueryParameter(held.at(-1), gl.QUERY_RESULT_AVAILABLE); n++) await tick()
    if (gl.getParameter(ext.GPU_DISJOINT_EXT)) return []
    for (const q of held) if (gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) times.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6)
    return times
  } finally {
    stage.onBeforeRender = before
    stage.onAfterRender = after
    end()
    for (const q of held) gl.deleteQuery(q)
  }
}

async function collect(seconds) {
  const app = window.__studio, perf = app.perf, gl = document.querySelector('canvas[data-ready]').getContext('webgl2')
  const renderer = gl.getExtension('WEBGL_debug_renderer_info')
  const observed = { links: 0, longTasks: [], calls: [], triangles: [], times: [], maxShowing: 0, playing: 0 }
  const link = gl.linkProgram, watch = new PerformanceObserver((list) => {
    for (const e of list.getEntries()) observed.longTasks.push(e.duration)
  })
  gl.linkProgram = function (...args) { observed.links++; return link.apply(this, args) }
  watch.observe({ entryTypes: ['longtask'] })
  const stand = app.characters.saved.stand(app.state().item)
  const scene = stand.holder.parent
  let last = performance.now(), start = last, second = -1, pose = app.tl.at().t
  try {
    for (;;) {
      await new Promise(requestAnimationFrame)
      const t = performance.now()
      observed.times.push(t - last)
      last = t
      if (Math.floor((t - start) / 100) !== second) {
        second = Math.floor((t - start) / 100)
        const live = perf.live(1)
        observed.calls.push(live.calls)
        observed.triangles.push(live.triangles)
        let showing = 0
        scene.traverseVisible(o => { if (o.name === 'vfx.placed') showing++ })
        observed.maxShowing = Math.max(observed.maxShowing, showing)
        const at = app.tl.at().t
        if (pose !== at) observed.playing++
        pose = at
      }
      if (t - start >= 1000 * seconds) break
    }
  } finally {
    gl.linkProgram = link
    watch.disconnect()
  }
  return {
    ...observed, dpr: devicePixelRatio, size: [innerWidth, innerHeight], framebuffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
    renderer: renderer ? gl.getParameter(renderer.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    alive: stand.holder.visible, clip: app.tl.clip, pins: stand.editResult()?.residuals.length, joints: stand.secondary()?.joints,
  }
}

// Pointer event creation to the second animation frame, an upper bound for first paint, not display scanout.
async function drag(page) {
  const handle = page.locator('[data-hook="edit-handles"] [data-handle="leftHand"]')
  const box = await handle.boundingBox()
  assert.ok(box)
  const x = box.x + box.width / 2, y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  const grab = async () => {
    await page.evaluate(() => {
      window.moved = new Promise(done => window.addEventListener('pointermove', (e) => {
        requestAnimationFrame(() => requestAnimationFrame(() => done(performance.now() - e.timeStamp)))
      }, { capture: true, once: true }))
    })
  }
  const values = []
  for (let i = 0; i < 33; i++) {
    await grab()
    await page.mouse.move(x + 16 * Math.cos(i / 5), y - 15 + 8 * Math.sin(i / 4))
    const dt = await page.evaluate(() => window.moved)
    if (i >= 3) values.push(dt)
  }
  await page.keyboard.press('Escape')
  await page.mouse.up()
  return summary(values)
}

async function pinAll(page, edit) {
  const end = await page.evaluate(() => {
    const s = window.__studio
    return s.characters.saved.stand(s.state().item).editResult().motion.frames.length - 1
  })
  if (oneOf('long')) return assert.equal(end, 3600)
  for (const bone of ['leftFoot', 'rightFoot', 'rightHand', 'leftHand']) {
    await edit('bone', { bone })
    await edit('pin', { range: [0, end] })
  }
}

// Compare the same camera, tab, model and transport. Read memory after sampling,
// without keeping a screenshot or an extra WebGL context alive between phases.
async function paired(page, memory) {
  const edit = async (op, a = {}) => assert.equal(await command(page, 'edit.change', { op, ...a }), true, op)
  const sample = async () => {
    await page.evaluate(() => window.__studio.tl.stop(false))
    await frames(page, 12)
    await page.waitForTimeout(+seconds * 1000)
    const { times, links, pins, alive, playing, framebuffer } = await page.evaluate(collect, 3)
    assert.ok(alive && playing > 0)
    assert.deepEqual(framebuffer, [1920, 1080])
    const { browserGpu, counted } = await memory()
    return { ...browserGpu, links, pins, framebuffer, ms: summary(times), tracked: counted.gpuBytes }
  }
  const play = await sample()
  assert.equal(await command(page, 'clip.edit'), true)
  await edit('toggle', { value: 'ghost' })
  const editor = await sample()
  await pinAll(page, edit)
  const pins = await sample()
  assert.ok(pins.pins >= 4)
  await edit('toggle', { value: 'ghost' })
  await edit('toggle', { value: 'trail' })
  const paths = await sample()
  await edit('toggle', { value: 'trail' })
  await edit('toggle', { value: 'ghost' })
  const pinsAgain = await sample()
  add({ play, editor, pins, paths, pinsAgain })
}

async function prepare(page, other) {
  // The docks occupy part of the window. Size the drawing buffer itself to Full HD, at DPR 1.
  let width = 1920, height = 1080
  for (let i = 0; i < 5; i++) {
    await page.setViewportSize({ width, height })
    await frames(page, 6)
    const [w, h] = await page.evaluate(() => {
      const gl = document.querySelector('canvas[data-ready]').getContext('webgl2')
      return [gl.drawingBufferWidth, gl.drawingBufferHeight]
    })
    if (Math.abs(1920 - w) <= 1 && Math.abs(1080 - h) <= 1) break
    if (i === 4 || w < 1 || h < 1) throw Error('Stage size ' + w + ' x ' + h + ' at ' + width + ' x ' + height)
    width += 1920 - w
    height += 1080 - h
  }
  const edit = async (op, a = {}) => assert.equal(await command(page, 'edit.change', { op, ...a }), true, op)
  await pick(page, 'stand-1')
  if (oneOf('empty')) await page.evaluate(() => {
    const s = window.__studio
    s.characters.saved.stand(s.state().item).holder.visible = false
  })
  if (oneOf('pair')) await page.evaluate(async id => {
    const app = window.__studio
    if (!await app.characters.saved.prepare(id)) throw Error('Second fixture unavailable')
    const a = app.characters.saved.stand(app.state().item), b = app.characters.saved.stand(id)
    b.show(true)
    await b.load()
    b.holder.position.copy(a.holder.position)
    a.holder.position.x -= 0.33
    b.holder.position.x += 0.33
    if (!b.play('wave-1')) throw Error('Second body has no wave')
    let previous
    const animate = (now) => {
      if (previous) b.tick((now - previous) / 1000, 1)
      previous = now
      if (!b.now().name) b.play('wave-1')
      requestAnimationFrame(animate)
    }
    requestAnimationFrame(animate)
  }, other)
  if (oneOf('pins', 'paths', 'long', 'switch')) {
    assert.equal(await command(page, 'clip.edit'), true)
    if (oneOf('long')) {
      await edit('tool', { value: 'pose' })
      await edit('option', { id: 'count', value: 3601 })
      await edit('stillPose')
    }
    await pinAll(page, edit)
    if (oneOf('paths')) await edit('toggle', { value: 'trail' })
    else await edit('toggle', { value: 'ghost' })
    if (oneOf('switch')) assert.equal(await command(page, 'clip.keep'), true)
  }
  if (oneOf('effects')) await page.waitForFunction(() => {
    const s = window.__studio, stand = s.characters.saved.stand(s.state().item)
    let count = 0
    stand.holder.parent.traverse(o => { if (o.name === 'vfx.placed') count++ })
    return count === 6
  }, null, { timeout: 30000 })
  await frames(page, 6)
}

async function run({ page: first, localEditor, item, open, browser, startup: firstMs }) {
  report.browser = browser.version()
  let other
  if (oneOf('effects', 'pair')) {
    const { revision, state } = await localEditor()
    let upload
    if (oneOf('pair')) upload = { label: 'Second.vrm', base64: actorLoad(50000, 'Second').model.toString('base64') }
    else {
      const effects = Object.fromEntries(Array.from({ length: 6 }, (_, i) => ['ring' + i, { item, frame: 0, anchor: 'pos', effect: 'eteru-haste-amber', scale: 0.65, offset: [(i % 3 - 1) * 0.4, 0, i < 3 ? 0.28 : -0.28] }]))
      state.extensions = { ...state.extensions, 'vfx.placed': { version: 1, data: JSON.stringify(effects) } }
    }
    const saved = await localEditor({ action: 'save', base: revision, state, upload })
    other = 'model:' + saved.state.models.at(-1).id
    if (oneOf('pair')) assert.notEqual(other, item)
    await first.close()
  }
  for (let i = 0; i < +sessions; i++) {
    const start = performance.now()
    const page = !i && !first.isClosed() ? first : await open()
    const startup = page === first ? firstMs : performance.now() - start
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Performance.enable')
    const memory = async () => {
      await cdp.send('HeapProfiler.collectGarbage')
      const heap = await cdp.send('Runtime.getHeapUsage')
      const counted = await page.evaluate(() => window.__studio.perf.memory())
      return { heap, counted, gpu: gpu(), browserGpu: await gpuProcess(browser) }
    }
    await prepare(page, other)
    if (oneOf('paired')) await paired(page, memory)
    else if (oneOf('switch')) {
      const id = await page.evaluate(() => window.__studio.tl.clip)
      assert.match(id, /^edit-/)
      const change = async n => page.evaluate(async ([n, id]) => {
        const names = ['walk-1', 'wave-1', 'stand-1', id], times = []
        const tl = window.__studio.tl
        for (let j = 0; j < n; j++) {
          const started = performance.now(), name = names[j % 4]
          tl.pick(name)
          tl.stop(true)
          await new Promise(requestAnimationFrame)
          await new Promise(requestAnimationFrame)
          if (tl.clip !== name) throw Error('Lost ' + name)
          times.push(performance.now() - started)
        }
        return times
      }, [n, id])
      await change(12)
      await frames(page, 30)
      const before = await memory(), times = await change(100)
      await frames(page, 45)
      add({ before, after: await memory(), switches: summary(times) })
    } else {
      const dragMs = oneOf('pins') ? await drag(page) : null
      if (!i) await page.screenshot({ path: join(out, scene + '.png') })
      await page.evaluate(() => window.__studio.tl.stop(false))
      await page.waitForTimeout(+seconds < 5 ? 600 : 5000)
      const gpuMs = summary(await page.evaluate(timer))
      const before = await memory()
      await frames(page, 12)
      const cpuStart = await timings(cdp)
      const { times, triangles, calls, longTasks, ...trace } = await page.evaluate(collect, +seconds)
      const cpuEnd = await timings(cdp)
      const ms = summary(times)
      const after = await memory()
      add({ ...trace, startup, cpuStart, cpuEnd, ms, fps: 1000 / ms.mean, gpuMs, dragMs, triangles: summary(triangles), calls: summary(calls), longTasks: summary(longTasks), before, after })
      assert.equal(trace.alive, !oneOf('empty'))
      assert.equal(trace.dpr, 1)
      if (oneOf('effects')) assert.equal(trace.maxShowing, 6)
      if (oneOf('pins', 'paths')) assert.ok(trace.pins >= 4)
      if (!oneOf('empty')) assert.ok(trace.playing, 'the clock must advance')
    }
    await page.close()
  }
}
if (oneOf('bake')) await bake()
else {
  const load = actorLoad(oneOf('heavy') ? 250000 : 50000)
  report.sourceTriangles = load.triangles
  await animationPage(run, oneOf('off') ? '&motionEdit=0&actorLook=0&motionSprings=0' : '', load.model)
}
process.exit(0)
