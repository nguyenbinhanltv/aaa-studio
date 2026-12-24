// Google and GitHub for a test: a program started with `--import` this file asks them here, and not on the Internet. What a
// person's browser would do there stands in the test (tests/hosted-accounts.mjs): the "code" that comes back is the person.
//   PEOPLE   { <code>: { id, email, name } }, as JSON in the environment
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
  throw Error('this test does not know the address ' + url.href)
}
