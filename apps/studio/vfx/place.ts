// "Đặt vào cảnh" (Studio v2 V4): a second instance of a reference effect in the Studio's own scene, on
// the character standing there, drawn by the Studio's renderer. Only effects listed in tools/studio/vfx-scene-ok.json
// are offered (tests/vfx-vendor-all.mjs writes it: after warm() their second play links no program and the scene's
// light count stays). Every light of the effect is hidden: a light would change every lit program of the scene.
// The effect follows an anchor each frame, at render time (the weapon point is the fight's own of that frame), plus an
// offset and a scale, and plays on the time of the clip the timeline has, from the frame it was given. Which effects stand
// there, and when, is scene.ts. Reference only: the
// scene goes through ACES and bloom, so the colours differ from the room, which stays the faithful view.
// V7: at the anchor "clip" a weapon effect, a volley or prints follow the move itself (follow.ts): the blade, the hand and
// the target, the feet.
import { t } from "../lang";
import * as T from "three";
import { isStudio } from "../characters/model";
import { renderHooks } from "../renderhooks";
import type { Clip } from "../../../packages/project-api/scene";
import type { VendorEntry } from "./adapters/vendor";
import type { Follower } from "./follow";
import type { Tweak } from "./tweaks";
import type { Build } from "./vendors";

export type AnchorKind = "clip" | "pos" | "tip" | "hilt" | "socket";
export const ANCHORS: Record<AnchorKind, string> = { clip: t("Follow the move"), pos: t("Character position"), tip: t("Blade tip"), hilt: t("Hilt"), socket: t("Attachment points") };
// The sockets of apps/studio/rig.ts (its SOCKET and FINGER patterns): bones of the hands, weapons and attach points.
const SOCKET = /hand|weapon|socket|grip|tip|attach|holster|sheath/i,
  FINGER = /(index|middle|ring|pinky|little|thumb)\d/i;

/** The stage as an effect uses it (apps/studio/vfx/player.ts PlayerHost.stage): its scene and renderer, where the subject
 *  stands, the points a placed effect follows and the clip's time. */
export interface PlaceHost {
  scene: T.Scene;
  device(): { gl: T.WebGLRenderer; camera: T.Camera } | null;
  /** Where the subject stands. */
  at(): T.Vector3;
  /** The fight's weapon point (first three numbers) and head. */
  tip?(): number[];
  hilt?(): number[];
  /** The subject's bones (apps/studio/rig.ts bones()). */
  bones?(): T.Object3D[];
  /** The clip on the timeline: seconds in, its name, and whether it is held on the spot. */
  now?(): { t: number; name?: string; still?: boolean } | null;
  /** That clip, when it is one of the subject's own, and moving it to a second, for an effect that follows it. */
  clip?(): Clip | null;
  seek?(t: number): void;
  /** What a volley is aimed at when the subject stands at `from`: the dummy, or a point in front of it. */
  target?(from: T.Vector3): T.Vector3;
}
export interface Anchor {
  kind: AnchorKind;
  /** The bone, for "socket". */
  bone?: string;
  offset: [number, number, number];
  scale: number;
}

/** The subject's socket bones, by name. */
export const socketsOf = (host: PlaceHost) => (host.bones?.() ?? []).filter((b) => SOCKET.test(b.name) && !FINGER.test(b.name));

/** The object of the scene that the subject's bones hang in. */
export function topOf(host: PlaceHost) {
  let top: T.Object3D | undefined = host.bones?.()[0];
  while (top?.parent && top.parent !== host.scene) top = top.parent;
  return top;
}
/** The point of a blade in the space of its node; none while there is nothing of it to see. Read once. */
const points = new WeakMap<T.Object3D, T.Vector3>();
function pointOf(node: T.Object3D): T.Vector3 | undefined {
  const had = points.get(node);
  if (had) return had;
  const parts: T.Mesh[] = [];
  node.traverse((o) => {
    const { isMesh, material: m } = o as T.Mesh;
    // The glow round a blade is not the blade.
    if (isMesh && !Array.isArray(m) && !m.transparent && !(m as T.ShaderMaterial).isShaderMaterial) parts.push(o as T.Mesh);
  });
  // What a material mode hangs on a blade is left out; the grey sword is the Studio's own, and all there is.
  const own = parts.filter((o) => !isStudio(o)),
    at: T.Vector3[] = [];
  node.updateWorldMatrix(true, true);
  const into = node.matrixWorld.clone().invert();
  for (const o of own.length ? own : parts) {
    const { position } = o.geometry.attributes,
      to = new T.Matrix4().multiplyMatrices(into, o.matrixWorld);
    for (let i = 0; i < position.count; i++) at.push(new T.Vector3().fromBufferAttribute(position, i).applyMatrix4(to));
  }
  let far = 0;
  for (const p of at) far = Math.min(far, p.z);
  if (!far) return;
  // A blunt point has several corners: the middle of them.
  const last = at.filter((p) => p.z < far * 0.999),
    point = last.reduce((sum, p) => sum.add(p), new T.Vector3()).divideScalar(last.length);
  points.set(node, point);
  return point;
}
let found: T.Object3D | undefined;
/** The blade that the clip on the bar names (Clip.blade), while it hangs on the subject: its node, whose origin lies in the
 *  grip, and its point there. */
export function bladeOn(host: PlaceHost): { node: T.Object3D; point: T.Vector3 } | null {
  const name = host.clip?.()?.blade?.node,
    top = name ? topOf(host) : undefined;
  if (!top) return null;
  let up = found?.name === name ? found : null;
  while (up && up !== top) up = up.parent;
  if (!up) {
    found = undefined;
    // A character may have a node of that name on its back: the Studio's own is the one that was hung in the hand.
    top.traverse((o) => void (o.name === name && (!found || o.children.some(isStudio)) && (found = o)));
  }
  const point = found && pointOf(found);
  return point ? { node: found!, point } : null;
}
/** Whether the fight's weapon point is the subject's own: that sword is within reach of where the subject stands. HIYUKI, on a
 *  stand of her own, has her hands and the grip of her katana; the fighter's blade is 300 m below her. */
const fights = (host: PlaceHost) => !!host.tip && new T.Vector3().fromArray(host.tip()).distanceTo(host.at()) < 5;
/** Whether the subject has a blade: the one its clip names, or that of the fight. */
export const hasBlade = (host: PlaceHost) => !!bladeOn(host) || fights(host);
/** The bone of `names` a weapon is held by: the weapon's own, else the right hand, else the first. */
export const weaponHand = (names: string[]) => names.find((n) => /grip|weapon/i.test(n)) ?? names.find((n) => /hand[_.]?r(ight)?$|right_?hand$|_r_hand$/i.test(n)) ?? names[0];

/** Where an effect goes when nobody chose: with the move, when it `follows` one and the subject plays one of its own; else
 *  the blade, the hand that holds a weapon, or where the subject stands. `one`: it lies on one clip. The blade of a clip is no
 *  place for what plays on every one. */
export function bestAnchor(host: PlaceHost, follows: boolean, one = true): Pick<Anchor, "kind" | "bone"> {
  const names = socketsOf(host).map((b) => b.name),
    bone = weaponHand(names);
  return { kind: follows && host.bones?.().length && host.clip?.() ? "clip" : (one ? hasBlade : fights)(host) ? "tip" : names.length ? "socket" : "pos", ...(bone && { bone }) };
}

/** The scene's lights that draw (three counts only visible ones into its programs). */
export function lightCount(scene: T.Object3D) {
  let n = 0;
  scene.traverseVisible((o) => void ((o as T.Light).isLight && n++));
  return n;
}

const hideLights = (group: T.Object3D) => group.traverse((o) => void ((o as T.Light).isLight && (o.visible = false)));

let target: T.WebGLRenderTarget | null = null;

/** From the first moment of the clip on. */
export const START: readonly number[] = [0];
/** `follow` (follow.ts) is what the effect follows while the anchor is "clip"; `changed` is called when the clip it follows
 *  is another. `starts`: the seconds of the clip it begins at, the first one first; none while it does not play: on another clip
 *  or item. */
export function placeEffect(entry: VendorEntry, build: Build, host: PlaceHost, anchor: Anchor, { follow = null, changed = () => {}, starts = () => START }: { follow?: Follower | null; changed?(): void; starts?(): readonly number[] } = {}) {
  const d = host.device();
  if (!d) throw Error(t("The Studio's scene has not drawn a frame yet"));
  const { gl } = d,
    camera = d.camera as T.PerspectiveCamera;
  const here = new T.Vector3(),
    tmp = new T.Vector3();
  let scale0 = 1,
    /** The plan the effect was built for, while it follows the move. */
    following: Follower["plan"] | null = null,
    bone: T.Object3D | null = null;
  /** Where the anchor is now, in the world. */
  function where(out: T.Vector3) {
    const a = anchor,
      armed = a.kind === "tip" || a.kind === "hilt",
      blade = armed ? bladeOn(host) : null;
    if (blade) blade.node.localToWorld(a.kind === "tip" ? out.copy(blade.point) : out.set(0, 0, 0));
    else if (a.kind === "tip" && fights(host)) out.fromArray(host.tip!());
    else if (a.kind === "hilt" && fights(host) && host.hilt) out.fromArray(host.hilt());
    else if (a.kind === "socket" || armed) {
      // The bone is looked up when the anchor names another, or the subject it belonged to left the scene. Without a blade in
      // this clip: the hand it was in.
      const name = armed ? weaponHand(socketsOf(host).map((x) => x.name)) : a.bone;
      if (!bone?.parent || bone.name !== name) bone = socketsOf(host).find((x) => x.name === name) ?? null;
      if (bone) bone.getWorldPosition(out);
      else out.copy(host.at());
    } else if (a.kind === "clip" && follow) out.set(0, 0, 0);
    else out.copy(host.at());
    return out.add(tmp.fromArray(a.offset));
  }
  const src = build(host.scene, gl, camera, () => {}, {
    origin: here,
    ground: () => anchor.kind === "pos",
    blade: (seconds, grip, tip) => anchor.kind === "clip" && !!follow?.blade(seconds, grip, tip),
    after(group) {
      group.position.copy(here);
      // An effect that follows the move is sized where it stands (follow.ts).
      group.scale.setScalar(scale0 * (following ? 1 : anchor.scale));
      // An effect may switch its lights back on, or make new ones, as it plays (hellfire-pillar, doomsday-meteor).
      hideLights(group);
      group.updateMatrixWorld(true);
    },
  });
  const group = src.root;
  if (!group) {
    src.dispose();
    throw Error(t("{id} has no group to place in the scene", { id: entry.id }));
  }
  scale0 = group.scale.x;
  hideLights(group);
  // Shown and hidden here: what the effect does with the visibility of its own objects stays its own.
  const stand = new T.Group();
  stand.name = "vfx.placed";
  stand.visible = false;
  stand.add(group);
  host.scene.add(stand);
  // Time: the timeline's clip; past the end of one that ran out, what it began goes on; or a clock of its own, looping on
  // the effect's length, where no clip ever plays.
  let own = 0,
    held: number | null = null,
    last: number | null = null,
    over = 0,
    warming = false;
  /** Seconds into the effect now; null while it does not show. */
  function at(): number | null {
    if (held !== null) return held;
    const all = warming ? [] : starts();
    if (!all.length) return null;
    const now = host.now?.(),
      t = now ? now.t : last === null ? own : last + over;
    // From the last start that has come. A clip moved to a frame may stand a hair before it.
    let from: number | null = null;
    for (const start of all) if (t >= start - 1e-4) from = start;
    if (from === null) return null;
    const seconds = Math.max(0, t - from),
      // Of what follows a part of the clip the seconds are those of the clip, and it may have begun at its very end.
      since = following && all === START ? over : seconds;
    return !now && last !== null && since > src.duration ? null : seconds;
  }
  const pose = (seconds: number) => {
    where(here);
    src.pose(seconds);
  };
  /** Run `fn` with the effect drawn as the main pass draws it (packages/renderer/render.ts warmup). */
  function asDrawn<R>(fn: () => R) {
    const before = gl.getRenderTarget();
    gl.setRenderTarget((target ??= new T.WebGLRenderTarget(4, 4)));
    const done = fn();
    gl.setRenderTarget(before);
    return done;
  }
  /** The effect was built again: its new materials take the programs of the old ones while those are still there, also what
   *  draws only later. */
  function rebuilt() {
    hideLights(group!);
    asDrawn(() => gl.compile(group!, camera, host.scene));
  }
  /** Take up the move, or leave it, and build the effect again when it is another. Not while the scene is drawn. */
  function bind() {
    if (!follow || !starts().length) return;
    const was = following,
      looked = anchor.kind === "clip" && follow.look();
    following = anchor.kind === "clip" ? follow.plan : null;
    if (following !== was) {
      src.follow?.(following);
      rebuilt();
    }
    if (looked) changed();
  }
  bind();
  // Each time the scene is drawn, after three has updated the world matrices (render hook vfx.place).
  const undo = renderHooks(host.scene).before("vfx.place", () => {
    const seconds = at();
    stand.visible = seconds !== null;
    if (seconds === null) return;
    if (!following) return pose(seconds);
    const b = follow!.beat(held);
    where(here);
    src.pose(b.t, b);
  });
  return {
    entry,
    group,
    /** The effect with whether it shows now. */
    stand,
    follow,
    seconds: at,
    get duration() {
      return src.duration;
    },
    anchor,
    /** Eteru: the settings changed in the inspector (tweaks.ts). */
    retune(tweak: Tweak) {
      src.retune?.(tweak);
      rebuilt();
    },
    /** Each frame (player.tick): the clock used when no clip plays. */
    tick(raw: number) {
      const now = host.now?.();
      if (now) (last = now.t), (over = 0);
      else over += raw;
      own = (own + raw) % src.duration;
      follow?.tick(raw);
      bind();
    },
    /** Hold the effect at `seconds` (the tests' fixed steps), or let it follow the clip again (null). */
    hold(seconds: number | null) {
      held = seconds;
    },
    where: () => where(new T.Vector3()).toArray(),
    /** Compile every program it draws with, every quarter second and once with all its objects shown, into a render target
     *  as the main pass draws (packages/renderer/render.ts warmup): playing it then links nothing. It shows only then. */
    async warm() {
      warming = true;
      const compile = () => asDrawn(() => gl.compileAsync(group, camera, host.scene));
      // Every quarter second, and at least eight moments: a long effect makes some of its materials late.
      const n = Math.max(8, Math.ceil(src.duration * 4));
      for (let k = 0; k <= n; k++) {
        pose((src.duration * k) / n);
        await compile();
      }
      const flipped: [T.Object3D, boolean][] = [];
      group.traverse((o) => {
        if (!(o as T.Light).isLight && !o.visible) flipped.push([o, o.visible]), (o.visible = true);
      });
      await compile();
      for (const [o, v] of flipped) o.visible = v;
      warming = false;
      pose(at() ?? 0);
    },
    dispose() {
      undo();
      src.dispose();
      stand.removeFromParent();
    },
  };
}
export type Placed = ReturnType<typeof placeEffect>;
