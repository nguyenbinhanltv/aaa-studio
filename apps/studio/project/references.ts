// The videos and pictures kept with the clips of the project, as this page knows them (apps/api/references.ts has them). Only
// a Studio on one's own computer keeps any.
import { idOf, isPicture, PICTURE_LIMIT, PICTURE_SIDE, VIDEO_LIMIT, type Kind } from '../../api/reference-kinds'
import { t } from '../lang'
import { computed, signal } from '../ui/store'
import { toast } from '../toast'
import { videoAt } from '../videoat'
import { projectErrorWords } from './errors'
import { activeProject, onKept, projectKey } from './storage'

export { isPicture, PICTURE_SIDE }
export interface Place {
  item: string
  clip: string
}
export interface Reference extends Place {
  hash: string
  type: Kind
  /** The file's own name. */
  name: string
  /** Where the clip's first frame falls in the video, in seconds; 0 for a picture. */
  offset: number
  fps: number
  /** The performer's height in the file's own pixels, crown to heel. */
  tall?: number
  /** It lies over the figure: where the performer stands, in the file's own pixels, and how tall the figure is (m). */
  laid?: { x: number; y: number; m: number }
  /** An agent may be shown it: `allow` alone changes it. */
  agents: boolean
}
type Matched = Omit<Reference, 'agents'>
/** The largest file that is kept, in bytes. */
export const largest = (picture: boolean) => (picture ? PICTURE_LIMIT : VIDEO_LIMIT)

const key = ({ item, clip }: Place) => item + '\n' + clip
/** Null until the store was asked. */
const all = signal<ReadonlyMap<string, Reference> | null>(null)
const at = (rest = '') => `/__studio/projects/${activeProject()}/references${rest}`
async function ask<T>(url: string, body?: BodyInit, type = 'application/json'): Promise<T> {
  let r: Response
  try {
    r = await fetch(url, { method: body === undefined ? 'GET' : 'POST', cache: 'no-store', headers: { 'X-Studio': '1', 'Content-Type': type }, body })
  } catch (cause) {
    throw Error('NO_ANSWER', { cause })
  }
  const said = await r.json()
  if (!r.ok) throw Error(said.code)
  return said
}

let asked: Promise<void> | undefined
/** What is on its way to the store, one after another: the last word is the last one said. */
let sent: Promise<unknown> = Promise.resolve()
const waiting = new Map<string, ReturnType<typeof setTimeout>>()
/** What takes a file from the agents' sight and has not reached the store yet: as long as one is here, none is shown to an
 *  agent (`fresh`). */
const owed = new Map<string, object>()
const shut = ({ item, clip, hash }: Reference) => ({ action: 'agents', item, clip, hash, agents: false })
function send(place: Place) {
  clearTimeout(waiting.get(key(place)))
  waiting.delete(key(place))
  const has = all.peek()?.get(key(place))
  if (!has) {
    const gone = { action: 'remove', item: place.item, clip: place.clip }
    owed.set(key(place), gone)
    return tell(gone, key(place))
  }
  const { agents, ...reference } = has
  tell({ action: 'keep', reference })
}
/** `settles`: the clip for which nothing said so far is owed any more once this has arrived. */
function tell(command: object, settles?: string) {
  const until = settles !== undefined && owed.get(settles)
  const arrived = () => void (until && owed.get(settles!) === until && owed.delete(settles!))
  sent = sent.then(() => ask(at(), JSON.stringify(command)).then(arrived)).catch((e) => void toast(t('The reference of this clip was not saved. {why}', { why: projectErrorWords(e) }), { error: true }))
}
/** How often something was changed here, for an answer of the store that was on its way meanwhile. */
let changes = 0
const change = (place: Place, to: Reference | undefined) => {
  changes++
  const next = new Map(all.peek())
  if (to) next.set(key(place), to)
  else next.delete(key(place))
  all.set(next)
}
/** What the store has, each one that is the same as before still the same object. */
function take(list: Reference[]) {
  const was = all.peek()
  all.set(new Map(list.map((r) => {
    const old = was?.get(key(r))
    return [key(r), old && JSON.stringify(Object.entries(old).sort()) === JSON.stringify(Object.entries(r).sort()) ? old : r]
  })))
}
export const references = {
  /** Whether this Studio can keep any: a server has no place for them (apps/host/server.ts marks its pages). */
  can: () => document.documentElement.dataset.hosted === undefined,
  /** Asks the store, the first time. */
  load: () =>
    (asked ??= references.can()
      ? ask<Reference[]>(at()).then(
          take,
          (e) => {
            console.error('references', e)
            all.set(new Map())
          },
        )
      : Promise.resolve()),
  /** As the store has it now: another window may have changed it since, or taken back what agents may see. */
  async fresh() {
    if (!references.can()) return
    await references.load()
    for (;;) {
      const before = changes
      await references.settled()
      for (const [k, command] of owed) {
        await ask(at(), JSON.stringify(command))
        if (owed.get(k) === command) owed.delete(k)
      }
      const list = await ask<Reference[]>(at())
      if (before === changes) return take(list)
    }
  },
  of: (place: Place) => all()?.get(key(place)),
  /** What an agent calls a picture by. */
  idOf,
  /** The picture of that id, whatever clip it is kept with: the one agents may see where it is kept with several. */
  named(id: string) {
    const found = [...(all()?.values() ?? [])].filter((r) => isPicture(r) && idOf(r) === id)
    return found.find((r) => r.agents) ?? found[0]
  },
  /** Which clips have one and of what sort, as one text: it changes only when a clip gets, loses or changes its own. */
  marks: computed(() => [...(all() ?? [])].map(([k, r]) => k + '\n' + isPicture(r)).sort().join('\n\n')),
  /** What a clip has from now on, or that it has none. `soon`: more of the same may follow at once (a held key). */
  set(place: Place, to: Matched | undefined, soon = false) {
    const was = all.peek()?.get(key(place)),
      now = to && { ...to, agents: !!was && was.hash === to.hash && was.agents }
    change(place, now)
    // The store may still have the yes to the one before, or to this one before it was removed.
    if (now && !now.agents && (was?.agents || owed.has(key(place)))) owed.set(key(place), shut(now))
    clearTimeout(waiting.get(key(place)))
    if (soon) waiting.set(key(place), setTimeout(send, 400, place))
    else send(place)
    return now
  },
  /** Whether an agent may be shown this file, which the user sees on the clip. */
  allow(ref: Reference, agents: boolean) {
    const was = all.peek()?.get(key(ref))
    if (was?.hash !== ref.hash) return
    if (waiting.has(key(was))) send(was)
    change(was, { ...was, agents })
    // A no that has not arrived yet is owed until the yes has: the store takes that for this very file alone.
    const command = { ...shut(was), agents }
    if (!agents) owed.set(key(was), command)
    tell(command, key(was))
  },
  /** Puts the file with the project's, where one is only once. */
  async upload(file: Blob) {
    const { hash, type } = await ask<Pick<Reference, 'hash' | 'type'>>(at('/file'), file, 'application/octet-stream')
    return { hash, type }
  },
  url: ({ hash, type }: Pick<Reference, 'hash' | 'type'>) => at(`/${hash}.${type}`),
  /** A kept picture, ready to be drawn. */
  async picture(ref: Reference) {
    const image = new Image()
    image.src = references.url(ref)
    await image.decode()
    return image
  },
  /** A kept video for itself, beside the one in the panel, which stays as the user has it: `at` puts it on the frame that
   *  goes with a moment of the clip (in seconds) and says which; undefined where the video has none. */
  async film(ref: Reference) {
    const { video, to, end } = await videoAt(references.url(ref))
    return {
      video,
      end,
      async at(t: number) {
        const frame = Math.floor((ref.offset + t) * ref.fps + 1e-4)
        if (frame < 0 || frame >= Math.ceil(video.duration * ref.fps - 1e-4)) return undefined
        await to((frame + 0.5) / ref.fps)
        return frame
      },
    }
  },
  /** Everything said so far has arrived. */
  settled: () => {
    for (const [k] of waiting) {
      const [item, clip] = k.split('\n')
      send({ item, clip })
    }
    return sent
  },
}
addEventListener('pagehide', () => void references.settled())
// Back in this window: what another one changed meanwhile.
addEventListener('focus', () => void (asked && references.fresh().catch(() => {})))

/** The clips of the motions that were written after a picture, each with that picture (`from.seen`, apps/api/motions.ts). */
function writtenAfter() {
  try {
    const rows = JSON.parse(localStorage.getItem(projectKey('motionGiven')) || '{}') as Record<string, { item?: string; from?: { seen?: string } } | null>
    return Object.entries(rows).flatMap(([id, r]) => (r?.item && r.from?.seen ? [{ item: r.item, clip: id.slice(r.item.length + 1), hash: r.from.seen }] : []))
  } catch {
    return []
  }
}
const pictured = (r: ReturnType<typeof writtenAfter>[number]) => key(r) + '\n' + r.hash
let before = new Set(writtenAfter().map(pictured))
// An agent's motion comes with the project; the picture it was written after is laid beside it a moment later.
onKept((name) => {
  if (name !== 'motionGiven') return
  const now = writtenAfter(), come = now.filter((r) => !before.has(pictured(r)))
  before = new Set(now.map(pictured))
  if (come.length && asked) void beside(come, [0, 1000, 3000, 6000])
})
async function beside(come: ReturnType<typeof writtenAfter>, waits: number[]) {
  for (const wait of waits) {
    await new Promise((r) => setTimeout(r, wait))
    await references.fresh().catch(() => {})
    if (come.every((r) => all.peek()?.get(key(r))?.hash === r.hash)) return
  }
}
