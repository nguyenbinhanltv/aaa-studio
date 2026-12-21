// Xuyên Vũ · Tạ Hồi Yến. Metres, +Y from the habaki to the tip, +Z broadside.
// The stand and portable GLBs use the same surfaces. All colour is in linear vertex attributes.
import * as T from "three";

type Point = [number, number, number, number, number?];
const { cos, sin, PI, pow } = Math;
const ink = 0x222643, steel = 0x6577a5, silver = 0xc5d1ed, pearl = 0xf6f5ff;
const arc = (y: number) => .085 * y * (.75 - y);

// Batch parametric patches by finish. A fresh vertex row at each bevel preserves the hard ridge.
class Surface {
  positions: number[] = [];
  colors: number[] = [];
  uv: number[] = [];
  faces: number[] = [];
  patch(cols: number, rows: number, point: (u: number, v: number) => Point, flip = false) {
    const color = new T.Color();
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const u = i / cols, v = j / rows;
      const [x, y, z, tint, gain = 1] = point(u, v);
      this.positions.push(x, y, z);
      color.setHex(tint).multiplyScalar(gain);
      this.colors.push(color.r, color.g, color.b);
      this.uv.push(u, v);
      if (!i || !j) continue;
      const d = this.positions.length / 3 - 1, a = d - cols - 2, b = a + 1, c = d - 1;
      if (flip) this.faces.push(a, b, c, c, b, d);
      else this.faces.push(a, c, b, c, d, b);
    }
  }
  // Each station is [height, half-width, half-depth, tint]. Descending stations form the bore.
  lathe(profile: [number, number, number, number][], sides = 32, curved = false, steps = 1) {
    for (let i = 1; i < profile.length; i++) {
      const [y0, x0, z0, c0] = profile[i - 1], [y1, x1, z1, c1] = profile[i];
      this.patch(sides, steps, (u, v) => {
        const a = u === 1 ? 0 : 2 * PI * u, y = y0 + (y1 - y0) * v;
        const shine = .66 + .24 * Math.abs(sin(a)) + .62 * pow(Math.abs(sin(a + .45)), 18);
        return [(curved ? arc(y) : 0) + cos(a) * (x0 + (x1 - x0) * v), y,
          sin(a) * (z0 + (z1 - z0) * v), v < .5 ? c0 : c1, shine];
      });
    }
  }
  mesh(name: string, metalness: number, roughness: number) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.faces);
    g.computeVertexNormals();
    const m = new T.MeshStandardMaterial({ vertexColors: true, metalness, roughness, side: T.DoubleSide });
    m.name = name;
    const mesh = new T.Mesh(g, m);
    mesh.name = name;
    return mesh;
  }
}

function blade() {
  const metal = new Surface();
  // Faceted single edge, satin ridge, recessed blue fuller and a silver spine. The kissaki
  // narrows asymmetrically over the last 59 mm, retaining a very small physical end face.
  const section = [
    [-1, .00012, 0xffffff], [-.91, .00062, 0xf5faff], [-.49, .002, 0xc2d3ff],
    [-.46, .00206, 0xf8feff], [-.45, .00208, 0x8396c8], [.41, .0036, 0x52618a],
    [.48, .0035, 0x323958], [.61, .0032, 0x3a456a], [.68, .0036, 0x8895bd],
    [.91, .00355, 0x505e82], [1, .0027, 0xabbde3],
  ];
  function pos(t: number, i: number, side: number): Point {
    const [x, depth, color] = section[i];
    const y = t < .8 ? t * .941 / .8 : .941 + (t - .8) * .059 / .2;
    const tip = Math.max(0, (y - .941) / .059);
    const k = 1 - .992 * tip * tip;
    const half = .0136 - .0035 * y;
    const band = .87 + .12 * sin(y * 15) + .21 * pow(cos(y * 11), 12);
    return [arc(y) + half * ((x + 1) * k - 1), y, side * depth * Math.sqrt(k), color,
      (tip > 0 ? 1.25 : 1) * band];
  }
  for (const side of [-1, 1]) for (let i = 0; i < section.length - 1; i++) {
    metal.patch(1, 50, (u, v) => pos(v, i + u, side), side > 0);
  }
  const last = section.length - 1;
  for (const i of [0, last]) metal.patch(1, 50, (u, v) => pos(v, i, 2 * u - 1), i === 0);
  for (const t of [0, 1]) metal.patch(last, 1, (u, v) => pos(t, Math.round(u * last), 2 * v - 1), t === 0);
  return metal.mesh("XuyenVu_Steel", .32, .3);
}

function hilt() {
  const metal = new Surface(), cloth = new Surface();
  // Tsuba with two rolled rims and a narrow aperture around the tang.
  metal.lathe([
    [-.009, .012, .004, ink], [-.009, .034, .034, ink], [-.0098, .036, .036, steel],
    [-.009, .037, .037, ink], [-.009, .047, .047, ink], [-.010, .049, .049, 0x444f79],
    [-.009, .051, .051, ink], [-.007, .052, .052, 0x505984], [-.002, .052, .052, ink],
    [0, .050, .050, steel], [.0005, .0485, .0485, ink], [-.001, .0475, .0475, ink],
    [-.001, .037, .037, ink], [0, .036, .036, 0x626d93], [-.001, .034, .034, ink],
    [-.001, .012, .004, ink], [-.009, .012, .004, ink],
  ], 64);
  // A silver swallow with a forked tail, mirrored on the reverse of the disk.
  for (const side of [-1, 1]) for (const wing of [-1, 1]) {
    const stations = [[0, 9, -3], [3, 5, 0], [9, 5, -1], [16, 3, -2], [23, -4, -4.6]];
    metal.patch(4, 1, (u, v) => {
      const [x, a, b] = stations[Math.round(4 * u)];
      return [wing * x / 1000, side > 0 ? -.00086 : -.00914, side * (18 + (v ? a : b)) / 1000, v ? silver : steel];
    });
    metal.patch(1, 1, (u, v) => [wing * (.0002 + .002 * u + .006 * v), side > 0 ? -.00085 : -.00915,
      side * (.018 - .008 * v + .003 * u), silver]);
  }
  metal.lathe([[-.002, .0158, .0085, steel], [.002, .0158, .0085, silver], [.003, .0147, .0071, ink],
    [.004, .0147, .0071, silver], [.020, .014, .0059, 0x9eafd0], [.021, .0138, .0051, silver],
    [.021, .011, .002, steel]], 32, true);
  cloth.lathe([[-.304, .0122, .0092, 0x273255], [-.01, .0127, .0095, 0x364065]], 24);
  // Opposed silk helices, with the outer wrap alternating at successive crossings.
  for (const phase of [0, PI]) for (const dir of [-1, 1]) {
    cloth.patch(5, 256, (u, v) => {
      const a = dir * 16 * PI * v + phase + PI / 2 + (u - .5) * 1.64;
      const over = .00039 * dir * cos(16 * PI * v) * cos(phase);
      const loft = over + .00062 + .00045 * sin(PI * u);
      const c = [0xaab5d9, 0xf9faff, 0xe5e8ff, 0xf5f4ff, 0xe3e3fa, 0x97a3c0][Math.round(5 * u)];
      return [(.0124 + loft + .0005 * v) * cos(a), -.300 + .288 * v, (.00965 + loft) * sin(a), c];
    });
  }
  metal.lathe([[-.015, .0148, .0119, steel], [-.014, .0153, .0123, ink], [-.010, .0154, .0124, ink],
    [-.009, .0148, .012, silver], [-.009, .009, .007, ink]]);
  metal.lathe([[-.32, .0001, .0001, steel], [-.319, .01, .008, steel], [-.316, .014, .011, silver],
    [-.313, .0146, .0114, steel], [-.301, .0146, .0114, ink], [-.299, .015, .012, silver],
    [-.297, .0145, .0117, steel], [-.297, .011, .008, ink]]);
  for (const sign of [-1, 1]) for (const s of [-1, 1]) {
    metal.patch(8, 2, (u, v) => {
      const x = .011 * u;
      return [s * x, -.304 - .008 * u + (.0001 + .0028 * sin(PI * u)) * (v * 2 - 1),
        sign * (.0116 * Math.sqrt(1 - (x / .0146) ** 2) + .001 * sin(PI * v)), v === .5 ? pearl : steel];
    });
  }
  // Pommel eye and split silk tie. Offset the ends so the two tails read separately.
  metal.patch(8, 24, (u, v) => {
    const r = .0045 + .0011 * cos(u * 2 * PI);
    return [.018 + r * cos(v * 2 * PI), -.308 + r * sin(v * 2 * PI), .0011 * sin(u * 2 * PI), silver];
  });
  for (const sign of [-1, 1]) {
    cloth.patch(4, 28, (u, v) => {
      const a = .68 * sin(2 * PI * v) + sign * .3, w = (.0016 + .012 * v) * (u - .5);
      return [.021 + (.126 - sign * .010) * v + .006 * u * v,
        -.308 + .011 * sin(2 * PI * v) * v + (.016 + sign * .014) * v * v + w * cos(a),
        sign * (.001 + .009 * sin(v * PI)) + w * sin(a), u === 0 || u === 1 ? 0xadb9da : pearl];
    });
  }
  for (let i = 0; i < 3; i++) {
    cloth.patch(12, 4, (u, v) => {
      const r = .0026 + .0007 * sin(PI * v);
      return [.034 + .0027 * (i + v), -.308 + r * cos(2 * PI * u), r * sin(2 * PI * u), v === 0 ? steel : pearl];
    });
  }
  return [metal.mesh("XuyenVu_Mounts", .28, .37), cloth.mesh("XuyenVu_Silk", .01, .73)];
}

function scabbard() {
  const saya = new Surface();
  // A hollow shell down to the end fitting. The cutting edge stays inside the
  // bore even where the tip sweeps to one side of the common curve.
  saya.lathe([[.011, .018, .011, 0x353959],
    [1.008, .015, .009, 0x181b35]], 24, true, 32);
  saya.lathe([[1.008, .0126, .006, ink],
    [.001, .0165, .0094, ink]], 24, true, 32);
  saya.lathe([[.012, .018, .011, ink], [.011, .0188, .0117, silver], [.002, .0188, .0117, steel],
    [.001, .0183, .0114, silver], [.001, .0165, .0094, steel]], 32, true);
  saya.lathe([[1.005, .0148, .009, ink], [1.006, .0157, .0097, silver], [1.015, .0156, .0096, steel],
    [1.017, .014, .009, silver], [1.017, .0001, .0001, ink], [1.008, .0001, .0001, ink], [1.008, .015, .009, ink]], 32, true);
  return saya.mesh("XuyenVu_Saya", .19, .32);
}

export function xuyenVuSword() {
  const sword = new T.Group();
  sword.name = "XuyenVu";
  sword.add(blade(), ...hilt());
  for (const [name, x, y] of [
    ["Socket_Weapon_Base", 0, 0], ["Socket_Weapon_Tip", arc(1) - .0101, 1],
    ["Socket_Hand_R", 0, -.075], ["Socket_Hand_L", 0, -.235],
  ] as const) {
    const socket = new T.Object3D();
    socket.name = name;
    socket.position.set(x, y, 0);
    sword.add(socket);
  }
  return sword;
}

export function xuyenVu() {
  return { sword: xuyenVuSword(), saya: scabbard() };
}
