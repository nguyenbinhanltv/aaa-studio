// Character Wizard on harbour, on real local routes in a temporary AAA_HOME.
//   node tests/studio-avatar-wizard.mjs <buildDir>
import './lib/harbour.mjs'
import { demoURL } from './lib/demo-url.mjs'
import { sampleVRM } from '../packages/avatar/sample-vrm.mjs'
import { png, models, materials, addCandidate, sha256, rig, expressions } from './lib/avatar-sample.mjs'
import { updateCharacter } from '../pipelines/avatar/early-store.mjs'
import { IMAGE_KEYS } from '../packages/avatar/steps/early-data.mjs'
import { START, records, within } from '../packages/avatar/fbx-records.mjs'
import { freePort } from './lib/avatar-agent.mjs'
import { buildDir, launch } from './lib/studio-page.mjs'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import path from 'node:path'
import fs from 'node:fs'

const outDir = buildDir('node tests/studio-avatar-wizard.mjs <buildDir>', true)
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: await freePort(), strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const routes = base + 'studio-api/v1/projects/harbour/avatars'
async function post(route, values = {}) {
  const response = await fetch(routes + route, { method: 'POST', headers: { 'X-Studio': '1', 'Content-Type': 'application/json' }, body: JSON.stringify(values) })
  const answer = await response.json()
  assert.ok(response.ok, route + ' ' + JSON.stringify(answer))
  return answer
}
const model = fs.readFileSync(new URL('fixtures/avatar-fbx/assembled-part.fbx', import.meta.url))
const centred = scale => ({ scale, offset: [-0.1 * scale, -0.75 * scale, 0.05 * scale] })
function makeModels(p, files) {
  models(p, files)
  for (const candidates of Object.values(p.production.candidates)) {
    const candidate = candidates.at(-1)
    candidate.sha256 = p.documents.find(f => f.path === candidate.path).sha256 = sha256(model)
    files.set(candidate.path, model)
  }
}
function assemble(p, files) {
  p.placements.body = { position: [0, 0, 0.725], rotation: [0, 0, 0], scale: 1 }
  p.placements.head = { position: [0, 0, 1.6], rotation: [0, 0, 0], scale: 1 }
  const bytes = Buffer.from(model)
  if (p.production.candidates.head.length > 1) {
    // Re-export the unchanged body as Blender does, with a new timestamp.
    const headers = within(bytes, records(bytes, START, bytes.length), 'FBXHeaderExtension')
    const clock = [...within(bytes, headers, 'CreationTimeStamp')]
    bytes[clock.find(field => field.name === 'Millisecond').values + 1] ^= 1
    assert.notEqual(sha256(bytes), sha256(model))
  }
  materials(p, files, { bytes, body: centred(1.45 / 1.5), head_neutral: centred(0.2) })
}
const browser = await launch()
const errors = [], report = {}
const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const shot = (page, name) => page.screenshot({ path: path.join(outDir, 'studio-avatar-wizard-' + name + '.png') })
async function check(page, key) {
  await page.addScriptTag({ path: axe })
  const issues = await page.evaluate(async () => {
    const r = await window.axe.run({ include: ['[data-ui="avatar-wizard"]', '[data-hook="wizard-review"]'] })
    return r.violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(v => [v.id, v.nodes.map(n => [n.target, n.failureSummary])])
  })
  report[key] = issues
  assert.deepEqual(issues, [], key + ' accessibility')
}

try {
  for (const [lang, colorScheme, ws] of [['en', 'light', 'charakuru'], ['vi', 'dark', 'vrm']]) {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, colorScheme, permissions: ['clipboard-read', 'clipboard-write'] })
    page.on('pageerror', e => { errors.push(e.message); console.error(e.message) })
    await page.addInitScript(lang => {
      localStorage.setItem('aaa_studio_lang_v1', lang)
      window.drew = 0
      const gl = WebGL2RenderingContext.prototype
      for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
        const old = gl[name]
        gl[name] = function (...args) {
          if (this.canvas.matches?.('canvas[data-ready]')) window.drew++
          return old.apply(this, args)
        }
      }
    }, lang)
    page.setDefaultTimeout(20000)
    const cmd = id => page.locator('[data-cmd="' + id + '"]:visible').first()
    const card = id => page.locator('[data-wizard-node="' + id + '"]')
    const run = (cmd, args) => page.evaluate(([cmd, args]) => window.__studio.commands.run(cmd, args), [cmd, args])
    const state = () => page.evaluate(() => window.__studio.avatar.wizard.state())
    const graph = page.locator('[data-ui="avatar-wizard"]')
    const summary = page.locator('[data-hook="wizard-summary"]')
    const cameraHints = page.locator('[data-hook="status-hints"] > span:visible')
    const clearToasts = () => page.locator('[data-ui="toasts"] [data-hook="toast"]').first().waitFor({ state: 'hidden' })
    const until = (fn, arg) => page.waitForFunction(fn, arg, { timeout: 25000 })
    const frames = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
    try {
      await page.goto(demoURL(base + '?ws=' + ws))
      await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
      await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
      await page.evaluate(() => window.__studio.ready)
      await until(() => window.__studio.avatar.state().loaded)
      await run('ui.show', 'tab:step')
      if (lang === 'en') await cmd('wizard.new').click()
      await graph.waitFor()
      assert.equal(await page.locator('[data-wizard-node]').count(), 8)
      assert.equal(await graph.locator('path[data-state]').count(), 10)
      assert.equal((await state()).statuses.hair, 'locked')
      assert.equal((await state()).statuses.ideation, 'ready')
      assert.match(await summary.innerText(), /Tripo/)
      assert.match(await summary.innerText(), /0\/8.*0\/3/)
      await card('hair').click()
      assert.equal((await state()).selected, 'hair')
      assert.equal((await state()).mode, 'graph')
      await card('ideation').focus()
      await page.keyboard.press('Enter')
      await graph.waitFor({ state: 'hidden' })
      await cmd('wizard.open').click()
      await graph.waitFor()
      await shot(page, lang)
      await check(page, lang)
      for (const [width, height] of [[1024, 700], [1920, 1080], [2560, 1440], [1366, 768]]) {
        await page.setViewportSize({ width, height })
        await frames()
        await run('wizard.fit')
        await frames()
        const outside = await page.evaluate(() => {
          const field = document.querySelector('[data-hook="wizard-graph"]').getBoundingClientRect()
          return [...document.querySelectorAll('[data-wizard-node]')].filter(n => {
            const b = n.getBoundingClientRect()
            return b.left < field.left || b.right > field.right || b.top < field.top || b.bottom > field.bottom
          }).map(n => n.dataset.wizardNode)
        })
        assert.deepEqual(outside, [], 'Fit all at ' + width)
      }
      const start = (await state()).camera
      await cmd('wizard.in').click()
      const field = await page.locator('[data-hook="wizard-graph"]').boundingBox()
      await page.mouse.move(field.x + 8, field.y + 8)
      await page.mouse.down()
      await page.mouse.move(field.x + 45, field.y + 26, { steps: 5 })
      await page.mouse.up()
      const zoom = (await state()).camera
      assert(zoom.scale > start.scale && zoom.x > 0)
      await cmd('wizard.out').click()
      await cmd('wizard.fit').click()
      await cmd('wizard.pause').click()
      await until(() => window.__studio.avatar.wizard.state().paused)
      await cmd('wizard.resume').click()
      await until(() => !window.__studio.avatar.wizard.state().paused)
      await cmd('wizard.steps').click()
      await graph.waitFor({ state: 'hidden' })
      assert(await page.locator('[data-ui="avatar-steps"]').isVisible())
      await cmd('wizard.open').click()
      await graph.waitFor()
      await until(() => {
        const now = window.drew, last = window.lastDraw
        if (now !== last?.n) window.lastDraw = { n: now, t: performance.now() }
        return now > 0 && now === last?.n && performance.now() - last.t > 500
      })
      if (lang === 'vi') {
        const file = (slot, value = 108) => ({ name: slot + '.png', mimeType: 'image/png', buffer: png(64, 96, value) })
        const upload = async (el, files) => {
          const picked = page.waitForEvent('filechooser')
          await el.click()
          await (await picked).setFiles(files)
        }
        const waitStatus = (id, expected) => until(([id, s]) => window.__studio.avatar.wizard.state().statuses?.[id] === s, [id, expected])
        const yes = async () => page.getByRole('alertdialog').getByRole('button').last().click()
        const approve = async id => {
          await cmd('wizard.submit').click()
          await waitStatus(id, 'review')
          await cmd('wizard.approve').click()
          await yes()
          await waitStatus(id, 'approved')
        }
        await card('ideation').click()
        await upload(cmd('avatar.sourcePick'), file('source'))
        await until(() => !!window.__studio.avatar.early.state().source)
        await upload(cmd('wizard.reference'), file('pose', 180))
        await page.locator('[data-field="wizard-reference"]').fill('Tai trái')
        await page.locator('[data-dialog="wizard-reference"] [data-hook="dialog-footer"] button').last().click()
        await page.getByText('Tai trái', { exact: true }).waitFor()
        await approve('ideation')
        await cmd('wizard.next').click()
        await upload(cmd('wizard.import'), IMAGE_KEYS.concat(['guide-front', 'guide-side', 'guide-back']).map((key, i) => file(key, 35 + i * 16)))
        await until(() => window.__studio.avatar.early.state().images.length === 8)
        await cmd('wizard.submit').click()
        await waitStatus('preview', 'review')
        await cmd('wizard.reject').click()
        await page.locator('[data-field="wizard-note"]').fill('Sửa tai trái')
        await page.locator('[data-act="wizard-send"]').click()
        await waitStatus('preview', 'rejected')
        if (!await page.locator('[data-wizard-slot="head-left"]').isVisible()) await page.locator('[data-hook="wizard-slots"] summary').first().click()
        const item = page.locator('[data-wizard-slot="head-left"]')
        await upload(item.locator('button[data-cmd="wizard.image"]'), file('new', 222))
        await yes()
        await waitStatus('preview', 'stale')
        await cmd('wizard.submit').click()
        await waitStatus('preview', 'review')
        assert.equal(await page.locator('[data-wizard-slot][data-changed="true"]').count(), 1)
        assert.equal(await item.getAttribute('data-changed'), 'true')
        await item.locator('[data-act="wizard-picture"]').click()
        assert.equal(await page.locator('[data-dialog="wizard-picture"] img').count(), 2)
        await page.keyboard.press('Escape')
        await shot(page, 'changes')
        await cmd('wizard.approve').click()
        await yes()
        await waitStatus('preview', 'approved')
        await cmd('wizard.open').click()
        await card('hair').click()
        await cmd('wizard.queue').click()
        await waitStatus('hair', 'queued')
        await cmd('wizard.open').click()
        await graph.waitFor()
        await shot(page, 'preview')
        // Leaving the Wizard is distinct from viewing the seven steps. The
        // owner must opt back in. Keep the exact sheet, reviews and queue.
        const character = await page.evaluate(() => window.__studio.avatar.chosenId())
        const previewId = async () => (await (await fetch(routes + '/' + character + '/wizard')).json()).nodes.preview.comparison.id
        const reviewed = await previewId()
        await cmd('wizard.leave').click()
        await yes()
        await graph.waitFor({ state: 'hidden' })
        await until(() => !window.__studio.avatar.wizard.state().active)
        assert.ok(await page.locator('[data-ui="avatar-steps"]').isVisible())
        await cmd('wizard.open').click()
        await page.locator('[role="alertdialog"] [data-cancel]').click()
        assert.equal((await state()).active, false)
        await cmd('wizard.open').click()
        await yes()
        await graph.waitFor()
        assert.equal(await page.evaluate(() => window.__studio.avatar.chosenId()), character)
        assert.equal(await previewId(), reviewed)
        await waitStatus('preview', 'approved')
        await waitStatus('hair', 'queued')
        await card('hair').click()
        // The default source is Tripo. Declining here costs nothing and creates no request.
        await page.locator('[data-ask="models"]:visible').click()
        await page.locator('[role="alertdialog"] [data-cancel]').click()
        assert.equal(await page.evaluate(() => window.__studio.avatar.state().request), null)
        await run('avatar.meshSource', 'agent')
        await until(() => window.__studio.avatar.early.state().meshSource === 'agent')
        const begin = async (kind, node) => {
          if (kind === 'regenerate') await cmd('wizard.rebuild').click()
          else await run('avatar.ask', kind)
          const request = page.locator('[data-dialog="request"]')
          await request.waitFor()
          const text = await request.locator('[data-field="request-text"]').inputValue()
          assert.ok(text.includes('Wizard · ' + node))
          await request.locator('[data-act="copy-request"]').click()
          await request.locator('[data-act="hide"]').click()
          const rid = await page.evaluate(() => window.__studio.avatar.state().request.id)
          const root = '/requests/' + rid
          const begun = await post(root + '/begin')
          assert.ok(begun.character.folder.includes('/wizard/'))
          await page.evaluate(() => window.__studio.avatar.refresh())
          return { root, begun }
        }
        // Closing the private workspace throws away the candidate. Even the
        // tooltip and the job history must agree with the confirmation.
        const failed = await begin('models', 'hair')
        await post(failed.root + '/fail', { reason: 'Local sample' })
        await page.evaluate(() => window.__studio.avatar.refresh())
        await run('avatar.stop')
        await until(() => window.__studio.avatar.state().log.some(line => line.includes('trong Wizard gặp lỗi. Nhân vật vẫn như cũ.')))
        const overdue = await begin('models', 'hair')
        const ticket = path.join(process.env.AAA_HOME, 'projects', 'harbour', 'avatars', 'request.json')
        const pending = JSON.parse(fs.readFileSync(ticket, 'utf8'))
        pending.current.seenAt = new Date(Date.now() - 31 * 60000).toISOString()
        fs.writeFileSync(ticket, JSON.stringify(pending))
        await page.evaluate(() => window.__studio.avatar.refresh())
        const close = cmd('avatar.closeRequest')
        assert.match(await close.getAttribute('title'), /bỏ phần làm dở/)
        await close.click()
        assert.match(await page.getByRole('alertdialog').innerText(), /bỏ phần việc làm dở/)
        await yes()
        await until(() => window.__studio.avatar.state().log.some(line => line.includes('Đã đóng việc quá hạn') && line.includes('Nhân vật vẫn như cũ.')))
        assert.ok(!fs.existsSync(overdue.begun.character.folder))
        await waitStatus('hair', 'queued')

        const job = async (kind, edit, node) => {
          const { root, begun } = await begin(kind, node)
          await post(root + '/progress', { step: 1, line: 'Local sample' })
          await updateCharacter(begun.character.folder, edit)
          await post(root + '/complete')
          await page.evaluate(() => window.__studio.avatar.refresh())
          await until(() => !window.__studio.avatar.state().request)
          return begun
        }
        await job('models', makeModels, 'hair')
        await until(() => window.__studio.avatar.early.state().candidates.length === 2)
        await job('materials', assemble, 'hair')
        await until(() => window.__studio.avatar.proportion.state().status === 'ready')
        const side = view => page.locator('[data-wizard-angle="' + view + '"]')
        const angle = page.locator('#studio [data-act="shot"]')
        const controls = page.locator('[data-ui="avatar-views"]')
        const inspecting = async () => {
          await controls.waitFor({ state: 'hidden' })
          assert.equal(await page.evaluate(() => window.__studio.avatar.proportion.state().gizmo.on), false)
        }
        const inspect = async key => {
          await cmd('wizard.open').click()
          await graph.waitFor()
          assert.equal(await cameraHints.count(), 0, 'the graph has its own pan and zoom instructions')
          assert.match(await summary.innerText(), /8\/8.*3\/3/)
          assert.doesNotMatch(await summary.innerText(), /Tripo/)
          await card(key).click()
          const view = { head: 'right', body: 'back', hair: 'front', clothing: 'left' }[key]
          await side(view).focus()
          await page.keyboard.press('Enter')
          await frames()
          await inspecting()
          assert.ok(await cameraHints.count(), 'the camera hints return with the model')
          assert.equal(await side(view).getAttribute('aria-pressed'), 'true')
          assert.equal(await side(view).evaluate(el => document.activeElement === el), true)
          assert.equal(await angle.inputValue(), view === 'back' ? 'behind' : view)
          if (key === 'head') {
            // A second command in the same turn must not turn the model while
            // the picture of its right side is being rendered.
            await page.evaluate(async () => {
              const saving = window.__studio.commands.run('wizard.capture')
              await window.__studio.commands.run('wizard.angle', 'back')
              await saving
            })
            assert.equal(await side(view).getAttribute('aria-pressed'), 'true')
          } else await cmd('wizard.capture').click()
          await waitStatus(key, 'review')
          const { eye, target } = await page.evaluate(() => window.__studio.view())
          const distance = Math.hypot(...eye.map((n, i) => n - target[i]))
          assert.equal(distance < 2, ['head', 'hair'].includes(key), key + ' in frame at ' + distance)
          const yaw = Math.atan2(eye[0] - target[0], eye[2] - target[2])
          const offset = yaw - { front: 0, left: Math.PI / 2, right: -Math.PI / 2, back: Math.PI }[view]
          assert.ok(Math.cos(offset) > .999999, 'captured ' + view + ' after turning the camera')
          await cmd('wizard.approve').click()
          await yes()
          await waitStatus(key, 'approved')
        }
        for (const key of ['head', 'hair', 'body', 'clothing']) await inspect(key)
        assert.equal((await state()).count, 4)
        await run('wizard.node', 'head')
        await frames()
        assert.equal(await side('right').getAttribute('aria-pressed'), 'true')
        assert.equal(await angle.inputValue(), 'right')
        await clearToasts()
        await until(() => {
          const { eye, target } = window.__studio.view()
          return Math.abs(eye[2] - target[2]) < .01 && eye[0] < target[0]
        })
        await shot(page, 'parts')
        await check(page, 'parts')
        await run('wizard.node', 'hair')
        await cmd('wizard.reject').click()
        const fix = 'Vén tóc cho lộ mắt trái'
        await page.locator('[data-field="wizard-note"]').fill(fix)
        await page.locator('[data-act="wizard-mark"]').click()
        await page.keyboard.press('ArrowRight')
        const mark = page.locator('[data-hook="wizard-mark"]')
        const size = await mark.boundingBox()
        await mark.click({ position: { x: size.width * .48, y: size.height * .24 } })
        await shot(page, 'mark')
        await page.locator('[data-act="wizard-send"]').click()
        await waitStatus('hair', 'rejected')
        assert.equal((await state()).count, 3)
        await page.reload()
        await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
        await page.evaluate(() => window.__studio.ready)
        await run('ui.show', 'tab:step')
        await graph.waitFor()
        const last = page.locator('[data-hook="wizard-last-feedback"]')
        assert.ok((await last.innerText()).includes(fix))
        assert.equal(await last.locator('img').count(), 1)
        await card('hair').click()
        await cmd('wizard.revise').click()
        await page.getByRole('alertdialog').getByRole('button').nth(1).click()
        const requestNote = 'Keep the ear shape'
        await page.locator('[data-again="regenerate"] textarea').fill(requestNote)
        await run('avatar.redoAttach', true)
        const rebuild = await job('regenerate', (p, files) => {
          p.production.selected.head = addCandidate(p, files, 'head')
          const candidate = p.production.candidates.head.at(-1)
          const changed = Buffer.concat([model, Buffer.from([1])])
          candidate.sha256 = p.documents.find(f => f.path === candidate.path).sha256 = sha256(changed)
          files.set(candidate.path, changed)
        }, 'hair')
        assert.ok(rebuild.attachments.some(name => name.endsWith('/hair-marked.png')))
        assert.ok(rebuild.attachments.some(name => name.endsWith('/screen.png')))
        assert.equal(rebuild.request.input.note, requestNote)
        assert.ok(JSON.stringify(rebuild.request.input.wizard.notes).includes(fix))
        await job('materials', assemble, 'hair')
        await until(() => window.__studio.avatar.proportion.state().status === 'ready')
        await waitStatus('head', 'stale')
        assert.equal((await state()).count, 2)
        await inspect('head')
        await inspect('hair')
        assert.equal((await state()).count, 4)
        const verify = async id => {
          await cmd('wizard.capture').click()
          await waitStatus(id, 'review')
          await cmd('wizard.approve').click()
          const d = page.locator('[data-dialog="wizard-checks"]')
          const boxes = d.getByRole('checkbox')
          const submit = d.locator('[data-act="wizard-confirm"]')
          await d.waitFor()
          assert.equal(await boxes.count(), 4)
          for (let i = 0; i < 4; i++) {
            assert.ok(await submit.isDisabled())
            await boxes.nth(i).press('Space')
          }
          assert.ok(await submit.isEnabled())
          await shot(page, id + '-checks')
          await submit.click()
          await waitStatus(id, 'approved')
        }
        await cmd('wizard.next').click()
        await page.locator('[data-hook="wizard-fitting"]').waitFor()
        assert.equal(await page.locator('[data-wizard-return]').count(), 4)
        await controls.waitFor()
        await until(() => window.__studio.avatar.proportion.state().gizmo.on)
        await verify('fitting')
        await until(() => window.__studio.avatar.proportion.state().gizmo.on)
        await cmd('wizard.next').click()
        await job('rig', (p, f) => rig(p, f, sampleVRM({ name: 'Rig', expressions: false })), 'fitting')
        await until(() => window.__studio.avatar.state().place === 'rig' && window.__studio.avatar.late.state().facts)
        await page.locator('[data-stance="squat"]').click()
        await until(() => window.__studio.avatar.late.state().stance === 'squat')
        await job('expressions', (p, f) => expressions(p, f, sampleVRM({ name: 'Review' })), 'result')
        await until(() => window.__studio.avatar.state().place === 'expressions' && window.__studio.avatar.late.state().facts)
        await cmd('avatar.review').click()
        await until(() => window.__studio.avatar.state().place === 'review')
        assert.ok(await cmd('avatar.finish').isDisabled())
        await run('ui.show', 'tab:vrm')
        const author = page.locator('[data-info="author"]')
        await author.fill('Harbour')
        await author.press('Tab')
        await run('ui.show', 'tab:step')
        await cmd('wizard.capture').waitFor()
        await until(() => window.__studio.avatar.late.state().facts && window.__studio.avatar.late.probe())
        await check(page, 'result')
        await verify('result')
        const id = await page.evaluate(() => window.__studio.avatar.chosenId())
        const versions = async () => (await (await fetch(routes + '/versions')).json()).find(row => row.id === id)
        assert.equal(await versions(), undefined)
        await cmd('avatar.finish').click()
        await yes()
        await waitStatus('result', 'done')
        const entry = await versions()
        assert.equal(entry.versions.length, 1)
        const sample = await (await fetch(routes + '/' + id + '/wizard')).json()
        assert.equal(entry.versions[0].hash, sample.nodes.result.comparison.output)
        await clearToasts()
        await shot(page, 'finished')
        for (const target of ['Character', 'Animation']) {
          await cmd('wizard.open' + target).click()
          await until(ws => document.querySelector('#studio').dataset.ws === ws, target.toLowerCase())
          await until(item => {
            const p = window.__studio.characters.project.probe(item)
            return p?.version === 1 && p.loaded && window.__studio.state().item === item
          }, 'avatar:' + id)
          assert.equal(await page.locator('#studio').getAttribute('data-ws'), target.toLowerCase())
          await page.evaluate(id => window.__studio.avatar.open(id), id)
          await run('ui.show', 'tab:step')
          await run('wizard.node', 'result')
        }
        await run('wizard.open')
        await graph.waitFor()
        await run('wizard.fit')
        await frames()
        assert.equal((await state()).statuses.result, 'done')
        await shot(page, 'all-approved')
        // The Wizard returns a free edit to Test run. Opening and cancelling
        // the draft must leave the approved version alone.
        await card('result').click()
        await page.locator('[data-field="free-text"]').fill('Sửa màu tóc')
        await run('avatar.ask', { kind: 'free', input: { attach: false } })
        const editDialog = page.locator('[data-dialog="request"]')
        assert.match(await editDialog.locator('[data-hook="request-route"]').innerText(), /Đã xong → Bước 7 · Chạy thử/)
        await page.keyboard.press('Escape')
        await editDialog.waitFor({ state: 'hidden' })
        assert.equal(await page.evaluate(() => window.__studio.avatar.state().request), null)
        assert.equal((await versions()).current, 1)
        // Changing the author after Finish must not silently reuse the earlier version.
        await run('ui.show', 'tab:vrm')
        await author.fill('Harbour revised')
        await author.press('Tab')
        await run('ui.show', 'tab:step')
        await waitStatus('result', 'stale')
        await until(() => window.__studio.avatar.late.state().facts && window.__studio.avatar.late.probe())
        await verify('result')
        assert.equal((await versions()).versions.length, 1)
        await cmd('avatar.finish').click()
        await yes()
        await waitStatus('result', 'done')
        assert.equal((await versions()).current, 2)
        // A different tab picked version 1. Never change it without the owner's consent.
        await post('/' + id + '/versions/1/pick')
        await run('wizard.open')
        await cmd('wizard.openCharacter').click()
        await page.getByRole('alertdialog').getByRole('button').first().click()
        assert.equal((await versions()).current, 1)
        await graph.waitFor()
        await cmd('wizard.openAnimation').click()
        await yes()
        await until(item => {
          const p = window.__studio.characters.project.probe(item)
          return p?.version === 2 && p.loaded && document.querySelector('#studio').dataset.ws === 'animation'
        }, 'avatar:' + id)
        assert.equal((await versions()).current, 2)
      }
      if (lang === 'en') {
        const mem = () => page.evaluate(() => {
          const { programs, geometries, textures } = window.__studio.perf.memory()
          return { programs, geometries, textures, canvas: document.querySelectorAll('canvas[data-ready]').length }
        })
        const before = await mem()
        for (let i = 0; i < 20; i++) {
          await run('wizard.node', 'ideation')
          await frames()
          await run('wizard.open')
          await frames()
        }
        assert.deepEqual(await mem(), before, 'twenty changes between the graph and the shared stage')
      }
    } catch (e) {
      console.log(await state().catch(() => null))
      await shot(page, 'error')
      throw e
    } finally {
      await page.close()
    }
  }
  assert.deepEqual(errors, [])
  fs.writeFileSync(path.join(outDir, 'studio-avatar-wizard.json'), JSON.stringify(report, null, 2))
  console.log('[studio-avatar-wizard] passed')
} finally {
  await browser.close()
  await server.close()
}
