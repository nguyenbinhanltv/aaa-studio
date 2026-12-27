// The keeper's clips, worked out from the second they are at: no motion file. A pose is a few turned joints of the
// humanoid (radians, on the axes of a figure that faces +Z), so any frame is the same whenever it is asked for.
import type { VRM } from '@pixiv/three-vrm'
import type { Object3D } from 'three'
import type { MotionPlayer, RigMotion } from '../../../packages/project-api/characters'
import { say } from '../../../packages/project-api/words'
import type { SoundKey } from './sounds'

type Bone = 'hips' | 'spine' | 'chest' | 'head' | `${'left' | 'right'}${'UpperArm' | 'LowerArm' | 'Hand' | 'UpperLeg' | 'LowerLeg' | 'Foot'}`
type Pose = Partial<Record<Bone, [x: number, y: number, z: number]>>
type Take = RigMotion['takes'][number] & {
  pose(t: number): Pose
  /** How high (m) the hips rise and how far (m) the figure goes forward. */
  lift?(t: number): number
  travel?(t: number): number
  face?(t: number): Record<string, number>
  /** What it sounds with, at which second. */
  sounds?: [at: number, sound: SoundKey][]
}

const { PI, sin, cos, abs, max, min } = Math
const TAU = PI * 2
/** From 0 to 1 between two seconds, without a corner. */
const ease = (t: number, from: number, to: number) => {
  const u = min(1, max(0, (t - from) / (to - from)))
  return u * u * (3 - 2 * u)
}
/** Up from `a` to `b`, down again from `c` to `d`. */
const between = (t: number, a: number, b: number, c: number, d: number) => ease(t, a, b) * (1 - ease(t, c, d))
/** The arms hang: the figure is made with both held out. */
const DOWN = 1.25
const arms = (left: number, right = left): Pose => ({ leftUpperArm: [0, 0, -left], rightUpperArm: [0, 0, right] })

/** One stroke of the boathook: drawn back until `hit`, then down in front. */
const stroke = (t: number, hit: number, end: number, reach: number): Pose => {
  const back = between(t, 0, hit * 0.7, hit * 0.75, hit + 0.02), down = between(t, hit * 0.75, hit + 0.02, hit + 0.15, end)
  return {
    ...arms(DOWN),
    rightUpperArm: [-reach * down - 2.7 * back, 0, DOWN],
    rightLowerArm: [-0.7 * back, 0, 0],
    chest: [0.25 * down, 0.35 * back - 0.4 * down, 0],
    leftUpperLeg: [-0.35 * down, 0, 0],
    leftLowerLeg: [0.35 * down, 0, 0],
  }
}
const work = say('Work', 'Việc ở bến'), moving = say('Moving', 'Di chuyển'), boathook = say('Boathook', 'Sào móc'), flags = say('Flag signals', 'Hiệu cờ')

const walk = (t: number, length: number): Pose => {
  const u = (t / length) * TAU
  return {
    ...arms(DOWN),
    leftUpperLeg: [-0.45 * sin(u), 0, 0], rightUpperLeg: [0.45 * sin(u), 0, 0],
    leftLowerLeg: [0.5 * max(0, cos(u)), 0, 0], rightLowerLeg: [0.5 * max(0, -cos(u)), 0, 0],
    leftUpperArm: [0.3 * sin(u), 0, -DOWN], rightUpperArm: [-0.3 * sin(u), 0, DOWN],
  }
}

/** Where each arm points for a letter, in eighths of a turn from straight down: the flag alphabet of ships. */
const LETTERS: Record<string, [right: number, left: number]> = {
  A: [1, 0], B: [2, 0], C: [3, 0], D: [4, 0], E: [0, 3], F: [0, 2], G: [0, 1], H: [2, 1], I: [3, 1], K: [1, 4], L: [1, 3], M: [1, 2],
  N: [1, 1], O: [2, 3], P: [2, 4], Q: [2, 3.5], R: [2, 2], S: [2, 1.5], T: [3, 4], U: [3, 3], V: [4, 1], W: [3.5, 2], X: [3.5, 1], Y: [3, 2], Z: [2.5, 1],
}
/** A letter: both flags go out, stand still, and come back. */
const letter = (name: string, [right, left]: [number, number]): Take => ({
  name: 'HBR_FLAG_' + name, label: say(`Letter ${name}`, `Chữ ${name}`), group: flags, dur: 1, loop: false,
  pose(t) {
    const out = between(t, 0, 0.3, 0.7, 1), at = (eighths: number) => PI / 2 - (eighths * PI) / 4
    return arms(DOWN + (at(left) - DOWN) * out, DOWN + (at(right) - DOWN) * out)
  },
})

const STEP = 1.2
/** The boathook as a blade is held. */
const HELD = { node: 'boathook_edge', hand: 'right' } as const
export const TAKES: readonly Take[] = [
  { name: 'idle', label: say('Idle', 'Đứng chờ'), dur: 4, loop: true,
    pose: (t) => ({ ...arms(DOWN + 0.02 * sin((t / 4) * TAU)), chest: [0.03 * sin((t / 4) * TAU), 0, 0], head: [0, 0.15 * sin((t / 4) * TAU), 0] }),
    face: (t) => ({ blink: between(t % 2, 1.7, 1.76, 1.8, 1.88) }) },
  { name: 'walk', label: say('Walk', 'Đi bộ'), group: moving, dur: STEP, loop: true, cycles: 3, pose: (t) => walk(t, STEP), travel: (t) => t * 1.1 },
  // Half the frames of the others: a clip keeps its own rate.
  { name: 'jog', label: say('Jog', 'Chạy chậm'), group: moving, fps: 30, dur: 0.8, loop: true, pose: (t) => walk(t, 0.8), travel: (t) => t * 2.2, lift: (t) => 0.04 * abs(sin((t / 0.8) * TAU)) },
  // One long clip, by named parts: a round of the quay.
  { name: 'HBR_ROUND', label: say('Round of the quay', 'Đi tuần quanh bến'), group: work, dur: 18, loop: false,
    phases: [[0, say('sets out', 'lên đường')], [6, say('looks out to sea', 'nhìn ra biển')], [12, say('comes back', 'quay về')]],
    pose(t) {
      if (t < 6 || t > 12) return walk(t, STEP)
      const shades = between(t, 6, 6.6, 11.4, 12)
      return { ...arms(DOWN, DOWN - 2 * shades), rightLowerArm: [0, 1.6 * shades, 0], head: [0, 0.6 * sin(((t - 6) / 6) * TAU), 0] }
    } },
  { name: 'HBR_BELL', label: say('Rings the bell', 'Rung chuông'), group: work, dur: 2, loop: false, stays: true, sounds: [[0.6, 'bell'], [1.3, 'bell']],
    pose: (t) => ({ ...arms(DOWN), rightUpperArm: [0, 0, DOWN - 2.2 * between(t, 0, 0.3, 1.6, 2)], rightLowerArm: [0, 0, 0.5 * (between(t, 0.4, 0.6, 0.62, 0.9) + between(t, 1.1, 1.3, 1.32, 1.6))] }) },
  { name: 'HBR_WAVE', label: 'Vẫy thuyền', // words: name
    group: work, fps: 30, dur: 2.5, loop: false,
    pose: (t) => ({ ...arms(DOWN), leftUpperArm: [0, 0, -DOWN + 2.3 * between(t, 0, 0.4, 2, 2.5)], leftLowerArm: [0, 0, 0.5 * sin(t * 9) * between(t, 0.3, 0.6, 1.9, 2.3)] }),
    face: (t) => ({ happy: between(t, 0, 0.4, 2, 2.5) }) },
  { name: 'HBR_NET', label: 'Kéo lưới đêm', // words: name
    group: work, dur: 2, loop: false,
    pose: (t) => ({ ...arms(DOWN), leftUpperArm: [-1.2 + 0.5 * between(t, 0.2, 0.9, 1.1, 1.8), 0, -DOWN], rightUpperArm: [-1.2 + 0.5 * between(t, 0.2, 0.9, 1.1, 1.8), 0, DOWN], spine: [0.3 - 0.4 * between(t, 0.2, 0.9, 1.1, 1.8), 0, 0] }) },
  { name: 'HBR_ROPE_1', label: say('Coils the rope', 'Cuộn dây'), group: work, dur: 3, loop: false, pose: (t) => ({ ...arms(DOWN), leftUpperArm: [-0.6, 0, -DOWN], leftLowerArm: [0, 0.9 + 0.4 * sin(t * 5), 0], rightUpperArm: [-0.6, 0, DOWN], rightLowerArm: [0, -0.9 + 0.4 * cos(t * 5), 0] }) },
  { name: 'HBR_ROPE_2', label: say('Throws the rope', 'Ném dây'), group: work, dur: 1.5, loop: false, sounds: [[0.7, 'rope']], pose: (t) => stroke(t, 0.7, 1.5, 1.4) },
  { name: 'HBR_ROPE_3', label: say('Hauls the rope in', 'Kéo dây vào'), group: work, dur: 2.4, loop: false, pose: (t) => ({ ...arms(DOWN), leftUpperArm: [-1 + 0.3 * sin(t * 5), 0, -DOWN], rightUpperArm: [-1 - 0.3 * sin(t * 5), 0, DOWN], spine: [-0.15, 0, 0] }) },
  { name: 'HBR_HALT_1', label: say('Halts', 'Dừng bước'), group: moving, dur: 0.8, loop: false, pose: (t) => walk(ease(t, 0, 0.6) * STEP * 0.5, STEP) },
  { name: 'HBR_HALT_2', label: say('Halts and turns', 'Dừng rồi quay lại'), group: moving, dur: 1.2, loop: false, pose: (t) => ({ ...arms(DOWN), hips: [0, PI * ease(t, 0.3, 1), 0] }) },
  { name: 'HBR_H1', label: 'H1 · ' + say('Heavy downward hook', 'Bổ sào nặng'), group: boathook, dur: 1.5, loop: false, blade: HELD, hits: [0.6], swings: [[0.45, 0.62]], cancel: 1, footLocks: [[0, 0.65, 1.2]], sounds: [[0.45, 'swing'], [0.6, 'clang']], pose: (t) => stroke(t, 0.6, 1.5, 1) },
  { name: 'HBR_H2', label: 'H2 · ' + say('Heavy double hook', 'Bổ sào hai nhịp'), group: boathook, dur: 2, loop: false, blade: { ...HELD, drawn: [[0.3, 1.7]] }, hits: [0.5, 1.3], swings: [[0.35, 0.52], [1.15, 1.32]], cancel: 1.6, sounds: [[0.35, 'swing'], [0.5, 'clang'], [1.15, 'swing'], [1.3, 'clang']], pose: (t) => (t < 0.9 ? stroke(t, 0.5, 0.9, 1.3) : stroke(t - 0.9, 0.4, 1.1, 1)) },
  { name: 'HBR_A1', label: 'A1 · ' + say('Quick poke', 'Chọc nhanh'), group: boathook, dur: 0.7, loop: false, hits: [0.25], swings: [[0.15, 0.27]], cancel: 0.45, sounds: [[0.15, 'swing']], pose: (t) => stroke(t, 0.25, 0.7, 1.5) },
  ...Object.entries(LETTERS).map(([name, at]) => letter(name, at)),
]

/** The clips as the Studio plays them. The boathook lies along the arm, so that it points where the arm does. */
export function keeperMotion(boathookOf: () => Object3D, play: (sound: SoundKey) => void): RigMotion {
  const byName = new Map(TAKES.map((t) => [t.name, t]))
  return {
    takes: TAKES.map(({ pose: _, lift: _l, travel: _t, face: _f, sounds: _s, ...take }) => take),
    travel: (name, t) => byName.get(name)?.travel?.(t) ?? 0,
    create(model: VRM): MotionPlayer {
      const joint = (bone: Bone) => model.humanoid.getNormalizedBoneNode(bone)!
      const hips = joint('hips').position.clone(), prop = boathookOf()
      prop.rotation.z = PI / 2
      prop.position.x = -0.08
      joint('rightHand').add(prop)
      let was = { name: '', t: 0 }
      return {
        head: joint('head'),
        held: [{ prop, at: { bone: 'rightHand' } }],
        pose(name, t) {
          const take = byName.get(name)
          if (!take) return
          model.humanoid.resetNormalizedPose()
          for (const [bone, turn] of Object.entries(take.pose(t))) joint(bone as Bone).rotation.set(...turn)
          joint('hips').position.copy(hips).y += take.lift?.(t) ?? 0
          const face = take.face?.(t) ?? {}
          model.expressionManager?.resetValues()
          for (const [expression, value] of Object.entries(face)) model.expressionManager?.setValue(expression, value)
          prop.visible = take.group === boathook
          // A sound begins when its second is passed while the clip plays: a frame on, never on a jump.
          const step = was.name === name ? t - was.t : t
          if (step > 0 && step < 0.11) for (const [at, sound] of take.sounds ?? []) if (at > t - step && at <= t) play(sound)
          was = { name, t }
          model.update(max(0, min(step, 0.1)))
        },
        capture() {},
      }
    },
  }
}
