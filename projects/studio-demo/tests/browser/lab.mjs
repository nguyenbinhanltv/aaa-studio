// The measuring tools of the Studio on what only Studio Demo has, on a build, headless and muted; the tools themselves are
// checked on harbour (tests/studio-lab.mjs).
//   node projects/studio-demo/tests/browser/lab.mjs <buildDir> [part...]
// load      a page loads only the set its ?item= needs: HIYUKI's without the fight; the construct chosen there loads it in the page,
//           behind a cover with the rows locked, and its strikes then link no shader program, allocate no texture and draw
//           no more than on the construct's own page
// shader    before its first scan the Shader tab says why it is empty; it opens on the material of a held move whose life can be scrubbed, not on the shadow under the feet, and
//           lists HIYUKI's own hidden materials before the pools of the fight
// compare   a take is an entry of So sánh, matches its own baseline, and the speed curve changes it after the curve's bend only
// clips     HIYUKI's walk and jog measured, the floor under her walk of 13 m; the hits, stops and cancel posts of the clips; a move under a dark sky of its own is
//           measured on the light stage without a warning
import assert from 'node:assert/strict'
import { readGlb } from '../../../../tools/studio/manifest.mjs'
import { sourceFile } from '../../../../tests/lib/package-files.mjs'
import { section, show } from '../../../../tests/lib/studio-page.mjs'
import { choose, onDemo } from '../lib/page.mjs'

const CLIP = 'HYK_CHAIN_1', TAKE = 'clip:hiyuki:' + CLIP
/** Shader programs linked and textures allocated while the counter is on. */
const counter = (page) => page.addInitScript(() => {
  const seen = (window.__linked = { on: false, links: [], alloc: 0 }), gl = WebGL2RenderingContext.prototype, source = gl.shaderSource
  gl.shaderSource = function (shader, code) {
    if (seen.on && /void main/.test(code)) seen.links.push((code.match(/#define SHADER_NAME (.*)/) || [])[1] || '?')
    return source.call(this, shader, code)
  }
  for (const k of ['texImage2D', 'texStorage2D', 'compressedTexImage2D', 'texImage3D', 'texStorage3D']) {
    const was = gl[k]
    gl[k] = function (...a) { if (seen.on) seen.alloc++; return was.apply(this, a) }
  }
})
/** Each move of the item on stage, twice, with the counter on. */
const moves = (page) => page.evaluate(async () => {
  const seen = window.__linked
  Object.assign(seen, { links: [], alloc: 0, on: true })
  const first = await window.__studio.perf.all(), second = await window.__studio.perf.all()
  seen.on = false
  return { n: first.length, programs: [...first, ...second].filter((c) => c.programs > 0).map((c) => c.label), calls: Object.fromEntries(second.map((c) => [c.label, c.calls.max])), links: seen.links, alloc: seen.alloc }
})
const clipsIn = (page) => page.waitForFunction(() => window.__studio.tl.list().length > 0, null, { timeout: 60000 })

await onDemo('node projects/studio-demo/tests/browser/lab.mjs <buildDir> [load] [shader] [compare] [clips]', {
  async load({ open }) {
    const page = await open('studio?item=hiyuki', { init: counter }), loads = []
    page.on('load', () => loads.push(page.url()))
    assert.deepEqual(page.ready, { item: 'hiyuki', set: { fight: false } }, '__studio.ready on ?item=hiyuki')
    assert.deepEqual(await page.evaluate(() => ['hiyuki', 'ta-hoi-yen', 'w:xuyen-vu', 'tacet'].map((id) => window.__studio.loaded(id))), [true, true, true, false], 'loaded()')
    await clipsIn(page)
    const plays = async () => { await page.evaluate((c) => window.__studio.tl.pick(c), CLIP); await page.waitForTimeout(400); return page.evaluate(() => window.__studio.now().name) }
    assert.equal(await plays(), CLIP)
    // The fight loads in well under 100 ms once its files are cached: the page writes down the cover each time it changes.
    await page.evaluate(() => {
      const cover = document.querySelector('[data-hook="load-cover"]'), seen = (window.__covers = [])
      new MutationObserver(() => cover.hidden || seen.push([cover.textContent, !!document.querySelector('[data-hook="tree"]')?.inert])).observe(cover, { attributes: true, childList: true, characterData: true, subtree: true })
    })
    await page.evaluate(() => window.__studio.choose('tacet'))
    const covers = await page.evaluate(() => window.__covers)
    await page.waitForTimeout(900)
    assert.deepEqual(await page.evaluate(() => [window.__studio.state().item, window.__studio.loaded('tacet'), document.querySelector('[data-hook="load-cover"]').checkVisibility(), !!document.querySelector('[data-hook="tree"]')?.inert]), ['tacet', true, false, false], 'the construct after the load in the page')
    assert.deepEqual(loads, [], 'the page was loaded again')
    assert(covers.some(([text]) => /^Đang nạp Tacet Construct… \d+%$/.test(text)) && covers.every(([, locked]) => locked), 'the cover while the fight loads: ' + JSON.stringify(covers))
    const later = await moves(page)
    await choose(page, 'hiyuki')
    assert.equal(await plays(), CLIP, 'her clip after the fight loaded in the page')
    await page.close()

    const own = await open('studio?item=tacet', { init: counter })
    assert.deepEqual(own.ready, { item: 'tacet', set: { fight: true } }, '__studio.ready on ?item=tacet')
    await own.waitForTimeout(800)
    const first = await moves(own)
    console.log('strikes', JSON.stringify({ later, first }))
    assert.deepEqual([first.n, later.n, first.programs, later.programs, later.links, later.alloc], [2, 2, [], [], [], 0], 'something was compiled or allocated during a strike')
    for (const [label, calls] of Object.entries(later.calls)) assert(calls <= first.calls[label], `${label} draws in ${calls} calls after the load in the page, ${first.calls[label]} on its own page`)
    await own.close()
  },

  async shader({ open }) {
    const page = await open('studio?item=tacet&ws=vfx')
    await show(page, 'tab:shader')
    const start = await page.evaluate(() => { const p = document.querySelector('#studio [data-pane="shader"]'), s = p.querySelector('select'); return [s.selectedOptions[0]?.textContent, s.disabled, ...['shader.savePreset', 'shader.releaseAll'].map((c) => p.querySelector(`[data-cmd="${c}"]`).disabled)] })
    assert.deepEqual(start, ['Dừng hình để tìm', true, true, true], 'the Shader tab before its first scan')
    const seen = await page.evaluate(async () => {
      const s = window.__studio, pick = document.querySelector('#studio [data-pane="shader"] select'), rest = (ms) => new Promise((r) => setTimeout(r, ms)), until = async (ok) => { for (let i = 0; i < 600 && !ok(); i++) await rest(100) }
      const hold = async () => { const was = pick.firstElementChild; s.tl.stop(true); await until(() => pick.firstElementChild !== was) }
      const midway = async (clip, t) => { await s.commands.run('vfx.pick', 'clip:hiyuki:' + clip); await until(() => s.now().name === clip && s.now().t > t); await hold() }
      await s.choose('hiyuki'); await until(() => s.tl.clip); await rest(1500)
      await hold()
      const standing = pick.value
      await midway('Hiyuki_Hoa_Luan', 1)
      const move = pick.value, says = pick.selectedOptions[0].textContent, bare = [...pick.options].filter((o) => o.textContent.includes('ShaderMaterial')).length
      await midway('ue_katana_iai', 1.8)
      const own = [...[...pick.querySelectorAll('optgroup')].at(-1).children].map((o) => o.value.startsWith('/studio_avatar/'))
      return { standing, move, says, bare, own: own.filter(Boolean).length, others: own.indexOf(false) }
    })
    assert(!seen.standing.includes('/Hiyuki_Hoa_Luan_fx/') && seen.move.includes('/Hiyuki_Hoa_Luan_fx/') && seen.says.endsWith('· Hiyuki_Hoa_Luan_fx') && seen.bare === 0, 'the material the Shader tab opens on: ' + JSON.stringify(seen))
    assert(seen.own > 20 && seen.others === seen.own, 'the hidden materials of the Shader tab: ' + JSON.stringify(seen))
    await page.close()
  },

  async compare({ open }) {
    const page = await open('studio?item=hiyuki')
    await clipsIn(page)
    await section(page, 'So sánh')
    await page.waitForTimeout(300)
    assert(await page.evaluate((id) => [...document.querySelectorAll('#studio [data-pane="compare"] optgroup option')].some((o) => o.value === id), TAKE), 'the take is not an entry of So sánh')
    const run = (what) => page.evaluate(([what, id]) => window.__studio.compare[what](id), [what, TAKE])
    const saved = await run('save'), { steps } = await run('info'), same = await run('against')
    await page.evaluate(() => window.__studio.skill.setRamp([[0, 1], [0.5, 1], [0.6, 0.25], [1, 1]]))
    const curve = await run('against'), long = Math.round(1.9 * 60)
    await page.evaluate(() => window.__studio.commands.run('skill.rampReset'))
    console.log('take', steps.join(' '), JSON.stringify(same.map((d) => d.changed)), JSON.stringify(curve.map((d) => d.changed)))
    assert(saved >= 4 && saved === steps.length, `baseline of ${saved} pictures, steps ${steps}`)
    for (const d of [...same, ...curve.filter((d) => d.step <= 0.5 * long)]) assert(d.changed < 0.02, 'the take against its own baseline: ' + JSON.stringify(d))
    assert(curve.some((d) => d.step > 0.55 * long && d.changed > 0.02), 'the curve does not change the take')
    await page.close()
  },

  async clips({ open }) {
    const page = await open('studio?item=hiyuki&ws=animation')
    await clipsIn(page)
    const joints = await page.evaluate(() => window.__studio.rig.info().skeletons.map((s) => s.joints ?? s.bones)), has = readGlb(sourceFile('studio-demo', 'public/assets/hiyuki/HIYUKI.glb')).skins.map((s) => s.joints)
    assert(joints.length > 0 && joints.every((n) => has.includes(n)), `skeletons of ${joints} joints, the file has ${has}`)
    const walked = await page.evaluate(async () => { const out = []; for (const c of ['walk', 'jog']) { const m = await window.__studio.motion.record(c); out.push({ frames: m?.frames, travel: m?.travel, feet: m?.feet.length }) } return out })
    assert(walked.every((m) => m.frames > 30 && m.feet === 2) && walked[0].travel > 10, 'her walk and jog: ' + JSON.stringify(walked))
    const floor = await page.evaluate(async () => {
      const s = window.__studio, frame = () => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))), rows = []
      s.tl.setStill(false)
      s.tl.pick('walk')
      s.tl.stop(true)
      for (let k = 0; k <= 20; k++) {
        s.tl.seek((k / 20) * s.tl.current.dur)
        await frame()
        const o = s.subject()
        rows.push([Math.hypot(o.root[0] - o.floor[0], o.root[2] - o.floor[2]), o.root[2]])
      }
      s.tl.setStill(true)
      await frame()
      return { far: Math.max(...rows.map((r) => r[0])), travel: Math.max(...rows.map((r) => r[1])) - Math.min(...rows.map((r) => r[1])) }
    })
    assert(floor.travel > 13 && floor.far < 3.85, 'the floor under her long walk: ' + JSON.stringify(floor))
    const rows = await page.evaluate(() => window.__studio.tl.list().map((c) => ({ name: c.name, hits: c.hits?.length ?? 0 })))
    assert(rows.length > 100 && rows.find((r) => r.name === CLIP).hits === 3, `${rows.length} clips`)

    await section(page, 'Số đo')
    await page.evaluate(() => window.__studio.commands.run('arena.ground', 'light'))
    await page.waitForTimeout(700)
    await page.evaluate((c) => window.__studio.tl.pick(c), CLIP)
    const status = () => page.evaluate(() => document.querySelector('#studio [data-hook="measure-status"]').textContent)
    await page.waitForFunction((c) => document.querySelector('#studio [data-hook="measure-status"]').textContent === `Bấm Đo chiêu: “${document.querySelector(`#studio [data-clip="${c}"] span`).textContent}” phát lại từ đầu và được đo.`, CLIP, { timeout: 15000 })
    const read = await page.evaluate(() => window.__studio.measure.move()), said = await status()
    assert(read.game.samples > 20 && read.game.cover > 0.3 && read.game.life > 0, 'the coverage of a take: ' + JSON.stringify(read.game))
    assert(/: \d+ frame/.test(said) && !said.includes('nền sáng'), 'a move under a dark sky of its own, on the light stage: ' + said)
    await page.close()
  },
})
