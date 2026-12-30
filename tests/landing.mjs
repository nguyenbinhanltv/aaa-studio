// The site's front page (docs/planning/landing.md), apps/landing/. Headless and muted. It builds the page itself and puts it
// before the Studio of <build>, as the site has them: `/` and `/vi` are the page, everything else is the Studio.
//   node tests/landing.mjs <build> [files|dev|page|plain|widths|story|cuts|hands|still|flashes]
// Every part, or one. The parts share nothing, so they can run side by side. A part goes on after a check that fails and
// says all of them at its end.
//   files    page.html has both languages and no picture, video or sound; the build holds none either, and no model
//   dev      on its development server too (VITE_FRONT_ONLY=1) `/` and `/vi` get every file, the scene's among them
//   page     an address for each language and nothing of the other there, the theme before the first paint, what loads
//            before scrolling and in which order, nothing moves when the story starts, axe, the language that is kept
//   plain    without scripts, without WebGL and with WebGL in software only: every word, no scene, axe, nothing in the console
//   widths   320 to 2560 px, English light and Vietnamese dark, played and still: nothing sideways, nothing cut off, nothing on
//            top of another, words that can be read on the picture
//   story    each chapter at its resting place, on a desktop and on a phone: its picture, its words and no others, words
//            that can be read on the picture, the ruler, what a frame costs there
//   cuts     both sides of every cut: two pictures, the line between them, two sets of words
//   hands    by keyboard: every control on the stage, the pause, the ranges, the strike and what is said of it, the three
//            requests and Undo, the commands copied, a stroke drawn, a lost WebGL context
//   places   the chapter somebody reads stays: a link to it, a reload, the way back, a turned phone, another window, motion
//            switched off, a lost graphics card; a search in the page and a screen reader find words that are cut away
//   still    reduced motion: one picture a chapter and not one frame after them, a new theme, the setting changed
//   flashes  no more than three flashes in a second, dark and light or red, while the page is scrolled and the strike played,
//            on a desktop and on a phone, and what the dearest frame of all these costs
// `story` and `cuts` have the scene drawn by software (?scene in the address allows it), so every machine gets the same
// picture; the other parts take the graphics card where there is one. No colour, no text and no place in the page is written
// here: they are read from the page.
import { temporary } from './lib/tmp.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { chromium } from 'playwright-core'
import { buildDir, launch } from './lib/studio-page.mjs'

const PARTS = ['files', 'dev', 'page', 'plain', 'widths', 'story', 'cuts', 'hands', 'places', 'still', 'flashes']
const USAGE = `node tests/landing.mjs <build> [${PARTS.join('|')}]`
const outDir = buildDir(USAGE, true)
const part = process.argv[3]
if (part && !PARTS.includes(part)) {
  console.error('usage: ' + USAGE)
  process.exit(2)
}
const folder = 'apps/landing/'
const html = fs.readFileSync(folder + 'page.html', 'utf8')
const axe = createRequire(import.meta.url).resolve('axe-core')
/** docs/planning/landing.md, Budget: KB sent before anyone scrolls, and of them before the scene; draw calls and
 *  triangles of one frame. */
const BUDGET = { all: 400, words: 130, desktop: { calls: 60, triangles: 150000 }, phone: { calls: 40, triangles: 60000 } }
const DESKTOP = { width: 1280, height: 800 }
const PHONE = { width: 390, height: 844 }

process.env.AAA_HOME = temporary('landing-home-').path
process.env.STUDIO_NOTES_DIR = temporary('landing-notes-').path
const { build, createServer, preview } = await import('vite')
// The configuration reads them when a server or a build begins; the Studio's own server must not see them.
async function alone(begin, site) {
  process.env.VITE_FRONT_ONLY = '1'
  if (site) process.env.AAA_SITE = site
  else delete process.env.AAA_SITE
  try {
    return await begin()
  } finally {
    delete process.env.VITE_FRONT_ONLY
    delete process.env.AAA_SITE
  }
}
async function built(site) {
  const out = temporary('landing-build-').path
  await alone(() => build({ logLevel: 'error', build: { outDir: out, emptyOutDir: true } }), site)
  return out
}

// ---- what fails ----
const wrong = []
async function check(what, run) {
  try {
    const said = await run()
    console.log(`  ok   ${what}${said ? ': ' + said : ''}`)
  } catch (e) {
    const why = String(e.message ?? e).split('\n').slice(0, 24).join('\n         ')
    wrong.push(`${what}: ${why}`)
    console.error(`  FAIL ${what}: ${why}`)
  }
}

/** A part, or a page of it, that cannot go on. */
const stopped = (what, e) => {
  wrong.push(`${what} stopped: ${String(e?.message ?? e).split('\n')[0]}`)
  console.error(`  FAIL ${what} stopped:`, e)
}
/** Side by side; where one stops the others go on. */
async function together(what, runs) {
  for (const r of await Promise.allSettled(runs)) if (r.status === 'rejected') stopped(what, r.reason)
}

// ---- the page's eyes: put into each page before its own scripts ----
function eyes() {
  const seen = { frames: 0, waiting: new Set(), ears: 0, calls: 0, triangles: 0, most: { calls: 0, triangles: 0 } }
  const ask = window.requestAnimationFrame.bind(window), drop = window.cancelAnimationFrame.bind(window)
  window.requestAnimationFrame = (run) => {
    const id = ask((now) => {
      seen.waiting.delete(id)
      seen.frames++
      seen.calls = seen.triangles = 0
      run(now)
      for (const k of ['calls', 'triangles']) seen.most[k] = Math.max(seen.most[k], seen[k])
    })
    seen.waiting.add(id)
    return id
  }
  window.cancelAnimationFrame = (id) => (seen.waiting.delete(id), drop(id))
  const Ear = window.AudioContext
  if (Ear) window.AudioContext = class extends Ear { constructor(...a) { super(...a); seen.ears++ } }
  // The stage keeps its last picture, so that it can be read between two frames.
  const get = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (kind, options) {
    return get.call(this, kind, this.id === 'stage' ? { ...options, preserveDrawingBuffer: true } : options)
  }
  const gl = window.WebGL2RenderingContext?.prototype
  if (gl)
    for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const draw = gl[name]
      gl[name] = function (...a) {
        const n = name.startsWith('drawArrays') ? a[2] : a[1]
        seen.calls++
        seen.triangles += (a[0] === this.TRIANGLES ? n / 3 : a[0] === this.TRIANGLE_STRIP ? n - 2 : 0) * (name.endsWith('Instanced') ? a.at(-1) : 1)
        return draw.apply(this, a)
      }
    }
  const kept = {}
  const chapters = () => [...document.querySelectorAll('.chapter')]
  const words = (c) => c.querySelector('.words')
  const screens = (c, name) => Number.parseFloat(c.style.getPropertyValue(name)) / 100
  /** The corners of what is left of a chapter's words, or null when all of them are. */
  const corners = (w) => {
    const clip = getComputedStyle(w).clipPath
    return clip === 'none' ? null : [...clip.matchAll(/(-?[\d.]+)px (-?[\d.]+)px/g)].map((m) => [+m[1], +m[2]])
  }
  /** A canvas as it looks on the page's paper, `w` by `h` points; `bare`, what is drawn on it alone. */
  const read = (canvas, w, h, bare) => {
    const c = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })
    c.fillStyle = bare ? 'transparent' : getComputedStyle(document.body).backgroundColor
    c.fillRect(0, 0, w, h)
    c.drawImage(canvas, 0, 0, w, h)
    return c.getImageData(0, 0, w, h).data
  }
  const coarse = (d, i) => ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4)
  /** The colour there is most of, as the index of one pixel that has it. */
  const paper = (d) => {
    const n = new Map(), at = new Map()
    for (let i = 0; i < d.length; i += 4) {
      const k = coarse(d, i)
      n.set(k, (n.get(k) ?? 0) + 1)
      at.set(k, i)
    }
    return at.get([...n].sort((a, b) => b[1] - a[1])[0][0])
  }
  const far = (d, i, j) => Math.max(Math.abs(d[i] - d[j]), Math.abs(d[i + 1] - d[j + 1]), Math.abs(d[i + 2] - d[j + 2]))
  const line = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
  const light = (d, i) => 0.2126 * line(d[i] / 255) + 0.7152 * line(d[i + 1] / 255) + 0.0722 * line(d[i + 2] / 255)
  const stage = () => document.querySelector('#stage')
  window.eyes = {
    seen,
    mode: () => ['scene', 'story', 'live', 'still'].filter((c) => document.documentElement.classList.contains(c)).join(' '),
    /** The place in the page `more` screens into chapter `i`; without `more`, where it rests. */
    at(i, more) {
      const all = chapters(), pin = words(all[0]).offsetHeight
      return (all.slice(0, i).reduce((n, c) => n + screens(c, '--len'), 0) + (more ?? screens(all[i], '--rest'))) * pin
    },
    /** What `at` was given for a place in the page. */
    where(y) {
      const pin = words(chapters()[0]).offsetHeight
      let more = y / pin
      const i = chapters().findIndex((c, k) => more < screens(c, '--len') || k === chapters().length - 1 || ((more -= screens(c, '--len')), false))
      return `chapter ${i}, ${more.toFixed(2)} screens in`
    },
    /** Which chapter the ruler names, and what is to be seen of each one's words: all, part or none. */
    told: () => ({
      here: [...document.querySelectorAll('.ruler a')].flatMap((a, i) => (a.hasAttribute('aria-current') ? [i] : [])),
      words: chapters().map((c) => {
        const p = corners(words(c))
        if (!p) return 'all'
        const area = Math.abs(p.reduce((n, [x, y], i) => n + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0)) / 2
        return area < 1 ? 'none' : 'part'
      }),
    }),
    /** The share of a picture that is not the paper. */
    drawn(canvas = stage()) {
      const d = read(canvas, 240, 160), from = paper(d)
      let n = 0
      for (let i = 0; i < d.length; i += 4) n += far(d, i, from) > 40
      return n / (d.length / 4)
    },
    keep(name, canvas = stage(), bare = false) {
      kept[name] = read(canvas, canvas.width, canvas.height, bare)
    },
    /** The share of pixels that two kept pictures have apart, by more than `by` of 255. */
    apart(a, b, by = 0) {
      const [p, q] = [kept[a], kept[b]]
      if (!p || !q) throw Error('no picture was taken of ' + (p ? b : a))
      if (p.length !== q.length) return 1
      let n = 0
      for (let i = 0; i < p.length; i += 4) n += Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > by
      return n / (p.length / 4)
    },
    /** During the cut into chapter `i`: what is drawn on its side and on that of the one before, as shares of the picture;
     *  whether there is a line between them, and whether both sets of words end on it. */
    sides(i) {
      const [mine, other] = [i, i - 1].map((k) => {
        const w = words(chapters()[k]), left = w.getBoundingClientRect().left
        return corners(w)?.filter(([x]) => Math.abs(x) < 9000).map(([x, y]) => [x + left, y])
      })
      if (mine?.length !== 2 || other?.length !== 2) return null
      const w = innerWidth, h = innerHeight, d = read(stage(), w, h), from = paper(d)
      const [[top], [foot, deep]] = mine
      const n = { mine: 0, other: 0, line: 0 }
      const tall = { from: Math.round(h * 0.3), to: Math.round(h * 0.7) }
      for (let y = 0; y < h; y++) {
        const x = top + ((foot - top) * y) / deep
        for (let u = 0; u < w; u++) if (Math.abs(u - x) > 8 && far(d, (y * w + u) * 4, from) > 40) n[u < x ? 'mine' : 'other']++
        if (y >= tall.from && y < tall.to && x > 0 && x < w - 1 && far(d, (y * w + Math.round(x)) * 4, from) > 40) n.line++
      }
      return { mine: n.mine / w / h, other: n.other / w / h, line: n.line / (tall.to - tall.from), same: mine.every(([x], k) => Math.abs(x - other[k][0]) < 1) }
    },
    /** At the top the canvas passes in front of the page. Count ink in front of the button's letters, not its padding. */
    inFrontOfButton() {
      const c = stage(), box = c.getBoundingClientRect(), w = Math.round(box.width), h = Math.round(box.height)
      const d = read(c, w, h, true), range = document.createRange()
      range.selectNodeContents(document.querySelector('#top .go'))
      let pixels = 0, covered = 0
      for (const r of range.getClientRects())
        for (let y = Math.max(0, Math.floor(r.top - box.top)); y < Math.min(h, r.bottom - box.top); y++)
          for (let x = Math.max(0, Math.floor(r.left - box.left)); x < Math.min(w, r.right - box.left); x++) {
            pixels++
            if (d[(y * w + x) * 4 + 3] > 64) covered++
          }
      return pixels ? covered / pixels : 1
    },
    /** The words of chapter `i` that the picture makes hard to read: under 4.5 : 1, or 3 : 1 where they are large, on more
     *  than a twentieth of the place they take. */
    unread(i, canvas = stage()) {
      const box = canvas.getBoundingClientRect(), w = Math.round(box.width), h = Math.round(box.height), d = read(canvas, w, h)
      const dot = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })
      const found = []
      const front = canvas === stage() && document.querySelector('.back').hasAttribute('data-front')
      const walk = document.createTreeWalker(words(chapters()[i]), NodeFilter.SHOW_TEXT)
      for (let t = walk.nextNode(); t; t = walk.nextNode()) {
        const e = t.parentElement
        // A stroke before the headline is meant there; what has a ground of its own is axe's to judge.
        if (!t.data.trim() || (front && e.closest('h1')) || e.closest('.go, pre') || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
        const style = getComputedStyle(e), size = Number.parseFloat(style.fontSize)
        let there = 1 // how much of the letters is there
        for (let up = e; up; up = up.parentElement) there *= getComputedStyle(up).opacity
        dot.clearRect(0, 0, 1, 1)
        dot.fillStyle = style.color
        dot.fillRect(0, 0, 1, 1)
        const own = dot.getImageData(0, 0, 1, 1).data, full = light(own, 0), a = (there * own[3]) / 255, need = size >= 24 || (size >= 18.66 && style.fontWeight >= 700) ? 3 : 4.5
        const range = document.createRange()
        range.selectNodeContents(t)
        let all = 0, bad = 0
        for (const r of range.getClientRects())
          for (let y = Math.max(0, Math.round(r.top - box.top)); y < Math.min(h, r.bottom - box.top); y++)
            for (let x = Math.max(0, Math.round(r.left - box.left)); x < Math.min(w, r.right - box.left); x++) {
              const k = (y * w + x) * 4, ground = light(d, k), letter = a === 1 ? full : light([0, 1, 2].map((n) => own[n] * a + d[k + n] * (1 - a)), 0)
              all++
              bad += (Math.max(letter, ground) + 0.05) / (Math.min(letter, ground) + 0.05) < need
            }
        if (all && bad / all > 0.05) found.push(`${t.data.trim().slice(0, 40)} (${Math.round((bad / all) * 100)} %)`)
      }
      return found
    },
  }
}

// ---- the site, and its pages ----
const { opensStudio } = await import('../tools/project-route.ts')
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', ico: 'image/x-icon', woff2: 'font/woff2' }
/** What the site's ingress does (k8s/ingress.yaml, apps/host/server.ts): the page's own addresses come from its build. */
const ingress = (front) => ({
  name: 'front-page', enforce: 'pre',
  configurePreviewServer: (server) => void server.middlewares.use((req, res, next) => {
    const { pathname, search } = new URL(req.originalUrl, 'http://x')
    const file = ['/', '/index.html'].includes(pathname) && !opensStudio(search) ? 'index.html' : pathname === '/vi' ? 'vi.html' : /^\/landing\/[\w.-]+$/.test(pathname) ? pathname.slice(1) : undefined
    if (!file || !fs.existsSync(path.join(front, file))) return next()
    const data = fs.readFileSync(path.join(front, file))
    res.setHeader('Content-Type', TYPES[path.extname(file).slice(1)] ?? 'application/octet-stream')
    if (/\.(html|js|css|svg)$/.test(file)) return void res.setHeader('Content-Encoding', 'gzip').end(gzipSync(data)) // as the site sends them
    res.end(data)
  }),
})
let server, base
async function site() {
  if (server) return
  // Any free port: parts that run side by side have one each.
  server = await preview({ plugins: [ingress(await built())], build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
  base = server.resolvedUrls.local[0]
}
/** Chrome without a graphics card: WebGL is computed, slowly and always the same. */
const software = (...more) => chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--disable-gpu', ...more] })
// The browser itself says this of a canvas it copies to the screen without a graphics card.
const COPYING = /GPU stall due to ReadPixels/
const errors = []
/** Whatever a page of the front page says in its console. */
function listen(page, what) {
  page.on('pageerror', (e) => errors.push(`${what}: ${e.message}`))
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !COPYING.test(m.text()) && errors.push(`${what}: ${m.text()}`))
}
async function open(browser, address = '', { what = address || 'en', ...options } = {}) {
  const context = await browser.newContext({ viewport: DESKTOP, colorScheme: 'light', studioLang: null, ...options })
  if (options.javaScriptEnabled !== false) await context.addInitScript(eyes)
  const page = await context.newPage()
  page.setDefaultTimeout(20000)
  listen(page, what)
  await page.goto(base + address)
  return page
}
// The page's own frames are counted, so nothing here may ask for one: a look every 60 ms. Without a graphics card and on a
// busy machine the first picture of a chapter alone can take half a minute.
async function until(page, what, ask, arg, timeout = 60000) {
  await page.waitForFunction(ask, arg, { polling: 60, timeout }).catch(async (e) => {
    if (e.name !== 'TimeoutError') throw e
    const [as, told, drawn] = await page.evaluate(() => [window.eyes.mode(), window.eyes.told(), window.eyes.drawn()])
    throw Error(`${what}: not after ${timeout / 1000} s; the page is "${as}", ${JSON.stringify(told)}, ${percent(drawn)} of the stage drawn on`)
  })
}
const mode = (page, want) => until(page, `the page as "${want}"`, (want) => window.eyes.mode() === want, want)
/** Until nothing moves any more: no frame is asked for, twice. Only where motion is paused or not wanted. */
async function settled(page) {
  for (let quiet = 0, tries = 0; quiet < 2; tries++) {
    assert(tries < 300, 'the page never comes to rest')
    quiet = (await page.evaluate(() => window.eyes.seen.waiting.size)) ? 0 : quiet + 1
    await page.waitForTimeout(60)
  }
}
/** The story, played, with every file of it there. */
async function story(page) {
  await mode(page, 'scene story live')
  await page.waitForLoadState('networkidle')
}
const pause = async (page) => {
  await page.click('#hold')
  assert.equal(await page.getAttribute('#hold', 'aria-pressed'), 'true')
  await settled(page)
}
/** The story behind its first strike, in which the fighter passes before the words for a second. A pause takes it to its end. */
async function struck(page) {
  await story(page)
  await pause(page)
  await page.click('#hold')
}
const count = (html.match(/<section class="chapter\b/g) ?? []).length
const only = (i) => Array.from({ length: count }, (_, k) => (k === i ? 'all' : 'none'))
/** Goes `more` screens into a chapter, or where it rests, and waits for its picture. In a cut the figures can stand beside the
 *  line, which is then nearly all there is (0.9 % in the one from chapter 5 to 6); what is on its sides is looked at later. */
async function go(page, i, more) {
  await page.evaluate(([i, more]) => scrollTo(0, window.eyes.at(i, more)), [i, more])
  await until(page, `chapter ${i} on the stage`, ([i, more]) => {
    const { words } = window.eyes.told()
    return words[i] === (more === undefined || more >= 1 ? 'all' : 'part') && window.eyes.drawn() > (more < 1 ? 0.002 : 0.01)
  }, [i, more])
}
const quiet = (what) => check(`nothing in the console, ${what}`, () => {
  const said = [...new Set(errors.splice(0))]
  assert(!said.length, said.join('; '))
})
const percent = (x) => (x * 100).toFixed(x < 0.1 ? 1 : 0) + ' %'

// ---- the parts ----
const run = {}

run.files = async () => {
  await check('page.html holds no picture, video or sound', () => {
    assert.deepEqual(html.match(/<(?:img|picture|source|video|audio|iframe|object|embed|image)\b[^>]*>/gi) ?? [], [])
    assert.doesNotMatch(html, /\s(?:poster|srcset|background)=/i)
  })
  // Every text has its other language beside it; page.html is what tools/front-page.ts makes the two pages of.
  await check('both languages stand beside each other', () => {
    const said = (l) => [...html.matchAll(new RegExp(`<(\\w+)[^>]* data-l="${l}"`, 'g'))].length
    assert.equal(said('en'), said('vi'), 'a text stands in one language only')
    assert.deepEqual([...html.matchAll(/<[^>]*\saria-label="[^"]*"[^>]*>/g)].map((m) => m[0]).filter((t) => !/\sdata-vi="[^"]+"/.test(t)), [], 'a name for screen readers without its Vietnamese')
    return `${said('en')} texts`
  })
  await check('eight chapters, each with its place and its words', () => {
    const chapters = [...html.matchAll(/<section class="chapter\b[^"]*" id="([\w-]+)" style="--len: (\d+); --rest: (\d+)">\s*<div class="words">/g)]
    assert.equal(count, 8)
    assert.equal(chapters.length, count, 'a chapter without --len, --rest or words')
    for (const [, id, len, rest] of chapters) assert(+rest <= +len, `${id} rests after its end`)
    assert.deepEqual([...html.matchAll(/<nav class="ruler"[\s\S]*?<\/nav>/g)].flatMap((m) => [...m[0].matchAll(/href="#([\w-]+)"/g)].map((a) => a[1])), chapters.map((c) => c[1]), 'the ruler names other chapters')
  })
  const out = await built('https://studio3d.alandev.io.vn')
  const text = (f) => fs.readFileSync(path.join(out, f), 'utf8')
  const files = fs.readdirSync(out, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.relative(out, path.join(e.parentPath, e.name)).replaceAll('\\', '/'))
  const icons = [...text('index.html').matchAll(/<link rel="(?:icon|apple-touch-icon)"[^>]* href="\/([^"]+)"/g)].map((m) => m[1])
  // The notices of what the page is made of: no page names them, they lie beside the files they are about.
  const NOTICES = 'landing/licenses.md'
  await check('the notices of three.js and the fonts go with them', () => {
    const heads = [...text(NOTICES).matchAll(/^## (.+)$/gm)].map((m) => m[1].replace(/ - .*/, ''))
    for (const name of ['three', 'LICENSES/be-vietnam-pro.txt', 'LICENSES/phudu.txt']) assert(heads.includes(name), `${NOTICES} has no ${name}, only ${heads.join(', ')}`)
    assert.match(text(NOTICES), /Permission is hereby granted/)
  })
  await check('the build holds no picture, video, sound or model', () => {
    assert.deepEqual(files.filter((f) => !/\.(?:js|css|html|woff2|xml|txt)$/.test(f) && f !== NOTICES && !(icons.includes(f) && /\.(?:svg|png|ico)$/.test(f))), [])
    return `${files.length} files, of them ${icons.length} icons`
  })
  await check('and none is written into its code', () => {
    const mark = / d="([^"]+)"/.exec(fs.readFileSync('apps/studio/brand/mark.svg', 'utf8'))[1]
    for (const f of files.filter((f) => /\.(?:js|css|html)$/.test(f))) {
      // Vite writes small files into the code: a part of a font, and the Studio's mark. Any other drawing is one too many.
      const code = text(f).replace(/data:font\/woff2;base64,[\w+/=]+/g, '').replace(/data:image\/svg\+xml,[^"]*/g, (m) => (decodeURIComponent(m).includes(mark) ? '' : m))
      const found = /data:[\w.+-]+\/[\w.+-]+.{0,40}|[A-Za-z0-9+/]{1200,}/.exec(code)
      assert(!found, `${f} holds ${found?.[0].slice(0, 80)}`)
    }
  })
  await check('every file the pages name is there', () => {
    const named = ['index.html', 'vi.html', 'agents.html', 'vi/agents.html'].flatMap((f) => [...text(f).matchAll(/(?:src|href)="\/(landing\/[^"?#]+)"/g)].map((m) => m[1]))
    const loaded = files.filter((f) => /\.(?:js|css)$/.test(f)).flatMap((f) => [...text(f).matchAll(/["'(](?:\.\/|\/?landing\/)([\w.-]+\.(?:js|css|woff2|svg|png))/g)].map((m) => 'landing/' + m[1]))
    assert.deepEqual([...new Set([...named, ...loaded])].filter((f) => !files.includes(f)), [])
    assert.deepEqual(files.filter((f) => f.startsWith('landing/') && ![NOTICES, ...named, ...loaded].includes(f)), [], 'files nothing asks for')
  })
  const packed = (f) => gzipSync(fs.readFileSync(path.join(out, f))).length / 1024
  console.log('  the build, KB compressed: ' + files.filter((f) => /\.(?:js|css)$|^(?:index|vi)\.html$/.test(f)).map((f) => `${path.basename(f).replace(/-[\w-]{8}(?=\.)/, '')} ${packed(f).toFixed(1)}`).join(', '))
}

run.dev = async () => {
  const dev = await alone(() => createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0 } }))
  await dev.listen()
  const browser = await launch()
  try {
    base = dev.resolvedUrls.local[0]
    for (const [address, lang] of [['', 'en'], ['vi', 'vi']]) {
      const context = await browser.newContext({ viewport: DESKTOP, studioLang: null })
      await context.addInitScript(eyes)
      const page = await context.newPage()
      listen(page, 'dev ' + lang)
      const lost = [], got = new Set()
      // A file that is not there comes back as a page: Vite's answer to an address it does not know.
      page.on('response', (r) => {
        const { pathname } = new URL(r.url())
        got.add(pathname)
        if (r.status() >= 400 || (/\.\w+$/.test(pathname) && /text\/html/.test(r.headers()['content-type'] ?? ''))) lost.push(r.status() + ' ' + pathname)
      })
      await check(`the page in ${lang} on the development server`, async () => {
        await page.goto(base + address + '?scene')
        await story(page)
        assert.equal(await page.evaluate(() => document.documentElement.lang), lang)
        assert.match(await page.evaluate(() => getComputedStyle(document.body).fontFamily), /Be Vietnam Pro/, 'its styles')
        for (const i of [0, 2, 3]) await go(page, i) // ink, plastic, paper
        await page.locator('#play').evaluate((b) => b.click())
        await until(page, 'the sound', () => window.eyes.seen.ears > 0)
        await page.waitForLoadState('networkidle')
        assert.deepEqual(lost, [], 'files it asks for and does not get')
        return `${[...got].filter((p) => p.startsWith('/apps/landing/')).length} files of its own`
      })
      await context.close()
    }
    await quiet('in development')
  } finally {
    base = undefined
    await browser.close()
    await dev.close()
  }
}

run.page = async () => {
  const texts = {}
  await check('the front page at `/` and `/vi` alone, the Studio everywhere else', async () => {
    // Words another site adds to a link stay on it.
    for (const [p, front] of [['', true], ['index.html', true], ['vi', true], ['?fbclid=x', true], ['?utm_source=chatgpt.com', true], ['vi?fbclid=x', true], ['studio', false], ['studio/', false], ['?item=hiyuki', false], ['?project=none', false], ['?practice', false], ['?model=x', false], ['?manage', false], ['editor.html', null]]) {
      const text = (texts[p] = await (await fetch(base + p)).text())
      assert.equal(text.includes('<main id="story">'), front === true, '/' + p)
      assert.equal(text.includes('id="create-project"'), front === false, '/' + p)
    }
    assert.deepEqual([texts['?fbclid=x'] === texts[''], texts['vi?fbclid=x'] === texts.vi], [true, true])
  })
  await check('one language an address', () => {
    // Its own words and title, a link to the other, no mark left of how it was made.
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
  })
  const browser = await launch()
  try {
    await check('its theme is there before the first thing is painted', async () => {
      // The computer's, or the one chosen before.
      for (const colorScheme of ['light', 'dark'])
        for (const kept of [null, colorScheme === 'light' ? 'dark' : 'light']) {
          const context = await browser.newContext({ colorScheme, studioLang: null })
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
    })

    for (const [lang, viewport, size] of [['en', DESKTOP, 'desktop'], ['vi', DESKTOP, 'desktop'], ['vi', PHONE, 'phone']]) {
      const at = `${lang}, ${size}`, address = lang === 'vi' ? 'vi' : ''
      const context = await browser.newContext({ viewport, colorScheme: 'light', studioLang: null })
      await context.addInitScript(eyes)
      await context.addInitScript(() => {
        window.painted = { moved: [], largest: null }
        new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.painted.largest = { in: e.element?.closest('h1, p, li, a, canvas')?.tagName, text: e.element?.textContent.trim().slice(0, 40) }))).observe({ type: 'largest-contentful-paint', buffered: true })
        new PerformanceObserver((l) => l.getEntries().forEach((e) => window.painted.moved.push([e.value, (e.sources ?? []).map((s) => `${s.node?.id ? '#' + s.node.id : s.node?.nodeName} ${Math.round(s.previousRect.y)} > ${Math.round(s.currentRect.y)}`).join(', ')]))).observe({ type: 'layout-shift', buffered: true })
      })
      const page = await context.newPage()
      listen(page, at)
      await page.goto(base + address + '?scene')
      const named = [...texts[address].matchAll(/(?:src|href)="(\/landing\/[^"]+)"/g)].map((m) => m[1])
      await check(`what is sent before scrolling, ${at}`, async () => {
        await story(page)
        await page.waitForTimeout(1500)
        const { files, paint } = await page.evaluate(() => {
          const page = performance.getEntriesByType('navigation')[0], paint = performance.getEntriesByName('first-contentful-paint')[0]
          return { files: [page, ...performance.getEntriesByType('resource')].map((r) => ({ path: new URL(r.name).pathname, kb: r.transferSize / 1024, at: r.startTime })), paint: paint.paintTime ?? paint.startTime }
        })
        // The scene is every script that the page's HTML does not name.
        const scene = files.filter((f) => f.path.endsWith('.js') && !named.includes(f.path))
        const sum = (list) => list.reduce((n, f) => n + f.kb, 0)
        const all = sum(files), before = all - sum(scene)
        assert(scene.length > 3, 'the scene is in the scripts of the page itself: ' + files.map((f) => f.path))
        assert.deepEqual(files.map((f) => f.path).filter((p) => /\.glb|\/studio-|\/boot-/.test(p)), [], 'it loads the Studio')
        assert(all <= BUDGET.all, `${all.toFixed(0)} KB, ${BUDGET.all} are allowed`)
        assert(before <= BUDGET.words, `${before.toFixed(0)} KB before the scene, ${BUDGET.words} are allowed`)
        const first = Math.min(...scene.map((f) => f.at))
        assert(first >= paint, `the scene is fetched at ${first.toFixed(0)} ms, the words are painted at ${paint.toFixed(0)} ms`)
        return `${all.toFixed(0)} KB of ${BUDGET.all}, ${before.toFixed(0)} KB of ${BUDGET.words} before the scene; words painted at ${paint.toFixed(0)} ms, scene asked for at ${first.toFixed(0)} ms`
      })
      await check(`the first screen, ${at}`, async () => {
        const got = await page.evaluate(() => {
          const inside = (e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth }
          return { seen: [...document.querySelectorAll('#top h1, #top .say, #top .go')].map(inside), fonts: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replaceAll('"', '')) }
        })
        assert.deepEqual(got.seen, [true, true, true], 'the headline, its line or the button is off the first screen')
        assert(got.fonts.includes('Phudu') && got.fonts.includes('Be Vietnam Pro'), 'fonts: ' + got.fonts)
      })
      if (size === 'desktop')
        await check(`the headline is the largest thing painted, ${at}`, async () => {
          const largest = await page.evaluate(() => window.painted.largest)
          assert.equal(largest?.in, 'H1', JSON.stringify(largest))
        })
      await check(`nothing moves when the story starts, ${at}`, async () => {
        const moved = await page.evaluate(() => window.painted.moved)
        const sum = moved.reduce((n, [v]) => n + v, 0)
        // Letters that arrive late may move a line by a pixel or two.
        assert(sum < 0.02, `a layout shift of ${sum.toFixed(3)}: ${moved.map(([v, what]) => `${v.toFixed(3)} (${what})`).join('; ')}`)
        return `a layout shift of ${sum.toFixed(4)}`
      })
      await context.close()
    }

    await check('a graphics card plays it unasked', async () => {
      // Every other page of these tests asks for the scene by its address.
      const page = await open(browser)
      const card = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }))
      if (card) await story(page)
      await page.context().close()
      return card ? 'played' : 'not asked, this machine has none'
    })

    // Both themes and languages, played and still: no finding of axe. It cannot tell what a picture puts behind the words:
    // `widths`, `story` and `still` read that, and `plain` has axe judge the colours where there is no picture.
    for (const [lang, address] of [['en', '?scene'], ['vi', 'vi?scene']])
      for (const reducedMotion of ['no-preference', 'reduce']) {
        const still = reducedMotion === 'reduce', page = await open(browser, address, { reducedMotion, what: `axe ${lang} ${reducedMotion}` })
        await check(`axe finds nothing, ${lang}, ${still ? 'still' : 'played'}`, async () => {
          if (still) await mode(page, 'scene still')
          else await story(page).then(() => pause(page))
          await judged(page)
        })
        await page.context().close()
      }
    await quiet('played and still, both themes')

    await check('the language and the theme are kept, for the Studio too', async () => {
      // Whoever chose Vietnamese gets it at `/` too, but may read the English page from there; the link is the choice.
      const context = await browser.newContext({ viewport: DESKTOP, colorScheme: 'light', studioLang: null }), page = await context.newPage()
      const where = () => page.evaluate(() => [location.pathname, document.documentElement.lang])
      await page.goto(base + 'vi')
      await page.locator('.bar [data-page-theme]').click()
      const theme = await page.evaluate(() => localStorage.getItem('aaa_studio_theme_v1'))
      assert(theme, 'the theme button keeps nothing')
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
      assert.deepEqual(await page.evaluate(() => [localStorage.getItem('aaa_studio_theme_v1'), document.documentElement.lang]), [theme, 'en'])
      await context.close()
      // Straight to the Vietnamese page, as from a search: the Studio speaks it too.
      const other = await browser.newContext({ studioLang: null }), found = await other.newPage()
      await found.goto(base + 'vi')
      await found.goto(base + 'studio')
      assert.equal(await found.evaluate(() => document.documentElement.lang), 'vi')
      await other.close()
    })
  } finally {
    await browser.close()
  }
}

/** No finding of axe, in either theme. */
async function judged(page) {
  await page.addScriptTag({ path: axe })
  const bad = []
  for (const theme of ['light', 'dark']) {
    for (let i = 0; i < 3 && (await page.evaluate(() => document.documentElement.dataset.theme)) !== theme; i++) await page.locator('.bar [data-page-theme]').click()
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme, 'the theme button')
    await page.waitForTimeout(300)
    bad.push(...(await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })).violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${n.target} ${n.any[0]?.message ?? ''}`)))).map((b) => `${theme}: ${b}`))
  }
  assert.deepEqual(bad, [])
}

/** Every word of the page in its order, and nothing that only the scene can do. */
async function words(page, lang) {
  assert.equal(await page.evaluate(() => document.documentElement.className), '')
  const got = await page.evaluate(() => {
    const seen = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && getComputedStyle(e).clipPath === 'none'
    const tops = [...document.querySelectorAll('.chapter')].map((c) => c.getBoundingClientRect())
    return {
      hidden: [...document.querySelectorAll('.words h1, .words h2, .words h3, .words .say, .words li, .words dt, .words dd, .words pre, .words a')].filter((e) => !seen(e)).map((e) => e.textContent.trim().slice(0, 40)),
      order: tops.every((r, i) => !i || r.top >= tops[i - 1].bottom - 1),
      shown: [...document.querySelectorAll('canvas, .ruler, #hold, .hands, #undo')].filter((e) => e.checkVisibility()).map((e) => e.id || e.className),
      go: document.querySelector('#top .go').innerText.trim(),
      side: document.documentElement.scrollWidth - innerWidth,
    }
  })
  assert.deepEqual({ ...got, go: '' }, { hidden: [], order: true, shown: [], go: '', side: 0 })
  assert(html.includes(`<span data-l="${lang}">${got.go}</span>`), 'the button in another language: ' + got.go)
}

run.plain = async () => {
  let browser = await launch()
  try {
    await check('without scripts: the words and the links', async () => {
      const page = await open(browser, '', { javaScriptEnabled: false })
      await words(page, 'en')
      assert.equal(await page.isVisible('.bar [data-page-theme]'), false, 'an empty button shows')
      await page.click('.bar [data-page-lang]')
      await words(page, 'vi')
      await page.context().close()
    })
  } finally {
    await browser.close()
  }
  for (const [what, address, start] of [
    ['without WebGL', '', () => chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--disable-gpu', '--disable-3d-apis'] })],
    ['with WebGL in software only', '', software],
    ['without WebGL, asked for the scene', '?scene', () => chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--disable-gpu', '--disable-3d-apis'] })],
  ]) {
    browser = await start()
    try {
      await check(`${what}: the words, and no scene is fetched`, async () => {
        for (const lang of ['en', 'vi']) {
          const page = await open(browser, (lang === 'vi' ? 'vi' : '') + address, { what })
          await page.waitForTimeout(1500)
          await words(page, lang)
          const asked = await page.evaluate(() => performance.getEntriesByType('resource').map((r) => new URL(r.name).pathname).filter((p) => p.endsWith('.js')))
          const text = await (await fetch(base + (lang === 'vi' ? 'vi' : ''))).text()
          assert.deepEqual(asked.filter((p) => !text.includes(p)), [], 'scripts of the scene')
          await judged(page)
          await page.context().close()
        }
      })
      await quiet(what)
    } finally {
      await browser.close()
    }
  }
}

run.widths = async () => {
  const sizes = [[320, 640], [360, 740], [390, 844], [844, 390], [768, 1024], [821, 900], [1024, 700], [1280, 800], [1366, 768], [1920, 1080], [2560, 1300]]
  const browser = await launch(), modes = {}
  try {
    for (const reducedMotion of ['no-preference', 'reduce'])
      await together('widths', ['en', 'vi'].map(async (lang) => {
        for (const [width, height] of sizes) {
          const at = `${width} x ${height}, ${lang}, ${reducedMotion === 'reduce' ? 'reduced motion' : 'motion'}`
          // Each language in one theme, so that both are seen at every width.
          const page = await open(browser, (lang === 'vi' ? 'vi' : '') + '?scene', { viewport: { width, height }, colorScheme: lang === 'vi' ? 'dark' : 'light', reducedMotion, what: at })
          await check(at, async () => {
            await until(page, 'the scene', () => /story|still/.test(window.eyes.mode()))
            const still = (await page.evaluate(() => window.eyes.mode())) === 'scene still'
            if (reducedMotion === 'reduce') assert(still, 'it plays')
            else {
              ;(modes[still ? 'still' : 'played'] ??= new Set()).add(`${width} x ${height} ${lang}`)
            }
            // Where the names of the four jobs stand is said by their picture.
            if (still) await until(page, 'its pictures', (n) => document.querySelectorAll('.picture').length === n, count)
            await page.waitForLoadState('networkidle')
            if (!still) await struck(page)
            for (let i = 0; i < (still ? 1 : count); i++) {
              if (!still) {
                await go(page, i)
                await page.waitForTimeout(150)
              }
              const got = await page.evaluate(([i, still]) => {
                const seen = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })
                const short = (e) => e.textContent.trim().replace(/\s+/g, ' ').slice(0, 30)
                const bar = document.querySelector('.bar').getBoundingClientRect().bottom, chapters = [...document.querySelectorAll('.chapter')]
                const texts = (root) => [...root.querySelectorAll('h1 span, h2, h3, .say, .layers p, .steps li, dt, dd, label, output, pre, .do > *, .lane, [data-ask], #play, .draw')].filter(seen)
                /** Where it stands: line by line, or as one box when it has a ground of its own. */
                const boxes = (e) => {
                  const range = document.createRange()
                  range.selectNodeContents(e)
                  return e.matches('pre, .lane, .do > *, [data-ask], #play') ? [e.getBoundingClientRect()] : [...range.getClientRects()].filter((r) => r.width > 1)
                }
                const out = [], over = [], under = []
                for (const c of still ? chapters : [chapters[i]]) {
                  const all = texts(c).map((e) => [e, boxes(e)])
                  for (const [e, lines] of all) {
                    const r = { left: Math.min(...lines.map((r) => r.left)), right: Math.max(...lines.map((r) => r.right)), top: Math.min(...lines.map((r) => r.top)), bottom: Math.max(...lines.map((r) => r.bottom)) }
                    if (r.left < -0.5 || r.right > innerWidth + 0.5 || (e.scrollWidth > e.clientWidth + 1 && !e.matches('pre') && getComputedStyle(e).display !== 'inline')) out.push(short(e))
                    // Played, a chapter does not scroll: what is not in the window cannot be read. The bar lies on it.
                    if (!still && (r.bottom > innerHeight + 0.5 || r.top < bar - 14)) under.push(`${short(e)} (${Math.round(r.top)} to ${Math.round(r.bottom)} of ${innerHeight})`)
                  }
                  const meet = (r, s) => Math.min(r.right, s.right) - Math.max(r.left, s.left) > 2 && Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top) > Math.min(r.height, s.height) * 0.35
                  all.forEach(([a, mine], n) => all.slice(n + 1).forEach(([b, other]) => {
                    if (!a.contains(b) && !b.contains(a) && mine.some((r) => other.some((s) => meet(r, s)))) over.push(`"${short(a)}" and "${short(b)}"`)
                  }))
                }
                const pictures = document.querySelectorAll('.picture')
                const lost = still ? chapters.flatMap((_, k) => window.eyes.unread(k, pictures[k])) : window.eyes.unread(i)
                return { side: document.documentElement.scrollWidth - innerWidth, out, over, under, lost }
              }, [i, still])
              const bad = Object.entries({ 'sideways by': got.side || [], 'cut off': got.out, 'on top of another': got.over, 'not in the window': got.under, 'hard to read on the picture': got.lost }).filter(([, list]) => String(list)).map(([what, list]) => `${what}: ${list}`)
              assert(!bad.length, `${still ? '' : `chapter ${i}, `}${bad.join('; ')}`)
            }
            const top = await page.evaluate(() => {
              scrollTo(0, 0)
              const r = document.querySelector('.bar [data-page-lang]').getBoundingClientRect(), go = document.querySelector('#top .go').getBoundingClientRect()
              return { below: Math.round(go.bottom - innerHeight), language: r.height >= 44 && r.right <= innerWidth && r.bottom <= innerHeight }
            })
            assert(top.below <= 0, `the button of the first screen ends ${top.below} px below it`)
            assert(top.language, 'the other language is out of sight or too small to press')
            if (!still && width >= 1024) {
              // The nearest end of the stroke rises as the eye follows the pointer. Let the camera finish leaning.
              await go(page, 0)
              await page.mouse.move(width - 2, 2)
              await page.waitForTimeout(1600)
              const [lost, covered] = await page.evaluate(() => [window.eyes.unread(0), window.eyes.inFrontOfButton()])
              assert.deepEqual(lost, [], 'the opening words at the top right pointer position')
              assert(covered <= 0.05, `ink covers ${percent(covered)} of the opening button text`)
            }
            return still ? 'still' : 'played'
          })
          await page.context().close()
        }
      }))
    await check('the story is played where the plan promises it', () => {
      for (const size of ['390 x 844', '1280 x 800', '1366 x 768', '1920 x 1080', '2560 x 1300']) for (const lang of ['en', 'vi']) assert(modes.played?.has(`${size} ${lang}`), `${size} in ${lang} is still`)
    })
    await quiet('at any width')
    console.log(`  still for want of room: ${[...(modes.still ?? [])].join(', ') || 'none'}`)
  } finally {
    await browser.close()
  }
}

run.story = async () => {
  const browser = await software()
  try {
    await together('story', [['desktop', DESKTOP, 'light'], ['phone', PHONE, 'dark']].map(async ([size, viewport, colorScheme]) => {
      const page = await open(browser, '?scene', { viewport, colorScheme, what: size })
      try {
        await check(`the story starts, ${size}, ${colorScheme}`, () => struck(page))
        const costs = []
        for (let i = 0; i < count; i++)
          await check(`chapter ${i} at its resting place, ${size}, ${colorScheme}`, async () => {
            if (size === 'desktop' && i) {
              // The ruler's own link brings it there.
              await page.locator('.ruler a').nth(i).click()
              await until(page, 'the place its link leads to', (i) => Math.abs(scrollY - window.eyes.at(i)) < 3, i, 20000)
            }
            await go(page, i)
            const { here, words } = await page.evaluate(() => window.eyes.told())
            assert.deepEqual([here, words], [[i], only(i)], 'the ruler, and whose words are seen')
            // The words are pinned: the chapter's own begin at the top of the window.
            assert.equal(await page.evaluate((i) => Math.round(document.querySelectorAll('.words')[i].getBoundingClientRect().top), i), 0)
            // The first one is painted stroke by stroke.
            await until(page, 'a picture that is more than paper', () => window.eyes.drawn() > 0.03)
            // What a chapter makes once, in its first frames, is not what a frame costs.
            await page.evaluate(() => (window.eyes.seen.most = { calls: 0, triangles: 0 }))
            await page.waitForTimeout(600)
            const [drawn, most] = await page.evaluate((i) => (window.eyes.keep('at' + i), [window.eyes.drawn(), window.eyes.seen.most]), i)
            costs.push(most)
            assert.deepEqual(await page.evaluate((i) => window.eyes.unread(i), i), [], 'words that cannot be read on the picture')
            return `${percent(drawn)} drawn on`
          })
        await check(`${count} different pictures, ${size}`, async () => {
          for (let a = 0; a < count; a++) for (let b = a + 1; b < count; b++) assert((await page.evaluate(([a, b]) => window.eyes.apart('at' + a, 'at' + b, 40), [a, b])) > 0.02, `chapters ${a} and ${b} look the same`)
        })
        await check(`the budget of a frame, ${size}`, async () => {
          const { calls, triangles } = BUDGET[size]
          const said = `of ${calls} draw calls and ${triangles / 1000} thousand triangles, chapter by chapter: ${costs.map((c) => `${c.calls} and ${Math.round(c.triangles / 1000)}`).join(', ')}`
          assert(costs.length === count && costs.every((c) => c.calls > 0 && c.calls <= calls && c.triangles <= triangles), said)
          return said
        })
      } finally {
        await page.context().close()
      }
    }))
    await quiet('through the story')
  } finally {
    await browser.close()
  }
}

run.cuts = async () => {
  const browser = await software()
  try {
    const both = []
    await together('cuts', [[1, 3, 5, 7], [2, 4, 6]].map(async (cuts) => {
      const page = await open(browser, '?scene', { viewport: { width: 1024, height: 700 }, what: 'cuts' })
      await story(page)
      for (const i of cuts) await check(`the cut from chapter ${i - 1} to ${i}`, async () => {
        const seen = []
        for (const more of [0.35, 0.65, 0.8]) {
          await go(page, i, more)
          // The scroll is followed by a spring: until the line stands for three frames. A look between two slow frames sees
          // the same line twice, wherever it is going.
          await page.evaluate(() => (window.lineWas = ''))
          await until(page, 'the line at rest', () => {
            const now = JSON.stringify([...document.querySelectorAll('.words')].map((w) => w.style.clipPath)), { frames } = window.eyes.seen
            if (now !== window.lineWas) [window.lineWas, window.lineSince] = [now, frames]
            return frames >= window.lineSince + 3
          })
          const { here, words } = await page.evaluate(() => window.eyes.told())
          assert.deepEqual(words, Array.from({ length: count }, (_, k) => (k === i || k === i - 1 ? 'part' : 'none')), 'whose words are seen')
          assert.deepEqual(here, [more < 0.5 ? i - 1 : i], `the ruler at ${more}`)
          seen.push(await page.evaluate((i) => window.eyes.sides(i), i))
        }
        const said = seen.map((s) => s && `${percent(s.mine)} | ${percent(s.other)}, line ${percent(s.line)}`).join('; ')
        assert(seen.every((s) => s?.same), 'the two sets of words are not cut along one line')
        assert(seen.every((s) => s.line > 0.6), 'no line between the pictures: ' + said)
        // Where the pictures stand apart, the line meets one after the other.
        assert(['mine', 'other'].every((side) => seen.some((s) => s[side] > 0.005)), 'one side of the cut stays empty: ' + said)
        if (seen.some((s) => s.mine > 0.005 && s.other > 0.005)) both.push(i)
        return said
      })
    }))
    await check('pictures on both sides at once', () => {
      assert(both.length >= 4, 'only in the cuts to the chapters ' + both)
      return 'in the cuts to the chapters ' + both.sort().join(', ')
    })
    await quiet('through the cuts')
  } finally {
    await browser.close()
  }
}

/** A page to use: with its motion paused, so that the picture changes only when somebody does something. */
async function used(browser, what) {
  const page = await open(browser, '?scene', { viewport: { width: 1120, height: 720 }, what, permissions: ['clipboard-read', 'clipboard-write'] })
  await check(`the story starts, ${what}`, () => story(page))
  let shots = 0
  /** A pointer that moves wakes the stage in any case, so that no check hangs on the one of the scroll while paused. */
  const wake = async () => {
    await page.mouse.move(20 + (++shots % 9), 500)
    await settled(page)
  }
  /** How much of the picture `act` changes, once everything stands again. */
  const change = async (act) => {
    await wake()
    await page.evaluate(() => window.eyes.keep('before'))
    await act()
    await wake()
    return page.evaluate(() => (window.eyes.keep('after'), window.eyes.apart('before', 'after', 24)))
  }
  /** What a screen reader is told. */
  const said = () => page.evaluate(() => [...document.querySelectorAll('[role="status"], [role="alert"], [aria-live]')].map((e) => e.textContent.trim()).join(' | '))
  return { page, wake, change, said }
}

run.hands = async () => {
  const browser = await launch()
  const groups = [
    async () => {
      const { page } = await used(browser, 'the keyboard and the pause')
      await check('the keyboard brings each control on the stage', async () => {
        const found = [], reached = new Set()
        let steps = 0
        for (; steps < 80; steps++) {
          await page.keyboard.press('Tab')
          const now = await page.evaluate(() => {
            const e = document.activeElement
            return e === document.body ? null : { chapter: [...document.querySelectorAll('.chapter')].findIndex((c) => c.contains(e)), foot: !!e.closest('footer'), name: e.id || e.textContent.trim().slice(0, 30) }
          })
          if (!now || now.foot) break
          if (now.chapter < 0) continue
          reached.add(now.chapter)
          // The scroll is followed by a spring: a moment for a slow machine to arrive.
          await page.waitForFunction((i) => window.eyes.told().words[i] === 'all', now.chapter, { polling: 60, timeout: 4000 }).catch(() => {})
          const { seen, inside } = await page.evaluate((i) => {
            const r = document.activeElement.getBoundingClientRect()
            return { seen: window.eyes.told().words[i], inside: r.top >= document.querySelector('.bar').getBoundingClientRect().bottom - 14 && r.bottom <= innerHeight + 1 && r.height > 0 }
          }, now.chapter)
          if (seen !== 'all' || !inside) found.push(`${now.name} in chapter ${now.chapter}: words ${seen}, ${inside ? 'in' : 'out of'} the window`)
        }
        assert(steps > 15 && steps < 80, steps + ' steps')
        assert.deepEqual(found, [])
        assert(reached.size >= 6, 'chapters with something to press: ' + [...reached])
        return `${steps} steps through chapters ${[...reached].join(', ')}`
      })
      await check('and also where a chapter is only half cut in', async () => {
        for (const id of ['turn', 'frame', 'effect']) {
          const i = await page.evaluate((id) => [...document.querySelectorAll('.chapter')].findIndex((c) => c.contains(document.getElementById(id))), id)
          await page.evaluate(() => document.activeElement.blur())
          await go(page, i, 0.25)
          await page.focus('#' + id)
          await page.waitForFunction((i) => window.eyes.told().words[i] === 'all', i, { polling: 60, timeout: 4000 }).catch(() => {})
          const now = await page.evaluate(() => window.eyes.told().words)
          assert.equal(now[i], 'all', `#${id} has the focus and only a part of its chapter's words is seen`)
        }
      })
      await page.evaluate(() => (document.activeElement.blur(), scrollTo(0, 0)))
      await go(page, 0)
      await check('the button stops the picture and starts it again', async () => {
        const twice = async () => {
          await page.evaluate(() => window.eyes.keep('one'))
          const frames = await page.evaluate(() => window.eyes.seen.frames)
          await page.waitForTimeout(600)
          return page.evaluate((frames) => (window.eyes.keep('two'), [window.eyes.apart('one', 'two'), window.eyes.seen.frames - frames]), frames)
        }
        assert((await twice())[0] > 0, 'nothing moves by itself')
        await page.focus('#hold')
        await page.keyboard.press('Space')
        assert.equal(await page.getAttribute('#hold', 'aria-pressed'), 'true')
        await settled(page)
        assert.deepEqual(await twice(), [0, 0], 'the picture moves, or is drawn, while it is paused')
        await page.keyboard.press('Space')
        assert.equal(await page.getAttribute('#hold', 'aria-pressed'), 'false')
        await until(page, 'the picture moving again', () => window.eyes.seen.waiting.size > 0)
        await page.waitForTimeout(600)
        assert((await twice())[0] > 0, 'the picture does not start again')
        await page.keyboard.press('Space')
        await settled(page)
      })
      await check('paused, the page still goes through the story', async () => {
        for (const i of [2, 4]) {
          await page.evaluate((i) => scrollTo(0, window.eyes.at(i)), i)
          await until(page, `chapter ${i} after a scroll`, (i) => window.eyes.told().words[i] === 'all', i, 5000)
        }
      })
    },
    async () => {
      const { page, wake, change, said } = await used(browser, 'the controls')
      await pause(page)
      for (const id of await page.evaluate(() => [...document.querySelectorAll('.chapter input[type="range"]')].map((e) => e.id)))
        await check(`the range "${id}" by keyboard`, async () => {
          const read = () => page.evaluate((id) => [Number(document.getElementById(id).value), document.querySelector(`output[for="${id}"]`)?.textContent.trim() ?? null], id)
          await page.focus('#' + id)
          await wake()
          const [from] = await read()
          await page.keyboard.press('ArrowRight')
          await settled(page)
          const [one, shown] = await read()
          assert.equal(one, from + 1, 'an arrow is one step')
          assert(shown === null || shown === String(one), `it stands on ${one} and says ${shown}`)
          const changed = await change(async () => {
            for (let i = 0; i < 3; i++) await page.keyboard.press('PageUp')
          })
          const [to, then] = await read()
          assert(to > one + 1 && (then === null || then === String(to)), `it stands on ${to} and says ${then}`)
          assert(changed > 0.001, `the picture stays the same from ${one} to ${to} (${percent(changed)})`)
          return `${from} to ${to}, ${percent(changed)} of the picture changes`
        })
      await check('the frame picked after the scroll picked one', async () => {
        const read = () => page.evaluate(() => [document.getElementById('frame').value, document.querySelector('output[for="frame"]').textContent].map(Number))
        const i = await page.evaluate(() => [...document.querySelectorAll('.chapter')].findIndex((c) => c.contains(document.getElementById('frame'))))
        const bad = []
        for (let n = 0; n < 4; n++) {
          await page.evaluate((i) => (document.activeElement.blur(), scrollTo(0, window.eyes.at(i))), n % 2 ? i + 1 : i - 1)
          await wake()
          await page.focus('#frame')
          await wake()
          const [from, says] = await read()
          if (from !== says) bad.push(`it stands on ${from} and says ${says} when the chapter comes back`)
          await page.keyboard.press('ArrowRight')
          await wake()
          const [to, then] = await read()
          if (to !== then) bad.push(`one arrow later it stands on ${to} and says ${then}`)
        }
        assert(!bad.length, bad.join('; '))
      })
      await check('the strike is played, with sound only then, and the page says how it sits', async () => {
        assert.equal(await page.evaluate(() => window.eyes.seen.ears), 0, 'sound was started before the button')
        const play = async () => {
          await page.click('#play')
          await until(page, 'a verdict', () => document.getElementById('verdict').textContent.trim())
          await settled(page)
          return page.locator('#verdict').innerText()
        }
        const set = async (id, value) => {
          await page.focus('#' + id)
          await page.keyboard.press('Home')
          for (let i = 0; i < value; i++) await page.keyboard.press('ArrowRight')
        }
        await set('effect', 30)
        await set('sound', 0)
        const off = await play()
        assert.equal(await page.evaluate(() => window.eyes.seen.ears), 1)
        // Where the sound belongs is the frame of the hit, which the page names; where the effect belongs is said by the page.
        await set('sound', Number(/\d+/.exec(await page.locator('#hit h2').innerText())[0]))
        const near = await play()
        assert.notEqual(near, off, 'the page says the same wherever the sound is')
        const late = Number(/\d+/.exec(near)?.[0])
        assert(late > 0, 'it does not say by how many frames: ' + near)
        await set('effect', 30 - late)
        const right = await play()
        assert.doesNotMatch(right, /\d/, 'it still counts frames where both are right')
        return `"${off}" "${near}" "${right}"`
      })
      await check('the three requests and Undo', async () => {
        const asks = page.locator('.asks [data-ask]'), n = await asks.count(), told = []
        assert.equal(n, 3)
        await asks.first().focus()
        await wake()
        await page.evaluate(() => window.eyes.keep('asked nothing'))
        for (let i = 0; i < n; i++) {
          const before = await said(), changed = await change(async () => {
            await asks.nth(i).focus()
            await page.keyboard.press('Enter')
          })
          assert.equal(await asks.nth(i).getAttribute('aria-pressed'), 'true')
          assert(changed > 0.001, `request ${i} changes nothing in the picture`)
          assert.notEqual(await said(), before, `request ${i} is carried out and no status says so`)
          told.push(percent(changed))
        }
        for (let i = 0; i < n; i++) {
          const before = await said(), changed = await change(async () => {
            await page.focus('#undo')
            await page.keyboard.press('Enter')
          })
          assert(changed > 0.001, `Undo ${i} changes nothing in the picture`)
          assert.notEqual(await said(), before, `Undo ${i} is carried out and no status says so`)
        }
        assert.deepEqual([await page.isVisible('#undo'), await page.locator('.asks [aria-pressed="true"]').count()], [false, 0])
        assert.equal(await page.evaluate(() => document.activeElement.matches('[data-ask]')), true, 'the focus is lost with the button')
        assert((await page.evaluate(() => (window.eyes.keep('asked and undone'), window.eyes.apart('asked nothing', 'asked and undone', 24)))) < 0.001, 'the picture is not what it was')
        return 'of the picture: ' + told.join(', ')
      })
      await check('the commands are copied, and a status says so', async () => {
        const label = page.locator('#copy'), before = [await label.innerText(), await said()]
        await label.focus()
        await wake()
        await page.keyboard.press('Enter')
        await until(page, 'the button saying so', (was) => document.getElementById('copy').innerText !== was, before[0], 5000)
        const after = await said()
        const copied = await page.evaluate(() => navigator.clipboard.readText())
        // The Windows clipboard uses CRLF for the same line breaks.
        assert.equal(copied.replaceAll('\r\n', '\n'), await page.evaluate(() => document.querySelector('#get pre').textContent))
        await until(page, 'the button as it was', (was) => document.getElementById('copy').innerText === was, before[0], 5000)
        assert.notEqual(after, before[1], 'only the button changes its name: nothing a screen reader is told of')
      })
      await check('a stroke of the visitor', async () => {
        await page.focus('#draw')
        await wake()
        const pressed = await change(() => page.keyboard.press('Enter'))
        assert(pressed > 0.002, 'the button paints nothing')
        const drawn = await change(async () => {
          await page.mouse.move(700, 250)
          await page.mouse.down()
          for (let i = 1; i <= 8; i++) await page.mouse.move(700 + i * 50, 250 + Math.sin(i / 2) * 90)
          await page.mouse.up()
        })
        assert(drawn > 0.002, 'the pointer draws nothing')
        return `${percent(pressed)} by the button, ${percent(drawn)} by the pointer`
      })
    },
    async () => {
      const { page, wake } = await used(browser, 'a lost context')
      await pause(page)
      // One chapter in each material.
      for (const i of [2, 3, 4])
        await check(`chapter ${i} after a lost WebGL context`, async () => {
          await page.evaluate((i) => scrollTo(0, window.eyes.at(i)), i)
          await wake()
          await go(page, i)
          await wake()
          await page.evaluate(() => {
            window.eyes.keep('had')
            window.lost = document.querySelector('#stage').getContext('webgl2').getExtension('WEBGL_lose_context')
            window.lost.loseContext()
          })
          await page.waitForTimeout(400)
          assert.equal(await page.evaluate((i) => window.eyes.told().words[i], i), 'all', 'the words go with the picture')
          await page.evaluate(() => window.lost.restoreContext())
          await until(page, 'a picture again', () => window.eyes.drawn() > 0.01)
          await settled(page)
          const apart = await page.evaluate(() => (window.eyes.keep('has'), window.eyes.apart('had', 'has', 24)))
          assert(apart < 0.01, `${percent(apart)} of the picture is another one`)
          assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#stage')).visibility), 'visible')
        })
    },
  ]
  try {
    await together('hands', groups.map((g) => g()))
    // What the browser itself says of the loss that was asked for.
    for (let i = errors.length; i--; ) if (/CONTEXT_LOST_WEBGL: loseContext/.test(errors[i])) errors.splice(i, 1)
    await quiet('while the page is used')
  } finally {
    await browser.close()
  }
}

run.places = async () => {
  const browser = await launch()
  const ids = [...html.matchAll(/<section class="chapter[^"]*" id="(\w+)"/g)].map((m) => m[1])
  /** The chapter somebody looks at, however the page is laid out: the one with the most of the window. */
  const looks = (page) => page.evaluate(() => {
    const all = [...document.querySelectorAll('.chapter')], { words } = window.eyes.told()
    if (window.eyes.mode().includes('live')) return all.filter((_, i) => words[i] === 'all').map((c) => c.id).join()
    const seen = (c) => {
      const r = c.getBoundingClientRect()
      return Math.min(innerHeight, r.bottom) - Math.max(0, r.top)
    }
    return all.sort((a, b) => seen(b) - seen(a))[0].id
  })
  const comes = (page, id, how) => until(page, `${id} ${how}`, (id) => {
    const c = document.getElementById(id), r = c.getBoundingClientRect()
    if (!window.eyes.mode().includes('live')) return r.top < innerHeight / 4 && r.bottom > innerHeight / 4
    return window.eyes.told().words[[...document.querySelectorAll('.chapter')].indexOf(c)] === 'all'
  }, id, 20000)
  const groups = [
    async () => {
      for (const [reducedMotion, want] of [['no-preference', 'scene story live'], ['reduce', 'scene still']])
        await check(`a link to a chapter, ${want}`, async () => {
          for (const id of ['strike', 'agents', ids.at(-1)]) {
            const page = await open(browser, '?scene#' + id, { reducedMotion, what: '#' + id })
            await mode(page, want)
            await comes(page, id, 'after a link to it')
            await page.context().close()
          }
        })
    },
    async () => {
      const page = await open(browser, '?scene', { what: 'loaded again' })
      await story(page)
      await go(page, 5, 2.2)
      const y = await page.evaluate(() => scrollY)
      for (const [how, act] of [['a reload', () => page.reload()], ['the way back', async () => (await page.goto('about:blank'), await page.goBack())]])
        await check(`${how} keeps the place`, async () => {
          await act()
          await story(page)
          await comes(page, ids[5], 'after ' + how)
          const now = await page.evaluate(() => scrollY)
          assert(Math.abs(now - y) < 40, `the page stood at ${y} px and stands at ${now}`)
        })
      await check('each language keeps its own', async () => {
        await page.goto(base + 'vi?scene')
        await story(page)
        await go(page, 4)
        // By the link: an address typed for the other language leads back to the one that is kept.
        await page.locator('.bar [data-page-lang]').click()
        await page.waitForURL((u) => u.pathname === '/')
        await page.waitForTimeout(800)
        await page.evaluate(() => scrollTo(0, innerHeight * 6))
        await page.waitForTimeout(400)
        await page.goBack()
        await story(page)
        assert.equal(await page.evaluate(() => location.pathname), '/vi')
        await comes(page, ids[4], 'after the way back from the other language')
      })
      await check('without a place to keep it, the page still plays', async () => {
        const other = await open(browser, '?scene', { what: 'no storage' })
        await other.context().addInitScript(() => Object.defineProperty(window, 'sessionStorage', { get: () => { throw new DOMException('refused', 'SecurityError') } }))
        await other.reload()
        await story(other)
        await other.context().close()
      })
      await check('a new visit begins at the top', async () => {
        await page.goto('about:blank')
        await page.goto(base + '?scene')
        await story(page)
        assert.equal(await page.evaluate(() => scrollY), 0)
      })
    },
    async () => {
      const page = await open(browser, '?scene', { viewport: PHONE, what: 'turned' })
      await story(page)
      await go(page, 4)
      await check('a phone that is turned, and turned back', async () => {
        await page.setViewportSize({ width: PHONE.height, height: PHONE.width })
        await mode(page, 'scene still')
        await comes(page, ids[4], 'on the turned phone')
        await page.setViewportSize(PHONE)
        await mode(page, 'scene story live')
        await comes(page, ids[4], 'on the phone turned back')
      })
      await check('a phone that is turned at the top, after another chapter', async () => {
        await page.setViewportSize({ width: PHONE.height, height: PHONE.width })
        await mode(page, 'scene still')
        await page.setViewportSize(PHONE)
        await mode(page, 'scene story live')
        await page.evaluate(() => scrollTo(0, innerHeight * 1.1))
        await until(page, 'the first chapter', () => window.eyes.told().words[0] !== 'none')
        for (const [viewport, want] of [[{ width: PHONE.height, height: PHONE.width }, 'scene still'], [PHONE, 'scene story live']]) {
          await page.setViewportSize(viewport)
          await mode(page, want)
          await comes(page, ids[0], 'after ' + want)
        }
      })
      await check('a window made smaller', async () => {
        await page.setViewportSize(DESKTOP)
        await page.waitForTimeout(300)
        await go(page, 6)
        await page.setViewportSize({ width: DESKTOP.width, height: 720 })
        await page.waitForTimeout(300)
        await comes(page, ids[6], 'in the smaller window')
      })
      await check('motion switched off in the system, and on again', async () => {
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await mode(page, 'scene still')
        await comes(page, ids[6], 'without motion')
        await page.emulateMedia({ reducedMotion: 'no-preference' })
        await mode(page, 'scene story live')
        await comes(page, ids[6], 'with motion again')
      })
      await check('a graphics card that is lost: the words alone, and the scene again', async () => {
        await page.evaluate(() => (window.lost = document.querySelector('#stage').getContext('webgl2').getExtension('WEBGL_lose_context')).loseContext())
        await until(page, 'the words alone', () => window.eyes.mode() === '', null, 5000)
        assert.equal(await looks(page), ids[6])
        await page.evaluate((id) => document.getElementById(id).scrollIntoView(), ids[3])
        await page.evaluate(() => window.lost.restoreContext())
        await mode(page, 'scene story live')
        await comes(page, ids[3], 'after reading on without a picture')
      })
    },
    async () => {
      const page = await open(browser, '?scene', { what: 'reading' })
      await story(page)
      await check('the four jobs are headings before the scroll reaches them', async () => {
        assert.equal(await page.getByRole('heading', { level: 3 }).count(), 4)
      })
      await check('words that are looked for are found where they are shown', async () => {
        const bad = []
        for (const i of [2, 3, 4, 5, 6]) {
          await page.evaluate(() => (getSelection().removeAllRanges(), scrollTo(0, 0)))
          await until(page, 'the top', () => window.eyes.told().words[0] === 'all')
          const word = await page.evaluate((i) => document.querySelectorAll('.chapter')[i].querySelector('.say, dt').innerText.slice(0, 24), i)
          assert(await page.evaluate((w) => window.find(w), word), `"${word}" is not found`)
          await comes(page, ids[i], `after a search for "${word}"`).catch((e) => bad.push(e.message))
        }
        assert(!bad.length, bad.join('; '))
      })
      await check('one click picks a frame while everything moves', async () => {
        await go(page, 3)
        const r = await page.locator('#frame').boundingBox()
        await page.mouse.click(r.x + r.width * 0.6, r.y + r.height / 2)
        await page.waitForTimeout(500)
        const [value, says] = await page.evaluate(() => [document.getElementById('frame').value, document.querySelector('output[for="frame"]').textContent])
        assert(Number(value) > 10, 'it stands on ' + value)
        assert.equal(says, value)
      })
    },
  ]
  try {
    await together('places', groups.map((g) => g()))
    for (let i = errors.length; i--; ) if (/CONTEXT_LOST_WEBGL: loseContext/.test(errors[i])) errors.splice(i, 1)
    await quiet('while the place is kept')
  } finally {
    await browser.close()
  }
}

run.still = async () => {
  const browser = await launch()
  try {
    for (const [size, viewport] of [['desktop', DESKTOP], ['phone', PHONE]]) {
      const page = await open(browser, '?scene', { viewport, reducedMotion: 'reduce', what: 'still, ' + size })
      const pictures = (n) => until(page, n + ' pictures', (n) => document.querySelectorAll('.chapter > .picture').length === n && !window.eyes.seen.waiting.size, n)
      // Without the paper, which is the page's own and changes with the theme by itself.
      const kept = (name) => page.evaluate((name) => [...document.querySelectorAll('.picture')].map((c, i) => (window.eyes.keep(name + i, c, true), window.eyes.drawn(c))), name)
      const unread = () => page.evaluate(() => [...document.querySelectorAll('.picture')].flatMap((c, i) => window.eyes.unread(i, c)))
      await check(`reduced motion: one picture a chapter, ${size}`, async () => {
        await mode(page, 'scene still')
        await pictures(count)
        await page.waitForTimeout(800) // the last one is drawn into its place
        const shares = await kept('first')
        shares.forEach((s, i) => assert(s > 0.02, `the picture of chapter ${i} is empty (${percent(s)})`))
        assert.deepEqual(await unread(), [], 'words that cannot be read on the picture')
        const got = await page.evaluate(() => {
          const boxes = [...document.querySelectorAll('.chapter')].map((c) => c.getBoundingClientRect())
          return {
            one: [...document.querySelectorAll('.chapter')].every((c) => c.querySelectorAll('.picture').length === 1),
            named: [...document.querySelectorAll('.picture')].filter((c) => c.getAttribute('aria-hidden') !== 'true').length,
            order: boxes.every((r, i) => !i || r.top >= boxes[i - 1].bottom - 1),
            cut: [...document.querySelectorAll('.words')].filter((w) => getComputedStyle(w).clipPath !== 'none').length,
            shown: [...document.querySelectorAll('#stage, .ruler, #hold, .hands')].filter((e) => e.checkVisibility()).map((e) => e.id || e.className),
          }
        })
        assert.deepEqual(got, { one: true, named: 0, order: true, cut: 0, shown: [] })
        return shares.map(percent).join(', ')
      })
      await check(`and not one frame after them, ${size}`, async () => {
        const frames = await page.evaluate(() => window.eyes.seen.frames)
        await page.mouse.move(200, 300)
        await page.mouse.wheel(0, 900)
        await page.waitForTimeout(1200)
        assert.deepEqual(await page.evaluate((frames) => [window.eyes.seen.frames - frames, window.eyes.seen.waiting.size], frames), [0, 0])
      })
      await check(`another theme draws them again, ${size}`, async () => {
        const theme = () => page.evaluate(() => document.documentElement.dataset.theme), was = await theme()
        for (let i = 0; i < 3 && (await theme()) === was; i++) await page.locator('footer [data-page-theme]').click()
        await page.waitForTimeout(300)
        await until(page, 'the last picture in the new theme', (n) => (window.eyes.keep('now', document.querySelectorAll('.picture')[n], true), window.eyes.apart('first' + n, 'now', 24) > 0.02), count - 1)
        await kept('second')
        for (let i = 0; i < count; i++) assert((await page.evaluate((i) => window.eyes.apart('first' + i, 'second' + i, 24), i)) > 0.02, `chapter ${i} keeps the picture of the other theme`)
        assert.deepEqual(await unread(), [], 'words that cannot be read on the picture')
      })
      await check(`the setting is followed while the page is open, ${size}`, async () => {
        await page.emulateMedia({ reducedMotion: 'no-preference' })
        await mode(page, 'scene story live')
        assert.equal(await page.locator('.picture').count(), 0)
        await go(page, 2)
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await mode(page, 'scene still')
        await pictures(count)
        assert.equal(await page.evaluate(() => window.eyes.told().words.every((w) => w === 'all')), true, 'words stay cut away')
      })
      await quiet(`still, ${size}`)
      await page.context().close()
    }
  } finally {
    await browser.close()
  }
}

/** Put into the page that is filmed. Its clock is set from here, a thirtieth of a second a frame, so that a slow machine sees
 *  each frame too; what moves goes by that clock. */
function camera({ width, height }) {
  let now = 1000
  const ask = window.requestAnimationFrame, SECOND = 30
  /** Points of 20 pixels, and the field of 341 x 256 pixels in which a flash is measured, laid every four points. */
  const W = Math.round(width / 20), H = Math.round(height / 20), WIDE = 17, HIGH = 13, QUARTER = (WIDE * HIGH) / 4
  const fields = []
  for (let y = 0; y + HIGH <= H; y += 4) for (let x = 0; x + WIDE <= W; x += 4) fields.push(Array.from({ length: WIDE * HIGH }, (_, n) => (y + Math.floor(n / WIDE)) * W + x + (n % WIDE)))
  performance.now = () => now
  window.requestAnimationFrame = (run) => ask(() => run(now))
  const line = Float32Array.from({ length: 256 }, (_, v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
  /** The most flashes in any second, and the frame it ends with. A point turns when it goes up or down by `step` after it
   *  went the other way. A field changes when, within a tenth of a second, a quarter of it more turns one way than the other:
   *  what only moves turns as many points up as down, and is no flash. A flash is a change and the one back. */
  const worst = (film, step, counts) => {
    const turns = film.map(() => new Int8Array(W * H))
    for (let k = 0; k < W * H; k++) {
      let low = film[0][k], high = low, last = 0
      for (let i = 1; i < film.length; i++) {
        const x = film[i][k]
        const way = last !== 1 && x - low >= step && counts(low) ? 1 : last !== -1 && high - x >= step && counts(x) ? -1 : 0
        if (way) {
          turns[i][k] = last = way
          low = high = x
        }
        low = last === 1 ? x : Math.min(low, x)
        high = last === -1 ? x : Math.max(high, x)
      }
    }
    let most = { n: 0, at: 0 }
    for (const field of fields) {
      const net = turns.map((t) => field.reduce((n, k) => n + t[k], 0)), changes = []
      let last = 0
      for (let i = 1; i < film.length; i++) {
        const n = net[i] + net[i - 1] + (net[i - 2] ?? 0)
        if (Math.abs(n) < QUARTER || Math.sign(n) === last) continue
        last = Math.sign(n)
        changes.push(i)
        const flashes = changes.filter((at) => at > i - SECOND).length >> 1
        if (flashes > most.n) most = { n: flashes, at: i }
      }
    }
    return most
  }
  /** The measure on films whose answer is known: what it says, and what it should. */
  window.known = () => {
    const film = (f) => Array.from({ length: 60 }, (_, i) => Float32Array.from({ length: W * H }, (_, k) => f(i / SECOND, k % W, Math.floor(k / W))))
    const on = (t, hz) => +(Math.floor(t * hz * 2 + 1e-6) % 2 === 1)
    return [
      ['a still picture', 0, (t, x) => x / W],
      ['2 a second', 2, (t) => on(t, 2)],
      ['3 a second', 3, (t) => on(t, 3)],
      ['5 a second', 5, (t) => on(t, 5)],
      ['5 a second, soft', 5, (t) => 0.4 + 0.3 * Math.sin(t * 5 * 2 * Math.PI)],
      ['5 a second, on a third of the field', 5, (t, x) => (x % WIDE < 6 ? on(t, 5) : 1)],
      ['5 a second, but small', 0, (t, x, y) => (x < 6 && y < 6 ? on(t, 5) : 1)],
      ['5 a second, but faint', 0, (t) => 0.5 + on(t, 5) * 0.05],
      ['one slow fade and back', 1, (t) => Math.abs(1 - t)],
      ['an edge that passes', 0, (t, x) => +(x < t * SECOND)],
      ['thin lines that pass', 0, (t, x) => +((x + Math.round(t * SECOND)) % 8 !== 0)],
      ['a dark figure that jumps', 0, (t, x, y) => +!(x > 20 && x < 30 && y > 10 + on(t, 5) * 4 && y < 24 + on(t, 5) * 4)],
    ].map(([name, should, f]) => ({ name, should, says: worst(film(f), 0.1, (dark) => dark < 0.8).n }))
  }
  /** Takes `frames` of the stage; `before` is called with the number of each. */
  window.film = async (frames, before) => {
    const stage = document.querySelector('#stage'), paper = getComputedStyle(document.body).backgroundColor
    // Each point is the light of all its place, or a thin stroke that passes would flicker between two of them.
    const FINE = 5, c = new OffscreenCanvas(W * FINE, H * FINE).getContext('2d', { willReadFrequently: true }), light = [], red = [], places = []
    c.imageSmoothingQuality = 'high'
    for (let i = 0; i < frames; i++) {
      before?.(i)
      await new Promise((r) => ask(() => setTimeout(r, 0)))
      now += 1000 / SECOND
      c.fillStyle = paper
      c.fillRect(0, 0, W * FINE, H * FINE)
      c.drawImage(stage, 0, 0, W * FINE, H * FINE)
      const d = c.getImageData(0, 0, W * FINE, H * FINE).data, l = new Float32Array(W * H), r = new Float32Array(W * H), sums = new Float32Array(W * H * 3)
      for (let n = 0; n < d.length / 4; n++) {
        const k = Math.floor(n / (W * FINE) / FINE) * W + Math.floor((n % (W * FINE)) / FINE)
        for (const v of [0, 1, 2]) sums[k * 3 + v] += line[d[n * 4 + v]] / FINE / FINE
      }
      for (let k = 0; k < W * H; k++) {
        const [R, G, B] = sums.subarray(k * 3, k * 3 + 3)
        l[k] = 0.2126 * R + 0.7152 * G + 0.0722 * B
        r[k] = R / (R + G + B || 1) >= 0.8 ? Math.max(0, R - G - B) * 320 : 0
      }
      light.push(l)
      red.push(r)
      places.push(window.eyes.where(scrollY))
    }
    const found = [worst(light, 0.1, (dark) => dark < 0.8), worst(red, 20, () => true)].map(({ n, at }) => ({ n, place: places[at] }))
    return { found, moved: light.some((l) => l.some((x, k) => Math.abs(x - light[0][k]) > 0.1)) }
  }
}

run.flashes = async () => {
  // WCAG 2.3.1: a flash is a change of a tenth or more of full luminance and back, the darker below 0.8, or a change to or
  // from a saturated red and back, at once in a quarter of any field of 341 x 256 pixels.
  const browser = await launch()
  try {
    await together('flashes', [['desktop', DESKTOP, 'light'], ['desktop', DESKTOP, 'dark'], ['phone', PHONE, 'light']].map(async ([size, viewport, colorScheme]) => {
      const at = `${size}, ${colorScheme}`, context = await browser.newContext({ viewport, colorScheme, hasTouch: size === 'phone', studioLang: null })
      await context.addInitScript(eyes)
      await context.addInitScript(camera, viewport)
      const page = await context.newPage()
      listen(page, 'flashes, ' + at)
      await page.goto(base + '?scene')
      // Its clock stands until a film is taken: files and pictures are waited for by ours.
      await story(page)
      const film = (what, frames, before) =>
        check(`${what}, ${at}`, async () => {
          const { found, moved } = await page.evaluate(`window.film(${frames}, ${before ?? 'undefined'})`)
          assert(moved, 'nothing was seen to move')
          const said = 'in the worst second ' + found.map(({ n, place }, k) => `${n}${k ? ' red' : ''}${n ? ` (to ${place})` : ''}`).join(', ')
          assert(found.every(({ n }) => n <= 3), said)
          return said
        })
      if (at === 'desktop, light') await check('the measure knows a flash from what only moves', async () => {
        const off = (await page.evaluate(() => window.known())).filter(({ should, says }) => says !== should)
        assert(!off.length, off.map(({ name, should, says }) => `${name}: ${says}, not ${should}`).join('; '))
      })
      await film('the first strokes', 130)
      const end = await page.evaluate((n) => window.eyes.at(n - 1), count), screens = end / viewport.height
      for (const speed of [1, 2, 4, 8, 16]) {
        await film(`scrolled through at ${speed} screens a second`, Math.ceil((screens / speed) * 30), `(i) => scrollTo(0, (i / 30) * ${speed} * innerHeight)`)
        if (speed === 1) await page.evaluate(() => (window.eyes.seen.most = { calls: 0, triangles: 0 }))
      }
      await film('and back at 8', Math.ceil((screens / 8) * 30), `(i) => scrollTo(0, ${end} - (i / 30) * 8 * innerHeight)`)
      await page.evaluate(() => scrollTo(0, window.eyes.at([...document.querySelectorAll('.chapter')].findIndex((c) => c.querySelector('#play')))))
      await page.evaluate('window.film(8)')
      await film('the strike played', 60, `(i) => i || document.getElementById('play').click()`)
      // Every frame of the ways above but the first way, on which each chapter makes what it needs once.
      await check(`the budget of a frame on the way, ${at}`, async () => {
        const { calls, triangles } = BUDGET[size], most = await page.evaluate(() => window.eyes.seen.most)
        const said = `at most ${most.calls} of ${calls} draw calls and ${Math.round(most.triangles / 1000)} of ${triangles / 1000} thousand triangles`
        assert(most.calls > 0 && most.calls <= calls && most.triangles <= triangles, said)
        return said
      })
      await context.close()
    }))
    await quiet('while it is filmed')
  } finally {
    await browser.close()
  }
}

try {
  for (const name of part ? [part] : PARTS) {
    const from = Date.now()
    console.log(name)
    if (!['files', 'dev'].includes(name)) await site()
    await run[name]().catch((e) => stopped(name, e))
    console.log(`${name}: ${((Date.now() - from) / 1000).toFixed(0)} s`)
  }
} finally {
  await server?.close()
}
if (wrong.length) {
  console.error(`\nFront page: ${wrong.length} wrong\n  ${wrong.join('\n  ')}`)
  process.exit(1)
}
console.log(`Front page passed${part ? ': ' + part : ''}`)
