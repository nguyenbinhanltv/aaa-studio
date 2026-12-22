// U4.5: the other windows of this browser on the same project. A window that saved says so on a BroadcastChannel named
// after the project; the others hear it at once and read the new document (session.ts followWindows). Only the revision
// travels: the document always comes from the store. Another browser or a tool on this machine is not on the channel;
// its save is found by the next save here (STALE_BASE), which joins the two (rebase.ts).
import { activeProject } from './storage'

const ME = crypto.randomUUID()
const channelName = () => 'aaa-project:' + activeProject()
interface Saved {
  type: 'saved'
  project: string
  revision: number
  from: string
}

export function announceSave(revision: number) {
  const channel = new BroadcastChannel(channelName())
  channel.postMessage({ type: 'saved', project: activeProject(), revision, from: ME } satisfies Saved)
  channel.close()
}

/** `heard(revision)` for each save another window made; the returned function stops listening. A page kept in the
 *  back-forward cache hears nothing: it lets the channel go and looks at the store when it comes back (revision
 *  Infinity: whatever is there now). */
export function joinWindows(heard: (revision: number) => void): () => void {
  let channel: BroadcastChannel | undefined
  const open = () => {
    channel = new BroadcastChannel(channelName())
    channel.onmessage = ({ data }: MessageEvent<Partial<Saved> | null>) => {
      if (data?.type === 'saved' && data.project === activeProject() && data.from !== ME && Number.isInteger(data.revision)) heard(data.revision!)
    }
  }
  const shut = () => {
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
