// What a change does to the look of the docs: every written page, and a page of each kind of reference, before and after,
// wide and light (1440), narrow and dark (390). Lists the pages that look different and writes both pictures of each, with
// the changed parts marked, to work/docs-look. Chrome, headless and muted.
//   node tools/test/docs-look.mjs <before> [<after>]     each a folder of a build, or an address such as
//                                                        https://studio.example; without <after>, work/docs-site
// Ends with 1 when a page differs, as diff does: an answer, not a mistake. No gate runs it.
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { NAV } from '../../apps/docs/nav.mjs'

const [before, after = 'work/docs-site'] = process.argv.slice(2)
if (!before) throw Error('node tools/test/docs-look.mjs <before> [<after>]')
const OUT = resolve('work/docs-look')
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' }
const servers = []
/** The address a build is at: a folder is served from here. */
async function addressOf(where) {
  if (/^https?:/.test(where)) return new URL(where).origin
  const root = resolve(where)
  if (!existsSync(join(root, 'index.html'))) throw Error(`${where} is no build of the docs`)
  const server = createServer((ask, answer) => {
    const path = join(root, decodeURIComponent(new URL(ask.url, 'http://x').pathname).replace(/^\/docs/, ''))
    const file = existsSync(path) && statSync(path).isDirectory() ? join(path, 'index.html') : path
    // As on the server: a page that is not there is the site's own page about that.
    if (!file.startsWith(root) || !existsSync(file)) return answer.writeHead(404, { 'content-type': TYPES['.html'] }).end(readFileSync(join(root, '404.html')))
    answer.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file))
  })
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
  servers.push(server)
  return `http://127.0.0.1:${server.address().port}`
}

const PAGES = NAV.flatMap((g) => g.items).flatMap((slug) => (slug === 'index' ? ['/docs', '/docs/vi'] : ['/docs/' + slug, '/docs/vi/' + slug]))
PAGES.push('/docs/reference/http-api', '/docs/reference/mcp-tools', '/docs/reference/project-api', '/docs/reference/studio/shortcuts', '/docs/404.html')
const VIEWS = [{ width: 1440, height: 900, colorScheme: 'light' }, { width: 390, height: 844, colorScheme: 'dark' }]

rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] })
const found = []
try {
  const sides = [await addressOf(before), await addressOf(after)]
  // Styles, scripts, fonts and pictures are named by what is in them: a page with the same HTML looks the same.
  const html = async (site, path) => (await (await fetch(site + path)).text()).replace(/https?:\/\/[^/"]+/g, '')
  const other = (await Promise.all(PAGES.map(async (path) => [path, (await html(sides[0], path)) !== (await html(sides[1], path))]))).filter(([, is]) => is).map(([path]) => path)
  console.log(`${other.length} of ${PAGES.length} pages have other HTML`)
  const jobs = other.flatMap((path) => VIEWS.map((view) => ({ path, view })))
  const worker = async () => {
    const judge = await browser.newPage()
    const pages = new Map()
    const pageOf = async (site, view) => pages.get(site + view.width) ?? pages.set(site + view.width, await browser.newPage({ viewport: view, colorScheme: view.colorScheme, reducedMotion: 'reduce' })).get(site + view.width)
    for (let job; (job = jobs.shift()); ) {
      const { path, view } = job
      const shots = await Promise.all(sides.map(async (site) => {
        const page = await pageOf(site, view)
        await page.goto(site + path, { waitUntil: 'load' })
        // A picture further down is asked for only when it comes near.
        await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].filter((i) => i.offsetParent).map((i) => ((i.loading = 'eager'), i.decode().catch(() => {})))]))
        return page.screenshot({ fullPage: true })
      }))
      if (shots[0].equals(shots[1])) continue
      const { share, marked } = await judge.evaluate(async (two) => {
        const [a, b] = await Promise.all(two.map(async (data) => createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob())))
        const width = Math.max(a.width, b.width), height = Math.max(a.height, b.height)
        const pixels = (image) => { const c = new OffscreenCanvas(width, height).getContext('2d'); c.drawImage(image, 0, 0); return c.getImageData(0, 0, width, height) }
        const one = pixels(a), other = pixels(b)
        let changed = 0
        for (let i = 0; i < one.data.length; i += 4) {
          const apart = Math.max(...[0, 1, 2, 3].map((k) => Math.abs(one.data[i + k] - other.data[i + k]))) > 24
          changed += apart
          // The page after, faint, and what changed in red.
          for (let k = 0; k < 3; k++) other.data[i + k] = apart ? [230, 0, 40][k] : 200 + other.data[i + k] * 0.2
          other.data[i + 3] = 255
        }
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        canvas.getContext('2d').putImageData(other, 0, 0)
        return { share: changed / (width * height), marked: canvas.toDataURL('image/png').slice(22) }
      }, shots.map((s) => s.toString('base64')))
      if (!share) continue
      const name = `${path.slice(1).replaceAll('/', '-')}-${view.width}`
      writeFileSync(join(OUT, name + '-1-before.png'), shots[0])
      writeFileSync(join(OUT, name + '-2-after.png'), shots[1])
      writeFileSync(join(OUT, name + '-3-changed.png'), Buffer.from(marked, 'base64'))
      found.push({ share, name: `${path}  ${view.width} ${view.colorScheme}` })
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker))
} finally {
  await browser.close()
  for (const s of servers) s.close()
}
for (const { share, name } of found.sort((a, b) => b.share - a.share)) console.log(`${(share * 100).toFixed(2).padStart(6)} %  ${name}`)
console.log(found.length ? `${found.length} pictures differ: work/docs-look` : 'every page looks the same')
process.exitCode = found.length ? 1 : 0
