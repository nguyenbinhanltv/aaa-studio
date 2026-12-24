import '../../../tests/lib/tmp.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { LocalStore } from '../local.ts'
import { client, keyPath } from '../client.ts'
import { start } from '../server.ts'
import { chromium } from 'playwright-core'
test(
  'loopback, concurrent claims, real worker, read-only SDK stdio and UI',
  { timeout: 90000 },
  async (t) => {
    const root = mkdtempSync(join(tmpdir(), 'aaa-http-'))
    const s = await LocalStore.open(root)
    const server = await start(s, ['alpha', 'beta'], 0)
    t.after(async () => {
      server.closeAllConnections()
      await new Promise<void>((ok) => server.close(() => ok()))
      await s.close()
    })
    const address = server.address()
    assert.ok(address && typeof address !== 'string')
    const { port } = address
    const url = 'http://127.0.0.1:' + port
    const ownerKey = readFileSync(keyPath('owner', 'alpha', root), 'utf8')
    const worker = client('worker', 'alpha', readFileSync(keyPath('worker', 'alpha', root), 'utf8'), port)
    const owner = client('owner', 'alpha', ownerKey, port)
    const other = client('owner', 'beta', ownerKey, port)
    await assert.rejects(other('assets'), /NOT_FOUND/)
    await assert.rejects(owner('assets', undefined, { Origin: 'http://evil.invalid' }), /BAD_ORIGIN/)
    await assert.rejects(worker('assets'), /FORBIDDEN/)
    await assert.rejects(owner('assets', undefined, { authorization: '' }), /UNAUTHORIZED/)
    const input = {
      base: 0,
      scope: 'redistributable',
      proof: 'test',
      source: 'qa',
      files: [{ name: 'sample.json', base64: 'e30=' }],
    }
    const path = 'assets/sample/versions'
    const match = { 'if-match': '"0"' }
    await assert.rejects(owner(path, input), /BASE_REQUIRED/)
    const requests = await Promise.allSettled([
      owner(path, input, match),
      owner(path, { ...input, proof: 'other' }, match),
    ])
    assert.equal(requests.filter((r) => r.status === 'fulfilled').length, 1)
    const r = { asset: 'sample', rev: 1 }
    const reads = await Promise.all(Array.from({ length: 64 }, () => owner('assets?q=samp')))
    assert.ok(reads.every((result) => result.items.length === 1 && result.items[0].asset === r.asset))
    const header = { 'idempotency-key': 'request-1' }
    for (let i = 0; i < 2; i++) await owner('notes', { ...r, frame: 12, body: 'first' }, header)
    assert.equal((await owner('notes?asset=sample&rev=1')).length, 1)
    await assert.rejects(owner('notes', { ...r, frame: 13, body: 'other' }, header), /KEY_CONFLICT/)
    await assert.rejects(owner('jobs', r, header), /KEY_CONFLICT/)
    const j = await owner('jobs', r)
    const claims = await Promise.all(
      ['a', 'b'].map((workerId) => worker('worker/claim', { worker: workerId })),
    )
    assert.equal(claims.filter(Boolean).length, 1)
    const task = claims.find(Boolean)
    // P6 cách ly: beta's own keys see an empty catalog and none of alpha's note, blob, job or lease.
    const betaOwner = client('owner', 'beta', readFileSync(keyPath('owner', 'beta', root), 'utf8'), port)
    const betaWorker = client('worker', 'beta', readFileSync(keyPath('worker', 'beta', root), 'utf8'), port)
    assert.deepEqual((await betaOwner('assets')).items, [])
    assert.deepEqual(await betaOwner('notes?asset=sample&rev=1'), [])
    await assert.rejects(betaOwner('assets/sample/versions/1'), /NOT_FOUND/)
    await assert.rejects(betaOwner('jobs/' + j.id), /NOT_FOUND/)
    await assert.rejects(betaOwner('jobs/' + j.id + '/cancel', {}), /NOT_FOUND/)
    assert.equal(await betaWorker('worker/claim', { worker: 'thief' }), null)
    await assert.rejects(
      betaWorker('attempts/' + j.id + '/heartbeat', { worker: task.worker, attempt: task.attempt, token: task.token }),
      /NOT_FOUND|LEASE_LOST/,
    )
    await assert.rejects(
      client('owner', 'alpha', readFileSync(keyPath('read', 'alpha', root), 'utf8'), port)('notes?asset=sample&rev=1'),
      /NOT_FOUND/,
    )
    await owner('jobs/' + j.id + '/cancel', {})
    const { worker: w, attempt, token } = task
    await worker('attempts/' + j.id + '/cancel', { worker: w, attempt, token })
    const next = await owner('jobs', r)
    const env = { AAA_HOME: root, AAA_PROJECT: 'alpha', AAA_PORT: String(port) }
    await promisify(execFile)(process.execPath, ['worker/index.ts', '--once'], {
      env: { ...process.env, ...env },
      windowsHide: true,
    })
    assert.equal((await owner('jobs/' + next.id)).status, 'succeeded')
    const { bundle, preview } = await owner('bundles/prepare', r)
    for (const step of ['content', 'publish'])
      await owner('reviews/' + bundle + '/decisions', { step, preview, decision: 'approved' })
    const release = await owner('releases', { bundle, version: 1 })
    const mcp = new Client({ name: 'test', version: '1' })
    await mcp.connect(new StdioClientTransport({ command: process.execPath, args: ['mcp/index.mjs', '--packages'], env }))
    try {
      const tools = (await mcp.listTools()).tools
      const args: Record<string, Record<string, unknown>> = {
        studio_capabilities: {},
        asset_search: { q: 'sample' },
        asset_inspect: r,
        bundle_validate: r,
        review_get: { bundle },
        bundle_resolve: { name: r.asset, version: 1, hash: release.hash },
        request_plan: r,
        job_status: { job: next.id },
      }
      assert.ok(tools.filter((tool) => tool.name in args).every((tool) => tool.annotations?.readOnlyHint))
      for (const [name, params] of Object.entries(args)) {
        const response = await mcp.callTool({ name, arguments: { project: 'alpha', ...params } })
        assert.ok(!response.isError, name + JSON.stringify(response.content))
      }
      const fail = await mcp.callTool({ name: 'asset_inspect', arguments: { project: 'alpha', asset: '../beta', rev: 1 } })
      assert.ok(fail.isError)
    } finally {
      await mcp.close()
    }
    const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] })
    try {
      const page = await browser.newPage()
      await page.goto(url)
      await page.fill('[name=project]', 'alpha')
      await page.fill('[name=key]', ownerKey)
      await page.click('#connect button')
      await page.click('#items button')
      await page.click('#prepare')
      await page.waitForSelector('#evidence')
      assert.match(await page.innerText('#evidence'), /approved/)
    } finally {
      await browser.close()
    }
  },
)
