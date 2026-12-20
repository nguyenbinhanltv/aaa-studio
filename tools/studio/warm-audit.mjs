// Does the fight compile a shader the first time a move is played? In the Studio's Phòng tập on a build, headless and
// muted: after loading, each move of a fixed script is played once and the shader programs linked during it are
// counted, with the shader names. The rule (docs/architecture.md) is 0.
// Xiao's 7 moves on /?practice&teamQA&item=qing (Xiao alone, as the old game page was), then Rin's 9 moves on
// /?practice&teamQA (a gate since Studio v2 G6: G5 and A1 read 0 for all nine). Studio v2 G9c: then Suhsin loaded in the
// page (/?item=qing, then __studio.choose('suhsin')), each of her moves played twice from the Studio (perf.all), and Rin
// loaded in the same page after her (__studio.choose('rin')), each of her moves played twice the same way.
//   node tools/studio/warm-audit.mjs [outDir=dist]      exits 1 when one move links a program
import { chromium } from 'playwright-core'

const outDir = process.argv[2] || process.env.DIST || 'dist'
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14209 } })
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
let failed = 0
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    const P = (window.__warm = { on: false, links: [] })
    const proto = WebGL2RenderingContext.prototype
    const src = proto.shaderSource
    proto.shaderSource = function (sh, code) {
      if (P.on && /void main/.test(code)) P.links.push((code.match(/#define SHADER_NAME (.*)/) || [])[1] || code.slice(code.lastIndexOf('void main'), code.lastIndexOf('void main') + 60).replace(/\s+/g, ' '))
      return src.call(this, sh, code)
    }
  })
  await page.goto(server.resolvedUrls.local[0] + '?practice&teamQA&item=qing')
  await page.waitForSelector('canvas[data-ready]', { timeout: 120000 })
  await page.waitForFunction(() => window.__studio?.practice?.captured, null, { timeout: 60000 })
  await page.waitForTimeout(2000)
  const click = async (n = 1, gap = 320) => { for (let i = 0; i < n; i++) { await page.mouse.click(683, 384); await page.waitForTimeout(gap) } }
  const key = async (k, wait) => { await page.keyboard.press(k); await page.waitForTimeout(wait) }
  // Xiao's kit, each from rest: name, what the player does, how long it plays.
  const script = [
    ['Stringblade 1-4', () => click(4)],
    ['Severing Note (E)', () => key('e', 1600)],
    ['Echo (Q)', () => key('q', 1400)],
    ['Heavy Stringblade', async () => { await page.mouse.move(683, 384); await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up(); await page.waitForTimeout(1500) }],
    ['Dodge', () => key('Shift', 900)],
    ['Jump', () => key('Space', 1200)],
    ['Thiên Sương Vạn Kiếm (R)', () => key('r', 7500)],
  ]
  const rows = []
  for (const [name, play] of script) {
    await page.waitForTimeout(800)
    await page.evaluate(() => { window.__warm.links = []; window.__warm.on = true })
    await play()
    const links = await page.evaluate(() => { window.__warm.on = false; return window.__warm.links })
    rows.push({ move: name, programs: links.length / 2, shaders: [...new Set(links)] })
    console.log(`${links.length ? 'FAIL' : 'ok  '} ${name.padEnd(28)} ${links.length / 2} programs ${links.length ? [...new Set(links)].join(', ') : ''}`)
    if (links.length) failed++
  }
  console.log(`${rows.length} moves, ${failed} linked a program mid-fight`)

  // Rin's 9 moves on /?practice&teamQA, where she is loaded and the Phòng tập hands the fight keys over.
  // F counts as played even when Thực is not full; R2 is R again once its cooldown is over.
  // The same page, so the program counter above is installed again on the new document.
  const rin = page
  await rin.goto(server.resolvedUrls.local[0] + '?practice&teamQA')
  await rin.waitForSelector('canvas[data-ready]', { timeout: 120000 })
  await rin.waitForFunction(() => window.__studio?.practice?.captured, null, { timeout: 60000 })
  await rin.waitForTimeout(2000)
  const team = () => rin.evaluate(() => JSON.parse(document.querySelector('canvas').dataset.team || '{}'))
  if ((await team()).active !== 0) {
    await rin.evaluate(() => { window.__qingQA.party.s.swap = 0; window.__qingQA.swap(0) })
    await rin.waitForTimeout(2500)
  }
  const tap = async (n = 1, gap = 320) => { for (let i = 0; i < n; i++) { await rin.mouse.click(683, 384); await rin.waitForTimeout(gap) } }
  const press = async (k, ms) => { await rin.keyboard.press(k); await rin.waitForTimeout(ms) }
  const rinScript = [
    ['Xích Kiếm · Liên kích', () => tap(3, 380)],
    ['Vòng nhật thực (E)', () => press('e', 1600)],
    ['Echo Slam (Q)', () => press('q', 1600)],
    ['Khai Thực / Hồi Thực (F)', () => press('f', 1800)],
    ['Huyết nhật (R)', () => press('r', 6000)],
    ['Huyết nhật · bản ngắn (R lần 2)', async () => { for (let i = 0; i < 60 && (await team()).cd?.R > 0; i++) await rin.waitForTimeout(500); await press('r', 4000) }],
    ['Né (Shift)', () => press('Shift', 900)],
    ['Phản đòn (Shift rồi chuột)', async () => { await press('Shift', 200); await tap(1, 1200) }],
    ['Nhảy (Space)', () => press('Space', 1200)],
  ]
  let rinLinked = 0
  for (const [name, play] of rinScript) {
    await rin.waitForTimeout(800)
    await rin.evaluate(() => { window.__warm.links = []; window.__warm.on = true })
    await play()
    const links = await rin.evaluate(() => { window.__warm.on = false; return window.__warm.links })
    if (links.length) rinLinked++
    console.log(`${links.length ? 'link' : 'ok  '} Rin · ${name.padEnd(30)} ${links.length / 2} programs ${links.length ? [...new Set(links)].join(', ') : ''}`)
  }
  const rinOnStage = (await team()).active === 0
  console.log(`Rin (fighter ${rinOnStage ? "Rin" : "not Rin"}): ${rinScript.length} moves, ${rinLinked} linked a program mid-fight`)
  if (rinLinked || !rinOnStage) failed++

  // Studio v2 G9c: Suhsin loaded in the page through the warm gate (src/core/items.ts), then every move of hers twice.
  await page.goto(server.resolvedUrls.local[0] + '?item=qing')
  await page.waitForSelector('canvas[data-ready]', { timeout: 120000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await page.evaluate(() => window.__studio.ready)
  await page.waitForTimeout(1500)
  const brought = await page.evaluate(() => window.__studio.choose('suhsin').then(() => window.__studio.state().item, (e) => 'refused: ' + (e?.message ?? e)))
  await page.waitForTimeout(800)
  await page.evaluate(() => { window.__warm.links = []; window.__warm.on = true })
  const foxRuns = brought === 'suhsin' ? [await page.evaluate(() => window.__studio.perf.all()), await page.evaluate(() => window.__studio.perf.all())] : [[], []]
  const foxLinks = await page.evaluate(() => { window.__warm.on = false; return window.__warm.links })
  for (const [pass, list] of foxRuns.entries())
    for (const c of list) console.log(`${c.programs ? 'link' : 'ok  '} ${c.label.padEnd(36)} ${c.programs} programs (${pass ? 'second' : 'first'} play)`)
  const foxMoves = foxRuns[0].length
  console.log(`Suhsin loaded in the page (${brought}): ${foxMoves} moves twice, ${foxLinks.length / 2} programs linked ${foxLinks.length ? [...new Set(foxLinks)].join(', ') : ''}`)
  if (brought !== 'suhsin' || foxMoves < 4 || foxLinks.length || foxRuns.flat().some((c) => c.programs)) failed++

  // Studio v2 G9c: then Rin, loaded in the same page through her warm gate, and every move of hers twice.
  const rinBrought = await page.evaluate(() => window.__studio.choose('rin').then(() => window.__studio.state().item, (e) => 'refused: ' + (e?.message ?? e)))
  await page.waitForTimeout(800)
  await page.evaluate(() => { window.__warm.links = []; window.__warm.on = true })
  const rinRuns = rinBrought === 'rin' ? [await page.evaluate(() => window.__studio.perf.all()), await page.evaluate(() => window.__studio.perf.all())] : [[], []]
  const rinLinks = await page.evaluate(() => { window.__warm.on = false; return window.__warm.links })
  for (const [pass, list] of rinRuns.entries())
    for (const c of list) console.log(`${c.programs ? 'link' : 'ok  '} ${c.label.padEnd(36)} ${c.programs} programs (${pass ? 'second' : 'first'} play)`)
  const rinInPage = rinRuns[0].length
  console.log(`Rin loaded in the page (${rinBrought}): ${rinInPage} moves twice, ${rinLinks.length / 2} programs linked ${rinLinks.length ? [...new Set(rinLinks)].join(', ') : ''}`)
  if (rinBrought !== 'rin' || rinInPage < 9 || rinLinks.length || rinRuns.flat().some((c) => c.programs)) failed++
  if (errors.length) { console.log('page errors:', errors); failed++ }
} finally {
  await browser.close()
  await server.close()
}
process.exit(failed ? 1 : 0)
