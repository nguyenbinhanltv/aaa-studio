// The sound registry of Studio Demo (Studio upgrade U4.7, projects/studio-demo/content/audio/registry.ts), in Node:
// the modules bundled by esbuild into a temporary folder, the combat engine on a recording AudioContext. No browser, no
// sound device.
//   node projects/studio-demo/tests/sound-registry.mjs
// Proves:
// 1. The table holds: keys unique across rows, aliases and cue tables, each a valid project-level key (the cue-levels
//    document's rule); every recipe and Foley map a row names exists; every recorded row's file exists and every audio
//    file under content/characters/ has a row (the library lists recorded audio); each use names a file that still plays
//    the sound by that name; the sounds of a fighter's moves and actions (its data file) are slots of the table.
// 2. Nothing else lists sounds: no module imports the old slot table or uses.ts, no Record keyed by every slot outside
//    the registry, and no Studio code reads a level or a frame back out of a display label.
// 3. A table row is all it takes: with one slot, one extra and one recorded row appended to the table (and nothing
//    else changed), the bake renders the slot's takes with its Foley, the engine plays it with its gain, voice cap and
//    reverb send, the extra plays on its bus, the catalogue lists all three with their labels and uses, an alias plays
//    the slot, and the project levels offer them.
// 4. Levels reach every play path: a project level scales play (a slot), playExtra (a pooled footstep, by the pool's
//    name), playBuffer (a clip's cue), playDialogue (a spoken line) and a media soundtrack (attachStudioAudio, also
//    after a change of level or of track); level 0 starts no voice; no level leaves every gain as it was. The project's
//    own play calls pass the key (content/characters/).
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import '../../../tests/lib/tmp.mjs'

const ROOT = path.resolve(import.meta.dirname, '../../..')
const DEMO = path.join(ROOT, 'projects/studio-demo')
const CHARACTERS = path.join(DEMO, 'content/characters')
const REGISTRY = path.join(DEMO, 'content/audio/registry.ts')
const say = (...a) => console.log('[sound-registry]', ...a)
const report = {}
const { build } = await import('esbuild')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sound-registry-'))
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/')
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8')

/** The audio modules, bundled; `extraRows` is appended to the registry's table (as source text) first. */
async function load(name, extraRows = '') {
  const plugin = {
    name: 'rows',
    setup(b) {
      b.onLoad({ filter: /content[\\/]audio[\\/]registry\.ts$/ }, () => {
        let src = fs.readFileSync(REGISTRY, 'utf8')
        if (extraRows) {
          const end = '] as const satisfies readonly SoundRow[]'
          assert(src.includes(end), 'the registry table ends with ' + end)
          src = src.replace(end, extraRows + '\n' + end)
        }
        return { contents: src, loader: 'ts' }
      })
    },
  }
  const out = await build({
    stdin: {
      contents: `
        export * as registry from './projects/studio-demo/content/audio/registry'
        export * as synth from './projects/studio-demo/content/audio/sfxSynth'
        export * as recordings from './projects/studio-demo/runtime/audio/recordings'
        export * as engine from './projects/studio-demo/runtime/audio/combatAudioEngine'
        export * as cat from './projects/studio-demo/studio/audio/catalogue'
        export { sound } from './projects/studio-demo/runtime/audio/sound'
      `,
      resolveDir: ROOT,
      loader: 'ts',
    },
    bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error', plugins: [plugin],
  })
  const file = path.join(tmp, name + '.mjs')
  fs.writeFileSync(file, out.outputFiles[0].contents)
  return import(pathToFileURL(file).href)
}

// ---- a recording AudioContext ----
class Param {
  constructor(v = 0) { this.value = v }
  setTargetAtTime() {} setValueAtTime() {} linearRampToValueAtTime() {} exponentialRampToValueAtTime() {} cancelScheduledValues() {}
}
class Node {
  constructor(kind) {
    this.kind = kind
    this.outs = []
    for (const k of ['gain', 'frequency', 'Q', 'threshold', 'knee', 'ratio', 'attack', 'release', 'pan']) this[k] = new Param(1)
    this.playbackRate = new Param(1)
  }
  connect(n) { this.outs.push(n); return n }
  disconnect() {}
  start() {}
  stop() {}
}
let voices = []
let lastSrc = null
class Ctx {
  constructor() { this.currentTime = 0; this.sampleRate = 48000; this.state = 'running'; this.destination = new Node('destination') }
  createGain() { const n = new Node('gain'); if (lastSrc && !lastSrc.amp) lastSrc.amp = n; return n }
  createDynamicsCompressor() { return new Node('comp') }
  createBiquadFilter() { return new Node('filter') }
  createConvolver() { return new Node('convolver') }
  createChannelSplitter() { return new Node('split') }
  createChannelMerger() { return new Node('merge') }
  createStereoPanner() { return new Node('pan') }
  createMediaElementSource() { return new Node('media') }
  createBufferSource() { const n = new Node('src'); voices.push(n); lastSrc = n; return n }
  createBuffer(_ch, length, sampleRate) {
    const d = [new Float32Array(length), new Float32Array(length)]
    return { length, sampleRate, duration: length / sampleRate, getChannelData: (i) => d[i] }
  }
  resume() {}
}
const bankBytes = fs.readFileSync(path.join(DEMO, 'content/audio/foley-bank.wav'))
globalThis.AudioContext = Ctx
globalThis.Worker = class { constructor() { throw new Error('no worker here: the engine synthesizes inline') } }
globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => bankBytes.buffer.slice(bankBytes.byteOffset, bankBytes.byteOffset + bankBytes.byteLength) })
let clock = 0
performance.now = () => (clock += 10000) // never inside a cooldown
Math.random = () => 0.37

/** The module's engine (the one sound() plays through), unlocked and baked. */
async function engineOf(m) {
  const e = m.engine.combatAudio
  e.unlock()
  await e.warm()
  return e
}
/** The voices one call starts: rate, the voice's gain, where its gain node goes. */
function voicesOf(e, fn) {
  voices = []
  lastSrc = null
  fn()
  const bus = (n) => (n === e.sfxBus ? 'sfx' : n === e.loopBus ? 'loop' : n === e.detailBus ? 'detail' : n === e.voiceBus ? 'voice' : n === e.musicBus ? 'music' : e.sends.includes(n) ? 'send' + e.sends.indexOf(n) : n.kind)
  return voices.map((v) => ({ rate: v.playbackRate.value, gain: v.amp.gain.value, to: v.amp.outs.map(bus) }))
}

try {
  const m = await load('current')
  const { SOUNDS, CUE_TABLES, ALIASES } = m.registry

  // ---- 1. the table holds ----
  {
    const LEVEL_KEY = /^[a-z0-9][a-z0-9_-]{0,63}$/ // apps/studio/project/parts.ts cueLevels.valid
    const partsSrc = read('apps/studio/project/parts.ts')
    assert(partsSrc.includes(LEVEL_KEY.source), 'the cue-levels rule changed: ' + LEVEL_KEY.source)
    const cues = (await Promise.all(CUE_TABLES.map((t) => t.load()))).flatMap((t) => t.cues.map((c) => c.id))
    const keys = [...SOUNDS.map((r) => r.key), ...cues]
    const dup = keys.filter((k, i) => keys.indexOf(k) !== i)
    assert.deepEqual(dup, [], 'keys named twice: ' + dup.join(', '))
    for (const k of keys) assert(LEVEL_KEY.test(k.toLowerCase()), k + ' cannot be a project-level key')
    for (const k of SOUNDS.map((r) => r.key).filter((k) => k !== k.toLowerCase())) assert(SOUNDS.find((r) => r.key === k).pool, k + ': a level key must be lowercase')
    for (const a of Object.keys(ALIASES)) assert(!keys.includes(a), 'alias ' + a + ' is also a key')
    for (const r of SOUNDS) {
      assert([0, 1, 2, 3].includes(r.reverb), r.key + ': reverb ' + r.reverb)
      if (r.source === 'slot') assert(m.synth.RECIPES[r.recipe ?? r.key], r.key + ': no recipe ' + (r.recipe ?? r.key))
      if (r.source !== 'recorded' && r.foley) {
        const name = typeof r.foley === 'string' ? r.foley : r.foley[0]
        assert(m.recordings.FOLEY[name], r.key + ': no Foley map ' + name)
      }
      if (r.source === 'recorded') assert(fs.existsSync(path.join(CHARACTERS, r.file)), r.key + ': no file ' + r.file)
    }
    // Every audio file of a character has a row.
    const files = fs.readdirSync(CHARACTERS).flatMap((d) =>
      fs.statSync(path.join(CHARACTERS, d)).isDirectory() ? fs.readdirSync(path.join(CHARACTERS, d)).filter((f) => /\.(wav|ogg|mp3)$/.test(f)).map((f) => d + '/' + f) : [])
    const listed = new Set(SOUNDS.filter((r) => r.source === 'recorded').map((r) => r.file))
    const unlisted = files.filter((f) => !listed.has(f))
    assert.deepEqual(unlisted, [], 'audio files with no registry row: ' + unlisted.join(', '))
    // Each use names a file that plays the sound by that name.
    let uses = 0
    for (const r of SOUNDS) for (const u of r.uses) {
      assert(fs.existsSync(path.join(ROOT, u.file)), `${r.key}: no file ${u.file}`)
      const src = read(u.file), name = u.as ?? r.key
      assert(src.includes(`"${name}"`) || src.includes(`'${name}'`) || src.includes('./' + name), `${r.key}: ${u.file} does not play "${name}"`)
      uses++
    }
    // The Studio layer's own uses of a sound (studio/audio/catalogue.ts STUDIO_USES) are checked the same way.
    for (const [key, list] of Object.entries(m.cat.STUDIO_USES)) {
      assert(m.registry.rowOf(key), 'STUDIO_USES names ' + key + ', not in the registry')
      for (const u of list) {
        assert(read(u.file).includes(`"${key}"`), `STUDIO_USES: ${u.file} does not play ${key}`)
        uses++
      }
    }
    // A recorded row's key is what its owner passes to the engine (literal, or the folder's prefix and the name).
    for (const r of SOUNDS.filter((x) => x.source === 'recorded')) {
      const folder = r.file.split('/')[0]
      const code = fs.readdirSync(path.join(CHARACTERS, folder)).filter((f) => f.endsWith('.ts')).map((f) => fs.readFileSync(path.join(CHARACTERS, folder, f), 'utf8')).join('\n')
      assert(code.includes(`"${r.key}"`) || code.includes(`"${folder}-" +`), `${r.key}: ${folder}/ never passes this key`)
    }
    // The sounds of a fighter's moves and actions (its data file) are slots of the registry, and the library joins them
    // as uses of those sounds (studio/audio/catalogue.ts fighterUses over each data file).
    const fighters = path.join(DEMO, 'content/practice/fighters')
    const datas = {}
    for (const d of fs.readdirSync(fighters)) {
      const f = path.join(fighters, d, 'data.ts')
      if (!fs.existsSync(f)) continue
      const out = await build({ entryPoints: [f], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error' })
      const file = path.join(tmp, 'fighter-' + d + '.mjs')
      fs.writeFileSync(file, out.outputFiles[0].contents)
      datas[rel(f)] = (await import(pathToFileURL(file).href)).data
    }
    const joined = m.cat.fighterUses(datas)
    let fighterSounds = 0
    for (const [file, d] of Object.entries(datas))
      for (const [name, { sound: snd }] of [...Object.entries(d.actions), ...Object.entries(d.moves)]) {
        if (!snd) continue
        assert.equal(m.registry.rowOf(snd.sound)?.source, 'slot', `${d.name}: the sound of ${name}, ${snd.sound}, is not a slot of the registry`)
        assert.equal(joined.get(snd.sound)?.filter((u) => u.who === d.name && u.file === file && u.move === snd.label).length, 1, `${d.name}'s ${name} is not one use of ${snd.sound}`)
        fighterSounds++
      }
    assert(fighterSounds >= 4, 'Tạ Hồi Yến names the sounds of her dash and her three cuts in her data')
    report.table = { rows: SOUNDS.length, cues: cues.length, recorded: listed.size, uses, fighterSounds }
    say('table:', SOUNDS.length, 'rows and', cues.length, 'cues, keys unique and valid;', listed.size, 'recorded files, all listed;', uses, 'uses checked')
  }

  // ---- 2. nothing else lists sounds ----
  {
    const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'node_modules' ? [] : walk(path.join(dir, e.name))) : /\.(ts|mjs)$/.test(e.name) ? [path.join(dir, e.name)] : []))
    const code = [...walk(path.join(ROOT, 'apps/studio')), ...walk(DEMO), ...walk(path.join(ROOT, 'packages'))].filter((f) => !f.includes(`${path.sep}pipelines${path.sep}`) && f !== import.meta.filename)
    const offenders = []
    for (const f of code) {
      const src = fs.readFileSync(f, 'utf8')
      if (/combatAudioSlots|studio\/audio\/uses|from ["']\.\/uses["']/.test(src)) offenders.push(rel(f) + ': the old slot table or uses.ts')
      if (f !== REGISTRY && /Record<\s*SfxSlot\b/.test(src)) offenders.push(rel(f) + ': a table keyed by every slot')
      const soundCode = /apps[\\/]studio[\\/]sfx[\\/]|studio-demo[\\/]studio[\\/]audio[\\/]/.test(f)
      if (soundCode && /params\.find\(|params\[\d\]\[1\]|\.split\(" "\)\[0\]/.test(src)) offenders.push(rel(f) + ': reads a display label back')
    }
    assert.deepEqual(offenders, [], offenders.join('\n'))
    assert(!fs.existsSync(path.join(DEMO, 'studio/audio/uses.ts')), 'uses.ts is back')
    say('alone:', code.length, 'modules: no other sound table, no label parsing')
  }

  // ---- 3. a table row is all it takes ----
  {
    const rows = `
  { source: 'slot', key: 'sfx_test_row', recipe: 'sfx_hit_light', label: 'Hàng thử', group: 'Nhóm thử', owner: 'Thử', loud: -14, foley: 'light-hit', reverb: 3,
    bus: 'loop', gain: 0.5, pitchSpread: 0, gainSpread: 0, variants: 2, maxVoices: 1, cooldownMs: 0, aliases: ['test-alias'],
    uses: [{ who: 'Người thử', move: 'Chiêu thử', file: 'projects/studio-demo/tests/sound-registry.mjs' }] },
  { source: 'extra', key: 'step-soft', label: 'Bước nhẹ', group: 'Bước chân', owner: 'Thử', recipe: 'step', loud: -20, foley: ['step', 2], reverb: 2, bus: 'sfx', spread: 0, maxVoices: 1, uses: [] },
  { source: 'recorded', key: 'test-line', file: 'test/line.wav', kind: 'line', label: 'Lời thử', group: 'Lời thử', owner: 'Thử', reverb: 0, uses: [] },`
    const t = await load('with-row', rows)
    const row = t.registry.rowOf('sfx_test_row')
    assert(row && row.gain === 0.5, 'the new row is in the registry')
    assert.equal(t.registry.COMBAT_AUDIO_SLOTS.sfx_test_row.maxVoices, 1, 'the engine spec comes from the row')
    assert.equal(t.registry.ALIASES['test-alias'], 'sfx_test_row', 'its alias')
    // The bake: two takes, layered with Foley (they differ from the dry recipe).
    const bank = t.recordings.unpack(bankBytes.buffer.slice(bankBytes.byteOffset, bankBytes.byteOffset + bankBytes.byteLength))
    const jobs = [...t.synth.synthJobs(48000, () => 0, bank)]
    const baked = jobs.find((j) => j.kind === 'sfx' && j.id === 'sfx_test_row')
    assert(baked && baked.variants.length === 2, 'the bake renders its two takes')
    const dry = t.synth.synthSfx('sfx_test_row', 0)
    assert(baked.variants[0].l.some((x, i) => x !== dry.l[i]), 'its Foley map layered in')
    assert(baked.variants[0].l.every(Number.isFinite), 'finite samples')
    // The engine: its gain, its bus, its reverb send; the alias plays it.
    const e = await engineOf(t)
    const [v] = voicesOf(e, () => e.play('sfx_test_row'))
    assert.deepEqual(v, { rate: 1, gain: 0.5, to: ['loop', 'send3'] }, 'played as its row says: ' + JSON.stringify(v))
    const [w] = voicesOf(e, () => t.sound('test-alias'))
    assert(w && w.gain === 0.5, 'the alias plays it')
    assert(jobs.some((j) => j.kind === 'extra' && j.id === 'step-soft'), 'the bake renders the extra')
    const [x] = voicesOf(e, () => t.sound('step-soft', 1, 0.8))
    assert.deepEqual(x, { rate: 1, gain: 0.8, to: ['sfx', 'send2'] }, 'the extra plays as its row says: ' + JSON.stringify(x))
    // The catalogue and the levels.
    const tables = await t.cat.loadCueTables()
    const list = t.cat.catalogue(tables)
    const slot = list.find((s) => s.id === 'slot:sfx_test_row'), line = list.find((s) => s.id === 'recorded:test-line')
    assert(list.some((s) => s.id === 'extra:step-soft' && s.label === 'Bước nhẹ'), 'the catalogue lists the extra')
    assert(slot && slot.label === 'Hàng thử' && slot.group === 'Nhóm thử' && slot.gain === 0.5 && slot.variants === 2, 'the catalogue lists the slot: ' + JSON.stringify(slot))
    assert(line && line.label === 'Lời thử', 'the catalogue lists the recorded row')
    assert.deepEqual(t.registry.rowOf('sfx_test_row').uses.map((u) => u.move), ['Chiêu thử'], 'who plays it')
    const levels = await t.registry.levelKeys()
    assert(levels.sfx_test_row === 'Hàng thử' && levels['step-soft'] === 'Bước nhẹ' && levels['test-line'] === 'Lời thử', 'the project levels offer all three')
    assert(!('stepB' in levels) && 'step' in levels, 'a pool is levelled by its name')
    report.oneRow = { baked: baked.variants.length, voice: v, extra: x, catalogued: [slot.id, 'extra:step-soft', line.id], levels: Object.keys(levels).length }
    say('one row: baked, played', JSON.stringify(v) + ', catalogued and offered a level, nothing else edited')
  }

  // ---- 4. levels reach every play path ----
  {
    const e = await engineOf(m)
    const buffer = e.getRenderBuffer('sfx_hit_heavy')
    const calls = {
      play: () => e.play('sfx_hit_heavy', 1, 1),
      playExtra: () => e.playExtra('step', 1, 0.9),
      playBuffer: () => e.playBuffer(buffer, 1, 0.9, 18, 'hiyuki-katana', 0, undefined, 'cut1-air'),
      playDialogue: () => e.playDialogue(buffer, 0.51, 0, 'hiyuki-combat-parry'),
    }
    const LEVELS = { sfx_hit_heavy: 0.5, step: 0.5, 'cut1-air': 0.5, 'hiyuki-combat-parry': 0.5, 'hiyuki-r1-loi-giang': 0.5, 'hiyuki-r1-anh-liet': 1.5 }
    const out = {}
    for (const [name, fn] of Object.entries(calls)) {
      m.engine.setProjectLevels({})
      const [a] = voicesOf(e, fn)
      m.engine.setProjectLevels(LEVELS)
      const [b] = voicesOf(e, fn)
      m.engine.setProjectLevels({ ...LEVELS, sfx_hit_heavy: 0, step: 0, 'cut1-air': 0, 'hiyuki-combat-parry': 0 })
      const silent = voicesOf(e, fn)
      assert(a && b, name + ' started no voice')
      assert(Math.abs(b.gain - a.gain * 0.5) < 1e-12, `${name}: ${a.gain} at level 0.5 gave ${b.gain}`)
      assert.deepEqual(b.to, a.to, name + ': the level changed the routing')
      assert.equal(silent.length, 0, name + ': level 0 still starts a voice')
      out[name] = { gain: a.gain, levelled: b.gain }
    }
    // A media soundtrack: its own gain node, set by its track's level, changed with the level or the track.
    m.engine.setProjectLevels(LEVELS)
    // The level node is the gain the engine makes for the element.
    const ctx = e.context()
    const createGain = ctx.createGain.bind(ctx)
    let node = null
    ctx.createGain = () => (node = createGain())
    const setTrack = e.attachStudioAudio({}, 'hiyuki-r1-loi-giang')
    ctx.createGain = createGain
    assert.equal(node.gain.value, 0.5, 'a soundtrack plays at its track level')
    assert(node.outs.includes(e.musicBus) && !node.outs.includes(e.sfxBus), 'into the music bus alone')
    m.engine.setProjectLevels({ ...LEVELS, 'hiyuki-r1-loi-giang': 0.25 })
    assert.equal(node.gain.value, 0.25, 'a new level reaches a playing soundtrack')
    setTrack('hiyuki-r1-anh-liet')
    m.engine.setProjectLevels({})
    assert.equal(node.gain.value, 1, 'no level: the soundtrack as it was')
    // The project's own play calls pass the key (content/characters/).
    const argsOf = (src, at) => {
      let depth = 0, cur = '', args = []
      for (let i = src.indexOf('(', at) + 1; i < src.length; i++) {
        const c = src[i]
        if (c === '(' || c === '[' || c === '{') depth++
        if (c === ')' || c === ']' || c === '}') { if (!depth) { args.push(cur.trim()); break } depth-- }
        if (c === ',' && !depth) { args.push(cur.trim()); cur = '' } else cur += c
      }
      return args.filter(Boolean)
    }
    const NEED = { playDialogue: 4, playBuffer: 8, attachStudioAudio: 2 }
    let sites = 0
    for (const d of fs.readdirSync(CHARACTERS)) {
      const dir = path.join(CHARACTERS, d)
      if (!fs.statSync(dir).isDirectory()) continue
      for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.ts'))) {
        const src = fs.readFileSync(path.join(dir, f), 'utf8')
        for (const [fn, n] of Object.entries(NEED))
          for (const hit of src.matchAll(new RegExp('combatAudio\\.' + fn + '\\(', 'g'))) {
            const args = argsOf(src, hit.index)
            const setter = fn === 'attachStudioAudio' && /\?\?=\s*$/.test(src.slice(0, hit.index))
            assert(args.length >= n || setter, `${d}/${f}: ${fn}(${args.join(', ')}) passes no sound key`)
            sites++
          }
      }
    }
    report.levels = { ...out, soundtrack: true, sites }
    say('levels: play, playExtra, playBuffer, playDialogue and a soundtrack follow the project level;', sites, 'play calls pass their key')
  }
  console.log(JSON.stringify(report))
  say('passed')
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}
