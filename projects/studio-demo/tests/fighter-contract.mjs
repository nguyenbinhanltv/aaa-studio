// One fighter contract (Studio upgrade U4.6, packages/project-api/practice.ts), in Node through Vite's module loader:
// no build, no browser, no private model.
//   node projects/studio-demo/tests/fighter-contract.mjs
// Proves:
// 1. The stand-in (projects/studio-demo/content/practice/stand-in.ts) is a PracticeFighter: every member of the
//    contract and its data file; its speeds from its data (1.6 m/s walking, 4.5 running after 2 s), the clip names
//    the Studio reads ("Idle", "Walk", "Run", "Hurt" with a flinch that ends), every action but running refused with
//    its line, no clock in now().
// 2. The fighters of the Phòng tập are exactly the folders of content/practice/fighters/ with a data.ts and a
//    fighter.ts: studio/characters.ts fighters() lists each one from its data alone (id, name, command, weapon, help),
//    and no file outside a fighter's folder names its module, its data or its command (tests and docs aside).
// 3. Tạ Hồi Yến's module makes her fighter from her data file: held from a click, her three cuts strike with power
//    900, 1100 and 1800 (3800 in all), shred 8, 10, 18, hit-stop 0.05, 0.055, 0.08 and only the third heavy, in clip
//    order atk1, atk2, atk3 (a stand-in model and blade: the contact geometry is browser/practice.mjs's, with the VRM).
//    Each cut sounds its own row (the whoosh at 1.28, 1.28, 0.98) on its swing marker; Shift dashes with the dash's
//    sound, 0.7 s of cooldown and 0.34 s of i-frames, and gives way 31 frames in; a blow holds her 0.22 s.
// 4. Boss stats are defined once: Tacet Construct's name, its life (and half of it), its strike's damage and blow, what
//    a break takes, its hurt volume and the fighters' health appear only in their data files
//    (content/practice/tacet.data.ts, stand-in.data.ts, fighters/*/data.ts) across the fight's code (studio/arena/,
//    studio/characters.ts and scene.ts, content/practice/, runtime/combat/); fightState() starts from them; the boss's
//    strike clips (STRIKES) are the data's clock. A hit takes its power whatever Math.random() says (no random crit).
// 5. `party` is gone: no code, test or skill script reads it, window.__qa included.
// 6. The keys are the fighters' data: no fight code tests a fighter's key, no action map takes one of the fight's own
//    keys (FIGHT_KEYS) or one key twice, every sound is a slot of the registry. Through the real keyboard and mouse
//    handlers (arena/fight/input.ts) and press gate (skills.ts), every key does with the stand-in and with Tạ Hồi Yến
//    what it did before the map: E F R Space and a click refused, Q the Echo, Shift silent, the right button her dash.
// 7. A new fighter needs one data file and one module: in a copy of the project the fixture folder
//    (fixtures/fighters/ban-thu/ beside this file, two files) is added and nothing else is edited. It
//    type-checks, the Phòng tập lists it, its own action answers its own keys (G, and Q instead of the Echo) with its
//    data's power, sound and cooldown, its guard follows a held V, and the sound library names it.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createServer } from 'vite'
import '../../../tests/lib/tmp.mjs'

const ROOT = path.resolve(import.meta.dirname, '../../..')
const DEMO = path.join(ROOT, 'projects/studio-demo')
const FIGHTERS = path.join(DEMO, 'content/practice/fighters')
const report = {}
/** The files under a folder of the checkout. From the disk: Git does not list the package where it is installed from a
 *  repository of its own. */
const files = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
  const f = dir + '/' + e.name
  return e.isDirectory() ? (['node_modules', '.git'].includes(e.name) ? [] : files(f)) : e.isFile() ? [f] : []
})

// The few page calls the fight makes (notice() writes #notice), the events its input listens to and what vrms() reads;
// nothing else touches the page.
const events = () => {
  const on = {}
  return {
    addEventListener: (type, f) => void (on[type] ??= []).push(f),
    removeEventListener: (type, f) => void (on[type] = (on[type] ?? []).filter((x) => x !== f)),
    fire: (type, e) => [...(on[type] ?? [])].forEach((f) => f(e)),
  }
}
const els = {}
globalThis.document = {
  ...events(), documentElement: { lang: 'vi' }, pointerLockElement: null, exitPointerLock() {}, body: { classList: { toggle() {}, remove() {} } },
  getElementById: (id) => (els[id] ??= { id, textContent: '', style: { setProperty() {} }, click() {} }), querySelectorAll: () => [],
}
globalThis.window = events()
globalThis.location ??= { search: '' }

const open = (root) => createServer({ root, logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] } })
const server = await open(ROOT)
const load = (p) => server.ssrLoadModule(path.join(ROOT, p))
/** Every member a stand-in effect, light or camera kit is asked for: calls do nothing, properties lead on. */
const mute = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : mute()), set: () => true, apply: () => undefined })
let mounted = null
try {
  const T = await import('three')
  const CONTRACT = ['id', 'name', 'data', 'reset', 'hurt', 'press', 'tick', 'release', 'tip', 'base', 'head', 'speed', 'label', 'damage', 'total', 'now']
  const isFighter = (f) => CONTRACT.filter((k) => !(k in f))

  // ---- 1. The stand-in ----
  const { standIn } = await load('projects/studio-demo/content/practice/stand-in.ts')
  const { STAND_IN } = await load('projects/studio-demo/content/practice/stand-in.data.ts')
  const hero = new T.Group()
  const s = standIn(hero)
  assert.deepEqual(isFighter(s), [], 'the stand-in lacks contract members')
  assert(s.tip.isObject3D && s.base.isObject3D && s.head.isObject3D, 'the stand-in has no anchors')
  assert.equal(s.data, STAND_IN)
  assert.equal(s.name, 'Đấu thủ tạm')
  let running = false
  const input = { move: new T.Vector3(0, 0, 1), held: (action) => action === 'run' && running }
  const S = {}
  const step = (n, f = s) => { for (let i = 0; i < n; i++) f.tick(1 / 60, input, S, () => {}, () => {}) }
  step(120)
  const walk = { clip: s.now().name, speed: +s.speed.toFixed(3) }
  running = true
  step(120)
  const run = { clip: s.now().name, speed: +s.speed.toFixed(3) }
  input.move.set(0, 0, 0)
  running = false
  step(120)
  const idle = { clip: s.now().name, speed: s.speed, clock: 't' in s.now() || 'dur' in s.now() }
  s.hurt()
  const hurt = s.now().name
  step(30)
  const after = s.now().name
  const refusals = Object.keys(STAND_IN.actions).map((a) => { els.notice = undefined; return [a, s.press(a), document.getElementById('notice').textContent] })
  report.standIn = { walk, run, idle, hurt, after, refusals: refusals.map(([a, r, t]) => a + ':' + r + ':' + (t ? 'says' : '-')) }
  assert.deepEqual(walk, { clip: 'Walk', speed: STAND_IN.speeds.walk }, 'walking speed: ' + JSON.stringify(walk))
  assert.deepEqual(run, { clip: 'Run', speed: STAND_IN.speeds.run }, 'running speed: ' + JSON.stringify(run))
  assert.deepEqual(idle, { clip: 'Idle', speed: 0, clock: false })
  assert.equal(hurt, 'Hurt')
  assert.equal(after, 'Idle', 'the flinch never ends')
  for (const [a, r, text] of refusals) {
    assert.equal(r, 'no', a + ' was not refused')
    assert.equal(text, a === 'run' ? '' : STAND_IN.refused, a + ': ' + JSON.stringify(text))
  }
  assert(hero.position.z > 6, 'the stand-in did not travel: ' + hero.position.z)

  // ---- 2. The fighters are the folders ----
  const folders = fs.readdirSync(FIGHTERS, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()
  for (const f of folders) for (const file of ['data.ts', 'fighter.ts']) assert(fs.existsSync(path.join(FIGHTERS, f, file)), `fighters/${f} has no ${file}`)
  const { fighters, STRIKES } = await load('projects/studio-demo/studio/characters.ts')
  const listed = fighters()
  const datas = await Promise.all(folders.map(async (f) => (await load(`projects/studio-demo/content/practice/fighters/${f}/data.ts`)).data))
  report.fighters = listed.map((f) => f.id + ' ' + f.command)
  assert.deepEqual(listed.map((f) => f.id).sort(), datas.map((d) => d.id).sort(), 'fighters() is not the folders')
  for (const d of datas) {
    const e = listed.find((f) => f.id === d.id)
    assert.deepEqual({ id: e.id, name: e.name, command: e.command, weapon: e.weapon, help: e.help }, { id: d.id, name: d.name, ...d.pick }, d.id + ': its entry is not its data')
    assert.equal(typeof e.build, 'function')
  }
  // Nothing but the folder (and tests, docs) names a fighter's module, data or command.
  const code = []
  const walkDir = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', 'work', 'dist', '.git', 'vendor', 'public', 'tests', 'docs'].includes(e.name)) continue
      const p = path.join(dir, e.name)
      if (e.isDirectory()) walkDir(p)
      else if (/\.(ts|mjs|js|json)$/.test(e.name)) code.push(p)
    }
  }
  for (const top of ['apps', 'packages', 'projects', 'tools']) walkDir(path.join(ROOT, top))
  // A file's code without its comments: a comment may tell of a fighter, code may not reach it.
  const uncommented = (p) => fs.readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:"'\\])\/\/.*$/gm, '$1')
  const named = []
  for (const [f, d] of folders.map((f, i) => [f, datas[i]])) {
    const own = path.join(FIGHTERS, f) + path.sep
    const marks = [`fighters/${f}/`, `fighters/${f}"`, d.pick.command]
    for (const p of code) {
      if (p.startsWith(own)) continue
      const text = uncommented(p)
      for (const m of marks) if (text.includes(m)) named.push(path.relative(ROOT, p) + ' names ' + m)
    }
  }
  assert.deepEqual(named, [], 'a fighter is named outside its folder')

  // ---- 3. Tạ Hồi Yến from her data ----
  const yen = datas.find((d) => d.id === 'ta-hoi-yen')
  assert(yen, 'no Tạ Hồi Yến folder')
  const { fighter } = await load('projects/studio-demo/content/practice/fighters/ta-hoi-yen/fighter.ts')
  const { yenTakes } = await load('projects/studio-demo/content/characters/ta-hoi-yen-motion.ts')
  // A stand-in model: her sword lies along her facing at hip height, so every cut's contact finds the target.
  let given = 0
  const target = new T.Vector3(0, 0, 0.8)
  function makeYen() {
    const sword = new T.Group()
    const base = new T.Object3D(), tip = new T.Object3D()
    base.name = 'Socket_Weapon_Base'
    tip.name = 'Socket_Weapon_Tip'
    base.position.set(0, 1, 0)
    tip.position.set(0, 1, 1)
    sword.add(base, tip)
    const hero = new T.Group(), body = new T.Group()
    body.add(sword)
    hero.add(body)
    const player = { sword, head: new T.Object3D(), pose() {}, capture() {} }
    return { root: hero, yf: fighter({ hero, target, rig: { body, player, give: () => given++ }, data: yen }) }
  }
  const { root, yf } = makeYen()
  assert.deepEqual(isFighter(yf), [], 'her fighter lacks contract members')
  assert.equal(yf.data, yen)
  const fight = { life: 100000, stop: 0, invincible: 0, locked: false, cd: {} }
  const strikes = [], swings = []
  const strike = (power, shred, heavy, stop) => { strikes.push({ clip: yf.now().name, power, shred, heavy, stop }); fight.life -= power; fight.stop = Math.max(fight.stop, stop) }
  const heard = (s) => swings.push([yf.now().name, +yf.now().t.toFixed(4), s.sound, s.rate, s.gain, !!s.blade])
  let down = 'attack'
  const held = { move: new T.Vector3(), held: (action) => action === down }
  yf.reset()
  yf.press('attack')
  for (let i = 0; i < 600 && strikes.length < 3; i++) {
    root.updateMatrixWorld(true)
    if (fight.stop > 0) { fight.stop = Math.max(0, fight.stop - 1 / 60); continue }
    yf.tick(1 / 60, held, fight, strike, heard)
  }
  // The dash: its own sound as it starts, its cooldown and i-frames, a queued cut waits for its exit frame; then a blow.
  down = ''
  fight.life = 100000
  yf.reset()
  const cuts = swings.splice(0)
  yf.press('dash')
  yf.tick(1 / 60, held, fight, strike, heard)
  const dash = { clip: yf.now().name, sounds: swings.map((x) => [x[0], ...x.slice(2)]), cooldown: fight.cd.dash, invincible: fight.invincible }
  yf.press('attack')
  // The last time she was still dashing: the queued cut takes over on the next frame.
  let exit = 0
  for (let i = 0; yf.now().name === 'dash' && i < 100; i++) {
    exit = yf.now().t
    yf.tick(1 / 60, held, fight, strike, heard)
  }
  yf.hurt()
  let stunned = 0
  for (; yf.label === 'Trúng đòn' && stunned < 100; stunned++) yf.tick(1 / 60, held, fight, strike, () => {})
  report.dash = { ...dash, exitFrame: +(exit * 60).toFixed(2), stunFrames: stunned }
  const swung = (name) => yenTakes.find((c) => c.name === name).swings[0][0]
  assert.deepEqual(cuts.map((x) => [x[0], ...x.slice(2)]), [['atk1', 1.28], ['atk2', 1.28], ['atk3', 0.98]].map(([n, rate]) => [n, 'sfx_dodge_whoosh', rate, 0.72, true]), 'the cuts sound: ' + JSON.stringify(cuts))
  for (const x of cuts) assert(x[1] >= swung(x[0]) - 1e-4 && x[1] < swung(x[0]) + 1 / 60 + 1e-4, `${x[0]} sounds at ${x[1]} s, its swing starts at ${swung(x[0])}`)
  assert.deepEqual(dash, { clip: 'dash', sounds: [['dash', 'sfx_dodge_whoosh', 1.06, 0.84, false]], cooldown: 0.7, invincible: 0.34 }, 'the dash: ' + JSON.stringify(dash))
  assert(exit * 60 > 30.99 && exit * 60 < 32.01, 'the dash gives way at its frame 31: ' + JSON.stringify(report.dash))
  assert.equal(stunned, 14, 'a blow holds her 0.22 s (14 frames): ' + JSON.stringify(report.dash))
  yf.release()
  report.hoiYen = strikes.map((h) => [h.clip, h.power, h.shred, h.stop, h.heavy])
  assert.deepEqual(report.hoiYen, [['atk1', 900, 8, 0.05, false], ['atk2', 1100, 10, 0.055, false], ['atk3', 1800, 18, 0.08, true]], 'her cuts: ' + JSON.stringify(report.hoiYen))
  assert.equal(strikes.reduce((n, h) => n + h.power, 0), 3800)
  assert.equal(given, 1, 'release() did not give her body back')

  // ---- 4. Boss stats once ----
  const { TACET } = await load('projects/studio-demo/content/practice/tacet.data.ts')
  const { fightState } = await load('projects/studio-demo/runtime/combat/fightstate.ts')
  const fresh = fightState(TACET, STAND_IN.hp)
  assert.deepEqual([fresh.life, fresh.vib, fresh.hp], [TACET.life, TACET.stagger, STAND_IN.hp])
  const { warn, blow, end } = TACET.strike
  assert.deepEqual(STRIKES.map((c) => [c.name, c.dur, c.hits, c.swings]), ['Strike_Parry', 'Strike_Dodge'].map((n) => [n, end, [blow], [[warn, blow]]]))
  const numbers = [TACET.life, TACET.life / 2, TACET.strike.damage, TACET.strike.blow, TACET.brokenTaken, TACET.body.radius, TACET.body.high, STAND_IN.hp, ...datas.map((d) => d.hp)]
  const fightCode = code.filter((p) => /projects[\\/]studio-demo[\\/](studio[\\/](arena[\\/]|characters\.ts|scene\.ts)|content[\\/]practice[\\/]|runtime[\\/]combat[\\/])/.test(p) && !/data\.ts$/.test(p))
  const literal = new RegExp('(?<![\\w.])(' + [...new Set(numbers)].map((n) => String(n).replace(/^0\./, '0?.').replace('.', '\\.')).join('|') + ')(?![\\w.])|12,000|100,000|' + TACET.name)
  const repeats = []
  for (const p of fightCode) uncommented(p).split('\n').forEach((line, i) => { if (literal.test(line)) repeats.push(path.relative(ROOT, p) + ':' + (i + 1) + ' ' + line.trim()) })
  report.repeats = repeats.length
  assert.deepEqual(repeats, [], 'a boss or fighter number is written outside its data file')
  // A hit takes its power, times the break's: never more by chance.
  const { combat } = await load('projects/studio-demo/content/practice/combat.ts')
  const { combatAudio } = await load('projects/studio-demo/runtime/audio/combatAudioEngine.ts')
  const slots = []
  combatAudio.unlock = () => {}
  combatAudio.play = (slot) => (slots.push(slot), { stop() {} })
  const v = () => new T.Vector3()
  const ring = { S: fresh, impact: v(), target: v(), bladeDir: v(), tmp: v(), pos: v(), push: { x: 0, y: 0 }, spray() {}, screen: (_, out) => out, jolt() {}, knock() {}, distance: () => 1, fx: mute(), kit: mute() }
  const { hit } = combat(ring)
  const random = Math.random
  const taken = [0, 0.1, 0.99].map((r) => {
    Math.random = () => r
    fresh.life = TACET.life
    fresh.vib = TACET.stagger
    hit(900, 8)
    return TACET.life - fresh.life
  })
  Math.random = random
  report.random = { taken, sounds: [...new Set(slots)] }
  assert.deepEqual(report.random, { taken: [900, 900, 900], sounds: ['sfx_hit_light'] }, 'a hit depends on chance: ' + JSON.stringify(report.random))

  // ---- 5. No party ----
  const readers = [...code, ...['tests', '.agents', 'projects/studio-demo/tests'].flatMap(files).filter((f) => /\.(ts|mjs|js)$/.test(f)).map((f) => path.join(ROOT, f))]
  const party = readers.filter((p) => p !== import.meta.filename && /\.party\b|\bget party\b/.test(uncommented(p)))
  assert.deepEqual(party.map((p) => path.relative(ROOT, p)), [], 'something still reads party')

  // ---- 6. The keys are data ----
  const { rowOf } = await load('projects/studio-demo/content/audio/registry.ts')
  const { FIGHT_KEYS } = await load('projects/studio-demo/studio/arena/fight/flags.ts')
  const keyed = fightCode.filter((p) => /["'](Key[EQFR]|KeyG|Space|MouseLeft|MouseRight)["']/.test(uncommented(p)))
  assert.deepEqual(keyed.map((p) => path.basename(p)).sort(), ['frame.ts', 'input.ts'], 'fight code tests a fighter\'s key')
  const inputCode = uncommented(path.join(DEMO, 'studio/arena/fight/input.ts'))
  assert(!/["'](Key[EQFR]|KeyG)["']/.test(inputCode) && !/press\(["']/.test(inputCode), 'input.ts names a fighter\'s key or action')
  function sound(d) {
    const keys = Object.values(d.actions).flatMap((a) => a.keys)
    assert.deepEqual(keys.filter((k) => FIGHT_KEYS.includes(k)), [], d.id + ' takes a key of the fight\'s own')
    assert.equal(new Set(keys).size, keys.length, d.id + ' gives one key to two actions')
    assert(d.actions.attack, d.id + ' has no "attack": the hit-stop check has nothing to press')
    for (const row of [...Object.values(d.actions), ...Object.values(d.moves)]) if (row.sound) assert(rowOf(row.sound.sound)?.source === 'slot' && row.sound.label, d.id + ': ' + JSON.stringify(row.sound))
  }
  for (const d of [STAND_IN, ...datas]) sound(d)

  /** The fight's input and press gate around one fighter, as fight/runtime.ts wires them; act() presses and lets go of
   *  a key or button, runs a frame and says what came of it. */
  async function arena(from, f, heroOf, at) {
    const { fightInput } = await from('projects/studio-demo/studio/arena/fight/input.ts')
    const { isHeld } = await from('projects/studio-demo/studio/arena/fight/flags.ts')
    const { skills } = await from('projects/studio-demo/content/practice/skills.ts')
    const { combatAudio } = await from('projects/studio-demo/runtime/audio/combatAudioEngine.ts')
    combatAudio.unlock = () => {}
    combatAudio.play = () => ({ stop() {} })
    const state = fightState(TACET, f.data.hp)
    const uniform = { value: { set() {} } }
    const { attempt } = skills({ S: state, fx: mute(), hero: heroOf, pos: heroOf.position, target: at, phantom: new T.Group(), spectre: { tint: uniform, edge: uniform, fade: uniform }, right: v(), forward: v(), a: v(), b: v(), tmp: v(), vfx: mute(), kit: mute(), fighter: () => f, hit() {}, jolt() {} })
    const pressed = [], blows = [], rows = []
    const canvas = { style: {}, setPointerCapture() {} }
    const fightKeys = fightInput({ canvas, S: state, rig: { yaw: 0, pitch: 0 }, fighter: () => f, press: (a) => pressed.push(a + ':' + attempt(a)), toggleTest: null, reset: () => pressed.push('reset') })
    fightKeys.attach()
    const asked = { move: v(), held: (action) => isHeld(f.data.actions[action]) }
    const frame = (dt = 1 / 60) => {
      for (const k in state.cd) state.cd[k] = Math.max(0, state.cd[k] - dt)
      heroOf.updateMatrixWorld(true)
      f.tick(dt, asked, state, (power, shred, heavy, stop) => blows.push([power, shred, heavy, stop]), (s) => s && rows.push(s))
    }
    const event = (code, repeat = false) => ({ code, key: /^Shift/.test(code) ? 'Shift' : code, repeat, preventDefault() {} })
    const BUTTON = { MouseLeft: 0, MouseRight: 2 }
    const downs = (k) => (k in BUTTON ? canvas.onpointerdown({ button: BUTTON[k], pointerId: 1, preventDefault() {} }) : window.fire('keydown', event(k)))
    const ups = (k) => (k in BUTTON ? canvas.onpointerup({ button: BUTTON[k] }) : window.fire('keyup', event(k)))
    const act = (k) => {
      document.getElementById('notice').textContent = ''
      downs(k)
      frame()
      ups(k)
      return { pressed: pressed.splice(0).join(), says: document.getElementById('notice').textContent, clip: f.now().name, blows: blows.splice(0), sounds: rows.splice(0).map((s) => s.label) }
    }
    return { state, act, downs, ups, frame, asked, end: () => fightKeys.detach() }
  }
  const s2 = standIn(new T.Group())
  const a1 = await arena(load, s2, new T.Group(), v())
  const standInKeys = Object.fromEntries(['MouseLeft', 'KeyE', 'KeyF', 'KeyR', 'Space', 'KeyQ', 'ShiftLeft', 'ShiftRight', 'MouseRight', 'KeyG', 'KeyX'].map((k) => { const r = a1.act(k); return [k, r.pressed + (r.says ? ' says' : '')] }))
  const echo = { out: a1.state.echoTime > 0, cooldown: a1.state.cd.echo > 8.8 }
  a1.downs('ShiftRight')
  const holding = a1.asked.held('run')
  a1.ups('ShiftRight')
  report.standInKeys = { ...standInKeys, echo, run: [holding, a1.asked.held('run')] }
  a1.end()
  assert.deepEqual(report.standInKeys, {
    MouseLeft: 'attack:no says', KeyE: 'skill:no says', KeyF: 'skill:no says', KeyR: 'skill:no says', Space: 'jump:no says', KeyQ: 'echo:ok',
    ShiftLeft: 'run:no', ShiftRight: 'run:no', MouseRight: '', KeyG: '', KeyX: 'reset', echo: { out: true, cooldown: true }, run: [true, false],
  }, 'the stand-in\'s keys')
  const yenKeys = {}
  for (const k of ['MouseLeft', 'ShiftLeft', 'ShiftRight', 'MouseRight', 'KeyE', 'KeyQ', 'KeyF', 'KeyR', 'Space']) {
    const { root: hero2, yf: y } = makeYen()
    y.reset()
    const a = await arena(load, y, hero2, target)
    const r = a.act(k)
    yenKeys[k] = [r.pressed, r.clip, r.says].join(' ').trim()
    a.end()
  }
  report.hoiYenKeys = yenKeys
  assert.deepEqual(yenKeys, { MouseLeft: 'attack:ok atk1', ShiftLeft: 'dash:ok dash', ShiftRight: 'dash:ok dash', MouseRight: 'dash:ok dash', KeyE: 'idle', KeyQ: 'idle', KeyF: 'idle', KeyR: 'idle', Space: 'idle' }, 'Tạ Hồi Yến\'s keys')

  // ---- 7. A new fighter: one data file, one module ----
  const FIXTURE = path.join(import.meta.dirname, 'fixtures/fighters/ban-thu')
  assert.deepEqual(fs.readdirSync(FIXTURE).sort(), ['data.ts', 'fighter.ts'], 'the fixture is more than a data file and a module')
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'fighter-contract-'))
  mounted = { copy }
  for (const f of ['packages', 'projects/studio-demo'].flatMap(files)) {
    if (/\/(pipelines|tests)\//.test(f)) continue
    fs.mkdirSync(path.dirname(path.join(copy, f)), { recursive: true })
    fs.copyFileSync(path.join(ROOT, f), path.join(copy, f))
  }
  fs.symlinkSync(fs.realpathSync(path.join(ROOT, 'node_modules')), path.join(copy, 'node_modules'), 'junction')
  const home = path.join(copy, 'projects/studio-demo/content/practice/fighters/ban-thu')
  fs.cpSync(FIXTURE, home, { recursive: true })
  {
    const ts = (await import('typescript')).default
    const { compilerOptions } = JSON.parse(fs.readFileSync(path.join(ROOT, 'tsconfig.json'), 'utf8'))
    const program = ts.createProgram(['data.ts', 'fighter.ts'].map((f) => path.join(home, f)), ts.convertCompilerOptionsFromJson(compilerOptions, copy).options)
    const wrong = ts.getPreEmitDiagnostics(program).map((d) => (d.file ? path.basename(d.file.fileName) + ': ' : '') + ts.flattenDiagnosticMessageText(d.messageText, ' '))
    assert.deepEqual(wrong, [], 'the fixture fighter does not type-check')
  }
  const other = (mounted.server = await open(copy))
  const from = (p) => other.ssrLoadModule(path.join(copy, p))
  const room = (await from('projects/studio-demo/studio/characters.ts')).fighters()
  const entry = room.find((f) => f.id === 'ban-thu')
  assert.deepEqual(room.map((f) => f.id).sort(), [...datas.map((d) => d.id), 'ban-thu'].sort(), 'the Phòng tập does not list the new fighter')
  const { data: fresher } = await from('projects/studio-demo/content/practice/fighters/ban-thu/data.ts')
  sound(fresher)
  assert.deepEqual([entry.name, entry.command, entry.weapon, entry.help], [fresher.name, ...Object.values(fresher.pick)])
  const stage = new T.Group(), lent = new T.Group(), foe = new T.Vector3(0, 0, 2)
  let back = 0
  const one = (await entry.build())(stage, foe, { body: lent, player: {}, give: () => back++ })
  assert.deepEqual(isFighter(one), [], 'the new fighter lacks contract members')
  assert.equal(lent.parent, stage, 'its lent body is not under the fighter\'s root')
  const ring2 = await arena(from, one, stage, foe)
  const played = { click: ring2.act('MouseLeft'), surge: ring2.act('KeyG') }
  const cooling = +ring2.state.cd.surge.toFixed(3)
  played.again = ring2.act('KeyG')
  ring2.state.cd.surge = 0
  played.q = ring2.act('KeyQ')
  const noEcho = ring2.state.echoTime === 0
  played.e = ring2.act('KeyE')
  ring2.downs('KeyV')
  ring2.frame()
  const guard = [one.now().name]
  ring2.ups('KeyV')
  ring2.frame()
  guard.push(one.now().name)
  ring2.end()
  one.release()
  const { jab, surge } = fresher.moves
  report.newFighter = { ...Object.fromEntries(Object.entries(played).map(([k, r]) => [k, [r.pressed, r.blows.flat().join(' '), r.sounds.join()].join(' ').trim()])), cooling, guard, total: one.total }
  assert.deepEqual(played.click, { pressed: 'attack:ok', says: '', clip: 'jab', blows: [[jab.power, jab.shred, false, jab.stop]], sounds: ['Đấm'] })
  assert.deepEqual(played.surge, { pressed: 'surge:ok', says: '', clip: 'surge', blows: [[surge.power, surge.shred, true, surge.stop]], sounds: ['Xung kích'] }, 'its own action on its own key')
  assert.equal(cooling, fresher.actions.surge.cooldown)
  assert.deepEqual(played.again.blows, [], 'its cooldown does not hold')
  assert(played.q.blows.length === 1 && noEcho, 'Q is not its own: ' + JSON.stringify(played.q))
  assert.deepEqual([played.e.pressed, played.e.blows.length], ['', 0], 'a key it does not name does something')
  assert.deepEqual(guard, ['guard', 'stand'], 'its guard does not follow the held key')
  assert.equal(back, 1)
  // The sound library says who plays its sounds.
  const { fighterUses } = await from('projects/studio-demo/studio/audio/catalogue.ts')
  const uses = fighterUses({ 'x/data.ts': fresher, 'y/data.ts': yen })
  assert.deepEqual(uses.get('sfx_quick_swap_burst'), [{ who: 'Bản thử', move: 'Xung kích', file: 'x/data.ts' }])
  assert.deepEqual(uses.get('sfx_dodge_whoosh').map((u) => u.who + ' ' + u.move), ['Bản thử Đấm', ...['Lướt né trong Phòng tập', 'Nhát chém', 'Nhát chém nặng'].map((m) => yen.name + ' ' + m)])

  console.log(JSON.stringify(report))
  console.log('fighter-contract: ok')
} finally {
  await server.close()
  await mounted?.server?.close()
  if (mounted) {
    // The link to node_modules first, so deleting the copy never reaches into the checkout.
    const link = path.join(mounted.copy, 'node_modules')
    if (fs.lstatSync(link, { throwIfNoEntry: false })) fs.unlinkSync(link)
    fs.rmSync(mounted.copy, { recursive: true, force: true, maxRetries: 5 })
  }
}
