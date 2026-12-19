import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
function batchHead(head) {
  const old = new Set();
  for (const lit of [true, false]) {
    const pieces = head.children.filter(
      (o) => !!o.material.isMeshStandardMaterial === lit,
    );
    const parts = pieces.map((o) => {
      o.updateMatrix();
      const g = o.geometry.index
        ? o.geometry.toNonIndexed()
        : o.geometry.clone();
      g.applyMatrix4(o.matrix);
      const colors = new T.BufferAttribute(
        new Float32Array(3 * g.attributes.position.count),
        3,
      );
      const c = o.material.color;
      for (let i = 0; i < colors.count; i++) colors.setXYZ(i, c.r, c.g, c.b);
      g.setAttribute("color", colors);
      old.add(o.geometry);
      o.material.dispose();
      head.remove(o);
      return g;
    });
    const joined = mergeGeometries(parts);
    parts.forEach((g) => g.dispose());
    const mat = lit
      ? new T.MeshStandardMaterial({
          vertexColors: true,
          flatShading: true,
          roughness: 0.52,
          metalness: 0.16,
        })
      : new T.MeshBasicMaterial({ vertexColors: true });
    const mesh = new T.Mesh(joined, mat);
    mesh.userData.batched = true;
    head.add(mesh);
  }
  old.forEach((g) => g.dispose());
}
import { random } from "../../../../../src/vfxlib/textures.mjs";
import { shader } from "../../../../../src/vfxlib/shaders.mjs";
import {
  timing,
  frames,
  cel,
  crescent,
  graphDefault,
  compileGraph,
  landscape,
  impactPass,
  levels,
} from "./wyrm-art.mjs";
const V = T.Vector3;
function sculpt(parent) {
  return (geometry, color, x, y, z, w, h, d, roll = 0, lit = true) => {
    const m = lit
      ? new T.MeshStandardMaterial({
          color,
          flatShading: true,
          roughness: 0.52,
          metalness: 0.16,
        })
      : new T.MeshBasicMaterial({ color });
    const o = new T.Mesh(geometry, m);
    o.position.set(x, y, z);
    o.rotation.z = roll;
    o.scale.set(w, h, d);
    parent.add(o);
    return o;
  };
}
const jade = 0x0f736d,
  gold = 0xffb54c,
  black = 0x101327,
  ivory = 0xffedba;
export function serpent() {
  const group = new T.Group(),
    head = new T.Group(),
    part = sculpt(head);
  const path = new T.CatmullRomCurve3(
    [
      [3.8, 3.81, -2],
      [2.64, 3.84, -2],
      [1.27, 2.07, -2],
      [-0.74, 1.7, -2],
      [-2.71, 2.26, -1.5],
      [-2.33, 3.71, -1],
      [-0.71, 4.03, -0.65],
      [0.69, 3.57, -0.3],
      [1.41, 3.01, -0.04],
    ].map((p) => new V(...p)),
  );
  const body = new T.TubeGeometry(path, 144, 1, 12, false);
  const a = body.attributes.position,
    b = body.attributes.uv,
    p = new V();
  for (let i = 0; i < a.count; i++) {
    const u = b.getX(i),
      c = path.getPointAt(u);
    p.fromBufferAttribute(a, i)
      .sub(c)
      .multiplyScalar(0.012 + 0.314 * Math.pow(u, 0.74))
      .add(c);
    a.setXYZ(i, p.x, p.y, p.z);
  }
  body.computeVertexNormals();
  const skin = new T.Mesh(
    body,
    shader(
      `varying vec2 v;varying vec3 n;uniform float time;
void main(){v=uv;n=normalMatrix*normal;vec3 p=position;
p.y+=.079*sin(uv.x*11.-time*3.)*sin(uv.x*3.14159);
gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      `
varying vec2 v;varying vec3 n;uniform float time;
void main(){
float s=fract(v.x*38.+.34*sin(37.699*v.y));
float k=smoothstep(.02,.15,normalize(n).y);
vec3 c=mix(vec3(.009,.054,.099),vec3(.026,.52,.36),k);
c+=vec3(.04,.43,.33)*(1.-smoothstep(.0,.14,s));
c+=vec3(1.,.59,.12)*step(.953,fract(v.x*9.));
c+=vec3(.12,.82,.6)*pow(1.-abs(normalize(n).z),2.);
gl_FragColor=vec4(c,1.);`,
      { time: 0 },
      false,
    ),
  );
  group.add(skin, head);
  head.position.copy(path.getPoint(1));
  head.rotation.z = -0.48;
  const mane = new T.InstancedMesh(
    new T.OctahedronGeometry(),
    new T.MeshStandardMaterial({ color: gold, flatShading: true }),
    41,
  );
  const tmp = new T.Object3D();
  for (let i = 0; i < 41; i++) {
    let u = 0.19 + i * 0.0197,
      t = path.getTangentAt(u);
    tmp.position
      .copy(path.getPointAt(u))
      .add(new V(-t.y, t.x, 0).multiplyScalar(0.29 * u));
    tmp.scale.set(0.071 + 0.072 * u, 0.1 + 0.25 * u, 0.092);
    tmp.rotation.z = Math.atan2(t.y, t.x) + 0.56;
    tmp.updateMatrix();
    mane.setMatrixAt(i, tmp.matrix);
  }
  group.add(mane);
  const ball = new T.IcosahedronGeometry(1, 1),
    gem = new T.OctahedronGeometry();
  part(ball, jade, 0.06, 0.04, 0, 0.56, 0.43, 0.41);
  part(ball, 0x164342, 0.51, -0.06, 0, 0.49, 0.2, 0.26);
  part(gem, black, 0.64, -0.18, 0.025, 0.51, 0.12, 0.24);
  part(gem, gold, 0.53, -0.32, 0, 0.58, 0.09, 0.23, -0.19);
  part(gem, ivory, 0.56, -0.29, 0.05, 0.51, 0.065, 0.245, -0.18);
  part(ball, jade, 0.89, 0.027, 0, 0.19, 0.145, 0.22);
  for (let side of [-1, 1]) {
    for (let i = 0; i < 6; i++)
      part(
        gem,
        i % 2 ? 0x37c9ab : ivory,
        -0.29,
        0.21 - i * 0.115,
        side * 0.23,
        0.64 - i * 0.032,
        0.13,
        0.12,
        -0.63 + i * 0.235,
      );
    part(gem, black, 0.27, 0.112, 0.37 * side, 0.21, 0.103, 0.066, 0.17);
    part(
      gem,
      0xffd335,
      0.29,
      0.12,
      0.431 * side,
      0.14,
      0.054,
      0.036,
      0.17,
      false,
    );
    part(gem, ivory, 0.27, 0.24, 0.384 * side, 0.4, 0.08, 0.091, -0.18);
    part(gem, 0x07383c, 0.925, 0.064, side * 0.207, 0.067, 0.039, 0.036, 0.25);
    for (let i = 0; i < 3; i++)
      part(
        gem,
        ivory,
        0.46 + i * 0.193,
        -0.164,
        0.18 * side,
        0.042,
        0.113,
        0.04,
        0.22,
      );
    function strand(points, r, color) {
      const curve = new T.CatmullRomCurve3(
        points.map(([x, y, z]) => new V(x, y, z * side)),
      );
      const g = new T.TubeGeometry(curve, 29, r, 6, false);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const u = g.attributes.uv.getX(i);
        p.fromBufferAttribute(pos, i).lerp(curve.getPointAt(u), u * 0.94);
        pos.setXYZ(i, p.x, p.y, p.z);
      }
      g.computeVertexNormals();
      part(g, color, 0, 0, 0, 1, 1, 1, 0, false);
    }
    strand(
      [
        [0, 0.28, 0.19],
        [-0.23, 0.68, 0.18],
        [-0.72, 0.89, 0.16],
        [-1.11, 1.09, 0.09],
      ],
      0.088,
      gold,
    );
    strand(
      [
        [-0.33, 0.72, 0.16],
        [-0.38, 0.99, 0.1],
        [-0.58, 1.22, 0.05],
      ],
      0.054,
      ivory,
    );
    strand(
      [
        [0.84, 0.01, 0.16],
        [1.18, 0.13, 0.33],
        [1.23, 0.54, 0.52],
        [0.66, 0.79, 0.56],
        [-0.11, 1.06, 0.59],
      ],
      0.024,
      ivory,
    );
    strand(
      [
        [0.81, -0.08, 0.18],
        [1.23, -0.28, 0.5],
        [1.54, -0.07, 0.64],
        [1.82, 0.52, 0.71],
      ],
      0.019,
      gold,
    );
  }
  batchHead(head);
  group.seek = (q) => {
    group.visible = q.call > 0.003;
    group.scale.setScalar(0.055 + 0.945 * q.call);
    group.position.y = (1 - q.call) * 1.54 + 0.085 * Math.sin(q.t * 4);
    head.rotation.z = -0.5 + 0.07 * Math.sin(q.t * 5) - 0.12 * q.impact;
    skin.material.uniforms.time.value = q.t;
  };
  return group;
}
export function warden() {
  const o = new T.Group(),
    part = sculpt(o),
    gem = new T.OctahedronGeometry();
  const cloth = part(
    new T.CylinderGeometry(0.21, 0.52, 1.1, 9),
    black,
    0,
    0.62,
    0,
    1,
    1,
    1,
  );
  cloth.material.dispose();
  cloth.material = shader(
    `varying vec3 p,n;void main(){p=(modelMatrix*vec4(position,1.)).xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    `
varying vec3 p,n;uniform vec3 source,hue;uniform float charge;
void main(){
float light=charge*max(0.,dot(normalize(n),normalize(mat3(viewMatrix)*(source-p))))/(1.+.48*distance(source,p));
gl_FragColor=vec4(vec3(.012,.024,.064)+hue*(light*.97+charge*.1),1.);
`,
    { source: new V(), hue: new T.Color(), charge: 0 },
    false,
  );
  part(
    new T.CylinderGeometry(0.45, 0.53, 0.077, 9),
    gold,
    0,
    0.085,
    0,
    1,
    1,
    1,
  );
  part(gem, gold, 0, 0.66, 0.35, 0.095, 0.51, 0.062);
  part(gem, ivory, 0, 1.25, 0, 0.28, 0.42, 0.18);
  part(gem, black, 0, 1.61, 0, 0.22, 0.28, 0.21);
  part(gem, ivory, 0, 1.61, 0.15, 0.167, 0.19, 0.081);
  part(new T.ConeGeometry(0.52, 0.31, 12), black, 0, 1.92, 0, 1, 1, 1);
  part(
    new T.CylinderGeometry(0.51, 0.54, 0.035, 12),
    gold,
    0,
    1.766,
    0,
    1,
    1,
    1,
  );
  part(gem, 0xbd3530, 0, 1.41, 0.13, 0.31, 0.084, 0.148);
  for (let i of [-1, 1]) {
    part(gem, black, 0.071 * i, 1.626, 0.222, 0.051, 0.023, 0.02, 0.13 * i);
    part(gem, gold, 0.26 * i, 1.29, 0, 0.235, 0.093, 0.207, 0.21 * i);
    part(gem, black, 0.44 * i, 1.1, 0, 0.134, 0.37, 0.152, 0.92 * i);
  }
  o.position.set(-0.57, 0, 0.42);
  o.seek = (q, source, color, on) => {
    const u = cloth.material.uniforms;
    u.source.value.copy(source);
    u.hue.value.set(color);
    u.charge.value = on ? q.energy : 0;
  };
  return o;
}
export function shrine(map = frames()) {
  const root = new T.Group(),
    back = landscape(),
    dragon = serpent(),
    arc = crescent(),
    figure = warden(),
    flash = impactPass(),
    spark = cel(map);
  const orb = new T.Mesh(
    new T.SphereGeometry(1, 48, 32),
    compileGraph(graphDefault),
  );
  const rng = random(89),
    g = new T.BufferGeometry();
  g.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      Array.from({ length: 520 }, () => [
        (rng() - 0.5) * 12,
        rng() * 5.4,
        -rng() * 3,
      ]).flat(),
      3,
    ),
  );
  const flecks = new T.Points(
    g,
    new T.PointsMaterial({
      color: 0xffde96,
      size: 0.024,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  root.add(back, dragon, arc, figure, flash, spark, orb, flecks);
  let graph = { ...graphDefault },
    detail = 48;
  function change(next) {
    const m = compileGraph(next);
    if (
      ["source", "second", "blend", "curve"].every((k) => graph[k] === next[k])
    ) {
      orb.material.uniforms.tint.value.copy(m.uniforms.tint.value);
      orb.material.uniforms.power.value = next.power;
      m.dispose();
    } else {
      orb.material.dispose();
      orb.material = m;
    }
    graph = { ...next };
  }
  function seek(
    t,
    {
      layers = Array(10).fill(true),
      hit = false,
      camera,
      aspect = 1,
      quality = "medium",
      motion = true,
    } = {},
  ) {
    const q = timing(t, hit),
      [, segments, count] = levels[quality];
    if (detail !== segments) {
      orb.geometry.dispose();
      orb.geometry = new T.SphereGeometry(1, segments, segments / 2);
      detail = segments;
    }
    if (!layers[7]) {
      q.call = 1;
      q.world = 1;
      q.energy = 1;
      q.alpha = 1;
      q.cut = 1;
    }
    back.seek({ ...q, world: layers[4] ? q.world : 0 }, aspect);
    dragon.seek(q);
    dragon.visible = dragon.visible && layers[3];
    arc.seek(q);
    arc.visible = arc.visible && layers[0];
    orb.position.set(
      0.24 + 2.01 * q.cut,
      1.23 + 0.73 * Math.sin(q.cut * 3.14159) + 0.24 * q.cut,
      1.03,
    );
    orb.scale.setScalar(0.001 + q.energy * (0.32 + 0.025 * Math.sin(t * 11)));
    orb.visible = layers[2];
    orb.material.uniforms.time.value = t;
    spark.position.copy(orb.position);
    spark.position.z += 0.51;
    spark.seek(layers[1] ? q.frame : -1);
    figure.seek(q, orb.position, graph.color, layers[6] && orb.visible);
    flash.visible = layers[5] && q.impact > 0;
    flash.material.uniforms.strength.value = q.impact;
    g.setDrawRange(0, count);
    flecks.rotation.z = 0.035 * t;
    flecks.material.opacity = 0.31 + 0.69 * q.call;
    if (camera) {
      const s = motion && layers[7] ? q.energy * (1 - q.cut) : 0;
      camera.fov = 36 - 3 * s;
      camera.aspect = aspect;
      camera.position.set(-0.75 * s, 2.26, Math.max(8.6, 13.4 / aspect));
      camera.lookAt(0, 2.12, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    }
    return q;
  }
  function dispose() {
    const owned = new Set();
    root.removeFromParent();
    root.traverse((o) => {
      if (o.geometry) {
        owned.add(o.geometry);
        owned.add(o.material);
        if (o.isInstancedMesh) o.dispose();
      }
    });
    owned.forEach((o) => o.dispose());
    map.dispose();
  }
  return { root, change, seek, dispose, map };
}
