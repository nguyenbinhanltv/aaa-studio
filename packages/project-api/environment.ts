// Capability: environment, the project's test backdrops beside the Studio's shared stage (docs/architecture/overview.md#project-api).
// Without it the Studio has its neutral stage alone (apps/studio/stagekit/), in its Sáng and Tối modes.
import type * as T from 'three'

export type ArenaId = string
export type Ground = 'light' | 'dark' | 'fixed'
export interface Arena {
  readonly id: ArenaId
  readonly label: string
  readonly key: '1' | '2' | '3'
  /** Its own objects, in the scene and hidden while another arena is up. */
  readonly root: T.Object3D
  /** The rig's lights it fades to on entering. */
  readonly lights: Record<string, number>
  /** Light or dark ground (the grid's switch), or fixed. */
  readonly ground: Ground
  readonly ownGround?: boolean
  enter(): void
  leave(): void
}

export interface EnvironmentCapability {
  /** The project's backdrops and its own environment (the scene as the game builds it), made when the Studio mounts. */
  arenas(scene: T.Scene, objects: T.Object3D[]): { backdrops: Arena[]; environment: Arena }
  /** The environment's own objects in the scene, hidden while the shared stage shows. */
  objects: T.Object3D[]
  /** What notes call each arena key. */
  names: Record<string, string>
}

const covers = new Set<T.Object3D>()
/** A move that brings dark surroundings of its own (a sky round the character) names them here: while they are in the
 *  scene and showing, the shared stage's floor is its dark one, whatever its mode (UX14). Returns the object. */
export function darkSurroundings<O extends T.Object3D>(sky: O): O {
  covers.add(sky)
  return sky
}
/** What stands round the character and under it in this scene: the arenas, those skies, and each floor that says so
 *  (userData.floor), of a stand or of a move. A film on a plain ground leaves them out. */
export function groundsIn(scene: T.Object3D): T.Object3D[] {
  const all: T.Object3D[] = [...covers]
  scene.traverse((o) => void ((o.userData.floor || o.name.startsWith('arena:')) && all.push(o)))
  return all
}
/** Whether one of them shows in this scene now. */
export function surroundedByDark(scene: T.Object3D): boolean {
  for (const c of covers) {
    let o: T.Object3D | null = c
    while (o && o.visible && o !== scene) o = o.parent
    if (o === scene) return true
  }
  return false
}
