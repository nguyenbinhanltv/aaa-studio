// A character as the solver of the Motion library sees it, read once while it is at rest: where its joints are, which turn
// brings its limbs into a T-pose, and what its skin says: the soles of its shoes, its hands, what it wears between waist and
// knee. All of it in the character's own axes: metres, +x its left, +y up, +z its front.
import * as T from "three";
import type { VRMSpringBoneManager } from "@pixiv/three-vrm";
import { above, HUMANS, SIDES, type Human, type Side } from "./human";
import { looseOf, type Loose } from "./springs";

/** The leg of the texts, from hip to ankle. */
export const LEG = 0.767;

/** A character as the solver meets it. */
export interface Rig {
  /** The character's own space: it stands on y = 0 there and faces +z, or -z as a VRM 0.x does. */
  root: T.Object3D;
  /** The bones that a clip turns, at rest. */
  bones: ReadonlyMap<Human, T.Object3D>;
  /** The bones its skin hangs on, where those are others: a VRM is animated by a second skeleton with straight axes. */
  skin?: ReadonlyMap<Human, T.Object3D>;
  /** Carries the turned bones over to those. */
  follow?(): void;
  /** What swings on it by itself: hair, cape, skirt. */
  springs?: VRMSpringBoneManager;
}
/** A spot of the skin at rest, and the bones that carry it. `from`: its vertex, or with `to` a place on the way to another. */
export interface Spot {
  at: T.Vector3;
  on: [bone: Human, weight: number][];
  from: { mesh: T.Mesh; i: number; to?: { i: number; share: number } };
}
export interface Body {
  rig: Rig;
  /** The turn from the root's axes to the character's own. */
  space: T.Matrix4;
  /** Its leg against the leg of the texts. */
  k: number;
  /** At rest: where each joint is, how the bone that a clip turns lies in space, and the bone it hangs on. */
  at: ReadonlyMap<Human, T.Vector3>;
  rest: ReadonlyMap<Human, T.Quaternion>;
  up: ReadonlyMap<Human, Human | null>;
  /** The turn that brings a limb from its rest into the T-pose, and the way from one joint to the next in that pose. */
  tpose: ReadonlyMap<Human, T.Quaternion>;
  offset: ReadonlyMap<Human, T.Vector3>;
  /** What a clip counts from: how the node that a bone hangs on is turned against the bone above it, which stands still
   *  between the two, and for the hips against the character's axes; and from those axes to where the hips' place is written. */
  hangs: ReadonlyMap<Human, T.Quaternion>;
  toHips: T.Matrix4;
  /** From those axes into each bone that the skin hangs on, at rest. */
  inverse: ReadonlyMap<Human, T.Matrix4>;
  /** The spots a shoe can stand on. */
  soles: Record<Side, Spot[]>;
  /** The toe joint, or where one would be. */
  ball: Record<Side, T.Vector3>;
  hands: Record<Side, Spot[]>;
  /** The outside of legs, skirt and coat from the waist to below the knee. */
  clothes: Spot[];
  /** The outside of what swings by itself. */
  loose: Loose[];
  /** Half as thick as a shin, and half as wide as a shoe. */
  thick: { shin: number; shoe: number };
  /** How far free arms hang out for the clothes, metres (clothes.ts). */
  room: number;
  /** Goes through the whole skin as it was at rest, for who needs more of it (touch.ts). */
  skin: Skin;
}
/** Tells `take` of every spot that hangs on one of the bones `wanted`, by the bone that carries most of it. */
export type Skin = (wanted: (main: Human) => boolean, take: (spot: Found) => void, step?: number) => void;
type Found = Spot & { main: Human };
/** A moment of a motion: each bone's turn away from the T-pose, and where its joint is. */
export interface Frame {
  turn: ReadonlyMap<Human, T.Quaternion>;
  at: ReadonlyMap<Human, T.Vector3>;
}

/** The outside of the clothes is kept for each 2 cm of height, on a leg of the texts. */
export const HIGH = 0.02;
const NONE = new T.Quaternion();
const OUT = { left: new T.Vector3(1, 0, 0), right: new T.Vector3(-1, 0, 0) };
const DOWN = new T.Vector3(0, -1, 0);
export const isHand = (bone: Human) => /Hand$|Thumb|Index|Middle|Ring|Little/.test(bone);

export function bodyOf(rig: Rig): Body {
  // Only updateMatrixWorld() tells a skin that its character was turned or moved since it was last drawn.
  rig.root.updateWorldMatrix(true, false);
  rig.root.updateMatrixWorld(true);
  const space = spaceOf(rig),
    toBody = space.clone().multiply(rig.root.matrixWorld.clone().invert());
  const at = new Map<Human, T.Vector3>(),
    rest = new Map<Human, T.Quaternion>(),
    up = new Map<Human, Human | null>(),
    hangs = new Map<Human, T.Quaternion>();
  const read = (node: T.Object3D) => {
    const place = new T.Vector3(),
      turn = new T.Quaternion();
    toBody.clone().multiply(node.matrixWorld).decompose(place, turn, new T.Vector3());
    return { place, turn };
  };
  for (const bone of HUMANS) {
    const node = rig.bones.get(bone);
    if (!node) continue;
    const { place, turn } = read(node),
      on = above(bone, (b) => rig.bones.has(b)),
      holds = read(node.parent!).turn;
    at.set(bone, place);
    rest.set(bone, turn);
    up.set(bone, on);
    hangs.set(bone, on ? holds.premultiply(rest.get(on)!.clone().invert()) : holds);
  }
  const toHips = toBody.clone().multiply(rig.bones.get("hips")!.parent!.matrixWorld).invert(),
    inverse = new Map([...(rig.skin ?? rig.bones)].map(([bone, node]) => [bone, toBody.clone().multiply(node.matrixWorld).invert()]));
  const between = (a: Human, b: Human) => at.get(a)!.distanceTo(at.get(b)!);
  const k = (between("leftUpperLeg", "leftLowerLeg") + between("leftLowerLeg", "leftFoot")) / LEG;

  const tpose = new Map<Human, T.Quaternion>();
  const straighten = (bone: Human, to: Human, along: T.Vector3) => {
    const lies = at.get(to)!.clone().sub(at.get(bone)!).normalize();
    tpose.set(bone, new T.Quaternion().setFromUnitVectors(lies, along));
  };
  for (const side of SIDES) {
    straighten(`${side}UpperArm`, `${side}LowerArm`, OUT[side]);
    straighten(`${side}LowerArm`, `${side}Hand`, OUT[side]);
    straighten(`${side}UpperLeg`, `${side}LowerLeg`, DOWN);
    straighten(`${side}LowerLeg`, `${side}Foot`, DOWN);
    // The hand goes on where the forearm points; the foot stands as it stands at rest.
    for (const bone of at.keys()) if (bone.startsWith(side) && isHand(bone)) tpose.set(bone, tpose.get(`${side}LowerArm`)!);
  }
  const offset = new Map<Human, T.Vector3>();
  for (const [bone, on] of up) if (on) offset.set(bone, at.get(bone)!.clone().sub(at.get(on)!).applyQuaternion(tpose.get(on) ?? NONE));

  const skin = skinOf(rig, toBody);
  return { rig, space, k, at, rest, up, tpose, offset, hangs, toHips, inverse, room: 0, loose: looseOf(rig.root, rig.springs), skin, ...partsOf(skin, at, k) };
}

/** The character may face any of four ways in its root: a VRM 0.x looks to the back. */
function spaceOf(rig: Rig) {
  const toRoot = rig.root.matrixWorld.clone().invert();
  const place = (bone: Human) => new T.Vector3().setFromMatrixPosition(rig.bones.get(bone)!.matrixWorld).applyMatrix4(toRoot);
  const across = place("leftUpperLeg").sub(place("rightUpperLeg"));
  const quarter = Math.PI / 2;
  return new T.Matrix4().makeRotationY(Math.round(Math.atan2(across.z, across.x) / quarter) * quarter);
}

// ---- The skin -------------------------------------------------------------------------------------------------------
type Places = ReadonlyMap<Human, T.Vector3>;

/** The skin of a character at rest. What is switched off is left out. A skirt of a few large faces has no vertex over most of its
 *  height, so with a `step` a long edge gives a spot every so many metres. */
function skinOf(rig: Rig, toBody: T.Matrix4): Skin {
  const human = new Map<T.Object3D, Human>();
  for (const [bone, node] of rig.skin ?? rig.bones) human.set(node, bone);
  /** The person's bone that carries this one: a skirt's bones go with the hips. */
  const carrier = (node: T.Object3D | null): Human | null => {
    while (node && !human.has(node)) node = node.parent;
    return node ? human.get(node)! : null;
  };
  const seen = (o: T.Object3D | null): boolean => !o || o === rig.root || (o.visible && seen(o.parent));
  // How each mesh stands now: later the bones may be anywhere.
  const meshes: { mesh: T.Mesh; own: Human | null; bones: (Human | null)[]; place: T.Matrix4; move: T.Matrix4[] }[] = [];
  rig.root.traverse((o) => {
    const mesh = o as T.Mesh;
    if (!mesh.isMesh || !seen(mesh)) return;
    const skinned = mesh as T.SkinnedMesh;
    const own = skinned.isSkinnedMesh ? null : carrier(mesh);
    const bones = own ? [own] : skinned.isSkinnedMesh ? skinned.skeleton.bones.map(carrier) : [];
    const place = toBody.clone().multiply(mesh.matrixWorld);
    const move = own
      ? [place]
      : skinned.isSkinnedMesh
        ? skinned.skeleton.bones.map((b, i) => place.clone().multiply(skinned.bindMatrixInverse).multiply(b.matrixWorld).multiply(skinned.skeleton.boneInverses[i]).multiply(skinned.bindMatrix))
        : [];
    if (bones.length) meshes.push({ mesh, own, bones, place, move });
  });
  const p = new T.Vector3(),
    moved = new T.Vector3();
  return (wanted, take, step = 0) => {
    for (const { mesh, own, bones, place, move } of meshes) {
      const { position, skinIndex, skinWeight } = mesh.geometry.attributes,
        found = new Map<number, Found>();
      for (let i = 0; i < position.count; i++) {
        let most = 0;
        if (!own) for (let c = 1; c < 4; c++) if (skinWeight.getComponent(i, c) > skinWeight.getComponent(i, most)) most = c;
        const main = own ?? bones[skinIndex.getComponent(i, most)];
        if (!main || !wanted(main)) continue;
        // The base class reads the vertex with its shape keys and without the bones.
        T.Mesh.prototype.getVertexPosition.call(mesh, i, p);
        const at = new T.Vector3(),
          on = new Map<Human, number>();
        if (own) (at.copy(p).applyMatrix4(place), on.set(own, 1));
        else {
          let sum = 0;
          for (let c = 0; c < 4; c++) {
            const weight = skinWeight.getComponent(i, c),
              j = skinIndex.getComponent(i, c),
              bone = bones[j];
            if (!weight) continue;
            at.addScaledVector(moved.copy(p).applyMatrix4(move[j]), weight);
            sum += weight;
            on.set(bone ?? main, (on.get(bone ?? main) ?? 0) + weight);
          }
          at.divideScalar(sum);
          for (const [bone, weight] of on) on.set(bone, weight / sum);
        }
        const spot = { at, on: [...on], from: { mesh, i }, main };
        if (step) found.set(i, spot);
        take(spot);
      }
      const { index } = mesh.geometry,
        corners = step ? (index?.count ?? position.count) : 0;
      for (let c = 0; c < corners; c++) {
        const [i, j] = [c, c % 3 === 2 ? c - 2 : c + 1].map((n) => (index ? index.getX(n) : n)),
          a = found.get(i),
          b = found.get(j),
          n = a && b ? Math.floor(Math.abs(a.at.y - b.at.y) / step) : 0;
        // The face on the other side has the same edge the other way round.
        if (a && b && (i < j || !index)) for (let s = 1; s <= n; s++) take(onTheWay(a, b, s / (n + 1)));
      }
    }
  };
}
function onTheWay(a: Found, b: Found, share: number): Found {
  const on = new Map(a.on.map(([bone, weight]) => [bone, weight * (1 - share)]));
  for (const [bone, weight] of b.on) on.set(bone, (on.get(bone) ?? 0) + weight * share);
  return { at: a.at.clone().lerp(b.at, share), on: [...on], from: { mesh: a.from.mesh, i: a.from.i, to: { i: b.from.i, share } }, main: share < 0.5 ? a.main : b.main };
}

/** The share of a spot that the toes carry. */
export const toesOf = (spot: Spot) => spot.on.reduce((sum, [bone, weight]) => (bone.endsWith("Toes") ? sum + weight : sum), 0);

function partsOf(skin: Skin, at: Places, k: number): Pick<Body, "soles" | "ball" | "hands" | "clothes" | "thick"> {
  const feet: Record<Side, Spot[]> = { left: [], right: [] },
    hands: Record<Side, Spot[]> = { left: [], right: [] },
    shins: number[] = [],
    outside = new Map<number, { far: number; spot: Spot }>();
  const hips = at.get("hips")!,
    knee = at.get("leftLowerLeg")!.y,
    waist = at.get("spine")!.y + 0.08 * k;
  const shin = new T.Line3();
  skin(
    (main) => !/Arm$|head|neck/.test(main),
    ({ main, ...spot }) => {
      const side: Side = main.startsWith("left") ? "left" : "right";
      if (spot.from.to && !/hips|spine|chest|Leg$/i.test(main)) return;
      if (/Foot$|Toes$/.test(main)) return void feet[side].push(spot);
      if (isHand(main)) return void hands[side].push(spot);
      if (main.endsWith("LowerLeg") && !spot.from.to) {
        shin.set(at.get(main)!, at.get(`${side}Foot`)!);
        const along = shin.closestPointToPointParameter(spot.at, false);
        const far = shin.at(along, new T.Vector3()).distanceTo(spot.at);
        // A long coat hangs on the lower leg too, and is no part of it.
        if (along > 0.3 && along < 0.95 && far < 0.09 * k) shins.push(far);
      }
      if (spot.at.y > waist || spot.at.y < knee - 0.12 * k) return;
      // Of the many spots of a skirt only the outermost count, one for each 2 cm of height and 6 degrees; the legs in it have
      // their own, since a knee that is lifted comes out in front.
      const dx = spot.at.x - hips.x,
        dz = spot.at.z - hips.z,
        far = Math.hypot(dx, dz),
        key = (Math.round(spot.at.y / (HIGH * k)) * 64 + Math.floor(((Math.atan2(dx, dz) + Math.PI) / (2 * Math.PI)) * 60)) * 2 + (/Leg$/.test(main) ? 1 : 0);
      if (far > (outside.get(key)?.far ?? 0)) outside.set(key, { far, spot });
    },
    HIGH * k,
  );
  const soles = { left: soleOf(feet.left, at.get("leftFoot")!, k), right: soleOf(feet.right, at.get("rightFoot")!, k) };
  const wide = (spots: Spot[]) => (spots.length ? (Math.max(...spots.map((s) => s.at.x)) - Math.min(...spots.map((s) => s.at.x))) / 2 : 0.04 * k);
  return {
    soles,
    ball: { left: ballOf("left", at, soles.left, k), right: ballOf("right", at, soles.right, k) },
    hands: { left: thin(handOf(hands.left, "left", at, k), 160), right: thin(handOf(hands.right, "right", at, k), 160) },
    clothes: [...outside.values()].map((x) => x.spot),
    thick: { shin: shins.length > 20 ? shins.sort((a, b) => a - b)[Math.floor(shins.length * 0.6)] : 0.04 * k, shoe: Math.min(wide(soles.left), wide(soles.right)) },
  };
}
/** What a hand holds hangs on the same bones, and is no part of it: a thing of its own, or whatever stands out further than the
 *  fingers and the thumb reach. */
function handOf(spots: Spot[], side: Side, at: Places, k: number) {
  const skin = spots.filter(({ from }) => (from.mesh as T.SkinnedMesh).isSkinnedMesh),
    wrist = at.get(`${side}Hand`)!,
    along = wrist.clone().sub(at.get(`${side}LowerArm`)!).normalize(),
    p = new T.Vector3();
  return (skin.length ? skin : spots).filter((spot) => {
    const far = p.copy(spot.at).sub(wrist).dot(along);
    return far < 0.25 * k && p.addScaledVector(along, -far).length() < 0.12 * k;
  });
}
const thin = (spots: Spot[], most: number) => spots.filter((_, i) => i % Math.ceil(spots.length / most) === 0);

/** The spots a shoe can come to stand on, from the heel with the toes up to the tip with the heel over it: the lowest in each
 *  way it can be pitched. Those the foot carries and those the toes carry move apart, so each kind has its own. And some of
 *  the flat sole between them. */
function soleOf(spots: Spot[], ankle: T.Vector3, k: number) {
  if (!spots.length) return [];
  const floor = Math.min(...spots.map((s) => s.at.y)),
    low = spots.filter((s) => s.at.y < floor + 0.08 * k),
    chosen = new Set<Spot>(thin(low.filter((s) => s.at.y < floor + 0.012 * k), 90));
  for (const kind of [0, 1, 2, 3, 4]) {
    const these = low.filter((s) => Math.round(toesOf(s) * 4) === kind);
    if (!these.length) continue;
    for (let deg = -45; deg <= 110; deg += 2.5) {
      const c = Math.cos(deg * T.MathUtils.DEG2RAD),
        s = Math.sin(deg * T.MathUtils.DEG2RAD),
        height = (x: Spot) => (x.at.y - ankle.y) * c - (x.at.z - ankle.z) * s;
      chosen.add(these.reduce((a, b) => (height(b) < height(a) ? b : a)));
    }
  }
  return [...chosen];
}
/** Files without toe bones have no toe joint: it would lie where a shoe bends. */
function ballOf(side: Side, at: Places, sole: Spot[], k: number) {
  const toes = at.get(`${side}Toes`);
  if (toes) return toes;
  const ankle = at.get(`${side}Foot`)!,
    tip = sole.length ? Math.max(...sole.map((s) => s.at.z)) : ankle.z + 0.18 * k,
    floor = sole.length ? Math.min(...sole.map((s) => s.at.y)) : 0;
  return new T.Vector3(ankle.x, floor + 0.015 * k, ankle.z + (tip - ankle.z) * 0.62);
}

// ---- The body in a motion -------------------------------------------------------------------------------------------
/** How the bone that a clip turns lies in a frame, in the character's axes. */
export const lies = (body: Body, { turn }: Frame, bone: Human, out: T.Quaternion) =>
  out.copy(turn.get(bone)!).multiply(body.tpose.get(bone) ?? NONE).multiply(body.rest.get(bone)!);

/** What carries the skin in a frame: for each bone the way from the body at rest to the body as it stands there. */
export type Carried = ReadonlyMap<Human, T.Matrix4>;
export const carry = (body: Body, frame: Frame) => moved(body, frame, body.at.keys());
/** The same for some of its bones, as long as others have no place yet. */
export function moved(body: Body, frame: Frame, bones: Iterable<Human>): Carried {
  const one = new T.Vector3(1, 1, 1),
    turn = new T.Quaternion();
  return new Map(
    Array.from(bones, (bone) => {
      const rest = body.at.get(bone)!;
      turn.copy(frame.turn.get(bone)!).multiply(body.tpose.get(bone) ?? NONE);
      return [bone, new T.Matrix4().compose(frame.at.get(bone)!, turn, one).multiply(new T.Matrix4().makeTranslation(-rest.x, -rest.y, -rest.z))];
    }),
  );
}
const part = new T.Vector3();
export function placeOf(spot: Spot, carried: Carried, out: T.Vector3) {
  out.set(0, 0, 0);
  for (const [bone, weight] of spot.on) out.addScaledVector(part.copy(spot.at).applyMatrix4(carried.get(bone)!), weight);
  return out;
}
