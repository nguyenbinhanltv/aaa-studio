// HIYUKI allure lines into the Studio: the V2 face and the picked takes over the idle body, as the group "Quyến rũ".
// Replaces only the allure_* entries of acting.json.gz and writes their takes beside it at 24 kHz, like the others.
//   node projects/studio-demo/pipelines/hiyuki-iai/allure-bake.mjs
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { gzipSync, gunzipSync } from 'node:zlib'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import * as idle from './idle.mjs'
import { bindAllureBody, settled } from './allure-body.mjs'
import { ALLURE_HOLD, ALLURE_START, allureFace, allureLines, vowelsOf } from './allure-face.mjs'

const OUT = 'projects/studio-demo/content/characters/hiyuki-performance/'
const PICKED = 'work/voice/hiyuki/allure/picked/'
const LABELS = { allure_glance: 'Liếc nhìn', allure_hair: 'Vén tóc', allure_secret: 'Bí mật', allure_tease: 'Ngại ngùng', allure_lean: 'Ở lại thêm', allure_bye: 'Hẹn gặp lại' }
const OUTRO = 0.35 // seconds over which face and gaze settle into idle's first frame
const HEAD = 0.35, LAG = 0.15 // the head turns with a third of the gaze, a little later

const file = fs.readFileSync('public/assets/hiyuki/HIYUKI.glb')
assert.equal(createHash('sha256').update(file).digest('hex').toUpperCase(), '06C131C7D3E6DF33FB41BA932B5CB6854BC01FA1C3EB71F117844CC23960C68D')
const loader = new GLTFLoader()
loader.register((parser) => ({ name: 'geometry', beforeRoot() { parser.json.materials = parser.json.materials.map(() => ({})) } }))
globalThis.self = globalThis
const { scene, animations } = await loader.parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '')
const joint = (name) => scene.getObjectByName(name)
const stand = animations.find((c) => c.name === 'idle')
const axes = joint('head').getWorldQuaternion(new T.Quaternion())
const inverse = axes.clone().invert()
const body = bindAllureBody(scene, stand)
const IDLE = idle.length * 2 // idle in 60 Hz frames; a line ends where idle starts
const round = (x, d = 1e6) => Math.round(x * d) / d
const turn = ([yaw, lift]) => new T.Quaternion().setFromEuler(new T.Euler((-lift * Math.PI) / 180, (yaw * Math.PI) / 180, 0, 'YXZ')).premultiply(inverse).multiply(axes)

// The take at 24 kHz mono, and its level for the Studio's dialogue gain (as performance-voice.mjs: peak to 0.5).
function take(name) {
  const wav = OUT + name + '.wav'
  execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-i', PICKED + name + '.wav', '-ar', '24000', '-ac', '1', '-c:a', 'pcm_s16le', '-map_metadata', '-1', '-fflags', '+bitexact', wav])
  const pcm = fs.readFileSync(wav).subarray(44)
  let peak = 0
  for (let i = 0; i < pcm.length; i += 2) peak = Math.max(peak, Math.abs(pcm.readInt16LE(i) / 32768))
  return { duration: (pcm.length / 2) / 24000, peak }
}

const entries = []
for (const [name, line] of Object.entries(allureLines)) {
  const { duration, peak } = take(name)
  const query = JSON.parse(fs.readFileSync(PICKED + name + '.query.json', 'utf8')).query
  const cue = { text: line.text, start: ALLURE_START, duration, peak, gain: Math.min(2, 0.5 / peak), vowels: vowelsOf(query) }
  const frames = Math.round((ALLURE_START + duration + ALLURE_HOLD) * 60)
  assert.ok(frames < IDLE, name)
  assert.ok(settled(name, frames / 60), name + ' body still moving at the end')
  const tracks = stand.tracks.map((t) => {
    const { nodeName, propertyName } = T.PropertyBinding.parseTrackName(t.name)
    const field = joint(nodeName)[propertyName]
    return { name: t.name, field, type: field.isQuaternion ? 'quaternion' : 'vector', values: [], times: [] }
  })
  const weights = {}
  for (let k = 0; k <= frames; k++) {
    const t = k / 60
    const f = (IDLE - frames + k) / 2 // idle frame (1/30 s)
    const turned = body(name, t, f)
    const base = idle.acting(f)
    const face = allureFace(name, t, cue)
    const out = T.MathUtils.smoothstep(t, frames / 60 - OUTRO, frames / 60)
    const lagged = allureFace(name, Math.max(0, t - LAG), cue).look
    for (const key of new Set([...Object.keys(face.weights), ...Object.keys(base.weights)])) {
      const w = round(T.MathUtils.lerp(face.weights[key] ?? 0, base.weights[key] ?? 0, out), 1e4)
      assert.ok(w >= 0 && w <= 1, name + ' ' + key + ' ' + w)
      ;(weights[key] ??= Array(frames + 1).fill(0))[k] = w
    }
    // The head takes part of the gaze offset from idle, the eyes the rest; both hand back to idle by the last frame.
    const head = lagged.map((x, i) => HEAD * (x - base.look[i]) * (1 - out))
    // While the eyes hold the camera they also undo the body's head turn (pitch down = eyes up).
    const hold = [-turned.yaw, turned.pitch].map((x) => x * face.cam * (1 - out))
    const look = face.look.map((x, i) => T.MathUtils.lerp(x, base.look[i], out) - head[i] + hold[i])
    joint('head').quaternion.premultiply(turn(head)).normalize()
    for (const n of ['eyeL', 'eyeR']) joint(n).quaternion.premultiply(turn(look)).normalize()
    // Most of the body moves at idle's 30 Hz: key it every other frame. Head and eyes carry the 60 Hz gaze, and the
    // gesturing right arm and the sleeve panels it carries need 60 Hz too (30 Hz keys kink a fast arm).
    for (const { name: track, field, values, times } of tracks) {
      const step = /^(head|eyeL|eyeR|shoulderR|upper_armR|lower_armR|handR|cape_(front|back)_R_1)\./.test(track) ? 1 : 2
      if (k % step && k !== frames) continue
      const v = field.toArray().map((x) => round(x))
      if (times.length && v.every((a, j) => a === values[values.length - v.length + j])) continue
      if (times.length && times.at(-1) < k - step) {
        const hold = k - step
        times.push(hold)
        values.push(...values.slice(-v.length))
      }
      times.push(k)
      values.push(...v)
    }
  }
  for (const track of tracks) {
    delete track.field
    track.times = track.times.map((i) => round(i / 60, 1e7))
  }
  entries.push({ clip: { name, tracks, duration: frames / 60 }, label: LABELS[name], group: 'Quyến rũ', loop: false, weights, cue })
  console.log(name, frames, 'frames', tracks.reduce((n, t) => n + t.times.length, 0), 'keys', 'gain', cue.gain.toFixed(3))
}

const path = OUT + 'acting.json.gz'
const clips = JSON.parse(gunzipSync(fs.readFileSync(path))).filter(({ clip }) => !clip.name.startsWith('allure_'))
fs.writeFileSync(path, gzipSync(JSON.stringify([...clips, ...entries]), { level: 8 }))
console.log(clips.length, 'clips kept,', entries.length, 'allure clips written')
