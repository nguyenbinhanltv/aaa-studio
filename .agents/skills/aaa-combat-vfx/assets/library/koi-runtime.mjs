import * as T from "three";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { shader, plane } from "../../../../../src/vfxlib/shaders.mjs";
import { random } from "../../../../../src/vfxlib/textures.mjs";
const S = T.MathUtils.smoothstep;
export const catalog = [
  {
    id: "tide",
    name: "Lam Triều",
    tint: "#19d9ff",
    edge: "#ffb852",
    flow: 0.42,
    history: 0.47,
    force: 0.037,
  },
  {
    id: "lotus",
    name: "Hồng Liên",
    tint: "#ff5085",
    edge: "#fff193",
    flow: 0.72,
    history: 0.34,
    force: 0.052,
  },
  {
    id: "jade",
    name: "Ngọc Tuyền",
    tint: "#23edac",
    edge: "#c9bcff",
    flow: 0.31,
    history: 0.56,
    force: 0.022,
  },
];
export function validate(o) {
  const base = catalog.find((p) => p.id === o?.id);
  if (
    !base ||
    ![o.tint, o.edge].every(
      (v) => typeof v === "string" && /^#[a-f0-9]{6}$/i.test(v),
    ) ||
    ![
      [o.flow, 0, 1],
      [o.history, 0.15, 0.65],
      [o.force, 0, 0.08],
    ].every(([v, a, b]) => Number.isFinite(v) && v >= a && v <= b)
  )
    throw Error("Invalid preset");
  return {
    ...base,
    tint: o.tint,
    edge: o.edge,
    flow: o.flow,
    history: o.history,
    force: o.force,
  };
}
export function flowMap() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d"),
    im = ctx.createImageData(512, 128);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 512; x++) {
      const k = 4 * (y * 512 + x),
        a = (x / 512) * 12.566 + y * 0.024;
      im.data.set([178 + 59 * Math.cos(a), 128 + 49 * Math.sin(a), 0, 255], k);
    }
  ctx.putImageData(im, 0, 0);
  const map = new T.CanvasTexture(c);
  map.flipY = false;
  return map;
}
export function createPool(capacity, make, clear, dispose) {
  if (!Number.isInteger(capacity) || capacity < 1) throw Error("capacity");
  const items = Array.from({ length: capacity }, (_, i) => make(i)),
    free = items.slice(),
    live = new Map();
  let closed = false;
  function release(token) {
    if (!live.has(token)) return false;
    const o = live.get(token);
    clear(o);
    live.delete(token);
    free.push(o);
    return true;
  }
  return {
    get used() {
      return live.size;
    },
    acquire() {
      if (closed || !free.length) return null;
      const token = Symbol(),
        value = free.pop();
      live.set(token, value);
      return { value, release: () => release(token) };
    },
    dispose() {
      if (closed) return;
      closed = true;
      for (const key of live.keys()) release(key);
      for (const o of items) dispose(o);
      free.length = 0;
    },
  };
}
export function eventCursor(events) {
  let prev = -Infinity;
  return {
    advance(now) {
      if (!Number.isFinite(now)) throw Error("time");
      const crossed = events.filter((e) => prev < e.time && now >= e.time);
      prev = now;
      return crossed;
    },
    reset(time = -Infinity) {
      prev = time;
    },
  };
}
export const markers = [
  { time: 0.54, name: "open" },
  { time: 1.06, name: "contact" },
  { time: 1.72, name: "clear" },
];
export function phase(t, result) {
  const cancel = result === "cancel",
    a = t - 1.06;
  return {
    t,
    cancelled: cancel,
    pose: cancel ? Math.min(t, 0.83) : t,
    hit: result === "hit" && a >= 0,
    age: a,
    alpha:
      S(t, 0.54, 0.79) * (1 - (cancel ? S(t, 0.83, 1.02) : S(t, 1.06, 1.72))),
    spirit:
      S(t, 0.03, 0.57) * (1 - S(t, cancel ? 0.83 : 1.42, cancel ? 1.18 : 2.23)),
  };
}
export function recordSockets(mixer, root, base, tip, duration, hz = 180) {
  const prior = mixer.time,
    n = Math.ceil(duration * hz),
    data = new Float32Array((n + 1) * 6),
    v = new T.Vector3();
  try {
    for (let i = 0; i <= n; i++) {
      mixer.setTime((i * duration) / n);
      root.updateMatrixWorld(true);
      base.getWorldPosition(v).toArray(data, i * 6);
      tip.getWorldPosition(v).toArray(data, i * 6 + 3);
    }
  } finally {
    mixer.setTime(prior);
    root.updateMatrixWorld(true);
  }
  return (t, a, b) => {
    const f = T.MathUtils.clamp(t / duration, 0, 1) * n,
      i = Math.min(n - 1, Math.floor(f)),
      k = i * 6;
    a.fromArray(data, k).lerp(v.fromArray(data, k + 6), f - i);
    b.fromArray(data, k + 3).lerp(v.fromArray(data, k + 9), f - i);
  };
}
export function trace(map, sample, n = 80) {
  const g = new T.PlaneGeometry(1, 1, n, 1),
    pos = g.attributes.position,
    uv = g.attributes.uv;
  pos.setUsage(T.DynamicDrawUsage);
  uv.setUsage(T.DynamicDrawUsage);
  const mat = shader(
    plane,
    `
varying vec2 v;uniform sampler2D field;uniform vec3 tint,edge;uniform float clock,amount,alpha;
float filaments(vec2 p){
return .5+.5*sin(38.*p.y+8.*p.x+1.9*sin(p.x*17.+p.y*9.));
}
void main(){
vec2 d=(texture2D(field,vec2(v.x,1.-v.y)).rg*255.-128.)/127.;
d.y*=-1.;
float a=fract(clock),b=fract(clock+.5);
float w=1.-abs(2.*a-1.);
float f=mix(filaments(v-d*b*amount),filaments(v-d*a*amount),w);
float y=v.y+.065*(f-.5);
float band=smoothstep(.18,.76,y)*(1.-smoothstep(.86,.92,y));
float core=1.-smoothstep(.0,.052,abs(y-.822));
float line=1.-smoothstep(.0,.019,abs(y-.148-.067*sin(11.*v.x)));
vec3 c=tint*band*(.27+.92*f)+vec3(1.45)*core+edge*line*1.72;
gl_FragColor=vec4(c,alpha*smoothstep(.01,.51,v.x));
`,
    {
      field: map,
      tint: new T.Color(),
      edge: new T.Color(),
      clock: 0,
      amount: 0,
      alpha: 0,
    },
  );
  const o = new T.Mesh(g, mat);
  o.frustumCulled = false;
  const a = new T.Vector3(),
    b = new T.Vector3(),
    last = new T.Vector3(),
    lengths = new Float32Array(n + 1);
  o.seek = (q, p) => {
    o.visible = q.alpha > 0.001;
    if (!o.visible) return;
    const end = Math.min(q.pose, 1.06),
      start = Math.max(0.54, end - p.history);
    let len = 0;
    for (let i = 0; i <= n; i++) {
      sample(start + ((end - start) * i) / n, a, b);
      pos.setXYZ(i, b.x, b.y, b.z);
      pos.setXYZ(n + 1 + i, a.x, a.y, a.z);
      if (i) len += last.distanceTo(b);
      lengths[i] = len;
      last.copy(b);
    }
    for (let i = 0; i <= n; i++) {
      const x = lengths[i] / Math.max(len, 1e-6);
      uv.setX(i, x);
      uv.setX(i + n + 1, x);
    }
    pos.needsUpdate = uv.needsUpdate = true;
    const u = mat.uniforms;
    u.clock.value = q.t * 1.6;
    u.amount.value = p.flow;
    u.alpha.value = q.alpha;
    u.tint.value.set(p.tint);
    u.edge.value.set(p.edge);
  };
  return o;
}
export function impact(seed = 92) {
  const root = new T.Group(),
    rng = random(seed),
    n = 82,
    tmp = new T.Object3D();
  const sparks = new T.InstancedMesh(
    new T.OctahedronGeometry(),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    n,
  );
  sparks.frustumCulled = false;
  const ring = new T.Mesh(
    new T.RingGeometry(0.974, 1, 80),
    new T.MeshBasicMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const flare = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    shader(
      plane,
      `varying vec2 v;
void main(){vec2 p=abs(v-.5);float r=length(p);
float k=exp(-r*17.)+exp(-min(p.x,p.y)*92.-r*6.);
gl_FragColor=vec4(vec3(3.,1.8,.58),k);
`,
    ),
  );
  root.add(sparks, ring, flare);
  const data = Array.from({ length: n }, (_, i) => [
    i % 3 ? rng() * 6.283 : -0.86 + (rng() - 0.5) * 0.74,
    rng() * 2.17 + 0.38,
    0.16 + rng() * 0.52,
    rng() - 0.5,
  ]);
  root.seek = (age, origin, p) => {
    root.position.copy(origin);
    root.visible = age >= 0 && age < 0.72;
    if (!root.visible) return;
    ring.scale.setScalar(0.03 + 1.12 * S(age, 0, 0.35));
    ring.material.opacity = 1 - S(age, 0.02, 0.35);
    ring.material.color.set(p.tint);
    flare.scale.setScalar(3.3 * (1 - S(age, 0.025, 0.31)));
    flare.rotation.z = 0.36;
    sparks.material.color.set(p.edge).multiplyScalar(1.75);
    data.forEach(([angle, speed, life, z], i) => {
      const f = Math.min(1, age / life),
        r = speed * (1 - (1 - f) ** 3);
      tmp.position.set(
        r * Math.cos(angle),
        r * Math.sin(angle) - 0.6 * f * f,
        z * r,
      );
      tmp.rotation.z = angle;
      tmp.scale.set(0.12 * speed, 0.017, 0.019).multiplyScalar((1 - f) ** 1.65);
      tmp.updateMatrix();
      sparks.setMatrixAt(i, tmp.matrix);
    });
    sparks.instanceMatrix.needsUpdate = true;
  };
  return root;
}
export function refraction() {
  const pass = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      center: { value: new T.Vector2() },
      age: { value: 0 },
      ratio: { value: 1 },
      force: { value: 0 },
    },
    vertexShader: plane,
    fragmentShader: `
varying vec2 v;uniform sampler2D tDiffuse;uniform vec2 center;uniform float ratio,age,force;
void main(){
vec2 aspect=vec2(ratio,1.),p=(v-center)*aspect;
float r=length(p),x=(r-.08-.78*age)/.05;
vec2 safe=min(v,1.-v);
vec2 d=p/max(r,.0001)/aspect*x*exp(-x*x)*force*smoothstep(.0,.055,min(safe.x,safe.y));
vec3 rgb=texture2D(tDiffuse,v+d).rgb;
rgb.r=texture2D(tDiffuse,v+d*1.15).r;
rgb.b=texture2D(tDiffuse,v+d*.85).b;
gl_FragColor=vec4(rgb,1.);
}`,
  });
  const v = new T.Vector3();
  pass.seek = (q, camera, origin, force) => {
    v.copy(origin).project(camera);
    pass.enabled =
      q.hit &&
      q.age < 0.55 &&
      force > 0 &&
      Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) < 1;
    const u = pass.uniforms;
    u.center.value.set(0.5 + 0.5 * v.x, 0.5 + 0.5 * v.y);
    u.age.value = q.age;
    u.ratio.value = camera.aspect;
    u.force.value = force * (1 - S(q.age, 0.07, 0.55));
  };
  return pass;
}
