// Studio v2, loop L2: the `tokens` part of tests/studio-ui.mjs (node tests/studio-ui.mjs <buildDir> tokens).
// Checks the theme that shows (light, or dark with `dark` after the part's name): no hex colour or backdrop-filter left in studio.css and lab.css; axe-core
// `color-contrast` gives 0 violations and 0 incomplete (overlap cases recorded) inside #studio with every drawer and every Lab section open,
// on each backdrop; the theme's control borders, focus ring (--ring) and timeline ticks reach 3:1, and the words' colours 4.5:1 on the page, the panels, the inputs and the selected row; every control reached with Tab
// shows a ring of at least 2 px; the smallest computed font size is 12 px; no Vietnamese label is uppercased or
// letter-spaced; Vietnamese stacked marks fit in a 24 px button and a table cell; play and step-one-frame differ,
// and every icon-only button has a name. Also counts all WCAG 2.x A/AA axe violations, for the record only.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { closeLayers, drawers, section, show } from './studio-page.mjs'

const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')

/** Hex colours and backdrop-filters left in a stylesheet's declarations (comments and selectors ignored). */
export function cssDebt(file) {
  const css = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const bodies = [...css.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]).join('\n')
  return { hex: (bodies.match(/#[0-9a-fA-F]{3,8}\b/g) || []).length, backdropFilter: (bodies.match(/backdrop-filter/g) || []).length }
}

const ratio = (a, b) => {
  const lum = (hex) => {
    const n = hex.replace('#', '')
    const v = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]
  }
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

/** Text facts of what is visible in #studio now: smallest font, uppercased or letter-spaced text. */
const textFacts = (page) =>
  page.evaluate(() => {
    let min = Infinity, minAt = ''
    const shouty = []
    for (const e of document.querySelectorAll('#studio *')) {
      if (!(e instanceof HTMLElement) || !e.getClientRects().length) continue
      if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue
      const s = getComputedStyle(e)
      if (s.visibility === 'hidden') continue
      const f = parseFloat(s.fontSize)
      if (f < min) (min = f), (minAt = e.className || e.tagName)
      if (s.textTransform === 'uppercase' || (s.letterSpacing !== 'normal' && parseFloat(s.letterSpacing) > 0.01)) shouty.push(e.className || e.tagName)
    }
    return { min, minAt, shouty }
  })

const contrast = (page) =>
  page.evaluate(async () => {
    const r = await window.axe.run(document.querySelector('#studio'), { runOnly: { type: 'rule', values: ['color-contrast'] }, resultTypes: ['violations', 'incomplete', 'passes'] })
    const pick = (list) => list.flatMap((v) => v.nodes.map((n) => `${n.target.join(' ')} :: ${(n.any[0]?.message || n.failureSummary || '').slice(0, 140)} [${(n.any[0]?.relatedNodes || []).map((r) => r.target.join(' ')).join(', ')}]`))
    return { violations: pick(r.violations), incomplete: pick(r.incomplete), passes: r.passes.reduce((n, v) => n + v.nodes.length, 0) }
  })

export async function tokens({ open, outDir, colorScheme }) {
  const report = { css: {}, states: {}, contrastChecked: 0, contrastViolations: 0, contrastIncomplete: 0, contrastOverlap: 0, unresolved: [], examples: [] }
  for (const f of ['apps/studio/studio.css', 'apps/studio/lab.css', 'apps/studio/skill-viewer.css', 'apps/studio/vfx/vfx.css', 'apps/studio/ui/ui.css', 'apps/studio/ui/kit.css', 'apps/studio/styles/shell.css']) report.css[f] = cssDebt(f)

  const page = await open(1366, 768)
  await page.addScriptTag({ path: AXE })
  await page.evaluate(() => {
    // axe takes a zero-height body with overflow: hidden as clipping every fixed layer and then checks no text.
    // base.css gives the body full height (L2); older builds get it here so their numbers can be compared.
    if (!document.body.getBoundingClientRect().height) document.body.style.minHeight = '100vh'
    // One-character text (a note count) and signs alone (a key cap's ←, ⌘) are checked like any other instead of coming back "incomplete".
    // configure() replaces a check's options whole, so the defaults (thresholds) are carried over.
    window.axe.configure({ checks: [{ id: 'color-contrast', options: { ...window.axe._audit.checks['color-contrast'].options, ignoreLength: true, ignoreUnicode: false } }] })
  })

  // All WCAG 2.x A/AA rules once on the opening view (recorded, not a gate here: L8 owns zero).
  report.wcagTargets = await page.evaluate(async () => {
    const r = await window.axe.run(document.querySelector('#studio'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] })
    return Object.fromEntries(r.violations.map(v => [v.id, v.nodes.map(n => n.target.join(" "))]))
  })
  report.wcag = Object.fromEntries(Object.entries(report.wcagTargets).map(([rule, targets]) => [rule, targets.length]))
  if (Object.keys(report.wcagTargets).length) console.log("WCAG targets", JSON.stringify(report.wcagTargets))

  // color-contrast on every drawer and Lab section, on each arena and ground (A1): the light grid ("studio"), the
  // dark grid, the ink-wash stage and the old arena ("arena"); older builds without A1 run the first and the last.
  let minFont = { min: Infinity }
  const shouty = new Set()
  const names = await drawers(page)
  // The dock's tabs (Studio v3 F2: the old Lab attribute went; Rig and Shader are among the inspector's tabs).
  const labs = await page.evaluate(() => window.__studio.ui.list().filter((id) => id.startsWith('dock:')).map((id) => id.slice(5)))
  const grounds = (await page.evaluate(() => typeof window.__studio.arena === 'function')) ? ['studio', 'neutral-grid:dark', 'ink-wash-stage', 'arena'] : ['studio', 'arena']
  for (const backdrop of grounds) {
    await page.evaluate((b) => window.__studio.backdrop(b), backdrop)
    await page.waitForTimeout(500)
    const states = [['closed', null], ...names.filter((n) => n !== 'Lab').map((n) => [n, () => show(page, n)]), ...labs.map((n) => ['Lab · ' + n, () => section(page, n)])]
    for (const [label, go] of states) {
      // One floating layer at a time (L4: Cảnh and Âm thanh hang over the viewport and stay until closed).
      await closeLayers(page)
      if (go) await go()
      await page.waitForTimeout(150)
      // Lists start at the top, as a person opening the drawer sees them (a sticky group head over a scrolled row
      // is an overlap axe cannot resolve).
      await page.evaluate(() => { for (const e of document.querySelectorAll('#studio *')) if (e.scrollTop) e.scrollTop = 0 })
      const c = await contrast(page)
      const t = await textFacts(page)
      if (t.min < minFont.min) minFont = t
      t.shouty.forEach((s) => shouty.add(s))
      report.states[`${backdrop} · ${label}`] = [c.violations.length, c.incomplete.length, c.passes]
      report.contrastChecked += c.passes + c.violations.length
      report.contrastViolations += c.violations.length
      report.contrastIncomplete += c.incomplete.length
      // "Partially obscured" / "overlaps": text half scrolled out of a drawer, or a drawer over the fight HUD on the
      // arena backdrop. Recorded, not failed, until L4 docks the panels (docs/operations/verification.md, L2).
      // An empty text field ("has no value") has no text to measure; its placeholder's colour is a token
      // (studio.css). Studio v3 F2: counted with these since ui.list() names every tab, which shows the tree's empty search.
      report.contrastOverlap += c.incomplete.filter((x) => /obscured|overlap|has no value/.test(x)).length
      // The ones that fail, with the state they were seen in (Studio v3 F1).
      for (const x of c.incomplete) if (!/obscured|overlap|has no value/.test(x)) report.unresolved.push(`${backdrop} · ${label} :: ${x}`)
      for (const x of [...c.violations, ...c.incomplete]) if (report.examples.length < 40 && !report.examples.includes(x)) report.examples.push(x)
    }
  }
  await closeLayers(page)
  await page.evaluate(() => window.__studio.backdrop('studio'))
  // A layer over a panel of its own colour ends in a line one can see: a shadow alone does not show on a dark panel. The
  // picture is read down through the foot of Âm lượng, which hangs over the inspector.
  await show(page, 'panel:audio')
  await page.waitForTimeout(300)
  const foot = await page.evaluate(() => { const r = document.querySelector('#studio [data-ui="panel:audio"]').getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.bottom) - 6, width: 1, height: 12 } })
  report.layerEdge = await page.evaluate(async (png) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + png
    await img.decode()
    const g = Object.assign(document.createElement('canvas'), { width: 1, height: img.height }).getContext('2d')
    g.drawImage(img, 0, 0)
    const lum = (y) => { const [r, gr, b] = [...g.getImageData(0, y, 1, 1).data].map((x) => (x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * gr + 0.0722 * b + 0.05 }
    return Math.max(...[...Array(img.height).keys()].map((y) => Math.max(lum(0) / lum(y), lum(y) / lum(0))))
  }, (await page.screenshot({ clip: foot })).toString('base64'))
  await closeLayers(page)
  report.minFont = [minFont.min, minFont.minAt]
  report.shouty = [...shouty]

  // The theme's own pairs: control borders, the focus ring and the seven kinds of tick at 3:1 or more.
  // Tokens are any CSS colour; a canvas turns each into the sRGB it paints.
  report.pairs = await page.evaluate(() => {
    const s = getComputedStyle(document.querySelector('#studio'))
    const theme = document.documentElement.dataset.theme
    const g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
    const hex = (name) => {
      g.clearRect(0, 0, 1, 1)
      g.fillStyle = '#000'
      g.fillStyle = s.getPropertyValue(name).trim()
      g.fillRect(0, 0, 1, 1)
      return '#' + [...g.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((x) => x.toString(16).padStart(2, '0')).join('')
    }
    return {
      theme,
      text: ['--foreground', '--muted-foreground', '--st-accent', '--destructive', '--st-ok', '--st-warn'].map(hex),
      grounds: ['--st-surface-0', '--st-surface-1', '--st-surface-2', '--st-surface-3'].map(hex),
      feet: ['--st-foot-l', '--st-foot-r'].map(hex),
      surfaces: ['--st-surface-1', '--st-surface-2', '--st-surface-3'].map(hex),
      borderStrong: hex('--st-border-strong'),
      focus: hex('--st-focus'),
      ticks: ['--st-tick-hit', '--st-tick-swing', '--st-tick-cut', '--st-tick-stop', '--st-tick-cancel', '--st-tick-note', '--st-tick-phase', '--st-tick-effect', '--st-tick-sound'].map(hex),
    }
  })
  const [s1, s2, s3] = report.pairs.surfaces
  report.ratios = {
    borderStrong: +ratio(report.pairs.borderStrong, s1).toFixed(2),
    borderStrongOnSelected: +ratio(report.pairs.borderStrong, s3).toFixed(2),
    focus: +ratio(report.pairs.focus, s1).toFixed(2),
    focusOnSelected: +ratio(report.pairs.focus, s3).toFixed(2),
    ticks: report.pairs.ticks.map((t) => +ratio(t, s2).toFixed(2)),
    feet: report.pairs.feet.map((t) => +ratio(t, s1).toFixed(2)),
  }
  // Each word colour's worst ground.
  report.textRatios = report.pairs.text.map((t) => +Math.min(...report.pairs.grounds.map((g) => ratio(t, g))).toFixed(2))

  // Tab through the page from the top: every control reached shows a ring of 2 px or more.
  await page.evaluate(() => document.activeElement?.blur())
  const seen = new Map()
  for (let i = 0; i < 400; i++) {
    await page.keyboard.press('Tab')
    const f = await page.evaluate(() => {
      const e = document.activeElement
      if (!e || e === document.body) return null
      if (!e.dataset.focusProbe) e.dataset.focusProbe = String(document.querySelectorAll('[data-focus-probe]').length)
      const s = getComputedStyle(e)
      const ring = (s.outlineStyle !== 'none' ? parseFloat(s.outlineWidth) : 0) || (s.boxShadow !== 'none' ? 2 : 0)
      return { id: e.dataset.focusProbe, what: `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${e.className ? '.' + String(e.className).split(' ')[0] : ''} ${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 24)}`, ring }
    })
    if (!f) continue
    if (seen.has(f.id)) break
    seen.set(f.id, f)
  }
  const reached = [...seen.values()]
  report.focus = { reached: reached.length, thin: reached.filter((f) => f.ring < 2).map((f) => f.what) }

  // Vietnamese stacked marks in a 24 px button and in a table cell stay inside the content box.
  await show(page, 'VFX')
  report.marks = await page.evaluate(() => {
    const text = 'Ễ Ộ Ử ặ ằ ỡ Huyết Nhật'
    const host = document.querySelector('#studio [data-pane="moves"]')
    const chips = document.createElement('div')
    chips.className = 'chips'
    const b = document.createElement('button')
    b.textContent = text
    chips.append(b)
    const table = document.createElement('table')
    table.className = 'lab-table'
    table.innerHTML = `<tbody><tr><td>${text}</td><td>12</td></tr></tbody>`
    host.append(chips, table)
    const fits = (e) => {
      const s = getComputedStyle(e), r = e.getBoundingClientRect()
      // A cell of a collapsed table owns half of each shared border.
      const k = s.display === 'table-cell' && getComputedStyle(e.closest('table')).borderCollapse === 'collapse' ? 0.5 : 1
      const box = {
        top: r.top + k * parseFloat(s.borderTopWidth) + parseFloat(s.paddingTop),
        bottom: r.bottom - k * parseFloat(s.borderBottomWidth) - parseFloat(s.paddingBottom),
      }
      const range = document.createRange()
      range.selectNodeContents(e)
      const t = range.getBoundingClientRect()
      return { height: Math.round(r.height), text: [+t.top.toFixed(1), +t.bottom.toFixed(1)], box: [+box.top.toFixed(1), +box.bottom.toFixed(1)], ok: t.top >= box.top - 0.01 && t.bottom <= box.bottom + 0.01 }
    }
    const out = { button: fits(b), cell: fits(table.querySelector('td')) }
    chips.remove()
    table.remove()
    return out
  })

  // Icons: play and one-frame-forward are two different pictures; icon-only buttons have a name.
  report.icons = await page.evaluate(() => {
    const html = (s) => document.querySelector(`#studio [data-hook="timeline"] [data-act="${s}"]`)?.innerHTML ?? ''
    const iconOnly = [...document.querySelectorAll('#studio button')].filter((b) => b.querySelector('svg') && !b.textContent.trim())
    return {
      playVsFwd: html('play') !== html('fwd') && html('play').includes('<svg') && html('fwd').includes('<svg'),
      iconOnly: iconOnly.length,
      unnamed: iconOnly.filter((b) => !(b.getAttribute('aria-label') || '').trim()).map((b) => b.className || b.dataset.act || '?'),
    }
  })
  await page.close()

  console.log('studio-ui tokens', JSON.stringify({ ...report, examples: undefined, states: undefined }, null, 1))
  if (report.examples.length) console.log('  contrast examples:\n   ' + report.examples.join('\n   '))
  console.log('  states [violations, incomplete, passes]:', JSON.stringify(report.states))
  fs.writeFileSync(`${outDir}/studio-ui-tokens${colorScheme === 'dark' ? '-dark' : ''}.json`, JSON.stringify(report, null, 2))

  for (const [f, d] of Object.entries(report.css)) assert.deepEqual(d, { hex: 0, backdropFilter: 0 }, f + ' still has hex colours or backdrop-filter')
  assert(report.contrastChecked > 200, 'axe checked only ' + report.contrastChecked + ' text nodes')
  assert.equal(report.contrastViolations, 0, 'color-contrast violations')
  assert.equal(report.contrastIncomplete - report.contrastOverlap, 0, 'color-contrast incomplete (other than overlap): ' + report.unresolved.join(' | '))
  assert.equal(report.pairs.theme, colorScheme, 'the theme on the page')
  for (const x of report.textRatios) assert(x >= 4.5, 'a word colour under 4.5:1: ' + report.textRatios.join(' '))
  for (const [k, r] of Object.entries(report.ratios)) for (const x of [r].flat()) assert(x >= 3, `${k} under 3:1: ${x}`)
  assert(report.layerEdge >= (colorScheme === 'dark' ? 1.6 : 1.25), 'the edge of a floating layer over a panel: ' + report.layerEdge.toFixed(2) + ':1')
  assert(report.focus.reached >= 20, 'Tab reached only ' + report.focus.reached)
  assert.deepEqual(report.focus.thin, [], 'controls without a 2 px focus ring')
  assert(report.minFont[0] >= 12, 'smallest font ' + report.minFont.join(' at '))
  assert.deepEqual(report.shouty, [], 'uppercased or letter-spaced labels')
  assert(report.marks.button.ok && report.marks.cell.ok && report.marks.button.height <= 24, 'Vietnamese marks clip: ' + JSON.stringify(report.marks))
  assert(report.icons.playVsFwd, 'play and step-one-frame show the same picture')
  assert.deepEqual(report.icons.unnamed, [], 'icon-only buttons without aria-label')
}
