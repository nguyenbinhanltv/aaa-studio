// The base motions of the Motion library (packages/animation/shelf/base.ts) on every VRM the project made or saved
// (docs/planning/motion-library.md, ML1b and ML6): stand, walk, run, jump, sit, wave and bow, solved for the body that stands
// on the stage. On harbour, a
// build served by vite preview, a temporary AAA_HOME, headless Chrome with --mute-audio. The bodies are made here from
// packages/avatar/sample-vrm.mjs (tests/lib/vrm-bodies.mjs); no private model is read. Feet, hair and eyes are read off the
// model on the page, not from the package that solved the motion.
//   node tests/studio-base-motions.mjs <buildDir> [opens|feet|ways|sits|suits|unfit|works|eyes|hair|versions]
//   opens     a VRM 1.0, a VRM 0.x and one with legs a third longer stand in the shelf's way to stand, facing the camera, in
//             Animation and in Character; the base motions lead the list in a group of their own, in both languages, the workshop's
//             walk is last in its own. Neither opening nor playing one is unsaved work where the walk is none
//   feet      a planted foot keeps its place on the stage: all of them with In place off, and with it on once the way that was
//             taken out is added back; at most 2 mm. The camera goes the same way, and the hips sway alike in both. The
//             timeline shows when each foot stands
//   ways      a walk, a way to the side, a start, a hop and a turn, with In place off and on: the camera, the floor of the stand and
//             of the stage, the motion check and the rings of the inspector. Three rounds to the side, then back to where it stood
//   sits      a seat as high as the thighs need it stands under a character that sits and goes with the next motion. It is
//             ground: no part of the model, in clay as before. A motion that ends stays in its last pose
//   suits     Check for faults finds nothing on them and no row is marked. While the page looks at a motion by itself the
//             body on the stage does not stir, and the hair swings as it does when nothing is looked at
//   unfit     a body too wide for a hand on the hip, a wave and a bow: those rows say so, in both languages, and none of the others
//             that came first. A body that none can be solved for opens as before, with the walk; a row that turned out so cannot be chosen, by nobody
//   works     a link to a frame, a note on a frame, the search box, Ctrl+K, clay, a part put away, an agent's list, frame,
//             picture and faults; the view a project opens on, also one saved before there were these motions
//   eyes      blinks and looks come from the frame alone: held, gone past and played, in a film and in a picture. What the Rig
//             tab sets on the face stays while it is set. A run has none, and a longer loop has them spread over it
//   hair      hair that would hang through the floor lies on it
//   versions  a character finished in the workshop stands too. An effect on frame 20 of Run is there after a reload and plays
//             at the same moment on another body, and on its next version, which has longer legs
import './lib/harbour.mjs'
import { demoURL } from './lib/demo-url.mjs'
import { agent } from './lib/avatar-agent.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { compare, film, films } from './lib/films.mjs'
import { buildDir, launch } from './lib/studio-page.mjs'
import { temporary } from './lib/tmp.mjs'
import { bodyVRM, braided, longer, noArms, wide } from './lib/vrm-bodies.mjs'
import { vrmOf } from './lib/vrm-kinds.mjs'

const PARTS = ['opens', 'feet', 'ways', 'sits', 'suits', 'unfit', 'works', 'eyes', 'hair', 'versions']
const outDir = buildDir(`node tests/studio-base-motions.mjs <buildDir> [${PARTS.join('|')}]`, true)
const part = process.argv[3], does = (name) => !part || part === name
if (part && !PARTS.includes(part)) throw Error('unknown part ' + part)
process.env.STUDIO_NOTES_DIR = temporary('studio-notes-').path
process.env.STUDIO_QA_DIR = temporary('studio-qa-').path
delete process.env.CHARAKURU_DATA_DIR
const say = (...a) => console.log('[studio-base-motions]', ...a)
const same = assert.deepEqual

const { BASE } = await (async () => {
  const { build } = await import('esbuild')
  const out = await build({ entryPoints: ['packages/animation/shelf/base.ts'], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error' })
  return import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'))
})()
const SHELF = [...BASE].sort((a, b) => a.order - b.order), IDS = SHELF.map((e) => e.id)
const as = (use) => SHELF.find((e) => e.as === use).id, STAND = as('stand'), RUN = as('run'), WALK = as('walk')
const EASE = 'ease-1', SIT = 'sit-down-1'
/** The fourteen that came first: what they do on a body too wide for them is known. */
const FIRST = IDS.slice(0, 14)
/** Which way one goes over the floor by its text, [left, ahead] as signs; nothing for one that stays on its spot. */
const wayOf = ({ is }) => ('gait' in is ? (is.gait.aside ? [is.gait.aside === 'left' ? 1 : -1, 0] : [0, is.gait.back ? -1 : 1]) : 'start' in is || 'stop' in is ? [0, 1] : is.goes?.map(Math.sign))
/** Both feet are on the floor in each of its poses. */
const stays = ({ is }) => ('pose' in is ? [is.pose] : 'keys' in is ? is.keys.map((k) => k.pose) : [{ l: {}, r: {} }]).every(({ l, r }) => l.toe && r.toe)

const { localEditor } = await import('../apps/api/editor.ts')
const { sampleVRM } = await import('../packages/avatar/sample-vrm.mjs')
const upload = async (label, bytes) => {
  const { state, revision } = await localEditor()
  const { id } = (await localEditor({ action: 'save', base: revision, state, upload: { label, base64: Buffer.from(bytes).toString('base64') } })).state.models.at(-1)
  return 'model:' + id
}
/** The VRM of the project with this body, saved when a part first needs it. */
const MADE = { sample: () => sampleVRM({ name: 'Sample' }), old: () => vrmOf('0'), longer: () => bodyVRM(longer), wide: () => bodyVRM(wide), armless: () => bodyVRM(noArms), braided: () => bodyVRM(braided) }
const models = {}
const model = async (body) => (models[body] ??= await upload(body + '.vrm', MADE[body]()))

const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14337, strictPort: false }, logLevel: 'error' })
const base = server.resolvedUrls.local[0], origin = base.replace(/\/$/, '')
const browser = await launch(), errors = []

/** What is read off the model that stands on the page. */
function reader() {
  const S = window.__studio
  const stand = () => S.characters.saved.stand(S.state().item) ?? S.characters.project.stand(S.state().item)
  const read = (window.__read = {
    stand,
    vrm: () => stand().vrm,
    bone: (name) => read.vrm().humanoid.getRawBoneNode(name),
    /** Each skin with the spots of it that `bones` carry. */
    skin(...bones) {
      const all = []
      read.vrm().scene.traverse((m) => {
        if (!m.isSkinnedMesh) return
        const { position, skinIndex, skinWeight } = m.geometry.attributes, own = bones.map((b) => m.skeleton.bones.indexOf(b))
        for (let i = 0; i < position.count; i++) if ([0, 1, 2, 3].some((k) => skinWeight.getComponent(i, k) > 0.5 && own.includes(skinIndex.getComponent(i, k)))) all.push([m, i])
      })
      return all
    },
    /** Where they are on the stage now. */
    places(spots) {
      const v = read.vrm().scene.position.clone()
      read.stand().holder.updateMatrixWorld(true)
      return spots.map(([m, i]) => m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).toArray())
    },
    floor: () => S.subject().root[1],
    eyes: () => {
      const { x, y } = read.vrm().lookAt ? { x: read.vrm().lookAt.pitch, y: read.vrm().lookAt.yaw } : {}
      return { shut: +read.vrm().expressionManager.getValue('blink').toFixed(3), up: +x.toFixed(3), left: +y.toFixed(3) }
    },
  })
}
const open = async (query, options = {}) => {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 }, ...options })
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(demoURL(base + '?' + query))
  await ready(p)
  return p
}
const ready = async (p) => {
  await p.waitForFunction(() => window.__studio?.ready && document.querySelector('canvas[data-ready]'), null, { timeout: 60000 })
  await p.evaluate(() => window.__studio.ready)
  await p.evaluate(reader)
}
const run = (p, id, args) => p.evaluate(([id, args]) => window.__studio.commands.run(id, args), [id, args])
/** The item is on the stage with its clips. */
const standing = (p, item) => p.waitForFunction((i) => window.__studio.state().item === i && window.__read.stand()?.vrm && window.__studio.tl.list().some((c) => c.name === 'walk'), item, { timeout: 30000 })
const plays = (p, clip) => p.waitForFunction((c) => window.__studio.now().name === c, clip, { timeout: 20000 })
const frames = (p, n = 3) => p.evaluate(async (n) => { while (n--) await new Promise(requestAnimationFrame) }, n)
/** Each of them was solved, and the page has looked at it. */
const looked = async (p) => {
  for (const id of IDS) await run(p, 'clip.play', id)
  await run(p, 'clip.play', STAND)
  await p.waitForTimeout(4000)
}
const marked = (p) => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#studio [data-hook="clip-unfit"]')].map((e) => [e.closest('[data-clip]').dataset.clip, e.textContent])))

try {
  if (does('opens')) {
    for (const body of ['sample', 'old', 'longer'])
      for (const ws of ['animation', 'character']) {
        const item = await model(body), p = await open(`ws=${ws}&item=${item}`), when = `${body} in ${ws}`
        await standing(p, item)
        await plays(p, STAND)
        same(await p.evaluate(() => window.__studio.tl.clip), STAND, when + ': the clip on the bar')
        // The face looks at the camera, which stands before the character; the toes show the way as well.
        const { ahead, feet, apart } = await p.evaluate(() => {
          const { eye } = window.__studio.view(), r = window.__read, at = (n) => r.bone(n).getWorldPosition(r.vrm().scene.position.clone()).toArray()
          const [l, right, foot, toes] = ['leftShoulder', 'rightShoulder', 'leftFoot', 'leftToes'].map((n, i) => (r.bone(n) ? at(n) : at(['leftUpperArm', 'rightUpperArm'][i] ?? 'leftFoot')))
          const hips = at('hips'), way = [eye[0] - hips[0], eye[2] - hips[2]], far = Math.hypot(...way)
          // Across the shoulders to the left, turned a quarter: the way the chest points.
          const x = l[0] - right[0], z = l[2] - right[2], wide = Math.hypot(x, z)
          return { ahead: (-z * way[0] + x * way[1]) / far / wide, feet: toes[2] - foot[2], apart: wide }
        })
        assert.ok(apart > 0.05 && ahead > 0.8, `${when}: it does not face the camera (${ahead})`)
        assert.ok(feet >= 0, `${when}: its toes point away from the camera (${feet})`)
        await p.waitForTimeout(1200) // the mark is looked at once a second
        const unsaved = () => p.evaluate(() => !document.querySelector('#studio [data-hook="unsaved"]').hidden)
        same(await unsaved(), false, when + ': opening it is unsaved work')
        if (body === 'sample' && ws === 'animation') {
          const list = await p.evaluate(() => window.__studio.tl.list().map((c) => [c.name, c.label, c.group, c.fps, +c.dur.toFixed(3)]))
          same(list.map(([name]) => name), [...IDS, 'walk'], 'the order of the list')
          same(list.slice(0, -1).map(([, label, group, fps]) => [label, group, fps]), SHELF.map((e) => [e.name.vi, 'Động tác cơ bản', 60]), 'their names in Vietnamese')
          same(list.at(-1).slice(1, 3), ['Đi bộ của xưởng', 'sample.vrm'], 'the workshop has a walk of its own')
          assert.ok(list.slice(0, -1).every(([, , , , dur]) => Math.abs(dur * 60 - Math.round(dur * 60)) < 0.05 && dur > 0.4), 'whole frames')
          same(await p.evaluate(() => [...document.querySelectorAll('#studio [data-hook="clip-group"]')].map((e) => e.textContent)), ['Động tác cơ bản', 'sample.vrm'], 'two groups')
          const played = async (clip) => (await run(p, 'clip.play', clip), await p.waitForTimeout(1300), unsaved())
          same([await played(RUN), await played(STAND)], [await played('walk'), false], 'playing one is unsaved work where the walk is none')
        }
        await p.close()
      }
    const p = await open(`ws=animation&item=${await model('sample')}`, { studioLang: 'en' })
    await standing(p, models.sample)
    same(await p.evaluate(() => window.__studio.tl.list().map((c) => [c.label, c.group])), [...SHELF.map((e) => [e.name.en, 'Base motions']), ['Workshop walk', 'sample.vrm']], 'their names in English')
    await p.close()
    say('opens: three bodies stand and face the camera in two workspaces')
  }

  if (does('feet')) {
    for (const body of ['sample', 'old', 'longer']) {
      const item = await model(body), p = await open(`ws=animation&item=${item}`)
      await standing(p, item)
      await plays(p, STAND)
      const read = (clip, still) => p.evaluate(([clip, still]) => {
        const S = window.__studio, r = window.__read
        S.tl.setStill(still)
        S.tl.pick(clip)
        S.tl.stop(true)
        const row = S.tl.list().find((c) => c.name === clip), n = Math.round(row.dur * row.fps),
          soles = ['left', 'right'].map((side) => r.skin(...['Foot', 'Toes'].map((b) => r.bone(side + b)).filter(Boolean)))
        const at = [], stood = [], hips = [], root = [], flat = ([x, , z]) => [x, z]
        for (let f = 0; f < n; f++) {
          S.tl.seek(f / row.fps)
          at.push(soles.map(r.places))
          stood.push(flat(r.vrm().scene.parent.position.toArray()))
          hips.push(flat(r.bone('hips').getWorldPosition(r.vrm().scene.position.clone()).toArray()))
          root.push(flat(S.subject().root))
        }
        return { n, floor: r.floor(), at, stood, hips, root, stands: row.footLocks.map(([foot, a, b]) => [foot, Math.round(a * row.fps), Math.round(b * row.fps)]) }
      }, [clip, still])
      /** The most a planted foot goes over the stage (mm) and hangs above it, with the way back that was `taken` out by each frame; how
       *  long each stands. */
      const kept = ({ n, floor, at, stands }, taken) => {
        let slide = 0, over = 0
        const held = [0, 0]
        for (const [foot, a, b] of stands) {
          let sum = 0
          for (let f = a; f < Math.min(b, n); f++) {
            const now = at[f][foot]
            held[foot]++
            over = Math.max(over, Math.abs(Math.min(...now.map((s) => s[1])) - floor))
            if (f === a) continue
            const [x, z] = taken ? taken[f].map((to, i) => to - taken[f - 1][i]) : [0, 0]
            // What touches the floor in both: a foot that rolls over its ball has another spot down each time.
            sum += Math.min(...now.map((s, i) => { const was = at[f - 1][foot][i]; return s[1] - floor < 0.004 && was[1] - floor < 0.004 ? Math.hypot(s[0] + x - was[0], s[2] + z - was[2]) : Infinity }))
            slide = Math.max(slide, sum)
          }
        }
        return { slide: +(slide * 1000).toFixed(2), over: +(over * 1000).toFixed(2), held: held.map((h) => h / n) }
      }
      const apart = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]))
      /** The furthest from where it was in the first frame. */
      const far = (all) => Math.max(...all.map((p) => apart(p, all[0])))
      const told = {}
      for (const e of SHELF) {
        const clip = e.id, when = `${body}, ${clip}`, free = await read(clip, false), spot = await read(clip, true), way = wayOf(e),
          // How far it has gone by each frame: what In place takes out.
          taken = free.stood.map((p, f) => p.map((x, i) => x - spot.stood[f][i])), end = taken.at(-1), k = kept(free), s = kept(spot, taken)
        assert.ok(k.slide <= 2 && k.over <= 2, `${when}: ${JSON.stringify(k)}`)
        assert.ok(s.slide <= 2 && s.over <= 2, `${when} in place: ${JSON.stringify(s)}`)
        if ('gait' in e.is) assert.ok(k.held.every((h) => h > 0.15 && h < 0.85), `${when}: each foot stands ${k.held}`)
        else assert.ok(stays(e) ? k.held.every((h) => h > 0.99) : k.held.some((h) => h < 1), `${when}: each foot stands ${k.held}`)
        if (way) {
          assert.ok(end.every((x, i) => (way[i] ? x * way[i] > 0.1 : Math.abs(x) < 0.03)), `${when}: it has gone ${end}`)
          assert.ok(kept(spot).slide > 50, `${when}: a foot that slides is seen`)
        } else assert.ok(taken.flat().every((x) => x === 0), `${when}: it goes ${end}`)
        // The camera and the stage's floor go with all of it, and stay with In place. How the hips sway is the same in both.
        assert.ok(far(spot.root) < 1e-6 && free.root.every((p, f) => apart(p, free.root[0].map((x, i) => x + taken[f][i])) < 1e-6), `${when}: the camera does not go with it`)
        assert.ok(free.hips.every((p, f) => apart(p, spot.hips[f].map((x, i) => x + taken[f][i])) < 1e-6) && (!way || far(spot.hips) > 0.002), `${when}: In place takes the sway of the hips`)
        // Else it would still go a part of its way there, and slide back in the last frame.
        const strays = far(spot.hips)
        if (way) assert.ok(strays < 0.12, `${when}: in place the hips still go ${strays.toFixed(3)} m`)
        told[clip] = [k.slide, s.slide, +(strays * 100).toFixed(1), ...end.map((x) => +x.toFixed(2))]
      }
      if (body === 'sample') {
        // When each foot stands, under the bar and in the timeline.
        await p.evaluate((clip) => (window.__studio.tl.setStill(true), window.__studio.tl.pick(clip)), WALK)
        await p.evaluate(() => window.__studio.ui.show('dock:timeline'))
        await frames(p)
        const marks = await p.evaluate(() => [...document.querySelectorAll('#studio [data-tick="foot"]')].map((m) => [m.dataset.foot, m.title.split(' · ')[0], m.getBoundingClientRect().width > 5]))
        same(marks, [['0', 'Chân trái chạm đất', true], ['1', 'Chân phải chạm đất', true], ['1', 'Chân phải chạm đất', true]], 'the lines under the bar: the right foot stands over the seam')
      }
      say(`feet, ${body} (mm with In place off, on; cm the hips go in place; metres to its left, ahead):`, JSON.stringify(told))
      await p.close()
    }
  }

  if (does('ways')) {
    const item = await model('sample'), p = await open(`ws=animation&item=${item}&dock=motion`)
    await standing(p, item)
    await plays(p, STAND)
    const reads = (clip, still) => p.evaluate(async ([clip, still]) => {
      const S = window.__studio, r = window.__read, v = r.vrm().scene.position.clone(), next = () => new Promise(requestAnimationFrame)
      S.tl.setStill(still)
      S.tl.pick(clip)
      S.tl.stop(true)
      const row = S.tl.list().find((c) => c.name === clip), floor = r.stand().holder.children.find((o) => o.isMesh && (o.scale.x > 1 || o.scale.y > 1)), at = []
      // The camera takes its place first.
      for (let was = Infinity, now, end = performance.now() + 5000; performance.now() < end; was = now) {
        await next()
        now = S.view().eye.reduce((sum, x) => sum + x, 0)
        if (Math.abs(now - was) < 1e-7) break
      }
      for (const t of [0, row.dur / 2, row.dur - 1e-3]) {
        S.tl.seek(t)
        await next()
        await next()
        const { eye, target } = S.view(), [a, b] = ['leftUpperArm', 'rightUpperArm'].map((n) => r.bone(n).getWorldPosition(v.clone())), { root, floor: stage } = S.subject()
        at.push({ root, eye, target, stage, faces: (Math.atan2(b.z - a.z, a.x - b.x) * 180) / Math.PI })
      }
      const { x, y } = floor?.scale ?? { x: 1, y: 1 }, mid = floor?.position ?? { x: 0, z: 0 }
      S.inspect.markers({ feet: true, bones: [] })
      await S.inspect.bake()
      const slides = S.inspect.locks().map((l) => l.map((s) => s.slide))
      S.inspect.markers({ feet: false })
      const { travel } = await S.motion.record(clip)
      // 2.4 m is the floor of one that stays.
      return { at, dur: row.dur, floor: [[mid.x - 2.4 * x, mid.x + 2.4 * x], [mid.z - 2.4 * y, mid.z + 2.4 * y]], slides, travel, clip: S.tl.clip }
    }, [clip, still])
    const told = {}
    for (const id of [WALK, 'back-1', 'side-left-1', 'start-1', 'hop-1', 'hop-back-1', 'turn-left-1']) {
      const e = SHELF.find((e) => e.id === id), free = await reads(id, false), spot = await reads(id, true), gone = ({ at }, what) => [0, 2].map((i) => at.at(-1)[what][i] - at[0][what][i]), way = gone(free, 'root'), far = Math.hypot(...way), rounds = 'gait' in e.is ? 3 : 1
      assert.ok(wayOf(e) ? far > 0.1 : far === 0, `${id} goes ${way}`)
      // The camera and the floor of the stage, which follows in steps of a quarter of a metre.
      for (const what of ['eye', 'target']) assert.ok(Math.hypot(...gone(free, what).map((x, i) => x - way[i])) < 1e-3 && Math.hypot(...gone(spot, what)) < 1e-3, `${id}: the camera's ${what} goes ${gone(free, what)}, in place ${gone(spot, what)}`)
      assert.ok(Math.hypot(...free.at.at(-1).root.map((x, i) => (i === 1 ? 0 : x - free.at.at(-1).stage[i]))) < 0.5, `${id}: the stage's floor is left behind`)
      free.floor.forEach(([from, to], i) => assert.ok(from <= Math.min(0, way[i] * rounds) - 2.39 && to >= Math.max(0, way[i] * rounds) + 2.39, `${id}: its floor from ${from} to ${to}, it goes ${way[i] * rounds} m`))
      same(spot.floor, [[-2.4, 2.4], [-2.4, 2.4]], id + ': its floor in place')
      // The table of the motion check measures the way, also while the bar is in place; the rings of the inspector see no slide in it.
      same(spot.travel, free.travel, id + ': the motion check')
      assert.ok(Math.abs(free.travel - far) < 0.05, `${id}: the motion check says ${free.travel} m, it goes ${far}`)
      same(spot.slides.map((l) => l.length), free.slides.map((l) => l.length), id + ': the rings')
      spot.slides.flat().forEach((s, i) => assert.ok(Math.abs(s - free.slides.flat()[i]) < 0.3, `${id}: a ring says ${s} cm in place and ${free.slides.flat()[i]} without`))
      const turned = [free, spot].map(({ at }) => ((at.at(-1).faces - at[0].faces + 540) % 360) - 180), asked = e.is.turn ?? 0
      if (asked) assert.ok(turned.every((a) => Math.abs(a - asked) < 5), `${id}: turned by ${turned}`)
      told[id] = [far, free.floor, Math.max(...free.slides.flat()), turned[0]].map((x) => (Array.isArray(x) ? x.map((y) => y.map((z) => +z.toFixed(2))) : +x.toFixed(2)))
    }
    // Played with In place off, a way to the side goes three rounds and begins again where it stood.
    const went = await p.evaluate(async (clip) => {
      const S = window.__studio, next = () => new Promise(requestAnimationFrame), out = []
      S.tl.setStill(false)
      S.tl.pick(clip)
      S.tl.stop(false)
      const start = S.subject().root[0], { dur } = S.tl.list().find((c) => c.name === clip)
      for (const end = performance.now() + 8000 + dur * 6000; performance.now() < end; ) {
        await next()
        out.push(S.subject().root[0] - start)
        if (out.length > 10 && out.at(-1) < Math.max(...out) / 2) break
      }
      S.tl.setStill(true)
      return { most: Math.max(...out), last: out.at(-1) }
    }, 'side-left-1')
    const three = told['side-left-1'][0] * 3
    assert.ok(went.most > three * 0.85 && went.most < three * 1.05 && went.last < three / 2, `to the side: ${JSON.stringify(went)}, three rounds are ${three} m`)
    await p.close()
    say('ways (metres gone, its floor, the most a ring says in cm, degrees turned):', JSON.stringify(told))
  }

  if (does('sits')) {
    for (const body of ['sample', 'old']) {
      const item = await model(body), p = await open(`ws=animation&item=${item}`)
      await standing(p, item)
      await plays(p, STAND)
      const read = (clip, t) => p.evaluate(([clip, t]) => {
        const S = window.__studio, r = window.__read
        S.tl.pick(clip)
        S.tl.stop(true)
        S.tl.seek(t)
        const seat = r.stand().holder.children.find((o) => o.name === 'seat'), thighs = r.places(r.skin(r.bone('leftUpperLeg'), r.bone('rightUpperLeg'))), hips = r.bone('hips').getWorldPosition(r.vrm().scene.position.clone())
        const { materials } = S.characters.model(), row = S.tl.list().find((c) => c.name === clip)
        const at = seat && (seat.geometry.computeBoundingBox(), seat.updateWorldMatrix(true, false), seat.geometry.boundingBox.clone().applyMatrix4(seat.matrixWorld))
        return { seat: at && { top: at.max.y - r.floor(), back: at.min.z, front: at.max.z, floor: seat.userData.floor }, low: Math.min(...thighs.map(([, y]) => y)) - r.floor(), hips: [hips.y - r.floor(), hips.z], parts: materials.map((m) => m.name), dur: row.dur }
      }, [clip, t])
      const stood = await read(STAND, 0), before = await read(SIT, 0), { dur } = before, sat = await read(SIT, dur), held = await read('seated-1', 1)
      same(stood.seat, undefined, body + ': nobody sits, and there is a seat')
      for (const [when, { seat, low, hips }] of Object.entries({ sat, held })) {
        assert.ok(Math.abs(seat.top - low) < 0.015, `${body}, ${when}: the seat is ${seat.top} m high, the thighs are at ${low}`)
        assert.ok(seat.back < hips[1] && seat.front > hips[1] && seat.floor, `${body}, ${when}: it is not under the hips`)
      }
      assert.ok(before.hips[0] - sat.hips[0] > 0.2 && Math.abs(sat.hips[0] - held.hips[0]) < 0.01, 'it sits down and goes on sitting as it sat down')
      same([sat.parts, held.parts], [stood.parts, stood.parts], 'the seat is a part of the model')
      // Clay is for the character.
      const colour = () => p.evaluate(() => { const { material: m } = window.__read.stand().holder.children.find((o) => o.name === 'seat'); return [m.name, m.color.getHexString()] }), was = await colour()
      await run(p, 'rig.clay')
      await frames(p)
      same(await colour(), was, 'the seat is in clay')
      await run(p, 'rig.clay')
      same((await read(WALK, 0)).seat, undefined, 'the seat stays behind')
      // Played once, it ends where it ends.
      const ended = await p.evaluate(async ([clip, ms]) => {
        const S = window.__studio, r = window.__read, hips = () => r.bone('hips').getWorldPosition(r.vrm().scene.position.clone()).y - r.floor()
        S.tl.setLoop(false)
        S.tl.pick(clip)
        S.tl.stop(false)
        await new Promise((go) => setTimeout(go, ms))
        const was = hips()
        await new Promise((go) => setTimeout(go, 500))
        S.tl.setLoop(true)
        return [was, hips()]
      }, [SIT, dur * 1000 + 700])
      assert.ok(ended.every((y) => Math.abs(y - sat.hips[0]) < 0.01), `${body}: it does not stay seated: ${ended}, ${sat.hips[0]}`)
      say(`sits, ${body}: a seat ${(sat.seat.top * 100).toFixed(1)} cm high`)
      await p.close()
    }
  }

  if (does('suits')) {
    {
      // Held on a frame: every picture of the next two seconds, the first time (it is solved and looked at) and once more.
      const item = await model('sample'), p = await open(`ws=animation&item=${item}`)
      await standing(p, item)
      await plays(p, STAND)
      await p.waitForTimeout(2000)
      const held = () => p.evaluate(async (clip) => {
        const S = window.__studio, r = window.__read, v = r.vrm().scene.position.clone(), hair = [...r.vrm().springBoneManager.joints].map((j) => j.child ?? j.bone), poses = new Set()
        let far = 0, was
        S.tl.pick(clip)
        S.tl.seek(0.4)
        for (const end = performance.now() + 2000; performance.now() < end; ) {
          await new Promise(requestAnimationFrame)
          poses.add(S.rig.bones().filter((b) => !/Hair/.test(b.name)).map((b) => b.getWorldPosition(v).toArray().map((x) => x.toFixed(5))).join())
          const now = hair.map((b) => b.getWorldPosition(v).toArray())
          if (was) far = Math.max(far, ...now.map((a, i) => Math.hypot(...a.map((x, k) => x - was[i][k]))))
          was = now
        }
        return { poses: poses.size, far }
      }, 'proud-1')
      const first = await held()
      await run(p, 'clip.play', STAND)
      await p.waitForTimeout(2000)
      const again = await held()
      same([first.poses, again.poses], [1, 1], 'the body stirs while it is looked at')
      assert.ok(first.far < again.far + 0.001, `the hair jumps while it is looked at: ${first.far} m in a picture, else ${again.far}`)
      say('suits: held, the hair moves', first.far.toFixed(4), 'm in a picture at most the first time,', again.far.toFixed(4), 'the second')
      await p.close()
    }
    for (const body of ['sample', 'longer']) {
      const item = await model(body), p = await open(`ws=animation&item=${item}&dock=motion`)
      await standing(p, item)
      await looked(p)
      same(await marked(p), {}, body + ': a row is marked')
      same(await p.evaluate(() => window.__studio.tl.list().filter((c) => c.written).map((c) => c.written)), IDS.map(() => ({ dead: false, wrong: [], unread: [] })), body + ': all of it could be read')
      await p.click('#studio [data-ui="dock"] [data-cmd="motion.faults"]')
      await p.waitForFunction(() => !window.__studio.tasks.list().length && window.__studio.motion.faults.found, null, { timeout: 60000 })
      const found = await p.evaluate(() => window.__studio.motion.faults.found)
      same([found.clips, found.places.map((x) => x.clip)], [IDS.length + 1, []], body + ': Check for faults')
      await p.close()
    }
    say(`suits: nothing is wrong with the ${IDS.length} on two bodies`)
  }

  if (does('unfit')) {
    const item = await model('wide'), p = await open(`ws=animation&item=${item}`)
    await standing(p, item)
    await looked(p)
    const rows = await marked(p)
    same(Object.keys(rows).filter((id) => FIRST.includes(id)), [EASE, 'wave-1', 'bow-1'], 'the rows that are marked')
    assert.match(rows[EASE], /^Không hợp cơ thể này: tay .* 1 chỗ$/)
    assert.match(await p.getAttribute(`#studio [data-clip="${EASE}"]`, 'title'), /\nKhông hợp cơ thể này: /)
    // It is told, not taken away.
    same(await run(p, 'clip.play', EASE), true)
    await plays(p, EASE)
    await p.close()
    const en = await open(`ws=animation&item=${item}`, { studioLang: 'en' })
    await standing(en, item)
    await looked(en)
    assert.match((await marked(en))[EASE], /^Not made for this body: an arm .* in 1 place$/)
    await en.close()

    const none = await model('armless'), q = await open(`ws=animation&item=${none}`)
    await standing(q, none)
    same(await q.evaluate(() => [window.__studio.now().name, window.__studio.tl.clip]), ['', null], 'it stands as it came, as before')
    await run(q, 'clip.play', 'walk')
    await plays(q, 'walk')
    for (const id of IDS) {
      await q.locator(`#studio [data-clip="${id}"]`).click({ force: true })
      await frames(q)
    }
    await q.waitForTimeout(300)
    const dead = await q.evaluate(() => [...document.querySelectorAll('#studio [data-clip]')].map((b) => [b.dataset.clip, b.getAttribute('aria-disabled') === 'true' || b.disabled, b.querySelector('[data-hook="clip-unfit"]')?.textContent ?? '']))
    same(dead, [...IDS.map((id) => [id, true, 'Không hợp cơ thể này: không tính được trên bộ xương này']), ['walk', false, '']], 'none can be chosen')
    same(await run(q, 'clip.play', RUN), false, 'nor by its command')
    await run(q, 'clip.play', 'walk')
    await plays(q, 'walk')
    const refused = await q.evaluate((clip) => window.__studio.agent({ does: 'open', args: { clip } }).then(() => 'opened', (e) => e.message), RUN)
    assert.match(refused, /cannot be played/)
    same(await q.evaluate(() => window.__studio.tl.clip), 'walk')
    await q.close()
    say('unfit: three of the first rows of a wide body are marked; a body that takes none has the walk')
  }

  if (does('works')) {
    const item = await model('sample'), p = await open(`ws=animation&item=${item}&clip=${RUN}&t=0.2`)
    const at = () => p.evaluate(() => { const S = window.__studio, { clip, t } = S.snapshot(); return [clip, Math.round(t * 60), S.tl.stopped] })
    await standing(p, item)
    await plays(p, RUN)
    same(await at(), [RUN, 12, true], 'a link to a frame')

    await run(p, 'notes.open')
    await p.fill('[data-dialog="note"] textarea', 'Gối trái')
    await run(p, 'notes.save')
    await p.waitForFunction(() => window.__studio.notes.notes.length === 1)
    await run(p, 'clip.play', STAND)
    await p.evaluate(() => window.__studio.ui.show('tab:notes'))
    const note = await p.evaluate(() => window.__studio.notes.notes[0])
    same([note.clip, note.frame, note.fps], [RUN, 12, 60], 'a note keeps the frame')
    await run(p, 'notes.go', note.id)
    await p.waitForFunction((c) => window.__studio.snapshot().clip === c, RUN)
    await frames(p)
    same(await at(), [RUN, 12, true], 'and goes back to it')

    await p.fill('#studio input[placeholder="Tìm clip…"]', 'chạy')
    same(await p.evaluate(() => [...document.querySelectorAll('#studio [data-clip]')].filter((e) => e.checkVisibility()).map((e) => e.dataset.clip)), SHELF.filter((e) => /chạy/i.test(e.name.vi)).map((e) => e.id), 'the search box')
    await p.fill('#studio input[placeholder="Tìm clip…"]', '')

    await run(p, 'palette.open')
    await p.fill('[data-dialog="palette"] [data-hook="command-input"]', 'di oai ve')
    await p.waitForFunction(() => /oai vệ/.test(document.querySelector('[data-dialog="palette"] [data-hook="command-item"]:not([hidden])')?.textContent), null, { timeout: 10000 })
    await p.keyboard.press('Enter')
    await plays(p, 'proud-1')
    await p.evaluate(([clip]) => (window.__studio.tl.pick(clip), window.__studio.tl.seek(0.2)), [RUN])

    // Clay and a part put away change the look alone.
    const knee = () => p.evaluate(() => window.__read.bone('leftLowerLeg').quaternion.toArray().map((x) => +x.toFixed(5)))
    const bent = await knee()
    await run(p, 'rig.clay')
    await frames(p)
    same([await knee(), await at()], [bent, [RUN, 12, true]], 'in clay')
    await run(p, 'rig.clay')
    const cloth = await p.evaluate(() => window.__studio.characters.model().materials.find((m) => m.name === 'Cloth').id)
    await run(p, 'parts.toggle', cloth)
    await frames(p)
    same([await knee(), await at(), await p.evaluate(() => window.__studio.snapshot().hide?.length)], [bent, [RUN, 12, true], 1], 'with a part put away')
    await run(p, 'parts.toggle', cloth)
    await run(p, 'clip.play', WALK)
    await run(p, 'rig.clay')
    await p.waitForTimeout(400)
    same([(await at())[0], await p.evaluate(() => window.__studio.now().t > 0)], [WALK, true], 'it walks on in clay')
    await run(p, 'rig.clay')

    const told = await p.evaluate(async ([clip]) => {
      const S = window.__studio, ask = (does, args = {}) => S.agent({ does, args })
      const state = (await ask('state', { commands: 'clip.play' })).answer, held = await ask('open', { clip, frame: 12 }) && S.snapshot(), named = (await ask('open', { clip: 'At ease', frame: 3 })).answer && S.snapshot().clip, last = (await ask('open', { clip: 'walk', frame: 3 })).answer && S.snapshot().clip
      const shot = await ask('picture'), faults = (await ask('faults')).answer
      return { choices: state.commands[0].choices.map((c) => c.takes), more: state.commands[0].more, held: [held.clip, Math.round(held.t * 60)], named, last, shot: typeof shot.picture, faults: JSON.stringify(faults) }
    }, [RUN])
    // Of a long list an agent has the first ones and how many more there are, and it can open those too.
    same([told.choices, told.choices.length + (told.more ?? 0)], [[...IDS, 'walk'].slice(0, told.choices.length), IDS.length + 1], "an agent's list")
    assert.ok(told.choices.length >= 14, 'which is short')
    same([told.held, told.named, told.last, told.shot], [[RUN, 12], EASE, 'walk', 'string'], 'an agent holds a frame of it, names one in English, opens the last of the list and has a picture')
    assert.ok(!/"clip":/.test(told.faults.replace(/"clips"/g, '')) || /"places":\[\]/.test(told.faults), 'an agent finds no fault: ' + told.faults.slice(0, 400))

    // The view a project opens on, also one from before a character had anything to stand in.
    await p.evaluate(([clip]) => (window.__studio.ui.show('ws:animation'), window.__studio.tl.pick(clip), window.__studio.tl.seek(0.2)), [RUN])
    const view = await p.evaluate(() => window.__studio.snapshot()), { clip: _, t: _t, run: _run, ...before } = view
    for (const [kept, want] of [[view, [RUN, 12, true]], [before, [STAND]]]) {
      const { state, revision } = await localEditor()
      await localEditor({ action: 'save', base: revision, state: { ...state, view: JSON.stringify(kept) } })
      const q = await open('')
      await standing(q, item)
      await plays(q, want[0])
      const [clip, ...rest] = await q.evaluate(() => { const S = window.__studio, { clip, t } = S.snapshot(); return [clip, Math.round(t * 60), S.tl.stopped] })
      same([clip, ...rest].slice(0, want.length), want, 'the saved view')
      await q.waitForTimeout(1300)
      same(await q.evaluate(() => document.querySelector('#studio [data-hook="unsaved"]').hidden), true, `the saved view with ${want[0]} is unsaved work`)
      await q.close()
    }
    await p.close()
    say('works: a link, a note, the search box, Ctrl+K, clay, a part put away, an agent, a saved view')
  }

  if (does('eyes')) {
    const item = await model('sample'), F = films({ browser, base, say })
    const p = await open(`ws=animation&item=${item}&clip=${STAND}&t=0.1`)
    await standing(p, item)
    await plays(p, STAND)
    const all = await p.evaluate(() => {
      const S = window.__studio, out = [[], []]
      for (let f = 0; f < 288; f++) S.tl.seek(f / 60), out[0].push(window.__read.eyes())
      for (let f = 287; f >= 0; f--) S.tl.seek(f / 60), out[1].unshift(window.__read.eyes())
      return out
    })
    same(all[0], all[1], 'the same eyes from before and from after')
    const [eyes] = all, starts = eyes.flatMap((e, f) => (e.shut && !eyes[f - 1]?.shut ? [f] : []))
    assert.ok(starts.length >= 2 && starts.length <= 3, 'it blinks at ' + starts)
    const gaps = starts.map((f, i) => (starts[i + 1] ?? starts[0] + 288) - f)
    assert.ok(Math.max(...gaps) - Math.min(...gaps) > 20, 'unevenly: ' + gaps)
    for (const f of starts) assert.ok(eyes.slice(f, f + 12).some((e) => e.shut === 1) && eyes[f + 24].shut === 0, 'a whole blink at ' + f)
    const ways = new Set(eyes.map((e) => `${e.left} ${e.up}`))
    assert.ok(eyes.some((e) => e.left > 1) && eyes.some((e) => e.left < -1) && ways.size < 30, `it looks to both sides, in a few quick steps (${ways.size})`)
    same(eyes[0], { shut: 0, up: 0, left: 0 }, 'it begins looking ahead')
    same([eyes[287].shut, eyes[287].left, eyes[287].up], [0, 0, 0], 'and ends so')
    // Played, not held: what the frame says all the same.
    await p.evaluate(() => (window.__studio.tl.seek(0.6), window.__studio.tl.stop(false)))
    const played = await p.evaluate(async () => {
      const got = []
      while (got.length < 40) { await new Promise(requestAnimationFrame); got.push([window.__studio.now().t, window.__read.eyes().shut]) }
      return got
    })
    for (const [t, shut] of played) {
      const a = eyes[Math.floor(t * 60)].shut, b = eyes[Math.min(287, Math.floor(t * 60) + 1)].shut
      assert.ok(shut >= Math.min(a, b) - 0.01 && shut <= Math.max(a, b) + 0.01, `at ${t} s ${shut}, held ${a} to ${b}`)
    }
    // A blendshape held in the Rig tab wins, with the lids up and with them down.
    const down = starts[0] + 8, face = () => p.evaluate(() => { const m = window.__studio.rig.skins().find((m) => m.morphTargetDictionary?.blink !== undefined); return +m.morphTargetInfluences[m.morphTargetDictionary.blink].toFixed(3) })
    const hold = (value) => p.evaluate((v) => { const m = window.__studio.rig.skins().find((m) => m.morphTargetDictionary?.blink !== undefined); window.__studio.rig.hold(m.name, 'blink', v) }, value)
    const shown = async (f) => (await p.evaluate((f) => (window.__studio.tl.stop(true), window.__studio.tl.seek(f / 60)), f), await frames(p), face())
    same([await shown(10), await shown(down)], [0, 1], 'the lids on the face')
    await hold(0.25)
    same([await shown(10), await shown(down)], [0.25, 0.25], 'what is set by hand stays')
    await hold(null)
    same([await shown(10), await shown(down)], [0, 1], 'and is given back')
    await p.evaluate((c) => window.__studio.tl.pick(c), RUN)
    same(await p.evaluate(() => { const out = new Set(); for (let f = 0; f < 40; f++) window.__studio.tl.seek(f / 60), out.add(window.__read.eyes().shut); return [...out] }), [0], 'a run is too short to blink in')
    await p.close()

    // A loop by keys that goes on for longer is as alive, and none of it is cut off at the seam.
    const kneels = await open(`ws=animation&item=${item}&clip=kneeling-1&t=0.1`)
    await standing(kneels, item)
    await plays(kneels, 'kneeling-1')
    const knelt = await kneels.evaluate(() => { const S = window.__studio, n = Math.round(S.tl.list().find((c) => c.name === 'kneeling-1').dur * 60); return Array.from({ length: n }, (_, f) => (S.tl.seek(f / 60), window.__read.eyes())) }), falls = knelt.flatMap((e, f) => (e.shut && !knelt[f - 1]?.shut ? [f] : []))
    assert.ok(falls.length === 3 && falls.every((f) => knelt.slice(f, f + 12).some((e) => e.shut === 1) && knelt[f + 24].shut === 0), `kneeling it blinks at ${falls}`)
    assert.ok(knelt.some((e) => e.left > 1) && knelt.some((e) => e.left < -1), 'kneeling it looks to both sides')
    same([knelt[0], knelt.at(-1)].map(({ shut, up, left }) => [shut, up, left]), [[0, 0, 0], [0, 0, 0]], 'and begins and ends looking ahead')
    await kneels.close()

    // A film and a picture of one frame: the picture of half a blink is that frame of the film and none beside it.
    const { page, close } = await F.open(`ws=animation&item=${item}&clip=${STAND}&t=0.1&shot=portrait`)
    await page.waitForFunction((c) => window.__studio.now().name === c, STAND, { timeout: 30000 })
    const from = starts[0] - 4, { bytes } = await film(page, { range: [from, from + 32], size: '1280x720', quality: 'full' }), v = F.whole(bytes, 33, [1280, 720])
    await page.keyboard.press('Escape')
    // The pictures of the clip step by step, as large as the film. The last frame is one well into it, when the hair is still.
    const shots = await page.evaluate((n) => window.__studio.qa.sequence(n), from + 32), png = (f) => readFileSync(path.join(process.env.STUDIO_QA_DIR, shots[f - 1].file.split('/qa/').at(-1))).toString('base64')
    const ASK = [starts[0] + 3, starts[0] + 8, starts[0] + 26], { found } = await compare(page, bytes, v, ASK.flatMap((f) => ASK.map((k) => ({ at: k - from, png: png(f) }))))
    say('eyes: three pictures against three frames of the film', JSON.stringify(found))
    for (const i of [0, 1, 2]) {
      const own = found.slice(i * 3, i * 3 + 3)
      assert.ok(own[i] < 1 && own.every((x, k) => k === i || x > own[i] + 0.02), `the picture is nearer to another frame: ${own}`)
    }
    await close()
    say(`eyes: blinks at ${starts}, the same held, played, in a film and in a picture`)
  }

  if (does('hair')) {
    const item = await model('braided'), p = await open(`ws=animation&item=${item}`)
    await standing(p, item)
    await plays(p, STAND)
    await p.waitForTimeout(1500)
    const low = () => p.evaluate(async () => {
      const r = window.__read, v = r.vrm().scene.position.clone()
      let least = Infinity
      const joints = [...r.vrm().springBoneManager.joints]
      for (let i = 0; i < 60; i++) {
        await new Promise(requestAnimationFrame)
        for (const { child, bone } of joints) (child ?? bone).getWorldPosition(v), (least = Math.min(least, v.y - r.floor()))
      }
      return { least, rest: joints.length }
    })
    const now = await low()
    assert.ok(now.rest >= 3 && now.least > 0 && now.least < 0.06, 'the braid lies on the floor: ' + JSON.stringify(now))
    await run(p, 'clip.play', RUN)
    await p.waitForTimeout(1000)
    const ran = await low()
    assert.ok(ran.least > 0, 'also in a run: ' + JSON.stringify(ran))
    await p.close()
    say(`hair: ${(now.least * 1000).toFixed(0)} mm over the floor, ${(ran.least * 1000).toFixed(0)} in a run`)
  }

  if (does('versions')) {
    const home = process.env.AAA_HOME, P = 'harbour', root = path.join(home, 'projects', P, 'avatars'), api = `/studio-api/v1/projects/${P}/avatars`
    const { updateCharacter } = await import('../pipelines/avatar/early-store.mjs')
    const { characterFolder } = await import('../apps/api/avatar/store/characters.mjs')
    const sample = await import('./lib/avatar-sample.mjs')
    const ask = async (method, route, body) => {
      const r = await fetch(origin + api + route, { method, headers: { ...(method === 'GET' ? {} : { 'X-Studio': '1' }), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) })
      const json = await r.json()
      assert.ok(r.ok, `${method} ${route}: ${JSON.stringify(json)}`)
      return json
    }
    const { id } = await ask('POST', '', { name: 'Mẫu' }), MINE = 'avatar:' + id
    await updateCharacter(characterFolder(id, root), (p, f) => {
      sample.models(p, f)
      sample.materials(p, f)
      sample.rig(p, f, sampleVRM({ name: 'Mẫu', expressions: false }))
      sample.expressions(p, f, sampleVRM({ name: 'Mẫu' }))
      p.app = { ...p.app, step: 'expressions' }
    }, { root })
    await ask('PATCH', `/${id}/info`, { name: 'Mẫu', author: 'Vesper Studio', version: '1', contact: '', avatar: 'onlyAuthor', commercial: 'personalNonProfit', modify: 'prohibited', credit: 'required' })
    await ask('POST', `/${id}/review`, {})
    await ask('POST', `/${id}/finish`, {})

    const p = await open(`ws=animation&item=${MINE}`), other = await model('longer')
    const shows = async (item) => {
      await standing(p, item)
      await p.evaluate((c) => (window.__studio.tl.setStill(true), window.__studio.tl.pick(c), window.__studio.tl.stop(true)), RUN)
      await p.waitForFunction(() => window.__studio.vfx.settled().then((l) => l.length > 0), null, { timeout: 20000 })
      const moments = []
      for (const f of [18, 20, 26, 35]) {
        await p.evaluate((f) => window.__studio.tl.seek(f / 60), f)
        await frames(p, 4)
        moments.push(await p.evaluate(() => { const [e] = window.__studio.vfx.placed().filter((e) => e.here !== false); return e?.seconds == null ? null : Math.round(e.seconds * 60) }))
      }
      return { moments, leg: await p.evaluate(() => +(window.__read.bone('leftUpperLeg').getWorldPosition(window.__read.vrm().scene.position.clone()).y - window.__read.floor()).toFixed(2)) }
    }
    await standing(p, MINE)
    await plays(p, STAND)
    const place = async (item) => {
      await p.evaluate((i) => window.__studio.choose(i), item)
      await standing(p, item)
      await p.evaluate(([c]) => (window.__studio.tl.pick(c), window.__studio.tl.stop(true)), [RUN])
      await run(p, 'ws.show', 'library')
      await p.waitForFunction(() => window.__studio.commands.has('lib.place'))
      await run(p, 'lib.pick', 'fireball')
      await run(p, 'lib.place')
      await run(p, 'lib.start', { frame: 20 })
      await run(p, 'ws.show', 'animation')
    }
    await place(MINE)
    const first = await shows(MINE)
    same(first.moments, [null, 0, 6, 15], 'the effect begins on frame 20')
    await place(other)
    const second = await shows(other)
    same(second.moments, first.moments, 'at the same moment on another body')
    await p.reload()
    await ready(p)
    await p.evaluate((i) => window.__studio.choose(i), MINE)
    same(await shows(MINE), first, 'there after a reload')

    const { request } = await ask('POST', '/requests', { characterId: id, kind: 'free', input: { skill: 'color', text: 'Chân dài hơn', attach: false } })
    same((await agent('begin', origin + api, request.id)).code, 0)
    await updateCharacter(characterFolder(id, root), (p, f) => sample.expressions(p, f, bodyVRM(longer, { name: 'Chân dài hơn' })), { root })
    const done = await agent('complete', origin + api, request.id)
    same(done.code, 0, done.err)
    await p.reload()
    await ready(p)
    await p.evaluate((i) => window.__studio.choose(i), MINE)
    await p.waitForFunction((i) => window.__studio.characters.project.probe(i)?.version === 2 && window.__studio.characters.project.probe(i).loaded, MINE, { timeout: 30000 })
    const third = await shows(MINE)
    same(third.moments, first.moments, 'and on the next version')
    assert.ok(third.leg > first.leg * 1.2, `which has longer legs (${first.leg} m, ${third.leg} m)`)
    await p.close()
    say(`versions: the effect of frame 20 on legs of ${first.leg} m, ${second.leg} m and ${third.leg} m`)
  }
  same(errors, [])
} finally {
  await browser.close()
  await new Promise((r) => server.httpServer.close(r))
}
say('OK')
process.exit(0)
