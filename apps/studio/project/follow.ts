// U4.5: what a page does once its project is open on its view (apps/studio/mount/startup.ts): from now on another view is
// unsaved work (Đóng dự án asks, session.ts trackPlace), what another window saves is told at once, and what an earlier
// page of this browser left unsaved is said.
import { t } from '../lang'
import { commands } from '../ui/commands'
import type { toast } from '../toast'
import { changeWords, undoAction } from './agents'
import { projectErrorWords } from './errors'
import { onlyLook, ownerName, shared } from './shared'
import { followWindows, leftPlace, trackPlace, type Place } from './session'
import { watchUnsaved } from './unsaved'

export function followProject(o: {
  place: Place
  /** Back to a view another page left (leftPlace). */
  restore(view: unknown): unknown
  /** Stop with the project. */
  own(cleanup: () => void): void
  toast: typeof toast
  /** The tools whose unsaved data an earlier page left in this browser, by name (session.ts openTools). */
  kept?: string[]
  /** The page opened on the project's own view, not on one its address asked for: the view left behind is offered. */
  bare?: boolean
}) {
  const open = { label: t('Open Project'), run: () => void commands.run('project.edit') }
  if (shared()) o.toast(onlyLook() ? t('{owner} shared this project with you. Look round as you like: nothing here is saved.', { owner: ownerName() }) : t('This project is {owner}’s. What you save, {owner} has at once.', { owner: ownerName() }))
  // Who only looks has nothing to save, so the mark on the Project button never looks either.
  if (!onlyLook()) {
    o.own(trackPlace(o.place))
    o.own(watchUnsaved())
  }
  // One message at a time: the next save's takes the place of the last one's.
  let close = () => {}
  o.own(
    followWindows(async (news) => {
      // What an agent did is told in words, and undone from here.
      const did = 'agent' in news && news.agent ? await changeWords(news.agent.changes) : ''
      close()
      if ('error' in news) {
        close = o.toast(t('The project was just saved in another window, but the new version could not be read yet. {error}', { error: projectErrorWords(news.error) }), { error: true, action: open })
        return
      }
      const what = { changed: news.changed.join(', '), x: news.clash.length ? t('It clashes with what you have not saved: {clash}; when you save, the Studio asks which to keep.', { clash: news.clash.join(', ') }) : t('This window now shows the new version.') }
      if (did) close = o.toast(t('{by} changed the project: {what}. {x}', { by: news.by!, what: did, x: news.clash.length ? what.x : '' }).trim(), { action: undoAction(news.agent!.revision, o.toast) })
      else close = o.toast(news.by ? t('{by} just saved the project: {changed}. {x}', { by: news.by, ...what }) : t('The project was just saved in another window: {changed}. {x}', what))
    }),
  )
  if (o.kept?.length) o.toast(t('Not saved into the project: {kept}. What you had last time is still here.', { kept: o.kept.join(', ') }), { action: open })
  const left = o.bare ? leftPlace() : undefined
  if (left) o.toast(t('Last time you left the project without saving, at {name}.', { name: left.name }), { action: { label: t('Go back there'), run: () => void o.restore(left.view) } })
}
