// The post that somebody cuts at who plays a set of moves on the stage: plain and round, where the first cut has its point as it lands.
// It is ground and no part of the character, like a seat (../things.ts). The machine that plays the moves knows nothing of it.
import * as T from "three";
import type { Blade } from "../../../../packages/animation/weapon";
import { TURNTABLE } from "../../stagekit/palette";

/** Metres on a leg of the texts: how high and thick it is, from how near a blade cuts its middle, and how near the hips come before
 *  it slides along with them. */
const TALL = 1.5,
  THICK = 0.08,
  CUTS = 0.12,
  PUSHED = 0.55;
/** A blade is looked at in so many steps between two moments. */
const LOOKS = 4;
/** Hit, it shakes for so many seconds, leans over by so much at the most, radians, and swings so many times. */
const SHAKES = { long: 0.3, most: 0.1, times: 3 };

/** `ground` lies in the axes of the character, `k` is its leg against that of the texts. */
export function postOn(ground: T.Object3D, k: number, spot: T.Vector3) {
  const mesh = new T.Mesh(new T.CylinderGeometry(THICK * k, THICK * k, TALL * k, 32).translate(0, (TALL * k) / 2, 0), new T.MeshStandardMaterial({ name: "stage-post", color: TURNTABLE.light.colour, roughness: 0.85 })),
    colour = mesh.material.color.clone(),
    struck = colour.clone().multiplyScalar(0.45),
    /** The way it was hit last, over the floor, and how long ago. */
    way = new T.Vector3(),
    axis = new T.Vector3(),
    /** Where the hips were. */
    was = new T.Vector3();
  let since = Infinity,
    seen = false;
  mesh.name = "post";
  mesh.userData.floor = true;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.position.set(spot.x, 0, spot.z);
  ground.add(mesh);
  /** How far the blade is from its middle: of what lies between the floor and the top of the post. */
  function far(guard: T.Vector3, tip: T.Vector3) {
    const rises = tip.y - guard.y,
      at = (y: number) => (Math.abs(rises) < 1e-6 ? (guard.y >= 0 && guard.y <= TALL * k ? [0, 1][+(y > 0)] : NaN) : (y - guard.y) / rises),
      [a, b] = [at(0), at(TALL * k)].sort((one, other) => one - other),
      [from, to] = [Math.max(0, a), Math.min(1, b)];
    if (!(from <= to)) return Infinity;
    const [x, z] = [guard.x - mesh.position.x, guard.z - mesh.position.z],
      [along, aside] = [tip.x - guard.x, tip.z - guard.z],
      long = along ** 2 + aside ** 2,
      near = Math.min(to, Math.max(from, long ? -(x * along + z * aside) / long : from));
    return Math.hypot(x + near * along, z + near * aside);
  }
  return {
    /** Whether a blade that goes from one place to the other goes through it. */
    cut(from: Blade, to: Blade) {
      for (let i = 0; i <= LOOKS; i++) if (far(from.guard.clone().lerp(to.guard, i / LOOKS), from.tip.clone().lerp(to.tip, i / LOOKS)) < CUTS * k) return true;
      return false;
    },
    hit(from: Blade, to: Blade) {
      way.subVectors(to.tip, from.tip).setY(0).normalize();
      since = 0;
    },
    /** So many seconds later, with the hips there. Who wants less motion sees another shade and no shaking. */
    goes(seconds: number, hips: T.Vector3) {
      const { position } = mesh,
        [x, z] = [position.x - hips.x, position.z - hips.z],
        [on, aside] = seen ? [hips.x - was.x, hips.z - was.z] : [0, 0];
      // It goes where they go and not aside, so that it still stands before whoever cuts on.
      if (Math.hypot(x, z) < PUSHED * k && x * on + z * aside > 0) (position.x += on), (position.z += aside);
      was.copy(hips);
      seen = true;
      if (since === Infinity) return;
      since += seconds;
      const left = Math.max(0, 1 - since / SHAKES.long),
        still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      mesh.material.color.copy(still && left ? struck : colour);
      mesh.quaternion.setFromAxisAngle(axis.set(way.z, 0, -way.x), still ? 0 : SHAKES.most * left ** 2 * Math.sin((1 - left) * SHAKES.times * 2 * Math.PI));
      if (!left) since = Infinity;
    },
    drop() {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
  };
}
