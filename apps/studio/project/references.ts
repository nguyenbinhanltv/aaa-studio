// The videos kept with the clips of the project, as this page knows them (apps/api/references.ts has them). Only a Studio
// on one's own computer keeps any.
import { t } from '../lang'
import { computed, signal } from '../ui/store'
import { toast } from '../toast'
import { projectErrorWords } from './errors'
import { inAccount } from './session'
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
  /** An agent may be shown its pictures. */
  agents: boolean
}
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
function send(place: Place) {
  clearTimeout(waiting.get(key(place)))
  waiting.delete(key(place))
  const reference = all.peek()?.get(key(place))
  const said = JSON.stringify(reference ? { action: 'keep', reference } : { action: 'remove', item: place.item, clip: place.clip })
  sent = sent.then(() => ask(at(), said)).catch((e) => void toast(t('The video of this clip was not saved. {why}', { why: projectErrorWords(e) }), { error: true }))
}
export const references = {
  /** Whether this Studio can keep any. */
  can: () => !inAccount(),
  /** Asks the store, the first time. */
  load: () =>
    (asked ??= references.can()
      ? ask<Reference[]>(at()).then(
          (list) => all.set(new Map(list.map((r) => [key(r), r]))),
          (e) => {
            console.error('references', e)
            all.set(new Map())
          },
        )
      : Promise.resolve()),
  of: (place: Place) => all()?.get(key(place)),
  /** Which clips have one, as one text: it changes only when a clip gets or loses its own. */
  films: computed(() => [...(all()?.keys() ?? [])].sort().join('\n\n')),
  /** What a clip has from now on, or that it has none. `soon`: more of the same may follow at once (a held key). */
  set(place: Place, reference: Reference | undefined, soon = false) {
    const next = new Map(all.peek())
    if (reference) next.set(key(place), reference)
    else next.delete(key(place))
    all.set(next)
    clearTimeout(waiting.get(key(place)))
    if (soon) waiting.set(key(place), setTimeout(send, 400, place))
    else send(place)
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
