// The render-hook registry (Studio upgrade U4.1, apps/studio/renderhooks.ts).
//   node tests/studio-render-hooks.mjs              in Node with three: no build or browser
//   node tests/studio-render-hooks.mjs <buildDir>   the same, then the Studio page headless and muted
// Proves:
//   static    no file under apps/, packages/ or projects/ but the registry assigns, reads or wraps a scene's
//             onBeforeRender or onAfterRender; the per-object hooks that remain (a mesh's) are each listed below with
//             their file, and a planted `scene.onBeforeRender = ...` is caught
//   order     hooks registered in any order run in the declared order (ORDER), phase by phase; the declared order is
//             the order the old chains ran in, worked out by building those chains again as they were on main before
//             U4.1 (each module wrapping the hook before it, in the Studio's construction order, the inspector and the
//             move layers running their own part first)
//   registry  several hooks under one id run in the order added; a hook may remove itself or the next one while the
//             frame runs; quiet() silences every hook (the arena warm-up); an undeclared id throws; a hook the scene
//             had before keeps running at scene.prior; each scene has its own registry; dispose() gives the scene its
//             callbacks back and later adds do nothing
//   page      on the Studio page the scene's two callbacks are still the registry's after the first item is on stage,
//             the Studio's hooks are registered under their ids, and the hooks run in ORDER
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as T from 'three'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const { ORDER, renderHooks } = await import('../apps/studio/renderhooks.ts')
const ids = (when) => ORDER[when].map(([, id]) => id)

// ---- static ------------------------------------------------------------------------------------------------------
// Per-object hooks (a mesh's own onBeforeRender, which three calls for that mesh alone): file → the objects allowed.
const OBJECT_HOOKS = {
  'apps/studio/stagekit/floor.ts': ['ground'], // the floor disc takes the look of the scene that draws it (UX14)
  'apps/studio/stagekit/look.ts': ['sweep', 'disc'], // the stage's tone, per material
  'projects/studio-demo/content/effects/hiyuki-combat/effects.mjs': ['ring'], // a ring that faces the camera
  'projects/studio-demo/content/effects/hiyuki-water/water.mjs': ['mist'], // mist that reads the renderer's size
  'projects/studio-demo/pipelines/hiyuki-student10/review-r1.mjs': ['shoe'], // an offline review script
  'projects/studio-demo/studio/avatar.ts': ['floor'], // a one-shot hook on the VRM disc
}
const SKIP = new Set(['node_modules', 'dist', 'work'])
function* files(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue
    const p = path.join(dir, e.name)
    if (e.isDirectory()) yield* files(p)
    else if (/\.(ts|tsx|js|mjs)$/.test(e.name)) yield p
  }
}
/** Code occurrences (comments left out) of onBeforeRender or onAfterRender that are not an allowed object's. */
function offences(rel, text) {
  const allowed = OBJECT_HOOKS[rel] ?? []
  const out = []
  let block = false
  text.split(/\r?\n/).forEach((line, i) => {
    let code = line
    if (block) {
      const end = code.indexOf('*/')
      if (end < 0) return
      code = code.slice(end + 2)
      block = false
    }
    code = code.replace(/\/\*.*?\*\//g, '')
    const open = code.indexOf('/*')
    if (open >= 0) (block = true), (code = code.slice(0, open))
    code = code.replace(/(^|[^:'"`])\/\/.*$/, '$1')
    for (const m of code.matchAll(/(\b[\w$]+\s*\.\s*)?on(Before|After)Render\b/g)) {
      const target = m[1]?.replace(/\s*\.\s*$/, '')
      if (target && allowed.includes(target)) continue
      out.push(`${rel}:${i + 1}: ${line.trim().slice(0, 120)}`)
    }
  })
  return out
}
{
  const found = [],
    seen = new Set()
  // test:studio runs with no projects/ installed: a missing folder is skipped, with its listed files.
  const tops = ['apps', 'packages', 'projects'].filter((top) => fs.existsSync(path.join(root, top)))
  for (const top of tops)
    for (const p of files(path.join(root, top))) {
      const rel = path.relative(root, p).split(path.sep).join('/')
      if (rel === 'apps/studio/renderhooks.ts') continue
      const text = fs.readFileSync(p, 'utf8')
      if (OBJECT_HOOKS[rel]) seen.add(rel)
      found.push(...offences(rel, text))
    }
  assert.deepEqual(found, [], 'scene render callbacks assigned or wrapped outside apps/studio/renderhooks.ts')
  // The list is not stale, and the scan is not blind.
  const listed = Object.keys(OBJECT_HOOKS).filter((rel) => tops.includes(rel.split('/')[0]))
  assert.deepEqual([...seen].sort(), listed.sort(), 'a listed object hook file is gone: update OBJECT_HOOKS')
  assert.equal(offences('apps/studio/x.ts', 'const was = scene.onBeforeRender;\nscene.onBeforeRender = function () { was() }').length, 2)
  assert.equal(offences('apps/studio/x.ts', '  host.scene.onAfterRender = () => {}').length, 1)
  assert.equal(offences('apps/studio/x.ts', '// scene.onBeforeRender = f\n/* scene.onAfterRender */').length, 0)
  assert.equal(offences('apps/studio/stagekit/look.ts', 'sweep.onBeforeRender = tone(m)').length, 0)
  console.log('static: no scene render callback outside the registry in ' + tops.join(', ') + ';', listed.length, 'object-hook files listed')
}

// ---- order -------------------------------------------------------------------------------------------------------
const r = /** @type {any} */ ({}),
  cam = new T.PerspectiveCamera()
const draw = (scene) => {
  scene.onBeforeRender(r, scene, cam, null)
  scene.onAfterRender(r, scene, cam)
}
{
  // Registered in a shuffled order, run in ORDER.
  const scene = new T.Scene(),
    hooks = renderHooks(scene),
    ran = []
  const all = [...ids('before').map((id) => ['before', id]), ...ids('after').map((id) => ['after', id])].filter(([, id]) => id !== 'scene.prior')
  for (let i = all.length - 1; i > 0; i--) {
    const j = (i * 7 + 3) % (i + 1)
    ;[all[i], all[j]] = [all[j], all[i]]
  }
  for (const [when, id] of all) hooks[when](id, () => ran.push(when + ':' + id))
  draw(scene)
  const want = [...ids('before').map((id) => 'before:' + id), ...ids('after').map((id) => 'after:' + id)].filter((s) => !s.endsWith('scene.prior'))
  assert.deepEqual(ran, want, 'hooks run in the declared order')
  // Phases are contiguous and in their order.
  const PHASES = { before: ['pose', 'afterPose', 'overlay'], after: ['close', 'overlay', 'measure'] }
  for (const when of ['before', 'after']) {
    const ph = ORDER[when].map(([p]) => PHASES[when].indexOf(p))
    assert(ph.every((x, i) => x >= 0 && (i === 0 || x >= ph[i - 1])), when + ': phases out of order ' + ph)
  }
  assert.equal(new Set(ids('before')).size, ids('before').length)
  assert.equal(new Set(ids('after')).size, ids('after').length)
}
{
  // The chains as main built them before U4.1 (57c1daf): construction order in apps/studio/studio.ts mount(), each
  // module wrapping the scene's hook before it. `first`: the module ran its own part before calling the old hook.
  const OLD = [
    ['local.device'], // characters/local.ts, studio.ts localStand()
    ['arenas.device', 'arenas.count'], // arenas/index.ts, studioStage()
    ['proportion.gizmo', 'proportion.views'], // avatar/steps/proportion.ts, avatarWorkshop()
    [null, 'perf.sample'], // studioPerf()
    ['rig.hold'], // studioRig()
    ['motion.sample'], // studioMotion()
    ['shader.hold'], // studioShaderLab()
    [null, 'measure.read'], // studioMeasure()
    ['inspect.attach', null, 'first'], // studioInspect(): pose first, then the old chain
    ['layers.hide', 'layers.show', 'after-first'], // skillLayers(): shows again first, then the old chain
    [null, 'qa.read'], // studioQa()
    ['vfx.place'], // vfx/place.ts, on the first placed effect
  ]
  const scene = new T.Scene(),
    ran = []
  scene.onBeforeRender = () => ran.push('before:scene.prior')
  scene.onAfterRender = () => ran.push('after:scene.prior')
  for (const [b, a, how] of OLD) {
    if (b) {
      const was = scene.onBeforeRender
      scene.onBeforeRender = how === 'first' ? (...x) => (ran.push('before:' + b), was(...x)) : (...x) => (was(...x), ran.push('before:' + b))
    }
    if (a) {
      const was = scene.onAfterRender
      scene.onAfterRender = how === 'after-first' ? (...x) => (ran.push('after:' + a), was(...x)) : (...x) => (was(...x), ran.push('after:' + a))
    }
  }
  draw(scene)
  // Not in those chains: a room's own scene, and what came after U4.1 (a film's, apps/studio/video/record.ts; the other
  // version of a clip, versions/ghost.ts).
  const LATER = ['after:perf.room', 'before:film.hide', 'after:film.show', 'after:film.hear', 'before:versions.draw', 'after:versions.back']
  const declared = [...ids('before').map((id) => 'before:' + id), ...ids('after').map((id) => 'after:' + id)].filter((s) => !LATER.includes(s))
  assert.deepEqual(ran, declared, 'the declared order is the old chains’ order')
  console.log('order: declared order = the old chains’ order (' + ran.length + ' hooks); registered shuffled, run declared')
}

// ---- registry ----------------------------------------------------------------------------------------------------
{
  const scene = new T.Scene(),
    hooks = renderHooks(scene),
    ran = []
  assert.equal(renderHooks(scene), hooks, 'one registry per scene')
  const offA = hooks.before('vfx.place', () => ran.push('a'))
  let offB = null
  offB = hooks.before('vfx.place', () => (ran.push('b'), offB()))
  hooks.before('vfx.place', () => ran.push('c'))
  draw(scene)
  assert.deepEqual(ran, ['a', 'b', 'c'], 'several under one id, in the order added; removing itself mid-frame skips nothing')
  ran.length = 0
  draw(scene)
  assert.deepEqual(ran, ['a', 'c'])
  // Removing a later hook while the frame runs: it does not run in this frame, nor after; the rest still run.
  ran.length = 0
  let offE = null
  const offD = hooks.before('shader.hold', () => (ran.push('d'), offE?.()))
  offE = hooks.before('layers.hide', () => ran.push('e'))
  draw(scene)
  assert.deepEqual(ran, ['d', 'a', 'c'])
  ran.length = 0
  draw(scene)
  assert.deepEqual(ran, ['d', 'a', 'c'])
  offA()
  offD()
  ran.length = 0
  // quiet(): nothing runs, its value comes back, hooks run again after (and after a throw).
  hooks.after('qa.read', () => ran.push('q'))
  assert.equal(hooks.quiet(() => (draw(scene), 7)), 7)
  assert.deepEqual(ran, [])
  assert.throws(() => hooks.quiet(() => { throw new Error('x') }))
  draw(scene)
  assert.deepEqual(ran, ['c', 'q'])
  assert.throws(() => hooks.before('nope', () => {}), /not declared/)
  assert.throws(() => hooks.after('rig.hold', () => {}), /not declared/)
  assert.equal(hooks.intact(), true)
  const rows = hooks.rows()
  assert.deepEqual(rows.map((x) => x.id), [...ids('before'), ...ids('after')])
  assert.equal(rows.find((x) => x.id === 'vfx.place').count, 1)
}
{
  // A hook the scene had keeps its place; dispose() puts it back; adds after do nothing; scenes are apart.
  const scene = new T.Scene(),
    other = new T.Scene(),
    ran = []
  const prior = () => ran.push('prior')
  scene.onBeforeRender = prior
  const hooks = renderHooks(scene)
  hooks.before('inspect.attach', () => ran.push('pose'))
  hooks.before('local.device', () => ran.push('device'))
  renderHooks(other).after('perf.room', () => ran.push('room'))
  draw(scene)
  assert.deepEqual(ran, ['pose', 'prior', 'device'])
  ran.length = 0
  draw(other)
  assert.deepEqual(ran, ['room'])
  // Assigned over: intact() says so.
  const theirs = scene.onAfterRender
  scene.onAfterRender = () => {}
  assert.equal(hooks.intact(), false)
  scene.onAfterRender = theirs
  assert.equal(hooks.intact(), true)
  hooks.dispose()
  assert.equal(scene.onBeforeRender, prior)
  assert.equal(scene.onAfterRender, T.Object3D.prototype.onAfterRender)
  assert.equal(hooks.intact(), false)
  ran.length = 0
  hooks.before('rig.hold', () => ran.push('late'))()
  draw(scene)
  assert.deepEqual(ran, ['prior'])
  console.log('registry: ids, removal mid-frame, quiet, prior, per scene, dispose')
}

// ---- page --------------------------------------------------------------------------------------------------------
const outDir = process.argv[2]
if (outDir) {
  const { launch } = await import('./lib/studio-page.mjs')
  const { demoURL } = await import('./lib/demo-url.mjs')
  const { preview } = await import('vite')
  const server = await preview({ build: { outDir: path.resolve(outDir) }, preview: { host: '127.0.0.1', port: 14271 } })
  const browser = await launch()
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(demoURL(server.resolvedUrls.local[0] + 'studio'))
    await page.waitForSelector('canvas[data-ready]', { timeout: 90000 })
    await page.waitForFunction(() => window.__studio?.ready, null, { timeout: 60000 })
    await page.waitForTimeout(1500)
    const got = await page.evaluate(() => window.__studio.renderHooks())
    assert.equal(got.intact, true, 'the scene callbacks are the registry’s')
    assert.deepEqual(got.rows.map((x) => x.when + ':' + x.id), [...ids('before').map((id) => 'before:' + id), ...ids('after').map((id) => 'after:' + id)])
    const count = Object.fromEntries(got.rows.map((x) => [x.when + ':' + x.id, x.count]))
    const STUDIO = ['before:inspect.attach', 'before:local.device', 'before:arenas.device', 'before:proportion.gizmo', 'before:rig.hold', 'before:motion.sample', 'before:shader.hold', 'before:layers.hide',
      'after:layers.show', 'after:arenas.count', 'after:proportion.views', 'after:perf.sample', 'after:measure.read', 'after:qa.read']
    for (const k of STUDIO) assert.equal(count[k], 1, k + ' registered once: ' + count[k])
    assert.equal(count['before:scene.prior'], 0, 'the project stage had no scene hook of its own')
    assert.equal(count['after:perf.room'], 0, 'perf.room is on a room’s scene, not the stage’s')
    assert.deepEqual(errors, [], 'page errors')
    console.log('page: intact, ' + STUDIO.length + ' Studio hooks registered once each, in ORDER')
  } finally {
    await browser.close()
    await server.httpServer.close()
  }
}
console.log('studio-render-hooks: ok')
