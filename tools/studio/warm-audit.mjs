// Does the game compile a shader the first time a move is played? The game at / (Xiao alone, no Studio), on a build,
// headless and muted: after loading, each move of a fixed script is played once and the shader programs linked
// during it are counted, with the shader names. The rule (docs/architecture.md) is 0.
// Then, report only (Studio v2 G5): Rin's 9 moves on /?studio&teamQA.
//   node tools/studio/warm-audit.mjs [outDir=dist]      exits 1 when one of Xiao's moves links a program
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
  await page.goto(server.resolvedUrls.local[0] + '?story=0')
  await page.waitForSelector('canvas[data-ready]', { timeout: 120000 })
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

  // Studio v2 G5, report only (the exit code stays Xiao's): Rin's 9 moves on /?studio&teamQA, where she is loaded and the
  // fight keys work as in the game. F counts as played even when Thực is not full; R2 is R again once its cooldown is over.
  // The same page, so the program counter above is installed again on the new document.
  const rin = page
  await rin.goto(server.resolvedUrls.local[0] + '?studio&teamQA&story=0')
  await rin.waitForSelector('canvas[data-ready]', { timeout: 120000 })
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
  console.log(`Rin (report only, fighter ${(await team()).active === 0 ? "Rin" : "not Rin"}): ${rinScript.length} moves, ${rinLinked} linked a program mid-fight`)
  if (errors.length) { console.log('page errors:', errors); failed++ }
} finally {
  await browser.close()
  await server.close()
}
process.exit(failed ? 1 : 0)
