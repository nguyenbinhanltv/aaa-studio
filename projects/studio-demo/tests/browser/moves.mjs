// The moves of Studio Demo in the Studio, on a build, headless and muted.
//   node projects/studio-demo/tests/browser/moves.mjs <buildDir> [part...]
// strikes   each entry of the Tacet Construct plays its strike, slowly and again and again too; a strike has one hit on the bar
//           and steps at 30 frames a second
// layers    the names the shockwave layer looks for are in the scene (projects/studio-demo/studio/effects/catalog.ts); each layer
//           of a strike goes off and on again with no shader program linked and the lights the same; no blade style is in the
//           scene, so there is no Kiếm section and nothing to hold; a seed and the speed curve run on a strike
// probe     the stand-in fighter has no attack: no hit-stop and no shake to measure, and the two switches reach the probe
// takes     HIYUKI's takes: the hits of a chain; the speed curve takes the frames worked out; two seeds give one picture; the
//           controls that only a fight has are hidden, the others work; Phát lại
import assert from 'node:assert/strict'
import { show } from '../../../../tests/lib/studio-page.mjs'
import { choose, onDemo } from '../lib/page.mjs'

// Every entry of projects/studio-demo/studio/effects/moves.ts and its clip: a new one has to be added here.
const STRIKES = { parry: 'Strike_Parry', dodge: 'Strike_Dodge' }
const CHAIN = 'HYK_CHAIN_1', TAKE = 'clip:hiyuki:' + CHAIN, RAMP = [[0, 1], [0.4, 0.25], [0.6, 1], [1, 1]]
const ran = (x, seeds) => x && x.frames === 30 && JSON.stringify(x.seeds) === JSON.stringify(seeds) && x.still.length === 2 && Number.isFinite(x.runs.changed)
const skillTab = async (page) => {
  await show(page, 'ws:vfx')
  await show(page, 'tab:skill')
  await page.evaluate(() => (document.querySelector('#studio [data-hook="skill-pane"] [data-fold="advanced"]').open = true))
}

await onDemo('node projects/studio-demo/tests/browser/moves.mjs <buildDir> [strikes] [layers] [probe] [takes]', {
  async strikes({ open }) {
    const page = await open('studio?item=tacet'), ev = (fn, arg) => page.evaluate(fn, arg), wait = (ms) => page.waitForTimeout(ms), now = () => ev(() => window.__studio.now())
    await show(page, 'ws:vfx')
    assert.deepEqual(await page.$$eval('[data-cmd="fx.play"]', (n) => n.map((b) => b.dataset.fx)), Object.keys(STRIKES), 'the moves of the construct')
    /** How often the clip begins within 14 s, two at most. */
    const rounds = (clip, want) => ev(async ([clip, want]) => {
      let n = 0, was = false
      // A strike keeps its name after it ended; only one with a clock is playing.
      for (const t0 = performance.now(); n < want && performance.now() - t0 < 14000; ) {
        await new Promise(requestAnimationFrame)
        const c = window.__studio.now(), is = c.name === clip && c.t !== undefined
        if (is && !was) n++
        was = is
      }
      return n
    }, [clip, want])
    for (const [move, clip] of Object.entries(STRIKES)) {
      await ev((f) => void window.__studio.fx(f), move)
      assert.equal(await rounds(clip, 1), 1, move + ' does not play ' + clip)
      await wait(1500)
      await page.click(`[data-loop="${move}"]`)
      assert.equal(await rounds(clip, 2), 2, move + ' does not loop')
      await page.click(`[data-loop="${move}"]`)
      await wait(1500)
    }
    await page.click('[data-hook="move-row"]:has([data-fx="parry"]) [data-slow="0.25"]')
    await wait(400)
    const slow = await now()
    assert(slow.name === STRIKES.parry && slow.t < 0.2, '¼ on a strike: ' + JSON.stringify(slow))
    await page.click('[data-hook="move-row"]:has([data-fx="parry"]) [data-slow="0.25"]')

    await show(page, 'ws:animation')
    await page.click(`[data-clip="${STRIKES.parry}"]`)
    await wait(250)
    assert.deepEqual([await ev(() => window.__studio.tl.fps), await page.locator('[data-tick="hit"]').count()], [30, 1], 'the rate and the hits of a strike')
    await ev(() => window.__studio.tl.seek(0.3))
    await wait(200)
    const was = (await now()).t
    await page.keyboard.press('ArrowRight')
    await wait(150)
    assert(Math.abs((await now()).t - was - 1 / 30) < 1e-3, '→ steps a strike by another length')
    await page.close()
  },

  async layers({ open }) {
    const page = await open('studio?item=tacet'), ev = (fn, arg) => page.evaluate(fn, arg)
    await skillTab(page)
    for (const id of Object.keys(STRIKES)) {
      assert(await ev((id) => window.__studio.fx(id), id), 'no move ' + id)
      await page.waitForFunction(() => window.__studio.skill.names().every((n) => n.found || n.kind === 'geometry'), null, { timeout: 4000 }).catch(() => {})
      await page.waitForTimeout(1500)
    }
    // The shapes of the impact kit, which no move draws now, are not looked for.
    assert.deepEqual((await ev(() => window.__studio.skill.names())).filter((n) => !n.found && n.kind === 'object').map((n) => n.name), [], 'names of the shockwave no longer in the game')
    const twice = await ev(() => window.__studio.skill.runs('parry', 30, [1, 2])), curve = await ev(async (ramp) => (window.__studio.skill.setRamp(ramp), window.__studio.skill.measure('parry')), RAMP)
    assert(ran(twice, [1, 2]), 'two seeds did not run: ' + JSON.stringify(twice))
    assert.equal(curve.frames, curve.expected, 'the curve took other frames on a strike than worked out')
    await ev(() => window.__studio.commands.run('skill.rampReset'))

    const look = () => ev(() => [window.__studio.vfx.programs(), JSON.stringify(window.__studio.arena().lights)])
    await ev(() => void window.__studio.fx('parry'))
    await page.waitForTimeout(400)
    const before = await look(), ids = await ev(() => window.__studio.skill.layers().map((l) => l.id))
    assert.deepEqual(ids, ['blade', 'trail', 'shockwave', 'shake'], 'the layers of a strike')
    for (const id of ids) {
      for (const on of [false, true]) {
        await ev(([id, on]) => window.__studio.skill.setLayer(id, on), [id, on])
        await page.waitForTimeout(150)
        assert.equal(await ev((id) => window.__studio.skill.layers().find((l) => l.id === id).on, id), on, `${id} did not go ${on ? 'on' : 'off'}`)
      }
      assert.deepEqual(await look(), before, id + ': shader programs were linked or the lights changed')
    }
    const blade = await ev(async () => {
      const s = window.__studio, pane = document.querySelector('#studio [data-ui="inspector"] [data-hook="skill-pane"]')
      await s.skill.hold(0.5)
      const section = (name) => [...pane.querySelectorAll('h2, h3, h4, summary')].some((e) => e.textContent.trim() === name && e.checkVisibility())
      return { blade: s.skill.blade(), key: s.skill.progressKey(), held: s.shader.heldValues(), layers: section('Lớp'), sword: section('Kiếm'), off: ['erosion: số', 'ink (r g b) x', 'qi (r g b) z'].map((l) => pane.querySelector(`[aria-label="${l}"]`)?.disabled) }
    })
    assert.deepEqual(blade, { blade: null, key: null, held: {}, layers: true, sword: false, off: [true, true, true] }, 'a blade without a blade style in the scene')
    await page.close()
  },

  async probe({ open }) {
    const page = await open('studio?item=tacet'), set = (id, to) => page.evaluate(([id, to]) => window.__studio.commands.run(id, to), [id, to])
    const probe = () => page.evaluate(() => window.__studio.qa.probe())
    const on = await probe()
    await set('arena.hitstop', false)
    const off = await probe()
    await set('arena.hitstop', true)
    await set('arena.shake', 0)
    const still = await probe()
    await set('arena.shake', 1)
    assert.deepEqual([on.stop, off.stop, still.shake, on.shake], [true, false, 0, 1], 'the hit-stop and shake switches do not reach the probe')
    assert.deepEqual([on.stops, on.stopSteps, off.stops, on.steps, off.steps], [[], 0, [], 150, 150], 'a hit-stop of a fighter without an attack')
    assert(on.shakeSd < 1e-4 && still.shakeSd < 1e-4, `the camera shook without an attack: ${on.shakeSd}, ${still.shakeSd}`)
    await page.close()
  },

  async takes({ open }) {
    const page = await open('studio?item=hiyuki'), ev = (fn, arg) => page.evaluate(fn, arg)
    await page.waitForFunction((id) => window.__studio.vfx.sources('clip').some((s) => s.id === id), TAKE, { timeout: 60000 })
    await show(page, 'ws:animation')
    await ev((c) => window.__studio.tl.pick(c), CHAIN)
    await page.waitForTimeout(300)
    assert.equal(await page.locator('[data-tick="hit"]').count(), 3, CHAIN + ' lands three times')
    await skillTab(page)
    const src = await ev((id) => window.__studio.vfx.sources('clip').find((s) => s.id === id), TAKE)
    const curve = await ev(async ([ramp, id]) => (window.__studio.skill.setRamp(ramp), window.__studio.skill.measure(id)), [RAMP, TAKE])
    assert.deepEqual([curve.steps, curve.frames], [Math.round((src.frames / src.fps) * 60), curve.expected], 'the curve on a take')
    await ev(() => window.__studio.commands.run('skill.rampReset'))
    const seeds = await ev((id) => window.__studio.skill.runs(id, 30, [1, 2]), TAKE)
    assert(ran(seeds, [1, 2]) && seeds.runs.changed < 0.02, 'a take draws from no random number: ' + JSON.stringify(seeds))
    await ev((id) => window.__studio.vfx.pick(id), TAKE)
    await page.waitForTimeout(300)
    const tab = await ev(() => {
      const seen = (el) => !!el && el.checkVisibility(), head = document.querySelector('#studio [data-hook="moves-head"]'), moves = head.parentElement
      const pane = document.querySelector('#studio [data-ui="inspector"] [data-hook="skill-pane"]')
      const controls = [...moves.querySelectorAll('button, input'), ...pane.querySelectorAll('button, input')].filter(seen)
      return {
        order: [...moves.children].map((c) => c.className.split(' ').find((k) => /^(st-fxhead|vx-panel|st-fxlist)$/.test(k)) ?? c.tagName).slice(0, 3),
        fight: [head.querySelector('[data-act="dummy"]'), head.querySelector('[data-cmd="arena.hitstop"]'), head.querySelector('[data-cmd="arena.shake"]'), pane.querySelector('[data-cmd="skill.layer"]'), pane.querySelector('[data-skill="gain"]'), pane.querySelector('[data-skill="hold"]')].filter(seen).length,
        off: controls.filter((b) => b.disabled || b.getAttribute('aria-disabled') === 'true').map((b) => b.dataset.cmd || b.dataset.skill || b.getAttribute('aria-label') || b.textContent.trim().slice(0, 20)),
        some: controls.length > 5, note: seen(pane.querySelector('[data-hook="skill-fight-note"]')), source: pane.querySelector('[data-hook="skill-source"]').textContent,
      }
    })
    assert.match(tab.source, /^Nguồn: (?!Chưa chọn chiêu)/, 'the Kỹ năng tab does not name the take')
    assert.deepEqual({ ...tab, source: '' }, { order: ['st-fxhead', 'vx-panel', 'st-fxlist'], fight: 0, off: [], some: true, note: true, source: '' }, 'Kỹ năng VFX on HIYUKI')
    await page.waitForFunction(() => (window.__studio.now().t ?? 0) > 0.6, null, { timeout: 10000 })
    await ev(() => window.__studio.commands.run('fx.again'))
    await page.waitForTimeout(60)
    const again = await ev(() => window.__studio.now())
    assert(again.name === CHAIN && again.t < 0.5, 'Phát lại does not play the take again: ' + JSON.stringify(again))
    await page.close()
  },
})
