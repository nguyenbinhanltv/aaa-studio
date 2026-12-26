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
  /** Back to the stance before a clip, nothing left from the last one. */
  settle(): void;
  /** What `now` does not tell of where it stands: which round of a walk it is in, how its hair and cloth hang. What this
   *  gives back puts that there again, once the same clip is back on. */
  keep?(): () => void;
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

/** One arm; `finger`: the middle finger's first bone, where there is one; `index`, `little`: those on either side of it. */
export interface Arm {
  upper: T.Object3D;
  lower: T.Object3D;
  hand: T.Object3D;
  finger?: T.Object3D;
  index?: T.Object3D;
  little?: T.Object3D;
}
/** What the motion check reads (apps/studio/faults.ts): the torso from the hips up to the neck, the left and the right arm,
 *  and the skins that hang on all of these. */
export interface Arms {
  torso: T.Object3D[];
  sides: [Arm, Arm];
  skins: T.SkinnedMesh[];
}
/** What files call these bones, in small letters: the workshop's kit (HIYUKI's), the VRM standard, Mixamo, VRoid. */
const NAMES = {
  hips: ["hips", "hips", "hips", "j_bip_c_hips"],
  spine: ["spine", "spine", "spine", "j_bip_c_spine"],
  chest: ["chest", "chest", "spine1", "j_bip_c_chest"],
  upperChest: ["upperchest", "upperchest", "spine2", "j_bip_c_upperchest"],
  neck: ["neck", "neck", "neck", "j_bip_c_neck"],
  leftUpperArm: ["upper_arml", "leftupperarm", "leftarm", "j_bip_l_upperarm"],
  leftLowerArm: ["lower_arml", "leftlowerarm", "leftforearm", "j_bip_l_lowerarm"],
  leftHand: ["handl", "lefthand", "lefthand", "j_bip_l_hand"],
  leftMiddleProximal: ["middle_proximall", "leftmiddleproximal", "lefthandmiddle1", "j_bip_l_middle1"],
  leftIndexProximal: ["index_proximall", "leftindexproximal", "lefthandindex1", "j_bip_l_index1"],
  leftLittleProximal: ["little_proximall", "leftlittleproximal", "lefthandpinky1", "j_bip_l_little1"],
  rightUpperArm: ["upper_armr", "rightupperarm", "rightarm", "j_bip_r_upperarm"],
  rightLowerArm: ["lower_armr", "rightlowerarm", "rightforearm", "j_bip_r_lowerarm"],
  rightHand: ["handr", "righthand", "righthand", "j_bip_r_hand"],
  rightMiddleProximal: ["middle_proximalr", "rightmiddleproximal", "righthandmiddle1", "j_bip_r_middle1"],
  rightIndexProximal: ["index_proximalr", "rightindexproximal", "righthandindex1", "j_bip_r_index1"],
  rightLittleProximal: ["little_proximalr", "rightlittleproximal", "righthandpinky1", "j_bip_r_little1"],
} as const;
export type ArmBone = keyof typeof NAMES;

/** Both arms and the torso, by a VRM's own map of its bones, else by the names of one of the ways above. Null when a bone is
 *  missing in each of them. */
export function armsOf(skins: readonly T.SkinnedMesh[], mapped: (bone: ArmBone) => T.Object3D | null | undefined): Arms | null {
  // Mixamo writes "mixamorig:Hips", or "mixamorig1:Hips" in a file with two; three.js drops the colon.
  const bones = new Map(skins.flatMap((m) => m.skeleton.bones).map((b) => [b.name.replace(/^mixamorig\d*:?/, "").toLowerCase(), b as T.Object3D]));
  for (const way of NAMES.hips.keys()) {
    const arms = armsBy(skins, (name) => mapped(name) ?? bones.get(NAMES[name][way]));
    if (arms) return arms;
  }
  return null;
}
function armsBy(skins: readonly T.SkinnedMesh[], bone: (name: ArmBone) => T.Object3D | undefined): Arms | null {
  const arm = (side: "left" | "right"): Arm | null => {
    const upper = bone(`${side}UpperArm`),
      lower = bone(`${side}LowerArm`),
      hand = bone(`${side}Hand`);
    return upper && lower && hand ? { upper, lower, hand, finger: bone(`${side}MiddleProximal`), index: bone(`${side}IndexProximal`), little: bone(`${side}LittleProximal`) } : null;
  };
  const left = arm("left"),
    right = arm("right"),
    // Not every skeleton has a chest or an upper chest.
    torso = (["hips", "spine", "chest", "upperChest", "neck"] as const).flatMap((n) => bone(n) ?? []);
  if (!left || !right || !bone("hips") || !bone("neck")) return null;
  const all = [...torso, ...[left, right].flatMap((a) => [a.upper, a.lower, a.hand, ...(a.finger ? [a.finger] : [])])],
    on = skins.filter((m) => all.every((b) => m.skeleton.bones.includes(b as T.Bone)));
  return on.length ? { torso, sides: [left, right], skins: on } : null;
}

const NONE: Now = { name: "" };

/**
 * The router. `kinds` in order (the last one should always be on); `clocks` are read each call, in order.
 * `rate` is the game's own clock, used when no clock takes the rate; `bones` the skeleton the rig found under the subject,
 * `skins` what hangs on it, `mapped` a VRM's own map of its bones.
 */
export function subjects(o: { kinds: readonly SubjectKind[]; clocks: readonly (() => SubjectClock | null)[]; rate(r?: number): number; bones(): T.Bone[]; skins(): T.SkinnedMesh[]; mapped: Parameters<typeof armsOf>[1] }) {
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
    keep: () => current()?.keep?.() ?? (() => {}),
    bones: () => o.bones(),
    /** Ankle and toe of each foot of the subject's skeleton, or null. */
    feet: () => feetOf(o.bones()),
    /** Both arms and the torso, or null. */
    arms: () => armsOf(o.skins(), o.mapped),
    /** A clip that is not the item's own has the bar: an attached one, or an effect's. */
    borrowed: () => clocks.some((c) => !!c()?.now()),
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
