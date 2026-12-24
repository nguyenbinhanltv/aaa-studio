import '../../../tests/lib/tmp.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempDisposableSync, readFileSync } from 'node:fs'
import { keyPath, type Role } from '../client.ts'
import { LocalStore } from '../local.ts'
import { demoId, editor } from '../editor.ts'
import { hangUp, tellSaves, type Saved } from '../events.ts'
import { init, start } from '../server.ts'

/** What a stream tells, one event at a time. */
async function* told(r: Response): AsyncGenerator<Saved> {
  let text = ''
  for await (const part of r.body!.pipeThrough(new TextDecoderStream())) {
    text += part
    const events = text.split('\n\n')
    text = events.pop()!
    for (const e of events) if (e.startsWith('event: saved\n')) yield JSON.parse(e.split('data: ')[1])
  }
}
const next = async (events: AsyncGenerator<Saved>) => (await events.next()).value as Saved

test('a stream tells the save there is, then each new one, whoever writes the store and however', { timeout: 20000 }, async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-events-'))
  const root = join(tmp.path, 'home')
  // As a server that does not hold the store: before there is one.
  const http = createServer((_, res) => tellSaves(res, demoId, root))
  await new Promise<void>((ok) => http.listen(0, '127.0.0.1', ok))
  const at = 'http://127.0.0.1:' + (http.address() as AddressInfo).port
  const early = await fetch(at)
  assert.deepEqual([early.headers.get('content-type'), early.headers.get('cache-control')], ['text/event-stream', 'private, no-store, no-transform'])
  const events = told(early)

  let s = await LocalStore.open(root)
  const contract = await init(s, demoId)
  const save = async (note: string, by?: string) => {
    const { revision, state } = await editor(s, contract) as any
    await editor(s, contract, { action: 'save', base: revision, state: { ...state, note } }, demoId, by)
  }
  await save('one', 'Helper')
  const first = await next(events)
  assert.deepEqual([first.project, first.revision, first.by, Math.abs(Date.now() - first.at) < 10000], [demoId, 1, 'Helper', true])
  const began = Date.now()
  await save('two')
  assert.deepEqual([(await next(events)).by, Date.now() - began < 2000], [null, true])
  // Opened, written and closed by another program.
  await s.close()
  s = await LocalStore.open(root)
  await save('three', 'Someone%20%C4%91%C3%B3')
  assert.deepEqual([(await next(events)).by], ['Someone đó']) // words: name
  // Who comes later is told where it stands.
  const late = told(await fetch(at))
  assert.equal((await next(late)).revision, 3)

  // The server stops: every stream ends, and nothing keeps it.
  const closed = new Promise((ok) => http.close(ok))
  hangUp()
  assert.deepEqual([(await events.next()).done, (await late.next()).done], [true, true])
  await closed
  await s.close()
})

test('the local API tells them to an owner and to who may read, of their own project only', { timeout: 20000 }, async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'aaa-events-api-'))
  const root = join(tmp.path, 'home')
  const s = await LocalStore.open(root)
  const http = await start(s, [demoId, 'alpha'], 0)
  const at = `http://127.0.0.1:${(http.address() as AddressInfo).port}/studio-api/v1/projects/`
  const ask = async (role: Role, p: string, path: string, of = p, init: RequestInit = {}) =>
    fetch(at + of + '/' + path, { ...init, headers: { Authorization: 'Bearer ' + readFileSync(keyPath(role, p, root), 'utf8'), 'Content-Type': 'application/json', ...init.headers } })
  try {
    for (const [role, p, of, code] of [['worker', demoId, demoId, 'FORBIDDEN'], ['read', 'alpha', demoId, 'NOT_FOUND'], ['read', 'alpha', 'alpha', 'NOT_EDITABLE']] as const) {
      const r = await ask(role, p, 'events', of)
      assert.equal(((await r.json()) as any).code, code)
    }
    const streams = [told(await ask('read', demoId, 'events')), told(await ask('owner', demoId, 'events'))]
    const { revision, state } = (await (await ask('owner', demoId, 'editor')).json()) as any
    const saved = await ask('owner', demoId, 'editor', demoId, { method: 'POST', body: JSON.stringify({ action: 'save', base: revision, state: { ...state, note: 'x' } }), headers: { 'X-Studio-By': 'Helper' } })
    assert.equal(saved.status, 200)
    for (const e of streams) {
      const { by, revision: at } = await next(e)
      assert.deepEqual([by, at], ['Helper', revision + 1])
    }
  } finally {
    hangUp()
    http.closeAllConnections()
    await new Promise((ok) => http.close(ok))
    await s.close()
  }
})
