import * as T from "three";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { shader, plane } from "../../../../../src/vfxlib/shaders.mjs";
import { random } from "../../../../../src/vfxlib/textures.mjs";
const V = T.Vector3,
  S = T.MathUtils.smoothstep;
export function flow(count = 450, seed = 23) {
  const rand = random(seed),
    tmp = new T.Object3D(),
    up = new V(0, 1, 0),
    dir = new V();
  const o = new T.InstancedMesh(
    new T.OctahedronGeometry(),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    count,
  );
  o.frustumCulled = false;
  const tracks = Array.from({ length: count }, (_, i) => {
    let a = rand() * 6.28,
      r = 0.65 + 4 * rand(),
      x = r * Math.cos(a),
      z = r * Math.sin(a),
      path = [];
    o.setColorAt(
      i,
      rand() < 0.4 ? new T.Color(2, 0.91, 0.19) : new T.Color(0.59, 0.32, 2),
    );
    for (let j = 0; j <= 80; j++) {
      let f = j / 80;
      path.push(
        new V(x * (1 - 0.9 * f), 0.03 + f * f * 3.9, z * (1 - 0.9 * f)),
      );
      x += (1.24 * z + 0.56 * Math.sin(2 * x) * Math.cos(2 * z)) * 0.022;
      z -= (1.24 * x + 0.56 * Math.cos(2 * x) * Math.sin(2 * z)) * 0.022;
    }
    return {
      path,
      start: rand(),
      rate: 0.45 + rand() * 0.55,
      size: 0.006 + rand() * 0.018,
    };
  });
  o.seek = (t) => {
    tracks.forEach(({ path: p, start, rate, size }, i) => {
      let f = (start + t * rate) % 1,
        j = Math.floor(f * 80),
        s = size * Math.sin(Math.PI * f);
      tmp.position.lerpVectors(p[j], p[j + 1], f * 80 - j);
      tmp.quaternion.setFromUnitVectors(
        up,
        dir.subVectors(p[j + 1], p[j]).normalize(),
      );
      tmp.scale
        .set(s, 5 * s, s)
        .multiplyScalar(S(t, 0, 0.3) * (1 - S(t, 1.6, 2.5)));
      tmp.updateMatrix();
      o.setMatrixAt(i, tmp.matrix);
    });
    o.instanceMatrix.needsUpdate = true;
  };
  return o;
}
export function lightning(seed = 23) {
  const rand = random(seed),
    pos = [],
    uv = [],
    ix = [];
  function split(a, b, n, w) {
    if (!n) return [a, b];
    let m = a.clone().lerp(b, 0.5);
    m.x += w * (rand() - 0.5);
    m.z += w * (rand() - 0.5);
    return [
      ...split(a, m, n - 1, w * 0.57).slice(0, -1),
      ...split(m, b, n - 1, w * 0.57),
    ];
  }
  function strip(p, width, delay = 0) {
    p.forEach((v, i) => {
      let f = i / (p.length - 1),
        w = width * (1 - 0.78 * f),
        k = pos.length / 3;
      for (let s of [-1, 1]) {
        pos.push(v.x + s * w, v.y, v.z);
        uv.push(s, delay + (1 - delay) * f);
      }
      if (i) ix.push(k - 2, k - 1, k, k, k - 1, k + 1);
    });
  }
  const main = split(new V(0.38, 6, 0), new V(0, 0.04, 0), 7, 2.1);
  strip(main, 0.28);
  for (let i = 0; i < 14; i++) {
    let j = 24 + i * 7,
      a = main[j],
      b = a.clone();
    b.x += (i % 2 ? 1 : -1) * (0.55 + rand() * 2.25);
    b.y = Math.max(0.05, b.y - 1.8 * rand());
    b.z += rand() - 0.5;
    let p = split(a, b, 5, 1.03);
    strip(p, 0.068, j / 128);
    strip(
      split(p[16], b.clone().add(new V(rand() - 0.5, 0.42, 0)), 3, 0.45),
      0.034,
      0.5 + j / 256,
    );
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  const o = new T.Mesh(
    g,
    shader(
      plane,
      `
varying vec2 v;uniform float power,reveal;
void main(){
float d=abs(v.x),core=1.-smoothstep(.09,.19+min(.4,fwidth(v.x)),d);
vec3 c=vec3(.35,.055,1.6)*pow(max(0.,1.-d),3.)+vec3(2.2,1.85,3.)*core;
gl_FragColor=vec4(c,power*(1.-smoothstep(reveal,reveal+.035,v.y)));
`,
      { power: 1, reveal: 1 },
    ),
  );
  o.seek = (t, hit = true) => {
    let age = t - 1.2,
      u = o.material.uniforms;
    u.reveal.value = S(t, 0.93, 1.2);
    u.power.value =
      age < 0
        ? 0.32 * S(t, 0.93, 1.08)
        : hit
          ? (1 - S(age, 0.1, 0.69)) * (0.8 + 0.2 * Math.cos(31 * age))
          : 0;
    o.visible = u.power.value > 0;
  };
  return o;
}
export function ripple(protectedRadius = 0) {
  const pass = new ShaderPass({
    uniforms: {
      inv: { value: new T.Matrix4() },
      eye: { value: new V() },
      anchor: { value: new V() },
      radius: { value: protectedRadius },
      tDiffuse: { value: null },
      center: { value: new T.Vector2() },
      aspect: { value: 1 },
      age: { value: 0 },
      strength: { value: 0 },
    },
    vertexShader: plane,
    fragmentShader: `
uniform mat4 inv;uniform vec3 eye,anchor;uniform float radius;uniform sampler2D tDiffuse;uniform vec2 center;uniform float age,aspect,strength;varying vec2 v;
void main(){
vec2 scale=vec2(aspect,1.),p=(v-center)*scale,edge=min(v,1.-v);
float r=length(p),x=(r-.06-age*.92)/.055;
vec2 offset=p/max(r,.0001)/scale*x*exp(-x*x)*strength*smoothstep(0.,.05,min(edge.x,edge.y));
if(radius>0.){
vec4 q=inv*vec4(2.*v-1.,0.,1.);
vec3 ray=q.xyz/q.w-eye;
if(ray.y<-.00001){
vec3 floorPoint=eye+ray*((anchor.y-eye.y)/ray.y);
float d=length(floorPoint.xz-anchor.xz)/radius;
offset*=smoothstep(.04,.23,abs(d-1.));
}}
gl_FragColor=texture2D(tDiffuse,clamp(v+offset,vec2(.001),vec2(.999)));
}`,
  });
  const point = new V();
  pass.seek = (t, camera, world, enabled = true) => {
    point.copy(world).project(camera);
    let u = pass.uniforms,
      age = t - 1.2;
    pass.enabled =
      enabled &&
      age >= 0 &&
      age < 0.66 &&
      Math.abs(point.z) < 1 &&
      Math.abs(point.x) < 1 &&
      Math.abs(point.y) < 1;
    u.eye.value.setFromMatrixPosition(camera.matrixWorld);
    u.anchor.value.copy(world);
    u.inv.value.multiplyMatrices(
      camera.matrixWorld,
      camera.projectionMatrixInverse,
    );
    u.age.value = age;
    u.aspect.value = camera.aspect;
    u.center.value.set(0.5 + 0.5 * point.x, 0.5 + 0.5 * point.y);
    u.strength.value = 0.038 * (1 - S(age, 0.1, 0.66));
  };
  return pass;
}
export function sigil(radius = 3.7) {
  const o = new T.Mesh(
    new T.PlaneGeometry(radius * 2.12, radius * 2.12),
    shader(
      plane,
      `
varying vec2 v;uniform float t,hit;
float line(float d,float w){return 1.-smoothstep(w,w+max(.0005,fwidth(d)),abs(d));}
void main(){
vec2 p=(v-.5)*2.12;float r=length(p),a=atan(p.y,p.x+.00001);
float edge=line(r-.989,.007),tick=step(.78,cos(a*64.))*line(r-.938,.019);
float dial=line(r-.898,.003)+line(r-.866,.002)+line(r-.55,.004);
float b=a*8.+t*.52;
float kite=line(abs(sin(b*.5))*.16+abs(r-.713)-.135,.004);
float petal=line(r-.32-.19*cos(b-t*1.35),.006);
float ring=line(r-.84,.008)*step(abs(a),smoothstep(0.,1.2,t)*3.141593);
float shock=hit*line(r-max(0.,t-1.2)*1.85,.017)*(1.-smoothstep(.84,1.,r));
vec3 c=vec3(.3,.095,1.)*(dial+kite+petal+exp(-r*r*10.)*.65)+vec3(1.65,.65,.135)*(tick+ring+edge)+vec3(1.,.8,1.45)*shock;
gl_FragColor=vec4(c,smoothstep(0.,.2,t)*(1.-smoothstep(1.72,2.48,t)));
`,
      { t: 0, hit: 0 },
    ),
  );
  o.rotation.x = -Math.PI / 2;
  o.position.y = 0.012;
  o.seek = (t, hit = true) => {
    o.material.uniforms.t.value = t;
    o.material.uniforms.hit.value = hit && t >= 1.2 ? 1 : 0;
  };
  return o;
}
export function direct(camera, t, aspect, motion = true) {
  const push = motion ? S(t, 0, 1.18) - S(t, 1.18, 1.64) : 0;
  camera.aspect = aspect;
  camera.fov = 37 - 4 * push;
  camera.position.set(
    -1.8 * push,
    4.65 - 1.2 * push,
    Math.max(10.8, 13.7 / aspect),
  );
  camera.lookAt(0, 1.33, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
export function ultimate({ count = 450, seed = 23, radius = 3.7 } = {}) {
  const scene = new T.Group(),
    pass = ripple(radius),
    particles = flow(count, seed),
    bolt = lightning(seed),
    ground = sigil(radius),
    origin = new V();
  function solid(g, color, x, y, z, parent) {
    const o = new T.Mesh(g, new T.MeshBasicMaterial({ color }));
    parent.add(o);
    o.position.set(x, y, z);
    return o;
  }
  const halo = new T.Group();
  scene.add(halo);
  halo.position.set(0, 1.82, -1.35);
  for (let [r, w, c] of [
    [1.62, 0.009, 0xffc372],
    [1.72, 0.026, 0x8652dc],
    [1.78, 0.007, 0xcc9eff],
    [1.43, 0.006, 0xb38af0],
  ]) {
    solid(new T.RingGeometry(r, r + w, 160), c, 0, 0, 0, halo);
  }
  const gems = new T.InstancedMesh(
    new T.OctahedronGeometry(),
    new T.MeshBasicMaterial(),
    48,
  );
  halo.add(gems);
  const gem = new T.Object3D();
  for (let i = 0; i < 48; i++) {
    let a = (i * Math.PI) / 24;
    gem.position.set(1.66 * Math.cos(a), 1.66 * Math.sin(a), 0);
    gem.scale.setScalar(i % 6 ? 0.027 : 0.104);
    gem.scale.x *= i % 6 ? 2 : 3;
    gem.rotation.z = a;
    gem.updateMatrix();
    gems.setMatrixAt(i, gem.matrix);
    gems.setColorAt(i, new T.Color(i % 6 ? 0xce99ef : 0xffc36a));
  }
  scene.add(particles, bolt, ground);
  function seek(
    seconds,
    camera,
    aspect,
    {
      hit = false,
      motion = true,
      layers = [true, true, true, true, true],
      controlCamera = false,
    } = {},
  ) {
    const t = T.MathUtils.clamp(seconds, 0, 2.5);
    if (controlCamera) direct(camera, t, aspect, layers[4] && motion);
    halo.visible = layers[4];
    halo.rotation.z = motion ? t * 0.34 : 0;
    halo.scale.setScalar(
      (0.68 + 0.32 * S(t, 0, 1.2)) * (1 - S(t, 1.65, 2.5)) * S(t, 0, 0.25),
    );
    particles.visible = layers[0];
    if (particles.visible) particles.seek(t);
    bolt.seek(t, hit);
    bolt.visible = bolt.visible && layers[1];
    ground.visible = layers[3];
    ground.seek(t, hit);
    scene.getWorldPosition(origin);
    pass.seek(t, camera, origin, layers[2] && hit && motion);
  }
  function dispose() {
    scene.removeFromParent();
    scene.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        o.material.dispose();
        o.dispose?.();
      }
    });
    pass.enabled = false;
    pass.dispose();
  }
  return { group: scene, pass, seek, dispose };
}
