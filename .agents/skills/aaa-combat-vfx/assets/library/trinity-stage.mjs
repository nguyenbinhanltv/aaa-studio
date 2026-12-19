import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { random } from "../../../../../src/vfxlib/textures.mjs";
import {
  timeline,
  validate,
  pigment,
  ground,
  thunder,
} from "./trinity-art.mjs";
const S = T.MathUtils.smoothstep,
  V = T.Vector3;
export function champion(p) {
  const parts = [],
    dark = 0x181128,
    gold = 0xf4b956,
    white = 0xffecd5;
  const fire = p.style === "fire",
    ice = p.style === "ice";
  function place(geo, c, x, y, z, w, h, d, a = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.scale(w, h, d).rotateZ(a).translate(x, y, z);
    const v = new T.Color(c),
      arr = new T.BufferAttribute(
        new Float32Array(g.attributes.position.count * 3),
        3,
      );
    for (let j = 0; j < arr.count; j++) arr.setXYZ(j, v.r, v.g, v.b);
    g.setAttribute("color", arr);
    parts.push(g);
  }
  function shard(...args) {
    place(new T.OctahedronGeometry(), ...args);
  }
  function dress(c, x, y, z, w, h, d, a = 0) {
    place(new T.CylinderGeometry(0.31, 1, 1, 10), c, x, y, z, w, h, d, a);
  }
  dress(ice ? 0xcbdde7 : dark, 0, 0.79, 0, 0.61, 1.29, 0.41);
  dress(gold, 0, 0.19, 0, 0.628, 0.132, 0.427);
  shard(p.tint, 0, 0.92, 0.3, 0.205, 0.81, 0.158);
  shard(white, 0, 1.62, 0, 0.34, 0.52, 0.28);
  shard(dark, 0, 1.66, 0.15, 0.25, 0.44, 0.21);
  shard(gold, 0, 1.7, 0.32, 0.145, 0.26, 0.068);
  shard(p.accent, 0, 1.7, 0.39, 0.071, 0.15, 0.066);
  shard(gold, 0, 1.37, 0.25, 0.33, 0.105, 0.078);
  place(new T.IcosahedronGeometry(1, 1), dark, 0, 2.14, 0, 0.265, 0.335, 0.239);
  shard(white, 0, 2.14, 0.192, 0.225, 0.276, 0.1);
  shard(gold, 0, 2.36, 0.204, 0.081, 0.21, 0.09);
  for (let s of [-1, 1]) {
    shard(dark, s * 0.096, 2.12, 0.26, 0.078, 0.02, 0.023, s * 0.25);
    shard(
      ice ? white : dark,
      s * 0.29,
      1.93,
      -0.11,
      0.15,
      0.72,
      0.17,
      s * 0.23,
    );
    shard(gold, s * 0.34, 1.79, 0.02, 0.255, 0.139, 0.241, s * 0.26);
    shard(dark, s * 0.53, 1.57, 0, 0.154, 0.422, 0.168, s * 0.66);
    dress(p.tint, s * 0.803, 1.391, 0.055, 0.225, 0.54, 0.131, s * 1.35);
    shard(white, s * 1.135, 1.338, 0.07, 0.15, 0.057, 0.072, s * 0.08);
    shard(
      ice ? white : p.tint,
      s * 0.481,
      0.874,
      -0.09,
      0.202,
      0.88,
      0.212,
      s * 0.46,
    );
    shard(gold, s * 0.54, 0.894, 0.09, 0.037, 0.853, 0.04, s * 0.39);
    if (fire) {
      shard(gold, s * 0.236, 2.36, 0, 0.055, 0.44, 0.052, -s * 0.56);
      shard(p.tint, s * 0.38, 2.437, 0, 0.093, 0.278, 0.056, -s * 0.94);
    }
    if (ice)
      for (let i = 0; i < 3; i++)
        shard(
          i === 0 ? white : p.accent,
          s * (0.05 + i * 0.112),
          2.416,
          0,
          0.086,
          0.37 - i * 0.062,
          0.087,
          -s * i * 0.354,
        );
    if (!ice && !fire) {
      shard(gold, s * 0.34, 2.317, 0, 0.43, 0.055, 0.059, s * 0.31);
      shard(p.tint, s * 0.33, 2.407, 0, 0.19, 0.073, 0.086, s * 0.8);
    }
  }
  const g = mergeGeometries(parts);
  parts.forEach((o) => o.dispose());
  return new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.49,
      metalness: 0.25,
    }),
  );
}
function flourish(p, maps) {
  const root = new T.Group(),
    pieces = [];
  const add = (name, x, y, z, w, h, angle, side, rate) => {
    const g = new T.PlaneGeometry(w, h, 24, 8);
    if (name === "wing") g.translate(w * 0.49, h * 0.29, 0);
    if (name === "tail") g.translate(w * 0.49, -h * 0.29, 0);
    if (name === "petal") g.translate(0, h * 0.48, 0);
    if (name === "feather") g.translate(w * 0.45, h * 0.42, 0);
    const o = new T.Mesh(g, pigment(maps[name], p));
    o.position.set(x, y, z);
    root.add(o);
    pieces.push({ o, angle, side, rate, name });
  };
  for (let side of [-1, 1]) {
    if (p.style === "fire") {
      add("wing", side * 0.17, 1.77, -0.32, 3.3, 2.87, 0, side, 1);
      add("tail", side * 0.16, 1.65, -0.35, 2.69, 1.74, 0, side, -1);
      for (let i = 0; i < 4; i++)
        add(
          "flame",
          side * (1.23 + i * 0.49),
          0.34,
          -0.48,
          0.71,
          0.91 + i * 0.19,
          -0.21,
          side,
          i + 0.6,
        );
    } else if (p.style === "ice") {
      for (let i = 0; i < 5; i++)
        add(
          "petal",
          side * 0.07,
          0.24,
          -0.72 - i * 0.06,
          1.41 - i * 0.076,
          4.18 - 0.29 * i,
          -0.14 - i * 0.305,
          side,
          0.26 + i * 0.08,
        );
    } else {
      for (let i = 0; i < 5; i++)
        add(
          "feather",
          side * 0.12,
          1.55,
          -0.56,
          3.44 - i * 0.3,
          1.76 - i * 0.14,
          0.32 - i * 0.245,
          side,
          0.41 + i * 0.07,
        );
    }
  }
  for (let s of [-1, 1])
    for (let i = 0; i < 3; i++)
      add(
        "spark",
        s * (1.48 + i * 0.7),
        3.34 - i * 0.52,
        0.1,
        0.31,
        0.44,
        0,
        s,
        i + 1,
      );
  root.seek = (q) => {
    for (let { o, angle, side, rate, name } of pieces) {
      let open = q.open;
      if (name === "petal")
        open =
          (0.35 * S(q.t, 0, p.strike) +
            0.65 * S(q.age, -0.53 + rate * 0.76, 0.06 + rate * 0.52)) *
          q.fade;
      if (name === "feather")
        open =
          (0.33 * S(q.t, 0, p.strike) +
            0.67 * S(q.age, -0.34 + rate * 0.52, -0.16 + rate * 0.48)) *
          q.fade;
      const spread = open * p.spread,
        flame = name === "flame";
      o.rotation.z =
        side *
        (angle +
          0.055 * rate * Math.sin(q.t * 3) +
          (name === "petal" ? 0.98 : 0.4) * (1 - open));
      o.rotation.y = side * (1 - open) * 0.88;
      o.scale.set(
        side * spread,
        flame ? spread * (1 + 0.33 * Math.sin(rate * 6 + q.t * 8)) : spread,
        1,
      );
      o.material.uniforms.clock.value = q.t + rate;
      o.material.uniforms.alpha.value =
        open *
        (name === "wing" || name === "tail"
          ? 0.96
          : name === "spark"
            ? 0.68 + 0.32 * Math.sin(rate + q.t * 5)
            : 0.74);
      o.material.uniforms.flame.value = +flame;
    }
  };
  return root;
}
export function signature(data, kit) {
  const p = validate(data),
    rng = random(p.seed);
  const root = new T.Group(),
    actor = champion(p),
    wings = flourish(p, kit.maps),
    decal = ground(p),
    lamp = new T.PointLight(p.accent, 0, 7, 2);
  const bolt = p.style === "storm" ? thunder(p) : null;
  if (bolt) root.add(bolt);
  const sparks = new T.InstancedMesh(
    new T.OctahedronGeometry(),
    new T.MeshBasicMaterial({
      color: p.accent,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    196,
  );
  const pieces = new T.InstancedMesh(
    p.style === "ice"
      ? new T.OctahedronGeometry()
      : new T.DodecahedronGeometry(0.73),
    new T.MeshStandardMaterial({
      color: p.style === "ice" ? p.accent : 0x615671,
      flatShading: true,
    }),
    28,
  );
  const smoke = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshStandardMaterial({ color: 0x4b3647, flatShading: true }),
    22,
  );
  for (const o of [sparks, pieces, smoke]) o.frustumCulled = false;
  const seeds = Array.from({ length: 196 }, () => [
    rng() * 6.283,
    rng(),
    rng(),
    rng(),
  ]);
  root.add(actor, wings, decal, lamp, sparks, pieces, smoke);
  const tmp = new T.Object3D();
  function seek(
    t,
    {
      hit = false,
      camera,
      aspect = 1,
      locked = false,
      layers = [true, true, true, true, true],
    } = {},
  ) {
    const q = timeline(t, p, hit);
    actor.position.y = 0.18 * q.open;
    wings.visible = layers[0];
    wings.seek(q);
    if (bolt) {
      bolt.seek(q);
      bolt.visible = bolt.visible && layers[1];
    }
    decal.seek(q);
    decal.visible = decal.visible && layers[2];
    sparks.visible = layers[1];
    sparks.material.opacity = q.open;
    pieces.visible = layers[2] && q.hit && q.age < 1.42;
    smoke.visible = layers[1] && p.style === "fire" && q.hit && q.age < 1.32;
    const a = Math.max(0, q.age);
    for (let i = 0; i < 196; i++) {
      const [angle, b, c, d] = seeds[i],
        phase = (b + t * (0.25 + 0.36 * d)) % 1;
      let theta = angle + (p.style === "storm" ? 1.4 : 0.32) * t,
        r = 0.9 + 2.64 * c,
        s = (0.006 + 0.022 * d) * Math.sin(phase * Math.PI);
      tmp.position.set(
        r * Math.cos(theta),
        4.27 * phase,
        r * Math.sin(theta) * 0.58,
      );
      tmp.scale.set(s, s * (p.style === "storm" ? 6 : 2.4), s);
      tmp.rotation.set(
        0,
        0,
        p.style === "fire" ? 0.36 * Math.sin(t * 5 + angle) : angle,
      );
      tmp.updateMatrix();
      sparks.setMatrixAt(i, tmp.matrix);
      if (i < 28 && pieces.visible) {
        const f = Math.min(1, a / (0.56 + 0.58 * d)),
          ice = p.style === "ice";
        r = 0.87 + c + f * (0.72 + b);
        s = (0.07 + 0.14 * d) * S(a, 0, 0.11) * (1 - S(a, 0.74, 1.42));
        tmp.position.set(
          r * Math.cos(angle),
          ice ? s * 2.7 : 0.08 + 4 * f * (1 - f) * (0.25 + b),
          r * Math.sin(angle) * 0.64,
        );
        tmp.rotation.set(
          ice ? 0 : a * 5,
          angle,
          ice ? -0.42 * Math.cos(angle) : a * 6,
        );
        tmp.scale.set(s, s * (ice ? 4 : 1), s);
        tmp.updateMatrix();
        pieces.setMatrixAt(i, tmp.matrix);
      }
      if (i < 22 && smoke.visible) {
        r = 1.71 + b + a * 0.68;
        s = (0.14 + 0.22 * d) * S(a, 0.01, 0.28) * (1 - S(a, 0.46, 1.32));
        tmp.position.set(
          r * Math.cos(angle),
          0.12 + a * (0.31 + d),
          -0.6 - Math.abs(Math.sin(angle)),
        );
        tmp.scale.setScalar(s);
        tmp.rotation.set(0, angle, a);
        tmp.updateMatrix();
        smoke.setMatrixAt(i, tmp.matrix);
      }
    }
    for (let o of [sparks, pieces, smoke])
      if (o.visible) o.instanceMatrix.needsUpdate = true;
    lamp.visible = layers[3];
    lamp.position.set(Math.sin(t * 2) * 0.82, 1.88, 1.81);
    lamp.intensity = q.open * 3 + q.power * 5;
    if (camera) {
      const k = locked || !layers[4] ? 0 : q.view;
      camera.aspect = aspect;
      camera.fov = 36 - 3 * k;
      camera.position.set(
        -1.31 * k,
        3.16 - 0.83 * k,
        Math.max(8.35, 13.56 / aspect),
      );
      camera.lookAt(0, 2.04, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    }
    return q;
  }
  function dispose() {
    root.removeFromParent();
    root.traverse((o) => {
      if (o.isMesh) {
        o.material.dispose();
        o.geometry.dispose();
        if (o.isInstancedMesh) o.dispose();
      }
    });
  }
  return { root, seek, dispose };
}
