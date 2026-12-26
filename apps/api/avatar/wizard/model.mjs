// One decision per thing the artist looks at. The workshop still owns every production file and its step.
// A key names content, never a generation number: taking back a job can bring the same work back.
import { randomUUID } from 'node:crypto'
import { digest } from '../store/atomic.mjs'
import { StoreError } from '../store/paths.mjs'
import { progressOf } from '../store/progress.mjs'
import { hasAssembly, hasCandidates, isWeighted, sourceStamp } from '../../../../packages/avatar/journey.mjs'
import { selectedCandidates } from '../../../../packages/avatar/production.mjs'
import { IMAGE_KEYS, meshSourceOf, slotOf } from '../../../../packages/avatar/steps/early-data.mjs'
import { THREE_VIEWS } from '../../../../packages/avatar/three-view-data.mjs'
import { currentReviewVRM } from '../../../../packages/avatar/review-vrm.mjs'
import { currentExpressionIntegration } from '../../../../packages/avatar/expression-authoring.mjs'

export const PARTS = ['body', 'head', 'hair', 'clothing']
export const NODES = ['ideation', 'preview', ...PARTS, 'fitting', 'result']
export const MESH = { body: 'body', clothing: 'body', head: 'head', hair: 'head' }
const BIND = { hair: 'head', clothing: 'body' }
const hash = (...values) => digest(JSON.stringify(values))
export const newWizard = () => ({
  version: 1, revision: randomUUID(), active: true, paused: false, references: [], queue: [],
  nodes: Object.fromEntries(NODES.map(id => [id, { feedback: [] }])),
})

export function viewsOf(p) {
  const l = p.imageLibrary
  return Object.fromEntries(IMAGE_KEYS.map(key => [key, l?.versions.find(v => v.id === l.slots[slotOf(key)]?.adopted)]))
}

const model = (a, appearance) => a && [appearance ?? a.sha256, a.orientation, a.normalization, a.resources?.map(r => r.sha256)]
const candidate = (p, mesh) => selectedCandidates(p)[mesh] ?? p.production?.candidates[mesh].at(-1)
export const meshStamp = (p, mesh) => hash(model(candidate(p, mesh)))

/** A head and its hair start as a single choice. A separate hair asset can subsequently change on its own.
 *  The clothed body stays one asset. A placement edit belongs only to fitting. */
function partsOf(p, views, concept, appearance = {}) {
  const asset = role => model(p.assets.find(a => a.role === role), appearance[role])
  const branch = mesh => hash(concept, meshSourceOf(p), IMAGE_KEYS.filter(k => k.startsWith(mesh)).map(k => views[k]?.sha256), meshStamp(p, mesh))
  const head = hash(branch('head'), asset('head_neutral'))
  const body = hash(branch('body'), asset('body'))
  return { head, hair: hash(head, asset('hair')), body, clothing: hash(body, 'clothing') }
}

export const guidesOf = p => THREE_VIEWS.map(v => p.assets.find(a => a.path === p.threeViews?.views[v]?.path)?.sha256)

// A rig adds its own assembled transform. Only the placements the user fitted count here.
export function fittingStamp(p, parts = partsOf(p, viewsOf(p), sourceStamp(p)), guides = guidesOf(p)) {
  return hash(parts, ['body', 'head', 'hair'].map(role => p.placements?.[role]), guides)
}

const touched = (request, id) => {
  const { kind, input } = request
  if (kind === 'regenerate') return MESH[id] === input.part
  if (kind === 'models' || kind === 'materials') return PARTS.includes(id)
  if (kind === 'images' || kind === 'image-fix') return id === 'preview'
  return id === (kind === 'rig' ? 'fitting' : 'result')
}
const pending = r => r.stale ? 'overdue' : r.stage === 'failed' ? 'error' : r.stage === 'copied' ? 'waiting'
  : Date.now() - Date.parse(r.seenAt) > 120000 ? 'inactive' : 'working'

/** Dependencies that unlock design work differ from those for a decision. Only current, complete
 *  comparisons count. Dropping the assembly temporarily suspends all four without erasing them. */
export function graphOf(p, state, { request, missing = new Set(), damaged = false, appearance } = {}) {
  const { step, finished } = progressOf(p)
  const views = viewsOf(p), refs = state.references.map(r => [r.picture, r.note])
  const images = IMAGE_KEYS.filter(k => views[k]).length
  const guides = guidesOf(p)
  const concept = hash(sourceStamp(p), p.app?.features ?? '', refs)
  const preview = hash(concept, IMAGE_KEYS.map(k => views[k]?.sha256))
  const parts = partsOf(p, views, concept, appearance), assembled = hasAssembly(p), vrm = currentReviewVRM(p)
  const hasAuthor = !!p.vrmMetadata?.authors?.[0]?.trim()
  const integrated = !!(vrm && isWeighted(p) && currentExpressionIntegration(p))
  const fitting = fittingStamp(p, parts, guides)
  const result = hash(fitting, vrm?.sha256, p.gazeScale ?? 1, p.name, p.vrmMetadata, p.expressionAuthoring?.integration)
  const keys = { ideation: concept, preview, ...parts, fitting, result }
  const nodes = {}
  const approved = id => nodes[id].approved
  for (const id of NODES) {
    const { comparison, previous, feedback } = state.nodes[id]
    const blockers = id === 'ideation' ? [] : id === 'preview' ? ['ideation'] : id === 'fitting' ? PARTS
      : id === 'result' ? ['fitting'] : ['preview']
    const needs = blockers.filter(dep => !approved(dep))
    const bind = BIND[id] && !approved(BIND[id]) ? BIND[id] : null
    const ready = id === 'ideation' ? !!sourceStamp(p)
      : id === 'preview' ? images === 8
      : id === 'fitting' ? assembled && guides.every(Boolean)
      : id === 'result' ? step === 'review' && integrated && hasAuthor && !p.vrmExport
      : assembled
    const key = keys[id]
    const same = comparison?.key === key
    const lost = missing.has(id) || damaged
    const available = !needs.length && !bind && ready && !damaged
    const eligible = available && !lost
    const valid = eligible && same && comparison.decision === 'approved'
    const rejected = same && comparison.decision === 'rejected'
    const job = request && touched(request, id)
    const queued = state.queue.findIndex(q => q.node === id)
    const status = job ? pending(request)
      : valid ? 'approved'
      : state.paused ? 'paused'
      : needs.length ? 'locked'
      : lost ? 'error'
      : rejected ? 'rejected'
      : queued >= 0 ? 'queued'
      : comparison && !same ? 'stale'
      : eligible && same ? 'review' : 'ready'
    nodes[id] = {
      id, key, status, approved: valid, needs, bind, ready, lost, queued,
      submit: available && !valid && !rejected,
      approve: eligible && same && !comparison.decision,
      reject: eligible && same && !rejected,
      comparison, previous, feedback,
    }
  }
  return {
    step, finished, hasAuthor, integrated, images, guides: guides.filter(Boolean).length, assembled, candidates: !!hasCandidates(p),
    source: meshSourceOf(p), nodes, count: PARTS.filter(approved).length,
    next: NODES.find(id => !approved(id) && !nodes[id].needs.length && !nodes[id].bind) ?? 'result',
  }
}

export function requireWizard(test, code = 'not_ready') {
  if (!test) throw new StoreError(code, code)
}

/** Only called under the character lock, after checking the revision of both the Wizard and project.json. */
export function review(state, node, { action, comparison, picture, pictures, changes, note, checks, reference }) {
  const at = new Date().toISOString(), entry = state.nodes[node.id]
  if (action === 'submit') {
    requireWizard(node.submit && picture)
    if (entry.comparison) entry.previous = entry.comparison
    entry.comparison = { id: randomUUID(), key: node.key, at, picture, pictures, changes, reference }
    return
  }
  if (action === 'approve' || action === 'reject') {
    requireWizard(entry.comparison && comparison === entry.comparison.id, 'conflict')
    requireWizard(node[action])
    if (action === 'approve' && ['fitting', 'result'].includes(node.id)) requireWizard(checks === true)
    Object.assign(entry.comparison, { decision: action === 'approve' ? 'approved' : 'rejected', decidedAt: at })
    if (action === 'approve') return
  }
  requireWizard(action === 'reject' || action === 'feedback', 'bad_request')
  requireWizard(note || picture, 'bad_request')
  entry.feedback.push({ at, note, picture, key: node.key, comparison: comparison ?? null, returned: action === 'reject' })
  entry.feedback = entry.feedback.slice(-30)
}
