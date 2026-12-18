// The studio's measuring tools (STUDIO_PLAN.md): cost per move, rig inspector, motion lab, gameplay ticks,
// shader lab and replay. Headless and muted; numbers go to <outDir>/studio-lab.json.
//   node tests/studio-lab.mjs [outDir] [part...]      (default dist; parts: perf rig motion ticks shader replay)
// Notes go to a temporary folder: the user's own (notes/studio) are never opened.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const outDir = process.argv[2] || process.env.DIST || 'dist'
const only = process.argv.slice(3)
const want = (part) => !only.length || only.includes(part)
const notesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-notes-'))
process.env.STUDIO_NOTES_DIR = notesDir // before Vite reads its config
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14207 } })
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
const base = server.resolvedUrls.local[0]
const errors = []
const report = {}
const t0 = Date.now()
const say = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s]`, ...a)

try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('response', (r) => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()) })
  await page.goto(base + 'studio')
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio && window.__fox?.studio, null, { timeout: 30000 })
  await page.waitForTimeout(1500)
  const wait = (ms) => page.waitForTimeout(ms)
  const choose = async (id) => { await page.evaluate((id) => window.__studio.choose(id), id); await wait(900) }
  const tabs = await page.$$eval('#studio [data-tab]', (n) => n.map((t) => t.dataset.tab))

  // ---- Loop 2: cost per move ----
  if (want('perf')) {
    assert(tabs.includes('Hiệu năng'), 'no cost drawer: ' + tabs)
    report.perf = {}
    for (const id of ['rin', 'qing']) {
      await choose(id)
      // The first pass may meet a program the warm-up missed; the second must not.
      const first = await page.evaluate(() => window.__studio.perf.all())
      const second = await page.evaluate(() => window.__studio.perf.all())
      say(id, first.length, 'moves measured twice')
      assert(first.length >= 5 && second.length === first.length, `${id}: ${first.length} / ${second.length} records`)
      for (const c of [...first, ...second]) {
        assert(c.frames >= 10, `${c.label}: only ${c.frames} frames`)
        assert(c.calls.max > 0 && c.triangles.max > 0, `${c.label}: nothing drawn`)
      }
      const compiled = second.filter((c) => c.programs > 0).map((c) => `${c.label} +${c.programs}`)
      assert.deepEqual(compiled, [], `${id}: shader programs linked during a move on the second pass`)
      report.perf[id] = second.map((c) => ({ label: c.label, s: c.seconds, p95: c.ms.p95, max: c.ms.max, slow: c.slow, calls: c.calls.max, tris: c.triangles.max, firstPassPrograms: first.find((f) => f.label === c.label)?.programs ?? null }))
    }
    // The drawer shows the live numbers and one row per record.
    await page.click('#studio [data-tab="Hiệu năng"]')
    await wait(600)
    const drawer = await page.evaluate(() => ({ live: document.querySelectorAll('#studio .lab-now dd').length, rows: document.querySelectorAll('#studio .lab-table tr').length }))
    assert(drawer.live === 7 && drawer.rows > 10, 'cost drawer ' + JSON.stringify(drawer))
    await page.click('#studio [data-tab="Hiệu năng"]')
  }

  assert.deepEqual(errors, [])
  fs.writeFileSync(path.join(outDir, 'studio-lab.json'), JSON.stringify(report, null, 1))
  say('studio-lab passed:', Object.keys(report).join(', '), '->', path.join(outDir, 'studio-lab.json'))
} finally {
  await browser.close()
  await server.close()
  fs.rmSync(notesDir, { recursive: true, force: true })
}
process.exit(0)
