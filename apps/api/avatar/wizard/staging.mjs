// Only the request's own folder is handed to the worker. A cancelled or late registration can never
// overwrite the live project, even when the worker retries a save from a fresh project.json.
import fs from 'node:fs/promises'
import path from 'node:path'
import { characterOf, fileIn } from '../store/folders.mjs'
import { validId, PROJECT_FILE } from '../store/paths.mjs'
import { fileDescriptors } from '../store/prune.mjs'
import { readProject, saveLocked } from '../store/project-folder.mjs'
import { meshStamp, requireWizard } from './model.mjs'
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

/** Called once, before begin is acknowledged. Use separate inodes even on a volume without copy-on-write. */
export async function stageJob(c, r, pictures = []) {
  const staged = jobFolder(c, r), { project, stamp } = await readProject(c)
  requireWizard(stamp === r.wizard.base, 'conflict')
  await fs.mkdir(path.dirname(staged.folder), { recursive: true })
  await fs.mkdir(staged.folder)
  try {
    for (const { path: name } of fileDescriptors(project)) await clone(c, staged, name)
    for (const dir of ['work/marks', 'work/scripted-build', 'work/requests/' + r.id]) {
      for (const { name } of await c.list(dir)) await clone(c, staged, name)
    }
    for (const { name, bytes } of pictures) await staged.write('work/requests/' + r.id + '/' + name, bytes)
    await clone(c, staged, PROJECT_FILE)
    return staged
  } catch (e) {
    await discardJob(c, r)
    throw e
  }
}

export async function discardJob(c, r) {
  const dir = path.dirname(jobFolder(c, r).folder)
  await fs.rm(dir, { recursive: true, force: true }).catch(() => {})
}

function withinRequest(before, after, r) {
  requireWizard(before.id === after.id && sourceStamp(before) === sourceStamp(after)
    && before.app?.features === after.app?.features && meshSourceOf(before) === meshSourceOf(after)
    && before.name === after.name, 'conflict')
  if (!['images', 'image-fix'].includes(r.kind)) requireWizard(imageStamp(before) === imageStamp(after), 'conflict')
  if (r.kind === 'regenerate') {
    const other = r.input.part === 'head' ? 'body' : 'head'
    requireWizard(meshStamp(before, other) === meshStamp(after, other), 'conflict')
  }
}

/** The request store still holds the ticket. Recheck its input under the same lock as the one live write.
 *  In particular a file from the old generation may not be replaced in place: HU10 still needs those bytes. */
export async function publishJob(c, r, kind, keep) {
  const staged = jobFolder(c, r)
  return staged.held(() => c.held(async () => {
    const before = await readProject(c)
    requireWizard(before.stamp === r.wizard.base, 'conflict')
    const { project } = await readProject(staged)
    withinRequest(before.project, project, r)
    requireWizard(!kind.check(project, r.input))
    const files = c.files()
    for (const d of fileDescriptors(project)) {
      const file = await regular(staged, d.path)
      const existing = await c.hashOf(d.path)
      requireWizard(!existing || existing === d.sha256, 'conflict')
      if (!existing) files.setFile(d.path, file)
    }
    project.app = { ...project.app, step: kind.to || 'review', finished: false }
    await keep?.()
    const saved = await saveLocked(c, project, files, { expected: before.stamp })
    // The scripted builder uses the recipe, painted views and pass files again for rigging and expressions.
    for (const { name } of await staged.list('work/scripted-build')) {
      await c.take(name, await regular(staged, name))
    }
    return saved.project
  }))
}
