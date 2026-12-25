// The videos kept with the clips of the project, as this page knows them (apps/api/references.ts has them). Only a Studio
// on one's own computer keeps any.
import { t } from '../lang'
import { computed, signal } from '../ui/store'
import { toast } from '../toast'
import { projectErrorWords } from './errors'
import { activeProject } from './storage'

export interface Place {
  item: string
  clip: string
}
export interface Reference extends Place {
  hash: string
  type: 'mp4' | 'webm'
  /** The file's own name. */
  name: string
  /** Where the clip's first frame falls in the video, in seconds. */
  offset: number
  fps: number
  tall?: number
  /** An agent may be shown its pictures: `allow` alone changes it. */
  agents: boolean
}
type Matched = Omit<Reference, 'agents'>
/** The largest video that is kept (apps/api/references.ts VIDEO_LIMIT). */
export const LARGEST = 500e6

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
/** What takes a video from the agents' sight and has not reached the store yet: as long as one is here, no video is shown to
 *  an agent (`fresh`). */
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
  sent = sent.then(() => ask(at(), JSON.stringify(command)).then(arrived)).catch((e) => void toast(t('The video of this clip was not saved. {why}', { why: projectErrorWords(e) }), { error: true }))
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
  /** Which clips have one, as one text: it changes only when a clip gets or loses its own. */
  films: computed(() => [...(all()?.keys() ?? [])].sort().join('\n\n')),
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
  /** Whether an agent may be shown this video, which the user sees on the clip. */
  allow(ref: Reference, agents: boolean) {
    const was = all.peek()?.get(key(ref))
    if (was?.hash !== ref.hash) return
    if (waiting.has(key(was))) send(was)
    change(was, { ...was, agents })
    // A no that has not arrived yet is owed until the yes has: the store takes that for this very video alone.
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
  /** A kept video for itself, beside the one in the panel, which stays as the user has it: `at` puts it on the frame that
   *  goes with a moment of the clip (in seconds) and says which; undefined where the video has none. */
  async film(ref: Reference) {
    const video = document.createElement('video')
    const until = (event: string) =>
      new Promise<void>((done, fail) => {
        const late = setTimeout(fail, 15000, Error('NO_ANSWER'))
        const end = (then: () => void) => () => (clearTimeout(late), then())
        video.addEventListener(event, end(done), { once: true })
        video.addEventListener('error', end(() => fail(Error('BAD_VIDEO'))), { once: true })
      })
    const ready = until('canplay')
    Object.assign(video, { muted: true, preload: 'auto', src: references.url(ref) })
    await ready
    return {
      video,
      async at(t: number) {
        const frame = Math.floor((ref.offset + t) * ref.fps + 1e-4)
        if (frame < 0 || frame >= Math.ceil(video.duration * ref.fps - 1e-4)) return undefined
        const there = (frame + 0.5) / ref.fps
        if (Math.abs(video.currentTime - there) > 1e-4) {
          const come = until('seeked')
          video.currentTime = there
          await come
        }
        return frame
      },
      end() {
        video.removeAttribute('src')
        video.load()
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
