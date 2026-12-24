// Google and GitHub for a test: a program started with `--import` this file asks them here, and not on the Internet. What a
// person's browser would do there stands in the test (tests/hosted-accounts.mjs): the "code" that comes back is the person.
//   PEOPLE   { <code>: { id, email, name } }, as JSON in the environment
// So do the addresses where programs such as Claude describe themselves (tests/hosted-programs.mjs):
//   PROGRAMS { <address>: { client_name, redirect_uris, … } }, without which they are asked where they are. One with "_down",
//            a file's path, is read anew each time, and answers with the status that stands in that file, if it is there
// And payOS (payos.mjs):
//   PAYOS    where its stand-in listens
import dns from 'node:dns/promises'
import { EventEmitter } from 'node:events'
import { existsSync, readFileSync } from 'node:fs'
import https from 'node:https'
import { syncBuiltinESMExports } from 'node:module'
import { Readable } from 'node:stream'
const people = JSON.parse(process.env.PEOPLE ?? '{}'), real = globalThis.fetch
const json = (data) => new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } })
const part = (data) => Buffer.from(JSON.stringify(data)).toString('base64url')
globalThis.fetch = async (input, init) => {
  const url = new URL(input.url ?? input), code = () => new URLSearchParams(String(init.body)).get('code')
  const bearer = () => people[new Headers(init.headers).get('authorization').replace(/^Bearer /i, '')]
  if (url.hostname === '127.0.0.1') return real(input, init)
  if (url.href === 'https://github.com/login/oauth/access_token') return json({ access_token: code(), token_type: 'bearer', scope: 'read:user,user:email' })
  if (url.href === 'https://api.github.com/user') return json({ id: bearer().id, login: 'x', name: bearer().name, email: bearer().email })
  if (url.href === 'https://api.github.com/user/emails') return json([{ email: bearer().email, primary: true, verified: true }])
  if (url.href === 'https://oauth2.googleapis.com/token') {
    const { id: sub, email, name } = people[code()], now = Math.floor(Date.now() / 1000)
    return json({ access_token: 'never-kept', refresh_token: 'never-kept', token_type: 'Bearer', expires_in: 3600, id_token: `${part({ alg: 'none' })}.${part({ sub, email, name, email_verified: true, iss: 'https://accounts.google.com', aud: 'google-id', iat: now, exp: now + 3600 })}.x` })
  }
  if (url.hostname === 'api-merchant.payos.vn' && process.env.PAYOS) return real(process.env.PAYOS + url.pathname, init)
  throw Error('this test does not know the address ' + url.href)
}
// The library reads them with https.request, after it asked for the address by itself.
const programs = JSON.parse(process.env.PROGRAMS || 'null')
if (programs) dns.lookup = async () => [{ address: '93.184.215.14', family: 4 }]
if (programs) https.request = (url, _, done) => {
  const call = new EventEmitter()
  call.destroy = () => call
  call.end = () => {
    const { _down: down, ...said } = programs[String(url)] ?? {}
    const res = Readable.from([Buffer.from(JSON.stringify({ client_id: String(url), ...said }))], { objectMode: false })
    const statusCode = !programs[String(url)] ? 404 : down && existsSync(down) ? Number(readFileSync(down, 'utf8')) : 200
    setImmediate(done, Object.assign(res, { statusCode, headers: { 'content-type': 'application/json', ...(down && { 'cache-control': 'max-age=0' }) } }))
    return call
  }
  return call
}
syncBuiltinESMExports()
