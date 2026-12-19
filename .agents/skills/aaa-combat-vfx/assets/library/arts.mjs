import * as T from "three";
import {
  V,
  S,
  tau,
  stroke,
  instances,
  put,
  swordFleet,
  disk,
  motes,
} from "./arts-primitives.mjs";
import { sigil } from "../../../../../src/vfxlib/eclipse-fx.mjs";
import { impact } from "../../../../../src/vfxlib/impact.mjs";
import { random } from "../../../../../src/vfxlib/textures.mjs";

// Vietnamese label, accent, contact in seconds, duration, inspection time
export const packs = [
  [
    "Kiếm thuật",
    {
      cut: ["Nguyệt trảm", 0x38cbff, 0.72, 1.55, 0.76],
      cross: ["Song nhận", 0xff6836, 0.91, 1.75, 0.86],
    },
  ],
  [
    "Huyết thực",
    {
      blood: ["Xích huyết", 0xff173c, 1.48, 2.9, 1.28],
      crown: ["Vương miện đỏ", 0xff4522, 1.66, 3.1, 1.42],
    },
  ],
  [
    "Phi kiếm",
    {
      fan: ["Kiếm trận", 0x30ffd2, 1.24, 2.4, 0.86],
      rain: ["Thiên kiếm", 0x66aaff, 1.56, 2.8, 1.34],
    },
  ],
  [
    "Nguyên tố",
    {
      fire: ["Hỏa long", 0xff560b, 1.25, 2.6, 1.06],
      ice: ["Băng tinh", 0x5cdfff, 1.18, 2.4, 1.34],
      bolt: ["Lôi kích", 0xaf52ff, 0.82, 1.7, 0.86],
      wind: ["Phong cuốn", 0x3bffab, 1.21, 2.5, 1.08],
    },
  ],
  [
    "Trọng lực",
    {
      void: ["Chân trời đen", 0xa454ff, 1.49, 3, 1.26],
      rift: ["Khe không gian", 0x398fff, 1.22, 2.5, 1.03],
    },
  ],
  [
    "Tuyệt kỹ",
    {
      dawn: ["Nhật luân", 0xff9a26, 2.44, 4.3, 2.28],
      fall: ["Thiên phạt", 0xbf7aff, 2.65, 4.6, 2.55],
    },
  ],
];
export const spells = Object.assign({}, ...packs.map((p) => p[1]));

// Shared spatial effects. All trajectories are functions of absolute seconds.
export function cast(id, tex) {
  const [, color, contact, duration] = spells[id];
  const group = new T.Group(),
    body = new T.Group();
  const add = (o) => {
    body.add(o);
    return o;
  };
  const rng = random(377),
    P = V(),
    D = V(),
    Q = V(),
    O = V();
  const dust = add(motes(530, color)),
    strike = impact(tex, color);
  group.add(body, strike.mesh);
  const hero = id === "fall" || id === "dawn";
  const seal = add(sigil(new T.Color(color)));
  seal.rotation.x = -Math.PI / 2;
  seal.position.y = -1.36;
  seal.material.uniforms.gain.value = id === "cut" || id === "cross" ? 0 : 0.47;

  const focus = V(0, -0.92, 0);
  const traces = (n, detail = 72, ink = false) =>
    Array.from({ length: n }, (_, i) =>
      add(stroke(i % 4 === 3 ? 0xffdaa0 : color, detail, ink)),
    );
  let pose;
  if (id === "cut" || id === "cross") {
    const cuts = traces(id === "cut" ? 3 : 6, 112, true);
    const fleet = add(swordFleet(id === "cut" ? 1 : 2, color));
    focus.set(1.95, 0.18, 0);
    pose = (t) => {
      cuts.forEach((m, i) => {
        const k = i % 3,
          s = i < 3 ? 1 : -1;
        const u = S(t - k * 0.016 - (i >= 3 ? 0.12 : 0), 0.14, 0.95),
          head = -2.98 + u * 3.44;
        m.rotation.set(0.56 * s, 0.17, s * 0.59);
        const rad = 2.38 + k * 0.15;
        m.trace(
          (x, p, l, r) => {
            const a = head - (0.2 + 2.84 * u) * (1 - x),
              w = Math.sin(x * Math.PI) ** 0.65 * (k === 0 ? 0.56 : 0.068),
              z = 0.52 * Math.cos(2 * a);
            p.setXYZ(l, rad * Math.cos(a), rad * Math.sin(a), z);
            p.setXYZ(
              r,
              (rad - w) * Math.cos(a),
              (rad - w) * Math.sin(a),
              z + 0.2 * w,
            );
          },
          (k === 0 ? 1 : 0.66) * (1 - S(t, 1, 1.38)),
        );
        if (k === 0) {
          P.set(
            rad * Math.cos(head),
            rad * Math.sin(head),
            0.52 * Math.cos(2 * head),
          ).applyEuler(m.rotation);
          D.set(Math.cos(head), Math.sin(head), 0).applyEuler(m.rotation);
          fleet.place(i / 3, P, D, 1.1);
          if (i === cuts.length - 3) focus.copy(P);
        }
      });
    };
  } else if (id === "fan" || id === "rain") {
    const fan = id === "fan",
      n = fan ? 11 : 18,
      blades = add(swordFleet(n, color)),
      paths = traces(n, 40);
    const curves = paths.map((_, i) => {
      const a = (i / (n - 1) - 0.5) * 3.55;
      const x = fan ? Math.sin(a) * 3 : ((i % 6) - 2.5) * 0.86;
      const y = fan ? Math.cos(a) * 2.4 + 0.05 : 3 + (i % 3) * 0.48;
      const z = fan ? -1.1 + (i % 3) * 0.36 : (Math.floor(i / 6) - 1) * 1.4;
      return new T.CatmullRomCurve3([
        V(x * 0.52, y * 0.45, -3),
        V(x, y, z),
        V(x * 0.72, y * 0.53, z + 0.5),
        fan ? focus.clone() : V(x * 0.78, -1.27, z + 0.8),
      ]);
    });
    // Cache arc-length samples once. No per-frame path solving.
    const table = curves.map((c) => c.getSpacedPoints(128));
    if (!fan) focus.copy(table[n - 1][128]);
    pose = (t) => {
      paths.forEach((m, i) => {
        const end = fan ? contact : contact - 0.43 + (0.43 * i) / (n - 1);
        const u =
          0.42 * S(t, 0, 0.58) + 0.58 * S(t, fan ? 0.87 : end - 0.51, end);
        const at = (v, out) => {
          let k = T.MathUtils.clamp(v * 128, 0, 127.9999),
            j = Math.floor(k);
          return out.lerpVectors(table[i][j], table[i][j + 1], k - j);
        };
        at(u, P);
        D.subVectors(at(u + 0.01, Q), at(u - 0.01, O));
        if (fan) D.subVectors(focus, P).normalize();
        if (fan && u >= 0.999) D.subVectors(focus, table[i][123]);
        const size = (fan ? 0.86 : 0.67) * (1 - S(t, end + 0.14, end + 0.58));
        blades.place(i, P, D, size);
        m.trace((x, p, l, r) => {
          at(u - 0.34 * (1 - x), Q);
          const w = 0.056 * x * size;
          p.setXYZ(l, Q.x - w, Q.y, Q.z);
          p.setXYZ(r, Q.x + w, Q.y, Q.z);
        }, 1.5 * size);
      });
    };
  } else if (id === "fire" || id === "wind") {
    const fire = id === "fire",
      jets = traces(fire ? 17 : 9, 72, true);
    pose = (t) =>
      jets.forEach((m, i) => {
        m.trace(
          (x, p, l, r) => {
            const a = i * 2.4 + x * (fire ? 3.1 : 6.5) + t * (fire ? 3 : -4);
            const u = fire ? (i % 7) * 0.13 : 1;
            const y = -1.3 + x * (fire ? 1.6 + u * 2.7 : 3.4);
            const rad =
              (fire ? 1.47 * (1 - x) + 0.15 : 0.41 + 1.85 * x) +
              0.32 * Math.sin(i * 7 + x * 4);
            const w = (fire ? 0.45 : 0.17) * Math.sin(Math.PI * x);
            const jitter = fire ? 0.11 * Math.sin(x * 16 + i + t * 8) : 0;
            p.setXYZ(l, Math.cos(a) * rad + jitter, y, Math.sin(a) * rad);
            p.setXYZ(
              r,
              Math.cos(a) * (rad + w) + jitter,
              y + w,
              Math.sin(a) * (rad + w),
            );
          },
          fire ? 0.23 : 0.65,
        );
      });
  } else if (id === "ice") {
    const shards = add(instances(new T.OctahedronGeometry(1), 37, color));
    const normal = shards.geometry.attributes.normal;
    const colors = [];
    for (let i = 0; i < normal.count; i++) {
      const f = 0.45 + 0.34 * normal.getX(i) + 0.25 * normal.getY(i);
      colors.push(f, f, f);
    }
    shards.geometry.setAttribute(
      "color",
      new T.Float32BufferAttribute(colors, 3),
    );
    shards.material.vertexColors = true;
    const lines = traces(6, 38);
    pose = (t) => {
      for (let i = 0; i < 37; i++) {
        const row = Math.floor(i / 6),
          a = ((i % 6) * tau) / 6,
          rad = i === 36 ? 0 : 0.35 + row * 0.35;
        const len =
          (i === 36 ? 1.95 : 0.3 + (5 - row) * 0.13) *
          S(t, 0.35 + rad * 0.2, 0.85 + rad * 0.2);
        P.set(rad * Math.cos(a), -1.38 + len * 0.86, rad * Math.sin(a));
        D.set(0.32 * P.x, 1, 0.32 * P.z);
        put(shards, i, P, D, 0.24 * len, len, i);
      }
      lines.forEach((m, i) => {
        m.rotation.y = (i * tau) / 6;
        m.trace(
          (x, p, l, r) => {
            const y = 2.2 - 3.3 * x;
            p.setXYZ(l, x * 2.5, y, 0);
            p.setXYZ(r, x * 2.5 + 0.04, y, 0.04);
          },
          S(t, 0.5, 1),
        );
      });
    };
  } else if (id === "bolt") {
    const arcs = traces(10, 64);
    pose = (t) =>
      arcs.forEach((m, i) => {
        const k = Math.floor(t * 16);
        const point = (x, p, j, w) => {
          const d = Math.sin(x * Math.PI),
            a = i * 2.4;
          const jitter =
            0.105 * Math.sin(201 * x + 8 * k + i) +
            0.12 * Math.cos(31 * x + i + 3 * k);
          p.setXYZ(
            j,
            d * (Math.cos(a) * 1.55 + jitter) + w,
            3.85 - 4.77 * x,
            d * (Math.sin(a) + jitter),
          );
        };
        m.trace(
          (x, p, l, r) => {
            point(x, p, l, -0.025);
            point(x, p, r, 0.025);
          },
          (0.5 + 0.5 * Math.sin(i + 8 * k)) * S(t, 0.18, 0.7) * 2,
        );
      });
  } else {
    const gravity = id === "void" || id === "rift",
      bloody = id === "blood" || id === "crown";
    const hole = add(disk(tex.field, color, gravity));
    hole.position.set(0, 0.38, -1.1);
    dust.material.uniforms.signDir.value = -1;
    const arcs = traces(gravity ? 8 : 4, 96, true);
    const links = bloody
      ? add(instances(new T.TorusGeometry(0.094, 0.019, 5, 16), 108, 0xff9f47))
      : null;
    const fleet = id === "crown" || hero ? add(swordFleet(13, color)) : null;
    const giant = id === "fall" ? add(swordFleet(1, 0xbc9dff)) : null;
    const beam = hero
      ? add(
          new T.Mesh(
            new T.CylinderGeometry(0.19, 0.36, 9, 24),
            new T.MeshBasicMaterial({
              color,
              transparent: true,
              blending: T.AdditiveBlending,
              depthWrite: false,
            }),
          ),
        )
      : null;
    if (beam) beam.position.y = 3.5;
    const halo = add(sigil(new T.Color(bloody ? 0xffbd53 : color)));
    halo.position.set(0, 0.4, -1.25);
    focus.set(0, 0.32, 0);
    pose = (t) => {
      const inward = S(t, 0, contact);
      const surge = 1 - S(t, contact, contact + 0.56);
      hole.material.uniforms.t.value = t;
      hole.scale
        .set(id === "rift" ? 0.32 : 1, id === "rift" ? 1.56 : 1, 1)
        .multiplyScalar(0.48 + 0.61 * inward);
      hole.rotation.z = id === "rift" ? -0.47 : 0.1;
      halo.material.uniforms.age.value = -t;
      halo.material.uniforms.gain.value = 0.86;
      halo.rotation.z = 0.25 * t;
      arcs.forEach((m, i) => {
        m.rotation.set(
          gravity ? 1.24 + i * 0.062 : 0.45 + i * 0.59,
          gravity ? 0.07 * i : 0.28,
          i % 2 ? 0.19 : -0.19,
        );
        m.position.y = 0.3;
        m.trace((x, p, l, r) => {
          const a = x * 4.93 + i * 1.93 + t * 1.62;
          const rad = gravity
            ? 1.1 + 1.86 * (1 - x)
            : 1.82 + 0.34 * Math.sin(2 * a + i);
          const w = (i % 2 ? 0.26 : 0.098) * Math.sin(x * Math.PI);
          p.setXYZ(l, rad * Math.cos(a), rad * Math.sin(a), 0);
          p.setXYZ(r, (rad - w) * Math.cos(a), (rad - w) * Math.sin(a), 0);
        }, 0.86);
      });
      if (links)
        for (let i = 0; i < 108; i++) {
          const a =
              (i % 36) * 0.128 + (Math.floor(i / 36) * tau) / 3 + t * 0.72,
            r = 1.25 + 0.045 * (i % 36);
          P.set(
            Math.cos(a) * r,
            0.29 + Math.sin(a) * r * 0.57,
            Math.sin(a) * r * 0.73,
          );
          D.set(-Math.sin(a), 0.57 * Math.cos(a), 0.73 * Math.cos(a));
          put(links, i, P, D, 1, 1.65, ((i % 2) * Math.PI) / 2);
        }
      if (fleet)
        for (let i = 0; i < 13; i++) {
          const a = (i / 12 - 0.5) * 4.2;
          const r = hero ? 2.01 * (1 - S(t, contact - 0.48, contact)) : 1.23;
          P.set(Math.sin(a) * r, 0.17 + Math.cos(a) * r, -0.18);
          D.set(Math.sin(a), Math.cos(a), 0).multiplyScalar(hero ? -1 : 1);
          if (id === "fall") {
            P.set(
              (i - 6) * 0.42,
              0.06 +
                0.14 * Math.abs(i - 6) -
                2.1 * S(t, contact - 0.28, contact),
              -0.47,
            );
            D.set(0, -1, 0);
          }
          fleet.place(i, P, D, hero ? 0.85 * surge : 0.98);
        }
      if (giant) {
        const landing = S(t, contact - 0.45, contact);
        giant.place(
          0,
          P.set(0, 0.06 - 1.39 * landing, 0.84),
          D.set(0, -1, 0),
          1.85,
        );
        hole.scale.set(1.58, 0.31, 1);
        hole.rotation.z = 0;
        halo.rotation.x = 1.33;
        halo.position.set(0, -1.1, 0);
        focus.set(0, -1.3, 0.84);
        arcs.forEach((m, i) => {
          m.rotation.set(1.42, 0.04 * i, 0);
          m.position.y = -0.97 + i * 0.28;
        });
      }
      if (beam) {
        const width = S(t, contact - 0.08, contact) * surge;
        beam.scale.set(width, 1, width);
        beam.material.opacity = 0.78 * width;
      }
    };
  }
  let disposed = false;
  function seek(t, { confirmed = false, cancelAt = Infinity } = {}) {
    if (disposed || !Number.isFinite(t)) throw Error("Invalid cast seek");
    const active = t > 0 && t < duration && t < cancelAt;
    group.visible = active;
    if (!active) return 0;
    const fade = S(t, 0, 0.33) * (1 - S(t, duration - 0.62, duration));
    body.scale.setScalar(fade);
    dust.material.uniforms.t.value = t;
    seal.material.uniforms.age.value = t;
    pose(t);
    if (confirmed && t >= contact && id.match(/^(cut|cross)$/)) {
      pose(contact);
      strike.mesh.position.copy(focus);
      pose(t);
    } else strike.mesh.position.copy(focus);
    strike.seek(t - contact, confirmed);
    return hero
      ? fade *
          (0.36 +
            0.64 *
              S(t, contact - 0.43, contact) *
              (1 - S(t, contact, contact + 0.55)))
      : 0;
  }
  group.visible = false;
  return {
    group,
    duration,
    contact,
    seek,
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      group.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
        if (o.isInstancedMesh) o.dispose();
      });
      group.clear();
    },
  };
}
