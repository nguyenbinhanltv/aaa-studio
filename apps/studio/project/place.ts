// U4.5: when is a view "the same place"? The saved view (Workspace.view) is the Studio's StudioState (apps/studio/state.ts)
// or, in the data-only editor, its own { item, clip, t, mode }. A person changes the place by choosing an item, a
// workspace, a clip, a move, a room, the stage or a camera. What moves by itself (a playing clip's time) and what is
// only the page's frame (which tab a panel shows) is no change, so opening a project and watching it play never asks
// about unsaved work. Pure, so tests run it in Node (tests/project-rebase.mjs).
import { canonical } from './rebase'

/** The page's frame and what plays: never part of the comparison. `pal` is kept only for old links (state.ts). */
const FRAME = ['v', 't', 'run', 'fps', 'tab', 'dock', 'pal'] as const

/** `turning`: the camera goes round by itself, so where it looks from does not count. */
export function placeKey(view: unknown, turning = false): string {
  if (!view || typeof view !== 'object') return ''
  const s = { ...(view as Record<string, unknown>) }
  // A clip held at a moment is a place; one that plays, or that stands at its start, is not. The data-only editor's
  // view has no `v` and does not say whether it plays.
  const heldAt = 'v' in s && !s.run && typeof s.t === 'number' && s.t > 0 ? s.t : undefined
  for (const k of FRAME) delete s[k]
  if (turning) delete s.cam
  return canonical({ ...s, heldAt })
}

/** The same place in two saved views (JSON texts; '' for none). */
export function samePlace(a: string, b: string) {
  const key = (text: string) => {
    try {
      return text ? placeKey(JSON.parse(text)) : ''
    } catch {
      return text
    }
  }
  return a === b || key(a) === key(b)
}
