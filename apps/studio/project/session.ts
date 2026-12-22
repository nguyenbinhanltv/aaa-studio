import { resources } from './installed'
import { activeProject } from './storage'
import { captureParts, openParts, type Parts, type Refusal } from './extensions'
import { savingFrom } from './parts'

export type Model = { id: string; label: string; rev: number }
/** A saved model as an item of the Studio: `model:<id>` (apps/studio/characters/saved.ts). */
export const MODEL_ITEM = 'model:'
/** The shared working document. Each tool's data is a part of `extensions` (extensions.ts), never a field here. */
export type Workspace = {
  note: string
  labels: Record<string, string>
  removed: string[]
  view: string
  models: Model[]
  extensions: Parts
}
export type DocumentState = {
  project: string
  revision: number
  state: Workspace
  modelHashes?: Record<string, string>
  backups: number[]
  /** When each backup was made (ms), in the same order; an older local API leaves it out. */
  backupTimes?: number[]
}
type Api = {
  ready: Promise<unknown>
  choose: (id: string) => Promise<unknown>
  characters: { show?: (model: Model) => Promise<boolean>; open: (f: File) => Promise<unknown> }
  snapshot: () => unknown
  restore: (data: unknown) => Promise<unknown>
}
export function studio() {
  return (window as unknown as { __studio?: Api }).__studio
}
export async function request<T = DocumentState>(body?: unknown): Promise<T> {
  if (oldServer && body && typeof body === 'object' && 'state' in body)
    body = { ...body, state: toFormat1((body as { state: Workspace }).state) }
  const response = await fetch(`/__studio/projects/${activeProject()}/editor`, {
    method: body ? 'POST' : 'GET',
    cache: 'no-store',
    redirect: 'error',
    headers: { 'X-Studio': '1', 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30000),
  })
  const result = await response.json()
  if (!response.ok) throw Error(result.code)
  return result
}
let current: DocumentState | undefined
/** The document whose parts the Studio's tools received (openParts). */
let applied: DocumentState | undefined
savingFrom(() => current?.revision ?? 0)
// Format 1 (apps/api/editor.ts LEGACY): four tools' data were fields of the document. The server still sends them for
// older readers; the Studio reads only `extensions`, and builds it from these fields when an older editor server sends
// none (then it also saves in format 1). Frozen: new tools never add a row.
const FORMAT1 = { cues: 'cue-levels', presets: 'vfx.presets', shaders: 'shader.presets', prism: 'prism.presets' } as const
let oldServer = false
function fromServer(state: Workspace & Partial<Record<keyof typeof FORMAT1, unknown>>): Workspace {
  oldServer = !state.extensions
  const extensions: Parts = state.extensions ?? {}
  for (const [field, id] of Object.entries(FORMAT1)) {
    const value = state[field as keyof typeof FORMAT1]
    if (oldServer && value !== undefined) extensions[id] = { version: 1, data: value }
    delete state[field as keyof typeof FORMAT1]
  }
  state.extensions = extensions
  state.view = viewNow(state)
  return state
}
/** U4.8: the data-only editor had a view of its own, `{ item, clip, t, mode }`; read as a state of the one shell
 *  (apps/studio/state.ts). The next save writes the shell's. */
function viewNow({ view, models }: Workspace) {
  const old = /^\{"item":.*"mode":"(light|dark)"\}$/.exec(view)
  if (!old) return view
  const { item, clip, t } = JSON.parse(view)
  return JSON.stringify({
    ws: 'animation',
    item: item ? (models.some((m) => m.id === item) ? MODEL_ITEM + item : item) : undefined,
    clip: clip || undefined,
    t: clip ? t : undefined,
    arena: old[1] === 'dark' ? 'neutral-grid:dark' : 'studio',
  })
}
function toFormat1({ extensions, ...state }: Workspace) {
  const field = (id: string, empty: unknown) => (extensions[id]?.version === 1 ? extensions[id].data : empty)
  return {
    ...state,
    cues: field(FORMAT1.cues, {}),
    presets: field(FORMAT1.presets, ''),
    shaders: field(FORMAT1.shaders, ''),
    prism: field(FORMAT1.prism, ''),
  }
}
let inFlight: Promise<DocumentState> | undefined
export const lastSaved = () => current
/** U2.3: told each document the Studio accepts (read, saved, reset), so the saved models follow Tài nguyên. */
const watchers = new Set<(doc: DocumentState) => void>()
export function watchDocument(fn: (doc: DocumentState) => void) {
  watchers.add(fn)
  if (current) fn(current)
  return () => void watchers.delete(fn)
}
export function accept(doc: DocumentState) {
  if (doc.project !== activeProject()) throw Error('WRONG_PROJECT')
  fromServer(doc.state)
  current = doc
  for (const fn of watchers)
    try {
      fn(doc)
    } catch (e) {
      console.warn('document watcher', e)
    }
  // Every registered part receives its data: cue levels reach the project's mixer, presets this project's browser keys.
  if (studio()) {
    applied = doc
    openParts(doc.state.extensions, doc.revision)
  }
  return doc
}
export function connect() {
  if (current) return Promise.resolve(current)
  return (inFlight ??= request()
    .then(accept)
    .finally(() => {
      inFlight = undefined
    }))
}
/** Before a save: every registered tool's part, and in the Studio the view. Returns the parts kept at their saved value. */
export function capture(state: Workspace): Refusal[] {
  const { parts, refused } = captureParts(state.extensions)
  state.extensions = parts
  const api = studio()
  if (api) state.view = JSON.stringify(api.snapshot())
  return refused
}
export async function modelBytes(id: string) {
  const res = await request<{ base64: string }>({ action: 'model', id })
  return Uint8Array.from(atob(res.base64), (c) => c.charCodeAt(0))
}
export async function pinnedModel(pin: { sha256: string; file: string; legacyLabel: string }) {
  const { modelHashes, state } = await connect()
  // Older editor servers only send labels. These are hints, never proof of identity.
  const model = state.models.find((m) =>
    modelHashes ? modelHashes[m.id] === pin.sha256 : [pin.file, pin.legacyLabel].includes(m.label),
  )
  if (!model) throw Error('NOT_FOUND')
  const bytes = await modelBytes(model.id)
  // Another editor can replace the file between the two reads.
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const hex = Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, '0')).join('')
  if (hex !== pin.sha256) throw Error('STALE_BASE')
  return bytes.buffer
}
export async function showModel(item: Model) {
  const api = studio()
  if (!api) throw Error('NO_STUDIO')
  if (api.characters.show && await api.characters.show(item)) return
  const hash = current?.modelHashes?.[item.id]
  const pin = hash && (await resources()).pins[hash]
  if (pin) {
    await api.choose(pin)
    return
  }
  const bytes = await modelBytes(item.id)
  await api.characters.open(
    new File([bytes], item.label.replace(/\.(glb|vrm)$/i, '') + '.glb', { type: 'model/gltf-binary' }),
  )
}
export async function resumeProject() {
  const saved = await connect()
  const api = studio()
  if (!api) return
  await resources()
  if (saved!==current) return
  // A document read before the Studio existed (a pinned model at boot) reaches the tools now.
  if (applied !== saved) {
    applied = saved
    openParts(saved.state.extensions, saved.revision)
  }
  const q = initialQuery
  const asked = q.get('model')
  const model = saved.state.models.find((m) => m.id === asked)
  if (model) await showModel(model)
  // A character finished in Xưởng nhân vật, as the data-only editor's addresses named it.
  else if (asked?.startsWith('avatar:')) await api.restore({ item: asked })
  else if (saved.state.view && [...q.keys()].every((k) => k === 'project'))
    await api.restore(JSON.parse(saved.state.view))
}
const initialQuery = new URLSearchParams(location.search)
