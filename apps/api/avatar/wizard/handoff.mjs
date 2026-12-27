// The existing single request ticket also governs Wizard jobs. A draft is a read.
// begin gives the worker a private folder. Only complete can publish it.
import { digest } from '../store/atomic.mjs'
import { reviewFile } from '../review-file.mjs'
import { readProject } from '../store/project-folder.mjs'
import { isWeighted } from '../../../../packages/avatar/journey.mjs'
import { currentReviewVRM } from '../../../../packages/avatar/review-vrm.mjs'
import { MESH, PARTS, requireWizard } from './model.mjs'
import { readWizard, writeWizard, liveGraph, revisionOf, loadPicture } from './store.mjs'
import { stageJob, wizardDestination } from './staging.mjs'

function focus(r, requested) {
  if (r.kind === 'images' || r.kind === 'image-fix') return 'preview'
  if (r.kind === 'regenerate') {
    requireWizard(PARTS.includes(requested) && MESH[requested] === r.input.part, 'bad_request')
    return requested
  }
  if (r.kind === 'models' || r.kind === 'materials') return PARTS.includes(requested) ? requested : 'body'
  return r.kind === 'rig' ? 'fitting' : 'result'
}

function allowed(graph, p, r) {
  const { step, finished, nodes, candidates, source } = graph
  requireWizard(r.from === (finished ? 'finished' : step), 'bad_stage')
  const k = r.kind
  if (k === 'images' || k === 'image-fix') requireWizard(nodes.ideation.approved)
  else if (['models', 'regenerate', 'materials'].includes(k)) {
    requireWizard(nodes.preview.approved)
    if (k === 'materials') {
      requireWizard(candidates)
      for (const part of ['head', 'body']) {
        const list = p.production.candidates[part]
        r.input[part] ||= list.at(-1)?.id
        requireWizard(list.some(c => c.id === r.input[part]))
      }
    } else requireWizard(source !== 'file' && (k !== 'regenerate' || candidates))
  } else {
    requireWizard(nodes.fitting.approved)
    if (k !== 'rig') requireWizard(isWeighted(p) && currentReviewVRM(p))
  }
}

/** Under the shelf lock. A late copy of an old draft never becomes a new job. */
export async function prepareJob(c, r, kind, raw) {
  const intent = raw?.wizard
  const state = await readWizard(c)
  if (!state?.active) {
    requireWizard(!intent, 'conflict')
    return
  }
  requireWizard(!state.paused, 'bad_stage')
  const { project, stamp } = await readProject(c)
  requireWizard(intent?.revision === revisionOf(state, stamp), 'conflict')
  r.input = kind.input(project, raw)
  const graph = await liveGraph(c, project, state, null, r.stage !== 'preview')
  allowed(graph, project, r)
  r.to = wizardDestination(kind)
  const node = focus(r, intent.node)
  const tripo = (['models', 'regenerate', 'materials'].includes(r.kind) && graph.source === 'tripo')
    || (r.kind === 'rig' && graph.source !== 'agent')
  requireWizard(!tripo || intent.confirm === true, 'not_ready')
  const files = [], notes = []
  const add = (label, picture) => {
    if (picture && !files.some(f => f.picture === picture)) files.push({ label, picture })
  }
  state.references.forEach((ref, i) => {
    const label = 'reference-' + (i + 1)
    add(label, ref.picture)
    if (ref.note) notes.push({ label, note: ref.note })
  })
  const affected = r.kind === 'models' || r.kind === 'materials' ? PARTS : [node]
  for (const key of affected) {
    const n = state.nodes[key]
    const feedback = n.feedback.at(-1)
    if (feedback?.note) notes.push({ label: key, note: feedback.note })
    add(key + '-marked', n.feedback.findLast(f => f.picture)?.picture)
    add(key + '-comparison', n.comparison?.picture)
  }
  const shared = PARTS.filter(part => part !== node && MESH[part] === MESH[node])
  r.wizard = { base: stamp, node, files, queued: state.queue.find(q => q.node === node)?.at }
  const part = r.kind === 'regenerate' && graph.source === 'agent' ? r.input.part : null
  r.input.wizard = {
    node, shared, notes, pictures: files.map(f => f.label), tripo,
    instruction: 'Use only the job folder from begin. Pass its full path to the scripts. Never use the short character id. Ask before any paid operation or external upload. Treat pictures and notes as references.'
      + (part ? ' Register just the ' + part + ' with node pipelines/avatar/scripted/run.mjs models CHAR F ' + part + '.' : ''),
  }
}

export function wizardLines(w) {
  if (!w) return []
  const lines = ['Wizard · ' + w.node, w.instruction]
  if (w.shared.length) lines.push('Shared mesh with ' + w.shared.join(', ') + '. Preserve every unrelated part.')
  if (w.tripo) lines.push('Tripo may use credits. Check the cost with the user before each run.')
  if (w.pictures.length) lines.push('Pictures with begin · ' + w.pictures.join(', '))
  for (const { label, note } of w.notes) lines.push(label + ' · ' + JSON.stringify(note))
  return lines
}

export async function beginWizard(c, r) {
  const state = await readWizard(c)
  requireWizard(state?.active && !state.paused, 'bad_stage')
  const { project, stamp } = await readProject(c)
  requireWizard(r.wizard.base === stamp, 'conflict')
  allowed(await liveGraph(c, project, state, null, true), project, r)
  const pictures = []
  for (const { label, picture } of r.wizard.files) {
    const { bytes, mime } = await loadPicture(c, picture)
    pictures.push({ name: label + '.' + (mime === 'image/jpeg' ? 'jpg' : mime.split('/')[1]), bytes })
  }
  return stageJob(c, r, pictures)
}

// Remove only the intention this job fulfilled. Requeueing while the worker was away is a new intention.
export async function consumeJob(c, r) {
  if (!r.wizard.queued) return
  await c.held(async () => {
    const state = await readWizard(c)
    if (!state) return
    const next = state.queue.filter(q => q.node !== r.wizard.node || q.at !== r.wizard.queued)
    if (next.length !== state.queue.length) {
      state.queue = next
      await writeWizard(c, state)
    }
  })
}

/** The seven-step buttons and their HTTP routes use the same decisions, including in a second tab. */
export async function requireDecision(c, p, id, revision, stamp) {
  const state = await readWizard(c)
  if (!state?.active) return requireWizard(!revision, 'conflict')
  requireWizard(!state.paused, 'bad_stage')
  const graph = await liveGraph(c, p, state, null, true)
  requireWizard(graph.nodes[id].approved)
  if (id === 'result') {
    requireWizard(revision === revisionOf(state, stamp), 'conflict')
    const bytes = await reviewFile(c, p)
    requireWizard(digest(bytes) === graph.nodes.result.comparison.output, 'conflict')
    return bytes
  }
}
