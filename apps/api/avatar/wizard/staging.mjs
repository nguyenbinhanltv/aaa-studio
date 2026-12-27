// Only the request's own folder is handed to the worker. A cancelled or late registration can never
// overwrite the live project, even when the worker retries a save from a fresh project.json.
import fs from 'node:fs/promises'
import path from 'node:path'
import { characterOf, fileIn } from '../store/folders.mjs'
import { validId, PROJECT_FILE, REQUEST_BASE_FILE } from '../store/paths.mjs'
import { fileDescriptors } from '../store/prune.mjs'
import { readProject, saveLocked } from '../store/project-folder.mjs'
import { fittingStamp, guidesOf, meshStamp, requireWizard } from './model.mjs'
import { sourceStamp, imageStamp } from '../../../../packages/avatar/journey.mjs'
import { meshSourceOf } from '../../../../packages/avatar/steps/early-data.mjs'

export function wizardFolder(c) {
  requireWizard(c.folder && validId(c.id), 'hosted')
  return path.join(path.dirname(c.folder), 'wizard', c.id)
}

export function jobFolder(c, r) {
  requireWizard(/^r_[a-z0-9]{10}$/.test(r.id) && r.characterId === c.id, 'bad_request')
  return characterOf(path.join(wizardFolder(c), 'jobs', r.id, c.id))
}

// A screenshot can arrive while the request waits for begin. Keep it next to that job
// from the start, even when a copy or a project transfer is made before the worker replies.
export function attachmentFolder(c, r) {
  if (!r.wizard) return c
  const job = jobFolder(c, r)
  return r.stage === 'copied' ? characterOf(path.join(path.dirname(job.folder), 'incoming', c.id)) : job
}

const regular = async (c, name) => {
  const file = fileIn(c.folder, name)
  const real = await fs.realpath(file).catch(() => '')
  requireWizard(real === path.join(await fs.realpath(c.folder), name) && (await fs.stat(real)).isFile(), 'missing_file')
  return file
}

async function clone(from, to, name) {
  const file = await regular(from, name), dest = fileIn(to.folder, name)
  await fs.mkdir(path.dirname(dest), { recursive: true })
  await fs.copyFile(file, dest, fs.constants.COPYFILE_FICLONE)
}

// The exporter's parts.json describes local geometry. The other parts.json records the
// workshop component IDs assigned at assembly. The spring builder needs the latter too.
async function scriptedFiles(c) {
  const names = (await c.list('work/scripted-build')).map(f => f.name)
  const mapping = 'work/scripted/parts.json'
  if ((await c.stats([mapping])).has(mapping)) names.push(mapping)
  return names
}

/** Only before begin is acknowledged. Use separate inodes even on a volume without copy-on-write. */
export async function stageJob(c, r, pictures = []) {
  const staged = jobFolder(c, r), { project, stamp } = await readProject(c)
  requireWizard(stamp === r.wizard.base, 'conflict')
  // A previous process may have stopped between copying the files and recording the lock.
  // Only a still-unclaimed ticket can start over. A resumed worker keeps its working folder.
  if (r.stage === 'copied') await discardJob(c, r, { keepIncoming: true })
  await fs.mkdir(path.dirname(staged.folder), { recursive: true })
  await fs.mkdir(staged.folder)
  try {
    for (const { path: name } of fileDescriptors(project)) await clone(c, staged, name)
    for (const { name } of await c.list('work/marks')) await clone(c, staged, name)
    if (meshSourceOf(project) === 'agent') for (const name of await scriptedFiles(c)) await clone(c, staged, name)
    const incoming = attachmentFolder(c, r)
    for (const { name } of await incoming.list('work/requests/' + r.id)) await clone(incoming, staged, name)
    for (const { name, bytes } of pictures) await staged.write('work/requests/' + r.id + '/' + name, bytes)
    await clone(c, staged, PROJECT_FILE)
    return staged
  } catch (e) {
    await discardJob(c, r, { keepIncoming: true })
    throw e
  }
}

export async function discardJob(c, r, { keepIncoming = false } = {}) {
  const folder = jobFolder(c, r).folder
  await fs.rm(keepIncoming ? folder : path.dirname(folder), { recursive: true, force: true }).catch(() => {})
}

function withinRequest(before, after, r) {
  requireWizard(before.id === after.id && sourceStamp(before) === sourceStamp(after)
    && before.app?.features === after.app?.features && meshSourceOf(before) === meshSourceOf(after)
    && before.name === after.name && before.gazeScale === after.gazeScale
    && JSON.stringify(before.vrmMetadata) === JSON.stringify(after.vrmMetadata), 'conflict')
  if (!['images', 'image-fix'].includes(r.kind)) {
    requireWizard(imageStamp(before) === imageStamp(after) && JSON.stringify(guidesOf(before)) === JSON.stringify(guidesOf(after)), 'conflict')
  }
  if (r.kind === 'materials') {
    for (const part of ['head', 'body']) {
      const chosen = before.production.candidates[part].find(item => item.id === r.input[part])
      const returned = after.production?.candidates[part].find(item => item.id === after.production.selected[part])
      requireWizard(chosen && JSON.stringify(chosen) === JSON.stringify(returned), 'conflict')
    }
  }
  if (['rig', 'expressions', 'expressions-redo'].includes(r.kind)) {
    requireWizard(fittingStamp(before) === fittingStamp(after), 'conflict')
  }
  if (r.kind === 'regenerate') {
    const target = r.input.part
    requireWizard(after.production?.candidates[target].some(item => !before.production.candidates[target].some(old => old.id === item.id && old.sha256 === item.sha256)))
    const other = r.input.part === 'head' ? 'body' : 'head'
    requireWizard(meshStamp(before, other) === meshStamp(after, other), 'conflict')
  }
}

// The recipe is working material outside project.json. Retain the replaced files and the previous
// take-back point until the live project has been saved. No fallible copy follows that commit.
async function saveJob(c, staged, project, files, stamp, keep) {
  const backup = characterOf(path.join(path.dirname(staged.folder), 'backup', c.id))
  const previous = keep && await c.state(REQUEST_BASE_FILE)
  const copied = []
  let keeping = false
  try {
    if (meshSourceOf(project) === 'agent') {
      for (const name of await scriptedFiles(staged)) {
        const file = await regular(staged, name), old = await c.hashOf(name)
        if (old && old === await staged.hashOf(name)) continue
        if (old) await clone(c, backup, name)
        await c.take(name, file)
        copied.push({ name, old })
      }
    }
    keeping = !!keep
    await keep?.()
    const saved = await saveLocked(c, project, files, { expected: stamp })
    return saved.project
  } catch (e) {
    if (keeping) await c.keepState(REQUEST_BASE_FILE, previous)
    for (const { name, old } of copied.reverse()) {
      if (old) await c.take(name, await regular(backup, name))
      else await c.remove(name)
    }
    throw e
  }
}

/** A free request in a Wizard returns to Test run for another decision. */
export const wizardDestination = kind => kind.to ?? 'review'

/** The request store still holds the ticket. Recheck its input under the same lock as the one live write.
 *  In particular a file from the old generation may not be replaced in place: HU10 still needs those bytes. */
export async function publishJob(c, r, kind, keep) {
  const staged = jobFolder(c, r)
  return staged.held(() => c.held(async () => {
    const before = await readProject(c)
    requireWizard(before.stamp === r.wizard.base, 'conflict')
    const { project } = await readProject(staged)
    requireWizard(!kind.check(project, r.input))
    withinRequest(before.project, project, r)
    const files = c.files()
    for (const d of fileDescriptors(project)) {
      const file = await regular(staged, d.path)
      const existing = await c.hashOf(d.path)
      requireWizard(!existing || existing === d.sha256, 'conflict')
      if (!existing) files.setFile(d.path, file)
    }
    project.app = { ...project.app, step: wizardDestination(kind), finished: false }
    return saveJob(c, staged, project, files, before.stamp, keep)
  }))
}
