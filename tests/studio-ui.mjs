// Studio v2, loop L0: the Studio's interface as numbers, so the shell loops (L1–L9) have a baseline to compare with.
//   node tests/studio-ui.mjs <buildDir> [baseline]     headless and muted; writes <buildDir>/studio-ui.json
//   node tests/studio-ui.mjs <buildDir> tokens         loop L2's theme checks (tests/lib/studio-ui-tokens.mjs)
// For each window size: the boxes of the main regions, and accessibility counts (focusable controls without a visible
// focus style, controls without a name, text under 4.5:1 contrast, click targets under 24 px).
// For three moves (Rin E, Qingxiao R, clip A1 looped): DOM mutations per second and CDP layout and style counts per
// second, with the cost drawer closed and open. Frame times are not measured here: they are noise on a busy machine.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildDir, launch, metrics, mutations, section, toggle } from './lib/studio-page.mjs'
import { tokens } from './lib/studio-ui-tokens.mjs'

const outDir = buildDir('node tests/studio-ui.mjs <buildDir> [baseline|tokens]', true)
const part = process.argv[3] || 'baseline'
if (!['baseline', 'tokens'].includes(part)) {
  console.error('usage: node tests/studio-ui.mjs <buildDir> [baseline|tokens]')
  process.exit(2)
}
process.env.STUDIO_NOTES_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-notes-'))
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14261 } })
const browser = await launch()
const base = server.resolvedUrls.local[0]
const errors = []
const report = { sizes: {}, moves: {} }

async function open(w, h) {
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(base + 'studio')
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio, null, { timeout: 30000 })
  await page.waitForTimeout(800)
  return page
}

if (part === 'tokens') {
  try {
    await tokens({ open, outDir })
    assert.deepEqual(errors, [], 'page errors')
  } finally {
    await browser.close()
    await server.close()
  }
  process.exit(0)
}

try {
  for (const [w, h] of [[1024, 768], [1366, 768], [1920, 1080], [2560, 1080]]) {
    const page = await open(w, h)
    report.sizes[`${w}x${h}`] = await page.evaluate(() => {
      const box = (sel) => {
        const e = document.querySelector(sel)
        if (!e || !(e instanceof HTMLElement) || e.offsetParent === null) return null
        const r = e.getBoundingClientRect()
        return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]
      }
      // Any CSS colour (the L2 theme is oklch) through a 1 px canvas to sRGB.
      const px = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
      const lum = (c) => {
        px.clearRect(0, 0, 1, 1)
        px.fillStyle = '#000'
        px.fillStyle = c
        px.fillRect(0, 0, 1, 1)
        const [r, g, b] = [...px.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
      }
      const bgOf = (e) => {
        for (let n = e; n; n = n.parentElement) {
          const c = getComputedStyle(n).backgroundColor
          if (c && !/rgba\(.*, 0\)$|\/ 0\)$/.test(c) && c !== 'transparent') return c
        }
        return 'rgb(0,0,0)'
      }
      const controls = [...document.querySelectorAll('#studio button, #studio input, #studio select, #studio [tabindex], #studio a')]
        .filter((e) => e.offsetParent !== null)
      const texts = [...document.querySelectorAll('#studio *')].filter((e) => e.offsetParent !== null && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
      let lowContrast = 0
      for (const e of texts) {
        const a = lum(getComputedStyle(e).color), b = lum(bgOf(e))
        if ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < 4.5) lowContrast++
      }
      return {
        regions: { tree: box('#studio .st-tree'), drawer: box('#studio .st-drawer'), bar: box('#studio .st-timeline'), title: box('#studio .st-title') },
        controls: controls.length,
        unnamed: controls.filter((e) => !(e.getAttribute('aria-label') || e.title || e.textContent.trim() || e.getAttribute('placeholder'))).length,
        small: controls.filter((e) => { const r = e.getBoundingClientRect(); return r.width < 24 || r.height < 24 }).length,
        lowContrast,
      }
    })
    if (w === 1366) {
      // Focus style: tab through the first 30 controls and count those whose outline and box-shadow do not change.
      report.sizes['1366x768'].noFocusStyle = await page.evaluate(async () => {
        let n = 0
        const list = [...document.querySelectorAll('#studio button, #studio input')].filter((e) => e.offsetParent !== null).slice(0, 30)
        for (const e of list) {
          const before = getComputedStyle(e).outline + getComputedStyle(e).boxShadow
          e.focus({ focusVisible: true })
          const after = getComputedStyle(e).outline + getComputedStyle(e).boxShadow
          if (before === after) n++
        }
        return n
      })
    }
    await page.close()
  }

  const page = await open(1366, 768)
  const moves = [['rin E', 'rin', 'E'], ['qing R', 'qing', 'R'], ['A1 loop', 'rin', null]]
  for (const drawerOpen of [false, true]) {
    if (drawerOpen) await section(page, 'Hiệu năng')
    for (const [label, item, fx] of moves) {
      await page.evaluate((i) => window.__studio.choose(i), item)
      await page.waitForTimeout(600)
      const stop = await mutations(page)
      const m0 = await metrics(page)
      if (fx) await page.evaluate((f) => window.__studio.fx(f), fx)
      else await page.evaluate(() => { const s = window.__studio; s.tl?.pick?.('A1'); s.looped?.(true) })
      await page.waitForTimeout(2000)
      const m1 = await metrics(page)
      const muts = await stop()
      report.moves[`${label}${drawerOpen ? ' · drawer' : ''}`] = {
        mutationsPerS: Math.round(muts / 2),
        layoutsPerS: +((m1.LayoutCount - m0.LayoutCount) / 2).toFixed(1),
        styleRecalcsPerS: +((m1.RecalcStyleCount - m0.RecalcStyleCount) / 2).toFixed(1),
      }
      await page.evaluate(() => window.__studio.looped?.(false))
    }
    if (drawerOpen) await toggle(page, 'Lab')
  }
  await page.close()

  for (const k of ['1024x768', '1366x768', '1920x1080', '2560x1080']) assert(report.sizes[k]?.controls > 0, 'no controls at ' + k)
  assert.equal(Object.keys(report.moves).length, 6, 'six move readings')
  assert.deepEqual(errors, [], 'page errors')
  fs.writeFileSync(path.join(outDir, 'studio-ui.json'), JSON.stringify(report, null, 2))
  console.log('studio-ui baseline ->', path.join(outDir, 'studio-ui.json'))
  for (const [k, v] of Object.entries(report.moves)) console.log(' ', k, JSON.stringify(v))
} finally {
  await browser.close()
  await server.close()
}
process.exit(0)
