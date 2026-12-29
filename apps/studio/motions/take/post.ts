// The post that somebody cuts at who plays a set of moves on the stage: plain and round, where the first cut has its point as it lands.
// It is ground and no part of the character, like a seat (../things.ts). The machine that plays the moves knows nothing of it.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Blade } from "../../../../packages/animation/weapon";
import { TURNTABLE } from "../../stagekit/palette";

/** Metres on a leg of the texts: how high and thick it is, from how near a blade cuts its middle, and how near the hips come before
 *  it slides along with them. */
const TALL = 1.5,
  THICK = 0.08,
  CUTS = 0.12,
  PUSHED = 0.55,
  /** Without a foot it seems to hang over a floor that shows no shadow. */
  FOOT = { wide: 0.17, tall: 0.03 };
/** It shows through where it would hide who plays: so near to the line from the eye to the hips at the least and at the most, m, and how
 *  much of it stays. */
const HIDES = { all: 0.3, none: 0.55, stays: 0.2 };
/** A blade is looked at in so many steps between two moments. */
const LOOKS = 4;
/** Hit, it shakes for so many seconds, leans over by so much at the most, radians, and swings so many times. */
const SHAKES = { long: 0.3, most: 0.1, times: 3 };

/** `ground` lies in the axes of the character, `k` is its leg against that of the texts. */
export function postOn(ground: T.Object3D, k: number, spot: T.Vector3) {
  const round = (wide: number, tall: number) => new T.CylinderGeometry(wide * k, wide * k, tall * k, 32).translate(0, (tall * k) / 2, 0),
    mesh = new T.Mesh(mergeGeometries([round(THICK, TALL), round(FOOT.wide, FOOT.tall)]), new T.MeshStandardMaterial({ name: "stage-post", color: TURNTABLE.light.colour, roughness: 0.85, transparent: true })),
    colour = mesh.material.color.clone(),
    struck = colour.clone().multiplyScalar(0.45),
    /** The way it was hit last, over the floor, and how long ago. */
    way = new T.Vector3(),
    axis = new T.Vector3(),
    /** Where the hips were. */
    was = new T.Vector3(),
    eye = new T.Vector3();
  let since = Infinity,
    seen = false;
  mesh.name = "post";
  mesh.userData.floor = true;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.position.set(spot.x, 0, spot.z);
  ground.add(mesh);
  // The camera stands where the user had it, often before the character, and there the post stands too.
  mesh.onBeforeRender = (_, __, camera) => {
    ground.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld));
    const [x, z] = [was.x - eye.x, was.z - eye.z],
      long = Math.hypot(x, z) || 1,
      [px, pz] = [mesh.position.x - eye.x, mesh.position.z - eye.z],
      along = (px * x + pz * z) / long,
      aside = Math.abs(px * z - pz * x) / long / k;
    mesh.material.opacity = along > 0 && along < long ? T.MathUtils.mapLinear(T.MathUtils.clamp(aside, HIDES.all, HIDES.none), HIDES.all, HIDES.none, HIDES.stays, 1) : 1;
  };
  /** How far from its middle a blade is, or what of it lies between the floor and the top of the post. */
  function far(guard: T.Vector3, tip: T.Vector3) {
    const rises = tip.y - guard.y || 1e-9,
      [a, b] = [0, TALL * k].map((y) => (y - guard.y) / rises).sort((one, other) => one - other),
      [from, to] = [Math.max(0, a), Math.min(1, b)];
    if (from > to) return Infinity;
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
