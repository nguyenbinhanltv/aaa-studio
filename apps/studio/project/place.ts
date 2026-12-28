// U4.5: when is a view "the same place"? The saved view (Workspace.view) is the Studio's StudioState (apps/studio/state.ts).
// A person changes the place by choosing an item, a
// workspace, a clip, a move, a room, the stage or a camera. What moves by itself (a playing clip's time) and what is
// only the page's frame (which tab a panel shows) is no change, so opening a project and watching it play never asks
// about unsaved work. The Rig tab's material mode (clay, wireframe, weights) and the parts put away are a way to look for
// now: a link and a note keep them, a project does not, and it is never unsaved work. Pure, so tests run it in Node (tests/project-rebase.mjs).
import { BASE } from '../../../packages/animation/shelf/base'
import { canonical } from './rebase'
import { STAGE_ITEM } from '../workspaces'

/** The page's frame and what plays: never part of the comparison. `pal` is kept only for old links (state.ts). */
const FRAME = ['v', 't', 'run', 'fps', 'tab', 'dock', 'pal', 'mode', 'bone', 'hide', 'row'] as const
/** A number as an address keeps it (state.ts link): what was opened again from one is the same place. */
const kept = (x: number) => Math.round(x * 1000) / 1000

/** What a character of the project opens in by itself (mount/cast.ts restClip): nobody chose it, and a view from before there
 *  was one names no clip for it. */
const OPENS = BASE.find((e) => e.as === 'stand')?.id
/** And what the user made the way to stand of one (../motions/given.ts). */
let chosen = (_item: string): readonly string[] => []
export const opensToo = (of: typeof chosen) => void (chosen = of)

/** A view as a project keeps it: it opens on the whole model in its own materials. */
export function keptView(view: unknown): unknown {
  if (!view || typeof view !== 'object') return view
  const { mode: _mode, bone: _bone, hide: _hide, row: _row, ...rest } = view as Record<string, unknown>
  return rest
}

/** `turning`: the camera goes round by itself, so where it looks from does not count. */
export function placeKey(view: unknown, turning = false): string {
  if (!view || typeof view !== 'object') return ''
  const s = { ...(view as Record<string, unknown>) }
  // A clip held at a moment is a place; one that plays, or that stands at its start, is not. A view with no `v` does not
  // say whether it plays.
  const heldAt = 'v' in s && !s.run && typeof s.t === 'number' && kept(s.t) > 0 ? kept(s.t) : undefined
  for (const k of FRAME) delete s[k]
  if (heldAt === undefined && (s.clip === OPENS || chosen(String(s.item)).includes(String(s.clip)))) delete s.clip
  if (turning) delete s.cam
  // An empty stage has nothing to look at: the workspace on screen and where the camera stands there are no place.
  if (s.item === STAGE_ITEM) for (const k of ['ws', 'shot', 'cam', 'near', 'flat']) delete s[k]
  if (Array.isArray(s.near)) s.near = s.near.map(kept)
  return canonical({ ...s, heldAt })
}

/** The same place in two saved views (JSON texts; '' for none); `turning` as for placeKey(). */
export function samePlace(a: string, b: string, turning = false) {
  const key = (text: string) => {
    try {
      return text ? placeKey(JSON.parse(text), turning) : ''
    } catch {
      return text
    }
  }
  return a === b || key(a) === key(b)
}
