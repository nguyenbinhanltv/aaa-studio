// A character whose clips are to be given to others: its skeleton read as a body of the solver, whatever its file did with it.
// It may rest with its arms at 45 degrees, lie on its back, count in centimetres, hang under a scaled armature or look the
// other way. How it rests is what its skin was made in, or its nodes where it has no skin.
import * as T from "three";
import { bodyOf, LEG, type Body, type Spot } from "./body";
import { FINGERS, JOINTS, SIDES, type Human, type Side } from "./human";
import { humansOf } from "./names";

/** Without these nobody can say how a person moves. Neck, shoulders, chest, toes and fingers may be missing. */
const NEEDED: readonly Human[] = ["hips", "spine", "head", ...SIDES.flatMap((side) => (["UpperArm", "LowerArm", "Hand", "UpperLeg", "LowerLeg", "Foot"] as const).map((limb) => `${side}${limb}` as const))];

/** In lengths of its leg: so big a person is, and so far away from the middle of the file. */
const BIG = 20,
  FAR = 1e4;

export interface Source {
  /** As it rests, on its feet. */
  body: Body;
  /** What a clip plays on, and the bones that are read then. */
  root: T.Object3D;
  nodes: ReadonlyMap<Human, T.Object3D>;
  /** From the root's axes to the body's own while a clip plays. */
  space: T.Matrix4;
  /** The same for a clip in which the character lies as the file does: then the file has another way up. */
  lying?: T.Matrix4;
}
/** `skeleton`: no person, and what is missing of one. `clip`: it turns no bone of this skeleton, or a number in it is none.
 *  `long`: it takes longer than any motion. */
export interface Refused {
  refused: "skeleton" | "clip" | "long";
  missing: Human[];
}

/** A character that is a body already: a VRM or a workshop character on the stage. */
export const sourceOfBody = (body: Body): Source => ({ body: shod(body), root: body.rig.root, nodes: body.rig.bones, space: body.space });

/** Any object with a skeleton, as it was loaded and before a clip turned it. `known`: its bones, where the file names them. */
export function sourceOf(root: T.Object3D, known?: ReadonlyMap<Human, T.Object3D>): Source | Refused {
  const nodes = joined(known?.size ? known : humansOf(root)),
    missing = NEEDED.filter((bone) => !nodes.has(bone));
  if (missing.length) return { refused: "skeleton", missing };
  const nobody: Refused = { refused: "skeleton", missing: [] };
  root.updateWorldMatrix(true, true);
  const toRoot = root.matrixWorld.clone().invert(),
    now = (node: T.Object3D) => toRoot.clone().multiply(node.matrixWorld),
    rests = restOf(root, nodes, now),
    long = legOf((bone) => place(rests(nodes.get(bone)!))),
    hips = place(rests(nodes.get("hips")!));
  // Legs without a length, or a bone further away than any part of a person.
  if (!(long > 1e-6 && hips.length() < FAR * long) || [...nodes.values()].some((node) => !(place(rests(node)).distanceTo(hips) < BIG * long))) return nobody;
  const standing = axesOf((bone) => place(rests(nodes.get(bone)!))),
    // How the file lays down on its stage what its skin was made in.
    laid = now(nodes.get("hips")!).multiply(rests(nodes.get("hips")!).invert()),
    stage = turnOf(laid).multiply(standing.clone()),
    up = new T.Vector3(0, 1, 0).applyQuaternion(stage),
    legs = legOf((bone) => place(now(nodes.get(bone)!)));
  if (!(legs > 1e-6 && legs < Infinity)) return nobody;

  const body = asItRests(root, nodes, rests, standing);
  const own = (axes: T.Quaternion) => new T.Matrix4().compose(new T.Vector3(), axes.clone().invert(), new T.Vector3(1, 1, 1).multiplyScalar(LEG / legs));
  if (up.y > 0.9) return { body, root, nodes, space: own(quarter(stage)) };
  // It lies. Clips mostly put such a model on its feet, the short way round.
  const raised = new T.Quaternion().setFromUnitVectors(up, new T.Vector3(0, 1, 0)).multiply(stage);
  return { body, root, nodes, space: own(quarter(raised)), lying: own(stage) };
}

/** Without the toes that one foot only has, and without what comes after a finger joint that is missing. */
function joined(nodes: ReadonlyMap<Human, T.Object3D>): Map<Human, T.Object3D> {
  const out = new Map(nodes);
  if (!SIDES.every((side) => out.has(`${side}Toes`))) for (const side of SIDES) out.delete(`${side}Toes`);
  for (const side of SIDES)
    for (const finger of FINGERS) {
      const gap = JOINTS.findIndex((joint) => !out.has(`${side}${finger}${joint}`));
      if (gap >= 0) for (const joint of JOINTS.slice(gap)) out.delete(`${side}${finger}${joint}`);
    }
  return out;
}

// ---- How it rests -----------------------------------------------------------------------------------------------------
const place = (m: T.Matrix4) => new T.Vector3().setFromMatrixPosition(m);
function turnOf(m: T.Matrix4) {
  const turn = new T.Quaternion();
  m.decompose(new T.Vector3(), turn, new T.Vector3());
  return turn;
}
/** Where a node was when the skin was made, in the axes of the skin; without a skin where it is now. */
function restOf(root: T.Object3D, nodes: ReadonlyMap<Human, T.Object3D>, now: (node: T.Object3D) => T.Matrix4) {
  const people = new Set(nodes.values()),
    skeletons = new Set<T.Skeleton>();
  root.traverse((o) => {
    if ((o as T.SkinnedMesh).isSkinnedMesh) skeletons.add((o as T.SkinnedMesh).skeleton);
  });
  const much = ({ bones }: T.Skeleton) => bones.filter((bone) => people.has(bone)).length,
    skeleton = [...skeletons].sort((a, b) => much(b) - much(a))[0] as T.Skeleton | undefined,
    bound = new Map((skeleton && much(skeleton) ? skeleton.bones : []).map((bone, i) => [bone as T.Object3D, skeleton!.boneInverses[i]]));
  return (node: T.Object3D): T.Matrix4 => {
    if (!bound.size) return now(node);
    const own = bound.get(node);
    if (own) return own.clone().invert();
    // A bone that carries no skin goes with the next one that does, above it or below.
    let by = node.parent;
    while (by && !bound.has(by)) by = by.parent;
    if (!by) node.traverse((o) => (by ??= bound.has(o) ? o : null));
    by ??= skeleton!.bones[0];
    return bound.get(by)!.clone().invert().multiply(now(by).invert()).multiply(now(node));
  };
}
/** How a person stands there: from its own axes, +x its left, +y up, +z its front, to those of the places. */
function axesOf(at: (bone: Human) => T.Vector3): T.Quaternion {
  const across = (limb: "UpperLeg" | "UpperArm") => at(`left${limb}`).sub(at(`right${limb}`)),
    middle = (limb: "UpperLeg" | "UpperArm") => at(`left${limb}`).add(at(`right${limb}`)).multiplyScalar(0.5),
    left = across("UpperLeg").add(across("UpperArm")).normalize(),
    up = middle("UpperArm").sub(middle("UpperLeg")).projectOnPlane(left).normalize(),
    turn = (x: T.Vector3, y: T.Vector3) => new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y))),
    // Files are made along their axes. Shoulders a little before the hips say nothing against that.
    x = along(left),
    y = along(up);
  return x.dot(y) === 0 && x.dot(left) > 0.9 && y.dot(up) > 0.9 ? turn(x, y) : turn(left, up);
}
/** The nearest of the six ways along an axis. */
function along(way: T.Vector3) {
  const most = [0, 1, 2].reduce((a, b) => (Math.abs(way.getComponent(b)) > Math.abs(way.getComponent(a)) ? b : a));
  return new T.Vector3().setComponent(most, Math.sign(way.getComponent(most)));
}
/** A character looks one of four ways on its stage. */
function quarter(axes: T.Quaternion) {
  const front = new T.Vector3(0, 0, 1).applyQuaternion(axes),
    by = Math.PI / 2;
  return new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.round(Math.atan2(front.x, front.z) / by) * by);
}
/** From hip to ankle, the middle of both legs. */
function legOf(at: (bone: Human) => T.Vector3) {
  const one = (side: Side) => at(`${side}UpperLeg`).distanceTo(at(`${side}LowerLeg`)) + at(`${side}LowerLeg`).distanceTo(at(`${side}Foot`));
  return (one("left") + one("right")) / 2;
}
/** Reads the body in the pose its skin was made in, on its feet and on a leg of the texts, and puts the bones back. */
function asItRests(root: T.Object3D, nodes: ReadonlyMap<Human, T.Object3D>, rests: (node: T.Object3D) => T.Matrix4, standing: T.Quaternion): Body {
  const at = (bone: Human) => place(rests(nodes.get(bone)!)),
    size = LEG / legOf(at),
    upright = new T.Matrix4().makeScale(size, size, size).multiply(new T.Matrix4().makeRotationFromQuaternion(standing.clone().invert())),
    hips = at("hips").applyMatrix4(upright),
    foot = Math.min(...SIDES.map((side) => at(`${side}Foot`).applyMatrix4(upright).y));
  // Most files stand on their floor. Where the ankles say that this one does not, they are put where ankles are.
  upright.premultiply(new T.Matrix4().makeTranslation(-hips.x, foot > 0.03 && foot < 0.2 ? 0 : 0.09 - foot, -hips.z));

  const bones: T.Object3D[] = [];
  nodes.get("hips")!.traverse((o) => void bones.push(o));
  const goals = bones.map((bone) => root.matrixWorld.clone().multiply(upright).multiply(rests(bone))),
    were = bones.map(({ position, quaternion, scale }) => ({ position: position.clone(), quaternion: quaternion.clone(), scale: scale.clone() }));
  bones.forEach((bone, i) => {
    bone.matrix.copy(bone.parent!.matrixWorld).invert().multiply(goals[i]).decompose(bone.position, bone.quaternion, bone.scale);
    bone.matrixWorld.copy(goals[i]);
  });
  const body = shod(bodyOf({ root, bones: nodes }));
  bones.forEach((bone, i) => {
    bone.position.copy(were[i].position);
    bone.quaternion.copy(were[i].quaternion);
    bone.scale.copy(were[i].scale);
  });
  root.updateWorldMatrix(true, true);
  return body;
}

// ---- Feet that nobody drew --------------------------------------------------------------------------------------------
/** A skeleton without a skin has feet too: a heel behind the ankle, a ball under the toe joint and a tip before it. */
export function shod(body: Body): Body {
  if (SIDES.every((side) => body.soles[side].length)) return body;
  const { k, at } = body,
    ankle = Math.min(...SIDES.map((side) => at.get(`${side}Foot`)!.y)),
    toes = at.has("leftToes") ? Math.min(...SIDES.map((side) => at.get(`${side}Toes`)!.y)) - 0.018 * k : ankle - 0.085 * k,
    // A skeleton that stands on the floor of its file says itself where that is.
    floor = Math.abs(toes) < 0.03 * k ? 0 : toes;
  const none = { mesh: new T.Mesh(), i: 0 },
    soleOf = (side: Side): Spot[] => {
      const foot: Human = `${side}Foot`,
        { x, z } = at.get(foot)!,
        ball = at.get(`${side}Toes`)?.z ?? z + 0.115 * k,
        toe: Human = `${side}Toes`,
        rows: [Human, number, number][] = [[foot, z - 0.05 * k, 0.022], [foot, z - 0.02 * k, 0.03], [foot, (z + ball) / 2, 0.034], [foot, ball, 0.04]];
      // A foot in one piece would push its tip through the floor as its heel comes up: it goes over its ball.
      if (at.has(toe)) rows.push([toe, ball + 0.03 * k, 0.038], [toe, ball + 0.065 * k, 0.02]);
      return rows.flatMap(([bone, along, wide]) => [-1, 0, 1].map((by) => ({ at: new T.Vector3(x + by * wide * k, floor, along), on: [[bone, 1]] as [Human, number][], from: none })));
    };
  const soles = { left: soleOf("left"), right: soleOf("right") };
  return { ...body, soles, thick: { ...body.thick, shoe: 0.04 * k } };
}
