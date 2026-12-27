// The reference of the API, written from the one table of its addresses (apps/api/routes), as the description in OpenAPI is
// that the local API answers: docs/reference/http-api.md says which call does what and how to call, and beside it, in
// docs/reference/http-api/, stands a page for each group of calls and one with every refusal.
//   node tools/studio/api-doc.mjs           compare: exit 1 and say where when a page is not what the table says
//   node tools/studio/api-doc.mjs --write   write the pages
// The table names no project. The names in its examples stand for those of the package the tests run on, the one in
// tests/fixtures/projects that has a catalog/examples.json, and the pages print that one's, so an example runs as it stands:
// tests/api-calls.mjs sends each, and runs the script of the first page.
import fs from 'node:fs'
import path from 'node:path'
import { AGENT, GAME, GROUPS, NAMES, ROUTES, addressOf, errorsOf, isBytes, isWorkshop } from '../../apps/api/routes/index.ts'
import { openapi } from '../../apps/api/routes/openapi.ts'

const REFERENCE = path.resolve(import.meta.dirname, '../../docs/reference')
const FIRST = 'http-api.md', REFUSALS = 'http-api/refusals.md'
const api = openapi()
const cell = (s) => s.replaceAll('|', '\\|').replaceAll('\n', ' ')
/** A sentence outside a table; a `<name>` in it would be read as a tag. */
const prose = (s) => s.replace(/`[^`]*`|[\w/-]*(?:<[^>\s]+>[\w/-]*(?:\.\w+)?)+/g, (w) => (w[0] === '`' ? w : '`' + w + '`'))
const anchor = (s) => s.toLowerCase().replace(/[^a-z0-9 -]/g, '').replaceAll(' ', '-')
const FIXTURES = path.resolve(import.meta.dirname, '../../tests/fixtures/projects')
const [EXAMPLES] = fs.globSync('*/catalog/examples.json', { cwd: FIXTURES })
const { names: STANDS } = JSON.parse(fs.readFileSync(path.join(FIXTURES, EXAMPLES), 'utf8'))
/** An example with the names of that project. */
const real = (v) => v === undefined ? v : JSON.parse(Object.entries(STANDS).reduce((s, [name, its]) => s.replace(new RegExp(`(?<![\\w-])${name}(?![\\w-])`, 'g'), JSON.stringify(its).slice(1, -1)), JSON.stringify(v)))
const PROJECT = real(GAME)
const LOCAL_API = 'http://127.0.0.1:47831', STUDIO = 'http://localhost:5173'
const REMOTE = NAMES.filter((n) => ROUTES[n].remote)
const groups = Object.entries(GROUPS).map(([id, g]) => ({ id, ...g, calls: NAMES.filter((n) => ROUTES[n].group === g.name) }))
const pageOf = (name) => groups.find((g) => g.calls.includes(name)).id
const WRITTEN = '<!-- Written by: node tools/studio/api-doc.mjs --write, from apps/api/routes. Change the table, not this page. -->'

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

// ---- An example, as it is sent ------------------------------------------------------------------------------------------
/** JSON on one line where that is short enough to read, else a line for each field. */
function pretty(v, at = '') {
  const short = JSON.stringify(v)
  if (short.length + at.length <= 110 || !v || typeof v !== 'object') return short
  const more = at + '  '
  const inside = Array.isArray(v) ? v.map((x) => more + pretty(x, more)) : Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => `${more}${JSON.stringify(k)}: ${pretty(x, more)}`)
  const [open, end] = Array.isArray(v) ? '[]' : '{}'
  return `${open}\n${inside.join(',\n')}\n${at}${end}`
}
/** The key an example is sent with: the one that may do least. */
const keyOf = (r) => (r.agent === 'look' ? 'read' : r.agent !== 'never' ? 'agent' : r.who.includes('read') ? 'read' : r.who[0])
function request(name) {
  const r = ROUTES[name], example = real(r.example)
  const head = [`${r.method} ${r.api ? LOCAL_API : STUDIO}${addressOf(r.api ?? r.studio, { project: PROJECT, ...example.params }, example.query)}`]
  if (!r.api) head.push('X-Studio: 1')
  else if (!r.who.includes('anyone')) head.push(`Authorization: Bearer <${keyOf(r)}.key>`)
  if (r.once) head.push(`Idempotency-Key: ${name.replaceAll('.', '-')}-1`)
  if (r.headers?.['If-Match']) head.push(`If-Match: "${example.body.base}"`)
  if (r.headers?.['X-Studio-By'] && r.agent === 'edit') head.push('X-Studio-By: my-program')
  if (r.headers?.['X-Filename']) head.push(`X-Filename: ${example.file}`)
  if (r.body) head.push(`Content-Type: ${isBytes(r.body) ? r.body.type : 'application/json'}`)
  return ['```http', ...head, ...(r.body ? ['', example.form ?? (isBytes(r.body) ? `< ${example.file}` : pretty(example.body))] : []), '```']
}

// ---- The first page -----------------------------------------------------------------------------------------------------
const first = [
  '# The API of AAA Studio',
  '',
  WRITTEN,
  '',
  'Every address a program can call. This page says how to call and which call does what. Each group of calls has a page of its own with their addresses, what goes in, what comes out and an example that runs: read this page, then the one of the group you need.',
  '',
  '## How to call',
  '',
  '| Server | Start | Address | A call needs |',
  '|---|---|---|---|',
  `| The local API: everything the store keeps | \`npm run local\` | \`${LOCAL_API}\`, or the port in \`AAA_PORT\` | \`Authorization: Bearer <key>\` |`,
  `| The Studio's own server: the page, and the tools of a project | \`npm run dev\`, \`npm run preview\` | \`${STUDIO}\`, \`http://localhost:4173\` | \`X-Studio: 1\` |`,
  `| A hosted Studio with accounts: the ${REMOTE.length} calls marked **hosted** below | [On a server](../operations/hosted.md#programs) | \`https://<the site>/api/v1\` in place of \`/studio-api/v1\` | \`Authorization: Bearer <key>\`, a key from its page **Programs and keys** |`,
  '',
  'The first two answer this computer only, by its own address, and never a page of another site. The third is one person\'s account, and of it the projects the key is for; over its limit it answers 429 with the seconds to wait in `Retry-After`.',
  '',
  '**Keys on your computer** are files in `<AAA_HOME>/sessions/<project>/`. `<AAA_HOME>` is the variable `AAA_HOME`, else `AAAStudio/local` in your home folder (on Windows in `%LOCALAPPDATA%`). The local API writes new keys each time it starts. A key opens one project. Never show a key or put it in an address.',
  '',
  '| Key | What it opens |',
  '|---|---|',
  '| `read.key` | Looking |',
  '| `agent.key` | Looking, and the changes an agent may make |',
  '| `owner.key` | What the user does. An agent never uses it |',
  '| `worker.key` | Only doing jobs |',
  '| `<AAA_HOME>/sessions/create.key` | Only making a project |',
  '',
  '- **JSON.** A body is JSON with exactly `Content-Type: application/json`, at most 32 MB, unless a call says otherwise.',
  '- **Writing once.** Where an example has `Idempotency-Key`, the call needs one: a name of yours for this write, of small letters, digits, `-` and `_`. The same call again gets the first answer again; the same name for something else is refused with `KEY_CONFLICT`.',
  '- **A refusal** has a status, a `code` that keeps its name, a `message` that says what happened and a `hint` that says what to do. The workshop of characters puts the three under `error`; the Studio\'s tools give one sentence, `{"error": "…"}`. The answer says enough to go on; [all codes](http-api/refusals.md) are for a program that treats some of them.',
  '',
  '**What an agent may do** is said of each call:',
  '',
  ...Object.entries(AGENT).map(([k, v]) => `- **${k}**: ${v}.`),
  '',
  '## A script that works',
  '',
  `It looks into a project, then tries a change without making it. Put the id of yours in place of \`${PROJECT}\`: it stands in the address of its page, after \`?project=\`. Save the script in a file that ends in \`.mjs\`, start the local API and run it with \`node\`.`,
  '',
  '```js',
  "import { readFileSync } from 'node:fs'",
  "import { homedir } from 'node:os'",
  "import { join } from 'node:path'",
  '',
  `const project = '${PROJECT}'`,
  "const home = process.env.AAA_HOME || join(process.env.LOCALAPPDATA || homedir(), 'AAAStudio', 'local')",
  'const api = `http://127.0.0.1:${process.env.AAA_PORT || 47831}/studio-api/v1/projects/${project}/`',
  "const key = (name) => readFileSync(join(home, 'sessions', project, name + '.key'), 'utf8')",
  '',
  'async function call(method, address, { key: which = \'read\', body, headers } = {}) {',
  '  const answer = await fetch(api + address, {',
  '    method,',
  "    headers: { Authorization: 'Bearer ' + key(which), ...(body && { 'Content-Type': 'application/json' }), ...headers },",
  '    body: body && JSON.stringify(body),',
  '  })',
  '  const said = await answer.json()',
  '  if (!answer.ok) throw Error(`${answer.status} ${said.code}: ${said.message} ${said.hint}`)',
  '  return said',
  '}',
  '',
  "const { items } = await call('GET', 'contents?only=items')",
  "for (const { id, name, clips } of items) console.log(id, name, clips.length + ' clips')",
  '',
  "const { agents } = await call('GET', 'settings')",
  "if (agents === 'look') console.log('Only the user lets agents change this project: in the Studio, panel Assets, \"Agents: May edit\".')",
  'else {',
  "  const body = { try: true, changes: [{ change: 'note', text: 'Written by a script' }] }",
  "  const headers = { 'Idempotency-Key': 'note-' + Date.now(), 'X-Studio-By': 'my-program' }",
  "  console.log((await call('POST', 'changes', { key: 'agent', body, headers })).changes)",
  '}',
  '```',
  '',
  '## The same for a program',
  '',
  `The local API gives all of this in OpenAPI 3.1, by group: \`${LOCAL_API}/studio-api/v1/openapi/<group>.json\`, where the group is the name of its page below without \`.md\`. Everything in one file, several hundred KB, is at \`/studio-api/v1/openapi.json\`. A hosted Studio has the same two addresses under \`/api/v1\`, with the calls it takes. None of them needs a key on your computer.`,
  '',
  '## Which call does what',
  '',
  `An example is a request as it is sent. \`<read.key>\` stands for what is in that file, and a body that is only \`<\` and a name for what is in a file of yours. The effects in the examples come with the Studio. The project \`${PROJECT}\` and what it contains are those of the Studio's own tests (\`tests/fixtures/projects/${PROJECT}\`): put the id of yours there, and the ids that \`contents\` says. An id of something you make is in the answer that made it.`,
  '',
]
for (const { id, name, calls } of groups) {
  first.push(`### [${name}](http-api/${id}.md)`, '', '| Call | Agent | What it is for |', '|---|---|---|')
  for (const n of calls) {
    const r = ROUTES[n]
    first.push(`| ${n} | ${r.agent}${r.remote ? ', hosted' : ''} | ${cell(prose(r.does))}${r.instead ? ` Old: use ${r.instead}.` : ''} |`)
  }
  first.push('')
}

// ---- A page for each group ------------------------------------------------------------------------------------------------
/** Refusals that say nothing about one call: they are explained once, at the top of the list of codes. */
const COMMON = new Set(['BAD_ORIGIN', 'INTERNAL', 'UNAUTHORIZED', 'NOT_FOUND', 'FORBIDDEN', 'BAD_TYPE', 'BODY_LIMIT', 'BAD_INPUT', 'BUSY', 'DISK_FULL', 'STORE_UNAVAILABLE', 'WRITER_BUSY', 'not_found', 'forbidden', 'internal', 'bad_request', 'too_large', 'busy', 'BAD_PROJECT_ID', 'PROJECT_NOT_FOUND', 'PROJECT_UNSUPPORTED', 'PROJECT_INVALID', 'PROJECT_NOT_AUTHORIZED', 'PROJECT_NOT_OPEN_IN_API', 'NOT_EDITABLE', 'CAPABILITY_MISSING', 'project_not_open_in_api', 'bad_project_id', 'project_not_found', 'project_unsupported', 'project_invalid', 'project_not_authorized'])
const at = (r, address) => `\`${r.method} ${address}\``
function each(name) {
  const r = ROUTES[name], { op, body, answer } = described(name)
  const keys = r.who.filter((w) => w !== 'anyone')
  const out = [`## ${name}`, '', prose(r.does + (r.more ? ' ' + r.more : '')), '']
  if (r.instead) out.push(`An old address: use [${r.instead}](${pageOf(r.instead) === pageOf(name) ? '' : pageOf(r.instead) + '.md'}#${anchor(r.instead)}).`, '')
  if (r.api) out.push(`- ${at(r, r.api)}, ${keys.length ? 'with the key ' + keys.map((w) => `\`${w}\``).join(' or ') : 'without a key'}`)
  if (r.studio) out.push(`- ${r.api ? 'On the Studio\'s own server: ' : ''}${isWorkshop(r) ? 'the same address' : at(r, r.studio) + (r.api ? '' : ', on the Studio\'s own server')}`)
  if (r.remote) out.push(`- On a hosted Studio: ${at(r, r.api.replace('/studio-api', '/api'))}`)
  if (r.old) out.push(`- Also at \`${r.old}\`, for the package marked "legacy"`)
  out.push(`- An agent: ${r.agent}`)
  for (const p of (op.parameters ?? []).filter((p) => p.name !== 'project' && p.name !== 'Idempotency-Key' && !(p.name === 'X-Studio' && !r.headers?.['X-Studio'])))
    out.push(`- ${{ path: 'Path', query: 'Query', header: 'Header' }[p.in]} \`${p.name}\`${p.required ? '' : ' (may be left out)'}: ${[p.description && prose(p.description.replace(/; optional$/, '')), p.in === 'header' ? '' : `\`${line(p.schema)}\``].filter(Boolean).join(' ')}`)
  if (isBytes(r.body)) out.push(`- Send ${prose(r.body.is)}`)
  else if (body) out.push(`- Send \`${line(body)}\``, ...words(body))
  if (isBytes(r.answer)) out.push(`- Get ${r.answer.is}`)
  else {
    const one = answer ?? shapeOf(r)
    out.push(`- Get${r.status ? ` (${r.status}${r.or ? ', or ' + r.or : ''})` : ''} \`${line(one)}\``, ...words(one))
  }
  const own = errorsOf(r).filter((e) => !COMMON.has(e.code))
  if (own.length) out.push(`- Refused with ${own.map((e) => `\`${e.code}\``).join(', ')}`)
  for (const [status, what] of Object.entries(r.says ?? {}).filter(([s]) => s !== '500')) out.push(`- Refused with ${status}: ${prose(what)}`)
  out.push('', ...request(name), '')
  if (r.example.answer !== undefined) out.push('```json', pretty(real(r.example.answer)), '```', '')
  return out
}
/** The shapes a group's calls name, and those these name. */
function shapesOf(calls) {
  const used = new Set()
  const look = (v) => {
    for (const [, name] of JSON.stringify(v ?? null).matchAll(/"\$ref":"#\/components\/schemas\/(\w+)"/g)) if (!used.has(name)) used.add(name), look(api.components.schemas[name])
  }
  for (const n of calls) {
    const { op, body, answer } = described(n)
    look([op.parameters, body, isBytes(ROUTES[n].answer) ? null : answer ?? shapeOf(ROUTES[n])])
  }
  return [...used].sort((a, b) => a.localeCompare(b))
}
function group({ id, name, calls }) {
  const out = [`# ${name}`, '', WRITTEN, '', `A part of [the API](../http-api.md), which says where the keys are and how to call. For a program: \`${LOCAL_API}/studio-api/v1/openapi/${id}.json\`.`, '']
  for (const n of calls) out.push(...each(n))
  const shapes = shapesOf(calls)
  if (shapes.length) out.push('## Shapes', '')
  for (const n of shapes) out.push(`- **${n}**${api.components.schemas[n].description ? `: ${api.components.schemas[n].description}` : ''} \`${line(api.components.schemas[n])}\``, ...words(api.components.schemas[n]))
  out.push('', 'A `?` marks a field that may be left out, `…` a shape that may hold more, `sha256` 64 small hexadecimal digits, and `id` 1 to 64 small letters, digits, `-` and `_`, starting with a letter or a digit. What a code means: [Refusals](refusals.md).', '')
  return out
}

// ---- The refusals -------------------------------------------------------------------------------------------------------
const refusals = ['# Refusals of the API', '', WRITTEN, '', 'Any call of [the API](../http-api.md) may be refused because of who asks and how (`BAD_ORIGIN`, `UNAUTHORIZED`, `FORBIDDEN`, `BAD_TYPE`, `BAD_INPUT`, `BODY_LIMIT`), because what it names is not there (`NOT_FOUND`, `PROJECT_…`), or because of this computer (`BUSY`, `WRITER_BUSY`, `STORE_UNAVAILABLE`, `DISK_FULL`, `INTERNAL`). Only those of its own stand with a call on the page of its group. The workshop of characters writes its codes in small letters.', '', '| Code | Status | What happened | What to do |', '|---|---|---|---|']
for (const [code, { status, message, hint }] of Object.entries(api['x-refusals'])) refusals.push(`| \`${code}\` | ${status} | ${cell(prose(message))} | ${cell(prose(hint))} |`)
refusals.push('')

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

// ---- Write, or compare ----------------------------------------------------------------------------------------------------
const pages = { [FIRST]: first, ...Object.fromEntries(groups.map((g) => [`http-api/${g.id}.md`, group(g)])), [REFUSALS]: refusals }
const folder = path.join(REFERENCE, 'http-api')
/** A page of a group that is no more. */
const extra = fs.existsSync(folder) ? fs.readdirSync(folder).map((f) => 'http-api/' + f).filter((f) => !pages[f]) : []
if (process.argv.includes('--write')) {
  fs.mkdirSync(folder, { recursive: true })
  for (const f of extra) fs.rmSync(path.join(REFERENCE, f))
  for (const [f, lines] of Object.entries(pages)) fs.writeFileSync(path.join(REFERENCE, f), lines.join('\n'))
  console.log(`api-doc: ${NAMES.length} calls written to docs/reference/${FIRST} and ${groups.length + 1} pages beside it`)
} else {
  const wrong = extra.map((f) => `docs/reference/${f} belongs to no group`)
  for (const [f, lines] of Object.entries(pages)) {
    const file = path.join(REFERENCE, f)
    const is = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n').split('\n') : []
    const should = lines.join('\n').split('\n')
    const i = [...should, undefined].findIndex((l, i) => l !== is[i])
    if (i >= 0) wrong.push(`docs/reference/${f} is not what apps/api/routes says, from line ${i + 1}:\n  page:  ${is[i] ?? '(ends)'}\n  table: ${should[i] ?? '(ends)'}`)
  }
  if (wrong.length) {
    console.error(`api-doc: ${wrong.join('\n')}\nRun: node tools/studio/api-doc.mjs --write`)
    process.exit(1)
  }
  console.log(`api-doc: ${Object.keys(pages).length} pages say what the table does, ${NAMES.length} calls`)
}
