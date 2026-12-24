// The description of the API in OpenAPI 3.1, written from the table (index.ts). The local API answers it at
// /studio-api/v1/openapi.json, and the part of one group (GROUPS) at /studio-api/v1/openapi/<group>.json; from it
// tools/studio/api-doc.mjs writes docs/reference/http-api.md and the pages beside it. A hosted Studio has one of its personal
// API at /api/v1/openapi.json, in the same parts: the rows marked `remote`, with the keys and refusals they have there.
import { z } from 'zod'
import { ensure } from '../db.ts'
import { refusalOf, workshopRefusal, type Code } from '../faults.ts'
import { AGENT, GROUPS, NAMES, ROUTES, errorsOf, isBytes, isWorkshop, type Bytes, type GroupId, type Route, type RouteName } from './index.ts'

export type Json = Record<string, any>
const LOCAL_API = { url: 'http://127.0.0.1:47831', description: 'The local API (npm run local)' }
const STUDIO = { url: 'http://localhost:5173', description: 'The Studio\'s own server (npm run dev)' }

/** A schema in JSON Schema; the shapes that have a name go to `shapes`, and the schema points at them. */
function schemaOf(form: z.ZodType, io: 'input' | 'output', shapes: Json): Json {
  const { $schema, $defs = {}, ...schema } = z.toJSONSchema(form, {
    io,
    unrepresentable: 'any',
    // Every whole number ends there, so it says nothing.
    override: ({ jsonSchema: j }) => void (j.maximum === Number.MAX_SAFE_INTEGER && delete j.maximum),
  }) as Json
  const point = (v: any): any =>
    Array.isArray(v) ? v.map(point) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === '$ref' ? String(x).replace('#/$defs/', '#/components/schemas/') : point(x)])) : v
  for (const [name, def] of Object.entries($defs)) {
    const shape = point(def)
    if (shapes[name] && JSON.stringify(shapes[name]) !== JSON.stringify(shape)) throw Error(`the shape ${name} is not the same everywhere`)
    shapes[name] = shape
  }
  return point(schema)
}
const content = (what: z.ZodType | Bytes, io: 'input' | 'output', shapes: Json, example: unknown) =>
  isBytes(what)
    ? { [what.type]: { schema: { type: 'string', format: 'binary', description: what.is } } }
    : { 'application/json': { schema: schemaOf(what, io, shapes), ...(example !== undefined && { example }) } }

const text = (description: string) => ({ type: 'string', description })
const ERRORS: Json = {
  Refusal: {
    type: 'object',
    description: 'A call that was refused.',
    required: ['code', 'message', 'hint'],
    properties: {
      code: text('What a program looks at. It keeps its name.'),
      message: text('What happened.'),
      hint: text('What to do.'),
      requestId: text('From the local API: the number of the call.'),
      retryable: { type: 'boolean', description: 'From the local API: the same call may go well in a moment.' },
      fieldErrors: { type: 'array', description: 'From the local API: the paths of the fields that are wrong.', items: { type: 'array', items: {} } },
    },
  },
  WorkshopRefusal: {
    type: 'object',
    description: 'A call the workshop refused.',
    required: ['error'],
    properties: { error: { type: 'object', required: ['code', 'message', 'hint'], properties: { code: text('What a program looks at.'), message: text('What happened, in the language of the workshop\'s settings.'), hint: text('What to do.') } } },
  },
  ToolRefusal: { type: 'object', description: 'A call one of the Studio\'s tools refused.', properties: { error: text('What happened.') } },
}

/** What a row may be refused with, by status: the codes, which "x-refusals" explains, or a tool's sentence. */
function refusals(rows: Route[], codes: Json, remote: boolean): Json {
  const by = new Map<number, Set<string>>()
  const say = (status: number, what: string) => by.set(status, (by.get(status) ?? new Set()).add(what))
  for (const r of rows) {
    for (const { code, status } of errorsOf(r, remote)) {
      codes[code] = workshopRefusal(code) ?? refusalOf(code as Code)
      say(status, code)
    }
    for (const [status, what] of Object.entries(r.says ?? {})) say(+status, what)
  }
  const forms = [...new Set(rows.flatMap((r) => [isWorkshop(r) && !remote ? 'WorkshopRefusal' : 'Refusal', ...(r.says ? ['ToolRefusal'] : [])]))].map((n) => ({ $ref: '#/components/schemas/' + n }))
  const schema = forms.length > 1 ? { anyOf: forms } : forms[0]
  return Object.fromEntries([...by].sort(([a], [b]) => a - b).map(([status, what]) => [status, { description: [...what].join(' · '), content: { 'application/json': { schema } } }]))
}

/** One address and method. Several rows share it only where "action" in the body says which is meant. */
function operation(names: RouteName[], servers: Json[], on: 'api' | 'studio' | 'remote', shapes: Json, codes: Json): Json {
  const onStudio = on === 'studio', remote = on === 'remote'
  const rows = names.map((n) => ROUTES[n])
  const [r] = rows
  const parameters: Json[] = []
  const project = r.api?.includes('{project}') || r.studio?.includes('{project}')
  if (project) parameters.push({ name: 'project', in: 'path', required: true, description: 'The id of the project.', schema: { type: 'string' } })
  for (const [place, forms] of [['path', r.params], ['query', r.query]] as const)
    for (const [name, form] of Object.entries(forms ?? {})) {
      const { description, ...schema } = schemaOf(form, 'input', shapes)
      parameters.push({ name, in: place, required: place === 'path' || !form.safeParse(undefined).success, ...(description && { description }), schema })
    }
  const header = (name: string, description: string, required = true) => parameters.push({ name, in: 'header', required, description, schema: { type: 'string' } })
  if (r.once) header('Idempotency-Key', 'A name of yours for this write: small letters, digits, - and _, at most 64. The same call again gets the first answer again.')
  // A page's EventSource sends no header of its own.
  if (onStudio && r.hosted && !r.says && !isWorkshop(r) && !(isBytes(r.answer) && r.answer.type === 'text/event-stream')) header('X-Studio', '1')
  // A hosted Studio knows the program's name itself.
  for (const [name, what] of Object.entries(r.headers ?? {})) if (!remote || name !== 'X-Studio-By') header(name, what, !/optional$/.test(what))
  const either = (schemas: Json[]) => (schemas.length > 1 ? { anyOf: schemas } : schemas[0])
  const examples = Object.fromEntries(names.map((n) => [n, { summary: ROUTES[n].does, value: ROUTES[n].example.body }]))
  const bodies = rows.flatMap((x) => (x.body && !isBytes(x.body) ? [schemaOf(x.body, 'input', shapes)] : []))
  const several = rows.length > 1
  const answer = several
    ? { 'application/json': { schema: either([...new Map(rows.map((x) => schemaOf(x.answer as z.ZodType, 'output', shapes)).map((x) => [JSON.stringify(x), x])).values()]) } }
    : content(r.answer, 'output', shapes, r.example.answer)
  const good = { description: isBytes(r.answer) ? r.answer.is : 'The answer.', content: answer }
  return {
    operationId: several ? names[0].split('.')[0] + '.command' : names[0],
    tags: [...new Set(rows.map((x) => x.group))],
    summary: several ? 'A command of the working document; "action" in the body says which.' : r.does,
    ...(several ? { description: names.map((n) => `${n}: ${ROUTES[n].does}${ROUTES[n].more ? ' ' + ROUTES[n].more : ''}`).join('\n') } : r.more && { description: r.more }),
    ...(r.instead && { deprecated: true }),
    servers,
    ...(on === 'api' && { security: r.who.includes('anyone') ? [] : [{ session: [] }] }),
    'x-who': remote ? 'a key of the account' : onStudio ? 'the Studio\'s page, or a program of this computer; no key' : r.who,
    'x-agent': remote ? (r.agent === 'look' ? 'look' : 'edit') : several ? Object.fromEntries(names.map((n) => [n, ROUTES[n].agent])) : r.agent,
    ...(parameters.length && { parameters }),
    ...(r.body && { requestBody: { required: true, content: several ? { 'application/json': { schema: { oneOf: bodies, discriminator: { propertyName: 'action' } }, examples } } : content(r.body, 'input', shapes, r.example.body) } }),
    responses: { [r.status ?? 200]: good, ...(r.or === 304 ? { 304: { description: 'Not changed.' } } : r.or && { [r.or]: good }), ...refusals(rows, codes, remote) },
  }
}

const IDS = Object.keys(GROUPS) as GroupId[]
const rowsOf = (hosted: boolean, group?: GroupId) => NAMES.filter((n) => (!hosted || ROUTES[n].remote) && (!group || ROUTES[n].group === GROUPS[group].name))
/** The groups that have a part of the description, with their names; on a hosted Studio those its personal API has calls of. */
export const parts = (hosted = false): Record<string, string> => Object.fromEntries(IDS.filter((g) => rowsOf(hosted, g).length).map((g) => [g, GROUPS[g].name]))

const made = new Map<string, Json>()
/** The whole description, or the part of one group; with the address of a hosted Studio, the one of its personal API. */
export function openapi(site?: string, group?: GroupId): Json {
  const names = rowsOf(!!site, group)
  ensure(names.length, 'NOT_FOUND')
  const key = `${site ?? ''} ${group ?? ''}`
  return made.get(key) ?? made.set(key, described(names, site, group)).get(key)!
}
function described(list: RouteName[], site?: string, group?: GroupId): Json {
  const shapes: Json = site ? { Refusal: ERRORS.Refusal } : { ...ERRORS }
  const paths: Json = {}
  const codes: Json = {}
  const add = (at: string, names: RouteName[], servers: Json[], on: 'api' | 'studio' | 'remote') => ((paths[at] ??= {})[ROUTES[names[0]].method.toLowerCase()] = operation(names, servers, on, shapes, codes))
  if (site) for (const n of list) add(ROUTES[n].api!.replace('/studio-api', '/api'), [n], [{ url: site }], 'remote')
  else for (const kind of ['api', 'studio'] as const) {
    const same = new Map<string, RouteName[]>()
    for (const n of list) {
      const at = ROUTES[n][kind]
      if (at && !(kind === 'studio' && at === ROUTES[n].api)) same.set(ROUTES[n].method + at, [...(same.get(ROUTES[n].method + at) ?? []), n])
    }
    for (const names of same.values()) {
      const r = ROUTES[names[0]]
      add(r[kind]!, names, kind === 'studio' ? [STUDIO] : isWorkshop(r) ? [LOCAL_API, STUDIO] : [LOCAL_API], kind)
    }
  }
  // A part names no shape it does not use.
  if (group) for (const name of Object.keys(ERRORS)) if (!JSON.stringify(paths).includes(`schemas/${name}"`)) delete shapes[name]
  const base = site ? '/api/v1' : '/studio-api/v1'
  const others = Object.entries(parts(!!site)).filter(([g]) => g !== group).map(([g, name]) => `${g} (${name})`).join(', ')
  return {
    openapi: '3.1.0',
    info: {
      title: 'AAA Studio' + (group ? ' · ' + GROUPS[group].name : ''),
      version: '1',
      description: (group ? `Only the calls of "${GROUPS[group].name}": ${GROUPS[group].holds}. The whole description is at ${base}/openapi.json, the other parts at ${base}/openapi/<group>.json: ${others}. ` : `One group of calls alone is at ${base}/openapi/<group>.json: ${others}. `) + (site
        ? 'Your projects on this hosted Studio, for your own programs. What changes something needs three things: you let the program edit (on /programs), the account has Premium, and the project is open to agents (in the Studio, panel Assets). An address of a file in an answer opens in the browser you are signed in with, not with the key. "x-refusals" explains every code.'
        : `The local API of AAA Studio and the addresses of the Studio's own server. Both answer this computer only. The page docs/reference/http-api.md and those beside it say the same for a reader. "x-agent" says what an agent may do with a call: ${Object.entries(AGENT).map(([k, v]) => `${k}: ${v}`).join('; ')}. "x-refusals" explains every code.`),
    },
    servers: [site ? { url: site } : LOCAL_API],
    ...(site && { security: [{ key: [] }] }),
    tags: [...new Set(list.map((n) => ROUTES[n].group))].map((name) => ({ name })),
    paths,
    components: {
      securitySchemes: site ? { key: { type: 'http', scheme: 'bearer', description: `A key made on ${site}/programs. It opens the projects chosen there, for looking or for editing too.` } } : { session: { type: 'http', scheme: 'bearer', description: 'The key in <AAA_HOME>/sessions/<project>/<owner|agent|read|worker>.key. The API writes new ones each time it starts.' } },
      schemas: shapes,
    },
    'x-refusals': Object.fromEntries(Object.entries(codes).sort(([a], [b]) => a.localeCompare(b))),
  }
}
