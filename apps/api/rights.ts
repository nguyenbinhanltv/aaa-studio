// What a saved model may be used for, and who made it (docs/planning/model-library.md, M3). A record belongs to one
// version of the model: changing it makes a new version with the same file (editor.ts), so the list of versions says when
// it changed. A new file starts at "private" whatever its own terms say; those only fill in the maker and the licence.
// A motion file has the same record, beside its name (motions.ts).
import { z } from 'zod'
import { ensure, fingerprint, objectOf, type Tx } from './db.ts'
import { inspect } from './catalog.ts'
import { openJson } from './json.ts'

export const SCOPES = ['private', 'local-test', 'redistributable'] as const
const text = z.string().trim().max(300)
export const rights = z.object({ scope: z.enum(SCOPES), author: text, source: text, licence: text }).strict()
export type Rights = z.infer<typeof rights>
/** Of a file of which nobody said anything: it is only for here. */
export const UNSAID: Rights = { scope: 'private', author: '', source: '', licence: '' }
/** What the file says of itself. `forbids`: it may not be passed on. */
export interface Terms {
  author: string
  source: string
  licence: string
  forbids: boolean
}

/** The JSON of a stored GLB, read without the rest of the file; null when it is not one. */
export async function gltfHead(s: Tx, project: string, hash: string): Promise<Record<string, any> | null> {
  const file = objectOf(project, hash)
  const head = await s.files.part(file, 0, 20)
  try {
    return openJson(await s.files.part(file, 20, head.readUInt32LE(12))) as Record<string, any>
  } catch {
    return null
  }
}

const line = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 300) : '')
/** What the workshop writes for a maker nobody has named yet (packages/avatar/sample-vrm.mjs, review-vrm.mjs). */
const UNNAMED = '__CHARAKIT_REVIEW__'
/** The licences of VRM 0.x by their names in the file. "Other" names none: its address is the licence. */
const VRM0: Record<string, string> = {
  Redistribution_Prohibited: 'Redistribution prohibited',
  CC0: 'CC0',
  CC_BY: 'CC BY',
  CC_BY_NC: 'CC BY-NC',
  CC_BY_SA: 'CC BY-SA',
  CC_BY_NC_SA: 'CC BY-NC-SA',
  CC_BY_ND: 'CC BY-ND',
  CC_BY_NC_ND: 'CC BY-NC-ND',
}
/** The terms a VRM carries; a plain GLB has only its copyright line, and forbids nothing. */
export function termsOf(doc: Record<string, any> | null): Terms {
  const one = doc?.extensions?.VRMC_vrm?.meta,
    zero = doc?.extensions?.VRM?.meta
  if (one)
    return {
      author: line(Array.isArray(one.authors) ? one.authors.filter((a: unknown) => typeof a === 'string' && a.trim() !== UNNAMED).join(', ') : ''),
      source: line(Array.isArray(one.references) ? one.references[0] : ''),
      licence: line(one.otherLicenseUrl) || line(one.licenseUrl),
      // The format's own default: not said is not allowed.
      forbids: one.allowRedistribution !== true,
    }
  if (zero)
    return {
      author: line(zero.author),
      source: line(zero.reference),
      licence: VRM0[zero.licenseName] ?? line(zero.otherLicenseUrl),
      forbids: zero.licenseName === 'Redistribution_Prohibited',
    }
  return { author: line(doc?.asset?.copyright), source: '', licence: '', forbids: false }
}
/** By the file's hash: a file never changes. */
const read = new Map<string, Terms>()
export async function fileTerms(s: Tx, project: string, hash: string): Promise<Terms> {
  const key = project + '/' + hash
  let terms = read.get(key)
  if (!terms) read.set(key, (terms = termsOf(await gltfHead(s, project, hash))))
  return terms
}

/** The record of a version: as written, or for one nobody wrote, what its file says. */
export async function rightsOf(s: Tx, project: string, v: { scope: string; metadata: any; files: { hash: string }[] }): Promise<Rights> {
  const { author, source, licence } = v.metadata.rights ?? (await fileTerms(s, project, v.files[0].hash))
  return { scope: v.scope as Rights['scope'], author, source, licence }
}
/** Of a character finished in the workshop: the record someone wrote for this file, kept as a revision of the character's
 *  asset with the same file (M4); until then it is only for here. */
export async function characterRights(s: Tx, project: string, avatar: string, hash: string): Promise<Rights> {
  const { rev } = await s.one(
    'select max(v.rev) rev from asset_versions v join version_files f using(project,asset,rev) where v.project=? and v.asset=? and f.hash=?',
    project,
    avatar,
    hash,
  )
  if (rev) return rightsOf(s, project, await inspect(s, project, avatar, Number(rev)))
  const { author, source, licence } = await fileTerms(s, project, hash)
  return { scope: 'private', author, source, licence }
}
export const sameRights = (a: Rights, b: Rights) => fingerprint(a) === fingerprint(b)

/** "May be shared" needs a maker and a licence. */
export const checkMaker = (r: Rights) => ensure(r.scope !== 'redistributable' || (r.author && r.licence), 'RIGHTS_INCOMPLETE')
/** Of a model, also a file that allows it. */
export async function checkRights(s: Tx, project: string, r: Rights, hash: string) {
  if (r.scope === 'redistributable') ensure(!(await fileTerms(s, project, hash)).forbids, 'RIGHTS_FORBIDDEN')
  checkMaker(r)
}
/** What the store writes down as the proof of a scope (at most 300 characters, never empty). */
export const proofOf = (r: Rights) => ([r.licence, r.author, r.source].filter(Boolean).join('; ') || 'Local workspace only').slice(0, 300)
