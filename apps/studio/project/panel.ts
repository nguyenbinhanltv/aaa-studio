import { when, t } from '../lang'
import type { Project } from '../../../packages/project-api'
import { emptyState } from '../ui/bits'
import { button } from '../ui/button'
import { dialog } from '../ui/dialog'
import { h } from '../ui/dom'
import { field, input, searchField, textarea } from '../ui/field'
import { finds, fold } from '../ui/find'
import { icon, type IconName } from '../ui/icons'
import { select } from '../ui/select'
import { slider } from '../ui/slider'
import { tabs } from '../ui/tabs'
import { localProjects, resources } from './installed'
import { KEPT, projectLink } from './links'
import { activeProject } from './storage'
import { readPart, writePart } from './extensions'
import { cueLevels } from './parts'
import { projectErrorWords as message } from './errors'
import { askConflicts } from './conflicts'
import { differences } from './rebase'
import { samePlace } from './place'
import {
  catchUp,
  connect,
  discardUnsaved,
  draft,
  followWindows,
  lastSaved,
  replaceDocument,
  saveDocument,
  showModel,
  studio,
  unsaved,
  watchDocument,
  type Model,
} from './session'

// Tài nguyên (UX6, U3.9): the project's assets as a filtered grid with the chosen one's details beside it, models to
// add (picked or dropped, several at once), the project's note and sound levels, and its dated backups. Opened from the
// project page and from the Studio, on the kit's dialog. Nothing is written before "Lưu trên máy".
// U4.5: Đóng dự án asks when the Studio holds something the project does not (session.ts unsaved()), another window's
// save shows here at once, and a save joins the two, asking about a field both changed (conflicts.ts).

const KINDS: Record<string, { label: string; icon: IconName }> = {
  local: { label: t('Your models'), icon: 'user' },
  models: { label: 'Model', icon: 'shirt' },
  animations: { label: t('Animation'), icon: 'film' },
  audio: { label: t('Sound'), icon: 'audioLines' },
  vfx: { label: 'VFX', icon: 'sparkles' },
  environments: { label: t('Environment'), icon: 'image' },
}
const MAX_BYTES = 22 * 1024 ** 2
const CARD =
  'pe-item group flex min-w-0 cursor-pointer flex-col gap-1.5 rounded-xl border border-line bg-panel p-1.5 text-left hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus aria-selected:border-transparent aria-selected:bg-tint aria-selected:shadow-glow'
const HEAD = 'm-0 text-sm font-semibold text-fg'

type Row = { id: string; name: string; label: string; kind: string; removed: boolean; model?: Model }

function encode(file: File) {
  return new Promise<string>((ok, fail) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result).split(',')[1])
    r.onerror = () => fail(r.error)
    r.readAsDataURL(file)
  })
}
const dated = (ms: number) => when(ms, { dateStyle: 'short', timeStyle: 'short' })

let isOpen = false
export async function openProject(inStudio: boolean) {
  if (isOpen) return
  isOpen = true
  const catalog = await resources().catch((e) => {
    isOpen = false
    throw e
  })
  const data = (name: string) => ({ data: { [name]: '' } })

  // ---- the parts ----
  const status = h('p', { class: 'm-0 min-w-0 flex-1 text-sm text-dim', role: 'status', ...data('status') }, t('Opening the storage on this machine…'))
  const save = button({ disabled: true, attrs: data('save') }, t('Save on this machine'))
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
  const add = button({ variant: 'secondary', attrs: { ...data('add'), title: t('Add self-contained GLB or VRM files, 22 MiB each at most. You can also drag files onto this panel.') }, onClick: () => pick() }, icon('folder'), t('Add models'))
  const upload = h('div', { class: 'flex flex-wrap gap-1.5 empty:hidden', ...data('upload') })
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
    class: 'grid auto-rows-min grid-cols-[repeat(auto-fill,minmax(128px,1fr))] content-start gap-2 p-0.5',
    role: 'listbox',
    'aria-label': t('Assets'),
    ...data('list'),
  })
  const none = emptyState({ compact: true, say: t('No asset matches. Change the words or choose All.'), hidden: true })
  const addFirst = button({ variant: 'outline', onClick: () => pick() }, t('Add models'))
  const first = emptyState({ icon: icon('folder'), hook: "assets-empty", say: t('No models here yet. Add GLB or VRM files, or drag them onto this panel, then save.'), actions: [addFirst], hidden: true })
  const detail = h('section', { class: 'flex flex-col gap-3 rounded-xl bg-inset p-3', 'aria-label': t('Selected asset'), ...data('detail') })
  const note = textarea({ rows: 3, maxLength: 16000, placeholder: t('Notes on this machine…'), ...data('note') })
  const slot = select({ size: 'sm', options: Object.entries(catalog.cues).map(([value, label]) => ({ value, label: label ?? value })), onChange: () => showLevel() })
  slot.select.dataset.slot = ''
  const level = h('output', { class: 'w-10 text-right text-xs text-dim tabular-nums', ...data('level') })
  const gain = slider({
    label: t('Level', 'sound'),
    min: 0,
    max: 200,
    value: 100,
    attrs: data('gain'),
    onInput: (v) => {
      const refused = writePart(state.extensions, cueLevels, { ...levels(), [slot.select.value]: v / 100 })
      showLevel()
      if (refused) status.textContent = refused.message
      else change()
    },
  })
  const sounds = h('div', { class: 'flex flex-col gap-2', hidden: !Object.keys(catalog.cues).length }, field({ label: t('Project sound'), control: slot.select }).root, h('div', { class: 'flex items-center gap-2' }, gain.root, level))
  const preset = h('p', { class: 'm-0 text-xs text-dim', ...data('preset') })
  const reset = button({ variant: 'outline', size: 'sm', attrs: data('reset'), onClick: () => void write('reset') }, t('Reset the project'))
  const restore = h('ul', { class: 'm-0 flex list-none flex-col gap-1 p-0', ...data('restore') })
  const backups = h(
    'details',
    { class: 'text-sm' },
    h('summary', { class: 'min-h-6 cursor-pointer rounded-sm font-semibold text-fg focus-visible:outline-2 focus-visible:outline-focus' }, t('Backups and restore')),
    h('div', { class: 'mt-2 flex flex-col items-start gap-2' }, h('p', { class: 'm-0 text-xs text-dim' }, t('A reset makes a backup, then puts the assets and settings back as they were at first.')), reset, restore),
  )
  const work = h(
    'div',
    { class: 'grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_300px] gap-5 max-[760px]:grid-cols-1 max-[760px]:overflow-auto', hidden: true, ...data('work') },
    h('div', { class: 'flex min-h-0 min-w-0 flex-col gap-3' }, h('div', { class: 'flex flex-wrap gap-2' }, filter, add, file), kinds.root, upload, h('div', { class: 'min-h-0 flex-1 overflow-auto max-[760px]:max-h-80' }, list, none, first)),
    h('div', { class: 'flex min-h-0 flex-col gap-5 overflow-auto p-0.5' }, detail, field({ label: t('Project notes'), control: note }).root, sounds, preset, backups),
  )
  const drop = h('div', { class: 'pointer-events-none absolute inset-2 z-10 grid place-items-center rounded-xl border-2 border-dashed border-accent bg-panel text-md font-semibold text-accent', hidden: true, ...data('drop') }, t('Drop GLB or VRM files to add them to the project'))

  // ---- the dialog ----
  const box = dialog({
    title: t('Assets'),
    description: t('Project on this machine'),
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
  void projectName().then((name) => name && box.content.querySelector('.ui-dialog-desc')!.replaceChildren(t('Project {name}', { name })))

  let dirty = false,
    busy = false,
    closing: 'panel' | 'project' | null = null
  /** Files to add at the next save, in order; `replace` is the model whose file it takes the place of. */
  let queue: { file: File; replace?: string }[] = []
  let replacing: string | undefined
  let chosen = ''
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
  const all = (): Row[] =>
    [
      ...state.models.map((m) => ({ id: m.id, name: m.label, label: m.label, kind: 'local', removed: false, model: m })),
      ...catalog.assets.map((a) => {
        const name = a.source.split('/').pop()!
        return { id: a.id, name, label: state.labels[a.id] ?? name, kind: a.category, removed: state.removed.includes(a.id) }
      }),
    ].sort((a, b) => order(a) - order(b))
  // By kind in the order of the tabs; the catalogue's own order inside a kind.
  const order = (r: Row) => (Object.keys(KINDS).indexOf(r.kind) + 1 || 99)
  const options = () => [...list.children] as HTMLElement[]
  function rows() {
    const every = all(),
      live = every.filter((r) => !r.removed)
    const has = (id: string) => (id === 'removed' ? every.length - live.length : id === 'all' ? live.length : live.filter((r) => r.kind === id).length)
    for (const id of ['all', ...Object.keys(KINDS)]) kinds.tab(id)!.textContent = (KINDS[id]?.label ?? t('All')) + ' ' + has(id)
    kinds.tab('removed')!.textContent = t('Removed ({has})', { has: has('removed') })
    // Leaving a kind that just became empty calls this again through onChange.
    const was = kinds.value()
    kinds.available(['all', ...Object.keys(KINDS), 'removed'].filter((id) => id === 'all' || has(id) > 0))
    if (kinds.value() !== was) return
    const wanted = finds(filter.value)
    const shown = every.filter(
      (r) =>
        r.removed === (was === 'removed') &&
        (was === 'all' || was === 'removed' || r.kind === was) &&
        wanted(fold(r.label + ' ' + r.name + ' ' + (KINDS[r.kind]?.label ?? ''))),
    )
    if (!shown.some((r) => r.id === chosen)) chosen = shown[0]?.id ?? ''
    const focused = list.contains(document.activeElement)
    list.replaceChildren(
      ...shown.map((r) =>
        h(
          'div',
          {
            class: CARD,
            role: 'option',
            title: r.label,
            tabIndex: r.id === chosen ? 0 : -1,
            'aria-selected': String(r.id === chosen),
            data: { asset: r.id, kind: r.kind },
            on: { click: () => choose(r.id), focus: () => r.id !== chosen && choose(r.id), dblclick: () => r.model && void view(r.model) },
          },
          h('span', { class: 'grid h-14 place-items-center rounded-lg bg-inset text-dim group-aria-selected:bg-panel group-aria-selected:text-accent [&_svg]:size-5', 'aria-hidden': 'true' }, icon(KINDS[r.kind]?.icon ?? 'folder')),
          h('span', { class: 'truncate px-1 text-sm text-fg', data: { label: '' } }, r.label),
          h('span', { class: 'truncate px-1 pb-0.5 text-xs text-dim' }, KINDS[r.kind]?.label ?? r.kind),
        ),
      ),
    )
    none.hidden = shown.length > 0 || !every.length
    start()
    if (focused) options().find((e) => e.dataset.asset === chosen)?.focus()
    showDetail()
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
    const across = Math.max(1, cards.filter((c) => c.offsetTop === cards[0].offsetTop).length)
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, ArrowDown: at + across, ArrowUp: at - across, Home: 0, End: cards.length - 1 }[e.key]
    if (to !== undefined) {
      e.preventDefault()
      if (cards[to]) choose(cards[to].dataset.asset!, true)
    } else if (e.key === 'Enter') {
      const model = state.models.find((m) => m.id === chosen)
      if (model) void view(model)
    }
  })

  // ---- the chosen asset ----
  async function view(model: Model) {
    if (dirty) {
      status.textContent = t('Save before opening the model.')
      return
    }
    try {
      if (studio()) {
        await showModel(model)
        leave('panel')
      } else location.assign('/?project=' + encodeURIComponent(activeProject()) + '&model=' + encodeURIComponent(model.id))
    } catch (e) {
      status.textContent = message(e, t('This model could not be opened: its file cannot be read. Use Replace file to put another one in.'))
    }
  }
  function showDetail() {
    const r = all().find((x) => x.id === chosen)
    detail.hidden = !r
    if (!r) return
    const name = input({ value: r.label, maxLength: 120, disabled: r.removed, ...data('name') })
    name.oninput = () => {
      if (r.model) r.model.label = name.value
      else state.labels[r.id] = name.value
      const card = options().find((e) => e.dataset.asset === r.id)
      if (card) card.title = card.querySelector('[data-label]')!.textContent = name.value
      change()
    }
    const { model } = r
    detail.replaceChildren(
      h('h3', { class: HEAD }, KINDS[r.kind]?.label ?? r.kind),
      field({ label: t('Name'), control: name, hint: r.name === r.label ? undefined : t('Original file: {name}', { name: r.name }) }).root,
      h(
        'div',
        { class: 'flex flex-wrap gap-2' },
        model && button({ variant: 'secondary', size: 'sm', attrs: data('view'), onClick: () => void view(model) }, t('View in 3D')),
        model && button({ variant: 'outline', size: 'sm', attrs: data('replace'), onClick: () => pick(model.id) }, t('Replace the file')),
        button(
          {
            variant: 'outline',
            size: 'sm',
            attrs: data('remove'),
            onClick: () => {
              if (model) {
                queue = queue.filter((u) => u.replace !== r.id)
                state.models = state.models.filter((m) => m.id !== r.id)
                showQueue()
              } else state.removed = r.removed ? state.removed.filter((i) => i !== r.id) : [...state.removed, r.id]
              rows()
              change()
              if (!first.hidden) addFirst.focus()
              else (detail.querySelector<HTMLElement>('[data-remove]') ?? filter).focus()
            },
          },
          model ? t('Delete') : r.removed ? t('Put back') : t('Remove from the catalog'),
        ),
      ),
    )
  }

  // ---- files to add ----
  /** A project with nothing in it, and no file waiting for the save, says where its models come from. */
  function start() {
    // Files chosen from here: the save is next.
    if (queue.length && document.activeElement === addFirst) save.focus()
    first.hidden = !!queue.length || !!all().length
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
          button({ variant: 'bare', label: t('Leave out {name}', { name: u.file.name }), attrs: { class: 'grid size-6 cursor-pointer place-items-center rounded-pill border-0 bg-transparent p-0 text-accent hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus' }, onClick: () => ((queue = queue.filter((x) => x !== u)), showQueue(), add.focus()) }, '×'),
        )
      }),
    )
  }
  function take(files: Iterable<File>, replace?: string) {
    const bad: string[] = []
    let taken = 0
    for (const f of files) {
      if (f.size > MAX_BYTES || !/\.(glb|vrm)$/i.test(f.name)) bad.push(f.name)
      else {
        if (replace) queue = queue.filter((u) => u.replace !== replace)
        queue.push({ file: f, replace })
        taken++
      }
    }
    if (taken) change()
    showQueue()
    if (bad.length) status.textContent = t('Not accepted: {bad}. Choose GLB or VRM files of 22 MiB at most.', { bad: bad.join(', ') })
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
    rows()
    const left = unsaved()
    status.textContent = left.length ? t('Not saved: {left}', { left: left.join(', ') }) : doc.revision ? t('Saved on this machine') : t('Ready to edit')
    preset.textContent = !catalog.assets.length
      ? t('Saves the chosen model, clip and time on the timeline too.')
      : inStudio
        ? t('Saves the state of the stage and the presets made in Skill VFX too.')
        : t('An asset removed from the catalog keeps its source file for the moves that use it. Open the Studio to edit VFX presets and poses.')
    reset.disabled = !doc.revision
    restore.replaceChildren(
      ...doc.backups.map((revision, i) => {
        const at = doc.backupTimes?.[i]
        const name = t('Backup {x}', { x: at ? dated(at) : doc.backups.length - i })
        return h(
          'li',
          { class: 'flex items-center gap-2 text-xs' },
          h('span', { class: 'text-fg tabular-nums' }, name),
          button({ variant: 'outline', size: 'sm', label: t('Restore {name}', { name: name.toLowerCase() }), onClick: () => void write('restore', revision) }, t('Restore')),
        )
      }),
    )
  }
  async function write(action: 'save' | 'reset' | 'restore', revision?: number, confirmed = false) {
    if (busy) return
    if (action !== 'save' && dirty) {
      status.textContent = t('Save or discard your changes before restoring.')
      return
    }
    if (action !== 'save' && !confirmed) {
      const opener = document.activeElement,
        lost = unsaved()
      status.textContent =
        (action === 'reset' ? t('Back up, then reset the project on this machine?') : t('Replace what is here now with the backup?')) +
        (lost.length ? t(' What is not saved will be lost: {lost}.', { lost: lost.join(', ') }) : '')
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
        void write(action, revision, true)
      }
      no.focus()
      return
    }
    if (action === 'save') {
      // An asset left without a name goes by its file's again; a model has no other name.
      for (const [id, name] of Object.entries(state.labels)) if (!name.trim()) delete state.labels[id]
      const nameless = state.models.find((m) => !m.label.trim())
      if (nameless) {
        kinds.select('local')
        filter.value = ''
        rows()
        choose(nameless.id)
        detail.querySelector<HTMLElement>('[data-name]')?.focus()
        status.textContent = t('This model has no name yet. Name it, then save.')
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
        const key = action + ':' + (revision ?? '')
        if (attempt?.key !== key) attempt = { key, id: crypto.randomUUID() }
        if (action === 'save') {
          const done = await saveDocument({
            from,
            state: structuredClone(state),
            id: attempt.id,
            // The store takes a name of 120 characters.
            upload: up && { label: up.file.name.slice(0, 120), base64: await encode(up.file), replace: up.replace },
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
        } else await replaceDocument(action, attempt.id, revision)
        attempt = undefined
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
    watchDocument((doc) => {
      if (busy || doc.revision === at) return
      const what = differences(from, doc.state, samePlace).join(', ')
      if (!confirm.hidden) no.click()
      if (dirty) {
        if (!closing) status.textContent = t('The project was just saved in another window{what}. Your changes are still here; when you save, the Studio joins the two and asks where they clash.', { what: what && ` (${what})` })
        return
      }
      refresh()
      status.textContent = t('The project was just saved in another window{what}. This panel now shows the new version.', { what: what && ` (${what})` })
    }),
  )
  if (!inStudio)
    stops.push(followWindows((news) => 'error' in news && (status.textContent = t('The project was just saved in another window, but the new version could not be read yet. {error}', { error: message(news.error) }))))
  if (first.hidden) filter.focus()
  else addFirst.focus()
}

/** What to say of a file the store refused, so it is left out and the rest is saved; '' when it is not the file's fault. */
function leftOut(error: unknown, name: string) {
  const code = (error as Error).message
  return code === 'INVALID_GLB'
    ? t('{name} was left out: it is not a GLB or VRM file the Studio can read.', { name })
    : code === 'EXTERNAL_URI'
      ? t('{name} was left out: it keeps some of its data in other files. Export it again as one GLB file.', { name })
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
