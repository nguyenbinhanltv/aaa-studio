// The versions of a project's saved models (docs/planning/model-library.md, M2). Every file ever saved is a revision of
// its asset `local-<uuid>` (catalog.ts) and stays until the model is deleted for good; the working document names the one
// in use. A model the document no longer names is "deleted": it can be put back as long as its revisions are here.
// M4: the characters finished in the workshop stand in the same list. Their versions are the workshop's (avatars.ts) and
// are only read here; `rev` is the version's number.
import { rmSync } from 'node:fs'
import { z } from 'zod'
import { Store, ensure, id } from './db.ts'
import { inspect } from './catalog.ts'
import { avatarIndex, avatarVersionFile } from './avatars.ts'
import { characterRights, fileTerms, gltfHead, rightsOf } from './rights.ts'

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
/** The working document's models at a revision of it, its newest revision, and the revisions a restore can bring back. */
export interface Documents {
  models(revision: number): Named[]
  head: number
  backups: number[]
}

export function modelHash(s: Store, project: string, item: { id: string; rev: number }) {
  const data = inspect(s, project, item.id, item.rev)
  ensure(
    item.id.startsWith('local-') &&
      data.metadata.editor === true &&
      data.files.length === 1 &&
      data.files[0].name === 'model.glb',
    'BAD_MODEL',
    422,
  )
  return data.files[0].hash
}
/** The store holds this version of a saved model. */
export const heldModel = (s: Store, project: string, item: { id: string; rev: number }) =>
  item.id.startsWith('local-') && !!s.get('select 1 from asset_versions where project=? and asset=? and rev=?', project, item.id, item.rev)

/** The store holds this file as a finished version of the character. */
export const heldCharacter = (s: Store, project: string, avatar: string, hash: string) =>
  !!s.get('select 1 from avatar_versions where project=? and avatar=? and hash=?', project, avatar, hash)
/** The characters that have a finished version, each at the one in use; one deleted in the workshop is no longer here. */
const finished = (s: Store, project: string) =>
  avatarIndex(s, project).flatMap((c) => {
    const used = c.status !== 'trashed' && c.versions.find((v) => v.version === c.current)
    return used ? [{ ...c, used }] : []
  })

/** What a GLB holds, from its JSON alone. Null for a file that says nothing sensible. */
function facts(doc: Record<string, any> | null) {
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

const files = (s: Store, project: string, asset: string) =>
  s.all(
    'select v.rev,v.created,f.hash,b.bytes from asset_versions v join version_files f using(project,asset,rev) join blobs b on b.project=f.project and b.hash=f.hash where v.project=? and v.asset=? order by v.rev desc',
    project,
    asset,
  )

export function models(s: Store, project: string, cmd: z.infer<typeof modelCommand>, docs: Documents) {
  const now = docs.models(docs.head)
  if (cmd.action === 'characters')
    return {
      characters: finished(s, project).map(({ id, name, used, versions }) => ({
        id,
        label: name,
        rev: used.version,
        hash: used.hash,
        versions: versions.length,
        rights: { ...characterRights(s, project, id, used.hash), forbids: fileTerms(s, project, used.hash).forbids },
      })),
    }
  const character = 'id' in cmd ? finished(s, project).find((c) => c.id === cmd.id) : undefined
  if (cmd.action === 'model') {
    if (character) return { base64: s.bytes(project, avatarVersionFile(s, project, character.id, cmd.rev ?? character.used.version).hash).toString('base64') }
    const item = cmd.rev ? { id: cmd.id, rev: cmd.rev } : now.find((m) => m.id === cmd.id)
    ensure(item && heldModel(s, project, item), 'NOT_FOUND', 404)
    return { base64: s.bytes(project, modelHash(s, project, item)).toString('base64') }
  }
  if (cmd.action === 'versions') {
    ensure(character || cmd.id.startsWith('local-'), 'NOT_FOUND', 404)
    const all = character
      ? character.versions.map(({ version, ...v }) => ({ rev: version, ...v, rights: characterRights(s, project, cmd.id, v.hash) }))
      : files(s, project, cmd.id).map((v) => ({
          rev: Number(v.rev),
          created: Number(v.created),
          hash: String(v.hash),
          bytes: Number(v.bytes),
          rights: rightsOf(s, project, inspect(s, project, cmd.id, Number(v.rev))),
        }))
    return { versions: all.map((v) => ({ ...v, ...facts(gltfHead(s.object(project, v.hash))), forbids: fileTerms(s, project, v.hash).forbids })) }
  }
  const inBackup = new Set(docs.backups.flatMap((r) => docs.models(r).map((m) => m.id)))
  if (cmd.action === 'deleted') {
    const here = new Set(now.map((m) => m.id))
    const gone = new Set(
      s
        .all("select asset from assets where project=? and asset like 'local-%' and head>0", project)
        .map((r) => String(r.asset))
        .filter((a) => !here.has(a)),
    )
    const out = []
    // Its name and version are the ones it had last: the newest document that names it.
    for (let r = docs.head; r > 0 && gone.size; r--)
      for (const m of docs.models(r))
        if (gone.delete(m.id)) {
          const all = files(s, project, m.id)
          out.push({ ...m, hash: modelHash(s, project, m), versions: all.length, bytes: sum(new Map(all.map((f) => [f.hash, Number(f.bytes)]))), inBackup: inBackup.has(m.id) })
        }
    return { deleted: out }
  }
  // Delete for good: the model's versions, and each file nothing else uses.
  const { id: asset } = cmd
  ensure(asset.startsWith('local-') && s.get('select 1 from assets where project=? and asset=?', project, asset), 'NOT_FOUND', 404)
  ensure(!now.some((m) => m.id === asset), 'MODEL_IN_USE', 409)
  ensure(!inBackup.has(asset), 'MODEL_IN_BACKUP', 409)
  const free = s.tx(() => {
    for (const [table, column] of [['bundle_items', 'asset'], ['job_inputs', 'asset'], ['dependencies', 'input'], ['notes', 'asset']])
      ensure(!s.get(`select 1 from ${table} where project=? and ${column}=?`, project, asset), 'MODEL_IN_USE', 409)
    const held = new Map(files(s, project, asset).map((f) => [String(f.hash), Number(f.bytes)]))
    for (const table of ['version_files', 'rights', 'dependencies', 'import_map', 'asset_versions', 'assets'])
      s.run(`delete from ${table} where project=? and asset=?`, project, asset)
    for (const hash of [...held.keys()])
      if (['version_files', 'avatar_versions'].some((table) => s.get(`select 1 from ${table} where project=? and hash=?`, project, hash))) held.delete(hash)
      else s.run('delete from blobs where project=? and hash=?', project, hash)
    s.audit(project, 'model-purge', asset, { files: held.size, bytes: sum(held) })
    return held
  })
  for (const hash of free.keys()) {
    rmSync(s.object(project, hash), { force: true })
    rmSync(s.file(project, 'pictures', hash), { force: true })
  }
  return { freed: sum(free) }
}
const sum = (sizes: Map<unknown, number>) => [...sizes.values()].reduce((a, b) => a + b, 0)
