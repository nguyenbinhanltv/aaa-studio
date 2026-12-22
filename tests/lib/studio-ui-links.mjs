// U1.6 link hygiene: the `links` part of tests/studio-ui.mjs (node tests/studio-ui.mjs <buildDir> links).
// Round trips for each case of the deep dive's "A Deep links" L1–L3 and Workspaces L2 (docs/research/studio-features.md):
//   portable  L1: the stage mode a workspace last had is remembered per browser. This browser remembers Sáng for Thư
//             viện VFX: going there shows Sáng and the link writes arena=studio (the old link() left it out, as the
//             page's first mode); that link opened where the browser remembers nothing shows Sáng too. A link naming
//             no arena opens in the workspace's own mode (Sáng on Hoạt ảnh, Tối on Thư viện VFX) whatever this browser
//             remembers, and a page in that mode writes no arena
//   kept      L2: a page opened with the one-time flags (manage, model, practice) and unknown parameters keeps only the
//             kept ones (project, rate, avatars, …) in its address and in link(), and still opens Dự án for manage
//             (read as the page opened, not after the address bar dropped it); the link opened again holds the same state
//             and the same kept parameters
//   project   L3: link() names the project; no Studio source builds an address by hand (`pathname + "?…"`,
//             `location.origin + location.pathname`) outside project/links.ts
//   workshop  Workspaces L2: restore({ws: charakuru, item}) from Hoạt ảnh lands in Xưởng nhân vật with that item behind it;
//             in the workshop, a state of the workshop with another item stays there and the item comes on stage on the
//             way out; a page opened on ?ws=charakuru&item=w:xuyen-vu is there with the weapon behind it
// Writes <buildDir>/studio-ui-links.json.
import { demoURL } from './demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const STAGE = 'studio-demo:vesper_studio_stage_v1'

export async function links({ open, browser, base, outDir, errors }) {
  const report = {}
  const say = (...a) => console.log('  links', ...a)
  /** A new page (a browser of its own: browser.newPage makes a new context) on `url` once its address is applied and
   *  followed (the address bar writes every 300 ms), with `memory` as this browser's stage memory (apps/studio/mount/stagemode.ts
   *  stageFor) or none. */
  const visit = async (url, memory = null) => {
    const p = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    await p.addInitScript(([k, m]) => (m ? localStorage.setItem(k, JSON.stringify(m)) : localStorage.removeItem(k)), [STAGE, memory])
    p.on('pageerror', (e) => errors.push('link page: ' + e.message))
    await p.goto(demoURL(url))
    await p.waitForSelector('canvas[data-ready]', { timeout: 90000 })
    await p.waitForFunction(() => window.__studio?.ready, null, { timeout: 30000 })
    await p.evaluate(() => window.__studio.ready)
    await p.waitForTimeout(900)
    return p
  }
  const look = (p) => p.evaluate(() => ({ ...window.__studio.snapshot(), search: location.search, link: window.__studio.link() }))
  const params = (u) => Object.fromEntries(new URL(u, base).searchParams)

  const page = await open(1366, 768, '?avatars=mock')
  const ev = (fn, arg) => page.evaluate(fn, arg)
  const wait = (ms) => page.waitForTimeout(ms)

  // ---- portable (L1) ----------------------------------------------------------------------------------------------
  report.portable = {}
  // This browser remembers Sáng for Thư viện VFX (its own mode is Tối): going there shows Sáng, and the link says so.
  let p = await visit(base + 'studio?item=hiyuki', { library: 'studio' })
  await p.evaluate(() => window.__studio.ui.show('ws:library'))
  await p.waitForTimeout(900)
  const light = await look(p)
  await p.close()
  report.portable.remembered = { arena: light.arena, ws: light.ws, link: light.link.replace(base, '/') }
  say('Thư viện VFX, Sáng remembered', JSON.stringify(report.portable.remembered))
  assert.deepEqual([light.ws, light.arena], ['library', 'studio'], 'Thư viện VFX does not open in the mode this browser remembers')
  assert.equal(params(light.link).arena, 'studio', 'the link leaves out the remembered Sáng: ' + light.link)
  // The same link where the browser remembers nothing.
  p = await visit(light.link)
  const there = await look(p)
  await p.close()
  report.portable.opened = { arena: there.arena, ws: there.ws, item: there.item, link: there.link.replace(base, '/') }
  say('that link, nothing remembered', JSON.stringify(report.portable.opened))
  assert.deepEqual([there.ws, there.arena, there.item], ['library', 'studio', light.item], 'the link opens in the mode of the browser that opens it')
  // A link that names no arena: the workspace's own mode whatever this browser remembers; a page in it writes none.
  report.portable.fixed = {}
  for (const [query, memory, want] of [['?item=w:xuyen-vu', { animation: 'neutral-grid:dark' }, 'studio'], ['?ws=library&item=hiyuki', { library: 'studio' }, 'neutral-grid:dark']]) {
    p = await visit(base + 'studio' + query, memory)
    const got = await look(p)
    await p.close()
    report.portable.fixed[query] = { remembered: memory, arena: got.arena, ws: got.ws, link: got.link.replace(base, '/') }
    say(query, JSON.stringify(report.portable.fixed[query]))
    assert.equal(got.arena, want, `${query} with ${JSON.stringify(memory)} remembered opens in ${got.arena}, not ${want}`)
    assert(!('arena' in params(got.link)), `${query}: a page in its workspace's own mode writes arena: ${got.link}`)
  }

  // ---- kept (L2) --------------------------------------------------------------------------------------------------
  // Read straight from link(), with an address carrying every kind of parameter.
  const mixed = '?project=studio-demo&manage=1&model=m1&practice=1&story=0&foo=bar&qa_x=1&rate=0.5&teamQA=1&avatars=mock&iai=vote&equip=xuyen-vu&qa=1'
  const fromMixed = await ev((q) => {
    const was = location.href
    history.replaceState(history.state, '', location.pathname + q)
    const l = window.__studio.link()
    history.replaceState(history.state, '', was)
    return l
  }, mixed)
  const keptKeys = Object.keys(params(fromMixed)).filter((k) => ['project', 'qa', 'teamQA', 'rate', 'avatars', 'iai', 'equip', 'manage', 'model', 'practice', 'story', 'foo', 'qa_x'].includes(k)).sort()
  report.kept = { mixed: fromMixed.replace(base, '/'), keys: keptKeys }
  say('link() of a mixed address', report.kept.mixed)
  assert.deepEqual(keptKeys, ['avatars', 'equip', 'iai', 'project', 'qa', 'rate', 'teamQA'], 'link() keeps other parameters than the kept list: ' + fromMixed)
  // A page opened with one-time flags and unknown parameters: its address keeps the kept ones; Dự án opens for manage.
  p = await visit(base + 'studio?item=w:xuyen-vu&manage=1&model=nope&story=0&foo=bar&rate=1&avatars=mock')
  await p.waitForSelector('[data-dialog="project"]', { timeout: 15000 }).catch(() => {})
  const managed = await p.evaluate(() => !!document.querySelector('[data-dialog="project"]'))
  const first = await look(p)
  await p.close()
  report.kept.page = { search: first.search, link: first.link.replace(base, '/'), managed }
  say('page with one-time flags', JSON.stringify(report.kept.page))
  for (const u of [first.search, first.link]) {
    const q = params(u)
    assert(!['manage', 'model', 'story', 'foo'].some((k) => k in q), 'a one-time flag or an unknown parameter stays: ' + u)
    assert(q.project === 'studio-demo' && q.rate === '1' && q.avatars === 'mock' && q.item === 'w:xuyen-vu', 'a kept parameter is lost: ' + u)
  }
  assert(managed, 'manage=1 did not open Dự án (read after the address bar dropped it?)')
  // Round trip: the link opened again holds the same state and the same parameters.
  p = await visit(first.link)
  const again = await look(p)
  await p.close()
  report.kept.again = { link: again.link.replace(base, '/') }
  assert.deepEqual(params(again.link), params(first.link), 'the link opened again writes another address')
  assert.equal(again.item, first.item)

  // ---- project (L3) -----------------------------------------------------------------------------------------------
  const own = await ev(() => window.__studio.link())
  const hand = []
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name)
      if (e.isDirectory()) walk(f)
      else if (/\.ts$/.test(e.name) && !f.endsWith(path.join('project', 'links.ts')) && /pathname\s*\+\s*["'`]\?|location\.origin\s*\+\s*location\.pathname/.test(fs.readFileSync(f, 'utf8'))) hand.push(path.relative('.', f))
    }
  }
  walk(path.join('apps', 'studio'))
  report.project = { link: own.replace(base, '/'), byHand: hand }
  say('project', JSON.stringify(report.project))
  assert.equal(params(own).project, 'studio-demo', 'link() does not name the project: ' + own)
  assert.deepEqual(hand, [], 'an address built from location.pathname outside project/links.ts')

  // ---- workshop (Workspaces L2) -----------------------------------------------------------------------------------
  const where = () => ev(() => ({ ws: document.querySelector('#studio').dataset.ws, item: window.__studio.snapshot().item, selected: document.querySelector('#studio [data-hook="tree-item"][aria-selected="true"], #studio [data-hook="tree-item"][aria-current]')?.dataset.item ?? null }))
  report.workshop = {}
  await ev(() => window.__studio.ui.show('ws:animation')); await wait(200)
  await ev(() => window.__studio.choose('hiyuki')); await wait(800)
  let r = await ev(() => window.__studio.restore({ ws: 'charakuru', item: 'w:xuyen-vu' }))
  await wait(600)
  report.workshop.fromAnimation = { restore: r, at: await where() }
  say('restore into the workshop', JSON.stringify(report.workshop.fromAnimation))
  assert.deepEqual([report.workshop.fromAnimation.at.ws, report.workshop.fromAnimation.at.item], ['charakuru', 'w:xuyen-vu'], 'a state of Xưởng nhân vật with another item lands elsewhere')
  assert.deepEqual(r.skipped, [])
  // In the workshop: another item, the workshop stays; out of it, that item is on stage.
  r = await ev(() => window.__studio.restore({ ws: 'charakuru', item: 'hiyuki' }))
  await wait(600)
  const inside = await where()
  await ev(() => window.__studio.ui.show('ws:character')); await wait(1200)
  const out = await where()
  report.workshop.inside = { restore: r, at: inside, out }
  say('restore inside the workshop', JSON.stringify(report.workshop.inside))
  assert.deepEqual([inside.ws, inside.item], ['charakuru', 'hiyuki'], 'the workshop did not keep its place or its item')
  assert.deepEqual([out.ws, out.item], ['character', 'hiyuki'], 'leaving the workshop does not bring its item on stage')
  // A page opened on a workshop link with an item that is not the first.
  p = await visit(base + 'studio?ws=charakuru&item=w:xuyen-vu&avatars=mock')
  const linked = await p.evaluate(() => ({ ws: document.querySelector('#studio').dataset.ws, item: window.__studio.snapshot().item }))
  await p.close()
  report.workshop.link = linked
  say('workshop link', JSON.stringify(linked))
  assert.deepEqual([linked.ws, linked.item], ['charakuru', 'w:xuyen-vu'], 'a workshop link opens elsewhere')

  await page.close()
  report.errors = errors.slice()
  fs.writeFileSync(path.join(outDir, 'studio-ui-links.json'), JSON.stringify(report, null, 2))
  assert.deepEqual(errors, [], 'page errors')
  console.log('links: PASS')
}
