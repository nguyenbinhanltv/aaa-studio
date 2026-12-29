// A real MToon shader on an invented model. No maps, so requesting a missing mask must restore the picture.
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { sampleVRM } from '../packages/avatar/sample-vrm.mjs'
import { animationPage, command, frames, pick } from './lib/animation-page.mjs'
import { chunks, join as model } from './lib/vrm-kinds.mjs'

const { json, bin } = chunks(sampleVRM({ name: 'Profile test' }))
for (const m of json.materials) Object.assign(m.extensions.VRMC_materials_mtoon, {
  outlineWidthMode: 'screenCoordinates', outlineWidthFactor: 0.002, outlineColorFactor: [0.01, 0.01, 0.01],
})

await animationPage(async ({ page, ready, outDir, localEditor, item }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  const errors = []
  page.on('console', line => { if (/shader error|shader failed|VALIDATE_STATUS|program not valid/i.test(line.text())) errors.push(line.text()) })
  const run = (a) => command(page, 'shader.profile', a)
  const open = async () => {
    await pick(page, 'stand-1', 7)
    await page.evaluate(async () => {
      const s = window.__studio
      await s.ui.show('ws:character')
      await s.ui.show('panel:inspector')
      await s.ui.show('tab:shader')
      await s.commands.run('shader.scan')
    })
    await frames(page, 12)
    const select = page.locator('#studio [data-hook="shader-material"]')
    const key = await select.evaluate(s => [...s.options].find(o => o.value.includes('Cloth'))?.value)
    assert(key, await select.innerText())
    await select.selectOption(key)
    assert(await run())
    return key
  }
  const compare = async (first = false) => {
    await frames(page, 5)
    return page.evaluate(async (first) => {
      await new Promise(resolve => requestAnimationFrame(resolve))
      const source = document.querySelector('canvas[data-ready]')
      const c = document.createElement('canvas')
      c.width = source.width
      c.height = source.height
      const ctx = c.getContext('2d')
      ctx.drawImage(source, 0, 0)
      const now = ctx.getImageData(0, 0, c.width, c.height).data
      if (first) window.original = now
      let different = 0
      for (let i = 0; i < now.length; i += 4) if (Math.abs(now[i] - window.original[i]) > 8) different++
      return different
    }, first)
  }
  const key = await open()
  await frames(page, 50)
  await compare(true)
  assert.equal(await run({ role: 'metal', gloss: 96, rim: 55, shade: 70, line: 3 }), true)
  const styled = await compare()
  assert(styled > 100, 'the profile never reached the material ' + styled)
  assert(await run('original'))
  const original = await compare()
  assert(original < styled * 0.1, 'original ' + original + ', styled ' + styled)
  assert(await run({ mask: 'red', line: 0 }))
  const missing = await compare()
  assert(missing < styled * 0.1, 'missing mask changed the picture ' + missing)
  assert(await run({ mask: 'material', line: 3 }))
  assert.equal(await run({ line: 900 }), false)
  assert.equal(await run({ item: 'another' }), false)
  assert(await run('save'))
  const saved = (await run('state')).saved
  assert.deepEqual([saved.material, saved.item, saved.line], [key, item, 3])
  for (const width of [1024, 1366, 1800]) {
    await page.setViewportSize({ width, height: width > 1600 ? 1080 : 768 })
    await frames(page, 8)
    const overflow = await page.locator('#studio [data-hook="actor-profile"]').evaluate(el =>
      Math.max(...Array.from(el.querySelectorAll('input, select, button'), child => child.getBoundingClientRect().right - el.getBoundingClientRect().right)))
    assert(overflow < 2, 'profile controls clipped at ' + width + ' by ' + overflow)
  }
  await page.screenshot({ path: join(outDir, 'author-material.png') })
  assert(await command(page, 'history.undo'))
  assert.equal((await run('state')).saved, undefined)
  assert(await command(page, 'history.redo'))
  assert.deepEqual((await run('state')).saved, saved)
  await command(page, 'project.save')
  await page.waitForFunction(() => document.querySelector('#studio [data-hook="unsaved"]').hidden)
  assert((await localEditor()).state.extensions['shader.actors'])
  await page.reload()
  await ready(page)
  await open()
  assert.deepEqual((await run('state')).saved, saved)
  assert(await run('remove'))
  assert.equal((await run('state')).saved, undefined)
  assert.deepEqual(errors, [])
  console.log('[actor-look] pixels changed, original, fallback', styled, original, missing, 'undo, redo, keep, reload, remove')
}, '', model(json, bin))
