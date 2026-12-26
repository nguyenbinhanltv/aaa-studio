// The versions of a project's saved models (docs/planning/model-library.md, M2). Every file ever saved is a revision of
// its asset `local-<uuid>` (catalog.ts) and stays until the model is deleted for good; the working document names the one
// in use. A model the document no longer names is "deleted": it can be put back as long as its revisions are here.
// M4: the characters finished in the workshop stand in the same list. Their versions are the workshop's (avatars.ts) and
// are only read here; `rev` is the version's number.
import { z } from 'zod'
import { ensure, id, type Store, type Tx } from './db.ts'
import { forget, inspect } from './catalog.ts'
import { avatarIndex, avatarVersionFile } from './avatars.ts'
import { characterRights, fileTerms, gltfHead, rightsOf } from './rights.ts'
import { modelFacts } from '../../packages/core/model-facts.ts'

const rev = z.number().int().positive()
export const modelCommand = z.discriminatedUnion('action', [
  z.object({ action: z.literal('model'), id, rev: rev.optional() }).strict(),
  z.object({ action: z.literal('versions'), id }).strict(),
  z.object({ action: z.literal('deleted') }).strict(),
  z.object({ action: z.literal('characters') }).strict(),
  z.object({ action: z.literal('purge'), id }).strict(),
])
export interface Named {
  id: string
  label: string
  rev: number
}
/** The working document's models at a revision of it, its revisions from the newest on (an account's plan may let the old
 *  ones go), and the copies that a reset left, whose models are not deleted for good. */
export interface Documents {
  models(revision: number): Promise<Named[]>
  head: number
  revisions: number[]
  backups: number[]
}

export async function modelHash(s: Tx, project: string, item: { id: string; rev: number }) {
  const data = await inspect(s, project, item.id, item.rev)
  ensure(
    item.id.startsWith('local-') &&
      data.metadata.editor === true &&
      data.files.length === 1 &&
      data.files[0].name === 'model.glb',
    'BAD_MODEL',
  )
  return data.files[0].hash
}
/** The store holds this version of a saved model. */
export const heldModel = async (s: Tx, project: string, item: { id: string; rev: number }) =>
  item.id.startsWith('local-') && !!(await s.get('select 1 from asset_versions where project=? and asset=? and rev=?', project, item.id, item.rev))

/** The store holds this file as a finished version of the character. */
export const heldCharacter = async (s: Tx, project: string, avatar: string, hash: string) =>
  !!(await s.get('select 1 from avatar_versions where project=? and avatar=? and hash=?', project, avatar, hash))
/** The characters that have a finished version, each at the one in use; one deleted in the workshop is no longer here. */
export const finished = async (s: Tx, project: string) =>
  (await avatarIndex(s, project)).flatMap((c) => {
    const used = c.status !== 'trashed' && c.versions.find((v) => v.version === c.current)
    return used ? [{ ...c, used }] : []
  })

/** What a GLB holds, from its JSON alone. Null for a file that says nothing sensible. */
export function facts(doc: Record<string, any> | null) {
  if (!doc) return null
  const count = (accessor: number | undefined) => Number(doc.accessors?.[accessor as number]?.count ?? 0)
  try {
    const uses = new Map<number, number>()
    for (const n of doc.nodes ?? []) if (Number.isInteger(n.mesh)) uses.set(n.mesh, (uses.get(n.mesh) ?? 0) + 1)
    let triangles = 0
    for (const [mesh, times] of uses)
      for (const p of doc.meshes?.[mesh]?.primitives ?? []) {
        const points = count(p.indices ?? p.attributes?.POSITION)
        triangles += times * ((p.mode ?? 4) === 4 ? Math.floor(points / 3) : p.mode > 4 ? Math.max(0, points - 2) : 0)
      }
    return {
      triangles,
      bones: Math.max(0, ...(doc.skins ?? []).map((k: { joints?: unknown[] }) => k.joints?.length ?? 0)),
      clips: (doc.animations ?? []).length as number,
    }
  } catch {
    return null
  }
}

const files = (s: Tx, project: string, asset: string) =>
  s.all(
    'select v.rev,v.created,f.hash,b.bytes from asset_versions v join version_files f using(project,asset,rev) join blobs b on b.project=f.project and b.hash=f.hash where v.project=? and v.asset=? order by v.rev desc',
    project,
    asset,
  )
/** The models of the copies that a reset left. */
const inBackup = async (docs: Documents) => new Set((await Promise.all(docs.backups.map((r) => docs.models(r)))).flat().map((m) => m.id))

/** Where the file of a saved model or of a finished character stands: the version in use, or the one asked for. */
export async function modelAt(s: Tx, project: string, asset: string, version: number | undefined, now: Named[]) {
  const character = (await finished(s, project)).find((c) => c.id === asset)
  if (character) return avatarVersionFile(s, project, character.id, version ?? character.used.version)
  const item = version ? { id: asset, rev: version } : now.find((m) => m.id === asset)
  ensure(item && (await heldModel(s, project, item)), 'NOT_FOUND')
  const hash = await modelHash(s, project, item)
  return { hash, bytes: Number((await s.one('select bytes from blobs where project=? and hash=?', project, hash)).bytes) }
}

export async function models(s: Tx, project: string, cmd: Exclude<z.infer<typeof modelCommand>, { action: 'purge' }>, docs: Documents) {
  if (cmd.action === 'characters')
    return {
      characters: await Promise.all(
        (await finished(s, project)).map(async ({ id, name, used, versions }) => ({
          id,
          label: name,
          rev: used.version,
          hash: used.hash,
          versions: versions.length,
          rights: { ...(await characterRights(s, project, id, used.hash)), forbids: (await fileTerms(s, project, used.hash)).forbids },
        })),
      ),
    }
  const now = await docs.models(docs.head)
  if (cmd.action === 'deleted') {
    const backed = await inBackup(docs)
    const here = new Set(now.map((m) => m.id))
    const gone = new Set(
      (await s.all("select asset from assets where project=? and asset like 'local-%' and head>0", project))
        .map((r) => String(r.asset))
        .filter((a) => !here.has(a)),
    )
    const out = []
    // Its name and version are the ones it had last: the newest document that names it.
    for (const r of docs.revisions) {
      if (!gone.size) break
      for (const m of await docs.models(r))
        if (gone.delete(m.id)) {
          const all = await files(s, project, m.id)
          out.push({ ...m, hash: await modelHash(s, project, m), versions: all.length, bytes: sum(new Map(all.map((f) => [f.hash, Number(f.bytes)]))), inBackup: backed.has(m.id) })
        }
    }
    return { deleted: out }
  }
  if (cmd.action === 'model') return { base64: (await s.bytes(project, (await modelAt(s, project, cmd.id, cmd.rev, now)).hash)).toString('base64') }
  const character = (await finished(s, project)).find((c) => c.id === cmd.id)
  ensure(character || cmd.id.startsWith('local-'), 'NOT_FOUND')
  const all = character
    ? await Promise.all(character.versions.map(async ({ version, ...v }) => ({ rev: version, ...v, rights: await characterRights(s, project, cmd.id, v.hash) })))
    : await Promise.all(
        (await files(s, project, cmd.id)).map(async (v) => ({
          rev: Number(v.rev),
          created: Number(v.created),
          hash: String(v.hash),
          bytes: Number(v.bytes),
          rights: await rightsOf(s, project, await inspect(s, project, cmd.id, Number(v.rev))),
        })),
      )
  return {
    versions: await Promise.all(
      all.map(async (v) => {
        const doc = await gltfHead(s, project, v.hash), unread = doc ? modelFacts(doc) : []
        return { ...v, ...facts(doc), ...(unread.length && { unread }), forbids: (await fileTerms(s, project, v.hash)).forbids }
      }),
    ),
  }
}
/** Delete for good: the model's versions, and each file nothing else uses. */
export function purge(s: Store, project: string, asset: string, documents: (t: Tx) => Promise<Documents>) {
  return erase(s, project, asset, 'model-purge', async (t) => {
    ensure(asset.startsWith('local-') && (await t.get('select 1 from assets where project=? and asset=?', project, asset)), 'NOT_FOUND')
    const docs = await documents(t)
    ensure(!(await docs.models(docs.head)).some((m) => m.id === asset), 'MODEL_IN_USE')
    ensure(!(await inBackup(docs)).has(asset), 'MODEL_IN_BACKUP')
  })
}
/** The same of the finished versions of a character that is no more. Its record in the index goes too. */
export const purgeCharacter = (s: Store, project: string, avatar: string) =>
  erase(s, project, avatar, 'character-purge', async (t) => ensure(await t.get("select 1 from avatars where project=? and avatar=? and status='trashed'", project, avatar), 'NOT_FOUND'))

/** `may`: refuses what must stay. */
async function erase(s: Store, project: string, asset: string, event: string, may: (t: Tx) => Promise<void>) {
  const free = await s.tx(async (t) => {
    await may(t)
    for (const [table, column] of [['bundle_items', 'asset'], ['job_inputs', 'asset'], ['dependencies', 'input'], ['notes', 'asset']])
      ensure(!(await t.get(`select 1 from ${table} where project=? and ${column}=?`, project, asset)), 'MODEL_IN_USE')
    const held = new Map((await files(t, project, asset)).map((f) => [String(f.hash), Number(f.bytes)]))
    for (const f of await t.all('select hash,bytes from avatar_versions where project=? and avatar=?', project, asset)) held.set(String(f.hash), Number(f.bytes))
    for (const table of ['avatar_current', 'avatar_versions', 'avatars']) await t.run(`delete from ${table} where project=? and avatar=?`, project, asset)
    for (const table of ['version_files', 'rights', 'dependencies', 'import_map', 'asset_versions', 'assets'])
      await t.run(`delete from ${table} where project=? and asset=?`, project, asset)
    for (const hash of [...held.keys()]) {
      let used = false
      for (const table of ['version_files', 'avatar_versions']) used ||= !!(await t.get(`select 1 from ${table} where project=? and hash=?`, project, hash))
      if (used) held.delete(hash)
      else await t.run('delete from blobs where project=? and hash=?', project, hash)
    }
    await t.audit(project, event, asset, { files: held.size, bytes: sum(held) })
    return held
  })
  await forget(s, project, [...free.keys()])
  return { freed: sum(free) }
}
const sum = (sizes: Map<unknown, number>) => [...sizes.values()].reduce((a, b) => a + b, 0)
