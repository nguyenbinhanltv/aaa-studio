import * as T from "three";
import { cues } from "./cues.js";
const { sin, cos, pow, abs, PI } = Math,
  sat = (x) => Math.min(1, Math.max(0, x));
const violet = [0.52, 0.32, 1],
  rose = [1, 0.18, 0.34],
  gold = [1, 0.65, 0.21],
  ice = [0.18, 0.5, 1],
  pearl = [1, 0.91, 0.95];
// Batched camera-facing strips. Positions use screen units, +y down.
export function createEffects() {
  const geom = new T.BufferGeometry(),
    cap = 98000;
  const attr = (key, n) => {
    const a = new T.BufferAttribute(new Float32Array(cap * n), n).setUsage(
      T.DynamicDrawUsage,
    );
    geom.setAttribute(key, a);
    return a;
  };
  const pos = attr("position", 3),
    uv = attr("uv", 2),
    color = attr("ink", 4);
  const index = new Uint32Array(cap * 3);
  geom.setIndex(new T.BufferAttribute(index, 1).setUsage(T.DynamicDrawUsage));
  const material = new T.ShaderMaterial({
    uniforms: { gain: { value: 1 } },
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    depthTest: false,
    side: T.DoubleSide,
    vertexShader: `attribute vec4 ink;varying vec4 tint;varying vec2 v;
 void main(){tint=ink;v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float gain;varying vec4 tint;varying vec2 v;
 void main(){
 float d=abs(v.y);
 float band=exp(-d*6.)+.23*exp(-d*d*4.8);
 float line=1.-smoothstep(.0,.06+fwidth(v.y)*.48,d);
 float fiber=pow(.5+.5*cos(v.y*54.+sin(v.x*19.)*1.5),12.)*.22*exp(-d*4.);
 vec3 c=tint.rgb*(band+fiber)+vec3(.78,.72,.66)*line;
 if(tint.a<0.){
   float glow=exp(-5.*(d*d+pow(abs(v.x*2.-1.),2.)));
   gl_FragColor=vec4(tint.rgb*glow*(-tint.a)*gain,1.);
   return;
 }
 gl_FragColor=vec4(c*tint.a*gain,1.);
 }`,
  });
  material.forceSinglePass = true;
  const mesh = new T.Mesh(geom, material);
  mesh.frustumCulled = false;
  let n, k, seed;
  const rand = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  function stroke(fn, steps, width, col, power) {
    if (power <= 0.001) return;
    let a = fn(0),
      b = fn(1 / steps),
      prev = a;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps,
        dx = b[0] - prev[0],
        dy = b[1] - prev[1],
        l = Math.hypot(dx, dy) || 1;
      const w = width * (0.012 + pow(sat(sin(PI * u)), 0.66)) * (a[2] ?? 1);
      for (const side of [-1, 1]) {
        pos.setXYZ(
          n,
          a[0] - (dy * side * w) / l,
          a[1] + (dx * side * w) / l,
          a[3] || 0,
        );
        uv.setXY(n, u, side);
        color.setXYZW(n, ...col, power * pow(sat(sin(PI * u)), 0.38));
        n++;
      }
      if (i) {
        index[k++] = n - 4;
        index[k++] = n - 3;
        index[k++] = n - 2;
        index[k++] = n - 2;
        index[k++] = n - 3;
        index[k++] = n - 1;
      }
      prev = a;
      a = b;
      if (i < steps - 1) b = fn((i + 2) / steps);
    }
  }
  function ray(x, y, angle, length, width, col, power) {
    const dx = cos(angle) * length,
      dy = sin(angle) * length;
    stroke((u) => [x + dx * u, y + dy * u], 6, width, col, power);
  }
  function flare(x, y, r, c, p, a) {
    for (const scale of [1, 0.4]) {
      const w = r * scale;
      for (const [u, v] of [
        [0, -1],
        [0, 1],
        [1, -1],
        [1, 1],
      ]) {
        pos.setXYZ(n, x + (u * 2 - 1) * w, y + v * w * 0.77, 0);
        uv.setXY(n, u, v);
        color.setXYZW(n, ...c, -p * (scale === 1 ? 0.27 : 0.7));
        n++;
      }
      for (const i of [4, 3, 2, 2, 3, 1]) index[k++] = n - i;
    }
    for (let j = 0; j < 4; j++) {
      const l = r * [1, 0.54, 0.27, 0.25][j],
        ang = a + [0, 1.57, 0.8, -0.65][j];
      ray(
        x - l * cos(ang),
        y - l * sin(ang),
        ang,
        2 * l,
        l * 0.12,
        c,
        p * (j > 1 ? 0.42 : 1),
      );
    }
    ray(x - r * 0.31, y, 0, r * 0.62, r * 0.67, c, p * 0.69);
  }
  function draw(e, t, id) {
    const dt = t - e.time,
      kind = e.type,
      life = { arc: 0.43, beam: 0.36, thorn: 0.73, storm: 0.72, sun: 0.93 }[
        kind
      ];
    if (dt < -life * 0.58 || dt > life) return;
    seed = 96 + id * 371;
    const p = dt / life,
      q = sat((p + 0.58) / 0.58),
      f = q * q * (1 - sat(p)) ** 1.65;
    const x = e.x * 1600,
      y = e.y * 900,
      r = e.size,
      a = e.angle;
    const c = e.time >= 63 ? gold : violet,
      alt = c === gold ? ice : rose;
    if (kind === "arc" || kind === "sun") {
      const sweep = kind === "sun" ? 2 * PI : e.time === 19.48 ? 3.22 : 4.42,
        dir = e.time === 19.48 ? -1 : id % 2 ? 1 : -1;
      const end =
        0.5 * PI + dir * (sweep * (q * 0.66 + 0.22 * sat(p)) - 0.21 * sweep);
      const span = sweep * (0.23 + 0.77 * q) * (1 - 0.68 * sat(p));
      for (let j = 0; j < 11; j++) {
        const off = j === 0 ? 0 : (rand() - 0.5) * 0.29,
          tilt = (rand() - 0.5) * 0.12;
        const angle = a + tilt,
          rx = r * (1 + off + p * 0.12),
          ry = rx * (kind === "sun" ? 0.21 : 0.31 + tilt);
        const path = (u) => {
          const v = end - dir * (1 - u) * span * (1 - j * 0.043);
          const h = sin(v) * ry + sin(v * 3 + j) * r * 0.016,
            w = cos(v) * rx;
          return [
            x + w * cos(angle) - h * sin(angle),
            y + w * sin(angle) + h * cos(angle),
            0.26 + u * 1.25,
            sin(v) * rx * 0.6,
          ];
        };
        stroke(
          path,
          68,
          r * (j === 0 ? 0.26 : j < 3 ? 0.085 : 0.012),
          j === 3 ? alt : j === 1 ? pearl : c,
          f * (j === 0 ? 0.86 : 0.49),
        );
        if (j === 0) {
          const [tx, ty] = path(0.96);
          flare(tx, ty, r * 0.3, c, f, a - 0.33);
        }
      }
    }
    if (kind === "beam") {
      for (let j = 0; j < 12; j++) {
        const ang = a + (rand() - 0.5) * 0.076,
          off = (rand() - 0.5) * 0.15 * r;
        const l = r * (j ? 1 + rand() : 2) * (0.4 + 0.6 * q);
        ray(
          x - cos(ang) * l * 0.5 - sin(ang) * off,
          y - sin(ang) * l * 0.5 + cos(ang) * off,
          ang,
          l,
          r * (j === 0 ? 0.18 : j < 3 ? 0.065 : 0.01),
          j === 2 ? alt : c,
          f * (j === 0 ? 1 : 0.51),
        );
      }
      flare(x, y, 0.47 * r, c, f, a);
    }
    const ground = kind === "sun" && e.time > 70 && e.time < 86;
    if (ground) {
      for (let j = 0; j < 16; j++) {
        const h = (rand() - 0.5) * r * 0.26,
          shift = (rand() - 0.5) * r * 0.6;
        stroke(
          (u) => [
            x + shift + (u - 0.5) * r * 1.5,
            y + h + sin(u * 5 + j) * r * 0.046,
          ],
          24,
          r * (j % 3 ? 0.009 : 0.047),
          j % 5 ? c : pearl,
          f * 0.63,
        );
      }
      flare(x, y, r * 0.36, c, f, 0.13);
    }
    if (kind === "thorn" || (kind === "sun" && !ground)) {
      for (let j = 0; j < 15; j++) {
        const ang = -PI + 0.15 + rand() * (PI - 0.3),
          len = r * (0.38 + rand() * 0.8) * (0.22 + 0.78 * q),
          wide = r * (0.02 + rand() * 0.065);
        const px = x + (rand() - 0.5) * r * 0.39,
          py = y + rand() * r * 0.07;
        const dx = kind === "sun" ? (j - 7) * r * 0.136 : cos(ang) * len,
          dy = kind === "sun" ? -len * 1.52 : sin(ang) * len;
        const tint = kind === "sun" ? (j % 3 ? gold : ice) : j % 3 ? c : alt;
        const blade = (u, s) => [
          px + dx * u + s * wide * (1 - u),
          py + dy * u + wide * s * 0.32 * sin(u * PI),
          1.8 * (1 - u),
        ];
        stroke((u) => blade(u, 0), 10, wide * 2, tint, f * 0.65);
        stroke((u) => blade(u, 0.38), 10, wide * 0.86, pearl, f * 0.38);
        for (const side of [-1, 1])
          stroke((u) => blade(u, side), 12, wide * 0.15, tint, f * 0.76);
        if (j % 3 === 0)
          flare(px + dx * 0.81, py + dy * 0.81, r * 0.1, tint, f, ang);
      }
      flare(x, y, r * 0.83, c, 1.3 * f, 0.04);
    }
    if (kind === "storm") {
      seed += Math.floor(t * 18);
      for (let j = 0; j < 8; j++) {
        const ang = (j * PI) / 4 + rand() * 0.55,
          l = r * (0.46 + rand() * 0.75),
          dx = cos(ang) * l,
          dy = sin(ang) * l * 0.6;
        const pts = Array.from({ length: 33 }, (_, i) => {
          const u = i / 32,
            h = (sin(u * 14 + j) * 0.06 + (rand() - 0.5) * 0.076) * sin(u * PI);
          return [x + dx * u - dy * h, y + dy * u + dx * h];
        });
        for (const w of [4, 31])
          stroke(
            (u) => pts[Math.round(u * 32)],
            32,
            w,
            c,
            f * (w === 4 ? 0.85 : 0.43),
          );
      }
      flare(x, y, r * 0.53, c, f, -0.32);
    }
    for (let j = 0; j < 46; j++) {
      const ang = rand() * 6.283,
        d = r * (0.16 + rand() * 0.95) * (0.58 + p * 0.57),
        l = r * (0.008 + rand() ** 4 * 0.23);
      const px = x + cos(ang) * d,
        py = y + sin(ang) * d * 0.57;
      if (j % 11 === 0) flare(px, py, l * 0.44 + 9, pearl, f * 0.86, 0.18);
      else ray(px, py, ang, l, 1 + rand() * 6, j % 3 ? c : pearl, f * 0.84);
    }
  }
  function update(seconds, events = cues) {
    n = k = 0;
    events.forEach((e, i) => draw(e, seconds, i));
    if (n > cap) throw Error("VFX buffer overflow");
    geom.setDrawRange(0, k);
    for (const a of [pos, uv, color, geom.index]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, a === geom.index ? k : n * a.itemSize);
      a.needsUpdate = true;
    }
    mesh.visible = k > 0;
    return n;
  }
  return {
    mesh,
    update,
    dispose() {
      material.dispose();
      geom.dispose();
    },
  };
}
