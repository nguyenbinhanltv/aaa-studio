// HIYUKI allure V2 review jobs for capture.mjs: the five faces (front and 3/4) and the six lines' face track sampled at
// 120 Hz (a 30 fps video plays it at 1/4 speed). Body held still on the idle pose: the body is V3.
//   node projects/studio-demo/pipelines/hiyuki-iai/allure-shots.mjs
//   node projects/studio-demo/pipelines/hiyuki-iai/capture.mjs work/hiyuki-allure/face-v2/stills.json work/hiyuki-allure/face-v2/C
//   node projects/studio-demo/pipelines/hiyuki-iai/capture.mjs work/hiyuki-allure/face-v2/lines.json work/hiyuki-allure/face-v2/C
//   node projects/studio-demo/pipelines/hiyuki-iai/allure-export.mjs
import fs from 'node:fs'
import { ALLURE_HOLD, ALLURE_START, allureExpression, allureFace, allureLines, allurePoses, vowelsOf } from './allure-face.mjs'

export const DIR = 'work/hiyuki-allure/face-v2'
export const RATE = 120
fs.mkdirSync(DIR, { recursive: true })
const deg = 180 / Math.PI
const clamp = (x, m) => Math.max(-m, Math.min(m, x))
// Where the camera is, as an eye gaze about the head (portrait.mjs puts the camera at yaw/pitch around the head).
const camLook = (yaw, pitch) => [clamp(yaw * deg, 12), clamp(pitch * deg, 12)]
const locked = (pose, yaw, pitch) => {
  const c = camLook(yaw, pitch)
  return { weights: pose.weights, look: pose.look.map((x, i) => x + (c[i] - x) * (pose.cam ?? 0)) }
}

const front = { f: 0, yaw: -0.02, pitch: 0.04, size: 0.249 }
const quarter = { ...front, yaw: -0.59 }
const peaks = allurePoses.map((_, i) => ({ ...allureExpression(i), cam: 1 }))
fs.writeFileSync(
  `${DIR}/stills.json`,
  JSON.stringify({
    size: [560, 560],
    clip: 'idle',
    shots: [
      { folder: 'front', frames: peaks.map((p) => ({ ...front, ...locked(p, front.yaw, front.pitch) })) },
      { folder: 'quarter', frames: peaks.map((p) => ({ ...quarter, ...locked(p, quarter.yaw, quarter.pitch) })) },
    ],
  }),
)

// The six lines one after the other, a slightly turned close-up.
export const cues = {}
const frames = []
const view = { f: 0, yaw: -0.16, pitch: 0.05, size: 0.27 }
export const spans = []
for (const [name, line] of Object.entries(allureLines)) {
  const take = JSON.parse(fs.readFileSync(`work/voice/hiyuki/allure/picked/${name}.query.json`, 'utf8'))
  const wav = fs.statSync(`work/voice/hiyuki/allure/picked/${name}.wav`).size
  const dur = (wav - 44) / 96000
  const cue = (cues[name] = { start: ALLURE_START, duration: dur, vowels: vowelsOf(take.query) })
  const total = ALLURE_START + dur + ALLURE_HOLD
  const n = Math.round(total * RATE)
  spans.push({ name, text: line.text, from: frames.length, count: n, total, dur })
  for (let k = 0; k < n; k++) frames.push({ ...view, ...locked(allureFace(name, k / RATE, cue), view.yaw, view.pitch) })
}
fs.writeFileSync(`${DIR}/lines.json`, JSON.stringify({ size: [960, 720], clip: 'idle', shots: [{ folder: 'lines', frames }] }))
fs.writeFileSync(`${DIR}/spans.json`, JSON.stringify({ rate: RATE, spans, cues }, null, 1))
console.log('stills', peaks.length * 2, 'line frames', frames.length, (frames.length / RATE).toFixed(1) + ' s')
