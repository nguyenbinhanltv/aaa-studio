import { demoURL } from './lib/demo-url.mjs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

import assert from 'node:assert/strict'

const server = await createServer({ server: { host: '127.0.0.1', port: 5297, open: false }, logLevel: 'error' })
await server.listen()
let browser
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] })
  const page = await browser.newPage({
    viewport: { width: 960, height: 540 },
  })
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('No target node')) {
      errors.push(m.text())
      if (errors.length <= 3) console.error(m.text().slice(0, 690))
    }
  })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  await page.goto(demoURL(server.resolvedUrls.local[0] + '?story=0&qa&teamQA'))
  await page.waitForFunction(() => !!window.__qa, null, { timeout: 90000 })

  const results = await page.evaluate(() => {
    const { party, hero, scene, tick } = window.__qa
    document.querySelector('#fillEnergy').click()
    for (let i = 0; i < 32; i++) tick(1 / 24)
    const start = hero.position.clone()
    const zero = start.clone().setScalar(0)
    const fx = scene.getObjectByName('Xiao · Kiếm khí')
    const star = fx.getObjectByName('Confirmed contact')
    const swords = fx.getObjectByName('Forte ranks')
    const step = (dt) => {
      party.tick(dt, dt, zero, false)
      party.visual(dt, dt)
    }
    function attack(miss) {
      party.previewClip('Idle_Graceful')
      party.settle()
      hero.position.copy(start)
      if (miss) hero.position.x += 48
      party.input('attack', false, zero)
      const name = party.action?.clip
      for (let i = 0; i < 15; i++) step(1 / 60)
      return [name, fx.visible && star.visible]
    }
    const live = [attack(true), attack(false)]
    const rig = hero.getObjectByName('sword_rig_root')
    const prop = hero.getObjectByName('Qingxiao_Sword')
    const sword = rig.getObjectByName('Xiao spirit jian')
    const clock = sword.material.uniforms.uProgress
    const mount = rig.getObjectByName('Xiao · Ngự kiếm')
    mount.geometry.computeBoundingBox()
    const bounds = mount.geometry.boundingBox
    const span = bounds.max.x - bounds.min.x
    if (bounds.max.z - bounds.min.z < 3 || span < 0.46 || span > 0.56) throw Error('riding jian silhouette')
    const vertices = mount.geometry.getAttribute('position')
    for (const sign of [-1, 1]) {
      let support = 0
      for (let i = 0; i < vertices.count; i++) {
        const z = sign * vertices.getZ(i)
        if (z > 0.2 && z < 0.4) support = Math.max(support, Math.abs(vertices.getX(i)))
      }
      if (support < 0.125) throw Error('narrow foot support')
    }
    let pairs = 0
    scene.traverse((o) => {
      if (o.name !== 'Sword qi') return
      if (
        o.material.uniforms.uProgress !== clock ||
        o.parent.material.uniforms.uProgress !== clock ||
        o.material.blending === o.parent.material.blending ||
        o.instanceMatrix !== o.parent.instanceMatrix
      )
        throw Error('unpaired pass on ' + o.parent.name)
      pairs++
    })
    if (pairs !== 10) throw Error('sword passes ' + pairs)
    for (let o = rig; o; o = o.parent) if (/Hand|socket/.test(o.name)) throw Error('hand parent')
    function replay(hz) {
      party.settle()
      hero.position.copy(start)
      party.previewClip('Stringblade_1')
      const poses = []
      for (let i = 1; i <= hz / 2; i++) {
        step(1 / hz)
        if (i % (hz / 10) === 0)
          poses.push(
            ...rig.position.toArray(),
            ...sword.parent.parent.quaternion.toArray(),
            sword.parent.rotation.y,
            clock.value,
          )
      }
      return poses
    }
    const samples = replay(60)
    for (const hz of [30, 120, 60]) {
      const next = replay(hz)
      if (!samples.every((v, i) => Math.abs(v - next[i]) < 1e-6)) throw Error('replay ' + hz)
    }
    const names = Object.keys(party.meta).filter((n) => n !== 'Billows_Beneath_Heaven')
    const rates = [30, 60, 120].map((hz) => {
      let hits = 0,
        peak = 0
      for (const name of names) {
        party.settle()
        hero.position.copy(start)
        party.previewClip(name)
        const a = party.action
        const windows = party.meta[name].hitboxWindow
        const frames = a ? Math.ceil(a.duration * hz) + 1 : 4
        for (let i = 0; i < frames; i++) {
          const before = a?.hitCursor
          step(1 / hz)
          if (mount.visible === rig.getObjectByName('velocity_aim').visible) throw Error('blade overlap ' + name)
          if (i === 2 && ['Sword_Flight_Loop', 'Sword_Glide_Loop'].includes(name) && !mount.visible)
            throw Error('missing ride')
          if (prop.visible || !rig.matrixWorld.elements.every(Number.isFinite)) throw Error('rig ' + name)
          if (swords.visible && name === 'Heavens_Reckoning') peak = Math.max(peak, swords.count)
          if (a && a.hitCursor > before) {
            if (!fx.visible || !star.visible) throw Error(name + ' contact ' + i + ' @' + hz)
            hits += a.hitCursor - before
          }
          if (a && party.action !== a) break
        }
        if ((a?.hitCursor ?? 0) !== windows.length) throw Error(name + ' missed marker')
      }
      return { hz, hits, peak }
    })
    party.settle()
    return { pairs, live, count: names.length, rates, hidden: !fx.visible }
  })
  console.log(results)
  assert.deepEqual(errors, [])
  assert.deepEqual(results.live, [
    ['Stringblade_1', false],
    ['Stringblade_1', true],
  ])
  assert.equal(results.count, 46)
  assert.ok(results.hidden)
  for (const { hits, peak } of results.rates) {
    assert.equal(hits, 31)
    assert.equal(peak, 72)
  }
} finally {
  await browser?.close()
  await server.close()
}
