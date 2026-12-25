// Shared Studio test helpers (Studio v2, loop L0). Tests reach panels through these instead of clicking
// navigation selectors, so the shell can change (L1–L9) while each test edits only its own checks.
//   show(page, id)      open a workspace, tab, panel or floating layer through __studio.ui.show: an id ("ws:vfx",
//                       "tab:rig", "dock:performance", "panel:scene") or a bare name ("VFX", "Hoạt ảnh", "Rig")
//   section(page, name) the same, for a tab of the inspector or the dock ("Hiệu năng", "Rig", "Shader", ...)
//   toggle(page, id)    open it, or close it when it is open
//   has(page, id)       whether that id or name exists
// Since Studio v3 F2 (v2 L8) these only go through __studio.ui: the old drawer and Lab attributes went, and so did
// the old drawers' ids ("tab:Lab" is "panel:dock", "tab:Cảnh" is "panel:scene").
//   metrics(page)       CDP Performance.getMetrics as an object
//   mutations(page)     start counting DOM mutations under #studio; returns stop() resolving to the count
//   closeLayers(page)   (L4) close the floating layers (Cảnh, Âm thanh), as Esc would
//   requests(page)      (L4) record what the page asks the server for from now on; of(kind) gives the paths of a kind
import './vietnamese.mjs'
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

export const show = (page, name) => page.evaluate((n) => window.__studio.ui.show(n), name)

export const toggle = (page, name) => page.evaluate((n) => window.__studio.ui.toggle(n), name)

export const section = show

export const has = (page, name) => page.evaluate((n) => window.__studio.ui.has(n), name)

/** Close every floating layer of the docked shell that is open (Studio v2 L4: Cảnh, Âm thanh). */
export const closeLayers = (page) => page.evaluate(async () => {
  for (const e of document.querySelectorAll('#studio [data-hook="pop"]')) if (e.checkVisibility()) await window.__studio.ui.toggle(e.dataset.ui)
})

/** The inspector's tab ids, in order (__studio.ui.list(): "tab:<id>"). */
export const drawers = (page) => page.evaluate(() => window.__studio.ui.list().filter((id) => id.startsWith('tab:')).map((id) => id.slice(4)))

/** Until what fades or moves has arrived (at most 5 s): colours measured before are half-way ones. A pause of 200 ms is
 *  not enough on a busy computer. */
export const still = (page) => page.evaluate(async () => {
  // What was just changed (a theme) begins with the next frame.
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  const moving = document.getAnimations().filter((a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime))
  return Promise.race([Promise.allSettled(moving.map((a) => a.finished)), new Promise((r) => setTimeout(r, 5000))]).then(() => undefined)
})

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

/** The open room's effect at `u` (0 to 1 of its length), drawn, left for its last and its first moments and drawn again:
 *  the share of pixels that are not the same. An effect that carries nothing from frame to frame gives 0, or a few in ten
 *  thousand: with every number of the effect equal, the GPU still rounds a translucent pixel here and there differently. */
export const twice = (page, u) =>
  page.evaluate((u) => {
    const x = window.__studio.vfx, last = x.active().frames - 1, view = document.querySelector('canvas[data-hook="view"]')
    const shot = (at) => {
      x.seek(at * last)
      const c = new OffscreenCanvas(view.width, view.height).getContext('2d', { willReadFrequently: true })
      c.drawImage(view, 0, 0)
      return c.getImageData(0, 0, view.width, view.height).data
    }
    const a = shot(u)
    shot(0.95), shot(0.05)
    const b = shot(u)
    let apart = 0
    for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) apart++
    return apart / (a.length / 4)
  }, u)
