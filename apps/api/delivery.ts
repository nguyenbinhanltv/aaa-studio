// A project that comes whole from another Studio of the same person (docs/planning/project-online.md): what is said of it
// before it comes, its files on their way in, and how it is put in place. It knows neither who sends it nor who allowed it:
// that is deliveries.ts, on the server.
//
// Nothing that is said is believed. The list has a form of its own; each file is counted, hashed and looked at as one that a
// person adds in the browser; the document is read as a save is, and names the same models as the list the person saw.
import { z, ZodError } from 'zod'
import { keeping, register } from './catalog.ts'
import { digest, ensure, Fault, hash, nameOf, objectOf, type Files, type Store, type Tx } from './db.ts'
import { firstSave, readDocument, type Doc } from './editor.ts'
import { openJson } from './json.ts'
import { insertProject, projectInput } from './projects.ts'
import { checkRights, rights, termsOf } from './rights.ts'
import { checkGlb, MODEL_LIMIT, takeFile } from './uploads.ts'

/** The largest document: what a save may bring. */
export const DOCUMENT_LIMIT = 32e6
const words = (most: number) => z.string().trim().min(1).max(most)
const file = { hash: digest, bytes: z.number().int().positive() }
/** The list of what comes. The person reads it and says yes to exactly this. */
const form = z.strictObject({
  format: z.literal(1),
  studio: words(40).describe('The version of the Studio that sends it.'),
  name: words(80).describe('What the project is called there.'),
  document: z.strictObject({ ...file, bytes: file.bytes.max(DOCUMENT_LIMIT) }),
  models: z.array(z.strictObject({ id: z.string().regex(/^local-[a-f0-9-]{36}$/), label: words(120), ...file, bytes: file.bytes.max(MODEL_LIMIT), rights })).max(100),
})
export type Contents = z.infer<typeof form>
export const contents = form
  .refine((c) => new Set(c.models.map((m) => m.id)).size === c.models.length, { path: ['models'], message: 'Two models have the same id' })
  .refine((c) => c.models.every(({ rights: r }) => r.scope !== 'redistributable' || (r.author && r.licence)), { path: ['models'], message: 'A model that may be shared needs its maker and its licence' })
  .refine((c) => !JSON.stringify(c).includes('\\u0000'), { message: 'A name holds a NUL, which the store does not keep' })
  .refine((c) => filesOf(c).size === new Set([c.document, ...c.models].map((f) => f.hash + f.bytes)).size, { path: ['models'], message: 'One file has two sizes' })
export function readContents(input: unknown): Contents {
  // A later form is no mistake of the caller's: this Studio is the older one.
  ensure(!(Number((input as { format?: unknown } | null)?.format) > 1), 'DELIVERY_NEWER')
  return contents.parse(input)
}
/** Each file once, by its SHA-256. */
export function filesOf(c: Pick<Contents, 'document' | 'models'>) {
  const all = new Map<string, { bytes: number; model: boolean }>([[c.document.hash, { bytes: c.document.bytes, model: false }]])
  for (const m of c.models) if (!all.has(m.hash)) all.set(m.hash, { bytes: m.bytes, model: true })
  return all
}
export const bytesOf = (c: Contents) => [...filesOf(c).values()].reduce((sum, f) => sum + f.bytes, 0)

/** The document as it came stands beside the project's objects, and stays: the next delivery compares with it. */
const documentOf = (project: string, h: string) => nameOf(project, 'delivered', digest.parse(h) + '.json')
const placeOf = (project: string, h: string, model: boolean) => (model ? objectOf(project, h) : documentOf(project, h))
/** The files of the list that are not here. It looks at this project alone: whether the account has such a file elsewhere, or
 *  somebody else has, is not said. */
export async function missing(files: Files, project: string, c: Contents) {
  const here = new Map((await Promise.all(['objects', 'delivered'].map((f) => files.list(nameOf(project, f))))).flat().map((f) => [f.name, f.bytes]))
  return [...filesOf(c)].filter(([h, f]) => here.get(placeOf(project, h, f.model)) !== f.bytes).map(([h]) => h)
}

/** Whether the document is one this Studio can read, with the models of the list under the same names. */
function read(json: Buffer, c: Contents): Doc {
  let doc: Doc
  try {
    doc = readDocument(openJson(json))
  } catch (e) {
    if (e instanceof ZodError || e instanceof SyntaxError || e instanceof Fault) throw new Fault('DELIVERY_NEWER')
    throw e
  }
  const said = new Map(c.models.map((m) => [m.id, m.label]))
  ensure(doc.models.length === said.size && doc.models.every((m) => said.get(m.id) === m.label.trim()) && new Set(doc.models.map((m) => m.id)).size === said.size, 'DELIVERY_MISMATCH')
  return doc
}
/** One file of the list, as it comes. Another one than was said is not kept. */
export async function takeListed(files: Files, project: string, c: Contents, h: string, parts: AsyncIterable<Buffer>, length?: string) {
  const f = filesOf(c).get(h)
  ensure(f, 'DELIVERY_UNLISTED')
  const shared = f.model && c.models.some((m) => m.hash === h && m.rights.scope === 'redistributable')
  await takeFile(files, parts, {
    most: f.model ? MODEL_LIMIT : DOCUMENT_LIMIT, length, expected: { hash: h, bytes: f.bytes }, to: (hash) => placeOf(project, hash, f.model),
    async check(size, part) {
      if (!f.model) return read(await part(0, size), c)
      const glb = await checkGlb(size, part)
      ensure(!shared || !termsOf(glb).forbids, 'RIGHTS_FORBIDDEN')
    },
  })
}

export interface Arrived {
  project: string
  name: string
  contents: Contents
  /** The program that brings it, as the person knows it, and the delivery's id: the project's history says both. */
  by: string
  delivery: string
}
/** A new project out of what came: all of it at once, or nothing. `ends`: what else belongs to the same moment; when it says
 *  that this was done before, its revision is the answer. */
export async function putInPlace(s: Store, { project, name, contents: c, by, delivery }: Arrived, ends: { before(t: Tx): Promise<number | undefined>; after(t: Tx, revision: number): Promise<void> }) {
  const json = await s.files.get(documentOf(project, c.document.hash))
  ensure(hash(json) === c.document.hash, 'CHECKSUM_FAILED')
  const doc = read(json, c), files = new Map(c.models.map((m) => [m.id, m]))
  // Looked at before the transaction, which would wait for every one of them: a file never changes.
  for (const m of c.models) await checkRights(s, project, m.rights, m.hash)
  return keeping(s, project, async (t, keep) => {
    const was = await ends.before(t)
    if (was) return was
    ensure(!(await t.get('select 1 from projects where id=?', project)), 'PROJECT_CONFLICT')
    await insertProject(t, projectInput.parse({ name }), project)
    const revision = await firstSave(t, keep, project, await register(t, project), doc, files, { by, action: 'deliver', delivery })
    await t.audit(project, 'created', project, { by, delivery })
    await ends.after(t, revision)
    return revision
  })
}
