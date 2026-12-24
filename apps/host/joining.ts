// The part of the page of a delivery (pages.ts, arrivingPage) for a project that comes again: what changes in the one that is
// there, and, where both sides changed the same thing, which of the two stays. The names in it are what somebody wrote: text
// here, each on its own (bdi), so that one written from right to left turns nothing around it. The words of both languages
// stand in one table, W, which the compiler compares:
// words: list
import type { Told } from '../api/changes.ts'
import type { Ask, Compared } from '../api/delivery.ts'
import { h, type Html, type Lang } from './html'

const percent = (level: unknown) => (typeof level === 'number' ? `${Math.round(level * 100)} %` : undefined)
const b = (text: unknown) => h`<bdi>${String(text ?? '')}</bdi>`
const W = {
  en: {
    changes: 'What changes here', nothing: 'Nothing changes: all of it is here already.', more: (n: number) => `and ${n} more`,
    first: 'Nothing came into this project from that one before. What is missing here is added. Where both have something else, you choose.',
    added: 'new', back: 'in the project again', removed: 'taken out', changed: 'changed', asMade: 'as made', empty: 'empty', to: (was: Html, now: Html) => h`from ${was} to ${now}`,
    clash: 'Both sides changed these. Which one stays?', here: 'From your computer', there: 'As it is here', rest: 'All that you do not choose one by one', restNone: 'Nothing: I choose each one',
    undo: 'One Undo in the Studio takes all of it back: panel Assets, Agents.', files: 'Files that come', again: 'You had said yes. Since then something was changed here too, so there is one more question.',
    note: 'The note of the project', part: { 'prism.presets': 'Pictures of the Prism room' } as Record<string, string>,
    thing: {
      level: (n: Html) => h`Level of the sound ${n}`, name: (n: Html) => h`Name of the model ${n}`, model: (n: Html) => h`Model ${n}`, 'skill-preset': (n: Html) => h`Skill preset ${n}`, 'shader-preset': (n: Html) => h`Shader preset ${n}`,
      effect: (n: Html) => h`Colours and settings of the effect ${n}`, 'asset-name': (n: Html) => h`Name of the asset ${n}`, asset: (n: Html) => h`Asset ${n}`, part: (n: Html) => h`Data of the tool ${n}`,
    },
    placed: (n: Html, item: Html) => h`Effect ${n} on ${item}`, at: (clip: Html, frame: number) => h`${clip}, frame ${frame}`, file: 'another version',
  },
  vi: {
    changes: 'Những gì sẽ đổi ở đây', nothing: 'Không có gì đổi: mọi thứ đã có ở đây.', more: (n: number) => `và ${n} mục nữa`,
    first: 'Trước đây chưa có gì từ dự án kia vào dự án này. Thứ gì ở đây còn thiếu sẽ được thêm. Chỗ nào hai bên khác nhau thì bạn chọn.',
    added: 'mới', back: 'có lại trong dự án', removed: 'bỏ đi', changed: 'đã đổi', asMade: 'như gốc', empty: 'trống', to: (was: Html, now: Html) => h`từ ${was} thành ${now}`,
    clash: 'Cả hai bên đều đã đổi những thứ này. Giữ bên nào?', here: 'Từ máy của bạn', there: 'Như đang có ở đây', rest: 'Mọi thứ bạn không chọn riêng', restNone: 'Không có: tôi chọn từng mục',
    undo: 'Hoàn tác một lần trong Studio là gỡ được tất cả: bảng Tài nguyên, mục Agent.', files: 'Tệp sẽ tới', again: 'Bạn đã đồng ý. Từ lúc đó ở đây cũng có thứ thay đổi, nên còn một câu hỏi nữa.',
    note: 'Ghi chú của dự án', part: { 'prism.presets': 'Ảnh của phòng Prism' } as Record<string, string>,
    thing: {
      level: (n: Html) => h`Mức âm của ${n}`, name: (n: Html) => h`Tên của model ${n}`, model: (n: Html) => h`Model ${n}`, 'skill-preset': (n: Html) => h`Preset kỹ năng ${n}`, 'shader-preset': (n: Html) => h`Preset shader ${n}`,
      effect: (n: Html) => h`Màu và thông số của hiệu ứng ${n}`, 'asset-name': (n: Html) => h`Tên của tài nguyên ${n}`, asset: (n: Html) => h`Tài nguyên ${n}`, part: (n: Html) => h`Dữ liệu của công cụ ${n}`,
    },
    placed: (n: Html, item: Html) => h`Hiệu ứng ${n} trên ${item}`, at: (clip: Html, frame: number) => h`${clip}, frame ${frame}`, file: 'phiên bản khác',
  },
}
type Words = (typeof W)[Lang]
/** The most changes, and the most questions, that the page names one by one. */
const LINES = 60, ASKS = 200

function thing(w: Words, c: Told): Html {
  const name = b(c.name ?? c.id)
  switch (c.change) {
    case 'note': return h`${w.note}`
    case 'part': return w.part[c.id] ? h`${w.part[c.id]}` : w.thing.part(name)
    case 'name': return w.thing.name(b(c.from ?? c.name))
    case 'placed-effect': return w.placed(name, b(c.where?.itemName ?? c.where?.item))
    default: return w.thing[c.change](name)
  }
}
/** What one side has. */
function value(w: Words, c: Told): Html {
  switch (c.change) {
    case 'level': return h`${percent(c.to) ?? w.asMade}`
    case 'note': return c.to === undefined ? h`${w.empty}` : h`“${b(c.to)}”`
    case 'name':
    case 'asset-name': return c.to === undefined ? h`${w.asMade}` : h`“${b(c.to)}”`
    case 'placed-effect': return c.how === 'removed' ? h`${w.removed}` : c.where?.clip ? w.at(b(c.where.clip), c.where.frame ?? 0) : h`${w[c.how]}`
    case 'asset': return h`${c.how === 'added' ? w.back : w.removed}`
    case 'model': return h`${c.how === 'changed' ? w.file : w[c.how]}`
    default: return h`${w[c.how]}`
  }
}
function line(w: Words, c: Told): Html {
  const from = c.change === 'level' ? h`${percent(c.from) ?? w.asMade}` : c.from !== undefined && ['name', 'asset-name', 'note'].includes(c.change) ? h`“${b(c.from)}”` : undefined
  // Of a note only the words that differ are told, so with none of them now the rest of it still stands.
  const now = c.change === 'note' && from && c.to === undefined ? h`${from}: ${w.removed}` : from ? w.to(from, value(w, c)) : value(w, c)
  return h`<li><span>${thing(w, c)}</span><small>${now}</small></li>`
}
function choice(w: Words, ask: Ask, i: number, required: boolean): Html {
  const one = (keep: 'here' | 'there', words: string) => h`<label class="tick"><input type="radio" name="q${i}" value="${keep}"${required && h` required`}><span>${words}: ${value(w, ask[keep])}</span></label>`
  return h`<fieldset><legend>${thing(w, ask.there.from !== undefined || ask.here.from === undefined ? ask.there : ask.here)}</legend>${one('here', w.here)}${one('there', w.there)}</fieldset>`
}

/** What will be another here, whatever is chosen below, before the yes. */
export function changesOf(lang: Lang, { changes, asks, before }: Compared): Html {
  const w = W[lang]
  return h`${!before && h`<p>${w.first}</p>`}${(changes.length > 0 || !asks.length) && h`<h2>${w.changes}</h2>`}${changes.length ? h`<ul class="rows">${changes.slice(0, LINES).map((c) => line(w, c))}${changes.length > LINES && h`<li><span>${w.more(changes.length - LINES)}</span></li>`}</ul>` : !asks.length && h`<p>${w.nothing}</p>`}${(changes.length > 0 || asks.length > 0) && h`<p class="small">${w.undo}</p>`}`
}
/** The questions, inside the form of the yes. */
export function asksOf(lang: Lang, { asks }: Compared): Html {
  const w = W[lang], many = asks.length > 1
  if (!asks.length) return h``
  return h`<h2>${w.clash}</h2>${asks.slice(0, ASKS).map((a, i) => choice(w, a, i, !many))}${asks.length > ASKS && h`<p>${w.more(asks.length - ASKS)}</p>`}
${many && h`<fieldset><legend>${w.rest}</legend>${([['here', w.here], ['there', w.there], ['', w.restNone]] as const).map(([value, words]) => h`<label class="tick"><input type="radio" name="rest" value="${value}"${!value && h` checked`}><span>${words}</span></label>`)}</fieldset>`}`
}
export const askedAgain = (lang: Lang) => h`<p role="status">${W[lang].again}</p>`
export const filesTitle = (lang: Lang) => W[lang].files
/** What the form says, for each question; nothing when one is left open. */
export function answersIn(form: URLSearchParams, asks: Ask[]) {
  const side = (v: string | null) => (v === 'here' || v === 'there' ? v : undefined), rest = side(form.get('rest'))
  const said = asks.map((a, i) => [a.field, { keep: side(form.get('q' + i)) ?? rest, of: a.of }] as const)
  return said.every(([, s]) => s.keep) ? (Object.fromEntries(said) as Record<string, { keep: 'here' | 'there'; of: string }>) : undefined
}
