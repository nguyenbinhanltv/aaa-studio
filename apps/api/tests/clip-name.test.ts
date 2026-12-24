// A clip by the name people use (apps/api/clip-name.ts).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clipNamed, notOne } from '../clip-name.ts'

const clips = [
  { name: 'KNT_S1', label: 'S1 · Level slash', labelVi: 'S1 · Chém ngang' },
  { name: 'KNT_S10', label: 'S10 · Slash and turn (Mist)', labelVi: 'S10 · Chém xoay (Sương)' },
  { name: 'guard', label: 'Guard', labelVi: 'Thế thủ' },
  { name: 'into_guard', label: 'Into guard', labelVi: 'Vào thế' },
  { name: 'stop_a', label: 'A · Stop' },
  { name: 'stop_b', label: 'B · Stop' },
  { name: 'bare' },
  { name: 'KNT_G', label: 'G · Sword guard', labelVi: 'G · Thủ kiếm' },
  { name: 'KNT_E', label: 'E · Sheathe', labelVi: 'E · Thu kiếm' },
]
const meant = (said: string) => clipNamed(clips, said).clip?.name
const fit = (said: string) => clipNamed(clips, said).fit.map((c) => c.name)

test('a clip is taken by its id, a label or a part of one, in either language, without accents', () => {
  for (const [said, name] of [['KNT_S1', 'KNT_S1'], ['s1', 'KNT_S1'], ['Level slash', 'KNT_S1'], ['chem ngang', 'KNT_S1'], ['Chém ngang', 'KNT_S1'], ['S10', 'KNT_S10'], ['mist', 'KNT_S10'], ['turn slash', 'KNT_S10'], ['guard', 'guard'], ['the thu', 'guard'], ['bar', 'bare'], ['đòn S1', 'KNT_S1'], ['the move S1', 'KNT_S1'], ['clip guard', 'guard']])
    assert.equal(meant(said), name, said)
})
test('of several that fit as well none is taken', () => {
  assert.deepEqual([meant('stop'), fit('stop'), fit('slash')], [undefined, ['stop_a', 'stop_b'], ['KNT_S1', 'KNT_S10']])
  assert.equal(notOne('knight', 'stop', clipNamed(clips, 'stop')), '2 clips of knight fit "stop": stop_a (A · Stop), stop_b (B · Stop). Take the name before the bracket.')
})
test('accents tell two apart where they are written', () => {
  assert.deepEqual([meant('Thu kiếm'), meant('thủ kiếm'.normalize('NFD')), fit('thu kiem')], ['KNT_E', 'KNT_G', ['KNT_G', 'KNT_E']])
})
test('one that does not fit is told what is near it, or where to look', () => {
  assert.match(notOne('knight', 'the blow of S1', clipNamed(clips, 'the blow of S1')), /^knight has no clip "the blow of S1"\. Near it: KNT_S1 \(S1 · Level slash\)/)
  for (const said of ['', '···', 'zzz']) assert.deepEqual(clipNamed(clips, said), { fit: [], near: [] }, said)
  assert.equal(meant('ard'), undefined, 'the middle of a word')
  assert.match(notOne('knight', 'zzz', clipNamed(clips, 'zzz')), /describe_item lists its clips/)
})
