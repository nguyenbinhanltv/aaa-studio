// The pictures of the Studio's screens on the docs site (docs/development/docs-site.md): opens the Studio headless and
// muted, takes each screen in both languages and both themes, and writes apps/docs/media/man-<id>-<en|vi>-<light|dark>.jpg.
// Needs HIYUKI.glb, Chrome and ffmpeg.
//   node projects/studio-demo/pipelines/docs-screens/capture.mjs <build> [id ...]   every screen, or only those named
// apps/docs/src/shots.ts says which name a page calls a screen by. `crop` is [x, y, width, height] as parts of the window;
// `press` first clicks the element of that selector. Look at every picture afterwards: no construct, no Tạ Hồi Yến, none
// of the reference effects. Then make the pictures of a shared link again: node apps/docs/share.mjs
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright-core'

const SCREENS = [
  { id: 'khung', query: 'ws=animation&item=hiyuki&clip=Hiyuki_Moon&t=1.6&dock=timeline' },
  { id: 'nhan-vat', query: 'ws=character&item=hiyuki&shot=portrait', crop: [0.2, 0.05, 0.8, 0.8] },
  { id: 'xuong', query: 'ws=charakuru&item=hiyuki' },
  { id: 'hoat-anh', query: 'ws=animation&item=hiyuki&clip=Hiyuki_Rose&t=2.45' },
  { id: 'ky-nang', query: 'ws=vfx&item=hiyuki&clip=Hiyuki_Jade&t=10.5' },
  { id: 'sfx', query: 'ws=sfx&item=hiyuki', press: '[data-sfx$=sfx_parry_clang]' },
  { id: 'vfx', query: 'ws=library&item=hiyuki&room=wyrm&clip=lib:wyrm&src=lib:wyrm&t=2.2' },
]

const [build, ...only] = process.argv.slice(2)
const unknown = only.filter((id) => !SCREENS.some((s) => s.id === id))
if (!build || !existsSync(join(build, 'editor.html')) || unknown.length) {
  console.error('usage: node projects/studio-demo/pipelines/docs-screens/capture.mjs <build> [id ...]   (a vite build; ' + SCREENS.map((s) => s.id).join(', ') + ')')
  process.exit(2)
}
const media = resolve(import.meta.dirname, '../../../../apps/docs/media')
const tmp = mkdtempSync(join(realpathSync(tmpdir()), 'docs-screens-')) // the real path: the local store refuses a linked one
process.env.AAA_HOME = join(tmp, 'home')
process.env.STUDIO_NOTES_DIR = join(tmp, 'notes')
const { preview } = await import('vite')
const server = await preview({ build: { outDir: build }, preview: { host: '127.0.0.1', port: 26000 + (process.pid % 900) } })
const base = server.resolvedUrls.local[0] + '?project=studio-demo&'
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', args: ['--mute-audio'] })
mkdirSync(media, { recursive: true })

async function open(query, size, colorScheme, lang) {
  const page = await browser.newPage({ viewport: size, colorScheme })
  await page.addInitScript((lang) => localStorage.setItem('aaa_studio_lang_v1', lang), lang)
  page.on('pageerror', (e) => console.error('page error: ' + e.message))
  await page.goto(base + query)
  await page.waitForFunction(() => window.__studio?.vfx, null, { timeout: 60000 })
  await page.evaluate(() => window.__studio.ready)
  await page.waitForTimeout(1500)
  return page
}

try {
  for (const s of SCREENS.filter((s) => !only.length || only.includes(s.id)))
    for (const [lang, theme] of [['en', 'light'], ['en', 'dark'], ['vi', 'light'], ['vi', 'dark']]) {
      const page = await open(s.query, { width: 1440, height: 900 }, theme, lang)
      if (s.press) await page.locator(s.press).first().click()
      await page.waitForTimeout(2000)
      const [x, y, width, height] = s.crop ?? [0, 0, 1, 1]
      const png = join(tmp, `${s.id}-${lang}-${theme}.png`)
      await page.screenshot({ path: png, clip: { x: x * 1440, y: y * 900, width: width * 1440, height: height * 900 } })
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', png, '-vf', 'scale=1280:-2:flags=lanczos', '-q:v', '5', join(media, `man-${s.id}-${lang}-${theme}.jpg`)], { stdio: ['ignore', 'inherit', 'inherit'] })
      console.log(s.id, lang, theme)
      await page.close()
    }
} finally {
  await browser.close()
  await server.close()
  rmSync(tmp, { recursive: true, force: true })
}
