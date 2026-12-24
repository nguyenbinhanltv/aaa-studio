// Studio v3 B1: the Studio's frame shows at once, a stepped loading screen fills its viewport cell, and a start-up
// error gets a screen of its own (apps/studio/boot-screen.ts, the static frame in index.html). Headless and muted.
//   node tests/studio-boot.mjs <buildDir> [shots] [--shots <dir>]
//   shots     only take the start-up pictures and print what shows (for a build from before B1); no checks
//   --shots   where the pictures go (default <buildDir>/boot-shots, outside git)
// Checks, each in a fresh context (cold cache):
//   1. /: at 0.5 s the top bar and the rail are on screen and on top (elementFromPoint), the old HUD and panel are
//      not shown at all (Studio v3 B3: they are built in code for ?qa and the Phòng tập; only the damage labels are in
//      the page during the warm-up), the tab title is the Studio's, no "VESPER" or "Synchronizing" anywhere; the steps run in
//      order, the cast step shows bytes of a known total; at ready the frame is gone, #studio is the real shell and
//      the title is "<item> · <workspace> · AAA Studio"; no page error.
//   2. a model answering 404 (Playwright route on /assets/dummy.glb): the error screen, with the step's name, the
//      message, "Tải lại" and "Chép chi tiết"; the copied text has the step, the file and the GPU; "Tải lại"
//      reloads into the loading screen.
//   3. an unhandled rejection during start-up: the error screen with its message.
//   4. ?qa: the frame is gone once the canvas is ready, and no Studio shell is mounted.
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildDir, launch } from './lib/studio-page.mjs'

const USAGE = 'node tests/studio-boot.mjs <buildDir> [shots] [--shots <dir>]'
const outDir = buildDir(USAGE, true)
const args = process.argv.slice(3)
const shotsOnly = args.includes('shots')
const shotDir = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : path.join(outDir, 'boot-shots')
fs.mkdirSync(shotDir, { recursive: true })
process.env.STUDIO_NOTES_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-notes-'))
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14298 } })
const base = server.resolvedUrls.local[0].replace(/\/$/, '')
const browser = await launch()
const STEPS = ['gpu', 'cast', 'stage', 'warm', 'studio']
const say = (...a) => console.log(...a)

async function fresh() {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  await context.addInitScript(() => localStorage.setItem('vesper_audio_mix_v1', JSON.stringify({ muted: true })))
  const page = await context.newPage()
  page.errors = []
  page.on('pageerror', (e) => page.errors.push(e.message))
  return { context, page }
}

/** What shows: the frame's parts and whether they are on top, the old page under it, the title and the old words. */
const looks = (page) => page.evaluate(() => {
  const box = (sel) => {
    const e = document.querySelector(sel)
    if (!e || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return null
    const r = e.getBoundingClientRect()
    if (r.width < 1 || r.height < 1) return null
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return { w: Math.round(r.width), h: Math.round(r.height), top: top ? (top.closest('[id]')?.id ?? top.tagName) : null, frame: !!top?.closest('[data-boot]'), hud: !!top?.closest('#hud') }
  }
  const text = document.body.innerText.replace(/\s+/g, '')
  const frame = document.querySelector('[data-boot]')
  return {
    frame: !!frame,
    topBar: box('[data-boot] [data-hook="boot-top"]'),
    rail: box('[data-boot] [data-hook="boot-rail"]'),
    view: box('[data-boot] [data-hook="boot-view"]'),
    oldOnTop: ['#panel', '#target', '#player', '#abilities'].map((s) => [s, box(s)]).filter(([, b]) => b?.hud).map(([s]) => s),
    oldPage: ['#panel', '#target', '#player', '#abilities', '#lock', '#notice'].filter((s) => document.querySelector(s)?.checkVisibility()),
    words: ['VESPER', 'Synchronizing'].filter((w) => text.includes(w)),
    loading: !!document.getElementById('loading'),
    title: document.title,
    step: frame?.dataset.boot ?? null,
    state: frame?.dataset.bootState ?? null,
    steps: frame ? [...frame.querySelectorAll('[data-hook="boot-steps"] li')].map((li) => li.firstChild.textContent.trim()) : [],
  }
})

try {
  // ---- 1. A cold start of /.
  {
    const { context, page } = await fresh()
    // The page notes every step as it shows: a fast machine is ready between two of the marks below.
    await page.addInitScript(() => {
      const seen = (window.__bootSeen = { steps: [], bytes: null, error: false })
      new MutationObserver(() => {
        const f = document.querySelector('[data-boot]')
        if (!f) return
        if (f.dataset.boot && seen.steps.at(-1) !== f.dataset.boot) seen.steps.push(f.dataset.boot)
        if (f.dataset.bootState === 'error') seen.error = true
        seen.bytes = f.querySelector('[data-hook="boot-steps"] li[data-step="cast"]')?.dataset.bytes ?? seen.bytes
      }).observe(document, { subtree: true, childList: true, attributes: true })
    })
    const t0 = Date.now()
    await page.goto(demoURL(base + '/'), { waitUntil: 'commit' })
    const marks = []
    for (const s of [0.5, 1.5, 3]) {
      await page.waitForTimeout(Math.max(0, s * 1000 - (Date.now() - t0)))
      // On a busy machine the words' script (vi.js, in the <head>) can still hold the page back at the first mark: there is
      // no body to look at. The look is then the first moment there is one; what it must find stays the same.
      if (!marks.length) await page.waitForFunction(() => document.body, null, { polling: 20 })
      marks.push({ at: s, ...(await looks(page)) })
      await page.screenshot({ path: path.join(shotDir, `boot-${s}s.png`) })
    }
    for (const m of marks) say(`${m.at} s: ${JSON.stringify(m)}`)
    if (shotsOnly) {
      say('shots in ' + shotDir)
    } else {
      const m = marks[0]
      assert.ok(m.frame && m.topBar && m.rail && m.view, 'the frame, its top bar, rail and viewport cell show at 0.5 s')
      assert.ok(m.topBar.frame || m.topBar.top === 'mute' || m.topBar.top === 'fps', 'the top bar is on top at 0.5 s: ' + m.topBar.top)
      assert.ok(m.rail.frame, 'the rail is on top at 0.5 s: ' + m.rail.top)
      assert.ok(m.view.frame, 'the loading screen is on top at 0.5 s: ' + m.view.top)
      for (const k of marks) {
        assert.deepEqual(k.oldOnTop, [], `at ${k.at} s the old HUD or panel is not on top of the frame`)
        assert.deepEqual(k.oldPage, [], `at ${k.at} s the old HUD or panel shows`)
        assert.deepEqual(k.words, [], `at ${k.at} s no VESPER or Synchronizing on the page`)
        assert.ok(!k.loading, 'no #loading')
        assert.match(k.title, /(^| · )AAA Studio$/, `the tab title is the Studio's at ${k.at} s: ${k.title}`)
      }
      assert.deepEqual(m.steps, ['Khởi tạo đồ họa', 'Tải nhân vật', 'Dựng sân', 'Làm nóng shader', 'Mở Studio'], 'the five steps')
      // Follow the steps to ready; the cast step's bytes stay written on its row once it is done.
      for (;;) {
        const s = await page.evaluate(() => ({ step: document.querySelector('[data-boot]')?.dataset.boot ?? null, ready: !!window.__studio?.ready, ...window.__bootSeen }))
        assert.ok(!s.error, 'no error screen on a clean start')
        if (s.ready && !s.step) break
        if (Date.now() - t0 > 120000) throw new Error('not ready after 120 s; steps ' + s.steps.join(' > '))
        await page.waitForTimeout(100)
      }
      const { steps: seen, bytes } = await page.evaluate(() => window.__bootSeen)
      const order = seen.map((s) => STEPS.indexOf(s))
      assert.ok(order.every((v, i) => v >= 0 && (i === 0 || v > order[i - 1])), 'the steps run forward: ' + seen.join(' > '))
      assert.ok(seen.includes('warm'), 'the warm-up step shows: ' + seen.join(' > '))
      const [loaded, total] = (bytes ?? '0/0').split('/').map(Number)
      assert.ok(total > 1e6 && loaded >= total * 0.99, `the cast step counted bytes of a known total: ${bytes}`)
      await page.evaluate(() => window.__studio.ready)
      const end = await page.evaluate(async () => ({
        // The icon is in the head (a page that names it later asks for /favicon.ico) and is a picture.
        icon: await (async (i) => ((i.src = document.head.querySelector('link[rel="icon"]').href), await i.decode(), i.naturalWidth > 0))(new Image()).catch(() => false),
        logo: [...document.querySelectorAll('#studio > [data-ui="rail"] .brand-mark')].map((e) => e.getBoundingClientRect().width > 20 && getComputedStyle(e).maskImage !== 'none'),
        frame: !!document.querySelector('[data-boot]'),
        shell: !!document.querySelector('#studio > [data-ui="rail"]'),
        studios: document.querySelectorAll('#studio').length,
        name: document.querySelector('#studio [data-hook="title"] strong')?.textContent ?? '',
        ws: document.querySelector('#studio [data-hook="crumb"]').textContent,
        title: document.title,
        muteInBar: !!document.querySelector('#st-top #mute'),
      }))
      assert.ok(!end.frame && end.shell && end.studios === 1, 'at ready the frame is gone and #studio is the real shell: ' + JSON.stringify(end))
      assert.equal(end.title, `${end.name} · ${end.ws} · AAA Studio`, 'the title names the item, then the workspace')
      assert.ok(end.icon, 'the tab has an icon')
      assert.deepEqual(end.logo, [true], 'the rail has the logo')
      assert.ok(end.muteInBar, '#mute is in the shell\'s top bar')
      assert.deepEqual(page.errors, [], 'no page error')
      say(`1. / ready at ${((Date.now() - t0) / 1000).toFixed(1)} s; steps ${seen.join(' > ')}; cast bytes ${bytes}; title "${end.title}"`)
    }
    await context.close()
  }
  if (!shotsOnly) {
    // ---- 2. A model that answers 404.
    {
      const { context, page } = await fresh()
      await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base })
      await context.route('**/assets/dummy.glb', (r) => r.fulfill({ status: 404, body: 'not here' }))
      await page.goto(demoURL(base + '/'))
      await page.waitForSelector('[data-boot][data-boot-state="error"]', { timeout: 60000 })
      await page.screenshot({ path: path.join(shotDir, 'boot-error.png') })
      const e = await page.evaluate(() => {
        const f = document.querySelector('[data-boot]')
        const shown = (el) => !!el && el.checkVisibility() && el.getBoundingClientRect().width > 0
        const button = (t) => [...f.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
        return { text: f.querySelector('[data-hook="boot-view"]').innerText, step: f.dataset.boot, reload: shown(button('Tải lại')), copy: shown(button('Chép chi tiết')), link: f.querySelector('[data-hook="boot-view"] a')?.getAttribute('href') ?? null }
      })
      assert.equal(e.step, 'cast', 'the error is in the cast step')
      assert.match(e.text, /Hỏng ở bước Tải nhân vật/, 'the error screen names the step')
      assert.match(e.text, /dummy\.glb/, 'the error screen gives the message')
      assert.ok(e.reload && e.copy, 'Tải lại and Chép chi tiết show')
      assert.match(e.link ?? '', /\?item=/, 'a link opens a safe ?item=')
      await page.getByRole('button', { name: 'Chép chi tiết' }).click()
      await page.waitForFunction(() => document.querySelector('[data-boot] [data-hook="boot-copy"]')?.textContent.trim() === 'Đã chép', null, { timeout: 5000 })
      const copied = await page.evaluate(() => navigator.clipboard.readText())
      for (const w of ['Tải nhân vật', 'dummy.glb', 'GPU:', 'Trình duyệt:', 'Stack:']) assert.ok(copied.includes(w), 'the copied details have ' + w + ':\n' + copied)
      await context.unroute('**/assets/dummy.glb')
      await Promise.all([page.waitForEvent('framenavigated'), page.getByRole('button', { name: 'Tải lại' }).click()])
      await page.waitForSelector('[data-boot]', { timeout: 10000 })
      const again = await page.evaluate(() => document.querySelector('[data-boot]').dataset.bootState ?? null)
      assert.notEqual(again, 'error', 'Tải lại reloads into the loading screen')
      say(`2. 404: error screen at step cast; ${copied.split('\n').length} lines copied; reload ok`)
      await context.close()
    }
    // ---- 3. An unhandled rejection while the page starts.
    {
      const { context, page } = await fresh()
      await context.addInitScript(() => {
        const t = setInterval(() => {
          if (document.querySelector('[data-boot]')?.dataset.boot !== 'cast') return
          clearInterval(t)
          Promise.reject(new Error('B1 giả lập'))
        }, 20)
      })
      await page.goto(demoURL(base + '/'))
      await page.waitForSelector('[data-boot][data-boot-state="error"]', { timeout: 60000 })
      const text = await page.evaluate(() => document.querySelector('[data-boot] [data-hook="boot-view"]').innerText)
      assert.match(text, /B1 giả lập/, 'the rejection\'s message shows')
      assert.match(text, /Hỏng ở bước (Khởi tạo đồ họa|Tải nhân vật|Dựng sân)/, 'with the step it came in')
      say('3. unhandled rejection: error screen')
      await context.close()
    }
    // ---- 4. ?qa: no Studio, and the frame goes at ready.
    {
      const { context, page } = await fresh()
      await page.goto(demoURL(base + '/?qa'))
      await page.waitForSelector('canvas[data-ready]', { timeout: 120000 })
      await page.waitForTimeout(300)
      const q = await page.evaluate(() => ({ frame: !!document.querySelector('[data-boot]'), studio: !!document.getElementById('studio') }))
      assert.deepEqual(q, { frame: false, studio: false }, '?qa: the frame is gone and no shell is mounted')
      assert.deepEqual(page.errors, [], 'no page error on ?qa')
      say('4. ?qa: frame gone at ready, no shell')
      await context.close()
    }
    say('studio-boot: all checks passed; pictures in ' + shotDir)
  }
} finally {
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
}
