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

  const result = await page.evaluate(async () => {
    const { sampleActing } = await import('/projects/studio-demo/content/animation/xiao-acting.ts')
    const { expressionClock } = await import('/packages/renderer/portrait.ts')
    const { hero, tick, party, expression } = window.__qa
    document.querySelector('#fillEnergy').click()
    for (let i = 0; i < 32; i++) tick(1 / 24)
    const zero = hero.position.clone().setScalar(0)
    const model = hero.getObjectByName('Qingxiao_Frostblade')
    let face
    model.traverse(o => {
      if (o.morphTargetDictionary?.Blink !== undefined) face = o
    })
    function require(ok, label) {
      if (!ok) throw Error(label)
    }
    function read() {
      const w = Object.fromEntries(Object.entries(face.morphTargetDictionary).map(([k, i]) =>
        [k, face.morphTargetInfluences[i]]))
      require(Object.values(w).every(x => x >= 0 && x <= 1), 'invalid morph')
      const { LookLeft: l, LookRight: r, LookUp: u, LookDown: d } = w
      require(l*r === 0 && u*d === 0 && Math.hypot(l-r,u-d) <= .65001, 'eye cone')
      return w
    }
    const clock = expressionClock(7)
    function run(hz) {
      clock.reset()
      const samples = []
      for (let i = 1; i <= 18*hz; i++) {
        clock.advance(1/hz, zero, 1, true, false)
        if (i % (hz/30) === 0) samples.push(clock.blink)
      }
      return samples
    }
    const reference = run(30)
    require(Math.max(...reference) > .9, 'no blink')
    for (const hz of [60,120]) {
      require(run(hz).every((x,i) => Math.abs(x-reference[i]) < 1e-6), 'clock drift')
    }
    function start(name) {
      party.settle()
      party.previewClip(name)
      party.snap()
    }
    function seek(t) {
      party.action.t = t
      party.snap()
      party.visual(0,0)
      return read()
    }
    let hits = 0
    for (const [name, m] of Object.entries(party.meta)) {
      start(name)
      for (const h of m.hitboxWindow) {
        const p = h.start + .052 / m.duration
        require(sampleActing(name,m,p,0).recoil === 0 &&
          sampleActing(name,m,p,1 << m.hitboxWindow.indexOf(h)).recoil > .99, name)
        hits++
      }
      for (const p of [.1,.5,.9]) {
        if (party.action) seek(p*party.action.duration)
        else {
          party.tick(1/60,1/60,zero,false)
          party.visual(1/60,1/60)
          read()
        }
      }
    }
    start('Billows_Beneath_Heaven')
    expression.blink = 1
    const bones = ['Head', 'RightHand', 'RightFoot', 'LeftFoot'].map(n => model.getObjectByName(n))
    const pose = () => bones.flatMap(n => n.matrixWorld.elements)
    const lock = seek(.45)
    const lockedPose = pose()
    require(lock.Call === 0 && lock.Blink === 0 && lock.Focus > .6, 'lock')
    require(seek(.647).Call > .5 && seek(1.05).Call === 0, 'command')
    const back = seek(.45)
    require(Object.keys(lock).every(k => Math.abs(lock[k]-back[k]) < 1e-5), 'seek drift')
    const drift = () => Math.max(...pose().map((x, i) => Math.abs(x - lockedPose[i])))
    require(drift() < 1e-5, 'pose seek drift ' + drift())
    party.visual(0, 0)
    require(drift() < 1e-5, 'frozen pose drift ' + drift())
    expression.weight = 0
    const released = seek(.45)
    require(released.LookLeft + released.LookRight + released.LookUp + released.LookDown === 0, 'lost target')
    start('Hit_React')
    require(seek(.1).Pain > 0, 'reaction')
    start('Victory_Sheathe')
    const smile = seek(.57*party.action.duration)
    require(smile.Smile > .4 && smile.Pain === 0, 'stale reaction')
    return { clips: Object.keys(party.meta).length, morphs: Object.keys(lock).length, hits }
  })
  assert.equal(result.clips, 47)
  assert.equal(result.morphs, 25)
  assert.equal(result.hits, 42)
  assert.deepEqual(errors, [])
  console.log('Xiao acting passed', result)
} finally {
  await browser?.close()
  await server.close()
}
