// The three arenas of Studio Demo, chosen in the Phòng tập (Studio v2 A1, v3 N1), on a build, headless and muted.
//   node projects/studio-demo/tests/browser/arenas.mjs <buildDir>
// keys      1 2 3 and the arena row change the arena, its fill light and html.studio-backdrop; on the Tacet Construct, which
//           stands on no stand, no lights change and no shader program is linked, over a weapon on its stand too; the mode
//           buttons show on the shared stage only; 1 2 3 are digits in a field and the fight's keys while it has them
// draws     the empty grid draws in 4 calls or fewer, the ink-wash stage in 8
// hud       the fight's health bar shows in the old arena alone
import assert from 'node:assert/strict'
import { show } from '../../../../tests/lib/studio-page.mjs'
import { choose, onDemo, settle } from '../lib/page.mjs'

const now = (page) => page.evaluate(() => window.__studio.arena())
const arena = (page, id) => page.evaluate((id) => window.__studio.arena(id), id)

await onDemo('node projects/studio-demo/tests/browser/arenas.mjs <buildDir> [keys] [draws] [hud]', {
  async keys({ open }) {
    const page = await open('studio'), ev = (fn, arg) => page.evaluate(fn, arg), wait = (ms) => page.waitForTimeout(ms)
    await page.waitForFunction(() => window.__studio.arena().warm && window.__studio.now().name === 'idle', null, { timeout: 60000 })
    // HIYUKI's stand shares the weapon stand's light.
    const start = await now(page)
    assert.deepEqual([start.key, await ev(() => window.__studio.state().item), start.levels.stand], ['studio', 'hiyuki', 2.2], 'what the Studio opens on')
    // HIYUKI brings a light of her own and leaves with it: what must stay the same is read on the construct.
    await choose(page, 'tacet')
    await settle(page)
    const first = await now(page), lights = JSON.stringify(first.lights)
    assert.equal(first.levels.stand, 0, 'the stand light stays on without a stand')
    const same = (s, where) => assert.deepEqual([JSON.stringify(s.lights), s.programs], [lights, first.programs], where + ': the lights changed or shader programs were linked')

    await show(page, 'ws:arena')
    await wait(300)
    for (const [key, id, fill] of [['1', 'neutral-grid', 0.9], ['2', 'ink-wash-stage', 0.75], ['3', 'legacy-game-arena', 0], ['1', 'neutral-grid', 0.9]]) {
      await ev(() => document.activeElement?.blur())
      await page.keyboard.press(key)
      await wait(500)
      const s = await now(page)
      assert.equal(s.id, id, 'key ' + key)
      assert(Math.abs(s.levels.fill - fill) < 1e-3, `${key}: the fill light did not fade to ${fill}: ${s.levels.fill}`)
      assert.equal(await ev(() => document.documentElement.classList.contains('studio-backdrop')), key !== '3', key + ': html.studio-backdrop')
      same(s, 'key ' + key)
    }
    // UX13: the Phòng tập puts the item away for who fights, so the weapon is looked at in Nhân vật.
    await show(page, 'ws:character')
    await choose(page, 'w:xuyen-vu')
    const armed = await now(page)
    assert.deepEqual([(await ev(() => window.__studio.weapon())).visible, armed.levels.stand], [true, 2.2], 'the weapon stand and its light')
    same(armed, 'the weapon')
    await choose(page, 'tacet')
    same(await now(page), 'back to the construct')

    await show(page, 'ws:arena')
    await show(page, 'panel:browser')
    await show(page, 'panel:scene')
    await wait(300)
    assert.deepEqual(await ev(() => [...document.querySelectorAll('#studio [data-arena]')].map((b) => [b.dataset.arena, b.dataset.cmd, b.querySelector('kbd')?.textContent])),
      [['neutral-grid', 'arena.neutral', '1'], ['ink-wash-stage', 'arena.ink', '2'], ['legacy-game-arena', 'arena.legacy', '3']], 'the arena row')
    await page.click('#studio [data-ground="dark"]')
    await wait(400)
    const dark = await now(page)
    assert.equal(dark.key, 'neutral-grid:dark', 'Tối')
    same(dark, 'the dark ground')
    await page.click('#studio [data-ground="light"]')
    await page.click('#studio [data-arena="ink-wash-stage"]')
    await wait(400)
    const ink = await now(page)
    assert.deepEqual([ink.id, await ev(() => [document.querySelector('#studio [data-arena="ink-wash-stage"]').getAttribute('aria-pressed'), document.querySelector('#studio [data-ground]').checkVisibility()])], ['ink-wash-stage', ['true', false]], 'the ink-wash button, and Sáng and Tối off the shared stage')
    same(ink, 'the ink-wash button')
    await page.click('#studio [data-arena="neutral-grid"]')
    await wait(300)

    const count = '#studio [data-hook="qa"] input[type="number"]'
    await show(page, 'tab:checks')
    await page.fill(count, '')
    await page.keyboard.press('2')
    await page.keyboard.press('3')
    assert.deepEqual([(await now(page)).id, await page.inputValue(count)], ['neutral-grid', '23'], '1 2 3 while typing')
    await ev(() => document.activeElement.blur())

    // The old name of the old arena, as notes keep it.
    await ev(() => window.__studio.backdrop('arena'))
    assert.deepEqual([(await now(page)).id, await ev(() => window.__studio.state().backdrop)], ['legacy-game-arena', 'arena'])
    await ev(() => window.__studio.backdrop('studio'))
    same(await now(page), 'the old names')

    await ev(() => window.__studio.practice.enter())
    await page.waitForFunction(() => window.__studio.practice.captured, null, { timeout: 15000 })
    for (const k of ['3', '2', '1']) (await page.keyboard.press(k), await wait(300))
    const fighting = (await now(page)).id
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !window.__studio.practice.captured, null, { timeout: 15000 })
    await wait(600)
    assert.deepEqual([fighting, (await now(page)).id], ['neutral-grid', 'neutral-grid'], '1 2 3 while the fight has the keys')
    await page.close()
  },

  async draws({ open }) {
    const page = await open('studio?item=tacet')
    await page.waitForFunction(() => window.__studio.arena().warm, null, { timeout: 60000 })
    for (const [id, most] of [['neutral-grid', 4], ['ink-wash-stage', 8]]) {
      await arena(page, id)
      await page.waitForTimeout(400)
      const n = await page.evaluate(() => window.__studio.arena.draws())
      assert(n > 0 && n <= most, `${id} draws in ${n} calls`)
    }
    await page.close()
  },

  async hud({ open }) {
    const page = await open('studio?item=tacet'), seen = () => page.evaluate(() => !!document.querySelector('#player')?.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
    await show(page, 'ws:arena')
    await show(page, 'panel:browser')
    const bars = {}
    for (const id of ['legacy-game-arena', 'ink-wash-stage', 'neutral-grid']) {
      await page.click(`[data-arena="${id}"]`)
      await page.waitForTimeout(700)
      bars[id] = await seen()
    }
    assert.deepEqual(bars, { 'legacy-game-arena': true, 'ink-wash-stage': false, 'neutral-grid': false }, 'the health bar of the fight')
    await page.close()
  },
})
