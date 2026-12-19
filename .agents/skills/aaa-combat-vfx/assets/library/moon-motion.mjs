import * as T from "three";
import { shader, plane } from "../../../../../src/vfxlib/shaders.mjs";
const S = T.MathUtils.smoothstep;
export function brushMap() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  let ctx = c.getContext("2d");
  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, 512, 128);
  ctx.globalCompositeOperation = "lighter";
  for (const [color, path] of [
    [
      "red",
      "M0 80 Q155 25 313 29 L263 37 Q402 9 511 24 L511 92 Q260 119 129 83 L228 87 Q145 61 0 80Z M34 96 Q191 113 366 109 Q155 133 34 96 M96 31 Q248 10 450 9 Q231 14 96 31",
    ],
    [
      "lime",
      "M0 73 Q221 30 352 42 L278 51 Q378 23 512 40 L512 69 Q268 39 0 73 M107 86 Q236 102 512 77 L512 86 Q265 115 107 86",
    ],
    [
      "blue",
      "M9 73 Q242 44 512 48 L512 53 Q240 48 9 73 M49 94 Q327 127 512 89 L512 94 Q328 128 49 94 M170 23 Q366 5 512 16 L512 18 Q363 9 170 23",
    ],
  ]) {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(path));
  }
  const tex = new T.CanvasTexture(c);
  tex.flipY = false;
  return tex;
}
// Local positions only, one full row per frame.
export function bakeVAT(geometry, frames, positionAt) {
  const n = geometry.attributes.position.count,
    buf = new Float32Array(n * frames * 4),
    p = new T.Vector3();
  for (let f = 0; f < frames; f++)
    for (let i = 0; i < n; i++) {
      p.fromBufferAttribute(geometry.attributes.position, i);
      positionAt(p, f / frames, i);
      let k = 4 * (f * n + i);
      p.toArray(buf, k);
      buf[k + 3] = 1;
    }
  const map = new T.DataTexture(buf, n, frames, T.RGBAFormat, T.FloatType);
  map.needsUpdate = true;
  return map;
}
// Convert decoded source pixels into rows in the order used by gl_VertexID.
export function unpackVAT({
  pixels,
  width,
  height,
  frames,
  indices,
  bounds,
  flipY = false,
  channels = 4,
}) {
  const count = indices.length,
    rows = height / frames;
  if (
    ![3, 4].includes(channels) ||
    ![width, height, frames, rows, count].every(
      (x) => Number.isInteger(x) && x > 0,
    ) ||
    pixels.length !== width * height * channels
  )
    throw Error("VAT shape");
  if (
    !Array.from(indices).every(
      (i) => Number.isInteger(i) && i >= 0 && i < width * rows,
    )
  )
    throw Error("VAT vertex lookup");
  const data = new Float32Array(frames * count * 4);
  for (let f = 0; f < frames; f++)
    for (let i = 0; i < count; i++) {
      let id = indices[i],
        y = f * rows + Math.floor(id / width);
      const src =
          ((flipY ? height - 1 - y : y) * width + (id % width)) * channels,
        k = (f * count + i) * 4;
      for (let j = 0; j < 3; j++) {
        let n = pixels[src + j];
        if (bounds) n = T.MathUtils.lerp(bounds.min[j], bounds.max[j], n);
        if (!Number.isFinite(n)) throw Error("VAT coordinate");
        data[k + j] = n;
      }
      data[k + 3] = 1;
    }
  const tex = new T.DataTexture(data, count, frames, T.RGBAFormat, T.FloatType);
  tex.needsUpdate = true;
  return tex;
}
export function scarf() {
  const g = new T.PlaneGeometry(2.24, 0.32, 44, 5).translate(-1.12, 0, 0);
  const map = bakeVAT(g, 48, (p, f) => {
    const u = -p.x / 2.24,
      a = 8 * u - 6.283185 * f;
    p.y = p.y * (1 - u * 0.72) + u * (0.58 + 0.29 * Math.sin(a));
    p.z = u * (0.34 * Math.cos(a) - 0.26);
  });
  const o = new T.Mesh(
    g,
    shader(
      `
uniform sampler2D vat;uniform float frame;varying vec2 v;
void main(){
v=uv;int f=int(floor(frame));
vec3 a=texelFetch(vat,ivec2(gl_VertexID,f),0).xyz;
vec3 b=texelFetch(vat,ivec2(gl_VertexID,(f+1)%textureSize(vat,0).y),0).xyz;
gl_Position=projectionMatrix*modelViewMatrix*vec4(mix(a,b,fract(frame)),1.);
}`,
      `varying vec2 v;void main(){
vec3 c=mix(vec3(.31,.012,.065),vec3(.99,.19,.09),v.y);
if(v.y<.12||v.y>.91)c=vec3(1.6,.87,.26);
gl_FragColor=vec4(c,1.);
`,
      { vat: map, frame: 0 },
      false,
    ),
  );
  o.material.side = T.DoubleSide;
  o.frustumCulled = false;
  o.seek = (t) =>
    (o.material.uniforms.frame.value = T.MathUtils.euclideanModulo(t * 36, 48));
  o.vat = map;
  return o;
}
// Capture evaluated rigid or skinned surfaces in world space. Caller owns the returned buffers.
export function snapshot(root) {
  root.updateWorldMatrix(true, true);
  const group = new T.Group(),
    mat = new T.MeshBasicMaterial({
      color: 0x61efff,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    });
  const v = new T.Vector3();
  root.traverse((o) => {
    if (!o.isMesh || !o.visible || o.isInstancedMesh || o.userData.skipGhost)
      return;
    const a = new T.BufferAttribute(
      new Float32Array(3 * o.geometry.attributes.position.count),
      3,
    );
    for (let i = 0; i < a.count; i++) {
      o.getVertexPosition(i, v);
      v.applyMatrix4(o.matrixWorld);
      a.setXYZ(i, v.x, v.y, v.z);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", a);
    if (o.geometry.index) g.setIndex(o.geometry.index.clone());
    group.add(new T.Mesh(g, mat));
  });
  group.fade = (alpha) => {
    group.visible = alpha > 0;
    mat.opacity = alpha;
  };
  group.dispose = () => {
    group.removeFromParent();
    mat.dispose();
    for (const o of group.children) o.geometry.dispose();
  };
  return group;
}
export function ribbon(tex, n = 54) {
  const g = new T.PlaneGeometry(1, 1, n, 1),
    pos = g.attributes.position;
  pos.setUsage(T.DynamicDrawUsage);
  const o = new T.Mesh(
    g,
    shader(
      plane,
      `
varying vec2 v;uniform sampler2D brush;uniform float power,paint;
void main(){
vec3 m=mix(vec3(.44,.26,.0),texture2D(brush,vec2(v.x,1.-v.y)).rgb,paint);
vec3 c=m.r*vec3(.91,.055,.012)+m.g*vec3(1.17,.53,.035)+m.b*vec3(1.7,1.9,1.6);
gl_FragColor=vec4(c,power*smoothstep(.0,.48,v.x));
`,
      { brush: tex, power: 1, paint: 1 },
    ),
  );
  o.frustumCulled = false;
  const a = new T.Vector3(),
    b = new T.Vector3();
  o.sample = (start, end, pair, alpha, paint = true) => {
    for (let i = 0; i <= n; i++) {
      pair(T.MathUtils.lerp(start, end, i / n), a, b);
      pos.setXYZ(i, b.x, b.y, b.z);
      pos.setXYZ(n + 1 + i, a.x, a.y, a.z);
    }
    pos.needsUpdate = true;
    o.material.uniforms.power.value = alpha;
    o.material.uniforms.paint.value = +paint;
  };
  return o;
}
export function cut(t, hit = true) {
  t = T.MathUtils.clamp(t, 0, 3.2);
  const charge = S(t, 0, 0.93),
    strike = S(t, 0.96, 1.48),
    recover = S(t, 1.6, 2.84);
  return {
    t,
    charge,
    strike,
    recover,
    age: t - 1.48,
    confirmed: hit && t >= 1.48,
    gate: S(t, 0.08, 0.83) * (1 - S(t, 2.28, 3.14)),
    trail: S(t, 0.96, 1.26) * (1 - S(t, 1.48, 1.97)),
    push: charge - S(t, 1.04, 1.63),
    pan: strike - recover,
    phase:
      t < 0.96
        ? "Khai môn"
        : t < 1.48
          ? "Xuất kiếm"
          : t < 2.28 && hit
            ? "Xung kích"
            : "Thu hồi",
  };
}
export const defaultShot = [
  [0, 37, 0, 2.12],
  [0.93, 32, -1.6, 1.7],
  [1.48, 38, 0.55, 2.25],
  [2.84, 37, 0, 2.12],
];
export function shotAt(keys, t) {
  if (!keys.length) throw Error("Empty track");
  let i = 0;
  while (i + 1 < keys.length && t >= keys[i + 1][0]) i++;
  const a = keys[i],
    b = keys[i + 1] || a;
  return a
    .slice(1)
    .map((v, k) =>
      T.MathUtils.lerp(v, b[k + 1], a === b ? 0 : S(t, a[0], b[0])),
    );
}
export function frameShot(camera, aspect, q, motion, keys = defaultShot) {
  const [fov, x, y] = motion ? shotAt(keys, q.t) : [37, 0, 2.12];
  camera.aspect = aspect;
  camera.fov = fov;
  camera.position.set(x, y, Math.max(9.4, 14 / aspect));
  camera.lookAt(0, 1.88, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
