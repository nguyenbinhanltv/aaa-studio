// Does the fight compile a shader the first time a move is played? In the Studio's Phòng tập on a build, headless and
// muted: after loading, each move of a fixed script is played once and the shader programs linked during it are
// counted, with the shader names. The rule (docs/architecture/overview.md) is 0.
// Xiao's 7 moves on /?practice&teamQA&item=qing (Xiao alone, as the old game page was), then the same 7 on
// /?practice&teamQA (the full page). The other hero's two passes went with her on 2026-12-20 (R0), the fox boss's pass
// loaded in the page with her on 2026-12-21. Studio v3 B2: first, /?item=qing opens without the fight (its
// chunk, /assets/runtime-[hash].js, is not asked for until then), __studio.practice.enter() loads it in the page behind
// the cover, and the same 7 moves play there.
//   node tools/studio/warm-audit.mjs [outDir=dist]      exits 1 when one move links a program
import { demoURL } from '../../tests/lib/demo-url.mjs'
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
  // Xiao's kit, each from rest: name, what the player does, how long it plays. Run on a page in the Phòng tập, which
  // hands the fight keys over; the program counter above is installed again on each new document.
  async function xiao(url, label, enter = false) {
    const asked = []
    const onRequest = (r) => asked.push(new URL(r.url()).pathname)
    page.on('request', onRequest)
    await page.goto(demoURL(server.resolvedUrls.local[0] + url))
    await page.waitForSelector('canvas[data-ready]', { timeout: 120000 })
    if (enter) {
      await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
      const ready = await page.evaluate(() => window.__studio.ready)
      await page.waitForTimeout(1500)
      const early = asked.filter((p) => /^\/assets\/runtime-.*\.js$/.test(p))
      console.log(`${early.length || ready.set.fight ? 'FAIL' : 'ok  '} ${label} · ready without the fight: set ${JSON.stringify(ready.set)}, fight chunk asked ${early.length} times`)
      if (early.length || ready.set.fight) failed++
      const t0 = Date.now()
      await page.evaluate(() => window.__studio.practice.enter())
      const late = asked.filter((p) => /^\/assets\/runtime-.*\.js$/.test(p))
      const set = await page.evaluate(() => ({ fight: window.__studio.loaded('tacet') }))
      console.log(`${late.length === 1 && set.fight ? 'ok  ' : 'FAIL'} ${label} · the Phòng tập loaded the fight in the page in ${Date.now() - t0} ms (chunk asked ${late.length} times)`)
      if (late.length !== 1 || !set.fight) failed++
    }
    page.off('request', onRequest)
    await page.waitForFunction(() => window.__studio?.practice?.captured, null, { timeout: 60000 })
    await page.waitForTimeout(2000)
    const click = async (n = 1, gap = 320) => { for (let i = 0; i < n; i++) { await page.mouse.click(683, 384); await page.waitForTimeout(gap) } }
    const key = async (k, wait) => { await page.keyboard.press(k); await page.waitForTimeout(wait) }
    const script = [
      ['Stringblade 1-4', () => click(4)],
      ['Severing Note (E)', () => key('e', 1600)],
      ['Echo (Q)', () => key('q', 1400)],
      ['Heavy Stringblade', async () => { await page.mouse.move(683, 384); await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up(); await page.waitForTimeout(1500) }],
      ['Dodge', () => key('Shift', 900)],
      ['Jump', () => key('Space', 1200)],
      ['Thiên Sương Vạn Kiếm (R)', () => key('r', 7500)],
    ]
    let linked = 0
    for (const [name, play] of script) {
      await page.waitForTimeout(800)
      await page.evaluate(() => { window.__warm.links = []; window.__warm.on = true })
      await play()
      const links = await page.evaluate(() => { window.__warm.on = false; return window.__warm.links })
      console.log(`${links.length ? 'FAIL' : 'ok  '} ${label} · ${name.padEnd(28)} ${links.length / 2} programs ${links.length ? [...new Set(links)].join(', ') : ''}`)
      if (links.length) linked++
    }
    console.log(`${label}: ${script.length} moves, ${linked} linked a program mid-fight`)
    if (linked) failed++
  }
  await xiao('?item=qing', 'Phòng tập loaded late', true)
  await xiao('?practice&teamQA&item=qing', 'Xiao alone')
  await xiao('?practice&teamQA', 'Full page')

  if (errors.length) { console.log('page errors:', errors); failed++ }
} finally {
  await browser.close()
  await server.close()
}
process.exit(failed ? 1 : 0)
