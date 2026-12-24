// People on a hosted Studio, for a test: a browser that keeps cookies and goes to Google or GitHub and back (their stand-ins:
// sign-in.mjs), and Chrome at the real addresses over TLS. tests/hosted-accounts.mjs, tests/hosted-programs.mjs,
// tests/hosted-sharing.mjs, tests/hosted-payment.mjs, tests/hosted-deliveries.mjs and tests/hosted-sending.mjs use it.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import { ask, own, write } from './hosted.mjs'

/** The settings of a server with accounts, on the servers of studioServers(); `people` and `programs` as sign-in.mjs has them. */
export const settings = (site, db, people, programs) => ({
  AAA_ORIGIN: site, AAA_DATABASE_URL: db.app, AAA_S3_ENDPOINT: db.s3.endpoint, AAA_S3_BUCKET: db.s3.bucket, AAA_S3_KEY: db.s3.accessKey, AAA_S3_SECRET: db.s3.secretKey,
  AAA_AUTH_SECRET: 'k'.repeat(16) + randomUUID(), AAA_GOOGLE_ID: 'google-id', AAA_GOOGLE_SECRET: 's', AAA_GITHUB_ID: 'github-id', AAA_GITHUB_SECRET: 's', AAA_CONTACT: 'owner@example.com',
  PEOPLE: JSON.stringify(people), PROGRAMS: programs ? JSON.stringify(programs) : '', NODE_OPTIONS: '--import ' + pathToFileURL(join(import.meta.dirname, 'sign-in.mjs')).href,
})
export const formOf = (site) => ({ Origin: site, 'Accept-Language': 'vi', 'Content-Type': 'application/x-www-form-urlencoded' })

/** A person's browser: it keeps cookies as one does, and follows nothing by itself. `it`: the program that answers at `port`. */
export const browsers = (port, site, it) =>
  function browser(agent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/143.0.0.0 Safari/537.36') {
    const jar = new Map()
    const b = {
      jar,
      async ask(path, { headers, ...rest } = {}) {
        const r = await ask(port, path, { ...rest, headers: { Host: new URL(site).host, 'User-Agent': agent, ...(jar.size && { Cookie: [...jar].map(([k, v]) => k + '=' + v).join('; ') }), ...headers } })
        for (const c of r.headers['set-cookie'] ?? []) {
          const [pair, ...said] = c.split(/;\s*/), [name, value] = [pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1)]
          if (name.startsWith('__Host-')) assert.deepEqual([said.includes('Secure'), said.includes('Path=/'), said.includes('HttpOnly'), said.includes('SameSite=Lax'), said.some((s) => /^Domain/i.test(s))], [true, true, true, true, false], c)
          else assert.equal(name, 'lang', 'a cookie nobody knows: ' + c)
          if (value && !said.includes('Max-Age=0')) jar.set(name, value)
          else jar.delete(name)
        }
        return r
      },
      visit: (path) => b.ask(path, { headers: { 'Sec-Fetch-Mode': 'navigate', 'Accept-Language': 'vi,en;q=0.8' } }),
      form: (path, fields, headers = {}) => b.ask(path, { method: 'POST', headers: { ...formOf(site), ...headers }, body: new URLSearchParams(fields).toString() }),
      get: (path) => b.ask(path, { headers: own }),
      async send(path, body, method = 'POST') {
        const r = await b.ask(path, Buffer.isBuffer(body) ? { method, headers: { ...own, 'Content-Type': 'application/octet-stream' }, body } : { ...write(body), method })
        assert(r.status < 300, `${method} ${path}: ${r.status} ${r.text}`)
        return r.json
      },
      /** To Google or GitHub and back, as the person `code`. The answer is where it ends. */
      async through(provider, code, fields, path = '/sign-in') {
        const out = await b.form(path, { provider, ...fields })
        assert.equal(out.status, 303, out.text)
        const to = new URL(out.headers.location)
        assert.equal(to.host, { google: 'accounts.google.com', github: 'github.com' }[provider])
        assert.equal(to.searchParams.get('redirect_uri'), `${site}/auth/callback/${provider}`)
        const back = await b.ask(`/auth/callback/${provider}?code=${code}&state=${encodeURIComponent(to.searchParams.get('state'))}`, { headers: { 'Sec-Fetch-Mode': 'navigate' } })
        assert.equal(back.status, 302, back.text)
        assert(!/error=other/.test(back.headers.location), it.said)
        return back.headers.location
      },
    }
    return b
  }

/** Programs that a person connects (OAuth), and that call the tools at /mcp then. */
export async function agents(port, site) {
  const { Client, StreamableHTTPClientTransport } = await import(new URL('../../apps/node_modules/@modelcontextprotocol/client/dist/index.mjs', import.meta.url).href)
  const MCP = site + '/mcp', Host = new URL(site).host, server = (await ask(port, '/.well-known/oauth-authorization-server/auth', { headers: { Host } })).json, path = (address) => new URL(address).pathname
  const post = (path, fields, headers = {}) => ask(port, path, { method: 'POST', headers: { Host, 'Content-Type': 'application/x-www-form-urlencoded', ...headers }, body: new URLSearchParams(fields).toString() })
  /** Where the page after yes or no sends the browser on to. */
  const onward = (r) => new URL(/http-equiv="refresh" content="0;url=([^"]+)"/.exec(r.text)[1].replaceAll('&#38;', '&'))
  const field = (r) => /name="query" value="([^"]+)"/.exec(r.text)[1].replaceAll('&#38;', '&')
  return {
    post, onward, field,
    /** What a program sends a person's browser to, and how it gets its token afterwards. */
    begin(client, back, more = {}) {
      const verifier = randomBytes(32).toString('base64url'), state = randomUUID()
      const q = new URLSearchParams({ response_type: 'code', client_id: client, redirect_uri: back, scope: 'projects offline_access', state, resource: MCP, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', ...more })
      return { address: path(server.authorization_endpoint) + '?' + q, state, token: (code, more = {}) => post(path(server.token_endpoint), { grant_type: 'authorization_code', client_id: client, redirect_uri: back, code, code_verifier: verifier, resource: MCP, ...more }) }
    },
    /** Ask, and say yes on the page. */
    async allow(who, begun, fields = { which: 'all' }) {
      const r = await who.visit((await who.visit(begun.address)).headers.location)
      const out = await who.form('/connect', { query: field(r), do: 'allow', ...fields })
      assert.equal(out.status, 200, out.text)
      const to = onward(out)
      assert.deepEqual([to.searchParams.get('state'), to.searchParams.get('iss')], [begun.state, server.issuer])
      return to.searchParams.get('code')
    },
    /** `mode`: the generation of the client, "legacy" or "auto". */
    async connect(token, mode) {
      const client = new Client({ name: 'test', version: '1' }, { versionNegotiation: { mode } })
      await client.connect(new StreamableHTTPClientTransport(new URL(MCP), {
        requestInit: { headers: { Authorization: 'Bearer ' + token } },
        fetch: async (url, init) => {
          const r = await ask(port, path(url), { method: init.method, headers: { Host, ...Object.fromEntries(new Headers(init.headers)) }, body: init.body })
          return new Response(r.status === 202 || r.status === 204 ? null : r.bytes, { status: r.status, headers: Object.entries(r.headers).filter((h) => typeof h[1] === 'string') })
        },
      }))
      return { client, call: async (name, args = {}) => { const r = await client.callTool({ name, arguments: args }); return { refused: r.isError ? r.content[0].text : undefined, data: r.isError ? undefined : JSON.parse(r.content[0].text), same: r.structuredContent, pictures: r.content.filter((c) => c.type === 'image') } } }
    },
  }
}

const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
/** Chrome (muted) at the real addresses. Every name leads to a server here that hands the request on, as the ingress does,
 *  and is Google, where `google` signs in; only this computer's own names stay what they are. `pictures`: a folder; `others`: hosts that answer by themselves here. */
export async function inChrome({ site, at, google, pictures, to, others = {} }, work) {
  const wrong = [], host = new URL(site).host
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=' + host, '-keyout', at('tls.key'), '-out', at('tls.crt')], { stdio: 'ignore' })
  const ingress = https.createServer({ key: readFileSync(at('tls.key')), cert: readFileSync(at('tls.crt')) }, (req, res) => {
    if (req.headers.host === 'accounts.google.com')
      return res.writeHead(302, { Location: `${site}/auth/callback/google?code=${google}&state=${encodeURIComponent(new URL(req.url, site).searchParams.get('state'))}` }).end()
    if (others[req.headers.host]) return others[req.headers.host](req, res)
    if (req.headers.host !== host) return void (wrong.push('asks ' + req.headers.host), res.writeHead(404).end())
    req.pipe(http.request({ host: '127.0.0.1', port: to(req.url.split('?')[0]), path: req.url, method: req.method, headers: req.headers }, (up) => (res.writeHead(up.statusCode, up.headers), up.pipe(res))).on('error', () => res.destroy()))
  })
  await new Promise((r) => ingress.listen(0, '127.0.0.1', r))
  const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', `--host-resolver-rules=MAP * 127.0.0.1:${ingress.address().port}, EXCLUDE localhost, EXCLUDE 127.0.0.1`] })
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'vi-VN', ignoreHTTPSErrors: true })
    const page = await context.newPage()
    page.on('pageerror', (e) => wrong.push(e.message))
    page.on('response', (r) => r.status() >= 400 && wrong.push(r.status() + ' ' + new URL(r.url()).pathname))
    page.on('console', (m) => m.type() === 'error' && /Content Security|Refused/.test(m.text()) && wrong.push(m.text()))
    /** Nothing cut off, nothing axe objects to, at a phone's, a tablet's and a desk's width, in both languages. */
    const look = async (name) => {
      for (const lang of ['en', 'vi']) {
        const at = new URL(page.url())
        at.searchParams.set('lang', lang)
        await page.goto(at.href)
        for (const width of [360, 768, 1440]) {
          await page.setViewportSize({ width, height: 900 })
          assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('main *, header *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' || e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.outerHTML.slice(0, 120))), [], `${name} ${lang} ${width}: cut off`)
          if (!pictures) continue
          // As tall as the page: Chrome sometimes repeats the first screen when it is asked for all of a long one.
          await page.setViewportSize({ width, height: Math.max(900, await page.evaluate(() => document.documentElement.scrollHeight)) })
          await page.screenshot({ path: join(pictures, `${name}-${lang}-${width}.png`) })
        }
        await page.evaluate(AXE) // the pages allow no script; this one comes from outside
        assert.deepEqual(await page.evaluate(async () => (await window.axe.run()).violations.map((v) => v.id + ': ' + v.nodes.map((n) => n.html).join(' '))), [], `${name} ${lang}`)
      }
    }
    await work({ page, context, look, wrong, ingress })
    assert.deepEqual(wrong, [])
  } finally {
    await browser.close()
    ingress.closeAllConnections()
    ingress.close()
  }
}
/** Give Chrome the cookies of a person's browser. */
export const cookiesOf = (who, site) => [...who.jar].map(([name, value]) => ({ name, value, url: site, secure: true, httpOnly: name.startsWith('__Host-'), sameSite: 'Lax' }))
