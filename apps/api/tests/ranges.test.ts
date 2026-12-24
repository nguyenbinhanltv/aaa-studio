import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { hash } from '../db.ts'
import type { KeptFile } from '../home.ts'
import { rangeOf, sendKept } from '../ranges.ts'

test('the part a reader asks for', () => {
  const of = (range?: string, ifRange?: string) => rangeOf({ range, 'if-range': ifRange }, 100, '"e"')
  assert.deepEqual([of('bytes=0-9'), of('bytes=90-'), of('bytes=-10'), of('bytes=95-200'), of('bytes=-500')], [{ from: 0, to: 9 }, { from: 90, to: 99 }, { from: 90, to: 99 }, { from: 95, to: 99 }, { from: 0, to: 99 }])
  assert.deepEqual([of('bytes=100-'), of('bytes=9-3')], ['none', 'none'])
  // Several parts, nonsense, or a part of a file that changed since: the whole file.
  assert.deepEqual([of(), of('bytes=-'), of('bytes=1-2,5-6'), of('lines=1-2'), of('bytes=0-9', '"old"')], [null, null, null, null, null])
  assert.deepEqual(of('bytes=0-9', '"e"'), { from: 0, to: 9 })
})

test('a damaged or cut file never arrives as a whole one, and one that is not there is a refusal', async (t) => {
  t.mock.method(console, 'error', () => {})
  const good = Buffer.alloc(9 * 1024 ** 2, 7), bad = Buffer.from(good), reads: number[] = []
  bad[good.length - 5] ^= 1
  const small = Buffer.from('small'), at: Record<string, Buffer> = { good, bad, cut: good.subarray(0, 5 * 1024 ** 2), small: Buffer.from('smell') }
  const files = { async part(name: string, from: number, length: number) {
    if (!at[name]) throw Error('MISSING_ARTIFACT')
    reads.push(length)
    return at[name].subarray(from, from + length)
  } } as unknown as KeptFile['files']
  const left: number[] = [], listening = (res: ServerResponse) => ['close', 'error', 'drain'].reduce((sum, what) => sum + res.listenerCount(what), 0)
  const http = createServer((req, res) => {
    const name = req.url!.slice(1), whole = name === 'small' ? small : good, before = listening(res)
    void sendKept(req, res, { files, name, hash: hash(whole), bytes: whole.length }, 'x/y').then(() => left.push(listening(res) - before)).catch((e: Error) => res.writeHead(500).end(e.message))
  })
  await new Promise<void>((ok) => http.listen(0, '127.0.0.1', ok))
  const ask = async (name: string, init?: RequestInit) => {
    const r = await fetch(`http://127.0.0.1:${(http.address() as AddressInfo).port}/${name}`, init)
    return [r.status, Buffer.from(await r.arrayBuffer())] as const
  }
  try {
    const [status, body] = await ask('good')
    assert.deepEqual([status, body.equals(good), Math.max(...reads), left], [200, true, 4 * 1024 ** 2, [0]]) // and nothing goes on listening
    for (const name of ['bad', 'cut', 'small']) await assert.rejects(ask(name), name)
    assert.deepEqual(await ask('none'), [500, Buffer.from('MISSING_ARTIFACT')])
    reads.length = 0
    assert.deepEqual([(await ask('none', { method: 'HEAD' }))[0], reads], [200, []])
    assert.deepEqual((await ask('good', { headers: { Range: 'bytes=5-7' } }))[1], Buffer.from([7, 7, 7]))
  } finally {
    http.closeAllConnections()
    http.close()
  }
})
