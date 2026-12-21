// HIYUKI allure V2 (docs/production/character/hiyuki.md): five faces from the 26 existing morphs, the face track of the six
// picked lines (VOICEVOX:九州そら あまあま, work/voice/hiyuki/allure/picked) with camera gaze and vowel lip sync.
// Review data only: nothing here is read by the Studio until V4. Seconds; angles in degrees about the head axes.
import * as T from 'three'
import { acting as idleFace } from './idle.mjs'
import { speak } from './performance.mjs'

const { smoothstep: s, lerp } = T.MathUtils
const pulse = (t, a, b, c, d) => s(t, a, b) * (1 - s(t, c, d))

// [name, gaze, weights]. The weights are the morphs as measured on the GLB (closed-mouth smile: relaxed_mouth, with
// happy_mouth kept tiny since it parts the lips; the lids come from blink / blink_smile directly).
export const allurePoses = [
  ['Lim dim', [0, -2], { relaxed_eye: 0.8, blink: 0.48, brow_relaxed: 0.5, relaxed_mouth: 0.3 }],
  ['Cười kín', [0, 0], { relaxed_eye: 0.45, blink_smile: 0.45, brow_relaxed: 0.3, relaxed_mouth: 0.5, happy_mouth: 0.03 }],
  ['Trêu', [4, 2], { happy_eye: 0.5, blink_smile: 0.4, brow_happy: 0.45, relaxed_mouth: 0.45, happy_mouth: 0.06 }],
  ['Nháy mắt', [0, 0], { blink_smile_L: 1, happy_eye: 0.25, brow_happy: 0.35, relaxed_mouth: 0.4, happy_mouth: 0.08 }],
  ['Ngại', [-3, -10], { relaxed_eye: 0.45, blink: 0.2, brow_sad: 0.35, relaxed_mouth: 0.3 }],
]
const POSE = Object.fromEntries(allurePoses.map((p, i) => [p[0], i]))

/** One allure face at some strength per part; a spoken vowel takes over the mouth. */
export function allureExpression(index, { eyes = 1, brows = 1, lips = 1, speech = {} } = {}) {
  const [, look, shapes] = allurePoses[index]
  const weights = { ...speech }
  const speaking = Math.min(1, 2.5 * Object.values(speech).reduce((a, b) => a + b, 0))
  for (const [key, value] of Object.entries(shapes)) {
    const amount = key.startsWith('brow_') ? brows : key.endsWith('_eye') || key.startsWith('blink') ? eyes : lips * (1 - speaking)
    weights[key] = (weights[key] ?? 0) + value * amount
  }
  return { look, weights }
}

// The six lines: the picked take, when it starts, and its beats. Gaze keys are [time, yaw, lift] about the head;
// "cam" is how much the eyes lock on the camera (the plan: lock on the key moments, at most ±12°).
const START = 0.6,
  HOLD = 0.6
export const allureLines = {
  allure_glance: {
    take: '07', text: 'ふふ…見とれてた？',
    // Looks off to the side, then to the camera 0.2 s before the voice; the closed smile blooms on the last mora.
    faces: [['Lim dim', 0, 0.3, 2.5, 2.9], ['Cười kín', 0.75, 1.0, 1.5, 1.8], ['Cười kín', 2.55, 2.95, 9, 9]],
    gaze: [[0, -14, -3], [0.25, -14, -3], [0.45, 0, 0]],
    cam: [[0, 0], [0.25, 0], [0.45, 1]],
    blinks: [0.2],
  },
  allure_hair: {
    take: '16', text: '近くで見ても、いいのよ？',
    faces: [['Lim dim', 0, 0.4, 9, 9], ['Trêu', 3.15, 3.55, 9, 9]],
    gaze: [[0, 2, -4], [0.4, 0, 0]],
    cam: [[0, 0.3], [0.4, 1]],
    blinks: [0.15, 4.25],
  },
  allure_secret: {
    take: '25', text: '…これは、内緒ね。',
    // Closed smile, then the left wink on the last "ね".
    faces: [['Cười kín', 0, 0.5, 9, 9], ['Nháy mắt', 2.85, 3.0, 3.45, 3.75], ['Trêu', 3.2, 3.6, 9, 9]],
    gaze: [[0, 3, -2], [0.4, 0, 0]],
    cam: [[0, 0.5], [0.4, 1]],
    blinks: [0.12],
  },
  allure_tease: {
    take: '34', text: 'そんなに見つめたら、照れちゃう。',
    // Shy, eyes down and away; glances back at the camera on 照れちゃう.
    faces: [['Ngại', 0, 0.4, 9, 9], ['Cười kín', 3.4, 3.8, 9, 9]],
    gaze: [[0, 0, 0], [0.3, -9, -10], [2.75, -9, -10], [2.95, 0, -1], [3.9, 0, -1], [4.2, -5, -7]],
    cam: [[0, 1], [0.3, 0], [2.75, 0], [2.95, 1], [3.9, 1], [4.2, 0.4]],
    blinks: [2.72, 4.55],
  },
  allure_lean: {
    take: '43', text: 'ねえ…もう少しだけ、そばにいて。',
    faces: [['Lim dim', 0, 0.5, 9, 9], ['Cười kín', 4.45, 4.9, 9, 9]],
    gaze: [[0, 0, -3], [0.35, 0, 0]],
    cam: [[0, 0.6], [0.35, 1]],
    blinks: [0.1, 1.35, 5.45],
  },
  allure_bye: {
    take: '52', text: 'また来てね。待ってるから。',
    faces: [['Cười kín', 0, 0.4, 9, 9], ['Trêu', 1.6, 2.0, 9, 9], ['Nháy mắt', 3.55, 3.7, 4.0, 4.3]],
    gaze: [[0, 0, 0]],
    cam: [[0, 1]],
    blinks: [0.18, 2.0],
  },
}

/** The vowel times of a VOICEVOX take, as projects/studio-demo/pipelines/hiyuki-iai/performance-voice.mjs reads them (seconds in the file). */
export function vowelsOf(query) {
  const vowels = []
  let time = query.prePhonemeLength
  for (const phrase of query.accent_phrases) {
    for (const m of phrase.moras) {
      time += m.consonant_length ?? 0
      if ('aiueo'.includes(m.vowel)) vowels.push([m.vowel, time / query.speedScale, (time + m.vowel_length) / query.speedScale])
      time += m.vowel_length
    }
    time += phrase.pause_mora?.vowel_length ?? 0
  }
  return vowels
}

const keyed = (keys, t) => {
  if (t <= keys[0][0]) return keys[0].slice(1)
  for (let i = 1; i < keys.length; i++)
    if (t <= keys[i][0]) {
      const [a, ...p] = keys[i - 1],
        [b, ...q] = keys[i]
      const k = s(t, a, b)
      return p.map((x, j) => lerp(x, q[j], k))
    }
  return keys.at(-1).slice(1)
}

/** The face of one line at time t: morph weights, the eye gaze about the head, and how much it locks on the camera. */
export function allureFace(name, t, cue) {
  const line = allureLines[name]
  const rest = idleFace(0)
  const weights = { ...rest.weights }
  let look = [...rest.look]
  for (const [pose, a, b, c, d] of line.faces) {
    const k = pulse(t, a, b, c, d)
    if (!k) continue
    const p = allureExpression(POSE[pose], { lips: 0.85 }) // full eyes: a 0.9 wink leaves a red sliver
    for (const key of new Set([...Object.keys(weights), ...Object.keys(p.weights)])) weights[key] = lerp(weights[key] ?? 0, p.weights[key] ?? 0, k)
    look = look.map((x, i) => lerp(x, p.look[i], k))
  }
  const shut = Math.min(1, line.blinks.reduce((n, b) => n + pulse(t, b, b + 0.07, b + 0.11, b + 0.22), 0))
  for (const key in weights) if (key.endsWith('_eye')) weights[key] *= 1 - shut
  weights.blink = lerp(weights.blink ?? 0, 1 - (weights.blink_smile ?? 0), shut)
  const [yaw, lift] = keyed(line.gaze, t)
  const pose = { weights, look: [look[0] + yaw, look[1] + lift] }
  // Vowels as the old six lines (performance.mjs speak()), a little softer for the sweet delivery.
  if (cue) {
    speak(pose, cue, t)
    for (const k of ['aa', 'ih', 'ou', 'ee', 'oh']) if (pose.weights[k]) pose.weights[k] *= 0.85
  }
  for (const k in pose.weights) pose.weights[k] = Math.min(1, Math.max(0, pose.weights[k]))
  return { ...pose, cam: keyed(line.cam, t)[0] }
}

export const ALLURE_START = START,
  ALLURE_HOLD = HOLD
