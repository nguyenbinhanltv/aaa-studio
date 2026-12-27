// HU14, "Earlier saves" in the Assets panel, under "Backups and restore": every save that the store still keeps, with when it
// was, whose it is and what it was. A press on one says what differs from now, by the names the panel uses everywhere
// (rebase.ts), and brings it back. Nothing is asked of the store before the fold is opened, and then 50 saves at a time.
// Which saves are kept is the store's (apps/api/tidy.ts); here only what it still has is shown.
import { t, when } from '../lang'
import { badge } from '../ui/bits'
import { button } from '../ui/button'
import { h } from '../ui/dom'
import { changeWords } from './agents'
import { projectErrorWords } from './errors'
import { samePlace } from './place'
import { differences } from './rebase'
import { inAccount, lastSaved, projectSaves, savedDocument, type ProjectSave, type Scope } from './session'

export const dated = (ms: number) => when(ms, { dateStyle: 'short', timeStyle: 'short' })

const WHAT: Record<Exclude<ProjectSave['action'], null>, string> = {
  save: t('Saved'),
  reset: t('Project reset'),
  restore: t('An earlier save brought back'),
  change: t('Changed by an agent'),
  undo: t('An agent’s change undone'),
  deliver: t('Came from another Studio'),
}
const WIDTH: Record<Scope, number> = { private: 0, 'local-test': 1, redistributable: 2 }

/** `bringBack`: the panel asks first, naming the models that do not come back, and does it. `shown` when the fold opens or
 *  closes, `refresh` when the project was saved or a model deleted for good. */
export function earlierSaves(bringBack: (save: ProjectSave, without: string) => void) {
  const list = h('ul', { class: 'm-0 flex list-none flex-col gap-0.5 p-0', 'aria-label': t('Earlier saves'), data: { saves: '' } })
  const words = h('p', { class: 'm-0 text-xs text-dim empty:hidden', role: 'status' })
  const more = button({ variant: 'outline', size: 'sm', attrs: { hidden: true, data: { savesMore: '' } }, onClick: () => void load(next) }, t('Show earlier ones'))
  let saves: ProjectSave[] = [],
    /** What each set of an agent's changes was, in words. */
    said = new Map<number, string>(),
    next: number | null = null,
    showing = false,
    /** The save that stands open. */
    open = 0,
    /** The one that was pressed just now: what it says is brought into view. */
    fresh = 0,
    /** Counts what was asked, so that a late answer to an older question changes nothing. */
    asked = 0,
    compared = 0

  async function load(before: number | null = null) {
    const nth = ++asked
    if (!saves.length) words.textContent = t('Loading…')
    let page: Awaited<ReturnType<typeof projectSaves>>
    try {
      page = await projectSaves(before ?? undefined)
      for (const { revision, changes } of page.revisions) if (changes && !said.has(revision)) said.set(revision, await changeWords(changes, 2))
    } catch (e) {
      if (nth === asked) words.textContent = projectErrorWords(e)
      return
    }
    if (nth !== asked) return
    const here = page.revisions
    if (before !== null) {
      // The rows that are there stay the ones they are: one may have the focus, or a question about it open.
      const pressed = document.activeElement === more
      saves.push(...here)
      list.append(...here.map((s) => row(s)))
      ;({ next } = page)
      more.hidden = next === null
      words.textContent = ''
      if (pressed) list.querySelector<HTMLElement>(`[data-save="${(here[0] ?? saves.at(-1)!).revision}"] button`)?.focus()
      return
    }
    // What came since stands above what was read already; with a gap between the two the list begins anew.
    if (saves.length && here.some((s) => s.revision === saves[0].revision)) saves.unshift(...here.filter((s) => s.revision > saves[0].revision))
    else (saves = here), ({ next } = page)
    words.textContent = saves.length ? '' : t('Nothing has been saved yet.')
    draw()
  }
  function draw() {
    // The row that had the focus is made again.
    const at = list.contains(document.activeElement) && document.activeElement!.closest<HTMLElement>('[data-save]')?.dataset.save
    list.replaceChildren(...saves.map(row))
    more.hidden = next === null
    if (at) list.querySelector<HTMLElement>(`[data-save="${at}"] button`)?.focus()
  }
  function row(s: ProjectSave) {
    const { revision, backups } = lastSaved()!,
      now = s.revision === revision,
      about = [
        t('Save {n}', { n: s.revision }),
        // An agent's change says itself what it was; what was undone, or came from elsewhere, says that first.
        [(!said.get(s.revision) || s.action !== 'change') && WHAT[s.action ?? 'save'], said.get(s.revision)].filter(Boolean).join(': '),
        s.by && s.by !== 'Studio' && s.by,
        (backups.includes(s.revision) || saves.some((n) => n.revision === s.revision + 1 && n.action === 'reset')) && t('backup of a reset'),
      ].filter(Boolean).join(' · ')
    const face = [h('span', { class: 'shrink-0 text-fg tabular-nums' }, dated(s.at)), h('span', { class: 'min-w-0 flex-1 text-dim wrap-anywhere' }, about)]
    if (now) return h('li', { class: 'flex items-baseline gap-2 px-1.5 py-1 text-xs', data: { save: String(s.revision) } }, ...face, badge(t('In use'), 'secondary'))
    const says = h('div', { class: 'flex flex-col items-start gap-2 px-1.5 pt-1 pb-2 text-xs text-fg', id: 'save-' + s.revision, hidden: open !== s.revision, 'aria-live': 'polite' })
    const press = h(
      'button',
      {
        type: 'button',
        class: 'flex min-h-6 w-full cursor-pointer items-baseline gap-2 rounded-sm border-0 bg-transparent px-1.5 py-1 text-left text-xs hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus focus-visible:-outline-offset-2 aria-expanded:bg-hover',
        'aria-expanded': String(open === s.revision),
        'aria-controls': says.id,
        on: {
          click: () => {
            fresh = open = open === s.revision ? 0 : s.revision
            draw()
          },
        },
      },
      ...face,
    )
    if (open === s.revision) void compare(s, says)
    return h('li', { data: { save: String(s.revision) } }, press, says)
  }
  /** What differs from now, and what would not come back as it was. */
  async function compare(s: ProjectSave, says: HTMLElement) {
    const nth = ++compared
    says.textContent = t('Loading…')
    try {
      const { state, gone, modelRights = {} } = await savedDocument(s.revision)
      if (nth !== compared) return
      const now = lastSaved()!,
        what = differences(now.state, state, samePlace),
        names = (of: { label: string }[]) => of.map((m) => m.label).join(', '),
        leave = now.state.models.filter((m) => !state.models.some((s) => s.id === m.id))
      // Going back to an older version of a model goes back to what it might be used for then; nobody has one that is not here now.
      const wide = (of: typeof modelRights | undefined, id: string) => WIDTH[of?.[id]?.scope ?? 'private']
      const wider = state.models.filter(({ id }) => wide(modelRights, id) > wide(now.modelRights, id))
      says.replaceChildren(
        h('p', { class: 'm-0' }, what.length ? t('Differs from now: {what}.', { what: what.join(', ') }) : t('The project is the same now.')),
        ...(gone.length ? [h('p', { class: 'm-0' }, t('No longer kept, so it does not come back: {names}.', { names: names(gone) }))] : []),
        ...(leave.length
          ? [h('p', { class: 'm-0' }, inAccount() ? t('Taken out: {names}. Your account keeps them under Removed only for a while, then deletes them for good.', { names: names(leave) }) : t('Taken out, and kept under Removed: {names}.', { names: names(leave) }))]
          : []),
        ...(wider.length ? [h('p', { class: 'm-0' }, t('It may be passed on to more people again, as its rights said then: {names}.', { names: names(wider) }))] : []),
        ...(what.length ? [button({ variant: 'outline', size: 'sm', label: t('Restore save {n} of {at}', { n: s.revision, at: dated(s.at) }), attrs: { data: { saveRestore: '' } }, onClick: () => void again(s) }, t('Restore'))] : []),
      )
      if (fresh === s.revision) (fresh = 0), says.scrollIntoView({ block: 'nearest' })
    } catch (e) {
      if (nth === compared) says.textContent = projectErrorWords(e)
    }
  }
  /** Read once more before the question: a model may have been deleted for good while the row stood open. */
  async function again(s: ProjectSave) {
    const nth = compared
    try {
      const { gone } = await savedDocument(s.revision)
      if (nth === compared) bringBack(s, gone.map((m) => m.label).join(', '))
    } catch (e) {
      if (nth === compared) words.textContent = projectErrorWords(e)
    }
  }
  return {
    root: h('section', { class: 'flex w-full flex-col items-start gap-1.5 [&>ul]:w-full', 'aria-label': t('Earlier saves') }, h('span', { class: 'font-semibold text-fg' }, t('Earlier saves')), h('p', { class: 'm-0 text-xs text-dim' }, t('Press one to see what differs from now. Restoring it makes a new save, and all the others stay.')), words, list, more),
    shown(on: boolean) {
      showing = on
      if (on) void load()
    },
    refresh() {
      open = 0
      if (showing) void load()
    },
  }
}
