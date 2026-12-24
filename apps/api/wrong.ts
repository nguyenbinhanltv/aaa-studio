// What a caller is told whose arguments have another form than wanted: which name or value it is, what to send in its place,
// and an example. The tools of apps/mcp and the addresses of the API say it from here, so a wrong name reads the same
// wherever it was sent. A name nobody knows is refused and never dropped: a caller that is not told believes it was heard.
//
// No dependency, not even Node's, as faults.ts. A form is JSON Schema (what zod writes of one), an issue is zod's.
export interface Form {
  type?: string | string[]
  properties?: Record<string, Form>
  additionalProperties?: boolean | Form
  required?: string[]
  items?: Form
  prefixItems?: Form[]
  anyOf?: Form[]
  oneOf?: Form[]
  enum?: unknown[]
  const?: unknown
}
export interface Issue {
  code?: string
  path: PropertyKey[]
  message: string
  /** Of `unrecognized_keys`. */
  keys?: string[]
  /** Of `invalid_union`: what each of its forms says. */
  errors?: Issue[][]
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const either = (form?: Form) => form?.anyOf ?? form?.oneOf
/** Of several forms the ones this value means: those whose fixed words it has, such as "change": "level". */
function meant(form: Form | undefined, value: unknown): Form[] {
  const all = either(form)
  if (!all) return form ? [form] : []
  const some = all.flatMap((f) => meant(f, value))
  if (!isObject(value)) return some.filter((f) => (Array.isArray(value) ? f.items : !f.properties && !f.items))
  const objects = some.filter((f) => f.properties || f.additionalProperties)
  const fixed = objects.filter((f) => Object.entries(f.properties ?? {}).every(([k, p]) => p.const === undefined || p.const === value[k]))
  return fixed.length ? fixed : objects
}
/** The form at a place inside, and the value there. */
function reach(form: Form | undefined, value: unknown, path: PropertyKey[]) {
  let at = form
  for (const key of path) {
    const inside = meant(at, value).map((f) => (Array.isArray(value) ? f.items : Object.hasOwn(f.properties ?? {}, key) ? f.properties![key as string] : isObject(f.additionalProperties) ? (f.additionalProperties as Form) : undefined)).filter((f) => f !== undefined)
    at = inside.length > 1 ? { anyOf: inside } : inside[0]
    value = (value as Record<PropertyKey, unknown> | undefined)?.[key]
  }
  return { form: at, value }
}

/** The names a value has and its form does not, at any depth. What the form leaves open (a value of any kind, a list by
 *  names of the caller's own) has none. */
export function strays(form: Form | undefined, value: unknown, path: PropertyKey[] = []): Issue[] {
  if (Array.isArray(value)) return value.flatMap((v, i) => strays(reach(form, value, [i]).form, v, [...path, i]))
  if (!isObject(value)) return []
  const forms = meant(form, value)
  if (!forms.length) return []
  const open = forms.some((f) => !f.properties || (f.additionalProperties !== undefined && f.additionalProperties !== false))
  const keys = open ? [] : Object.keys(value).filter((k) => !forms.some((f) => Object.hasOwn(f.properties!, k)))
  return [
    ...(keys.length ? [{ code: 'unrecognized_keys', path, keys, message: 'Unrecognized' }] : []),
    ...Object.keys(value).flatMap((k) => (keys.includes(k) ? [] : strays(reach(form, value, [k]).form, value[k], [...path, k]))),
  ]
}

/** Names that programs take for one another. */
const SAME = [
  'words query q search text keyword term',
  'list what kind type category of',
  'camera view angle shot side from',
  'ground background backdrop bg',
  'frame time start at t',
  'step tick',
  'clip animation motion anim',
  'item character target subject model asset',
  'try dryrun simulate preview test',
  'scale size',
  'level volume gain value',
  'text message comment content body',
  'page document doc path file',
  'heading section',
  'status state filter',
  'revision change version',
  'placed placement instance',
].map((line) => line.split(' '))
/** Of these the lines whose names mean the same and nothing measured: "time" for "frame" or "size" for "scale" would be heard
 *  as another number than was meant. */
const ALIKE = SAME.filter((line) => ['words', 'list', 'camera', 'ground', 'item', 'clip', 'page', 'heading'].includes(line[0]))
const plain = (name: string) => name.toLowerCase().replace(/[^a-z]/g, '').replace(/(?<=..)(id|name)$/, '').replace(/(?<=...)s$/, '')
/** How many letters part two words. */
function apart(a: string, b: string) {
  let row = [...b, ''].map((_, i) => i)
  for (let i = 1; i <= a.length; i++) row = row.reduce<number[]>((now, _, j) => [...now, j ? Math.min(row[j] + 1, now[j - 1] + 1, row[j - 1] + +(a[i - 1] !== b[j - 1])) : i], [])
  return row[b.length]
}
/** The name that was meant by one there is not, if that can be told. `missing`: those that have to be there and are not. */
export function closest(name: string, names: string[], missing: string[] = []) {
  const all = [...missing, ...names.filter((n) => !missing.includes(n))], n = plain(name)
  const like = (is: (k: string) => boolean) => all.find((k) => is(plain(k)))
  return (
    like((k) => k === n) ??
    like((k) => SAME.some((s) => s.includes(n) && s.includes(k))) ??
    like((k) => k.length > 3 && apart(k, n) <= (k.length > 5 ? 2 : 1)) ??
    like((k) => k.length > 3 && n.includes(k)) ??
    (missing.length === 1 ? missing[0] : undefined)
  )
}

/** What was meant by arguments that only look: a name the form does not have is read as the one it stands for, where just one
 *  fits and is free, such as "query" for "words". Every other stays as it was sent, and is refused. */
export function heard(form: Form, given: unknown): unknown {
  if (!isObject(given) || !form.properties) return given
  const names = Object.keys(form.properties), strange = Object.keys(given).filter((k) => !names.includes(k))
  const right = strange.map((k) => names.filter((n) => ALIKE.some((line) => line.includes(plain(k)) && line.includes(n))))
  return Object.fromEntries(
    Object.entries(given).map(([k, v]) => {
      const fits = right[strange.indexOf(k)] ?? []
      return [fits.length === 1 && !Object.hasOwn(given, fits[0]) && right.filter((r) => r.includes(fits[0])).length === 1 ? fits[0] : k, v]
    }),
  )
}

const list = (all: string[], last = 'and') => (all.length > 1 ? all.slice(0, -1).join(', ') + ` ${last} ` + all.at(-1) : (all[0] ?? 'nothing'))
const short = (v: unknown) => {
  const s = JSON.stringify(v) ?? 'nothing'
  return s.length > 60 ? s.slice(0, 57) + '…' : s
}
/** The values a form takes, when they are few and fixed. */
const values = (form?: Form): unknown[] | undefined => form?.enum ?? (form?.const !== undefined ? [form.const] : either(form)?.every((f) => values(f) || f.type === 'null') ? either(form)!.flatMap((f) => values(f) ?? [null]) : undefined)
const KINDS: Record<string, string> = { string: 'text', number: 'a number', integer: 'a whole number', boolean: 'true or false', array: 'a list', object: 'an object', null: 'null' }
const wanted = (form?: Form): string => {
  const fixed = values(form)
  if (fixed) return list(fixed.map((v) => (typeof v === 'string' ? v : JSON.stringify(v))), 'or')
  const kinds = [...new Set((either(form) ?? (form ? [form] : [])).flatMap((f) => (either(f) || values(f) ? [wanted(f)] : [f.type ?? []].flat().map((t) => KINDS[t]))))]
  return list(kinds, 'or')
}
const is = (v: unknown) => (v === undefined ? 'missing' : v === null ? 'null' : Array.isArray(v) ? 'a list' : isObject(v) ? 'an object' : typeof v === 'string' ? `the text ${short(v)}` : String(v))
const called = (path: PropertyKey[]) => `"${path.map(String).join('.')}"`

/** One wrong place in words; none for what another issue says already. */
function told(issue: Issue, form: Form | undefined, given: unknown, all: Issue[]): string[] {
  const here = reach(form, given, issue.path)
  if (issue.code === 'invalid_union' && issue.errors?.length) {
    // The form that fits best is the one that was meant.
    const best = issue.errors.toSorted((a, b) => a.length - b.length || (b[0]?.path.length ?? 0) - (a[0]?.path.length ?? 0))[0].map((e) => ({ ...e, path: [...issue.path, ...e.path] }))
    if (best.some((e) => e.path.length > issue.path.length || e.code === 'unrecognized_keys')) return best.flatMap((e) => told(e, form, given, best))
  }
  if (issue.code === 'unrecognized_keys') {
    const forms = meant(here.form, here.value), names = [...new Set(forms.flatMap((f) => Object.keys(f.properties ?? {})))]
    const free = names.filter((n) => !isObject(here.value) || !Object.hasOwn(here.value, n))
    const missing = free.filter((n) => forms.every((f) => f.required?.includes(n)))
    const inside = issue.path.length ? ` in ${called(issue.path)}` : ''
    return (issue.keys ?? []).map((key) => {
      const right = closest(key, free, missing), takes = right && values(reach(here.form, here.value, [right]).form)
      return right ? `There is no "${key}"${inside}: the name is "${right}"${takes ? ` (${wanted({ enum: takes })})` : ''}.` : `There is no "${key}"${inside}: ${names.length ? `it takes ${list(names)}` : 'it takes nothing'}.`
    })
  }
  if (here.value === undefined && issue.path.length) {
    const [name, over] = [String(issue.path.at(-1)), issue.path.slice(0, -1)]
    // Said already, with the name that was sent for it.
    const taken = all.some((i) => i.code === 'unrecognized_keys' && i.path.join() === over.join() && told(i, form, given, []).some((s) => s.includes(`the name is "${name}"`)))
    const takes = wanted(here.form)
    return taken ? [] : [`${called(issue.path)} is missing${takes === 'nothing' ? '' : ` (${takes})`}.`]
  }
  const place = issue.path.length ? called(issue.path) : 'What was sent'
  const takes = wanted(here.form)
  // A list of a fixed length, such as the three colours of an effect.
  const each = [here.form, ...(either(here.form) ?? [])].find((f) => f?.prefixItems)?.prefixItems
  if (each && Array.isArray(here.value) && here.value.length !== each.length) return [`${place} has ${here.value.length}: it takes ${each.length}.`]
  if (['invalid_type', 'invalid_value', 'invalid_union'].includes(issue.code ?? '') && takes !== 'nothing') return [`${place} is ${is(here.value)}: it has to be ${takes}.`]
  return [`${place}: ${issue.message.replace(/\.?$/, '.')}`]
}

/** What is wrong with `given`, in sentences; `example`: one that is right. */
export function wrong(issues: Issue[], form: Form | undefined, given: unknown, example?: unknown) {
  const all = [...new Set(issues.toSorted((a, b) => +(b.code === 'unrecognized_keys') - +(a.code === 'unrecognized_keys')).flatMap((i) => told(i, form, given, issues)))]
  const said = all.slice(0, 4).join(' ') + (all.length > 4 ? ` And ${all.length - 4} more.` : '')
  const right = example === undefined ? '' : JSON.stringify(example)
  return said + (right && right.length <= 500 ? ` Example: ${right}` : '')
}
