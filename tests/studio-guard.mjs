// The Studio's endpoints on the Vite server (tools/vite-local-guard.ts) refuse another site
// open in the browser: a foreign Origin, Host or Sec-Fetch-Site, and a POST that needs no
// CORS preflight (a form's text/plain body). The Studio's own requests still go through.
//   node tests/studio-guard.mjs
// Headless Chrome, muted, for the browser case. Notes go to a temporary folder: the user's own (notes/studio) are never opened.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'

const notesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-notes-'))
process.env.STUDIO_NOTES_DIR = notesDir // before Vite reads its config
const { createServer } = await import('vite')
const server = await createServer({ server: { host: '127.0.0.1', port: 14232, strictPort: true }, logLevel: 'silent', optimizeDeps: { noDiscovery: true, include: [] } })
await server.listen()
const port = server.httpServer.address().port // 14232, moved in a second test slot (tests/lib/slot-ports.mjs)
const base = `http://127.0.0.1:${port}`
// node:http, so that a foreign Host can be sent too (fetch would replace it).
const ask = (url, { method = 'GET', headers = {}, body } = {}) =>
  new Promise((done, fail) => {
    const r = http.request(base + url, { method, headers }, (res) => {
      res.resume()
      res.on('end', () => done(res.statusCode))
    })
    r.on('error', fail)
    r.end(body)
  })

const note = JSON.stringify({ note: { id: 'n20261219-000000-abc', text: 'guard test', item: 'qing', itemName: 'Qingxiao', status: 'new', created: new Date().toISOString() } })
const json = { 'Content-Type': 'application/json' }
const evil = 'http://evil.example'
const cases = [
  // [what, url, options, expected status]
  ['notes list, same origin', '/__studio/notes', {}, 200],
  ['notes list, foreign Origin', '/__studio/notes', { headers: { Origin: evil } }, 403],
  ['notes list, cross-site fetch', '/__studio/notes', { headers: { 'Sec-Fetch-Site': 'cross-site' } }, 403],
  ['notes list, foreign Host', '/__studio/notes', { headers: { Host: `evil.example:${port}` } }, 403],
  ['note from a form (text/plain)', '/__studio/notes', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: note }, 403],
  ['note, JSON from another site', '/__studio/notes', { method: 'POST', headers: { ...json, Origin: evil }, body: note }, 403],
  ['note, JSON same origin', '/__studio/notes', { method: 'POST', headers: { ...json, Origin: base, 'Sec-Fetch-Site': 'same-origin' }, body: note }, 200],
  // The VRM workshop's kit API (tools/vite-vrm.ts). The POSTs name a character that does not exist, so a guard that let
  // one through would get the kit's 404 and change nothing in the data folder.
  ['VRM status, same origin', '/__vrm/status', {}, 200],
  ['VRM form POST (text/plain, no X-Studio)', '/api/characters/c_guardtest/finish', { method: 'POST', headers: { 'Content-Type': 'text/plain' } }, 403],
  ['VRM POST from another site', '/api/characters/c_guardtest/finish', { method: 'POST', headers: { 'X-Studio': '1', Origin: evil } }, 403],
  ['VRM POST, foreign Host', '/__vrm/api/characters/c_guardtest/finish', { method: 'POST', headers: { 'X-Studio': '1', Host: `evil.example:${port}` } }, 403],
]
try {
  for (const [what, url, opts, want] of cases) {
    const got = await ask(url, opts)
    console.log(`${got === want ? 'ok ' : 'BAD'} ${got} ${what}`)
    assert.equal(got, want, what)
  }
  // In Chrome: the Studio's own POST (as src/studio/notes.ts sends it) goes through; a form
  // posted from another origin (127.0.0.1 vs localhost) does not, and needs no preflight to try.
  const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
  try {
    const page = await browser.newPage()
    await page.goto(base + '/__studio/notes')
    const own = await page.evaluate(async (body) => {
      const n = JSON.parse(body)
      n.note.id = 'n20261219-000001-own'
      const r = await fetch('/__studio/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(n) })
      return r.status
    }, note)
    console.log(`${own === 200 ? 'ok ' : 'BAD'} ${own} note from the Studio's page in Chrome`)
    assert.equal(own, 200, 'the Studio page cannot save a note')
    await page.goto(`http://localhost:${port}/__studio/notes`)
    const foreign = await page.evaluate(async ([url, body]) => {
      const r = await fetch(url, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body })
      return r.type
    }, [base + '/__studio/notes', note.replace('000000-abc', '000002-bad')])
    console.log('ok  form-style POST from another origin sent (' + foreign + ')')
  } finally {
    await browser.close()
  }
  const saved = JSON.parse(fs.readFileSync(path.join(notesDir, 'notes.json'), 'utf-8'))
  assert.deepEqual(saved.map((n) => n.id).sort(), ['n20261219-000000-abc', 'n20261219-000001-own'], 'only the Studio\'s own notes were saved')
} finally {
  await server.close()
  fs.rmSync(notesDir, { recursive: true, force: true })
}
console.log('studio-guard: OK')
