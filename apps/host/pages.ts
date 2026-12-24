// The pages of a hosted Studio that are not the Studio: signing in, your account, the people, personal data. Plain pages
// made here, in the two languages, with forms and without a script. Their colours are the Studio's. The words of both stand
// in one table, W, which the compiler compares:
// words: list
import tokens from '../studio/styles/tokens.css'
import own from './pages.css'
import type { Person } from '../api/people.ts'
import { days, GRACE, NEARLY, PLANS, planOf, type Plan } from '../api/plans.ts'
import type { Use } from '../api/usage.ts'

export const styles = tokens + own // no script here, so no theme to choose: the dark one, as the Studio before it is told
export type Lang = 'en' | 'vi'
type Html = { html: string }
type Part = Html | string | number | false | null | undefined | Part[]
const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const text = (p: Part): string => (Array.isArray(p) ? p.map(text).join('') : p && typeof p === 'object' ? p.html : p || p === 0 ? escape(String(p)) : '')
/** What stands in it is text, unless it came out of h itself. */
export const h = (parts: TemplateStringsArray, ...values: Part[]): Html => ({ html: parts.reduce((all, part, i) => all + text(values[i - 1]) + part) })

const W = {
  en: {
    signIn: 'Sign in', invited: 'You are invited', needInvite: 'The Studio is open by invitation for now. If you have an account, sign in. If you were sent a link, open that link.',
    invitedText: 'Choose the account you want to use here. No password is made, and the Studio cannot see yours.',
    with: (p: string) => `Continue with ${p}`, agree: (a: Html) => h`I have read <a href="${a}">what is kept about me</a> and agree to it.`,
    privacy: 'Your data', back: 'Back to the front page', studio: 'Open the Studio', account: 'Your account', people: 'People', signOut: 'Sign out',
    errors: {
      invite_needed: 'There is no account for this sign-in, and no invitation came with it. If you were sent a link, open it again.', blocked: 'This account is closed.',
      account_not_linked: 'There is an account with this e-mail address, made with the other button. Sign in with that one. You can add this one on the account page.',
      bad_invite: 'This invitation was used already, or its time is over. Ask for a new one.', agree: 'Tick the box to go on.', access_denied: 'The sign-in was stopped.',
      'account_already_linked_to_different_user': 'This one belongs to another account here.', confirm: 'The address you typed is not the one of this account. Nothing was deleted.', other: 'The sign-in did not work. Try again.',
    } as Record<string, string>,
    plan: 'Plan', plans: { free: 'Free', premium: 'Premium', owner: 'Owner' }, until: (d: string) => `until ${d}`, noEnd: 'without an end', over: (d: string, stay: string) => `ended on ${d}; its limits stay until ${stay}`,
    storage: 'Storage', projects: 'Projects', characters: 'Characters', of: (a: string, b: string) => `${a} of ${b}`,
    nearly: 'Nearly full.', full: 'Full. Delete what you do not need: models for good, in the library, or characters in the workshop.',
    counted: 'Older versions of your models count. What you delete can be brought back for a while and counts until then.',
    keeps: (bin: number, history: string) => `Deleted models and characters can be brought back for ${bin} days. Of a project's history ${history} stay. Of files that are gone the server keeps copies for up to 30 days, at most half as much as your storage; above that the oldest go first.`,
    last: (n: number) => `the last ${n} versions`, days: (n: number) => `the versions of the last ${n} days`,
    ways: 'How you sign in', add: (p: string) => `Add ${p}`, remove: 'Remove',
    sessions: 'Where you are signed in', here: 'this browser', seen: (d: string) => `last used ${d}`, end: 'Sign out there', endAll: 'Sign out everywhere', unknown: 'Unknown browser',
    take: 'Take your work with you', takeText: 'One file with everything: projects with their history, models, characters, notes.', download: 'Download everything',
    leave: 'Delete the account', leaveText: 'Your projects, models, characters and notes are deleted at once and nobody can bring them back. The encrypted backups let go of them within about a month. Download your work first.',
    leaveConfirm: (mail: string) => `Type ${mail} to confirm`, leaveDo: 'Delete everything', gone: 'Your account is deleted', goneText: 'What you made is being erased now. You can close this page.',
    ownerStays: 'This account runs the server. It cannot be deleted here.',
    invite: 'Invite', forWhom: 'For whom', make: 'Make an invitation', made: 'Send this link. It is shown once, works once and ends in 14 days.', open: 'Open invitations', ends: (d: string) => `ends ${d}`, withdraw: 'Withdraw',
    everybody: 'Accounts', since: (d: string) => `since ${d}`, blocked: 'closed', leaving: 'being deleted', block: 'Close', unblock: 'Open again', give: 'Give Premium', months: (n: number) => (n === 1 ? '1 month' : `${n} months`), endPremium: 'End Premium',
    room: (a: string, b: string) => `Used by everybody: ${a}. Promised: ${b}.`, language: 'Tiếng Việt',
    data: h`<p>The Studio on this site is run by one person, for friends who were invited. This page says what it keeps about you.</p>
      <h2>What is kept</h2><ul><li>Your name, e-mail address and the address of your picture, as Google or GitHub gives them when you sign in. Never your password, and no key to your account there.</li><li>When you signed in last and with which browser, so that you can see it and end it. Not your Internet address.</li><li>What you make: projects, models, characters, notes.</li></ul>
      <h2>What for</h2><p>To let you in, and to keep your work for you. It is not sold, not used for advertising and not given to anybody. There is no tracking. The owner of the server sees your name, address, plan and how much you use. Their page does not open your projects.</p>
      <h2>Where, and how long</h2><p>On the owner's own server in Vietnam. Encrypted copies leave it: to the owner's computer, and to Cloudflare, which carries this site and cannot read the copies. Your data stays until you delete it. Backups let go of it within about a month.</p>
      <h2>What you can do</h2><p>On the account page you can see it, download all of it and delete the account. You can take back your agreement at any time by deleting the account.</p>
      <h2>If something is wrong</h2><p>If work here is yours and should not be, or if you find a hole in the server, write to the owner:`,
  },
  vi: {
    signIn: 'Đăng nhập', invited: 'Bạn được mời', needInvite: 'Hiện Studio chỉ mở cho người được mời. Nếu đã có tài khoản, bạn đăng nhập. Nếu được gửi một liên kết, bạn mở liên kết đó.',
    invitedText: 'Chọn tài khoản bạn muốn dùng ở đây. Bạn không phải tạo mật khẩu, và Studio không thấy mật khẩu của bạn.',
    with: (p: string) => `Tiếp tục với ${p}`, agree: (a: Html) => h`Tôi đã đọc <a href="${a}">Studio lưu gì về tôi</a> và đồng ý.`,
    privacy: 'Dữ liệu của bạn', back: 'Về trang đầu', studio: 'Mở Studio', account: 'Tài khoản', people: 'Mọi người', signOut: 'Đăng xuất',
    errors: {
      invite_needed: 'Chưa có tài khoản nào cho lần đăng nhập này, và không có thư mời đi kèm. Nếu được gửi một liên kết, bạn mở lại liên kết đó.', blocked: 'Tài khoản này đã bị đóng.',
      account_not_linked: 'Đã có tài khoản dùng địa chỉ email này, tạo bằng nút kia. Bạn đăng nhập bằng nút đó, rồi thêm nút này trong trang Tài khoản.',
      bad_invite: 'Thư mời này đã được dùng hoặc đã hết hạn. Bạn hãy xin thư mới.', agree: 'Bạn cần đánh dấu vào ô đồng ý để tiếp tục.', access_denied: 'Lần đăng nhập đã bị dừng.',
      'account_already_linked_to_different_user': 'Tài khoản này đang thuộc về một người khác ở đây.', confirm: 'Địa chỉ bạn gõ không phải địa chỉ của tài khoản này. Chưa có gì bị xóa.', other: 'Đăng nhập không thành công. Bạn thử lại nhé.',
    } as Record<string, string>,
    plan: 'Gói', plans: { free: 'Free', premium: 'Premium', owner: 'Chủ máy chủ' }, until: (d: string) => `đến ${d}`, noEnd: 'không có ngày kết thúc', over: (d: string, stay: string) => `đã hết ngày ${d}; hạn mức của gói còn giữ đến ${stay}`,
    storage: 'Dung lượng', projects: 'Dự án', characters: 'Nhân vật', of: (a: string, b: string) => `${a} trên ${b}`,
    nearly: 'Sắp đầy.', full: 'Đã đầy. Bạn hãy xóa những gì không cần: xóa hẳn model trong thư viện, hoặc xóa nhân vật trong xưởng.',
    counted: 'Các phiên bản cũ của model cũng được tính. Thứ bạn xóa vẫn khôi phục được một thời gian và vẫn được tính trong lúc đó.',
    keeps: (bin: number, history: string) => `Model và nhân vật đã xóa khôi phục được trong ${bin} ngày. Lịch sử dự án giữ ${history}. Với file đã mất, máy chủ giữ bản sao tối đa 30 ngày và không quá một nửa dung lượng của bạn; vượt mức đó thì bản cũ nhất bị bỏ trước.`,
    last: (n: number) => `${n} phiên bản gần nhất`, days: (n: number) => `các phiên bản trong ${n} ngày gần nhất`,
    ways: 'Cách bạn đăng nhập', add: (p: string) => `Thêm ${p}`, remove: 'Gỡ',
    sessions: 'Nơi bạn đang đăng nhập', here: 'trình duyệt này', seen: (d: string) => `dùng lần cuối ${d}`, end: 'Đăng xuất ở đó', endAll: 'Đăng xuất mọi nơi', unknown: 'Trình duyệt không rõ',
    take: 'Mang dữ liệu đi', takeText: 'Một file chứa tất cả: dự án kèm lịch sử, model, nhân vật, ghi chú.', download: 'Tải tất cả',
    leave: 'Xóa tài khoản', leaveText: 'Dự án, model, nhân vật và ghi chú của bạn bị xóa ngay, không ai khôi phục được. Các bản sao lưu đã mã hóa sẽ hết trong vòng 30 ngày. Bạn nên tải dữ liệu về trước.',
    leaveConfirm: (mail: string) => `Gõ ${mail} để xác nhận`, leaveDo: 'Xóa tất cả', gone: 'Đã xóa tài khoản', goneText: 'Những gì bạn đã làm đang được xóa. Bạn có thể đóng trang này.',
    ownerStays: 'Tài khoản này đang vận hành máy chủ nên không xóa được ở đây.',
    invite: 'Mời người mới', forWhom: 'Mời ai', make: 'Tạo thư mời', made: 'Gửi liên kết này đi. Nó chỉ hiện một lần, dùng được một lần và hết hạn sau 14 ngày.', open: 'Thư mời chưa dùng', ends: (d: string) => `hết hạn ${d}`, withdraw: 'Thu hồi',
    everybody: 'Các tài khoản', since: (d: string) => `từ ${d}`, blocked: 'đã đóng', leaving: 'đang xóa', block: 'Đóng', unblock: 'Mở lại', give: 'Tặng Premium', months: (n: number) => `${n} tháng`, endPremium: 'Dừng Premium',
    room: (a: string, b: string) => `Mọi người đang dùng: ${a}. Đã hứa: ${b}.`, language: 'English',
    data: h`<p>Studio trên trang này do một người vận hành, cho những người bạn được mời. Trang này nói Studio lưu gì về bạn.</p>
      <h2>Lưu những gì</h2><ul><li>Tên, địa chỉ email và địa chỉ ảnh đại diện của bạn, đúng như Google hoặc GitHub đưa khi bạn đăng nhập. Không bao giờ có mật khẩu, và không giữ khóa nào vào tài khoản của bạn ở đó.</li><li>Lần đăng nhập gần nhất và trình duyệt đã dùng, để bạn xem và kết thúc được. Không lưu địa chỉ Internet của bạn.</li><li>Những gì bạn làm: dự án, model, nhân vật, ghi chú.</li></ul>
      <h2>Để làm gì</h2><p>Để cho bạn vào và giữ công sức của bạn. Không bán, không dùng cho quảng cáo, không đưa cho ai. Không có theo dõi. Chủ máy chủ thấy tên, địa chỉ, gói và mức dùng của bạn. Trang của họ không mở được dự án của bạn.</p>
      <h2>Ở đâu và bao lâu</h2><p>Trên máy chủ riêng của chủ máy chủ, ở Việt Nam. Có bản sao đã mã hóa rời khỏi máy chủ: tới máy tính của chủ máy chủ, và tới Cloudflare, nơi chuyển trang này và không đọc được các bản sao. Dữ liệu của bạn được giữ đến khi bạn xóa. Các bản sao lưu sẽ hết trong vòng 30 ngày.</p>
      <h2>Bạn làm được gì</h2><p>Trong trang Tài khoản, bạn xem được, tải về được tất cả và xóa được tài khoản. Bạn rút lại sự đồng ý bất cứ lúc nào bằng cách xóa tài khoản.</p>
      <h2>Khi có gì không ổn</h2><p>Nếu ở đây có thứ thuộc về bạn mà không nên có, hoặc nếu bạn tìm thấy lỗ hổng của máy chủ, hãy viết cho chủ máy chủ:`,
  },
}
const NAMES = { google: 'Google', github: 'GitHub' } as Record<string, string>
export const size = (bytes: number, lang: Lang) => {
  const [n, unit] = bytes >= 1e9 ? [bytes / 1e9, 'GB'] : [bytes / 1e6, 'MB']
  return n.toLocaleString(lang, { maximumFractionDigits: n < 10 ? 1 : 0 }) + ' ' + unit
}
const day = (d: Date, lang: Lang) => d.toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' })

/** `here`: this page's own address, for the link to the other language. */
export interface Around {
  lang: Lang
  here: string
  person?: Person
}
const other = ({ lang, here }: Around) => here + (here.includes('?') ? '&' : '?') + 'lang=' + (lang === 'vi' ? 'en' : 'vi')
function page(a: Around, title: string, body: Html) {
  const w = W[a.lang]
  return (
    '<!doctype html>' +
    h`<html lang="${a.lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} · AAA Studio</title><link rel="stylesheet" href="/people.css">
<header><a class="brand" href="${a.lang === 'vi' ? '/vi' : '/'}">AAA Studio</a><nav>${a.person && [h`<a href="/studio">${w.studio}</a><a href="/account">${w.account}</a>`, a.person.role === 'owner' && h`<a href="/people">${w.people}</a>`]}<a href="${other(a)}" lang="${a.lang === 'vi' ? 'en' : 'vi'}">${w.language}</a>${a.person && h`<form method="post" action="/sign-out"><button>${w.signOut}</button></form>`}</nav></header>
<main><h1>${title}</h1>${body}</main></html>`.html
  )
}
const alarm = (w: (typeof W)[Lang], error?: string) => error && h`<p class="wrong" role="alert">${w.errors[error] ?? w.errors.other}</p>`

export function signInPage(a: Around, providers: readonly string[], { invite, error, to }: { invite?: string; error?: string; to: string }) {
  const w = W[a.lang]
  return page(a, invite ? w.invited : w.signIn, h`<p>${invite ? w.invitedText : w.needInvite}</p>${alarm(w, error)}
<form class="doors" method="post" action="/sign-in"><input type="hidden" name="to" value="${to}">${invite && h`<input type="hidden" name="invite" value="${invite}"><label class="tick"><input type="checkbox" name="agree" value="yes" required><span>${w.agree(h`/privacy?lang=${a.lang}`)}</span></label>`}
${providers.map((p) => h`<button class="go" name="provider" value="${p}">${w.with(NAMES[p])}</button>`)}</form>
<p class="small"><a href="/privacy">${w.privacy}</a></p>`)
}
export const privacyPage = (a: Around, contact: string) => page(a, W[a.lang].privacy, h`${W[a.lang].data} <a href="mailto:${contact}">${contact}</a>.</p>`)
export const gonePage = (a: Around) => page(a, W[a.lang].gone, h`<p>${W[a.lang].goneText}</p>`)

function bar(w: (typeof W)[Lang], name: string, now: number, most: number | undefined, say: (n: number) => string) {
  if (most === undefined) return h`<div><dt>${name}</dt><dd>${say(now)}</dd></div>`
  return h`<div><dt>${name}</dt><dd>${w.of(say(now), say(most))}<meter min="0" max="${most}" high="${most * NEARLY}" value="${Math.min(now, most)}">${say(now)}</meter></dd></div>`
}
/** When Premium ends, or that it did and what stays for some days. */
const end = (w: (typeof W)[Lang], lang: Lang, { until }: Person) =>
  !until ? w.noEnd : +until > Date.now() ? w.until(day(until, lang)) : w.over(day(until, lang), day(new Date(+until + days(GRACE)), lang))
const figures = (w: (typeof W)[Lang], lang: Lang, use: Use, plan: Plan | undefined) =>
  h`<dl>${bar(w, w.storage, use.bytes, plan?.storage, (n) => size(n, lang))}${bar(w, w.projects, use.projects, plan?.projects, String)}${bar(w, w.characters, use.characters, plan?.characters, String)}</dl>`

export interface AccountView {
  use: Use
  identities: string[]
  providers: readonly string[]
  sessions: { id: string; agent: string | null; created: Date; seen: Date }[]
  session: string
  error?: string
}
/** "Chrome, macOS" of what a browser says of itself; nobody reads more than that. */
function browser(agent: string | null, otherwise: string) {
  const name = /Edg\//.test(agent ?? '') ? 'Edge' : /OPR\//.test(agent ?? '') ? 'Opera' : /(Firefox|Chrome|Safari)\//.exec(agent ?? '')?.[1]
  const on = /iPhone|iPad/.test(agent ?? '') ? 'iOS' : (/(Android|Windows|Mac OS X|Linux)/.exec(agent ?? '')?.[1] ?? '').replace('Mac OS X', 'macOS')
  return [name, on].filter(Boolean).join(', ') || otherwise
}
export function accountPage(a: Around & { person: Person }, v: AccountView) {
  const { lang, person } = a, w = W[lang], plan = planOf(person.plan), part = plan && v.use.bytes / plan.storage
  return page(a, w.account, h`<p>${person.name}, ${person.email}</p>${alarm(w, v.error)}
<section><h2>${w.plan}: ${w.plans[person.plan]}</h2>${person.plan === 'premium' && h`<p>${end(w, lang, person)}</p>`}${figures(w, lang, v.use, plan)}
${part !== undefined && part >= NEARLY && h`<p class="wrong">${part >= 1 ? w.full : w.nearly}</p>`}<p class="small">${w.counted}</p>${plan && h`<p class="small">${w.keeps(plan.bin, 'last' in plan.history ? w.last(plan.history.last) : w.days(plan.history.days))}</p>`}</section>
<section><h2>${w.ways}</h2><ul class="rows">${v.providers.map((p) => {
    const has = v.identities.includes(p)
    return h`<li><span>${NAMES[p]}</span>${(!has || v.identities.length > 1) && h`<form method="post" action="/account"><input type="hidden" name="provider" value="${p}"><button name="do" value="${has ? 'unlink' : 'link'}">${has ? w.remove : w.add(NAMES[p])}</button></form>`}</li>`
  })}</ul></section>
<section><h2>${w.sessions}</h2><ul class="rows">${v.sessions.toSorted((a, b) => +(b.id === v.session) - +(a.id === v.session)).map((s) => h`<li><span>${browser(s.agent, w.unknown)}<small>${s.id === v.session ? w.here : w.seen(day(s.seen, lang))}</small></span>${s.id !== v.session && h`<form method="post" action="/account"><input type="hidden" name="session" value="${s.id}"><button name="do" value="end">${w.end}</button></form>`}</li>`)}</ul>
<form method="post" action="/account"><button name="do" value="end-all">${w.endAll}</button></form></section>
<section><h2>${w.take}</h2><p>${w.takeText}</p><p><a class="button" href="/account/export">${w.download}</a></p></section>
<section><h2>${w.leave}</h2>${person.role === 'owner' ? h`<p>${w.ownerStays}</p>` : h`<p>${w.leaveText}</p><form class="stack" method="post" action="/account"><label>${w.leaveConfirm(person.email)}<input name="confirm" type="email" autocomplete="off" required></label><button class="danger" name="do" value="delete">${w.leaveDo}</button></form>`}</section>`)
}

export interface PeopleView {
  people: { person: Person; use: Use }[]
  invites: { hash: string; note: string; until: Date }[]
  link?: string
}
export function peoplePage(a: Around, { people, invites, link }: PeopleView) {
  const { lang } = a, w = W[lang]
  // Nothing is promised to the owner; an open invitation is a Free account.
  const promised = people.reduce((sum, { person }) => sum + (planOf(person.plan)?.storage ?? 0), 0) + invites.length * PLANS.free.storage
  const act = (id: string, what: string, words: string, more?: Html) => h`<form method="post" action="/people"><input type="hidden" name="account" value="${id}">${more}<button name="do" value="${what}">${words}</button></form>`
  return page(a, w.people, h`<section><h2>${w.invite}</h2>${link && h`<p role="status">${w.made}</p><p class="link"><code>${link}</code></p>`}
<form class="stack" method="post" action="/people"><label>${w.forWhom}<input name="note" maxlength="80" required></label><button class="go" name="do" value="invite">${w.make}</button></form>
${invites.length > 0 && h`<h3>${w.open}</h3><ul class="rows">${invites.map((i) => h`<li><span>${i.note}<small>${w.ends(day(i.until, lang))}</small></span><form method="post" action="/people"><input type="hidden" name="invite" value="${i.hash}"><button name="do" value="withdraw">${w.withdraw}</button></form></li>`)}</ul>`}</section>
<section><h2>${w.everybody}</h2><p class="small">${w.room(size(people.reduce((sum, p) => sum + p.use.bytes, 0), lang), size(promised, lang))}</p>
${people.map(({ person: p, use }) => h`<article><h3>${p.name}</h3><p>${p.email}<br>${w.plans[p.plan]}${p.plan === 'premium' && ` ${end(w, lang, p)}`}, ${w.since(day(p.created, lang))}${p.leaving ? `, ${w.leaving}` : p.blocked ? `, ${w.blocked}` : ''}<br><small>${p.id}</small></p>${figures(w, lang, use, planOf(p.plan))}
${p.role !== 'owner' && !p.leaving && h`<div class="acts">${act(p.id, 'premium', w.give, h`<select name="months" aria-label="${w.give}">${[1, 6, 12].map((n) => h`<option value="${n}">${w.months(n)}</option>`)}</select>`)}${p.plan === 'premium' && act(p.id, 'end-premium', w.endPremium)}${act(p.id, p.blocked ? 'unblock' : 'block', p.blocked ? w.unblock : w.block)}</div>`}</article>`)}</section>`)
}
