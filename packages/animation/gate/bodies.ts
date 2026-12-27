// The five bodies of the gate, made in code, because no private model may lie in Git. All are dressed and shod, and each
// brings out a fault that shows on one kind of body only (docs/planning/motion-library.md, "The gate every entry passes").
// One builder makes them: rings of points are laid round the joints, joined to a skin and painted as a loaded GLB is.
import * as T from "three";
import { VRMHumanoid, VRMSpringBoneJoint, VRMSpringBoneManager, type VRMHumanBones } from "@pixiv/three-vrm";
import type { Rig } from "../body";
import { above, HUMANS, SIDES, type Human, type Limb } from "../human";
import { rigOf } from "../vrm";

/** The rings of a skin, one a row: where it lies, half its width, half its depth, and how far it is moved along the depth.
 *  Clothes may have two numbers more: how far they stand open in front, in radians, and how deep their pleats are. */
type Rows = readonly (readonly number[])[];
/** A bone that no clip knows: it hangs on the head and swings by itself. */
type Strand = `braid${number}`;
const isStrand = (bone: Human | Strand): bone is Strand => bone.startsWith("braid");
/** Which bones carry a spot of the skin, and how much of it each. */
type Painter = (spot: T.Vector3) => [bone: Human | Strand, share: number][];

/** Something worn. Over trunk, arms and legs its rows are written like the mannequin's and grow with its girth. */
interface Garment {
  grey: number;
  trunk?: Rows;
  arms?: Rows;
  legs?: Rows;
  /** Free of the body: rings by their height over the floor, from the top down. */
  rounds?: Rows;
  /** The bones it hangs on above the hips, if not the whole trunk, and how much of it goes with the shins below the knees. */
  on?: readonly Human[];
  shins?: number;
  /** How far apart its rings of points are, metres: 3 cm, or more for a cloth of a few large faces. */
  step?: number;
}
/** A body in numbers, in metres. Of each pair the left side is given, and the right one is its mirror. */
interface Build {
  joints: Partial<Record<Human | Limb, readonly [x: number, y: number, z: number]>>;
  head: readonly [crown: number, chin: number];
  /** How thick trunk and limbs are, against the mannequin's. */
  girth: number;
  fingers?: true;
  clothes: Record<string, Garment>;
  /** The shoe from the side, heel first: how far before the ankle, the heights of sole and upper, half the width. */
  shoe: Rows;
  /** A thin heel under it, by its height. */
  heel?: Rows;
  /** A braid down the back, on springs: where it begins and ends at rest, held away from the body as artists build one.
   *  Hanging it is longer than the way to the floor. */
  braid?: readonly [from: readonly number[], to: readonly number[]];
  /** What the toes carry of the shoe, `z` metres before the toe joint, and what a careless file leaves to the shin. The foot
   *  has the rest. */
  toes(z: number): number;
  shin?(z: number): number;
  /** The turn of a bone about its own length, in degrees. Without it no bone has axes of its own. */
  roll?(bone: Human): number;
  /** A VRM is animated by the second skeleton of three-vrm. One of version 0 looks to -z. */
  vrm?: 0 | 1;
  /** An FBX has Mixamo's names and is in centimetres, lying down under an armature that puts it right. */
  fbx?: true;
}

const UP = new T.Vector3(0, 1, 0);
const FRONT = new T.Vector3(0, 0, 1);
const { clamp, degToRad, lerp, smoothstep } = T.MathUtils;
const toward = (from: T.Vector3, to: T.Vector3) => to.clone().sub(from).normalize();

/** Puts rows between the rows, one every `step`, on a curve that never leaves the span of the two it joins: a flat sole
 *  stays flat. */
function fill(rows: Rows, step: number): number[][] {
  const wide = Math.max(...rows.map((row) => row.length)), full = rows.map((row) => Array.from({ length: wide }, (_, c) => row[c] ?? 0));
  const curve = new T.CubicInterpolant(full.map((row) => row[0]), full.flat(), wide);
  return full.flatMap((row, i) => {
    const next = full[i + 1] ?? row, n = Math.max(1, Math.round((next[0] - row[0]) / step));
    const at = (way: number) => Array.from(curve.evaluate(way) as number[], (x, c) => clamp(x, Math.min(row[c], next[c]), Math.max(row[c], next[c])));
    return Array.from({ length: n }, (_, k) => at(lerp(row[0], next[0], k / n)));
  });
}
const grown = (rows: Rows, by: number) => rows.map(([way, ...sizes]) => [way, ...sizes.map((size) => size * by)]);
/** Cloth over a part of the mannequin, `ease` wider all round. */
const over = (rows: Rows, from: number, to: number, ease: number) =>
  fill(rows, 0.05).filter(([way]) => way > from - 0.01 && way < to + 0.01).map(([way, wide, deep, aside = 0]) => [way, wide + ease, deep + ease, aside]);

// ---- The mannequin under the clothes, with the sizes of a woman of 1.60 m, and what more than one of the five wears
/** From the neck (0) down to the hip joints (1). */
const TRUNK: Rows = [
  [-0.08, 0.02, 0.02, -0.01], [-0.055, 0.055, 0.045, -0.01], [-0.03, 0.1, 0.052, -0.01], [0.01, 0.137, 0.06, -0.009], [0.08, 0.151, 0.074, -0.005],
  [0.31, 0.142, 0.103, 0.008], [0.68, 0.115, 0.08], [1, 0.161, 0.108, -0.012], [1.1, 0.156, 0.106, -0.014], [1.17, 0.11, 0.08, -0.01], [1.2, 0.05, 0.045, -0.008],
];
/** From the crown (0) to the chin (1), in heights of the head. */
const HEAD: Rows = [
  [0, 0.02, 0.03, -0.02], [0.01, 0.075, 0.1, -0.02], [0.04, 0.145, 0.19, -0.02], [0.1, 0.22, 0.285, -0.02], [0.2, 0.295, 0.37, -0.015],
  [0.45, 0.345, 0.435], [0.66, 0.32, 0.4, 0.01], [0.82, 0.26, 0.33, 0.05], [0.95, 0.17, 0.2, 0.13], [1, 0.08, 0.09, 0.2],
];
const NOSE: Rows = [[0.48, 0.02, 0.03, 0.42], [0.64, 0.055, 0.09, 0.42], [0.69, 0.03, 0.05, 0.4]];
const NECK: Rows = [[-0.5, 0.06, 0.05], [0, 0.049, 0.047], [0.5, 0.044, 0.045], [1.4, 0.043, 0.046]];
/** From joint to joint: collarbone (0), shoulder, elbow, wrist (3), and past it in lengths of the forearm. */
const ARM: Rows = [
  [0.5, 0.01, 0.01], [0.65, 0.025, 0.024, -0.003], [0.82, 0.04, 0.038, -0.008], [1, 0.049, 0.049, -0.011], [1.25, 0.045, 0.047, -0.003],
  [1.5, 0.04, 0.042], [2, 0.033, 0.034], [2.25, 0.036, 0.034], [2.95, 0.025, 0.019],
];
const PALM: Rows = [[3.08, 0.03, 0.016], [3.22, 0.038, 0.014], [3.36, 0.037, 0.011], [3.4, 0.03, 0.006]];
const MITTEN: Rows = [[3.08, 0.03, 0.016], [3.22, 0.038, 0.016], [3.45, 0.037, 0.014], [3.65, 0.029, 0.011], [3.74, 0.016, 0.006]];
const FINGER: Rows = [[-0.3, 0.007, 0.007], [0, 0.0085, 0.0085], [1.25, 0.0077, 0.0077], [2.25, 0.0068, 0.0066], [2.85, 0.0055, 0.005], [3, 0.003, 0.003]];
/** Where each finger begins, along the hand and to the front, and how long its bones are, in lengths of the forearm. */
const HAND: Record<string, readonly number[]> = {
  Thumb: [0.105, 0.1, 0.17, 0.14, 0.11], Index: [0.39, 0.108, 0.18, 0.105, 0.083], Middle: [0.4, 0.03, 0.195, 0.12, 0.09],
  Ring: [0.385, -0.048, 0.18, 0.113, 0.086], Little: [0.35, -0.124, 0.14, 0.086, 0.075],
};
/** From joint to joint: hip (0), knee, ankle (2). */
const LEG: Rows = [
  [-0.08, 0.04, 0.045], [0, 0.07, 0.078], [0.12, 0.079, 0.086], [0.6, 0.062, 0.067], [1, 0.048, 0.052], [1.3, 0.05, 0.053, -0.008], [1.85, 0.032, 0.036], [2.1, 0.03, 0.034],
];
/** So many bones carry a braid. */
const STRANDS = 20;
/** From its beginning (0) to its end (1). */
const BRAID: Rows = [[0, 0.036, 0.03], [0.04, 0.034, 0.028], [0.75, 0.026, 0.022], [0.97, 0.02, 0.017], [1, 0.006, 0.006]];
const LIMBS = { arms: ["Shoulder", "UpperArm", "LowerArm", "Hand"], legs: ["UpperLeg", "LowerLeg", "Foot"] } as const;
/** A shirt is tucked in: hanging over the trousers it would let a lifted thigh come through. */
const SHIRT = over(TRUNK, -0.03, 0.8, 0.012);
/** Below the hips the seat becomes a wedge between the legs, as deep as they are, so that it does not look like a second pair. */
const TROUSERS = {
  trunk: [
    [0.68, 0.133, 0.098], [0.85, 0.153, 0.11, -0.006], [1, 0.167, 0.116, -0.012], [1.1, 0.161, 0.115, -0.014], [1.18, 0.116, 0.11, -0.012],
    [1.27, 0.05, 0.096, -0.009], [1.36, 0.01, 0.06],
  ],
  legs: [[-0.15, 0.05, 0.058], [-0.04, 0.076, 0.085], [0.06, 0.085, 0.094], [0.15, 0.087, 0.096], [1, 0.062, 0.067], [1.93, 0.054, 0.066]],
};

/** A mesh in the making: rings of points, each joined to the next. */
class Sheet {
  readonly spots: T.Vector3[] = [];
  readonly hangs: ReturnType<Painter>[] = [];
  readonly faces: number[] = [];

  /** Lids close the first and the last ring. An open skin has a gap between the last point of a ring and its first. */
  private join(rings: T.Vector3[][], paint: Painter, lids: boolean, open = false) {
    const n = rings[0].length, first = this.spots.length, last = first + (rings.length - 1) * n;
    const middle = (ring: T.Vector3[]) => ring.reduce((sum, spot) => sum.add(spot), new T.Vector3()).divideScalar(n);
    const spots = [...rings.flat(), ...(lids ? [middle(rings[0]), middle(rings[rings.length - 1])] : [])];
    this.spots.push(...spots);
    this.hangs.push(...spots.map(paint));
    for (let i = 0; i < (open ? n - 1 : n); i++) {
      const j = (i + 1) % n;
      for (let r = first; r < last; r += n) this.faces.push(r + i, r + n + i, r + j, r + j, r + n + i, r + n + j);
      if (lids) this.faces.push(last + n, first + i, first + j, last + n + 1, last + j, last + i);
    }
  }
  /** Skin along a row of points: a ring at 1.5 lies halfway from the second to the third. `deep` is where its depth goes. */
  tube(points: readonly T.Vector3[], rows: Rows, deep: T.Vector3, paint: Painter, n = 16, lids = true, step = 0.028) {
    const at = (way: number) => {
      const i = clamp(Math.floor(way), 0, points.length - 2);
      return points[i].clone().lerp(points[i + 1], way - i);
    };
    const long = points[0].distanceTo(points[points.length - 1]) / (points.length - 1), open = rows.some((row) => row[4]);
    const rings = fill(rows, step / long).map(([way, wide, thick, aside = 0, gap = 0, pleat = 0]) => {
      const along = toward(at(way - 0.05), at(way + 0.05)), v = deep.clone().projectOnPlane(along).normalize(), u = v.clone().cross(along);
      const middle = at(way).addScaledVector(v, aside), from = open ? Math.max(gap, 0.001) : 0;
      return Array.from({ length: n }, (_, i) => {
        const a = from + (i * 2 * (Math.PI - from)) / (open ? n - 1 : n), far = 1 + pleat * Math.cos((i * Math.PI) / 2);
        return middle.clone().addScaledVector(u, wide * far * Math.sin(a)).addScaledVector(v, thick * far * Math.cos(a));
      });
    });
    this.join(rings, paint, lids, open);
  }
  /** Skin round an upright line, its rings by their height from the top down. */
  round(rows: Rows, paint: Painter, n: number, lids = false, x = 0, step?: number) {
    this.tube([new T.Vector3(x, 0, 0), new T.Vector3(x, -1, 0)], rows.map(([height, ...sizes]) => [-height, ...sizes]), FRONT, paint, n, lids, step);
  }
  /** A shoe under an ankle. A ring has nine points across the sole, about a centimetre apart, and nine over the upper. */
  shoe(rows: Rows, ankle: T.Vector3, paint: Painter) {
    const rings = fill(rows, 0.01).map(([z, sole, upper, wide]) =>
      Array.from({ length: 18 }, (_, i) => {
        const a = (Math.PI * (i - 8)) / 10, side = i < 9 ? 1 - i / 4 : -Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.7;
        return new T.Vector3(ankle.x + wide * side, i < 9 ? sole : sole + (upper - sole) * Math.sin(a) ** 0.7, ankle.z + z);
      }),
    );
    this.join(rings, paint, true);
  }
}

function make(b: Build): Rig {
  // ---- where the joints are, each after the one it hangs on
  const joints = new Map<Human | Strand, T.Vector3>(), p = (bone: Human | Strand) => joints.get(bone)!, has = (bone: Human | Strand) => joints.has(bone);
  for (const bone of HUMANS) {
    const at = b.joints[limbOf(bone)];
    if (at) joints.set(bone, new T.Vector3(bone.startsWith("right") ? -at[0] : at[0], at[1], at[2]));
  }
  /** Each finger from its first joint to its tip, and the bones it hangs on. A mitten has a thumb, and no bones in it. */
  const fingers = SIDES.flatMap((side) =>
    Object.entries(b.fingers ? HAND : { Thumb: HAND.Thumb }).map(([name, [start, front, ...bones]]) => {
      const hand: Human = `${side}Hand`, way = p(hand).clone().sub(p(`${side}LowerArm`)), long = way.length();
      const points = [p(hand).clone().addScaledVector(way, start).addScaledVector(FRONT, front * long)];
      if (name === "Thumb") way.multiplyScalar(0.75).addScaledVector(FRONT, 0.6 * long).addScaledVector(UP, -0.2 * long);
      for (const bone of bones) points.push(points[points.length - 1].clone().addScaledVector(way, bone));
      const line = b.fingers ? HUMANS.filter((bone) => bone.startsWith(side + name)) : [];
      for (const [i, bone] of line.entries()) joints.set(bone, points[i]);
      return { points, line: [hand, ...line] };
    }),
  );

  const strand = b.braid ? Array.from({ length: STRANDS + 1 }, (_, i): Strand => `braid${i}`) : [];
  for (const [i, bone] of strand.entries()) joints.set(bone, new T.Vector3(...b.braid![0]).lerp(new T.Vector3(...b.braid![1]), i / STRANDS));
  const over = (bone: Human | Strand): Human | Strand | null => (isStrand(bone) ? strand[strand.indexOf(bone) - 1] ?? "head" : above(bone, has));

  // ---- the skeleton
  const root = new T.Group(), armature = new T.Group(), facing = new T.Matrix4().makeRotationY(b.vrm === 0 ? Math.PI : 0);
  root.add(armature);
  armature.name = "Armature";
  if (b.fbx) {
    armature.scale.setScalar(0.01);
    armature.rotation.x = Math.PI / 2;
  }
  const list = [...joints.keys()], bones = new Map<Human | Strand, T.Bone>(), ways = new Map<Human | Strand, T.Vector3>();
  for (const [name, at] of joints) {
    const up = over(name), parent = up ? bones.get(up)! : armature, bone = new T.Bone(), turn = new T.Quaternion();
    // A bone points at the next one, a hand at its middle finger, and the last of a row goes on as the one before it.
    const next = list.find((other) => over(other) === name && !/Thumb|Index/.test(other) && (isStrand(name) || !isStrand(other)));
    const way = next ? toward(at, p(next)) : name.endsWith("Toes") ? FRONT : ways.get(up!)!;
    if (b.roll) turn.setFromAxisAngle(way, degToRad(isStrand(name) ? 0 : b.roll(name))).multiply(new T.Quaternion().setFromUnitVectors(UP, way));
    bone.name = b.fbx && !isStrand(name) ? mixamo(name) : name;
    bone.position.copy(parent.worldToLocal(at.clone().applyMatrix4(facing)));
    bone.quaternion.copy(parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(turn));
    parent.add(bone);
    bones.set(name, bone);
    ways.set(name, way);
  }
  root.updateMatrixWorld(true);
  const inverses = [...bones.values()].map((bone) => bone.matrixWorld.clone().invert().multiply(armature.matrixWorld));
  const skeleton = new T.Skeleton([...bones.values()], inverses);
  /** Makes a mesh on the one skeleton that all share, in the metres or centimetres of the file. */
  const mesh = (name: string, grey: number, { spots, hangs, faces }: Sheet) => {
    const index: number[] = [], weight: number[] = [];
    for (const hang of hangs) {
      const four = hang.filter(([, share]) => share > 1e-4).sort((x, y) => y[1] - x[1]).slice(0, 4), sum = four.reduce((all, [, share]) => all + share, 0);
      for (let i = 0; i < 4; i++) {
        index.push(four[i] ? list.indexOf(four[i][0]) : 0);
        weight.push(four[i] ? four[i][1] / sum : 0);
      }
    }
    const geometry = new T.BufferGeometry().setFromPoints(spots).setIndex(faces);
    geometry.setAttribute("skinIndex", new T.Uint16BufferAttribute(index, 4));
    geometry.setAttribute("skinWeight", new T.Float32BufferAttribute(weight, 4));
    geometry.applyMatrix4(facing).applyMatrix4(armature.matrixWorld.clone().invert()).computeVertexNormals();
    const skin = new T.SkinnedMesh(geometry, new T.MeshStandardMaterial({ color: grey, roughness: 0.8, side: T.DoubleSide }));
    skin.name = name;
    armature.add(skin);
    skin.bind(skeleton, new T.Matrix4());
  };

  // ---- how a skin is painted
  /** Along a row of bones: each takes over from the one before it within `soft` metres round its joint. */
  const chain = (line: readonly (Human | Strand)[], soft: number, way: T.Vector3): Painter => {
    const there = line.filter(has), starts = there.map((bone) => p(bone).dot(way));
    return (spot) => {
      const share = starts.map((start, i) => (i ? smoothstep(spot.dot(way), start - soft, start + soft) : 1));
      return there.map((bone, i) => [bone, share[i] - (share[i + 1] ?? 0)]);
    };
  };
  const neck = p("neck").y, hip = p("leftUpperLeg").y, knee = p("leftLowerLeg").y;
  /** Round the trunk: it bends with the back and, below the hips, with the thighs. Skin and clothes do so alike, or one would
   *  come through the other. Each leg has its side, and the lower, the wider is the middle that both share. */
  const drape = ({ on = ["hips", "spine", "chest", "upperChest", "neck"], shins = 0 }: Partial<Garment>): Painter => {
    const back = chain(on, 0.04 * b.girth, UP);
    return (spot) => {
      const low = smoothstep(hip - spot.y, -0.08 * b.girth, 0.08 * b.girth), shin = shins * smoothstep(knee - spot.y, -0.05, 0.2);
      const shared = 0.09 * b.girth + 0.25 * Math.max(0, hip - spot.y), left = smoothstep(spot.x, -shared, shared);
      const legs = SIDES.flatMap((side): ReturnType<Painter> => {
        const own = low * (side === "left" ? left : 1 - left);
        return [[`${side}UpperLeg`, own * (1 - shin)], [`${side}LowerLeg`, own * shin]];
      });
      return [...back(spot).map(([bone, share]): ReturnType<Painter>[0] => [bone, share * (1 - low)]), ...legs];
    };
  };

  // ---- the body, and what is worn over it
  const trunk = [new T.Vector3(0, neck, 0), new T.Vector3(0, hip, 0)], skull = b.head.map((y) => new T.Vector3(0, y, 0));
  /** Both arms or both legs. What is worn on them ends on the forearm or the shin: hand and foot do not carry it. */
  const limbs = (sheet: Sheet, kind: keyof typeof LIMBS, rows: Rows, worn = false) => {
    for (const side of SIDES) {
      const line = LIMBS[kind].map((limb): Human => `${side}${limb}`), way = toward(p(line[line.length - 2]), p(line[line.length - 1]));
      const paint = chain([above(line[0], has)!, ...(worn ? line.slice(0, -1) : line)], 0.045 * b.girth, way);
      sheet.tube(line.map(p), grown(rows, b.girth), kind === "arms" ? UP : FRONT, paint, 16, !worn);
    }
  };
  const body = new Sheet();
  body.tube(trunk, grown(TRUNK, b.girth), FRONT, drape({}), 20);
  body.tube([p("neck"), p("head")], grown(NECK, b.girth), FRONT, chain([above("neck", has)!, "neck", "head"], 0.03 * b.girth, UP));
  for (const rows of [HEAD, NOSE]) body.tube(skull, grown(rows, b.head[0] - b.head[1]), FRONT, () => [["head", 1]], 20);
  limbs(body, "arms", [...ARM, ...(b.fingers ? PALM : MITTEN)]);
  limbs(body, "legs", LEG);
  for (const { points, line } of fingers) body.tube(points, grown(FINGER, b.girth), UP, chain(line, 0.006, toward(points[0], points[3])), 8);
  mesh("body", 0xd2d2d6, body);
  for (const [name, worn] of Object.entries(b.clothes)) {
    const sheet = new Sheet();
    if (worn.trunk) sheet.tube(trunk, grown(worn.trunk, b.girth), FRONT, drape(worn), 24, false);
    if (worn.rounds) sheet.round(worn.rounds, drape(worn), 60, false, 0, worn.step);
    if (worn.arms) limbs(sheet, "arms", worn.arms, true);
    if (worn.legs) limbs(sheet, "legs", worn.legs, true);
    mesh(name, worn.grey, sheet);
  }
  const shoes = new Sheet();
  for (const side of SIDES) {
    const foot: Human = `${side}Foot`, toes: Human = `${side}Toes`, shin: Human = `${side}LowerLeg`;
    shoes.shoe(b.shoe, p(foot), ({ z }) => {
      const before = z - p(toes).z, front = b.toes(before), up = b.shin?.(before) ?? 0;
      return [[foot, 1 - front - up], [toes, front], [shin, up]];
    });
    if (b.heel) shoes.round(b.heel, () => [[foot, 1]], 12, true, p(foot).x);
  }
  mesh("shoes", 0x55555f, shoes);
  const hair = new Sheet();
  if (b.braid) hair.tube(strand.map(p), BRAID.map(([way, ...sizes]) => [way * STRANDS, ...sizes]), FRONT, chain(strand, 0.03, toward(p(strand[0]), p(strand[STRANDS]))), 10);
  if (b.braid) mesh("braid", 0x8d8d99, hair);
  root.updateMatrixWorld(true);
  const springs = b.braid && new VRMSpringBoneManager();
  for (const [i, bone] of strand.slice(1).entries()) springs!.addJoint(new VRMSpringBoneJoint(bones.get(strand[i])!, bones.get(bone)!, { hitRadius: 0.02, stiffness: 0.2, gravityPower: 1, dragForce: 0.4 }));
  springs?.setInitState();
  const people = [...joints.keys()].filter((bone) => !isStrand(bone)) as Human[];
  if (b.vrm === undefined) return { root, bones: new Map(people.map((bone) => [bone, bones.get(bone)!])), springs };

  const humanoid = new VRMHumanoid(Object.fromEntries(people.map((name) => [name, { node: bones.get(name)! }])) as Partial<VRMHumanBones> as VRMHumanBones);
  root.add(humanoid.normalizedHumanBonesRoot);
  root.updateMatrixWorld(true);
  return rigOf({ scene: root, humanoid, springBoneManager: springs });
}

const limbOf = (bone: Human) => bone.replace(/^(left|right)/, "") as Human | Limb;
/** Mixamo's names, without the side in front. */
const MIXAMO: Record<string, Human | Limb> = {
  Hips: "hips", Spine: "spine", Spine1: "chest", Spine2: "upperChest", Neck: "neck", Head: "head", Shoulder: "Shoulder",
  Arm: "UpperArm", ForeArm: "LowerArm", Hand: "Hand", UpLeg: "UpperLeg", Leg: "LowerLeg", Foot: "Foot", ToeBase: "Toes",
};
const mixamo = (bone: Human) => {
  const side = bone.startsWith("left") ? "Left" : bone.startsWith("right") ? "Right" : "";
  return `mixamorig${side}${Object.keys(MIXAMO).find((name) => MIXAMO[name] === limbOf(bone))}`;
};

// ---- The five
/** A shoe that bends as it should: within two centimetres round the toe joint. */
const bends = (z: number) => smoothstep(z, -0.01, 0.01);

/** As a VRM 1.0 comes out of three-vrm, in a short pleated skirt and shoes that bend. */
const figure: Build = {
  joints: {
    hips: [0, 0.9, 0], spine: [0, 0.985, -0.004], chest: [0, 1.09, -0.006], upperChest: [0, 1.19, -0.01], neck: [0, 1.325, -0.012], head: [0, 1.405, 0],
    Shoulder: [0.025, 1.288, -0.008], UpperArm: [0.145, 1.288, -0.012], LowerArm: [0.4, 1.288, -0.014], Hand: [0.625, 1.288, -0.012],
    UpperLeg: [0.085, 0.865, 0], LowerLeg: [0.085, 0.475, 0.004], Foot: [0.085, 0.075, -0.012], Toes: [0.085, 0.02, 0.103],
  },
  head: [1.6, 1.385], girth: 1, fingers: true, vrm: 1, roll: (bone) => bone.length * 17, toes: bends,
  clothes: {
    blouse: { grey: 0xf2f2f4, trunk: SHIRT, arms: over(ARM, 0.5, 1.5, 0.012) },
    skirt: { grey: 0x8a8a96, on: ["hips"], rounds: [[1.01, 0.129, 0.094], [0.96, 0.15, 0.11, -0.004, 0, 0.03], [0.86, 0.184, 0.138, -0.01, 0, 0.055], [0.67, 0.206, 0.165, -0.008, 0, 0.07]] },
  },
  shoe: [
    [-0.055, 0.01, 0.052, 0.012], [-0.051, 0.005, 0.064, 0.022], [-0.043, 0.001, 0.076, 0.029], [-0.033, 0, 0.083, 0.032], [0, 0, 0.09, 0.034], [0.06, 0, 0.066, 0.038],
    [0.115, 0, 0.045, 0.043], [0.14, 0.001, 0.041, 0.041], [0.16, 0.003, 0.035, 0.034], [0.176, 0.005, 0.028, 0.022], [0.185, 0.009, 0.018, 0.008],
  ],
};
/** As a VRM 0.x, in trousers. Its toes carry nothing: the whole shoe, 29 cm long, hangs on the foot. */
const stiff: Build = {
  joints: {
    hips: [0, 0.98, 0], spine: [0, 1.065, -0.004], chest: [0, 1.19, -0.008], neck: [0, 1.43, -0.012], head: [0, 1.51, 0],
    Shoulder: [0.028, 1.388, -0.008], UpperArm: [0.168, 1.388, -0.014], LowerArm: [0.442, 1.388, -0.016], Hand: [0.682, 1.388, -0.014],
    UpperLeg: [0.092, 0.945, 0], LowerLeg: [0.092, 0.52, 0.004], Foot: [0.092, 0.09, -0.02], Toes: [0.092, 0.025, 0.125],
  },
  head: [1.72, 1.49], girth: 1.12, fingers: true, vrm: 0, toes: () => 0,
  clothes: { trousers: { grey: 0x777784, ...TROUSERS }, shirt: { grey: 0xe6e6ea, trunk: SHIRT, arms: over(ARM, 0.5, 2.9, 0.014) } },
  shoe: [
    [-0.065, 0.004, 0.07, 0.02], [-0.06, 0, 0.08, 0.028], [-0.045, 0, 0.094, 0.035], [0, 0, 0.106, 0.039], [0.075, 0, 0.076, 0.044],
    [0.125, 0, 0.058, 0.05], [0.18, 0, 0.05, 0.047], [0.205, 0, 0.044, 0.038], [0.22, 0.001, 0.036, 0.024], [0.225, 0.004, 0.028, 0.014],
  ],
};
/** No VRM, in a long robe, with a braid that lies on the floor, and in soft shoes of a careless file. They reach 9 cm before the toe joint, where the foot still holds
 *  0.4 of the tip, and their heel hangs with 0.09 on the shin. */
const robe: Build = {
  joints: {
    hips: [0, 0.94, 0], spine: [0, 1.025, -0.004], chest: [0, 1.14, -0.008], neck: [0, 1.375, -0.012], head: [0, 1.46, 0],
    Shoulder: [0.026, 1.336, -0.008], UpperArm: [0.15, 1.336, -0.012], LowerArm: [0.415, 1.336, -0.014], Hand: [0.65, 1.336, -0.012],
    UpperLeg: [0.088, 0.905, 0], LowerLeg: [0.088, 0.49, 0.004], Foot: [0.088, 0.08, -0.012], Toes: [0.088, 0.018, 0.108],
  },
  head: [1.66, 1.44], girth: 1.04, roll: (bone) => (bone.endsWith("Toes") ? 0 : bone.length * -23),
  toes: (z) => smoothstep(z, -0.02, 0.02) * (1 - 0.4 * clamp(z / 0.09, 0, 1)), shin: (z) => 0.09 * clamp(-z / 0.13, 0, 1),
  clothes: {
    robe: {
      grey: 0xc2c2cb, shins: 0.6,
      rounds: [
        [1.41, 0.062, 0.056, -0.01], [1.398, 0.112, 0.068, -0.01], [1.372, 0.16, 0.08, -0.008], [1.3, 0.176, 0.1, -0.002], [1.23, 0.172, 0.12, 0.004],
        [1.06, 0.138, 0.1], [0.97, 0.18, 0.125], [0.84, 0.226, 0.16], [0.65, 0.236, 0.178], [0.09, 0.27, 0.218],
      ],
      arms: [[0.5, 0.022, 0.022], [0.82, 0.05, 0.048, -0.01], [1, 0.06, 0.06, -0.014], [1.5, 0.06, 0.062, -0.006], [2, 0.06, 0.074, -0.014], [2.5, 0.062, 0.108, -0.05], [3.02, 0.066, 0.15, -0.092]],
    },
    belt: { grey: 0x6c6c78, rounds: [[1.1, 0.152, 0.115], [1.05, 0.153, 0.115], [1.01, 0.16, 0.118]] },
  },
  braid: [[0, 1.5, -0.11], [0, 0.1, -0.88]],
  shoe: [
    [-0.055, 0.008, 0.05, 0.012], [-0.05, 0.003, 0.064, 0.024], [-0.04, 0, 0.078, 0.031], [0, 0, 0.094, 0.035], [0.065, 0, 0.064, 0.039],
    [0.12, 0, 0.044, 0.044], [0.16, 0, 0.037, 0.038], [0.185, 0, 0.03, 0.028], [0.202, 0, 0.022, 0.016], [0.21, 0.002, 0.014, 0.006],
  ],
};
/** An FBX of a small person with a large head. The feet stand close to each other, and the soles lie 6 mm under the floor. */
const small: Build = {
  joints: {
    hips: [0, 0.495, 0], spine: [0, 0.55, -0.003], chest: [0, 0.615, -0.004], upperChest: [0, 0.68, -0.006], neck: [0, 0.775, -0.008], head: [0, 0.825, 0],
    Shoulder: [0.02, 0.742, -0.005], UpperArm: [0.1, 0.737, -0.006], LowerArm: [0.188, 0.649, -0.008], Hand: [0.269, 0.568, -0.004],
    UpperLeg: [0.065, 0.465, 0], LowerLeg: [0.065, 0.268, 0.003], Foot: [0.065, 0.062, -0.008], Toes: [0.065, 0.012, 0.062],
  },
  head: [1.13, 0.812], girth: 0.74, fbx: true, roll: (bone) => bone.length * 37, toes: bends,
  clothes: {
    hair: {
      grey: 0x6f6f7a, on: ["head"],
      rounds: [
        [1.15, 0.001, 0.001, -0.012], [1.147, 0.04, 0.05, -0.012], [1.137, 0.076, 0.094, -0.012], [1.115, 0.104, 0.128, -0.01, 0.05],
        [1.06, 0.125, 0.153, -0.008, 0.6], [1, 0.127, 0.157, -0.008, 0.95], [0.9, 0.122, 0.148, -0.014, 1.15], [0.81, 0.108, 0.118, -0.03, 1.25],
      ],
    },
    shorts: { grey: 0x858592, trunk: TROUSERS.trunk, legs: over(TROUSERS.legs, -0.15, 0.75, 0.003) },
    shirt: { grey: 0xececf0, trunk: SHIRT, arms: over(ARM, 0.5, 1.6, 0.014) },
  },
  shoe: [
    [-0.045, 0.002, 0.04, 0.014], [-0.04, -0.004, 0.052, 0.024], [-0.03, -0.006, 0.064, 0.031], [0, -0.006, 0.072, 0.036], [0.05, -0.006, 0.05, 0.04],
    [0.075, -0.006, 0.044, 0.04], [0.095, -0.005, 0.038, 0.034], [0.108, -0.002, 0.03, 0.022], [0.114, 0.002, 0.02, 0.01],
  ],
};
/** No VRM. Heels of 7 cm that bend at the toes, and a wide long coat, open in front: hanging hands would lie in it. */
const coat: Build = {
  joints: {
    hips: [0, 1.05, 0], spine: [0, 1.14, -0.004], chest: [0, 1.25, -0.007], upperChest: [0, 1.36, -0.01], neck: [0, 1.5, -0.012], head: [0, 1.585, 0],
    Shoulder: [0.027, 1.46, -0.008], UpperArm: [0.162, 1.46, -0.014], LowerArm: [0.447, 1.46, -0.016], Hand: [0.7, 1.46, -0.014],
    UpperLeg: [0.092, 1.015, 0], LowerLeg: [0.092, 0.58, 0.004], Foot: [0.092, 0.14, -0.012], Toes: [0.092, 0.02, 0.09],
  },
  head: [1.8, 1.57], girth: 1.08, fingers: true, roll: (bone) => bone.length * 29, toes: bends,
  clothes: {
    trousers: { grey: 0x7a7a86, ...TROUSERS },
    shirt: { grey: 0xf0f0f3, trunk: SHIRT },
    coat: {
      grey: 0xb4b4be, arms: over(ARM, 0.5, 2.95, 0.018),
      rounds: [
        [1.545, 0.068, 0.062, -0.01, 0.6], [1.53, 0.12, 0.076, -0.01, 0.48], [1.505, 0.172, 0.092, -0.006, 0.38], [1.43, 0.2, 0.126, 0, 0.3],
        [1.2, 0.256, 0.166, 0, 0.25], [0.95, 0.314, 0.197, 0, 0.22], [0.75, 0.326, 0.203, 0, 0.22], [0.36, 0.345, 0.215, 0, 0.24],
      ],
    },
  },
  shoe: [
    [-0.056, 0.083, 0.118, 0.01], [-0.051, 0.077, 0.132, 0.02], [-0.037, 0.071, 0.145, 0.027], [0, 0.064, 0.154, 0.031], [0.03, 0.044, 0.13, 0.029], [0.056, 0.018, 0.094, 0.032],
    [0.078, 0.002, 0.068, 0.038], [0.09, 0, 0.058, 0.041], [0.115, 0, 0.047, 0.042], [0.14, 0.001, 0.04, 0.036], [0.16, 0.003, 0.032, 0.025], [0.177, 0.006, 0.023, 0.011], [0.181, 0.009, 0.017, 0.004],
  ],
  heel: [[0.085, 0.016, 0.018, -0.052], [0.05, 0.009, 0.01, -0.055], [0, 0.007, 0.007, -0.058]],
};

export const BODIES = {
  figure: () => make(figure),
  stiff: () => make(stiff),
  robe: () => make(robe),
  small: () => make(small),
  coat: () => make(coat),
} satisfies Record<string, () => Rig>;

/** What files bring that a body made in code does not have by itself. Each is read and moves like the one it is made of. */
export const ODD = {
  /** Turned, moved and made larger on its stage before anybody reads it. */
  moved: (rig: Rig): Rig => {
    rig.root.rotation.y += Math.PI;
    rig.root.position.set(0.7, 0, -2);
    rig.root.scale.setScalar(1.5);
    return rig;
  },
  /** A skeleton for each mesh, and the skin of the trunk taken away under the clothes. */
  layered: (rig: Rig): Rig => {
    const node = (bone: Human) => (rig.skin ?? rig.bones).get(bone) as T.Bone;
    rig.root.traverse((o) => {
      const mesh = o as T.SkinnedMesh;
      if (!mesh.isSkinnedMesh) return;
      const { bones, boneInverses } = mesh.skeleton;
      mesh.bind(new T.Skeleton([...bones], boneInverses.map((m) => m.clone())), mesh.bindMatrix.clone());
      if (mesh.name !== "body") return;
      const { skinIndex, skinWeight } = mesh.geometry.attributes,
        trunk = (["hips", "spine", "chest", "upperChest"] as const).map((bone) => bones.indexOf(node(bone))),
        onIt = (i: number) => [0, 1, 2, 3].some((c) => skinWeight.getComponent(i, c) > 0.5 && trunk.includes(skinIndex.getComponent(i, c))),
        faces = Array.from(mesh.geometry.index!.array);
      // Without its faces it is taken out of the points as well.
      mesh.geometry.setIndex(faces.filter((_, c) => ![0, 1, 2].some((n) => onIt(faces[c - (c % 3) + n]))));
      mesh.geometry = mesh.geometry.toNonIndexed();
    });
    return rig;
  },
  /** With a staff in its hand. */
  staff: (rig: Rig): Rig => {
    const hand = (rig.skin ?? rig.bones).get("rightHand")!,
      staff = new T.Mesh(new T.CylinderGeometry(0.015, 0.015, 1.6, 8, 20));
    rig.root.updateMatrixWorld(true);
    staff.position.setFromMatrixPosition(hand.matrixWorld).add(new T.Vector3(-0.07, 0, 0));
    hand.attach(staff);
    return rig;
  },
};
/** The one in the wide coat, cut from a few large faces. */
export const coarse = () => make({ ...coat, clothes: { ...coat.clothes, coat: { ...coat.clothes.coat, step: 9, rounds: [1.545, 1.2, 0.36].map((height) => coat.clothes.coat.rounds!.find(([y]) => y === height)!) } } });
