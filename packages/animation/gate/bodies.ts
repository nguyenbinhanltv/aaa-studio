// The five bodies of the gate. All are dressed and shod, and each brings out a fault that shows on one kind of body only
// (docs/planning/motion-library.md, "The gate every entry passes").
import * as T from "three";
import type { Rig } from "../body";
import { ARM, bends, make, over, SHIRT, TROUSERS, type Build } from "../build";
import type { Human } from "../human";

const { clamp, smoothstep } = T.MathUtils;

// ---- The five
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
  /** Without toe bones: its foot is one piece. */
  toeless: (rig: Rig): Rig => {
    const has = (bones: ReadonlyMap<Human, T.Object3D>) => new Map([...bones].filter(([bone]) => !bone.endsWith("Toes")));
    return { ...rig, bones: has(rig.bones), skin: rig.skin && has(rig.skin) };
  },
};
/** The one in the wide coat, cut from a few large faces. */
export const coarse = () => make({ ...coat, clothes: { ...coat.clothes, coat: { ...coat.clothes.coat, step: 9, rounds: [1.545, 1.2, 0.36].map((height) => coat.clothes.coat.rounds!.find(([y]) => y === height)!) } } });
