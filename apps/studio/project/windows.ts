// U4.5: the other windows of this browser on the same project. A window that saved says so on a BroadcastChannel named
// after the project; the others hear it at once and read the new document (session.ts followWindows). Only the revision
// travels, and who saved: the document always comes from the store.
//
// A program, another browser or another computer is not on the channel. The store tells of its saves as they happen
// (apps/api/events.ts). One window of this browser has that line, because a browser keeps six at most to a server; it
// passes on what it hears, and the next window takes over when it closes. While the line is down, a save made elsewhere
// is found by the next save here (STALE_BASE), which joins the two (rebase.ts).
import { activeProject } from './storage'

const ME = crypto.randomUUID()
const channelName = () => 'aaa-project:' + activeProject()
interface Saved {
  type: 'saved'
  project: string
  revision: number
  from: string
  /** The name a program gave when it saved. */
  by?: string
}

export function announceSave(revision: number) {
  const channel = new BroadcastChannel(channelName())
  channel.postMessage({ type: 'saved', project: activeProject(), revision, from: ME } satisfies Saved)
  channel.close()
}

const AGAIN = 30000
/** Each save the store tells of, while no other window of this browser listens; the returned function stops. */
function listen(told: (saved: { revision: number; by: string | null }) => void): () => void {
  const stop = new AbortController()
  const line = () =>
    new Promise<void>((done) => {
      let events: EventSource, again: ReturnType<typeof setTimeout> | undefined
      const call = () => {
        events = new EventSource(`/__studio/projects/${activeProject()}/events`)
        events.addEventListener('saved', (e) => told(JSON.parse(e.data)))
        // A line that broke is taken up by the browser itself; one that was refused (a login that ran out) is not.
        events.onerror = () => {
          if (events.readyState === EventSource.CLOSED) again = setTimeout(call, AGAIN)
        }
      }
      stop.signal.addEventListener('abort', () => {
        clearTimeout(again)
        events.close()
        done()
      })
      call()
    })
  // Refused only when it is stopped while it waits.
  navigator.locks.request(channelName() + ':events', { signal: stop.signal }, line).catch(() => {})
  return () => stop.abort()
}

/** `heard(revision, by)` for each save made outside this window, once `ready`: the store has answered. It may come twice,
 *  and for this window's own save. The returned function stops listening. A page kept in the back-forward cache hears
 *  nothing: it lets both lines go and looks at the store when it comes back (revision Infinity: whatever is there now). */
export function joinWindows(heard: (revision: number, by?: string) => void, ready: Promise<unknown>): () => void {
  let channel: BroadcastChannel | undefined
  let quiet = () => {}
  const open = () => {
    channel = new BroadcastChannel(channelName())
    channel.onmessage = ({ data }: MessageEvent<Partial<Saved> | null>) => {
      if (data?.type === 'saved' && data.project === activeProject() && data.from !== ME && Number.isInteger(data.revision)) heard(data.revision!, data.by)
    }
    const mine = channel
    void ready.then(() => {
      if (channel !== mine) return
      quiet = listen(({ revision, by }) => {
        heard(revision, by ?? undefined)
        channel?.postMessage({ type: 'saved', project: activeProject(), revision, from: ME, by: by ?? undefined } satisfies Saved)
      })
    })
  }
  const shut = () => {
    quiet()
    quiet = () => {}
    channel?.close()
    channel = undefined
  }
  const back = (e: PageTransitionEvent) => {
    if (!e.persisted || channel) return
    open()
    heard(Infinity)
  }
  open()
  addEventListener('pagehide', shut)
  addEventListener('pageshow', back)
  return () => {
    shut()
    removeEventListener('pagehide', shut)
    removeEventListener('pageshow', back)
  }
}
