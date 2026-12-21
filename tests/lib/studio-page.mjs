// Shared Studio test helpers (Studio v2, loop L0). Tests reach panels through these instead of clicking
// navigation selectors, so the shell can change (L1–L9) while each test edits only its own checks.
//   show(page, name)    open a drawer or workspace panel by its Vietnamese name ("Hoạt ảnh", "VFX", "Lab", ...)
//   section(page, name) open a Lab section ("Hiệu năng", "Rig", "Shader", ...), opening Lab first
//   toggle(page, name)  click the drawer tab even when it is open (closes it)
//   has(page, name)     whether a drawer or section with that name exists
//   metrics(page)       CDP Performance.getMetrics as an object
//   mutations(page)     start counting DOM mutations under #studio; returns stop() resolving to the count
//   closeLayers(page)   (L4) close the floating layers (Cảnh, Âm thanh), as Esc would
//   requests(page)      (L4) record what the page asks the server for from now on; of(kind) gives the paths of a kind
import { chromium } from 'playwright-core'

/** A headless, muted Chrome. */
export const launch = () => chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })

/** The build folder from argv[2] or DIST; exits with usage when none is given and `required` is set. */
export function buildDir(usage, required = false) {
  const dir = process.argv[2] || process.env.DIST
  if (!dir && required) {
    console.error('usage: ' + usage)
    process.exit(2)
  }
  return dir || 'dist'
}

const ui = (page) => page.evaluate(() => typeof window.__studio?.ui?.show === 'function') // L3a: __studio.ui may hold only kit() until L1

export async function show(page, name) {
  if (await ui(page)) return page.evaluate((n) => window.__studio.ui.show(n), name)
  const open = await page.$(`#studio [data-tab="${name}"].on`)
  if (!open) await page.click(`#studio [data-tab="${name}"]`)
}

export async function toggle(page, name) {
  if (await ui(page)) return page.evaluate((n) => window.__studio.ui.toggle(n), name)
  await page.click(`#studio [data-tab="${name}"]`)
}

export async function section(page, name) {
  if (await ui(page)) return page.evaluate((n) => window.__studio.ui.show(n), name)
  await show(page, 'Lab')
  await page.click(`#studio [data-lab="${name}"]`)
}

export async function has(page, name) {
  if (await ui(page)) return page.evaluate((n) => window.__studio.ui.has(n), name)
  return !!(await page.$(`#studio [data-tab="${name}"], #studio [data-lab="${name}"]`))
}

/** Close every floating layer of the docked shell that is open (Studio v2 L4: Cảnh, Âm thanh). */
export const closeLayers = (page) => page.evaluate(async () => {
  for (const e of document.querySelectorAll('#studio .sh-pop')) if (e.checkVisibility()) await window.__studio.ui.toggle(e.dataset.ui)
})

/** The drawer names, in order. */
export async function drawers(page) {
  // __studio.ui (Studio v2 L1) lists ids: "tab:<drawer>", "dock:<Lab section>".
  if (await ui(page)) return page.evaluate(() => window.__studio.ui.list().filter((id) => id.startsWith('tab:')).map((id) => id.slice(4)))
  return page.$$eval('#studio [data-tab]', (n) => n.map((t) => t.dataset.tab))
}

export async function metrics(page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  const { metrics: m } = await cdp.send('Performance.getMetrics')
  await cdp.detach()
  return Object.fromEntries(m.map((x) => [x.name, x.value]))
}

export async function mutations(page) {
  await page.evaluate(() => {
    const root = document.querySelector('#studio') || document.body
    window.__mutations = 0
    window.__mutationObserver?.disconnect()
    window.__mutationObserver = new MutationObserver((list) => (window.__mutations += list.length))
    window.__mutationObserver.observe(root, { subtree: true, childList: true, attributes: true, characterData: true })
  })
  return () => page.evaluate(() => (window.__mutationObserver.disconnect(), window.__mutations))
}

/** Path patterns of the three kinds of request the shell's gate counts (Studio v2 L4, tests/lib/studio-ui-shell.mjs).
 *  `library`: the effect library and its rooms (packages/vfx/library, apps/studio/vfx/rooms, the catalogue), which load only
 *  when a room opens; `vendor`: the reference effects served raw (tools/vite-vfx-vendor.ts); `studio`: the Studio's
 *  own chunks, which the ?qa page must never load. A loop that adds library paths adds its pattern here. */
export const ASKS = {
  // library and rooms since V2; the four rooms of V7, each a chunk, with the paint pad and the stage adapter they share;
  // Bàn phối and the material samples of V9
  library: [/\/assets\/(library|rooms|arts|bloom|brush|paintpad|stage|tempest|prism|materials)-[^/]+\.js$/],
  vendor: [/^\/(vfx-)?vendor\//],
  studio: [/\/assets\/studio-[^/]+\.(js|css)$/],
}

/** Record every request of `page` from now on (call it before goto to see the first load). */
export function requests(page) {
  const paths = []
  page.on('request', (r) => paths.push(new URL(r.url()).pathname))
  const of = (kind) => paths.filter((p) => ASKS[kind].some((re) => re.test(p)))
  return { paths, of, counts: () => ({ all: paths.length, library: of('library').length, vendor: of('vendor').length, studio: of('studio').length }) }
}
