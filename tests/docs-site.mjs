// The docs at /docs (apps/docs, docs/development/docs-site.md): built, and served by the program that serves them on the
// server (apps/host/server.ts). Headless and muted.
//   node tests/docs-site.mjs [links|page|outside] [<folder of a build>]   links and page, or one part; without a folder it
//           builds one
//   links   no browser: every page, link, anchor and file; one address a page; the pairs of languages; the Markdown of
//           each page, llms.txt, the schemas, robots and the sitemap; what a first visit weighs
//   page    in Chrome: widths, light and dark and the choice kept, only greys, axe, search in both languages by keyboard,
//           "Copy page", and the text without scripts
//   outside asks every page of another site that ours link to. Only by name: the network decides it, so no gate runs it;
//           GitHub does once a week (.github/workflows/docs-links.yml). A site that refuses programs is listed, not wrong
import { temporary } from './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { gzipSync } from 'node:zlib'
import { build } from 'esbuild'
import { NAV } from '../apps/docs/nav.mjs'
import { ask, clean, ports } from './lib/hosted.mjs'

const parts = process.argv.slice(2), part = parts.find((a) => ['links', 'page', 'outside'].includes(a)), made = parts.find((a) => a !== part)
const does = (name) => (part ? part === name : name !== 'outside')
const REPO = 'https://github.com/nguyenbinhanltv/aaa-studio'
const SITE = 'https://studio.example'
const tmp = temporary('aaa-docs-').path
const landing = join(tmp, 'landing'), root = join(landing, 'docs')
mkdirSync(landing)
writeFileSync(join(landing, 'index.html'), '<!doctype html><title>front page</title>')
if (made) cpSync(resolve(made), root, { recursive: true })
else {
  if (!existsSync('apps/docs/node_modules')) throw Error('the docs have no packages yet: npm --prefix apps/docs ci --ignore-scripts')
  await promisify(execFile)(process.execPath, ['--run', 'build'], { cwd: 'apps/docs', env: { ...process.env, AAA_SITE: SITE, DOCS_OUT: root }, maxBuffer: 2 ** 26 })
}
await build({ entryPoints: ['apps/host/server.ts'], bundle: true, platform: 'node', format: 'esm', target: 'node24', loader: { '.css': 'text' }, outfile: join(tmp, 'server.mjs'), logLevel: 'error' })
const child = spawn(process.execPath, [join(tmp, 'server.mjs'), 'landing'], { cwd: tmp, env: { ...clean, PORT: '0', AAA_BUILD: landing }, stdio: ['ignore', 'pipe', 'pipe'] })
process.once('exit', () => child.kill('SIGKILL'))
const it = { child, said: '' }
for (const s of [child.stdout, child.stderr]) s.on('data', (b) => (it.said += b))
const [{ port }] = await ports(it, 'front page')

const all = readdirSync(root, { recursive: true, encoding: 'utf8' }).map((f) => f.replaceAll('\\', '/'))
const addresses = all.filter((f) => f === 'index.html' || f.endsWith('/index.html')).map((f) => ('/docs/' + f).replace(/\/index\.html$/, ''))
const written = NAV.flatMap((g) => g.items)
const text = (html) => html.replaceAll('&amp;', '&').replaceAll('&#39;', "'").replaceAll('&quot;', '"')
const attribute = (tag, name) => { const found = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return found && text(found[1]) }
const VIETNAMESE = /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i

if (does('links')) {
  // Some at a time: a system refuses more than about a hundred new connections at once.
  const pages = new Map()
  for (let i = 0; i < addresses.length; i += 32) for (const [at, page] of await Promise.all(addresses.slice(i, i + 32).map(async (at) => [at, await ask(port, at)]))) pages.set(at, page)
  assert(pages.size > 100, `${pages.size} pages`)
  const ids = new Map([...pages].map(([at, p]) => [at, new Set([...p.text.matchAll(/\sid="([^"]+)"/g)].map((m) => text(m[1])))]))
  const elsewhere = new Set(['/', '/vi', '/agents', '/vi/agents', '/studio']) // of the site, made by other builds
  const lost = new Map(), files = new Map()
  // What is in the repository, or will be with the next commit; and the folders.
  const kept = new Set((await promisify(execFile)('git', ['-c', 'core.quotePath=false', 'ls-files', '--cached', '--others', '--exclude-standard'], { maxBuffer: 2 ** 26 })).stdout.split('\n').flatMap((f) => f.split('/').map((_, i, all) => all.slice(0, i + 1).join('/'))))
  const lose = (what, at) => lost.set(what, [...(lost.get(what) ?? []), at])
  const file = async (path) => files.get(path) ?? files.set(path, await ask(port, path)).get(path)
  for (const [at, page] of pages) {
    assert.deepEqual([at, page.status, page.headers['content-type'], page.headers['cache-control']], [at, 200, 'text/html; charset=utf-8', 'public, no-cache'])
    for (const [tag, kind] of page.text.matchAll(/<(a|link|script|img|source|iframe)\b[^>]*>/g)) {
      const to = attribute(tag, kind === 'a' || kind === 'link' ? 'href' : 'src')
      if (!to) continue
      if (!URL.canParse(to, SITE + at)) { lose('not an address: ' + to, at); continue }
      const url = new URL(to, SITE + at), path = url.pathname.replace(/(.)\/$/, '$1')
      if (url.origin !== SITE) {
        // Nothing is loaded from another site; a link to one is a link.
        if (kind !== 'a') lose(`${kind} from another site: ${to}`, at)
        else if (url.protocol !== 'https:' && url.protocol !== 'mailto:' && !['localhost', '127.0.0.1'].includes(url.hostname)) lose('not https: ' + to, at)
        const [, ours] = to.startsWith(REPO + '/') ? /\/(?:blob|tree|edit)\/main\/([^#?]+)/.exec(to) ?? [] : []
        if (ours && !kept.has(decodeURIComponent(ours).replace(/\/$/, ''))) lose('no such file in the repository: ' + to, at)
        continue
      }
      if (url.pathname !== path && path !== '/') lose('a slash too many: ' + to, at)
      if (pages.has(path)) {
        if (url.hash && !ids.get(path).has(decodeURIComponent(url.hash.slice(1)))) lose('no such heading: ' + decodeURIComponent(to), at)
      } else if (!elsewhere.has(path) && (!path.startsWith('/docs/') || (await file(path)).status !== 200)) lose('no such page: ' + to, at)
    }
  }
  assert.deepEqual([...lost].map(([what, from]) => `${what}   on ${[...new Set(from)].slice(0, 3).join(', ')}`), [], 'links that lead nowhere')

  // One address a page, whatever is typed; a page that is not there says so in the site's own words.
  for (const at of ['/docs', '/docs/start/quickstart', '/docs/vi']) assert.deepEqual([(await ask(port, at + '/?a=b')).status, (await ask(port, at + '/?a=b')).headers.location], [301, at + '?a=b'])
  for (const at of ['/docs/nothing', '/docs/vi/nothing', '/docs/nothing/', '/docs/../server.mjs', '/docs/%2e%2e/index.html', '/docs//evil.example/', '/docs/start']) {
    const none = await ask(port, at)
    assert.deepEqual([at, none.status, none.headers['content-type'], none.headers['cache-control'], none.headers.location], [at, 404, 'text/html; charset=utf-8', 'no-store', undefined])
    assert.match(none.text, /<html[^>]*lang="en"/)
  }
  assert.equal((await ask(port, '/docsx')).headers['content-type'], 'text/plain')
  assert.equal((await ask(port, '/docs/nothing', { method: 'HEAD' })).bytes.length, 0)

  // What a browser may keep: what is named by its content for good, a text file never (Cloudflare would).
  for (const f of all.filter((f) => /^_a\/.*\.(css|js|woff2)$/.test(f))) {
    const { headers } = await ask(port, '/docs/' + f)
    assert.equal(headers['cache-control'], /\/ec\./.test(f) ? 'public, no-cache' : 'public, max-age=31536000, immutable', f)
  }

  // Both languages: every written page in each, with the same sections, code and tables; each names the other.
  const shape = (html) => { const main = html.slice(html.indexOf('sl-markdown-content')); return { sections: main.match(/<h[23]\b/g)?.length, code: main.match(/<pre\b/g)?.length, rows: main.match(/<tr\b/g)?.length, steps: main.match(/class="sl-steps"/g)?.length } }
  const titles = new Map()
  for (const slug of written) {
    const en = slug === 'index' ? '/docs' : '/docs/' + slug, vi = slug === 'index' ? '/docs/vi' : '/docs/vi/' + slug
    assert(pages.has(en) && pages.has(vi), slug + ' is not there in both languages')
    assert.deepEqual(shape(pages.get(vi).text), shape(pages.get(en).text), slug + ': the two languages are not the same page')
    for (const [at, lang] of [[en, 'en'], [vi, 'vi']]) {
      const html = pages.get(at).text, tags = [...html.matchAll(/<link\b[^>]*>/g)].map((m) => m[0])
      assert.match(html, new RegExp(`<html[^>]*\\slang="${lang}"`), at)
      assert.deepEqual([at, tags.filter((t) => /rel="canonical"/.test(t)).map((t) => attribute(t, 'href'))], [at, [SITE + at]])
      assert.deepEqual([at, Object.fromEntries(tags.filter((t) => /hreflang=/.test(t)).map((t) => [attribute(t, 'hreflang'), attribute(t, 'href')]))], [at, { en: SITE + en, vi: SITE + vi, 'x-default': SITE + en }])
      const about = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)[1])['@graph']
      assert.deepEqual([at, about[0].url, about[0].inLanguage, about[1].itemListElement.at(-1).item], [at, SITE + at, lang, SITE + at])
      const picture = /<meta property="og:image" content="([^"]+)"/.exec(html)[1]
      assert.deepEqual([picture, (await file(picture.slice(SITE.length))).status], [`${SITE}/docs/share-${lang}.jpg`, 200])
      const [, title] = /<title>([^<]+)/.exec(html)
      assert(!titles.has(lang + title), `${at} has the title of ${titles.get(lang + title)}`)
      titles.set(lang + title, at)
      const body = (await ask(port, `/docs/${slug === 'index' ? (lang === 'vi' ? 'vi/index' : 'index') : at.slice(6)}.md`)).text
      assert.equal(VIETNAMESE.test(body.replace(/\bTiếng Việt\b|“[^”]*”|"\w+Vi": "[^"]*"/g, '')), lang === 'vi', at + ' is written in another language')
    }
  }
  // A reference page is English under both addresses, and only the English one counts.
  for (const at of addresses.filter((a) => a.startsWith('/docs/vi/reference/'))) {
    const html = pages.get(at).text
    assert.match(html, new RegExp(`<link rel="canonical" href="${SITE}${at.replace('/docs/vi/', '/docs/')}"`), at)
    assert.doesNotMatch(html, /hreflang="(en|vi|x-default)" href="https/, at)
  }

  // For agents: each page as Markdown, and the lists of them.
  const [list, small, full, twin] = await Promise.all(['/docs/llms.txt', '/docs/llms-small.txt', '/docs/llms-full.txt', '/llms.txt'].map((p) => ask(port, p)))
  for (const p of [list, small, full, twin]) assert.deepEqual([p.status, p.headers['content-type'], p.headers['cache-control']], [200, 'text/plain; charset=utf-8', 'no-store'])
  assert.equal(twin.text, list.text)
  assert.match(list.text, /^# AAA Studio\n\n> /)
  const listed = [...list.text.matchAll(/\]\((https:[^)]+)\)/g)].map((m) => m[1])
  for (const to of listed) {
    assert(to.startsWith(SITE + '/'), to)
    if (elsewhere.has(to.slice(SITE.length))) continue
    const page = await ask(port, to.slice(SITE.length))
    assert.equal(page.status, 200, to)
    if (!to.endsWith('.md')) continue
    assert.equal(page.headers['content-type'], 'text/markdown; charset=utf-8')
    assert.match(page.text, /^# \S/, to)
    const left = page.text.replace(/^ *```[\s\S]*?^ *```/gm, '').replace(/`[^`\n]*`/g, '').match(/^import .*|<\/?[A-Z]\w+[ >]|\]\((?!https:|http:|#|mailto:).{0,60}/m)?.[0]
    assert.equal(left, undefined, to + ' holds what only the site understands')
  }
  const english = addresses.filter((a) => !/^\/docs\/vi(\/|$)/.test(a))
  assert.equal(listed.filter((l) => l.endsWith('.md')).length, english.length, 'llms.txt does not list every page')
  assert(small.bytes.length < 100_000 && small.bytes.length < full.bytes.length, `llms-small.txt: ${small.bytes.length} bytes`)

  // The schemas say where they are, and are JSON.
  for (const f of all.filter((f) => /^schemas\/.*\.json$/.test(f))) assert.equal((await ask(port, '/docs/' + f)).json.$id, `${SITE}/docs/${f}`)
  // The sitemap: what search engines should show, each page once.
  const maps = [...(await ask(port, '/docs/sitemap-index.xml')).text.matchAll(/<loc>([^<]+)/g)].map((m) => m[1].slice(SITE.length))
  const found = (await Promise.all(maps.map((m) => ask(port, m)))).flatMap((m) => [...m.text.matchAll(/<loc>([^<]+)/g)].map((n) => n[1]))
  assert.deepEqual(found.sort(), addresses.filter((a) => !a.startsWith('/docs/vi/reference/')).map((a) => SITE + a).sort())

  // What a first visit loads, packed: the page, its styles, its scripts, the two fonts of its language.
  const kb = (n) => Math.round(n / 102.4) / 10
  const page = pages.get('/docs/vi/start/quickstart').text
  const loads = [...new Set([...page.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="(\/docs\/_a\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]))].filter((f) => !/print/.test(f))
  const packed = Object.fromEntries([['html', gzipSync(page).length], ...(await Promise.all(loads.map(async (f) => [f.split('.').pop(), gzipSync((await file(f)).bytes).length])))].reduce((sum, [kind, n]) => sum.set(kind, (sum.get(kind) ?? 0) + n), new Map()))
  assert(packed.js < 20_000 && packed.css < 30_000 && packed.html < 20_000, `a first visit got heavier: ${JSON.stringify(packed)}`)
  console.log(`links ok: ${pages.size} pages, ${written.length} in both languages; ${listed.length} in llms.txt, llms-small.txt ${kb(small.bytes.length)} KB, llms-full.txt ${kb(full.bytes.length)} KB; a page is ${kb(packed.html)} KB, its styles ${kb(packed.css)}, its scripts ${kb(packed.js)}, packed`)
}

if (does('outside')) {
  const from = new Map()
  for (const at of addresses.filter((a) => !a.startsWith('/docs/vi/reference/')))
    for (const [tag] of (await ask(port, at)).text.matchAll(/<a\b[^>]*>/g)) {
      const to = attribute(tag, 'href')
      if (!to?.startsWith('https://') || new URL(to).hostname.endsWith('.example') || new RegExp(`^${REPO}/(blob|tree|edit)/`).test(to)) continue
      const url = to.replace(/#.*/, '')
      from.set(url, [...(from.get(url) ?? []), at])
    }
  // One site at a time gets one question at a time.
  const sites = Map.groupBy(from.keys(), (url) => new URL(url).host)
  const gone = [], unsure = []
  const answer = async (url) => {
    for (let n = 1; ; n++) {
      const said = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20_000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; docs-link-check)', accept: 'text/html,*/*' } })
        .then(async (r) => (await r.body?.cancel(), r.status), (e) => e.cause?.code ?? e.name)
      if ((typeof said === 'number' && said < 500 && said !== 429) || n === 3) return said
      await new Promise((ok) => setTimeout(ok, 3000 * n))
    }
  }
  await Promise.all([...sites.values()].map(async (urls) => {
    for (const url of urls) {
      const said = await answer(url)
      if (said >= 200 && said < 400) continue
      ;(said === 404 || said === 410 || said === 'ENOTFOUND' ? gone : unsure).push(`${said}  ${url}   on ${[...new Set(from.get(url))].slice(0, 3).join(', ')}`)
    }
  }))
  if (unsure.length) console.log(`no clear answer from ${unsure.length}; look at them by hand:\n  ${unsure.sort().join('\n  ')}`)
  assert.deepEqual(gone.sort(), [], 'pages of other sites that are gone')
  console.log(`outside ok: ${from.size} pages of ${sites.size} other sites`)
}

if (does('page')) {
  const { chromium } = await import('playwright-core')
  const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] })
  const at = `http://127.0.0.1:${port}`
  const wrong = []
  const open = async (path, options = {}) => {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light', permissions: ['clipboard-read', 'clipboard-write'], ...options })).newPage()
    page.on('pageerror', (e) => wrong.push(`${path}: ${e.message}`))
    page.on('console', (m) => m.type() === 'error' && !/404/.test(path + m.text()) && wrong.push(`${path}: ${m.text()}`))
    page.on('request', (r) => !r.url().startsWith(at) && !/^(data|blob):/.test(r.url()) && wrong.push(`${path} asks ${r.url()}`))
    await page.goto(at + path, { waitUntil: 'load' })
    return page
  }
  const shut = (page) => page.context().close()
  const SAMPLE = ['/docs', '/docs/vi/start/quickstart', '/docs/modules/character-workshop', '/docs/vi/start/glossary', '/docs/contracts/release-bundle', '/docs/reference/project-api/practice', '/docs/vi/contracts/project', '/docs/reference/studio/shortcuts', '/docs/reference/http-api', '/docs/404-nothing']
  try {
    // A busy computer lays the page out for its new width a moment before the rules for that width hold.
    const resized = async (page, width) => {
      await page.setViewportSize({ width, height: 900 })
      await page.waitForFunction((w) => matchMedia(`(width: ${w}px)`).matches, width)
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))))
    }
    // Widths: nothing wider than the window; one column, then two from 800, then three from 1152.
    await Promise.all(SAMPLE.map(async (path) => {
      const page = await open(path)
      for (const width of [320, 375, 414, 768, 800, 1024, 1152, 1440, 1920]) {
        await resized(page, width)
        const seen = await page.evaluate(() => {
          const shown = (s) => { const e = document.querySelector(s); return !!e && e.checkVisibility({ visibilityProperty: true }) && e.getBoundingClientRect().width > 0 }
          return { wide: document.documentElement.scrollWidth, left: shown('#starlight__sidebar'), right: shown('starlight-toc'), menu: shown('.sl-menu-button') }
        })
        assert.equal(seen.wide, width, `${path} is ${seen.wide} px wide in a window of ${width}`)
        if (!path.includes('404')) assert.deepEqual([path, width, seen.left, seen.right, seen.menu], [path, width, width >= 800, width >= 1152, width < 800])
      }
      // With letters twice as large in the browser's own settings, still nothing is wider than the window.
      await (await page.context().newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } })
      for (const width of [768, 1024, 1440]) {
        await resized(page, width)
        const seen = await page.evaluate(() => [getComputedStyle(document.documentElement).fontSize, document.documentElement.scrollWidth])
        assert.deepEqual([path, ...seen], [path, '32px', width])
      }
      await shut(page)
    }))
    // The menu of a phone: what a finger must hit is 40 px, and the keyboard gets out again.
    const phone = await open('/docs/vi/start/quickstart', { viewport: { width: 375, height: 800 }, hasTouch: true, isMobile: true })
    await phone.locator('.sl-menu-button').focus()
    await phone.keyboard.press('Enter')
    await phone.locator('#starlight__sidebar a').first().waitFor({ state: 'visible' })
    await phone.keyboard.press('Escape')
    await phone.locator('#starlight__sidebar a').first().waitFor({ state: 'hidden' })
    assert(await phone.evaluate(() => document.activeElement.closest('starlight-menu-button, .sl-menu-button')), 'the menu closes and the keyboard is lost')
    await phone.tap('.sl-menu-button')
    const touched = await phone.evaluate(() => [...document.querySelectorAll('header a, header button, .page-title button, .page-title a, mobile-starlight-toc summary, #starlight__sidebar a, #starlight__sidebar summary, #starlight__sidebar select, #starlight__sidebar button')].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => [Math.round(e.getBoundingClientRect().height), e.innerText?.trim().slice(0, 30) || e.className]))
    assert(touched.length > 20, `only ${touched.length} things to touch`)
    assert.deepEqual(touched.filter(([h]) => h < 40), [], 'too small for a finger')
    await phone.locator('#starlight__sidebar a[href="/docs/vi/start/first-project"]').tap()
    await phone.waitForURL(at + '/docs/vi/start/first-project')
    await shut(phone)

    // Light and dark: the system's at first, then the reader's own, kept, and the Studio's (one setting for both).
    for (const colorScheme of ['light', 'dark']) {
      const page = await open('/docs', { colorScheme }), other = colorScheme === 'light' ? 'dark' : 'light'
      const now = () => page.evaluate(() => [document.documentElement.dataset.theme, localStorage.getItem('aaa_studio_theme_v1')])
      assert.deepEqual(await now(), [colorScheme, null])
      const button = page.locator('header theme-button button')
      await button.click() // system, the other one, the one the system has, system again: the round of the Studio's button
      assert.deepEqual(await now(), [other, other])
      await page.addInitScript(() => new MutationObserver((_, o) => document.body && (o.disconnect(), (window.first = document.documentElement.dataset.theme))).observe(document, { childList: true, subtree: true }))
      await page.goto(at + '/docs/start/quickstart')
      assert.equal(await page.evaluate(() => window.first), other, 'the page is drawn in the other theme first')
      await button.click()
      assert.deepEqual(await now(), [colorScheme, colorScheme])
      await button.click()
      assert.deepEqual(await now(), [colorScheme, null])
      await shut(page)
    }

    // A picture of the Studio is in the page's language and theme, and only that one is loaded.
    for (const [path, lang] of [['/docs/modules/animation', 'en'], ['/docs/vi/modules/animation', 'vi']])
      for (const colorScheme of ['light', 'dark']) {
        const page = await open(path, { colorScheme })
        await page.waitForFunction(() => [...document.querySelectorAll('.shot img')].some((i) => i.naturalWidth))
        const loaded = await page.evaluate(() => [...document.querySelectorAll('.shot img')].filter((i) => i.naturalWidth).map((i) => [i.checkVisibility(), Math.abs(i.naturalWidth / i.naturalHeight - i.width / i.height) < 0.02, new URL(i.src).pathname]))
        assert.equal(loaded.length, 1)
        assert.deepEqual(loaded[0].slice(0, 2), [true, true])
        assert(loaded[0][2].includes(`-${lang}-${colorScheme}-`), loaded[0][2])
        await shut(page)
      }

    // Only greys, and no serious fault of axe, in both themes.
    const faults = []
    await Promise.all(SAMPLE.flatMap((path) => ['light', 'dark'].map(async (colorScheme) => {
      const page = await open(path, { colorScheme })
      const colours = await page.evaluate(() => {
        const used = new Map(), pen = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })
        for (const e of document.querySelectorAll('body, body *')) for (const s of [getComputedStyle(e)]) for (const c of [s.color, s.backgroundColor, s.borderTopColor, s.outlineColor, s.fill]) if (!used.has(c)) used.set(c, e)
        return [...used].filter(([c]) => {
          pen.clearRect(0, 0, 1, 1), (pen.fillStyle = '#000'), (pen.fillStyle = c), pen.fillRect(0, 0, 1, 1)
          const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data
          return a > 0 && Math.max(r, g, b) - Math.min(r, g, b) > 6
        }).map(([c, e]) => c + ' ' + e.outerHTML.slice(0, 120))
      })
      faults.push(...colours.map((c) => `${path} in ${colorScheme}, a colour: ${c}`))
      await page.addScriptTag({ content: axe })
      const found = await page.evaluate(async () => (await window.axe.run()).violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target).join(' ')}`))
      faults.push(...found.map((f) => `${path} in ${colorScheme}, ${f}`))
      await shut(page)
    })))
    assert.deepEqual(faults.sort(), [])

    // Search: by keyboard alone, loaded only when asked for, and it finds what people type, with and without accents.
    const QUERIES = {
      '/docs': [['quickstart', '/start/quickstart'], ['fireball', ''], ['project.json', '/contracts/project'], ['capabilities', '/contracts/project'], ['undo', '/reference/studio/undo-and-notes'], ['ctrl+k', '/reference/studio'], ['mcp', '/reference/mcp-tools'], ['hit-stop', '/modules/training-room'], ['backup', '/modules/notes-and-versions'], ['sandbox', '/modules/training-room'], ['blender', '/pipeline/blender-setup'], ['elevenlabs', '/pipeline/audio-elevenlabs'], ['foley', '/pipeline/audio-foley'], ['foot sliding', '/modules/animation'], ['meshopt', '/pipeline/optimize'], ['license', '/contracts/sources'], ['PracticeFighter', '/reference/project-api/practice'], ['StageSource', '/reference/project-api/effects']],
      '/docs/vi': [['bat dau nhanh', '/vi/start/quickstart'], ['dự án đầu tiên', '/vi/start/first-project'], ['du an dau tien', '/vi/start/first-project'], ['ket noi agent', '/vi/start/connect-agent'], ['quy trinh tai nguyen', '/vi/pipeline/overview'], ['đường dẫn', '/vi/'], ['duong dan', '/vi/'], ['nang luc', '/vi/contracts/project'], ['phong tap', '/vi/modules/training-room'], ['khung trúng đòn', '/vi/'], ['khung trung don', '/vi/'], ['giong noi', '/vi/pipeline/audio-voice'], ['hoan tac', '/vi/modules/notes-and-versions'], ['truot chan', '/vi/modules/animation'], ['giam dung luong', '/vi/pipeline/optimize'], ['đối thủ', '/vi/modules/training-room'], ['Đặt hiệu ứng', '/vi/']],
    }
    for (const [path, queries] of Object.entries(QUERIES)) {
      const page = await open(path)
      const asked = []
      page.on('request', (r) => asked.push(new URL(r.url()).pathname))
      await page.waitForTimeout(300)
      assert(!asked.some((p) => p.includes('/pagefind/')), 'the index is loaded before anybody searches')
      const box = page.locator('doc-search dialog'), input = box.locator('input')
      for (const keys of ['Control+k', 'Meta+k', '/']) {
        await page.keyboard.press(keys)
        assert(await box.evaluate((d) => d.open), keys + ' does not open the search')
        await page.keyboard.press('Escape')
        assert(!(await box.evaluate((d) => d.open)), 'Escape does not close the search')
      }
      await page.keyboard.press('Control+k')
      for (const [query, want] of queries) {
        await input.fill('')
        await page.waitForFunction(() => !document.querySelector('doc-search [role=option]'))
        await input.fill(query)
        await page.waitForSelector('doc-search [role=option]', { timeout: 5000 }).catch(() => assert.fail(`nothing found for "${query}" in ${path}`))
        const links = await box.locator('[role=option]').evaluateAll((rows) => rows.map((r) => [r.getAttribute('href'), r.className]))
        assert(links.every(([href]) => !/\/(#|$)/.test(href)), `a result has a slash too many: ${links}`)
        const pages = links.filter(([, kind]) => kind === 'page').map(([href]) => href)
        assert(pages.slice(0, 3).some((href) => href.includes(want)), `"${query}" in ${path} finds ${pages.slice(0, 3)}, not ${want}`)
        assert(!/[ḍḌ]/.test(await box.innerText()), `"${query}" shows the index's own letters`)
      }
      await input.fill('')
      await page.waitForFunction(() => !document.querySelector('doc-search [role=option]'))
      await input.fill(queries[0][0])
      await page.waitForSelector('doc-search [role=option][aria-selected=true]')
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press('ArrowUp')
      const chosen = await box.locator('[aria-selected=true]').getAttribute('href')
      await page.keyboard.press('Enter')
      await page.waitForURL((u) => u.pathname === chosen.split('#')[0], { timeout: 5000 }).catch(() => assert.fail(`Enter on ${chosen} leads to ${page.url()}`))
      const from = page.url()
      await page.keyboard.press('/')
      await input.fill(queries[0][0])
      await box.locator('[role=option]').nth(1).click()
      await page.waitForURL((u) => u.href !== from, { timeout: 5000 }).catch(() => assert.fail('a click on a result leads nowhere'))
      await shut(page)
    }
    // Pagefind falls back to the beginning of a word, so only another script finds nothing.
    const none = await open('/docs')
    await none.keyboard.press('Control+k')
    await none.locator('doc-search input').fill('測試')
    await none.waitForFunction(() => /“測試”/.test(document.querySelector('doc-search [role=status]').textContent))

    // The first Tab offers the way past the menus; "Copy page" gives the Markdown.
    await none.goto(at + '/docs/start/quickstart')
    await none.keyboard.press('Tab')
    assert.equal(await none.evaluate(() => document.activeElement.getAttribute('href')), '#_top')
    await none.locator('copy-page button').click()
    await none.waitForFunction(() => document.querySelector('copy-page button').innerText.includes('Copied'))
    // The Windows clipboard returns CRLF for the page's LF line breaks.
    const copied = await none.evaluate(() => navigator.clipboard.readText())
    assert.equal(copied.replaceAll('\r\n', '\n'), (await ask(port, '/docs/start/quickstart.md')).text)
    await shut(none)

    // Without scripts everything can still be read and followed.
    const plain = await open('/docs/vi/start/quickstart', { javaScriptEnabled: false })
    assert(await plain.locator('main h1').isVisible())
    assert(await plain.locator('#starlight__sidebar a[href="/docs/vi/start/first-project"]').isVisible())
    await shut(plain)
    assert.deepEqual([...new Set(wrong)], [])
    console.log(`page ok: ${SAMPLE.length} pages at 9 widths and in both themes, ${Object.values(QUERIES).flat().length} searches`)
  } finally {
    await browser.close()
  }
}
child.kill('SIGTERM')
