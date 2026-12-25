// The JSON Schemas of src/schemas/ as tables. The schema is English; schemas-vi.json has each description in Vietnamese,
// by the schema's name and the field's path.
import vietnamese from './schemas-vi.json'

interface Schema {
  type?: string | string[]
  description?: string
  enum?: unknown[]
  const?: unknown
  default?: unknown
  pattern?: string
  format?: string
  minLength?: number
  maxLength?: number
  minimum?: number
  maximum?: number
  minItems?: number
  maxItems?: number
  uniqueItems?: boolean
  required?: string[]
  properties?: Record<string, Schema>
  additionalProperties?: boolean | Schema
  items?: Schema
  $ref?: string
  $defs?: Record<string, Schema>
  oneOf?: Schema[]
  anyOf?: Schema[]
}
export interface Field {
  path: string
  type: string
  required: boolean
  rule: string
  about: string
}
const files = import.meta.glob<Schema>('./schemas/*.schema.json', { eager: true, import: 'default' })
const words = vietnamese as Record<string, Record<string, string>>
type Lang = 'en' | 'vi'

const SAY = {
  en: { string: 'text', number: 'number', integer: 'whole number', boolean: 'true or false', object: 'object', array: 'list', of: 'list of', any: 'any', from: 'at least', to: 'at most', chars: 'characters', items: 'entries', unique: 'no entry twice', matches: 'matches', default: 'default', always: 'always' },
  vi: { string: 'chữ', number: 'số', integer: 'số nguyên', boolean: 'đúng hoặc sai', object: 'đối tượng', array: 'danh sách', of: 'danh sách', any: 'bất kỳ', from: 'ít nhất', to: 'nhiều nhất', chars: 'ký tự', items: 'mục', unique: 'không lặp', matches: 'khớp', default: 'mặc định', always: 'luôn là' },
}

/** The fields of a schema, or of the object at `at` in it (`assets[]`, `perAsset.*`), each deeper object after its field. */
export function fieldsOf(name: string, at = '', lang: Lang = 'en'): Field[] {
  const top = files[`./schemas/${name}.schema.json`]
  if (!top) throw Error(`no schema ${name} in src/schemas`)
  const say = SAY[lang], out: Field[] = []
  const deref = (s: Schema): Schema => (s.$ref ? { ...deref(top.$defs![s.$ref.replace('#/$defs/', '')]), ...(s.description && { description: s.description }) } : s)
  const typeOf = (s: Schema): string => {
    s = deref(s)
    const either = s.oneOf ?? s.anyOf
    if (either) return [...new Set(either.map(typeOf))].join(lang === 'vi' ? ' hoặc ' : ' or ')
    if (s.enum || s.const !== undefined) return say[typeof (s.enum?.[0] ?? s.const) as 'string'] ?? say.any
    const one = (t: string) => (t === 'array' && s.items ? `${say.of} ${typeOf(s.items)}` : t === 'null' ? 'null' : (say[t as 'string'] ?? say.any))
    return s.type ? [s.type].flat().map(one).join(lang === 'vi' ? ' hoặc ' : ' or ') : say.any
  }
  const code = (v: unknown) => '`' + (typeof v === 'string' && v ? v : JSON.stringify(v)) + '`'
  const ruleOf = (s: Schema): string => {
    s = deref(s)
    const each = s.items && deref(s.items)
    const span = (a: number | undefined, b: number | undefined, unit = '') => [a !== undefined && `${say.from} ${a}`, b !== undefined && `${say.to} ${b}`].filter(Boolean).join(', ') + (unit && (a ?? b) !== undefined ? ' ' + unit : '')
    return [
      s.const !== undefined && `${say.always} ${code(s.const)}`,
      s.enum && s.enum.map(code).join(', '),
      each?.enum && each.enum.map(code).join(', '),
      span(s.minLength, s.maxLength, say.chars),
      span(s.minimum, s.maximum),
      span(s.minItems, s.maxItems, say.items),
      s.uniqueItems && say.unique,
      s.pattern && `${say.matches} ${code(s.pattern)}`,
      s.default !== undefined && `${say.default} ${code(s.default)}`,
    ]
      .filter(Boolean)
      .join('; ')
  }
  // An object that several fields share by the same $ref is listed after the first of them; the others name that field.
  const shown = new Set<string>()
  const walk = (s: Schema, path: string) => {
    if (s.$ref) {
      if (shown.has(s.$ref)) return
      shown.add(s.$ref)
    }
    s = deref(s)
    if (s.items) return walk(s.items, path + '[]')
    for (const [key, raw] of Object.entries(s.properties ?? {})) {
      const f = path ? `${path}.${key}` : key, field = deref(raw)
      const about = lang === 'vi' ? words[name]?.[f] : field.description
      if (!about) throw Error(`${name}: ${f} has no description${lang === 'vi' ? ' in src/schemas-vi.json' : ''}`)
      out.push({ path: f, type: typeOf(raw), required: !!s.required?.includes(key), rule: ruleOf(raw), about })
      walk(raw, f)
    }
    if (typeof s.additionalProperties === 'object') walk(s.additionalProperties, path ? path + '.*' : '*')
  }
  walk(top, '')
  const under = out.filter((f) => !at || f.path.startsWith(at + '.')).map((f) => (at ? { ...f, path: f.path.slice(at.length + 1) } : f))
  if (!under.length) throw Error(`${name}: nothing under ${at}`)
  return under
}

export const headsOf = (lang: Lang) => (lang === 'vi' ? ['Trường', 'Kiểu', 'Bắt buộc', 'Ý nghĩa và luật'] : ['Field', 'Type', 'Required', 'Meaning and rule'])
export const yes = (lang: Lang) => (lang === 'vi' ? 'có' : 'yes')

export function tableOf(fields: Field[], lang: Lang): string {
  const cell = (s: string) => s.replaceAll('|', '\\|')
  return [headsOf(lang), ['---', '---', '---', '---'], ...fields.map((f) => ['`' + f.path + '`', f.type, f.required ? yes(lang) : '', cell(f.about + (f.rule ? ` (${f.rule})` : ''))])].map((r) => `| ${r.join(' | ')} |`).join('\n')
}
