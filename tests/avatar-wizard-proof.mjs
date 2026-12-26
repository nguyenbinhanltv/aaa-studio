// No store, browser or external service. Exercise the same registrations, validation and rewind as the workshop.
import './lib/tmp.mjs'
import assert from 'node:assert/strict'
import { mkdtempDisposableSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import * as sample from './lib/avatar-sample.mjs'
import { createCharacter } from '../apps/api/avatar/store/characters.mjs'
import { characterIn } from '../apps/api/avatar/store/folders.mjs'
import { readProject, checkFiles } from '../apps/api/avatar/store/project-folder.mjs'
import { KINDS } from '../apps/api/avatar/requests/registry.mjs'
import { rewind } from '../apps/api/avatar/requests/remake.mjs'
import { graphOf, newWizard, review, PARTS } from '../apps/api/avatar/wizard/model.mjs'
import { stageJob, publishJob, discardJob } from '../apps/api/avatar/wizard/staging.mjs'
import { updateCharacter } from '../pipelines/avatar/early-store.mjs'
import { registerImages } from '../pipelines/avatar/register-images.mjs'
import { IMAGE_KEYS } from '../packages/avatar/steps/early-data.mjs'
import { THREE_VIEWS } from '../packages/avatar/three-view-data.mjs'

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
