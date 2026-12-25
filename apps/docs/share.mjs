// The picture a shared link to the docs shows, public/share-<en|vi>.jpg, 1200 x 630: the name, one line, and the Studio
// itself. Run it again after changing the words or the front page's pictures (needs the packages of the root and Chrome):
//   node apps/docs/share.mjs
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { MEDIA } from './front.mjs'

const file = (path) => new URL(path, import.meta.url).pathname
const inline = (path, type) => `data:${type};base64,${readFileSync(path).toString('base64')}`
const WORDS = {
  en: ['Documentation', 'Characters, motion, combat effects and sound, in the browser.'],
  vi: ['Tài liệu', 'Nhân vật, hoạt ảnh, hiệu ứng chiến đấu và âm thanh, ngay trong trình duyệt.'],
}
const font = (set) => `@font-face { font-family: Geist; font-weight: 100 900; src: url(${inline(file(`node_modules/@fontsource-variable/geist/files/geist-${set}-wght-normal.woff2`), 'font/woff2')}); unicode-range: ${set === 'latin' ? 'U+0000-00FF, U+0131, U+2000-206F' : 'U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB'} }`
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] })
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  for (const [lang, [title, line]] of Object.entries(WORDS)) {
    await page.setContent(`<!doctype html><html lang="${lang}"><style>
      ${font('latin')} ${font('vietnamese')}
      body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #fff; color: #0a0a0a; font-family: Geist, sans-serif; position: relative }
      div { position: absolute; left: 72px; top: 72px; bottom: 72px; width: 400px; display: flex; flex-direction: column }
      b { display: flex; align-items: center; gap: 14px; font-size: 30px; font-weight: 600; letter-spacing: -0.02em } b img { width: 44px; height: 44px; filter: grayscale(1) }
      h1 { margin: auto 0 20px; font-size: 62px; line-height: 1.05; font-weight: 650; letter-spacing: -0.045em } p { margin: 0; font-size: 27px; line-height: 1.4; color: #525252 }
      .screen { position: absolute; left: 540px; top: 72px; height: 640px; width: 1024px; border-radius: 14px; border: 1px solid #e5e5e5; box-shadow: 0 30px 80px #0003 }
    </style><div><b><img src="${inline(file('public/favicon.svg'), 'image/svg+xml')}">AAA Studio</b><h1>${title}</h1><p>${line}</p></div>
    <img class="screen" src="${inline(join(MEDIA, `man-khung-${lang}-light.jpg`), 'image/jpeg')}"></html>`)
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: file(`public/share-${lang}.jpg`), type: 'jpeg', quality: 86 })
  }
} finally {
  await browser.close()
}
