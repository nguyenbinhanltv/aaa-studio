// payOS for a test (it has no test mode of its own): the four calls of apps/api/payos.ts, and what a bank's customer does.
// It signs by its documentation, https://payos.vn/docs/tich-hop-webhook/kiem-tra-du-lieu-voi-signature/, in words of its own,
// so that the Studio's reading of it is checked against a second one. sign-in.mjs leads a server's calls here (PAYOS).
import assert from 'node:assert/strict'
import { createHmac, randomUUID } from 'node:crypto'
import http from 'node:http'

export const KEYS = { AAA_PAYOS_CLIENT: 'client-id', AAA_PAYOS_KEY: 'api-key', AAA_PAYOS_CHECKSUM: 'c'.repeat(64) }
const hash = (text, key) => createHmac('sha256', key).update(text).digest('hex')
const text = (v) => (v === null || v === undefined ? '' : Array.isArray(v) ? JSON.stringify(v.map((o) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]])))) : `${v}`)
export const sign = (data, key = KEYS.AAA_PAYOS_CHECKSUM) => hash(Object.keys(data).sort().map((k) => `${k}=${text(data[k])}`).join('&'), key)

export async function payos() {
  const orders = new Map(), it = { orders, down: false, calls: [], url: '' }
  const state = (o) => {
    const paid = o.transfers.reduce((sum, t) => sum + t.amount, 0)
    return { id: o.id, orderCode: o.number, amount: o.amount, amountPaid: paid, amountRemaining: Math.max(0, o.amount - paid), status: o.over ?? (paid >= o.amount ? 'PAID' : paid ? 'UNDERPAID' : 'PENDING'), createdAt: o.at, transactions: o.transfers, cancellationReason: o.why ?? null, canceledAt: null }
  }
  const server = http.createServer(async (req, res) => {
    let body = ''
    for await (const part of req) body += part
    const answer = (code, desc, data) => res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ code, desc, ...(data && { data, signature: sign(data) }) }))
    const [, number, act] = /^\/v2\/payment-requests(?:\/(\d+)(\/cancel)?)?$/.exec(req.url) ?? []
    it.calls.push(req.method + ' ' + (number ? (act ? 'cancel' : 'look') : 'make'))
    if (it.down) return void res.writeHead(503).end('down')
    assert.deepEqual([req.headers['x-client-id'], req.headers['x-api-key']], ['client-id', 'api-key'])
    if (number) {
      const o = orders.get(Number(number))
      if (!o) return answer('101', 'Mã thanh toán không tồn tại')
      if (!act) return answer('00', 'success', state(o))
      assert.equal(req.method, 'POST')
      if (o.over || state(o).status === 'PAID') return answer('20', 'Đơn thanh toán không thể hủy')
      o.over = 'CANCELLED'
      o.why = JSON.parse(body).cancellationReason
      return answer('00', 'success', state(o))
    }
    const { orderCode, amount, description, cancelUrl, returnUrl, expiredAt, signature } = JSON.parse(body)
    assert.equal(signature, hash(`amount=${amount}&cancelUrl=${cancelUrl}&description=${description}&orderCode=${orderCode}&returnUrl=${returnUrl}`, KEYS.AAA_PAYOS_CHECKSUM))
    assert(Number.isSafeInteger(orderCode) && Number.isSafeInteger(amount) && description.length <= 9 && expiredAt < 2 ** 31 && expiredAt * 1000 > Date.now(), body)
    if (orders.has(orderCode)) return answer('231', 'Đơn thanh toán đã tồn tại')
    const id = randomUUID().replaceAll('-', ''), link = 'https://pay.payos.vn/web/' + id
    orders.set(orderCode, { number: orderCode, amount, id, back: returnUrl, link, at: new Date().toISOString(), transfers: [], body })
    answer('00', 'success', { bin: '970422', accountNumber: '113366668888', accountName: 'QUY VAC XIN PHONG CHONG COVID', amount, description, orderCode, currency: 'VND', paymentLinkId: id, status: 'PENDING', checkoutUrl: link, qrCode: '00020101021238570010A000000727' })
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  return Object.assign(it, {
    url: 'http://127.0.0.1:' + server.address().port,
    /** Somebody transfers money: the message payOS sends of it. */
    pay(number, amount, reference = 'FT' + randomUUID().slice(0, 8)) {
      const o = orders.get(number), at = '2026-12-24 10:00:00'
      const who = { counterAccountBankId: '970415', counterAccountBankName: 'Ngân hàng của khách', counterAccountName: 'NGUOI TRA TIEN', counterAccountNumber: '0011223344', virtualAccountName: null, virtualAccountNumber: '' }
      o.transfers.push({ reference, amount, accountNumber: '113366668888', description: 'PREMIUM', transactionDateTime: at, ...who })
      return it.message({ orderCode: number, amount, description: 'PREMIUM', accountNumber: '113366668888', reference, transactionDateTime: at, currency: 'VND', paymentLinkId: o.id, code: '00', desc: 'Thành công', ...who })
    },
    message: (data, key) => JSON.stringify({ code: '00', desc: 'success', success: true, data, signature: sign(data, key) }),
    close: () => (server.closeAllConnections(), server.close()),
  })
}
