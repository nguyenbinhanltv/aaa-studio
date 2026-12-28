// Who and what stands in Harbour: the keeper with a boathook, the crane, and the harbourmaster, whose file is in no copy
// of the repository.
import * as T from 'three'
import type { CharacterEntry, EquipmentModel, VrmCharacter } from '../../../packages/project-api/characters'
import type { SceneItem } from '../../../packages/project-api/scene'
import { say } from '../../../packages/project-api/words'
import { keeperMotion } from '../content/keeper'
import type { SoundKey } from '../content/sounds'

export const KEEPER = { id: 'keeper', name: say('Harbour keeper', 'Người gác cảng'), url: '/assets/harbour/keeper.glb' }
/** pipelines/keeper.mjs --private makes the file; catalog/sources.json lists it as optional. */
export const MASTER = { id: 'harbourmaster', name: say('Harbourmaster', 'Trưởng cảng'), url: '/assets/harbour/harbourmaster.glb', file: 'harbourmaster.glb' }
const HOOK = { id: 'boathook', name: say('Boathook', 'Sào móc') }

/** A pole of 1.8 m with an iron hook at its upper end, held a third of the way up. */
function boathook() {
  const it = new T.Group(), iron = new T.MeshStandardMaterial({ name: 'hook_iron', color: 0x5d6670, roughness: 0.4, metalness: 0.8 })
  it.name = 'boathook'
  const pole = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 1.8, 12), new T.MeshStandardMaterial({ name: 'hook_pole', color: 0x9b7748, roughness: 0.8 }))
  const hook = new T.Mesh(new T.TorusGeometry(0.07, 0.014, 8, 24, Math.PI * 1.3), iron), tip = new T.Mesh(new T.ConeGeometry(0.02, 0.14, 12), iron)
  pole.position.y = 0.3
  hook.position.set(0.05, 1.18, 0)
  tip.position.y = 1.27
  for (const mesh of [pole, hook, tip]) mesh.castShadow = true
  // As a blade lies, so that a motion of the keeper's can say how it is held (Clip.blade): it runs along -z.
  const edge = new T.Object3D()
  edge.name = 'boathook_edge'
  edge.rotation.x = Math.PI / 2
  it.add(pole, hook, tip, edge)
  return it
}
export const WEAPONS: EquipmentModel[] = [{ id: HOOK.id, name: HOOK.name, sub: KEEPER.name + ' · ' + say('pole', 'sào'), owner: KEEPER.id, model: boathook }]
export const EQUIPMENT: readonly CharacterEntry[] = [
  { id: 'w:' + HOOK.id, name: HOOK.name, kind: 'weapon', item: 'w:' + HOOK.id, files: [], origin: 'repo', owner: KEEPER.id, notes: say('Built in code: pole 1.8 m, iron hook.', 'Dựng bằng mã: sào 1,8 m, móc sắt.') },
]
export const BOOK: readonly CharacterEntry[] = [
  { id: KEEPER.id, name: KEEPER.name, kind: 'character', item: KEEPER.id, files: ['public/assets/harbour/keeper.glb'], origin: 'repo', rigRoot: 'Hips',
    sockets: ['RightHand'], gaze: { head: 'Head', neck: 'Neck', eyes: ['LeftEye', 'RightEye'] }, equipment: ['w:' + HOOK.id],
    spine: { version: '4.1', notes: say('27 joints in one skin.', '27 khớp trong một skin.') } },
  { id: 'crane', name: say('Quay crane', 'Cần cẩu bến'), kind: 'character', item: 'crane', files: ['projects/harbour/content/crane.ts'], origin: 'repo', notes: say('No skeleton: content/crane.ts builds and moves it in code.', 'Không có bộ xương: content/crane.ts dựng và điều khiển nó trong mã.') },
  { id: MASTER.id, name: MASTER.name, kind: 'character', item: MASTER.id, files: [], origin: 'repo' },
]
const people = say('Characters', 'Nhân vật')
export const ITEMS: SceneItem[] = [
  { id: KEEPER.id, group: people, name: KEEPER.name, sub: say('Looks after the quay', 'Trông coi bến'), box: [0, 1.7, 1.3] },
  { id: MASTER.id, group: people, name: MASTER.name, sub: say('Private model', 'Mô hình riêng'), box: [0, 1.7, 1.3] },
  { id: 'crane', group: say('Machines', 'Máy móc'), name: say('Quay crane', 'Cần cẩu bến'), sub: say('2 moves', '2 động tác'), box: [0, 2.5, 2.2] },
  { id: 'w:' + HOOK.id, group: say('Equipment', 'Trang bị'), name: HOOK.name, sub: WEAPONS[0].sub, box: [0, 1.8, 0.4] },
]

const size = { tall: 1.7, wide: 1.4 }
export const vrms = (play: (sound: SoundKey) => void): VrmCharacter[] => [
  { id: KEEPER.id, name: KEEPER.name, source: () => KEEPER.url, rows: [], motion: (file) => file, size,
    rig: { group: say('General', 'Chung'), fps: 60, idle: 'idle', warm: [], fit() {}, width: () => 2.4, height: () => 1.9, motion: async () => keeperMotion(boathook, play) } },
  { id: MASTER.id, name: MASTER.name, file: MASTER.file, source: () => MASTER.url, rows: [], motion: (file) => file, size },
]
