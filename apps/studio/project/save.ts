// HU7: saving what this window holds, the same for everybody: the command Save the project (Ctrl+S) and the button of the
// SFX library. Another window's save is joined, and a part both changed is asked about (session.ts, conflicts.ts). While
// Assets is open the command is that panel's own save, with its edits and the files that wait for it.
import { t } from '../lang'
import { mode } from '../arenas/mode'
import { toast } from '../toast'
import { commands, type Command } from '../ui/commands'
import { typing } from '../ui/keymap'
import { askConflicts } from './conflicts'
import { projectErrorWords } from './errors'
import { resources } from './installed'
import { connect, draft, outsideWork, saveDocument, toSave } from './session'
import { onlyLook } from './shared'

type Saved = Pick<Awaited<ReturnType<typeof saveDocument>>, 'refused' | 'joined'>
let running: Promise<Saved | null> | undefined

async function write(after?: Promise<unknown>): Promise<Saved | null> {
  if (after && (!(await after.then(() => true, () => false)) || !toSave())) return null
  const { cues } = await resources()
  return saveDocument({
    ...draft(),
    id: crypto.randomUUID(),
    names: { entry: (_, key) => cues[key] },
    async ask(conflicts) {
      // The question needs the mouse and the keys, which the fight has.
      if (mode.captured) await commands.run('practice.leave', true)
      return askConflicts(conflicts)
    },
  })
}
/** Save it. Asked for while a save runs, it waits for that one and saves what was changed since; null: there was nothing,
 *  or that save failed and has said why. */
export function saveWindow() {
  const mine = write(running)
  running = mine
  const done = () => void (running === mine && (running = undefined))
  mine.then(done, done)
  return mine
}
/** What came of it, beside `first`: what another window had saved, and what the project did not take. */
export const savedWords = ({ refused, joined }: Saved, first: string) =>
  [first, joined.length ? t('Joined from another window: {joined}', { joined: joined.join(', ') }) : '', ...refused.map((r) => r.message)].filter(Boolean).join('. ')

const left = () => outsideWork().map((label) => t('Not saved: {left}', { left: label }))
/** The answer when there is nothing to save: what no save can take, by name, if this window holds any. */
export const nothingWords = () => left().join('. ') || t('Nothing new to save in the project')

let panel: (() => void) | undefined
/** From now on, until the returned function is called, the command presses `save` of the panel that is open. */
export function saveWith(save: () => void) {
  panel = save
  return () => void (panel = undefined)
}

async function run() {
  const why = onlyLook()
  if (why) return void toast(why)
  // What is half typed counts, as when its box is left: a number (ui/field.ts numberDrafts), the VRM details of the workshop.
  const box = document.activeElement
  if (typing(box)) box.dispatchEvent(new Event('change', { bubbles: true }))
  if (panel) return panel()
  try {
    await connect()
    if (!running && !toSave()) return void toast(nothingWords())
    const saved = await saveWindow()
    if (saved) toast([savedWords(saved, t('Saved')), ...left()].join('. '))
  } catch (e) {
    toast(projectErrorWords(e), { error: true })
  }
}
/** Never off: the key of a command that is off goes on to the browser, which would save the page. Run without the right
 *  to, or with nothing to save, it says so. */
export const saveCommand: Command = { id: 'project.save', title: t('Save the project'), group: t('Navigation'), keys: ['Ctrl+S'], scope: ['global', 'text', 'captured'], anywhere: true, run }
