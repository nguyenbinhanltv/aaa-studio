// "Đặt vào cảnh" (Studio v2 V4): a second instance of a reference effect in the Studio's own scene, on
// the character standing there, drawn by the Studio's renderer. Only effects listed in tools/studio/vfx-scene-ok.json
// are offered (tests/vfx-vendor-all.mjs writes it: after warm() their second play links no program and the scene's
// light count stays). Every light of the effect is hidden: a light would change every lit program of the scene.
// The effect follows an anchor each frame, at render time (the weapon point is the fight's own of that frame), plus an
// offset and a scale, and plays on the time of the clip the timeline has, from its first frame. Reference only: the
// scene goes through ACES and bloom, so the colours differ from the room, which stays the faithful view.
import { t } from "../lang";
import * as T from "three";
import { renderHooks } from "../renderhooks";
import type { VendorEntry } from "./adapters/vendor";
import type { Tweak } from "./tweaks";
import type { Build } from "./vendors";

export type AnchorKind = "pos" | "tip" | "hilt" | "socket";
export const ANCHORS: Record<AnchorKind, string> = { pos: t("Character position"), tip: t("Blade tip"), hilt: t("Hilt"), socket: t("Attachment points") };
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
  /** The clip on the timeline: seconds in. */
  now?(): { t: number } | null;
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

/** Whether the fight's weapon point is the subject's own: that sword is within reach of where the subject stands. HIYUKI, on a
 *  stand of her own, has her hands and the grip of her katana; the fighter's blade is 300 m below her. */
export const hasBlade = (host: PlaceHost) => !!host.tip && new T.Vector3().fromArray(host.tip()).distanceTo(host.at()) < 5;
/** The bone of `names` a weapon is held by: the weapon's own, else the right hand, else the first. */
export const weaponHand = (names: string[]) => names.find((n) => /grip|weapon/i.test(n)) ?? names.find((n) => /hand[_.]?r(ight)?$|right_?hand$|_r_hand$/i.test(n)) ?? names[0];

/** The scene's lights that draw (three counts only visible ones into its programs). */
export function lightCount(scene: T.Object3D) {
  let n = 0;
  scene.traverseVisible((o) => void ((o as T.Light).isLight && n++));
  return n;
}

const hideLights = (group: T.Object3D) => group.traverse((o) => void ((o as T.Light).isLight && (o.visible = false)));

let target: T.WebGLRenderTarget | null = null;

export function placeEffect(entry: VendorEntry, build: Build, host: PlaceHost, anchor: Anchor) {
  const d = host.device();
  if (!d) throw Error(t("The Studio's scene has not drawn a frame yet"));
  const { gl } = d,
    camera = d.camera as T.PerspectiveCamera;
  const here = new T.Vector3(),
    tmp = new T.Vector3();
  let scale0 = 1,
    bone: T.Object3D | null = null;
  /** Where the anchor is now, in the world. */
  function where(out: T.Vector3) {
    const a = anchor;
    if (a.kind === "tip" && host.tip) out.fromArray(host.tip());
    else if (a.kind === "hilt" && host.hilt) out.fromArray(host.hilt());
    else if (a.kind === "socket") {
      // The bone is looked up when the anchor names another, or the subject it belonged to left the scene.
      if (!bone?.parent || bone.name !== a.bone) bone = socketsOf(host).find((x) => x.name === a.bone) ?? null;
      if (bone) bone.getWorldPosition(out);
      else out.copy(host.at());
    } else out.copy(host.at());
    return out.add(tmp.fromArray(a.offset));
  }
  const src = build(host.scene, gl, camera, () => {}, {
    origin: here,
    ground: () => anchor.kind === "pos",
    after(group) {
      group.position.copy(here);
      group.scale.setScalar(scale0 * anchor.scale);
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
  // Time: the timeline's clip, or a clock of its own looping on the effect's length when nothing plays.
  let own = 0,
    held: number | null = null;
  const at = () => held ?? host.now?.()?.t ?? own;
  const pose = (seconds: number) => {
    where(here);
    src.pose(seconds);
  };
  // Each time the scene is drawn, after three has updated the world matrices (render hook vfx.place).
  const undo = renderHooks(host.scene).before("vfx.place", () => pose(at()));
  return {
    entry,
    group,
    get duration() {
      return src.duration;
    },
    anchor,
    /** Eteru: the settings changed in the inspector (tweaks.ts). */
    retune: (tweak: Tweak) => src.retune?.(tweak),
    /** Each frame (player.tick): the clock used when no clip plays. */
    tick(raw: number) {
      own = (own + raw) % src.duration;
    },
    /** Hold the effect at `seconds` (the tests' fixed steps), or let it follow the clip again (null). */
    hold(seconds: number | null) {
      held = seconds;
    },
    where: () => where(new T.Vector3()).toArray(),
    /** Compile every program it draws with, every quarter second and once with all its objects shown, into a render target
     *  as the main pass draws (packages/renderer/render.ts warmup): playing it then links nothing. */
    async warm() {
      const was = held;
      const compile = () => {
        const before = gl.getRenderTarget();
        target ??= new T.WebGLRenderTarget(4, 4);
        gl.setRenderTarget(target);
        const done = gl.compileAsync(group, camera, host.scene);
        gl.setRenderTarget(before);
        return done;
      };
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
      held = was;
      pose(at());
    },
    dispose() {
      undo();
      src.dispose();
    },
  };
}
export type Placed = ReturnType<typeof placeEffect>;
