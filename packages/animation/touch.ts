// A hand that lies on something. A text can only say about where: how thick a thigh is, and what is worn on it, is another
// matter on every body. So the hand is moved on the way its palm looks until its skin meets the skin of that part, leans with
// it, and opens its fingers as far as the part asks for.
import * as T from "three";
import { carry, isHand, moved, placeOf, type Body, type Carried, type Frame, type Spot } from "./body";
import { alike, fingersOf } from "./fingers";
import { SIDES, type Human, type Side } from "./human";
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
  /** `worn`: a skirt or a coat over a thigh. */
  spots: (Spot & { worn?: Side })[];
  faces: [number, number, number][];
}
const surfaces = new WeakMap<Body, Map<string, Surface>>();
/** Of the other arm and hand only: a hand does not lie on itself. */
function carries(part: Exclude<Part, "floor">, side: Side) {
  const others = (bone: Human) => bone.startsWith(side === "left" ? "right" : "left");
  return {
    head: (bone: Human) => bone === "head",
    trunk: (bone: Human) => /^(hips|spine|chest|upperChest|neck)$|Shoulder$/.test(bone),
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
    const spots: Surface["spots"] = [],
      hip = body.at.get("leftUpperLeg")!.y,
      found = new Map<T.Mesh, Map<number, number>>();
    body.skin(carries(part, side), ({ main, ...spot }) => {
      // Skirts and coats hang on the hips, and go with the thigh under them.
      if (part === "leg" && main === "hips" && spot.at.y < hip) {
        const worn: Side = spot.at.x > 0 ? "left" : "right",
          w = Math.min(1, (hip - spot.at.y) / (0.1 * body.k));
        Object.assign(spot, { worn, on: [["hips", 1 - w], [`${worn}UpperLeg`, w]] });
      }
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
  /** From its first corner to the furthest one. */
  wide: number;
  /** What carries it most. */
  bone: Human | null;
}
/** So far a thigh is bent in a lap, degrees. */
const LAP = 50;
function bends(carried: Carried, side: Side) {
  const down = (bone: Human) => new T.Vector3(0, -1, 0).transformDirection(carried.get(bone)!);
  return down("hips").angleTo(down(`${side}UpperLeg`)) * T.MathUtils.RAD2DEG;
}
function facesNear(body: Body, carried: Carried, part: Part, side: Side, by: T.Vector3, far: number): Face[] {
  if (part === "floor") {
    const at = (x: number, z: number) => new T.Vector3(by.x + x * far, 0, by.z + z * far);
    return [{ a: at(-3, -3), b: at(0, 4), c: at(3, -3), out: new T.Vector3(0, 1, 0), wide: Infinity, bone: null }];
  }
  const { spots, faces } = surfaceOf(body, part, side),
    flat = Object.fromEntries(SIDES.map((s) => [s, bends(carried, s) > LAP])),
    at = spots.map((spot) => placeOf(spot, carried, new T.Vector3())),
    near = at.map((p) => p.distanceToSquared(by) < far * far),
    out: Face[] = [];
  for (const [i, j, l] of faces) {
    // In a lap the cloth lies on the thigh, which is the skin then.
    if ([i, j, l].some((s) => spots[s].worn && flat[spots[s].worn])) continue;
    const [a, b, c] = [at[i], at[j], at[l]],
      wide = Math.max(a.distanceTo(b), a.distanceTo(c));
    // Of a large face no corner may be near.
    if (!near[i] && !near[j] && !near[l] && (wide < far / 2 || a.distanceTo(by) - wide >= far || face.set(a, b, c).closestPointToPoint(by, spot).distanceTo(by) >= far)) continue;
    const looks = b.clone().sub(a).cross(c.clone().sub(a));
    if (looks.lengthSq() > 1e-16) out.push({ a, b, c, out: looks.normalize(), wide, bone: spots[i].on.reduce((most, x) => (x[1] > most[1] ? x : most))[0] });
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
  for (const [bone, q] of fingersOf(side, alike(curl))) {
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
/** At most so far a hand looks for what it lies on, metres on a leg of the texts, twice as far for what it is inside of, and
 *  at most so far it leans, degrees. */
const LOOK = 0.16,
  LEAN = 40;
/** What rays that all go one way meet first, coming from outside or `leaving`. The faces are seen along that way, as on a sheet
 *  of squared paper: a ray asks only those that touch its square, and only the squares `under` the hand are drawn. */
function meets(way: T.Vector3, faces: readonly Face[], under: { at: T.Vector3; far: number }, leaving = false) {
  const x = new T.Vector3(1, 0, 0);
  if (Math.abs(way.x) > 0.8) x.set(0, 1, 0);
  x.addScaledVector(way, -x.dot(way)).normalize();
  const y = way.clone().cross(x),
    flat = (p: T.Vector3) => [p.dot(x), p.dot(y), p.dot(way)] as const,
    square = (u: number) => Math.floor(u / SQUARE),
    [left, right, low, high] = flat(under.at).slice(0, 2).flatMap((u) => [square(u - under.far), square(u + under.far)]),
    squares = new Map<number, { face: Face; a: readonly number[]; b: readonly number[]; c: readonly number[]; area: number }[]>(),
    keyOf = (i: number, j: number) => (i - left) * (high - low + 1) + j - low;
  for (const face of faces) {
    if (face.out.dot(way) > 0 !== leaving) continue;
    const [a, b, c] = [flat(face.a), flat(face.b), flat(face.c)],
      seen = { face, a, b, c, area: (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]) };
    for (let i = Math.max(left, square(Math.min(a[0], b[0], c[0]))); i <= Math.min(right, square(Math.max(a[0], b[0], c[0]))); i++)
      for (let j = Math.max(low, square(Math.min(a[1], b[1], c[1]))); j <= Math.min(high, square(Math.max(a[1], b[1], c[1]))); j++) {
        const key = keyOf(i, j);
        squares.get(key)?.push(seen) ?? squares.set(key, [seen]);
      }
  }
  return (start: T.Vector3) => {
    const [u, v, w] = flat(start);
    let far = Infinity,
      on: Face | null = null;
    for (const { face, a, b, c, area } of squares.get(keyOf(square(u), square(v))) ?? []) {
      const s = ((u - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (v - a[1])) / area,
        t = ((b[0] - a[0]) * (v - a[1]) - (u - a[0]) * (b[1] - a[1])) / area;
      if (!(s >= 0 && t >= 0 && s + t <= 1)) continue;
      const d = a[2] + s * (b[2] - a[2]) + t * (c[2] - a[2]) - w;
      if (d > 0 && d < far) (far = d), (on = face);
    }
    return on && { far, on };
  };
}
/** How wide such a square is, metres. */
const SQUARE = 0.02;

const face = new T.Triangle(),
  spot = new T.Vector3();
/** How far a place is from the nearest of the faces, and whether it lies on their inner side. */
function nearest(place: T.Vector3, faces: readonly Face[]) {
  let far = Infinity,
    inside = false;
  for (const { a, b, c, out, wide } of faces) {
    if (a.distanceTo(place) - wide >= far) continue;
    face.set(a, b, c).closestPointToPoint(place, spot);
    const now = spot.distanceTo(place);
    if (now < far) (far = now), (inside = spot.sub(place).dot(out) > 0);
  }
  return { far, inside };
}
/** How a hand of a played clip lies on a part, metres: how far the nearest spot of it is, and how deep the deepest one is in it. */
export function feels(body: Body, carried: Carried, side: Side, part: Part): { over: number; deep: number } | null {
  const hand: Human = `${side}Hand`,
    spots = body.hands[side].filter((_, i, all) => i % Math.ceil(all.length / 400) === 0).map((spot) => placeOf(spot, carried, new T.Vector3()));
  if (!spots.length) return null;
  const middle = spots.reduce((sum, p) => sum.add(p), new T.Vector3()).divideScalar(spots.length),
    faces = facesNear(body, carried, part, side, middle, LOOK * body.k);
  if (!faces.length) return null;
  // What is in there has skin over its back too. Beside the hem of a skirt and at a fold of the skin there is none.
  const back = new T.Vector3(0, 1, 0).applyQuaternion(body.tpose.get(hand)!.clone().invert()).transformDirection(carried.get(hand)!),
    leaves = meets(back, faces, { at: middle, far: Math.max(...spots.map((p) => p.distanceTo(middle))) }, true),
    felt = spots.map((p) => ({ p, ...nearest(p, faces) }));
  return { over: Math.min(...felt.map(({ far }) => far)), deep: Math.max(0, ...felt.map(({ p, far, inside }) => (inside && leaves(p) ? far : 0))) };
}
/** The hand laid on a part: from about where its wrist is (`ends`) and how it is turned there. `turns`: it may still lean. */
export function layOn(body: Body, frame: Frame, side: Side, part: Part, ends: T.Vector3, turn: T.Quaternion, curl: number, leans = true): Grip {
  const look = LOOK * body.k,
    long = body.at.get(`${side}Hand`)!.distanceTo(body.at.get(`${side}MiddleProximal`) ?? body.at.get(`${side}Hand`)!) || 0.09 * body.k,
    middle = new T.Vector3((side === "left" ? 1 : -1) * long * 0.6, 0, 0),
    faces = facesNear(body, carry(body, frame), part, side, middle.clone().applyQuaternion(turn).add(ends), 2.4 * look),
    bones = new Map<Human | null, number>();
  const palmLooks = () => new T.Vector3(0, -1, 0).applyQuaternion(now);
  // However its fingers are closed, no spot of the hand is further from the wrist than its tips are when it is flat.
  const tips = 1.1 * Math.max(0, ...handSkin(body, side, 0).map(({ at }) => at.length()));
  let wrist = ends.clone(),
    now = turn.clone(),
    first = meets(palmLooks(), faces, { at: wrist, far: tips });
  /** How far each spot of the hand is from the part, the way the palm looks; what misses it is left out. */
  const feel = (skin: ReturnType<typeof handSkin>) => {
    const way = palmLooks();
    return skin.flatMap(({ at, finger }) => {
      const met = first(at.clone().applyQuaternion(now).add(wrist).addScaledVector(way, -2 * look));
      return met && met.far < 3 * look ? [{ far: met.far - 2 * look, finger, on: met.on }] : [];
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
        by = new T.Quaternion().setFromUnitVectors(palmLooks(), out.negate()),
        held = middle.clone().applyQuaternion(now).add(wrist);
      by.slerp(new T.Quaternion(), 1 - Math.min(1, (LEAN * T.MathUtils.DEG2RAD) / Math.max(1e-6, 2 * Math.acos(Math.min(1, Math.abs(by.w))))));
      if (new T.Quaternion().copy(by).multiply(now).angleTo(turn) < LEAN * T.MathUtils.DEG2RAD) {
        now = by.multiply(now);
        wrist = held.sub(middle.clone().applyQuaternion(now));
        first = meets(palmLooks(), faces, { at: wrist, far: tips });
      }
    }
    const goes = least(feel(handSkin(body, side, 0)).filter(({ finger }) => !finger));
    // Leaning, the palm may look past the part.
    if (goes === Infinity) break;
    wrist.addScaledVector(palmLooks(), goes);
    if (turnBy > 1) continue;
    // The fingers close until they touch, or stay as open as they have to.
    for (closed = curl; closed > 0.01; closed -= 0.04) if (least(feel(handSkin(body, side, closed)).filter(({ finger }) => finger)) > -0.002 * body.k) break;
    closed = Math.max(0, closed);
    // Whatever still is in there takes the whole hand out.
    const felt = feel(handSkin(body, side, closed));
    wrist.addScaledVector(palmLooks(), Math.min(0, least(felt)));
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
