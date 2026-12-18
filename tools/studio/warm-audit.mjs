// Does the game compile a shader the first time a move is played? The game at / (Xiao alone, no Studio), on a build,
// headless and muted: after loading, each move of a fixed script is played once and the shader programs linked
// during it are counted, with the shader names. The rule (docs/architecture.md) is 0.
//   node tools/studio/warm-audit.mjs [outDir=dist]      exits 1 when a move links a program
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
  if (errors.length) { console.log('page errors:', errors); failed++ }
  console.log(`${rows.length} moves, ${failed} linked a program mid-fight`)
} finally {
  await browser.close()
  await server.close()
}
process.exit(failed ? 1 : 0)
