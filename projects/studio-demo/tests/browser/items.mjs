// The figures of Studio Demo in the workspace Nhân vật (Studio v3 W2), on a build, headless and muted.
//   node projects/studio-demo/tests/browser/items.mjs <buildDir> [part...]
//   AAA_HOI_YEN_VRM=<file> also puts the private file of Tạ Hồi Yến in, under another label, into a store of the test's own
// models    the tree, the book (the sword of Tạ Hồi Yến names its owner and the owner names it), and each figure on stage as its
//           files have it: triangles, joints, the largest texture; the sword on the turntable with its sheath; every figure
//           framed by the camera, the inspector open and folded
// missing   Tạ Hồi Yến's file is on no computer but the user's: the picture names the file to bring, and coming back from a
//           fight does not say it again (left out with AAA_HOI_YEN_VRM)
// avatar    with the file: its morphs, the sword in hand, the seven clips of its set
// room      a model dropped on the picture of the Phòng tập is refused in words
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { importModel, sourceFile } from '../../../../tests/lib/package-files.mjs'
import { clipGlb } from '../../../../tests/lib/clip-glb.mjs'
import { show, toggle } from '../../../../tests/lib/studio-page.mjs'
import { temporary } from '../../../../tests/lib/tmp.mjs'
import { readGlb } from '../../../../tools/studio/manifest.mjs'
import { choose, onDemo } from '../lib/page.mjs'

const YEN = 'ta-hoi-yen', yours = process.env.AAA_HOI_YEN_VRM
if (yours) await importModel(fs.readFileSync(yours), 'Private avatar.vrm')
const own = (file) => sourceFile('studio-demo', 'public/assets/' + file)
const FILES = { hiyuki: ['hiyuki/HIYUKI.glb', 'hiyuki/katana.glb', 'hiyuki/saya.glb'].map(own), tacet: [own('dummy.glb')], ...(yours && { [YEN]: [yours] }) }
const model = (page) => page.evaluate(() => { const m = window.__studio.characters.model(); return { ...m, textures: m.textures.map((t) => Math.max(t.width, t.height)), materials: m.materials.length, turntable: window.__studio.stage().turntable } })
/** Until two looks at the model in a row are the same one. */
const rests = async (page, id) => {
  await page.evaluate((id) => window.__studio.choose(id), id)
  for (let was = '', i = 0; i < 80; i++) {
    await page.waitForTimeout(400)
    const m = await model(page), now = JSON.stringify([m.meshes, m.triangles, m.textures])
    if (m.meshes && now === was) return m
    was = now
  }
  throw Error(id + ' does not come on stage')
}

await onDemo('node projects/studio-demo/tests/browser/items.mjs <buildDir> [models] [missing] [avatar] [room]', {
  async models({ open }) {
    const page = await open('studio?item=hiyuki&ws=character')
    assert.deepEqual(await page.$$eval('[data-hook="tree-item"]', (n) => n.map((b) => b.dataset.item)), ['hiyuki', YEN, 'tacet', 'w:xuyen-vu'], 'the items of the tree')
    const book = await page.evaluate(() => window.__studio.characters.list().map((c) => [c.item, c.equipment ?? [], c.owner ?? null]))
    assert.deepEqual([book.find(([id]) => id === YEN)?.[1], book.find(([id]) => id === 'w:xuyen-vu')?.[2]], [['w:xuyen-vu'], YEN], 'the sword and its owner in the book')
    for (const [id, paths] of Object.entries(FILES)) {
      const m = await rests(page, id), files = paths.map((f) => readGlb(f)), triangles = files.reduce((n, f) => n + f.triangles, 0)
      // The game adds at most the two quads of a shadow here and there.
      assert(m.triangles >= triangles && m.triangles <= triangles + 64, `${id}: ${m.triangles} triangles on stage, ${triangles} in the files`)
      assert.deepEqual([m.bones, Math.max(0, ...m.textures), m.turntable], [Math.max(...files.map((f) => f.joints)), Math.max(0, ...files.flatMap((f) => f.images.map((i) => (i.size ? Math.max(...i.size) : 0)))), false], id + ': joints, the largest texture, the turntable')
    }
    const sword = await rests(page, 'w:xuyen-vu')
    assert.deepEqual([sword.roots, sword.bones, sword.turntable, ['XuyenVu_Steel', 'XuyenVu_Saya'].every((n) => sword.names.includes(n))], [['studio_weapon'], 0, true, true], 'the sword and its sheath on the turntable')

    // Every figure stands whole in the part of the window no panel covers.
    const look = () => page.evaluate(() => {
      const { eye, target, at, box } = window.__studio.view(), s = window.__studio.ui.viewport()
      const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a.reduce((n, x, i) => n + x * b[i], 0), unit = (a) => a.map((x) => x / Math.hypot(...a)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
      const f = unit(sub(target, eye)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f), k = (s.bottom - s.top) / 2 / Math.tan(Math.PI / 12), high = s.bottom - s.top
      const px = (y) => { const d = sub([at[0], y, at[2]], eye), z = dot(d, f); return [(dot(d, r) / z) * k, 0.5 - ((dot(d, u) / z) * k) / high] }
      const [x, top] = px(box.high), [, bottom] = px(box.low)
      return { x, top, bottom }
    })
    for (const folded of [false, true]) {
      if (folded) await toggle(page, 'panel:inspector')
      for (const id of [...Object.keys(FILES), 'w:xuyen-vu']) {
        await rests(page, id)
        let f = await look()
        for (let was = f, i = 0; i < 20; i++, was = f) { await page.waitForTimeout(150); f = await look(); if (Math.abs(f.top - was.top) + Math.abs(f.bottom - was.bottom) < 0.002) break }
        assert(f.top >= -0.005 && f.bottom <= 1.005 && Math.abs(f.x) < 12 && f.bottom - f.top > 0.45, `${id} is badly framed, inspector ${folded ? 'folded' : 'open'}: ${JSON.stringify(f)}`)
      }
    }
    await page.close()
  },

  async missing({ open }) {
    if (yours) return console.log('AAA_HOI_YEN_VRM is given: nothing is missing')
    const page = await open('studio?item=hiyuki&ws=character')
    const card = () => page.evaluate(() => { const c = document.querySelector('#studio [data-ui="stage-missing"]'); return c.checkVisibility() ? c.innerText.replace(/\s+/g, ' ').trim() : '' })
    await page.click(`#studio [data-hook="tree-item"][data-item="${YEN}"]`)
    await page.waitForFunction(() => document.querySelector('#studio [data-ui="stage-missing"]').checkVisibility(), null, { timeout: 30000 })
    assert.equal(await card(), 'Không tải được Tạ Hồi Yến. Trong Dự án, nhập đúng Xie-Huiyan-v2.vrm, lưu rồi mở lại. Mở Tài nguyên')
    await page.waitForFunction(() => !document.querySelector('[data-hook="toast"]'), null, { timeout: 20000 })
    await page.evaluate(() => window.__studio.practice.enter())
    await page.waitForTimeout(600)
    await page.evaluate(() => window.__studio.practice.leave())
    await page.waitForTimeout(1500)
    assert.deepEqual(await page.evaluate(() => [window.__studio.state().item, document.querySelectorAll('[data-hook="toast"]').length]), [YEN, 0], 'coming back from a fight says it again')
    await page.close()
  },

  async avatar({ open }) {
    if (!yours) return console.log('AAA_HOI_YEN_VRM is not given: the figure of Tạ Hồi Yến is not checked')
    const page = await open('studio?ws=character&item=' + YEN), bare = await rests(page, YEN)
    assert.equal(bare.morphs, 26)
    assert.deepEqual(await page.evaluate(async () => (await window.__studio.restore(window.__studio.snapshot())).skipped), [])
    await page.close()
    const fit = await open(`studio?ws=character&item=${YEN}&equip=xuyen-vu`)
    await fit.waitForFunction(() => window.__studio.characters.model().names.includes('XuyenVu_Steel'), null, { timeout: 60000 })
    const armed = await model(fit)
    assert.deepEqual([armed.bones, armed.names.includes('XuyenVu_Saya'), armed.triangles > bare.triangles], [bare.bones, false, true], 'the sword in hand')
    await show(fit, 'ws:animation')
    const takes = await fit.evaluate(() => window.__studio.tl.list().map(({ name, dur, fps, hits }) => {
      const s = window.__studio
      s.tl.pick(name)
      s.tl.seek(dur / 2)
      return { name, fps, hits: hits.map((t) => Math.round(t * 60)), plays: s.now().name === name && Math.abs(s.now().t - dur / 2) < 1e-5, triangles: s.characters.model().triangles }
    }))
    assert.deepEqual(takes.map((c) => c.name), ['idle', 'run', 'dash', 'atk1', 'atk2', 'atk3', 'combo'])
    assert(takes.every((c) => c.fps === 60 && c.plays && c.triangles === armed.triangles), 'a clip of the set: ' + JSON.stringify(takes))
    assert.deepEqual(takes.at(-1).hits, [17, 43, 82])
    await show(fit, 'ws:character')
    assert.deepEqual([await fit.evaluate(() => window.__studio.now().name), (await model(fit)).triangles], ['', armed.triangles], 'at rest again in Nhân vật')
    await fit.close()
  },

  async room({ open }) {
    const page = await open('studio?item=tacet&ws=arena'), file = path.join(temporary('studio-drop-').path, 'Hộp.glb'), cdp = await page.context().newCDPSession(page)
    fs.writeFileSync(file, clipGlb())
    await choose(page, 'tacet')
    const [x, y] = await page.evaluate(() => { const r = window.__studio.ui.viewport(); return [r.x + r.width / 2, r.y + r.height / 2] }), was = page.url()
    const drag = (type) => cdp.send('Input.dispatchDragEvent', { type, x, y, data: { items: [], files: [file], dragOperationsMask: 1 } })
    await drag('dragEnter')
    await drag('dragOver')
    await page.waitForTimeout(150)
    const said = await page.evaluate(() => { const n = document.querySelector('#studio [data-hook="model-drop"]'); return n.checkVisibility() ? n.textContent : '' })
    await drag('drop').catch(() => {})
    await page.waitForTimeout(1200)
    assert.deepEqual([said, page.url().split('?')[0], await page.evaluate(() => window.__studio.state().item)], ['Phòng tập không nhận file thả vào. Hãy thả model .glb, .gltf hoặc .vrm ở Nhân vật.', was.split('?')[0], 'tacet'], 'a model dropped on the Phòng tập')
    await page.close()
  },
})
