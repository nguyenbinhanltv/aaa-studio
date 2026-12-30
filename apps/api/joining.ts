// The part of the page of a delivery (apps/host/pages.ts, arrivingPage; fetching-page.ts) for a project that comes again: what changes in the one that is
// there, and, where both sides changed the same thing, which of the two stays. The names in it are what somebody wrote: text
// here, each on its own (bdi), so that one written from right to left turns nothing around it. The words of both languages
// stand in one table, W, which the compiler compares:
// words: list
import type { Ask, Change, Compared, Contents } from './delivery.ts'
import type { Delivery } from './deliveries.ts'
import type { Rights } from './rights.ts'
import { h, type Html, type Lang } from './html.ts'

const percent = (level: unknown) => (typeof level === 'number' ? `${Math.round(level * 100)} %` : undefined)
const b = (text: unknown) => h`<bdi>${String(text ?? '')}</bdi>`
const W = {
  en: {
    changes: 'What changes here', nothing: 'Nothing changes: all of it is here already.', none: 'Nothing changes.', more: (n: number) => `and ${n} more`,
    first: 'As far as is known here, nothing came into this project from that one before. What is missing here is added. Where the two differ, you choose.',
    added: 'new', back: 'in the project again', in: 'in the project', out: 'not in the project', removed: 'taken out', changed: 'changed', asMade: 'as made', empty: 'empty', to: (was: Html, now: Html) => h`from ${was} to ${now}`,
    clash: 'Both sides changed these. Which one stays?', differ: 'The two differ in these. Which one stays?', here: 'From your computer', there: 'As it is here',
    rest: 'All that you do not choose one by one', restNone: 'Nothing: I choose each one', unnamed: (n: number) => `And ${n} more, for which the last choice below counts.`,
    stays: 'What stays as it is here', staysText: 'Your computer has something else for these, or nothing. They were changed here, so they stay. To bring one of them all the same, change it once more on your computer.',
    undo: 'One Undo in the Studio takes it back, except characters and notes: panel Assets, Agents.', files: 'Files that come', again: 'You had said yes. Since then something was changed here too, so look at it once more. What you chose before still counts.',
    finished: 'finished', unfinished: 'not finished yet', copied: 'the one from here stays beside it as a copy', gone: 'taken out, and Undo does not bring it back',
    notes: 'Notes on frames', noteCount: (n: number) => (n === 1 ? '1 note' : `${n} notes`), pictures: (n: number) => (n === 1 ? '1 picture' : `${n} pictures`), notesJoin: 'Notes that are new here are added. Of one that is on both sides every answer stays, and the words that were changed last. No note is deleted.',
    scopes: { private: 'Only here', 'local-test': 'For testing', redistributable: 'May be shared' } as Record<string, string>, noMaker: 'maker not named',
    note: 'The note of the project', part: { 'prism.presets': 'Pictures of the Prism room' } as Record<string, string>,
    thing: {
      level: (n: Html) => h`Level of the sound ${n}`, name: (n: Html) => h`Name of the model ${n}`, model: (n: Html) => h`Model ${n}`, character: (n: Html) => h`Character ${n}`, 'skill-preset': (n: Html) => h`Skill preset ${n}`, 'shader-preset': (n: Html) => h`Shader preset ${n}`,
      effect: (n: Html) => h`Colours and settings of the effect ${n}`, 'asset-name': (n: Html) => h`Name of the asset ${n}`, asset: (n: Html) => h`Asset ${n}`, part: (n: Html) => h`Data of the tool ${n}`,
    },
    placed: { 'placed-effect': (n: Html, item: Html) => h`Effect ${n} on ${item}`, 'placed-sound': (n: Html, item: Html) => h`Sound ${n} on ${item}`, meant: (_: Html, item: Html) => h`Place of the motion check marked as meant, on ${item}`, 'motion-edit': (n: Html, item: Html) => h`Edited motion ${n} of ${item}`, given: (n: Html, item: Html) => h`Motion ${n} of ${item}` }, arms: (item: Html) => h`How far the arms of ${item} hang from the body`, at: (clip: Html, frame: number | undefined) => h`${clip}, frame ${frame ?? 0}`, file: 'another file', called: (n: Html) => h`now called “${n}”`,
    /** On the computer that fetches (fetching-page.ts), where the other side is the account. */
    home: { here: 'From your account online', staysText: 'Your account online has something else for these, or nothing. They were changed here, so they stay. To bring one of them all the same, change it once more online.' },
    one: {
      title: (model: string, project: string) => `Add ${model} to ${project}?`, text: (program: string) => `${program} wants to add one model to this project, from a file on the computer it works on.`,
      next: (n: Html) => h`the next version of ${n}`, size: 'Its size is known when it comes: 90 MB at most.', from: 'from', coming: (model: string) => `${model} is on its way`,
      comingText: 'You said yes. Your agent sends the file now. If nothing comes, ask it why.', done: (model: string, project: string) => `${model} is in ${project}`, doneText: 'One Undo in the Studio takes it back: panel Assets, Agents.',
    },
  },
  vi: {
    changes: 'Những gì sẽ đổi ở đây', nothing: 'Không có gì đổi: mọi thứ đã có ở đây.', none: 'Không có gì đổi.', more: (n: number) => `và ${n} mục nữa`,
    first: 'Theo những gì ở đây biết, trước đây chưa có gì từ dự án kia vào dự án này. Thứ gì ở đây còn thiếu sẽ được thêm. Chỗ nào hai bên khác nhau thì bạn chọn.',
    added: 'mới', back: 'có lại trong dự án', in: 'có trong dự án', out: 'không có trong dự án', removed: 'bỏ đi', changed: 'đã đổi', asMade: 'như gốc', empty: 'trống', to: (was: Html, now: Html) => h`từ ${was} thành ${now}`,
    clash: 'Cả hai bên đều đã đổi những thứ này. Giữ bên nào?', differ: 'Hai bên khác nhau ở những thứ này. Giữ bên nào?', here: 'Từ máy của bạn', there: 'Như đang có ở đây',
    rest: 'Mọi thứ bạn không chọn riêng', restNone: 'Không có: tôi chọn từng mục', unnamed: (n: number) => `Và ${n} mục nữa, theo lựa chọn cuối cùng ở dưới.`,
    stays: 'Những gì giữ nguyên như ở đây', staysText: 'Trên máy của bạn, những thứ này khác hoặc không có. Chúng đã được đổi ở đây nên giữ nguyên. Nếu vẫn muốn đưa một thứ lên, hãy sửa lại nó trên máy của bạn.',
    undo: 'Hoàn tác một lần trong Studio là gỡ được, trừ nhân vật và ghi chú: bảng Tài nguyên, mục Agent.', files: 'Tệp sẽ tới', again: 'Bạn đã đồng ý. Từ lúc đó ở đây cũng có thứ thay đổi, nên bạn xem lại một lần nữa. Những gì bạn đã chọn vẫn tính.',
    finished: 'đã làm xong', unfinished: 'chưa làm xong', copied: 'nhân vật đang có ở đây được giữ thành một bản sao bên cạnh', gone: 'bỏ đi, và Hoàn tác không lấy lại được',
    notes: 'Ghi chú trên khung hình', noteCount: (n: number) => `${n} ghi chú`, pictures: (n: number) => `${n} ảnh`, notesJoin: 'Ghi chú mà ở đây chưa có sẽ được thêm. Ghi chú có ở cả hai bên thì giữ mọi câu trả lời, và giữ lời được sửa sau cùng. Không ghi chú nào bị xóa.',
    scopes: { private: 'Chỉ dùng ở đây', 'local-test': 'Để thử', redistributable: 'Được chia sẻ' } as Record<string, string>, noMaker: 'chưa ghi tác giả',
    note: 'Ghi chú của dự án', part: { 'prism.presets': 'Ảnh của phòng Prism' } as Record<string, string>,
    thing: {
      level: (n: Html) => h`Mức âm của ${n}`, name: (n: Html) => h`Tên của model ${n}`, model: (n: Html) => h`Model ${n}`, character: (n: Html) => h`Nhân vật ${n}`, 'skill-preset': (n: Html) => h`Preset kỹ năng ${n}`, 'shader-preset': (n: Html) => h`Preset shader ${n}`,
      effect: (n: Html) => h`Màu và thông số của hiệu ứng ${n}`, 'asset-name': (n: Html) => h`Tên của tài nguyên ${n}`, asset: (n: Html) => h`Tài nguyên ${n}`, part: (n: Html) => h`Dữ liệu của công cụ ${n}`,
    },
    placed: { 'placed-effect': (n: Html, item: Html) => h`Hiệu ứng ${n} trên ${item}`, 'placed-sound': (n: Html, item: Html) => h`Âm thanh ${n} trên ${item}`, meant: (_: Html, item: Html) => h`Chỗ của phần soát lỗi được đánh dấu là cố ý, trên ${item}`, 'motion-edit': (n: Html, item: Html) => h`Bản sửa ${n} của ${item}`, given: (n: Html, item: Html) => h`Động tác ${n} của ${item}` }, arms: (item: Html) => h`Khoảng cách từ tay tới thân của ${item}`, at: (clip: Html, frame: number | undefined) => h`${clip}, frame ${frame ?? 0}`, file: 'tệp khác', called: (n: Html) => h`nay tên là “${n}”`,
    home: { here: 'Từ tài khoản online', staysText: 'Trên tài khoản online, những thứ này khác hoặc không có. Chúng đã được đổi ở đây nên giữ nguyên. Nếu vẫn muốn lấy một thứ về, hãy sửa lại nó trên bản online.' },
    one: {
      title: (model: string, project: string) => `Thêm ${model} vào ${project}?`, text: (program: string) => `${program} muốn thêm một model vào dự án này, từ một tệp trên máy mà chương trình đang làm việc.`,
      next: (n: Html) => h`phiên bản tiếp theo của ${n}`, size: 'Dung lượng chỉ biết khi tệp tới: nhiều nhất 90 MB.', from: 'từ', coming: (model: string) => `${model} đang được gửi lên`,
      comingText: 'Bạn đã đồng ý. Agent sẽ gửi tệp ngay bây giờ. Nếu không thấy gì tới, hãy hỏi agent vì sao.', done: (model: string, project: string) => `${model} đã ở trong ${project}`, doneText: 'Hoàn tác một lần trong Studio là gỡ được: bảng Tài nguyên, mục Agent.',
    },
  },
}
type Words = (typeof W)[Lang]
/** Which side the page stands on: the site, or the computer that fetches. */
export type Side = 'online' | 'computer'
const wordsAt = (lang: Lang, side: Side): Words => (side === 'computer' ? { ...W[lang], ...W[lang].home } : W[lang])
/** The most changes, and the most questions, that the page names one by one. What is taken out, and every
 *  model and character, always is. */
const LINES = 60, ASKS = 200

/** What a model may be used for, and whose it is. */
const mark = (w: Words, r: Rights) => h`${w.scopes[r.scope]}, ${r.author ? b(r.author) : w.noMaker}${r.licence && h`, ${b(r.licence)}`}`
export const rightsOf = (lang: Lang, r: Rights) => mark(W[lang], r)

function thing(w: Words, c: Change): Html {
  const name = b(c.name ?? c.id)
  switch (c.change) {
    case 'note': return h`${w.note}`
    case 'part': return Object.hasOwn(w.part, c.id) ? h`${w.part[c.id]}` : w.thing.part(name)
    case 'name': return w.thing.name(b(c.from ?? c.name))
    case 'motion-edit':
    case 'given':
    case 'meant':
    case 'placed-effect':
    case 'placed-sound': {
      const item = c.where ? b(c.where.itemName ?? c.where.item) : h`…`
      return c.change === 'given' && c.name === undefined ? w.arms(item) : w.placed[c.change](name, item)
    }
    default: return w.thing[c.change](name)
  }
}
/** Several things said of one, with commas. */
const list = (all: (Html | false | undefined)[]) => all.filter((x) => !!x).map((x, i) => (i ? h`, ${x}` : x))
/** What one side has. */
function value(w: Words, c: Change): Html {
  switch (c.change) {
    case 'level': return h`${percent(c.to) ?? w.asMade}`
    case 'note': return c.to === undefined ? h`${w.empty}` : h`“${b(c.to)}”`
    case 'name':
    case 'asset-name': return c.to === undefined ? h`${w.asMade}` : h`“${b(c.to)}”`
    case 'asset': return h`${c.how === 'removed' ? w.removed : c.how === 'added' ? w.back : w.in}`
    case 'model': {
      if (c.how === 'removed') return h`${w.removed}`
      const said = list([c.how === 'added' ? h`${w.added}` : c.file && h`${w.file}`, !!c.label && w.called(b(c.label)), c.rights && mark(w, c.rights)])
      return said.length ? h`${said}` : h`${w.in}`
    }
    case 'character': return c.how === 'removed' ? h`${w.gone}` : h`${list([h`${w[c.how]}`, !!c.label && w.called(b(c.label))])}`
    default: return h`${list([c.where?.clip && c.how !== 'removed' ? w.at(b(c.where.clip), c.where.frame) : h`${w[c.how]}`, !!c.detail && b(c.detail)])}`
  }
}
/** The same of a thing that stays: nothing happens to it. */
const standing = (w: Words, c: Change) => (['level', 'note', 'name', 'asset-name'].includes(c.change) ? value(w, c) : h`${c.how === 'removed' ? w.out : w.in}`)
function line(w: Words, c: Change): Html {
  const from = c.change === 'level' ? h`${percent(c.from) ?? w.asMade}` : c.from !== undefined && ['name', 'asset-name', 'note'].includes(c.change) ? h`“${b(c.from)}”` : undefined
  const now = c.change === 'note' && from && c.to === undefined ? h`${from}: ${w.removed}` : from ? w.to(from, value(w, c)) : value(w, c)
  return h`<li><span>${thing(w, c)}</span><small>${now}</small></li>`
}
function choice(w: Words, ask: Ask, i: number, required: boolean): Html {
  const copied = ask.here.change === 'character' && ask.here.how === 'changed'
  const one = (keep: 'here' | 'there', words: string) => h`<label class="tick"><input type="radio" name="q${i}" value="${keep}"${required && h` required`}><span>${words}: ${value(w, ask[keep])}${keep === 'here' && copied && h`<small>${w.copied}</small>`}</span></label>`
  return h`<fieldset><legend>${thing(w, ask.there.from !== undefined || ask.here.from === undefined ? ask.there : ask.here)}</legend>${one('here', w.here)}${one('there', w.there)}</fieldset>`
}
const rows = (lines: Html[], more = 0, w: Words) => h`<ul class="rows">${lines}${more > 0 && h`<li><span>${w.more(more)}</span></li>`}</ul>`

/** What will be another here, whatever is chosen below, before the yes; and what differs and stays. `comes`: something else
 *  comes all the same, such as notes. */
export function changesOf(lang: Lang, { changes, asks, stays, more, before }: Compared, comes: boolean, side: Side = 'online'): Html {
  const w = wordsAt(lang, side), first = changes.filter((c) => c.how === 'removed').concat(changes.filter((c) => c.how !== 'removed' && (c.change === 'model' || c.change === 'character'))), rest = changes.filter((c) => !first.includes(c))
  const some = changes.length > 0
  return h`${!before && h`<p>${w.first}</p>`}${(some || (!asks.length && !comes)) && h`<h2>${w.changes}</h2>`}${some ? rows([...first, ...rest.slice(0, LINES)].map((c) => line(w, c)), rest.length - LINES, w) : !asks.length && !comes && h`<p>${stays.length ? w.none : w.nothing}</p>`}${(some || asks.length > 0) && h`<p class="small">${w.undo}</p>`}
${stays.length > 0 && h`<details${!some && !asks.length && h` open`}><summary>${w.stays} (${stays.length + more})</summary><p class="small">${w.staysText}</p>${rows(stays.map((c) => h`<li><span>${thing(w, c)}</span><small>${standing(w, c)}</small></li>`), more, w)}</details>`}`
}
/** `joined`: it is joined with what is here, also when none of its files is still to come. */
type Row = { name: Html; said?: string; files: { hash: string; bytes: number }[]; joined?: boolean }
/** What comes of the workshop, and the notes: each with its files. */
export function workshopRows(lang: Lang, { characters = [], notes }: Contents): Row[] {
  const w = W[lang]
  return [
    ...characters.map((c): Row => ({ name: w.thing.character(b(c.label)), said: c.finished ? w.finished : w.unfinished, files: [c.state, ...c.files, ...c.thumbs, ...(c.vrm ? [c.vrm] : [])] })),
    ...(notes ? [{ name: h`${w.notes}`, said: [w.noteCount(notes.count), ...(notes.pictures.length ? [w.pictures(notes.pictures.length)] : [])].join(', '), files: [notes, ...notes.pictures], joined: true }] : []),
  ]
}
export const notesJoined = (lang: Lang) => h`<p class="small">${W[lang].notesJoin}</p>`
/** The questions, inside the form of the yes. */
export function asksOf(lang: Lang, { asks, before }: Compared, side: Side = 'online'): Html {
  const w = wordsAt(lang, side), many = asks.length > 1
  if (!asks.length) return h``
  return h`<h2>${before ? w.clash : w.differ}</h2>${asks.slice(0, ASKS).map((a, i) => choice(w, a, i, !many))}${asks.length > ASKS && h`<p>${w.unnamed(asks.length - ASKS)}</p>`}
${many && h`<fieldset><legend>${w.rest}</legend>${([['here', w.here], ['there', w.there], ['', w.restNone]] as const).map(([value, words]) => h`<label class="tick"><input type="radio" name="rest" value="${value}"${!value && h` checked`}><span>${words}</span></label>`)}</fieldset>`}`
}
/** The words for a delivery that brings one model, and what is said of the model. */
export function oneModel(lang: Lang, { name, was, ...r }: NonNullable<Delivery['one']>) {
  const w = W[lang]
  return {
    ...w.one,
    row: h`<ul class="rows"><li><span>${b(name)}<small>${mark(w, { ...r, scope: 'private' })}, ${w.one.from} ${b(r.source)}${was !== undefined && h`, ${w.one.next(b(was))}`}</small></span></li></ul><p class="small">${w.one.size}</p>`,
  }
}
export const askedAgain = (lang: Lang) => h`<p role="status">${W[lang].again}</p>`
export const filesTitle = (lang: Lang) => W[lang].files
/** What the form says, for each question; nothing when one is left open. */
export function answersIn(form: URLSearchParams, asks: Ask[]) {
  const side = (v: string | null) => (v === 'here' || v === 'there' ? v : undefined), rest = side(form.get('rest'))
  const said = asks.map((a, i) => [a.field, { keep: (i < ASKS ? side(form.get('q' + i)) : undefined) ?? rest, of: a.of }] as const)
  return said.every(([, s]) => s.keep) ? (Object.fromEntries(said) as Record<string, { keep: 'here' | 'there'; of: string }>) : undefined
}
