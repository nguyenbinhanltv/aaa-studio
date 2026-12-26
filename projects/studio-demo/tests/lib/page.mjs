// What the browser tests of Studio Demo begin with: the build served, a silent Chrome, pages whose errors are kept, notes in
// a temporary folder. onDemo(usage, parts): `parts` are functions by name; `node <test> <buildDir> [part...]` runs all or some.
import assert from 'node:assert/strict'
import { demoURL } from '../../../../tests/lib/demo-url.mjs'
import { temporary } from '../../../../tests/lib/tmp.mjs'
import { buildDir, launch } from '../../../../tests/lib/studio-page.mjs'

export async function onDemo(usage, parts) {
  const outDir = buildDir(usage, true), asked = process.argv.slice(3).filter((a) => !a.startsWith('-'))
  for (const a of asked) if (!parts[a]) throw Error(`no part ${a}; usage: ${usage}`)
  process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
  const { preview } = await import('vite')
  const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
  const base = server.resolvedUrls.local[0], browser = await launch(), errors = []
  /** A page of the Studio once its first item is on stage (`studio: false`: once the canvas is ready); `init` runs first. */
  async function open(url, { init, studio = true, ...options } = {}) {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, ...options })
    page.on('pageerror', (e) => errors.push(url + ' ' + e.message))
    page.on('response', (r) => r.status() >= 400 && errors.push(url + ' ' + r.status() + ' ' + r.url()))
    if (init) await init(page)
    await page.goto(demoURL(base + url))
    await page.waitForSelector('canvas[data-ready]', { timeout: 120000 })
    if (studio) {
      await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
      page.ready = await page.evaluate(() => window.__studio.ready)
    }
    return page
  }
  try {
    for (const [name, part] of Object.entries(parts)) {
      if (asked.length && !asked.includes(name)) continue
      await part({ open, base, browser, outDir, errors })
      console.log(name + ' ok')
    }
    assert.deepEqual(errors, [], 'errors on the pages')
  } finally {
    await browser.close()
    await new Promise((done) => server.httpServer.close(done))
  }
  process.exit(0)
}
/** An item on stage, its model and clips in. */
export async function choose(page, id) {
  await page.evaluate((id) => window.__studio.choose(id), id)
  await page.waitForFunction((id) => window.__studio.state().item === id && (id[0] === 'w' || window.__studio.now().name), id, { timeout: 60000 })
  await page.waitForTimeout(900)
}
/** Until the renderer has linked no shader program for 1.5 s (at most 20 s). */
export const settle = (page) => page.evaluate(async () => {
  const n = () => window.__studio.arena().programs, end = performance.now() + 20000
  for (let last = n(), since = performance.now(); performance.now() < end && performance.now() - since < 1500; ) {
    await new Promise((f) => setTimeout(f, 100))
    if (n() !== last) (last = n()), (since = performance.now())
  }
})
