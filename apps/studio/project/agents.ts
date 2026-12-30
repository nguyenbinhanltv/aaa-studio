// What agents changed in the project, in words, and the message with Undo (docs/planning/agent-access.md, AX4). The list
// and the switch that lets them are in the Assets panel (panel.ts); what they may change is apps/api/changes.ts.
import { num, t, tn } from '../lang'
import type { toast } from '../toast'
import { projectErrorWords } from './errors'
import { resources } from './installed'
import { undoAgent, type AgentChange } from './session'

const percent = (level: AgentChange['from']) => (typeof level === 'number' ? num(Math.round(level * 100)) + '%' : t('as made'))
function one(c: AgentChange, sounds: Record<string, string | undefined>, effect: (id: string, name: string) => string): string {
  const name = c.name ?? c.id, from = String(c.from ?? ''), to = String(c.to ?? '')
  switch (c.change) {
    case 'level':
      return t('level of {name}: {from} → {to}', { name: sounds[c.id] ?? name, from: percent(c.from), to: percent(c.to) })
    case 'name':
      return t('“{from}” is now called “{to}”', { from, to })
    case 'note':
      return !from ? t('added to the project notes: “{to}”', { to }) : !to ? t('taken out of the project notes: “{from}”', { from }) : t('in the project notes, “{from}” became “{to}”', { from, to })
    case 'model':
      return c.how === 'added' ? t('new model {name}', { name }) : c.how === 'removed' ? t('model {name} taken out', { name }) : t('new version of the model {name}', { name })
    case 'skill-preset':
      return c.how === 'removed' ? t('skill preset {name} deleted', { name }) : t('skill preset {name} saved', { name })
    case 'shader-preset':
      return c.how === 'removed' ? t('shader preset {name} deleted', { name }) : t('shader preset {name} saved', { name })
    case 'placed-effect': {
      const { effect: id = '', item = '', itemName = item, clip, frame = 0 } = c.where ?? {}, words = { name: effect(id, name), item: itemName }
      if (c.how === 'removed') return t('effect {name} taken off {item}', words)
      if (c.how === 'changed') return t('effect {name} on {item} moved or changed', words)
      return clip ? t('effect {name} placed on {item}: {clip}, from frame {n}', { ...words, clip, n: frame }) : t('effect {name} placed on {item}, on every clip', words)
    }
    case 'placed-sound': {
      const { sound: id = '', item = '', itemName = item, clip = '', frame = 0 } = c.where ?? {}, words = { name: sounds[id.slice(id.indexOf(':') + 1)] ?? name, item: itemName }
      if (c.how === 'removed') return t('sound {name} taken off {item}', words)
      return c.how === 'changed' ? t('sound {name} on {item} moved or changed', words) : t('sound {name} placed on {item}: {clip}, frame {n}', { ...words, clip, n: frame })
    }
    case 'effect': {
      const own = effect(c.id, name)
      return c.how === 'removed' ? t('effect {name} looks as made again', { name: own }) : t('colours and settings of the effect {name}', { name: own })
    }
    // Only a project that came again from the user's computer changes these (docs/planning/project-online.md).
    case 'asset-name':
      return to ? t('asset {name} is now called “{to}”', { name, to }) : t('asset {name} has its own name again', { name })
    case 'asset':
      return c.how === 'removed' ? t('asset {name} removed', { name }) : t('asset {name} put back', { name })
    case 'meant': {
      const { item = '', itemName = item, clip = '' } = c.where ?? {}, words = { item: itemName, clip }
      return c.how === 'removed' ? t('a place of the motion check on {item} is no longer marked as meant: {clip}', words) : t('a place of the motion check on {item} marked as meant: {clip}', words)
    }
    case 'motion-edit':
      return t('Team edit {name}', { name })
    case 'given': {
      const { item = '', itemName = item } = c.where ?? {}, words = { name, item: itemName }
      if (c.name === undefined) return t('how far the arms of {item} hang from the body', words)
      return c.how === 'added' ? t('motion {name} given to {item}', words) : c.how === 'removed' ? t('motion {name} taken off {item}', words) : t('motion {name} of {item} moved or changed', words)
    }
    case 'part':
      return t('data of the tool {name}', { name })
  }
}
/** Each change in words: the first few, and how many more. */
export async function changeLines(changes: AgentChange[], most = 3): Promise<string[]> {
  const { cues } = await resources().catch(() => ({ cues: {} }))
  // The effects' own names in the language chosen: a list of its own, asked for once there is one to say.
  const { effectName } = changes.some((c) => c.change === 'effect' || c.change === 'placed-effect') ? await import('../vfx/shots').catch(() => ({ effectName: undefined })) : { effectName: undefined }
  const said = changes.slice(0, most).map((c) => one(c, cues, effectName ?? ((_, name) => name)))
  if (changes.length > most) said.push(tn('{n} more', '{n} more', changes.length - most))
  return said
}
/** The changes in one line. */
export const changeWords = async (changes: AgentChange[], most = 3): Promise<string> => (await changeLines(changes, most)).join('; ')
/** Undo one set, and say what was put back and what stays because it was changed again. */
export async function undoWords(revision: number): Promise<string> {
  const { changes, left } = await undoAgent(revision)
  const done = t('Undone: {what}.', { what: await changeWords(changes) })
  return left?.length ? done + ' ' + t('Changed again since, so it stays: {what}.', { what: await changeWords(left) }) : done
}
/** The Undo of a message about an agent's changes. */
export const undoAction = (revision: number, say: typeof toast) => ({
  label: t('Undo'),
  run: () =>
    void undoWords(revision).then(
      (words) => say(words),
      (e) => say(projectErrorWords(e), { error: true }),
    ),
})
