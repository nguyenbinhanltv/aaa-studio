// Studio v3 N2: the sealed labs' own backdrops, drawn only in the comparison with those labs (tests/vfx-rooms-frozen.mjs
// turns it on through window.__studio.vfx.frozen). In the Studio a room stands on the shared stage and builds none of
// this; for the comparison the room is dressed in its lab's backdrop instead, so the two pictures differ only where
// the content does. Each backdrop is the lab's code as the room had it before N2 (the background, the fog, the stars,
// the floor and its rings, the far set), made in the same order at the same moment of the room's mount: three.js
// breaks ties in its draw order by the order objects and materials were made, and the stars and sets draw their
// random numbers one after another. Lab-only, loaded with the first room opened in the comparison.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { random } from "../../../packages/vfx/library/textures.mjs";
import type { Dressing, LabId } from "./labhost";

type Made = { dispose(): void };

/** The stars every lab scattered: `count` points from `at`, in one colour. */
function stars(scene: T.Scene, made: Made[], count: number, at: () => number[], color: number, size: number) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(Array.from({ length: count }, at).flat(), 3));
  const material = new T.PointsMaterial({ color, size });
  scene.add(new T.Points(geometry, material));
  made.push(geometry, material);
}
/** A mesh of the lab's set, kept to dispose. */
function part<G extends T.BufferGeometry, M extends T.Material>(scene: T.Scene, made: Made[], mesh: T.Mesh<G, M>) {
  scene.add(mesh);
  made.push(mesh.geometry, mesh.material);
  return mesh;
}

const BUILD: Record<LabId, (scene: T.Scene, made: Made[]) => Partial<Dressing>> = {
  // arts-lab.mjs: a night blue the spell's colour tints, and 1,200 points (its numbers drawn in triples).
  arts(scene, made) {
    const rng = random(20),
      background = new T.Color(0x070914),
      accent = new T.Color();
    scene.background = background;
    const points = new T.BufferGeometry();
    points.setAttribute("position", new T.Float32BufferAttribute(Array.from({ length: 3600 }, (_, i) => (i % 3 === 2 ? -4 - rng() * 5 : (rng() - 0.5) * 25)), 3));
    const dots = new T.PointsMaterial({ size: 0.022, color: 0x4881a2 });
    scene.add(new T.Points(points, dots));
    made.push(points, dots);
    return { tint: (color, amount) => void background.setHex(0x070914).lerp(accent.set(color), amount) };
  },
  // bloom-lab.mjs: fog, 1,900 stars, the metal floor, its six rings and the five standing behind.
  bloom(scene, made) {
    scene.background = new T.Color(0x090e20);
    scene.fog = new T.FogExp2(0x11162b, 0.041);
    const rng = random(217);
    stars(scene, made, 1900, () => [(rng() - 0.5) * 39, rng() * 11, -rng() * 15 - 2], 0xffe6ce, 0.021);
    const floor = part(scene, made, new T.Mesh(new T.CircleGeometry(24, 128), new T.MeshStandardMaterial({ color: 0x18172c, roughness: 0.54, metalness: 0.47 })));
    floor.rotation.x = -Math.PI / 2;
    for (const r of [1.08, 1.49, 2.53, 2.59, 3.67, 5.4]) {
      const o = part(scene, made, new T.Mesh(new T.RingGeometry(r, r + 0.014, 180), new T.MeshBasicMaterial({ color: 0x86654c })));
      o.rotation.x = -Math.PI / 2;
      o.position.y = 0.005;
    }
    for (const r of [0.63, 0.72, 2.54, 2.63, 3.61]) part(scene, made, new T.Mesh(new T.RingGeometry(r, r + 0.012, 180), new T.MeshBasicMaterial({ color: r < 1 ? 0xe8ae5a : 0x785638 }))).position.set(0, 2.47, -2.4);
    return {};
  },
  // brush-lab.mjs: fog, 900 stars and seven rings under the swing.
  brush(scene, made) {
    scene.background = new T.Color(0x080e20);
    scene.fog = new T.FogExp2(0x080e20, 0.045);
    const rng = random(306);
    stars(scene, made, 900, () => [(rng() - 0.5) * 32, rng() * 12 - 2, -rng() * 12], 0x58779a, 0.019);
    for (const r of [2, 2.04, 3.8, 4, 5.6, 7, 9]) {
      const ring = part(scene, made, new T.Mesh(new T.RingGeometry(r, r + 0.014, 160), new T.MeshBasicMaterial({ color: 0x214366, side: T.DoubleSide })));
      ring.position.y = -1.95;
      ring.rotation.x = -Math.PI / 2;
    }
    return {};
  },
  // koi-lab.mjs: fog, 2,400 stars, then the pond, its rings, the moon rings, hills and lanterns merged into one mesh.
  koi(scene, made) {
    scene.background = new T.Color(0x060e24);
    scene.fog = new T.FogExp2(0x113756, 0.038);
    const rng = random(831),
      dots = new T.BufferGeometry(),
      starMat = new T.PointsMaterial({ color: 0xffd3a1, size: 0.022 });
    dots.setAttribute("position", new T.Float32BufferAttribute(Array.from({ length: 2400 }, () => [(rng() - 0.5) * 41, rng() * 12, -3 - rng() * 14]).flat(), 3));
    scene.add(new T.Points(dots, starMat));
    made.push(dots, starMat);
    const parts: T.BufferGeometry[] = [];
    const solid = (geo: T.BufferGeometry, color: number, x: number, y: number, z: number, flat = false) => {
      const o = new T.Object3D();
      o.position.set(x, y, z);
      if (flat) o.rotation.x = -Math.PI / 2;
      o.updateMatrix();
      const g = geo.toNonIndexed();
      geo.dispose();
      g.applyMatrix4(o.matrix);
      const c = new T.Color(color),
        colors = new T.BufferAttribute(new Float32Array(3 * g.attributes.position.count), 3);
      for (let i = 0; i < colors.count; i++) colors.setXYZ(i, c.r, c.g, c.b);
      g.setAttribute("color", colors);
      parts.push(g);
    };
    solid(new T.CircleGeometry(26, 140), 0x081425, 0, 0, 0, true);
    for (const radius of [1.31, 1.38, 2.9, 3, 4.7, 6.2]) solid(new T.RingGeometry(radius, radius + 0.017, 150), 0x357087, 0, 0.004, 0, true);
    for (const radius of [1.92, 1.99, 2.49]) solid(new T.RingGeometry(radius, radius + 0.013, 180), 0xc48746, -0.68, 2.24, -2.7);
    for (let i = 0; i < 55; i++) {
      const x = rng() * 27 - 13.5,
        tall = 0.72 + rng() * 3.3;
      solid(new T.ConeGeometry(rng() * 2 + 1, tall, 5), 0x091726, x, tall / 2, -6 - rng() * 7);
    }
    for (let i = 0; i < 29; i++) {
      const x = rng() * 18 - 9;
      if (Math.abs(x) < 3.35) continue;
      const y = 0.5 + 3.8 * rng(),
        z = -4.8 * rng();
      solid(new T.CylinderGeometry(0.055, 0.049, 0.135, 7), 0xff9743, x, y, z);
      solid(new T.ConeGeometry(0.096, 0.056, 6), 0x211625, x, y + 0.095, z);
    }
    part(scene, made, new T.Mesh(mergeGeometries(parts), new T.MeshBasicMaterial({ vertexColors: true })));
    parts.forEach((g) => g.dispose());
    return {};
  },
  // moon-lab.mjs: the floor and 1,500 stars.
  moon(scene, made) {
    scene.background = new T.Color(0x080f25);
    part(scene, made, new T.Mesh(new T.CircleGeometry(24, 96), new T.MeshStandardMaterial({ color: 0x14203c, roughness: 0.7 }))).rotation.x = -Math.PI / 2;
    const rng = random(22);
    stars(scene, made, 1500, () => [(rng() - 0.5) * 37, rng() * 11, -rng() * 13 - 4], 0xc4e5ff, 0.022);
    return {};
  },
  // tempest-lab.mjs: fog, 2,400 stars, then its set in its order: the ground, 70 hills, and seven towers a side.
  tempest(scene, made) {
    scene.background = new T.Color(0x0b0921);
    scene.fog = new T.FogExp2(0x211d47, 0.045);
    const rng = random(75);
    stars(scene, made, 2400, () => [(rng() - 0.5) * 46, rng() * 13, -rng() * 16 - 3], 0xcac4ff, 0.023);
    const solid = (g: T.BufferGeometry, color: number, x: number, y: number, z: number) => {
      const o = part(scene, made, new T.Mesh(g, new T.MeshBasicMaterial({ color })));
      o.position.set(x, y, z);
      return o;
    };
    solid(new T.CircleGeometry(32, 96), 0x08081a, 0, 0, 0).rotation.x = -Math.PI / 2;
    for (let i = 0; i < 70; i++) {
      const h = rng() * 8,
        x = rng() * 44 - 22;
      solid(new T.ConeGeometry(1 + rng() * 3, h, 5), 0x100f27, x, h / 2, -11 - rng() * 9);
    }
    for (const side of [-1, 1])
      for (let i = 0; i < 7; i++) {
        const x = side * (5.5 + i * 0.65),
          z = -1 - i * 1.6,
          h = 1.6 + rng() * 5;
        solid(new T.BoxGeometry(0.59, h, 0.64), 0x09061a, x, h / 2, z);
        solid(new T.BoxGeometry(0.62, 0.055, 0.68), 0xffba63, x, h * 0.85, z);
        solid(new T.BoxGeometry(0.025, h * 0.55, 0.04), 0x9884ed, x, h * 0.5, z + 0.32);
        solid(new T.OctahedronGeometry(0.19), 0xffcc76, x, h + 0.4, z).scale.y = 2;
      }
    return {};
  },
  // trinity-lab.mjs: 2,000 stars, the floor, its six rings and the four standing behind; the background its "Nền" picked.
  trinity(scene, made) {
    const rng = random(719);
    stars(scene, made, 2000, () => [(rng() - 0.5) * 34, rng() * 12, -rng() * 12 - 3], 0xf9daae, 0.02);
    part(scene, made, new T.Mesh(new T.CircleGeometry(10, 96), new T.MeshStandardMaterial({ color: 0x191b36, roughness: 0.45, metalness: 0.43 }))).rotation.x = -Math.PI / 2;
    for (const radius of [1.08, 1.21, 2.75, 2.8, 3.9, 5.7]) {
      const o = part(scene, made, new T.Mesh(new T.RingGeometry(radius, radius + 0.012, 140), new T.MeshBasicMaterial({ color: 0xae8052 })));
      o.rotation.x = -Math.PI / 2;
      o.position.y = 0.011;
    }
    for (const radius of [0.68, 0.77, 2.12, 2.19]) part(scene, made, new T.Mesh(new T.RingGeometry(radius, radius + 0.012, 160), new T.MeshBasicMaterial({ color: radius < 1 ? 0xf3c476 : 0x996245 }))).position.set(0, 2.27, -1.6);
    const background = new T.Color("#080c20");
    scene.background = background;
    return { background: (color) => void background.set(color) };
  },
};

/** Dress `scene` in the sealed lab's backdrop; with no lab (a room whose lab drew its backdrop inside the effect, as
 *  Bàn phối's horizon and Long Ấn's landscape), nothing. */
export function labBackdrop(lab: LabId | undefined, scene: T.Scene): Dressing {
  const made: Made[] = [];
  const own = lab ? BUILD[lab](scene, made) : {};
  return {
    floor() {},
    tint: own.tint ?? (() => {}),
    background: own.background,
    dispose() {
      for (const m of made) m.dispose();
      made.length = 0;
      scene.background = null;
      scene.fog = null;
    },
  };
}
