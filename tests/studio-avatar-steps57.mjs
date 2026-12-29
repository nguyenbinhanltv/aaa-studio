// Round A6 (docs/planning/charakuru.md section 4): Xưởng nhân vật steps 5-7 and Đã xong on a build served by vite
// preview (headless, muted, port 14317) with the in-browser mock API, whose characters from Rig on carry a small VRM
// made in code (packages/avatar/sample-vrm.mjs). Checks:
//   finished  the finished character's VRM is on the stage and walks (the walk VRMA's clip time runs, the legs move);
//             Tệp VRM shows the file's bones, swaying bones and 13 expressions; the export line asks for Tác giả;
//             an expression from the grid shows on the preview; Xuất VRM (avatar.exportVrm, its button) is off with
//             its reason until Thông tin VRM names an author (U0.5)
//             The sliders of Rig and Biểu cảm say their value with its unit to a screen reader
//             The checkboxes and switches of Đã xong, Rig and Biểu cảm keep their own size, their words whole in the pane
//   rig       on Rig the bones show and hide (Shift+B); a joint slider turns the arm by its degrees, Về tư thế đầu
//             puts it back; Lắc thử moves the swaying hair
//   poses     the eight test poses of Rig on a VRM 1.0 and a VRM 0.x (tests/lib/vrm-kinds.mjs): each bone stands as its
//             degrees say, within 0.1°, left being the character's own, and no other bone turns; the sliders turn both kinds
//             the same way; the hair is at rest after two seconds; no shader is compiled; Về tư thế đầu gives the picture from
//             before to the pixel; a slider ends a pose, and so does leaving the step; Nắm tay is off without finger bones
//   faces     on Biểu cảm an expression moves its morph, at the strength set; the eyes turn left; blink switches
//   beside    Shift+S puts the approved picture beside the figure in the four steps: the head's in Biểu cảm, the body's in the
//             others, of the side on view (from the front, its left, its right and behind), also while the walk plays; the
//             figure stands clear of it; a second press puts it away; Tỉ lệ, which has pictures of its own, says why not
//   flow      remake from Rig; the agent's expressions request (begin locks Độ xoay mắt, complete moves on); Độ xoay mắt
//             scales the eyes' turn, is saved, undone (Ctrl+Z) and redone; set, and a note for the agent typed, then
//             another character chosen at once: both stay with the first one; Sang Chạy thử
//   motion    Chạy thử: walk runs, pauses (Shift+U) and goes on, Đứng chờ and Đứng yên; a VRMA added runs; a file that
//             is not a VRMA is refused with the Vietnamese words; Hoàn tất asks first (Hủy keeps Chạy thử, U0.5)
//   clear     in each of the four steps the whole figure stands between the strip and the step's frame, at 1024x700 and
//             1366x768, all through the walk
//   memory    going through Rig, Biểu cảm, Chạy thử and Đã xong three times leaves the renderer's geometries and
//             textures where they were; one WebGL context; an idle Chạy thử writes no DOM; no page errors
//   size      a file of over a megabyte has a decimal point in both languages, as every measure: 1.2 MB
// Writes <buildDir>/studio-avatar-steps57.json and .png.
//   node tests/studio-avatar-steps57.mjs <buildDir>
// On harbour (tests/lib/harbour.mjs).
import './lib/harbour.mjs'
import { demoURL } from './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { buildDir, launch } from './lib/studio-page.mjs'
import { vrmOf } from './lib/vrm-kinds.mjs'

const outDir = buildDir('node tests/studio-avatar-steps57.mjs <buildDir>', true)
const say = (...a) => console.log('[studio-avatar-steps57]', ...a)
const report = {}
const WALK = fs.readFileSync(new URL('../packages/avatar/assets/elyth-base-walk.vrma', import.meta.url)).toString('base64')

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14317, strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    window.__gl = []
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
      const c = get.call(this, kind, ...rest)
      if (c && /webgl/.test(kind) && !window.__gl.some((x) => x.c === c)) window.__gl.push({ c, canvas: this })
      return c
    }
  })
  await page.goto(demoURL(base + '?ws=animation&avatars=mock'))
  await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
  await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  await page.evaluate(() => window.__studio.ready)
  const v = (fn, arg) => page.evaluate(fn, arg)
  const run = (id, args) => v(([i, a]) => window.__studio.commands.run(i, a), [id, args])
  const st = () => v(() => window.__studio.avatar.state())
  const late = () => v(() => window.__studio.avatar.late.state())
  const probe = () => v(() => window.__studio.avatar.late.probe())
  const frames = () => v(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  const agent = (what, ...a) => v(([w, a]) => window.__studio.avatar.agent[w](...a), [what, a])
  const refresh = async () => (await v(() => window.__studio.avatar.refresh()), await frames())
  /** The VRM of `place` is on the stage, loaded. */
  const loaded = async (place) => {
    await page.waitForFunction((p) => {
      const s = window.__studio.avatar.stage(),
        pr = window.__studio.avatar.late.probe()
      return s.place === p && !s.loading && pr && pr.place === p && window.__studio.avatar.late.state().facts
    }, place, { timeout: 20000 })
    await frames()
  }
  /** The largest value of the probe's `key` over `ms`. */
  const most = (key, ms = 800) => v(([key, ms]) => new Promise((done) => {
    let m = -Infinity
    const end = performance.now() + ms
    const step = () => {
      m = Math.max(m, window.__studio.avatar.late.probe()?.[key] ?? -Infinity)
      if (performance.now() < end) requestAnimationFrame(step)
      else done(m)
    }
    step()
  }), [key, ms])
  const shown = (sel) => v((s) => [...document.querySelectorAll(s)].filter((n) => n.checkVisibility()).length, sel)
  const textOf = (sel) => v((s) => document.querySelector(s)?.textContent ?? null, sel)

  /** The checkboxes and switches of the pane, each with its words: the box is small and filled when on, the words are in
   *  the pane. */
  const boxes = async (where, count) => {
    const got = await v(() => {
      const pane = document.querySelector('#studio [data-ui="inspector"]').getBoundingClientRect()
      return [...document.querySelectorAll('#studio [data-ui="inspector"] :is([role="checkbox"], [role="switch"])')]
        .filter((b) => b.checkVisibility())
        .map((b) => {
          const words = b.parentElement.querySelector(':scope > span'),
            on = b.getAttribute('aria-checked') === 'true'
          return { words: words.textContent, width: Math.round(b.getBoundingClientRect().width), inside: words.getBoundingClientRect().right < pane.right, shown: getComputedStyle(b).borderTopWidth !== '0px' && (!on || getComputedStyle(b).backgroundColor !== getComputedStyle(b.parentElement).backgroundColor) }
        })
    })
    ;(report.boxes ??= {})[where] = got
    assert(got.length === count && got.every((b) => b.width <= 36 && b.inside && b.shown), `${where}: a checkbox or its words: ` + JSON.stringify(got))
  }

  /** The sliders of the pane say their value as it stands beside them, with its unit. */
  const spoken = async (where, count) => {
    const got = await v(() => [...document.querySelectorAll('#studio [data-ui="avatar-late"] input[type="range"]')].filter((r) => r.checkVisibility()).map((r) => [r.getAttribute('aria-label'), r.getAttribute('aria-valuetext'), r.parentElement.querySelector('output').textContent]))
    ;(report.spoken ??= {})[where] = got
    assert(got.length === count && got.every(([, said, shown]) => said === shown && /\d(°|%)$/.test(said)), `${where}: a slider does not say its unit: ` + JSON.stringify(got))
  }

  const glBefore = await v(() => window.__gl.length)
  await v(() => window.__studio.ui.show('panel:inspector'))
  await v(() => window.__studio.ui.show('ws:charakuru'))
  await page.waitForFunction(() => window.__studio.avatar.state().loaded, null, { timeout: 15000 })
  const c = (await st()).characters.find((x) => x.name === 'Nhân vật mẫu C')
  assert.equal(c.place, 'finished')
  await run('avatar.pick', c.id)

  // ---- finished ----
  await loaded('finished')
  let s = await late()
  report.facts = s.facts
  say('finished:', s.facts.spec, s.facts.bones, 'bones,', s.facts.springs, 'swaying,', s.facts.expressions.length, 'expressions, outer', s.facts.outer + '°')
  assert(s.facts.bones >= 15 && s.facts.springs >= 1 && s.facts.chains === 1, 'Tệp VRM: ' + JSON.stringify(s.facts))
  assert.equal(s.facts.expressions.length, 13)
  assert.equal(s.motion, 'walk')
  const t0 = (await probe()).clip
  const legs = await most('leftUpperLeg', 900)
  const t1 = (await probe()).clip
  // The walk loops, so it may have come round to an earlier time; its legs below say how far it moved.
  assert(t0 !== null && t1 !== null && t1 !== t0, `the walk does not run: ${t0} -> ${t1}`)
  assert(legs > 3, 'the legs do not move in the walk: ' + legs)
  const facts = await v(() => Object.fromEntries([...document.querySelectorAll('#studio [data-late="file-facts"] [data-fact]')].map((d) => [d.dataset.fact, d.textContent])))
  assert.equal(facts.expressions, '13', 'Tệp VRM on screen: ' + JSON.stringify(facts))
  assert.match((await textOf('#studio [data-late="export-ready"]')) ?? '', /Xuất VRM cần Tác giả/)
  // U0.5: no author, no Xuất VRM: the command and its button are off, with the reason; an author turns them on.
  const exportVrm = () => v(() => {
    const b = document.querySelector('#studio [data-cmd="avatar.exportVrm"]')
    return { enabled: window.__studio.commands.list().find((c) => c.id === 'avatar.exportVrm').enabled, disabled: b?.disabled, title: b?.title }
  })
  const author = async (name) => {
    await v((name) => {
      const box = document.querySelector('#studio [data-info="author"]')
      box.value = name
      box.dispatchEvent(new Event('change'))
    }, name)
    await page.waitForFunction((on) => window.__studio.commands.list().find((c) => c.id === 'avatar.exportVrm').enabled === on, !!name, { timeout: 5000 })
    await frames()
  }
  assert.deepEqual(await exportVrm(), { enabled: false, disabled: true, title: 'Xuất VRM: cần Tác giả ở Thông tin VRM' }, 'Xuất VRM with no author')
  assert.equal(await run('avatar.exportVrm'), undefined, 'avatar.exportVrm ran with no author')
  await author('Nhóm thử')
  assert.deepEqual(await exportVrm(), { enabled: true, disabled: false, title: 'Xuất VRM (Shift+E)' }, 'Xuất VRM with an author')
  await author('')
  assert.equal((await exportVrm()).enabled, false, 'Xuất VRM after the author was taken out')
  assert(await shown('#studio [data-late="face-list"] [data-face]') >= 9, 'the grid of expressions')
  assert.equal(await shown('#studio [data-late="face-gaze"]'), 0, 'Đã xong shows the gaze tools')
  assert(await run('avatar.face', 'happy'))
  await page.waitForTimeout(150)
  assert((await probe()).morph > 0.9, 'the preview does not wear the expression')
  assert.equal(await v(() => document.querySelector('#studio [data-late="face-list"] [data-face="happy"]').getAttribute('aria-pressed')), 'true')
  await boxes('finished', 1)
  // A label of the facts and its number are apart: the longest one ran into it ("Xương đung đưa 3").
  const words = await v(() => [...document.querySelectorAll('#studio [data-late="file-facts"] dt')].map((dt) => {
    const r = document.createRange()
    r.selectNodeContents(dt)
    return dt.nextElementSibling.getBoundingClientRect().left - r.getBoundingClientRect().right
  }))
  assert(words.length > 4 && Math.min(...words) >= 10, 'a label runs into its number: ' + words.map(Math.round))
  // On a wide screen the pane has two columns, and both begin at one height.
  const size = page.viewportSize()
  await page.setViewportSize({ width: 2560, height: 1440 })
  await page.waitForFunction(() => document.querySelector('#studio').dataset.bp === 'ultra', null, { timeout: 5000 })
  await page.waitForTimeout(300)
  report.columns = await v(() => {
    const heads = [...document.querySelectorAll('#studio [data-hook="avatar-pane"] :is(h3, h4)')].filter((h) => h.checkVisibility()).map((h) => h.getBoundingClientRect())
    const second = heads.filter((r) => r.left > heads[0].left + 100).sort((a, b) => a.top - b.top)[0]
    return second ? Math.round(second.top + second.height / 2 - heads[0].top - heads[0].height / 2) : null
  })
  await page.setViewportSize(size)
  await page.waitForTimeout(300)
  assert(report.columns !== null && Math.abs(report.columns) <= 2, 'the two columns of the pane begin at two heights: ' + report.columns)
  report.finished = { clip: [t0, t1], legs, facts }

  // ---- rig ----
  assert(await run('avatar.step', 'rig'))
  await loaded('rig')
  let p = await probe()
  assert(p.bonesShown > 10 && p.springsShown >= 1, 'the bones do not show: ' + JSON.stringify(p))
  assert.equal(await shown('#studio [data-late="rig-test"] input[type="range"]'), 5)
  await boxes('rig', 2)
  await page.keyboard.press('Shift+B')
  await frames()
  assert.equal((await probe()).bonesShown, 0, 'Shift+B does not hide the bones')
  assert.equal(await v(() => document.querySelector('#studio [data-cmd="avatar.rigBones"]').getAttribute('aria-checked')), 'false')
  await run('avatar.rigBones')
  assert(await run('avatar.rigJoint', { joint: 'arm', value: 60 }))
  await frames()
  p = await probe()
  assert(Math.abs(p.leftUpperArm - 60) < 1.5, 'Nâng hạ tay 60° turns the arm ' + p.leftUpperArm)
  assert.equal(await v(() => document.querySelector('#studio [data-joint="arm"]').value), '60')
  assert(await run('avatar.rigInspect'))
  const skinReport = () => v(async () => {
    const end = performance.now() + 10000
    do {
      const state = await window.__studio.commands.run('avatar.rigInspect', 'state')
      if (state) return state
      await new Promise(resolve => requestAnimationFrame(resolve))
    } while (performance.now() < end)
    throw Error('Skin review did not complete')
  })
  const skin = await skinReport()
  assert(skin.meshes > 0 && !skin.limited, JSON.stringify(skin))
  await page.screenshot({ path: path.join(outDir, 'author-rig.png') })
  assert.equal(skin.viewProjection.length, 16)
  await run('camera.from.left')
  await frames()
  const side = await skinReport()
  assert.equal(side.vertices, skin.vertices)
  assert.notDeepEqual(side.viewProjection, skin.viewProjection)
  await run('camera.from.front')
  await run('avatar.rigReset')
  await frames()
  assert.equal((await skinReport()).vertices, skin.vertices)
  assert.equal(await run('avatar.rigInspect'), false)
  assert.equal(await run('avatar.rigInspect', 'state'), null)
  assert((await probe()).leftUpperArm < 0.5, 'Về tư thế đầu')
  await run('avatar.rigShake')
  const hair = await most('hair', 900)
  assert(hair > 0.5, 'Lắc thử does not move the hair: ' + hair)
  await spoken('rig', 5)
  report.rig = { bones: p.bonesShown, springs: p.springsShown, arm: p.leftUpperArm, hair }
  say('rig: bones', p.bonesShown, 'swaying', p.springsShown, '· arm', p.leftUpperArm + '°', '· hair swings', hair.toFixed(2) + '°')

  // ---- faces (reviewing Biểu cảm of a finished character) ----
  assert(await run('avatar.step', 'expressions'))
  await loaded('expressions')
  await boxes('expressions', 1)
  // The user goes on when they like: no line of what the step waits for, as the others have.
  const waits = () => v(() => [...document.querySelectorAll('#studio [data-hook="avatar-pane"] p')].filter((p) => p.checkVisibility() && /^Đi tiếp khi: /.test(p.textContent)).length)
  assert.equal(await waits(), 0, 'Biểu cảm says what it waits for')
  // The mouth shapes, a letter each, are one row; and no two buttons of a group stand closer than 4 px, as elsewhere.
  report.groups = await v(() => {
    const list = [...document.querySelectorAll('#studio :is([data-late="face-list"], [data-late="face-mouth"], [data-late="face-gaze"]) [role="group"]')].map((g) => [...g.querySelectorAll('button')].map((b) => b.getBoundingClientRect()))
    const next = list.flatMap((g) => g.flatMap((a, i) => g.slice(i + 1).flatMap((b) => (Math.abs(a.top - b.top) < 2 ? [b.left - a.right] : Math.abs(a.left - b.left) < 2 ? [b.top - a.bottom] : []))))
    const mouth = [...document.querySelectorAll('#studio [data-late="face-mouth"] [role="group"] button')].map((b) => [b.textContent, Math.round(b.getBoundingClientRect().top)])
    return { mouth: mouth.map((m) => m[0]).join(''), rows: new Set(mouth.map((m) => m[1])).size, least: Math.round(Math.min(...next)) }
  })
  assert.deepEqual(report.groups, { mouth: 'AIUEO', rows: 1, least: 4 }, 'the groups of buttons: ' + JSON.stringify(report.groups))
  // Độ mạnh names its one slider once: the heading had the same word under it. A screen reader still hears whose it is.
  report.strength = await v(() => { const s = document.querySelector('#studio [data-late="face-strength"]'); return [s.innerText.match(/Độ mạnh/g)?.length, s.querySelector('input').getAttribute('aria-label')] })
  assert.deepEqual(report.strength, [1, 'Độ mạnh'], 'the strength of an expression is named: ' + JSON.stringify(report.strength))
  // A heading stands nearer to what it heads than to the part before it (it was 6 px over it and 4 under).
  report.heads = await v(() => {
    const parts = [...document.querySelectorAll('#studio [data-ui="avatar-late"] section[data-late]')].filter((s) => s.checkVisibility() && s.querySelector('h4'))
    return parts.slice(1).map((s, i) => {
      const h = s.querySelector('h4').getBoundingClientRect(), next = s.querySelector('h4').nextElementSibling.getBoundingClientRect()
      return [s.dataset.late, Math.round(h.top - parts[i].getBoundingClientRect().bottom), Math.round(next.top - h.bottom)]
    })
  })
  assert(report.heads.length > 3 && report.heads.every(([, over, under]) => over >= under + 8), 'the room over and under the headings: ' + JSON.stringify(report.heads))
  assert(await run('avatar.face', 'surprised'))
  await frames()
  const full = (await probe()).morph
  await run('avatar.faceStrength', 0.5)
  await frames()
  const half = (await probe()).morph
  assert(full > 0.9 && Math.abs(half - 0.5) < 0.05, `strength: ${full} at 100%, ${half} at 50%`)
  await run('avatar.face', '')
  assert(await run('avatar.gaze', 'left'))
  await page.waitForTimeout(100)
  const eye = (await probe()).leftEye
  assert(eye > 5, 'the eyes do not turn left: ' + eye)
  assert.equal(await run('avatar.faceBlink'), true)
  assert.equal((await late()).blink, true)
  await run('avatar.faceBlink')
  assert.notEqual(await run('avatar.gazeRange', 2), true, 'Độ xoay mắt is written while reviewing')
  assert.equal((await late()).gazeScale, 1)
  await spoken('expressions', 2)
  report.faces = { full, half, eye }
  say('faces: surprised', full, 'at 100%,', half, 'at 50% · eye turns', eye + '°')

  // ---- beside (HU9; reviewing the steps of a finished character) ----
  const beside = () => v(() => {
    const fig = document.querySelector('#studio [data-hook="avatar-beside"]'), img = fig.querySelector('img')
    const room = fig.checkVisibility() ? Math.round(fig.getBoundingClientRect().left - window.__studio.avatar.figure().right) : null
    return { ...window.__studio.avatar.beside(), src: img?.src ?? null, read: !!img?.naturalWidth, words: fig.checkVisibility() ? fig.querySelector('figcaption').textContent : null, room }
  })
  const pictures = await v((id) => window.__studio.avatar.api.getEarly(id).then((e) => Object.fromEntries(Object.entries(e.images).map(([k, p]) => [k, p.url]))), c.id)
  /** The picture `key` is beside, read. */
  const seen = (key) => page.waitForFunction(([k, src]) => {
    const img = document.querySelector('#studio [data-hook="avatar-beside"] img')
    return window.__studio.avatar.beside().key === k && img?.src === src && img.naturalWidth > 0
  }, [key, pictures[key]], { timeout: 10000 })
  const compare = () => v(() => { const { enabled, title } = window.__studio.commands.list().find((c) => c.id === 'avatar.compare'); return { enabled, title } })
  assert.equal((await beside()).on, false, 'a picture is beside before anybody asked')
  await page.keyboard.press('Shift+S')
  report.beside = {}
  for (const [place, kind] of [['expressions', 'head'], ['rig', 'body'], ['finished', 'body'], ['review', 'body']]) {
    assert(await run('avatar.step', place))
    await loaded(place)
    await run('camera.from.front')
    await seen(kind + '-front')
    await page.waitForTimeout(700)
    const at = (report.beside[place] = await beside())
    assert(at.src === pictures[kind + '-front'] && at.read && at.words === (kind === 'head' ? 'Đầu · trước' : 'Thân · trước'), `beside in ${place}: ` + JSON.stringify(at))
    // Biểu cảm looks at the head from near, so its shoulders go out of the picture.
    if (kind === 'body') assert(at.room >= 0, `the figure in ${place} stands under its picture: ` + JSON.stringify(at))
    for (const [side, key] of place === 'review' || place === 'expressions' ? [['left', 'left'], ['behind', 'back'], ['right', 'right'], ['front', 'front']] : []) {
      await run('camera.from.' + side)
      await seen(`${kind}-${key}`)
    }
  }
  assert.equal(await shown('#studio [data-ui="avatar-frame"] [data-cmd="avatar.compare"][aria-pressed="true"]'), 1, 'the button does not say that the picture is beside')
  await page.screenshot({ path: path.join(outDir, 'studio-avatar-steps57-beside.png') })
  await run('avatar.step', 'proportion')
  await frames()
  assert.deepEqual([(await beside()).shown, (await compare()).enabled], [false, false], 'Tỉ lệ shows a second picture')
  assert(await run('avatar.step', 'review'))
  await loaded('review')
  await seen('body-front')
  await page.keyboard.press('Shift+S')
  await frames()
  const away = await beside()
  assert(!away.shown && !away.on && away.src === null, 'a second Shift+S does not put the picture away: ' + JSON.stringify(away))
  await run('camera.shot', 'full')
  say('beside: head in Biểu cảm, body in Rig, Chạy thử and Đã xong, four sides, room', Object.values(report.beside).map((b) => b.room).join(' '))

  // ---- flow: remake from Rig, the agent's expressions, gaze range, review ----
  assert(await run('avatar.step', 'rig'))
  await run('avatar.remake', { from: 'rig', copy: false })
  await refresh()
  assert.equal((await st()).place, 'rig', 'remake from Rig')
  await loaded('rig')
  assert.equal((await late()).facts.expressions.length, 0, 'the rig VRM has expressions')
  const asked = await v((id) => window.__studio.avatar.api.requestJob(id, 'expressions'), c.id)
  await refresh()
  await agent('begin', asked.request.id)
  await refresh()
  assert.equal((await st()).locked, true)
  await agent('complete', asked.request.id)
  await refresh()
  assert.equal((await st()).place, 'expressions')
  await loaded('expressions')
  await page.waitForFunction(() => window.__studio.avatar.late.state().facts?.expressions.length === 13, null, { timeout: 15000 })
  await run('avatar.gaze', 'left')
  await page.waitForTimeout(100)
  const at1 = (await probe()).leftEye
  const outer1 = (await probe()).lookOuter
  assert(await run('avatar.gazeRange', 2))
  await page.waitForTimeout(150)
  p = await probe()
  assert(Math.abs(p.lookOuter - 2 * outer1) < 0.01 && p.leftEye > at1 * 1.5, `Độ xoay mắt 200%: outer ${outer1} -> ${p.lookOuter}, eye ${at1} -> ${p.leftEye}`)
  const saved = () => v((id) => window.__studio.avatar.api.getCharacter(id).then((d) => d.gazeScale), c.id)
  await page.waitForTimeout(500)
  assert.equal(await saved(), 2, 'Độ xoay mắt is not saved')
  assert.match((await textOf('#studio [data-late="face-gaze"] output')) ?? '', /^\d+°$/)
  assert(await v(() => window.__studio.history.undo()))
  await page.waitForTimeout(500)
  assert.equal((await late()).gazeScale, 1, 'Ctrl+Z does not take the gaze range back')
  assert.equal(await saved(), 1, 'the undone gaze range is not saved')
  assert(await v(() => window.__studio.history.redo()))
  await page.waitForTimeout(500)
  assert.equal(await saved(), 2, 'the redone gaze range is not saved')
  report.gaze = { outer: [outer1, p.lookOuter], eye: [at1, p.leftEye] }
  say('gaze range: outer', outer1, '->', p.lookOuter, '· eye', at1, '->', p.leftEye, '· saved, undone, redone')
  // Another character chosen at once: the range just set and the note just typed stay with the one they were for.
  const twin = await v((id) => window.__studio.avatar.api.duplicateCharacter(id, 'Bản thứ hai').then((d) => d.id), c.id)
  await refresh()
  const note = page.getByLabel('Cần sửa gì ở biểu cảm')
  await note.fill('Vui: miệng mở to hơn')
  await v((id) => { const { commands } = window.__studio; void commands.run('avatar.gazeRange', 1.5); void commands.run('avatar.pick', id) }, twin)
  await page.waitForTimeout(800)
  await loaded('expressions')
  report.twin = { saved: await saved(), its: (await late()).gazeScale, note: [await note.inputValue()] }
  await run('avatar.pick', c.id)
  await page.waitForTimeout(300)
  await loaded('expressions')
  report.twin.note.push(await note.inputValue())
  assert.deepEqual(report.twin, { saved: 1.5, its: 2, note: ['', 'Vui: miệng mở to hơn'] }, 'a quick change of character')
  await v((id) => window.__studio.avatar.api.deleteCharacter(id), twin)
  await refresh()
  assert(await run('avatar.review'))
  await refresh()
  assert.equal((await st()).place, 'review')

  // ---- motion ----
  await loaded('review')
  await page.waitForFunction(() => window.__studio.avatar.late.probe()?.clip > 0.1, null, { timeout: 10000 })
  await page.keyboard.press('Shift+U')
  await frames()
  assert.equal((await late()).playing, false, 'Shift+U does not pause')
  const a = (await probe()).clip
  await page.waitForTimeout(300)
  assert.equal((await probe()).clip, a, 'the paused walk runs')
  await page.keyboard.press('Shift+U')
  await page.waitForTimeout(300)
  assert((await probe()).clip > a, 'the walk does not go on')
  assert(await run('avatar.motion', 'idle'))
  const idle = await most('leftUpperArm', 600)
  assert(idle > 30 && (await probe()).clip === null, 'Đứng chờ: arms down ' + idle)
  assert(await run('avatar.motion', 'pose'))
  await frames()
  assert.equal((await probe()).motion, 'pose')
  const added = await v(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0))
    return window.__studio.commands.run('avatar.motionAdd', new File([bytes], 'Đi thử.vrma'))
  }, WALK)
  assert(added, 'a VRMA is not added')
  s = await late()
  assert(s.motions.length === 1 && s.motion === added && s.motions[0].name === 'Đi thử', 'the motion added: ' + JSON.stringify(s.motions))
  await page.waitForFunction(() => window.__studio.avatar.late.probe()?.clip > 0.1, null, { timeout: 10000 })
  assert.equal(await shown(`#studio [data-late="motion-list"] [data-motion="${added}"]`), 1)
  await v(() => window.__studio.commands.run('avatar.motionAdd', new File([new Uint8Array([1, 2, 3])], 'hỏng.vrma')))
  await frames()
  const refusedText = await v(() => [...document.querySelectorAll('[data-ui="toasts"] [data-hook="toast"]')].map((t) => t.textContent).join(' | '))
  assert.match(refusedText, /cần tệp VRMA/, 'a bad VRMA: ' + refusedText)
  assert.equal((await late()).motions.length, 1)
  await run('avatar.motion', 'walk')
  report.motion = { added, idle }
  say('motion: walk paused and on, idle arms down', idle.toFixed(1) + '°, pose, VRMA added and running, bad file refused')

  // ---- idle DOM ----
  await page.waitForTimeout(400)
  const quiet = await v(() => new Promise((done) => {
    let n = 0
    const o = new MutationObserver((l) => (n += l.filter((r) => r.type === 'childList').length))
    o.observe(document.querySelector('#studio [data-ui="inspector"]'), { subtree: true, childList: true })
    o.observe(document.querySelector('#studio [data-ui="avatar-frame"]'), { subtree: true, childList: true })
    setTimeout(() => (o.disconnect(), done(n)), 2500)
  }))
  report.idleChildList = quiet
  assert.equal(quiet, 0, 'Chạy thử writes the DOM while the walk plays')

  // U0.5: Hoàn tất asks first: Hủy keeps Chạy thử, the dialog's Hoàn tất finishes.
  const dialogSel = '[data-dialog][role="alertdialog"]'
  let finishing = run('avatar.finish')
  await page.waitForSelector(dialogSel, { timeout: 5000 })
  assert.match((await textOf(dialogSel + ' [data-hook="dialog-title"]')) ?? '', /^Hoàn tất .+\?$/, 'the Hoàn tất dialog')
  await page.click(dialogSel + ' [data-cancel]')
  assert.equal(await finishing, undefined, 'Hủy still finished')
  await refresh()
  assert.equal((await st()).place, 'review', 'Hủy moved the character on')
  finishing = run('avatar.finish')
  await page.waitForSelector(dialogSel, { timeout: 5000 })
  await page.click(dialogSel + ' [data-hook="dialog-footer"] button:has-text("Hoàn tất")')
  assert(await finishing, 'Hoàn tất in the dialog')
  await refresh()
  assert.equal((await st()).place, 'finished')
  await loaded('finished')
  await page.screenshot({ path: path.join(outDir, 'studio-avatar-steps57.png') })

  // ---- clear ----
  // The first look shows the whole figure: the strip of steps not over its head, the step's frame not over its feet. Biểu
  // cảm opens on the head and shoulders, close; Toàn thân there shows the whole figure, and the next step does again.
  report.clear = {}
  for (const [width, height] of [[1024, 700], [1366, 768]]) {
    await page.setViewportSize({ width, height })
    for (const p of ['rig', 'expressions', 'review', 'finished']) {
      await run('avatar.step', p)
      await loaded(p)
      await page.waitForTimeout(900)
      // Over `ms`: the least room there is above the head and under the feet.
      const look = (ms = 0) => v((ms) => new Promise((done) => {
        const box = (ui) => document.querySelector(`#studio [data-ui="${ui}"]`).getBoundingClientRect()
        const end = performance.now() + ms
        let head = Infinity, feet = Infinity
        const step = () => {
          const f = window.__studio.avatar.figure()
          head = Math.min(head, Math.round(f.top - box('avatar-steps').bottom))
          feet = Math.min(feet, Math.round(box('avatar-frame').top - f.bottom))
          if (performance.now() < end) requestAnimationFrame(step)
          else done({ head, feet, height: Math.round(f.bottom - f.top), shot: document.querySelector('#studio [data-act="shot"]').value })
        }
        step()
      }), ms)
      if (p === 'expressions') {
        const close = (report.clear[`${p} ${width}, close`] = await look())
        assert(close.shot === 'portrait' && close.head >= 0 && close.height > 1000, `Biểu cảm does not open on the head at ${width}x${height}: ` + JSON.stringify(close))
        await run('camera.shot', 'full')
        await page.waitForTimeout(900)
      }
      const at = await look(p === 'review' || p === 'finished' ? 1500 : 0) // the whole walk, not one moment of it
      report.clear[`${p} ${width}`] = at
      assert(at.shot === 'full' && at.head >= 0 && at.feet >= 0 && at.height > 250, `the figure in ${p} at ${width}x${height}: ` + JSON.stringify(at))
    }
  }
  say('clear of the strip and the frame:', JSON.stringify(report.clear))

  // ---- memory ----
  const mem = () => v(() => ({ ...window.__studio.perf.memory(), spot: window.__studio.avatar.stage() }))
  const round = async () => {
    for (const p of ['rig', 'expressions', 'review', 'finished']) {
      await run('avatar.step', p)
      await page.waitForTimeout(80)
    }
    await loaded('finished')
    await page.waitForTimeout(200)
  }
  await round()
  const m0 = await mem()
  for (let i = 0; i < 3; i++) await round()
  const m1 = await mem()
  report.memory = { before: m0, after: m1 }
  say('memory: geometries', m0.geometries, '->', m1.geometries, '· textures', m0.textures, '->', m1.textures)
  assert.equal(m1.geometries, m0.geometries, 'geometries grew going through steps 5-7')
  assert.equal(m1.textures, m0.textures, 'textures grew going through steps 5-7')
  const gl = await v(() => ({ made: window.__gl.length, canvases: [...document.querySelectorAll('canvas')].filter((c) => window.__gl.some((x) => x.canvas === c)).length }))
  report.webgl = { before: glBefore, ...gl }
  assert.equal(gl.made, glBefore, 'steps 5-7 made a WebGL context')
  assert.equal(gl.canvases, 1)
  await v(() => window.__studio.ui.show('ws:sfx'))
  await page.waitForTimeout(200)
  assert.equal((await v(() => window.__studio.avatar.stage())).visible, false, 'the VRM stays on stage after leaving')

  // ---- size ----
  const english = await (await browser.newContext({ viewport: { width: 1366, height: 768 }, studioLang: 'en' })).newPage()
  await english.goto(demoURL(base + '?ws=charakuru&avatars=mock'))
  await english.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
  report.size = []
  for (const p of [page, english]) {
    await p.evaluate(async () => {
      const s = window.__studio, api = s.avatar.api, get = api.getCharacter
      await s.ready
      // The sample VRM with 1.2 million bytes of nothing after its meshes.
      api.getCharacter = async (id) => {
        const d = await get.call(api, id), pad = 1200000
        if (!d.files.vrm) return d
        const was = new Uint8Array(await (await fetch(d.files.vrm)).arrayBuffer()), glb = new Uint8Array(was.length + pad), head = new DataView(glb.buffer)
        glb.set(was)
        head.setUint32(8, glb.length, true)
        const bin = 20 + head.getUint32(12, true)
        head.setUint32(bin, head.getUint32(bin, true) + pad, true)
        return { ...d, files: { ...d.files, vrm: URL.createObjectURL(new Blob([glb])) } }
      }
      s.ui.show('ws:charakuru')
      await s.avatar.refresh()
      const all = s.avatar.state().characters
      await s.commands.run('avatar.pick', all.find((c) => c.place !== 'finished').id)
      await new Promise((r) => setTimeout(r, 300))
      await s.commands.run('avatar.pick', all.find((c) => c.place === 'finished').id)
    })
    await p.waitForFunction(() => / MB$/.test(document.querySelector('#studio [data-late="file-facts"] [data-fact="size"]')?.textContent), null, { timeout: 15000 })
    report.size.push(await p.evaluate(() => document.querySelector('#studio [data-late="file-facts"] [data-fact="size"]').textContent))
  }
  assert.deepEqual(report.size, ['1.2 MB', '1.2 MB'], 'the size of a file in Vietnamese and in English')
  await english.close()

  // ---- the eight poses, on both kinds of VRM ----
  /** Degrees about the character's own axes in the first pose: x to its left, y up, z to the front. The right in a mirror. */
  const both = (bone, x, y, z) => ({ ['left' + bone]: [x, y, z], ['right' + bone]: [x, -y, -z] })
  const curl = Object.assign({}, ...['Index', 'Middle', 'Ring', 'Little'].flatMap((f) => ['Proximal', 'Intermediate', 'Distal'].map((part) => both(f + part, 0, 0, -80))))
  const POSES = {
    down: both('UpperArm', 0, 0, -75),
    up: both('UpperArm', 0, 0, 75),
    forward: both('UpperArm', 0, -85, 0),
    elbows: { ...both('UpperArm', 0, 0, -60), ...both('LowerArm', 0, -120, 0) },
    squat: { ...both('UpperLeg', -95, 0, 0), ...both('LowerLeg', 110, 0, 0), ...both('Foot', -20, 0, 0) },
    leg: { leftUpperLeg: [-80, 0, 0], leftLowerLeg: [20, 0, 0] },
    turned: { spine: [0, 15, 0], chest: [0, 15, 0], neck: [0, 25, 0], head: [0, 25, 0] },
    fist: { ...curl, ...both('ThumbProximal', 0, 30, 0), ...both('ThumbDistal', 0, 45, 0) },
  }
  const mul = ([a, b, c, d], [e, f, g, h]) => [d * e + a * h + b * g - c * f, d * f - a * g + b * h + c * e, d * g + a * f - b * e + c * h, d * h - a * e - b * f - c * g]
  const back = ([x, y, z, w]) => [-x, -y, -z, w]
  /** One axis at a time, as every pose has it. */
  const about = (deg) => { const i = deg.findIndex(Boolean), q = [0, 0, 0, 1], half = ((deg[i] ?? 0) * Math.PI) / 360; if (i >= 0) (q[i] = Math.sin(half)), (q[3] = Math.cos(half)); return q }
  const PARENT = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', leftEye: 'head', rightEye: 'head' }
  for (const side of ['left', 'right']) {
    Object.assign(PARENT, { [side + 'Shoulder']: 'chest', [side + 'UpperArm']: side + 'Shoulder', [side + 'LowerArm']: side + 'UpperArm', [side + 'Hand']: side + 'LowerArm', [side + 'UpperLeg']: 'hips', [side + 'LowerLeg']: side + 'UpperLeg', [side + 'Foot']: side + 'LowerLeg', [side + 'Toes']: side + 'Foot' })
    for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Little']) ['Hand', ...(f === 'Thumb' ? ['Metacarpal', 'Proximal', 'Distal'] : ['Proximal', 'Intermediate', 'Distal'])].reduce((up, part) => ((PARENT[side + f + part] = up === 'Hand' ? side + 'Hand' : side + f + up), part))
  }
  /** How far each bone is from the turn it should have against its parent, in degrees: the worst. */
  const astray = (rest, now, want) => Object.keys(rest).map((b) => {
    const turned = (n) => (n ? mul(now[n].slice(3), back(rest[n].slice(3))) : [0, 0, 0, 1])
    const is = mul(back(turned(PARENT[b])), turned(b)), off = mul(back(about(want[b] ?? [0, 0, 0])), is)
    return [b, (2 * Math.atan2(Math.hypot(off[0], off[1], off[2]), Math.abs(off[3])) * 180) / Math.PI]
  }).sort((a, b) => b[1] - a[1])[0]
  /** A page of its own, with the finished character at Rig. */
  const posing = async () => {
    const p = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    p.on('pageerror', (e) => errors.push(e.message))
    await p.goto(demoURL(base + '?ws=animation&avatars=mock'))
    await p.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
    await p.evaluate(() => window.__studio.ready)
    const at = (fn, arg) => p.evaluate(fn, arg)
    const cmd = (id, args) => at(([i, a]) => window.__studio.commands.run(i, a), [id, args])
    const seen = () => at(() => window.__studio.avatar.late.probe())
    const wait = (ms) => p.waitForTimeout(ms)
    const step = async (id) => {
      await cmd('avatar.step', id)
      await p.waitForFunction((id) => { const s = window.__studio.avatar.stage(), n = window.__studio.avatar.late.probe(); return s.place === id && !s.loading && n?.place === id && window.__studio.avatar.late.state().facts }, id, { timeout: 20000 })
    }
    // The stand-in has no fingers.
    await at(async () => {
      const s = window.__studio
      s.ui.show('ws:charakuru')
      await s.avatar.refresh()
      await s.commands.run('avatar.pick', s.avatar.state().characters.find((c) => c.place === 'finished').id)
      s.ui.show('tab:step')
    })
    await step('rig')
    return { p, at, cmd, seen, wait, step }
  }
  report.poses = {}
  for (const kind of ['1', '0']) {
    const { p, at, cmd, seen, wait, step } = await posing()
    const fist = p.locator('#studio [data-stance="fist"]')
    assert(await fist.isDisabled(), 'Nắm tay can be pressed without a finger bone')
    const noFist = p.locator('#studio [data-late="no-fist"]')
    assert.equal(await noFist.innerText(), 'Nắm tay: VRM này không có xương ngón tay')
    assert.equal(await cmd('avatar.rigStance', 'fist'), false)
    await step('finished')
    await at((b64) => {
      const { api } = window.__studio.avatar, get = api.getCharacter, url = URL.createObjectURL(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))]))
      api.getCharacter = async (id) => { const d = await get.call(api, id); return { ...d, files: { ...d.files, vrm: url } } }
    }, vrmOf(kind).toString('base64'))
    await cmd('avatar.step', 'images')
    await wait(200)
    await step('rig')
    await p.waitForFunction(() => window.__studio.avatar.late.state().facts?.fingers, null, { timeout: 20000 })
    await wait(2500)
    assert(await noFist.isHidden(), 'the reason stays when the VRM has fingers')
    const facts = (await at(() => window.__studio.avatar.late.state())).facts
    assert.deepEqual([facts.spec, facts.fingers], [kind === '1' ? 'VRM 1.0' : 'VRM 0.x', true])
    const rest = (await seen()).bones
    assert(rest.leftHand[0] > 0.4 && rest.leftToes[2] > rest.leftFoot[2], 'the figure does not look to the front: ' + rest.leftHand)
    const picture = () => at(() => new Promise((r) => requestAnimationFrame(() => {
      const from = document.querySelector('canvas[data-ready]'), c = document.createElement('canvas')
      ;[c.width, c.height] = [from.width, from.height]
      const g = c.getContext('2d', { willReadFrequently: true })
      g.drawImage(from, 0, 0)
      window.__was ??= []
      window.__was.push(g.getImageData(0, 0, c.width, c.height).data)
      const [a, b] = window.__was.slice(-2)
      r(b ? a.reduce((n, x, i) => n + (x !== b[i]), 0) : null)
    })))
    await picture()
    assert.equal(await picture(), 0, 'a figure that stands still is drawn differently each time')
    const programs = () => at(() => window.__studio.perf.memory().programs), built = await programs()
    const out = (report.poses[kind] = {})
    for (const [id, want] of Object.entries(POSES)) {
      const button = p.locator(`#studio [data-stance="${id}"]`)
      await button.click()
      await wait(2000)
      const one = await seen()
      await wait(500)
      const two = await seen()
      const [bone, deg] = astray(rest, one.bones, want)
      out[id] = { bone, deg: +deg.toFixed(4), hair: +Math.abs(two.hair - one.hair).toFixed(3) }
      assert(deg < 0.1, `VRM ${kind}, ${id}: ${bone} is ${deg.toFixed(2)}° from its pose`)
      assert(out[id].hair < 0.2, `VRM ${kind}, ${id}: the hair still swings after two seconds, ${out[id].hair}°`)
      assert.equal(await button.getAttribute('aria-pressed'), 'true')
      assert.equal(await p.locator('#studio [data-stance][aria-pressed="true"]').count(), 1)
      const b = one.bones
      if (id === 'up') assert(b.leftHand[1] > rest.leftHand[1] + 0.2 && b.rightHand[1] > rest.rightHand[1] + 0.2, 'arms up')
      if (id === 'forward') assert(b.leftHand[2] > rest.leftHand[2] + 0.3 && b.rightHand[2] > rest.rightHand[2] + 0.3, 'arms forward')
      if (id === 'leg') assert(b.leftFoot[2] > rest.leftFoot[2] + 0.3 && Math.abs(b.rightFoot[2] - rest.rightFoot[2]) < 0.001 && b.leftFoot[0] > 0, 'the left leg')
      if (id === 'squat') assert(b.leftLowerLeg[2] > rest.leftLowerLeg[2] + 0.3 && b.leftFoot[2] < b.leftLowerLeg[2], 'squat')
      if (id === 'turned') assert(b.leftEye[2] < rest.leftEye[2] && b.rightEye[0] > 0, 'turned to its left')
      if (id === 'fist') assert(b.leftIndexDistal[1] < rest.leftIndexDistal[1], 'fingers curl down')
    }
    assert.equal(await programs(), built, 'a pose compiles a shader')
    await p.locator('#studio [data-stance="squat"]').click()
    await wait(700)
    if (kind === '1') await p.screenshot({ path: path.join(outDir, 'studio-avatar-steps57-pose.png') })
    await p.locator('#studio [data-cmd="avatar.rigReset"]').click()
    await wait(3000)
    out.back = await picture()
    assert.equal(out.back, 0, `VRM ${kind}: Về tư thế đầu does not give the picture from before (${out.back} values)`)
    assert.equal(await p.locator('#studio [data-stance][aria-pressed="true"]').count(), 0)
    // A slider ends the pose, and turns both kinds of file the same way.
    await cmd('avatar.rigStance', 'up')
    await wait(600)
    await cmd('avatar.rigJoint', { joint: 'knee', value: 50 })
    await wait(600)
    const knee = (await seen()).bones, slid = astray(rest, knee, { ...both('UpperLeg', -30, 0, 0), ...both('LowerLeg', 50, 0, 0) })
    assert(slid[1] < 0.1, `VRM ${kind}: the slider leaves ${slid[0]} ${slid[1].toFixed(2)}° off`)
    assert.deepEqual(await at(() => { const s = window.__studio.avatar.late.state(); return [s.stance, s.joints.knee, s.joints.arm] }), ['', 50, 0])
    // Several inputs on the way, as a drag gives them, or a second press: no bone jumps.
    const jump = (id, inputs) => at(async ([id, inputs]) => {
      const { commands, avatar } = window.__studio, frame = () => new Promise((r) => requestAnimationFrame(r))
      await commands.run('avatar.rigReset')
      for (let i = 0; i < 60; i++) await frame()
      await commands.run('avatar.rigStance', id)
      for (let i = 0; i < (inputs[0][0] === 'avatar.rigStance' ? 5 : 60); i++) await frame()
      const y = () => avatar.late.probe().bones.leftHand[1]
      const from = y()
      let was = from, most = 0
      for (let i = 0; i < 40; i++) {
        if (inputs[i]) await commands.run(...inputs[i])
        await frame()
        const now = y()
        most = Math.max(most, Math.abs(now - was)), (was = now)
      }
      return { most: +most.toFixed(3), all: +Math.abs(was - from).toFixed(3) }
    }, [id, inputs])
    out.jumps = {
      slider: await jump('up', [1, 2, 3, 4, 5, 6].map((value) => ['avatar.rigJoint', { joint: 'knee', value }])),
      twice: await jump('up', [['avatar.rigStance', 'up'], ['avatar.rigStance', 'up']]),
      back: await jump('up', [['avatar.rigReset'], ['avatar.rigReset'], ['avatar.rigReset']]),
    }
    for (const [name, x] of Object.entries(out.jumps)) assert(x.all > 0.15 && x.most < x.all / 2, `VRM ${kind}, ${name}: the hand jumps ${x.most} m of ${x.all} m in one frame`)
    await cmd('avatar.rigStance', 'down')
    assert.equal(await at(() => window.__studio.avatar.late.state().joints.knee), 0, 'the slider stays where it was under a pose')
    await step('review')
    await step('rig')
    await wait(300)
    assert.equal(await at(() => window.__studio.avatar.late.state().stance), '', 'the pose is there again after the step was left')
    assert(astray(rest, (await seen()).bones, {})[1] < 0.1)
    // Đứng chờ in Chạy thử lowers the arms of both kinds.
    await step('review')
    await cmd('avatar.motion', 'idle')
    await wait(500)
    const idle = (await seen()).bones
    out.idle = [+(idle.leftHand[1] - rest.leftHand[1]).toFixed(3), +(idle.rightHand[1] - rest.rightHand[1]).toFixed(3)]
    assert(out.idle.every((y) => y < -0.2), `VRM ${kind}: Đứng chờ does not lower the hands: ` + out.idle)
    await p.close()
  }
  // Another figure on view, or the same one again: it stands in its first pose from its first frame on.
  {
    const { p, at, cmd, seen, wait, step } = await posing()
    const [one, two] = await at(async () => {
      const { avatar } = window.__studio, id = avatar.state().characters.find((c) => c.place === 'finished').id, made = []
      for (const name of ['Một', 'Hai']) made.push((await avatar.api.remake(id, 'rig', true, name)).id)
      await avatar.refresh()
      return made
    })
    await cmd('avatar.pick', one)
    await wait(1500)
    const rest = (await seen()).bones.leftHand[1]
    /** The highest the left hand is in any frame of the 1.5 s after `go`. */
    const highest = (go) => at(async ([kind, what]) => {
      const { commands, ui, avatar } = window.__studio
      if (kind === 'pick') await commands.run('avatar.pick', what)
      else ui.show(what)
      let y = -Infinity
      for (const t0 = performance.now(); performance.now() - t0 < 1500; ) {
        await new Promise((r) => requestAnimationFrame(r))
        const now = avatar.late.probe()
        if (now && (kind !== 'pick' || avatar.state().chosen === what)) y = Math.max(y, now.bones.leftHand[1])
      }
      return y
    }, go)
    await cmd('avatar.rigStance', 'up')
    await wait(800)
    assert((await seen()).bones.leftHand[1] > rest + 0.2)
    const other = await highest(['pick', two])
    await cmd('avatar.rigStance', 'up')
    await wait(800)
    await at(() => window.__studio.ui.show('ws:animation'))
    await wait(500)
    const again = await highest(['ws', 'ws:charakuru'])
    report.poses.figures = { rest: +rest.toFixed(3), other: +other.toFixed(3), again: +again.toFixed(3) }
    assert(other < rest + 0.05, 'another character comes in the pose of the one before: ' + JSON.stringify(report.poses.figures))
    assert(again < rest + 0.05, 'the figure is in its pose when the workspace is opened again: ' + JSON.stringify(report.poses.figures))
    // A figure from before the last job, without fingers, does not keep the fist.
    await at(async ([id, b64]) => {
      const { avatar } = window.__studio, { api, agent } = avatar, get = api.getCharacter, back = api.lookBack
      const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))])), plain = (await get.call(api, id)).files.vrm
      api.getCharacter = async (i) => { const d = await get.call(api, i); return i === id ? { ...d, files: { ...d.files, vrm: url } } : d }
      api.lookBack = async (i) => { const b = await back.call(api, i); return { ...b, changed: { ...b.changed, vrm: true }, files: { ...b.files, vrm: plain } } }
      const { request } = await api.requestJob(id, 'expressions')
      await agent.begin(request.id)
      await agent.complete(request.id)
      await avatar.refresh()
    }, [two, vrmOf('1').toString('base64')])
    await step('rig')
    await p.waitForFunction(() => window.__studio.avatar.late.state().facts?.fingers && window.__studio.avatar.lastJob().can, null, { timeout: 20000 })
    assert.equal(await cmd('avatar.rigStance', 'fist'), true)
    await wait(800)
    await cmd('avatar.before', 'other')
    await p.waitForFunction(() => window.__studio.avatar.late.state().facts?.fingers === false, null, { timeout: 20000 })
    await wait(300)
    assert.deepEqual(await at(() => [window.__studio.avatar.late.state().stance, document.querySelector('#studio [data-stance="fist"]').getAttribute('aria-pressed')]), ['', 'false'], 'the fist stays pressed on a figure without fingers')
    await p.close()
  }
  say('poses:', JSON.stringify(report.poses))
  assert.deepEqual(errors, [], 'page errors')
  fs.writeFileSync(path.join(outDir, 'studio-avatar-steps57.json'), JSON.stringify(report, null, 2))
  say('passed ->', path.join(outDir, 'studio-avatar-steps57.json'))
} finally {
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
}
