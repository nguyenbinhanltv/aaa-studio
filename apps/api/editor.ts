// The caller selects an authorized project. Keep edits in private, immutable catalog revisions, never in Git or the demo seed.
import { randomUUID } from 'node:crypto'
import { statfsSync, readFileSync } from 'node:fs'
import { z } from 'zod'
import { Store, ensure, id, createFile, hash, Fault } from './db.ts'
import { register, loadRevision, inspect } from './catalog.ts'
import { client } from './client.ts'

// Default only for callers of the original single-project API.
import { legacyProject } from './packages.ts'
export const demoId = legacyProject ?? ''
const stateId = 'studio-editor'
const positive = z.number().int().positive()
const short = z.string().trim().min(1).max(120)
const model = z.object({ id, label: short, rev: positive }).strict()
const changes = z
  .object({
    note: z.string().max(16000),
    removed: z.array(id).max(1024),
    labels: z.record(id, short),
    cues: z.record(id, z.number().min(0).max(2)),
    presets: z.string().max(500000),
    shaders: z.string().max(500000).default(''),
    prism: z.string().max(500000).default(''),
    view: z.string().max(16000),
    models: z.array(model).max(100),
  })
  .strict()
// The same request id on a retry returns the revision it already wrote (the answer was lost, not the save).
const request = z.string().uuid().optional()
const write = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('save'),
      base: positive.or(z.literal(0)),
      request,
      state: changes,
      upload: z
        .object({ label: short, base64: z.string().base64(), replace: id.optional() })
        .strict()
        .optional(),
    })
    .strict(),
  z.object({ action: z.literal('reset'), base: positive, request }).strict(),
  z.object({ action: z.literal('restore'), base: positive, revision: positive, request }).strict(),
])
const empty = () =>
  changes.parse({ note: '', removed: [], labels: {}, cues: {}, presets: '', view: '', models: [] })
const at = (s: Store, project: string, rev: number) => {
  if (!rev) return empty()
  const entry = inspect(s, project, stateId, rev)
  ensure(
    entry.scope === 'private' &&
      entry.metadata.editor === true &&
      entry.files[0]?.name === 'workspace.json',
    'PROJECT_CONFLICT',
    409,
  )
  return changes.parse(JSON.parse(s.bytes(project, entry.files[0].hash).toString()))
}
function modelHash(s: Store, project: string, item: z.infer<typeof model>) {
  const data = inspect(s, project, item.id, item.rev)
  ensure(
    item.id.startsWith('local-') &&
      data.scope === 'private' &&
      data.metadata.editor === true &&
      data.files.length === 1 &&
      data.files[0].name === 'model.glb',
    'BAD_MODEL',
    422,
  )
  return data.files[0].hash
}
function modelFile(s: Store, project: string, item: z.infer<typeof model>) {
  return s.bytes(project, modelHash(s, project, item))
}
function checkGlb(bytes: Buffer) {
  ensure(bytes.length <= 22 * 1024 ** 2, 'BODY_LIMIT', 413)
  ensure(
    bytes.length > 20 &&
      bytes.toString('ascii', 0, 4) === 'glTF' &&
      bytes.readUInt32LE(4) === 2 &&
      bytes.readUInt32LE(8) === bytes.length &&
      bytes.toString('ascii', 16, 20) === 'JSON' &&
      bytes.readUInt32LE(12) <= bytes.length - 20,
    'INVALID_GLB',
  )
  const doc = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
  ensure(doc?.asset?.version === '2.0' && Array.isArray(doc.scenes), 'INVALID_GLB')
  for (const group of [doc.buffers, doc.images]) {
    ensure(group === undefined || (Array.isArray(group) && group.every((e) => !e.uri)), 'EXTERNAL_URI')
  }
}
export function editor(s: Store, contract: string, input?: unknown, project: string = demoId) {
  id.parse(project)
  const head = () =>
    Number(s.get('select head from assets where project=? and asset=?', project, stateId)?.head ?? 0)
  const result = (revision: number) => {
    const state = at(s, project, revision)
    const kept = s
      .all(
        "select detail, created from audit_events where project=? and event='editor-reset' order by seq desc limit 20",
        project,
      )
      .map((row) => ({ revision: JSON.parse(row.detail).revision as number, at: Number(row.created) }))
    return {
      project,
      revision,
      state,
      // Derived from the selected versions, never accepted as editable state.
      modelHashes: Object.fromEntries(state.models.map((m) => [m.id, modelHash(s, project, m)])),
      backups: kept.map((b) => b.revision),
      // When each of them was made (ms), in the same order.
      backupTimes: kept.map((b) => b.at),
    }
  }
  if (input === undefined) return result(head())
  const fetchModel = z
    .object({ action: z.literal('model'), id })
    .strict()
    .safeParse(input)
  if (fetchModel.success) {
    const m = at(s, project, head()).models.find((x) => x.id === fetchModel.data.id)
    ensure(m, 'NOT_FOUND', 404)
    return { base64: modelFile(s, project, m).toString('base64') }
  }
  const cmd = write.parse(input)
  const disk = statfsSync(s.root)
  ensure(disk.bavail * disk.bsize > 128 * 1024 ** 2, 'DISK_FULL', 507)
  return s.tx(() => {
    if (cmd.request && head() === cmd.base + 1) {
      const last = inspect(s, project, stateId, head()).metadata
      if (last.request === cmd.request && last.action === cmd.action && last.base === cmd.base) return result(head())
    }
    ensure(head() === cmd.base, 'STALE_BASE', 412)
    const current = at(s, project, cmd.base)
    const put = (asset: string, base: number, name: string, base64: string) =>
      loadRevision(s, project, asset, contract, {
        base,
        source: 'local-editor',
        scope: 'private',
        proof: 'Local workspace only',
        metadata: { editor: true, base, ...(cmd.request && asset === stateId && { request: cmd.request, action: cmd.action }) },
        files: [{ name, base64 }],
      })
    let state = empty()
    if (cmd.action === 'save') {
      state = cmd.state
      ensure(
        state.models.every((m) => current.models.some((c) => m.id === c.id && m.rev === c.rev)) &&
          new Set(state.models.map((m) => m.id)).size === state.models.length,
        'UNKNOWN_MODEL',
      )
      if (cmd.upload) {
        const upload = cmd.upload
        checkGlb(Buffer.from(upload.base64, 'base64'))
        const old = state.models.find((m) => m.id === upload.replace)
        ensure(!upload.replace || old, 'UNKNOWN_MODEL')
        const a = old?.id ?? 'local-' + randomUUID()
        const base = old ? s.one('select head from assets where project=? and asset=?', project, a).head : 0
        const row = put(a, base, 'model.glb', upload.base64)
        state.models = state.models
          .filter((m) => m.id !== a)
          .concat({ id: a, label: upload.label, rev: row.rev })
      }
    } else if (cmd.action === 'reset') {
      // Preserve the last committed document plus references to verified immutable objects.
      for (const m of current.models) modelFile(s, project, m)
      const file = s.file(project, 'backups', randomUUID() + '.json')
      const copy = JSON.stringify({ project, revision: cmd.base, state: current })
      try {
        createFile(file, copy)
        ensure(hash(readFileSync(file)) === hash(Buffer.from(copy)), 'BACKUP_FAILED')
      } catch {
        throw new Fault('BACKUP_FAILED', 503)
      }
      s.audit(project, 'editor-reset', stateId, { revision: cmd.base })
    } else {
      ensure(
        cmd.revision <= cmd.base &&
          s.get(
            "select 1 from audit_events where project=? and event='editor-reset' and json_extract(detail,'$.revision')=?",
            project,
            cmd.revision,
          ),
        'NO_BACKUP',
      )
      state = at(s, project, cmd.revision)
      for (const m of state.models) modelFile(s, project, m)
    }
    const data = Buffer.from(JSON.stringify(changes.parse(state)))
    const row = put(stateId, cmd.base, 'workspace.json', data.toString('base64'))
    return result(row.rev)
  })
}

// Dev/preview use the same owner-only operations. Never send a session key to the browser.
export async function localEditor(input?: unknown, project: string = demoId) {
  id.parse(project)
  let store: Store
  try {
    store = new Store()
  } catch (e) {
    if (!(e instanceof Fault) || e.message !== 'WRITER_BUSY') throw e
    return client('owner', project)('editor', input)
  }
  try {
    const contract = register(
      store,
      project,
      { projectId: project, sdk: 1, profile: 'generic' },
      { projectId: project, schema: 1 },
    )
    return editor(store, contract, input, project)
  } finally {
    store.close()
  }
}
