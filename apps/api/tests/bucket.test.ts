// How a file of this computer goes to the bucket (bucket.ts), against a file store that is one function here: what it holds in
// memory meanwhile, and what it makes of a store that answers early, asks for patience or goes away. The real one is asked in
// tests/server-store.mjs.
import '../../../tests/lib/tmp.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { createHash } from 'node:crypto'
import { mkdtempDisposableSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Objects } from '../bucket.ts'
import { hash } from '../db.ts'
import { growth } from './kept.ts'

async function store(size: number, answer: (req: IncomingMessage, res: ServerResponse, n: number) => Promise<unknown>, limit?: number) {
  let n = 0
  const tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-bucket-')), path = join(tmp.path, 'file'), data = Buffer.alloc(size, 7)
  writeFileSync(path, data)
  const server = createServer((req, res) => void answer(req, res, ++n).catch(() => res.destroy()))
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
  const files = new Objects({ endpoint: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, bucket: 'b', accessKey: 'a', secretKey: 's' }, '', limit)
  return {
    path,
    sum: hash(data),
    files,
    asked: () => n,
    [Symbol.asyncDispose]: async () => {
      server.closeAllConnections()
      await new Promise((ok) => server.close(ok))
      tmp[Symbol.dispose]()
    },
  }
}
/** The SHA-256 of what came. */
async function taken(req: IncomingMessage) {
  const sum = createHash('sha256')
  for await (const part of req) sum.update(part)
  return sum.digest('hex')
}

test('a file goes to the bucket whole and signed, and the memory does not hold it', async () => {
  const got: unknown[] = [], MB = 60
  await using s = await store(MB * 1e6, async (req, res) => {
    got.push([req.method, req.url, req.headers['content-length'], req.headers['if-none-match'], req.headers['x-amz-content-sha256'], /^AWS4-HMAC-SHA256 /.test(req.headers.authorization ?? ''), await taken(req)])
    res.end()
  })
  const more = await growth(async () => {
    await s.files.take('projects/một & hai', s.path, s.sum)
    await s.files.send('two', s.path, s.sum)
  })
  assert.ok(more < MB / 3, `${more.toFixed(0)} MB more for ${MB}`)
  assert.deepEqual(got, [
    ['PUT', '/b/projects/m%E1%BB%99t%20%26%20hai', String(MB * 1e6), '*', s.sum, true, s.sum],
    ['PUT', '/b/two', String(MB * 1e6), undefined, s.sum, true, s.sum],
  ])
})

test('a file store that asks for patience is asked again, and one that stays ill ends the save', async () => {
  const sums: string[] = []
  await using s = await store(8e6, async (req, res, n) => {
    sums.push(await taken(req))
    res.writeHead(n === 1 ? 503 : n === 2 ? 429 : n === 3 ? 200 : 500).end()
  })
  await s.files.take('x', s.path, s.sum)
  assert.deepEqual(sums, [s.sum, s.sum, s.sum])
  await assert.rejects(s.files.take('x', s.path, s.sum), /BUSY/)
  assert.equal(s.asked(), 7)
})

test('an answer that comes before the whole file counts, and a line that breaks is an error of this save alone', async () => {
  let how: 'there' | 'full' | 'cut' | 'cut at the end' | 'silent' = 'there'
  await using s = await store(8e6, async (req, res) => {
    if (how === 'cut') return req.once('data', () => req.destroy())
    if (how === 'silent') return
    if (how !== 'cut at the end') res.writeHead(how === 'there' ? 412 : 507).write(`<Code>${how === 'there' ? 'PreconditionFailed' : 'StorageFull'}</Code>`)
    await taken(req) // as the real one does, it does not cut the line of one who is still sending
    if (how === 'cut at the end') req.socket.destroy()
    else res.end()
  }, 3000)
  await s.files.take('x', s.path, s.sum) // it is there already
  await assert.rejects(s.files.send('x', s.path, s.sum), /refused PUT: 412/)
  how = 'full'
  await assert.rejects(s.files.take('x', s.path, s.sum), /DISK_FULL/)
  for (how of ['cut', 'cut at the end', 'silent'] as const) await assert.rejects(s.files.take('x', s.path, s.sum), /BUSY/, how)
  await assert.rejects(s.files.take('x', s.path + '-gone', s.sum), /ENOENT/)
})
