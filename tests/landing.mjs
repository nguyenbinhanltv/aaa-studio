// The site's front page (docs/planning/landing.md), apps/landing/. Headless and muted. It builds the page itself and puts it
// before the Studio of <build>, as the site has them: `/` and `/vi` are the page, everything else is the Studio.
//   node tests/landing.mjs <build> [list|dev|page|loops|links]   every part, or one
//   list    page.html says the same as works.json in both languages, and every picture and loop is there
//   dev     on its development server too (VITE_FRONT_ONLY=1, no build read) `/` has its styles, pictures and script
//   page    an address for each language and nothing of the other there, first screen, widths, bytes, one loop at a time,
//           the button that stops them, reduced motion, both languages and both themes with axe, English without
//           scripts; without HIYUKI's model her pictures say so before they open an empty stage, and an effect's opens
//   loops   no loop flashes more than three times in a second, its restart counted
//   links   a picture opens the Studio on the frame just seen, held: a clip, a room (skipped without HIYUKI.glb), and
//           what a visitor without the model sees
import { temporary } from './lib/tmp.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { buildDir, launch } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/landing.mjs <build> [list|dev|page|loops|links]', true)
const part = process.argv[3]
const does = (name) => !part || part === name
const folder = 'apps/landing/'
const html = fs.readFileSync(folder + 'page.html', 'utf8')
const works = JSON.parse(fs.readFileSync(folder + 'works.json', 'utf8'))
const media = (f) => folder + 'media/' + f

if (does('list')) {
  const links = new Map([...html.matchAll(/<a class="tile[^"]*" href="([^"]+)"(?: data-from="([^"]+)")?[^>]*>\s*<img src="media\/([\w-]+)\.jpg"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [m[3], m]))
  assert.deepEqual([...links.keys()].sort(), works.works.map((w) => w.id).sort(), 'the wall and works.json name other works')
  const moves = new Map([...html.matchAll(/data-move="([\w-]+)" data-from="([^"]+)" data-href="([^"]+)"[^>]*><span data-l="en">([^<]+)<\/span><span data-l="vi">([^<]+)</g)].map((m) => [m[1], m]))
  assert.deepEqual([...moves.keys()], works.moves.map((w) => w.id))
  const check = (w, href, from, name, en) => {
    const q = new URLSearchParams(href.replaceAll('&amp;', '&').slice(2))
    assert.equal(q.get('project'), 'studio-demo', w.id)
    assert.equal(q.get('clip'), w.room ? 'lib:' + w.room : w.clip, w.id + ' opens another clip')
    assert.equal(q.get('room'), w.room ?? null, w.id)
    assert.equal(Number(q.get('t')), w.at, w.id + ' opens another time than its picture')
    assert.equal(q.get('shot'), w.shot ?? null, w.id)
    assert.equal(from === undefined ? undefined : Number(from), w.from, w.id + ' starts its loop elsewhere')
    assert.deepEqual([name, en], [w.name, w.en])
    assert(fs.existsSync(media(w.id + '.jpg')), w.id + ' has no picture')
    assert.equal(fs.existsSync(media(w.id + '.mp4')), !!w.seconds, w.id + ': loop')
    if (w.seconds) assert(w.at >= w.from && w.at <= w.from + w.seconds, w.id + ': its picture is outside its loop')
  }
  for (const w of works.works) {
    const [, vi, en] = /<span>(?:<b lang="vi">)?([^<]+)(?:<\/b> <small data-l="en">([^<]+)<\/small>)?<\/span>/.exec(links.get(w.id)[4])
    check(w, links.get(w.id)[1], links.get(w.id)[2], vi, en)
  }
  // Every text has its other language beside it; page.html is what tools/front-page.ts makes the two pages of.
  const said = (l) => [...html.matchAll(new RegExp(`<(\\w+) data-l="${l}"`, 'g'))].filter((m) => m[1] !== 'small').length
  assert.equal(said('en'), said('vi'), 'a text stands in one language only')
  for (const w of works.moves) check(w, moves.get(w.id)[3], moves.get(w.id)[2], moves.get(w.id)[5], moves.get(w.id)[4])
  const shots = works.screens.flatMap((s) => ['en', 'vi'].flatMap((l) => ['light', 'dark'].map((t) => `man-${s.id}-${l}-${t}.jpg`)))
  for (const f of shots) assert(fs.existsSync(media(f)) && html.includes('media/' + f), f)
  const known = new Set([...works.works, ...works.moves].flatMap((w) => [w.id + '.jpg', w.id + '.mp4']).concat(shots))
  assert.deepEqual(fs.readdirSync(folder + 'media').filter((f) => !known.has(f)), [], 'media/ holds files no work names')
  console.log('list ok:', links.size, 'works,', moves.size, 'moves,', works.screens.length, 'screens')
}
if (part === 'list') process.exit(0)

process.env.AAA_HOME = temporary('landing-home-').path
process.env.STUDIO_NOTES_DIR = temporary('landing-notes-').path
const { build, createServer, preview } = await import('vite')
// The configuration reads it when a server or a build begins; the Studio's own server must not see it.
const alone = async (begin) => {
  process.env.VITE_FRONT_ONLY = '1'
  try {
    return await begin()
  } finally {
    delete process.env.VITE_FRONT_ONLY
  }
}

if (does('dev')) {
  const dev = await alone(() => createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 14331 } }))
  await dev.listen()
  const browser = await launch()
  try {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, studioLang: 'en' })).newPage()
    const lost = []
    // A file that is not there comes back as a page: Vite's answer to an address it does not know.
    page.on('response', (r) => {
      const { pathname } = new URL(r.url())
      if (r.status() >= 400 || (/\.\w+$/.test(pathname) && /text\/html/.test(r.headers()['content-type'] ?? ''))) lost.push(r.status() + ' ' + pathname)
    })
    await page.goto(dev.resolvedUrls.local[0])
    assert.deepEqual(lost, [], 'files the front page asks for and does not get in development')
    await page.evaluate(() => document.querySelectorAll('img').forEach((i) => (i.loading = 'eager')))
    await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 20000 })
    assert.deepEqual(lost, [], 'and further down')
    assert.equal(await page.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).length), 0, 'broken pictures')
    assert.match(await page.evaluate(() => getComputedStyle(document.body).fontFamily), /Be Vietnam Pro/, 'its styles')
    await page.locator('.tile:has(img[src*="long-an"])').hover()
    await page.waitForSelector('.tile.playing video[src*="long-an"]', { timeout: 10000 }) // its script runs
    await page.goto(dev.resolvedUrls.local[0] + 'vi')
    assert.deepEqual([await page.evaluate(() => document.documentElement.lang), await page.textContent('.mid .go'), lost], ['vi', 'Vào Studio', []])
    console.log('dev ok:', await page.evaluate(() => document.images.length), 'pictures')
  } finally {
    await browser.close()
    await dev.close()
  }
}
if (part === 'dev') process.exit(0)

const front = temporary('landing-build-').path
await alone(() => build({ logLevel: 'error', build: { outDir: front, emptyOutDir: true } }))
const { opensStudio } = await import('../tools/project-route.ts')
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', jpg: 'image/jpeg', mp4: 'video/mp4', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' }
/** What the site's ingress does (k8s/ingress.yaml, apps/host/server.ts): the page's own addresses come from its build. */
const site = {
  name: 'front-page', enforce: 'pre',
  configurePreviewServer: (server) => void server.middlewares.use((req, res, next) => {
    const { pathname, search } = new URL(req.originalUrl, 'http://x')
    const file = ['/', '/index.html'].includes(pathname) && !opensStudio(search) ? 'index.html' : pathname === '/vi' ? 'vi.html' : /^\/landing\/[\w.-]+$/.test(pathname) ? pathname.slice(1) : undefined
    if (!file || !fs.existsSync(path.join(front, file))) return next()
    const data = fs.readFileSync(path.join(front, file)), [, from, to] = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '') ?? []
    const last = to ? Math.min(+to, data.length - 1) : data.length - 1
    res.setHeader('Content-Type', TYPES[path.extname(file).slice(1)]).setHeader('Accept-Ranges', 'bytes')
    if (/html|js|css$/.test(file)) return void res.setHeader('Content-Encoding', 'gzip').end(gzipSync(data)) // as the site sends them
    if (from === undefined) return void res.end(data)
    res.writeHead(206, { 'Content-Range': `bytes ${from}-${last}/${data.length}` }).end(data.subarray(+from, last + 1))
  }),
}
const server = await preview({ plugins: [site], build: { outDir }, preview: { host: '127.0.0.1', port: Number(process.env.LANDING_PORT) || 14330 } })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const errors = []
async function open(url = base, { lang, ...options } = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'light', studioLang: lang ?? null, ...options })
  const page = await context.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  // A picture's file taken away on purpose is no error of the page's own.
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text()))
  await page.goto(url)
  return page
}
const playing = (page) => page.evaluate(() => [...document.querySelectorAll('video')].filter((v) => !v.paused).map((v) => v.getAttribute('src').replace(/^.*\/([\w-]+)-[\w-]{8}\.mp4$/, '$1')))

try {
  if (does('page')) {
    // Addresses: the front page at `/` alone; everything else as before.
    // Words another site adds to a link stay on it.
    const texts = {}
    for (const [p, front] of [['', true], ['index.html', true], ['vi', true], ['?fbclid=x', true], ['?utm_source=chatgpt.com', true], ['vi?fbclid=x', true], ['studio', false], ['studio/', false], ['?item=hiyuki', false], ['?project=none', false], ['?practice', false], ['?model=x', false], ['?manage', false], ['editor.html', null]]) {
      const text = (texts[p] = await (await fetch(base + p)).text())
      assert.equal(text.includes('class="wall"'), front === true, '/' + p)
      assert.equal(text.includes('id="create-project"'), front === false, '/' + p)
    }
    assert.deepEqual([texts['?fbclid=x'] === texts[''], texts['vi?fbclid=x'] === texts.vi], [true, true])
    // One language a page: its own words, title and screens, a link to the other, no mark left of how it was made.
    const inner = (l) => [...html.matchAll(new RegExp(`<(\\w+)[^>]* data-l="${l}"[^>]*>([^<]{12,})</\\1>`, 'g'))].map((m) => m[2])
    for (const [l, other, p, to] of [['en', 'vi', '', '/vi'], ['vi', 'en', 'vi', '/']]) {
      const text = texts[p]
      assert(text.includes(`<html data-site lang="${l}">`), l)
      assert(inner(l).length > 20 && inner(l).every((w) => text.includes(w)), l + ' misses its own words')
      assert.deepEqual(inner(other).filter((w) => text.includes(w)), [], `${l} holds words in ${other}`)
      assert.doesNotMatch(text, /data-l=|data-vi=|rel="canonical"/, l)
      assert.equal(text.match(/<title>/g).length + text.match(/name="description"/g).length, 2)
      assert.equal(text.match(new RegExp(`<a [^>]*data-page-lang[^>]*href="${to}" hreflang="${other}"`, 'g')).length, 1, l)
    }

    // Its theme is there before the first thing is painted: the computer's, or the one chosen before.
    for (const colorScheme of ['light', 'dark'])
      for (const kept of [null, colorScheme === 'light' ? 'dark' : 'light']) {
        const context = await browser.newContext({ colorScheme })
        await context.addInitScript((kept) => {
          if (kept) localStorage.setItem('aaa_studio_theme_v1', kept)
          new MutationObserver((_, o) => document.body && (o.disconnect(), (window.__atBody = document.documentElement.dataset.theme ?? null))).observe(document, { childList: true, subtree: true })
        }, kept)
        const page = await context.newPage()
        await page.goto(base, { waitUntil: 'domcontentloaded' })
        const want = kept ?? colorScheme
        assert.deepEqual(await page.evaluate(() => [window.__atBody, getComputedStyle(document.documentElement).colorScheme]), [want, want], `computer ${colorScheme}, chose ${kept}`)
        await context.close()
      }

    // The first screen, and what it costs before anyone scrolls.
    const sent = { bytes: 0, urls: [] }
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' })
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('requestfinished', async (r) => {
      const size = await r.sizes().catch(() => null)
      sent.bytes += (size?.responseBodySize ?? 0) + (size?.responseHeadersSize ?? 0)
      sent.urls.push(new URL(r.url()).pathname)
    })
    await page.goto(base + 'vi')
    await page.waitForTimeout(3000)
    const kb = Math.round(sent.bytes / 1024)
    assert(!sent.urls.some((u) => /three|webgl|\.glb|studio-[\w-]{8}\.js|boot-/.test(u)), 'the front page loads the Studio: ' + sent.urls)
    assert(kb < 900, kb + ' KB before scrolling')
    const first = await page.evaluate(() => {
      const inside = (e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth }
      const shown = (e) => { const r = e.getBoundingClientRect(); return (Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / r.height >= 0.6 }
      return { head: [...document.querySelectorAll('.mid h1, .mid p, .mid .go')].filter((e) => e.checkVisibility()).map(inside), tiles: [...document.querySelectorAll('.tile')].filter(shown).length, fonts: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replaceAll('"', '')) }
    })
    assert.deepEqual(first.head, [true, true, true], 'the headline, its line or the button is off the first screen')
    assert(first.tiles >= 6, first.tiles + ' pictures on the first screen')
    assert(first.fonts.includes('Phudu') && first.fonts.includes('Be Vietnam Pro'), 'fonts: ' + first.fonts)

    // One loop at a time, by itself, under the pointer, by the keyboard; "Dừng hình" stops all of them.
    await page.waitForFunction(() => document.querySelector('.playing'), null, { timeout: 8000 })
    assert.equal((await playing(page)).length, 1)
    await page.hover('.tile:has(img[src*="hoa-luan"])')
    await page.waitForTimeout(400)
    assert.deepEqual(await playing(page), ['hoa-luan'])
    await page.waitForTimeout(4500)
    assert.deepEqual(await playing(page), ['hoa-luan'], 'the round took the picture under the pointer away')
    await page.click('#hold')
    await page.waitForTimeout(200)
    assert.deepEqual([await playing(page), await page.textContent('#hold')], [[], 'Cho chạy'])
    await page.waitForTimeout(4500)
    assert.deepEqual(await playing(page), [], 'a picture moves after the button stopped them')
    await page.click('#hold')
    await page.mouse.move(640, 330)
    await page.keyboard.press('Tab')
    for (let i = 0; i < 8 && !(await page.evaluate(() => document.activeElement?.matches('.tile'))); i++) await page.keyboard.press('Tab')
    for (let i = 0; i < 3 && !(await playing(page)).length; i++) { await page.keyboard.press('Tab'); await page.waitForTimeout(300) }
    assert.equal((await playing(page)).length, 1, 'the keyboard plays no picture')

    // The portrait's groups and the seven workspaces.
    await page.locator('[data-move="kiem"]').scrollIntoViewIfNeeded()
    await page.click('[data-move="kiem"]')
    assert.match(await page.getAttribute('#stage', 'href'), /clip=HYK_H1/)
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('[data-move][aria-pressed="true"]')].map((b) => b.dataset.move)), ['kiem'])
    await page.locator('[data-screen="sfx"]').scrollIntoViewIfNeeded()
    await page.hover('[data-screen="sfx"]')
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('[data-shown]:not([hidden])')].map((s) => s.dataset.shown)), ['sfx'])
    assert.equal(await page.locator('#rooms a').count(), 7)

    // Both themes, whole page, no serious finding; the button changes the theme for the project list too.
    const axe = createRequire(import.meta.url).resolve('axe-core')
    const english = await open(base, { lang: 'en' })
    for (const p of [page, english]) await p.addScriptTag({ path: axe })
    for (const [lang, theme, shown] of [['en', 'light', english], ['en', 'dark', english], ['vi', 'light', page], ['vi', 'dark', page]]) {
      assert.equal(await shown.evaluate((t) => { document.documentElement.dataset.theme = t; return document.documentElement.lang }, theme), lang)
      await shown.waitForTimeout(300)
      const bad = await shown.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations.flatMap((v) => v.nodes.map((n) => v.id + ' ' + n.target + ' ' + (n.any[0]?.message ?? ''))))
      assert.deepEqual(bad, [], lang + ' ' + theme)
      const shot = await shown.evaluate(() => [...document.querySelectorAll('.shot')].filter((i) => i.checkVisibility()).map((i) => /(en|vi)-(light|dark)/.exec(i.src)[0]))
      assert.deepEqual(shot, [lang + '-' + theme], 'the Studio picture of another language or theme')
    }
    await english.context().close()
    await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; scrollTo(0, 0) })
    await page.click('.bar [data-page-theme]')
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark')
    // Whoever chose Vietnamese gets it at `/` too, but may read the English page from there; the link is the choice, for
    // the Studio as well.
    const where = () => page.evaluate(() => [location.pathname, document.documentElement.lang])
    await page.goto(base)
    await page.waitForURL(base + 'vi')
    await page.goto(base, { referer: base + 'vi' })
    await page.waitForTimeout(500)
    assert.deepEqual(await where(), ['/', 'en'])
    await page.goto(base + 'vi')
    await page.click('.bar [data-page-lang]')
    await page.waitForURL(base)
    await page.reload()
    assert.deepEqual(await where(), ['/', 'en'])
    await page.goto(base + 'vi')
    assert.deepEqual(await where(), ['/vi', 'vi'], 'a Vietnamese address in a browser that chose English')
    await page.goto(base + 'studio')
    assert.deepEqual(await page.evaluate(() => [document.documentElement.dataset.theme, document.documentElement.lang]), ['dark', 'en'])
    await context.close()
    // Straight to the Vietnamese page, as from a search: the Studio speaks it too.
    const found = await open(base + 'vi')
    await found.goto(base + 'studio')
    assert.equal(await found.evaluate(() => document.documentElement.lang), 'vi')
    await found.context().close()

    // Every width: nothing sideways, no words cut, the button and the language in sight.
    const sizes = [[320, 640], [390, 844], [768, 1024], [821, 900], [1024, 700], [1280, 800], [1920, 1080], [2560, 1300]]
    await Promise.all(['en', 'vi'].map(async (lang) => { for (const [width, height] of sizes) {
      const p = await open(base + (lang === 'vi' ? 'vi' : ''), { lang, viewport: { width, height }, reducedMotion: 'reduce' })
      await p.evaluate(() => document.fonts.ready)
      const got = await p.evaluate(() => {
        const cut = [...document.querySelectorAll('h1, h1 span, h2, h3, p, .go, .soft, .tile span, .moves button, #rooms strong, #rooms span, footer a')].filter((e) => e.checkVisibility() && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.textContent.trim().slice(0, 30))
        const over = [...document.querySelectorAll('h1 span, .go, .soft')].filter((e) => e.checkVisibility()).filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth }).map((e) => e.textContent)
        return { side: document.documentElement.scrollWidth - innerWidth, cut, over, button: document.querySelector('.mid .go').getBoundingClientRect().bottom <= innerHeight, language: [...document.querySelectorAll('[data-page-lang]')].some((b) => { const r = b.getBoundingClientRect(); return b.checkVisibility() && r.bottom <= innerHeight && r.height >= 44 }) }
      })
      assert.deepEqual(got, { side: 0, cut: [], over: [], button: true, language: true }, `${lang} ${width} px`)
      // Reduced motion: still until asked.
      if (width === 1280) {
        await p.waitForTimeout(1500)
        assert.deepEqual([await playing(p), await p.textContent('#hold')], [[], lang === 'vi' ? 'Cho chạy' : 'Play pictures'])
        const words = await p.evaluate(() => [document.querySelector('.bar .go').innerText, document.querySelector('.bar [data-page-lang]').textContent, [...document.querySelectorAll('.shot')].find((i) => i.checkVisibility()).alt.slice(0, 10), document.querySelector('.tile small')?.textContent ?? null])
        assert.deepEqual(words, lang === 'vi' ? ['Vào Studio', 'English', 'Màn Hoạt ả', null] : ['Open the Studio', 'Tiếng Việt', 'The Studio', 'Jade Shatter'])
      }
      await p.context().close()
    } }))

    // Without HIYUKI's model (not in Git), lost as a 404 or as a page: her pictures say so and stay; a room's opens.
    for (const [lang, lost] of [['vi', { status: 404, body: '' }], ['en', { status: 200, contentType: 'text/html', body: '<!doctype html>' }]]) {
      const p = await open(base, { lang })
      await p.context().route(/HIYUKI[.]glb/, (r) => r.fulfill(lost))
      const card = p.locator('#without'), tile = p.locator('.tile:has(img[src*="ngoc-liet"])')
      await tile.focus()
      await p.keyboard.press('Enter')
      await card.waitFor({ timeout: 5000 })
      assert.match(await card.innerText(), lang === 'vi' ? /MÁY NÀY CHƯA CÓ HIYUKI|Máy này chưa có HIYUKI/ : /HIYUKI is not on this machine/i)
      assert.match(await card.locator('a').getAttribute('href'), /clip=Hiyuki_Jade/, 'the way on is another picture')
      await p.addScriptTag({ path: axe })
      assert.deepEqual(await p.evaluate(async () => (await window.axe.run('#without', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations.map((v) => v.id)), [])
      await p.keyboard.press('Escape')
      assert.deepEqual([await card.isVisible(), new URL(p.url()).search, await tile.evaluate((e) => e === document.activeElement)], [false, '', true], 'Esc does not go back to the picture')
      await p.locator('.tile:has(img[src*="tu-linh"])').click()
      await p.waitForURL(/room=bloom/, { timeout: 15000 })
      await p.context().close()
    }

    // Without scripts: the pictures, the words and the links.
    const plain = await open(base, { javaScriptEnabled: false })
    assert.equal(await plain.locator('.tile img').count(), works.works.length)
    assert.equal((await plain.locator('.mid .go').innerText()).trim(), 'Open the Studio')
    assert.equal(await plain.isVisible('.bar [data-page-theme]'), false, 'an empty button shows')
    await plain.click('.bar [data-page-lang]')
    assert.equal((await plain.locator('.mid .go').innerText()).trim(), 'Vào Studio')
    assert.equal(await plain.isVisible('#hold'), false)
    await plain.context().close()
    console.log('page ok:', kb, 'KB before scrolling,', first.tiles, 'pictures on the first screen')
  }

  if (does('loops')) {
    // WCAG 2.3.1: a flash is a rise and a fall of a tenth or more of full luminance, the darker below 0.8, over a
    // quarter of the picture. Counted on a small copy of every frame, twice through, so the restart is in it.
    const page = await open(base, { reducedMotion: 'reduce' })
    const found = {}
    for (const w of [...works.works, ...works.moves].filter((w) => w.seconds)) {
      const src = await page.evaluate((id) => [...document.querySelectorAll('video')].map((v) => v.src).find((s) => s.includes('/' + id + '-')), w.id)
      found[w.id] = await page.evaluate(
        async ([src, fps, n]) => {
          const v = document.createElement('video')
          v.muted = true
          v.src = src
          await new Promise((r, e) => { v.onloadeddata = r; v.onerror = e })
          const c = new OffscreenCanvas(32, 20).getContext('2d', { willReadFrequently: true })
          const line = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
          const frames = []
          for (let i = 0; i < n; i++) {
            const seeked = new Promise((r) => (v.onseeked = r))
            v.currentTime = (i + 0.5) / fps
            await seeked
            c.drawImage(v, 0, 0, 32, 20)
            const d = c.getImageData(0, 0, 32, 20).data
            const l = new Float32Array(640)
            for (let k = 0; k < 640; k++) l[k] = 0.2126 * line(d[k * 4] / 255) + 0.7152 * line(d[k * 4 + 1] / 255) + 0.0722 * line(d[k * 4 + 2] / 255)
            frames.push(l)
          }
          const all = [...frames, ...frames]
          // Per point: its turning points; a change is a swing of 0.1 or more from the last one.
          const changes = all.map(() => [0, 0])
          for (let k = 0; k < 640; k++) {
            let low = all[0][k], high = all[0][k], last = 0
            for (let i = 1; i < all.length; i++) {
              const x = all[i][k]
              if (last !== 1 && x - low >= 0.1 && low < 0.8) { changes[i][0]++; last = 1; high = x }
              else if (last !== -1 && high - x >= 0.1 && x < 0.8) { changes[i][1]++; last = -1; low = x }
              low = Math.min(low, x)
              high = Math.max(high, x)
              if (last === 1) low = x
              if (last === -1) high = x
            }
          }
          let worst = 0
          for (let i = 0; i < all.length; i++) {
            let up = 0, down = 0
            for (let j = i; j < Math.min(all.length, i + fps); j++) { up += +(changes[j][0] >= 160); down += +(changes[j][1] >= 160) }
            worst = Math.max(worst, Math.min(up, down))
          }
          return worst
        },
        [src, w.fps ?? 20, Math.round(w.seconds * (w.fps ?? 20))],
      )
    }
    console.log('flashes in the worst second:', JSON.stringify(found))
    for (const [id, n] of Object.entries(found)) assert(n <= 3, id + ' flashes ' + n + ' times in a second')
    await page.context().close()
  }

  if (does('links')) {
    const state = (page) => page.evaluate(() => { const s = window.__studio, a = s.vfx.active(); return { clip: s.tl.clip, t: Number(document.querySelector('[data-cmd="time.goto"]').textContent.match(/[\d.]+/)[0]), stopped: s.tl.stopped, frame: a?.frame, src: a?.id } })
    const ready = async (page) => { await page.waitForFunction(() => window.__studio?.vfx, null, { timeout: 75000 }); await page.evaluate(() => window.__studio.ready) }
    const model = fs.existsSync(path.join(outDir, 'assets/hiyuki/HIYUKI.glb'))
    if (!model) console.log('HIYUKI.glb is not installed: the links to its clips are not opened')
    for (const [id, clip] of [...(model ? [['hong-nguyet', 'Hiyuki_Moon']] : []), ['long-an', 'lib:wyrm']]) {
      const page = await open()
      const w = works.works.find((w) => w.id === id)
      const tile = page.locator(`.tile:has(img[src*="${id}"])`)
      await tile.scrollIntoViewIfNeeded()
      await tile.hover()
      await page.waitForFunction((id) => { const v = document.querySelector(`.tile.playing video[src*="${id}"]`); return v && v.currentTime > 0.3 }, id, { timeout: 8000 })
      await tile.click()
      await page.waitForURL(/project=studio-demo/)
      const asked = Number(new URL(page.url()).searchParams.get('t'))
      assert(asked > w.from + 0.25 && asked <= w.from + w.seconds + 0.05, `${id} asks for ${asked}`)
      await ready(page)
      await page.waitForTimeout(1500)
      const a = await state(page)
      await page.waitForTimeout(700)
      const b = await state(page)
      assert.deepEqual(a, b, id + ' plays on')
      assert.deepEqual([a.clip, a.stopped], [clip, true])
      assert(Math.abs(a.t - asked) < 0.02, `${id}: asked for ${asked}, holds ${a.t}`)
      assert.equal(await page.getByText('Không khôi phục được').count(), 0)
      console.log('link ok:', id, 'asked', asked, 'holds', a.t)
      await page.context().close()
    }
  }
  assert.deepEqual(errors, [])
  console.log('Front page passed')
} finally {
  await browser.close()
  await server.close()
}
