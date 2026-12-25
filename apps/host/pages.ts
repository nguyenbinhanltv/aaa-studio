// The pages of a hosted Studio that are not the Studio: signing in, your account, its programs, the people, personal data. Plain pages
// made here, in the two languages, with forms and without a script. Their colours are the Studio's. The words of both stand
// in one table, W, which the compiler compares:
// words: list
import tokens from '../studio/styles/tokens.css'
import own from './pages.css'
import type { Compared } from '../api/delivery.ts'
import { h, type Html, type Lang } from '../api/html'
import { askedAgain, asksOf, changesOf, filesTitle, notesJoined, oneModel, rightsOf, workshopRows } from '../api/joining'
import type { Pack } from '../api/packing.ts'
import type { Person } from '../api/people.ts'
import { CODES, days, GRACE, isLarge, LINKS, LIVES, NEARLY, PLACES, PLANS, planOf, PRICE, REFERRAL, TRIAL, type Plan } from '../api/plans.ts'
import type { Order } from '../api/orders.ts'
import type { CodeRow } from '../api/premium.ts'
import type { Delivery } from '../api/deliveries.ts'
import type { Connected, Key } from '../api/programs.ts'
import type { Link, Member } from '../api/sharing.ts'
import type { Use } from '../api/usage.ts'

export const styles = tokens + own // no script here, so no theme to choose: the dark one, as the Studio before it is told
export type { Lang }
export { h }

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
      'account_already_linked_to_different_user': 'This one belongs to another account here.', confirm: 'The address you typed is not the one of this account. Nothing was deleted.', choose: 'Tick a project, or choose all of them.', keys: 'You have as many keys as your plan allows. Remove one first.', links: 'You have as many links as your plan allows. Remove one first.', members: 'As many people as your plan allows edit this project or are invited to. Remove one first.', other: 'The sign-in did not work. Try again.',
      had: 'You had this before. It works once for each account.', full: 'There is no room for one more Premium account right now. Nothing was used up; try again later.', bad_code: 'There is no such code, or it is used up, or its time is over. Look at it again.', no_end: 'This account has Premium without an end already.', no_room: 'There is no room for one more account: open invitations count too.',
      again: 'payOS did not answer, or this was tried too often. Nothing was paid. Try again in a few minutes.',
      no_computer: 'It is not known here which computer it should go to. Open the link from your agent again, on that computer.',
      open_question: 'One of the questions is still open. Choose which side stays, then say yes.', many_characters: 'With this the workshop of your account would have more characters than your plan allows. Delete one first, or keep the ones from here.', other_list: 'The list has changed since you opened this page, or the delivery is over. Nothing was agreed to. Read it again.',
    } as Record<string, string>,
    programs: 'Programs and keys', programsText: 'Programs can work with your projects without a browser: an agent such as Claude or Codex, or a script of your own. You say which projects, and whether each may only look or edit too. It ends when you remove it here.',
    lets: 'What it may do', looks: 'Only look', edits: 'Look and edit', isLook: 'only looks', isEdit: 'may edit', letEdit: 'Let it edit', letLook: 'Let it only look',
    editing: 'To edit is to change names, sound levels, presets, notes and models. Each change can be undone in the Studio. It works in the projects you open for agents: in the Studio, panel Assets, Agents, "May edit".', editPremium: 'Editing needs Premium. Without it, a program that may edit only looks.',
    agents: 'Connect an agent', agentsText: 'Give it this address. It opens this site, and you say yes there.', inApp: 'In the Claude app', inAppText: 'Settings, Connectors, Add custom connector.', thenMcp: 'then type /mcp in it and choose aaa-studio-online', connected: 'Connected', nobodyYet: 'None yet.', disconnect: 'Disconnect',
    allProjects: 'all projects', usedOn: (d: string) => `last used ${d}`, usedNever: 'not used yet', keys: 'Keys for your own programs',
    keysText: 'A key opens the personal API and nothing else. Ask this address first: it names your projects and says where every call is described (OpenAPI).', yourKey: 'your key',
    keyMade: 'Your new key. It is shown once: keep it like a password, and never in a file you share.', keyFor: 'What it is for', lives: 'Ends after', inDays: (n: number) => (n === 365 ? '1 year' : `${n} days`), makeKey: 'Make a key',
    which: 'Which projects', whichAll: 'All of them, also those you make later', whichSome: 'Only these', calls: 'Calls', today: 'Today', callsText: 'All your keys and connected programs together, since midnight in Vietnam.',
    connect: (n: string) => `Connect ${n}?`, connectText: (n: string) => `${n} wants to work with your projects in this Studio.`, comesFrom: 'It comes from', goesTo: 'Your answer goes to', ownComputer: 'a program on the computer you are using',
    startedIt: 'Go on only if you started this yourself, just now, in a program on this computer. Any program on it can say that it is called so.', may: 'What it can do', maysee: 'Look at your projects: what is in them, your notes with their pictures, when they were saved, and the list of the workshop.', maynot: 'It never shares, publishes or deletes for good, and it cannot open your account.',
    reads: 'What it reads goes to whoever makes it, and to the company whose model it uses.', before: 'You allowed it before. What you choose now takes its place.', allow: 'Allow', deny: 'No',
    allowed: 'Allowed', denied: 'Not allowed', goesBack: (n: string) => `Your answer is on its way to ${n}. It says there whether it is connected.`, backTo: (n: string) => `Back to ${n}`,
    bringTitle: (n: string) => `Bring ${n} here?`, bringText: (p: string) => `${p} wants to bring a project from the Studio on your computer into your account here. It becomes a new project.`,
    againTitle: (n: string) => `Bring changes into ${n}?`, againText: (p: string) => `${p} wants to bring what is in a project of the Studio on your computer into this one, which is here already.`, againSure: 'Say yes only if you asked for this yourself, just now. Nothing is changed before your yes.',
    againDone: (n: string) => `${n} has the changes`, againDoneText: 'What you agreed to is in the project now. One Undo in the Studio takes it back, except characters and notes: panel Assets, Agents.', againSame: (n: string) => `${n} stays as it is`, againSameText: 'Nothing in it had to change.', notJoined: 'Nothing was changed in the project.', letAgents: 'Agents may change this project. Without this they only look at it.', cameOpen: 'All of it arrived. Agents may change it; you decide that in the Studio: panel Assets, Agents.',
    bringSure: 'Say yes only if you asked for this yourself, just now. Files are taken only after your yes.', bringEmpty: (p: string) => `${p} is about to send the list of what comes. Then you read it here and decide.`,
    bringFirst: 'The first time from a computer, your agent gives you a link that begins with http://127.0.0.1. Open that one, on the computer the project is on: the list comes only then.',
    calledThere: 'Its name there', contains: 'What comes', theDocument: 'The project itself: its note, sounds, presets, effects, names', together: 'Together', madeWith: 'Saved with Studio', whoSends: 'Program', noModels: 'No model comes with it.',
    stays: 'Models marked "Only here" keep that mark: nobody else sees them unless you choose so.',
    bringYes: 'Yes, bring it', bringNo: 'No', bringStop: 'Stop it', cameTitle: (n: string) => `${n} is here`, cameText: 'All of it arrived. Agents only look at it until you allow more in the Studio: panel Assets, Agents.', openProject: 'Open the project',
    comingTitle: (n: string) => `${n} is on its way`, comingText: (n: number) => (n === 0 ? 'You said yes, and every file is here. The Studio on your computer still has to finish. If the project does not appear, ask your agent why: the account may be full.' : `You said yes. ${n === 1 ? 'One file is' : `${n} files are`} still to come. You can close this page.`),
    bringOver: 'This has ended', bringOverText: 'No project was made. What had come of it already is deleted within two days, as other files are. To try again, ask your agent.', noBring: 'Nothing is on its way to this account',
    noBringText: (name: string, mail: string) => `You are signed in as ${name}, ${mail}. This account has no such delivery, or it ended long ago. If you have another account here, sign in with it and open the link again. If not, tell your agent to stop: somebody else may want your project.`,
    intoAccount: 'Goes into the account', remembers: 'After your yes, the Studio that sends this remembers that this account is yours. Every project still needs its own yes.',
    toHome: {
      title: (n: string) => `Copy ${n} to this computer?`, text: (p: string) => `${p} asks to bring this project to the Studio on your computer. Here nothing changes.`,
      where: 'It goes to the Studio on the computer you are using now, and nowhere else.', first: 'Open the link that your agent gave you, on the computer the project should come to. It begins with http://127.0.0.1.',
      goes: 'What goes', from: 'From the account', stays: 'What cannot go stays here:', lost: 'The notes cannot go. They stay here.', private: 'Models marked “Only here” go too, because it is your own computer. They keep that mark.', yes: 'Yes, copy it',
      coming: (n: string) => `${n} is on its way`, comingText: 'You said yes. Your browser goes on to the Studio on your computer, which fetches the files. If no page opens there, ask your agent whether the Studio is running, then press Go on.', on: 'Go on',
      done: (n: string) => `${n} is on your computer`, doneText: 'All of it arrived there.', over: 'Nothing more goes to your computer. Here nothing was changed. To try again, ask your agent.',
    },
    onItsWay: 'On its way', seeIt: 'Look at it',
    notConnected: 'Not connected', notConnectedText: 'This did not work, or it took too long. Start again in the program that sent you here.', technical: (code: string) => `The reason it gave: ${code}`,
    sharing: 'Sharing', sharingText: 'Let others into one of your projects. With a link they look at it, and with an invitation they edit it with you. It ends when you remove it here.', project: 'Project', noProject: 'You have no project yet. Make one in the Studio first.',
    links: 'Links to look', linksText: 'Whoever has the link sees the project in the Studio, without an account. They cannot change it. They do not see your notes, earlier versions or what you deleted. To show a model the Studio sends its file to their browser, so they can keep a copy of it.',
    everyModel: 'Also show the models marked "Only here"', everyText: 'Every new model has that mark until you change it in the Studio: panel Assets, Rights. Without the tick, those models are left out.', withAll: 'all models', noOnlyHere: 'without models marked "Only here"',
    makeLink: 'Make a link', linkMade: 'Send this link. It is shown once. Whoever has it can look until it ends or you remove it.', openLinks: 'Your links',
    members: 'People who edit with you', membersText: 'They see and change what is in the project: models, notes, characters, settings. They cannot delete for good, reset the project, change what a model may be used for or let others in. They can keep copies of the models, so invite people you trust. What they add counts for your storage.',
    membersAccount: 'They need an account here. The owner of this Studio invites new people.', membersPremium: 'This needs Premium. Without it, people you let in earlier only look.', notYet: 'has not come yet',
    withYou: 'Shared with you', ofWhom: (n: string) => `project of ${n}`, stop: 'Leave', openIt: 'Open',
    linkOver: 'This link does not work any more', linkOverText: 'It was removed, or its time is over. Ask whoever sent it to you for a new one.',
    joinTitle: (project: string, of: string) => `Edit ${project} with ${of}?`, joinText: (of: string) => `It is ${of}'s project. What you save there, ${of} has at once, with your name beside it. What you add stays in the project when you leave. You can leave on the page Sharing.`, joinDo: 'Join',
    plan: 'Plan', plans: { free: 'Free', premium: 'Premium', owner: 'Owner' }, until: (d: string) => `until ${d}`, noEnd: 'without an end', over: (d: string, stay: string) => `ended on ${d}; its limits stay until ${stay}`,
    more: 'Get Premium', trial: (n: number) => `Try it for ${n} days`, trialText: 'No card, once for each account. When it ends you are back on Free and lose nothing: what is above its limits stays, and you can read it, take it with you or delete it. You only cannot add to it.',
    haveCode: 'You have a code', useCode: 'Use the code', brought: (n: number) => `A friend brought you here. When you have saved your first project, each of you gets ${n === 1 ? 'a month' : `${n} months`} of Premium, within a day.`,
    bring: (most: number) => `Do you know somebody who would like it here? Ask the owner of this Studio to invite them as your friend. When they have saved their first project, each of you gets a month of Premium. One account can get ${most} months this way.`,
    kept: (history: number, bin: number) => `What you saved while you had Premium keeps its ${history} days, and what you deleted then its ${bin}.`,
    buyText: 'You pay ahead, by bank transfer: payOS shows a QR code for the app of your bank in Vietnam. Premium begins when the money is there, or when the Premium you have ends. It ends by itself, and nothing more is charged.', cheaper: (p: number) => `Your code takes ${p} % off the price.`,
    order: 'Your order', orderFor: (months: string, price: string) => `${months} of Premium for ${price}.`, noMoney: 'No payment has arrived yet. After a transfer it can take a minute.', partly: (got: string, left: string) => `${got} arrived. ${left} is still missing.`,
    pay: 'Go to the payment', lookAgain: 'Look again', drop: 'Cancel the order', thanks: (price: string, until: string) => `Thank you. ${price} arrived, and Premium runs ${until}.`, orderOver: 'This order has ended, and nothing was paid for it.',
    stray: (amount: string, to: Html) => h`${amount} arrived and gave no Premium: it was not the price, it came twice, or there was no room. Write to ${to}. You get it back, or Premium begins.`,
    yourPayments: 'Your payments', wasBack: (a: string) => `${a} given back to you`, orderNumber: (n: number) => `order ${n}`,
    storage: 'Storage', projects: 'Projects', characters: 'Characters', of: (a: string, b: string) => `${a} of ${b}`,
    nearly: 'Nearly full.', full: 'Full. Delete what you do not need: models for good, in the library, or characters in the workshop.',
    counted: 'Older versions of your models count. What you delete can be brought back for a while and counts until then.',
    keeps: (bin: number, history: string) => `Deleted models and characters can be brought back for ${bin} days. Of a project's history ${history} stay. Of files that are gone the server keeps copies for up to 30 days, at most half as much as your storage; above that the oldest go first.`,
    last: (n: number) => `the last ${n} versions`, days: (n: number) => `the versions of the last ${n} days`,
    ways: 'How you sign in', add: (p: string) => `Add ${p}`, remove: 'Remove',
    sessions: 'Where you are signed in', here: 'this browser', seen: (d: string) => `last used ${d}`, end: 'Sign out there', endAll: 'Sign out everywhere', programsStay: 'Programs you connected and keys you made go on until you remove them on the page Programs and keys.', unknown: 'Unknown browser',
    take: 'Take your work with you', takeText: 'One file with everything: projects with their history, models, characters, notes.', download: 'Download everything',
    leave: 'Delete the account', leaveText: 'Your projects, models, characters and notes are deleted at once and nobody can bring them back. The encrypted backups let go of them within about a month. Download your work first.',
    leaveConfirm: (mail: string) => `Type ${mail} to confirm`, leaveDo: 'Delete everything', gone: 'Your account is deleted', goneText: 'What you made is being erased now. You can close this page.',
    ownerStays: 'This account runs the server. It cannot be deleted here.',
    invite: 'Invite', forWhom: 'For whom', make: 'Make an invitation', made: 'Send this link. It is shown once, works once and ends in 14 days.', open: 'Open invitations', ends: (d: string) => `ends ${d}`, withdraw: 'Withdraw',
    friendOf: 'Friend of', nobody: 'nobody here', broughtBy: (n: string) => `friend of ${n}`,
    codes: 'Codes', codeFor: 'Your note', codeText: 'A code gives Premium to several people, each once.', length: 'Gives', uses: 'For how many people', codeEnds: 'Can be used for', makeCode: 'Make a code', codeMade: 'Send this code, or the link under it. It is shown once.', openCodes: 'Open codes', used: (a: number, b: number) => `${a} of ${b} used`,
    places: (a: number, b: number, c: number, d: number) => `Large accounts (Premium, or holding more than Free allows): ${a} of ${b}. All accounts and open invitations: ${c} of ${d}.`,
    off: (p: number) => `${p} % off the price`, payments: 'Payments', paymentsText: 'payOS cannot send money back. Do that in the app of your bank first, then say so here.', waiting: 'These need you', lastPaid: 'Last payments', noAccount: 'deleted account', came: (got: string, price: string) => `${got} came, the price was ${price}`,
    begin: 'Begin Premium', gaveBack: 'I gave this back', refund: 'I gave it back, end its Premium',
    everybody: 'Accounts', since: (d: string) => `since ${d}`, blocked: 'closed', leaving: 'being deleted', block: 'Close', unblock: 'Open again', give: 'Give Premium', months: (n: number) => (n === 1 ? '1 month' : `${n} months`), endPremium: 'End Premium',
    room: (a: string, b: string) => `Used by everybody: ${a}. Promised: ${b}.`, language: 'Tiếng Việt',
    data: h`<p>The Studio on this site is run by one person, for friends who were invited. This page says what it keeps about you.</p>
      <h2>What is kept</h2><ul><li>Your name, e-mail address and the address of your picture, as Google or GitHub gives them when you sign in. Never your password, and no key to your account there.</li><li>When you signed in last and with which browser, so that you can see it and end it. Not your Internet address.</li><li>What you make: projects, models, characters, notes.</li><li>The programs you connect and the keys you make: the name, for which projects, whether it may edit, the day of the last use, and for a month how many calls came on each day. Of a key only a fingerprint.</li><li>When a program brings a project here from your computer: which program, the project's name and what was on the list. The list goes after 30 days.</li><li>Whom you let into which project, and the day a link you made was last used. Of a link only a fingerprint. Of somebody who comes with a link and no account nothing else; their browser keeps the link in a cookie.</li><li>When and how you had Premium, and whose friend you came as, if you did. They see that by the month they get.</li></ul>
      <h2>What for</h2><p>To let you in, and to keep your work for you. It is not sold, not used for advertising and not given to anybody. There is no tracking. The owner of the server sees your name, address, plan and how much you use. Their page does not open your projects. A program you connect yourself, such as Claude or Codex, reads the projects you choose, and changes them if you let it. What it reads goes to its maker. You end that on the page Programs and keys. Whoever you give a link to sees your name and that project. People who edit a project together see each other's names beside what they did. You end that on the page Sharing.</p>
      <h2>Where, and how long</h2><p>On the owner's own server in Vietnam. Encrypted copies leave it: to the owner's computer, and to Cloudflare, which carries this site and cannot read the copies. Your data stays until you delete it. Backups let go of it within about a month.</p>
      <h2>What you can do</h2><p>On the account page you can see it, download all of it and delete the account. You can take back your agreement at any time by deleting the account.</p>
      <h2>If something is wrong</h2><p>If work here is yours and should not be, or if you find a hole in the server, write to the owner:`,
    dataPaid: h`<h2>If you buy Premium</h2><p>You pay on a page of payOS, and your bank tells payOS who paid. This Studio sends payOS the number of the order, the price and the word PREMIUM, not your name or address. It keeps the number, the price, the dates and the bank's number of the transfer, not your bank account. When you delete your account, this stays without your name, because the owner has to account for the money.</p>`,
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
      'account_already_linked_to_different_user': 'Tài khoản này đang thuộc về một người khác ở đây.', confirm: 'Địa chỉ bạn gõ không phải địa chỉ của tài khoản này. Chưa có gì bị xóa.', choose: 'Bạn hãy đánh dấu một dự án, hoặc chọn tất cả.', keys: 'Bạn đã có đủ số khóa mà gói cho phép. Hãy gỡ bớt một khóa trước.', links: 'Bạn đã có đủ số liên kết mà gói của bạn cho phép. Hãy gỡ bớt một liên kết trước.', members: 'Dự án này đã đủ số người cùng sửa hoặc được mời mà gói của bạn cho phép. Hãy gỡ bớt một người trước.', other: 'Đăng nhập không thành công. Bạn thử lại nhé.',
      had: 'Bạn đã dùng cái này rồi. Mỗi tài khoản chỉ dùng được một lần.', full: 'Hiện chưa còn chỗ cho thêm một tài khoản Premium. Bạn chưa mất gì, hãy thử lại sau.', bad_code: 'Không có mã này, hoặc mã đã dùng hết hay đã hết hạn. Bạn xem lại mã nhé.', no_end: 'Tài khoản này đã có Premium không thời hạn.', no_room: 'Hết chỗ cho thêm một tài khoản. Lời mời chưa dùng cũng được tính.',
      again: 'payOS chưa trả lời, hoặc bạn đã thử quá nhiều lần. Bạn chưa mất tiền. Hãy thử lại sau vài phút.',
      no_computer: 'Ở đây chưa biết cần đưa về máy nào. Hãy mở lại liên kết từ agent, trên đúng máy đó.',
      open_question: 'Còn một câu hỏi chưa trả lời. Hãy chọn giữ bên nào, rồi đồng ý.', many_characters: 'Nếu làm vậy, xưởng của tài khoản này sẽ có nhiều nhân vật hơn gói cho phép. Hãy xóa bớt một nhân vật, hoặc chọn giữ bản ở đây.', other_list: 'Danh sách đã đổi từ lúc bạn mở trang này, hoặc lần gửi đã kết thúc. Bạn chưa đồng ý với gì cả. Hãy đọc lại.',
    } as Record<string, string>,
    programs: 'Chương trình và khóa', programsText: 'Chương trình có thể làm việc với dự án của bạn mà không cần trình duyệt: một agent như Claude hay Codex, hoặc script của riêng bạn. Bạn chọn dự án nào, và mỗi chương trình chỉ xem hay được sửa nữa. Bạn gỡ ở đây thì chương trình đó hết quyền ngay.',
    lets: 'Chương trình được làm gì', looks: 'Chỉ xem', edits: 'Xem và sửa', isLook: 'chỉ xem', isEdit: 'được sửa', letEdit: 'Cho sửa', letLook: 'Chỉ cho xem',
    editing: 'Sửa là đổi tên, âm lượng, preset, ghi chú và model. Mỗi thay đổi đều hoàn tác được trong Studio. Chương trình chỉ sửa được dự án bạn đã mở cho agent: trong Studio, bảng Tài nguyên, mục Agent, “Được sửa”.', editPremium: 'Cần có Premium để chương trình sửa được. Không có Premium thì chương trình được sửa cũng chỉ xem.',
    agents: 'Kết nối một agent', agentsText: 'Đưa cho agent địa chỉ này. Nó sẽ mở trang này để bạn đồng ý.', inApp: 'Trong ứng dụng Claude', inAppText: 'Settings, Connectors, Add custom connector.', thenMcp: 'rồi gõ /mcp trong đó và chọn aaa-studio-online', connected: 'Đang kết nối', nobodyYet: 'Chưa có.', disconnect: 'Ngắt kết nối',
    allProjects: 'mọi dự án', usedOn: (d: string) => `dùng lần cuối ${d}`, usedNever: 'chưa dùng', keys: 'Khóa cho chương trình của bạn',
    keysText: 'Khóa chỉ mở API cá nhân, không mở gì khác. Hãy gọi địa chỉ này trước: nó cho biết các dự án của bạn và nơi mô tả mọi lệnh gọi (OpenAPI).', yourKey: 'khóa của bạn',
    keyMade: 'Khóa mới của bạn. Khóa chỉ hiện một lần: hãy giữ như mật khẩu, đừng để trong file bạn chia sẻ.', keyFor: 'Dùng để làm gì', lives: 'Hết hạn sau', inDays: (n: number) => (n === 365 ? '1 năm' : `${n} ngày`), makeKey: 'Tạo khóa',
    which: 'Dự án nào', whichAll: 'Tất cả, kể cả dự án bạn tạo sau này', whichSome: 'Chỉ những dự án này', calls: 'Lượt gọi', today: 'Hôm nay', callsText: 'Tính chung mọi khóa và chương trình đã kết nối, từ 0 giờ theo giờ Việt Nam.',
    connect: (n: string) => `Kết nối ${n}?`, connectText: (n: string) => `${n} muốn làm việc với dự án của bạn trong Studio này.`, comesFrom: 'Chương trình đến từ', goesTo: 'Câu trả lời của bạn được gửi tới', ownComputer: 'một chương trình trên máy bạn đang dùng',
    startedIt: 'Chỉ tiếp tục nếu chính bạn vừa bắt đầu việc này, trong một chương trình trên máy này. Chương trình nào trên máy cũng có thể tự nhận tên đó.', may: 'Chương trình làm được gì', maysee: 'Xem dự án của bạn: bên trong có gì, ghi chú kèm ảnh, các lần lưu, và danh sách trong xưởng nhân vật.', maynot: 'Không bao giờ chia sẻ, phát hành hay xóa hẳn, và không mở được tài khoản của bạn.',
    reads: 'Những gì chương trình đọc sẽ tới người làm ra nó, và tới công ty có model mà nó dùng.', before: 'Bạn đã cho phép chương trình này trước đây. Lựa chọn lần này thay cho lần trước.', allow: 'Cho phép', deny: 'Không',
    allowed: 'Đã cho phép', denied: 'Không cho phép', goesBack: (n: string) => `Câu trả lời của bạn đang tới ${n}. Chương trình đó sẽ cho biết đã kết nối hay chưa.`, backTo: (n: string) => `Quay lại ${n}`,
    bringTitle: (n: string) => `Đưa ${n} lên đây?`, bringText: (p: string) => `${p} muốn đưa một dự án từ Studio trên máy của bạn vào tài khoản này. Đó sẽ là một dự án mới.`,
    againTitle: (n: string) => `Đưa thay đổi vào ${n}?`, againText: (p: string) => `${p} muốn đưa nội dung của một dự án trong Studio trên máy của bạn vào dự án này, dự án đã có ở đây.`, againSure: 'Chỉ đồng ý nếu chính bạn vừa yêu cầu việc này. Không có gì bị đổi trước khi bạn đồng ý.',
    againDone: (n: string) => `${n} đã có các thay đổi`, againDoneText: 'Những gì bạn đồng ý đã nằm trong dự án. Hoàn tác một lần trong Studio là gỡ được, trừ nhân vật và ghi chú: bảng Tài nguyên, mục Agent.', againSame: (n: string) => `${n} giữ nguyên`, againSameText: 'Không có gì trong dự án cần đổi.', notJoined: 'Dự án không bị thay đổi gì.', letAgents: 'Cho agent sửa dự án này. Nếu không chọn, agent chỉ xem được.', cameOpen: 'Mọi thứ đã tới đủ. Agent được phép sửa dự án này; bạn đổi điều đó trong Studio: bảng Tài nguyên, mục Agent.',
    bringSure: 'Chỉ đồng ý nếu chính bạn vừa yêu cầu việc này. Tệp chỉ được nhận sau khi bạn đồng ý.', bringEmpty: (p: string) => `${p} sắp gửi danh sách những gì sẽ tới. Khi có danh sách, bạn đọc ở đây rồi quyết định.`,
    bringFirst: 'Lần đầu gửi từ một máy, agent đưa bạn liên kết bắt đầu bằng http://127.0.0.1. Hãy mở liên kết đó trên máy đang có dự án: khi đó danh sách mới tới.',
    calledThere: 'Tên trên máy của bạn', contains: 'Những gì sẽ tới', theDocument: 'Bản thân dự án: ghi chú, âm thanh, preset, hiệu ứng, tên', together: 'Tổng cộng', madeWith: 'Lưu bằng Studio', whoSends: 'Chương trình', noModels: 'Không có model nào đi kèm.',
    stays: 'Model ghi “Chỉ dùng ở đây” vẫn giữ dấu đó: không ai khác thấy chúng, trừ khi bạn chọn.',
    bringYes: 'Đồng ý, đưa lên', bringNo: 'Không', bringStop: 'Dừng lại', cameTitle: (n: string) => `${n} đã ở đây`, cameText: 'Mọi thứ đã tới đủ. Agent chỉ xem được dự án này cho tới khi bạn cho phép sửa trong Studio: bảng Tài nguyên, mục Agent.', openProject: 'Mở dự án',
    comingTitle: (n: string) => `${n} đang được đưa lên`, comingText: (n: number) => (n === 0 ? 'Bạn đã đồng ý và mọi tệp đã tới. Studio trên máy của bạn còn một bước hoàn tất. Nếu dự án không xuất hiện, hãy hỏi agent vì sao: tài khoản có thể đã đầy.' : `Bạn đã đồng ý. Còn ${n} tệp chưa tới. Bạn có thể đóng trang này.`),
    bringOver: 'Lần gửi này đã kết thúc', bringOverText: 'Không có dự án nào được tạo. Những gì đã tới sẽ bị xóa trong vòng hai ngày, như các tệp khác bị xóa. Muốn thử lại, bạn nói với agent của mình.', noBring: 'Không có gì đang được gửi tới tài khoản này',
    noBringText: (name: string, mail: string) => `Bạn đang đăng nhập là ${name}, ${mail}. Tài khoản này không có lần gửi đó, hoặc nó đã kết thúc từ lâu. Nếu bạn có tài khoản khác ở đây, hãy đăng nhập bằng tài khoản đó rồi mở lại liên kết. Nếu không, hãy bảo agent dừng lại: có thể người khác muốn lấy dự án của bạn.`,
    intoAccount: 'Vào tài khoản', remembers: 'Sau khi bạn đồng ý, Studio gửi dự án này sẽ nhớ đây là tài khoản của bạn. Mỗi dự án vẫn cần bạn đồng ý riêng.',
    toHome: {
      title: (n: string) => `Chép ${n} về máy này?`, text: (p: string) => `${p} muốn đưa dự án này về Studio trên máy của bạn. Ở đây không có gì thay đổi.`,
      where: 'Dự án chỉ về Studio trên chính máy bạn đang dùng, không đi nơi nào khác.', first: 'Hãy mở liên kết mà agent đưa cho bạn, trên đúng máy cần đưa dự án về. Liên kết đó bắt đầu bằng http://127.0.0.1.',
      goes: 'Những gì sẽ về máy', from: 'Từ tài khoản', stays: 'Những thứ không gửi được nên ở lại đây:', lost: 'Ghi chú không gửi được nên ở lại đây.', private: 'Model ghi “Chỉ dùng ở đây” cũng về theo, vì đây là máy của bạn. Model vẫn giữ dấu đó.', yes: 'Đồng ý, chép về',
      coming: (n: string) => `${n} đang về máy`, comingText: 'Bạn đã đồng ý. Trình duyệt sẽ chuyển sang Studio trên máy của bạn để tải tệp. Nếu không thấy trang nào mở ra, hãy hỏi agent xem Studio có đang chạy không, rồi bấm Tiếp tục.', on: 'Tiếp tục',
      done: (n: string) => `${n} đã ở trên máy của bạn`, doneText: 'Mọi thứ đã về đủ.', over: 'Không có gì về máy của bạn nữa. Ở đây không có gì thay đổi. Muốn thử lại, bạn nói với agent của mình.',
    },
    onItsWay: 'Đang được chuyển', seeIt: 'Xem',
    notConnected: 'Chưa kết nối được', notConnectedText: 'Việc này không thành công hoặc đã quá lâu. Bạn hãy bắt đầu lại trong chương trình đã đưa bạn tới đây.', technical: (code: string) => `Lý do được báo: ${code}`,
    sharing: 'Chia sẻ', sharingText: 'Cho người khác vào một dự án của bạn. Có liên kết thì họ xem được, có lời mời thì họ cùng sửa với bạn. Bạn gỡ ở đây thì họ hết quyền ngay.', project: 'Dự án', noProject: 'Bạn chưa có dự án nào. Hãy tạo một dự án trong Studio trước.',
    links: 'Liên kết để xem', linksText: 'Ai có liên kết đều xem được dự án trong Studio, không cần tài khoản. Họ không sửa được gì. Họ không thấy ghi chú, các phiên bản cũ hay những gì bạn đã xóa. Để hiện một model, Studio gửi file của nó tới trình duyệt của họ, nên họ có thể giữ lại một bản.',
    everyModel: 'Cho xem cả model “Chỉ dùng ở đây”', everyText: 'Model mới nào cũng mang dấu này cho tới khi bạn đổi trong Studio: bảng Tài nguyên, mục Quyền sử dụng. Nếu không đánh dấu vào đây, những model đó không hiện.', withAll: 'mọi model', noOnlyHere: 'không gồm model “Chỉ dùng ở đây”',
    makeLink: 'Tạo liên kết', linkMade: 'Gửi liên kết này đi. Nó chỉ hiện một lần. Ai có liên kết đều xem được cho tới khi hết hạn hoặc bạn gỡ.', openLinks: 'Liên kết của bạn',
    members: 'Người cùng sửa với bạn', membersText: 'Họ thấy và sửa được những gì trong dự án: model, ghi chú, nhân vật, thiết lập. Họ không xóa hẳn, không đặt lại dự án, không đổi quyền sử dụng của model và không cho người khác vào được. Họ có thể giữ bản sao của model, nên bạn chỉ mời người mình tin. Những gì họ thêm được tính vào dung lượng của bạn.',
    membersAccount: 'Họ cần có tài khoản ở đây. Chủ Studio này là người mời người mới.', membersPremium: 'Cần có Premium. Không có Premium thì những người bạn đã cho vào trước đây chỉ xem.', notYet: 'chưa vào',
    withYou: 'Được chia sẻ với bạn', ofWhom: (n: string) => `dự án của ${n}`, stop: 'Rời dự án', openIt: 'Mở',
    linkOver: 'Liên kết này không còn dùng được', linkOverText: 'Liên kết đã bị gỡ hoặc đã hết hạn. Bạn hãy xin người gửi một liên kết mới.',
    joinTitle: (project: string, of: string) => `Cùng sửa ${project} với ${of}?`, joinText: (of: string) => `Đây là dự án của ${of}. Những gì bạn lưu ở đó, ${of} có ngay, kèm tên bạn. Những gì bạn thêm vẫn ở lại dự án khi bạn rời đi. Bạn rời dự án ở trang Chia sẻ.`, joinDo: 'Tham gia',
    plan: 'Gói', plans: { free: 'Free', premium: 'Premium', owner: 'Chủ máy chủ' }, until: (d: string) => `đến ${d}`, noEnd: 'không có ngày kết thúc', over: (d: string, stay: string) => `đã hết ngày ${d}; hạn mức của gói còn giữ đến ${stay}`,
    more: 'Nhận Premium', trial: (n: number) => `Dùng thử ${n} ngày`, trialText: 'Không cần thẻ, mỗi tài khoản một lần. Hết hạn thì bạn về gói Free và không mất gì: phần vượt hạn mức vẫn còn, bạn vẫn xem, tải về hoặc xóa được, chỉ không thêm vào được.',
    haveCode: 'Bạn có mã', useCode: 'Dùng mã', brought: (n: number) => `Một người bạn đã rủ bạn vào đây. Khi bạn lưu dự án đầu tiên, trong vòng một ngày mỗi người được tặng ${n} tháng Premium.`,
    bring: (most: number) => `Bạn biết ai sẽ thích chỗ này? Hãy nhờ chủ Studio mời họ với tư cách bạn của bạn. Khi họ lưu dự án đầu tiên, mỗi người được tặng một tháng Premium. Một tài khoản nhận được nhiều nhất ${most} tháng theo cách này.`,
    kept: (history: number, bin: number) => `Những gì bạn lưu trong lúc có Premium vẫn giữ đủ ${history} ngày, và những gì bạn xóa trong lúc đó vẫn giữ đủ ${bin} ngày.`,
    buyText: 'Bạn trả trước bằng chuyển khoản: payOS hiện mã QR để bạn quét bằng ứng dụng ngân hàng ở Việt Nam. Premium bắt đầu khi tiền tới, hoặc khi thời gian Premium bạn đang có kết thúc. Hết hạn thì Premium tự dừng, không thu thêm lần nào.', cheaper: (p: number) => `Mã của bạn giảm ${p}% giá.`,
    order: 'Đơn của bạn', orderFor: (months: string, price: string) => `${months} Premium, giá ${price}.`, noMoney: 'Chưa thấy tiền tới. Sau khi bạn chuyển khoản, có thể mất khoảng một phút.', partly: (got: string, left: string) => `Đã nhận ${got}, còn thiếu ${left}.`,
    pay: 'Tới trang thanh toán', lookAgain: 'Xem lại', drop: 'Hủy đơn', thanks: (price: string, until: string) => `Cảm ơn bạn. Đã nhận ${price}, bạn có Premium ${until}.`, orderOver: 'Đơn này đã kết thúc và chưa có khoản nào được trả.',
    stray: (amount: string, to: Html) => h`Đã nhận ${amount} nhưng khoản này chưa mở Premium: không đúng giá, chuyển hai lần, hoặc đã hết chỗ. Bạn hãy viết cho ${to} để được trả lại tiền hoặc được mở Premium.`,
    yourPayments: 'Các khoản bạn đã trả', wasBack: (a: string) => `đã trả lại bạn ${a}`, orderNumber: (n: number) => `đơn ${n}`,
    storage: 'Dung lượng', projects: 'Dự án', characters: 'Nhân vật', of: (a: string, b: string) => `${a} trên ${b}`,
    nearly: 'Sắp đầy.', full: 'Đã đầy. Bạn hãy xóa những gì không cần: xóa hẳn model trong thư viện, hoặc xóa nhân vật trong xưởng.',
    counted: 'Các phiên bản cũ của model cũng được tính. Thứ bạn xóa vẫn khôi phục được một thời gian và vẫn được tính trong lúc đó.',
    keeps: (bin: number, history: string) => `Model và nhân vật đã xóa khôi phục được trong ${bin} ngày. Lịch sử dự án giữ ${history}. Với file đã mất, máy chủ giữ bản sao tối đa 30 ngày và không quá một nửa dung lượng của bạn; vượt mức đó thì bản cũ nhất bị bỏ trước.`,
    last: (n: number) => `${n} phiên bản gần nhất`, days: (n: number) => `các phiên bản trong ${n} ngày gần nhất`,
    ways: 'Cách bạn đăng nhập', add: (p: string) => `Thêm ${p}`, remove: 'Gỡ',
    sessions: 'Nơi bạn đang đăng nhập', here: 'trình duyệt này', seen: (d: string) => `dùng lần cuối ${d}`, end: 'Đăng xuất ở đó', endAll: 'Đăng xuất mọi nơi', programsStay: 'Chương trình bạn đã kết nối và khóa bạn đã tạo vẫn dùng được cho tới khi bạn gỡ trong trang Chương trình và khóa.', unknown: 'Trình duyệt không rõ',
    take: 'Mang dữ liệu đi', takeText: 'Một file chứa tất cả: dự án kèm lịch sử, model, nhân vật, ghi chú.', download: 'Tải tất cả',
    leave: 'Xóa tài khoản', leaveText: 'Dự án, model, nhân vật và ghi chú của bạn bị xóa ngay, không ai khôi phục được. Các bản sao lưu đã mã hóa sẽ hết sau khoảng một tháng. Bạn nên tải dữ liệu về trước.',
    leaveConfirm: (mail: string) => `Gõ ${mail} để xác nhận`, leaveDo: 'Xóa tất cả', gone: 'Đã xóa tài khoản', goneText: 'Những gì bạn đã làm đang được xóa. Bạn có thể đóng trang này.',
    ownerStays: 'Tài khoản này đang vận hành máy chủ nên không xóa được ở đây.',
    invite: 'Mời người mới', forWhom: 'Mời ai', make: 'Tạo thư mời', made: 'Gửi liên kết này đi. Nó chỉ hiện một lần, dùng được một lần và hết hạn sau 14 ngày.', open: 'Thư mời chưa dùng', ends: (d: string) => `hết hạn ${d}`, withdraw: 'Thu hồi',
    friendOf: 'Bạn của', nobody: 'không ai ở đây', broughtBy: (n: string) => `bạn của ${n}`,
    codes: 'Mã', codeFor: 'Ghi chú của bạn', codeText: 'Một mã tặng Premium cho nhiều người, mỗi người một lần.', length: 'Tặng', uses: 'Cho mấy người', codeEnds: 'Dùng được trong', makeCode: 'Tạo mã', codeMade: 'Gửi mã này, hoặc liên kết bên dưới. Mã chỉ hiện một lần.', openCodes: 'Mã đang mở', used: (a: number, b: number) => `đã dùng ${a} trên ${b}`,
    places: (a: number, b: number, c: number, d: number) => `Tài khoản lớn (có Premium, hoặc đang giữ nhiều hơn mức Free): ${a} trên ${b}. Mọi tài khoản và lời mời đang mở: ${c} trên ${d}.`,
    off: (p: number) => `giảm ${p}% giá`, payments: 'Thanh toán', paymentsText: 'payOS không trả lại tiền được. Bạn hãy chuyển trả trong ứng dụng ngân hàng trước, rồi báo ở đây.', waiting: 'Cần bạn xem', lastPaid: 'Các khoản gần đây', noAccount: 'tài khoản đã xóa', came: (got: string, price: string) => `đã nhận ${got}, giá là ${price}`,
    begin: 'Mở Premium', gaveBack: 'Tôi đã trả lại khoản này', refund: 'Tôi đã trả lại, dừng Premium này',
    everybody: 'Các tài khoản', since: (d: string) => `từ ${d}`, blocked: 'đã đóng', leaving: 'đang xóa', block: 'Đóng', unblock: 'Mở lại', give: 'Tặng Premium', months: (n: number) => `${n} tháng`, endPremium: 'Dừng Premium',
    room: (a: string, b: string) => `Mọi người đang dùng: ${a}. Đã hứa: ${b}.`, language: 'English',
    data: h`<p>Studio trên trang này do một người vận hành, cho những người bạn được mời. Trang này nói Studio lưu gì về bạn.</p>
      <h2>Lưu những gì</h2><ul><li>Tên, địa chỉ email và địa chỉ ảnh đại diện của bạn, đúng như Google hoặc GitHub đưa khi bạn đăng nhập. Không bao giờ có mật khẩu, và không giữ khóa nào vào tài khoản của bạn ở đó.</li><li>Lần đăng nhập gần nhất và trình duyệt đã dùng, để bạn xem và kết thúc được. Không lưu địa chỉ Internet của bạn.</li><li>Những gì bạn làm: dự án, model, nhân vật, ghi chú.</li><li>Chương trình bạn kết nối và khóa bạn tạo: tên, dùng cho dự án nào, có được sửa hay không, ngày dùng gần nhất, và số lượt gọi mỗi ngày trong một tháng. Với khóa thì chỉ lưu dấu vân tay của nó.</li><li>Khi một chương trình đưa dự án từ máy bạn lên đây: chương trình nào, tên dự án và những gì có trong danh sách. Danh sách bị xóa sau 30 ngày.</li><li>Bạn cho ai vào dự án nào, và ngày gần nhất có người dùng liên kết bạn tạo. Với liên kết thì chỉ lưu dấu vân tay của nó. Ai vào bằng liên kết mà không có tài khoản thì không lưu gì thêm về họ; trình duyệt của họ giữ liên kết trong một cookie.</li><li>Bạn có Premium khi nào và nhờ đâu, và ai đã rủ bạn vào, nếu có. Người đó biết việc này qua tháng Premium họ được tặng.</li></ul>
      <h2>Để làm gì</h2><p>Để cho bạn vào và giữ công sức của bạn. Không bán, không dùng cho quảng cáo, không đưa cho ai. Không có theo dõi. Chủ máy chủ thấy tên, địa chỉ, gói và mức dùng của bạn. Trang của họ không mở được dự án của bạn. Chương trình do chính bạn kết nối, như Claude hay Codex, đọc được những dự án bạn chọn, và sửa được nếu bạn cho phép. Những gì nó đọc sẽ tới người làm ra nó. Bạn dừng việc đó trong trang Chương trình và khóa. Ai có liên kết của bạn sẽ thấy tên bạn và dự án đó. Những người cùng sửa một dự án thấy tên nhau bên cạnh việc mỗi người đã làm. Bạn dừng việc đó trong trang Chia sẻ.</p>
      <h2>Ở đâu và bao lâu</h2><p>Trên máy chủ riêng của chủ máy chủ, ở Việt Nam. Có bản sao đã mã hóa rời khỏi máy chủ: tới máy tính của chủ máy chủ, và tới Cloudflare, nơi chuyển trang này và không đọc được các bản sao. Dữ liệu của bạn được giữ đến khi bạn xóa. Các bản sao lưu sẽ hết sau khoảng một tháng.</p>
      <h2>Bạn làm được gì</h2><p>Trong trang Tài khoản, bạn xem được, tải về được tất cả và xóa được tài khoản. Bạn rút lại sự đồng ý bất cứ lúc nào bằng cách xóa tài khoản.</p>
      <h2>Khi có gì không ổn</h2><p>Nếu ở đây có thứ thuộc về bạn mà không nên có, hoặc nếu bạn tìm thấy lỗ hổng của máy chủ, hãy viết cho chủ máy chủ:`,
    dataPaid: h`<h2>Nếu bạn mua Premium</h2><p>Bạn trả tiền trên trang của payOS, và ngân hàng báo cho payOS ai đã trả. Studio này chỉ gửi cho payOS số đơn, giá tiền và chữ PREMIUM, không gửi tên hay địa chỉ của bạn. Studio lưu số đơn, giá tiền, ngày tháng và số giao dịch của ngân hàng, không lưu tài khoản ngân hàng của bạn. Khi bạn xóa tài khoản, phần này được giữ lại nhưng không còn tên bạn, vì chủ máy chủ phải kê khai số tiền đã nhận.</p>`,
  },
}
const NAMES = { google: 'Google', github: 'GitHub' } as Record<string, string>
export const size = (bytes: number, lang: Lang) => {
  const [n, unit] = bytes >= 1e9 ? [bytes / 1e9, 'GB'] : [bytes / 1e6, 'MB']
  return n.toLocaleString(lang, { maximumFractionDigits: n < 10 ? 1 : 0 }) + ' ' + unit
}
const money = (n: number, lang: Lang) => n.toLocaleString(lang) + '\u00a0đ'
const day = (d: Date, lang: Lang) => d.toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' })

/** `here`: this page's own address, for the link to the other language. */
export interface Around {
  lang: Lang
  here: string
  person?: Person
}
const other = ({ lang, here }: Around) => here + (here.includes('?') ? '&' : '?') + 'lang=' + (lang === 'vi' ? 'en' : 'vi')
/** `to`: where the browser goes on by itself. */
function page(a: Around, title: string, body: Html, to?: string) {
  const w = W[a.lang]
  return (
    '<!doctype html>' +
    h`<html lang="${a.lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">${to && h`<meta http-equiv="refresh" content="0;url=${to}">`}<title>${title} · AAA Studio</title><link rel="stylesheet" href="/people.css">
<header><a class="brand" href="${a.lang === 'vi' ? '/vi' : '/'}">AAA Studio</a><nav>${a.person && [h`<a href="/studio">${w.studio}</a><a href="/account">${w.account}</a><a href="/programs">${w.programs}</a><a href="/sharing">${w.sharing}</a>`, a.person.role === 'owner' && h`<a href="/people">${w.people}</a>`]}<a href="${other(a)}" lang="${a.lang === 'vi' ? 'en' : 'vi'}">${w.language}</a>${a.person && h`<form method="post" action="/sign-out"><button>${w.signOut}</button></form>`}</nav></header>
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
const mail = (to: string) => h`<a href="mailto:${to}">${to}</a>`
export const privacyPage = (a: Around, contact: string, sells: boolean) => page(a, W[a.lang].privacy, h`${W[a.lang].data} ${mail(contact)}.</p>${sells && W[a.lang].dataPaid}`)
export const gonePage = (a: Around) => page(a, W[a.lang].gone, h`<p>${W[a.lang].goneText}</p>`)

function bar(w: (typeof W)[Lang], name: string, now: number, most: number | undefined, say: (n: number) => string) {
  if (most === undefined) return h`<div><dt>${name}</dt><dd>${say(now)}</dd></div>`
  return h`<div><dt>${name}</dt><dd>${w.of(say(now), say(most))}<meter min="0" max="${most}" high="${most * NEARLY}" value="${Math.min(now, most)}">${say(now)}</meter></dd></div>`
}
/** When Premium ends, or that it did and what stays for some days. */
const end = (w: (typeof W)[Lang], lang: Lang, { until, ended }: Person) =>
  !until ? w.noEnd : !ended ? w.until(day(until, lang)) : w.over(day(until, lang), day(new Date(+until + days(GRACE)), lang))
const figures = (w: (typeof W)[Lang], lang: Lang, use: Use, plan: Plan | undefined) =>
  h`<dl>${bar(w, w.storage, use.bytes, plan?.storage, (n) => size(n, lang))}${bar(w, w.projects, use.projects, plan?.projects, String)}${bar(w, w.characters, use.characters, plan?.characters, String)}</dl>`

export interface AccountView {
  use: Use
  identities: string[]
  providers: readonly string[]
  sessions: { id: string; agent: string | null; created: Date; seen: Date }[]
  session: string
  /** Whether the trial is still to be had, a friend brought them and the month for that is to come, friends can still bring
   *  them one, and something is kept as Premium keeps it. */
  ways: { trial: boolean; brought: boolean; bring: boolean; kept: boolean }
  /** Where Premium is sold: the account's orders, the one to speak of now, and what the code takes off the price. */
  sale?: { orders: Order[]; now?: Order; percent?: number; contact: string }
  /** A code that a link came with. */
  code?: string
  error?: string
}
/** How an order stands, for whom it is. */
function orderNow(w: (typeof W)[Lang], lang: Lang, person: Person, o: Order) {
  const what = w.orderFor(w.months(o.months), money(o.price, lang))
  if (o.state === 'paid') return h`<p role="status">${w.thanks(money(o.price, lang), end(w, lang, person))}</p>`
  if (o.state === 'closed') return !o.got && h`<p role="status">${w.orderOver}</p>`
  return h`<p role="status">${what} ${o.got ? w.partly(money(o.got, lang), money(o.price - o.got, lang)) : w.noMoney}</p>
<div class="acts">${o.link && h`<a class="button go" href="${o.link}">${w.pay}</a>`}<a class="button" href="/account?order=${o.number}">${w.lookAgain}</a><form method="post" action="/account"><button name="do" value="cancel-order">${w.drop}</button></form></div>`
}
/** "Chrome, macOS" of what a browser says of itself; nobody reads more than that. */
function browser(agent: string | null, otherwise: string) {
  const name = /Edg\//.test(agent ?? '') ? 'Edge' : /OPR\//.test(agent ?? '') ? 'Opera' : /(Firefox|Chrome|Safari)\//.exec(agent ?? '')?.[1]
  const on = /iPhone|iPad/.test(agent ?? '') ? 'iOS' : (/(Android|Windows|Mac OS X|Linux)/.exec(agent ?? '')?.[1] ?? '').replace('Mac OS X', 'macOS')
  return [name, on].filter(Boolean).join(', ') || otherwise
}
export function accountPage(a: Around & { person: Person }, v: AccountView) {
  const { lang, person } = a, w = W[lang], plan = planOf(person.plan), part = plan && v.use.bytes / plan.storage, { sale } = v
  const strays = sale?.orders.filter((o) => o.extra && o.state !== 'open') ?? [], paid = sale?.orders.filter((o) => o.paid) ?? []
  return page(a, w.account, h`<p>${person.name}, ${person.email}</p>${alarm(w, v.error)}
<section><h2>${w.plan}: ${w.plans[person.plan]}</h2>${person.plan === 'premium' && h`<p>${end(w, lang, person)}</p>`}${figures(w, lang, v.use, plan)}
${part !== undefined && part >= NEARLY && h`<p class="wrong">${part >= 1 ? w.full : w.nearly}</p>`}<p class="small">${w.counted}</p>${plan && h`<p class="small">${w.keeps(plan.bin, 'last' in plan.history ? w.last(plan.history.last) : w.days(plan.history.days))}${v.ways.kept && ' ' + w.kept(PLANS.premium.history.days, PLANS.premium.bin)}</p>`}</section>
${(sale?.now || strays.length > 0) && h`<section><h2>${w.order}</h2>${sale?.now && orderNow(w, lang, person, sale.now)}${strays.map((o) => h`<p class="wrong">${w.stray(money(o.extra, lang), mail(sale!.contact))} (${w.orderNumber(o.number)})</p>`)}</section>`}
${plan && (person.plan === 'free' || person.until) && h`<section><h2>${w.more}</h2>${v.ways.brought && h`<p>${w.brought(REFERRAL.months)}</p>`}
${v.ways.trial && h`<p>${w.trialText}</p><form method="post" action="/account"><button class="go" name="do" value="trial">${w.trial(TRIAL)}</button></form>`}
${sale && h`<p>${w.buyText}${sale.percent && ' ' + w.cheaper(sale.percent)}</p><form class="acts" method="post" action="/account"><input type="hidden" name="do" value="buy">${sale.percent && h`<input type="hidden" name="code" value="${v.code}">`}${Object.entries(PRICE).map(([n, price]) => h`<button class="go" name="months" value="${n}">${w.months(+n)}, ${money(Math.round((price * (100 - (sale.percent ?? 0))) / 100), lang)}</button>`)}</form>`}
<form class="stack" method="post" action="/account"><label>${w.haveCode}<input name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40" value="${v.code}" required></label><button name="do" value="code">${w.useCode}</button></form>
${v.ways.bring && h`<p class="small">${w.bring(REFERRAL.most)}</p>`}</section>`}
${paid.length > 0 && h`<section><h2>${w.yourPayments}</h2><ul class="rows">${paid.map((o) => h`<li><span>${w.months(o.months)}, ${money(o.price, lang)}<small>${day(o.paid!, lang)}, ${w.orderNumber(o.number)}${o.returned > 0 && ', ' + w.wasBack(money(o.returned, lang))}</small></span></li>`)}</ul></section>`}
<section><h2>${w.ways}</h2><ul class="rows">${v.providers.map((p) => {
    const has = v.identities.includes(p)
    return h`<li><span>${NAMES[p]}</span>${(!has || v.identities.length > 1) && h`<form method="post" action="/account"><input type="hidden" name="provider" value="${p}"><button name="do" value="${has ? 'unlink' : 'link'}">${has ? w.remove : w.add(NAMES[p])}</button></form>`}</li>`
  })}</ul></section>
<section><h2>${w.sessions}</h2><ul class="rows">${v.sessions.toSorted((a, b) => +(b.id === v.session) - +(a.id === v.session)).map((s) => h`<li><span>${browser(s.agent, w.unknown)}<small>${s.id === v.session ? w.here : w.seen(day(s.seen, lang))}</small></span>${s.id !== v.session && h`<form method="post" action="/account"><input type="hidden" name="session" value="${s.id}"><button name="do" value="end">${w.end}</button></form>`}</li>`)}</ul>
<form method="post" action="/account"><button name="do" value="end-all">${w.endAll}</button></form><p class="small">${w.programsStay}</p></section>
<section><h2>${w.take}</h2><p>${w.takeText}</p><p><a class="button" href="/account/export">${w.download}</a></p></section>
<section><h2>${w.leave}</h2>${person.role === 'owner' ? h`<p>${w.ownerStays}</p>` : h`<p>${w.leaveText}</p><form class="stack" method="post" action="/account"><label>${w.leaveConfirm(person.email)}<input name="confirm" type="email" autocomplete="off" required></label><button class="danger" name="do" value="delete">${w.leaveDo}</button></form>`}</section>`)
}

export interface PeopleView {
  people: { person: Person; use: Use }[]
  invites: { hash: string; note: string; friend: string | null; until: Date }[]
  codes: CodeRow[]
  /** Where Premium is sold. */
  payments?: { waiting: Order[]; paid: Order[] }
  link?: string
  /** A code that was just made, and the address that fills it in. */
  code?: { word: string; link: string }
  error?: string
}
export function peoplePage(a: Around, { people, invites, codes, payments, link, code, error }: PeopleView) {
  const { lang } = a, w = W[lang], nameOf = (id: string | null) => people.find(({ person }) => person.id === id)?.person.name
  const choice = (name: string, words: string, all: [value: string | number, says: string][]) => h`<label>${words}<select name="${name}">${all.map(([value, says]) => h`<option value="${value}">${says}</option>`)}</select></label>`
  // Nothing is promised to the owner; an open invitation is a Free account.
  const promised = people.reduce((sum, { person }) => sum + (planOf(person.plan)?.storage ?? 0), 0) + invites.length * PLANS.free.storage
  const act = (id: string, what: string, words: string, more?: Html) => h`<form method="post" action="/people"><input type="hidden" name="account" value="${id}">${more}<button name="do" value="${what}">${words}</button></form>`
  const settle = (o: Order, what: string, words: string) => h`<form method="post" action="/people"><input type="hidden" name="order" value="${o.number}"><button name="do" value="${what}">${words}</button></form>`
  const paidBy = (o: Order, buttons: Html[]) => h`<li><span>${nameOf(o.account) ?? w.noAccount}: ${w.months(o.months)}, ${w.came(money(o.got - o.returned, lang), money(o.price, lang))}<small>${day(o.paid ?? o.made, lang)}, ${w.orderNumber(o.number)}, ${o.references.join(', ')}</small></span><div class="acts">${buttons}</div></li>`
  return page(a, w.people, h`${alarm(w, error)}${payments && payments.waiting.length + payments.paid.length > 0 && h`<section><h2>${w.payments}</h2><p>${w.paymentsText}</p>
${payments.waiting.length > 0 && h`<h3>${w.waiting}</h3><ul class="rows">${payments.waiting.map((o) => paidBy(o, [o.state !== 'paid' && o.account && settle(o, 'begin', w.begin), settle(o, 'back', w.gaveBack)].filter((b) => !!b)))}</ul>`}
${payments.paid.length > 0 && h`<h3>${w.lastPaid}</h3><ul class="rows">${payments.paid.map((o) => paidBy(o, [settle(o, 'refund', w.refund)]))}</ul>`}</section>`}<section><h2>${w.invite}</h2>${link && h`<p role="status">${w.made}</p><p class="link"><code>${link}</code></p>`}
<form class="stack" method="post" action="/people"><label>${w.forWhom}<input name="note" maxlength="80" required></label>${choice('friend', w.friendOf, [['', w.nobody], ...people.filter(({ person: p }) => p.role !== 'owner' && !p.leaving && !p.blocked).map(({ person: p }): [string, string] => [p.id, `${p.name}, ${p.email}`])])}<button class="go" name="do" value="invite">${w.make}</button></form>
${invites.length > 0 && h`<h3>${w.open}</h3><ul class="rows">${invites.map((i) => h`<li><span>${i.note}<small>${w.ends(day(i.until, lang))}${nameOf(i.friend) && `, ${w.broughtBy(nameOf(i.friend)!)}`}</small></span><form method="post" action="/people"><input type="hidden" name="invite" value="${i.hash}"><button name="do" value="withdraw">${w.withdraw}</button></form></li>`)}</ul>`}</section>
<section><h2>${w.codes}</h2><p>${w.codeText}</p>${code && h`<p role="status">${w.codeMade}</p><p class="link"><code>${code.word}</code></p><p class="link"><code>${code.link}</code></p>`}
<form class="stack" method="post" action="/people"><label>${w.codeFor}<input name="note" maxlength="80" required></label>${choice('months', w.length, [...CODES.months.map((n): [number, string] => [n, w.months(n)]), ...(payments ? CODES.percent.map((n): [number, string] => [-n, w.off(n)]) : [])])}<label>${w.uses}<input name="uses" type="number" min="1" max="${CODES.uses}" value="1" required></label>${choice('days', w.codeEnds, CODES.days.map((n) => [n, w.inDays(n)]))}<button class="go" name="do" value="code">${w.makeCode}</button></form>
${codes.length > 0 && h`<h3>${w.openCodes}</h3><ul class="rows">${codes.map((c) => h`<li><span>${c.note}<small>${c.percent ? w.off(c.percent) : w.months(c.months!)}, ${w.used(c.used, c.uses)}, ${w.ends(day(c.until, lang))}</small></span><form method="post" action="/people"><input type="hidden" name="code" value="${c.hash}"><button name="do" value="withdraw-code">${w.withdraw}</button></form></li>`)}</ul>`}</section>
<section><h2>${w.everybody}</h2><p class="small">${w.room(size(people.reduce((sum, p) => sum + p.use.bytes, 0), lang), size(promised, lang))} ${w.places(people.filter(({ person, use }) => isLarge(person.plan, use.bytes)).length, PLACES.large, people.length + invites.length, PLACES.all)}</p>
${people.map(({ person: p, use }) => h`<article><h3>${p.name}</h3><p>${p.email}<br>${w.plans[p.plan]}${p.plan === 'premium' && ` ${end(w, lang, p)}`}, ${w.since(day(p.created, lang))}${p.leaving ? `, ${w.leaving}` : p.blocked ? `, ${w.blocked}` : ''}<br><small>${p.id}</small></p>${figures(w, lang, use, planOf(p.plan))}
${p.role !== 'owner' && !p.leaving && h`<div class="acts">${act(p.id, 'premium', w.give, h`<select name="months" aria-label="${w.give}">${[1, 6, 12].map((n) => h`<option value="${n}">${w.months(n)}</option>`)}</select>`)}${p.plan === 'premium' && act(p.id, 'end-premium', w.endPremium)}${act(p.id, p.blocked ? 'unblock' : 'block', p.blocked ? w.unblock : w.block)}</div>`}</article>`)}</section>`)
}

type Named = { id: string; name: string }
const names = (w: (typeof W)[Lang], projects: string[] | null, all: Named[]) => projects?.map((id) => all.find((p) => p.id === id)?.name).filter(Boolean).join(', ') || (projects ? '-' : w.allProjects)
/** All projects or some; what was chosen before is chosen. */
const which = (w: (typeof W)[Lang], all: Named[], before: string[] | null = null) => h`<fieldset><legend>${w.which}</legend><label class="tick"><input type="radio" name="which" value="all"${!before && h` checked`}><span>${w.whichAll}</span></label>
<label class="tick"><input type="radio" name="which" value="some"${before && h` checked`}><span>${w.whichSome}</span></label><div class="some">${all.map((p) => h`<label class="tick"><input type="checkbox" name="project" value="${p.id}"${before?.includes(p.id) && h` checked`}><span>${p.name}</span></label>`)}</div></fieldset>`
/** Whether it only looks; `free`: editing would do nothing yet. */
const lets = (w: (typeof W)[Lang], free: boolean, before: boolean | null = false) => h`<fieldset><legend>${w.lets}</legend>${(['look', 'edit'] as const).map((may) => h`<label class="tick"><input type="radio" name="may" value="${may}"${!!before === (may === 'edit') && h` checked`}><span>${may === 'edit' ? w.edits : w.looks}</span></label>`)}<p class="small">${w.editing}${free && ` ${w.editPremium}`}</p></fieldset>`

export interface ConnectView {
  /** Its name, as it says itself; its address, which nobody else can have; and where the answer goes. */
  name: string | null
  client: string
  back: string
  known: boolean
  projects: string[] | null
  edits: boolean | null
  all: Named[]
  query: string
  error?: string
}
export function connectPage(a: Around & { person: Person }, v: ConnectView) {
  const w = W[a.lang], from = new URL(v.client).host, to = new URL(v.back), name = v.name || from
  // An address that is no site's (cursor://…) opens a program on this computer, whatever name stands in it.
  const site = /^https?:$/.test(to.protocol), here = !site || /^(?:localhost|127\.0\.0\.1|\[::1\])$/.test(to.hostname)
  return page(a, w.connect(name), h`<p>${w.connectText(name)}</p>${alarm(w, v.error)}
<dl><div><dt>${w.comesFrom}</dt><dd><strong>${from}</strong></dd></div><div><dt>${w.goesTo}</dt><dd><strong>${!here ? (to.protocol === 'https:' ? to.host : to.origin) : site ? w.ownComputer : `${w.ownComputer} (${to.protocol})`}</strong></dd></div></dl>
${here && h`<p class="wrong">${w.startedIt}</p>`}<h2>${w.may}</h2><ul><li>${w.maysee}</li><li>${w.maynot}</li><li>${w.reads}</li></ul>${v.known && h`<p>${w.before}</p>`}
<form class="stack" method="post" action="/connect"><input type="hidden" name="query" value="${v.query}">${which(w, v.all, v.projects)}${lets(w, a.person.plan === 'free', v.edits)}<div class="acts"><button class="go" name="do" value="allow">${w.allow}</button><button name="do" value="deny">${w.deny}</button></div></form>`)
}
/** The answer goes back with the browser. A form that leads to another site would need each address on the way named in the
 *  rules of the page; a page that goes on by itself does not. */
export const backPage = (a: Around, { name, client, to, accept }: { name: string | null; client: string; to: string; accept: boolean }) => {
  const w = W[a.lang], who = name || new URL(client).host
  return page(a, accept ? w.allowed : w.denied, h`<p>${w.goesBack(who)}</p><p><a class="button" href="${to}">${w.backTo(who)}</a></p>`, to)
}
export const notConnectedPage = (a: Around, code: string) => page(a, W[a.lang].notConnected, h`<p>${W[a.lang].notConnectedText}</p><p class="small">${W[a.lang].technical(code)}</p>`)

export interface ArrivingView extends Delivery {
  /** The address of the project, once it is there. */
  open: string
  /** The files that are still to come. */
  left: number
  /** Of one that goes into a project that is there: what it would change, once that is known, and which files are not here. */
  compared?: Compared & { seen: string }
  missing?: string[]
  error?: string
}
/** Where the person says yes to a project that comes from their computer. What a program says of it is only text here, and
 *  each name stands for itself: one written from right to left turns nothing around it. */
export function arrivingPage(a: Around & { person: Person }, v?: ArrivingView) {
  const w = W[a.lang], { person } = a
  if (!v) return page(a, w.noBring, h`<p>${w.noBringText(person.name, person.email)}</p>`)
  const { list, name, program, state } = v, act = (what: string, words: string, more?: Html) => h`<button${more} name="do" value="${what}">${words}</button>`
  const big = (bytes: number) => (bytes < 1e5 ? `< ${size(1e5, a.lang)}` : size(bytes, a.lang)) // never "0 MB" for something that comes
  const form = (inner: Html) => h`<form method="post" action="/arriving/${v.id}">${inner}</form>`
  const { joins, compared } = v, still = <T extends { hash: string }>(files: T[]) => files.filter((f) => !joins || v.missing?.includes(f.hash)), models = still(list?.models ?? [])
  const made = (list ? workshopRows(a.lang, list) : []).map((r) => ({ ...r, files: still(r.files) })).filter((r) => r.files.length > 0 || r.joined)
  const together = (files: { hash: string; bytes: number }[]) => [...new Map(files.map((f) => [f.hash, f.bytes])).values()].reduce((x, y) => x + y, 0)
  const comes = list && (!joins || models.length + made.length > 0) && h`<h2>${joins ? filesTitle(a.lang) : w.contains}</h2>
<ul class="rows">${!joins && h`<li><span>${w.theDocument}</span><small>${big(list.document.bytes)}</small></li>`}${models.map((m) => h`<li><span><bdi>${m.label}</bdi><small>${rightsOf(a.lang, m.rights)}</small></span><small>${big(m.bytes)}</small></li>`)}${made.map((r) => h`<li><span>${r.name}<small>${r.said}</small></span>${r.files.length > 0 && h`<small>${big(together(r.files))}</small>`}</li>`)}</ul>${!joins && !models.length && !made.length && h`<p>${w.noModels}</p>`}${joins && !!list.notes && notesJoined(a.lang)}
<dl>${!joins && list.name !== name && h`<div><dt>${w.calledThere}</dt><dd><bdi>${list.name}</bdi></dd></div>`}<div><dt>${w.together}</dt><dd>${big(together([...(joins ? [] : [list.document]), ...models, ...made.flatMap((r) => r.files)]))}</dd></div><div><dt>${w.madeWith}</dt><dd>${list.studio}</dd></div></dl>${models.some((m) => m.rights.scope === 'private') && h`<p class="small">${w.stays}</p>`}`
  const who = h`<dl><div><dt>${w.whoSends}</dt><dd>${program}</dd></div>${v.client && URL.canParse(v.client) && h`<div><dt>${w.comesFrom}</dt><dd><strong>${new URL(v.client).host}</strong></dd></div>`}<div><dt>${w.intoAccount}</dt><dd><bdi>${person.name}</bdi>, ${person.email}</dd></div>${joins && list && h`<div><dt>${w.calledThere}</dt><dd><bdi>${list.name}</bdi></dd></div>`}</dl>`
  if (v.one) {
    const o = oneModel(a.lang, v.one), stop = (words: string) => act('stop', words)
    if (state === 'listed') return page(a, o.title(v.one.name, name), h`${alarm(w, v.error)}<p>${o.text(program)}</p>${who}<h2>${w.contains}</h2>${o.row}<p class="small">${w.stays}</p>
${form(h`<input type="hidden" name="listed" value="${v.listed}"><p class="wrong">${w.againSure}</p><div class="acts">${act('yes', w.bringYes, h` class="go"`)}${stop(w.bringNo)}</div>`)}`)
    if (state === 'agreed') return page(a, o.coming(v.one.name), h`${alarm(w, v.error)}<p role="status">${o.comingText}</p>${who}<div class="acts"><a class="button" href="/arriving/${v.id}">${w.lookAgain}</a>${form(stop(w.bringStop))}</div>${o.row}`)
    if (state === 'done') return page(a, o.done(v.one.name, name), h`<p role="status">${o.doneText}</p><p><a class="button go" href="${v.open}">${w.openProject}</a></p>${o.row}`)
  }
  switch (state) {
    case 'open':
      return page(a, (joins ? w.againTitle : w.bringTitle)(name), h`${alarm(w, v.error)}<p>${(joins ? w.againText : w.bringText)(program)}</p>${who}<p role="status">${w.bringEmpty(program)}</p>${!v.computer && h`<p>${w.bringFirst}</p>`}<div class="acts"><a class="button go" href="/arriving/${v.id}">${w.lookAgain}</a>${form(act('stop', w.bringStop))}</div>`)
    case 'listed':
      return page(a, (joins ? w.againTitle : w.bringTitle)(name), h`${alarm(w, v.error)}${v.answers?.again && askedAgain(a.lang)}<p>${(joins ? w.againText : w.bringText)(program)}</p>${who}${compared && changesOf(a.lang, compared, made.length > 0)}${comes}${v.computer && h`<p>${w.remembers}</p>`}
${form(h`<input type="hidden" name="listed" value="${v.listed}">${compared ? h`<input type="hidden" name="seen" value="${compared.seen}">${asksOf(a.lang, compared)}` : h`<label class="tick"><input type="checkbox" name="agents" value="edit"><span>${w.letAgents}</span></label>`}<p class="wrong">${joins ? w.againSure : w.bringSure}</p><div class="acts">${act('yes', w.bringYes, h` class="go"`)}${act('stop', w.bringNo)}</div>`)}`)
    case 'agreed':
      return page(a, w.comingTitle(name), h`${alarm(w, v.error)}<p role="status">${w.comingText(v.left)}</p>${who}<div class="acts"><a class="button" href="/arriving/${v.id}">${w.lookAgain}</a>${form(act('stop', w.bringStop))}</div>${comes}`)
    case 'done':
      if (joins && v.answers?.same) return page(a, w.againSame(name), h`<p role="status">${w.againSameText}</p><p><a class="button go" href="${v.open}">${w.openProject}</a></p>`)
      return page(a, (joins ? w.againDone : w.cameTitle)(name), h`<p role="status">${joins ? w.againDoneText : v.answers?.agents ? w.cameOpen : w.cameText}</p><p><a class="button go" href="${v.open}">${w.openProject}</a></p>${comes}`)
    case 'ended':
      return page(a, w.bringOver, h`${alarm(w, v.error)}<p role="status">${joins ? w.notJoined : w.bringOverText}</p>`)
  }
}

export interface LeavingView extends Delivery {
  /** What would go now, while the person has not said yes. */
  goes?: Pack & { stay: string[]; lost: boolean; listed: string }
  /** The Studio on the computer that this browser is on, when it came from there; and its address, after the yes. */
  home?: string
  to?: string
  error?: string
}
/** Where the person says yes to a project that goes to the Studio on their computer. */
export function leavingPage(a: Around & { person: Person }, { id, name, program, state, list, goes, home, to, error }: LeavingView) {
  const w = W[a.lang], b = w.toHome, { person } = a, it = goes?.list ?? list, big = (bytes: number) => (bytes < 1e5 ? `< ${size(1e5, a.lang)}` : size(bytes, a.lang))
  const form = (inner: Html) => h`<form method="post" action="/arriving/${id}">${home && h`<input type="hidden" name="back" value="${home}">`}${inner}</form>`, act = (what: string, words: string, more?: Html) => h`<button${more} name="do" value="${what}">${words}</button>`
  const made = it ? workshopRows(a.lang, it) : [], together = (files: { hash: string; bytes: number }[]) => [...new Map(files.map((f) => [f.hash, f.bytes])).values()].reduce((x, y) => x + y, 0)
  const all = it && h`<h2>${b.goes}</h2>
<ul class="rows"><li><span>${w.theDocument}</span><small>${big(it.document.bytes)}</small></li>${it.models.map((m) => h`<li><span><bdi>${m.label}</bdi><small>${rightsOf(a.lang, m.rights)}</small></span><small>${big(m.bytes)}</small></li>`)}${made.map((r) => h`<li><span>${r.name}<small>${r.said}</small></span><small>${big(together(r.files))}</small></li>`)}</ul>
<dl><div><dt>${w.together}</dt><dd>${big(together([it.document, ...it.models, ...made.flatMap((r) => r.files)]))}</dd></div></dl>${it.models.some((m) => m.rights.scope === 'private') && h`<p class="small">${b.private}</p>`}`
  const left = goes && [goes.stay.length > 0 && h`<p>${b.stays} ${goes.stay.map((n, i) => [i > 0 && ', ', h`<bdi>${n}</bdi>`])}</p>`, goes.lost && h`<p>${b.lost}</p>`]
  const who = h`<dl><div><dt>${w.whoSends}</dt><dd>${program}</dd></div><div><dt>${b.from}</dt><dd><bdi>${person.name}</bdi>, ${person.email}</dd></div></dl>`
  switch (state) {
    case 'open':
      return page(a, b.title(name), h`${alarm(w, error)}<p>${b.text(program)}</p><p>${home ? b.where : b.first}</p>${who}${left}${all}
${form(h`<input type="hidden" name="listed" value="${goes?.listed ?? ''}"><p class="wrong">${w.againSure}</p><div class="acts">${home && !goes?.cannot && act('yes', b.yes, h` class="go"`)}${act('stop', w.bringNo)}</div>`)}`)
    case 'listed': // it has no list to wait with
    case 'agreed':
      return page(a, b.coming(name), h`${alarm(w, error)}<p role="status">${b.comingText}</p>${!home && h`<p>${b.first}</p>`}${who}<div class="acts">${to && h`<a class="button go" href="${to}">${b.on}</a>`}${form(h`${!to && home && act('yes', b.on, h` class="go"`)}${act('stop', w.bringStop)}`)}</div>${all}`, to)
    case 'done':
      return page(a, b.done(name), h`<p role="status">${b.doneText}</p>${all}`)
    case 'ended':
      return page(a, w.bringOver, h`${alarm(w, error)}<p role="status">${b.over}</p>`)
  }
}

export interface ProgramsView {
  origin: string
  /** The address of the tools. */
  resource: string
  keys: Key[]
  connected: Connected[]
  calls: number
  all: Named[]
  /** A project a program is bringing from the person's computer. */
  coming?: Delivery
  /** The key that was just made. */
  made?: string
  error?: string
}
/** The other of the two, for a program that is here already. */
const toggle = (w: (typeof W)[Lang], edits: boolean, what: string) => h`<input type="hidden" name="may" value="${edits ? 'look' : 'edit'}"><button name="do" value="${what}">${edits ? w.letLook : w.letEdit}</button> `
/** What a person's programs call this server: not as .mcp.json names the one on this project's own computer. */
const NAME = 'aaa-studio-online'
export function programsPage(a: Around & { person: Person }, v: ProgramsView) {
  const { lang, person } = a, w = W[lang], plan = planOf(person.plan)
  const used = (d: Date | null) => (d ? w.usedOn(day(d, lang)) : w.usedNever)
  return page(a, w.programs, h`<p>${w.programsText}</p>${alarm(w, v.error)}${v.coming && h`<section><h2>${w.onItsWay}</h2><ul class="rows"><li><span>${v.coming.name}<small>${v.coming.program}</small></span><a class="button" href="/arriving/${v.coming.id}">${w.seeIt}</a><form method="post" action="/arriving/${v.coming.id}"><button name="do" value="stop">${w.bringStop}</button></form></li></ul></section>`}
<section><h2>${w.agents}</h2><p>${w.agentsText}</p><p class="link"><code>${v.resource}</code></p>
<dl class="how"><div><dt>Claude Code</dt><dd><code>claude mcp add --transport http ${NAME} ${v.resource}</code> ${w.thenMcp}</dd></div><div><dt>Codex</dt><dd><code>codex mcp add ${NAME} --url ${v.resource}</code></dd></div><div><dt>${w.inApp}</dt><dd>${w.inAppText}</dd></div></dl>
<h3>${w.connected}</h3>${v.connected.length ? h`<ul class="rows">${v.connected.map((c) => h`<li><span>${c.name || new URL(c.client).host}<small>${new URL(c.client).host}, ${names(w, c.projects, v.all)}, ${c.edits ? w.isEdit : w.isLook}, ${used(c.used)}</small></span><form method="post" action="/programs"><input type="hidden" name="client" value="${c.client}">${toggle(w, c.edits, 'let-program')}<button name="do" value="disconnect">${w.disconnect}</button></form></li>`)}</ul>` : h`<p class="small">${w.nobodyYet}</p>`}</section>
<section><h2>${w.keys}</h2><p>${w.keysText}</p><p class="link"><code>curl -H "Authorization: Bearer &lt;${w.yourKey}&gt;" ${v.origin}/api/v1</code></p>${v.made && h`<p role="status">${w.keyMade}</p><p class="link"><code>${v.made}</code></p>`}
${v.keys.length > 0 && h`<ul class="rows">${v.keys.map((k) => h`<li><span>${k.name}<small>${names(w, k.projects, v.all)}, ${k.edits ? w.isEdit : w.isLook}, ${w.ends(day(k.until, lang))}, ${used(k.used)}</small></span><form method="post" action="/programs"><input type="hidden" name="key" value="${k.id}">${toggle(w, k.edits, 'let-key')}<button name="do" value="remove">${w.remove}</button></form></li>`)}</ul>`}
<form class="stack" method="post" action="/programs"><label>${w.keyFor}<input name="name" maxlength="80" required></label><label>${w.lives}<select name="days">${LIVES.map((n) => h`<option value="${n}"${n === 90 && h` selected`}>${w.inDays(n)}</option>`)}</select></label>${which(w, v.all)}${lets(w, plan === PLANS.free)}<button class="go" name="do" value="make">${w.makeKey}</button></form></section>
<section><h2>${w.calls}</h2><dl>${bar(w, w.today, v.calls, plan?.calls, (n) => n.toLocaleString(lang))}</dl><p class="small">${w.callsText}</p></section>`)
}

export interface SharingView {
  own: Named[]
  links: Link[]
  members: Member[]
  /** What others share with this person to edit. */
  theirs: { id: string; project: string; name: string; of: string; edits: boolean }[]
  /** The project the page was opened for. */
  project?: string
  /** The address that was just made. */
  link?: string
  invitation?: string
  error?: string
}
export function sharingPage(a: Around & { person: Person }, v: SharingView) {
  const { lang, person } = a, w = W[lang], most = planOf(person.plan)?.members
  const project = h`<label>${w.project}<select name="project">${v.own.map((p) => h`<option value="${p.id}"${p.id === v.project && h` selected`}>${p.name}</option>`)}</select></label>`
  const act = (id: string, what: string, words: string) => h`<form method="post" action="/sharing"><input type="hidden" name="id" value="${id}"><button name="do" value="${what}">${words}</button></form>`
  const made = (words: string, address?: string) => address && h`<p role="status">${words}</p><p class="link"><code>${address}</code></p>`
  return page(a, w.sharing, h`<p>${w.sharingText}</p>${alarm(w, v.error)}
<section><h2>${w.links}</h2><p>${w.linksText}</p>${made(w.linkMade, v.link)}
${v.links.length > 0 && h`<h3>${w.openLinks}</h3><ul class="rows">${v.links.map((l) => h`<li><span>${l.note}<small>${names(w, [l.project], v.own)}, ${l.everyModel ? w.withAll : w.noOnlyHere}, ${w.ends(day(l.until, lang))}, ${l.used ? w.usedOn(day(l.used, lang)) : w.usedNever}</small></span>${act(l.id, 'unlink', w.remove)}</li>`)}</ul>`}
${v.own.length ? h`<form class="stack" method="post" action="/sharing">${project}<label>${w.codeFor}<input name="note" maxlength="80" required></label><label>${w.lives}<select name="days">${LINKS.days.map((n) => h`<option value="${n}"${n === 30 && h` selected`}>${w.inDays(n)}</option>`)}</select></label><label class="tick"><input type="checkbox" name="every" value="yes"><span>${w.everyModel}<small>${w.everyText}</small></span></label><button class="go" name="do" value="link">${w.makeLink}</button></form>` : h`<p>${w.noProject}</p>`}</section>
<section><h2>${w.members}</h2><p>${w.membersText}</p><p>${most === 0 ? w.membersPremium : w.membersAccount}</p>${made(w.made, v.invitation)}
${v.members.length > 0 && h`<ul class="rows">${v.members.map((m) => h`<li><span>${m.name ?? m.note}<small>${m.name && `${m.note}, `}${names(w, [m.project], v.own)}${!m.name && `, ${w.notYet}, ${w.ends(day(m.until, lang))}`}</small></span>${act(m.id, 'remove', m.name ? w.remove : w.withdraw)}</li>`)}</ul>`}
${most !== 0 && v.own.length > 0 && h`<form class="stack" method="post" action="/sharing">${project}<label>${w.forWhom}<input name="note" maxlength="80" required></label><button class="go" name="do" value="invite">${w.make}</button></form>`}</section>
${v.theirs.length > 0 && h`<section><h2>${w.withYou}</h2><ul class="rows">${v.theirs.map((t) => h`<li><span><a href="/studio?project=${t.project}">${t.name}</a><small>${w.ofWhom(t.of)}, ${t.edits ? w.isEdit : w.isLook}</small></span>${act(t.id, 'leave', w.stop)}</li>`)}</ul></section>`}`)
}
export const joinPage = (a: Around, { of, name }: { of: string; name: string }) => {
  const w = W[a.lang]
  return page(a, w.joinTitle(name, of), h`<p>${w.joinText(of)}</p><form method="post" action="${a.here}"><button class="go" name="do" value="join">${w.joinDo}</button></form>`)
}
/** A link or an invitation that opens nothing. */
export const overPage = (a: Around, what: 'look' | 'join') => page(a, W[a.lang].linkOver, h`<p>${what === 'look' ? W[a.lang].linkOverText : W[a.lang].errors.bad_invite}</p>`)
