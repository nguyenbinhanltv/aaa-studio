// The Studio's endpoints on the Vite server (tools/vite-local-guard.ts) refuse another site
// open in the browser: a foreign Origin, Host or Sec-Fetch-Site, and a POST that needs no
// CORS preflight (a form's text/plain body). The Studio's own requests still go through.
//   node tests/studio-guard.mjs
// The character workshop's routes (/studio-api/v1/projects/<project>/avatars, apps/api/avatar/studio.mjs) also need
// X-Studio: 1 on every write (PUT, PATCH and DELETE too).
// Headless Chrome, muted. Only an isolated notes folder and AAA_HOME are opened.
// On harbour (tests/lib/harbour.mjs).
import './lib/harbour.mjs'
import './lib/tmp.mjs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'

const notesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-notes-'))
process.env.STUDIO_NOTES_DIR = notesDir // before Vite reads its config
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-guard-home-'))
process.env.AAA_HOME = home
const { createServer } = await import('vite')
const server = await createServer({ server: { host: '127.0.0.1', port: 14232, strictPort: true }, logLevel: 'silent', cacheDir: path.join(home, 'deps'), optimizeDeps: { noDiscovery: true, include: [] } })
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

const note = JSON.stringify({ note: { id: 'n20261219-000000-abc', text: 'guard test', item: 'keeper', itemName: 'Harbour keeper', status: 'new', created: new Date().toISOString() } })
const json = { 'Content-Type': 'application/json' }
const evil = 'http://evil.example'
const AV = '/studio-api/v1/projects/harbour/avatars'
const cases = [
  // [what, url, options, expected status]
  ['notes list, same origin', '/__studio/notes', {}, 200],
  ['notes list, foreign Origin', '/__studio/notes', { headers: { Origin: evil } }, 403],
  ['notes list, cross-site fetch', '/__studio/notes', { headers: { 'Sec-Fetch-Site': 'cross-site' } }, 403],
  ['notes list, foreign Host', '/__studio/notes', { headers: { Host: `evil.example:${port}` } }, 403],
  ['note from a form (text/plain)', '/__studio/notes', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: note }, 403],
  ['note, JSON from another site', '/__studio/notes', { method: 'POST', headers: { ...json, Origin: evil }, body: note }, 403],
  ['note, JSON same origin', '/__studio/notes', { method: 'POST', headers: { ...json, Origin: base, 'Sec-Fetch-Site': 'same-origin' }, body: note }, 200],
  // Xưởng nhân vật's routes (tools/vite-avatars.ts). The writes name a character that does not exist, so a guard that let
  // one through would get the engine's 404 and change nothing in the project's store.
  ['avatars list, same origin', AV, {}, 200],
  ['avatars list, foreign Origin', AV, { headers: { Origin: evil } }, 403],
  ['avatars list, cross-site fetch', AV, { headers: { 'Sec-Fetch-Site': 'cross-site' } }, 403],
  ['avatars list, foreign Host', AV, { headers: { Host: `evil.example:${port}` } }, 403],
  ['avatar form POST (text/plain, no X-Studio)', AV + '/c_guardtest/finish', { method: 'POST', headers: { 'Content-Type': 'text/plain' } }, 403],
  ['avatar JSON POST without X-Studio', AV + '/c_guardtest/finish', { method: 'POST', headers: json }, 403],
  ['avatar POST from another site', AV + '/c_guardtest/finish', { method: 'POST', headers: { 'X-Studio': '1', Origin: evil } }, 403],
  ['avatar POST, foreign Host', AV + '/c_guardtest/finish', { method: 'POST', headers: { 'X-Studio': '1', Host: `evil.example:${port}` } }, 403],
  ['avatar PATCH without X-Studio', AV + '/c_guardtest', { method: 'PATCH', headers: json, body: '{"name":"x"}' }, 403],
  ['avatar PUT from another site', AV + '/c_guardtest/thumbnail', { method: 'PUT', headers: { 'X-Studio': '1', Origin: evil }, body: 'x' }, 403],
  ['avatar DELETE, cross-site fetch', AV + '/c_guardtest', { method: 'DELETE', headers: { 'X-Studio': '1', 'Sec-Fetch-Site': 'cross-site' } }, 403],
  ['avatar agent report from another site', AV + '/requests/r_guardtest0/complete', { method: 'POST', headers: { ...json, 'X-Studio': '1', Origin: evil }, body: '{}' }, 403],
  ['avatar POST, same origin, X-Studio (no such character)', AV + '/c_guardtest/finish', { method: 'POST', headers: { 'X-Studio': '1' } }, 404],
  ['avatars of an unknown project', '/studio-api/v1/projects/no-such-project/avatars', {}, 404],
]
try {
  for (const [what, url, opts, want] of cases) {
    const got = await ask(url, opts)
    console.log(`${got === want ? 'ok ' : 'BAD'} ${got} ${what}`)
    assert.equal(got, want, what)
  }
  // In Chrome: the Studio's own POST (as apps/studio/notes.ts sends it) goes through; a form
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
    // The workshop: the Studio's own create goes through; the same POST from the other origin does not.
    await page.goto(base + '/__studio/notes')
    const made = await page.evaluate(async (url) => {
      const r = await fetch(url, { method: 'POST', headers: { 'X-Studio': '1', 'Content-Type': 'application/json' }, body: '{"name":"guard"}' })
      return r.status
    }, AV)
    console.log(`${made === 201 ? 'ok ' : 'BAD'} ${made} character from the Studio's page in Chrome`)
    assert.equal(made, 201, 'the Studio page cannot create a character')
    await page.goto(`http://localhost:${port}/__studio/notes`)
    await page.evaluate(async (url) => {
      await fetch(url, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: '{"name":"forged"}' }).catch(() => {})
    }, base + AV)
  } finally {
    await browser.close()
  }
  const saved = JSON.parse(fs.readFileSync(path.join(notesDir, 'notes.json'), 'utf-8'))
  assert.deepEqual(saved.map((n) => n.id).sort(), ['n20261219-000000-abc', 'n20261219-000001-own'], 'only the Studio\'s own notes were saved')
  const avatars = path.join(home, 'projects', 'harbour', 'avatars')
  const names = fs.readdirSync(avatars).filter((n) => /^c_/.test(n)).map((n) => JSON.parse(fs.readFileSync(path.join(avatars, n, 'project.json'), 'utf-8')).name)
  assert.deepEqual(names, ['guard'], 'only the Studio\'s own character was made')
} finally {
  await server.close()
  fs.rmSync(notesDir, { recursive: true, force: true })
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 3 })
}
console.log('studio-guard: OK')
