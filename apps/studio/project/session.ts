import type { ModelFact } from '../../../packages/core/model-facts'
import { t } from '../lang'
import { resources } from './installed'
import { activeProject, projectKey } from './storage'
import { captureParts, extensions, openParts, readPart, type DocumentExtension, type Parts, type Refusal } from './extensions'
import { savingFrom } from './parts'
import { observe } from './motion-stats'
import { allowTeam } from './authoring'
import { entriesOf } from '../../../packages/project-api/join'
import { differences, rebase, rebasePart, same, type Choices, type Conflict, type Names } from './rebase'
import { keptView, placeKey, samePlace } from './place'
import { announceSave, joinWindows } from './windows'

// The page's one copy of the project's working document, and what of the Studio is not in it yet (U4.5):
//   current   the document the store holds, as last read or saved
//   origin    what this window's unsaved work started from: `current`, but for a part or a view both this window and the
//             store changed, which keeps the older one until a save asks (rebase.ts)
//   place     the view as it was when the project opened or was last saved (trackPlace)
// saveDocument() is the one way to save: it joins this window's edits with what another window saved meanwhile and asks
// about a field both changed. A save tells the other windows of this browser (windows.ts); followWindows() hears theirs, and
// those made outside this browser.

export type Model = { id: string; label: string; rev: number }
/** A saved model as an item of the Studio: `model:<id>` (apps/studio/characters/saved.ts). */
export const MODEL_ITEM = 'model:'
/** A character finished in the workshop: `avatar:<id>` (apps/studio/characters/project.ts). */
export const MADE_ITEM = 'avatar:'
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
  motionTeam?: boolean
  revision: number
  state: Workspace
  modelHashes?: Record<string, string>
  modelRights?: Record<string, ModelRights>
  backups: number[]
  /** When this revision was saved (ms): none before the first save, or from an older local API. */
  savedAt?: number
}
type Api = {
  ready: Promise<unknown>
  choose: (id: string) => Promise<unknown>
  characters: { show?: (model: Model) => Promise<boolean>; open: (f: File) => Promise<unknown>; project?: { refresh(): Promise<boolean> } }
  avatar?: { open(id: string): Promise<boolean> }
  snapshot: () => unknown
  restore: (data: unknown) => Promise<unknown>
}
export function studio() {
  return (window as unknown as { __studio?: Api }).__studio
}
async function request<T = DocumentState>(body?: unknown): Promise<T> {
  if (oldServer && body && typeof body === 'object' && 'state' in body)
    body = { ...body, state: toFormat1((body as { state: Workspace }).state) }
  return ask('editor', 'application/json', body ? JSON.stringify(body) : undefined, 30000)
}
/** Send a model's file as it is; a save then names it by the SHA-256 that comes back. A slow line needs its time. */
const sendModel = async (file: Blob) => (await ask<{ hash: string }>('models', 'model/gltf-binary', file, 15 * 60000)).hash
/** `file`: reads an answer that is one; the browser may keep it and asks whether it is still the same. */
async function ask<T>(what: string, type: string, body: BodyInit | undefined, limit: number, file?: (response: Response) => Promise<T>): Promise<T> {
  let ok: boolean, result
  try {
    const response = await fetch(`/__studio/projects/${activeProject()}/${what}`, {
      method: body ? 'POST' : 'GET',
      cache: file ? 'no-cache' : 'no-store',
      redirect: 'error',
      headers: { 'X-Studio': '1', 'X-Studio-By': 'Studio', 'Content-Type': type },
      body,
      signal: AbortSignal.timeout(limit),
    })
    ok = response.ok
    result = await (ok && file ? file(response) : response.json())
  } catch (e) {
    // Nothing answered, or something that is not the store did; the words are in errors.ts.
    throw Error((e as Error).name === 'TimeoutError' ? 'SLOW_ANSWER' : 'NO_ANSWER', { cause: e })
  }
  if (!ok) throw Error(result.code)
  return result
}
let current: DocumentState | undefined
let origin: Workspace | undefined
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
  state.view = viewNow(state.view, state.models)
  return state
}
/** U4.8: the data-only editor had a view of its own, `{ item, clip, t, mode }`: read as the state of the one shell it
 *  stands for (apps/studio/state.ts). The next save writes the shell's. */
function viewNow(view: string, models: Model[]) {
  try {
    const { item, clip, t, mode, ws } = JSON.parse(view)
    if (ws || (mode !== 'light' && mode !== 'dark')) return view
    return JSON.stringify({
      v: 2,
      ws: 'animation',
      item: models.some((m) => m.id === item) ? MODEL_ITEM + item : item || undefined,
      arena: mode === 'dark' ? 'neutral-grid:dark' : 'studio',
      ...(clip && { clip, t }),
    })
  } catch {
    return view
  }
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
/** U2.3: told each document the Studio accepts (read, saved, reset), so the saved models follow Tài nguyên. `here`: this
 *  window made it, so it is no other window's save. */
type Watcher = (doc: DocumentState, here?: boolean) => void
const watchers = new Set<Watcher>()
export function watchDocument(fn: Watcher) {
  watchers.add(fn)
  if (current) fn(current)
  return () => void watchers.delete(fn)
}
/** What unsaved data started from: the tools' parts, and the view where this page has one of its own. */
type Start = { extensions: Parts; view?: string }
/** Take a document as the project's. What is not saved here, told by `from`, stays on top of it; 'replace' gives every
 *  tool the document's own data (a reset, a restore). */
function accept(doc: DocumentState, from: Start | 'replace' = remembered(), here = false) {
  if (doc.project !== activeProject()) throw Error('WRONG_PROJECT')
  fromServer(doc.state)
  current = doc
  allowTeam(doc.project, doc.motionTeam === true)
  origin = doc.state
  if (doc.revision) firstParts = undefined
  // Every registered part receives its data: cue levels reach the project's mixer, presets this project's browser keys.
  if (studio()) deliver(doc, from)
  for (const fn of watchers)
    try {
      fn(doc, here)
    } catch (e) {
      console.warn('document watcher', e)
    }
  return doc
}
/** The tool holds other data than the part it started from. captureParts() leaves a refused part as it was given. */
const changedPart = (e: DocumentExtension, now: Parts, given: Parts, start: Parts) =>
  !!e.capture && now[e.id] !== given[e.id] && !same(now[e.id]?.data, readPart(e, start[e.id]))
function deliver(doc: DocumentState, from: Start | 'replace') {
  applied = doc
  const saved = doc.state.extensions
  const parts: Parts = { ...saved },
    start: Parts = { ...saved }
  let { view } = doc.state
  if (from !== 'replace') {
    const { parts: here, refused } = captureParts(saved)
    for (const e of extensions()) {
      const { id } = e
      // Over the limit, so it is in no document: it stays here, and what it started from too, until it is small enough.
      if (refused.some((r) => r.id === id && r.code === 'EXTENSION_LIMIT')) {
        const local = { version: e.version, data: e.capture!() }
        const before = from.extensions[id] ?? { version: e.version, data: e.empty() }
        parts[id] = local
        // Another tab can already have joined this save into the shared browser key,
        // making it too large. In that case a later deletion starts from this save.
        if (e.kept && e.entries && saved[id] && !same(before, saved[id])) {
          const { part, conflicts } = rebasePart(id, before, local, saved[id])
          // In whatever order the entries stand: which tab wrote them last is chance.
          if (!conflicts.length && same(entriesOf(part), entriesOf(local))) continue
        }
        start[id] = before
        continue
      }
      if (!Object.hasOwn(from.extensions, id) || !changedPart(e, here, saved, from.extensions)) continue
      const { part, conflicts } = rebasePart(id, from.extensions[id], here[id], saved[id])
      if (!part) continue
      if (conflicts.length) start[id] = from.extensions[id] // both changed it: the next save asks
      parts[id] = part
    }
    if (from.view !== undefined && placeMoved()) ({ view } = from)
  }
  origin = { ...doc.state, view, extensions: start }
  openParts(parts, doc.revision)
  remember(doc.revision, whole(start))
}
/** What the tools' data started from, said of every tool: a part the document does not have was the tool's empty one. Only
 *  what is remembered from an older page may say nothing of a part, and the tool takes the document's then. */
const whole = (parts: Parts): Parts => ({ ...Object.fromEntries(extensions().map((e) => [e.id, { version: e.version, data: e.empty() }])), ...parts })
// What this browser's kept data (extensions.ts `kept`: the presets) started from, so a page that closed without saving,
// or a second window opening, does not take a preset away: accept() finds the unsaved part by it.
function remember(revision: number, parts: Parts) {
  if (revision <= 0) return
  const kept = Object.fromEntries(extensions().flatMap(({ id, kept }) => (kept ? [[id, parts[id]]] : [])))
  try {
    localStorage.setItem(projectKey('synced'), JSON.stringify(kept))
  } catch {
    // No room for the copy: without it the next page takes the document's presets, as before.
    localStorage.removeItem(projectKey('synced'))
  }
}
function remembered(): Start {
  try {
    return { extensions: JSON.parse(localStorage.getItem(projectKey('synced')) ?? '{}') }
  } catch {
    return { extensions: {} }
  }
}
export function connect() {
  if (current) return Promise.resolve(current)
  return (inFlight ??= request()
    .then((doc) => accept(doc))
    .finally(() => {
      inFlight = undefined
    }))
}
/** The most characters the saved view may take (apps/api/editor.ts `view`). */
const VIEW_LIMIT = 16000
/** Before a save: every registered tool's part, and in the Studio the view. Returns the parts kept at their saved value. */
function capture(state: Workspace): Refusal[] {
  const { parts, refused } = captureParts(state.extensions)
  state.extensions = parts
  const api = studio()
  if (api) {
    const view = JSON.stringify(keptView(api.snapshot()))
    if (view.length <= VIEW_LIMIT) state.view = view
    else
      refused.push({
        id: 'view',
        code: 'VIEW_LIMIT',
        message: t('The view is {n} thousand characters long, over the limit of 16 thousand, so the view saved before is kept. Drop some held values in the Shader tab and save again. The rest of the project is still saved.', { n: Math.ceil(view.length / 1000) }),
      })
  }
  return refused
}

// ---- What is not saved yet (U4.5) -----------------------------------------------------------------------------------
/** Work of one tool that a save would lose: levels moved in the Thư viện SFX, not yet in the document. */
export interface UnsavedWork {
  /** What a person calls it: "Mức âm thanh dự án". */
  label: string
  changed(): boolean
  /** Write it into the document about to be edited or saved. */
  into(state: Workspace): void
  discard(): void
  /** The project has no place for it, so no save helps: it is named where it would be lost, not as something to save. */
  outside?: boolean
}
const works = new Set<UnsavedWork>()
export function trackUnsaved(work: UnsavedWork) {
  if (!works.size) addEventListener('beforeunload', askToLeave)
  works.add(work)
  return () => {
    works.delete(work)
    if (!works.size) removeEventListener('beforeunload', askToLeave)
  }
}
/** A reload, a closed tab or another address: the browser asks first while a tool holds work only this page has. The
 *  parts stay in the browser's storage and the view is kept for the next page (leavePlace), so they need no question. */
function askToLeave(e: BeforeUnloadEvent) {
  if (![...works].some((w) => w.changed())) return
  e.preventDefault()
  e.returnValue = ''
}
/** The page's view: `read()` gives it as a save would, `name` says one in words; `turning`: the camera goes round by
 *  itself now, so where it looks from is no change. */
export interface Place {
  read(): unknown
  name(view: unknown): string
  turning?(): boolean
}
let place: (Place & { seen: unknown }) | undefined
/** A copy: a tool may go on changing the lists it gave. */
const onScreen = (p: Place): unknown => JSON.parse(JSON.stringify(p.read()))
/** From now on a view other than the one on screen is unsaved; called once the page has opened on its view. A page that
 *  goes away with an unsaved view leaves it for leftPlace(), so closing the tab loses nothing. */
export function trackPlace(p: Place) {
  place = { ...p, seen: onScreen(p) }
  addEventListener('pagehide', leavePlace) // a page kept in the back-forward cache may never come back
  return () => {
    // The page is going for good: the session's cleanups run before this listener would.
    leavePlace()
    removeEventListener('pagehide', leavePlace)
    place = undefined
  }
}
let follows = 0
/** The stage moves with a document by itself: the model on it was deleted (Xóa) or has another file (Thay tệp). Where that
 *  leaves it is the project's doing, not a view the user has yet to save. */
export function stageFollows(move: () => Promise<unknown>) {
  if (placeMoved()) return void move()
  follows++
  void move()
    .catch(() => {})
    .then(() => {
      follows--
      settlePlace()
    })
}
function placeMoved() {
  if (!place || follows) return false
  const turning = place.turning?.()
  return placeKey(place.read(), turning) !== placeKey(place.seen, turning)
}
/** `view` (by default the one on screen), as the page reads it, is what the project has now. */
function settlePlace(view: unknown = place && onScreen(place)) {
  if (place) place.seen = view
  localStorage.removeItem(projectKey('left'))
}
function leavePlace() {
  if (!placeMoved()) return
  try {
    localStorage.setItem(projectKey('left'), JSON.stringify(keptView(place!.read())))
  } catch {
    // No room: the view alone is lost, as a closed tab always lost it.
  }
}
/** The view a page of this browser went away with unsaved, once; undefined when it is the one on screen. */
export function leftPlace(): { view: unknown; name: string } | undefined {
  const key = projectKey('left')
  try {
    const view: unknown = JSON.parse(viewNow(localStorage.getItem(key) ?? 'null', current?.state.models ?? []))
    localStorage.removeItem(key)
    if (view && place && placeKey(view) !== placeKey(place.read())) return { view, name: place.name(view) }
  } catch {
    // Not a view: nothing to offer.
  }
}
/** The view stands on a model this same save takes out: opening the project there could only fail, so it keeps none. */
function viewGone({ view, models }: Workspace) {
  try {
    const item: unknown = JSON.parse(view || 'null')?.item
    return typeof item === 'string' && item.startsWith(MODEL_ITEM) && !models.some((m) => MODEL_ITEM + m.id === item)
  } catch {
    return false
  }
}
const viewWords = (view: string) => {
  try {
    return view ? (place?.name(JSON.parse(view)) ?? t('Another view')) : t('None yet')
  } catch {
    return t('Another view')
  }
}
/** A project never saved has no parts, while this browser may hold presets from before: what it held when it opened. */
let firstParts: Parts | undefined
/** The parts whose tool holds other data than the project. One too large, or not valid, is too; a newer Studio's part is
 *  not this window's. */
const changedParts = () => {
  const start = origin!.extensions,
    { parts: now, refused } = captureParts(start)
  return extensions().filter((e) => changedPart(e, now, start, firstParts ?? start) || refused.some((r) => r.id === e.id && r.code !== 'NEWER_EXTENSION'))
}
/** What this window holds that the project does not, in words, for the question before it closes: the view, each tool's
 *  part and each tool's own unsaved work. Empty before the page has opened. */
export function unsaved(): string[] {
  if (!origin || !studio()) return []
  return [...(placeMoved() ? [t('View')] : []), ...changedParts().map((e) => e.label), ...[...works].filter((w) => w.changed()).map((w) => w.label)]
}
const worksHere = (outside: boolean) => [...works].filter((w) => !!w.outside === outside && w.changed()).map((w) => w.label)
/** Values held in the Shader tab that the saved view does not hold. One given back is no work that could be lost. */
function valuesHeld() {
  const held = (view: unknown) => (view as { held?: Record<string, unknown> } | null | undefined)?.held ?? {}
  const saved = held(place?.seen)
  return Object.entries(held(place?.read())).some(([k, v]) => !same(v, saved[k]))
}
/** HU7: the work in this window that the project does not have, in words, for the mark on the Project button (unsaved.ts).
 *  Unlike unsaved() it leaves out where one looks from, which changes all the time, and what no save could take. */
export function unsavedWork(): string[] {
  if (!origin || !studio()) return []
  return [...(valuesHeld() ? [t('Held shader values')] : []), ...changedParts().map((e) => e.label), ...worksHere(false)]
}
/** The view on screen is not the one the project opens on: an address may have asked for another, which is no move. */
function viewDiffers() {
  if (!place || follows) return false
  return !samePlace(JSON.stringify(place.read()), current!.state.view, place.turning?.())
}
/** Whether a save would write something: that work, or another view. */
export const toSave = () => unsavedWork().length > 0 || (!!origin && !!studio() && viewDiffers())
/** The work here that no save can take, in words. */
export const outsideWork = () => worksHere(true)
/** Leave the view and the tools' data as the project has them. */
export function discardUnsaved() {
  for (const w of works) w.discard()
  if (current && studio()) deliver(current, 'replace')
  settlePlace()
}
/** The document to edit: the store's, with the tools' own unsaved work in it, and what it started from. */
export function draft(): { from: Workspace; state: Workspace } {
  const state = structuredClone(current!.state)
  for (const w of works) if (w.changed()) w.into(state)
  return { from: structuredClone(origin!), state }
}

// ---- Saving, and the other windows (U4.5) ---------------------------------------------------------------------------
let saving: Promise<unknown> = Promise.resolve()
/** Save `state`, whose edits started from `from`. What another window saved meanwhile is joined field by field; where
 *  both changed one field `ask` decides (null stops the save and leaves everything as it was). `joined` names what came
 *  from the other window. `id` stays the same on a retry, so an answer that was lost does not write twice. */
export function saveDocument(o: {
  from: Workspace
  state: Workspace
  id: string
  upload?: { label: string; file: Blob; replace?: string }
  /** What some models may be used for from now on, each for the file it was written for. */
  rights?: (Rights & { id: string; hash: string })[]
  names?: Names
  ask(conflicts: Conflict[]): Promise<Choices | null>
}): Promise<{ doc: DocumentState; refused: Refusal[]; joined: string[] }> {
  const run = async () => {
    const refused = capture(o.state)
    const seen = place && onScreen(place),
      options = { viewTouched: placeMoved(), sameView: samePlace, names: { view: viewWords, ...o.names } }
    const parts = { ...o.state.extensions },
      copies = { ...o.from.extensions },
      started = whole(origin!.extensions)
    // The tools' data is this window's, not the draft's: it may have taken another save since a panel made the draft.
    for (const e of extensions()) if (e.capture) copies[e.id] = origin!.extensions[e.id]
    // A part left out of this save still starts from what it did, and the project's copy in its place is no change made here.
    for (const { id } of refused) {
      parts[id] = started[id]
      copies[id] = o.state.extensions[id]
    }
    let from: Workspace = { ...o.from, extensions: copies },
      { state, id } = o
    let head = current!
    const joined = new Set<string>()
    const hash = o.upload && (await sendModel(o.upload.file))
    for (let tries = 0; ; tries++) {
      let next = rebase(from, state, head.state, options)
      if (next.conflicts.length) {
        const choices = await o.ask(next.conflicts)
        if (!choices) throw Error('SAVE_STOPPED')
        next = rebase(from, state, head.state, { ...options, choices })
      }
      for (const name of differences(state, next.state, samePlace)) joined.add(name)
      if (viewGone(next.state)) next.state.view = ''
      // Thay tệp of a model another window deleted: the file comes in as a model of its own.
      const upload = o.upload && { label: o.upload.label, hash, replace: next.state.models.some((m) => m.id === o.upload!.replace) ? o.upload.replace : undefined }
      // A model another window deleted takes its record with it; a finished character is not the document's to lose.
      const rights = o.rights?.filter((r) => !r.id.startsWith('local-') || next.state.models.some((m) => m.id === r.id))
      try {
        const doc = await request({ action: 'save', base: head.revision, request: id, state: next.state, upload, rights })
        announceSave(doc.revision)
        // The tools' data may have moved on while the save ran: what was captured is what it started from.
        accept(doc, { extensions: parts, view: next.state.view }, true)
        if (studio() && !refused.some((r) => r.id === 'view')) settlePlace(seen)
        return { doc, refused, joined: [...joined] }
      } catch (e) {
        if ((e as Error).message !== 'STALE_BASE' || tries >= 4) throw e
        const newer = await request()
        fromServer(newer.state)
        ;({ state } = next)
        from = head.state
        head = newer
        id = crypto.randomUUID()
      }
    }
  }
  const logSave = observe('project')
  const done = run()
  if (logSave) void done.then(r => logSave(true, { refused: r.refused.length }), () => logSave(false))
  saving = done.catch(() => {})
  return done
}
/** Reset the project, or bring an earlier save back: every tool takes the document's data. */
export function replaceDocument(action: 'reset' | 'restore', id: string, revision?: number) {
  const done = request({ action, base: current!.revision, request: id, revision }).then((doc) => {
    announceSave(doc.revision)
    accept(doc, 'replace', true)
    if (studio()) settlePlace()
    return doc
  })
  saving = done.catch(() => {})
  return done
}
/** Read the store again and take a newer document, with this window's unsaved work on top. */
export async function catchUp(here = false) {
  const before = current
  const doc = await request()
  if (!before || !current || doc.revision <= current.revision) return
  const start = origin!,
    viewTouched = placeMoved(),
    { parts } = captureParts(start.extensions)
  accept(doc, { ...start, extensions: whole(start.extensions) }, here)
  const mine: Workspace = { ...start, extensions: parts, view: viewTouched ? JSON.stringify(keptView(place!.read())) : start.view }
  const { conflicts } = rebase(start, mine, doc.state, { viewTouched, sameView: samePlace })
  return { changed: differences(before.state, doc.state, samePlace), clash: conflicts.map((c) => c.label) }
}
// ---- What agents change (apps/api/changes.ts) -----------------------------------------------------------------------
/** One thing an agent changed: the level of a sound, a model's name, a preset, the note or a model. */
export interface AgentChange {
  change: 'level' | 'name' | 'skill-preset' | 'shader-preset' | 'note' | 'model' | 'placed-effect' | 'placed-sound' | 'meant' | 'given' | 'motion-edit' | 'effect' | 'asset-name' | 'asset' | 'part'
  id: string
  name?: string
  how: 'added' | 'changed' | 'removed'
  /** Of a placed effect or sound: its id in the library, the item it is on, its clip and the frame it begins at. Of a mark: the item, the clip
   *  and the worst frame. Of a motion given: the item. */
  where?: { effect?: string; sound?: string; item: string; itemName?: string; clip?: string; frame?: number }
  from?: string | number
  to?: string | number
}
/** What one call of an agent changed; `undo`: something of it can still be put back. */
export interface AgentSet {
  revision: number
  at: number
  by: string | null
  changes: AgentChange[]
  undo: boolean
  undone: boolean
}
/** Whether agents may change the project, and what they did last; `may` says it anew. */
export const agentWork = (may?: 'look' | 'edit') => request<{ may: 'look' | 'edit'; tools: boolean; changes: AgentSet[] }>({ action: 'agents', may })
/** Undo what an agent changed; `left` was changed again since, and stays. */
export function undoAgent(revision: number) {
  const done = request<{ revision: number; changes: AgentChange[]; left?: AgentChange[] }>({ action: 'undo', revision }).then(async (r) => {
    announceSave(r.revision)
    await catchUp(true)
    return r
  })
  saving = done.catch(() => {})
  return done
}
/** `by`: the name of the program that saved; none when it was the Studio, or gave no name. `agent`: what it changed, when
 *  those were single changes, which can be undone. */
export type News = { changed: string[]; clash: string[]; by?: string; agent?: AgentSet } | { error: unknown }
/** The project was saved outside this window: its document is read at once and what it changed is told (a save that
 *  changed nothing is not). The returned function stops. */
export function followWindows(told: (news: News) => void): () => void {
  const ready = new Promise<void>((ok) => watchers.add(function first() {
    watchers.delete(first)
    ok()
  }))
  return joinWindows(async (revision, by) => {
    await saving // a save running here joins the two by itself
    await inFlight?.catch(() => {}) // the page is still reading the document, maybe the older one
    if (!current || revision <= current.revision) return
    try {
      const news = await catchUp()
      if (!news?.changed.length) return
      if (by === 'Studio') by = undefined
      const { revision: now } = current
      // Read after the news, so a save between the two is told by its own.
      const agent = by && (await agentWork().catch(() => undefined))?.changes.find((c) => c.revision === now && c.undo)
      told({ ...news, by, ...(agent && { agent }) })
    } catch (error) {
      // Coming back from the back-forward cache is no news by itself.
      if (revision !== Infinity) told({ error })
    }
  }, current ? Promise.resolve() : ready)
}
/** A saved model's file: the version the store's document uses, or the one asked for. */
export async function modelBytes(id: string, rev?: number) {
  const file = await ask<ArrayBuffer>(`models/${encodeURIComponent(id)}${rev ? '?rev=' + rev : ''}`, 'model/gltf-binary', undefined, 15 * 60000, (r) => r.arrayBuffer())
  return new Uint8Array(file)
}
/** What a model may be used for: only in this project, in a test package too, or in a published one. */
export type Scope = 'private' | 'local-test' | 'redistributable'
export interface Rights {
  scope: Scope
  author: string
  source: string
  licence: string
}
/** `forbids`: the file's own terms say it may not be passed on. */
export interface ModelRights extends Rights {
  forbids: boolean
}
/** One version of a model, with the numbers in its file (none for a file that says nothing sensible). */
export interface ModelVersion {
  rev: number
  created: number
  hash: string
  bytes: number
  triangles?: number
  bones?: number
  clips?: number
  /** What the Studio cannot read in it; left out when there is nothing. */
  unread?: ModelFact[]
  rights: Rights
  forbids: boolean
}
/** A saved model the document no longer names, as it was last: its file is there until it is deleted for good. */
export interface DeletedModel extends Model {
  hash: string
  versions: number
  bytes: number
  inBackup: boolean
}
/** A character finished in the workshop, at the version in use (`rev`). The document does not name it: its versions are
 *  the workshop's, its rights are kept beside them. */
export interface Character extends Model {
  hash: string
  versions: number
  rights: ModelRights
}
export const finishedCharacters = () => request<{ characters: Character[] }>({ action: 'characters' }).then((r) => r.characters)
export const modelVersions = (id: string) => request<{ versions: ModelVersion[] }>({ action: 'versions', id }).then((r) => r.versions)
export const deletedModels = () => request<{ deleted: DeletedModel[] }>({ action: 'deleted' }).then((r) => r.deleted)
/** A save of the project that is still kept. `action` is null for one from before the store wrote that down. */
export interface ProjectSave {
  revision: number
  at: number
  /** "Studio" for its own page, else the name a program or a member of the project goes by. */
  by: string | null
  action: 'save' | 'reset' | 'restore' | 'change' | 'undo' | 'deliver' | null
  changes?: AgentChange[]
}
/** Newest first, 50 at a time; `next` begins the page after. */
export const projectSaves = (before?: number) => request<{ revisions: ProjectSave[]; next: number | null }>({ action: 'saves', before })
/** The project as one save left it. `gone`: its models that were deleted for good since, which are left out. */
export const savedDocument = (revision: number) =>
  request<DocumentState & { gone: { id: string; label: string }[] }>({ action: 'saved', revision }).then((doc) => ({ ...doc, state: fromServer(doc.state) }))
/** Delete a deleted model for good; the bytes that came free. */
export const purgeModel = (id: string) => request<{ freed: number }>({ action: 'purge', id }).then((r) => r.freed)
/** The pictures the store has of these model files, by SHA-256 (./pictures.ts). */
export const modelPictures = (hashes: string[]) =>
  request<{ pictures: Record<string, string> }>({ action: 'pictures', hashes }).then((r) => r.pictures)
export const savePicture = (hash: string, base64: string) => request<unknown>({ action: 'picture', hash, base64 })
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
/** Whether the project is in an account of a hosted Studio: its server marks its pages (apps/host/server.ts). */
export const inAccount = () => !!document.documentElement.dataset.account
/** StudioServices.lacks (packages/project-api). */
export async function lacks(file: string | { sha256: string }) {
  if (!inAccount()) return false
  if (typeof file === 'string') return (await fetch(file, { method: 'HEAD' })).status === 404
  return !Object.values((await connect()).modelHashes ?? {}).includes(file.sha256)
}
/** Put a finished character on stage at the version in use, or open it in the workshop, where it is changed. */
export async function showCharacter(id: string, where: 'stage' | 'workshop') {
  const api = studio()
  if (!api) throw Error('NO_STUDIO')
  if (where === 'workshop') return api.avatar?.open(id)
  await api.characters.project?.refresh()
  await api.restore({ item: MADE_ITEM + id, ws: 'character' })
}
/** Put a saved model on stage; `rev`: another version than the one in use, as a file that is only looked at. */
export async function showModel(item: Model, rev = item.rev) {
  const api = studio()
  if (!api) throw Error('NO_STUDIO')
  if (rev !== current?.state.models.find((m) => m.id === item.id)?.rev) {
    const name = `${item.label.replace(/\.(glb|vrm)$/i, '')}, ${t('Version {version}', { version: rev })}.glb`
    await api.characters.open(new File([await modelBytes(item.id, rev)], name, { type: 'model/gltf-binary' }))
    return
  }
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
/** The page's tools are there: a document read before them (a pinned model at boot) reaches them now. Returns the tools
 *  whose unsaved data from an earlier page of this browser is still here. */
function openTools(): string[] {
  if (!current) return []
  if (applied !== current) deliver(current, remembered())
  if (current.revision) return changedParts().map((e) => e.label)
  firstParts = captureParts(current.state.extensions).parts
  return []
}
/** Bring the project's document to the page that just opened. `bare`: the address asked for nothing but the project, so
 *  it opened on the saved view; `kept` as openTools() says. */
export async function resumeProject(): Promise<{ bare: boolean; kept: string[] } | undefined> {
  const saved = await connect()
  const api = studio()
  if (!api) return
  await resources()
  if (saved!==current) return
  const kept = openTools()
  const q = initialQuery
  const bare = [...q.keys()].every((k) => k === 'project')
  const asked = q.get('model')
  const model = saved.state.models.find((m) => m.id === asked)
  if (model) await showModel(model, Number(q.get('version')) || undefined)
  // A character finished in Xưởng nhân vật, as the data-only editor's addresses named it.
  else if (asked?.startsWith(MADE_ITEM)) await (q.get('ws') === 'charakuru' ? api.avatar?.open(asked.slice(MADE_ITEM.length)) : api.restore({ item: asked }))
  else if (saved.state.view && bare) await api.restore(keptView(JSON.parse(saved.state.view)))
  return { bare, kept }
}
const initialQuery = new URLSearchParams(location.search)
