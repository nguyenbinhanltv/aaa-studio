// Premium that is paid for (docs/planning/hosted-accounts.md, H10), from the folder of the hosted Studio's image. payOS is a
// stand-in (lib/payos.mjs); no money moves. Needs Docker.
//   node tests/hosted-payment.mjs [folder for pictures of the pages]
//   signature   payOS's own published example; whatever is changed in it, or signed by somebody else, does nothing
//   an order    one at a time for an account, its price and page; what a browser says when it comes back changes nothing
//   transfers   the same message ten times at once, paid twice, too little, the rest later, too late, told by nobody
//   the owner   lets Premium begin or says that the money went back; giving all of it back ends that Premium alone
//   places      who is about to pay has one; without one the money waits for the owner
//   codes       that lower the price, once for each account and as often as they were made for
//   pages       in Chrome (muted): paying from the button to the thanks; three widths, two languages
import './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdtempDisposableSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { clean, image, killAll, ports, STOPPED } from './lib/hosted.mjs'
import { browsers, cookiesOf, inChrome, settings } from './lib/hosted-people.mjs'
import { KEYS, payos, sign } from './lib/payos.mjs'
import { studioServers } from './lib/servers.mjs'
import { Payos } from '../apps/api/payos.ts'

const SITE = 'https://studio.test', PRICE = { 1: 99_000, 12: 990_000 }
// ---- The example of payOS's documentation, and what is not it.
{
  const at = { client: '', key: '', checksum: '1a54716c8f0efb2744fb28b6e38b25da7f67a925d98bc1c18bd8faaecadd7675' }, them = new Payos(at)
  const data = {
    orderCode: 123, amount: 3000, description: 'VQRIO123', accountNumber: '12345678', reference: 'TF230204212323', transactionDateTime: '2023-02-04 18:25:00', currency: 'VND', paymentLinkId: '124c33293c43417ab7879e14c8d9eb18', code: '00', desc: 'Thành công',
    counterAccountBankId: '', counterAccountBankName: '', counterAccountName: '', counterAccountNumber: '', virtualAccountName: '', virtualAccountNumber: '',
  }
  const signature = '412e915d2871504ed31be63c8f62a149a4410d34c4c42affc9006ef9917eaa03', tell = (more, s = signature) => them.message(JSON.stringify({ code: '00', desc: 'success', success: true, data: { ...data, ...more }, signature: s }))
  assert.deepEqual(tell(), { number: 123, transfer: { reference: 'TF230204212323', amount: 3000 } })
  assert.deepEqual(tell({ virtualAccountName: null }), tell()) // null and nothing are signed alike
  for (const more of [{ amount: 3001 }, { orderCode: 124 }, { reference: 'TF230204212324' }, { more: 1 }, { desc: { a: 1 } }, { 'amount=1&b': 1 }]) assert.equal(tell(more), undefined, JSON.stringify(more))
  for (const s of ['', 'x', signature.slice(1), 'é'.repeat(32), 5, null, [signature]]) assert.equal(tell({}, s), undefined, String(s))
  for (const text of ['', '{', 'null', '[]', '{}', '{"data":null}', `{"data":[],"signature":"${signature}"}`]) assert.equal(them.message(text), undefined, text)
  // Signed, and still nothing that came: a transfer that failed, in other money, with no amount; two fields that read as one.
  const signed = (more) => them.message(JSON.stringify({ data: { ...data, ...more }, signature: sign({ ...data, ...more }, at.checksum) }))
  for (const more of [{ code: '01' }, { currency: 'USD' }, { amount: '3000' }, { amount: 0 }, { amount: -5 }, { amount: 1.5 }, { amount: 2 ** 31 }, { reference: '' }]) assert.deepEqual(signed(more), { number: 123, transfer: undefined }, JSON.stringify(more))
  assert.equal(signed({ desc: 'x&amount=9' }), undefined)
  assert.equal(signed({ orderCode: '123' }), undefined)
}

using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-hosted-payment-'))
const at = (...p) => join(tmp.path, ...p)
const PEOPLE = Object.fromEntries(Object.entries({ chu: 'Chủ nhà', an: 'An <b>', binh: 'Bình', cuc: 'Cúc', dung: 'Dung' }).map(([k, name], i) => [k, { id: 'g-' + i, email: k + '@example.com', name }]))
const pg = createRequire(new URL('../apps/package.json', import.meta.url))('pg')
const [start, db, bank] = await Promise.all([Promise.resolve().then(() => image(at('app'), SITE)), studioServers(), payos()])
process.once('exit', db.stop)
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => process.exit(1))
try {
  const env = { ...settings(SITE, db, PEOPLE), ...KEYS, PAYOS: bank.url }
  const program = async (args, more) => (await promisify(execFile)(process.execPath, args, { cwd: at('app'), env: { ...clean, ...env, ...more } })).stdout
  await program(['apps/api/postgres.ts', 'migrate'], { AAA_DATABASE_URL: db.owner })
  const sql = new pg.Pool({ connectionString: db.owner, max: 2 })
  const rows = async (q, ...args) => (await sql.query(q, args)).rows
  {
    const no = start('studio', { ...env, AAA_PAYOS_CHECKSUM: '' })
    assert.equal(await no.ended, 1, no.said)
    assert.match(no.said, /AAA_PAYOS_CLIENT, AAA_PAYOS_KEY and AAA_PAYOS_CHECKSUM belong together/)
  }
  const it = start('studio', env), [{ port }] = await ports(it, 'Studio for'), browser = browsers(port, SITE, it)
  const inviteOf = (link) => new URL(link).searchParams.get('invite')
  const chu = browser(), an = browser(), binh = browser(), cuc = browser(), dung = browser()
  await chu.through('google', 'chu', { invite: inviteOf((await program(['apps/api/invite.ts', 'Chủ nhà', randomUUID(), '--owner'])).trim()), agree: 'yes' })
  for (const [name, who] of Object.entries({ an, binh, cuc, dung }))
    await who.through('google', name, { invite: inviteOf(/<code>([^<]+)<\/code>/.exec((await chu.form('/people', { do: 'invite', note: name })).text)[1].replaceAll('&#38;', '&')), agree: 'yes' })
  const id = Object.fromEntries((await rows('select id, email from people.accounts')).map((r) => [r.email.split('@')[0], r.id]))

  // ---- What the tests do again and again.
  const plain = (html) => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replaceAll('\u00a0', ' ').replace(/\s+/g, ' ')
  const says = async (who, path = '/account') => plain((await who.visit(path)).text)
  const grants = (who) => rows("select source, round(extract(epoch from ends-starts)/86400)::int days, ends from people.grants where account=$1 order by starts", id[who])
  const paidFor = async (who) => (await grants(who)).filter((g) => g.source === 'payment').length
  const orders = (who) => rows('select number::float8 number, months, price, state, returned, link from people.orders where account=$1 order by made_at', id[who])
  /** Press the button; the answer is payOS's order. */
  async function buy(who, months = 1, more = {}) {
    const r = await who.form('/account', { do: 'buy', months, ...more })
    assert.equal(r.status, 303, plain(r.text))
    const o = [...bank.orders.values()].find((o) => o.link === r.headers.location)
    assert(o, r.headers.location)
    return o
  }
  const tell = (body) => browser().ask('/payos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })
  const told = async (body) => { const r = await tell(body); assert.deepEqual([r.status, r.json], [200, { success: true }], r.text + it.said) }
  const refused = async (r) => { const { status, text } = await r; return [status, /role="alert">([^<]+)</.exec(text)?.[1]] }
  const end = (who) => sql.query('delete from people.grants where account=$1', [id[who]])
  const settle = (what, o) => chu.form('/people', { do: what, order: o.number })
  const everything = async () => JSON.stringify([await rows('select * from people.orders order by number'), await rows('select * from people.transfers order by reference'), await rows('select * from people.grants order by id')])
  const night = async () => (await program(['--input-type=module', '-e', `
    import { openAccounts, serversOf } from './apps/api/account.ts'
    import { signIn, signInOf } from './apps/api/signin.ts'
    const accounts = openAccounts(serversOf()), sign = signIn(signInOf('${SITE}'), process.env.AAA_DATABASE_URL)
    console.log(await sign.orders(sign.premium(accounts.of)).night())
    await sign.close(); await accounts.close()`])).trim()

  // ---- An order. The page has the two prices; nobody signed in, a stranger's form and a price of one's own get nothing.
  assert.match(await says(an), /Gói: Free.*quét bằng ứng dụng ngân hàng.*1 tháng, 99\.000 đ 12 tháng, 990\.000 đ/)
  assert.match(await says(an, '/account?lang=en'), /1 month, 99,000 đ 12 months, 990,000 đ/)
  await an.visit('/account?lang=vi')
  for (const months of ['2', '0', '-1', '', 'constructor']) assert.equal((await an.form('/account', { do: 'buy', months })).status, 422, months)
  assert.equal((await an.form('/account', { do: 'buy', months: 1 }, { Origin: 'https://evil.example' })).status, 403)
  assert.equal((await browser().form('/account', { do: 'buy', months: 1 })).status, 401)
  assert.deepEqual([await refused(chu.form('/account', { do: 'buy', months: 1 })), bank.orders.size], [[400, 'Tài khoản này đã có Premium không thời hạn.'], 0])
  const [first, again] = await Promise.all([an.form('/account', { do: 'buy', months: 1 }), an.form('/account', { do: 'buy', months: 1 })])
  assert([first, again].some((r) => r.status === 303) && bank.orders.size === 1, 'two clicks make one order')
  const one = await buy(an)
  assert.deepEqual([bank.orders.size, one.amount, one.back], [1, PRICE[1], `${SITE}/account?order=${one.number}`])
  assert(!/An|example\.com|g-1/.test(one.body.replaceAll('PREMIUM', '')), 'payOS is told who buys: ' + one.body)
  // What the browser brings back is somebody's word, not payOS's.
  for (const more of ['', '&code=00&id=x&cancel=false&status=PAID&orderCode=' + one.number]) assert.match(await says(an, `/account?order=${one.number}${more}`), /Gói: Free.*Đơn của bạn 1 tháng Premium, giá 99\.000 đ\. Chưa thấy tiền tới\..*Tới trang thanh toán Xem lại Hủy đơn/)
  assert.deepEqual([await an.visit('/account'), await chu.visit('/people'), await an.visit('/privacy')].map((r) => /form-action [^;]* https:\/\/pay\.payos\.vn;/.test(r.headers['content-security-policy'])), [true, false, false], 'forms may lead to payOS where Premium is sold, and nowhere else')
  assert(!/value="00"/.test((await an.visit(`/account?order=${one.number}&code=00`)).text), 'a word of payOS stands where a code is typed')
  assert(!/Đơn của bạn/.test(await says(binh, '/account?order=' + one.number)), 'somebody else sees the order')
  await binh.form('/account', { do: 'cancel-order' })
  assert.equal((await orders('an'))[0].state, 'open')

  // ---- Messages that are not payOS's do nothing at all; one about nothing here is taken note of.
  {
    const before = await everything(), good = { orderCode: one.number, amount: PRICE[1], reference: 'FORGED', currency: 'VND', code: '00', desc: 'x' }
    assert.equal((await browser().ask('/payos')).status, 405)
    for (const body of ['', 'x', '{}', JSON.stringify({ code: '00', success: true, data: good }), JSON.stringify({ data: good, signature: '0'.repeat(64) }), bank.message(good, 'x'.repeat(64)), bank.message({ ...good, amount: 1 }).replace('"amount":1', `"amount":${PRICE[1]}`), bank.message({ ...good, desc: 'x'.repeat(10000) })])
      assert.equal((await tell(body)).status, 403, body.slice(0, 80))
    await told(bank.message({ ...good, orderCode: 123, amount: 3000 })) // with this one payOS tries an address out
    await told(bank.message({ ...good, code: '01' }))
    assert.equal(await everything(), before)
    await told(bank.message({ ...good, orderCode: one.number + 5 }))
    assert.equal(await everything(), before)
    assert.match(it.said, new RegExp(`a payment for order ${one.number + 5}, which is not in the store`))
  }

  // ---- Paid: ten times the same message at once is one payment.
  const message = bank.pay(one.number, PRICE[1], 'FT-1')
  await Promise.all(Array.from({ length: 10 }, () => told(message)))
  assert.deepEqual((await grants('an')).map((g) => [g.source, g.days >= 28 && g.days <= 31]), [['payment', true]])
  assert.match(await says(an, `/account?order=${one.number}`), /Gói: Premium.*Cảm ơn bạn\. Đã nhận 99\.000 đ, bạn có Premium đến .*Các khoản bạn đã trả 1 tháng, 99\.000 đ/)
  assert.deepEqual(await rows('select * from people.transfers').then((r) => r.map(({ at, ...t }) => t)), [{ number: String(one.number), reference: 'FT-1', amount: PRICE[1] }])
  assert(!/NGUOI TRA TIEN|0011223344|Ngân hàng của khách/.test((await everything()) + it.said), 'who paid is kept')
  // Paid twice: the second one waits for the owner, and Premium stays once.
  await told(bank.pay(one.number, PRICE[1], 'FT-2'))
  assert.equal(await paidFor('an'), 1)
  assert.match(await says(an), /Đã nhận 99\.000 đ nhưng khoản này chưa mở Premium.*owner@example\.com/)
  assert.match(await says(chu, '/people'), /Thanh toán .*Cần bạn xem An &#60;b&#62;: 1 tháng, đã nhận 198\.000 đ, giá là 99\.000 đ .*FT-1, FT-2 Tôi đã trả lại khoản này/)
  for (const who of [an, binh]) assert.equal((await who.form('/people', { do: 'back', order: one.number })).status, 404)
  assert.equal((await settle('back', one)).status, 303)
  assert(!/Cần bạn xem/.test(await says(chu, '/people')) && !/chưa mở Premium/.test(await says(an)))
  await told(message)
  assert.deepEqual([await paidFor('an'), (await orders('an'))[0].returned], [1, PRICE[1]])

  // ---- Too little; then the rest of it.
  const year = await buy(binh, 12)
  await told(bank.pay(year.number, 500_000))
  assert.deepEqual([await grants('binh'), /12 tháng Premium, giá 990\.000 đ\. Đã nhận 500\.000 đ, còn thiếu 490\.000 đ\./.test(await says(binh))], [[], true])
  await told(bank.pay(year.number, 489_999))
  assert.deepEqual(await grants('binh'), [])
  await told(bank.pay(year.number, 1))
  assert.deepEqual((await grants('binh')).map((g) => g.days >= 365 && g.days <= 366), [true])
  // A month more begins where the year ends.
  const more = await buy(binh)
  await told(bank.pay(more.number, PRICE[1]))
  const [a, b] = await grants('binh')
  assert(b.days <= 31 && +b.ends > +a.ends)
  // The year is given back: it ends today, and the month that was paid for begins now.
  assert.equal((await settle('refund', year)).status, 303)
  {
    const left = await grants('binh'), last = left.at(-1)
    assert(Math.abs(+last.ends - Date.now()) / 864e5 < 32 && left.length === 2, JSON.stringify(left))
    assert.match(await says(binh), /Gói: Premium.*12 tháng, 990\.000 đ .*đã trả lại bạn 990\.000 đ/)
    await told(bank.pay(year.number, 1000)) // money for it still counts as somebody's
    assert.match(await says(chu, '/people'), /Cần bạn xem Bình: 12 tháng, đã nhận 1\.000 đ/)
    await settle('back', year)
    await settle('refund', more)
    assert.match(await says(binh), /đã hết ngày/)
  }

  // ---- Too late: the order was cancelled here, or its time was over; the money counts all the same.
  const late = await buy(cuc)
  assert.equal((await cuc.form('/account', { do: 'cancel-order' })).headers.location, '/account?order=' + late.number)
  assert.match(await says(cuc, '/account?order=' + late.number), /Đơn này đã kết thúc và chưa có khoản nào được trả/)
  assert.equal(late.over, 'CANCELLED')
  await told(bank.pay(late.number, PRICE[1]))
  assert.equal(await paidFor('cuc'), 1)
  await end('cuc')
  // Too little and over: the owner sees it, and lets Premium begin or gives it back.
  const little = await buy(cuc)
  await told(bank.pay(little.number, 50_000))
  await sql.query("update people.orders set until=now()-interval '1 hour' where number=$1", [little.number])
  bank.orders.get(little.number).over = 'EXPIRED'
  assert.equal(await night(), '0')
  assert.match(await says(cuc), /Đã nhận 50\.000 đ nhưng khoản này chưa mở Premium/)
  assert.equal((await settle('begin', little)).status, 303)
  assert.deepEqual([await paidFor('cuc'), (await orders('cuc')).at(-1).state], [1, 'paid'])
  await settle('begin', little)
  assert.equal(await paidFor('cuc'), 1)
  await end('cuc')

  // ---- payOS told nobody: the page asks, and so does the night. When payOS is away the page is there all the same.
  const quiet = await buy(cuc)
  bank.pay(quiet.number, PRICE[1])
  bank.down = true
  assert.match(await says(cuc), /Chưa thấy tiền tới/)
  assert.deepEqual(await refused(cuc.form('/account', { do: 'buy', months: 12 })), [400, 'payOS chưa trả lời, hoặc bạn đã thử quá nhiều lần. Bạn chưa mất tiền. Hãy thử lại sau vài phút.'])
  assert.deepEqual(await refused(dung.form('/account', { do: 'buy', months: 1 })), [400, 'payOS chưa trả lời, hoặc bạn đã thử quá nhiều lần. Bạn chưa mất tiền. Hãy thử lại sau vài phút.'])
  assert.deepEqual((await orders('dung')).map((o) => o.state), ['closed']) // it holds no place
  assert.equal(await night(), '0')
  bank.down = false
  assert.equal(await night(), '1')
  assert.equal(await paidFor('cuc'), 1)
  await end('cuc')
  const seen = await buy(cuc)
  bank.pay(seen.number, PRICE[1])
  assert.match(await says(cuc, `/account?order=${seen.number}`), /Gói: Premium.*Cảm ơn bạn/)
  const asked = bank.calls.length
  for (let i = 0; i < 5; i++) await says(cuc)
  assert.equal(bank.calls.length, asked)
  await end('cuc')

  // ---- A place: ten accounts are large. Who is about to pay has one; money that comes without one waits.
  const crowd = (n) => sql.query("with a as (insert into people.accounts(id,name,email,email_verified,agreed_at) select gen_random_uuid(),'Đông',gen_random_uuid()||'@example.com',true,now() from generate_series(1,$1) returning id) insert into people.grants(account,source,starts,ends) select id,'gift',now(),now()+interval '1 month' from a", [n])
  const FULL = 'Hiện chưa còn chỗ cho thêm một tài khoản Premium. Bạn chưa mất gì, hãy thử lại sau.'
  await sql.query('delete from people.grants')
  await crowd(8) // and the owner: nine
  const last = await buy(cuc)
  assert.deepEqual([await refused(dung.form('/account', { do: 'trial' })), await refused(dung.form('/account', { do: 'buy', months: 1 }))], [[400, FULL], [400, FULL]])
  await cuc.form('/account', { do: 'cancel-order' })
  assert.equal((await dung.form('/account', { do: 'trial' })).status, 303)
  await told(bank.pay(last.number, PRICE[1])) // after Dung took the place
  assert.deepEqual([await paidFor('cuc'), await refused(settle('begin', last))], [0, [400, FULL]])
  assert.match(await says(chu, '/people'), /Cần bạn xem Cúc: 1 tháng, đã nhận 99\.000 đ/)
  await sql.query("delete from people.accounts where name='Đông'")
  assert.equal((await settle('begin', last)).status, 303)
  assert.equal(await paidFor('cuc'), 1)

  // ---- A code for a lower price: once for each account, and for as many as it was made for, who is paying included.
  await sql.query('delete from people.grants')
  assert.equal((await chu.form('/people', { do: 'code', note: 'x', months: '-25', uses: '1', days: '30' })).status, 422)
  const made = (await chu.form('/people', { do: 'code', note: 'Bạn bè', months: '-20', uses: '1', days: '30' })).text, code = /<code>([A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4})<\/code>/.exec(made)[1]
  assert.match(plain(made), /Bạn bè giảm 20% giá, đã dùng 0 trên 1/)
  assert.equal((await an.form('/account', { do: 'code', code: code.toLowerCase() })).headers.location, '/account?code=' + code.toLowerCase())
  assert.match(await says(an, '/account?code=' + code), /Mã của bạn giảm 20% giá\. 1 tháng, 79\.200 đ 12 tháng, 792\.000 đ/)
  assert.match(await says(an), /1 tháng, 99\.000 đ 12 tháng/)
  const cheap = await buy(an, 1, { code })
  assert.equal(cheap.amount, 79_200)
  const GONE = [400, 'Không có mã này, hoặc mã đã dùng hết hay đã hết hạn. Bạn xem lại mã nhé.']
  assert.deepEqual([await refused(binh.form('/account', { do: 'buy', months: 1, code })), await refused(binh.form('/account', { do: 'code', code }))], [GONE, GONE])
  const dear = await buy(an) // without the code: another order takes the place of the first
  assert.deepEqual([dear.amount, cheap.over], [PRICE[1], 'CANCELLED'])
  const back = await buy(an, 1, { code })
  await told(bank.pay(back.number, 79_200))
  assert.deepEqual([await paidFor('an'), (await rows('select used from people.codes'))[0].used], [1, 1])
  assert.deepEqual([await refused(an.form('/account', { do: 'buy', months: 1, code })), await refused(binh.form('/account', { do: 'buy', months: 1, code }))], [GONE, GONE])

  // ---- What an account takes with it, and what stays when it goes.
  const tar = (await an.ask('/account/export')).bytes.toString()
  assert(tar.includes('"payments": [') && tar.includes('FT-1') && !/NGUOI TRA TIEN/.test(tar))
  const open = await buy(dung)
  assert.match((await an.form('/account', { do: 'delete', confirm: PEOPLE.an.email })).text, /Đã xóa tài khoản/)
  assert.match((await dung.form('/account', { do: 'delete', confirm: PEOPLE.dung.email })).text, /Đã xóa tài khoản/)
  for (let i = 0; i < 100 && (await rows('select 1 from people.accounts where id=any($1::uuid[])', [id.an, id.dung])).length; i++) await new Promise((r) => setTimeout(r, 100))
  assert.deepEqual([await orders('an'), (await rows('select count(*)::int n from people.orders where account is null and paid_at is not null'))[0].n], [[], 2])
  await told(bank.pay(open.number, PRICE[1]))
  assert.match(await says(chu, '/people'), /Cần bạn xem tài khoản đã xóa: 1 tháng, đã nhận 99\.000 đ, giá là 99\.000 đ/)
  await settle('back', open)
  // An order that brought nothing is forgotten after a month; one that did is not.
  const old = (await rows('select count(*)::int n from people.orders o where exists(select 1 from people.transfers t where t.number=o.number)'))[0].n
  await sql.query("update people.orders set made_at=made_at-interval '40 days'")
  await night()
  assert.equal((await rows('select count(*)::int n from people.orders'))[0].n, old)
  // Nobody makes orders all day.
  await sql.query('delete from people.grants')
  let n = 0
  while ((await cuc.form('/account', { do: 'buy', months: n % 2 ? 1 : 12 })).status === 303) assert(++n <= 20, 'more than twenty')
  assert.equal(n, 20)
  await sql.query("update people.orders set made_at=made_at-interval '2 days', state='closed'")

  // ---- In Chrome: from the button to payOS's page and back.
  await told(bank.pay((await buy(cuc, 12)).number, 1_000_000))
  await sql.query('delete from people.grants')
  const PAGE = '<!doctype html><title>payOS</title><p>Quét mã'
  await inChrome({ site: SITE, at, google: 'binh', pictures: process.argv[2], to: () => port, others: { 'pay.payos.vn': (req, res) => res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(PAGE) } }, async ({ page, context, look }) => {
    await context.addCookies(cookiesOf(binh, SITE))
    await page.goto(SITE + '/account')
    await page.getByRole('button', { name: /^1 tháng, 99/ }).click()
    await page.waitForURL('https://pay.payos.vn/web/*')
    const o = [...bank.orders.values()].find((o) => o.link === page.url())
    await page.goto(o.back + '&code=00&cancel=false&status=PAID')
    await look('order')
    await page.getByRole('link', { name: 'Tới trang thanh toán' }).click()
    await page.waitForURL(o.link)
    await told(bank.pay(o.number, PRICE[1]))
    await page.goto(o.back)
    await page.getByRole('status').filter({ hasText: 'Cảm ơn bạn' }).waitFor()
    await look('paid')
    await context.clearCookies()
    await context.addCookies(cookiesOf(chu, SITE))
    await page.goto(SITE + '/people')
    await look('payments')
    await page.goto(SITE + '/privacy')
    assert.match(await page.locator('main').innerText(), /Nếu bạn mua Premium/)
  })

  const log = it.said.replace(/studio-host: (?:Studio for|health on|an account was deleted|somebody sent \/payos|no page for a payment|payOS was asked for an order|an order could not be cancelled|payOS tells of a payment for order|order \d+ is paid and Premium did not begin).*/g, '')
  assert(!/studio-host: |aaa-studio: /.test(log), log)
  assert(!it.said.includes(KEYS.AAA_PAYOS_CHECKSUM) && !it.said.includes('api-key'), 'a key in the log')
  await sql.end()
  it.child.kill('SIGTERM')
  assert.equal(await it.ended, STOPPED, it.said)
  console.log(`hosted-payment ok: ${bank.orders.size} orders; Premium begins when the price has come and payOS says so, once, and whatever else came waits for the owner`)
} finally {
  bank.close()
  killAll()
  db.stop()
}
process.exit()
