// Owner-only data next to (and never under) the folders served by /files and packed into a .charakit.
// Every mutation uses the live character lock. Pictures are immutable and written before the JSON which names them.
import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { atomicWrite, digest, hashFile } from '../store/atomic.mjs'
import { readProject, checkFiles, saveLocked } from '../store/project-folder.mjs'
import { StoreError } from '../store/paths.mjs'
import { imageInfo } from '../../../../packages/avatar/image-info.mjs'
import { decodePng } from '../../../../pipelines/avatar/early-place.mjs'
import { importImagePackage } from '../../../../packages/avatar/image-package.mjs'
import { THREE_VIEWS } from '../../../../packages/avatar/three-view-data.mjs'
import { IMAGE_KEYS, dropMarks } from '../../../../packages/avatar/steps/early-data.mjs'
import { MESH, NODES, PARTS, graphOf, requireWizard, review, viewsOf, newWizard } from './model.mjs'
import { reviewFile } from '../review-file.mjs'
import { assemblyKeys } from './assembly.mjs'
import { wizardFolder } from './staging.mjs'

const fileOf = c => path.join(wizardFolder(c), 'state.json')
const pictureDir = c => path.join(wizardFolder(c), 'pictures')
const isHash = h => typeof h === 'string' && /^[a-f0-9]{64}$/.test(h)
function pictureOf(c, id) {
  requireWizard(isHash(id), 'bad_request')
  return path.join(pictureDir(c), id)
}

export async function readWizard(c) {
  if (!c.folder) return null
  try {
    const state = JSON.parse(await fs.readFile(fileOf(c), 'utf8'))
    requireWizard(state?.version === 1 && typeof state.revision === 'string' && typeof state.active === 'boolean'
      && Array.isArray(state.references) && Array.isArray(state.queue)
      && NODES.every(id => Array.isArray(state.nodes?.[id]?.feedback)), 'broken')
    return state
  } catch (e) {
    if (e.code === 'ENOENT') return null
    if (e instanceof SyntaxError) throw new StoreError('broken', 'Wizard')
    throw e
  }
}
export const revisionOf = (state, stamp) => digest(state.revision + stamp)

function pictureInfo(bytes) {
  try { return imageInfo(bytes) } catch { throw new StoreError('invalid_image', 'Wizard') }
}
export async function savePicture(c, bytes) {
  pictureInfo(bytes)
  const picture = digest(bytes)
  await atomicWrite(pictureOf(c, picture), bytes)
  return picture
}
export async function loadPicture(c, picture) {
  const file = pictureOf(c, picture)
  const stat = await fs.lstat(file).catch(() => null)
  requireWizard(stat?.isFile() && stat.size <= 20 * 1024 ** 2, 'missing_file')
  const bytes = await fs.readFile(file)
  requireWizard(digest(bytes) === picture, 'broken_file')
  return { ...pictureInfo(bytes), bytes }
}

function evidence(comparison) {
  if (!comparison) return []
  return [comparison.picture, ...(comparison.reference ? [comparison.reference.picture] : []), ...Object.values(comparison.pictures ?? {}).map(p => p.picture)]
}
function keep(state) {
  return new Set([...state.references.map(r => r.picture), ...Object.values(state.nodes).flatMap(n =>
    [...evidence(n.comparison), ...evidence(n.previous), ...n.feedback.map(f => f.picture)])])
}

/** An interrupted upload, or one still being attached by a second tab, has a day of grace. */
async function tidy(c, state) {
  const kept = keep(state)
  for (const name of await fs.readdir(pictureDir(c))) {
    if (!isHash(name) || kept.has(name)) continue
    const file = pictureOf(c, name)
    if (Date.now() - (await fs.stat(file)).mtimeMs > 86400000) await fs.unlink(file)
  }
}

export async function writeWizard(c, state) {
  state.revision = randomUUID()
  await atomicWrite(fileOf(c), Buffer.from(JSON.stringify(state)))
  await tidy(c, state).catch(() => {})
}

/** Checking a page costs stats. At a decision or handoff recheck the actual bytes, too. */
export async function liveGraph(c, project, state, request, verify = false) {
  const missing = new Set()
  const present = async picture => {
    if (!isHash(picture)) return false
    const file = pictureOf(c, picture)
    try { return (await fs.lstat(file)).isFile() && (!verify || await hashFile(file) === picture) }
    catch { return false }
  }
  for (const id of NODES) {
    for (const picture of new Set(evidence(state.nodes[id].comparison))) if (!await present(picture)) missing.add(id)
  }
  const references = await Promise.all(state.references.map(r => present(r.picture)))
  const damaged = references.includes(false) || !await checkFiles(c, project, { verify }).then(() => true, () => false)
  const appearance = damaged ? {} : await assemblyKeys(c, project)
  return graphOf(project, state, { missing, damaged, request, appearance })
}

export async function wizardView(c, request) {
  const { project, stamp } = await readProject(c), state = await readWizard(c)
  if (!state) return { character: c.id, exists: false, active: false }
  const graph = await liveGraph(c, project, state, request)
  return {
    character: c.id, exists: true, active: state.active, paused: state.paused, revision: revisionOf(state, stamp),
    updatedAt: project.savedAt, references: state.references, queue: state.queue, ...graph,
  }
}

// Ignore a new prompt or filename on the same PNG. The original bytes are retained for viewing.
function pixels(bytes, picture) {
  const { width, height, mime } = pictureInfo(bytes)
  if (mime !== 'image/png') return picture
  const image = decodePng(bytes)
  return image ? digest(width + 'x' + height + ':' + digest(image.data)) : picture
}
async function sheet(c, project, prior) {
  const views = viewsOf(project), pictures = {}, changes = []
  for (const key of IMAGE_KEYS) {
    const bytes = await c.read(views[key].path), picture = await savePicture(c, bytes)
    const print = pixels(bytes, picture)
    pictures[key] = { picture, print }
    if (prior && prior.pictures?.[key]?.print !== print) changes.push(key)
  }
  requireWizard(prior?.decision !== 'rejected' || changes.length > 0)
  return { picture: pictures['head-front'].picture, pictures, changes }
}

/** One or several of the eight production slots, plus the three guides. Replacing an
 *  image before Meshes is safe. Later on the owner first goes back using the usual
 *  warning and optional copy. Late guides change only the fit. */
async function importPictures(c, project, stamp, state, slots) {
  requireWizard(slots?.length && new Set(slots.map(s => s.slot)).size === slots.length, 'bad_request')
  const graph = await liveGraph(c, project, state, null, true)
  requireWizard(graph.nodes.ideation.approved && !graph.finished)
  const images = [], entries = {}
  for (const { slot, picture } of slots) {
    const { bytes, mime } = await loadPicture(c, picture)
    requireWizard(mime === 'image/png' && decodePng(bytes), 'invalid_image')
    if (IMAGE_KEYS.includes(slot)) {
      requireWizard(['source', 'images'].includes(graph.step), 'bad_stage')
      entries[slot.replace('-', '/') + '.png'] = bytes
      images.push(slot)
    } else {
      const view = slot.slice('guide-'.length)
      requireWizard(slot.startsWith('guide-') && THREE_VIEWS.includes(view), 'bad_request')
      requireWizard(['source', 'images', 'candidates', 'proportion'].includes(graph.step), 'bad_stage')
      entries['three-view/' + view + '.png'] = bytes
    }
  }
  const files = c.files()
  await importImagePackage(project, files, entries)
  dropMarks(project, images)
  if (images.length) project.app = { ...project.app, step: 'images' }
  // The changed project stamp is the new revision. No second state write is needed.
  await saveLocked(c, project, files, { expected: stamp })
}

/** The caller holds the project request queue and then the character, in that order. */
export async function changeWizard(c, body, request) {
  const { project, stamp } = await readProject(c)
  const current = await readWizard(c)
  const { action, node: id, picture } = body
  const note = body.note?.trim() ?? ''
  if (action === 'start') {
    requireWizard(!request, 'locked')
    requireWizard(!current, 'conflict')
    return writeWizard(c, newWizard())
  }
  requireWizard(current && revisionOf(current, stamp) === body.revision, 'conflict')
  requireWizard(current.active || action === 'resume', 'bad_stage')
  if (action === 'pause' || action === 'resume' || action === 'leave') {
    // A job copied in Steps while the Wizard was off has the live folder. Let it
    // finish or close before resuming decisions, just as on the first start.
    if (action === 'leave' || !current.active) requireWizard(!request, 'locked')
    current.active = action !== 'leave'
    current.paused = action === 'pause'
  } else {
    requireWizard(!current.paused, 'bad_stage')
    if (action === 'images') {
      requireWizard(!request, 'locked')
      return importPictures(c, project, stamp, current, body.slots)
    }
    if (picture && action !== 'remove-reference') await loadPicture(c, picture)
    if (action === 'queue' || action === 'unqueue') {
      requireWizard(NODES.includes(id), 'bad_request')
      current.queue = current.queue.filter(q => q.node !== id)
      if (action === 'queue') current.queue.push({ node: id, at: new Date().toISOString() })
    } else if (action === 'reference' || action === 'remove-reference') {
      requireWizard(!request, 'locked')
      requireWizard(isHash(picture), 'bad_request')
      current.references = current.references.filter(r => r.picture !== picture)
      if (action === 'reference') {
        requireWizard(current.references.length < 12, 'too_large')
        current.references.push({ picture, note })
      }
    } else {
      requireWizard(NODES.includes(id), 'bad_request')
      requireWizard(action === 'feedback' || !request, 'locked')
      const graph = await liveGraph(c, project, current, request, action === 'approve')
      const node = graph.nodes[id]
      const input = { action, note, comparison: body.comparison, checks: body.checks, picture }
      if (action === 'submit') {
        requireWizard(node.submit)
        if (id === 'ideation') input.picture = await savePicture(c, await c.read(project.sourceImage))
        else if (id === 'preview') Object.assign(input, await sheet(c, project, node.comparison))
        else if (PARTS.includes(id)) {
          const slot = MESH[id] + '-' + (body.view ?? 'front')
          const ref = current.nodes.preview.comparison.pictures?.[slot]
          requireWizard(ref && picture)
          input.reference = { slot, picture: ref.picture }
        }
      }
      review(current, node, input)
      if (action === 'approve' && id === 'result') current.nodes.result.comparison.output = digest(await reviewFile(c, project))
      if (action === 'approve') current.queue = current.queue.filter(q => q.node !== id)
    }
  }
  return writeWizard(c, current)
}
