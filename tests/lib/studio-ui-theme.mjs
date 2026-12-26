// UX2 (docs/planning/studio-redesign.md): the `theme` part of tests/studio-ui.mjs (node tests/studio-ui.mjs <buildDir> theme).
//   first     with nothing chosen, the project page, the Studio and editor.html have the computer's theme before their
//             <body> exists, light and dark: nothing is painted in the other one; a choice made earlier wins over the computer
//   switch    theme.set changes the panels' colours without a reload or a request; the item, the clip, the playhead, the
//             camera and the link stay as they were, and the 3D picture is the same (the "Phông" is the stage's own)
//   button    the rail's button goes round Theo máy, the other theme, the first one, Theo máy; its name says which; Enter works
//   follow    under Theo máy the page follows the computer at once, under a choice it does not
//   keep      a reload keeps the choice, and another open tab follows it; Theo máy leaves nothing behind in the storage
//   canvas    the sound workspace's wave is drawn again in the new theme's colour
//   palette   Ctrl+K offers the three choices
//   contrast  in Windows' high contrast, dark and light, what is chosen, on or found has a ground of its own and words that
//             read on it: the workspace, the tab, the clip, Lặp, the palette's row and the letters that matched; what is a
//             ground and nothing else is drawn: a mark and its key, the playhead, a level's track, a bar that fills, a thumb
// Writes <buildDir>/studio-ui-theme.json.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { demoURL } from './demo-url.mjs'
import { decoder } from './stage-corners.mjs'

const KEY = 'aaa_studio_theme_v1'

export async function theme({ open, browser, base, outDir, errors }) {
  const report = { first: {} }

  // ---- first
  const pages = { home: base + 'studio', studio: demoURL(base + 'studio'), editor: base + 'editor.html' }
  for (const colorScheme of ['light', 'dark'])
    for (const kept of [null, colorScheme === 'light' ? 'dark' : 'light']) {
      const context = await browser.newContext({ colorScheme })
      await context.addInitScript(([key, kept]) => {
        if (kept) localStorage.setItem(key, kept)
        new MutationObserver((_, o) => {
          if (!document.body) return
          window.__atBody = document.documentElement.dataset.theme ?? null
          o.disconnect()
        }).observe(document, { childList: true, subtree: true })
      }, [KEY, kept])
      for (const [name, url] of Object.entries(pages)) {
        const page = await context.newPage()
        await page.goto(url, { waitUntil: 'domcontentloaded' })
        const got = await page.evaluate(() => ({ atBody: window.__atBody, scheme: getComputedStyle(document.documentElement).colorScheme }))
        const want = kept ?? colorScheme
        report.first[`${name} · ${colorScheme}${kept ? ' · chose ' + kept : ''}`] = got
        assert.deepEqual(got, { atBody: want, scheme: want }, `${name}, computer ${colorScheme}, chose ${kept}`)
        await page.close()
      }
      await context.close()
    }

  // ---- switch
  const page = await open(1366, 768)
  const ev = (f, a) => page.evaluate(f, a)
  const run = (id, a) => ev(([id, a]) => window.__studio.commands.run(id, a), [id, a])
  const shown = () => ev(() => document.documentElement.dataset.theme)
  await ev(() => window.__studio.ready)
  await ev(() => window.__studio.choose('keeper'))
  await page.waitForTimeout(600)
  await ev(() => { window.__studio.tl.stop(); window.__studio.tl.seek(0.5); window.__sameDocument = true })
  await page.waitForTimeout(800)
  const facts = () => ev(() => ({ snapshot: window.__studio.snapshot(), link: window.__studio.link(), panel: getComputedStyle(document.querySelector('#studio > [data-ui="inspector"]')).backgroundColor, text: getComputedStyle(document.querySelector('#studio')).color }))
  // The middle of the 3D picture, away from the panels.
  const picture = async () => (await page.screenshot({ clip: { x: 420, y: 120, width: 520, height: 480 } })).toString('base64')
  // The share of pixels that differ by more than 4 in a channel. A held pose still stirs a little (springs, hair), so the
  // switch is held against what the same wait changes without one.
  const changed = (x, y) => ev(async ([x, y]) => {
    const [p, q] = await Promise.all([x, y].map(async (b) => {
      const i = await createImageBitmap(await (await fetch('data:image/png;base64,' + b)).blob())
      const g = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }).getContext('2d')
      g.drawImage(i, 0, 0)
      return g.getImageData(0, 0, i.width, i.height).data
    }))
    let n = 0
    for (let i = 0; i < p.length; i += 4) if (Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > 4) n++
    return +(n / (p.length / 4)).toFixed(5)
  }, [x, y])
  assert.equal(await shown(), 'light')
  const asked = []
  // The open Ghi chú tab reads its notes every 5 s (U1.5), whatever the theme does.
  const listen = (r) => /\/notes$/.test(new URL(r.url()).pathname) || asked.push(r.url())
  const a = await facts(), before = await picture()
  await page.waitForTimeout(400)
  const still = await picture()
  page.on('request', listen)
  await run('theme.set', 'dark')
  await page.waitForTimeout(400)
  const b = await facts(), after = await picture()
  page.off('request', listen)
  report.switch = { from: [a.panel, a.text], to: [b.panel, b.text], pictureAtRest: await changed(before, still), pictureAcross: await changed(still, after), asked }
  assert.equal(await shown(), 'dark')
  assert(a.panel !== b.panel && a.text !== b.text, 'the panels kept their colours: ' + JSON.stringify(report.switch))
  assert.deepEqual(b.snapshot, a.snapshot, 'the state moved with the theme')
  assert.equal(b.link, a.link)
  assert(!/theme|giao/i.test(b.link + JSON.stringify(b.snapshot)), 'the theme is in the link or the snapshot')
  assert(await ev(() => window.__sameDocument), 'the page reloaded')
  assert.deepEqual(asked, [], 'the switch asked the server for something')
  // A busy machine can put a bigger stir of the pose between two pictures: look again, twice at most. A picture that
  // follows the theme differs at every switch.
  const steady = ({ pictureAtRest, pictureAcross }) => pictureAcross <= pictureAtRest + 0.005
  report.again = []
  while (![report.switch, ...report.again].some(steady) && report.again.length < 2) {
    const one = await picture()
    await page.waitForTimeout(400)
    const two = await picture()
    await run('theme.set', (await shown()) === 'dark' ? 'light' : 'dark')
    await page.waitForTimeout(400)
    report.again.push({ pictureAtRest: await changed(one, two), pictureAcross: await changed(two, await picture()) })
  }
  assert([report.switch, ...report.again].some(steady), 'the 3D picture changed with the theme: ' + JSON.stringify([report.switch, ...report.again]))
  await run('theme.set', 'dark')

  // ---- palette
  await page.keyboard.press('Control+k')
  await page.keyboard.type('chon giao dien')
  await page.waitForTimeout(300)
  report.palette = await ev(() => [...document.querySelectorAll('[data-hook="command-item"]')].filter((e) => e.checkVisibility()).map((e) => e.textContent).slice(0, 6))
  for (const name of ['Sáng', 'Tối', 'Theo máy']) assert(report.palette.some((t) => t.includes('Chọn giao diện') && t.includes(name)), `Ctrl+K has no "${name}": ` + report.palette.join(' | '))
  await page.keyboard.press('Escape')

  // ---- button
  await run('theme.set', 'system')
  const face = () => ev(() => { const b = document.querySelector('#studio [data-ui="rail"] [data-cmd="theme.next"]'); return [document.documentElement.dataset.theme, b.getAttribute('aria-label'), b.textContent.trim(), b.querySelector('svg').dataset.icon] })
  report.button = [await face()]
  await page.click('#studio [data-ui="rail"] [data-cmd="theme.next"]')
  report.button.push(await face())
  // A click on a plain button does not take the focus from the stage: the keyboard comes to it with Tab.
  await page.focus('#studio [data-ui="rail"] [data-cmd="theme.next"]')
  await page.keyboard.press('Enter')
  report.button.push(await face())
  await page.keyboard.press('Enter')
  report.button.push(await face())
  assert.deepEqual(report.button, [
    ['light', 'Giao diện: Theo máy (đang sáng)', 'Theo máy', 'monitor'],
    ['dark', 'Giao diện: Tối', 'Tối', 'moon'],
    ['light', 'Giao diện: Sáng', 'Sáng', 'sun'],
    ['light', 'Giao diện: Theo máy (đang sáng)', 'Theo máy', 'monitor'],
  ])
  assert.equal(await ev((k) => localStorage.getItem(k), KEY), null, 'Theo máy left a value behind')

  // ---- follow
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark', null, { timeout: 3000 })
  report.followName = (await face())[1]
  assert.equal(report.followName, 'Giao diện: Theo máy (đang tối)')
  await run('theme.set', 'dark')
  await page.emulateMedia({ colorScheme: 'light' })
  await page.waitForTimeout(300)
  assert.equal(await shown(), 'dark', 'a choice gave way to the computer')

  // ---- canvas
  await run('ws.show', 'sfx')
  await page.waitForSelector('button[data-sfx]', { timeout: 20000 })
  await page.click('button[data-sfx]')
  await ev(() => window.__studio.ui.show('panel:dock'))
  const ink = () => ev(() => {
    const c = document.querySelector('canvas[data-hook="sfx-canvas"]')
    if (!c || !c.width) return null
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, n = {}
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] === 255) { const k = [d[i], d[i + 1], d[i + 2]].join(); n[k] = (n[k] || 0) + 1 }
    return Object.entries(n).sort((x, y) => y[1] - x[1])[0]?.[0] ?? null
  })
  let dark = null
  for (let i = 0; i < 60 && !dark; i++) { dark = await ink(); if (!dark) await page.waitForTimeout(200) }
  await run('theme.set', 'light')
  await page.waitForTimeout(200)
  report.canvas = { dark, light: await ink() }
  assert(report.canvas.dark && report.canvas.light && report.canvas.dark !== report.canvas.light, 'the wave kept its colour: ' + JSON.stringify(report.canvas))

  // ---- contrast
  await ev(() => (window.__studio.ui.show('ws:animation'), window.__studio.ui.show('tab:clip')))
  await page.waitForSelector('#studio [data-cmd="clip.play"][aria-current="true"]')
  const reads = (sel) => ev((sel) => {
    const e = [...document.querySelectorAll(sel)].find((x) => x.checkVisibility())
    if (!e) return 'not there: ' + sel
    const rgb = (c) => (c.match(/[\d.]+/g) ?? []).map(Number), lum = (c) => { const [r, g, b] = rgb(c).map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
    const ground = (x) => { for (; x; x = x.parentElement) { const c = getComputedStyle(x).backgroundColor; if ((rgb(c)[3] ?? 1) > 0) return c } return getComputedStyle(document.body).backgroundColor }
    const words = [e, ...e.querySelectorAll('*')].filter((x) => [...x.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim()) && x.checkVisibility())
    const least = Math.min(...words.map((x) => { const [a, b] = [lum(getComputedStyle(x).color), lum(ground(x))].sort((p, q) => q - p); return (a + 0.05) / (b + 0.05) }))
    return { apart: ground(e) !== ground(e.parentElement), reads: !words.length || least >= 4.5 }
  }, sel)
  // Is a part there in the picture? One pixel of it against one of the ground beside it, off by so many px.
  const decode = await decoder(browser)
  const drawn = async (parts) => {
    const got = {}
    for (const [name, sel, fx, fy, dx, dy] of parts) {
      const e = page.locator(sel).filter({ visible: true }).first()
      await e.evaluate((x) => x.scrollIntoView({ block: 'center', behavior: 'instant' }))
      await page.waitForTimeout(150)
      const at = await e.boundingBox(), img = await decode(await page.screenshot())
      const pixel = (x, y) => { const i = (Math.floor(y) * img.w + Math.floor(x)) * 4; return img.data.slice(i, i + 3) }
      const x = at.x + at.width * fx, y = at.y + at.height * fy, a = pixel(x, y), b = pixel(x + dx, y + dy)
      got[name] = Math.max(...a.map((v, c) => Math.abs(v - b[c]))) > 100
    }
    return got
  }
  await ev(() => { const tl = window.__studio.tl; window.__studio.ui.show('dock:timeline'); tl.pick('HBR_H1'); tl.seek(0.5) })
  report.contrast = {}
  for (const colorScheme of ['dark', 'light']) {
    await page.emulateMedia({ colorScheme, forcedColors: 'active' })
    await page.keyboard.press('Control+k')
    await page.keyboard.type('khung')
    await page.waitForSelector('[data-hook="command-match"]')
    // The colours fade over to the new theme: read on the way, on a busy computer, words stand between two of them. What
    // inherits its colour fades after its parent, so three frames in a row are to have no fade.
    await ev(() => new Promise((done) => {
      let still = 0
      const look = () => ((still = document.getAnimations().some((a) => a instanceof CSSTransition) ? 0 : still + 1) < 3 ? requestAnimationFrame(look) : done())
      look()
    }))
    const got = {}
    for (const [name, sel] of Object.entries({
      workspace: '#studio [data-ui="rail"] [aria-selected="true"]',
      tab: '#studio [data-ui="inspector"] [role="tab"][aria-selected="true"]',
      clip: '#studio [data-cmd="clip.play"][aria-current="true"]',
      loop: '#studio [data-ui="transport"] [aria-pressed="true"]',
      row: '[role="option"][aria-selected="true"]',
    })) got[name] = await reads(sel)
    got.found = (await reads('[role="option"][aria-selected="false"] [data-hook="command-match"]')).reads
    report.contrast[colorScheme] = got
    const good = { apart: true, reads: true }
    assert.deepEqual(got, { workspace: good, tab: good, clip: good, loop: good, row: good, found: true }, 'high contrast hides what is chosen or found, ' + colorScheme)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
    const lanes = await drawn([
      ['mark', '#studio [data-hook="lane-mark"][data-kind="hit"]', 0.5, 0.5, 0, -11],
      ['key', '#studio [data-hook="lane-key"][data-kind="hit"]', 0.5, 0.5, 0, -8],
      ['playhead', '#studio [data-hook="playhead"]', 0.5, 0.5, 5, 0],
    ])
    await ev(() => window.__studio.ui.kit())
    await page.waitForSelector('[data-kit="slider"] input[type="range"]')
    await page.waitForTimeout(400)
    const kit = await drawn([
      ['level', '[data-kit="slider"] input[type="range"]', 0.1, 0.5, 0, -8],
      ['switch', '[data-kit="toggle"] [role="switch"][aria-checked="true"]', 0.72, 0.5, -14, 0],
      ['bar', '[data-kit="bits"] [role="progressbar"]', 0.1, 0.5, 0, 7],
    ])
    report.contrast[colorScheme + ' drawn'] = { ...lanes, ...kit }
    assert.deepEqual(report.contrast[colorScheme + ' drawn'], { mark: true, key: true, playhead: true, level: true, switch: true, bar: true }, 'high contrast leaves out what is a ground alone, ' + colorScheme)
    await page.keyboard.press('Escape')
    await page.waitForSelector('[data-kit="slider"]', { state: 'hidden' })
  }
  await page.emulateMedia({ colorScheme: 'light', forcedColors: 'none' })

  // ---- keep
  await run('theme.set', 'dark')
  await page.reload({ waitUntil: 'domcontentloaded' })
  report.reload = await shown()
  assert.equal(report.reload, 'dark', 'the reload lost the choice')
  await page.close()
  const context = await browser.newContext({ colorScheme: 'light' })
  const [one, two] = [await context.newPage(), await context.newPage()]
  for (const p of [one, two]) await p.goto(base + 'studio')
  const home = (p) => p.evaluate(() => [document.documentElement.dataset.theme, document.querySelector('#home-theme').textContent])
  report.home = [await home(one)]
  await one.click('#home-theme')
  await two.waitForFunction(() => document.documentElement.dataset.theme === 'dark', null, { timeout: 3000 })
  report.home.push(await home(one), await home(two))
  assert.deepEqual(report.home, [['light', 'Giao diện: Theo máy'], ['dark', 'Giao diện: Tối'], ['dark', 'Giao diện: Tối']])
  await context.close()

  assert.deepEqual(errors, [], 'page errors')
  fs.writeFileSync(path.join(outDir, 'studio-ui-theme.json'), JSON.stringify(report, null, 2))
  console.log('studio-ui theme', JSON.stringify(report, null, 1))
}
