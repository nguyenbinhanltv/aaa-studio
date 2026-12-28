// The grey figure and the poses in the Studio (docs/planning/motion-library.md, ML7): somebody to try a motion on where a project has
// nobody, forty poses found by what they do, and a character from three sides in one picture. On harbour, a build served by vite
// preview, a temporary AAA_HOME, headless Chrome with --mute-audio.
//   node tests/studio-figure.mjs <buildDir> [empty|poses|sides]
//   empty   a new project in Animation: the card on its empty stage leads to the list of motions, and the grey figure stands there
//           with the base motions. It is in the list from then on, not before; a link opens it, and it takes clay and a bare rig
//           as any character does. No file of it is asked for, and looking at it is nothing to save
//   poses   found by what they do in both languages; one is tried, kept, stands in a group of its own between the base motions and
//           the files, is taken out and back again, and is there after a reload. The base motions cannot be taken out
//   sides   one picture, three times as wide as high, the character in each third and no two alike; the view, the clip and its
//           moment are as they were. The user who looks from another side meanwhile has the view at once, and no file is saved
import './lib/harbour.mjs'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { buildDir, launch } from './lib/studio-page.mjs'
import { temporary } from './lib/tmp.mjs'

const PARTS = ['empty', 'poses', 'sides']
const outDir = buildDir(`node tests/studio-figure.mjs <buildDir> [${PARTS.join('|')}]`, true)
const part = process.argv[3], does = (name) => !part || part === name
if (part && !PARTS.includes(part)) throw Error('unknown part ' + part)
process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
const say = (...a) => console.log('[studio-figure]', ...a), same = assert.deepEqual

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14457, strictPort: false }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const made = async (name) => (await (await fetch(base + '__studio/projects', { method: 'POST', headers: { 'X-Studio': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) })).json()).id
const browser = await launch(), errors = []
const TAGS = JSON.parse(readFileSync('packages/animation/shelf/tags.json', 'utf8')), BASES = Object.keys(JSON.parse(readFileSync('packages/animation/shelf/base.json', 'utf8'))), POSES = Object.keys(JSON.parse(readFileSync('packages/animation/shelf/poses.json', 'utf8')))
const open = async (project, query = '', o = {}) => {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 }, acceptDownloads: true, ...o })
  p.on('pageerror', (e) => errors.push(e.message))
  p.asked = []
  p.on('request', (r) => p.asked.push(r.url()))
  await p.goto(`${base}editor.html?project=${project}${query}`)
  await p.waitForFunction(() => window.__studio?.ready && document.querySelector('canvas[data-ready]'), null, { timeout: 60000 })
  await p.evaluate(() => window.__studio.ready)
  return p
}
const run = (p, id, args) => p.evaluate(([id, args]) => window.__studio.commands.run(id, args), [id, args])
const items = (p) => p.evaluate(() => [...document.querySelectorAll('[data-hook="tree"] [data-item]')].map((e) => e.dataset.item))
const listed = (p) => p.evaluate(() => window.__studio.tl.list().map((c) => [c.name, c.group]))
const plays = (p, clip) => p.waitForFunction((c) => window.__studio.now().name === c && window.__studio.tl.clip === c, clip, { timeout: 20000 })
const unsaved = (p) => p.evaluate(() => !document.querySelector('#studio [data-hook="unsaved"]').hidden)
/** The figure stands there and its base motions are in the list. */
const stands = (p) => p.waitForFunction((n) => window.__studio.state().item === 'figure' && window.__studio.tl.list().length >= n && window.__studio.tl.clip, BASES.length, { timeout: 40000 })
const box = (p) => p.locator('[data-dialog="motions"]'), rows = (p) => box(p).locator('[data-motion]').evaluateAll((l) => l.map((e) => e.dataset.motion))

try {
  if (does('empty')) {
    const id = await made('Sân trống'), p = await open(id)
    same(await items(p), ['stage'])
    const tryOne = p.locator('[data-ui="stage-empty"] [data-cmd="clip.add"]')
    assert.ok(!(await tryOne.isVisible()), 'in Character the card speaks of models alone')
    assert.ok(!p.asked.some((u) => /\/figure-/.test(u)), 'the figure is loaded before anybody asked for it')
    await run(p, 'ws.show', 'animation')
    await tryOne.click()
    await stands(p)
    await box(p).waitFor()
    same(await items(p), ['stage', 'figure'])
    same(await p.evaluate(() => [document.querySelector('[data-hook="tree"] [data-item="figure"] span > span').textContent, document.querySelector('[data-ui="stage-empty"]').hidden]), ['Người mẫu xám', true])
    same((await rows(p)).slice(0, POSES.length + 1).map((x) => POSES.includes(x)), [...POSES.map(() => true), false], 'the poses lead where there are no files')
    await p.keyboard.press('Escape')
    same((await listed(p)).map(([name]) => name).sort(), [...BASES].sort())
    await run(p, 'clip.play', 'wave-1')
    await plays(p, 'wave-1')
    same(await unsaved(p), false)
    // The book knows it, without a file, a licence question or a maker to ask.
    const entry = await p.evaluate(() => window.__studio.characters.list().find((c) => c.item === 'figure'))
    same([entry.origin, entry.files, entry.kind], ['studio', [], 'character'])
    assert.ok(!p.asked.some((u) => /figure.*\.(glb|vrm)/.test(u)), 'a file of the figure was asked for')
    // An agent the window is open to gets a picture of it.
    const shown = await p.evaluate(() => window.__studio.agent({ does: 'picture', args: { item: 'figure', clip: 'bow-1', frame: 70 } }))
    assert.ok(JSON.stringify(shown).length > 20000 && !shown.refused, 'no picture for an agent: ' + JSON.stringify(shown).slice(0, 300))
    await p.close()

    // Straight to it, in English; in the project next to it nothing of this shows.
    const q = await open(id, '&ws=animation&item=figure&clip=bow-1&t=1', { studioLang: 'en' })
    await stands(q)
    await plays(q, 'bow-1')
    same([await items(q), Math.round((await q.evaluate(() => window.__studio.now().t)) * 10), await q.evaluate(() => document.querySelector('[data-hook="tree"] [data-item="figure"] span > span').textContent)], [['stage', 'figure'], 10, 'Grey figure'])
    await q.close()
    const h = await open('harbour', '&ws=animation')
    assert.ok(!(await items(h)).includes('figure'), 'nobody asked for it in harbour')
    await h.evaluate(() => window.__studio.choose('figure'))
    await stands(h)
    same((await items(h)).slice(-1), ['figure'], 'after what the project has')
    await h.evaluate(() => window.__studio.choose('keeper'))
    await h.waitForFunction(() => window.__studio.state().item === 'keeper')
    await h.close()
    say('empty: the grey figure stands in on an empty stage, by a link and by its name, and asks for no file')
  }

  if (does('poses')) {
    const id = await made('Dáng'), p = await open(id, '&ws=animation&item=figure')
    await stands(p)
    await run(p, 'clip.add')
    await box(p).waitFor()
    const finds = async (words) => {
      await box(p).locator('input').fill(words)
      await p.evaluate(async () => { for (let n = 0; n < 3; n++) await new Promise(requestAnimationFrame) })
      return rows(p)
    }
    const tagged = (tag) => Object.keys(TAGS).filter((x) => TAGS[x].includes(tag))
    /** Each tag by its words in both languages finds all that do it. */
    const { TAGS: WORDS } = await (async () => {
      const { build } = await import('esbuild')
      const out = await build({ entryPoints: ['packages/animation/tags.ts'], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error' })
      return import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'))
    })()
    for (const [tag, { en, vi }] of Object.entries(WORDS)) for (const words of [en, vi]) {
      const found = await finds(words)
      same(tagged(tag).filter((x) => !found.includes(x)), [], `"${words}" does not find all that ${tag}`)
    }
    same(await finds('không có gì như vậy'), [])
    await finds('')
    const [pose, other] = POSES
    await box(p).locator(`[data-motion="${pose}"]`).click()
    await plays(p, pose)
    assert.ok(!(await listed(p)).some(([x]) => x === pose), 'tried, not yet kept')
    await p.click('[data-cmd="clip.keep"]')
    await p.waitForFunction((x) => window.__studio.tl.list().some((c) => c.name === x), pose)
    same((await listed(p)).at(-1), [pose, 'Dáng'], 'a group of its own, after the base motions')
    await p.waitForFunction(() => !document.querySelector('#studio [data-hook="unsaved"]').hidden, null, { timeout: 5000 })
    await run(p, 'clip.add', other)
    await plays(p, other)
    await p.click('[data-cmd="clip.back"]')
    await plays(p, pose)
    same((await listed(p)).filter(([, g]) => g === 'Dáng').length, 1, 'one tried and given back is not kept')
    // Taken out, and back with undo. A base motion stays.
    await run(p, 'clip.takeOut')
    await p.waitForFunction((x) => !window.__studio.tl.list().some((c) => c.name === x), pose)
    await run(p, 'history.undo')
    await p.waitForFunction((x) => window.__studio.tl.list().some((c) => c.name === x), pose)
    await run(p, 'clip.play', 'stand-1')
    await plays(p, 'stand-1')
    same([await run(p, 'clip.takeOut'), (await listed(p)).some(([x]) => x === 'stand-1')], [false, true], 'a base motion can be taken out')
    // Saved with the project's work: there after a reload.
    await p.waitForTimeout(1300)
    await p.reload()
    await p.waitForFunction(() => window.__studio?.ready && document.querySelector('canvas[data-ready]'), null, { timeout: 60000 })
    await p.evaluate(() => window.__studio.ready)
    await p.evaluate(() => window.__studio.choose('figure'))
    await p.waitForFunction((x) => window.__studio.tl.list().some((c) => c.name === x), pose, { timeout: 40000 })
    await run(p, 'clip.play', pose)
    await plays(p, pose)
    await p.close()
    say(`poses: ${POSES.length} beside ${BASES.length} base motions, found by ${Object.keys(WORDS).length} tags in two languages; kept, taken out, brought back and there after a reload`)
  }

  if (does('sides')) {
    const p = await open(await made('Ba góc'), '&ws=animation&item=figure&clip=wave-1&t=1')
    await stands(p)
    await plays(p, 'wave-1')
    await p.evaluate(() => (window.__studio.tl.stop(true), window.__studio.tl.seek(1)))
    const at = () => p.evaluate(() => { const s = window.__studio.state(); return [s.clip, Math.round(window.__studio.now().t * 100), window.__studio.tl.stopped, window.__studio.view().round, window.__studio.view().tilt] })
    await p.waitForTimeout(500)
    const was = await at()
    const [file] = await Promise.all([p.waitForEvent('download', { timeout: 40000 }), run(p, 'clip.sides')])
    assert.match(file.suggestedFilename(), /^Người mẫu xám .+\.png$/)
    const png = readFileSync(await file.path()).toString('base64')
    if (process.env.KEEP) writeFileSync(process.env.KEEP, png, 'base64')
    const seen = await p.evaluate(async (png) => {
      const pic = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob()), c = new OffscreenCanvas(pic.width, pic.height), g = c.getContext('2d')
      g.drawImage(pic, 0, 0)
      const side = pic.height, thirds = [0, 1, 2].map((i) => g.getImageData(i * side, 0, side, side).data)
      // What is not like the corner of its own third.
      const body = thirds.map((d) => { let n = 0; for (let k = 0; k < d.length; k += 4) if (Math.abs(d[k] - d[0]) + Math.abs(d[k + 1] - d[1]) + Math.abs(d[k + 2] - d[2]) > 60) n++; return n / (side * side) })
      const apart = (a, b) => { let n = 0; for (let k = 0; k < a.length; k += 4) if (Math.abs(a[k] - b[k]) > 24) n++; return n / (side * side) }
      return { wide: pic.width / pic.height, high: pic.height, body, apart: [apart(thirds[0], thirds[1]), apart(thirds[1], thirds[2]), apart(thirds[0], thirds[2])] }
    }, png)
    same([seen.wide, seen.high > 400], [3, true])
    assert.ok(seen.body.every((x) => x > 0.03 && x < 0.6), 'the figure in each third: ' + seen.body)
    assert.ok(seen.apart.every((x) => x > 0.02), 'two of the three are alike: ' + seen.apart)
    await p.waitForTimeout(500)
    same(await at(), was, 'the view, the clip or its moment changed')

    // The user takes the view back in the middle of it.
    let saved = false
    p.on('download', () => (saved = true))
    const going = await p.evaluate(async () => {
      const { commands } = window.__studio, going = commands.run('clip.sides')
      for (let n = 0; n < 4; n++) await new Promise(requestAnimationFrame)
      await commands.run('camera.shot', 'portrait')
      return going
    })
    await p.waitForTimeout(300)
    same([going, saved], [false, false])
    await p.waitForFunction(() => /Góc nhìn bị đổi/.test(document.querySelector('[data-ui="toasts"]').textContent))
    await p.close()
    say(`sides: ${seen.high * 3} x ${seen.high}, the figure on ${seen.body.map((x) => Math.round(x * 100)).join(', ')} % of the three; given up when the view is taken back`)
  }
  same(errors, [])
} finally {
  await browser.close()
  await server.close()
}
say('ok')
process.exit(0)
