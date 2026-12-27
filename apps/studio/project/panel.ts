import { connectFold } from '../agent/connect'
import { int, num, t, tn } from '../lang'
import type { Project } from '../../../packages/project-api'
import type { ModelFact } from '../../../packages/core/model-facts'
import { badge, emptyState } from '../ui/bits'
import { button } from '../ui/button'
import { commands } from '../ui/commands'
import { anywhere, keyText } from '../ui/keymap'
import { dialog } from '../ui/dialog'
import { h } from '../ui/dom'
import { field, input, searchField, textarea } from '../ui/field'
import { finds, written as writtenOut } from '../ui/find'
import { icon, type IconName } from '../ui/icons'
import { select } from '../ui/select'
import { slider } from '../ui/slider'
import { effect } from '../ui/store'
import { tabs } from '../ui/tabs'
import { switchControl } from '../ui/toggle'
import { openToAgents } from '../agent/state'
import { changeLines, undoWords } from './agents'
import { localProjects, resources } from './installed'
import { KEPT, projectLink } from './links'
import { ownerName, shared } from './shared'
import { activeProject, projectTool } from './storage'
import { extensions, readPart, writePart } from './extensions'
import { cueLevels } from './parts'
import { projectErrorWords as message } from './errors'
import { askConflicts } from './conflicts'
import { downloadCommand } from './model-file'
import { nothingWords, saveCommand, saveWith } from './save'
import { differences } from './rebase'
import { samePlace } from './place'
import { drawPictures, pictureOf, readPictures, type Pictured } from './pictures'
import { dated, earlierSaves } from './saves'
import { factsOfFile, unreadWords } from './unread'
import {
  MADE_ITEM,
  MODEL_ITEM,
  agentWork,
  catchUp,
  connect,
  deletedModels,
  discardUnsaved,
  draft,
  finishedCharacters,
  followWindows,
  inAccount,
  lastSaved,
  modelBytes,
  modelVersions,
  purgeModel,
  replaceDocument,
  saveDocument,
  showCharacter,
  showModel,
  studio,
  toSave,
  unsaved,
  watchDocument,
  type Character,
  type DeletedModel,
  type Model,
  type ModelRights,
  type ModelVersion,
  type ProjectSave,
  type Rights,
  type Scope,
} from './session'

// Tài nguyên (UX6, U3.9): the project's assets as a filtered grid with the chosen one's details beside it, models to
// add (picked or dropped, several at once), the project's note and sound levels, and its earlier saves (saves.ts). Opened from the
// project page and from the Studio, on the kit's dialog. Nothing is written before "Lưu dự án".
// U4.5: Đóng dự án asks when the Studio holds something the project does not (session.ts unsaved()), another window's
// save shows here at once, and a save joins the two, asking about a field both changed (conflicts.ts).
// M2 (docs/planning/model-library.md): the chosen model's versions with their pictures and numbers, an older one to look
// at or go back to, and under Đã gỡ the deleted models, to put back or to delete for good. Going back and putting back
// wait for the save like every edit here; only deleting for good is done at once, after a question.
// M3: the chosen model's rights: what it may be used for, who made it, under which licence. The store keeps the rules
// (apps/api/rights.ts); here "May be shared" cannot be chosen for a file that forbids it, and asks for the two names.
// M4: the characters finished in the workshop stand among the user's models, with the same picture, versions and rights;
// the workshop stays the place to change them. A filter by rights; and what in the project uses a model, told beside it
// and asked about before it is deleted.

const KINDS: Record<string, { label: string; icon: IconName }> = {
  local: { label: t('Your models'), icon: 'user' },
  models: { label: 'Model', icon: 'shirt' },
  animations: { label: t('Animation'), icon: 'film' },
  audio: { label: t('Sound'), icon: 'audioLines' },
  vfx: { label: 'VFX', icon: 'sparkles' },
  environments: { label: t('Environment'), icon: 'image' },
}
const SCOPES: Record<Scope, { name: string; say: string }> = {
  private: { name: t('Only here'), say: t('Stays in this project.') },
  'local-test': { name: t('For testing'), say: t('May go into a test package, never into a published one.') },
  redistributable: { name: t('May be shared'), say: t('May go out in a published package.') },
}
/** MODEL_LIMIT in apps/api/uploads.ts. */
const MAX_BYTES = 90e6
const CARD =
  'pe-item group flex min-w-0 cursor-pointer flex-col gap-1.5 rounded-xl border border-line bg-panel p-1.5 text-left hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus aria-selected:border-transparent aria-selected:bg-tint aria-selected:shadow-glow'
const HEAD = 'm-0 text-sm font-semibold text-fg'

/** `hash`: a model's file, which its picture goes by (./pictures.ts); `url`: where a packaged one is read from, `rev`:
 *  the version of a saved one. `made`: a character finished in the workshop. `gone`: a deleted model; `stored` once the
 *  store knows that it is. */
type Row = { id: string; name: string; folder?: string; label: string; kind: string; removed: boolean; model?: Model; made?: Character; hash?: string; url?: string; rev?: number; gone?: Model & { stored?: DeletedModel } }
/** A model file to show a picture of. */
type Shown = Pick<Row, 'id' | 'hash' | 'url' | 'rev'>

const size = (bytes: number) => (bytes >= 104858 ? num(bytes / 1048576, { maximumFractionDigits: 1 }) + ' MB' : num(Math.max(1, Math.round(bytes / 1024))) + ' KB')

let isOpen = false
/** `goTo`: the part it opens at, with the keyboard on its switch or its title. */
export async function openProject(inStudio: boolean, goTo?: 'agents' | 'saves') {
  if (isOpen) return
  isOpen = true
  const catalog = await resources().catch((e) => {
    isOpen = false
    throw e
  })
  const data = (name: string) => ({ data: { [name]: '' } })

  // ---- the parts ----
  const status = h('p', { class: 'm-0 min-w-0 flex-1 text-sm text-dim', role: 'status', ...data('status') }, t('Opening the project store…'))
  const save = button({ disabled: true, attrs: { ...data('save'), title: keyText(t('Save the project (Ctrl+S)')) } }, t('Save the project'))
  const home = button({ variant: 'ghost', attrs: { ...data('home'), hidden: !inStudio }, onClick: () => close('project') }, t('Close the project'))
  const discard = button({ variant: 'outline', attrs: { ...data('discard'), hidden: true }, onClick: () => (closing === 'project' && discardUnsaved(), leave(closing ?? 'panel')) }, t('Discard changes'))
  const cancel = button({ variant: 'outline', attrs: { ...data('cancel'), hidden: true }, onClick: stay }, t('Keep it open'))
  const proceed = button({ variant: 'destructive', attrs: data('proceed') }, t('Confirm'))
  const no = button({ variant: 'outline', attrs: data('stay') }, t('Cancel'))
  const confirm = h('div', { class: 'flex gap-2', hidden: true, ...data('confirm') }, proceed, no)

  const file = h('input', { type: 'file', accept: '.glb,.vrm', multiple: true, hidden: true, ...data('file') })
  const pick = (replace?: string) => {
    replacing = replace
    file.multiple = !replace
    file.click()
  }
  const filter = searchField({ label: t('Search assets'), placeholder: t('Find a model, clip, sound…'), class: 'ui-input min-w-40 flex-1', onInput: () => rows(), results: () => [...list.querySelectorAll<HTMLElement>('[data-asset]')] })
  filter.dataset.filter = ''
  const byRights = select({
    size: 'sm',
    label: t('Rights'),
    options: [{ value: '', label: t('Any rights') }, ...Object.entries(SCOPES).map(([value, s]) => ({ value, label: s.name }))],
    onChange: () => rows(),
  })
  byRights.select.dataset.byRights = ''
  /** Every kind, no words, any rights: the card is on show. */
  const showAll = (kind: string) => {
    kinds.select(kind)
    filter.value = byRights.select.value = ''
    rows()
  }
  const add = button({ variant: 'secondary', attrs: { ...data('add'), title: t('Add self-contained GLB or VRM files, 90 MB each at most. You can also drag files onto this panel.') }, onClick: () => pick() }, icon('folder'), t('Add models'))
  const upload = h('div', { class: 'flex flex-wrap gap-1.5 empty:hidden', ...data('upload') })
  /** What the Studio cannot read in those files, said as soon as they are chosen. It is there while empty, out of the way, or a
   *  screen reader misses its first line; and it reads the new line alone. Many of them scroll, or they push the models out. */
  const uploadUnread = h('div', { class: 'flex max-h-22 flex-col gap-1 overflow-auto rounded-sm text-xs text-fg empty:absolute focus-visible:outline-2 focus-visible:outline-focus', role: 'status', 'aria-label': t('What the Studio cannot read'), 'aria-atomic': 'false', ...data('uploadUnread') })
  const kinds = tabs({
    label: t('Kinds of asset'),
    class: 'min-w-0',
    items: [
      { id: 'all', label: t('All') },
      ...Object.entries(KINDS).map(([id, k]) => ({ id, label: k.label })),
      { id: 'removed', label: t('Removed'), attrs: data('bin') },
    ],
    onChange: () => rows(),
  })
  kinds.list.classList.add('flex-wrap', 'h-auto!')
  const list = h('div', {
    class: 'grid auto-rows-min grid-cols-[repeat(auto-fill,minmax(128px,1fr))] content-start items-start gap-2 p-0.5',
    role: 'listbox',
    'aria-label': t('Assets'),
    ...data('list'),
  })
  const none = emptyState({ compact: true, say: t('No asset matches. Change the words or the rights, or choose All.'), hidden: true })
  const addFirst = button({ variant: 'outline', onClick: () => pick() }, t('Add models'))
  const first = emptyState({ icon: icon('folder'), hook: "assets-empty", say: t('No models here yet. Add GLB or VRM files, or drag them onto this panel, then save.'), actions: [addFirst], hidden: true })
  const detail = h('section', { class: 'flex flex-col gap-3 rounded-xl bg-inset p-3', 'aria-label': t('Selected asset'), ...data('detail') })
  const note = textarea({ rows: 3, maxLength: 16000, placeholder: t('Notes on this project…'), ...data('note') })
  const slot = select({ size: 'sm', options: Object.entries(catalog.cues).map(([value, label]) => ({ value, label: label ?? value })), onChange: () => showLevel() })
  slot.select.dataset.slot = ''
  const level = h('output', { class: 'w-10 text-right text-xs text-dim tabular-nums', ...data('level') })
  const gain = slider({
    label: t('Level', 'sound'),
    min: 0,
    max: 200,
    value: 100,
    say: (v) => v + '%',
    attrs: data('gain'),
    onInput: (v) => void (level.textContent = v + '%'),
    // Let go: a drag that is given up leaves the project saved as it was.
    onChange: (v) => {
      const refused = writePart(state.extensions, cueLevels, { ...levels(), [slot.select.value]: v / 100 })
      showLevel()
      if (refused) status.textContent = refused.message
      else change()
    },
  })
  const sounds = h('div', { class: 'flex flex-col gap-2', hidden: !Object.keys(catalog.cues).length }, field({ label: t('Project sound'), control: slot.select }).root, h('div', { class: 'flex items-center gap-2' }, gain.root, level))
  const preset = h('p', { class: 'm-0 text-xs text-dim', ...data('preset') })
  const letAgents = switchControl({ label: t('Agents may edit this project'), attrs: data('agentsMay'), onChange: (on) => void agents(on ? 'edit' : 'look') })
  // One window, not the project: the press opens this one to agents, and a reload closes it (apps/studio/mount/agent.ts).
  const thisWindow = switchControl({
    label: t('Let an agent use this window'),
    attrs: { ...data('agentsWindow'), 'aria-describedby': 'agents-window-words' },
    onChange: (on) => void commands.run('agent.window', on).then(() => thisWindow.set(openToAgents.peek())),
  })
  effect(() => thisWindow.set(openToAgents()))
  const agentSets = h('ul', { class: 'm-0 flex list-none flex-col gap-2 p-0 empty:hidden', 'aria-label': t('What agents changed'), ...data('agentsChanges') })
  const agentWords = h('p', { class: 'm-0 text-xs text-dim' })
  const agentPart = h(
    'section',
    { class: 'flex flex-col gap-2', hidden: true, 'aria-label': t('Agents'), ...data('agents') },
    h('div', { class: 'flex items-center gap-2 text-sm' }, h('span', { class: 'flex-1 font-semibold text-fg' }, t('Agents')), h('span', { class: 'text-xs text-dim', 'aria-hidden': 'true' }, t('May edit')), letAgents.root),
    agentWords,
    agentSets,
    h(
      'div',
      { class: 'flex flex-col gap-1', hidden: !commands.has('agent.window') },
      h('div', { class: 'flex items-center gap-2 text-sm' }, h('span', { class: 'flex-1 text-fg', 'aria-hidden': 'true' }, t('Let an agent use this window')), thisWindow.root),
      h('p', { id: 'agents-window-words', class: 'm-0 text-xs text-dim' }, t('It opens items, runs commands and takes pictures here, without sound. Press Esc to stop it.')),
    ),
    connectFold(),
  )
  // Whom the person lets in is on a page of the hosted Studio (apps/host/sharing.ts), as their account is.
  const sharing = h(
    'section',
    { class: 'flex flex-col items-start gap-2 text-sm', hidden: !inAccount() || !!shared(), 'aria-label': t('Sharing'), ...data('sharing') },
    h('span', { class: 'font-semibold text-fg' }, t('Sharing')),
    h('p', { class: 'm-0 text-xs text-dim' }, t('Let others look at this project with a link, or edit it with you.')),
    h('a', { class: 'rounded-sm text-xs text-fg underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus', href: '/sharing?project=' + encodeURIComponent(activeProject()), target: '_blank', rel: 'noopener' }, t('Open the page Sharing')),
  )
  const reset = button({ variant: 'outline', size: 'sm', attrs: data('reset'), onClick: () => void write('reset') }, t('Reset the project'))
  const earlier = earlierSaves((s, without) => void write('restore', { ...s, without }))
  const backups = h(
    'details',
    { class: 'text-sm', hidden: !!shared(), on: { toggle: () => earlier.shown(backups.open) }, ...data('backups') },
    h('summary', { class: '-mx-1 min-h-6 cursor-pointer rounded-sm px-1 font-semibold text-fg hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2' }, t('Backups and restore')),
    h('div', { class: 'mt-2 flex flex-col items-start gap-2' }, h('p', { class: 'm-0 text-xs text-dim' }, t('A reset makes a backup, then puts the assets and settings back as they were at first.')), reset, earlier.root),
  )
  const work = h(
    'div',
    { class: 'grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_300px] gap-5 max-[760px]:grid-cols-1 max-[760px]:overflow-auto', hidden: true, ...data('work') },
    h('div', { class: 'flex min-h-0 min-w-0 flex-col gap-3' }, h('div', { class: 'flex flex-wrap items-center gap-2' }, filter, byRights.root, add, file), kinds.root, upload, uploadUnread, h('div', { class: '-m-0.5 min-h-0 flex-1 overflow-auto p-0.5 max-[760px]:max-h-80' }, list, none, first)),
    h('div', { class: '-m-0.5 flex min-h-0 flex-col gap-5 overflow-auto p-1' }, detail, field({ label: t('Project notes'), control: note }).root, sounds, preset, agentPart, sharing, backups),
  )
  const drop = h('div', { class: 'pointer-events-none absolute inset-2 z-10 grid place-items-center rounded-xl border-2 border-dashed border-accent bg-panel text-md font-semibold text-accent', hidden: true, ...data('drop') }, t('Drop GLB or VRM files to add them to the project'))

  // ---- the dialog ----
  const box = dialog({
    title: t('Assets'),
    description: t('A project of this Studio'),
    name: 'project',
    className: 'project-editor flex h-[min(760px,calc(100vh-32px))] max-w-[1120px] flex-col gap-4 overflow-hidden p-5',
    closeLabel: t('Close the panel'),
    body: [status, work],
    footer: [home, discard, cancel, confirm, save],
    canClose: () => (close('panel'), false),
    onClose: () => {
      window.removeEventListener('beforeunload', before)
      for (const stop of stops.splice(0)) stop()
      isOpen = false
    },
  })
  box.content.querySelector('.ui-dialog-body')!.classList.add('flex', 'min-h-0', 'flex-1', 'flex-col')
  box.content.querySelector('.ui-dialog-footer')!.prepend(status)
  box.content.querySelector('.ui-dialog-footer')!.classList.add('items-center')
  box.content.querySelector<HTMLElement>('.ui-dialog-x')!.dataset.done = ''
  box.content.append(drop)
  box.open()
  void projectName().then((name) => name && box.content.querySelector('.ui-dialog-desc')!.replaceChildren(shared() ? t('Project {name} of {owner}', { name, owner: ownerName() }) : t('Project {name}', { name })))

  let dirty = false,
    busy = false,
    closing: 'panel' | 'project' | null = null
  /** Files to add at the next save, in order; `replace` is the model whose file it takes the place of. */
  /** A file that waits for the save. `facts`: what the Studio cannot read in it, once it was looked at. */
  type Waiting = { file: File; replace?: string; facts?: ModelFact[] }
  let queue: Waiting[] = []
  let replacing: string | undefined
  let chosen = ''
  /** The versions read since the last save, by model; the one looked at, of the chosen model. */
  const versions = new Map<string, ModelVersion[]>()
  let looked = { id: '', rev: 0 }
  /** Rights written and not saved yet, by model, each for the file it is of; whether the card stands open. */
  const written = new Map<string, Rights & { hash: string }>()
  let rightsOpen = false
  let deleted: DeletedModel[] = []
  let made: Character[] = []
  /** The notes that are still open, by the item they are about. */
  let notes: { item: string }[] = []
  /** What to stop when the panel goes: the document's news. */
  const stops: (() => void)[] = []
  // One id per pending write, kept across retries until it succeeds or the edits change.
  let attempt: { key: string; id: string } | undefined
  const before = (e: BeforeUnloadEvent) => {
    if (dirty || busy) {
      e.preventDefault()
      e.returnValue = ''
    }
  }
  window.addEventListener('beforeunload', before)
  // Ctrl+S is this panel's own save (HU7). While it saves or asks something at its foot, the key waits for that.
  stops.push(
    saveWith(() => {
      if (busy || !confirm.hidden) return
      if (!lastSaved() || dirty || toSave()) save.click()
      else if (!closing) status.textContent = nothingWords()
    }),
  )
  // The list of projects has no commands and no keymap of its own.
  if (!inStudio) {
    stops.push(commands.add(saveCommand, downloadCommand))
    addEventListener('keydown', anywhere, true)
    stops.push(() => removeEventListener('keydown', anywhere, true))
  }
  function leave(mode: 'project' | 'panel') {
    box.close()
    if (mode === 'project') location.replace('/studio')
  }
  /** What closing would lose: this panel's edits, and with the project what the Studio holds (its view, presets…). */
  const pending = (mode: 'project' | 'panel') => [...(dirty ? [t('Assets')] : []), ...(mode === 'project' ? unsaved() : [])]
  function close(mode: 'project' | 'panel') {
    if (busy) return
    const left = pending(mode)
    if (!left.length) return leave(mode)
    closing = mode
    status.textContent = t('You have unsaved changes: {left}.', { left: left.join(', ') })
    discard.hidden = cancel.hidden = false
    cancel.focus()
  }
  function stay() {
    closing = null
    discard.hidden = cancel.hidden = true
    status.textContent = t('Go on editing.')
    save.focus()
  }

  try {
    await connect()
  } catch (e) {
    status.textContent = message(e)
    save.disabled = false
    save.textContent = t('Try again')
    save.onclick = () => {
      leave('panel')
      void openProject(inStudio)
    }
    return
  }
  if (!box.opened) return
  // `state` is what this panel edits, `from` the document it started from (a save joins them with the store's).
  let { from, state } = draft()
  let at = lastSaved()!.revision
  work.hidden = false
  const change = () => {
    dirty = true
    attempt = undefined
    status.textContent = t('Not saved yet')
  }
  const levels = () => readPart(cueLevels, state.extensions[cueLevels.id])
  function showLevel() {
    const v = Math.round((levels()[slot.select.value] ?? 1) * 100)
    gain.set(v)
    level.textContent = v + '%'
  }
  note.oninput = () => {
    state.note = note.value
    change()
  }

  // ---- the grid ----
  /** The file of a saved model's version, as far as this window knows it. */
  function hashOf({ id, rev }: Model) {
    const doc = lastSaved()
    return versions.get(id)?.find((v) => v.rev === rev)?.hash ?? made.find((c) => c.id === id && c.rev === rev)?.hash ?? (doc?.state.models.some((m) => m.id === id && m.rev === rev) ? doc.modelHashes?.[id] : deleted.find((m) => m.id === id && m.rev === rev)?.hash)
  }
  const all = (): Row[] =>
    [
      ...state.models.map((m) => ({ id: m.id, name: m.label, label: m.label, kind: 'local', removed: false, model: m, rev: m.rev, hash: hashOf(m) })),
      ...made.map((c) => ({ id: c.id, name: c.label, label: c.label, kind: 'local', removed: false, made: c, rev: c.rev, hash: c.hash })),
      // Deleted: here since the last save, and before, as the store tells.
      ...[...from.models, ...deleted.filter((m) => !from.models.some((x) => x.id === m.id))]
        .filter((m) => !state.models.some((x) => x.id === m.id))
        .map((m) => ({ id: m.id, name: m.label, label: m.label, kind: 'local', removed: true, rev: m.rev, hash: hashOf(m), gone: { ...m, stored: deleted.find((x) => x === m) } })),
      ...catalog.assets.map((a) => {
        const [folder, name] = a.source.split('/').slice(-2)
        const model = a.category === 'models' && /^public\/.+\.(glb|vrm)$/i.test(a.source) && { hash: a.sha256, url: a.source.slice('public'.length) }
        return { id: a.id, name, folder, label: state.labels[a.id] ?? name, kind: a.category, removed: state.removed.includes(a.id), ...model }
      }),
    ].sort((a, b) => order(a) - order(b))
  /** "folder/name" of a catalogue file when another card has the same label: nothing else tells the two apart. */
  const twin = (r: Row, every = all()) => (r.folder && every.some((x) => x.id !== r.id && x.label === r.label) ? r.folder + '/' + r.name : '')
  // By kind in the order of the tabs; the catalogue's own order inside a kind.
  const order = (r: Row) => (Object.keys(KINDS).indexOf(r.kind) + 1 || 99)
  const options = () => [...list.children] as HTMLElement[]
  /** The tabs' numbers; false when the kind on show became empty and the cards were drawn again for another. */
  function counts(every: Row[]) {
    const live = every.filter((r) => !r.removed)
    const has = (id: string) => (id === 'removed' ? every.length - live.length : id === 'all' ? live.length : live.filter((r) => r.kind === id).length)
    for (const id of ['all', ...Object.keys(KINDS)]) kinds.tab(id)!.textContent = (KINDS[id]?.label ?? t('All')) + ' ' + has(id)
    kinds.tab('removed')!.textContent = t('Removed ({has})', { has: has('removed') })
    // Leaving a kind that just became empty calls this again through onChange.
    const was = kinds.value()
    kinds.available(['all', ...Object.keys(KINDS), 'removed'].filter((id) => id === 'all' || has(id) > 0))
    return kinds.value() === was
  }
  function rows() {
    const every = all()
    if (!counts(every)) return
    const was = kinds.value()
    const wanted = finds(filter.value)
    const shown = every.filter(
      (r) =>
        r.removed === (was === 'removed') &&
        (was === 'all' || was === 'removed' || r.kind === was) &&
        (!byRights.select.value || scopeOf(r) === byRights.select.value) &&
        wanted(writtenOut([r.label, r.name, r.folder, KINDS[r.kind]?.label].join(' '))),
    )
    if (!shown.some((r) => r.id === chosen)) chosen = shown[0]?.id ?? ''
    const focused = list.contains(document.activeElement)
    list.replaceChildren(
      ...shown.map((r, i) =>
        h(
          'div',
          {
            // Each kind begins a row: a model's tall card and a clip's low one in one row left a hole under the low one.
            class: CARD + (r.kind === shown[i - 1]?.kind ? '' : ' col-start-1'),
            role: 'option',
            title: twin(r, every) || r.label,
            tabIndex: r.id === chosen ? 0 : -1,
            'aria-selected': String(r.id === chosen),
            data: { asset: r.id, kind: r.kind, hash: r.hash },
            // Enter in the search presses the first card too, with no mouse: the box keeps the focus.
            on: { click: (e) => choose(r.id, (e as MouseEvent).detail > 0), focus: () => r.id !== chosen && choose(r.id), dblclick: () => r.model ? void view(r.model) : r.made && void open(r.made, 'stage') },
          },
          picture(r, r.hash ? 'aspect-3/4' : 'h-14 group-aria-selected:bg-panel group-aria-selected:text-accent'),
          h('span', { class: 'truncate px-1 text-sm text-fg', data: { label: '' } }, r.label),
          h('span', { class: 'truncate px-1 pb-0.5 text-xs text-dim' }, twin(r, every) && r.folder + ' · ', r.made ? t('Made in the workshop') : (KINDS[r.kind]?.label ?? r.kind)),
        ),
      ),
    )
    none.hidden = shown.length > 0 || !every.some((r) => r.removed === (was === 'removed'))
    start()
    if (focused) options().find((e) => e.dataset.asset === chosen)?.focus()
    showDetail()
  }
  /** A model's picture, or the icon of its kind until it has one, in a place of the same size. */
  function picture(r: Pick<Row, 'hash' | 'kind'>, place: string) {
    const src = pictureOf(r.hash)
    return h(
      'span',
      { class: 'grid grid-rows-[minmax(0,1fr)] place-items-center overflow-hidden rounded-lg bg-inset text-dim [&_svg]:size-5 ' + place, 'aria-hidden': 'true', data: { shows: r.hash, picture: src ? 'drawn' : 'icon' } },
      src ? h('img', { class: 'size-full object-contain', src, alt: '' }) : icon(KINDS[r.kind]?.icon ?? 'folder'),
    )
  }
  /** The pictures of these model files: read from the store, and in the Studio the missing ones drawn, in this order. */
  async function pictures(of: Shown[]) {
    const models = of.filter((r) => r.hash)
    const seen = (hash: string) => {
      for (const old of box.root.querySelectorAll<HTMLElement>(`[data-shows="${hash}"]`)) {
        const now = picture({ hash, kind: 'local' }, '')
        now.className = old.className
        old.replaceWith(now)
      }
    }
    await readPictures(models.map((r) => r.hash!))
    for (const r of models) if (pictureOf(r.hash)) seen(r.hash!)
    if (!studio()) return
    const missing = models.flatMap((r): Pictured[] =>
      pictureOf(r.hash)
        ? []
        : [
            {
              hash: r.hash!,
              bytes: async () => {
                if (!r.url) return (await modelBytes(r.id, r.rev)).buffer as ArrayBuffer
                const file = await fetch(r.url)
                if (!file.ok) throw Error(r.url + ' ' + file.status)
                return file.arrayBuffer()
              },
            },
          ],
    )
    await drawPictures(missing, () => box.opened, seen)
  }
  function choose(id: string, focus = false) {
    chosen = id
    for (const e of options()) {
      const on = e.dataset.asset === id
      e.setAttribute('aria-selected', String(on))
      e.tabIndex = on ? 0 : -1
      if (on && focus) e.focus()
    }
    showDetail()
  }
  list.addEventListener('keydown', (e) => {
    const cards = options(),
      at = cards.findIndex((c) => c.dataset.asset === chosen)
    if (at < 0) return
    /** The card of the row above or below that is nearest to this one: the last row of a kind may be a short one. */
    const row = (by: 1 | -1) => {
      const tops = [...new Set(cards.map((c) => c.offsetTop))],
        top = tops[tops.indexOf(cards[at].offsetTop) + by],
        off = (c: HTMLElement) => Math.abs(c.offsetLeft - cards[at].offsetLeft)
      return cards.indexOf(cards.filter((c) => c.offsetTop === top).sort((a, b) => off(a) - off(b))[0])
    }
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, ArrowDown: row(1), ArrowUp: row(-1), Home: 0, End: cards.length - 1 }[e.key]
    if (to !== undefined) {
      e.preventDefault()
      if (cards[to]) choose(cards[to].dataset.asset!, true)
    } else if (e.key === 'Enter') {
      const model = state.models.find((m) => m.id === chosen),
        character = made.find((c) => c.id === chosen)
      if (model) void view(model)
      else if (character) void open(character, 'stage')
    }
  })

  // ---- the chosen asset ----
  /** A finished character on the stage, or in the workshop. */
  async function open(c: Character, where: 'stage' | 'workshop') {
    if (dirty) {
      status.textContent = t('Save before opening the model.')
      return
    }
    try {
      if (studio()) {
        await showCharacter(c.id, where)
        leave('panel')
      } else location.assign('/?project=' + encodeURIComponent(activeProject()) + '&model=' + encodeURIComponent(MADE_ITEM + c.id) + (where === 'workshop' ? '&ws=charakuru' : ''))
    } catch (e) {
      status.textContent = message(e)
    }
  }
  /** What in the project holds this model, in words: the view it opens on, a tool's data, a note, a character of its own. */
  function usesOf(r: Row): string[] {
    const item = (r.made ? MADE_ITEM : MODEL_ITEM) + r.id
    const viewed = () => {
      try {
        return JSON.parse(state.view).item === item
      } catch {
        return false
      }
    }
    const holds = (data: unknown) => [r.id, ...(r.hash ? [r.hash] : [])].some((x) => (typeof data === 'string' ? data : JSON.stringify(data ?? '')).includes(x))
    const open = notes.filter((n) => n.item === item).length
    return [
      ...(r.hash && catalog.pins[r.hash] ? [t('a character of this project')] : []),
      ...(viewed() ? [t('the view the project opens on')] : []),
      ...extensions().filter((e) => holds(state.extensions[e.id]?.data)).map((e) => e.label),
      ...(open ? [tn('{n} open note', '{n} open notes', open)] : []),
    ]
  }
  function showUses(r: Row) {
    const uses = r.model || r.made ? usesOf(r) : []
    detail.querySelector('[data-uses]')?.replaceChildren(uses.length ? t('Used by: {uses}.', { uses: uses.join(', ') }) : '')
  }
  async function view(model: Model, rev = model.rev) {
    if (dirty) {
      status.textContent = t('Save before opening the model.')
      return
    }
    try {
      if (studio()) {
        await showModel(model, rev)
        leave('panel')
      } else location.assign('/?project=' + encodeURIComponent(activeProject()) + '&model=' + encodeURIComponent(model.id) + (rev === model.rev ? '' : '&version=' + rev))
    } catch (e) {
      status.textContent = message(e, t('This model could not be opened: its file cannot be read. Use Replace file to put another one in.'))
    }
  }
  function showDetail() {
    const r = all().find((x) => x.id === chosen)
    detail.hidden = !r
    if (!r) return
    const name = input({ value: r.label, maxLength: 120, disabled: r.removed || !!r.made, ...data('name') })
    name.oninput = () => {
      if (r.model) r.model.label = name.value
      else state.labels[r.id] = name.value
      const card = options().find((e) => e.dataset.asset === r.id)
      if (card) card.title = card.querySelector('[data-label]')!.textContent = name.value
      change()
    }
    const { model, made: character, gone } = r
    const mine = model ?? character
    if (looked.id !== r.id) looked = { id: r.id, rev: r.rev ?? 0 }
    detail.dataset.of = r.id
    detail.replaceChildren(
      h('h3', { class: HEAD }, KINDS[r.kind]?.label ?? r.kind),
      r.hash ? h('div', data('look'), picture(r, 'h-48 bg-panel')) : '',
      field({ label: t('Name'), control: name, hint: r.made ? t('Renamed and changed in the Character workshop.') : r.name === r.label && !twin(r) ? undefined : t('Original file: {name}', { name: twin(r) || r.name }) }).root,
      h(
        'div',
        { class: 'flex flex-wrap gap-2' },
        character && button({ variant: 'secondary', size: 'sm', attrs: data('view'), onClick: () => void open(character, 'stage') }, t('View in 3D')),
        character && button({ variant: 'outline', size: 'sm', attrs: data('workshop'), onClick: () => void open(character, 'workshop') }, t('Open in the workshop')),
        model && button({ variant: 'secondary', size: 'sm', attrs: data('view'), onClick: () => void view(model, looked.rev) }, t('View in 3D')),
        // The version looked at, as it is called when pressed; showVersions() says its size.
        model && !shared() && button({ variant: 'outline', size: 'sm', cmd: downloadCommand.id, args: { id: model.id, get rev() { return looked.rev }, get label() { return model.label } }, attrs: data('download') }, t('Download')),
        model && button({ variant: 'outline', size: 'sm', attrs: data('replace'), onClick: () => pick(model.id) }, t('Replace the file')),
        !character && button(
          {
            variant: 'outline',
            size: 'sm',
            attrs: data('remove'),
            onClick: () => {
              const uses = model ? usesOf(r) : []
              // The keyboard goes on from the next card's button, or from the first thing to do in an empty project.
              const onward = () => (first.hidden ? (detail.querySelector<HTMLElement>('[data-remove]') ?? filter) : addFirst).focus()
              if (model) {
                const away = () => {
                  queue = queue.filter((u) => u.replace !== r.id)
                  state.models = state.models.filter((m) => m.id !== r.id)
                  showQueue()
                  rows()
                  change()
                  onward()
                }
                if (uses.length) ask(t('Delete {name}? It is used by: {uses}.', { name: r.label, uses: uses.join(', ') }), away)
                else away()
                return
              }
              if (gone) state.models.push({ id: gone.id, label: gone.label, rev: gone.rev })
              else state.removed = r.removed ? state.removed.filter((i) => i !== r.id) : [...state.removed, r.id]
              rows()
              change()
              onward()
            },
          },
          model ? t('Delete') : r.removed ? t('Put back') : t('Remove from the catalog'),
        ),
        gone?.stored && !gone.stored.inBackup && !shared() && button({ variant: 'destructive', size: 'sm', attrs: data('purge'), onClick: () => purge(gone.stored!) }, t('Delete for good')),
      ),
      gone ? h('p', { class: 'm-0 text-xs text-dim', ...data('gone') }, kept(gone.stored)) : '',
      mine ? h('p', { class: 'm-0 text-xs text-dim empty:hidden', ...data('uses') }) : '',
      mine ? h('div', { class: 'empty:hidden', ...data('rights') }) : '',
      mine ? h('div', { class: 'flex flex-col gap-2 empty:hidden', ...data('versions') }) : '',
    )
    if (!mine) return
    showUses(r)
    showRights(mine)
    showVersions(mine)
  }

  // ---- the chosen model's rights ----
  /** The record of the version in use: as the versions tell it, or the document. */
  function recordOf({ id, rev }: Model): ModelRights | undefined {
    const doc = lastSaved()
    const v = versions.get(id)?.find((x) => x.rev === rev)
    const character = made.find((c) => c.id === id && c.rev === rev)
    return v ? { ...v.rights, forbids: v.forbids } : character ? character.rights : doc?.state.models.some((m) => m.id === id && m.rev === rev) ? doc.modelRights?.[id] : undefined
  }
  /** By the record saved, so that a card being written stays where it is. */
  const scopeOf = (r: Row) => (r.removed ? undefined : (r.model ?? r.made) && recordOf((r.model ?? r.made)!)?.scope)
  const incomplete = (r: Rights) => r.scope === 'redistributable' && !(r.author.trim() && r.licence.trim())
  function showRights(model: Model) {
    const root = detail.querySelector<HTMLElement>('[data-rights]')!
    const record = recordOf(model),
      hash = hashOf(model)
    if (!record || !hash) return root.replaceChildren()
    // What a model may be used for says who sees it: the owner's word.
    if (shared()) return root.replaceChildren(h('p', { class: 'm-0 text-sm' }, h('span', { class: 'font-semibold text-fg' }, t('Rights') + ': '), h('span', { class: 'text-dim', ...data('scope') }, SCOPES[record.scope].name)))
    const { forbids, ...saved } = record
    const now: Rights = { ...(written.get(model.id) ?? { ...saved, hash }) }
    // The file goes with the next save: what it may be used for is written once it is in.
    const leaving = queue.some((u) => u.replace === model.id)
    const answer = h('span', { class: 'font-normal text-dim', ...data('scope') }, SCOPES[now.scope].name)
    const put = () => {
      if ((Object.keys(saved) as (keyof Rights)[]).every((k) => saved[k] === now[k].trim())) written.delete(model.id)
      else written.set(model.id, { ...now, hash })
      answer.textContent = SCOPES[now.scope].name
      for (const f of names) f.need()
      change()
    }
    const line = (key: 'author' | 'source' | 'licence', label: string, needed: boolean) => {
      const control = input({ value: now[key], maxLength: 300, disabled: leaving, ...data(key) })
      const f = field({ label, control })
      control.oninput = () => {
        now[key] = control.value
        put()
      }
      const need = () => f.error(needed && now.scope === 'redistributable' && !control.value.trim() ? t('Needed before the model may be shared.') : null)
      return { root: f.root, need }
    }
    const names = [line('author', t('Made by'), true), line('source', t('Source'), false), line('licence', t('Licence'), true)]
    for (const f of names) f.need()
    const scopes = (Object.keys(SCOPES) as Scope[]).map((scope) => {
      const shut = scope === 'redistributable' && forbids
      return h(
        'label',
        { class: 'flex cursor-pointer items-start gap-2 rounded-lg p-1.5 text-sm hover:bg-hover has-checked:bg-panel has-disabled:cursor-default has-disabled:hover:bg-transparent' },
        h('input', {
          type: 'radio',
          name: 'model-rights',
          class: 'mt-0.5 size-4 shrink-0 accent-accent',
          checked: scope === now.scope,
          disabled: leaving || shut,
          data: { right: scope },
          on: { change: () => ((now.scope = scope), put()) },
        }),
        h('span', { class: 'flex min-w-0 flex-col' }, h('span', { class: 'text-fg' }, SCOPES[scope].name), h('span', { class: 'text-xs text-dim' }, shut ? t("The terms inside the model's file do not allow sharing it.") : SCOPES[scope].say)),
      )
    })
    root.replaceChildren(
      h(
        'details',
        { class: 'text-sm', open: rightsOpen, on: { toggle: (e: Event) => (rightsOpen = (e.target as HTMLDetailsElement).open) } },
        h('summary', { class: '-mx-1 min-h-6 cursor-pointer rounded-sm px-1 font-semibold text-fg hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2' }, t('Rights') + ': ', answer),
        h(
          'div',
          { class: 'mt-2 flex flex-col gap-3' },
          leaving && h('p', { class: 'm-0 text-xs text-dim', ...data('leaving') }, t('The file is being replaced. Save first; the new file starts as Only here.')),
          h('div', { class: 'flex flex-col gap-1', role: 'radiogroup', 'aria-label': t('What {name} may be used for', { name: model.label }) }, ...scopes),
          ...names.map((f) => f.root),
        ),
      ),
    )
  }

  const kept = (m?: DeletedModel) =>
    !m
      ? t('Deleted when you save the project. After that it can still be put back.')
      : tn('{n} version is still kept, {size}.', '{n} versions are still kept, {size}.', m.versions, { size: size(m.bytes) }) + (m.inBackup ? ' ' + t('A backup of this project needs it, so it cannot be deleted for good.') : '')
  function purge(m: DeletedModel) {
    ask(tn('Delete {name} for good? Its {n} version ({size}) cannot be brought back.', 'Delete {name} for good? Its {n} versions ({size}) cannot be brought back.', m.versions, { name: m.label, size: size(m.bytes) }), async () => {
      busy = save.disabled = true
      try {
        const freed = await purgeModel(m.id)
        status.textContent = t('{name} is deleted for good. {size} freed.', { name: m.label, size: size(freed) })
      } catch (e) {
        status.textContent = message(e)
      } finally {
        busy = save.disabled = false
      }
      await removed()
      earlier.refresh()
      ;(options().find((e) => e.tabIndex === 0) ?? filter).focus()
    })
  }
  /** Read the workshop's finished characters and the open notes again: they change in other places than this one. */
  async function elsewhere() {
    const [characters, found] = await Promise.all([
      finishedCharacters().catch((e) => (console.warn('finished characters', e), made)),
      // Without the notes' server (a data-only page) there are none to name.
      fetch(projectTool('notes'), { cache: 'no-store' })
        .then((r) => (r.ok ? (r.json() as Promise<unknown>) : []))
        .catch(() => []),
    ])
    if (!box.opened) return
    notes = Array.isArray(found) ? found.filter((n) => n?.item && n.status !== 'done') : []
    if (JSON.stringify(characters) !== JSON.stringify(made)) {
      made = characters
      // The workshop finished another version, or a record was saved: read theirs again.
      for (const c of made) versions.delete(c.id)
      rows()
      void pictures(made)
    } else {
      const r = all().find((x) => x.id === chosen)
      if (r) showUses(r)
    }
  }
  /** Whether agents may change the project, and what they changed last, each with its Undo; `may` says it anew. */
  async function agents(may?: 'look' | 'edit') {
    let work: Awaited<ReturnType<typeof agentWork>>
    try {
      work = await agentWork(may)
    } catch (e) {
      // An older service does not know the question.
      if (may) status.textContent = message(e)
      else console.warn('agents', e)
      letAgents.set(may === 'look')
      return
    }
    const said = await Promise.all(work.changes.map((c) => changeLines(c.changes, 5)))
    if (!box.opened) return
    const on = work.may === 'edit'
    agentPart.hidden = !work.tools || !!shared()
    letAgents.set(on)
    agentWords.textContent = inAccount()
      ? on
        ? t('Programs you let edit on the page Programs and keys may change names, sound levels, presets, notes and models here, while your account has Premium. You can undo each change here.')
        : t('The programs connected to your account only look at this project.')
      : on
        ? t('Claude, Codex and other agents of this computer may change names, sound levels, presets and notes, and add models. You can undo each change here.')
        : t('Claude, Codex and other agents of this computer only look at this project.')
    if (may) status.textContent = on ? t('Agents may edit this project from now on.') : t('Agents only look at this project from now on.')
    // The button that had the focus is drawn again.
    if (agentSets.contains(document.activeElement)) letAgents.root.focus()
    agentSets.replaceChildren(
      ...work.changes.map((c, i) => {
        // One change a line, so what the Undo takes back is read at a glance; a long note keeps its rest in the hint.
        const lines = said[i].map((w) => w[0].toUpperCase() + w.slice(1)),
          what = said[i].join('; ')
        return h(
          'li',
          { class: 'flex items-start gap-2 text-xs', data: { agentSet: String(c.revision) } },
          h(
            'div',
            { class: 'min-w-0 flex-1 text-fg wrap-anywhere' },
            h('ul', { class: 'm-0 flex list-none flex-col gap-1 p-0' + (lines.length > 1 ? ' [&>li]:border-0 [&>li]:border-l-2 [&>li]:border-solid [&>li]:border-line [&>li]:pl-2' : '') }, ...lines.map((w) => h('li', null, h('span', { class: 'line-clamp-3', title: w.length > 90 ? w : undefined }, w)))),
            h('span', { class: 'block text-dim' }, t('{by}, {at}', { by: c.by ?? t('An agent'), at: dated(c.at) })),
          ),
          c.undo ? button({ variant: 'outline', size: 'sm', label: t('Undo: {label}', { label: what }), onClick: () => void takeBack(c.revision) }, t('Undo')) : c.undone && h('span', { class: 'text-dim' }, t('Undone')),
        )
      }),
    )
    if (goTo !== 'agents' || agentPart.hidden) return
    goTo = undefined
    agentPart.scrollIntoView({ block: 'nearest' })
    letAgents.root.focus()
  }
  async function takeBack(revision: number) {
    if (busy) return
    busy = save.disabled = true
    let words: string
    try {
      words = await undoWords(revision)
    } catch (e) {
      words = message(e)
    } finally {
      busy = save.disabled = false
    }
    // Edits not saved here stay; the save joins them with what the undo put back.
    if (dirty) void agents()
    else refresh()
    status.textContent = words
    letAgents.root.focus()
  }
  /** Read the deleted models again. The cards are drawn again only where they show: a name may be being typed. */
  async function removed() {
    try {
      deleted = await deletedModels()
    } catch (e) {
      console.warn('deleted models', e)
      return
    }
    if (!box.opened) return
    if (kinds.value() === 'removed') rows()
    else counts(all())
    void pictures(deleted)
  }

  // ---- the chosen model's versions ----
  function showVersions(model: Model) {
    const root = detail.querySelector<HTMLElement>('[data-versions]')!
    const list = versions.get(model.id)
    if (!list) {
      void modelVersions(model.id).then(
        (found) => {
          versions.set(model.id, found)
          if (!box.opened || detail.dataset.of !== model.id) return
          // A model just put back has its record from here; one being written stays as it is.
          if (!detail.querySelector('[data-rights]')!.children.length) showRights(model)
          showVersions(model)
          void pictures(found.map((v) => ({ id: model.id, rev: v.rev, hash: v.hash })))
        },
        (e) => console.warn('model versions', e),
      )
      return
    }
    const used = list.find((v) => v.rev === model.rev),
      seen = list.find((v) => v.rev === looked.rev) ?? used
    if (!used || !seen) return
    /** Drawn again with the same version under the keyboard, and what can be done with it in sight. */
    const again = (draw: () => void) => {
      draw()
      detail.querySelector('[data-use]')?.scrollIntoView({ block: 'nearest' })
      detail.querySelector<HTMLElement>(`[data-version="${looked.rev}"]`)?.focus()
    }
    const look = detail.querySelector('[data-look]')
    look?.replaceChildren(picture({ hash: seen.hash, kind: 'local' }, 'h-48 bg-panel'))
    detail.querySelector('[data-download]')?.replaceChildren(t('Download ({size})', { size: size(seen.bytes) }))
    const columns = seen === used ? [used] : [used, seen]
    const figure = (name: string, of: (v: ModelVersion) => string) =>
      h(
        'tr',
        {},
        h('th', { scope: 'row', class: 'py-0.5 text-left font-normal text-dim' }, name),
        ...columns.map((v) => h('td', { class: 'py-0.5 text-right text-fg ' + (of(v) === of(used) ? '' : 'font-semibold') }, of(v))),
      )
    const count = (n?: number) => (n === undefined ? '–' : int(n))
    root.replaceChildren(
      h('h4', { class: 'm-0 text-sm font-semibold text-fg' }, list.length > 1 ? t('Versions') : t('Version {version}', { version: used.rev })),
      list.length > 1
        ? h(
            'div',
            { class: 'flex max-h-64 flex-col gap-1 overflow-auto p-0.5', role: 'radiogroup', 'aria-label': t('Versions of {name}', { name: model.label }) },
            ...list.map((v) =>
              h(
                'label',
                { class: 'flex cursor-pointer items-center gap-2 rounded-lg p-1.5 text-sm hover:bg-hover has-checked:bg-panel' },
                h('input', {
                  type: 'radio',
                  name: 'model-version',
                  class: 'size-4 shrink-0 accent-accent',
                  checked: v === seen,
                  data: { version: v.rev },
                  on: { change: () => again(() => ((looked = { id: model.id, rev: v.rev }), showVersions(model))) },
                }),
                picture({ hash: v.hash, kind: 'local' }, 'h-12 w-9 shrink-0 rounded-md!'),
                h('span', { class: 'flex min-w-0 flex-1 flex-col' }, h('span', { class: 'text-fg' }, t('Version {version}', { version: v.rev })), h('span', { class: 'text-xs text-dim tabular-nums' }, dated(v.created))),
                v === used && badge(t('In use'), 'secondary'),
              ),
            ),
          )
        : h('p', { class: 'm-0 text-xs text-dim tabular-nums' }, dated(used.created)),
      h(
        'table',
        { class: 'w-full border-collapse text-xs tabular-nums', ...data('compare') },
        columns.length > 1 && h('thead', {}, h('tr', {}, h('td', {}), ...columns.map((v) => h('th', { scope: 'col', class: 'py-0.5 text-right font-semibold text-fg' }, t('Version {version}', { version: v.rev }))))),
        h(
          'tbody',
          {},
          figure(t('Size', 'file'), (v) => size(v.bytes)),
          figure(t('Triangles'), (v) => count(v.triangles)),
          figure(t('Bones'), (v) => count(v.bones)),
          figure(t('Clips'), (v) => count(v.clips)),
          figure(t('Rights'), (v) => SCOPES[v.rights.scope].name),
        ),
      ),
      ...(seen.unread ?? []).map((f) => h('p', { class: 'm-0 text-xs wrap-anywhere text-fg', ...data('unread') }, t('{name}: {reason}', { name: model.label, reason: unreadWords(f) }))),
      seen === used
        ? ''
        : made.some((c) => c.id === model.id)
          ? h('p', { class: 'm-0 text-xs text-dim', ...data('elsewhere') }, t('To go back to this version, choose it on the character sheet in Character.'))
          : button(
            {
              variant: 'outline',
              size: 'sm',
              attrs: { ...data('use'), class: 'self-start' },
              onClick: () =>
                again(() => {
                  model.rev = seen.rev
                  written.delete(model.id)
                  change()
                  rows()
                }),
            },
            t('Use this version'),
          ),
    )
  }

  // ---- files to add ----
  /** A project with nothing in it but what was deleted, and no file waiting for the save, says where its models come from. */
  function start() {
    // Files chosen from here: the save is next.
    if (queue.length && document.activeElement === addFirst) save.focus()
    first.hidden = !!queue.length || kinds.value() === 'removed' || all().some((r) => !r.removed)
  }
  function showQueue() {
    start()
    upload.replaceChildren(
      ...queue.map((u) => {
        const old = u.replace && state.models.find((m) => m.id === u.replace)?.label
        const say = old ? t('Replaces {old} with {name}', { old, name: u.file.name }) : t('Will add {name}', { name: u.file.name })
        return h(
          'span',
          { class: 'inline-flex max-w-full items-center gap-1 rounded-pill bg-tint py-0.5 pr-1 pl-3 text-xs text-accent' },
          h('span', { class: 'truncate' }, say),
          button({ variant: 'bare', label: t('Leave out {name}', { name: u.file.name }), attrs: { class: 'grid size-6 cursor-pointer place-items-center rounded-pill border-0 bg-transparent p-0 text-accent hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus' }, onClick: () => ((queue = queue.filter((x) => x !== u)), showQueue(), showDetail(), add.focus()) }, '×'),
        )
      }),
    )
    showUnread()
  }
  /** Only a line that came or went is written, so that a screen reader hears that one and not all of them again. */
  function showUnread() {
    const lines = queue.flatMap((u) => (u.facts ?? []).map((f) => t('{name}: {reason}', { name: u.file.name, reason: unreadWords(f) })))
    for (const p of [...uploadUnread.children]) if (!lines.includes(p.textContent!)) p.remove()
    for (const line of lines) if (![...uploadUnread.children].some((p) => p.textContent === line)) uploadUnread.append(h('p', { class: 'm-0 wrap-anywhere' }, line))
    // By keyboard too, once there is something to scroll to.
    if (uploadUnread.scrollHeight > uploadUnread.clientHeight) uploadUnread.tabIndex = 0
    else uploadUnread.removeAttribute('tabindex')
  }
  function take(files: Iterable<File>, replace?: string) {
    const bad: string[] = []
    let taken = 0
    for (const f of files) {
      if (f.size > MAX_BYTES || !/\.(glb|vrm)$/i.test(f.name)) bad.push(f.name)
      else {
        if (replace) queue = queue.filter((u) => u.replace !== replace)
        const waiting: Waiting = { file: f, replace }
        queue.push(waiting)
        taken++
        void factsOfFile(f).then((facts) => {
          waiting.facts = facts
          if (facts.length) showUnread()
        }, (e) => console.warn('facts of a file', e))
      }
    }
    if (taken) change()
    showQueue()
    if (replace) showDetail()
    if (bad.length) status.textContent = t('Not accepted: {bad}. Choose GLB or VRM files of 90 MB at most.', { bad: bad.join(', ') })
  }
  file.onchange = () => {
    take(file.files ?? [], replacing)
    replacing = undefined
    file.value = ''
  }
  file.oncancel = () => {
    replacing = undefined
  }
  // Anywhere over the dialog or its shade: a file dropped a little beside must not make the browser leave the page.
  const carries = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files')
  box.root.addEventListener('dragover', (e) => {
    if (!carries(e)) return
    e.preventDefault()
    e.stopPropagation()
    drop.hidden = busy || work.inert
  })
  box.root.addEventListener('dragleave', (e) => {
    if (!box.root.contains(e.relatedTarget as Node | null)) drop.hidden = true
  })
  box.root.addEventListener('drop', (e) => {
    if (!carries(e)) return
    e.preventDefault()
    e.stopPropagation()
    drop.hidden = true
    if (!busy && !work.inert) take(e.dataTransfer!.files)
  })

  // ---- save, reset, restore ----
  function refresh() {
    const doc = lastSaved()!
    ;({ from, state } = draft())
    at = doc.revision
    dirty = false
    note.value = state.note
    showLevel()
    queue = []
    showQueue()
    written.clear()
    versions.clear()
    looked = { id: '', rev: 0 }
    rows()
    void pictures(all())
    void removed()
    void elsewhere()
    void agents()
    const left = unsaved()
    status.textContent = left.length ? t('Not saved: {left}', { left: left.join(', ') }) : doc.revision ? t('Saved') : t('Ready to edit')
    preset.textContent = !catalog.assets.length
      ? t('Saves the chosen model, clip and time on the timeline too.')
      : inStudio
        ? t('Saves the state of the stage and the presets made in Skill VFX too.')
        : t('An asset removed from the catalog keeps its source file for the moves that use it. Open the Studio to edit VFX presets and poses.')
    reset.disabled = !doc.revision
    earlier.refresh()
  }
  /** A question at the foot of the panel: Confirm goes on, Cancel leaves all as it is. */
  function ask(words: string, go: () => void) {
    const opener = document.activeElement
    status.textContent = words
    confirm.hidden = false
    save.hidden = true
    work.inert = true
    const answered = () => {
      confirm.hidden = true
      save.hidden = false
      work.inert = false
    }
    no.onclick = () => {
      answered()
      status.textContent = t('Cancelled.')
      if (opener instanceof HTMLElement) opener.focus()
    }
    proceed.onclick = () => {
      answered()
      go()
    }
    no.focus()
  }
  async function write(action: 'save' | 'reset' | 'restore', back?: ProjectSave & { without: string }, confirmed = false) {
    if (busy) return
    if (action !== 'save' && dirty) {
      status.textContent = t('Save or discard your changes before restoring.')
      return
    }
    if (action !== 'save' && !confirmed) {
      const lost = unsaved()
      ask(
        (action === 'reset' ? t('Back up, then reset this project?') : t('Replace what is here now with save {n} of {at}?', { n: back!.revision, at: dated(back!.at) }) + (back!.without ? ' ' + t('No longer kept, so it does not come back: {names}.', { names: back!.without }) : '')) +
          (lost.length ? t(' What is not saved will be lost: {lost}.', { lost: lost.join(', ') }) : ''),
        () => void write(action, back, true),
      )
      return
    }
    if (action === 'save') {
      // An asset left without a name goes by its file's again; a model has no other name.
      for (const [id, name] of Object.entries(state.labels)) if (!name.trim()) delete state.labels[id]
      const nameless = state.models.find((m) => !m.label.trim())
      if (nameless) {
        showAll('local')
        choose(nameless.id)
        detail.querySelector<HTMLElement>('[data-name]')?.focus()
        status.textContent = t('This model has no name yet. Name it, then save.')
        return
      }
      for (const id of written.keys()) if (![...state.models, ...made].some((m) => m.id === id)) written.delete(id)
      const unsaid = [...written].find(([, r]) => incomplete(r))
      if (unsaid) {
        rightsOpen = true
        showAll('local')
        choose(unsaid[0])
        detail.querySelector<HTMLElement>('[data-rights] [aria-invalid]')?.focus()
        status.textContent = t('A model that may be shared needs the name of its maker and its licence.')
        return
      }
    }
    busy = save.disabled = true
    work.inert = true
    const total = queue.length
    const names = {
      asset: (id: string) => catalog.assets.find((a) => a.id === id)?.source.split('/').pop(),
      entry: (part: string, key: string) => (part === cueLevels.id ? catalog.cues[key] : undefined),
    }
    try {
      let refused: string[] = [],
        edits = true
      const joined = new Set<string>(),
        bad: string[] = []
      // One file a request: the first carries the edits, each next one is added to what was just saved. A file that cannot
      // be read is left out, and what it carried goes with the next one, or alone.
      do {
        const up = action === 'save' ? queue[0] : undefined
        status.textContent = total > 1 && up ? t('Saving {total}/{total2}…', { total: total - queue.length + 1, total2: total }) : t('Saving…')
        const key = action + ':' + (back?.revision ?? '')
        if (attempt?.key !== key) attempt = { key, id: crypto.randomUUID() }
        if (action === 'save') {
          const done = await saveDocument({
            from,
            state: structuredClone(state),
            id: attempt.id,
            // The store takes a name of 120 characters.
            rights: written.size ? [...written].map(([id, r]) => ({ id, ...r })) : undefined,
            upload: up && { label: up.file.name.slice(0, 120), file: up.file, replace: up.replace },
            names,
            ask: askConflicts,
          }).catch((e) => {
            const why = up && leftOut(e, up.file.name)
            if (!why) throw e
            bad.push(why)
          })
          attempt = undefined
          if (up) queue.shift()
          if (!done) continue
          edits = false
          // A tool's part, or the view, that is too large or invalid keeps its saved value and is named after the save.
          refused = done.refused.map((r) => r.message)
          for (const name of done.joined) joined.add(name)
        } else await replaceDocument(action, attempt.id, back?.revision)
        attempt = undefined
        written.clear()
        ;({ from, state } = draft())
        at = lastSaved()!.revision
      } while (action === 'save' && (queue.length || edits))
      const leaving = bad.length ? null : closing
      if (closing && !leaving) stay()
      refresh()
      if (joined.size) status.textContent += t('. Joined from another window: {x}', { x: [...joined].join(', ') })
      if (refused.length || bad.length) status.textContent += '. ' + [...refused, ...bad].join(' ')
      if (leaving) leave(leaving)
      // The address still holds the place from before: the bare one opens on what was brought back.
      else if (inStudio && action !== 'save') location.assign(projectHome())
    } catch (e) {
      const stale = action !== 'save' && (e as Error).message === 'STALE_BASE'
      status.textContent = message(e)
      if ((e as Error).message === 'RIGHTS_STALE') {
        written.clear()
        showDetail()
      }
      if (stale) {
        await catchUp().catch(() => {})
        refresh()
        status.textContent =
          action === 'reset'
            ? t('The project was just saved in another window, so it was not reset. This panel now shows the new version: look at it, then try again.')
            : t('The project was just saved in another window, so nothing was restored. This panel now shows the new version: look at it, then try again.')
      }
      showQueue()
      // What was saved before the error is in the project already.
      rows()
    } finally {
      busy = save.disabled = false
      work.inert = false
      // Off while it saved, the button lost the focus.
      if (box.opened && !box.content.contains(document.activeElement)) save.focus()
    }
  }
  save.disabled = false
  save.onclick = () => void write('save')
  refresh()
  // Another window saved: with no edits here the panel takes the new document, with some they stay as they are and the
  // save joins the two. In the Studio the page itself follows the other windows (apps/studio/mount/startup.ts).
  stops.push(
    watchDocument((doc, here) => {
      if (busy || doc.revision === at) return
      const what = differences(from, doc.state, samePlace).join(', ')
      if (!confirm.hidden) no.click()
      if (dirty) {
        void agents()
        earlier.refresh()
        if (!closing && !here) status.textContent = t('The project was just saved in another window{what}. Your changes are still here; when you save, the Studio joins the two and asks where they clash.', { what: what && ` (${what})` })
        return
      }
      refresh()
      if (!here) status.textContent = t('The project was just saved in another window{what}. This panel now shows the new version.', { what: what && ` (${what})` })
    }),
  )
  if (!inStudio)
    stops.push(followWindows((news) => 'error' in news && (status.textContent = t('The project was just saved in another window, but the new version could not be read yet. {error}', { error: message(news.error) }))))
  if (goTo === 'saves' && !backups.hidden) {
    const title = backups.querySelector('summary')!
    backups.open = true
    title.focus()
    title.scrollIntoView({ block: 'start' })
  } else if (first.hidden) filter.focus()
  else addFirst.focus()
}

/** What to say of a file the store refused, so it is left out and the rest is saved; '' when it is not the file's fault. */
function leftOut(error: unknown, name: string) {
  const code = (error as Error).message
  return code === 'INVALID_GLB'
    ? t('{name} was left out: it is not a GLB or VRM file the Studio can read.', { name })
    : code === 'EXTERNAL_URI'
      ? t('{name} was left out: it keeps some of its data in other files. Export it again as one GLB file.', { name })
      : code === 'JSON_LIMIT'
        ? t('{name} was left out: it is too complex for the Studio to open. Export it again with fewer nodes or clips.', { name })
        : ''
}

/** This page with the project alone in its address (and the parameters every link keeps). */
function projectHome() {
  const q = new URLSearchParams(location.search)
  return projectLink(Object.fromEntries(KEPT.flatMap((k) => (q.has(k) ? [[k, q.get(k)!]] : []))))
}

/** The open project's name: a packaged one from the build, one made here from the local list. */
async function projectName() {
  const packs: Project[] = import.meta.env.STUDIO_PACKAGES
  const id = activeProject()
  return packs.find((p) => p.id === id)?.name ?? (await localProjects().catch(() => [])).find((p) => p.id === id)?.name
}
