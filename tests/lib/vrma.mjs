// A VRM animation made in code: a body that stands straight and lifts its right arm to the side and back, `degrees` far in
// `seconds`. With `ends` the arm stays up, so the take cannot go round. `side` metres to its left the hips go on the way there.
import { glb } from './clip-glb.mjs'

const BONES = { hips: [null, 0, 1, 0], spine: ['hips', 0, 0.1, 0], chest: ['spine', 0, 0.15, 0], neck: ['chest', 0, 0.2, 0], head: ['neck', 0, 0.08, 0] }
for (const [side, x] of [['left', 1], ['right', -1]])
  Object.assign(BONES, {
    [side + 'UpperArm']: ['chest', 0.15 * x, 0.15, 0], [side + 'LowerArm']: [side + 'UpperArm', 0.25 * x, 0, 0], [side + 'Hand']: [side + 'LowerArm', 0.22 * x, 0, 0],
    [side + 'UpperLeg']: ['hips', 0.09 * x, -0.05, 0], [side + 'LowerLeg']: [side + 'UpperLeg', 0, -0.42, 0], [side + 'Foot']: [side + 'LowerLeg', 0, -0.43, 0],
  })

export function vrma({ degrees = 60, seconds = 1, fps = 30, ends = false, side = 0 } = {}) {
  const names = Object.keys(BONES), count = Math.round(seconds * fps) + 1
  const times = new Float32Array(count), turns = new Float32Array(count * 4), hips = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const way = i / (count - 1), half = ((degrees * Math.PI) / 360) * Math.sin(way * Math.PI * (ends ? 0.5 : 1))
    times[i] = i / fps
    turns.set([0, 0, Math.sin(half), Math.cos(half)], i * 4)
    hips.set([side * way, 1, 0], i * 3)
  }
  const bin = Buffer.concat([times, turns, hips].map((a) => Buffer.from(a.buffer)))
  const json = {
    asset: { version: '2.0' }, extensionsUsed: ['VRMC_vrm_animation'],
    scene: 0, scenes: [{ nodes: [0] }],
    nodes: names.map((name) => {
      const children = names.flatMap((n, i) => (BONES[n][0] === name ? [i] : []))
      return { name, translation: BONES[name].slice(1), ...(children.length && { children }) }
    }),
    buffers: [{ byteLength: bin.length }],
    bufferViews: [[0, times], [times.byteLength, turns], [times.byteLength + turns.byteLength, hips]].map(([byteOffset, { byteLength }]) => ({ buffer: 0, byteOffset, byteLength })),
    accessors: [
      { bufferView: 0, componentType: 5126, count, type: 'SCALAR', min: [0], max: [times[count - 1]] },
      { bufferView: 1, componentType: 5126, count, type: 'VEC4' },
      { bufferView: 2, componentType: 5126, count, type: 'VEC3' },
    ],
    animations: [{
      samplers: [{ input: 0, output: 1 }, { input: 0, output: 2 }],
      channels: [{ sampler: 0, target: { node: names.indexOf('rightUpperArm'), path: 'rotation' } }, { sampler: 1, target: { node: 0, path: 'translation' } }],
    }],
    extensions: { VRMC_vrm_animation: { specVersion: '1.0', humanoid: { humanBones: Object.fromEntries(names.map((name, node) => [name, { node }])) } } },
  }
  return glb(json, bin)
}
