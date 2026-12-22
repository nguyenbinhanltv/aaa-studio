// Studio v3 F2 (v2 L8): the key table of docs/studio/guide.md, made from the guide card in English, which is made from the command
// table (apps/studio/guide.ts). One source, so the card and the document cannot drift apart.
//   node tools/studio/keys-doc.mjs <buildDir>           compare: exit 1 and print both when docs/studio/guide.md differs
//   node tools/studio/keys-doc.mjs <buildDir> --write   write the table between the two markers of docs/studio/guide.md
// Headless Chrome, muted, on a preview server of the build (port 14264). The table sits between
// "<!-- keys:start -->" and "<!-- keys:end -->". tests/studio-ui.mjs part `keyboard` runs the comparison too.
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import { demoURL } from '../../tests/lib/demo-url.mjs'

export const DOC = 'docs/studio/guide.md'
const START = '<!-- keys:start -->', END = '<!-- keys:end -->'

/** The guide's key sections as markdown table lines (the page has the Studio loaded; the guide is closed after). */
export async function guideTable(page) {
  await page.evaluate(() => window.__studio.commands.run('guide.toggle'))
  await page.waitForSelector('[data-dialog="guide"]', { state: 'visible' })
  const rows = await page.evaluate(() =>
    [...document.querySelectorAll('[data-dialog="guide"] section[data-src="keymap"]')].flatMap((s) => {
      const group = s.querySelector('h3').textContent
      return [...s.querySelectorAll('dt')].map((dt) => [dt.dataset.key, dt.nextElementSibling.textContent, group])
    }),
  )
  await page.evaluate(() => window.__studio.commands.run('guide.close'))
  const cell = (t) => t.replace(/\|/g, '\\|')
  return ['| Key | What it does | Group |', '|---|---|---|', ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)]
}

/** The table docs/studio/guide.md has now, as lines; null without the markers. */
export function docTable(file = DOC) {
  const s = fs.readFileSync(file, 'utf8')
  const a = s.indexOf(START), b = s.indexOf(END)
  if (a < 0 || b < a) return null
  return s.slice(a + START.length, b).trim().split('\n')
}

function writeTable(lines, file = DOC) {
  const s = fs.readFileSync(file, 'utf8')
  const a = s.indexOf(START), b = s.indexOf(END)
  if (a < 0 || b < a) throw new Error(`${file} has no ${START} … ${END}`)
  fs.writeFileSync(file, s.slice(0, a + START.length) + '\n' + lines.join('\n') + '\n' + s.slice(b))
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.argv[2]
  if (!dir || !fs.existsSync(dir + '/index.html')) {
    console.error('usage: node tools/studio/keys-doc.mjs <buildDir> [--write]')
    process.exit(2)
  }
  await import('../../tests/lib/vietnamese.mjs') // for studioLang
  const { chromium } = await import('playwright-core')
  const { preview } = await import('vite')
  const server = await preview({ build: { outDir: dir }, preview: { host: '127.0.0.1', port: 14264 } })
  const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
  let code = 0
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, studioLang: 'en' })
    await page.goto(demoURL(server.resolvedUrls.local[0]))
    await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
    await page.waitForFunction(() => window.__studio)
    await page.waitForTimeout(500)
    const want = await guideTable(page)
    if (process.argv.includes('--write')) {
      writeTable(want)
      console.log(`keys-doc: ${want.length - 2} rows written to ${DOC}`)
    } else {
      const have = docTable()
      if (JSON.stringify(have) === JSON.stringify(want)) console.log(`keys-doc: ${DOC} matches the guide (${want.length - 2} rows)`)
      else {
        code = 1
        console.log(`keys-doc: ${DOC} differs from the guide; run with --write\n--- ${DOC}\n${(have ?? ['(no markers)']).join('\n')}\n--- guide\n${want.join('\n')}`)
      }
    }
  } finally {
    await browser.close()
    await server.close()
  }
  process.exit(code)
}
