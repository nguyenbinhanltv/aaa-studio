// The open project is somebody else's: a hosted Studio lets people into a project with a link, to look, or by invitation,
// to edit with its owner (apps/host/sharing.ts). The list of projects says so as the page opens (installed.ts), and it
// stands on the page from then on. The server refuses what is the owner's; here it is not offered.
import { t } from '../lang'

export interface SharedRow {
  /** Whose project it is; none for one's own. */
  of?: string
  may?: 'look' | 'edit'
}
// The workspaces ask here too, and their rules are also tested without a page.
const page: DOMStringMap = globalThis.document?.documentElement.dataset ?? {}
export function markShared({ of, may }: SharedRow) {
  if (of === undefined) return
  page.shared = may
  page.owner = of
}
export const shared = () => page.shared as SharedRow['may']
export const ownerName = () => page.owner ?? ''
/** Why nothing can be changed here; undefined where it can. */
export const onlyLook = () => (shared() === 'look' ? t('{owner} shared this project for looking only', { owner: ownerName() }) : undefined)
