// docs/reference/http-api.md, written from the one table of the API's addresses (apps/api/routes), as the description in
// OpenAPI is that the local API answers.
//   node tools/studio/api-doc.mjs           compare: exit 1 and say where when the page is not what the table says
//   node tools/studio/api-doc.mjs --write   write the page
import fs from 'node:fs'
import path from 'node:path'
import { AGENT, NAMES, ROUTES, addressOf, errorsOf, isBytes, isWorkshop } from '../../apps/api/routes/index.ts'
import { openapi } from '../../apps/api/routes/openapi.ts'

const FILE = path.resolve(import.meta.dirname, '../../docs/reference/http-api.md')
const api = openapi()
const cell = (s) => s.replaceAll('|', '\\|').replaceAll('\n', ' ')
/** A sentence outside a table; a `<name>` in it would be read as a tag. */
const prose = (s) => s.replace(/`[^`]*`|[\w/-]*(?:<[^>\s]+>[\w/-]*(?:\.\w+)?)+/g, (w) => (w[0] === '`' ? w : '`' + w + '`'))
const anchor = (s) => s.toLowerCase().replace(/[^a-z0-9 -]/g, '').replaceAll(' ', '-')
const PROJECT = 'my-game'
const REMOTE = NAMES.filter((n) => ROUTES[n].remote)

// ---- A schema in a line, near to how TypeScript writes a type ---------------------------------------------------------
const PATTERNS = { '^[a-f0-9]{64}$': 'sha256', '^[a-z0-9][a-z0-9_-]{0,63}$': 'id' }
function line(s) {
  if (s.$ref) return s.$ref.split('/').pop()
  if ('const' in s) return JSON.stringify(s.const)
  if (s.enum) return s.enum.map((v) => JSON.stringify(v)).join(' | ')
  const any = s.anyOf ?? s.oneOf
  if (any) return any.map(line).join(' | ')
  if (s.type === 'array') {
    if (s.prefixItems) return `[${s.prefixItems.map(line).join(', ')}]`
    const item = line(s.items ?? {})
    return / \| /.test(item) ? `(${item})[]` : item + '[]'
  }
  if (s.type === 'object') {
    const fields = Object.entries(s.properties ?? {}).map(([k, v]) => `${/^\w+$/.test(k) ? k : JSON.stringify(k)}${s.required?.includes(k) && v.default === undefined ? '' : '?'}: ${line(v)}`)
    if (!fields.length && s.additionalProperties) return Object.keys(s.additionalProperties).length ? `{ <${s.propertyNames ? line(s.propertyNames) : 'name'}>: ${line(s.additionalProperties)} }` : 'object'
    return fields.length ? `{ ${[...fields, ...(s.additionalProperties && Object.keys(s.additionalProperties).length === 0 ? ['…'] : [])].join(', ')} }` : '{}'
  }
  if (s.type === 'string') return PATTERNS[s.pattern] ?? (s.format === 'base64' || s.format === 'uuid' ? s.format : 'string')
  return Array.isArray(s.type) ? s.type.join(' | ') : (s.type ?? 'any')
}
/** What the fields of a shape say of themselves. */
const words = (s, at = '') =>
  Object.entries(s.properties ?? {}).flatMap(([k, v]) => [...(v.description ? [`  - \`${at}${k}\`: ${prose(v.description)}`] : []), ...words(v, `${at}${k}.`), ...(v.items ? words(v.items, `${at}${k}[].`) : [])])

/** The operation of a row in the description, and its own part where several share an address. */
function described(name) {
  const r = ROUTES[name]
  const op = api.paths[r.api ?? r.studio][r.method.toLowerCase()]
  const good = op.responses[r.status ?? 200].content
  const body = op.requestBody?.content['application/json']?.schema
  return {
    op,
    body: body?.oneOf && op.operationId !== name ? body.oneOf.find((b) => b.properties.action.const === r.body.shape.action.value) : body,
    answer: isBytes(r.answer) ? undefined : op.operationId === name ? good['application/json'].schema : undefined,
  }
}

const lines = []
const say = (...s) => lines.push(...s)
const at = (r, address) => `\`${r.method} ${address}\``
const sessions = (r) => (!r.api ? '-' : r.who.map((w) => (w === 'anyone' ? 'none' : w)).join(', '))

say(
  '# The API of AAA Studio',
  '',
  '<!-- Written by: node tools/studio/api-doc.mjs --write, from apps/api/routes. Change the table, not this page. -->',
  '',
  'Every address a program can call, in one table that the servers themselves answer from. The local API gives the same as OpenAPI 3.1 at [`/studio-api/v1/openapi.json`](http://127.0.0.1:47831/studio-api/v1/openapi.json).',
  '',
  '## How to call it',
  '',
  '| Server | Start | Address | A call needs |',
  '|---|---|---|---|',
  '| The local API: everything the store keeps | `npm run local` | `http://127.0.0.1:47831`, or the port in `AAA_PORT` | `Authorization: Bearer <key>` |',
  '| The Studio\'s own server: the page, and the tools of a project | `npm run dev`, `npm run preview` | `http://localhost:5173`, `http://localhost:4173` | `X-Studio: 1` |',
  '| A hosted Studio with accounts: looking, and changing where the person allows it, at the ' + REMOTE.length + ' calls marked below | [On a server](../operations/hosted.md#programs) | `https://<the site>/api/v1` | `Authorization: Bearer <key>`, a key from its page **Programs and keys** |',
  '',
  '- The first two answer this computer only, by its own address, and never a page of another site. Neither is for the internet.',
  '- The third is one person\'s account on a server, and of it the projects the key is for. It has its own description at `/api/v1/openapi.json`. Over the limit it answers 429 with the seconds to wait in `Retry-After`.',
  '- **Keys on your computer.** The local API writes new keys each time it starts: `<AAA_HOME>/sessions/<project>/read.key` looks, `owner.key` also changes, `worker.key` only does jobs, and `<AAA_HOME>/sessions/create.key` only makes projects. A key opens one project. Never show a key or put it in an address.',
  '- **JSON.** A body is JSON with exactly `Content-Type: application/json`, at most 32 MB, unless a call says otherwise.',
  '- **Writing once.** A write in the catalogue, of a package or of a job carries `Idempotency-Key`, a name of yours for it. The same call again gets the first answer again; the same name for something else is refused with `KEY_CONFLICT`.',
  '- **A refusal** has a status, a `code` that keeps its name, a `message` that says what happened and a `hint` that says what to do. The workshop puts the three under `error`; the Studio\'s tools give one sentence, `{"error": "…"}`. [All codes](#refusals) are at the end.',
  '',
  '### What an agent may do',
  '',
  'An agent looks with the read key. It changes something with the agent key, in a project the user has opened for agents (panel Assets, **Agents: May edit**), and each change can be undone. The column **Agent** says it of each call:',
  '',
  ...Object.entries(AGENT).map(([k, v]) => `- **${k}**: ${v}.`),
  '',
  '## The calls',
  '',
)
const groups = [...new Set(NAMES.map((n) => ROUTES[n].group))]
for (const group of groups) {
  say(`### ${group}`, '', '| Call | Address | Key | Agent | What it is for |', '|---|---|---|---|---|')
  for (const n of NAMES.filter((n) => ROUTES[n].group === group)) {
    const r = ROUTES[n]
    say(`| [${n}](#${anchor(n)}) | ${at(r, r.api ?? r.studio)} | ${sessions(r)} | ${r.agent} | ${cell(prose(r.does))}${r.instead ? ` Old: use [${r.instead}](#${anchor(r.instead)}).` : ''} |`)
  }
  say('')
}

say('## Each call', '')
/** Refusals that say nothing about one call: they are explained once, at the top of the list of codes. */
const COMMON = new Set(['BAD_ORIGIN', 'INTERNAL', 'UNAUTHORIZED', 'NOT_FOUND', 'FORBIDDEN', 'BAD_TYPE', 'BODY_LIMIT', 'BAD_INPUT', 'BUSY', 'DISK_FULL', 'STORE_UNAVAILABLE', 'WRITER_BUSY', 'not_found', 'forbidden', 'internal', 'bad_request', 'too_large', 'busy', 'BAD_PROJECT_ID', 'PROJECT_NOT_FOUND', 'PROJECT_UNSUPPORTED', 'PROJECT_INVALID', 'PROJECT_NOT_AUTHORIZED', 'PROJECT_NOT_OPEN_IN_API', 'NOT_EDITABLE', 'CAPABILITY_MISSING', 'project_not_open_in_api', 'bad_project_id', 'project_not_found', 'project_unsupported', 'project_invalid', 'project_not_authorized'])
for (const name of NAMES) {
  const r = ROUTES[name], { op, body, answer } = described(name)
  const where = r.api && r.studio && !isWorkshop(r) ? `${at(r, r.api)}, on the Studio's server ${at(r, r.studio)}` : at(r, r.api ?? r.studio) + (isWorkshop(r) ? ', on both servers' : r.api ? '' : ', on the Studio\'s server')
  say(`#### ${name}`, '', `${where}`, '', prose(r.does + (r.more ? ' ' + r.more : '')), '')
  if (r.remote) say(`- On a hosted Studio: ${at(r, r.api.replace('/studio-api', '/api'))}.`)
  if (r.old) say(`- Also at \`${r.old}\`, for the package marked "legacy".`)
  for (const p of (op.parameters ?? []).filter((p) => p.name !== 'project' && !(p.name === 'X-Studio' && !r.headers?.['X-Studio'])))
    say(`- ${{ path: 'Path', query: 'Query', header: 'Header' }[p.in]} \`${p.name}\`${p.required ? '' : ' (may be left out)'}: ${[p.description && prose(p.description), p.in === 'header' ? '' : `\`${line(p.schema)}\``].filter(Boolean).join(' ')}`)
  if (isBytes(r.body)) say(`- Send ${prose(r.body.is)}.`)
  else if (body) say(`- Send \`${line(body)}\``, ...words(body))
  if (isBytes(r.answer)) say(`- Get ${r.answer.is}.`)
  else {
    const one = answer ?? shapeOf(r)
    say(`- Get${r.status ? ` (${r.status}${r.or ? ', or ' + r.or : ''})` : ''} \`${line(one)}\``, ...words(one))
  }
  const own = errorsOf(r).filter((e) => !COMMON.has(e.code))
  if (own.length) say(`- Refused with ${own.map((e) => `\`${e.code}\``).join(', ')}.`)
  for (const [status, what] of Object.entries(r.says ?? {}).filter(([s]) => s !== '500')) say(`- Refused with ${status}: ${prose(what)}`)
  const call = `${r.method} ${addressOf(r.api ?? r.studio, { project: PROJECT, ...r.example.params }, r.example.query)}`
  say('', '```http', call, ...(r.example.body === undefined ? [] : [JSON.stringify(r.example.body)]), ...(r.example.answer === undefined ? [] : ['', JSON.stringify(r.example.answer)]), '```', '')
}

say('## Shapes', '', 'A `?` marks a field that may be left out, `…` a shape that may hold more, `sha256` 64 small hexadecimal digits, and `id` 1 to 64 small letters, digits, `-` and `_`, starting with a letter or a digit.', '')
for (const [name, s] of Object.entries(api.components.schemas).sort(([a], [b]) => a.localeCompare(b))) say(`- **${name}**${s.description ? `: ${s.description}` : ''} \`${line(s)}\``, ...words(s))

say('', '## Refusals', '', 'Any call may be refused because of who asks and how (`BAD_ORIGIN`, `UNAUTHORIZED`, `FORBIDDEN`, `BAD_TYPE`, `BAD_INPUT`, `BODY_LIMIT`), because what it names is not there (`NOT_FOUND`, `PROJECT_…`), or because of this computer (`BUSY`, `WRITER_BUSY`, `STORE_UNAVAILABLE`, `DISK_FULL`, `INTERNAL`). Only those of its own stand with a call above. The workshop writes its codes in small letters.', '', '| Code | Status | What happened | What to do |', '|---|---|---|---|')
for (const [code, { status, message, hint }] of Object.entries(api['x-refusals'])) say(`| \`${code}\` | ${status} | ${cell(prose(message))} | ${cell(prose(hint))} |`)
say('')

/** The answer of one command where the description has them all under one address. */
function shapeOf(r) {
  const all = api.paths[r.api][r.method.toLowerCase()].responses[200].content['application/json'].schema.anyOf
  const keys = Object.keys(r.answer.shape).sort().join()
  return all.find((s) => Object.keys((s.$ref ? api.components.schemas[s.$ref.split('/').pop()] : s).properties).sort().join() === keys)
}

// Every shape a schema points at is there.
const refs = [...JSON.stringify(api).matchAll(/"\$ref":"#\/components\/schemas\/(\w+)"/g)].map((m) => m[1])
const lost = [...new Set(refs)].filter((n) => !api.components.schemas[n])
if (lost.length) throw Error('the description points at shapes it does not have: ' + lost.join(', '))

const page = lines.join('\n')
if (process.argv.includes('--write')) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true })
  fs.writeFileSync(FILE, page)
  console.log(`api-doc: ${NAMES.length} calls written to docs/reference/http-api.md`)
} else {
  const is = fs.existsSync(FILE) ? fs.readFileSync(FILE, 'utf8').replaceAll('\r\n', '\n').split('\n') : []
  const n = lines.findIndex((l, i) => l !== is[i])
  if (n >= 0 || is.length !== lines.length) {
    const i = n < 0 ? lines.length : n
    console.error(`api-doc: docs/reference/http-api.md is not what apps/api/routes says, from line ${i + 1}:\n  page:  ${is[i] ?? '(ends)'}\n  table: ${lines[i] ?? '(ends)'}\nRun: node tools/studio/api-doc.mjs --write`)
    process.exit(1)
  }
  console.log(`api-doc: the page says what the table does, ${NAMES.length} calls`)
}
