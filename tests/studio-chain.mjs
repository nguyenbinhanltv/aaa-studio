// What is laid on a cut of the one-handed sword, in the chain of the set (apps/studio/project/starts.ts): an effect and a sound
// begin at that frame of each part that shows the cut. On harbour, a build served by vite preview, a temporary AAA_HOME, headless
// Chrome with --mute-audio; the body is made from packages/avatar/sample-vrm.mjs. Every frame of the chain is read from
// packages/animation/shelf/sword-set.json, so other numbers there need none here.
//   node tests/studio-chain.mjs <buildDir> [starts|blade|effects|place|over|sounds|six]
//   starts   in Node: each frame of each cut is found in the chain where its part shows it, once, and none where the cut was
//            left before; the stance, which stands twice, twice; on its own clip and on every clip as before; a row is one start
//   blade    in Node: the chain worked out on the grey figure with the grey sword in its hand: a trail laid on the first cut goes
//            along the grey blade within 1 cm, in the swing of that cut and in no other
//   effects  a spark on frame 22 of the first cut begins at that frame of the chain once a round, at full and at half speed,
//            the clip going at that speed, while the set is only tried and once it is kept; moved on the cut it is moved in the chain; its row there stays where
//            it is, Delete says why and takes nothing out, Enter opens it; one on the chain itself is moved as ever; every
//            moment from which a cut may be left has its mark
//   place    a spark that nobody gave a place stands at the tip of the blade on its cut, also when another effect was moved while a
//            clip without a sword played
//   over     with Loop off, once the clip has run out: a spark at the tip of the blade stays at the tip, and the trail of the last
//            cut goes on for as long as on the cut alone
//   sounds   the same for a sound, by the clock of the mixer; one on the stance sounds each time the stance comes
//   six      six effects on each of the three cuts: all eighteen are built, and what a picture of that costs is said
// No page error, no request off this machine.
import './lib/harbour.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { demoURL } from './lib/demo-url.mjs'
import { buildDir, launch } from './lib/studio-page.mjs'

const PARTS = ['starts', 'blade', 'effects', 'place', 'over', 'sounds', 'six']
const outDir = buildDir(`node tests/studio-chain.mjs <buildDir> [${PARTS.join('|')}]`, true)
const part = process.argv[3], does = (name) => !part || part === name
if (part && !PARTS.includes(part)) throw Error('unknown part ' + part)
const say = (...a) => console.log('[studio-chain]', ...a)
const same = assert.deepEqual

const FPS = 60, SET = 'one-handed-sword-1', CUT = 'sword-slash-1', STANCE = 'sword-ready-1', AT = 22
const chain = JSON.parse(readFileSync('packages/animation/shelf/sword-set.json', 'utf8')), LAST = chain.frames
/** Where a frame of a motion lies in the chain, by the file alone. */
const found = (motion, frame) => chain.parts.filter((p) => p.motion === motion && frame >= p.at && p.from + frame - p.at < Math.min(p.to, LAST)).map((p) => p.from + frame - p.at)
const cuts = chain.parts.filter((p) => p.move), [HERE] = found(CUT, AT), TWICE = found(STANCE, 6)
same([found(CUT, AT).length, TWICE.length, cuts.length], [1, 2, 3], 'the chain has the first cut once, the stance twice and three cuts')

if (does('starts') || does('blade')) {
  const { createServer } = await import('vite')
  globalThis.document ??= { createElement: () => ({}), documentElement: { lang: 'vi' } }
  const server = await createServer({ root: process.cwd(), configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } })
  try {
    const { beginsOn, idOfRow, rowAt } = await server.ssrLoadModule('/apps/studio/project/starts.ts')
    const row = { name: SET, dur: LAST / FPS, parts: chain.parts.map(({ motion, from, to, at }) => ({ clip: motion, from: from / FPS, to: to / FPS, at: at / FPS })) }
    if (does('starts')) {
      let read = 0
      for (const id of new Set(chain.parts.map((p) => p.motion)))
        for (let f = 0; f < 200; f++) {
          same(beginsOn(row, id, f, FPS).map((b) => b.frame), found(id, f), `starts: frame ${f} of ${id}`)
          read++
        }
      for (const p of cuts) same(beginsOn(row, p.motion, p.at, FPS), [{ frame: p.from, to: p.to }], `starts: where ${p.motion} ends`)
      same(beginsOn(row, STANCE, 0, FPS).at(-1).to, LAST, 'starts: the last part ends with the clip')
      // On its own clip, on every clip, on one that has no parts, and on one that nothing is known of but its name.
      const all = [{ frame: AT, to: LAST }]
      same([beginsOn(row, SET, AT, FPS), beginsOn(row, undefined, AT, FPS), beginsOn({ name: CUT, dur: LAST / FPS }, CUT, AT, FPS)], [all, all, all], 'starts: its own clip')
      same([beginsOn({ name: SET, dur: 2 }, CUT, AT, FPS), beginsOn({ name: CUT, dur: Infinity }, CUT, AT, FPS), beginsOn(row, 'walk', 0, FPS)], [[], [{ frame: AT, to: Infinity }], []], 'starts: another clip')
      // One cut twice, the second time broken off, counted at 30, from seconds that no computer can write down.
      const twice = { name: 'x', dur: 0.1 * 21, parts: [{ clip: CUT, from: 0.1 * 3, to: 0.1 * 11, at: 0 }, { clip: 'y', from: 0.1 * 11, to: 0.1 * 12, at: 0 }, { clip: CUT, from: 0.1 * 12, to: 0.1 * 14, at: 0.1 }] }
      same([3, 8, 9].map((f) => beginsOn(twice, CUT, f, 30)), [[{ frame: 12, to: 33 }, { frame: 36, to: 42 }], [{ frame: 17, to: 33 }, { frame: 41, to: 42 }], [{ frame: 18, to: 33 }]], 'starts: one cut twice')
      const kept = new Map([['a1', 0], ['b@2', 0]]), begin = { frame: 46, to: 49 }
      same([rowAt('a1', begin), idOfRow('a1@46', kept), idOfRow('a1', kept), idOfRow('b@2', kept), idOfRow('b@2@46', kept)], ['a1@46', 'a1', 'a1', 'b@2', 'b@2'], 'starts: the rows')
      say(`starts: ${read} frames of ${new Set(chain.parts.map((p) => p.motion)).size} motions; frame ${AT} of ${CUT} is frame ${HERE}`)
    }
    if (does('blade')) {
      const T = await import('three'), G = await server.ssrLoadModule('/packages/animation/gate/set.ts'), { greySword, inHand, putInHand, SWORD } = await server.ssrLoadModule('/packages/animation/weapon.ts'), { clipOf } = await server.ssrLoadModule('/packages/animation/clip.ts'), { follower } = await server.ssrLoadModule('/apps/studio/vfx/follow.ts')
      const body = G.dressed(G.BODIES.figure()), { rig } = body, made = G.chainOf(G.SWORD_SET, body, G.library(body), chain.presses), action = clipOf(SET, made.motion, body), sword = greySword(), scene = new T.Scene()
      sword.traverse((o) => (o.userData.studio = true))
      putInHand(sword, inHand(body, 'right'))
      scene.add(rig.root)
      const mixer = new T.AnimationMixer(rig.root), plays = mixer.clipAction(action).setLoop(T.LoopOnce, 1)
      plays.clampWhenFinished = true
      plays.play()
      const now = { t: 0, name: SET }, at = new T.Vector3()
      const seek = (t) => ((now.t = t), (plays.paused = false), (plays.time = t), mixer.update(0), rig.follow?.(), rig.root.updateWorldMatrix(true, true))
      const clip = { ...row, blade: { node: 'sword', hand: 'right' }, hits: made.motion.hits.map((f) => f / FPS), swings: made.swings.map((s) => s.map((f) => f / FPS)) }
      const host = { scene, device: () => null, bones: () => [...(rig.skin ?? rig.bones).values()], at: () => at, now: () => now, clip: () => clip, seek, target: (from) => from.clone().add(new T.Vector3(0, 1, 5)) }
      const { assets } = JSON.parse(readFileSync('vendor/eteru/manifest.json', 'utf8')), anchor = { kind: 'clip', offset: [0, 0, 0], scale: 1 }, group = new T.Group()
      seek(0)
      let worst = 0
      for (const id of ['eteru-rock-splitter-iron', 'eteru-rising-cut-iron', 'eteru-spear-wedge-iron'])
        for (const [n, cut] of cuts.entries()) {
          const entry = { ...assets.find((e) => e.id === id), from: 'eteru' }, f = follower(entry, host, anchor, () => beginsOn(clip, cut.motion, 0, FPS).map((b) => [b.frame / FPS, b.to / FPS]))
          f.look()
          assert.equal(f.found, 1, `blade: ${id} on ${cut.motion} goes with ${f.found} swings`)
          const [p] = f.plan({}, entry.seconds), [from, to] = clip.swings[n], beat = (t) => ({ t, rounds: 0, back: Infinity, all: t }), shows = (t) => p.at(beat(t)) >= 0 && p.at(beat(t)) < entry.seconds
          assert(!shows(cut.from / FPS - 0.01) && shows(from), `blade: ${id} on ${cut.motion} shows outside its part`)
          p.dress?.(group)
          p.pose(group, beat(to))
          group.updateMatrixWorld(true)
          const [path, ...more] = p.settings.bladePaths.filter((x) => x.start < 1)
          same(more, [], `blade: ${id} has one path a swing`)
          for (let u = 0; u <= 1; u += 1 / 32) {
            seek(from + u * (to - from))
            // The point of this sword lies on its back.
            const off = group.localToWorld(new T.Vector3().fromArray(path.sample(u, 0.78))).distanceTo(sword.localToWorld(new T.Vector3(0, -SWORD.wide, -SWORD.tip).multiplyScalar(0.78)))
            worst = Math.max(worst, off)
          }
        }
      say(`blade: the trails of the three cuts lie ${(1000 * worst).toFixed(1)} mm off the grey blade at worst`)
      assert(worst < 0.01, `blade: a trail lies ${worst} m off the blade`)
    }
  } finally {
    await server.close()
  }
}

if (['effects', 'place', 'over', 'sounds', 'six'].some(does)) {
  const { localEditor } = await import('../apps/api/editor.ts')
  const { sampleVRM } = await import('../packages/avatar/sample-vrm.mjs')
  const { state, revision } = await localEditor()
  const BODY = 'model:' + (await localEditor({ action: 'save', base: revision, state, upload: { label: 'sample.vrm', base64: Buffer.from(sampleVRM({ name: 'Sample' })).toString('base64') } })).state.models.at(-1).id
  const { preview } = await import('vite')
  const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14441, strictPort: false }, logLevel: 'error' })
  const base = server.resolvedUrls.local[0], browser = await launch(), errors = []
  const on = (effect, clip, frame, more) => ({ effect, item: BODY, clip, frame, rated: true, offset: [0, 0, 0], scale: 1, ...more })
  /** The character in a browser of its own, with these effects in the project. */
  async function open(placed) {
    const doc = await localEditor()
    await localEditor({ action: 'save', base: doc.revision, state: { ...doc.state, extensions: { ...doc.state.extensions, 'vfx.placed': { version: 1, data: JSON.stringify(placed) } } } })
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, colorScheme: 'light', serviceWorkers: 'block' }), page = await context.newPage()
    page.setDefaultTimeout(30000)
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('request', (r) => /^https?:/.test(r.url()) && !r.url().startsWith(base) && errors.push('asked for ' + r.url()))
    await page.addInitScript(ears)
    await page.addInitScript(eyes)
    await page.goto(demoURL(`${base}?ws=animation&item=${BODY}`))
    await page.waitForFunction(() => window.__studio?.ready && document.querySelector('canvas[data-ready]'), null, { timeout: 60000 })
    await page.evaluate(() => window.__studio.ready)
    await page.waitForFunction(() => window.__studio.tl.list().some((c) => c.name === 'walk') && window.__studio.tl.clip)
    await page.evaluate(() => window.__studio.ui.show('dock:timeline'))
    return page
  }
  const run = (p, id, args) => p.evaluate(([id, args]) => window.__studio.commands.run(id, args), [id, args])
  const drawn = (p) => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))))
  const plays = (p, clip) => p.waitForFunction((c) => window.__studio.now().name === c && window.__studio.tl.clip === c, clip)
  /** Try a motion of the library, held at its first frame. */
  async function tries(p, id) {
    await run(p, 'clip.add', id)
    await plays(p, id)
    await p.evaluate(async () => { window.__studio.tl.stop(true); window.__studio.tl.seek(0); await window.__studio.vfx.settled() })
  }
  async function shows(p, id) {
    await run(p, 'clip.play', id)
    await plays(p, id)
    await p.evaluate(async () => { window.__studio.tl.stop(true); window.__studio.tl.seek(0); await window.__studio.vfx.settled() })
  }
  async function keeps(p, id) {
    await tries(p, id)
    await p.click('[data-cmd="clip.keep"]')
    await p.waitForFunction((id) => window.__studio.tl.list().some((c) => c.name === id), id)
  }
  const rows = async (p, kind) => (await drawn(p), p.evaluate((kind) => [...document.querySelectorAll(`#studio [data-pane="timeline"] [data-kind="${kind}"] [data-hook="bar"]`)].filter((b) => b.checkVisibility()).map((b) => [b.dataset.bar, +b.getAttribute('aria-valuenow'), b.getAttribute('aria-readonly')]), kind))
  const bar = (p, id) => p.locator(`#studio [data-pane="timeline"] [data-bar="${id}"]`)
  const placed = (p, id) => p.evaluate((id) => window.__studio.vfx.placed().find((e) => e.id === id), id)
  /** Seconds into the effect with the clip held at a frame; null while it does not show. */
  const into = async (p, id, frame) => (await p.evaluate((t) => window.__studio.tl.seek(t), frame / FPS), await drawn(p), ((s) => (s === null ? null : Math.round(s * FPS)))((await placed(p, id)).seconds))
  /** Play the clip so many times over. */
  async function round(p, speed, times) {
    await run(p, 'play.speed', speed)
    const dur = await p.evaluate(() => window.__studio.tl.list().find((c) => c.name === window.__studio.tl.clip).dur)
    // Start and end the sample on the page. The observer keeps drawing while paused between Playwright calls.
    const { starts, clock, seen } = await p.evaluate(async (ms) => {
      const s = window.__studio, w = window.__heard
      if (!s.snapshot().loop) s.commands.run('play.loop')
      s.tl.seek(0)
      Object.assign(w, { starts: [], clock: [], seen: [] })
      s.tl.stop(false)
      await new Promise((done) => setTimeout(done, ms))
      s.tl.stop(true)
      return { starts: w.starts.slice(), clock: w.clock.slice(), seen: w.seen.slice() }
    }, (times * (LAST / FPS) * 1000) / speed + 200)
    let begun = 1, went = 0
    for (let i = 1; i < seen.length; i++) {
      const by = seen[i].t - seen[i - 1].t
      if (by < -0.05) begun++
      went += by < -0.05 ? by + dur : by
    }
    // The speed that the bar shows is the one the character has.
    const goes = went / ((seen.at(-1).at - seen[0].at) / 1000)
    assert(Math.abs(goes / speed - 1) < 0.1, `the clip goes at ${goes.toFixed(3)} of its speed, not at ${speed}`)
    return { starts, clock, seen, begun }
  }
  /** Play the clip once with Loop off, and for so many seconds more: what each picture shows (eyes). */
  const once = (p, from, more) => p.evaluate(async ([from, more]) => {
    const s = window.__studio, out = [], { dur } = s.now()
    if (s.snapshot().loop) s.commands.run('play.loop')
    s.tl.seek(from)
    s.tl.stop(false)
    for (const end = performance.now() + 1000 * (dur - from + more); performance.now() < end; ) out.push(await window.__look())
    s.commands.run('play.loop')
    return out
  }, [from, more])
  const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1]
  try {
    if (does('effects')) {
      const SPARK = 'aaaa0001', STOOD = 'aaaa0002', OWN = 'aaaa0003', TRAIL = 'aaaa0004', CLASH = 'eteru-weapon-clash'
      const p = await open({ [SPARK]: on(CLASH, CUT, AT), [STOOD]: on(CLASH, STANCE, 6), [OWN]: on(CLASH, SET, 100), [TRAIL]: on('eteru-rock-splitter-iron', CUT, 0, { anchor: 'clip' }) })
      // While the set is only tried.
      await tries(p, SET)
      const all = [[`${SPARK}@${HERE}`, HERE, 'true'], ...TWICE.map((f) => [`${STOOD}@${f}`, f, 'true']), [OWN, 100, 'false'], [`${TRAIL}@${cuts[0].from}`, cuts[0].from, 'true']]
      same(await rows(p, 'effect'), all, 'effects: the rows while the set is tried')
      same([await into(p, SPARK, HERE - 1), await into(p, SPARK, HERE), await into(p, SPARK, HERE + 10)], [null, 0, 10], 'effects: the spark while the set is tried')
      await keeps(p, SET)
      await shows(p, SET)
      same(await rows(p, 'effect'), all, 'effects: the rows once it is kept')
      // Both times the stance comes, and at its second in each.
      same([await into(p, STOOD, TWICE[0] - 1), await into(p, STOOD, TWICE[0] + 4), await into(p, STOOD, TWICE[1] + 4), await into(p, SPARK, HERE - 1), await into(p, SPARK, HERE + 4)], [null, 4, 4, null, 4], 'effects: held')
      assert.equal((await placed(p, TRAIL)).built, true)
      const trail = []
      for (const f of [0, cuts[0].from - 1, chain.hits[0], LAST - 1]) await into(p, TRAIL, f), trail.push((await placed(p, TRAIL)).shows)
      same(trail, [false, false, true, false], 'effects: the trail of the first cut')
      if (process.env.SHOTS) for (const f of [TWICE[0] + 3, chain.hits[0], HERE + 6, chain.hits[1]]) await p.evaluate((t) => window.__studio.tl.seek(t), f / FPS), await drawn(p), await p.screenshot({ path: `${process.env.SHOTS}/chain-${f}.png` })
      const row = await p.evaluate(() => { const { blade, swings } = window.__studio.tl.list().find((c) => c.name === window.__studio.tl.clip); return { blade, swings: swings?.length } })
      same(row, { blade: { node: 'sword', hand: 'right' }, swings: cuts.length }, 'effects: what the row says of the blade')
      const marks = await p.evaluate(() => [...document.querySelectorAll('#studio [data-pane="timeline"] [data-hook="lane"][data-kind="cancel"] button')].length)
      same(marks, chain.leaves.filter((f) => f < LAST).length, 'effects: a mark for every moment from which a cut may be left')
      for (const [speed, times] of [[1, 3], [0.5, 2]]) {
        const { seen, begun } = await round(p, speed, times), begins = [], off = []
        seen.forEach((x, i) => {
          const s = x.effects[SPARK]
          if (s === null) return
          if (i && (seen[i - 1].effects[SPARK] === null || s < seen[i - 1].effects[SPARK] - 0.05)) begins.push(Math.round(x.t * FPS))
          if (x.t >= HERE / FPS) off.push(Math.abs(x.t - HERE / FPS - s))
        })
        const worst = Math.max(...off)
        say(`effects: speed ${speed}: the clip began ${begun} times, the spark at ${begins.join(', ')}; ${(1000 * worst).toFixed(1)} ms off frame ${HERE} at worst in ${off.length} pictures`)
        assert(begins.length >= begun - 1 && begins.length <= begun && begins.length >= times - 1, `effects: speed ${speed}: ${begins.length} sparks in ${begun} rounds`)
        assert(off.length > 5 && worst <= 1 / FPS, `effects: speed ${speed}: the spark is not at its frame`)
      }
      // Its row stays where it is; Delete says why, Enter opens it.
      const title = await p.evaluate((c) => window.__studio.tl.list().find((x) => x.name === c)?.label ?? null, SET)
      await p.evaluate(() => window.__studio.tl.stop(true))
      await bar(p, `${SPARK}@${HERE}`).focus()
      for (const key of ['ArrowRight', 'Home']) await p.keyboard.press(key)
      same(await rows(p, 'effect'), all, 'effects: a row of a cut was moved in the chain')
      await p.keyboard.press('Delete')
      const told = await p.locator('[data-hook="toast"]').filter({ hasText: /sửa ở đó/ }).last().textContent()
      assert.match(told, /^Nằm trên động tác .+: sửa ở đó/, 'effects: Delete says where to change it')
      assert(!told.includes(CUT) && !told.includes(title), `effects: the cut has no name: ${told}`)
      same([await rows(p, 'effect'), !!(await placed(p, SPARK))], [all, true], 'effects: Delete in the chain took it off the cut')
      await bar(p, `${SPARK}@${HERE}`).focus()
      await p.keyboard.press('Enter')
      await p.waitForFunction((id) => document.querySelector('#studio').dataset.ws === 'library' && window.__studio.vfx.library()?.placed()?.placement === id, SPARK)
      say(`effects: "${told.slice(0, 60)}"`)
      await run(p, 'ws.show', 'animation')
      // One on the chain itself is as free as on any clip.
      await shows(p, SET)
      await bar(p, OWN).focus()
      await p.keyboard.press('ArrowRight')
      same((await rows(p, 'effect')).find(([id]) => id === OWN), [OWN, 101, 'false'], 'effects: one on the chain itself')
      await p.keyboard.press('Delete')
      same((await rows(p, 'effect')).map(([id]) => id).includes(OWN), false, 'effects: one on the chain itself is taken out')
      // Moved on the cut.
      await tries(p, CUT)
      same((await rows(p, 'effect')).map(([id, f, fixed]) => [id, f, fixed]), [[SPARK, AT, 'false'], [TRAIL, 0, 'true']], 'effects: the rows on the cut')
      await bar(p, SPARK).focus()
      await p.keyboard.press('ArrowLeft')
      await p.keyboard.press('ArrowLeft')
      same((await rows(p, 'effect'))[0], [SPARK, AT - 2, 'false'], 'effects: moved on the cut')
      await shows(p, SET)
      same((await rows(p, 'effect'))[0], [`${SPARK}@${HERE - 2}`, HERE - 2, 'true'], 'effects: moved on the cut, it is not moved in the chain')
      same([await into(p, SPARK, HERE - 3), await into(p, SPARK, HERE)], [null, 2], 'effects: and begins there')
      // Another clip has none of them.
      await shows(p, 'walk')
      same(await rows(p, 'effect'), [], 'effects: the rows of another clip')
      await p.context().close()
      say('effects')
    }

    if (does('place')) {
      const SPARK = 'dddd0001', OTHER = 'dddd0002', CLASH = 'eteru-weapon-clash'
      const p = await open({ [OTHER]: on(CLASH, 'walk', 0, { anchor: 'pos' }), [SPARK]: on(CLASH, CUT, 10) })
      const far = async () => (await into(p, SPARK, 12), (await p.evaluate(() => window.__look())).effects[SPARK].grip)
      await keeps(p, CUT)
      await shows(p, CUT)
      const first = await far()
      await shows(p, 'walk')
      await bar(p, OTHER).focus()
      await p.keyboard.press('ArrowRight')
      same((await placed(p, OTHER)).frame, 1, 'place: the other one was not moved')
      await shows(p, CUT)
      const then = await far()
      say(`place: the spark is ${first.toFixed(2)} m from the grip, and ${then.toFixed(2)} m once another was moved on walk`)
      assert(first > 0.5 && Math.abs(then - first) < 0.01, 'place: the spark is not at the tip of the blade')
      // Its card in the library is for the one that plays, not for the first of the project.
      await keeps(p, SET)
      await shows(p, SET)
      await run(p, 'ws.show', 'library')
      await p.waitForFunction(() => window.__studio.vfx.library())
      await run(p, 'lib.pick', CLASH)
      same(await p.evaluate(() => window.__studio.vfx.library().placed()?.placement ?? null), SPARK, 'place: the card of the spark in the library')
      await p.context().close()
    }

    if (does('over')) {
      const TIP = 'cccc0001', TRAIL = 'cccc0002', { motion: THRUST, from } = cuts[2]
      const p = await open({ [TIP]: on('eteru-weapon-clash', THRUST, 55, { anchor: 'tip' }), [TRAIL]: on('eteru-spear-wedge-iron', THRUST, 0, { anchor: 'clip' }) })
      await tries(p, THRUST)
      const seen = (await once(p, 50 / FPS, 1)).filter((x) => x.effects[TIP].shown), ends = [false, true].map((over) => seen.filter((x) => x.over === over).map((x) => x.effects[TIP].grip))
      say(`over: the spark is ${ends.map((far) => `${Math.min(...far).toFixed(2)} to ${Math.max(...far).toFixed(2)} m`).join(' from the grip while the cut plays, ')} once it has run out`)
      assert(ends.every((far) => far.length > 2 && far.every((x) => x > 0.5)), 'over: the spark leaves the tip of the blade when the cut has run out')
      // The last second of the clip, counted on after its end, at which something of the trail is drawn.
      const goes = async () => Math.max(...(await once(p, 0, 2.2)).filter((x) => x.effects[TRAIL].draws).map((x) => x.effects[TRAIL].seconds)), alone = await goes()
      await tries(p, SET)
      const chained = (await goes()) - from / FPS
      say(`over: the trail of ${THRUST} is drawn until ${alone.toFixed(2)} s on the cut and ${chained.toFixed(2)} s after its part began in the chain`)
      assert(alone > 1.5 && chained > alone - 0.15, 'over: the trail of the last cut goes when the chain has run out')
      await p.context().close()
    }

    if (does('sounds')) {
      const p = await open({})
      if ((await p.getAttribute('#mute', 'aria-pressed')) === 'true') await p.click('#mute')
      const lay = async (clip, frame) => {
        // Another workspace ends a try: the sound would lie on the clip before.
        await keeps(p, clip)
        await shows(p, clip)
        await p.evaluate((t) => window.__studio.tl.seek(t), frame / FPS)
        await p.click('#studio [data-pane="timeline"] [data-cmd="time.sound"]')
        await p.waitForFunction(() => document.querySelector('#studio').dataset.ws === 'sfx' && document.querySelector('#studio [data-sfx]'))
        await run(p, 'sfx.pick', await p.locator('#studio [data-sfx^="slot:"]').first().getAttribute('data-sfx'))
        await run(p, 'sfx.place')
        await run(p, 'ws.show', 'animation')
        const all = await p.evaluate(() => window.__studio.sounds.settled())
        same([all.at(-1).clip, all.at(-1).frame], [clip, frame], `sounds: laid on frame ${frame} of ${clip}`)
        return all.at(-1).id
      }
      const SPARK = await lay(CUT, AT), STOOD = await lay(STANCE, 6)
      await keeps(p, SET)
      await shows(p, SET)
      const all = [[`${SPARK}@${HERE}`, HERE, 'true'], ...TWICE.map((f) => [`${STOOD}@${f}`, f, 'true'])]
      same(await rows(p, 'sound'), all, 'sounds: the rows')
      const want = [HERE, ...TWICE].sort((a, b) => a - b)
      // The first sound of a page wakes the browser's audio, whose clock may stand still for a moment then.
      await round(p, 1, 1)
      for (const [speed, times] of [[1, 4], [0.5, 2]]) {
        const { starts, clock, begun } = await round(p, speed, times), off = new Map(want.map((f) => [f, []]))
        for (const s of starts) {
          const next = clock.find(([c]) => c >= s.at)
          if (!next) continue
          const t = (next[1] - (next[0] - s.at) * speed) * FPS, f = want.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a))
          off.get(f).push(Math.round((1000 * (t - f)) / FPS / speed))
        }
        say(`sounds: speed ${speed}: the clip began ${begun} times; ${[...off].map(([f, ms]) => `frame ${f}: ${ms.join(', ')} ms`).join('; ')}`)
        for (const [f, ms] of off) {
          assert(ms.length >= begun - 1 && ms.length <= begun && ms.length >= times - 1, `sounds: speed ${speed}: frame ${f} sounds ${ms.length} times in ${begun} rounds`)
          assert(Math.abs(middle(ms)) <= 17 && ms.every((x) => Math.abs(x) <= 60), `sounds: speed ${speed}: frame ${f} is off by ${ms}`)
        }
      }
      await bar(p, `${SPARK}@${HERE}`).focus()
      await p.keyboard.press('Delete')
      await p.locator('[data-hook="toast"]').filter({ hasText: /sửa ở đó/ }).last().waitFor()
      same(await rows(p, 'sound'), all, 'sounds: Delete in the chain took it off the cut')
      await p.keyboard.press('Enter')
      await p.waitForFunction(() => document.querySelector('#studio').dataset.ws === 'sfx' && document.querySelector('#studio [data-hook="sfx-frame"]')?.checkVisibility())
      same(await p.evaluate(() => +document.querySelector('#studio [data-hook="sfx-frame"] input[type="number"]').value), AT, 'sounds: Enter opens its settings, with its frame on the cut')
      await run(p, 'ws.show', 'animation')
      await shows(p, CUT)
      await bar(p, SPARK).focus()
      await p.keyboard.press('ArrowRight')
      await shows(p, SET)
      same((await rows(p, 'sound')).find(([id]) => id.startsWith(SPARK)), [`${SPARK}@${HERE + 1}`, HERE + 1, 'true'], 'sounds: moved on the cut, it is not moved in the chain')
      await p.context().close()
      say('sounds')
    }

    if (does('six')) {
      const SIX = ['eteru-weapon-clash', 'fireball', 'shockwave', 'energy-burst', 'frost-lance-rain', 'eteru-rock-splitter-iron']
      const placed18 = Object.fromEntries(cuts.flatMap((cut, c) => SIX.map((effect, i) => [`bbbb0${c}0${i}`, on(effect, cut.motion, i === 5 ? 0 : 2 * i, i === 5 ? { anchor: 'clip' } : {})])))
      const p = await open(placed18), cdp = await p.context().newCDPSession(p)
      await cdp.send('Performance.enable')
      const spent = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]))
      const cost = async () => {
        const a = await spent(), { seen } = await round(p, 1, 3), b = await spent()
        return { pictures: seen.length, script: (1000 * (b.ScriptDuration - a.ScriptDuration)) / seen.length, most: Math.max(...seen.map((x) => x.draw)) }
      }
      await keeps(p, SET)
      await shows(p, SET)
      const list = await p.evaluate(() => window.__studio.vfx.placed())
      same([list.filter((e) => e.built && e.here).length, list.filter((e) => e.failed)], [18, []], 'six: not all of them are on the chain')
      same((await rows(p, 'effect')).length, 18, 'six: their rows')
      await round(p, 1, 1)
      const many = await cost()
      // The same character and the same length of time with none of them on the stage.
      await shows(p, 'walk')
      const none = await cost()
      say(`six: ${many.most} of 18 are drawn at once; ${many.script.toFixed(2)} ms of script a picture (${many.pictures} pictures), ${none.script.toFixed(2)} ms with none of them (${none.pictures} pictures)`)
      assert(many.most >= 6, 'six: they are not drawn')
      // An effect's own clip on the bar is none of the character's, whose list is long: it is not gone through in each picture to
      // find that out. Each time it is, what the character was given is read.
      const reads = () => p.evaluate(async () => {
        const { getItem } = Storage.prototype
        let n = 0
        Storage.prototype.getItem = function (key) { return key.includes('motion_given') && n++, getItem.call(this, key) }
        for (let i = 0; i < 60; i++) await window.__look()
        Storage.prototype.getItem = getItem
        return n / 60
      })
      await run(p, 'ws.show', 'library')
      await p.waitForFunction(() => window.__studio.vfx.library())
      await drawn(p)
      const grid = await reads()
      await run(p, 'lib.room', 'fireball')
      await p.waitForFunction(() => window.__studio.now().name.includes('fireball'))
      const room = await reads()
      say(`six: what the character was given is read ${grid.toFixed(1)} times a picture beside the library, ${room.toFixed(1)} times with an effect alone on the stage`)
      assert(room <= grid * 1.1, 'six: the clips of the character are gone through in each picture of a room')
      await p.context().close()
    }
    same(errors, [], 'no page error, nothing asked off this machine')
  } finally {
    await browser.close()
    await server.close()
  }
}
say('ok')
// The preview server's watcher keeps the process alive.
process.exit(0)

/** Every sound that begins, on the mixer's clock, and at each picture that clock and each effect beside the clip's. */
function ears() {
  const w = (window.__heard = { starts: [], clock: [], seen: [] }), start = AudioBufferSourceNode.prototype.start
  let context
  AudioBufferSourceNode.prototype.start = function (when = 0, ...more) {
    if (this.context instanceof AudioContext && this.buffer.duration > 0.01 && !this.loop) {
      context = this.context
      w.starts.push({ at: Math.max(when, this.context.currentTime) })
    }
    return start.call(this, when, ...more)
  }
  // After the picture was drawn.
  const after = new MessageChannel()
  after.port1.onmessage = () => {
    const S = window.__studio, now = S?.now?.()
    if (now?.t === undefined) return
    if (context) w.clock.push([context.currentTime, now.t])
    const all = S.vfx?.placed?.() ?? []
    w.seen.push({ at: performance.now(), t: now.t, draw: all.filter((e) => e.draws).length, effects: Object.fromEntries(all.map((e) => [e.id, e.seconds])) })
    if (w.seen.length > 20000) w.seen.splice(0, 10000)
  }
  const each = () => (after.port2.postMessage(0), requestAnimationFrame(each))
  requestAnimationFrame(each)
}

/** `__look()`: after the next picture, whether the clip has run out, and of each placed effect whether it shows, how much of it is
 *  drawn and how far it stands from the grip of the grey sword. */
function eyes() {
  const scenes = []
  window.__THREE_DEVTOOLS__ = new EventTarget()
  window.__THREE_DEVTOOLS__.addEventListener('observe', (e) => e.detail.isScene && scenes.push(e.detail))
  const find = (is) => { const out = []; for (const s of scenes) s.traverse((o) => is(o) && out.push(o)); return out }
  const at = ({ matrixWorld: { elements } }) => elements.slice(12, 15)
  window.__look = async () => {
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r)))
    const S = window.__studio, [sword] = find((o) => o.name === 'sword' && o.children.length), stands = find((o) => o.name === 'vfx.placed')
    const effects = S.vfx.placed().map(({ id, seconds, draws }) => {
      const back = S.vfx.without(id), stand = stands.find((s) => !s.parent)
      back()
      return [id, { shown: seconds !== null, seconds, draws, ...(sword && stand && { grip: Math.hypot(...at(stand.children[0]).map((x, i) => x - at(sword)[i])) }) }]
    })
    return { over: S.now().t === undefined, effects: Object.fromEntries(effects) }
  }
}
