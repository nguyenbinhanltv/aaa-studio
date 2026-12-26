// A library room in the Studio against the lab it replaces (docs/roadmap.md loop V7, "Rủi ro": a pass written for
// the lab's composer may read tDiffuse in another colour space). The lab page is built from the sealed lab
// (tests/fixtures/vfx-labs) and the library's modules with the library's own build.mjs, the room is opened in a build of the Studio, both are put in the same state on a
// drawing buffer of the same size, and the two pictures are compared pixel by pixel. Outside the gate: it bundles the
// sealed labs with esbuild into work/vfx-frozen (outside git). Headless and muted, port 14246.
// Studio v3 N2: a room stands on the shared stage, not on its lab's backdrop. The pictures compare the content only:
// the Studio's comparison mode (window.__studio.vfx.frozen) dresses each room in its lab's own backdrop (apps/studio/
// vfx/frozen.ts) in place of the stage, so the two pictures differ only where the content does, within the same
// tolerance as before (no channel more than 2 levels off). Masking the stage out could not do that: the content is
// blended over the backdrop, fogged towards it and tone-mapped with it. And, without a browser, no room or material
// sample sets a background or fog or builds a floor disc or grid of its own.
//   node tests/vfx-rooms-frozen.mjs <buildDir> [room...]      rooms: arts brush tempest bloom moon wyrm trinity koi prism (default all)
import './lib/harbour.mjs'
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { buildDir, launch } from './lib/studio-page.mjs'
import { against, LABS, root } from './lib/frozen.mjs'

const USAGE = 'node tests/vfx-rooms-frozen.mjs <buildDir> [room...]   (rooms: arts brush tempest bloom moon wyrm trinity koi prism)'
const outDir = buildDir(USAGE, true)

// ---- The sealed labs beside the library's modules, as they lay together, next to the project's node_modules. Both are
// what was sealed, byte for byte.
const frozen = path.join(fs.realpathSync(path.join(root, 'work')), 'vfx-frozen')
fs.rmSync(frozen, { recursive: true, force: true })
fs.mkdirSync(frozen, { recursive: true })
for (const [folder, beside] of [[LABS], ['packages/vfx/library', /\.d\.mts$/]]) {
  assert.deepEqual(against(folder, beside).wrong, [], folder + ' is not what was sealed')
  for (const f of fs.readdirSync(path.join(root, folder))) if (/(?<!\.d)\.(mjs|(mjs|html)\.txt)$/.test(f)) fs.copyFileSync(path.join(root, folder, f), path.join(frozen, f.replace(/\.txt$/, '')))
}
const { bundle } = await import(pathToFileURL(path.join(frozen, 'build.mjs')).href)

// ---- N2 "Đạt khi": the rooms build no backdrop of their own (the duel scene and the cinematic casts draw sealed sets
// that are not room code; the distortion sample's patterned wall is the sample's refraction target, not a floor).
const own = [...fs.readdirSync(path.join(root, 'apps/studio/vfx/rooms')).map((f) => 'apps/studio/vfx/rooms/' + f), 'apps/studio/vfx/adapters/material.ts']
for (const file of own) {
  const text = fs.readFileSync(path.join(root, file), 'utf8')
  for (const [what, re] of [['sets a background', /\.background\s*=[^=]/], ['sets fog', /\.fog\s*=[^=]/], ['builds a grid', /GridHelper/], ['builds a floor disc', /CircleGeometry/]]) assert(!re.test(text), file + ' ' + what)
}
console.log(own.length + ' room files: no background, fog, grid or floor disc of their own')

// ---- What to compare. `lab` runs in the lab page and returns its canvas; `room` runs in the Studio with the room
// open and returns nothing: the harness then reads canvas.vx-view. Both run in one task, so the lab's canvas (no
// preserved drawing buffer) still holds the frame when it is read.
const arts = (family, id, seconds, mode, glow = true) => ({
  name: `${id} ${seconds} s ${mode}${glow ? '' : ' no glow'}`,
  lab: [({ family, id, seconds, mode, glow }) => {
    const $ = (s) => document.querySelector(s)
    document.querySelectorAll('aside button')[family].click()
    document.getElementById(id).click()
    $('#mode').value = mode
    $('#bloom').checked = glow
    $('#time').value = seconds
    $('#time').dispatchEvent(new Event('input'))
    return $('canvas')
  }, { family, id, seconds, mode, glow }],
  room: [async ({ id, seconds, mode, glow }) => {
    const x = window.__studio.vfx
    await x.pick('lib:arts:' + id)
    window.__studio.tl.stop(true)
    x.setLayer('glow', glow)
    x.outcome(mode)
    x.seek(seconds * 60)
  }, { id, seconds, mode, glow }],
})
// Nét chém: the lab's ink buttons, selects and checkboxes against the room's ink command, outcome and layers.
const brush = (ink, ms, mode, off = ['shake']) => ({
  name: `${['silk', 'quill', 'flame', 'shard'][ink]} ${ms} ms ${mode}${off.join() === 'shake' ? '' : ' off ' + (off.join('+') || 'none')}`,
  lab: [({ ink, ms, mode, off }) => {
    const $ = (id) => document.getElementById(id)
    $('inks').children[ink].click()
    $('state').value = mode
    for (const id of ['echo', 'glow', 'burst', 'freeze', 'shake']) $(id).checked = !off.includes(id)
    $('seek').value = ms
    $('seek').dispatchEvent(new Event('input'))
    return $('view')
  }, { ink, ms, mode, off }],
  room: [async ({ ink, ms, mode, off }) => {
    const x = window.__studio.vfx
    await x.pick('lib:brush')
    window.__studio.tl.stop(true)
    await window.__studio.commands.run('room.brush', ['Lụa', 'Bút', 'Lửa', 'Mảnh'][ink])
    for (const l of x.layers()) x.setLayer(l.id, !off.includes(l.id))
    x.outcome(mode)
    x.seek((ms / 1000) * 60)
  }, { ink, ms, mode, off }],
})
// Thiên Lôi: the lab's five layer buttons and two checkboxes against the room's layers, outcome and motion switch.
const tempest = (ms, hit = true, off = [], reduce = false) => ({
  name: `${ms} ms ${hit ? 'hit' : 'miss'}${off.length ? ' off ' + off.join('+') : ''}${reduce ? ' reduced' : ''}`,
  lab: [({ ms, hit, off, reduce }) => {
    const $ = (id) => document.getElementById(id)
    const ids = ['flow', 'bolt', 'ripple', 'sigil', 'cinema']
    ;[...$('layers').children].forEach((b, i) => { if ((b.getAttribute('aria-pressed') === 'true') === off.includes(ids[i])) b.click() })
    $('hit').checked = hit
    $('motion').checked = reduce
    $('seek').value = ms
    $('seek').dispatchEvent(new Event('input'))
    return $('view')
  }, { ms, hit, off, reduce }],
  room: [async ({ ms, hit, off, reduce }) => {
    const x = window.__studio.vfx
    await x.pick('lib:tempest')
    window.__studio.tl.stop(true)
    await window.__studio.commands.run('room.motion', reduce)
    for (const l of x.layers()) x.setLayer(l.id, !off.includes(l.id))
    x.outcome(hit ? 'hit' : 'miss')
    x.seek((ms / 1000) * 60)
  }, { ms, hit, off, reduce }],
})
// Nguyệt Môn: the lab's ten layer buttons and two checkboxes against the room's layers, outcome and Khóa máy.
const moon = (ms, hit = true, off = [], fixed = false) => ({
  name: `${ms} ms ${hit ? 'hit' : 'miss'}${off.length ? ' off ' + off.join('+') : ''}${fixed ? ' fixed' : ''}`,
  lab: [({ ms, hit, off, fixed }) => {
    const $ = (id) => document.getElementById(id)
    const ids = ['mask', 'scarf', 'embers', 'rays', 'burst', 'trail', 'echoes', 'gate', 'grass', 'camera']
    ;[...$('layers').children].forEach((b, i) => { if (!b.disabled && (b.getAttribute('aria-pressed') === 'true') === off.includes(ids[i])) b.click() })
    $('hit').checked = hit
    $('fixed').checked = fixed
    $('seek').value = ms
    $('seek').dispatchEvent(new Event('input'))
    return $('view')
  }, { ms, hit, off, fixed }],
  room: [async ({ ms, hit, off, fixed }) => {
    const x = window.__studio.vfx
    await x.pick('lib:moon')
    window.__studio.tl.stop(true)
    await window.__studio.commands.run('room.motion', fixed)
    for (const l of x.layers()) x.setLayer(l.id, !off.includes(l.id))
    x.outcome(hit ? 'hit' : 'miss')
    x.seek((ms / 1000) * 60)
  }, { ms, hit, off, fixed }],
})
// Long Ấn: the lab's eight layer buttons, two checkboxes and graph lists against the room's layers, outcome, Khóa máy
// and graph form. `off` lists the layers off (the rays are off by default in both).
const wyrm = (ms, hit = true, off = ['rays'], fixed = false, graph = {}) => ({
  name: `${ms} ms ${hit ? 'hit' : 'miss'}${off.join() === 'rays' ? '' : ' off ' + (off.join('+') || 'none')}${fixed ? ' fixed' : ''}${Object.values(graph).map((v) => ' ' + v).join('')}`,
  lab: [({ ms, hit, off, fixed, graph }) => {
    const $ = (id) => document.getElementById(id)
    const ids = ['slash', 'frames', 'core', 'dragon', 'world', 'rays', 'glow', 'choreo']
    ;[...$('layers').children].forEach((b, i) => { if ((b.getAttribute('aria-pressed') === 'true') === off.includes(ids[i])) b.click() })
    for (const [k, v] of Object.entries(graph)) {
      $(k === 'color' ? 'hue' : k).value = v
      $(k === 'color' ? 'hue' : k).dispatchEvent(new Event('input'))
    }
    $('hit').checked = hit
    $('lock').checked = fixed
    $('seek').value = ms
    $('seek').dispatchEvent(new Event('input'))
    return $('view')
  }, { ms, hit, off, fixed, graph }],
  room: [async ({ ms, hit, off, fixed, graph }) => {
    const x = window.__studio.vfx, run = window.__studio.commands.run
    await x.pick('lib:wyrm')
    window.__studio.tl.stop(true)
    await run('room.motion', fixed)
    for (const [k, v] of Object.entries(graph)) await run(k === 'color' ? 'room.hue' : 'room.' + k, v)
    for (const l of x.layers()) x.setLayer(l.id, !off.includes(l.id))
    x.outcome(hit ? 'hit' : 'miss')
    x.seek((ms / 1000) * 60)
  }, { ms, hit, off, fixed, graph }],
})
// Tam Ấn: the lab's preset buttons, six layer buttons (the sixth is its bloom pass), two checkboxes and background
// against the room's preset command, layers, outcome, Khóa máy and background.
const trinity = (preset, ms, hit = true, off = [], fixed = false, bg = '#080c20') => ({
  name: `${['fire', 'ice', 'storm'][preset]} ${ms} ms ${hit ? 'hit' : 'miss'}${off.length ? ' off ' + off.join('+') : ''}${fixed ? ' fixed' : ''}${bg === '#080c20' ? '' : ' ' + bg}`,
  lab: [({ preset, ms, hit, off, fixed, bg }) => {
    const $ = (id) => document.getElementById(id)
    const ids = ['form', 'elements', 'cracks', 'light', 'camera', 'bloom']
    if ($('names').children[preset].getAttribute('aria-pressed') !== 'true') $('names').children[preset].click()
    ;[...$('layers').children].forEach((b, i) => { if ((b.getAttribute('aria-pressed') === 'true') === off.includes(ids[i])) b.click() })
    $('bg').value = bg
    $('bg').dispatchEvent(new Event('change'))
    $('hit').checked = hit
    $('lock').checked = fixed
    $('seek').value = ms
    $('seek').dispatchEvent(new Event('input'))
    return $('view')
  }, { preset, ms, hit, off, fixed, bg }],
  room: [async ({ preset, ms, hit, off, fixed, bg }) => {
    const x = window.__studio.vfx, run = window.__studio.commands.run
    await x.pick('lib:trinity')
    window.__studio.tl.stop(true)
    if (x.room().state.preset !== preset) await run('room.preset', ['Hỏa Điệp', 'Băng Liên', 'Lôi Vũ'][preset])
    window.__studio.tl.stop(true)
    await run('room.motion', fixed)
    x.labBackground(bg)
    for (const l of x.layers()) x.setLayer(l.id, !off.includes(l.id))
    x.outcome(hit ? 'hit' : 'miss')
    x.seek((ms / 1000) * 60)
  }, { preset, ms, hit, off, fixed, bg }],
})
// Cẩm Lý: the lab's variant list, three outcome buttons and six layer buttons against the room's variant command,
// outcome and layers.
const koi = (variant, ms, mode = 'hit', off = []) => ({
  name: `${['tide', 'lotus', 'jade'][variant]} ${ms} ms ${mode}${off.length ? ' off ' + off.join('+') : ''}`,
  lab: [({ variant, ms, mode, off }) => {
    const $ = (id) => document.getElementById(id)
    const ids = ['trail', 'sparks', 'refraction', 'camera', 'spirit', 'transform']
    $('list').children[variant].click()
    // From 0 ms: after a cancel the lab's blade eases from where it was last drawn, so the picture would depend on
    // the moments drawn before (the room draws each moment from a reset, see rooms/koi.ts).
    $('seek').value = 0
    $('seek').dispatchEvent(new Event('input'))
    $('modes').children[['hit', 'miss', 'cancel'].indexOf(mode)].click()
    ;[...$('layers').children].forEach((b, i) => { if ((b.getAttribute('aria-pressed') === 'true') === off.includes(ids[i])) b.click() })
    $('seek').value = ms
    $('seek').dispatchEvent(new Event('input'))
    return $('view')
  }, { variant, ms, mode, off }],
  room: [async ({ variant, ms, mode, off }) => {
    const x = window.__studio.vfx
    await x.pick('lib:koi')
    window.__studio.tl.stop(true)
    await window.__studio.commands.run('room.variant', ['Lam Triều', 'Hồng Liên', 'Ngọc Tuyền'][variant])
    for (const l of x.layers()) x.setLayer(l.id, !off.includes(l.id))
    x.outcome(mode)
    x.seek((ms / 1000) * 60)
  }, { variant, ms, mode, off }],
})
// Bàn phối (V9): the lab's theme buttons, caster count, particle limit and six layer buttons against the room's
// theme, count and limit commands and its layers.
const prism = (theme, ms, count = 1, limit = 1000, off = []) => ({
  name: `${['fox', 'flame', 'moon'][theme]} ${ms} ms x${count}${limit === 1000 ? '' : ' limit ' + limit}${off.length ? ' off ' + off.join('+') : ''}`,
  lab: [({ theme, ms, count, limit, off }) => {
    const $ = (id) => document.getElementById(id)
    const ids = ['slash', 'bloom', 'dissolve', 'shards', 'network', 'world']
    $('themes').children[theme].click()
    $('count').value = count
    $('limit').value = limit
    ;[...$('layers').children].forEach((b, i) => { if ((b.getAttribute('aria-pressed') === 'true') === off.includes(ids[i])) b.click() })
    $('seek').value = ms
    $('seek').dispatchEvent(new Event('input'))
    return $('view')
  }, { theme, ms, count, limit, off }],
  room: [async ({ theme, ms, count, limit, off }) => {
    const x = window.__studio.vfx, run = window.__studio.commands.run
    await x.pick('lib:prism')
    window.__studio.tl.stop(true)
    await run('room.theme', ['Thiên Hồ', 'Xích Diệm', 'Nguyệt Ảnh'][theme])
    await run('room.count', String(count))
    await run('room.limit', limit)
    window.__studio.tl.stop(true)
    for (const l of x.layers()) x.setLayer(l.id, !off.includes(l.id))
    x.seek((ms / 1000) * 60)
  }, { theme, ms, count, limit, off }],
})
/** Give the lab's canvas a size in CSS pixels, so its drawing buffer (the lab's own pixel ratio) is whole. */
const sized = (w, h) => [([w, h]) => {
  Object.assign(document.getElementById('view').style, { width: w + 'px', height: h + 'px', flex: 'none' })
  window.onresize()
}, [w, h]]
// Tứ Linh: the lab's seven layer buttons, element buttons, threshold and checkboxes against the room's.
const bloom = (ms, element = 0, hit = true, off = [], cut = 0, fixed = false) => ({
  name: `${['fire', 'water', 'ice', 'wind'][element]} ${ms} ms ${hit ? 'hit' : 'miss'}${off.length ? ' off ' + off.join('+') : ''}${cut ? ' cut ' + cut : ''}${fixed ? ' fixed' : ''}`,
  lab: [({ ms, element, hit, off, cut, fixed }) => {
    const $ = (id) => document.getElementById(id)
    const ids = ['warp', 'dissolve', 'motes', 'aura', 'fracture', 'grade', 'camera']
    ;[...$('layers').children].forEach((b, i) => { if ((b.getAttribute('aria-pressed') === 'true') === off.includes(ids[i])) b.click() })
    $('elements').children[element].click()
    $('hit').checked = hit
    $('reduce').checked = fixed
    $('cut').value = cut
    $('seek').value = ms
    $('seek').dispatchEvent(new Event('input'))
    return $('view')
  }, { ms, element, hit, off, cut, fixed }],
  room: [async ({ ms, element, hit, off, cut, fixed }) => {
    const x = window.__studio.vfx, run = window.__studio.commands.run
    await x.pick('lib:bloom')
    window.__studio.tl.stop(true)
    await run('room.element', ['Lửa', 'Nước', 'Băng', 'Gió'][element])
    await run('room.motion', fixed)
    await run('room.cut', cut)
    for (const l of x.layers()) x.setLayer(l.id, !off.includes(l.id))
    x.outcome(hit ? 'hit' : 'miss')
    x.seek((ms / 1000) * 60)
  }, { ms, element, hit, off, cut, fixed }],
})
const ROOMS = {
  prism: {
    // studio-test.mjs drove the lab in an iframe; alone, the lab draws at a pixel ratio of 1.3: 800 x 400 is a buffer
    // of 1040 x 520.
    viewport: { width: 1366, height: 900 },
    size: sized(800, 400),
    // Moments on whole frames of the room's 60 a second clock (multiples of 50 ms): the timeline holds whole frames.
    shots: [prism(0, 1350), prism(0, 1600), prism(0, 1100), prism(0, 1650, 7), prism(0, 1650, 3, 400), prism(0, 1600, 1, 1000, ['bloom']), prism(0, 1600, 1, 1000, ['dissolve', 'shards']),
      prism(1, 1100), prism(1, 700), prism(2, 1100), prism(2, 2400), prism(2, 1500, 7, 1400, ['world']), prism(0, 1350)],
  },
  koi: {
    // koi-test.mjs's page size; the lab draws at a pixel ratio of 1.35: 800 x 400 is a buffer of 1080 x 540.
    viewport: { width: 1350, height: 940 },
    size: sized(800, 400),
    shots: [koi(0, 1130), koi(0, 1120, 'miss'), koi(0, 1120, 'cancel'), koi(0, 750), koi(0, 330), koi(0, 690), koi(0, 1060), koi(0, 1150), koi(0, 1760), koi(0, 1130, 'hit', ['refraction', 'sparks']),
      koi(1, 1130), koi(1, 900, 'cancel'), koi(2, 1130), koi(2, 1300, 'hit', ['camera', 'transform']), koi(0, 1130)],
  },
  trinity: {
    // trinity-test.mjs's page size; the lab draws at a pixel ratio of 1.28: 800 x 400 is a buffer of 1024 x 512.
    viewport: { width: 1366, height: 930 },
    size: sized(800, 400),
    shots: [trinity(0, 1580), trinity(0, 1320), trinity(0, 935), trinity(0, 1400, false), trinity(0, 2500), trinity(0, 1320, true, ['bloom', 'cracks']), trinity(0, 935, true, [], true),
      trinity(1, 1880), trinity(1, 1700), trinity(1, 2700, true, [], false, '#ecdcca'), trinity(2, 1340), trinity(2, 900), trinity(2, 1200, false), trinity(2, 1340, true, ['elements'], false, '#868699')],
  },
  wyrm: {
    // wyrm-test.mjs's page size; the lab draws at a pixel ratio of 1.15 (Vừa): 640 x 320 is a buffer of 736 x 368
    // (800 x 400 would be 919 x 459, 800 * 1.15 being 919.99..., and the lab's aspect 2 against the room's 919 / 459).
    viewport: { width: 1380, height: 915 },
    size: sized(640, 320),
    shots: [wyrm(2320), wyrm(2360), wyrm(1900), wyrm(1850), wyrm(1700), wyrm(1100), wyrm(900), wyrm(2270, true, []), wyrm(2260), wyrm(2510), wyrm(2320, false), wyrm(1760, true, ['rays'], true), wyrm(1760, true, ['rays'], false, { source: 'storm', blend: 'difference', color: '#ff4060' }), wyrm(2320)],
  },
  moon: {
    // moon-test.mjs's page size; the lab draws at a pixel ratio of 1.35: 800 x 400 is a buffer of 1080 x 540.
    viewport: { width: 1320, height: 890 },
    size: sized(800, 400),
    shots: [moon(1520), moon(1420), moon(1210), moon(1130), moon(1310), moon(1920), moon(910), moon(2630), moon(1920, false), moon(1520, true, ['mask', 'embers']), moon(1420, true, ['trail', 'gate'], true), moon(1520)],
  },
  bloom: {
    // bloom-test.mjs's page size; the lab draws at a pixel ratio of 1.45 with ACES tone mapping and its grade
    // after the bloom: 800 x 400 is a buffer of 1160 x 580.
    viewport: { width: 1320, height: 850 },
    size: sized(800, 400),
    shots: [bloom(1340), bloom(700, 1), bloom(1130, 2), bloom(1500, 3), bloom(2250, 0), bloom(1340, 1, false), bloom(1340, 2, true, ['grade', 'camera']), bloom(2200, 0, true, ['warp', 'aura'], 40), bloom(1340, 3, true, [], 0, true)],
  },
  tempest: {
    // tempest-test.mjs's page size; the lab draws at a pixel ratio of 1.5: 800 x 450 is a buffer of 1200 x 675.
    viewport: { width: 1200, height: 870 },
    size: sized(800, 450),
    shots: [tempest(1360), tempest(650), tempest(1050), tempest(1100), tempest(1210), tempest(1680), tempest(2200), tempest(1360, false), tempest(1360, true, ['ripple', 'cinema']), tempest(1300, true, ['flow', 'sigil']), tempest(1360, true, [], true)],
  },
  brush: {
    // brush-test.mjs's page size; the lab's canvas is one cell of its layout.
    viewport: { width: 1280, height: 960 },
    shots: [brush(0, 382, 'hit'), brush(1, 334, 'hit'), brush(2, 250, 'miss'), brush(3, 430, 'hit'), brush(0, 250, 'cancel'), brush(1, 382, 'hit', ['shake', 'echo', 'glow']), brush(2, 330, 'hit', ['shake', 'freeze', 'burst']), brush(3, 317, 'hit', [])],
  },
  arts: {
    // The lab's canvas fills the page.
    viewport: { width: 960, height: 540 },
    shots: [arts(0, 'cut', 0.76, 'hit'), arts(1, 'crown', 1.7, 'hit'), arts(2, 'fan', 1.28, 'miss'), arts(3, 'ice', 1.34, 'hit', false), arts(4, 'void', 1.26, 'hit'), arts(4, 'rift', 1.03, 'hit'), arts(5, 'dawn', 2.28, 'hit'), arts(5, 'fall', 2.69, 'hit')],
  },
}
const want = process.argv.slice(3).filter((r) => r in ROOMS)
const rooms = want.length ? want : Object.keys(ROOMS)

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14246 } })
const browser = await launch()
const errors = []
const report = {}
let failed = 0
try {
  const studio = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  studio.on('pageerror', (e) => errors.push('studio ' + e.message))
  await studio.goto(demoURL(server.resolvedUrls.local[0] + 'studio?item=keeper'))
  await studio.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await studio.waitForFunction(() => window.__studio?.vfx, null, { timeout: 30000 })
  for (const id of rooms) {
    const { viewport, shots, size } = ROOMS[id]
    const lab = await browser.newPage({ viewport, offline: true })
    lab.on('pageerror', (e) => errors.push(id + ' lab ' + e.message))
    lab.on('console', (m) => { if (m.type() === 'error') errors.push(id + ' lab ' + m.text()) })
    await lab.setContent(await bundle(id))
    if (size) await lab.evaluate(...size)
    await studio.evaluate((id) => (window.__studio.vfx.frozen(true), window.__studio.vfx.open(id)), id)
    report[id] = []
    for (const shot of shots) {
      const theirs = await lab.evaluate(async ([fn, arg]) => {
        const c = await new Function('return (' + fn + ')')()(arg)
        return { url: c.toDataURL(), width: c.width, height: c.height, css: [c.clientWidth, c.clientHeight] }
      }, [shot.lab[0].toString(), shot.lab[1]])
      // The room's cell takes the lab's drawing buffer size in CSS pixels (the page runs at a pixel ratio of 1).
      const ours = await studio.evaluate(async ([fn, arg, w, h]) => {
        const c = document.querySelector('canvas[data-hook="view"]')
        Object.assign(c.parentElement.style, { width: w + 'px', height: h + 'px' })
        await new Function('return (' + fn + ')')()(arg)
        return { url: c.toDataURL(), width: c.width, height: c.height, gl: window.__studio.vfx.probe().glError }
      }, [shot.room[0].toString(), shot.room[1], theirs.width, theirs.height])
      const d = await studio.evaluate(async ([a, b]) => {
        const load = async (u) => {
          const i = new Image()
          i.src = u
          await i.decode()
          const c = new OffscreenCanvas(i.naturalWidth, i.naturalHeight), g = c.getContext('2d')
          g.drawImage(i, 0, 0)
          return g.getImageData(0, 0, c.width, c.height).data
        }
        const A = await load(a), B = await load(b)
        let differ = 0, over = 0, max = 0, lit = 0
        for (let i = 0; i < A.length; i += 4) {
          const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]))
          differ += +(d > 0)
          over += +(d > 2)
          max = Math.max(max, d)
          lit += +(Math.max(A[i], A[i + 1], A[i + 2]) > 64)
        }
        return { differ, over, max, lit }
      }, [theirs.url, ours.url])
      const same = theirs.width === ours.width && theirs.height === ours.height
      const row = { shot: shot.name, size: `${theirs.width}x${theirs.height}`, ...d }
      report[id].push(row)
      const ok = same && ours.gl === 0 && d.over === 0 && d.lit > 500
      if (!ok) failed++
      console.log(id.padEnd(8), shot.name.padEnd(28), row.size, same ? '' : `ROOM ${ours.width}x${ours.height}`, `differ ${d.differ} (>2: ${d.over}, max ${d.max}) lit ${d.lit}`, ok ? 'same' : 'DIFFERENT')
      if (process.env.FROZEN_OUT) {
        fs.mkdirSync(process.env.FROZEN_OUT, { recursive: true })
        const file = (who) => path.join(process.env.FROZEN_OUT, `${id}-${shot.name.replace(/[^\w.]+/g, '-')}-${who}.png`)
        fs.writeFileSync(file('lab'), Buffer.from(theirs.url.split(',')[1], 'base64'))
        fs.writeFileSync(file('room'), Buffer.from(ours.url.split(',')[1], 'base64'))
      }
    }
    await lab.close()
  }
  await studio.evaluate(() => (window.__studio.vfx.frozen(false), window.__studio.vfx.close()))
  await studio.close()
  assert.deepEqual(errors, [], 'page errors')
  assert.equal(failed, 0, failed + ' pictures differ from the sealed lab')
  console.log('vfx-rooms-frozen passed', JSON.stringify(report))
} catch (e) {
  console.error('FAILED', e.message)
  if (errors.length) console.error(errors.join('\n'))
  process.exitCode = 1
} finally {
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
}
