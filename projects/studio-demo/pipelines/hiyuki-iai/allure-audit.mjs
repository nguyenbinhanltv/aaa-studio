// HIYUKI allure V3 audit, on the baked clips as Studio plays them: foot slide against idle at the same idle frame,
// the jump test (second difference of every hair, cape and ribbon tip at 60 Hz) against idle's own worst, the right
// hand's nearest approach to the head and chest, and the gap between each clip's last frame and idle's first.
//   node projects/studio-demo/pipelines/hiyuki-iai/allure-audit.mjs
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { gunzipSync } from 'node:zlib'
import fs from 'node:fs'

const file = fs.readFileSync('public/assets/hiyuki/HIYUKI.glb')
const loader = new GLTFLoader()
loader.register((parser) => ({ name: 'geometry', beforeRoot() { parser.json.materials = parser.json.materials.map(() => ({})) } }))
globalThis.self = globalThis
const { scene } = await loader.parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '')
const data = JSON.parse(gunzipSync(fs.readFileSync('projects/studio-demo/content/characters/hiyuki-performance/acting.json.gz')))
const clip = (name) => T.AnimationClip.parse(data.find((e) => e.clip.name === name).clip)
const joint = (n) => scene.getObjectByName(n)
const at = (n) => joint(n).getWorldPosition(new T.Vector3())
const tips = []
scene.traverse((o) => { if (/^(hair|cape|ribbon).*CharakitEnd$/.test(o.name)) tips.push(o.name) })
const fingers = ['index_distalR', 'middle_distalR', 'thumb_distalR', 'little_distalR', 'handR']

function sample(name, frames) {
  const mixer = new T.AnimationMixer(scene) // one per clip: a shared mixer kept sampling the first clip
  const action = mixer.clipAction(clip(name))
  action.play()
  const out = []
  for (const k of frames) {
    action.time = k / 60
    mixer.update(0)
    scene.updateMatrixWorld(true)
    const p = Object.fromEntries([...tips, ...fingers, 'footL', 'footR', 'toesL', 'toesR', 'head', 'upperChest'].map((n) => [n, at(n)]))
    out.push(p)
  }
  action.stop()
  mixer.uncacheRoot(scene)
  return out
}
function jumps(frames) {
  let worst = { mm: 0 }
  for (let k = 1; k + 1 < frames.length; k++)
    for (const n of tips) {
      const mm = 1000 * frames[k + 1][n].clone().sub(frames[k][n].clone().multiplyScalar(2)).add(frames[k - 1][n]).length()
      if (mm > worst.mm) worst = { mm, n, k }
    }
  return worst
}

const IDLE = 736
const idleFrames = sample('idle', Array.from({ length: IDLE + 1 }, (_, k) => k))
const idleJump = jumps(idleFrames)
const report = []
for (const { clip: c } of data.filter((e) => e.clip.name.startsWith('allure_'))) {
  const N = Math.round(c.duration * 60)
  const frames = sample(c.name, Array.from({ length: N + 1 }, (_, k) => k))
  let slide = 0, head = 9, chest = 9
  frames.forEach((p, k) => {
    const ref = idleFrames[IDLE - N + k]
    for (const n of ['footL', 'footR', 'toesL', 'toesR']) slide = Math.max(slide, 1000 * p[n].distanceTo(ref[n]))
    for (const n of fingers) {
      head = Math.min(head, p[n].distanceTo(p.head))
      chest = Math.min(chest, p[n].distanceTo(p.upperChest))
    }
  })
  const end = Math.max(...[...tips, ...fingers, 'head'].map((n) => frames[N][n].distanceTo(idleFrames[0][n]))) * 1000
  const j = jumps(frames)
  report.push({ clip: c.name, frames: N, footSlideMm: +slide.toFixed(2), jumpMm: +j.mm.toFixed(1), jumpAt: `${j.n?.replace('_CharakitEnd', '')} f${j.k}`, handHeadCm: +(100 * head).toFixed(1), handChestCm: +(100 * chest).toFixed(1), endGapMm: +end.toFixed(3) })
}
console.log('idle worst jump', idleJump.mm.toFixed(1), 'mm at', idleJump.n, 'f' + idleJump.k)
console.table(report)
fs.mkdirSync('work/hiyuki-allure/body-v3', { recursive: true })
fs.writeFileSync('work/hiyuki-allure/body-v3/audit.json', JSON.stringify({ idleJump, report }, null, 1))
