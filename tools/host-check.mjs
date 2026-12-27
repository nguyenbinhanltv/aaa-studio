// The hosted Studio as a stranger meets it: signed out, no cookie, from the Internet. Run it after every deploy and after
// every change to the login (docs/planning/deploy.md).
//   node tools/host-check.mjs https://studio.example
// The front page must open for everyone; every other address must give nothing of the Studio, also from the cache in
// front of it. It asks twice, so an answer the cache kept from the first round shows in the second.
import { existsSync, readdirSync, readFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const json = (path) => JSON.parse(readFileSync(new URL(path, root), 'utf8'))
const site = process.argv[2] && new URL(process.argv[2]).origin
if (!site) {
  console.error('usage: node tools/host-check.mjs https://studio.example')
  process.exit(2)
}
const wrong = []
const check = (ok, what) => {
  if (!ok) wrong.push(what)
}
const ask = (path, options) => fetch(site + path, { redirect: 'manual', signal: AbortSignal.timeout(20000), ...options })

// While the domain's "JavaScript detections" are on, Cloudflare writes a script of its own into every page, with other words
// in each answer. Only that script is left out where two answers are compared, and the end says that it is there.
const CLOUDFLARE = /<script\b[^>]*>(?:(?!<\/script>)[\s\S])*?\/cdn-cgi\/challenge-platform\/scripts\/jsd\/(?:(?!<\/script>)[\s\S])*<\/script>/g
const ours = (text) => text.replace(CLOUDFLARE, '')

const [page, vi] = await Promise.all([['/', 'en'], ['/vi', 'vi']].map(async ([path, lang]) => {
  const front = await ask(path)
  const text = await front.text()
  check(front.status === 200 && text.includes(`<html data-site lang="${lang}">`), `${path} answers ${front.status}, not the public front page in ${lang}`)
  check(text.includes(`<link rel="canonical" href="${site}${path}">`), `${path} does not name itself as its address`)
  return text
}))
// Words another site adds to a link must not lead to the login.
for (const path of ['/?fbclid=x', '/?utm_source=x']) check(ours(await (await ask(path)).text()) === ours(page), `${path} is not the front page`)
const [robots, map] = await Promise.all(['/robots.txt', '/sitemap.xml'].map(async (path) => (await ask(path)).text()))
check(robots.includes(`Sitemap: ${site}/sitemap.xml`), 'robots.txt does not name the sitemap')
check(map.includes(`<loc>${site}/</loc>`) && map.includes(`<loc>${site}/vi</loc>`), 'the sitemap does not name both pages')
// The page for agents names this site's tools, in both languages.
for (const path of ['/agents', '/vi/agents']) {
  const about = await ask(path), text = await about.text()
  check(about.status === 200 && text.includes(`<link rel="canonical" href="${site}${path}">`) && text.includes(`${site}/mcp`), `${path} answers ${about.status}, not the public page for agents`)
  check(robots.includes(`Allow: ${path}$`) && map.includes(`<loc>${site}${path}</loc>`), `robots.txt or the sitemap does not name ${path}`)
}
// The docs: both languages, what agents read, one that is not there. robots.txt and the sitemap of their own name them.
for (const [path, lang] of [['/docs', 'en'], ['/docs/vi', 'vi'], ['/docs/start/quickstart', 'en'], ['/docs/vi/contracts/project', 'vi'], ['/docs/reference/http-api', 'en']]) {
  const doc = await ask(path), text = await doc.text()
  check(doc.status === 200 && new RegExp(`<html[^>]*lang="${lang}"`).test(text) && text.includes(`<link rel="canonical" href="${site}${path}"`), `${path} answers ${doc.status}, not the public page in ${lang}`)
}
const [llms, llmsToo] = await Promise.all(['/docs/llms.txt', '/llms.txt'].map(async (path) => (await ask(path)).text()))
check(llms.startsWith('# AAA Studio') && llms === llmsToo && llms.includes(`${site}/docs/start/quickstart.md`), 'llms.txt is not the list of the docs')
check((await ask('/docs/start/quickstart.md')).headers.get('content-type')?.startsWith('text/markdown'), '/docs/start/quickstart.md is not Markdown')
check((await ask('/docs/nothing')).status === 404, '/docs/nothing is not "not found"')
check((await ask('/docs/pagefind/pagefind.js')).status === 200, 'the search of the docs is not there')
check(robots.includes('Allow: /docs/') && robots.includes(`Sitemap: ${site}/docs/sitemap-index.xml`) && (await (await ask('/docs/sitemap-0.xml')).text()).includes(`<loc>${site}/docs/start/quickstart</loc>`), 'robots.txt or the sitemap does not name the docs')
const files = [...new Set([...(page + vi).matchAll(/(?:src|href|poster)="(\/landing\/[^"?]+)"/g)].map((m) => m[1]))]
// The scene's files are named by the scripts, so each file read adds the ones it names.
for (const f of files) {
  const r = await ask(f)
  check(r.status === 200 && !/text\/html/.test(r.headers.get('content-type') ?? ''), `${f} answers ${r.status}`)
  if (r.status === 200 && /\.(js|css)$/.test(f)) for (const [, name] of (await r.text()).matchAll(/["'(](?:\.\/|\/?landing\/)([\w.-]+\.(?:js|css|woff2))["')]/g)) if (!files.includes('/landing/' + name)) files.push('/landing/' + name)
}
check(files.some((f) => /\/webgl-/.test(f)), `the scene is not among the ${files.length} files of the front page`)
const link = await ask('/?project=x&t=1')
check(link.status === 302 && link.headers.get('location')?.endsWith('/studio?project=x&t=1'), 'an address that names a project does not lead to /studio')
const plain = await ask('/', {}).then(() => fetch(site.replace('https:', 'http:') + '/', { redirect: 'manual' }))
check(!site.startsWith('https:') || (plain.status >= 300 && plain.status < 400), `http answers ${plain.status}, not a redirect to https`)

// What the installed projects have there: their pages, their store, and every model or picture of their catalogues,
// the private ones among them.
const api = ['/__studio/registry', '/__studio/projects']
const pages = ['/studio', '/studio/', '/editor.html', '/index.html', '/vfx-vendor/thumbs/00gamedevs.webp', '/nothing.jpg']
let packages = 0
for (const e of existsSync(new URL('projects/', root)) ? readdirSync(new URL('projects/', root), { withFileTypes: true }) : []) {
  const at = `projects/${e.name}/`
  if (!e.isDirectory() || !existsSync(new URL(at + 'project.json', root))) continue
  packages++
  api.push(`/__studio/projects/${e.name}/editor`, `/__studio/projects/${e.name}/notes`, `/studio-api/v1/projects/${e.name}/avatars`)
  pages.push('/studio?project=' + e.name, '/' + at + 'index.html')
  if (!existsSync(new URL(at + 'catalog/sources.json', root))) continue
  const sources = json(at + 'catalog/sources.json')
  pages.push(...new Set([...(sources.optional ?? []), ...sources.public].map((f) => f.replace(/^public/, ''))))
}
const forged = { 'X-Studio': '1', 'X-Forwarded-User': 'someone', 'X-Forwarded-For': '127.0.0.1', 'X-Real-IP': '127.0.0.1', 'X-Forwarded-Uri': '/oauth2/sign_in', 'X-Original-URL': '/', Cookie: '__Host-studio=AAAA' }
for (const round of [1, 2])
  await Promise.all([...api, ...pages].flatMap((path) => [{}, { headers: forged }].map(async (options) => {
    const r = await ask(path, options)
    const cached = r.headers.get('cf-cache-status')
    const want = api.includes(path) ? [401] : [401, 403]
    check(want.includes(r.status), `${path} answers ${r.status} to someone who is not signed in${options.headers ? ' (with forged headers)' : ''}, round ${round}`)
    check(!cached || !/HIT|STALE|REVALIDATED/.test(cached), `${path} came from the cache (${cached})`)
  })))
const write = await ask('/__studio/projects', { method: 'POST', headers: { ...forged, 'Content-Type': 'application/json' }, body: '{"name":"x"}' })
check(write.status === 401, `a write answers ${write.status}`)
// Two ways to sign in: the login for one account beside the Studio, or, with accounts, the Studio's own page.
const signIn = await ask('/sign-in?to=https://evil.example/')
if (signIn.status === 200) {
  const text = await signIn.text(), form = { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: site } }
  const providers = [...text.matchAll(/name="provider" value="(google|github)"/g)].map((m) => m[1])
  check(providers.length && !text.includes('evil.example'), 'the sign-in page offers no way in, or would lead elsewhere')
  for (const provider of providers) {
    const r = await ask('/sign-in', { ...form, body: new URLSearchParams({ provider, to: 'https://evil.example/' }).toString() }), to = r.headers.get('location') ?? ''
    check(r.status === 303 && to.startsWith({ google: 'https://accounts.google.com/', github: 'https://github.com/login/oauth/authorize?' }[provider]) && to.includes(encodeURIComponent(`${site}/auth/callback/${provider}`)) && !decodeURIComponent(decodeURIComponent(to)).includes('evil.example'), `the sign-in does not go to ${provider} and back here`)
  }
  const other = await ask('/sign-in', { ...form, headers: { ...form.headers, Origin: 'https://evil.example' }, body: 'provider=google' })
  check(other.status === 403, `/sign-in answers ${other.status} to a form of another site`)
  for (const path of ['/account', '/account/export', '/people', '/programs', '/connect', '/arriving/' + crypto.randomUUID(), '/auth/get-session']) check((await ask(path)).status === 401, `${path} is open to someone who is not signed in`)
  // Where payOS tells of a payment, when Premium is sold (docs/operations/hosted.md, "Payment"): only its signature opens it, and a
  // "challenge" would keep it out too.
  const paid = await ask('/payos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"code":"00","success":true,"data":{"orderCode":1,"amount":1},"signature":"x"}' })
  check([401, 403].includes(paid.status) && /json/.test(paid.headers.get('content-type') ?? ''), `/payos answers ${paid.status} to a message nobody signed`)
  // The doors for programs (docs/operations/hosted.md, "Programs"): shut without a key, and a proxy that shows a program a
  // page for people first (a "challenge") would keep every one of them out.
  const key = await ask('/api/v1', { headers: { Authorization: 'Bearer aaas_' + 'x'.repeat(43) } })
  check(key.status === 401 && (await key.json().catch(() => ({}))).code === 'KEY_REFUSED', `/api/v1 answers ${key.status} to a key nobody made`)
  const ticket = await ask('/api/v1/deliveries/' + crypto.randomUUID(), { headers: { Authorization: 'Bearer aaat_' + 'x'.repeat(43) } })
  check(ticket.status === 401 && (await ticket.json().catch(() => ({}))).code === 'TICKET_REFUSED', `/api/v1/deliveries answers ${ticket.status} to a ticket nobody was given`)
  const tools = await ask('/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }, body: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' })
  const way = /resource_metadata="([^"]+)"/.exec(tools.headers.get('www-authenticate') ?? '')?.[1] ?? ''
  check(tools.status === 401 && way.startsWith(site + '/'), `/mcp answers ${tools.status} and does not say where a program signs in`)
  const about = way && (await (await fetch(way)).json().catch(() => ({}))), server = about?.authorization_servers?.[0]
  check(about?.resource === site + '/mcp' && server === site + '/auth', 'the address where programs sign in names another site')
  const said = await (await ask('/.well-known/oauth-authorization-server/auth')).json().catch(() => ({}))
  check(said.issuer === server && [said.authorization_endpoint, said.token_endpoint].every((a) => a?.startsWith(site + '/auth/oauth2/')), 'the sign-in for programs does not describe itself')
} else {
  const start = await ask('/oauth2/start?rd=https://evil.example/'), to = start.headers.get('location') ?? ''
  check(start.status === 302 && to.startsWith('https://github.com/login/oauth/authorize?') && to.includes(encodeURIComponent(site + '/oauth2/callback')) && !decodeURIComponent(decodeURIComponent(to)).includes('evil.example'), 'the sign-in does not go to GitHub and back here')
}

// One line for each kind of answer: when the Studio is down, every address says the same thing.
const kinds = new Map()
for (const w of wrong) {
  const [, path, rest] = /^(\/\S*) (.*)$/.exec(w) ?? [, '', w]
  const kind = rest.replace(/ \(with forged headers\)|, round \d/g, '')
  kinds.set(kind, (kinds.get(kind) ?? new Set()).add(path))
}
for (const [kind, paths] of kinds) {
  const list = [...paths].filter(Boolean)
  console.error('  ' + (list.length > 4 ? `${list.length} addresses (${list.slice(0, 3).join(', ')}, …)` : list.join(', ')) + (list.length ? ': ' : '') + kind)
}
if (ours(page) !== page) console.log('  Cloudflare adds its bot script to the pages (Security > Settings > Bot traffic, "JS detections"): no fault of the site')
console.log(`${site}: front page and ${files.length} files open; ${api.length + pages.length} private addresses asked twice, with and without forged headers${packages ? '' : '; NOT asked: the pages and models of the packages that are online, as none is installed here (projects/)'}; ${wrong.length} wrong`)
process.exit(wrong.length ? 1 : 0)
