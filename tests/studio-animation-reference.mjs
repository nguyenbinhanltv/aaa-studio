import './lib/harbour.mjs'
import { zipOf } from './lib/kit-zip.mjs'
import { animation } from './lib/animation.mjs'
import { animationPage, command, frames, pick } from './lib/animation-page.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

await animationPage(async ({ page, outDir, localEditor }) => {
  await page.setViewportSize({ width: 1640, height: 980 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.evaluate(async () => {
    const s = window.__studio
    await s.ui.show('panel:dock')
    await s.ui.show('dock:timeline')
  })
  const run = (op, more = {}) => command(page, 'edit.change', { op, ...more })
  const ok = async (op, more) => assert.equal(await run(op, more), true, op)
  const ui = (tool) => ok('tool', { value: tool })
  const shot = async (name) => {
    await frames(page, 4)
    await page.screenshot({ path: join(outDir, 'author-' + name + '.png') })
  }
  const download = async (op) => {
    const [d] = await Promise.all([page.waitForEvent('download'), ok(op)])
    return d.path()
  }
  const load = async (value, path) => {
    const ask = page.waitForEvent('filechooser')
    const action = run('fitLoad', { value })
    await (await ask).setFiles(path)
    assert.equal(await action, true, value)
  }

  try {
    await pick(page, 'wave-1', 42)
    await frames(page)
    assert.equal(await command(page, 'clip.edit'), true)
    await ok('option', { id: 'length', value: 26 })
    await ok('pin')
    await ok('toggle', { value: 'pole' })
    await ok('toggle', { value: 'trail' })
    await page.waitForSelector('[data-hook="edit-lanes"] [data-pin]')
    await shot('pins')
    const edge = page.locator('[data-hook="edit-lanes"] [data-edge="1"]').first()
    const box = await edge.boundingBox()
    const n = () => page.evaluate(() => {
      const s = window.__studio
      return s.characters.saved.stand(s.state().item).editResult().residuals.length
    })
    const start = await n()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + 46, box.y + 4, { steps: 5 })
    await page.mouse.up()
    await page.waitForFunction((m) => {
      const s = window.__studio
      return s.characters.saved.stand(s.state().item).editResult().residuals.length > m
    }, start)
    await ok('seek', { frame: 49 })
    await ok('splitPin')
    await frames(page)
    assert.equal(await page.locator('[data-hook="edit-lanes"] [data-pin]').count(), 2)
    await ui('pose')
    await ok('bone', { bone: 'rightHand' })
    await ok('key')
    await ok('seek', { frame: 76 })
    await ok('key')
    await ok('seek', { frame: 61 })
    await shot('pose')
    // Once the local editor is loaded, a photograph and the output of an external
    // detector must work without network access, a camera permission or a model.
    const outside = [], origin = new URL(page.url()).origin
    const observe = (request) => {
      const url = new URL(request.url())
      if (/^https?:$/.test(url.protocol) && url.origin !== origin) outside.push(url.origin)
    }
    page.on('request', observe)
    await page.evaluate(() => {
      window.cameraCalls = 0
      if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async () => {
        window.cameraCalls++
        throw Error('Unexpected camera request')
      }
    })
    await page.context().setOffline(true)
    await ui('fit')
    await ok('fitFrom')
    const ref = page.locator('[data-hook="edit-reference"]')
    await ref.waitFor()
    const json = await download('fitJSON')
    const open = JSON.parse(readFileSync(json, 'utf8'))
    assert.equal(open.people[0].pose_keypoints_2d.length, 75)
    assert.ok(open.people[0].pose_keypoints_2d.some(Boolean))
    const png = await download('fitPNG')
    // No Studio camera or depth metadata. Zero confidence marks an occluded joint.
    const person = {
      pose_keypoints_2d: Array.from({ length: 18 }, (_, i) => [0.25, 0.5, i === 4 ? 0 : 0.75]).flat(),
      hand_left_keypoints_2d: Array.from({ length: 21 }, () => [0.5, 0.25, 0.375]).flat(),
    }
    const { canvas_width, canvas_height } = open
    await load('photo', { name: 'reference.png', mimeType: 'image/png', buffer: readFileSync(png) })
    await load('json', { name: 'external.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ normalized: true, people: [person] })) })
    const loaded = JSON.parse(readFileSync(await download('fitJSON'), 'utf8')).people[0]
    for (const [key, points] of Object.entries(person)) {
      assert.deepEqual(loaded[key], points.map((v, i) => v * [canvas_width, canvas_height, 1][i % 3]))
    }
    await load('json', { name: 'joints.json', mimeType: 'application/json', buffer: readFileSync(json) })
    await ok('fitView', { value: 1 })
    await ok('fitFrom')
    await ok('fitBoth')
    await ok('fitView', { value: 0 })
    await ok('fitSolve', { value: 1 })
    await shot('fit')
    await ok('pose')
    await load('png', { name: 'skeleton.png', mimeType: 'image/png', buffer: readFileSync(png) })
    await ok('fitPerson', { value: 0 })
    assert.equal(await page.evaluate(() => {
      if (navigator.mediaDevices) delete navigator.mediaDevices.getUserMedia
      return window.cameraCalls
    }), 0)
    assert.deepEqual(outside, [])
    page.off('request', observe)
    await page.context().setOffline(false)
    await ui('mix')
    await ok('option', { id: 'take', value: 'walk-1' })
    await ok('join')
    await shot('mix')
    await ui('file')
    await ok('exchangeModel')
    const model = readFileSync(await download('exchangeGLB'))
    const { modelTakes, readGlb } = await animation('model-animation', 'glb')
    const take = modelTakes(model).at(-1)
    assert.ok(take)
    assert.ok(readGlb(model).json.extensions.VRMC_vrm.humanoid.humanBones.hips)
    assert.ok(readGlb(model).json.extensions.VRMC_springBone)
    await ok('exchangeGuards')
    const beforeScan = await page.evaluate(() => window.__studio.tl.at().t)
    await ok('exchangeScan')
    const report = JSON.parse(readFileSync(await download('exchangeReport'), 'utf8'))
    assert.equal(report.fps, 60)
    assert.ok(report.width > 0 && report.height > 0 && report.count > 80)
    assert.equal(new Set(report.hits.map(h => h.frame)).size, report.hits.length)
    assert(report.hits.every(h => h.frame >= 0 && h.frame < report.count && h.mm >= 0.5))
    for (const h of report.hits) {
      if (h.pixel) assert.ok(['clear', 'covered', 'uncertain'].includes(h.sight))
      else assert.equal(h.sight, undefined)
    }
    const afterScan = await page.evaluate(() => window.__studio.tl.at().t)
    assert.equal(beforeScan, afterScan)
    await ok('exchangeBake', { value: 'bake' })
    const baked = readGlb(readFileSync(await download('exchangeGLB'))).json
    assert.equal(baked.animations.at(-1).extras.studio.spring, 'baked')
    assert(!baked.extensions.VRMC_springBone)
    assert.equal(baked.animations.at(-1).extras.studio.springSetup.springs.length, 1)
    await ok('exchangeGuards')
    const events = JSON.parse(readFileSync(await download('exchangeEvents'), 'utf8'))
    assert.ok(Array.isArray(events.animations[take].events))
    const data = async (op, doc) => {
      const ask = page.waitForEvent('filechooser')
      const action = run(op)
      const raw = Buffer.from(JSON.stringify(doc))
      const packed = zipOf([{ name:'project.json', data:raw, deflate:true }, { name:'model.bin', data:Buffer.from('private mesh') },
        { name:'props/picture:ref', data:Buffer.from('private photo') }])
      await (await ask).setFiles(op === 'exchangePins' ? { name:'test.nekoanim', mimeType:'application/zip', buffer:packed }
        : { name: 'project.json', mimeType: 'application/json', buffer:raw })
      assert.equal(await action, true, op)
    }
    await data('exchangeRead', { skeleton: { spine: '4.1' }, ...events })
    await data('exchangePins', { format: 'neko-animation', version: 1, active: 'A',
      clips: [{ id: 'A', fps: 90, length: 80, tracks: {}, pins: [{ limb: 'left-foot', start: 5, end: 26,
        pos: [0.1, 0.05, 0], rot: [0,0,0,1], lockRot: false, ease: 1 }] }] })
    await shot('exchange')
    const savedPins = async () => JSON.parse(readFileSync(await download('saveEdit'), 'utf8')).pins
    const external = (await savedPins()).find(p => p.outside)
    assert.equal(external.start, 5/90)
    assert.deepEqual(external.outside, [1/90,1/90])
    await ok('goPin', { id:external.id })
    assert.equal(await page.evaluate(() => Math.round(window.__studio.tl.at().t * 60)), 4)
    const pole = [0.22, 0.3, 0.8]
    await ok('pole', { id:external.id, point:pole })
    await ok('space', { id:external.id, value:'hips' })
    await ok('space', { id:external.id, value:'world' })
    const rebased = (await savedPins()).find(p => p.id === external.id)
    assert.deepEqual(rebased.tip, [0,0,0], 'an imported ankle lock must stay on the ankle')
    for (const [a,b] of [[rebased.target, external.target], [rebased.pole, pole]])
      assert.ok(a.every((v, i) => Math.abs(v-b[i]) < 1e-8), 'switching space preserves target and pole')
    await ok('pinBefore', { id:external.id, value:3 })
    await ok('pinAfter', { id:external.id, value:4 })
    await ok('pinRange', { id:external.id, range:[4,20] })
    await ok('seek', {frame:9})
    await ok('splitPin', {id:external.id})
    const halves = (await savedPins()).filter(p => p.outside).sort((a,b)=>a.start-b.start)
    assert.deepEqual(halves.map(p => [p.start,p.end,...p.outside]), [[5/90,9/60,3/60,0],[9/60,20/60,0,4/60]])
    await ui('mix')
    for (const width of [1024, 1366, 2350]) {
      await page.setViewportSize({ width, height: width < 1400 ? 768 : 1050 })
      await frames(page)
      const overflow = await page.evaluate(() => {
        const root = document.querySelector('[data-hook="edit-motion"]')
        return [root.scrollWidth - root.clientWidth, document.body.scrollWidth - innerWidth]
      })
      assert.ok(overflow.every((x) => x <= 2), 'overflow ' + width + ' ' + overflow)
    }
    await command(page, 'clip.back')
    assert.equal(await ref.count(), 0)
    assert.ok(!JSON.stringify((await localEditor()).state).includes('pose_keypoints'))
    console.log('[studio-animation-reference] resize, split, keys, offline fit, confidence, JSON and PNG exchange, no camera or saved photo')
  } catch (e) {
    await shot('reference-failure')
    throw e
  }
})
process.exit(0)
