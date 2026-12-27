// Numbered sheets of the Motion library, to look at or to send: each entry on the grey figure, at the moment its card shows.
//   node tools/motion/sheet.mjs <out.jpg>                       the first 24 poses, seen from the front aside
//   node tools/motion/sheet.mjs <out.jpg> --from 25 --to 40     others of them; a number stays with its entry
//   node tools/motion/sheet.mjs <out.jpg> --ids wall-1,seiza-1 --views 0,40,90
// --shelf base|poses   --on figure|stiff|robe|small|coat   --size 300x400   --cols 6   --lang en|vi
// It needs Chrome, writes only <out.jpg>, and draws no character of a project.
import { build } from 'esbuild'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright-core'

const MOST = 24
const { values: v, positionals } = parseArgs({
  allowPositionals: true,
  options: Object.fromEntries(Object.entries({ shelf: 'poses', ids: '', from: '1', to: '', on: 'figure', views: '35', size: '300x400', cols: '6', lang: 'en' }).map(([name, normal]) => [name, { type: 'string', default: normal }])),
})
const out = positionals[0]
const [w, h] = v.size.split('x').map(Number)
const from = Number(v.from)
const asked = { shelf: v.shelf, ids: v.ids.split(',').filter(Boolean), from, to: v.to ? Number(v.to) : from + MOST - 1, on: v.on, views: v.views.split(',').map(Number), w, h, cols: Number(v.cols), lang: v.lang }
const wrong =
  (!out && 'where to?') ||
  (![w, h, asked.cols, from, asked.to].every((n) => n > 0) && 'a size is WxH, and --cols, --from and --to are numbers from 1') ||
  (!asked.views.every(Number.isFinite) && '--views takes degrees: 0,40,90') ||
  (!['base', 'poses'].includes(v.shelf) && '--shelf is base or poses') ||
  (!['en', 'vi'].includes(v.lang) && '--lang is en or vi') ||
  ((asked.ids.length || asked.to - from + 1) > MOST && `a sheet has at most ${MOST} entries, or nobody looks at them all`)
if (wrong) {
  console.error(`[motion-sheet] ${wrong}`)
  process.exit(1)
}
const page = await build({ entryPoints: [fileURLToPath(new URL('./sheet-page.ts', import.meta.url))], bundle: true, format: 'iife', write: false, logLevel: 'error' })
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', args: ['--mute-audio'] })
try {
  const tab = await browser.newPage()
  await tab.setContent('<body></body>')
  await tab.addScriptTag({ content: page.outputFiles[0].text })
  const { picture, drawn } = await tab.evaluate((asked) => window.draw(asked), asked)
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, Buffer.from(picture.split(',')[1], 'base64'))
  console.log(`[motion-sheet] ${drawn} entries in ${out}`)
} finally {
  await browser.close()
}
