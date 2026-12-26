// The motion check on HIYUKI's clips (docs/planning/studio-next.md, MC1). The check itself, its list, its rows and what
// agents are told are proven on a figure made for them in tests/studio-faults.mjs; here are the places of this character.
//   node projects/studio-demo/tests/browser/hiyuki-faults.mjs <buildDir>
// The button gives 47 places in 23 of 124 clips: the 42 folded wrists in 21 clips, frame for frame as an independent
// calculation had them, and the 5 arms inside the body; no idle, walk, jog or greeting, and no chain or cut piece, which
// stand in "also in" of the clip they come from. An agent is told the same. The take that grows as it is played is left out,
// and the button is off while it stands on the bar. Port 14375, a temporary AAA_HOME, headless Chrome with --mute-audio.
import { demoURL } from '../../../../tests/lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildDir, launch } from '../../../../tests/lib/studio-page.mjs'

const outDir = buildDir('node projects/studio-demo/tests/browser/hiyuki-faults.mjs <buildDir>', true)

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

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14375, strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0], browser = await launch(), errors = []
const PRESS = '#studio [data-ui="dock"] [data-cmd="motion.faults"]'
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(demoURL(base + '?ws=animation&item=hiyuki&dock=motion&clip=cheer&t=2'))
  await p.waitForFunction(() => window.__studio?.ready && document.querySelector('canvas[data-ready]') && window.__studio.timeline.list().length > 100, null, { timeout: 60000 })
  await p.click(PRESS)
  await p.waitForFunction(() => !window.__studio.tasks.list().length && window.__studio.motion.faults.found, null, { timeout: 60000 })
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
  assert.equal(await p.locator('#studio [data-table="faults"] tbody tr').count(), 47)
  assert.match(await p.locator('[data-hook="faults-sum"]').textContent(), /^47 .* 23 clip$/)
  console.log(`[hiyuki-faults] 47 places in 23 of ${found.clips} clips`)
  // The take that grows as it is played would begin again.
  await p.evaluate(() => window.__studio.commands.run('clip.play', 'HYK_LINK'))
  await p.waitForFunction((at) => document.querySelector(at).disabled, PRESS)
  assert.ok((await p.locator(PRESS).getAttribute('title')).length > 20)
  await p.close()

  // What an agent is told, with the list of the project as the API gives it.
  const { WINDOW } = await import('../../../../apps/mcp/window.ts'), { within } = await import('../../../../apps/mcp/reach.ts')
  const tool = WINDOW.find((t) => t.name === 'check_motion'), listed = JSON.parse(readFileSync(new URL('../../catalog/contents.json', import.meta.url), 'utf8'))
  const contents = { ...listed, models: [], characters: [] }
  const ask = (args) => within({ ask: async () => contents, here: async () => ({ projects: [] }), studio: base, where: '', shown: async () => '', lookOnly: '', project: 'studio-demo' }, () => tool.run(tool.input.parse(args), 'test'))
  const { data } = await ask({ item: 'hiyuki' })
  assert.deepEqual([data.checked, data.places.length, data.places[0].clip, data.more], [124, 47, 'HYK_S1', undefined])
  const { also, ...first } = (await ask({ item: 'hiyuki', clips: ['HYK_A1', 'HYK_CHAIN_1', 'walk'] })).data.places[0]
  assert.deepEqual([first, also], [{ clip: 'HYK_A1', what: 'wrist', side: 'left', from: 16, to: 33, worst: 20, degrees: 177 }, ['HYK_CHAIN_1']])
  assert.deepEqual((await ask({ item: 'hiyuki', clips: ['heavy downward cut'] })).data.places.map((f) => [f.clip, f.worst]), [['HYK_H1', 45]])
  assert.deepEqual(errors, [], 'page errors')
  console.log('[hiyuki-faults] ok')
} finally {
  await browser.close()
  await server.close()
}
process.exit(0)
