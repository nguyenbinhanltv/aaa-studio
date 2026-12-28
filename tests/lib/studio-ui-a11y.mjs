// Studio v3, round F2 (v2's L8): the `a11y` part of tests/studio-ui.mjs (node tests/studio-ui.mjs <buildDir> a11y).
// axe-core (tags wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa, so `target-size` too) on the whole page in ten states at
// 1366x768: the seven workspaces a project without a Training room has, the guide dialog open, the Ctrl+K palette open and the
// Cảnh layer open. The Phòng tập, also with the controls captured, is Studio Demo's: projects/studio-demo/tests/browser/
// studio-ui.mjs asks for it (`arena`). Each state: 0 `serious` or `critical` violations, and 0 color-contrast results
// "incomplete" inside the panels (browser, inspector, dock, transport, top bar, status; a row cut by the bottom of its
// scrolling list is scrolled into view and checked again, and counts only if still unresolved). In every state the text of
// #studio holds none of the old game's English words (Combat Test, Reset Fight, Fox Incarnate, Bloom on, Victory,
// Synchronizing, Mute Audio, Master, Audio Mix, Display), every tab of the inspector and dock of each workspace opened
// in turn. Lesser violations are recorded. Writes <buildDir>/studio-ui-a11y.json.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { still } from './studio-page.mjs'

const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
export const WORKSPACE_IDS = ['character', 'charakuru', 'animation', 'vfx', 'sfx', 'library', 'motions']
/** Words of the old game page that must not show in the Studio (STUDIO_PLAN_V2.md L8). "Victory" as a clip name
 *  (Victory_Sheathe) is a clip code, not a label: only the word on its own counts. */
export const OLD_WORDS = ['Combat Test', 'Reset Fight', 'Fox Incarnate', 'Bloom on', 'Victory', 'Synchronizing', 'Mute Audio', 'Master', 'Audio Mix', 'Display']
const PANELS = '[data-ui="browser"], [data-ui="inspector"], [data-ui="dock"], [data-ui="transport"], [data-ui="top"], [data-ui="status"]'

/** Visible text of #studio, clip codes (translate="no") left out, and the old words found in it. */
const oldWords = (page) =>
  page.evaluate((words) => {
    const root = document.querySelector('#studio')
    const out = new Set()
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const e = n.parentElement
      if (!e || !e.checkVisibility() || e.closest('[translate="no"]')) continue
      const t = n.textContent
      for (const w of words) if (new RegExp('(^|[^A-Za-z_])' + w + '($|[^A-Za-z_])').test(t)) out.add(`${w} :: ${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]} "${t.trim().slice(0, 40)}"`)
    }
    // Labels a control gives to assistive technology count too.
    for (const e of root.querySelectorAll('[aria-label], [title], [placeholder]')) {
      if (!e.checkVisibility()) continue
      for (const a of ['aria-label', 'title', 'placeholder']) {
        const t = e.getAttribute(a)
        if (t) for (const w of words) if (new RegExp('(^|[^A-Za-z_])' + w + '($|[^A-Za-z_])').test(t)) out.add(`${w} :: [${a}] "${t.slice(0, 40)}"`)
      }
    }
    return [...out]
  }, OLD_WORDS)

/** axe-core on the page, ready for axe(): one-character text (a note count) and signs alone (a key cap's ←, ⌘) are
 *  checked like any other instead of coming back "incomplete". */
export async function loadAxe(page) {
  await page.addScriptTag({ path: AXE })
  await page.evaluate(() => {
    window.axe.configure({ checks: [{ id: 'color-contrast', options: { ...window.axe._audit.checks['color-contrast'].options, ignoreLength: true, ignoreUnicode: false } }] })
  })
}

export const axe = async (page, panels = PANELS) => {
  await still(page)
  return page.evaluate(
    async ({ tags, panels }) => {
      // Lists start at the top, as a person opening a panel sees them (a sticky head over a scrolled row is an overlap axe cannot resolve).
      for (const e of document.querySelectorAll('#studio *')) if (e.scrollTop) e.scrollTop = 0
      const r = await window.axe.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations', 'incomplete'] })
      const nodes = (v) => v.nodes.map((n) => `${n.target.join(' ')} :: ${(n.failureSummary || '').replace(/\s+/g, ' ').slice(0, 160)}`)
      const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, nodes: nodes(v).slice(0, 6) }))
      const lesser = r.violations.filter((v) => !(v.impact === 'serious' || v.impact === 'critical')).map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, nodes: nodes(v).slice(0, 3) }))
      // A row cut by the bottom of its scrolling list is "partially obscured" (the status bar is under the cut): it is
      // scrolled into view, as a person would, and checked again on its own; only what is still unresolved counts.
      const unsure = r.incomplete
        .filter((v) => v.id === 'color-contrast')
        .flatMap((v) => v.nodes)
        .filter((n) => document.querySelector(n.target[0])?.closest(panels))
      const contrastIncomplete = [], contrastRechecked = []
      for (const n of unsure) {
        const e = document.querySelector(n.target[0])
        const tops = []
        for (let p = e.parentElement; p; p = p.parentElement) tops.push([p, p.scrollTop])
        e.scrollIntoView({ block: 'center' })
        const again = await window.axe.run({ include: [n.target] }, { runOnly: { type: 'rule', values: ['color-contrast'] }, resultTypes: ['violations', 'incomplete'] })
        for (const [p, t] of tops) p.scrollTop = t
        const left = [...again.violations, ...again.incomplete].flatMap((v) => v.nodes)
        const line = `${n.target.join(' ')} :: ${(n.any[0]?.message || '').slice(0, 120)}`
        if (left.length) contrastIncomplete.push(line + ' / again: ' + (left[0].any[0]?.message || left[0].failureSummary || '').slice(0, 100))
        else contrastRechecked.push(line)
      }
      return { bad, lesser, contrastIncomplete, contrastRechecked }
    },
    { tags: TAGS, panels },
  )
}

/** `arena`: the Phòng tập and its direct control instead of the other states. */
export async function a11y({ open, outDir, errors, colorScheme, arena = false }) {
  const report = { states: {}, oldWords: {} }
  const page = await open(1366, 768)
  const ev = (fn, arg) => page.evaluate(fn, arg)
  const wait = (ms) => page.waitForTimeout(ms)
  await loadAxe(page)
  const closeAll = async () => {
    await ev(async () => {
      const s = window.__studio
      if (s.palette.shown) s.palette.close()
      for (const e of document.querySelectorAll('#studio [data-hook="pop"]')) if (e.checkVisibility()) await s.ui.toggle(e.dataset.ui)
      if (s.commands.list().find((c) => c.id === 'guide.close')?.enabled) await s.commands.run('guide.close')
    })
    await wait(150)
  }
  const record = async (name) => {
    const r = await axe(page, PANELS)
    report.states[name] = r
    const n = r.bad.reduce((a, v) => a + v.n, 0)
    console.log(`  a11y ${name}: serious/critical ${n}${r.bad.length ? ' (' + r.bad.map((v) => v.id + ' x' + v.n).join(', ') + ')' : ''} · lesser ${r.lesser.reduce((a, v) => a + v.n, 0)} · contrast incomplete in panels ${r.contrastIncomplete.length} (${r.contrastRechecked.length} cut rows checked again)`)
    for (const v of r.bad) for (const x of v.nodes) console.log(`      ${v.impact} ${v.id}: ${x}`)
    for (const x of r.contrastIncomplete.slice(0, 6)) console.log(`      incomplete: ${x}`)
  }
  const words = async (name) => {
    const w = await oldWords(page)
    if (w.length) report.oldWords[name] = w
  }

  // The workspaces; in each, the old words are looked for with every inspector and dock tab open in turn.
  for (const id of arena ? ['arena'] : WORKSPACE_IDS) {
    await closeAll()
    await ev((id) => window.__studio.commands.run('ws.show', id), id)
    await wait(600)
    await record('ws:' + id)
    for (const t of await ev(() => [...document.querySelectorAll('#studio [data-ui^="tab:"], #studio [data-ui^="dock:"]')].filter((b) => b.checkVisibility()).map((b) => b.dataset.ui))) {
      await ev((t) => window.__studio.ui.show(t), t)
      await wait(120)
      await words(`ws:${id} ${t}`)
    }
  }
  await closeAll()
  const layers = async () => {
    await ev(() => window.__studio.commands.run('ws.show', 'animation'))
    await wait(400)

    // A dialog: the guide.
    await ev(() => window.__studio.commands.run('guide.toggle'))
    await page.waitForSelector('[data-dialog="guide"]', { state: 'visible' })
    await wait(200)
    await record('dialog (guide)')
    await words('dialog (guide)')
    await closeAll()

    // The Ctrl+K palette.
    await page.keyboard.press('Control+k')
    await page.waitForFunction(() => window.__studio.palette.shown)
    await wait(200)
    await record('palette')
    await closeAll()

    // A floating layer: Cảnh.
    await ev(() => window.__studio.ui.toggle('panel:scene'))
    await wait(250)
    await record('popover (Cảnh)')
    await words('popover (Cảnh)')
    await closeAll()
  }
  // Direct control in the Phòng tập.
  const control = async () => {
    await ev(() => window.__studio.practice.enter())
    await page.waitForFunction(() => window.__studio.practice.captured, null, { timeout: 20000 })
    await wait(800)
    await record('direct control')
    await words('direct control')
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !window.__studio.practice.captured)
  }
  await (arena ? control() : layers())
  await page.close()

  const states = Object.keys(report.states)
  report.summary = Object.fromEntries(states.map((s) => [s, { serious: report.states[s].bad.reduce((a, v) => a + v.n, 0), lesser: report.states[s].lesser.reduce((a, v) => a + v.n, 0), contrastIncomplete: report.states[s].contrastIncomplete.length, rechecked: report.states[s].contrastRechecked.length }]))
  fs.writeFileSync(path.join(outDir, colorScheme === 'dark' ? 'studio-ui-a11y-dark.json' : 'studio-ui-a11y.json'), JSON.stringify(report, null, 2))
  console.log('studio-ui a11y ->', path.join(outDir, colorScheme === 'dark' ? 'studio-ui-a11y-dark.json' : 'studio-ui-a11y.json'))
  assert.equal(states.length, arena ? 2 : 10, 'the states: ' + states)
  for (const s of states) {
    assert.equal(report.summary[s].serious, 0, `${s}: axe serious/critical: ` + report.states[s].bad.map((v) => v.id).join(', '))
    assert.equal(report.summary[s].contrastIncomplete, 0, `${s}: color-contrast incomplete in the panels`)
  }
  assert.deepEqual(report.oldWords, {}, 'old game words in #studio')
  assert.deepEqual(errors, [], 'page errors')
}
