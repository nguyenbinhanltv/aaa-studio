// The page of a project that comes from the user's account online (fetching.ts), at this computer's own address: how far it
// is, and, for one that goes into a project that is here, what changes and which side stays. It has no script. The words of
// both languages stand in one table, W, which the compiler compares:
// words: list
import type { Shown } from './fetching.ts'
import { h, type Html } from './html.ts'
import { askedAgain, asksOf, changesOf, filesTitle, workshopRows } from './joining.ts'

const W = {
  en: {
    comingTitle: (n: string) => `${n} is on its way`, coming: (left?: number) => (left ? `Files still to come: ${left}. This page looks again by itself.` : 'It is being put in place. This page looks again by itself.'),
    ask: (n: string) => `Bring changes into ${n}?`, askText: (n: string) => `All of ${n} is here. Until you say yes, nothing changes in the project on this computer.`, begun: 'It stopped in the middle: some characters or notes are the new ones already. Your yes brings the rest.', yes: 'Yes, bring it', no: 'No',
    sure: 'What is open in the Studio now shows it by itself.', whose: 'From the account', by: 'Asked for by', stranger: 'Nothing has gone between this computer and that account before. Say yes only if the account is yours.',
    done: (n: string) => `${n} is on this computer`, doneNew: 'It is a new project in your Studio. You can close this page.', doneInto: 'The changes are in your project. You can close this page.', same: 'Everything was here already, so nothing changed. You can close this page.',
    stopped: 'It cannot go on', stoppedText: 'Your agent can try again when this is settled.', ended: 'This has ended', stop: 'Stop it',
    error: { open_question: 'One of the questions is still open. Choose which side stays, then say yes.', other_list: 'Something changed while you were reading. Look at it once more.' },
  },
  vi: {
    comingTitle: (n: string) => `${n} đang về máy`, coming: (left?: number) => (left ? `Còn ${left} tệp nữa. Trang này tự xem lại.` : 'Đang đưa vào chỗ. Trang này tự xem lại.'),
    ask: (n: string) => `Đưa thay đổi vào ${n}?`, askText: (n: string) => `Mọi thứ của ${n} đã ở đây. Khi bạn chưa đồng ý, dự án trên máy này không có gì thay đổi.`, begun: 'Lần trước bị dừng giữa chừng: một số nhân vật hoặc ghi chú đã là bản mới. Khi bạn đồng ý, phần còn lại sẽ được đưa vào.', yes: 'Đồng ý, đưa vào', no: 'Không',
    sure: 'Studio đang mở sẽ tự hiện thay đổi.', whose: 'Từ tài khoản', by: 'Chương trình yêu cầu', stranger: 'Máy này chưa từng trao đổi gì với tài khoản đó. Chỉ đồng ý nếu đó là tài khoản của bạn.',
    done: (n: string) => `${n} đã ở trên máy này`, doneNew: 'Đây là một dự án mới trong Studio của bạn. Bạn có thể đóng trang này.', doneInto: 'Các thay đổi đã vào dự án của bạn. Bạn có thể đóng trang này.', same: 'Mọi thứ đã có ở đây nên không có gì thay đổi. Bạn có thể đóng trang này.',
    stopped: 'Chưa thể tiếp tục', stoppedText: 'Khi đã xử lý xong, agent của bạn có thể thử lại.', ended: 'Lần này đã kết thúc', stop: 'Dừng lại',
    error: { open_question: 'Còn một câu hỏi chưa trả lời. Hãy chọn giữ bên nào, rồi đồng ý.', other_list: 'Có thứ vừa thay đổi trong lúc bạn đọc. Hãy xem lại một lần nữa.' },
  },
}
const STYLE = `:root{color-scheme:light dark;--line:light-dark(#d8d8de,#3a3a44);--soft:light-dark(#5c5c68,#a6a6b4);--go:light-dark(#1d4ed8,#a9c1ff);--on:light-dark(#fff,#101018)}
body{margin:0;font:16px/1.5 system-ui,sans-serif;background:light-dark(#fff,#16161c);color:light-dark(#17171c,#ececf2)}main{max-width:44rem;margin:0 auto;padding:2rem 1.25rem 4rem}h1{font-size:1.6rem;line-height:1.25;overflow-wrap:anywhere}h2{font-size:1.1rem;margin-top:2rem}
.rows{list-style:none;padding:0;border-top:1px solid var(--line)}.rows li{display:flex;justify-content:space-between;gap:1rem;padding:.6rem 0;border-bottom:1px solid var(--line)}.rows span{min-width:0;overflow-wrap:anywhere}.rows small{color:var(--soft);display:block}
.small{font-size:.9rem;color:var(--soft)}.wrong{border-inline-start:3px solid light-dark(#b42318,#ff9d92);padding-inline-start:.75rem}fieldset{border:1px solid var(--line);border-radius:.5rem;margin:1rem 0}.tick{display:flex;gap:.6rem;align-items:start;padding:.35rem 0}
.acts{display:flex;flex-wrap:wrap;gap:.75rem;margin:1.5rem 0}button{font:inherit;min-height:2.75rem;padding:.5rem 1.1rem;border:1px solid var(--line);border-radius:.5rem;background:none;color:inherit;cursor:pointer}button.go{background:var(--go);border-color:var(--go);color:var(--on)}:focus-visible{outline:3px solid var(--go);outline-offset:2px}`
/** What the browser may load for this page: nothing but its style, and its form goes back here. */
export const POLICY = "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"

function framed(lang: Shown['lang'], title: string, body: Html, again?: boolean) {
  return '<!doctype html>' + h`<html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${again && h`<meta http-equiv="refresh" content="3">`}<title>${title} · AAA Studio</title>`.html + `<style>${STYLE}</style>` + h`<main><p class="small">AAA Studio</p><h1>${title}</h1>${body}</main></html>`.html
}
export function fetchingPage({ lang, state, name, into, from, list, compared, again, begun, same, left, why, error }: Shown): string {
  const w = W[lang], act = (what: string, words: string, more?: Html) => h`<button${more} name="do" value="${what}">${words}</button>`, alarm = error && h`<p class="wrong" role="alert">${w.error[error]}</p>`
  const who = from && h`<ul class="rows"><li><span>${w.whose}</span><small>${from.account}</small></li><li><span>${w.by}</span><small>${from.by}</small></li></ul>${!from.known && h`<p class="wrong">${w.stranger}</p>`}`
  switch (state) {
    case 'compare': {
      const made = list ? workshopRows(lang, list).filter((r) => r.joined) : [], notes = made.length > 0
      return framed(lang, w.ask(into ?? name), h`${alarm}${again && askedAgain(lang)}<p>${begun ? w.begun : w.askText(name)}</p>${who}${compared && changesOf(lang, compared, notes, 'computer')}${notes && h`<h2>${filesTitle(lang)}</h2><ul class="rows">${made.map((r) => h`<li><span>${r.name}<small>${r.said}</small></span></li>`)}</ul>`}
<form method="post"><input type="hidden" name="seen" value="${compared?.seen ?? ''}">${compared && asksOf(lang, compared, 'computer')}<p class="small">${w.sure}</p><div class="acts">${act('yes', w.yes, h` class="go"`)}${act('stop', w.no, h` formnovalidate`)}</div></form>`)
    }
    case 'done':
      return framed(lang, w.done(name), h`<p role="status">${same ? w.same : into ? w.doneInto : w.doneNew}</p>`)
    case 'stopped':
      return framed(lang, w.stopped, h`<p role="status">${why ?? ''}</p><p>${w.stoppedText}</p><form method="post"><div class="acts">${act('stop', w.stop)}</div></form>`)
    case 'ended':
    case 'none':
      return framed(lang, w.ended, h`<p role="status">${why ?? ''}</p>`)
    default:
      return framed(lang, w.comingTitle(name), h`<p role="status">${w.coming(left)}</p>${who}${why && h`<p>${why}</p>`}<form method="post"><div class="acts">${act('stop', w.stop)}</div></form>`, true)
  }
}
