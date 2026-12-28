// A plain one-handed sword made in code, and how a hand holds one. The sword's own space is that of every blade of the Studio
// (`blade` in packages/project-api/scene.ts): its origin lies in the grip, the blade runs along -z and its edge looks along +y.
// Metres on a leg of the texts.
import * as T from "three";
import type { Body, Carried } from "./body";
import type { Notes } from "./file";
import { closedAs, fingersOf } from "./fingers";
import { FINGERS, type Human, type Side } from "./human";
import type { Arm, V3 } from "./text";

/** How far from the middle of the grip its parts are, along the blade, and half the width of the blade. */
export const SWORD = { tip: 0.8, guard: 0.055, pommel: -0.1, wide: 0.02 } as const;

/** The grey sword: a straight blade with one edge, a guard, a grip and a pommel. It is a plain group, so whoever has a better
 *  sword hangs that in its place; `grey` is the material of all its parts. */
export function greySword(grey: T.Material = new T.MeshStandardMaterial({ color: 0x8b909c, roughness: 0.45, metalness: 0.35, flatShading: true })): T.Group {
  const sword = new T.Group(),
    { tip, guard, pommel, wide } = SWORD,
    part = (geometry: T.BufferGeometry, z: number) => {
      const mesh = new T.Mesh(geometry, grey);
      mesh.position.z = z;
      mesh.castShadow = true;
      sword.add(mesh);
    },
    round = (top: number, bottom: number, long: number) => new T.CylinderGeometry(top, bottom, long, 12).rotateX(Math.PI / 2);
  sword.name = "sword";
  part(bladeShape(wide, tip - guard), -guard);
  part(new T.BoxGeometry(0.022, 0.13, 0.014), -guard);
  part(round(0.0115, 0.0135, guard - pommel), -(guard + pommel) / 2);
  part(new T.SphereGeometry(0.02, 12, 8), -pommel);
  return sword;
}
/** A wedge that runs from its back to its edge, and at its end up to a point on the back. */
function bladeShape(wide: number, long: number) {
  const back = 0.0035,
    across = (z: number, edge: number, thick: number) => [[-thick, -wide, z], [thick, -wide, z], [0, edge, z]],
    rings = [across(0, wide, back), across(-0.86 * long, wide * 0.9, back * 0.8), across(-0.95 * long, wide * 0.2, back * 0.6), across(-long, -wide, 0)],
    faces: number[] = [0, 1, 2];
  for (let r = 0; r < rings.length - 1; r++)
    for (let c = 0; c < 3; c++) {
      const [a, b] = [r * 3 + c, r * 3 + ((c + 1) % 3)];
      faces.push(a, a + 3, b, b, a + 3, b + 3);
    }
  const shape = new T.BufferGeometry();
  shape.setAttribute("position", new T.Float32BufferAttribute(rings.flat(2), 3));
  shape.setIndex(faces);
  shape.computeVertexNormals();
  return shape;
}

/** A hilt does not lie square across the palm: the blade leans by so many degrees to where the fingers point. */
const LEANS = 24 * T.MathUtils.DEG2RAD;
const sign = (hand: Side) => (hand === "left" ? 1 : -1);
/** The sword against a hand in the T-pose, where the fingers point to the side, the palm looks down and the thumb is in front. */
function turnIn(hand: Side) {
  const out = new T.Vector3(sign(hand), 0, 0),
    front = new T.Vector3(0, 0, 1),
    blade = front.clone().multiplyScalar(Math.cos(LEANS)).addScaledVector(out, Math.sin(LEANS)),
    edge = out.clone().multiplyScalar(Math.cos(LEANS)).addScaledVector(front, -Math.sin(LEANS));
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(blade.clone().cross(edge), edge, blade.clone().negate()));
}
/** What a text says of a hand whose sword points there, with its edge to that side. */
export function gripping(hand: Side, point: V3, edge: V3): Pick<Arm, "fingers" | "palm" | "shape"> {
  const blade = new T.Vector3(...point).normalize(),
    cuts = new T.Vector3(...edge).projectOnPlane(blade).normalize(),
    fingers = blade.clone().multiplyScalar(Math.sin(LEANS)).addScaledVector(cuts, Math.cos(LEANS)),
    round = (v: T.Vector3): V3 => [v.x, v.y, v.z].map((x) => Math.round(x * 1000) / 1000 + 0) as unknown as V3;
  return { fingers: round(fingers), palm: round(blade.cross(cuts).multiplyScalar(-sign(hand))), shape: "grip" };
}

// ---- In the hand -------------------------------------------------------------------------------------------------------
/** The hollow of a closed fist, from its wrist, in the axes of the T-pose; metres on this body. A hand without fingers cannot
 *  close: there the hilt lies on the palm. */
function hollow(body: Body, hand: Side): T.Vector3 {
  const bent = new Map(fingersOf(hand, closedAs({ shape: "grip" }))),
    bones = (finger: string) => (["Proximal", "Intermediate", "Distal"] as const).map((joint) => `${hand}${finger}${joint}` as Human),
    whole = FINGERS.filter((finger) => bones(finger).every((bone) => body.at.has(bone)));
  if (whole.length) {
    // The middle of the ring that each finger makes with the palm.
    const rings = whole.map((finger) => {
      const [a, b, c] = bones(finger),
        first = body.offset.get(a)!.clone(),
        second = first.clone().add(body.offset.get(b)!.clone().applyQuaternion(bent.get(a)!)),
        third = second.clone().add(body.offset.get(c)!.clone().applyQuaternion(bent.get(b)!)),
        tip = third.clone().add(body.offset.get(c)!.clone().multiplyScalar(0.8).applyQuaternion(bent.get(c)!));
      return first.add(second).add(third).add(tip).divideScalar(4);
    });
    // The hilt is pressed into the palm by the fingers: nearer to the hand than the middle, and to the wrist.
    return rings
      .reduce((sum, ring) => sum.add(ring), new T.Vector3())
      .divideScalar(rings.length)
      .add(new T.Vector3(-0.005 * sign(hand), 0.004, 0).multiplyScalar(body.k));
  }
  const wrist = body.at.get(`${hand}Hand`)!,
    tpose = body.tpose.get(`${hand}Hand`)!,
    spots = body.hands[hand].map(({ at }) => at.clone().sub(wrist).applyQuaternion(tpose)),
    out = sign(hand),
    long = Math.max(0.1 * body.k, ...spots.map(({ x }) => out * x)),
    palm = spots.filter(({ x }) => Math.abs((out * x) / long - PALM) < 0.15);
  return new T.Vector3(out * PALM * long, Math.min(-0.01 * body.k, ...palm.map(({ y }) => y)) - THICK * body.k, 0);
}
/** Where on a hand without fingers the hilt lies, in its lengths, and half as thick as the hilt is. */
const PALM = 0.5,
  THICK = 0.012;

/** A sword in a hand. */
export interface InHand {
  hand: Side;
  /** From the sword's own space to the character's axes, as it stands at rest. */
  rest: T.Matrix4;
  /** The node that carries the skin of the hand, and the sword as it hangs there. */
  node: T.Object3D;
  local: T.Matrix4;
  /** Whether it is to be shown in a frame (60 a second): a sword of a recorded move may be in its scabbard. */
  drawn(frame: number): boolean;
}
/** How this body holds a sword. `notes`: what a file says of the sword in its motion (file.ts). Its turn is taken from there; the
 *  place is the hollow of this fist, because the hand it was recorded on had another size. */
export function inHand(body: Body, hand: Side, notes?: Notes["sword"]): InHand {
  const side = notes?.hand ?? hand,
    bone: Human = `${side}Hand`,
    back = body.tpose.get(bone)!.clone().invert(),
    // A file writes its numbers as short as it likes, and a turn that is a little too long would bend the sword.
    turn = notes ? new T.Quaternion(...notes.turn).normalize() : turnIn(side),
    at = hollow(body, side).applyQuaternion(back).add(body.at.get(bone)!),
    rest = new T.Matrix4().compose(at, back.multiply(turn), new T.Vector3().setScalar(body.k));
  return {
    hand: side,
    rest,
    node: (body.rig.skin ?? body.rig.bones).get(bone)!,
    local: body.inverse.get(bone)!.clone().multiply(rest),
    drawn: (frame) => !notes || notes.drawn.some(([from, to]) => frame >= from && frame <= to),
  };
}
/** What a file says of a sword that lies so in the hand and is drawn from the first frame to the `last` one. */
export function noteOf(body: Body, { hand, rest }: InHand, last: number): NonNullable<Notes["sword"]> {
  const at = new T.Vector3(),
    turn = new T.Quaternion(),
    bone: Human = `${hand}Hand`,
    tpose = body.tpose.get(bone)!;
  rest.decompose(at, turn, new T.Vector3());
  return {
    hand,
    at: at.sub(body.at.get(bone)!).applyQuaternion(tpose).divideScalar(body.k).toArray(),
    turn: turn.premultiply(tpose).toArray() as [number, number, number, number],
    drawn: [[0, last]],
  };
}
/** Hangs a sword on the hand. It goes with the bone from then on. */
export function putInHand(sword: T.Object3D, { node, local }: InHand) {
  local.decompose(sword.position, sword.quaternion, sword.scale);
  node.add(sword);
}

/** A blade as it lies in a frame, in the axes of the character: where it leaves the guard, its point, and which way its edge looks. */
export interface Blade {
  guard: T.Vector3;
  tip: T.Vector3;
  edge: T.Vector3;
}
export function bladeOf({ rest, hand }: InHand, carried: readonly Carried[]): Blade[] {
  const [guard, tip] = [SWORD.guard, SWORD.tip].map((far) => new T.Vector3(0, 0, -far).applyMatrix4(rest)),
    edge = new T.Vector3(0, 1, 0).transformDirection(rest);
  return carried.map((frame) => {
    const holds = frame.get(`${hand}Hand`)!;
    return { guard: guard.clone().applyMatrix4(holds), tip: tip.clone().applyMatrix4(holds), edge: edge.clone().transformDirection(holds) };
  });
}
