// The Studio's test rooms (apps/studio/vfx/rooms/) that harbour lists in the VFX library: all of them, as cards with an
// icon (harbour has no picture of the rooms). None is harbour's own.
import type { RoomInfo } from '../../../packages/project-api/effects'
import { say } from '../../../packages/project-api/words'

const room = (id: string, range: string, title: string, topics: string, summary?: string): RoomInfo => ({ id, range, title, topics, summary, loop: 'LAB', ready: true })
export const ROOMS: RoomInfo[] = [
  room('eclipse', 'LAB', say('Eclipse', 'Nhật thực'), say('duel, magic circle', 'duel, vòng phép')),
  room('arts', 'ART', say('Six Arts', 'Lục thức'), say('move set, elements', 'bộ chiêu, nguyên tố'), say('14 moves', '14 chiêu')),
  room('brush', '05–08', say('Slash Strokes', 'Nét chém'), say('brush, slash, impact', 'cọ, nét chém, va chạm')),
  room('tempest', '09–13', 'Thiên Lôi', say('particle flow, lightning', 'dòng hạt, sét')), // words: name
  room('bloom', '14–20', 'Tứ Linh', say('elements, aura, breaking rock', 'nguyên tố, hào quang, vỡ đá')), // words: name
  room('moon', '21–30', 'Nguyệt Môn', say('gate, smoke, grass', 'cổng, khói, cỏ')), // words: name
  room('wyrm', '31–40', 'Long Ấn', say('dragon, plasma', 'rồng, plasma')), // words: name
  room('trinity', '41–50', 'Tam Ấn', say('fire, ice, lightning', 'lửa, băng, sét')), // words: name
  room('koi', '51–60', 'Cẩm Lý', say('flow map, spirit beast', 'flow map, linh thú')), // words: name
  room('prism', '61–70', say('Mixing Desk', 'Bàn phối'), say('dissolve, surroundings', 'tan biến, môi trường')),
  room('materials', 'MIT', say('Material Samples', 'Mẫu vật liệu'), say('shader, reference', 'shader, tham khảo')),
]
