import * as T from "three";
import {
  auraMaterial,
  fracture,
  grade,
  mantle,
  cue,
  palettes,
} from "./bloom.mjs";
import { random } from "../../../../../src/vfxlib/textures.mjs";
export function regalia(map) {
  const group = new T.Group(),
    actor = new T.Group(),
    shells = new T.Group(),
    aura = auraMaterial(),
    wings = mantle(map),
    stones = fracture(),
    pass = grade();
  aura.side = T.FrontSide;
  group.add(actor, wings, stones);
  actor.add(shells);
  const gold = 0xffc779,
    ink = 0x292240,
    white = 0xffecd6;
  function part(geo, color, x, y, z, w, h, d, angle = 0) {
    const o = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({
        color,
        flatShading: true,
        roughness: 0.52,
        metalness: color === gold ? 0.44 : 0.08,
      }),
    );
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    o.rotation.z = angle;
    const s = new T.Mesh(geo, aura);
    s.position.copy(o.position);
    s.rotation.copy(o.rotation);
    s.scale.copy(o.scale);
    actor.add(o);
    shells.add(s);
    return o;
  }
  const gem = new T.OctahedronGeometry(),
    ball = new T.SphereGeometry(1, 16, 12),
    coat = new T.CylinderGeometry(0.36, 1, 1, 10);
  part(coat, ink, 0, 0.89, 0, 0.53, 1.43, 0.36);
  part(coat, gold, 0, 0.21, 0, 0.54, 0.11, 0.38);
  part(gem, white, 0, 1.04, 0.29, 0.2, 0.84, 0.12);
  part(gem, ink, 0, 1.83, 0, 0.38, 0.52, 0.27);
  part(gem, gold, 0, 1.84, 0.24, 0.2, 0.31, 0.07);
  part(gem, 0x1d142c, 0, 1.86, 0.31, 0.105, 0.18, 0.07);
  part(ball, ink, 0, 2.36, 0, 0.26, 0.32, 0.23);
  part(gem, white, 0, 2.39, 0.2, 0.235, 0.29, 0.08);
  part(gem, gold, 0, 2.66, 0, 0.085, 0.29, 0.09);
  for (let i of [-1, 1]) {
    part(gem, ink, i * 0.106, 2.38, 0.26, 0.078, 0.025, 0.02, i * 0.24);
    part(gem, gold, i * 0.22, 2.63, 0, 0.072, 0.39, 0.074, -i * 0.43);
    part(gem, white, i * 0.28, 2.02, 0, 0.12, 0.58, 0.11, i * 0.19);
    part(gem, gold, i * 0.39, 1.98, 0.01, 0.26, 0.135, 0.24, i * 0.43);
    part(gem, ink, i * 0.54, 1.75, 0, 0.15, 0.42, 0.13, i * 0.54);
    part(gem, white, i * 0.87, 1.56, 0.04, 0.28, 0.12, 0.11, i * 0.21);
    part(ball, gold, i * 1.14, 1.64, 0.06, 0.074, 0.09, 0.08);
    part(gem, ink, i * 0.46, 0.97, -0.07, 0.22, 0.92, 0.25, i * 0.37);
    part(gem, gold, i * 0.6, 0.85, 0.09, 0.042, 0.77, 0.045, i * 0.36);
  }
  const sprites = new T.InstancedMesh(
    new T.OctahedronGeometry(),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    195,
  );
  sprites.frustumCulled = false;
  group.add(sprites);
  const rng = random(91),
    tmp = new T.Object3D(),
    seeds = Array.from({ length: sprites.count }, () => [
      rng() * 6.283,
      rng(),
      rng(),
      rng(),
    ]);
  function seek(
    seconds,
    {
      element = "fire",
      hit = false,
      motion = true,
      layers = [true, true, true, true, true, true, true],
      bias = 0,
      camera,
      aspect = 1,
    } = {},
  ) {
    const t = T.MathUtils.clamp(seconds, 0, 2.8),
      [lo, hi] = palettes[element],
      q = cue(t, hit);
    wings.seek(t, element, q.open, layers[1] ? q.cut + bias : 0.18, layers[0]);
    shells.visible = layers[3];
    aura.uniforms.tint.value.setHex(hi);
    aura.uniforms.power.value = q.power;
    aura.uniforms.front.value = q.front;
    stones.visible = layers[4];
    stones.seek(t - 1.12, hit);
    pass.enabled = layers[5];
    pass.uniforms.tint.value.setHex(lo);
    pass.uniforms.weight.value = 0.68;
    sprites.visible = layers[2];
    sprites.material.color.setHex(hi).multiplyScalar(1.28);
    if (sprites.visible) {
      seeds.forEach(([a, b, c, d], i) => {
        const phase = (t * (0.24 + 0.32 * d) + b) % 1,
          r = 0.81 + c * 2.75,
          s = (0.012 + d * 0.032) * Math.sin(phase * Math.PI) * q.power;
        let angle = a + t * 0.78;
        tmp.rotation.set(0, 0, 0);
        tmp.scale.setScalar(s);
        if (element === "fire") {
          tmp.position.set(
            r * Math.cos(a) + 0.16 * Math.sin(phase * 9 + a),
            phase * (1 + 3.4 * d),
            r * Math.sin(a) * 0.68,
          );
          tmp.scale.y *= 3;
          tmp.rotation.z = 0.3 * Math.sin(phase * 10);
        } else if (element === "water") {
          tmp.position.set(
            r * Math.cos(angle),
            0.12 + 4 * phase * (1 - phase) * (1.3 + c),
            r * Math.sin(angle),
          );
          tmp.scale.y *= 1.7;
          tmp.rotation.z = phase * 3.14;
        } else if (element === "ice") {
          tmp.position.set(
            r * Math.cos(a),
            0.08 + phase * 3.2,
            r * Math.sin(a) * 0.67,
          );
          tmp.rotation.z = a;
          tmp.scale.set(s * 1.35, s * 4, s);
        } else {
          angle = a + phase * 6.28;
          tmp.position.set(r * Math.cos(angle), phase * 3, r * Math.sin(angle));
          tmp.rotation.y = -angle;
          tmp.scale.z *= 5;
        }
        tmp.updateMatrix();
        sprites.setMatrixAt(i, tmp.matrix);
      });
      sprites.instanceMatrix.needsUpdate = true;
    }
    const directed = layers[6] && motion;
    actor.position.y = directed ? 0.22 * q.power : 0;
    if (camera) {
      const p = directed ? q.push : 0;
      camera.aspect = aspect;
      camera.fov = 36 - 5 * p;
      camera.position.set(
        p * 1.65,
        2.72 - p * 0.94,
        Math.max(8.3, 14 / aspect),
      );
      camera.lookAt(0, 1.75, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    }
    return q;
  }
  function dispose() {
    group.removeFromParent();
    const owned = new Set();
    group.traverse((o) => {
      if (o.isMesh) {
        owned.add(o.geometry);
        owned.add(o.material);
        o.dispose?.();
      }
    });
    owned.forEach((o) => o.dispose());
    pass.dispose();
  }
  return { group, seek, pass, dispose };
}
