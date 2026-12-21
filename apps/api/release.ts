import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync, renameSync, mkdirSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { execFileSync } from 'node:child_process'
import { z } from 'zod'
import {
  Store,
  ensure,
  id,
  digest,
  hash,
  fingerprint,
  atomic,
  createFile,
  guardPath,
  type Row,
} from './db.ts'
import { readClosure, ref, type Ref } from './catalog.ts'

function validateGame(files: Map<string, Buffer>, contract: Row) {
  const required = ['body.glb', 'clips.json', 'effects.json', 'cues.json']
  ensure(files.size === 4 && required.every((k) => files.has(k)), 'INVALID_FILE_SET')
  const clips = JSON.parse(files.get('clips.json')!.toString())
  ensure(clips?.role === 'enemy' && fingerprint(clips) === fingerprint(contract.enemy), 'MOTION_MISMATCH')
  const body = files.get('body.glb')!
  ensure(
    body.length > 20 &&
      body.toString('ascii', 0, 4) === 'glTF' &&
      body.readUInt32LE(4) === 2 &&
      body.readUInt32LE(8) === body.length &&
      body.readUInt32LE(16) === 0x4e4f534a,
    'BAD_GLB',
  )
  const g = JSON.parse(body.toString('utf8', 20, 20 + body.readUInt32LE(12)))
  ensure(
    g.buffers?.length === 1 &&
      !('uri' in g.buffers[0]) &&
      !g.images?.length &&
      (g.extensionsUsed ?? []).every((e: string) => e === 'KHR_materials_unlit') &&
      g.meshes?.length,
    'UNSUPPORTED_GLTF',
  )
  const nodes: Row[] = g.nodes
  ensure(Array.isArray(nodes) && nodes.length <= 4096, 'BAD_HIERARCHY')
  const mounted = new Set<number>()
  for (const socket of clips.sockets)
    ensure(nodes.filter((n) => n.name === socket).length === 1, 'INVALID_SOCKET')
  const fixed = new Set<number>()
  function walk(index: number, chain: number[]) {
    ensure(nodes[index] && !mounted.has(index) && chain.length < 128, 'BAD_HIERARCHY')
    mounted.add(index)
    if (nodes[index].name === 'Socket_Ground_Center') for (const i of [...chain, index]) fixed.add(i)
    for (const child of nodes[index].children ?? []) walk(child, [...chain, index])
  }
  for (const i of g.scenes[g.scene].nodes) walk(i, [])
  ensure(mounted.size === nodes.length, 'UNREACHABLE_NODE')
  const names = nodes.map((n) => n.name).filter(Boolean)
  ensure(new Set(names).size === names.length, 'DUPLICATE_NODE')
  ensure(fixed.size && g.animations?.length === clips.clips.length, 'BAD_RIG')
  for (const clip of clips.clips) {
    const anim = g.animations.find((a: Row) => a.name === clip.name)
    ensure(
      anim?.channels.length &&
        anim.channels.every(
          ({ target: t }: Row) =>
            nodes[t.node] && !fixed.has(t.node) && ['translation', 'rotation', 'scale'].includes(t.path),
        ),
      'BAD_TRACK',
    )
    ensure(
      Math.round(Math.max(...anim.samplers.map((s: Row) => g.accessors[s.input].max[0])) * 60) ===
        Math.round(clip.dur * 60),
      'BAD_DURATION',
    )
  }
  z.object({ effect: z.literal('guardian.sweep.v1'), color: z.number().int().min(0).max(0xffffff) })
    .strict()
    .parse(JSON.parse(files.get('effects.json')!.toString()))
  z.object({ event: z.literal('sweep'), hz: z.number().min(40).max(800) })
    .strict()
    .parse(JSON.parse(files.get('cues.json')!.toString()))
  return fingerprint([clips.rigId, clips.up, clips.forward, clips.units, nodes, g.skins ?? []])
}
export function candidate(s: Store, p: string, input: Ref) {
  const root = ref.parse(input)
  const { items, files } = readClosure(s, p, root)
  const contract = items[0].contract
  ensure(
    items.every((i) => i.contract === contract),
    'MIXED_CONTRACT',
  )
  const { profile, spec } = s.one(
    'select profile,spec from move_contracts where project=? and hash=?',
    p,
    contract,
  )
  const rigHash = p === 'tutien3d' ? validateGame(files, JSON.parse(spec)) : null
  const summary = {
    projectId: p,
    root,
    gameProfileHash: profile,
    moveContractHash: contract,
    rigHash,
    dependencies: items.map(({ asset, rev, hash, dependencies }) => ({ asset, rev, hash, dependencies })),
    files: items.flatMap((i) =>
      i.files.map((f) => ({
        id: i.asset + '/' + f.name,
        role: f.name.split('.')[0],
        path: f.name,
        bytes: f.bytes,
        sha256: f.hash,
        scope: i.scope,
        required: true,
        dependencies: i.dependencies,
      })),
    ),
  }
  const bundle = fingerprint(summary)
  return { bundle, summary, preview: fingerprint(['qa/1', bundle, summary.files]) }
}
export function prepare(s: Store, p: string, input: Ref) {
  const result = candidate(s, p, input)
  const { bundle, summary, preview } = result
  s.tx(() => {
    if (
      !s.run(
        'insert or ignore into bundles values(?,?,?,?)',
        p,
        bundle,
        JSON.stringify(summary),
        Date.now(),
      )
    )
      return
    for (const d of summary.dependencies)
      s.run('insert into bundle_items values(?,?,?,?)', p, bundle, d.asset, d.rev)
    for (const step of ['content', 'publish'])
      s.run('insert into reviews values(?,?,?,?)', p, bundle, step, preview)
    s.run(
      'insert into qa_runs(project,bundle,result,created) values(?,?,?,?)',
      p,
      bundle,
      JSON.stringify({ preview, validation: 'passed' }),
      Date.now(),
    )
    s.audit(p, 'prepare', bundle, { preview })
  })
  return result
}
export function review(s: Store, p: string, b: string) {
  const summary = JSON.parse(s.one('select summary from bundles where project=? and hash=?', p, b).summary)
  return {
    bundle: b,
    summary,
    steps: s.all('select step,preview from reviews where project=? and bundle=?', p, b),
    history: s.all('select * from approvals where project=? and bundle=? order by seq', p, b),
    qa: s.all('select * from qa_runs where project=? and bundle=?', p, b),
  }
}
function current(s: Store, p: string, b: string) {
  const r = review(s, p, b)
  const result = candidate(s, p, r.summary.root)
  ensure(result.bundle === b && r.steps.every((x) => x.preview === result.preview), 'STALE_PREVIEW', 409)
  const content = r.history.findLast((a) => a.step === 'content')
  const release = r.history.findLast((a) => a.step === 'publish')
  return { ...result, content, release }
}
export const decision = z
  .object({
    step: z.enum(['content', 'publish']),
    decision: z.enum(['approved', 'changes_requested']),
    preview: digest,
  })
  .strict()
export function decide(s: Store, p: string, b: string, input: unknown, actor = 'local-owner') {
  const d = decision.parse(input)
  const c = current(s, p, b)
  ensure(c.preview === d.preview, 'STALE_PREVIEW', 409)
  if (d.step === 'publish') ensure(c.content?.decision === 'approved', 'CONTENT_REQUIRED', 409)
  if (actor === 'fixture-test')
    ensure(
      c.summary.files.every((f) => f.scope === 'local-test'),
      'TEST_ONLY',
    )
  s.tx(() => {
    s.run(
      'insert into approvals(project,bundle,step,preview,actor,decision,created) values(?,?,?,?,?,?,?)',
      p,
      b,
      d.step,
      d.preview,
      actor,
      d.decision,
      Date.now(),
    )
    s.audit(p, 'decision', b, { actor, ...d })
  })
  return review(s, p, b)
}
export function releaseDir(s: Store, p: string, name: string, v: number) {
  return s.file(p, 'releases', id.parse(name), String(z.number().int().positive().parse(v)))
}
export function checkRelease(dir: string, expected: string) {
  const raw = readFileSync(guardPath(join(dir, 'manifest.json')))
  ensure(hash(raw) === expected, 'MANIFEST_MISMATCH', 409)
  const m = JSON.parse(raw.toString())
  for (const f of m.files) {
    ensure(/^[a-z0-9_-]+\.[a-z0-9]+$/.test(f.path), 'BAD_PATH')
    const file = guardPath(join(dir, f.path))
    ensure(existsSync(file), 'MISSING_ARTIFACT', 409)
    const data = readFileSync(file)
    ensure(data.length === f.bytes && hash(data) === f.sha256, 'CHECKSUM_FAILED', 409)
  }
  ensure(readdirSync(dir).length === m.files.length + 1, 'EXTRA_FILE')
  return m
}
export function resolveRelease(s: Store, p: string, name: string, v: number, expected?: string) {
  const row = s.one(
    "select hash from releases where project=? and name=? and version=? and status='published'",
    p,
    name,
    v,
  )
  ensure(!expected || row.hash === expected, 'MANIFEST_MISMATCH', 409)
  return { hash: row.hash, manifest: checkRelease(releaseDir(s, p, name, v), row.hash) }
}
function updateIndex(s: Store, p: string) {
  const releases = s.all(
    "select name,version,hash from releases where project=? and status='published' order by name,version",
    p,
  )
  atomic(s.file(p, 'published.json'), JSON.stringify({ projectId: p, releases }))
}
export function publish(s: Store, p: string, b: string, v: number) {
  const { summary, content, release } = current(s, p, b)
  ensure(
    content?.decision === 'approved' && release?.decision === 'approved' && release.seq > content.seq,
    'APPROVAL_REQUIRED',
    409,
  )
  const name = summary.root.asset
  const dir = releaseDir(s, p, name, v)
  const prior = s.get('select * from releases where project=? and name=? and version=?', p, name, v)
  ensure(!prior || (prior.bundle === b && prior.status !== 'revoked'), 'VERSION_CONFLICT', 409)
  if (prior?.status === 'published') {
    const r = resolveRelease(s, p, name, v)
    updateIndex(s, p)
    return r
  }
  if (!prior)
    ensure(
      v ===
        s.one('select coalesce(max(version),0)+1 n from releases where project=? and name=?', p, name).n,
      'VERSION_CONFLICT',
      409,
    )
  const approvals = [content.seq, release.seq]
  const studioCommit = execFileSync('git', ['rev-parse', 'HEAD'], {
    cwd: new URL('.', import.meta.url),
    encoding: 'utf8',
    windowsHide: true,
  }).trim()
  const manifest =
    prior?.manifest ??
    JSON.stringify({
      ...summary,
      schema: 'tt-bundle/1',
      bundleId: name,
      version: v,
      studioCommit,
      sourceFingerprint: b,
      exporterVersion: '1.0.0',
      sdkRange: '1.x',
      approvals,
    })
  ensure(fingerprint(JSON.parse(manifest).approvals) === fingerprint(approvals), 'APPROVAL_CHANGED', 409)
  const h = hash(manifest)
  if (!prior) s.run('insert into releases values(?,?,?,?,?,?,?)', p, name, v, b, h, manifest, 'publishing')
  if (!existsSync(dir)) {
    const stage = s.file(p, 'staging', randomUUID())
    for (const f of summary.files) createFile(join(stage, f.path), s.bytes(p, f.sha256))
    createFile(join(stage, 'manifest.json'), manifest)
    checkRelease(stage, h)
    mkdirSync(dirname(dir), { recursive: true })
    renameSync(stage, dir)
  }
  checkRelease(dir, h)
  s.tx(() => {
    s.run("update releases set status='published' where project=? and name=? and version=?", p, name, v)
    s.run('insert into release_pins values(?,?,?,?)', p, name, v, 'local-rollback')
    s.audit(p, 'publish', name, { v, h, b })
  })
  updateIndex(s, p)
  return resolveRelease(s, p, name, v)
}
export function revoke(s: Store, p: string, name: string, v: number) {
  s.tx(() => {
    ensure(
      s.run("update releases set status='revoked' where project=? and name=? and version=?", p, name, v),
      'NOT_FOUND',
      404,
    )
    s.audit(p, 'revoke', name, { v })
    // Fail closed if the consumer index cannot be updated.
    updateIndex(s, p)
  })
  return { revoked: true }
}
export function reconcile(s: Store) {
  for (const { project, bundle, version } of s.all("select * from releases where status='publishing'")) {
    try {
      publish(s, project, bundle, version)
    } catch {
      s.audit(project, 'pending-review', bundle, { version })
    }
  }
  for (const { id } of s.all('select id from projects')) updateIndex(s, id)
}
