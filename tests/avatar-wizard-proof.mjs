// No store, browser or external service. Exercise the same registrations, validation and rewind as the workshop.
import './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { mkdtempDisposableSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import * as sample from './lib/avatar-sample.mjs'
import { createCharacter } from '../apps/api/avatar/store/characters.mjs'
import { characterIn } from '../apps/api/avatar/store/folders.mjs'
import { readProject, checkFiles } from '../apps/api/avatar/store/project-folder.mjs'
import { REQUEST_BASE_FILE } from '../apps/api/avatar/store/paths.mjs'
import { KINDS } from '../apps/api/avatar/requests/registry.mjs'
import { rewind } from '../apps/api/avatar/requests/remake.mjs'
import { graphOf, newWizard, review, PARTS } from '../apps/api/avatar/wizard/model.mjs'
import { stageJob, publishJob, discardJob, attachmentFolder } from '../apps/api/avatar/wizard/staging.mjs'
import { updateCharacter } from '../pipelines/avatar/early-store.mjs'
import { registerImages } from '../pipelines/avatar/register-images.mjs'
import { IMAGE_KEYS } from '../packages/avatar/steps/early-data.mjs'
import { THREE_VIEWS } from '../packages/avatar/three-view-data.mjs'
import { START, records, within } from '../packages/avatar/fbx-records.mjs'
import { assemblyKey } from '../apps/api/avatar/wizard/assembly.mjs'

test('the same Blender part survives a fresh export time and consistent renumbering', () => {
  const bytes = readFileSync(new URL('fixtures/avatar-fbx/assembled-part.fbx', import.meta.url))
  const first = assemblyKey(bytes)
  assert.match(first, /^[a-f0-9]{64}$/)
  const one = (...names) => {
    let list = records(bytes, START, bytes.length)
    for (const name of names.slice(0, -1)) list = within(bytes, list, name)
    const record = [...list].find(r => r.name === names.at(-1))
    assert.ok(record, names.join('/'))
    return record
  }
  const next = Buffer.from(bytes)
  next[one('FBXHeaderExtension', 'CreationTimeStamp', 'Second').values + 1] ^= 1
  const geometry = one('Objects', 'Geometry').values + 1
  const id = bytes.readBigUInt64LE(geometry)
  next.writeBigUInt64LE(id + 17n, geometry)
  const links = [...within(bytes, records(bytes, START, bytes.length), 'Connections')]
  const source = links.find(r => bytes.readBigUInt64LE(r.values + 8) === id).values + 8
  assert.equal(assemblyKey(next), undefined, 'a dangling connection uses the file hash')
  next.writeBigUInt64LE(id + 17n, source)
  assert.notEqual(sample.sha256(next), sample.sha256(bytes))
  assert.equal(assemblyKey(next), first)
  next.writeBigUInt64LE(0n, source + 9)
  assert.notEqual(assemblyKey(next), first, 'moving a connection to the root is a different model')
  for (const field of [['Geometry', 'Vertices'], ['Geometry', 'LayerElementUV', 'UV'], ['Material', 'ShadingModel'], ['Video', 'Content']]) {
    const changed = Buffer.from(bytes)
    changed[one('Objects', ...field).inside - 1] ^= 1
    assert.notEqual(assemblyKey(changed), first, field.join('/'))
  }
  assert.equal(assemblyKey(bytes.subarray(0, 100)), undefined)
})

test('two physical meshes, four decisions and the return of the same clothed body', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'wizard-parts-'))
  const c = characterIn(tmp.path, await createCharacter(tmp.path))
  await updateCharacter(c, (p, files) => {
    const bytes = sample.png(), path = 'assets/source/a.png'
    files.set(path, bytes)
    p.sourceImage = path
    p.assets.push({ path, role: 'reference', filename: 'a.png', mime: 'image/png', width: 4, height: 4, sha256: sample.sha256(bytes) })
  })
  await registerImages(c, {
    images: IMAGE_KEYS.map((key, i) => ({ key, bytes: sample.png(16, 16, 50 + i), filename: key + '.png' })),
    views: THREE_VIEWS.map(view => ({ view, bytes: sample.png(16, 32), filename: view + '.png' })),
  })
  await updateCharacter(c, sample.models)
  await updateCharacter(c, (p, files) => sample.materials(p, files))
  const { project: p } = await readProject(c)
  const w = newWizard()
  const see = id => graphOf(p, w).nodes[id]
  function accept(id) {
    assert.equal(see(id).submit, true, id)
    review(w, see(id), { action: 'submit', picture: 'snapshot' })
    assert.equal(see(id).status, 'review')
    review(w, see(id), { action: 'approve', comparison: see(id).comparison.id, checks: true })
  }
  assert.equal(see('preview').status, 'locked')
  accept('ideation')
  accept('preview')
  assert.equal(see('hair').bind, 'head')
  assert.equal(see('clothing').submit, false)
  for (const id of PARTS) accept(id)
  assert.equal(graphOf(p, w).count, 4)
  accept('fitting')
  p.placements.assembled = { position: [0, 0, 0], rotation: [0, 0, 0], scale: 1 }
  assert.ok(see('fitting').approved, 'registering the rig does not change a fitting')
  p.placements.head.scale += 0.05
  assert.equal(see('fitting').approved, false)
  assert.equal(graphOf(p, w).count, 4, 'a fit change leaves the parts untouched')
  p.placements.head.scale -= 0.05
  assert.ok(see('fitting').approved)
  const previousHair = see('hair').comparison.id
  const original = structuredClone(p)
  review(w, see('hair'), { action: 'reject', comparison: previousHair, note: 'Shorter fringe', picture: 'marked' })
  assert.equal(graphOf(p, w).count, 3)
  assert.equal(see('fitting').approved, false)
  assert.equal(see('hair').submit, false)
  p.assets.push({ role: 'hair', sha256: 'independent hair' })
  assert.equal(see('head').approved, true)
  assert.equal(see('hair').status, 'stale')
  accept('hair')
  assert.throws(() => review(w, see('hair'), { action: 'reject', comparison: previousHair, note: 'Old' }), { code: 'conflict' })
  rewind(p, 'candidates')
  assert.equal(see('fitting').submit, false)
  assert.equal(p.reviewVRM, undefined)
  p.production.candidates.head[0].sha256 = 'another mesh'
  p.assets = original.assets
  p.production.phase = 'assembled'
  assert.equal(see('head').approved, false)
  assert.equal(see('hair').bind, 'head')
  assert.equal(see('body').approved, true)
  assert.equal(see('clothing').approved, true)
  assert.equal(graphOf(p, w).count, 2)
  assert.equal(graphOf(p, w, { missing: new Set(['body']) }).count, 0)
  assert.equal(JSON.parse(JSON.stringify(w)).nodes.hair.feedback[0].note, 'Shorter fringe')
})

test('a failed copy can retry with the original attachment until the ticket ends', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'wizard-retry-'))
  const c = characterIn(tmp.path, await createCharacter(tmp.path))
  await updateCharacter(c, sample.models)
  const { project, stamp } = await readProject(c)
  const r = { id: 'r_0000000009', characterId: c.id, stage: 'copied', wizard: { base: stamp } }
  const incoming = attachmentFolder(c, r), name = 'work/requests/' + r.id + '/screen.png'
  const picture = sample.png(20, 12)
  await incoming.write(name, picture)
  const model = project.production.candidates.head[0].path
  const bytes = await c.read(model)
  await c.remove(model)
  await assert.rejects(stageJob(c, r), { code: 'missing_file' })
  assert.deepEqual(await incoming.read(name), picture)
  await c.write(model, bytes)
  const job = await stageJob(c, r)
  assert.deepEqual(await job.read(name), picture)
  assert.deepEqual(await job.read(model), bytes)
  await discardJob(c, r)
  assert.equal(await incoming.read(name), null)
  assert.equal(await job.state(), null)
  assert.equal((await readProject(c)).stamp, stamp)
})

test('agent files are private until publication, which checks both the stage and the live revision', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'wizard-stage-'))
  const c = characterIn(tmp.path, await createCharacter(tmp.path))
  const r = { id: 'r_1234567890', characterId: c.id, kind: 'models', input: {}, wizard: { base: (await readProject(c)).stamp } }
  const job = await stageJob(c, r)
  await assert.rejects(publishJob(c, r, KINDS.models), { code: 'not_ready' })
  await updateCharacter(job, sample.models)
  assert.equal((await readProject(c)).stamp, r.wizard.base)
  await updateCharacter(c, p => { p.name = 'A new name' })
  await assert.rejects(publishJob(c, r, KINDS.models), { code: 'conflict' })
  assert.equal((await readProject(c)).project.production, undefined)
  r.id = 'r_1234567891'
  r.wizard.base = (await readProject(c)).stamp
  const next = await stageJob(c, r)
  await updateCharacter(next, sample.models)
  const published = await publishJob(c, r, KINDS.models)
  assert.equal(published.app.step, 'candidates')
  await discardJob(c, r)
  await updateCharacter(job, p => { p.name = 'Late writer' })
  assert.equal((await readProject(c)).project.name, 'A new name')
  await checkFiles(c, published, { verify: true })
})

test('a failed registration preserves the recipe and take-back point, and a job cannot replace a different part', async () => {
  using tmp = mkdtempDisposableSync(join(tmpdir(), 'wizard-recipe-'))
  const c = characterIn(tmp.path, await createCharacter(tmp.path))
  const recipe = 'work/scripted-build/recipe.json', extra = 'work/scripted-build/out/new.txt'
  // export.py and the workshop assign different names to the same pieces. Rig needs both files.
  const art = 'work/scripted-build/parts.json', ids = 'work/scripted/parts.json'
  await c.write(recipe, Buffer.from('before'))
  await c.keepState(REQUEST_BASE_FILE, await c.state())
  const previous = await c.state(REQUEST_BASE_FILE)
  await updateCharacter(c, p => { p.app = { ...p.app, meshSource: 'agent' } })
  const r = { id: 'r_0000000001', characterId: c.id, kind: 'models', input: {}, wizard: { base: (await readProject(c)).stamp } }
  const job = await stageJob(c, r)
  await updateCharacter(job, sample.models)
  await job.write(recipe, Buffer.from('after'))
  await job.write(extra, Buffer.from('new'))
  await job.write(art, Buffer.from('exported parts'))
  await job.write(ids, Buffer.from('workshop ids'))
  const path = (await readProject(job)).project.production.candidates.head[0].path
  const saved = await job.read(path)
  await job.write(path, Buffer.from('truncated'))
  const keep = async () => c.keepState(REQUEST_BASE_FILE, await c.state())
  await assert.rejects(publishJob(c, r, KINDS.models, keep), { code: 'broken_file' })
  assert.equal((await readProject(c)).stamp, r.wizard.base)
  assert.deepEqual(await c.state(REQUEST_BASE_FILE), previous)
  assert.equal((await c.read(recipe)).toString(), 'before')
  assert.equal(await c.read(extra), null)
  assert.equal(await c.read(ids), null)
  await job.write(path, saved)
  const made = await publishJob(c, r, KINDS.models, keep)
  assert.equal((await c.read(recipe)).toString(), 'after')
  assert.equal((await c.read(extra)).toString(), 'new')
  await discardJob(c, r)
  r.wizard.base = (await readProject(c)).stamp
  Object.assign(r, { id: 'r_0000000002', kind: 'regenerate', input: { part: 'head' } })
  const redo = await stageJob(c, r)
  assert.equal((await redo.read(art)).toString(), 'exported parts')
  assert.equal((await redo.read(ids)).toString(), 'workshop ids')
  await assert.rejects(publishJob(c, r, KINDS.regenerate), { code: 'not_ready' })
  await updateCharacter(redo, sample.models)
  await assert.rejects(publishJob(c, r, KINDS.regenerate), { code: 'conflict' })
  await discardJob(c, r)
  const input = Object.fromEntries(['head', 'body'].map(k => [k, made.production.candidates[k][0].id]))
  Object.assign(r, { id: 'r_0000000003', kind: 'materials', input })
  const wrong = await stageJob(c, r)
  await updateCharacter(wrong, (p, f) => {
    sample.addCandidate(p, f, 'body')
    sample.materials(p, f)
  })
  await assert.rejects(publishJob(c, r, KINDS.materials), { code: 'conflict' })
  assert.equal((await readProject(c)).stamp, r.wizard.base)
  await discardJob(c, r)
})
