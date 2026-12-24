// Every screen in both languages (docs/planning/languages.md), for tests/studio-ui.mjs: the seven workspaces with each
// tab of the inspector and the dock, and the rooms of the Thư viện VFX.
//   English     no Vietnamese in a text, a title, a name for screen readers or a placeholder, but for names, nor in a
//               command's name or a room's, and axe finds nothing serious in any workspace
//   both        no text is cut off by its box (one that ends in an ellipsis has its whole text in a title or a name), no
//               placeholder is longer than its box, a hint that names a column names one of the table's, no word runs out over the edges of its button (here also the seven steps
//               of Xưởng nhân vật, on made-up characters), a button that is off says why in its title, a
//               checkbox or a switch looks as the kit's own in every panel, the page does not scroll sideways, and the moves of Kỹ năng VFX have
//               the same parts and versions under them (they are joined by name)
// Sizes: English at 1024x700 and 1366x768, Vietnamese at 1024x700; STUDIO_SIZES=1920x1080 gives others to both.
import assert from 'node:assert/strict'
import { demoURL } from './demo-url.mjs'
import { axe, loadAxe, WORKSPACE_IDS } from './studio-ui-a11y.mjs'

// Names of characters, moves and collections stay as they are in every language.
const NAMES = 'Tạ Hồi Yến|Tuyết Mai|Xuyên Vũ|Tử Đoạn|Hồng Nguyệt|Tinh Liên|Hồng Tinh|Ngọc Liệt|Lôi Trảm|Thủy Trảm|Lôi Giáng|Ảnh Liệt|Hỏa Luân|Huyết Hoa|Thiên Lôi|Tứ Linh|Nguyệt Môn|Long Ấn|Tam Ấn|Cẩm Lý|Tiếng Việt'
// A name with its meaning after it, "Hỏa Điệp (Fire Butterfly)", is right in English too.
const MEANT = '[\\p{Lu}][\\p{L} ]+ \\([A-Z][A-Za-z\' ]+\\)'
const MARKED = '[ạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹđăâêôơưàáãèéìíòóõùúý]'
const PLAIN = '(?<![\\w./#-])(sau|xem|soi|theo|khung|trong|xong|nghe|xoay|khi|tua|vung)(?![\\w./-])'
const ROOMS = ['huyet-hoa', 'eclipse', 'arts', 'brush', 'tempest', 'bloom', 'moon', 'wyrm', 'trinity', 'koi', 'prism', 'materials']

/** Words that run out over the edges of their button: a button clips nothing, so the check for cut text cannot see them. */
const outOfButtons = (page) =>
  page.evaluate(() => {
    const out = []
    for (const e of document.querySelectorAll('#studio button, [data-dialog] button')) {
      if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.clientWidth <= 1 || [e, ...e.querySelectorAll('*')].some((x) => /hidden|clip/.test(getComputedStyle(x).overflowX))) continue
      const words = document.createRange()
      words.selectNodeContents(e)
      const box = words.getBoundingClientRect(), k = e.getBoundingClientRect(), by = Math.max(k.left - box.left, box.right - k.right, k.top - box.top, box.bottom - k.bottom)
      if (box.width && by > 1.5) out.push(`words out of their button by ${Math.round(by)} px: ${e.textContent.trim().slice(0, 70)}`)
    }
    return out
  })

/** Folding headings that look the same under the mouse, each tried once (`tried`: their words). */
const deafFolds = async (page, tried) => {
  const out = [], folds = page.locator('#studio summary:visible')
  for (let i = 0, n = await folds.count(); i < n; i++) {
    const fold = folds.nth(i), words = (await fold.textContent()).trim(), ground = () => fold.evaluate((e) => getComputedStyle(e).backgroundColor)
    if (tried.has(words)) continue
    tried.add(words)
    await page.mouse.move(1, 1)
    const before = await ground()
    await fold.hover({ timeout: 5000 })
    if ((await ground()) === before) out.push(`"${words.slice(0, 40)}" does not answer the mouse`)
  }
  await page.mouse.move(1, 1)
  return out
}
/** Words under a heading that are heavier than it, at its size or over: they would read as the heading. */
const heavyWords = (page) =>
  page.evaluate(() => {
    const out = []
    let head = null
    for (const e of document.querySelectorAll('#studio *, [data-dialog] *')) {
      if (![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) || !e.checkVisibility()) continue
      const s = getComputedStyle(e), of = e.closest('[data-ui], [data-dialog]')
      if (e.closest('h1, h2, h3, h4, h5, summary')) head = { of, words: e.textContent.trim(), weight: +s.fontWeight, size: parseFloat(s.fontSize) }
      else if (head?.of === of && !e.closest('button, [role="tab"], label, input, select, td, th') && +s.fontWeight > head.weight && parseFloat(s.fontSize) >= head.size) out.push(`"${e.textContent.trim().slice(0, 40)}" is heavier than its heading "${head.words.slice(0, 40)}"`)
    }
    return out
  })
/** Checkboxes and switches of the kit that a rule of their panel has bent: beside a copy that stands outside the Studio. */
const bentBoxes = (page) =>
  page.evaluate(() => {
    const look = (e) => { const s = getComputedStyle(e); return ['width', 'height', 'gap', 'padding', 'borderTopWidth', 'borderTopColor', 'borderRadius', 'backgroundColor'].map((k) => `${k} ${s[k]}`) }
    return [...document.querySelectorAll('#studio :is([role="checkbox"], [role="switch"])')].filter((e) => e.checkVisibility()).flatMap((e) => {
      const copy = document.body.appendChild(e.cloneNode(true)), kit = look(copy), bent = look(e).filter((x, i) => x !== kit[i])
      copy.remove()
      return bent.length ? [`not the kit's ${e.getAttribute('role')} "${e.getAttribute('aria-label')}": ${bent.join(', ')}`] : []
    })
  })

/** Buttons that are off and do not say why: no title, or still the title of what they do when they are on. */
const offForNoReason = (page) =>
  page.evaluate(() => {
    const does = new Map(window.__studio.commands.list().map((c) => [c.id, c.title]))
    // The two whose command has another title than their button.
    const own = [/^(Gắn clip đã chọn|Attach the chosen clip)/, /^(Lưu các giá trị|Save the values held)/, /^(Trả mọi uniform|Give every held)/]
    return [...document.querySelectorAll('#studio button')]
      .filter((b) => b.disabled && b.checkVisibility() && (!b.title || b.title === does.get(b.dataset.cmd) || own.some((r) => r.test(b.title))))
      .map((b) => `off for no reason: ${b.dataset.cmd ?? ''} "${b.textContent.trim().slice(0, 40)}", title "${b.title.slice(0, 60)}"`)
  })

export async function screens({ browser, base, errors, colorScheme }) {
  const given = process.env.STUDIO_SIZES?.split(/[ ,]+/)
  const joined = {}
  const run = async (lang, sizes, rooms) => {
    const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 }, colorScheme, studioLang: lang })).newPage()
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(demoURL(base + 'studio?item=hiyuki&ws=animation'))
    await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 90000 })
    await page.evaluate(() => window.__studio.ready)
    if (lang === 'en') await loadAxe(page)
    const foreign = new Map(), cut = new Map(), barred = [], folds = new Set()
    let views = 0
    const vietnamese = (text) => new RegExp(MARKED + '|' + PLAIN, 'iu').test(text.replace(new RegExp(NAMES + '|' + MEANT, 'gu'), ''))
    const look = async (at) => {
      views++
      const seen = await page.evaluate(() => {
        const texts = [], cuts = [], pen = document.createElement('canvas').getContext('2d')
        for (const e of document.querySelectorAll('body *')) {
          if (['SCRIPT', 'STYLE'].includes(e.tagName)) continue
          const own = [...e.childNodes].filter((n) => n.nodeType === 3 && n.data.trim())
          for (const n of own) texts.push(n.data.trim())
          for (const a of ['title', 'aria-label', 'placeholder', 'alt']) if (e.getAttribute(a)) texts.push(a + ': ' + e.getAttribute(a))
          if (e.placeholder && !e.value && e.checkVisibility()) {
            const s = getComputedStyle(e)
            pen.font = s.font
            if (pen.measureText(e.placeholder).width > e.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) + 1) cuts.push('placeholder: ' + e.placeholder)
          }
          if (!own.length || !e.closest('#studio, [data-dialog]') || e.clientWidth <= 1 || /sr-only/.test(e.className) || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
          const range = document.createRange()
          range.selectNodeContents(e)
          const box = range.getBoundingClientRect()
          if (!box.width) continue
          for (let a = e; a && a.id !== 'studio' && a !== document.body; a = a.parentElement) {
            const s = getComputedStyle(a), over = s.overflowX + s.overflowY
            if (!/hidden|clip/.test(over)) { if (/auto|scroll/.test(over)) break; continue }
            const k = a.getBoundingClientRect()
            const wide = /hidden|clip/.test(s.overflowX) && box.right > k.right + 1.5, tall = /hidden|clip/.test(s.overflowY) && box.bottom > k.bottom + 3 && box.top < k.bottom - 1
            if (!wide && !tall) continue
            const dots = s.textOverflow === 'ellipsis' || +s.webkitLineClamp > 0 || getComputedStyle(e).textOverflow === 'ellipsis'
            if (!dots || !e.closest('[title], [data-tip], [aria-label]')) cuts.push(`${e.tagName}.${String(e.className).slice(0, 30)}: ${e.textContent.trim().slice(0, 70)}`)
            break
          }
        }
        // A hint that names a column names one of the table's.
        for (const e of document.querySelectorAll('#studio p')) {
          const x = e.checkVisibility() ? e.textContent : '', named = /\(the ([\p{L} ]+) column\)|\(cột ([\p{L} ]+)\)/u.exec(x)?.slice(1).find(Boolean)
          if (named && ![...document.querySelectorAll('#studio th')].some((h) => h.checkVisibility() && h.textContent.trim() === named)) cuts.push(`no column is called "${named}": ${x.slice(0, 60)}`)
        }
        if (document.documentElement.scrollWidth > innerWidth) cuts.push('the page is wider than the window: ' + document.documentElement.scrollWidth)
        for (const p of document.querySelectorAll('#studio :is([role="tabpanel"], [data-hook="hiyuki-tools"])')) if (p.checkVisibility() && p.scrollWidth > p.clientWidth + 1) {
          const wide = [...p.querySelectorAll('*')].find((e) => e.checkVisibility() && e.getBoundingClientRect().right > p.getBoundingClientRect().right + 1)
          cuts.push(`a panel scrolls sideways: ${p.scrollWidth} in ${p.clientWidth}, ${wide?.dataset.cmd ?? wide?.tagName}`)
        }
        return { texts: [...new Set(texts)], cuts }
      })
      if (lang === 'en') for (const t of seen.texts) if (vietnamese(t) && !foreign.has(t)) foreign.set(t, at)
      // Counts are grouped by a narrow space (12 345, apps/studio/lang/index.ts int): in Vietnamese a dot there reads as a decimal.
      // Not the name of a material (tripo_mat_01a28d91.002), nor the fight's own HUD (12.000 / 12.000).
      if (lang === 'vi') for (const t of seen.texts) if (!/^[\d.,]+ \/ [\d.,]+$/.test(t) && /(?<![\w.,])[1-9]\d{0,2}(?:\.\d{3})+(?![\d.,]*\d|\s?s\b)/.test(t) && !cut.has('a count grouped by a dot: ' + t)) cut.set('a count grouped by a dot: ' + t, at)
      for (const c of [...seen.cuts, ...(await outOfButtons(page)), ...(await offForNoReason(page)), ...(await bentBoxes(page)), ...(await heavyWords(page)), ...(await deafFolds(page, folds))]) if (!cut.has(c)) cut.set(c, at)
    }
    const tabs = async (at, region) => {
      const all = page.locator(`#studio [data-ui="${region}"] [role="tab"]:visible`)
      for (let i = 0, n = await all.count(); i < n; i++) {
        await all.nth(i).click({ timeout: 20000 })
        await page.waitForTimeout(200)
        await look(`${at}, ${region} tab ${i + 1}`)
      }
    }
    for (const size of sizes) {
      const [width, height] = size.split('x').map(Number)
      await page.setViewportSize({ width, height })
      for (const ws of WORKSPACE_IDS) {
        await page.evaluate((id) => window.__studio.ui.show('ws:' + id), ws)
        await page.waitForTimeout(500)
        await look(`${size} ${ws}`)
        if (lang === 'en' && size === sizes.at(-1)) barred.push(...(await axe(page)).bad.map((v) => `${size} ${ws}: ${v.id}: ${v.nodes[0]}`))
        if (ws === 'vfx') joined[lang] = await page.evaluate(() => [...document.querySelectorAll('#studio [data-move]')].map((m) => [m.dataset.move, ...['[data-hook="move-parts"] > button', '[data-hook="move-versions"] > button'].map((q) => m.querySelectorAll(q).length)].join(' ')))
        await tabs(`${size} ${ws}`, 'inspector')
        await page.evaluate(() => window.__studio.ui.show('panel:dock')).catch(() => {}) // a workspace without a dock
        await page.waitForTimeout(200)
        await tabs(`${size} ${ws}`, 'dock')
      }
    }
    // An item with no skeleton: the switches of its Rig tab are off.
    await page.evaluate(async () => { await window.__studio.ui.show('ws:character'); await window.__studio.choose('tacet'); await window.__studio.ui.show('tab:rig') })
    await page.waitForTimeout(700)
    await look('the Rig tab of an item with no skeleton')
    // It says so before the buttons that are off for it, once, and shows no table of zeros.
    const bare = await page.evaluate(async () => {
      const pane = document.querySelector('#studio [data-pane="rig"]'), why = pane.querySelector('[data-hook="rig-missing"]'), first = pane.querySelector('[data-hook="rig-actions"]')
      let drawn = 0
      const watch = new MutationObserver((list) => (drawn += list.length))
      watch.observe(pane, { childList: true, subtree: true, characterData: true })
      await new Promise((done) => setTimeout(done, 1500))
      watch.disconnect()
      return { says: why.checkVisibility() && why.textContent.length > 20, first: why.getBoundingClientRect().bottom <= first.getBoundingClientRect().top, numbers: pane.querySelector('[data-fold="rig"]').checkVisibility(), drawn }
    })
    if (!bare.says || !bare.first || bare.numbers || bare.drawn) cut.set(`why the buttons are off: ${JSON.stringify(bare)}`, 'the Rig tab of an item with no skeleton')
    await page.evaluate(() => window.__studio.choose('hiyuki'))
    // Its weights, bone by bone: the select has room for the longest name.
    await page.evaluate(() => window.__studio.commands.run('rig.mode', 'weight'))
    await page.waitForFunction(() => document.querySelector('#studio [data-hook="rig-bone"]')?.checkVisibility(), null, { timeout: 20000 })
    await page.waitForTimeout(400)
    await look('the Rig tab, weights')
    const names = await page.evaluate(() => {
      const s = document.querySelector('#studio [data-hook="rig-bone"] select'), g = getComputedStyle(s), pen = document.createElement('canvas').getContext('2d')
      pen.font = g.font
      const room = s.clientWidth - parseFloat(g.paddingLeft) - parseFloat(g.paddingRight)
      return { of: s.options.length, cut: [...s.options].filter((o) => pen.measureText(o.text).width > room + 1).map((o) => o.text) }
    })
    if (names.of < 20 || names.cut.length) cut.set(`${names.cut.length} of ${names.of} names of bones are longer than the select: ${names.cut[0]}`, 'the Rig tab, weights')
    await page.evaluate(() => window.__studio.commands.run('rig.mode', 'base'))
    // A button that is on answers the mouse, as one that is off does: a press turns it off. One of each kind of button.
    for (const [ws, tab, id] of [['character', 'tab:rig', 'rig.sockets'], ['animation', null, 'play.loop'], ['animation', null, 'anim.markers.feet'], ['library', null, 'lib.filter'], ['arena', null, 'arena.hitstop']]) {
      await page.evaluate(([ws, tab]) => { window.__studio.ui.show('ws:' + ws); if (tab) window.__studio.ui.show(tab) }, [ws, tab])
      const toggle = page.locator(`#studio [data-cmd="${id}"]:visible`).first(), is = () => toggle.evaluate((e) => e.getAttribute('aria-pressed') === 'true'), looks = () => toggle.evaluate((e) => getComputedStyle(e).boxShadow + getComputedStyle(e).backgroundColor)
      await toggle.waitFor({ timeout: 20000 })
      const off = !(await is())
      if (off) await toggle.click()
      if (!(await is())) cut.set(`${id} does not go on`, ws)
      await page.mouse.move(1, 1)
      await page.waitForTimeout(300)
      const before = await looks()
      await toggle.hover()
      await page.waitForTimeout(300)
      if ((await looks()) === before) cut.set(`${id}, on, does not answer the mouse`, ws)
      if (off) await toggle.click()
      await page.mouse.move(1, 1)
    }
    // HIYUKI's own tools stand under the clip list (shut in a window under 1280 px) while a combat clip or an R1 move is on
    // the bar.
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.evaluate(() => (window.__studio.ui.show('ws:animation'), window.__studio.ui.show('dock:timeline'))) // the clips' marks with their names
    for (const clip of ['HYK_CHAIN_1', 'Hiyuki_Hoa_Luan']) {
      await page.evaluate(async (c) => { await window.__studio.ui.show('ws:animation'); await window.__studio.commands.run('clip.play', c) }, clip)
      await page.waitForFunction(() => [...document.querySelectorAll('#studio [data-hook="hiyuki-tools"]')].some((e) => e.checkVisibility()), null, { timeout: 20000 })
      await page.waitForTimeout(400)
      await look("HIYUKI's tools, " + clip)
    }
    if (rooms) {
      await page.evaluate(() => window.__studio.ui.show('ws:library'))
      for (const id of ROOMS) {
        await page.evaluate((r) => window.__studio.commands.run('vfx.room.open', r), id)
        await page.waitForTimeout(700)
        await page.evaluate(() => document.querySelectorAll('#studio [data-hook="room-panel"] details').forEach((d) => (d.open = true)))
        await look('room ' + id)
      }
      await page.evaluate(() => window.__studio.commands.run('vfx.cast.close')).catch(() => {}) // the last one is a page, not a room
      for (const [id, title] of await page.evaluate(() => window.__studio.commands.list().map((c) => [c.id, c.title + ' | ' + c.group]))) if (vietnamese(title)) foreign.set(title, 'the command ' + id)
    }
    // The seven steps of Xưởng nhân vật, on made-up characters: every step any of them may open, at each size.
    await page.goto(demoURL(base + 'studio?ws=charakuru&avatars=mock'))
    await page.waitForFunction(() => window.__studio?.avatar?.state().loaded, null, { timeout: 90000 })
    for (const size of sizes) {
      const [width, height] = size.split('x').map(Number)
      await page.setViewportSize({ width, height })
      const seenSteps = new Set()
      for (const id of await page.evaluate(() => window.__studio.avatar.state().characters.map((c) => c.id))) {
        await page.evaluate((c) => window.__studio.commands.run('avatar.pick', c), id)
        await page.waitForTimeout(250)
        for (const step of await page.evaluate(() => [...document.querySelectorAll('#studio [data-ui="avatar-steps"] [data-step]')].filter((b) => !b.disabled).map((b) => b.dataset.step))) {
          await page.evaluate((x) => window.__studio.commands.run('avatar.step', x), step)
          await page.waitForTimeout(200)
          for (const c of [...(await outOfButtons(page)), ...(await bentBoxes(page)), ...(await heavyWords(page))]) if (!cut.has(c)) cut.set(c, `${size} workshop step ${step}`)
          // The strip of steps shows its eight entries whole: none is scrolled out of it.
          const strip = await page.evaluate(() => {
            const all = [...document.querySelectorAll('#studio [data-ui="avatar-steps"] [data-step]')], k = all[0].closest('ol').getBoundingClientRect()
            return all.filter((b) => { const r = b.getBoundingClientRect(); return r.left < k.left - 1 || r.right > k.right + 1 }).map((b) => b.dataset.step)
          })
          if (strip.length) cut.set(`out of the strip of steps: ${strip}`, `${size} workshop step ${step}`)
          seenSteps.add(step)
          views++
        }
      }
      assert(seenSteps.size >= 7, `the workshop at ${size} opened only the steps ${[...seenSteps]}`)
    }
    const list = (map) => [...map].map(([text, at]) => `${at}: ${text}`)
    assert.deepEqual(list(foreign), [], 'Vietnamese on an English screen')
    assert.deepEqual(list(cut), [], `text cut off, or a button off for no reason, in "${lang}"`)
    assert.deepEqual(barred, [], 'axe on the English screens')
    console.log(`screens ok: ${lang}, ${sizes.join(', ')}, ${views} views`)
    await page.context().close()
  }
  await Promise.all([run('en', given ?? ['1024x700', '1366x768'], true), run('vi', given ?? ['1024x700'], false)])
  assert(joined.vi.some((m) => /[1-9]\d* \d+$/.test(m)), 'no move has parts')
  assert.deepEqual(joined.en, joined.vi, 'the parts and versions of the moves differ between the languages')
}
