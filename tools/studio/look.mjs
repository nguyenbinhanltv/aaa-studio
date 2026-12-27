// Look into the Studio without anyone's window: opens the address in a hidden, silent Chrome, runs a piece of script against
// window.__studio, prints what it returns as JSON, and can save a picture (docs/studio/agents/pictures.md). When no Studio
// runs, it starts one for this look alone, from this checkout and with this computer's store, and ends it with the browser.
//   node tools/studio/look.mjs '?project=harbour&ws=vfx&item=crane&fx=raise&step=30' --out work/look.png
//   node tools/studio/look.mjs '?project=harbour' --run 'return studio.commands.list().map((c) => c.id)'
//   --at <address>   the server (default: STUDIO, else http://127.0.0.1:5173, as npm run dev prints); this computer only
//   --run <script>   the body of an async function given `studio` (window.__studio) and `left`, the seconds until --limit;
//                    what it returns is printed
//   --out <file>     the page as a PNG; --stage saves only the stage, without the panels, buttons and messages over it.
//                    A name that ends in .mp4: the film that the script gives back, as studio.agent({ does: "film" }) does,
//                    and beside it, as a .jpg, the picture of its moments
//   --size 1366x768  the window's size
//   --limit <s>      give up after so many seconds (100) and say at which step
// The browser starts empty and is thrown away: a change the script makes is lost unless it saves the project.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { needed, ownStudio } from './own.mjs'

const fail = (why) => (console.error('look: ' + why), process.exit(1))
const usage = (why) => (console.error(`look: ${why}\nusage: node tools/studio/look.mjs '<?query or path>' [--at http://127.0.0.1:5173] [--run '<script>'] [--out <file.png> [--stage]] [--size 1366x768] [--limit 100]`), process.exit(2))
let args
try {
  args = parseArgs({ allowPositionals: true, options: { at: { type: 'string', default: process.env.STUDIO }, run: { type: 'string' }, out: { type: 'string' }, stage: { type: 'boolean' }, size: { type: 'string', default: '1366x768' }, limit: { type: 'string', default: '100' } } })
} catch (e) {
  usage(e.message)
}
const { values: opt, positionals } = args
const [width, height] = opt.size.split('x').map(Number)
if (positionals.length !== 1) usage('name one address, starting with ?project=<id>')
if (!(width >= 320 && height >= 240)) usage('--size is <width>x<height>')
if (!(opt.limit > 0)) usage('--limit is a number of seconds')
const USUAL = 'http://127.0.0.1:5173'
const url = new URL(positionals[0], opt.at || USUAL)
if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) usage('only a Studio on this computer: ' + url.hostname)
if (!url.searchParams.get('project')) usage('the address names no project: add ?project=<id>')

// A hidden browser that nobody closes would stay: the end is certain, and names the step that did not come back.
let step = 'asking the Studio for the project'
const begun = performance.now()
const end = setTimeout(() => fail(`no end after ${opt.limit} s, while ${step}`), opt.limit * 1000)
if (opt.out) opt.out = resolve(opt.out)
const FILM = /\.mp4$/i.test(opt.out ?? '')
if (FILM && !opt.run) usage('a film comes from --run: studio.agent({ does: "film", args })')

const { chromium } = await needed('playwright-core').catch((e) => fail(e.message))

// The server knows a project it cannot open, and says why: no need to wait for a page that never comes.
const project = () => fetch(new URL('/__studio/projects/' + encodeURIComponent(url.searchParams.get('project')), url), { headers: { 'X-Studio': '1' } }).then((r) => r.json(), () => null)
const asked = url.origin
let own, known = await project()
// Only at the usual address: whoever names another means the Studio that runs there.
if (!known && !opt.at && asked === USUAL) {
  step = 'starting a Studio'
  own = await ownStudio().catch((e) => fail(`no Studio runs at ${asked}, and none could be started. ${e.message.split('\n')[0]}`))
  url.port = new URL(own.at).port
  known = await project()
  console.error(`look: no Studio runs at ${asked}, so one was started for this look alone`)
}
if (!known) fail(`nothing answers at ${asked}: start the Studio with npm run dev, or name its address with --at`)
if (known.status !== 'available') fail(`${known.code}: ${known.message}`)

const NONE = /is not found at/
const launch = (channel) => chromium.launch({ channel, args: ['--mute-audio'] })
step = 'starting Chrome'
let browser, page, answer, code = 0
try {
  // On a busy computer Chrome now and then starts and never opens a window: once more with a new one.
  for (let tries = 0; !page && tries < 2; tries++) {
    browser = await launch(process.env.CHROME_CHANNEL || 'chrome').catch((e) => {
      if (process.env.CHROME_CHANNEL || !NONE.test(e.message)) throw e
      return launch('msedge') // Windows has it always
    })
    page = await Promise.race([browser.newPage({ viewport: { width, height } }), new Promise((done) => setTimeout(done, 20000))])
  }
  if (!page) throw Error('Chrome does not open a window')
  page.on('pageerror', (e) => console.error('page error: ' + e.message))
  step = 'opening the page'
  await page.goto(url.href, { timeout: opt.limit * 1000 })
  await page.waitForFunction(() => window.__studio && document.querySelector('canvas[data-ready]'), null, { timeout: opt.limit * 1000 }).catch(async () => {
    throw Error('the Studio did not open: ' + (await page.evaluate(() => document.body.innerText.trim().slice(0, 400))))
  })
  step = 'loading what the address names'
  await page.evaluate(() => window.__studio.ready) // the item the address names, with its clips
  if (opt.run) {
    step = 'running the script'
    const left = opt.limit - (performance.now() - begun) / 1000
    answer = await page.evaluate(([body, left]) => new (Object.getPrototypeOf(async function () {}).constructor)('studio', 'left', body)(window.__studio, left), [opt.run, left])
  }
  if (FILM) {
    step = 'saving the film'
    if (answer?.film) {
      const [file] = await Promise.all([
        page.waitForEvent('download'),
        page.evaluate((href) => Object.assign(document.createElement('a'), { href, download: 'film.mp4' }).click(), answer.film),
      ])
      mkdirSync(dirname(opt.out), { recursive: true })
      await file.saveAs(opt.out)
      if (answer.picture) writeFileSync(opt.out.replace(/mp4$/i, 'jpg'), Buffer.from(answer.picture, 'base64'))
      delete answer.film
      delete answer.picture
      console.error('film: ' + opt.out)
    } else if (!answer?.refused) throw Error('the script gave no film back: studio.agent({ does: "film", args }) does')
  } else if (opt.out) {
    step = 'taking the picture'
    await page.evaluate(() => window.__studio.vfx?.settled?.()) // the effects placed on the item, where the project has some
    const box = opt.stage && (await page.evaluate(() => { const { x, y, width, height } = window.__studio.ui.viewport(); return { x, y, width, height } }))
    mkdirSync(dirname(opt.out), { recursive: true })
    await page.screenshot({ path: opt.out, ...(box ? { clip: box, style: 'body * { visibility: hidden !important } canvas[data-ready] { visibility: visible !important }' } : {}) })
    console.error('picture: ' + opt.out)
  }
  // A link to a Studio that ends in a moment leads nowhere: it gets the address the user's own one has.
  if (opt.run) console.log(JSON.stringify(answer ?? null, null, 1).replaceAll(url.origin, asked))
} catch (e) {
  const none = NONE.test(e.message)
  console.error('look: ' + (none ? 'neither Chrome nor Edge is installed here, and a picture needs one of them' : e.message.split('\n')[0]))
  // Codex runs commands in a sandbox where Chrome closes as it starts.
  if (step === 'starting Chrome' && !none) console.error('look: Chrome did not start. Inside a sandbox it cannot: ask the user to allow this command outside it, or give them the link and say you have no picture')
  code = 1
}
// What was asked for is there, or it is said why not: from here on nothing may turn it into a failure.
clearTimeout(end)
await Promise.race([Promise.all([browser?.close(), own?.close()]).catch(() => {}), new Promise((done) => setTimeout(done, 5000))])
process.exit(code) // Playwright ends a Chrome that is still there
