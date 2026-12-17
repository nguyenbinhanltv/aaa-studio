import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  flowMap,
  createPool,
  phase,
  trace,
  impact,
  refraction,
  recordSockets,
} from "./koi-runtime.mjs";
const V = T.Vector3,
  S = T.MathUtils.smoothstep;
export function koi() {
  const verts = [],
    colors = [],
    indices = [],
    boneIdx = [],
    weights = [];
  function point(x, y, z, c) {
    const k = verts.length / 3,
      f = T.MathUtils.clamp((1.25 - x) / 0.48, 0, 5.999),
      i = Math.floor(f);
    verts.push(x, y, z);
    colors.push(...new T.Color(c).toArray());
    boneIdx.push(i, i + 1, 0, 0);
    weights.push(1 - (f - i), f - i, 0, 0);
    return k;
  }
  const rings = 36,
    sides = 16;
  for (let i = 0; i <= rings; i++) {
    let u = i / rings,
      x = 1.25 - u * 2.3,
      w = 0.52 * Math.sin(Math.PI * u ** 0.68) ** 0.68 * (1 - 0.38 * u) + 0.028;
    for (let j = 0; j < sides; j++) {
      let a = (j * 6.283185) / sides,
        y = w * Math.cos(a);
      const red =
        (u < 0.25 && y > -0.02) ||
        (u > 0.29 && u < 0.47 && y > -0.23 + 0.14 * Math.sin(9 * a)) ||
        (u > 0.6 && u < 0.72 && y > -0.08);
      const k = point(
        x,
        y,
        w * 0.81 * Math.sin(a),
        red ? 0xff4216 : y < -0.17 ? 0xf8c773 : 0xfff2cb,
      );
      if (i < rings) {
        let b = i * sides + ((j + 1) % sides);
        indices.push(k, b, k + sides, b, b + sides, k + sides);
      }
    }
  }
  function fin(coords, c) {
    const a = coords.map((p) => point(...p, c));
    for (let i = 1; i < a.length - 1; i++) indices.push(a[0], a[i], a[i + 1]);
  }
  for (let s of [-1, 1]) {
    fin(
      [
        [-0.81, 0.04, 0],
        [-1.26, s * 0.39, 0],
        [-1.96, s * 0.62, 0],
        [-1.56, s * 0.14, 0],
        [-1.15, 0, 0],
      ],
      0xff7627,
    );
    fin(
      [
        [-0.97, 0.015, 0.01],
        [-1.51, s * 0.31, 0.02],
        [-1.91, s * 0.6, 0.02],
        [-1.41, s * 0.2, 0.02],
      ],
      0xffe292,
    );
    fin(
      [
        [0.63, 0, s * 0.26],
        [0.22, -0.29, s * 0.57],
        [-0.42, -0.48, s * 0.83],
        [-0.18, -0.12, s * 0.54],
      ],
      0xffad49,
    );
    fin(
      [
        [0.32, 0.06, s * 0.3],
        [-0.12, 0.28, s * 0.49],
        [-0.6, 0.28, s * 0.42],
        [-0.12, 0, s * 0.26],
      ],
      0xffdb82,
    );
  }
  fin(
    [
      [0.61, 0.36, 0],
      [-0.07, 0.66, 0],
      [-0.53, 0.49, 0],
      [-0.86, 0.19, 0],
    ],
    0xff8b2c,
  );
  const g = new T.BufferGeometry();
  for (let [key, array, size] of [
    ["position", verts, 3],
    ["color", colors, 3],
    ["skinWeight", weights, 4],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(array, size));
  g.setAttribute("skinIndex", new T.Uint16BufferAttribute(boneIdx, 4));
  g.setIndex(indices);
  g.computeVertexNormals();
  const fish = new T.SkinnedMesh(
    g,
    new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      flatShading: true,
      emissive: 0x632408,
      emissiveIntensity: 0.45,
    }),
  );
  const bones = Array.from({ length: 7 }, () => new T.Bone());
  bones[0].position.x = 1.25;
  fish.add(bones[0]);
  for (let i = 1; i < 7; i++) {
    bones[i].position.x = -0.48;
    bones[i - 1].add(bones[i]);
  }
  fish.bind(new T.Skeleton(bones));
  fish.frustumCulled = false;
  for (let s of [-1, 1]) {
    const eye = new T.Mesh(
      new T.SphereGeometry(0.066, 12, 8),
      new T.MeshBasicMaterial({ color: 0x2c1721 }),
    );
    eye.position.set(-0.29, 0.047, s * 0.329);
    bones[0].add(eye);
    const glint = new T.Mesh(
      new T.SphereGeometry(0.022, 8, 6),
      new T.MeshBasicMaterial({ color: 0xffe597 }),
    );
    glint.position.set(-0.274, 0.066, s * 0.389);
    bones[0].add(glint);
    const path = new T.CatmullRomCurve3([
      new V(-0.025, -0.03, s * 0.05),
      new V(0.16, -0.18, s * 0.22),
      new V(-0.24, -0.39, s * 0.31),
      new V(-0.61, -0.29, s * 0.46),
    ]);
    bones[0].add(
      new T.Mesh(
        new T.TubeGeometry(path, 18, 0.011, 5, false),
        new T.MeshBasicMaterial({ color: 0xffc071 }),
      ),
    );
  }
  fish.seek = (q) => {
    let t = q.t;
    fish.visible = q.spirit > 0.001;
    fish.scale.setScalar(0.89 * q.spirit);
    fish.position.set(
      -2.3 + 3.36 * S(t, 0, 1.57),
      3.16 + 0.24 * Math.sin(3.2 * t),
      -0.7 - 0.6 * Math.cos(4 * t),
    );
    fish.rotation.z = 0.15 * Math.cos(3.2 * t);
    fish.rotation.y = 0.23 * Math.sin(3 * t);
    bones.forEach((b, i) => {
      b.rotation.y = (0.11 * Math.sin(7 * t - 0.86 * i) * i) / 3;
      b.rotation.z = (0.137 * Math.cos(7 * t - 0.95 * i) * i) / 4;
    });
  };
  return fish;
}
function duelist() {
  const root = new T.Group(),
    parts = [],
    pivot = new T.Group(),
    base = new T.Object3D(),
    tip = new T.Object3D();
  function part(geo, c, x, y, z, w, h, d, a = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.scale(w, h, d).rotateZ(a).translate(x, y, z);
    let col = new T.Color(c),
      arr = new T.BufferAttribute(
        new Float32Array(3 * g.attributes.position.count),
        3,
      );
    for (let i = 0; i < arr.count; i++) arr.setXYZ(i, col.r, col.g, col.b);
    g.setAttribute("color", arr);
    parts.push(g);
  }
  function shard(...v) {
    part(new T.OctahedronGeometry(), ...v);
  }
  const ink = 0x171931,
    gold = 0xffbe57,
    red = 0xc52827,
    white = 0xffeed2;
  part(
    new T.CylinderGeometry(0.18, 0.56, 0.95, 9),
    ink,
    0,
    0.78,
    0,
    1,
    1,
    0.71,
  );
  part(
    new T.CylinderGeometry(0.53, 0.59, 0.061, 9),
    gold,
    0,
    0.31,
    0,
    1,
    1,
    0.71,
  );
  shard(white, 0, 1.32, 0, 0.35, 0.49, 0.26);
  shard(red, 0, 1.18, 0.22, 0.35, 0.13, 0.081);
  shard(ink, 0, 1.78, 0, 0.26, 0.34, 0.21);
  shard(white, 0, 1.79, 0.15, 0.205, 0.251, 0.094);
  part(new T.ConeGeometry(0.54, 0.34, 12), ink, 0, 2.1, 0, 1, 1, 1);
  part(
    new T.CylinderGeometry(0.536, 0.567, 0.032, 12),
    gold,
    0,
    1.925,
    0,
    1,
    1,
    1,
  );
  for (let s of [-1, 1]) {
    shard(ink, s * 0.08, 1.79, 0.213, 0.085, 0.022, 0.02, s * 0.14);
    shard(ink, s * 0.28, 0.31, 0, 0.158, 0.49, 0.16, s * 0.52);
    shard(gold, s * 0.49, 0.058, 0, 0.207, 0.076, 0.131);
    shard(red, s * 0.395, 0.869, -0.1, 0.125, 0.61, 0.153, s * 0.67);
    shard(gold, 0.26 * s, 1.48, 0, 0.194, 0.086, 0.194, s * 0.31);
  }
  shard(ink, -0.49, 1.27, 0, 0.162, 0.461, 0.132, -1);
  shard(red, -0.83, 1.604, -0.21, 0.99, 0.093, 0.09, 0.07);
  shard(red, -1.03, 1.391, -0.22, 1.1, 0.077, 0.074, 0.219);
  const body = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshStandardMaterial({
      flatShading: true,
      vertexColors: true,
      roughness: 0.53,
    }),
  );
  parts.forEach((g) => g.dispose());
  root.add(body, pivot);
  pivot.position.set(0.23, 1.41, 0.28);
  pivot.name = "arm";
  function blade(c, x, w, h, z) {
    const o = new T.Mesh(
      new T.OctahedronGeometry(),
      new T.MeshStandardMaterial({ color: c, flatShading: true }),
    );
    o.scale.set(w, h, 0.067);
    o.position.set(x, 0, z);
    pivot.add(o);
    return o;
  }
  blade(ink, 0.28, 0.394, 0.145, 0);
  blade(gold, 0.61, 0.089, 0.254, 0);
  const sword = blade(white, 1.85, 1.22, 0.082, 0);
  base.position.x = 1.59;
  tip.position.x = 3.07;
  pivot.add(base, tip);
  const clip = new T.AnimationClip("Tide", 2.4, [
    new T.NumberKeyframeTrack(
      "arm.rotation[z]",
      [0, 0.48, 0.54, 0.68, 0.82, 0.96, 1.06, 1.29, 1.93, 2.4],
      [1.27, 2.83, 2.82, 2.53, 1.63, 0.51, -0.23, -0.23, 0.55, 1.27],
    ),
    new T.NumberKeyframeTrack(
      ".position[x]",
      [0, 0.54, 0.8, 1.06, 1.58, 2.4],
      [-1.37, -1.37, -1.01, -0.76, -0.76, -1.37],
    ),
  ]);
  const mixer = new T.AnimationMixer(root),
    action = mixer.clipAction(clip);
  action.setLoop(T.LoopOnce, 1);
  action.clampWhenFinished = true;
  action.play();
  const sample = recordSockets(mixer, root, base, tip, 2.4, 200);
  function seek(q, p, transform) {
    action.paused = false;
    action.enabled = true;
    mixer.setTime(q.pose);
    if (q.cancelled) {
      const release = S(q.t, 0.86, 1.52);
      pivot.rotation.z = T.MathUtils.lerp(pivot.rotation.z, 1.27, release);
      root.position.x = T.MathUtils.lerp(root.position.x, -1.37, release);
    }
    const k = transform ? q.spirit : 0;
    body.material.emissive.set(p.tint);
    body.material.emissiveIntensity = k * 0.13;
    sword.material.emissive.set(p.edge);
    sword.material.emissiveIntensity = 1.3 * k;
  }
  return {
    root,
    seek,
    sample,
    stop() {
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
    },
  };
}
export function disposeTree(root) {
  root.removeFromParent();
  root.traverse((o) => {
    if (o.isMesh) {
      o.geometry.dispose();
      o.material.dispose();
      if (o.isInstancedMesh) o.dispose();
      if (o.isSkinnedMesh) o.skeleton.dispose();
    }
  });
}
export function tide(map = flowMap()) {
  const root = new T.Group(),
    hero = duelist(),
    fish = koi(),
    trail = trace(map, hero.sample),
    distort = refraction();
  const pool = createPool(
    3,
    () => {
      const o = impact();
      o.visible = false;
      root.add(o);
      return o;
    },
    (o) => {
      o.visible = false;
    },
    disposeTree,
  );
  const origin = new V();
  hero.sample(1.06, new V(), origin);
  root.add(hero.root, fish, trail);
  let lease = null;
  function seek(
    seconds,
    p,
    {
      mode = "miss",
      camera,
      aspect = 1,
      layers = [true, true, true, true, true, true],
    } = {},
  ) {
    const q = phase(T.MathUtils.clamp(seconds, 0, 2.4), mode);
    hero.seek(q, p, layers[5]);
    fish.seek(q);
    fish.visible = fish.visible && layers[4];
    trail.seek(q, p);
    trail.visible = trail.visible && layers[0];
    if (q.hit && q.age < 0.72 && layers[1]) {
      lease ??= pool.acquire();
      lease?.value.seek(q.age, origin, p);
    } else {
      lease?.release();
      lease = null;
    }
    if (camera) {
      let k = layers[3] ? q.spirit * (1 - S(q.t, 0.82, 1.36)) : 0;
      camera.fov = 36 - 4 * k;
      camera.aspect = aspect;
      camera.position.set(
        -1.15 * k,
        2.44 - 0.53 * k,
        Math.max(9.15, 13.25 / aspect),
      );
      camera.lookAt(0, 1.94, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      distort.seek(q, camera, origin, layers[2] ? p.force : 0);
    } else distort.enabled = false;
    return { ...q, active: pool.used };
  }
  return {
    root,
    seek,
    map,
    distort,
    origin,
    dispose() {
      pool.dispose();
      hero.stop();
      disposeTree(root);
      map.dispose();
      distort.dispose();
    },
  };
}
