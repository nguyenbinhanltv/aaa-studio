import * as T from "three";
import {
  brushMap,
  scarf,
  snapshot,
  ribbon,
  cut,
  frameShot,
} from "./moon-motion.mjs";
import { gateway, embers, smoke, meadow } from "./moon-field.mjs";
const S = T.MathUtils.smoothstep;
function sentinel() {
  const body = new T.Group(),
    blade = new T.Group(),
    cloth = scarf();
  body.add(blade, cloth);
  cloth.userData.skipGhost = true;
  cloth.position.set(0, 1.65, -0.12);
  const gold = 0xffbb49,
    dark = 0x171936,
    bone = 0xffffe4,
    red = 0xa21c40;
  const gem = new T.OctahedronGeometry(),
    coat = new T.CylinderGeometry(0.32, 1, 1, 8);
  function part(g, c, x, y, z, w, h, d, angle = 0, owner = body) {
    const o = new T.Mesh(
      g,
      new T.MeshStandardMaterial({
        color: c,
        flatShading: true,
        metalness: 0.24,
        roughness: 0.42,
      }),
    );
    owner.add(o);
    o.position.set(x, y, z);
    o.rotation.z = angle;
    o.scale.set(w, h, d);
    return o;
  }
  for (let side of [-1, 1]) {
    part(gem, dark, side * 0.3, 0.42, 0, 0.17, 0.62, 0.18, side * 0.6);
    part(gem, gold, side * 0.59, 0.07, 0, 0.21, 0.09, 0.14);
    part(gem, dark, side * 0.42, 1.39, 0, 0.16, 0.41, 0.15, side * 0.89);
    part(gem, gold, side * 0.3, 1.53, 0, 0.25, 0.12, 0.21, side * 0.44);
    part(gem, red, side * 0.32, 0.83, -0.1, 0.18, 0.64, 0.18, side * 0.42);
  }
  part(coat, dark, 0, 0.93, 0, 0.49, 0.81, 0.34);
  part(coat, gold, 0, 0.54, 0, 0.51, 0.079, 0.35);
  part(gem, bone, 0, 1.38, 0, 0.33, 0.46, 0.24);
  part(gem, gold, 0, 1.19, 0.2, 0.29, 0.09, 0.092);
  part(gem, dark, 0, 1.8, 0, 0.28, 0.33, 0.24);
  part(gem, bone, 0, 1.84, 0.19, 0.215, 0.26, 0.082);
  for (let side of [-1, 1]) {
    part(gem, dark, side * 0.09, 1.84, 0.257, 0.072, 0.023, 0.02, 0.28 * side);
    part(gem, gold, side * 0.174, 2, 0.1, 0.052, 0.285, 0.072, -side * 0.47);
  }
  part(gem, red, 0, 1.62, 0.11, 0.33, 0.1, 0.23);
  blade.position.set(0.5, 1.25, 0.5);
  part(gem, gold, 0.13, 0, 0, 0.09, 0.25, 0.09, 0, blade);
  part(gem, dark, 0, 0, 0, 0.32, 0.054, 0.06, 0, blade);
  const edge = part(gem, bone, 1.14, 0, 0, 1.03, 0.094, 0.05, 0, blade);
  edge.material.emissive.setRGB(0.8, 0.57, 0.22);
  function pose(t) {
    const q = cut(t);
    body.position.set(
      -1.98 + 1.58 * q.strike - 0.16 * q.recover,
      0.24 * Math.sin(q.strike * Math.PI),
      0,
    );
    blade.rotation.z =
      1.96 + 0.79 * q.charge - 3.26 * q.strike + 0.85 * q.recover;
    body.updateMatrix();
    blade.updateMatrix();
    blade.matrixWorld.multiplyMatrices(body.matrix, blade.matrix);
  }
  function sockets(t, a, b) {
    pose(t);
    a.set(1.02, 0, 0).applyMatrix4(blade.matrixWorld);
    b.set(2.17, 0, 0).applyMatrix4(blade.matrixWorld);
  }
  return { body, pose, sockets, cloth };
}
export function moonStage(renderer) {
  const root = new T.Group(),
    actor = sentinel(),
    map = brushMap(),
    trail = ribbon(map),
    gate = gateway(),
    dust = smoke(),
    grass = meadow();
  let sparks = null;
  if (renderer.extensions.has("EXT_color_buffer_float"))
    sparks = embers(renderer);
  if (sparks) root.add(sparks);
  root.add(actor.body, trail, gate, dust, grass);
  const echoes = [1.033, 1.166, 1.293].map((t) => {
    actor.pose(t);
    const o = snapshot(actor.body);
    root.add(o);
    return { t, o };
  });
  const light = new T.PointLight(0xff8b30, 0, 5);
  light.position.set(1.85, 0.48, 1);
  root.add(light);
  function seek(
    t,
    {
      camera,
      keys,
      aspect = 1,
      hit = false,
      motion = true,
      layers = Array(10).fill(true),
    } = {},
  ) {
    const q = cut(t, hit);
    t = q.t;
    if (camera) frameShot(camera, aspect, q, layers[9] && motion, keys);
    actor.cloth.seek(layers[1] ? t : 0);
    trail.visible = layers[5] && q.trail > 0.001;
    if (trail.visible)
      trail.sample(
        Math.max(0.96, t - 0.52),
        Math.min(1.48, t),
        actor.sockets,
        q.trail,
        layers[0],
      );
    actor.pose(t);
    for (let e of echoes)
      e.o.fade(layers[6] && t >= e.t ? 0.19 * (1 - S(t - e.t, 0.03, 0.61)) : 0);
    gate.renderWorld(renderer, t, layers[7] ? q.gate : 0, layers[3]);
    if (sparks) {
      sparks.visible = layers[2];
      if (sparks.visible) sparks.seek(t, hit);
    }
    dust.seek(q.age, q.confirmed && layers[4]);
    grass.visible = layers[8];
    grass.seek(t, q.confirmed);
    light.intensity =
      layers[4] && q.confirmed ? 17 * (1 - S(q.age, 0.05, 0.41)) : 0;
    return q;
  }
  function dispose() {
    root.removeFromParent();
    gate.release();
    sparks?.release();
    map.dispose();
    actor.cloth.vat.dispose();
    const owned = new Set();
    root.traverse((o) => {
      if (o.geometry) {
        owned.add(o.geometry);
        owned.add(o.material);
        if (o.isInstancedMesh) o.dispose();
      }
    });
    owned.forEach((o) => o.dispose());
  }
  return { root, seek, dispose, map, vat: actor.cloth.vat, gpu: !!sparks };
}
