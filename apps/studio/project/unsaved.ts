// HU7: what this window has that the project does not, for the mark on the Project button (apps/studio/ui/shell.ts). The
// session knows it (session.ts unsavedWork); here it is looked at once a second while the page is visible, and at once
// after each document that comes, so a save takes the mark away. The signal changes only when the words do: while nothing
// changes nothing is written to the page.
import { poll, signal, type Read } from '../ui/store'
import { lastSaved, unsavedWork, watchDocument } from './session'

interface NotSaved {
  /** What a person calls each part: "Project sound levels". */
  parts: readonly string[]
  /** When the project was saved last (ms); none before the first save, or where the store does not say. */
  at?: number
}
const now = signal<NotSaved>({ parts: [] }, (a, b) => a.at === b.at && a.parts.join('\n') === b.parts.join('\n'))
export const notSaved: Read<NotSaved> = now
const look = () => now.set({ parts: unsavedWork(), at: lastSaved()?.savedAt })

/** Look from now on, until the returned function is called. */
export function watchUnsaved() {
  const on = signal(true)
  poll(on, async () => look())
  // What a save took is told to the session right after the document is: look when both are done.
  const stop = watchDocument(() => queueMicrotask(look))
  return () => {
    on.set(false)
    stop()
  }
}
