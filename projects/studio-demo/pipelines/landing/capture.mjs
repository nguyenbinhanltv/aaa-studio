// The front page's pictures (docs/planning/landing.md): opens the Studio headless and muted, holds each work of
// apps/landing/works.json on its frame and writes apps/landing/media/. Needs HIYUKI.glb, Chrome and ffmpeg.
//   node projects/studio-demo/pipelines/landing/capture.mjs <build> [id ...]   every picture, or only those named
// A work is a still (<id>.jpg, the frame `at`) and, with `seconds`, a silent loop (<id>.mp4) that starts at `from`.
// `crop` is [x, y, width, height] as parts of the stage (of the window for a screen). A screen is the Studio itself, in both
// languages and both themes (man-<id>-<en|vi>-<light|dark>.jpg); `press` first clicks the element of that selector. Look at every picture afterwards: no construct, no Tạ Hồi Yến, none of
// the reference effects.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright-core'

const [build, ...only] = process.argv.slice(2)
if (!build || !existsSync(join(build, 'editor.html'))) {
  console.error('usage: node projects/studio-demo/pipelines/landing/capture.mjs <build> [id ...]   (a vite build)')
  process.exit(2)
}
const page0 = resolve(import.meta.dirname, '../../../../apps/landing')
const media = join(page0, 'media')
const list = JSON.parse(readFileSync(join(page0, 'works.json'), 'utf8'))
const wanted = (w) => !only.length || only.includes(w.id)
const tmp = mkdtempSync(join(realpathSync(tmpdir()), 'landing-')) // the real path: the local store refuses a linked one
process.env.AAA_HOME = join(tmp, 'home')
process.env.STUDIO_NOTES_DIR = join(tmp, 'notes')
const { preview } = await import('vite')
const server = await preview({ build: { outDir: build }, preview: { host: '127.0.0.1', port: 26000 + (process.pid % 900) } })
const base = server.resolvedUrls.local[0] + '?project=studio-demo&'
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', args: ['--mute-audio'] })
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] })
mkdirSync(media, { recursive: true })

async function open(query, size, colorScheme, lang = 'en') {
  const page = await browser.newPage({ viewport: size, colorScheme })
  await page.addInitScript((lang) => localStorage.setItem('aaa_studio_lang_v1', lang), lang)
  page.on('pageerror', (e) => console.error('page error: ' + e.message))
  await page.goto(base + query)
  await page.waitForFunction(() => window.__studio?.vfx, null, { timeout: 60000 })
  await page.evaluate(() => window.__studio.ready)
  await page.waitForTimeout(1500)
  return page
}
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))

try {
  for (const w of [...list.works, ...list.moves].filter(wanted)) {
    const query = w.room ? `${list.room}${w.room}&clip=lib:${w.room}&src=lib:${w.room}&t=${w.at}` : `${list.clip}${w.clip}&t=${w.at}${w.shot ? '&shot=' + w.shot : ''}${w.cam ? '&cam=' + w.cam : ''}`
    const page = await open(query, { width: 1300, height: 860 }, 'dark')
    await page.evaluate(() => window.__studio.commands.run('panels.toggle'))
    // Only the 3D picture: whatever floats over it stays out.
    await page.addStyleTag({ content: 'body *:not(canvas):not(:has(canvas)) { visibility: hidden !important }' })
    await page.waitForTimeout(700)
    const canvas = page.locator(w.room ? 'canvas.vx-view' : '#field')
    const box = await canvas.boundingBox()
    const [x, y, width, height] = w.crop ?? [0, 0, 1, 1]
    const clip = { x: box.x + x * box.width, y: box.y + y * box.height, width: width * box.width, height: height * box.height }
    const shoot = async (t, path) => {
      await page.evaluate((t) => window.__studio.tl.seek(t), t)
      await frame(page)
      await page.screenshot({ type: 'png', path, clip })
    }
    const dir = join(tmp, w.id)
    mkdirSync(dir)
    await shoot(w.at, join(dir, 'still.png'))
    ffmpeg('-i', join(dir, 'still.png'), '-vf', 'scale=720:-2:flags=lanczos', '-q:v', '5', join(media, w.id + '.jpg'))
    if (w.seconds) {
      const fps = w.fps ?? 20
      const n = Math.round(w.seconds * fps)
      for (let i = 0; i < n; i++) await shoot(w.from + i / fps, join(dir, i + '.png'))
      ffmpeg('-framerate', String(fps), '-i', join(dir, '%d.png'), '-vf', 'scale=720:-2:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-crf', '28', '-preset', 'slow', '-movflags', '+faststart', join(media, w.id + '.mp4'))
    }
    console.log(w.id)
    await page.close()
  }
  for (const s of list.screens.filter(wanted))
    for (const [lang, theme] of [['en', 'light'], ['en', 'dark'], ['vi', 'light'], ['vi', 'dark']]) {
      const page = await open(s.query, { width: 1440, height: 900 }, theme, lang)
      if (s.press) await page.locator(s.press).first().click()
      await page.waitForTimeout(2000)
      const [x, y, width, height] = s.crop ?? [0, 0, 1, 1]
      const png = join(tmp, `${s.id}-${lang}-${theme}.png`)
      await page.screenshot({ path: png, clip: { x: x * 1440, y: y * 900, width: width * 1440, height: height * 900 } })
      ffmpeg('-i', png, '-vf', 'scale=1280:-2:flags=lanczos', '-q:v', '5', join(media, `man-${s.id}-${lang}-${theme}.jpg`))
      console.log(s.id, lang, theme)
      await page.close()
    }
} finally {
  await browser.close()
  await server.close()
  rmSync(tmp, { recursive: true, force: true })
}
