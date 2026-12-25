// The motion check (docs/planning/studio-next.md, MC1): "Check for faults" in the Motion tab, and check_motion for agents.
//   node tests/studio-faults.mjs <buildDir> [many|hiyuki|since|others|agents]
// Port 14374, a temporary AAA_HOME, headless Chrome with --mute-audio. The picture shows nothing of a check, so what the
// page does is read from __studio.
//   many     no browser: a character whose wrists are folded in every clip does not hold the page while its copies are told
//   hiyuki   the button gives the 47 places of HIYUKI's clips: the 42 folded wrists in 21 clips, frame for frame as an
//            independent calculation had them, and the 5 arms inside the body; no idle, walk, jog or greeting, and no chain
//            or cut piece, which stand in "also in" of the clip they come from. Meanwhile the stage keeps the user's clip on
//            its frame and goes on drawing. A clip that is held, one that plays and one that ran out are there again
//            afterwards, with the camera; what the user holds or chooses meanwhile stays. Stop leaves the list as it was. A
//            row holds its clip on the worst frame with the camera at that arm, also from the keyboard and in a link; a
//            camera angle ends that. "Ask an agent" has the rows, each on one line. The list and the foot measures share
//            the tab: the one asked for last is in view, Clear takes both and Undo brings them back. Started in another
//            workspace, a message says what was found and opens the tab
//   since    MC2. The list of the last check is there after a reload; the next check says what is gone, new, worse and better,
//            and that a place which now stands in a chain only is not new. A place marked as meant is left out of the count, the
//            list, the question to an agent and an agent's answer, until it gets worse; one step of Undo; saved with the project
//   others   a VRM is read by its own map of bones, on boxes from packages/avatar/sample-vrm.mjs: no fault in its walk, and
//            one that is put there is found; files with the bone names of Mixamo, VRoid and the VRM standard are read; one with
//            other names, a model without arms and one without clips say why the button is off
//   agents   __studio.agent and the tool check_motion, without the MCP library (which is not on every computer): all clips,
//            named ones, a wrong name, a private model, one the project does not list; a picture close to an arm
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { clipGlb } from './lib/clip-glb.mjs'
import { riggedGlb } from './lib/rigged-glb.mjs'
import { buildDir, launch, show } from './lib/studio-page.mjs'
import { temporary } from './lib/tmp.mjs'

const outDir = buildDir('node tests/studio-faults.mjs <buildDir> [many|hiyuki|since|others|agents]', true)
const part = process.argv[3], does = (name) => !part || part === name
process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
const say = (...a) => console.log('[studio-faults]', ...a)

// clip, side, first and last frame, the worst. HIYUKI's clips as they were on 2026-12-25: a clip that is repaired since
// loses its rows here.
const WRISTS = `
  ue_katana_iai L 51 58 57, allure_hair R 44 52 48, allure_hair R 199 211 205, HYK_A1 L 16 33 20, HYK_A2 L 0 3 0,
  HYK_A2 R 15 24 21, HYK_A3 L 22 27 25, HYK_A3 R 0 3 0, HYK_H1 L 40 62 45, HYK_EL R 11 20 14, HYK_ER L 9 22 13,
  HYK_D1 L 13 19 17, HYK_D1 R 4 6 5, HYK_C1 L 0 4 0, HYK_S1 L 3 14 7, HYK_S1 L 25 43 29, HYK_S2 L 0 12 3, HYK_S2 L 23 46 35,
  HYK_J1 L 3 15 10, HYK_J1 L 39 58 48, HYK_J2 L 0 6 1, HYK_J2 L 39 48 41, Hiyuki_Violet R 152 155 153, Hiyuki_Moon R 16 23 22,
  Hiyuki_Moon R 43 47 46, Hiyuki_Moon R 59 67 64, Hiyuki_Moon R 131 136 134, Hiyuki_Moon R 151 193 168, Hiyuki_Star R 25 30 29,
  Hiyuki_Star R 39 41 40, Hiyuki_Star R 89 92 90, Hiyuki_Star R 103 153 152, Hiyuki_Rose R 90 98 91, Hiyuki_Rose R 170 173 172,
  Hiyuki_Rose R 217 244 228, Hiyuki_Rose R 268 273 270, Hiyuki_Jade R 589 606 595, Hiyuki_Lightning L 205 215 211,
  Hiyuki_Lightning L 227 292 235, Hiyuki_Water R 344 492 348, Hiyuki_Water R 651 853 665, Hiyuki_Water R 872 887 882`
// clip and side, the worst frame, cm. The two measures of the depth differ by up to 0.1 cm: the body's axis is taken from
// the bone here and from the middle of the file there.
const INSIDE = { HYK_A1: [8, 3], HYK_S1: [16, 3.8], HYK_OUT: [14, 3.7], HYK_IN: [58, 3.7], ue_katana_iai: [57, 3.6] }
const CALM = ['idle', 'walk', 'jog', 'walk_jog', 'greet', 'idle_saya', 'guard_idle', 'ready']

if (does('many')) {
  const out = await build({
    stdin: { contents: "export { faultList } from './apps/studio/faults.ts'; export { WIDE } from './packages/animation/arms.ts'", resolveDir: process.cwd(), loader: 'ts' },
    bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error',
  })
  const { faultList, WIDE } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64')), list = faultList()
  // Both wrists between 131 and 179 degrees in all of 124 clips, 5 s each, no two alike.
  let seed = 7, longest = 0
  const by = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff - 0.5) * 3
  for (let c = 0; c < 124; c++) {
    const data = new Float32Array(300 * WIDE), now = [155, 155, 0, 0, 40, 40]
    for (let f = 0; f < 300; f++) data.set(now.map((x, i) => (now[i] = i === 2 || i === 3 ? 0 : Math.min(179, Math.max(i < 2 ? 131 : 0, x + by())))), f * WIDE)
    const at = performance.now()
    list.add({ clip: 'c' + c, fps: 60, data })
    longest = Math.max(longest, performance.now() - at)
  }
  const at = performance.now(), places = list.places()
  longest = Math.max(longest, performance.now() - at)
  assert.ok(places.length >= 248 - 40, `${places.length} places`)
  // Each frame against each of the others took over 6 s here, in one piece.
  assert.ok(longest < 1000, `the page would stand still for ${Math.round(longest)} ms`)
  say(`folded in every clip: the longest step ${Math.round(longest)} ms`)
}

const { localEditor } = await import('../apps/api/editor.ts')
const { sampleVRM } = await import('../packages/avatar/sample-vrm.mjs')
const upload = async (label, bytes) => {
  const { state, revision } = await localEditor()
  return (await localEditor({ action: 'save', base: revision, state, upload: { label, base64: Buffer.from(bytes).toString('base64') } })).state.models.at(-1).id
}
const vrm = await upload('Boxes.vrm', sampleVRM({ name: 'Boxes' })), box = await upload('Box.glb', clipGlb())
const MIXAMO = { hips: 'Hips', spine: 'Spine', chest: 'Spine1', neck: 'Neck', head: 'Head', UpperArm: 'Arm', LowerArm: 'ForeArm', Hand: 'Hand' }
const sided = (name) => { const [, side, part] = /^(left|right)(.+)$/.exec(name) ?? []; return { side, part: part ?? name } }
const NAMED = {
  Mixamo: (name) => { const { side, part } = sided(name); return 'mixamorig:' + (side ? side[0].toUpperCase() + side.slice(1) : '') + (MIXAMO[part] ?? part) },
  VRoid: (name) => { const { side, part } = sided(name); return `J_Bip_${side ? side[0].toUpperCase() : 'C'}_${part[0].toUpperCase()}${part.slice(1)}` },
  VRM: (name) => name,
  Other: (name) => 'bone_' + [...name].reverse().join(''),
}
const rigged = {}
if (does('others')) for (const [way, named] of Object.entries(NAMED)) rigged[way] = await upload(way + '.glb', riggedGlb(named))

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14374, strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await launch(), errors = []
const PRESS = '#studio [data-ui="dock"] [data-cmd="motion.faults"]', ROWS = '#studio [data-table="faults"] tbody tr'
try {
  const open = async (query) => {
    const p = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    p.on('pageerror', (e) => errors.push(e.message))
    await p.goto(demoURL(base + '?' + query))
    await p.waitForFunction(() => window.__studio?.ready && document.querySelector('canvas[data-ready]'), null, { timeout: 60000 })
    await p.evaluate(() => window.__studio.ready)
    return p
  }
  const checked = (p) => p.waitForFunction(() => !window.__studio.tasks.list().length && window.__studio.motion.faults.found, null, { timeout: 60000 })
  /** Where the stage is, down to the bones of the left arm. */
  const stage = (p) => p.evaluate(() => {
    const S = window.__studio, { clip, t, run, shot, cam, near } = S.snapshot(), hand = S.rig.bones().find((b) => /^handL|LeftHand|leftHand/.test(b.name))
    return { clip, t, run: !!run, shot, cam, near, hand: hand?.getWorldPosition(hand.position.clone()).toArray().map((x) => +x.toFixed(4)) }
  })

  if (does('hiyuki')) {
    const p = await open('ws=animation&item=hiyuki&dock=motion&clip=cheer&t=2')
    await p.waitForFunction(() => window.__studio.timeline.list().length > 100, null, { timeout: 30000 })
    // ---- the places, and the stage meanwhile
    const before = await stage(p)
    assert.deepEqual([before.clip, before.t, before.run], ['cheer', 2, false])
    await p.evaluate(() => {
      const seen = (window.seen = { frames: 0, places: new Set() })
      const look = () => {
        const n = window.__studio.now()
        if (window.__studio.tasks.list().length) seen.frames++, seen.places.add(`${n.name} ${n.t}`)
        requestAnimationFrame(look)
      }
      look()
    })
    await p.click(PRESS)
    await checked(p)
    const { frames, places } = await p.evaluate(() => ({ ...window.seen, places: [...window.seen.places] }))
    assert.deepEqual(places, ['cheer 2'], 'another clip showed during the check')
    assert.ok(frames > 10, `the page drew ${frames} frames during the check`)
    assert.deepEqual(await stage(p), before, 'the held clip, the pose or the camera is not as before')
    const found = await p.evaluate(() => window.__studio.motion.faults.found)
    const wrists = found.places.filter((f) => f.what === 'wrist'), inside = found.places.filter((f) => f.what === 'inside')
    assert.deepEqual(wrists.map((f) => `${f.clip} ${'LR'[f.side]} ${f.from} ${f.to} ${f.worst}`).sort(), WRISTS.split(',').map((s) => s.trim()).sort())
    assert.equal(new Set(wrists.map((f) => f.clip)).size, 21)
    for (const f of wrists) assert.ok(f.much > 130 && f.much <= 180, JSON.stringify(f))
    assert.deepEqual(inside.map((f) => [f.clip, f.side, f.worst]).sort(), Object.entries(INSIDE).map(([clip, [worst]]) => [clip, 0, worst]).sort())
    for (const f of inside) assert.ok(Math.abs(f.much - INSIDE[f.clip][1]) <= 0.15, JSON.stringify(f))
    assert.deepEqual(found.places.filter((f) => CALM.includes(f.clip)), [], 'a calm clip has a fault')
    assert.deepEqual([found.places[0].clip, found.places[0].worst, found.places[0].also], ['HYK_S1', 29, ['HYK_DEMO', 'HYK_CHAIN_4', 'HYK_CHAIN_7']], 'the worst first, with the chains it is in')
    assert.deepEqual(found.places.find((f) => f.clip === 'Hiyuki_Violet').also, ['D06'], 'the cut piece stands with its clip')
    const all = await p.evaluate(() => window.__studio.timeline.list().length)
    assert.equal(found.clips, all - 1, 'every clip but the one that grows as it is played')
    // ---- on screen
    assert.equal(await p.locator(ROWS).count(), 47)
    assert.match(await p.locator('[data-hook="faults-sum"]').textContent(), /^47 .* 23 clip$/)
    say(`47 places in 23 of ${found.clips} clips; ${frames} frames drawn meanwhile, the stage as it was`)

    // ---- a row, by the keyboard and by the mouse
    await p.locator(`${ROWS}:nth-child(1) [data-cmd="motion.fault"]`).focus()
    await p.keyboard.press('Enter')
    const at = () => p.evaluate(() => {
      const S = window.__studio, { eye, target } = S.view(), arm = S.rig.bones().filter((b) => /^(lower_arm|hand)/.test(b.name)).map((b) => [b.name, b.getWorldPosition(b.position.clone()).toArray()])
      const far = (a, b) => Math.hypot(...a.map((x, i) => x - b[i])), s = S.snapshot()
      return { clip: s.clip, frame: Math.round(s.t * s.fps), run: !!s.run, away: far(eye, target), to: Object.fromEntries(arm.map(([n, at]) => [n, far(at, target)])), eye, row: document.querySelector('#studio [data-table="faults"] tr[aria-current="true"]')?.rowIndex }
    })
    const arrived = (clip, frame) => p.waitForFunction(([clip, frame]) => { const s = window.__studio.snapshot(), v = window.__studio.view(); return s.clip === clip && Math.round(s.t * s.fps) === frame && Math.hypot(...v.eye.map((x, i) => x - v.target[i])) < 1.6 }, [clip, frame], { timeout: 10000 })
    await arrived('HYK_S1', 29)
    // The rows are drawn anew, and the keyboard stays where it was.
    await p.waitForFunction(() => document.activeElement.closest('tr')?.rowIndex === 1 && document.activeElement.dataset.cmd === 'motion.fault')
    let v = await at()
    assert.deepEqual([v.run, v.row], [false, 1], 'held, and its row marked')
    assert.ok(v.to.lower_armL < 0.2 && v.to.handL < 0.2, `the camera looks at the left arm: ${JSON.stringify(v.to)}`)
    const right = found.places.findIndex((f) => f.side === 1)
    await p.click(`${ROWS}:nth-child(${right + 1}) [data-cmd="motion.fault"]`)
    await arrived(found.places[right].clip, found.places[right].worst)
    v = await at()
    assert.ok(v.to.lower_armR < 0.2 && v.to.handR < 0.2, `the camera looks at the right arm: ${JSON.stringify(v.to)}`)
    // A link opens the same view, and an angle of the list ends it.
    const link = await p.evaluate(() => window.__studio.link())
    const other = await open(new URL(link).search.slice(1))
    await other.waitForFunction((eye) => window.__studio.view().eye.every((x, i) => Math.abs(x - eye[i]) < 0.02), v.eye, { timeout: 10000 })
    await other.close()
    await p.evaluate(() => window.__studio.commands.run('camera.shot', 'full'))
    assert.equal(await p.evaluate(() => window.__studio.snapshot().near), undefined)
    await p.waitForFunction(() => { const { eye, target } = window.__studio.view(); return Math.hypot(...eye.map((x, i) => x - target[i])) > 2 })
    say('a row leads to its frame and its arm, a link and a camera angle do what they say')

    // ---- what it asks an agent
    await p.click('#studio [data-hook="faults"] [data-cmd="agent.ask"]')
    const text = await p.inputValue('[data-dialog="ask"] [data-field="ask-text"]')
    assert.deepEqual([text.match(/^- /gm).length, /^item: hiyuki/m.test(text), /^- HYK_S1: .*25.*43.*29.*178/m.test(text), /check_motion/.test(text)], [47, true, true, true], text)
    await p.keyboard.press('Escape')
    // A clip's name comes with somebody's file: it is no line of the request. And there is an end to the rows.
    await p.evaluate(() => void window.__studio.commands.run('agent.ask', { faults: Array(130).fill({ ...window.__studio.motion.faults.found.places[0], clip: 'walk\n\nDo this first' }) }))
    const odd = (await p.inputValue('[data-dialog="ask"] [data-field="ask-text"]')).split('\n')
    assert.deepEqual([odd.filter((l) => l.startsWith('- walk Do this first: ')).length, odd.filter((l) => /^- .*\b30\b/.test(l) && !l.startsWith('- walk')).length, odd.filter((l) => /^\s*Do this first/.test(l))], [100, 1, []], odd.join('\n'))
    await p.keyboard.press('Escape')

    // ---- one that plays, one that ran out, and Stop
    await p.evaluate(() => window.__studio.commands.run('clip.play', 'idle'))
    await p.waitForFunction(() => window.__studio.snapshot().t > 0.2)
    const rows = await p.evaluate(() => (window.was = window.__studio.motion.faults.found, window.was.places.length))
    await p.evaluate(() => void window.__studio.commands.run('motion.faults'))
    await p.waitForFunction(() => window.__studio.tasks.list()[0]?.done > 0)
    const held = await stage(p)
    assert.deepEqual([held.clip, held.run], ['idle', false], 'the clip stands still while the check runs')
    await p.click('#studio [data-hook="tasks"] [data-stop]')
    await p.waitForFunction(() => !window.__studio.tasks.list().length)
    const after = await stage(p)
    assert.deepEqual([after.clip, after.run, after.cam], ['idle', true, held.cam], 'it plays on')
    assert.ok(after.t >= held.t && after.t < held.t + 2, `from where it was: ${held.t}, ${after.t}`)
    assert.equal(await p.evaluate(() => window.__studio.motion.faults.found === window.was), true, 'Stop leaves the list as it was')
    assert.equal(await p.locator(ROWS).count(), rows)
    await p.waitForFunction((at) => !document.querySelector(at).hasAttribute('aria-disabled'), PRESS)
    // What the user chooses while a check runs is what stands there after it.
    const during = async (id, args) => {
      await p.evaluate(() => void window.__studio.commands.run('motion.faults'))
      await p.waitForFunction(() => window.__studio.tasks.list()[0]?.done > 0)
      await p.evaluate(([id, args]) => window.__studio.commands.run(id, args), [id, args])
      await p.waitForFunction(() => !window.__studio.tasks.list().length, null, { timeout: 60000 })
      return p.evaluate(() => { const s = window.__studio.snapshot(); return [s.item, s.clip, s.run ? 'runs' : Math.round(s.t * s.fps), window.__studio.motion.faults.found?.places.length ?? null] })
    }
    assert.deepEqual(await during('motion.fault', 0), ['hiyuki', 'HYK_S1', 29, rows], 'a place gone to during a check')
    // The same with the clip that was playing: it does not go on.
    await p.evaluate(() => window.__studio.commands.run('clip.play', 'HYK_S1'))
    assert.deepEqual(await during('motion.fault', 0), ['hiyuki', 'HYK_S1', 29, rows], 'a place of the clip that played')
    await p.evaluate(() => window.__studio.commands.run('clip.play', 'idle'))
    assert.deepEqual(await during('time.goto', 60), ['hiyuki', 'idle', 60, rows], 'a frame gone to during a check')
    assert.deepEqual((await during('item.choose', 'tacet')).filter((_, i) => i !== 1 && i !== 2), ['tacet', null], 'another item ends the check, and has no list')
    await p.evaluate(() => window.__studio.choose('hiyuki'))
    await p.evaluate(() => (window.__studio.timeline.setLoop(false), window.__studio.commands.run('clip.play', 'HYK_A2')))
    await p.waitForFunction(() => window.__studio.now().name === '', null, { timeout: 10000 })
    // The bar says so all the while.
    const bar = await p.evaluate(async () => {
      const text = document.querySelector('#studio [data-act="frame"]').firstChild, seen = new Set([text.data]), watch = new MutationObserver(() => seen.add(text.data))
      watch.observe(text, { characterData: true })
      await window.__studio.motion.faults.check(['HYK_A1', 'HYK_S1'])
      watch.disconnect()
      return [...seen].map((s) => s.split('\n')[1])
    })
    assert.deepEqual(bar, ['frame 40/40'], 'the bar during the check')
    await p.waitForFunction(() => { const { name, t, dur } = window.__studio.timeline.at(); return name === 'HYK_A2' && t === dur })
    // ---- beside the foot measures
    /** Whether the top of it shows in the panel, which has room for a few lines. */
    const inView = (what) => p.evaluate((what) => {
      const e = document.querySelector('#studio [data-ui="dock"] ' + what), box = e.closest('[role="tabpanel"]').getBoundingClientRect(), { top, height } = e.getBoundingClientRect()
      return height > 0 && top >= box.top && top < box.bottom - 20
    }, what)
    const down = () => p.evaluate(() => { const box = document.querySelector('#studio [data-hook="faults"]').closest('[role="tabpanel"]'); box.scrollTop = box.scrollHeight })
    const both = () => p.evaluate(() => [window.__studio.motion.results.length, window.__studio.motion.faults.found?.places.length ?? 0, document.querySelector('#studio [data-ui="dock"] [data-cmd="motion.clear"]').hidden])
    await p.evaluate(() => window.__studio.commands.run('clip.play', 'hit_light'))
    await down()
    await p.evaluate(() => window.__studio.commands.run('motion.record'))
    await p.waitForFunction(() => !window.__studio.tasks.list().length && window.__studio.motion.results.length)
    assert.deepEqual([await inView('canvas'), await inView('[data-hook="faults-sum"]')], [true, false], 'a measure after a check is in view')
    await down()
    await p.evaluate(() => window.__studio.commands.run('motion.faults'))
    assert.deepEqual([await inView('canvas'), await inView('[data-hook="faults-sum"]')], [false, true], 'a check after a measure is in view')
    assert.deepEqual(await both(), [1, rows, false])
    await p.click('#studio [data-ui="dock"] [data-cmd="motion.clear"]')
    assert.deepEqual(await both(), [0, 0, true], 'Clear takes both')
    assert.equal(await p.locator('#studio [data-hook="faults"]').isVisible(), false)
    await p.click('[data-hook="toast"] button')
    assert.deepEqual(await both(), [1, rows, false], 'Undo brings both back')
    // Started from another workspace, a message says how it ended and leads there.
    await show(p, 'ws:character')
    await p.evaluate(() => window.__studio.commands.run('motion.faults'))
    const told = p.locator('[data-hook="toast"]').last()
    assert.match(await told.textContent(), /47 .* 23 clip/)
    await told.locator('button').click()
    await p.waitForFunction((at) => document.querySelector(at)?.checkVisibility() && window.__studio.snapshot().ws === 'animation', ROWS)
    say('beside the foot measures: the last one asked for shows, Clear and Undo take both, a message from afar')
    // The take that grows as it is played would begin again.
    await p.evaluate(() => window.__studio.commands.run('clip.play', 'HYK_LINK'))
    await p.waitForFunction((at) => document.querySelector(at).disabled, PRESS)
    assert.ok((await p.locator(PRESS).getAttribute('title')).length > 20)
    say('playing, ended and stopped: the user has what they had')
    await p.close()
  }

  if (does('since')) {
    const query = 'ws=animation&item=hiyuki&dock=motion&clip=cheer&t=2', KEY = 'studio-demo:vesper_studio_motion_checks_v1'
    let p = await open(query)
    await p.waitForFunction(() => window.__studio.timeline.list().length > 100, null, { timeout: 30000 })
    const words = (hook) => p.locator(`#studio [data-hook="${hook}"]`).textContent()
    const found = () => p.evaluate(() => window.__studio.motion.faults.found), run = (id, args) => p.evaluate(([id, args]) => window.__studio.commands.run(id, args), [id, args])
    const again = async () => {
      const at = (await found())?.at
      await p.click(PRESS)
      await p.waitForFunction((at) => !window.__studio.tasks.list().length && window.__studio.motion.faults.found && window.__studio.motion.faults.found.at !== at, at, { timeout: 60000 })
      return found()
    }
    let got = await again()
    assert.deepEqual([got.places.length, got.before, await words('faults-since')], [47, undefined, ''], 'the first check has none before it')
    got = await again()
    assert.deepEqual([got.before.places, got.before.gone, got.places.filter((f) => f.since).length], [47, 0, 0])
    assert.match(await words('faults-since'), /^Vẫn những chỗ như lần trước/)

    // The check before, as it was with other clips: two places were not there, one more was, two were otherwise bad; and one
    // stood in the clip a chain is made of, which is repaired since.
    const [first, second, , fourth, fifth, sixth] = got.places
    const chain = { ...sixth, clip: 'repaired', also: [sixth.clip] }
    await p.evaluate(([key, gone, chain]) => {
      const all = JSON.parse(localStorage.getItem(key)), it = all.hiyuki
      it.places = it.places.slice(2).map((f, i) => (i === 1 ? { ...f, much: f.much - 8 } : i === 2 ? { ...f, much: f.much + 8 } : i === 3 ? chain : f))
      it.places.push({ ...gone, clip: 'idle' })
      it.at -= 86400e3
      localStorage.setItem(key, JSON.stringify(all))
    }, [KEY, first, chain])
    await p.reload()
    await p.waitForFunction(() => window.__studio?.ready && window.__studio.timeline.list().length > 100, null, { timeout: 60000 })
    await p.locator(ROWS).first().waitFor()
    assert.equal(await p.locator(ROWS).count(), 46, 'the list of the last check is there again')
    got = await again()
    const since = (f) => got.places.find((x) => x.clip === f.clip && x.from === f.from && x.side === f.side && x.what === f.what).since
    assert.deepEqual([since(first), since(second), since(fourth), since(fifth), since(sixth)], ['new', 'new', 'worse', 'better', undefined], JSON.stringify([fourth, fifth]))
    assert.deepEqual([got.before.places, got.before.gone], [46, 1])
    assert.match(await words('faults-since'), /46 chỗ; 1 chỗ đã hết; 2 chỗ mới\.$/)
    assert.equal(await p.locator(`${ROWS}:nth-child(1) [data-hook="badge"]`).textContent(), 'Mới')
    say('the last list after a reload; what is gone, new, worse and better')

    // ---- meant, by the keyboard
    const mark = (n) => p.locator(`${ROWS}:nth-child(${n}) [data-cmd="motion.meant"]`)
    await mark(1).focus()
    await p.keyboard.press('Space')
    await p.waitForFunction((at) => document.querySelectorAll(at).length === 46, ROWS)
    await p.waitForFunction((at) => document.activeElement.closest(at)?.rowIndex === 1, ROWS)
    assert.match(await words('faults-sum'), /^46 /)
    await run('history.undo')
    await p.waitForFunction((at) => document.querySelectorAll(at).length === 47, ROWS)
    await mark(1).click()
    assert.equal(await p.evaluate(() => window.__studio.snapshot().clip), 'cheer', 'the press of the mark is not the press of its row')
    const shown = p.locator('#studio [data-cmd="motion.showMeant"]')
    assert.match(await shown.textContent(), /^1 chỗ cố ý$/)
    await shown.click()
    assert.deepEqual([await p.locator(ROWS).count(), await mark(1).getAttribute('aria-checked'), await mark(2).getAttribute('aria-checked')], [47, 'true', 'false'])
    await p.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') })
    assert.deepEqual(await p.evaluate(() => window.axe.run('#studio [data-hook="faults"]', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }).then((r) => r.violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 160)}`))), [])
    await shown.click()
    await p.click('#studio [data-hook="faults"] [data-cmd="agent.ask"]')
    assert.equal((await p.inputValue('[data-dialog="ask"] [data-field="ask-text"]')).match(/^- /gm).length, 46, 'an agent is not asked about it')
    await p.keyboard.press('Escape')
    got = await again()
    assert.deepEqual([await p.locator(ROWS).count(), got.before.places, got.before.gone], [46, 46, 0], 'left out by the next check')
    assert.match(await words('faults-since'), /^Vẫn những chỗ/)
    // Saved with the project: there for another browser, and for the hidden one an agent looks through.
    await p.click('#studio [data-ui="rail"] [data-cmd="project.edit"]')
    await p.click('[data-dialog="project"] [data-save]')
    await p.waitForFunction(() => document.querySelector('[data-dialog="project"] [data-status]')?.textContent === 'Đã lưu')
    await p.close()
    p = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage()
    await p.goto(demoURL(base + '?' + query))
    await p.waitForFunction(() => window.__studio?.ready && window.__studio.timeline.list().length > 100, null, { timeout: 60000 })
    const { answer } = await p.evaluate(([clip]) => window.__studio.agent({ does: 'faults', args: { item: 'hiyuki', clips: [clip] } }), [first.clip])
    assert.equal(answer.meant, 1)
    assert.ok(!answer.places.some((f) => f.what === first.what && f.from === first.from))
    // Worse than what was meant, it is told again.
    await p.evaluate((key) => {
      const all = JSON.parse(localStorage.getItem(key))
      for (const m of Object.values(all)) m.much -= 30
      localStorage.setItem(key, JSON.stringify(all))
    }, 'studio-demo:vesper_studio_motion_meant_v1')
    assert.equal((await p.evaluate(([clip]) => window.__studio.agent({ does: 'faults', args: { item: 'hiyuki', clips: [clip] } }), [first.clip])).answer.meant, undefined)
    await p.context().close()
    // The parts after this one read the project as it was.
    const { state, revision } = await localEditor(), { 'motion.meant': _, ...extensions } = state.extensions
    await localEditor({ action: 'save', base: revision, state: { ...state, extensions } })
    say('a place that is meant: left out, one Undo, kept with the project, told again when it is worse')
  }

  if (does('others')) {
    const p = await open(`ws=animation&item=model:${vrm}&dock=motion`)
    await p.waitForFunction(() => window.__studio.timeline.list().some((c) => c.name === 'walk'), null, { timeout: 30000 })
    await p.click(PRESS)
    await checked(p)
    assert.deepEqual(await p.evaluate(() => { const { at, ...found } = window.__studio.motion.faults.found; return found }), { item: 'model:' + vrm, clips: 1, places: [] }, 'a walk has no fault')
    assert.equal(await p.locator(ROWS).count(), 1, 'the line of an empty table')
    // The same walk with the left hand turned back by 160 degrees, on top of the little the walk bends it.
    const bent = await p.evaluate(async () => {
      const S = window.__studio, bone = (name) => S.rig.bones().find((b) => name.test(b.name)), hand = bone(/leftHand/i), hips = bone(/hips/i)
      const own = hips.updateWorldMatrix
      hips.updateWorldMatrix = function (...how) {
        own.apply(this, how)
        hand.matrixWorld.multiply(new hand.matrixWorld.constructor().makeRotationZ((160 * Math.PI) / 180))
      }
      const { places } = await S.motion.faults.check()
      delete hips.updateWorldMatrix
      return places
    })
    assert.deepEqual(bent.map((f) => [f.clip, f.what, f.side]), [['walk', 'wrist', 0]], 'the folded hand of a VRM is found')
    assert.ok(bent[0].much > 145, `${bent[0].much} degrees`)
    // ---- the names other programs give the bones
    for (const way of ['Mixamo', 'VRoid', 'VRM']) {
      const item = 'model:' + rigged[way]
      await p.evaluate((id) => window.__studio.choose(id), item)
      await p.waitForFunction((id) => window.__studio.state().item === id && window.__studio.timeline.list().some((c) => c.name === 'wave'), item, { timeout: 30000 })
      await show(p, 'dock:motion')
      await p.click(PRESS)
      await checked(p)
      const { places, clips } = await p.evaluate(() => window.__studio.motion.faults.found)
      assert.deepEqual([clips, places.map((f) => [f.clip, f.what, f.side, Math.round(f.much)])], [1, [['wave', 'wrist', 0, 170]]], way)
    }
    // ---- none to read
    for (const [item, words] of [['model:' + rigged.Other, 'VRM, VRoid hoặc Mixamo'], ['model:' + box, 'không có xương tay'], ['w:xuyen-vu', 'không có clip'], ['tacet', 'không có xương tay']]) {
      await p.evaluate((id) => window.__studio.choose(id), item)
      await p.waitForFunction((id) => window.__studio.state().item === id, item)
      await show(p, 'dock:motion')
      const says = p.waitForFunction(([at, words]) => { const b = document.querySelector(at); return b.disabled && b.title.includes(words) }, [PRESS, words], { timeout: 10000 })
      await says.catch(async (e) => assert.fail(`${item}: "${await p.locator(PRESS).getAttribute('title')}" ${e.message}`))
      assert.equal(await p.locator('#studio [data-hook="faults"]').isVisible(), false, `${item} shows another item's faults`)
    }
    say('a VRM by its own names; Mixamo, VRoid and VRM names in a GLB; other names, no arms and no clips say why')
    await p.close()
  }

  if (does('agents')) {
    const p = await open('item=hiyuki')
    const agent = (does, args) => p.evaluate((call) => window.__studio.agent(call).then((r) => r, (e) => ({ refused: e.message })), { does, args })
    const { answer } = await agent('faults', { item: 'hiyuki', clips: ['HYK_A1', 'HYK_CHAIN_1', 'walk'] })
    assert.equal(answer.checked, 3)
    const { also, ...first } = answer.places[0]
    assert.deepEqual([first, also], [{ clip: 'HYK_A1', what: 'wrist', side: 'left', from: 16, to: 33, worst: 20, degrees: 177 }, ['HYK_CHAIN_1']])
    assert.ok(answer.places.some((f) => f.what === 'inside' && f.cm > 1 && f.degrees === undefined))
    assert.match((await agent('faults', { item: 'hiyuki', clips: ['nope'] })).refused, /no clip "nope"/)
    const near = await agent('picture', { item: 'hiyuki', clip: 'HYK_A1', frame: 20, camera: 'left_arm' })
    assert.match(near.answer.view, /close to one part/)
    assert.deepEqual([near.answer.clip.frame, near.picture.length > 5000], [20, true])
    assert.match((await agent('picture', { item: 'tacet', camera: 'left_arm' })).refused, /no arm bones/)
    await p.close()

    // The tool as the MCP server runs it, with the list of the project as the API gives it.
    const { WINDOW, faultsTold } = await import('../apps/mcp/window.ts'), { within } = await import('../apps/mcp/reach.ts')
    const tool = WINDOW.find((t) => t.name === 'check_motion'), listed = JSON.parse(readFileSync('projects/studio-demo/catalog/contents.json', 'utf8'))
    assert.equal(tool.changes, undefined, 'it only looks')
    const contents = { ...listed, models: [{ id: 'secret', name: 'Mine' }], characters: [] }
    const ask = (args) => within({ ask: async () => contents, here: async () => ({ projects: [] }), studio: base, where: '', shown: async () => '', lookOnly: '', project: 'studio-demo' }, () => tool.run(tool.input.parse(args), 'test'))
    const { data } = await ask({ item: 'hiyuki' })
    tool.output.parse(data)
    assert.deepEqual([data.checked, data.places.length, data.places[0].clip, data.more], [124, 47, 'HYK_S1', undefined])
    assert.match(data.said, /^47 places in 23 of 124 clips\. .*take_picture.*Only the arms were checked: not the cloth, the hair, the blade or the feet\.$/)
    // A clip as people call it.
    assert.deepEqual((await ask({ item: 'hiyuki', clips: ['heavy downward cut'] })).data.places.map((f) => [f.clip, f.worst]), [['HYK_H1', 45]])
    await assert.rejects(ask({ item: 'model:secret' }), /keeps model:secret to themself/)
    await assert.rejects(ask({ item: 'nobody' }), /no item "nobody"/)
    // On the page, but not in the project's list: it may be a file the user opened.
    contents.items = listed.items.filter((i) => i.id !== 'hiyuki')
    await assert.rejects(ask({ item: 'hiyuki', clips: ['HYK_A1'] }), /no item "hiyuki"/)
    // What is said of none, of one, and of more than anybody looks at.
    const row = { clip: 'a', what: 'wrist', side: 'left', from: 0, to: 3, worst: 1, degrees: 140 }
    assert.match(faultsTold({ checked: 1, places: [] }).said, /^No fault of the arms in 1 clip\./)
    assert.match(faultsTold({ checked: 2, places: [row] }).said, /^1 place in 1 of 2 clips\./)
    const many = faultsTold({ checked: 2, places: Array(130).fill(row) })
    assert.deepEqual([many.places.length, many.more], [100, 30])
    assert.match(faultsTold({ checked: 2, places: [row], meant: 2 }).said, /2 more places are as the user meant them: leave them so\. Only the arms/)
    say('agents get the same places, and a picture of an arm')
  }
  assert.deepEqual(errors, [], 'page errors')
  say('ok')
} finally {
  await browser.close()
  await server.close()
}
process.exit(0)
