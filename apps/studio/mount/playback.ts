// The playback router's item kinds (U2.1, apps/studio/subject.ts), taken out of apps/studio/studio.ts (U4.2).
// One kind per item kind, first match wins: a prop on its spot (a weapon, a local model), a VRM stand (HIYUKI, Tạ Hồi
// Yến, avatar:*), the boss, the fighter. An attached clip (Soi clip) and an effect's own clip borrow the bar in front.
import type * as T from "three";
import { named } from "../../../packages/project-api/words";
import { clipTitle } from "../motion";
import { entryOf } from "../motions/given";
import { subjects, type ArmBone, type Now, type SubjectClock, type SubjectKind } from "../subject";
import type { ShellHost } from "../project/host";
import type { Cast } from "./cast";

export function playback(o: {
  host: Pick<ShellHost, "boss" | "target" | "pos" | "clips" | "clip" | "playClip" | "seek" | "inPlace" | "stance" | "settle" | "rate">;
  cast: Pick<Cast, "item" | "isBoss" | "weaponOf" | "own" | "localOn" | "stand" | "avatar" | "vrmStands" | "local">;
  /** A clip picked on the bar ends the move playing again and again. */
  unloop(): void;
  clocks: readonly (() => SubjectClock | null)[];
  bones(): T.Bone[];
  skins(): T.SkinnedMesh[];
}) {
  const { host, cast } = o;
  const { isBoss, weaponOf, own, localOn, stand, avatar, vrmStands, local } = cast;
  const IDLE: Now = { name: "" };
  // U2.6: a model from this machine or a saved GLB plays its own clips on the editor's mixer (characters/mixer.ts);
  // its root moves with a clip's root motion while "Tại chỗ" is off, and the floor follows it.
  const modelKind: SubjectKind = {
    kind: "model",
    on: () => localOn(),
    root: (out) => local.root(out),
    travels: true,
    clips: () => local.clips(),
    now: () => local.now(),
    play: (name) => local.play(name),
    seek: (t) => local.seek(t),
    inPlace: (on) => local.inPlace(on),
    settle: () => local.settle(),
  };
  const propKind: SubjectKind = {
    kind: "prop",
    on: () => !!weaponOf(),
    root: (out) => out.copy(stand.at),
    travels: false,
    clips: () => [],
    now: () => IDLE,
    play() {},
    seek() {},
    inPlace() {},
    settle() {},
  };
  const standKind: SubjectKind = {
    kind: "stand",
    on: () => !!own(),
    root: (out) => out.copy(own()!.at),
    travels: true,
    clips: () => own()!.clips(),
    // A motion that the character only tries.
    hidden(name) {
      const o = own();
      return o && "hidden" in o ? o.hidden(name) : undefined;
    },
    now: () => own()!.now(),
    open() {
      const o = own();
      return o && "open" in o ? o.open() : null;
    },
    play: (name) => void own()!.play(name),
    seek: (t) => own()!.seek(t),
    inPlace(on) {
      avatar.inPlace(on);
      for (const s of vrmStands) s.inPlace(on);
    },
    taken() {
      const o = own();
      return o && "taken" in o ? o.taken() : undefined;
    },
    // Each play starts a stand's clip from its first frame; Tạ Hồi Yến's sword player goes back to her stance.
    settle() {
      const o = own();
      if (o && "rest" in o) o.rest();
    },
    keep() {
      const o = own();
      return o && "keep" in o ? o.keep() : () => {};
    },
  };
  const bossKind: SubjectKind = {
    kind: "boss",
    on: () => isBoss(),
    root: (out) => out.copy(host.target),
    travels: false,
    clips: () => host.boss?.clips ?? [],
    // The boss's attack clock is the practice capability's (PracticeBoss): its project keeps the timing.
    now: () => host.boss!.now(),
    play(name) {
      o.unloop();
      host.boss!.play(name);
    },
    seek: (t) => host.boss!.seek(t),
    inPlace() {},
    settle() {},
  };
  const fighterKind: SubjectKind = {
    kind: "fighter",
    on: () => true,
    root: (out) => out.copy(host.pos),
    // The fighters stand in the middle of the stage, which keeps its floor.
    travels: false,
    clips: () => host.clips(),
    now: () => host.clip(),
    play(name) {
      o.unloop();
      host.playClip(name);
    },
    seek: (t) => host.seek(t),
    inPlace(on) {
      if (!isBoss()) host.inPlace(on);
    },
    settle() {
      host.stance();
      host.settle();
    },
  };
  const mapped = (bone: ArmBone) => {
    const o = own();
    return o && "vrm" in o ? o.vrm?.humanoid.getRawBoneNode(bone) : null;
  };
  /** The bones a VRM's hair and cloth swing on, by name. */
  const loose = () => {
    const o = own();
    return o && "vrm" in o ? [...new Set([...(o.vrm?.springBoneManager?.joints ?? [])].map((j) => j.bone.name))] : [];
  };
  const all = subjects({ kinds: [modelKind, propKind, standKind, bossKind, fighterKind], clocks: o.clocks, rate: host.rate, bones: o.bones, skins: o.skins, mapped });
  /** What a clip of the subject is called: as its row says, or as the library does where the list has none of it, such as a move of
   *  a set that is only tried. */
  function says(name: string) {
    const entry = entryOf(name);
    return clipTitle(all.clips().find((c) => c.name === name) ?? { name, ...(entry && { label: named(entry.name) }) });
  }
  return Object.assign(all, { loose, says });
}
