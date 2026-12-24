// payOS, which says when a bank transfer has come: a page to pay on, what was paid, and its signed messages. Written from
// its documentation (https://payos.vn/docs/api/) and checked against how its own program for Node signs
// (https://github.com/payOSHQ/payos-lib-node). What an order means here is orders.ts.
//
// It has no test mode: a real payment is the only one there is. The tests have a stand-in (tests/lib/payos.mjs).
import { createHmac, timingSafeEqual } from 'node:crypto'

const API = 'https://api-merchant.payos.vn/v2/payment-requests'
/** Where a person pays. A form here may end there (RULES in apps/host/people.ts). */
const PAY = 'https://pay.payos.vn'
/** What stands in the bank's list. payOS allows 9 letters where the account is not linked through it. */
const WORDS = 'PREMIUM'

export interface PayosAt {
  client: string
  key: string
  checksum: string
}
/** What the environment says of it; undefined when nothing does: then nothing is sold. */
export function payosOf(env = process.env): PayosAt | undefined {
  const { AAA_PAYOS_CLIENT: client, AAA_PAYOS_KEY: key, AAA_PAYOS_CHECKSUM: checksum } = env
  if (!client && !key && !checksum) return
  if (!client || !key || !checksum) throw Error('AAA_PAYOS_CLIENT, AAA_PAYOS_KEY and AAA_PAYOS_CHECKSUM belong together')
  return { client, key, checksum }
}

export interface Transfer {
  /** The bank's number for it. */
  reference: string
  amount: number
}
type Data = Record<string, unknown>
const plain = (v: unknown): v is Data => !!v && typeof v === 'object' && !Array.isArray(v)
const sorted = (o: Data) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)))
const said = (v: unknown) => (Array.isArray(v) ? JSON.stringify(v.map((one) => (plain(one) ? sorted(one) : one))) : v === null || v === undefined || v === 'null' || v === 'undefined' ? '' : String(v))
/** Two different answers must never read the same: the line has no quotes, so a value that looks like the next field is refused. */
const clear = (data: Data) => Object.entries(data).every(([k, v]) => /^\w+$/.test(k) && !plain(v) && !(typeof v === 'string' && /&\w+=/.test(v)))
const amount = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0 && (v as number) < 2 ** 31
/** The transfers of a list, or of one message; undefined when one is none. */
const transfersOf = (list: unknown) =>
  Array.isArray(list) && list.every((t) => plain(t) && typeof t.reference === 'string' && t.reference && amount(t.amount)) ? list.map((t): Transfer => ({ reference: t.reference.slice(0, 200), amount: t.amount })) : undefined

export class Payos {
  #at: PayosAt
  constructor(at: PayosAt) {
    this.#at = at
  }
  #hash = (line: string) => createHmac('sha256', this.#at.checksum).update(line).digest('hex')
  /** The fields of something payOS signed; undefined when it did not. */
  signed(it: unknown): Data | undefined {
    if (!plain(it) || !plain(it.data) || typeof it.signature !== 'string' || !clear(it.data)) return
    const ours = Buffer.from(this.#hash(Object.entries(sorted(it.data)).map(([k, v]) => k + '=' + said(v)).join('&'))), theirs = Buffer.from(it.signature.toLowerCase())
    return ours.length === theirs.length && timingSafeEqual(ours, theirs) ? it.data : undefined
  }

  async #ask(path: string, body?: Data) {
    const r = await fetch(API + path, {
      method: body ? 'POST' : 'GET', headers: { 'x-client-id': this.#at.client, 'x-api-key': this.#at.key, ...(body && { 'Content-Type': 'application/json' }) },
      ...(body && { body: JSON.stringify(body) }), redirect: 'error', signal: AbortSignal.timeout(10000),
    })
    const it = (await r.json().catch(() => undefined)) as Data | undefined
    if (it?.code !== '00') throw Error(`payOS answers ${r.status}: ${it?.code ?? 'no code'}, ${it?.desc ?? 'no words'}`)
    const data = this.signed(it)
    if (!data) throw Error('payOS sent an answer that it did not sign: is AAA_PAYOS_CHECKSUM the one of this channel?')
    return data
  }
  /** The page to pay so many đồng on, until then. Afterwards it sends the browser `back`. */
  async make(number: number, price: number, back: string, until: Date) {
    const fields = { amount: price, cancelUrl: back, description: WORDS, orderCode: number, returnUrl: back }
    const signature = this.#hash(Object.entries(fields).map(([k, v]) => k + '=' + v).join('&'))
    const { checkoutUrl: link, orderCode, amount } = await this.#ask('', { ...fields, expiredAt: Math.floor(+until / 1000), signature })
    if (orderCode !== number || amount !== price || typeof link !== 'string' || !URL.canParse(link) || new URL(link).origin !== PAY) throw Error('payOS made a page for something else')
    return link
  }
  async #state(number: number, path: string, body?: Data) {
    const data = await this.#ask(`/${number}${path}`, body), transfers = transfersOf(data.transactions)
    if (data.orderCode !== number || !transfers) throw Error('payOS told of something else than was asked')
    return { transfers, paid: Number(data.amountPaid), over: ['CANCELLED', 'EXPIRED', 'FAILED'].includes(String(data.status)) }
  }
  /** What payOS knows of an order. `over`: its page takes no payment any more. */
  look = (number: number) => this.#state(number, '')
  cancel = (number: number) => this.#state(number, '/cancel', { cancellationReason: 'Cancelled in AAA Studio' })
  /** What a message to this server tells: a transfer, or nothing of the kind; undefined when it is not from payOS. */
  message(text: string): { number: number; transfer?: Transfer } | undefined {
    let it: unknown
    try {
      it = JSON.parse(text)
    } catch {
      return
    }
    const data = this.signed(it)
    if (!data || !Number.isSafeInteger(data.orderCode)) return
    return { number: data.orderCode as number, transfer: data.code === '00' && data.currency === 'VND' ? transfersOf([data])?.[0] : undefined }
  }
}
