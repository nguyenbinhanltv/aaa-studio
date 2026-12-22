// One fighter contract (Studio upgrade U4.6, packages/project-api/practice.ts), in Node through Vite's module loader:
// no build, no browser, no private model.
//   node tests/fighter-contract.mjs
// Proves:
// 1. The stand-in (projects/studio-demo/content/practice/stand-in.ts) is a PracticeFighter: every member of the
//    contract and its data file; its speeds from its data (1.6 m/s walking, 4.5 running after 2 s), the clip names
//    the Studio reads ("Idle", "Walk", "Run", "Hurt" with a flinch that ends), every press but Shift refused with its
//    line, no clock in now().
// 2. The fighters of the Phòng tập are exactly the folders of content/practice/fighters/ with a data.ts and a
//    fighter.ts: studio/characters.ts fighters() lists each one from its data alone (id, name, command, weapon, help),
//    and no file outside a fighter's folder names its module, its data or its command (tests and docs aside).
// 3. Tạ Hồi Yến's module makes her fighter from her data file: held from a click, her three cuts strike with power
//    900, 1100 and 1800 (3800 in all), shred 8, 10, 18, hit-stop 0.05, 0.055, 0.08 and only the third heavy, in clip
//    order atk1, atk2, atk3 (a stand-in model and blade: the contact geometry is tests/practice.mjs's, with the VRM).
// 4. Boss stats are defined once: Tacet Construct's life (and half of it), its strike's damage and the fighters'
//    health appear as numbers only in their data files (content/practice/tacet.data.ts, stand-in.data.ts,
//    fighters/*/data.ts) across the fight's code (studio/arena/, studio/characters.ts and scene.ts, content/practice/,
//    runtime/combat/); fightState() starts from them; the boss's strike clips (STRIKES) are the data's clock.
// 5. `party` is gone from the fight's code: only window.__qa keeps the name (arena/qa.ts), as a getter of the fighter.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DEMO = path.join(ROOT, 'projects/studio-demo')
const FIGHTERS = path.join(DEMO, 'content/practice/fighters')
const report = {}

// The few page calls the fight makes (notice() writes #notice) and what vrms() reads; nothing else touches the page.
const els = {}
globalThis.document = { getElementById: (id) => (els[id] ??= { id, textContent: '', style: { setProperty() {} } }), querySelectorAll: () => [] }
globalThis.location ??= { search: '' }

const server = await createServer({ root: ROOT, logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] } })
const load = (p) => server.ssrLoadModule(path.join(ROOT, p))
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
  const input = { move: new T.Vector3(0, 0, 1), held: false, sprint: false }
  const S = {}
  const step = (n, f = s) => { for (let i = 0; i < n; i++) f.tick(1 / 60, input, S, () => {}, () => {}) }
  step(120)
  const walk = { clip: s.now().name, speed: +s.speed.toFixed(3) }
  input.sprint = true
  step(120)
  const run = { clip: s.now().name, speed: +s.speed.toFixed(3) }
  input.move.set(0, 0, 0)
  input.sprint = false
  step(120)
  const idle = { clip: s.now().name, speed: s.speed, clock: 't' in s.now() || 'dur' in s.now() }
  s.hurt()
  const hurt = s.now().name
  step(30)
  const after = s.now().name
  const refusals = ['attack', 'E', 'Q', 'F', 'R', 'jump', 'Shift'].map((a) => { els.notice = undefined; return [a, s.press(a), document.getElementById('notice').textContent] })
  report.standIn = { walk, run, idle, hurt, after, refusals: refusals.map(([a, r, t]) => a + ':' + r + ':' + (t ? 'says' : '-')) }
  assert.deepEqual(walk, { clip: 'Walk', speed: STAND_IN.speeds.walk }, 'walking speed: ' + JSON.stringify(walk))
  assert.deepEqual(run, { clip: 'Run', speed: STAND_IN.speeds.run }, 'running speed: ' + JSON.stringify(run))
  assert.deepEqual(idle, { clip: 'Idle', speed: 0, clock: false })
  assert.equal(hurt, 'Hurt')
  assert.equal(after, 'Idle', 'the flinch never ends')
  for (const [a, r, text] of refusals) {
    assert.equal(r, 'no', a + ' was not refused')
    assert.equal(text, a === 'Shift' ? '' : STAND_IN.refused, a + ': ' + JSON.stringify(text))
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
  // A stand-in model: her sword lies along her facing at hip height, so every cut's contact finds the target.
  const sword = new T.Group()
  const base = new T.Object3D(), tip = new T.Object3D()
  base.name = 'Socket_Weapon_Base'
  tip.name = 'Socket_Weapon_Tip'
  base.position.set(0, 1, 0)
  tip.position.set(0, 1, 1)
  sword.add(base, tip)
  const root = new T.Group(), body = new T.Group()
  body.add(sword)
  root.add(body)
  let given = 0
  const player = { sword, head: new T.Object3D(), pose() {}, capture() {} }
  const target = new T.Vector3(0, 0, 0.8)
  const yf = fighter({ hero: root, target, rig: { body, player, give: () => given++ }, data: yen })
  assert.deepEqual(isFighter(yf), [], 'her fighter lacks contract members')
  assert.equal(yf.data, yen)
  const fight = { life: 100000, stop: 0, invincible: 0, locked: false, cd: { Shift: 0, E: 0, Q: 0, F: 0, R: 0 } }
  const strikes = []
  const strike = (power, shred, heavy, stop) => { strikes.push({ clip: yf.now().name, power, shred, heavy, stop }); fight.life -= power; fight.stop = Math.max(fight.stop, stop) }
  const held = { move: new T.Vector3(), held: true, sprint: false }
  yf.reset()
  yf.press('attack')
  for (let i = 0; i < 600 && strikes.length < 3; i++) {
    root.updateMatrixWorld(true)
    if (fight.stop > 0) { fight.stop = Math.max(0, fight.stop - 1 / 60); continue }
    yf.tick(1 / 60, held, fight, strike, () => {})
  }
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
  const numbers = [TACET.life, TACET.life / 2, TACET.strike.damage, STAND_IN.hp, ...datas.map((d) => d.hp)]
  const fightCode = code.filter((p) => /projects[\\/]studio-demo[\\/](studio[\\/](arena[\\/]|characters\.ts|scene\.ts)|content[\\/]practice[\\/]|runtime[\\/]combat[\\/])/.test(p) && !/data\.ts$/.test(p))
  const literal = new RegExp('(?<![\\w.])(' + [...new Set(numbers)].join('|') + ')(?![\\w.])|12,000|100,000')
  const repeats = []
  for (const p of fightCode) uncommented(p).split('\n').forEach((line, i) => { if (literal.test(line)) repeats.push(path.relative(ROOT, p) + ':' + (i + 1) + ' ' + line.trim()) })
  report.repeats = repeats.length
  assert.deepEqual(repeats, [], 'a boss or fighter number is written outside its data file')

  // ---- 5. No party ----
  const party = fightCode.filter((p) => /\bparty\b/.test(uncommented(p)))
  assert.deepEqual(party.map((p) => path.relative(ROOT, p).replaceAll('\\', '/')), ['projects/studio-demo/studio/arena/qa.ts'], 'party is still in the fight code')

  console.log(JSON.stringify(report))
  console.log('fighter-contract: ok')
} finally {
  await server.close()
}
