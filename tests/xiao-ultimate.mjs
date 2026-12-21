import { demoURL } from './lib/demo-url.mjs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const out = process.env.MOVIE ? 'work/xiao-ultimate-a/live' : 'work/xiao-ultimate-a/live/reduced'
mkdirSync(out, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 5297, open: false }, logLevel: 'error' })
await server.listen()
let browser
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] })
  const page = await browser.newPage({
    viewport: process.env.MOVIE ? { width: 1280, height: 720 } : { width: 960, height: 540 },
  })
  if (!process.env.MOVIE) {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.addInitScript(() => localStorage.setItem('vesper_display_v1', JSON.stringify({ reduceFlash: true })))
  }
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
  if (!process.env.MOVIE) await page.evaluate(() => document.getElementById('mapBloom')?.click())
  await page.evaluate(() => {
    const { tick, press, party } = window.__qa
    document.querySelector('#fillEnergy').click()
    for (let i = 0; i < 32; i++) tick(1 / 24)
    press('R')
    if (!party.ultimate) throw Error('Xiao failed to cast ' + JSON.stringify(party.s))
  })
  const frames = await page.evaluate((capture) => {
    const { tick, device, party, scene, fight } = window.__qa
    const root = scene.getObjectByName('Xiao · Thiên Sương Vạn Kiếm')
    const phases = new Set()
    const v2 = root.getObjectByName('Thiên Quang V2')
    const halo = root.getObjectByName('Nhật Luân')
    const court = root.getObjectByName('Thiên Phạt')
    const rupture = root.getObjectByName('Sword rupture')
    const shock = root.getObjectByName('Frost shock')
    let radius = 0
    const host = root.getObjectByName('Myriad swords')
    const crown = root.getObjectByName('Sword corona')
    // The seal needs a real opening in the hilt. The distant ranks carry
    // only its outline and two trails, keeping both passes on one buffer.
    if (crown.geometry.instanceCount !== 288) throw Error('invalid crown count')
    for (const mesh of [crown, host]) {
      const geo = mesh.geometry
      const { position, part } = geo.attributes
      if (part?.count !== position.count || !position.array.every(Number.isFinite)) throw Error('invalid rank geometry')
      if (geo.index.count / 3 > (mesh === crown ? 84 : 24)) throw Error('rank triangle budget')
      const roles = new Set(part.array)
      if (roles.size !== (mesh === crown ? 5 : 6)) throw Error('missing sword surfaces')
      const qi = mesh.getObjectByName('Sword qi')
      if (qi.geometry !== geo || qi.material.uniforms.uProgress !== host.material.uniforms.uProgress)
        throw Error('desynchronized rank passes')
      const spans = []
      const eyeY = mesh === crown ? 0.34 : 0.66
      const pointY = mesh === crown ? 1 : 0
      let tip = false
      for (let i = 0; i < position.count; i++) {
        if (part.getX(i) < 4 && Math.abs(position.getY(i) - eyeY) < 0.005) spans.push(position.getX(i))
        if (part.getX(i) === 0 && position.getY(i) === pointY && position.getX(i) === 0) tip = true
      }
      if (!tip) throw Error('reversed sword formation')
      if (Math.min(...spans) > -0.05 || Math.max(...spans) < 0.05) throw Error('missing forked hilt')
    }
    const snaps = [],
      marks = [0.31, 0.57, 0.8, 0.917, 1.006, 1.64, 2.058, 2.138, 2.253, 2.61, 2.82]
    let i = 0,
      previous = 0,
      life = fight.life,
      damageEvents = 0
    const initial = fight.life
    while (party.ultimate && i++ < 340) {
      tick(1 / (capture ? 60 : 30))
      const t = party.action?.t ?? 3
      if (fight.life < life) damageEvents++
      life = fight.life
      if (root.visible && host.visible) {
        const raining = host.material.uniforms.phase.value > 0
        if (!phases.has('corona') || host.geometry.instanceCount !== (raining ? 480 : 3072))
          throw Error('invalid sword formation')
        phases.add(raining ? 'rain' : 'volley')
      }
      if (root.visible && crown.visible) phases.add('corona')
      if (root.visible && halo.visible) phases.add('seal')
      if (root.visible && v2.visible) {
        const f = v2.material.uniforms.phase.value
        phases.add(f < 450 ? 'launch' : f < 510 ? 'ink' : 'release')
      }
      if (root.visible && (rupture.visible || shock.visible)) {
        if (damageEvents !== 11) throw Error('premature impact')
        if (rupture.visible) phases.add('rupture')
        if (shock.visible) {
          if (!phases.has('rupture') || !(shock.scale.x >= radius)) throw Error('invalid shock propagation')
          radius = shock.scale.x
          phases.add('shock')
        }
      }
      if (root.visible && court.visible) {
        if (damageEvents !== 11) throw Error('premature sword fall')
        phases.add('fall')
      }
      if (party.action && party.action.hitCursor !== damageEvents) throw Error('contact mismatch at ' + t)
      if (!Number.isFinite(root.matrixWorld.determinant())) throw Error('invalid transform')
      const snap = t >= marks[0]
      if (snap) marks.shift()
      if (snap || capture)
        snaps.push({
          i,
          t,
          visible: root.visible,
          cursor: party.action?.hitCursor,
          programs: device.info.programs.length,
          hit: fight.life < initial,
          data: device.domElement.toDataURL('image/jpeg', 0.94).split(',')[1],
        })
      if (t === previous && party.action && !root.visible) throw Error('lost on hold')
      previous = t
    }
    for (const phase of ['seal', 'corona', 'volley', 'rain', 'launch', 'release', 'rupture', 'shock', 'fall'])
      if (!phases.has(phase)) throw Error('missing ' + phase)
    if (phases.has('ink') !== capture) throw Error('incorrect ink flash mode')
    return {
      snaps,
      damageEvents,
      active: party.ultimate,
      visible: root.visible,
      energy: party.s.energy,
      hits: party.s.hits,
      cd: party.members[1].cd.R,
    }
  }, !!process.env.MOVIE)
  for (const { i, data } of frames.snaps)
    writeFileSync(out + '/' + String(i).padStart(3, '0') + '.jpg', Buffer.from(data, 'base64'))
  const info = frames.snaps.map(({ data, ...r }) => r)
  writeFileSync(out + '/frames.json', JSON.stringify(info))
  delete frames.snaps
  console.log(
    frames,
    info.length,
    info.map((r) => r.cursor).filter((x, i, a) => !i || x !== a[i - 1]),
    'programs',
    new Set(info.map((r) => r.programs)),
  )
  assert.equal(frames.damageEvents, 11)
  assert.equal(new Set(info.map((r) => r.programs)).size, 1)
  await page.evaluate(() => {
    const { party, tick, press, scene } = window.__qa
    const root = scene.getObjectByName('Xiao · Thiên Sương Vạn Kiếm')
    document.querySelector('#fillEnergy').click()
    press('R')
    tick(1 / 30)
    if (!root.visible || party.action.hitCursor !== 0) throw Error('second cast failed')
    // An out-of-range cast gets no contact star, ice or damage. Drive the
    // party clock directly so normal arena clamping cannot invalidate the test.
    const { hero, fight, camera } = window.__qa
    const hp = fight.life
    hero.position.set(50, 0, 50)
    const move = hero.position.clone().setScalar(0)
    for (let i = 0; i < 150 && party.action.t < 2.21; i++) party.tick(1 / 30, 1 / 30, move, false)
    if (party.action.hitCursor !== 11) throw Error('miss did not reach the last hit')
    party.lens(true)
    if (root.getObjectByName('Sword rupture').visible || root.getObjectByName('Frost shock').visible)
      throw Error('impact on miss')
    const ground = root.getObjectByName('Frost fracture')
    if (root.getObjectByName('Thiên Phạt').visible || root.getObjectByName('Thiên Quang V2').visible)
      throw Error('unconfirmed finisher')
    if (!party.ultimate || fight.life !== hp || ground.visible) throw Error('unconfirmed fracture')
    if (!camera.projectionMatrix.elements.every(Number.isFinite)) throw Error('invalid lens')
    // Scrub the same active cast in both directions, including the 480-blade switch.
    const host = root.getObjectByName('Myriad swords')
    const crown = root.getObjectByName('Sword corona')
    const original = host.geometry
    for (const t of [2.035, 1.28, 0.46, 1.28, 2.035]) {
      party.action.t = t
      party.lens(true)
      const layer = t < 0.8 ? crown : host
      const count = layer === crown ? 288 : t > 1.933 ? 480 : 3072
      if (
        !layer.visible ||
        layer.geometry.instanceCount !== count ||
        host.geometry !== original ||
        layer.material.uniforms.clock.value !== t
      )
        throw Error('stale rank after seek at ' + t)
    }
    party.reset()
    tick(1 / 30)
    if (root.visible) throw Error('reset left VFX visible')
  })
  assert.equal(errors.length, 0)
  assert(
    !frames.active && !frames.visible && frames.hits === 10 && frames.energy === 0 && frames.cd > 20 && frames.cd < 21,
  )
  assert(info.some((r) => r.cursor === 11 && r.hit && r.visible))
} finally {
  await browser?.close()
  await server.close()
}
