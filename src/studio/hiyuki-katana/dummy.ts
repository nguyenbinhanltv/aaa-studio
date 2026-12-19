// The training dummy HIYUKI's katana skill strikes: a jointed grey mannequin like the one in the UE reference, posed by
// the clip frame from the state table of work/vfx-ref/hiyuki/ue-katana-iai/layers.md. It takes the frost shell, turns
// to crystal and crumbles from the top down; all of it closed-form in the frame, so seeking shows the same thing.
import * as T from "three";
import { clamp01, ICE, rng, shards, shellMaterial, smooth } from "./prims";

type Pose = {
  y: number; // pelvis height
  pitch: number; // pelvis tilt: -π/2 lies on its back
  roll: number;
  yaw: number; // added to the facing
  lean: number; // spine bend forward (+) or back (-)
  twist: number;
  head: number;
  arm: [number, number, number, number, number, number]; // left shoulder x, z, elbow; right shoulder x, z, elbow
  leg: [number, number, number, number]; // left hip, knee; right hip, knee
};
const STAND: Pose = { y: 0.88, pitch: 0, roll: 0, yaw: 0, lean: 0.05, twist: 0, head: 0, arm: [-0.25, 0.25, 0.5, -0.25, -0.25, 0.5], leg: [-0.08, 0.12, 0.05, 0.1] };
const P = (o: Partial<Pose>): Pose => ({ ...STAND, ...o });
const POSES: Record<string, Pose> = {
  stand: STAND,
  recoil: P({ lean: -0.45, head: -0.4, arm: [0.4, 0.8, 0.3, 0.3, -0.9, 0.3], leg: [-0.3, 0.3, 0.25, 0.15], y: 0.86 }),
  twist: P({ lean: -0.2, twist: 0.7, head: -0.2, arm: [-0.6, 1.0, 0.6, 0.5, -0.6, 0.2], leg: [0.2, 0.25, -0.3, 0.3], y: 0.85 }),
  lifted: P({ y: 1.25, lean: -0.35, roll: 0.4, head: -0.3, arm: [0.2, 1.4, 0.4, 0.2, -1.4, 0.4], leg: [-0.5, 0.9, 0.2, 0.5] }),
  lie: P({ y: 0.13, pitch: -1.5, lean: 0, head: 0.1, arm: [-0.2, 0.9, 0.2, -0.2, -0.9, 0.2], leg: [-0.1, 0.1, 0.15, 0.2] }),
  situp: P({ y: 0.2, pitch: -0.7, lean: 0.4, head: 0.3, arm: [0.5, 0.4, 0.4, 0.5, -0.4, 0.4], leg: [-1.2, 1.9, -0.9, 1.4] }),
  crouch: P({ y: 0.55, lean: 0.55, head: -0.3, arm: [-0.7, 0.3, 1.1, -0.6, -0.3, 1.1], leg: [-1.3, 2.0, -0.6, 1.4] }),
  frozen: P({ lean: -0.3, twist: -0.3, head: -0.35, arm: [-1.1, 0.6, 0.7, -0.4, -1.1, 0.9], leg: [-0.35, 0.35, 0.3, 0.12], y: 0.85 }),
  stagger: P({ lean: -0.25, head: -0.15, arm: [-0.1, 0.6, 0.4, -0.2, -0.5, 0.5], leg: [0.15, 0.2, -0.2, 0.25], y: 0.86 }),
  braced: P({ lean: 0.15, twist: 0.15, head: 0.1, arm: [-0.9, 0.35, 1.2, -0.8, -0.35, 1.3], leg: [-0.45, 0.6, 0.25, 0.4], y: 0.8 }),
};
// [frame, pose, spins about the up axis since the start]: the reference's target, frame by frame.
const KEYS: [number, keyof typeof POSES, number?][] = [
  [0, "stand"], [16, "stand"], [18, "recoil"], [24, "stagger"], [27, "twist"], [33, "stagger"], [41, "stagger", 0],
  [48, "lifted", 1.1], [55, "lifted", 2.0], [61, "lie", 2.0], [70, "lie", 2.0], [77, "situp", 2.0], [82, "crouch", 2.0],
  [86, "stand", 2.0], [88, "stand", 2.0], [91, "frozen", 2.0], [107, "frozen", 2.0], [112, "recoil", 2.0], [118, "lie", 2.0],
  [140, "lie", 2.0], [148, "situp", 2.0], [154, "crouch", 2.0], [160, "stand", 2.0], [162, "recoil", 2.0], [170, "braced", 2.0],
  [199, "braced", 2.0], [202, "frozen", 2.0], [296, "frozen", 2.0],
];

function pose(f: number): { p: Pose; spin: number } {
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1][0] <= f) i++;
  const [fa, na, sa = 0] = KEYS[i],
    [fb, nb, sb = 0] = KEYS[i + 1];
  const u = smooth(fa, fb, f),
    a = POSES[na],
    b = POSES[nb];
  const l = (x: number, y: number) => x + (y - x) * u;
  return {
    p: {
      y: l(a.y, b.y), pitch: l(a.pitch, b.pitch), roll: l(a.roll, b.roll), yaw: l(a.yaw, b.yaw), lean: l(a.lean, b.lean),
      twist: l(a.twist, b.twist), head: l(a.head, b.head),
      arm: a.arm.map((v, k) => l(v, b.arm[k])) as Pose["arm"],
      leg: a.leg.map((v, k) => l(v, b.leg[k])) as Pose["leg"],
    },
    spin: l(sa, sb) * Math.PI * 2,
  };
}

export function trainingDummy(at: T.Vector3, faceA: number, faceB: number) {
  const root = new T.Group();
  root.name = "hiyuki_katana_dummy";
  root.position.copy(at);
  const body = new T.MeshStandardMaterial({ color: 0x758097, roughness: 0.62, metalness: 0.05, alphaHash: true });
  const shell = shellMaterial();
  const parts: { mesh: T.Mesh; seed: number }[] = [];
  const cap = (r: number, len: number) => new T.CapsuleGeometry(r, len, 4, 10);
  function part(parent: T.Object3D, geo: T.BufferGeometry, y: number) {
    const m = new T.Mesh(geo, body);
    m.position.y = y;
    m.castShadow = true;
    const s = new T.Mesh(geo, shell);
    s.scale.setScalar(1.08);
    m.add(s);
    parent.add(m);
    parts.push({ mesh: m, seed: parts.length * 7919 + 13 });
    return m;
  }
  const joint = (parent: T.Object3D, x: number, y: number, z = 0) => {
    const j = new T.Group();
    j.position.set(x, y, z);
    parent.add(j);
    return j;
  };
  const pelvis = joint(root, 0, 0.88);
  part(pelvis, cap(0.12, 0.08), 0).rotation.z = Math.PI / 2;
  const spine = joint(pelvis, 0, 0.06);
  part(spine, cap(0.13, 0.2), 0.16);
  const chest = joint(spine, 0, 0.3);
  part(chest, cap(0.15, 0.06), 0.02).rotation.z = Math.PI / 2;
  const head = joint(chest, 0, 0.12);
  part(head, new T.SphereGeometry(0.1, 14, 10), 0.11).scale.set(0.9, 1.1, 1);
  const limb = (parent: T.Object3D, x: number, y: number, a: number, b: number, r: number) => {
    const j1 = joint(parent, x, y);
    part(j1, cap(r, a - 2 * r), -a / 2);
    const j2 = joint(j1, 0, -a - 0.01);
    part(j2, cap(r * 0.85, b - 2 * r), -b / 2);
    return [j1, j2] as const;
  };
  const [shL, elL] = limb(chest, 0.2, 0.04, 0.28, 0.27, 0.05);
  const [shR, elR] = limb(chest, -0.2, 0.04, 0.28, 0.27, 0.05);
  const [hipL, knL] = limb(pelvis, 0.1, -0.04, 0.42, 0.42, 0.065);
  const [hipR, knR] = limb(pelvis, -0.1, -0.04, 0.42, 0.42, 0.065);
  for (const kn of [knL, knR]) part(kn, new T.BoxGeometry(0.09, 0.05, 0.2), -0.44).position.z = 0.04;

  const crumbs = shards(parts.length * 15, ICE);
  root.add(crumbs.mesh);
  const v = new T.Vector3(),
    w = new T.Vector3(),
    dir = new T.Vector3();
  const tops: number[] = parts.map(() => 0);
  const grey = new T.Color(0x758097),
    crystal = new T.Color(0.075, 0.24, 0.58);

  /** Poses the dummy for frame f; frost 0..1 and crystal 0..1 come from the effect timeline. */
  function update(f: number, frost: number, crystalOn: number) {
    const { p, spin } = pose(f);
    // It turns to face where she ends once the dash has passed it, so the knock-down throws it away from her.
    const face = faceA + (faceB - faceA) * smooth(96, 108, f);
    root.rotation.set(0, face + p.yaw + spin, 0);
    pelvis.position.y = p.y;
    pelvis.rotation.set(p.pitch, 0, p.roll);
    spine.rotation.set(p.lean * 0.6, p.twist * 0.5, 0);
    chest.rotation.set(p.lean * 0.4, p.twist * 0.5, 0);
    head.rotation.set(p.head, 0, 0);
    shL.rotation.set(p.arm[0], 0, p.arm[1]);
    elL.rotation.set(-p.arm[2], 0, 0);
    shR.rotation.set(p.arm[3], 0, p.arm[4]);
    elR.rotation.set(-p.arm[5], 0, 0);
    hipL.rotation.set(p.leg[0], 0, 0);
    knL.rotation.set(p.leg[1], 0, 0);
    hipR.rotation.set(p.leg[2], 0, 0);
    knR.rotation.set(p.leg[3], 0, 0);
    shell.uniforms.uFrost.value = frost;
    // Let the solid silhouette erode into a thin shell before individual joints break.
    // Object-space alpha hash remains stable when the clip is scrubbed.
    const dissolve = smooth(227, 244, f);
    body.opacity = 1 - 0.96 * dissolve;
    shell.uniforms.uCrystal.value = crystalOn * (1 - 0.87 * dissolve);
    shell.uniforms.uT.value = f;
    body.color.copy(grey).lerp(crystal, crystalOn * 0.7);
    body.emissive.copy(crystal).multiplyScalar(crystalOn * 0.35 + frost * 0.12);
    root.updateMatrixWorld(true);
    // Crumbling: a front falls from the crown to the floor over f228-272; each part breaks when it passes. The pose is
    // held still from f202, so the part heights read now are the ones the front meets.
    let n = 0;
    parts.forEach((pt, k) => {
      pt.mesh.getWorldPosition(v);
      root.worldToLocal(v);
      tops[k] = v.y;
      const breakAt = 228 + 44 * (1 - clamp01(tops[k] / 1.7)) ** 0.9;
      pt.mesh.visible = f < breakAt;
      if (f < breakAt) return;
      const r = rng(pt.seed);
      for (let s = 0; s < 15; s++) {
        const dt = (f - breakAt) / 30;
        const life = 0.6 + r() * 0.6;
        const off = w.set(r() - 0.5, r() - 0.3, r() - 0.5).multiplyScalar(0.18);
        const vel = dir.set(r() - 0.5, r() * 0.6, r() - 0.5).multiplyScalar(0.9);
        const y = Math.max(0.02, tops[k] + off.y + vel.y * dt - 2.6 * dt * dt);
        const fade = (1 - clamp01(dt / life)) * (1 - smooth(269, 282, f));
        const spin = r() - 0.5, lean = r() - 0.5;
        if (fade <= 0) continue;
        const at = w.set(v.x + off.x + vel.x * dt, y, v.z + off.z + vel.z * dt);
        crumbs.put(n++, at, dir.set(spin, 1, lean).normalize(), 0.03 + 0.045 * Math.abs(spin), 0.14, 0.69 * fade);
      }
    });
    crumbs.done(n);
  }
  const chestAt = (out: T.Vector3) => {
    chest.getWorldPosition(out);
    return root.parent ? root.parent.worldToLocal(out) : out;
  };
  return { root, update, chestAt };
}
