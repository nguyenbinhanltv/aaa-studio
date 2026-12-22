// U2.1: the subject of the measuring tools. Each item kind (a VRM stand, a prop on its spot, the boss, the fighter) says
// where its root stands, which clips it has, what plays and how to play, seek and hold it on the spot; the timeline,
// Chuyển động, Soi clip and Số đo ask the router instead of each branching on the item kind (research C-X1, C-X2).
// A clip that borrows the bar (an attached clip of Soi clip, an effect's own clip) is a clock in front of the subject:
// it answers now, play, seek and rate while it is on, and the item's root, feet and clips stay the subject's.
// U2.8: floorFollow() keeps the stage floor under a root that travels.
//
// Later, a project capability can bring a kind of its own (a project's fighter, a model kind): it hands the router one
// more SubjectKind, in front of the built-in ones, and nothing that measures changes.
import * as T from "three";
import type { Clip } from "./timeline";

/** What plays: the clip's name, seconds in, its length (none for a loop that keeps no clock). */
export interface Now {
  name: string;
  t?: number;
  dur?: number;
}

/** One item kind's answers. `on()` says it speaks for the item on stage now; the first kind that does is the subject. */
export interface SubjectKind {
  /** For tests and logs: stand, prop, boss, fighter (a project's kind brings its own name). */
  readonly kind: string;
  on(): boolean;
  /** The root's ground point, world space, written into `out`. */
  root(out: T.Vector3): T.Vector3;
  /** Whether the root can travel (a clip with root motion moves it): the floor follows such a root (U2.8). */
  readonly travels: boolean;
  clips(): Clip[];
  now(): Now;
  play(name: string): void;
  seek(t: number): void;
  /** "Tại chỗ" on or off; every kind is told, so the setting holds when the item changes. */
  inPlace(on: boolean): void;
  /** Back to the stance before a clip, nothing left from the last one (before each clip Quét tất cả measures). */
  settle(): void;
}

/** A clip that borrows the bar while it is on (apps/studio/inspect.ts, apps/studio/vfx/player.ts): false and undefined
 *  hand the call on to the next clock, then to the subject. */
export interface SubjectClock {
  now(): Now | null;
  play(name: string): boolean;
  seekTime(t: number): boolean;
  rate(r?: number): number | undefined;
  clip(name: string): Clip | undefined;
}

/** Ankle and toe of the left and the right foot. */
export type Feet = [T.Bone, T.Bone][];

/** Ankle and toe of each side, from bone names (Mixamo, VRoid, Blender and camelCase `footL` conventions). */
export function feetOf(bones: readonly T.Bone[]): Feet | null {
  const side = (re: RegExp, tail: RegExp): [T.Bone, T.Bone] | null => {
    const own = bones.filter((b) => re.test(b.name) || tail.test(b.name));
    const ankle = own.find((b) => /foot|ankle/i.test(b.name) && !/toe|socket/i.test(b.name));
    const toe = own.find((b) => /toe/i.test(b.name));
    return ankle ? [ankle, toe ?? ankle] : null;
  };
  const l = side(/(^|[^a-z])(left|l)([^a-z]|$)|left|_l_|\.l$/i, /[a-z]L$/);
  const r = side(/(^|[^a-z])(right|r)([^a-z]|$)|right|_r_|\.r$/i, /[a-z]R$/);
  return l && r ? [l, r] : null;
}

const NONE: Now = { name: "" };

/**
 * The router. `kinds` in order (the last one should always be on); `clocks` are read each call, in order.
 * `rate` is the game's own clock, used when no clock takes the rate; `bones` the skeleton the rig found under the subject.
 */
export function subjects(o: { kinds: readonly SubjectKind[]; clocks: readonly (() => SubjectClock | null)[]; rate(r?: number): number; bones(): T.Bone[] }) {
  const { kinds, clocks } = o;
  const current = (): SubjectKind | null => {
    for (const k of kinds) if (k.on()) return k;
    return null;
  };
  return {
    current,
    /** The kind speaking now ("" with none). */
    kind: () => current()?.kind ?? "",
    root(out: T.Vector3) {
      const k = current();
      return k ? k.root(out) : out.set(0, 0, 0);
    },
    travels: () => !!current()?.travels,
    clips: (): Clip[] => current()?.clips() ?? [],
    /** A clip the list leaves out: a clock's own, or one of the subject's by name. */
    hidden(name: string): Clip | undefined {
      for (const c of clocks) {
        const x = c()?.clip(name);
        if (x) return x;
      }
      return current()?.clips().find((c) => c.name === name);
    },
    now(): Now {
      for (const c of clocks) {
        const n = c()?.now();
        if (n) return n;
      }
      return current()?.now() ?? NONE;
    },
    play(name: string) {
      for (const c of clocks) if (c()?.play(name)) return;
      current()?.play(name);
    },
    seek(t: number) {
      for (const c of clocks) if (c()?.seekTime(t)) return;
      current()?.seek(t);
    },
    rate(r?: number): number {
      for (const c of clocks) {
        const x = c()?.rate(r);
        if (x !== undefined) return x;
      }
      return o.rate(r);
    },
    inPlace(on: boolean) {
      for (const k of kinds) k.inPlace(on);
    },
    settle: () => current()?.settle(),
    bones: () => o.bones(),
    /** Ankle and toe of each foot of the subject's skeleton, or null. */
    feet: () => feetOf(o.bones()),
  };
}

/**
 * U2.8: the stage floor (grid, shadow catcher) stays under a travelling root. `place` stands the floor at a point;
 * `frame()` moves it once the root is `step` metres from where it stands, `reset()` says where clean() put it.
 * The grid's lines are drawn in world space, so moving the floor moves only its fade and the shadow catcher.
 */
export function floorFollow(place: (at: T.Vector3) => void, step = 0.25) {
  const at = new T.Vector3();
  let on = false;
  return {
    /** The floor was put here (null: not under a spot of its own; nothing follows until the next reset). */
    reset(p: T.Vector3 | null) {
      on = !!p;
      if (p) at.copy(p);
    },
    /** Each frame, with the root where it stands now (null: the subject does not travel). True when it moved. */
    frame(root: T.Vector3 | null) {
      if (!on || !root) return false;
      const dx = root.x - at.x,
        dz = root.z - at.z;
      if (dx * dx + dz * dz < step * step && root.y === at.y) return false;
      at.copy(root);
      place(at);
      return true;
    },
  };
}
