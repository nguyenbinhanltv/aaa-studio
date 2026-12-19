import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import * as T from "three";
import { random } from "./textures.mjs";
import {
  ink,
  crescent,
  sigil,
  curl,
  eclipse,
  shafts,
  manga,
} from "./eclipse-fx.mjs";
const smooth = T.MathUtils.smoothstep;
const gold = 0xffbe56;

// Jointed, faceless training mannequin. Independent pose samples for ghost bodies.
function sentinel(ghost) {
  const root = new T.Group();
  const materials = ghost
    ? []
    : [0x151126, 0x502243, gold, 0xded2a2, 0xb52027].map(
        (color) =>
          new T.MeshStandardMaterial({
            color,
            roughness: 0.56,
            metalness: 0.28,
            emissive: color,
            emissiveIntensity: 0.18,
          }),
      );
  const shade =
    ghost &&
    new T.MeshBasicMaterial({
      color: 0xff6433,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
  function part(parent, g, m, x, y, z) {
    const piece = new T.Mesh(g, ghost ? shade : materials[m]);
    piece.position.set(x, y, z);
    parent.add(piece);
    return piece;
  }
  function joint(parent, p, q, r, m = 0) {
    const axis = q.clone().sub(p);
    const bone = part(
      parent,
      new T.CylinderGeometry(r * 0.73, r, axis.length(), 6),
      m,
      0,
      0,
      0,
    );
    bone.position.lerpVectors(p, q, 0.5);
    bone.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      axis.normalize(),
    );
    return bone;
  }
  const v = (...x) => new T.Vector3(...x);
  for (const s of [-1, 1]) {
    const hip = v(0.13 * s, -0.36, 0),
      knee = v(0.39 * s, -0.83, 0.26 * s),
      heel = v(0.64 * s, -1.34, 0.13 * s);
    joint(root, hip, knee, 0.136);
    joint(root, knee, heel, 0.106, 1);
    part(
      root,
      new T.BoxGeometry(0.19, 0.12, 0.32),
      0,
      heel.x,
      -1.38,
      heel.z + 0.07,
    );
    part(
      root,
      new T.OctahedronGeometry(0.12),
      2,
      knee.x,
      knee.y,
      knee.z + 0.05,
    );
  }
  const upper = new T.Group();
  root.add(upper);
  part(
    upper,
    new T.CylinderGeometry(0.32, 0.16, 0.62, 7),
    0,
    0,
    -0.04,
    0,
  ).scale.z = 0.68;
  part(upper, new T.CylinderGeometry(0.204, 0.25, 0.09, 8), 2, 0, -0.31, 0);
  part(upper, new T.OctahedronGeometry(0.23), 0, 0, 0.52, 0).scale.y = 1.3;
  part(upper, new T.BoxGeometry(0.24, 0.024, 0.09), 2, 0, 0.55, 0.145);
  part(upper, new T.CylinderGeometry(0.16, 0.31, 0.14, 7), 4, 0, 0.32, 0);
  for (const s of [-1, 1]) {
    joint(upper, v(0.13 * s, 0.59, 0), v(0.25 * s, 0.94, -0.13), 0.046, 2);
    part(upper, new T.OctahedronGeometry(0.19), 1, 0.315 * s, 0.22, 0);
  }
  joint(upper, v(-0.31, 0.21, 0), v(-0.62, -0.06, 0), 0.095);
  joint(upper, v(-0.62, -0.06, 0), v(-0.96, 0.06, -0.13), 0.083, 2);
  const arm = new T.Group();
  arm.position.set(0.28, 0.2, 0.12);
  upper.add(arm);
  joint(arm, v(0, 0, 0), v(0.32, -0.15, 0), 0.095);
  joint(arm, v(0.32, -0.15, 0), v(0.67, 0, 0.04), 0.082, 1);
  joint(arm, v(0.68, -0.14, 0), v(0.68, 0.14, 0), 0.042, 2);
  joint(arm, v(0.68, 0, 0), v(1.94, 0, 0), 0.048, 3);
  const cape = part(
    upper,
    new T.ConeGeometry(0.63, 1.56, 7, 1, true),
    4,
    -0.37,
    -0.26,
    -0.38,
  );
  cape.material.side = T.DoubleSide;
  cape.rotation.z = -0.52;
  cape.scale.z = 0.32;
  const paint = ghost
    ? shade
    : new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.56,
        metalness: 0.28,
      });
  paint.side = T.DoubleSide;
  paint.forceSinglePass = true;
  for (const parent of [arm, upper, root]) {
    const list = parent.children.filter((c) => c.isMesh && c !== cape);
    const geometries = list.map((c) => {
      c.updateMatrix();
      const g = c.geometry.index
        ? c.geometry.toNonIndexed()
        : c.geometry.clone();
      g.applyMatrix4(c.matrix);
      g.deleteAttribute("uv");
      const colors = new T.BufferAttribute(
        new Float32Array(g.attributes.position.count * 3),
        3,
      );
      const rgb = c.material.color.toArray();
      for (let i = 0; i < colors.count; i++) colors.setXYZ(i, ...rgb);
      g.setAttribute("color", colors);
      c.geometry.dispose();
      parent.remove(c);
      return g;
    });
    parent.add(new T.Mesh(mergeGeometries(geometries), paint));
    geometries.forEach((g) => g.dispose());
  }
  materials.filter((m) => m !== cape.material).forEach((m) => m.dispose());
  return {
    root,
    blade(base, tip) {
      arm.localToWorld(base.set(0.69, 0, 0));
      arm.localToWorld(tip.set(1.94, 0, 0));
    },
    pose(t, alpha) {
      const f = smooth(t, 0.35, 0.78) * (1 - smooth(t, 1.5, 2.2));
      root.position.x = -1.22 + 1.02 * f;
      root.rotation.y = -0.85 + 0.66 * f;
      upper.rotation.z = 0.21 - 0.41 * f;
      arm.rotation.z =
        2.56 -
        2.22 * f -
        0.54 * smooth(t, 0.78, 1.3) * (1 - smooth(t, 1.5, 2.2));
      cape.rotation.z = -0.55 - 0.29 * Math.sin(f * 3.14);
      if (ghost) shade.opacity = alpha;
      root.visible = alpha > 0.002;
    },
  };
}

function lines(seed, ground) {
  const rng = random(seed),
    points = [];
  for (let i = 0; i < (ground ? 16 : 5); i++) {
    const a = rng() * Math.PI * 2,
      len = 0.6 + 1.6 * rng();
    let last = new T.Vector3();
    for (let j = 1; j <= 22; j++) {
      const u = j / 22,
        off = (rng() - 0.5) * 0.29 * Math.sin(Math.PI * u);
      const p = ground
        ? new T.Vector3(
            Math.cos(a) * u * len + off,
            0,
            Math.sin(a) * u * len - off,
          )
        : new T.Vector3(
            2.32 * u,
            Math.sin(Math.PI * u) * (i - 2) * 0.19 + off,
            off,
          );
      points.push(last, p);
      last = p;
    }
  }
  return new T.LineSegments(
    new T.BufferGeometry().setFromPoints(points),
    new T.LineBasicMaterial({
      color: ground ? 0xff721e : 0xffdb94,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
}

export function duel(tex) {
  const scene = new T.Scene(),
    map = ink(),
    actor = sentinel(false),
    ghosts = [sentinel(true), sentinel(true), sentinel(true)];
  const sky = eclipse(tex.field),
    light = shafts(tex.field),
    seal = sigil(),
    wind = curl(tex.field),
    slash = crescent(map),
    flash = manga();
  const beam = new T.Group(),
    bolt = lines(17, false),
    cracks = lines(63, true);
  const ground = new T.Mesh(
    new T.CircleGeometry(14, 96),
    new T.MeshBasicMaterial({ color: 0x190f24 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.46;
  cracks.position.y = -1.45;
  beam.add(bolt);
  beam.position.set(0.13, 0.31, 0.22);
  beam.rotation.z = 0.12;
  for (let i = 0; i < 2; i++) {
    const tube = new T.Mesh(
      new T.CylinderGeometry(i ? 0.065 : 0.014, i ? 0.092 : 0.015, 2.32, 8),
      new T.MeshBasicMaterial({
        color: i ? 0xff5522 : 0xffffff,
        transparent: true,
        opacity: i ? 0.34 : 1,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    tube.position.x = 1.16;
    tube.rotation.z = Math.PI / 2;
    beam.add(tube);
  }
  seal.position.set(0, 0.11, -1.7);
  slash.rotation.set(0.94, 0.04, 0.32);
  flash.scale.setScalar(0.82);
  const rocks = new T.InstancedMesh(
    new T.DodecahedronGeometry(0.1),
    new T.MeshStandardMaterial({ color: 0x462339, emissive: 0x330b01 }),
    52,
  );
  const dummy = new T.Object3D(),
    rng = random(432);
  const seeds = Array.from({ length: 52 }, () => [rng() * 6.28, rng(), rng()]);
  const sun = new T.DirectionalLight(0xffdaa1, 3.8);
  sun.position.set(3, 5, 4);
  scene.add(
    sun,
    new T.HemisphereLight(0xffd1cf, 0x734675, 1.3),
    sky,
    light,
    wind,
    seal,
    slash,
    actor.root,
    flash,
    beam,
    cracks,
    rocks,
    ground,
    ...ghosts.map((x) => x.root),
  );
  const base = new T.Vector3(),
    tip = new T.Vector3(),
    axis = new T.Vector3(1, 0, 0);
  const projected = new T.Vector3(),
    origin = new T.Vector2();
  function render(renderer, target, post, camera, t, mode, on) {
    const cancel = mode === "cancel" && t >= 0.61,
      age = t - 0.77,
      hit = mode === "hit" && on.hit.checked;
    const power =
      smooth(t, 0, 0.42) *
      (1 - smooth(t, 1.53, 2.18)) *
      (cancel ? 1 - smooth(t, 0.61, 0.93) : 1);
    const punch =
      hit && age >= 0 ? Math.exp(-age * 7) * (1 - smooth(age, 0.2, 0.42)) : 0;
    function effect(obj, gain) {
      obj.visible = gain > 0.001;
      const u = obj.material.uniforms;
      u.gain.value = gain;
      if (u.age) u.age.value = t;
    }
    effect(sky, on.post.checked ? power : 0);
    sky.visible = true;
    effect(light, on.post.checked ? power * 0.73 : 0);
    effect(seal, on.energy.checked ? power * 0.87 : 0);
    effect(wind, on.dust.checked ? power : 0);
    const cut =
      on.slash.checked && !cancel
        ? smooth(t, 0.37, 0.58) * (1 - smooth(t, 0.94, 1.37))
        : 0;
    effect(slash, cut);
    slash.material.uniforms.head.value =
      0.23 + 4.1 * (smooth(t, 0.4, 1.03) - smooth(0.77, 0.4, 1.03));
    effect(flash, punch * 1.48);
    beam.visible = cut > 0 && t > 0.63 && t < 1.04;
    beam.scale.x = smooth(t, 0.63, 0.765);
    beam.scale.y = 1 - smooth(t, 0.83, 1.04);
    bolt.rotation.x = Math.floor(t * 20) * 1.92;
    const phase = cancel ? 0.61 * (1 - smooth(t, 0.61, 1.04)) : t;
    actor.pose(0.77, 1);
    actor.blade(base, tip);
    flash.position.copy(tip);
    flash.position.z += 0.08;
    actor.pose(phase, 1);
    actor.blade(base, tip);
    beam.position.copy(base);
    beam.quaternion.setFromUnitVectors(axis, tip.sub(base).normalize());
    beam.scale.x *= 1.25 / 2.32;
    ghosts.forEach((g, i) =>
      g.pose(Math.max(0, phase - 0.084 * (i + 1)), cut * 0.048 * (3 - i)),
    );
    const life = hit ? smooth(age, 0, 0.09) * (1 - smooth(age, 0.4, 0.96)) : 0;
    cracks.visible = rocks.visible = life > 0;
    cracks.material.opacity = life;
    cracks.scale.setScalar(smooth(age, 0, 0.3));
    if (rocks.visible) {
      seeds.forEach(([a, b, c], i) => {
        const r = 0.4 + smooth(age, 0, 0.72) * (1.92 * b + 0.48);
        dummy.position.set(
          r * Math.cos(a),
          -1.43 + Math.max(0, age * (4 + 5 * c) - 10 * age * age),
          r * Math.sin(a),
        );
        dummy.rotation.set(a, age * 7, b * 8);
        dummy.scale.setScalar((0.3 + b) * life);
        dummy.updateMatrix();
        rocks.setMatrixAt(i, dummy.matrix);
      });
      rocks.instanceMatrix.needsUpdate = true;
      rocks.frustumCulled = false;
    }
    const z = camera.position.z;
    camera.position.z =
      z * 1.14 * (1 - (on.post.checked ? 0.065 * power + 0.03 * punch : 0));
    renderer.info.reset();
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    projected.copy(flash.position).project(camera);
    origin.set(projected.x * 0.5 + 0.5, projected.y * 0.5 + 0.5);
    post.render(renderer, target, 0, hit && on.post.checked ? age : -1, origin);
    camera.position.z = z;
    camera.updateMatrixWorld();
  }
  return {
    render,
    dispose() {
      const owned = new Set([map]);
      scene.traverse((o) => {
        if (o.geometry) owned.add(o.geometry);
        if (o.material) owned.add(o.material);
        if (o.isInstancedMesh) owned.add(o);
      });
      owned.forEach((o) => o.dispose());
      scene.clear();
    },
  };
}
