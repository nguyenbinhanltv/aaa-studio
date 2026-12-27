// A hand that lies on something. A text can only say about where: how thick a thigh is, and what is worn on it, is another
// matter on every body. So the hand is moved on the way its palm looks until its skin meets the skin of that part, leans with
// it, and opens its fingers as far as the part asks for.
import * as T from "three";
import { carry, isHand, moved, placeOf, type Body, type Carried, type Frame, type Spot } from "./body";
import { fingersOf } from "./fingers";
import type { Human, Side } from "./human";
import type { Part } from "./text";

/** A hand on its place: how it lies on the bone that carries the part, and how far its fingers are closed. */
export interface Grip {
  bone: Human | null;
  place: T.Vector3;
  turn: T.Quaternion;
  curl: number;
}

// ---- The skin of a part ------------------------------------------------------------------------------------------------
interface Surface {
  spots: Spot[];
  faces: [number, number, number][];
}
const surfaces = new WeakMap<Body, Map<string, Surface>>();
/** Of the other arm and hand only: a hand does not lie on itself. */
function carries(part: Exclude<Part, "floor">, side: Side) {
  const others = (bone: Human) => bone.startsWith(side === "left" ? "right" : "left");
  return {
    head: (bone: Human) => bone === "head",
    trunk: (bone: Human) => /^(hips|spine|chest|upperChest|neck)$|Shoulder$/.test(bone),
    // With what is worn over it: a skirt hangs on the hips.
    leg: (bone: Human) => /^hips$|(Upper|Lower)Leg$/.test(bone),
    arm: (bone: Human) => /(Upper|Lower)Arm$/.test(bone) && others(bone),
    hand: (bone: Human) => isHand(bone) && others(bone),
  }[part];
}
/** What a hand of this side can lie on there, read once. */
function surfaceOf(body: Body, part: Exclude<Part, "floor">, side: Side): Surface {
  const kept = surfaces.get(body) ?? new Map<string, Surface>(),
    name = part + side;
  surfaces.set(body, kept);
  let is = kept.get(name);
  if (!is) {
    const spots: Spot[] = [],
      found = new Map<T.Mesh, Map<number, number>>();
    body.skin(carries(part, side), ({ main: _, ...spot }) => {
      const { mesh, i } = spot.from,
        own = found.get(mesh) ?? new Map<number, number>();
      found.set(mesh, own.set(i, spots.push(spot) - 1));
    });
    const faces: Surface["faces"] = [];
    for (const [mesh, own] of found) {
      const { index, attributes } = mesh.geometry,
        n = index ? index.count : attributes.position.count,
        // A file that is mirrored has its faces the other way round.
        turned = mesh.matrixWorld.determinant() < 0;
      for (let f = 0; f + 2 < n; f += 3) {
        const [a, b, c] = [0, 1, 2].map((i) => own.get(index ? index.getX(f + i) : f + i));
        if (a !== undefined && b !== undefined && c !== undefined) faces.push(turned ? [a, c, b] : [a, b, c]);
      }
    }
    kept.set(name, (is = { spots, faces }));
  }
  return is;
}
/** The faces of a part near a place, as they lie in a frame. */
interface Face {
  a: T.Vector3;
  b: T.Vector3;
  c: T.Vector3;
  /** Which way it looks. */
  out: T.Vector3;
  /** What carries it most. */
  bone: Human | null;
}
export function facesNear(body: Body, carried: Carried, part: Part, side: Side, by: T.Vector3, far: number): Face[] {
  if (part === "floor") {
    const at = (x: number, z: number) => new T.Vector3(by.x + x * far, 0, by.z + z * far);
    return [{ a: at(-3, -3), b: at(0, 4), c: at(3, -3), out: new T.Vector3(0, 1, 0), bone: null }];
  }
  const { spots, faces } = surfaceOf(body, part, side),
    at = spots.map((spot) => placeOf(spot, carried, new T.Vector3())),
    near = at.map((p) => p.distanceToSquared(by) < far * far),
    out: Face[] = [];
  for (const [i, j, l] of faces) {
    if (!near[i] && !near[j] && !near[l]) continue;
    const [a, b, c] = [at[i], at[j], at[l]],
      looks = b.clone().sub(a).cross(c.clone().sub(a));
    if (looks.lengthSq() > 1e-16) out.push({ a, b, c, out: looks.normalize(), bone: spots[i].on.reduce((most, x) => (x[1] > most[1] ? x : most))[0] });
  }
  return out;
}

// ---- The skin of a hand ------------------------------------------------------------------------------------------------
/** Every spot of the hand from its wrist, in the axes of the T-pose, where it lies along x and its palm looks down. `finger`: it
 *  is on one of the four. */
export function handSkin(body: Body, side: Side, curl: number) {
  const hand: Human = `${side}Hand`,
    turn = new Map<Human, T.Quaternion>([[hand, new T.Quaternion()]]),
    at = new Map<Human, T.Vector3>([[hand, new T.Vector3()]]);
  for (const [bone, q] of fingersOf(side, curl)) {
    if (!body.at.has(bone)) continue;
    const up = body.up.get(bone)!;
    at.set(bone, body.offset.get(bone)!.clone().applyQuaternion(turn.get(up)!).add(at.get(up)!));
    turn.set(bone, q);
  }
  const carried = moved(body, { turn, at }, new Set(turn.keys()));
  return body.hands[side]
    .filter(({ on }) => on.every(([bone]) => carried.has(bone)))
    .map((spot) => ({ at: placeOf(spot, carried, new T.Vector3()), finger: spot.on.reduce((sum, [bone, w]) => (/Index|Middle|Ring|Little/.test(bone) ? sum + w : sum), 0) > 0.5 }));
}

// ---- One on the other --------------------------------------------------------------------------------------------------
/** At most so far a hand looks for what it lies on, metres on a leg of the texts, and at most so far it leans, degrees. */
const LOOK = 0.16,
  LEAN = 40;
const edge = new T.Vector3(),
  side1 = new T.Vector3(),
  h = new T.Vector3(),
  q = new T.Vector3();
/** How far a ray goes until it meets a face, or null. */
function meets(from: T.Vector3, way: T.Vector3, { a, b, c }: Face) {
  edge.subVectors(b, a);
  side1.subVectors(c, a);
  h.crossVectors(way, side1);
  const det = edge.dot(h);
  if (Math.abs(det) < 1e-12) return null;
  const s = from.clone().sub(a),
    u = s.dot(h) / det;
  if (u < 0 || u > 1) return null;
  q.crossVectors(s, edge);
  const v = way.dot(q) / det;
  return v < 0 || u + v > 1 ? null : side1.dot(q) / det;
}

const face = new T.Triangle(),
  near = new T.Vector3();
/** How far a place is from the nearest of the faces: less than nothing on their inner side. */
export function apartFrom(place: T.Vector3, faces: readonly Face[]) {
  let least = Infinity,
    side = 1;
  for (const { a, b, c, out } of faces) {
    face.set(a, b, c).closestPointToPoint(place, near);
    const far = near.distanceTo(place);
    if (far < least) (least = far), (side = near.sub(place).dot(out) > 1e-9 ? -1 : 1);
  }
  return side * least;
}
/** The hand laid on a part: from about where its wrist is (`ends`) and how it is turned there. `turns`: it may still lean. */
export function layOn(body: Body, frame: Frame, side: Side, part: Part, ends: T.Vector3, turn: T.Quaternion, curl: number, leans = true): Grip {
  const look = LOOK * body.k,
    long = body.at.get(`${side}Hand`)!.distanceTo(body.at.get(`${side}MiddleProximal`) ?? body.at.get(`${side}Hand`)!) || 0.09 * body.k,
    middle = new T.Vector3((side === "left" ? 1 : -1) * long * 0.6, 0, 0),
    faces = facesNear(body, carry(body, frame), part, side, middle.clone().applyQuaternion(turn).add(ends), 1.6 * look),
    bones = new Map<Human | null, number>();
  let wrist = ends.clone(),
    now = turn.clone();
  /** How far each spot of the hand is from the part, the way the palm looks; what misses it is left out. */
  const feel = (skin: ReturnType<typeof handSkin>) => {
    const way = new T.Vector3(0, -1, 0).applyQuaternion(now);
    return skin.flatMap(({ at, finger }) => {
      const from = at.clone().applyQuaternion(now).add(wrist).addScaledVector(way, -look);
      let far = Infinity,
        on: Face | null = null;
      for (const face of faces) {
        // From outside only.
        if (face.out.dot(way) >= 0) continue;
        const d = meets(from, way, face);
        if (d !== null && d > 0 && d < far) (far = d), (on = face);
      }
      return on && far < 2 * look ? [{ far: far - look, finger, on: on as Face }] : [];
    });
  };
  const least = (felt: ReturnType<typeof feel>) => Math.min(...felt.map(({ far }) => far));
  let closed = curl;
  for (let turnBy = leans ? 3 : 0; ; turnBy--) {
    const palm = feel(handSkin(body, side, 0)).filter(({ finger }) => !finger);
    if (!palm.length) break;
    if (turnBy) {
      // Leans as the skin under the palm does.
      const out = palm.reduce((sum, { on }) => sum.add(on.out), new T.Vector3()).normalize(),
        way = new T.Vector3(0, -1, 0).applyQuaternion(now),
        by = new T.Quaternion().setFromUnitVectors(way, out.negate()),
        held = middle.clone().applyQuaternion(now).add(wrist);
      by.slerp(new T.Quaternion(), 1 - Math.min(1, (LEAN * T.MathUtils.DEG2RAD) / Math.max(1e-6, 2 * Math.acos(Math.min(1, Math.abs(by.w))))));
      if (new T.Quaternion().copy(by).multiply(now).angleTo(turn) < LEAN * T.MathUtils.DEG2RAD) {
        now = by.multiply(now);
        wrist = held.sub(middle.clone().applyQuaternion(now));
      }
    }
    wrist.addScaledVector(new T.Vector3(0, -1, 0).applyQuaternion(now), least(feel(handSkin(body, side, 0)).filter(({ finger }) => !finger)));
    if (turnBy > 1) continue;
    // The fingers close until they touch, or stay as open as they have to.
    for (closed = curl; closed > 0.01; closed -= 0.04) if (least(feel(handSkin(body, side, closed)).filter(({ finger }) => finger)) > -0.002 * body.k) break;
    closed = Math.max(0, closed);
    // Whatever still is in there takes the whole hand out.
    const felt = feel(handSkin(body, side, closed));
    wrist.addScaledVector(new T.Vector3(0, -1, 0).applyQuaternion(now), Math.min(0, least(felt)));
    for (const { on, far } of felt) if (far < 0.02 * body.k) bones.set(on.bone, (bones.get(on.bone) ?? 0) + 1);
    break;
  }
  const bone = [...bones].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return gripOf(frame, bone, wrist, now, closed);
}
/** A place and a turn as the bone carries them. */
function gripOf(frame: Frame, bone: Human | null, ends: T.Vector3, turn: T.Quaternion, curl: number): Grip {
  if (!bone) return { bone, place: ends.clone(), turn: turn.clone(), curl };
  const back = frame.turn.get(bone)!.clone().invert();
  return { bone, place: ends.clone().sub(frame.at.get(bone)!).applyQuaternion(back), turn: back.multiply(turn), curl };
}
/** Where the hand is when that bone has moved. */
export function held(frame: Frame, { bone, place, turn }: Grip) {
  if (!bone) return { ends: place.clone(), turn: turn.clone() };
  const carries = frame.turn.get(bone)!;
  return { ends: place.clone().applyQuaternion(carries).add(frame.at.get(bone)!), turn: carries.clone().multiply(turn) };
}
