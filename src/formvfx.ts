// Shapes of the dual-form kit's skill effects that the shared VFX systems do not
// have: the ribbon a blade leaves along its real path, the whirl of Maelstrom,
// floor ripples and fractures, glints, streaks and the recall glyphs.
//
// Every shape is drawn twice where it has a body: once dark with normal blending
// (the ink) and once additive over it (the light), so a stroke reads against a
// bright sky as well as a dark floor. Everything is pooled and built once.
import * as T from "three";
import { formVfx2 } from "./formvfx2";

const V = T.Vector3;
const vertexShader = `attribute float birth;uniform float now,life,mode;varying vec2 vUv;varying float vAge;
void main(){vUv=uv;vAge=mode<.5?clamp((now-birth)/life,0.,1.):0.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader = `uniform vec3 a,b,hot,dark;uniform float fade,now,mode,ink,seed;varying vec2 vUv;varying float vAge;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
void main(){float k=0.,body=0.;vec3 c=a;vec2 p=vUv*2.-1.;float r=length(p);
 if(mode<.5){
  // Blade trail. x: age of the sample, y: guard side to point.
  float n=noise(vec2(vUv.y*5.+seed,vAge*7.-now*1.6))*.6+noise(vec2(vUv.y*15.,vAge*21.+seed))*.4;
  float er=smoothstep(vAge*1.2-.14,vAge*1.2+.08,n*.75+.25*vUv.y);
  float sheet=smoothstep(0.,.4,vUv.y),rim=pow(vUv.y,7.),head=exp(-vAge*10.);
  k=(rim*1.7+sheet*.3+head*sheet*.9)*er*(1.-vAge*vAge);
  c=mix(mix(hot,a,smoothstep(0.,.22,vAge)),b,smoothstep(.3,1.,vAge));
  body=sheet*er*smoothstep(1.,.25,vAge)*(1.-rim)*.62;
 }else if(mode<1.5){
  // Whirl. x: round the ring, y: inner to outer edge.
  float s=noise(vec2(vUv.x*30.-now*3.4+seed,vUv.y*3.+seed));
  float band=smoothstep(0.,.3,vUv.y)*smoothstep(1.,.55,vUv.y);
  float gap=.55+.45*sin(vUv.x*12.566-now*5.+seed);
  k=smoothstep(.5,.92,s)*band*gap*1.5+pow(band,3.)*.12;c=mix(a,b,vUv.y);
  body=band*smoothstep(.35,.7,s)*gap*.6;
 }else if(mode<2.5){
  // Ripple: rings walking outward over a faint pool.
  float w=pow(sin(r*20.-now*4.5+seed)*.5+.5,7.);
  k=(w*.9+smoothstep(.05,0.,abs(r-.93))*1.2)*smoothstep(1.,.55,r)*smoothstep(0.,.12,r)+smoothstep(.9,0.,r)*.06;
  c=mix(b,a,r);
 }else if(mode<3.5){
  // Fracture: cracks running out from the centre, hot at the root.
  float an=atan(p.y,p.x);
  float cr=abs(noise(vec2(an*4.5+seed,r*2.2+seed))-.5),reach=smoothstep(1.,.25,r)*smoothstep(.02,.1,r);
  float line=smoothstep(.03+.05*r,0.,cr)*reach;
  k=line*1.8+smoothstep(.45,0.,r)*.3;c=mix(hot,a,smoothstep(0.,.6,r));
  body=smoothstep(.1+.08*r,0.,cr)*reach*.8;
 }else if(mode<4.5){
  // Glint: a four-point star.
  vec2 q=abs(p);
  k=(.018/(q.x*q.y*36.+.018)+smoothstep(.3,0.,r)*1.4)*smoothstep(1.,.15,max(q.x,q.y));c=mix(hot,a,smoothstep(0.,.7,r));
 }else{
  // Streak. x: along its length, y: across.
  float x=abs(vUv.y-.5)*2.,n=noise(vec2(vUv.x*34.-now*22.,seed));
  float ends=smoothstep(0.,.12,vUv.x)*smoothstep(1.,.65,vUv.x);
  k=(smoothstep(1.,0.,x)*.5+smoothstep(.22,0.,x)*1.7)*ends*(.65+.35*n);c=mix(a,hot,smoothstep(.4,0.,x));
  body=smoothstep(1.,.3,x)*ends*.7;
 }
 if(ink>.5)gl_FragColor=vec4(dark,clamp(body,0.,1.)*fade);else gl_FragColor=vec4(c*k*fade,1.);}`;

const SAMPLES = 64;
type Shape = {
  mesh: T.Mesh;
  ink: T.Mesh | null;
  life: number;
  max: number;
  /** Radius at birth and at the end of its life (decals and whirls). */
  r0: number;
  r1: number;
  gain: number;
};

export function formVfx(
  scene: T.Scene,
  now: { value: number },
  /** The renderer's bend-field scene, for the shapes that refract. */
  distortion?: T.Scene,
) {
  // The glass, sigil, disc, wave, spike and spiral shapes (src/formvfx2.ts).
  const more = formVfx2(scene, now, distortion);
  const materials: T.ShaderMaterial[] = [];
  function material(mode: number, ink: boolean) {
    const m = new T.ShaderMaterial({
      uniforms: {
        a: { value: new T.Color() },
        b: { value: new T.Color() },
        hot: { value: new T.Color() },
        dark: { value: new T.Color() },
        fade: { value: 1 },
        now,
        life: { value: 1 },
        mode: { value: mode },
        ink: { value: +ink },
        seed: { value: Math.random() * 40 },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: ink ? T.NormalBlending : T.AdditiveBlending,
    });
    materials.push(m);
    return m;
  }
  const all: T.Mesh[] = [];
  function shape(geometry: T.BufferGeometry, mode: number, inked: boolean) {
    const make = (ink: boolean) => {
      const mesh = new T.Mesh(geometry, material(mode, ink));
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = ink ? 1 : 2;
      scene.add(mesh);
      all.push(mesh);
      return mesh;
    };
    const ink = inked ? make(true) : null;
    return { mesh: make(false), ink, life: 0, max: 1, r0: 1, r1: 1, gain: 1 };
  }
  const fadeOf = (m: T.Mesh) => (m.material as T.ShaderMaterial).uniforms.fade;
  const pick = (pool: Shape[]) =>
    pool.find((s) => s.life <= 0) ??
    pool.reduce((a, b) => (a.life < b.life ? a : b));
  function show(s: Shape, life: number, gain = 1) {
    s.life = s.max = life;
    s.gain = gain;
    s.mesh.visible = true;
    if (s.ink) s.ink.visible = true;
    (s.mesh.material as T.ShaderMaterial).uniforms.seed.value =
      Math.random() * 40;
    return s;
  }
  const each = (s: Shape, f: (m: T.Mesh) => void) => {
    f(s.mesh);
    if (s.ink) f(s.ink);
  };

  // --- Blade trails: a strip of (guard, point) pairs, newest first. ---
  const trails = Array.from({ length: 4 }, () => {
    const position = new T.BufferAttribute(new Float32Array(SAMPLES * 6), 3),
      birth = new T.BufferAttribute(new Float32Array(SAMPLES * 2), 1),
      uv = new T.BufferAttribute(new Float32Array(SAMPLES * 4), 2),
      index: number[] = [];
    position.setUsage(T.DynamicDrawUsage);
    birth.setUsage(T.DynamicDrawUsage);
    for (let i = 0; i < SAMPLES; i++) {
      uv.setXY(i * 2, i / (SAMPLES - 1), 0);
      uv.setXY(i * 2 + 1, i / (SAMPLES - 1), 1);
      if (i)
        index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", position);
    geometry.setAttribute("birth", birth);
    geometry.setAttribute("uv", uv);
    geometry.setIndex(index);
    geometry.setDrawRange(0, 0);
    return {
      ...shape(geometry, 0, true),
      geometry,
      position,
      birth,
      count: 0,
      open: false,
      seconds: 0.3,
      hilt: new V(),
      tip: new V(),
    };
  });
  type Trail = (typeof trails)[number];
  let trail: Trail | null = null;
  const dir0 = new V(),
    dir1 = new V(),
    h = new V(),
    d = new V();
  function write(t: Trail, hilt: T.Vector3, tip: T.Vector3) {
    const p = t.position.array as Float32Array,
      b = t.birth.array as Float32Array;
    p.copyWithin(6, 0, (SAMPLES - 1) * 6);
    b.copyWithin(2, 0, (SAMPLES - 1) * 2);
    hilt.toArray(p, 0);
    tip.toArray(p, 3);
    b[0] = b[1] = now.value;
    t.count = Math.min(SAMPLES, t.count + 1);
    t.position.needsUpdate = t.birth.needsUpdate = true;
    t.geometry.setDrawRange(0, Math.max(0, t.count - 1) * 6);
  }
  /** Begin a ribbon; it lasts `seconds` behind the blade and after it closes. */
  function trailStart(seconds: number, gain = 1) {
    if (trail) trail.open = false;
    trail =
      trails.find((t) => t.life <= 0 && !t.open) ??
      trails.reduce((a, b) => (a.life < b.life ? a : b));
    trail.count = 0;
    trail.open = true;
    trail.seconds = seconds;
    trail.geometry.setDrawRange(0, 0);
    show(trail, seconds, gain);
    each(
      trail,
      (m) => ((m.material as T.ShaderMaterial).uniforms.life.value = seconds),
    );
  }
  /** Add where the blade is now. Between frames the blade turned about its
   * guard, so the gap is filled along that turn rather than straight across. */
  function trailPush(hilt: T.Vector3, tip: T.Vector3) {
    const t = trail;
    if (!t || !t.open) return;
    if (t.count) {
      if (t.tip.distanceToSquared(tip) < 1e-5) return;
      const len0 = dir0.subVectors(t.tip, t.hilt).length(),
        len1 = dir1.subVectors(tip, hilt).length();
      dir0.divideScalar(len0 || 1);
      dir1.divideScalar(len1 || 1);
      const steps = Math.min(6, Math.ceil(dir0.angleTo(dir1) / 0.1));
      for (let i = 1; i < steps; i++) {
        const u = i / steps;
        h.lerpVectors(t.hilt, hilt, u);
        d.lerpVectors(dir0, dir1, u)
          .normalize()
          .multiplyScalar(len0 + (len1 - len0) * u)
          .add(h);
        write(t, h, d);
      }
    }
    write(t, hilt, tip);
    t.hilt.copy(hilt);
    t.tip.copy(tip);
    t.life = t.max;
  }
  function trailEnd() {
    if (trail) trail.open = false;
    trail = null;
  }

  // --- Whirl: flat rings of streaked wind, stacked round a centre. ---
  const ring = new T.BufferGeometry();
  {
    const N = 64,
      position: number[] = [],
      uv: number[] = [],
      index: number[] = [];
    for (let i = 0; i <= N; i++) {
      const an = (i / N) * Math.PI * 2;
      position.push(
        Math.cos(an) * 0.62,
        0,
        Math.sin(an) * 0.62,
        Math.cos(an),
        0,
        Math.sin(an),
      );
      uv.push(i / N, 0, i / N, 1);
      if (i)
        index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    }
    ring.setAttribute("position", new T.Float32BufferAttribute(position, 3));
    ring.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    ring.setIndex(index);
  }
  const whirls = Array.from({ length: 4 }, () => ({
    ...shape(ring, 1, true),
    spin: 1,
    tilt: 0,
  }));
  /** `count` rings between the floor and `height`, turning about `at`. */
  function whirl(
    at: T.Vector3,
    radius: number,
    height: number,
    life: number,
    spin = 1,
    count = 3,
    grow = 1,
  ) {
    for (let i = 0; i < count; i++) {
      const w = show(pick(whirls), life) as (typeof whirls)[number],
        u = count > 1 ? i / (count - 1) : 0.5;
      w.r0 = radius * (1 - 0.28 * u);
      w.r1 = w.r0 * grow;
      w.spin = spin * (1 + 0.35 * i);
      each(w, (m) => {
        m.position.copy(at).setY(at.y + 0.25 + height * u);
        m.rotation.set(0.1 * (i % 2 ? 1 : -1), i * 2.1, 0.07 * (i - 1));
      });
    }
  }

  // --- Floor marks. ---
  const flat = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    ripples = Array.from({ length: 4 }, () => shape(flat, 2, false)),
    fractures = Array.from({ length: 3 }, () => shape(flat, 3, true));
  function mark(
    pool: Shape[],
    at: T.Vector3,
    r0: number,
    r1: number,
    life: number,
    y: number,
    yaw = 0,
  ) {
    const s = show(pick(pool), life);
    s.r0 = r0;
    s.r1 = r1;
    each(s, (m) => {
      m.position.copy(at).setY(m === s.ink ? y - 0.008 : y);
      m.rotation.y = yaw;
    });
  }
  /** Rings walking out from `at`; r0 > r1 closes them in instead. */
  const ripple = (
    at: T.Vector3,
    r0: number,
    r1: number,
    life: number,
    y = 0.045,
  ) => mark(ripples, at, r0, r1, life, y);
  const fracture = (at: T.Vector3, radius: number, life: number) =>
    mark(
      fractures,
      at,
      radius * 0.75,
      radius,
      life,
      0.05,
      Math.random() * 6.28,
    );

  // --- Glints and streaks face the camera. ---
  const plane = new T.PlaneGeometry(2, 2),
    glints = Array.from({ length: 3 }, () => shape(plane, 4, false)),
    strip = new T.PlaneGeometry(1, 1).translate(0.5, 0, 0),
    streaks = Array.from({ length: 4 }, () => ({
      ...shape(strip, 5, true),
      from: new V(),
      to: new V(),
      width: 1,
    }));
  function glint(at: T.Vector3, size: number, life: number) {
    const s = show(pick(glints), life);
    s.r0 = size * 0.4;
    s.r1 = size;
    s.mesh.position.copy(at);
    s.mesh.rotation.z = Math.random() * 1.6;
  }
  function streak(
    from: T.Vector3,
    to: T.Vector3,
    width: number,
    life: number,
    gain = 1,
  ) {
    const s = show(pick(streaks), life, gain) as (typeof streaks)[number];
    s.from.copy(from);
    s.to.copy(to);
    s.width = width;
  }

  // --- Recall glyphs: one small star per buff held, circling her chest. ---
  const glyphs = [0, 1, 2].map(() => shape(plane, 4, false));
  function orbit(on: boolean[], centre: T.Vector3, strength: number) {
    glyphs.forEach((g, i) => {
      const lit = on[i] && strength > 0.01;
      g.mesh.visible = lit;
      if (!lit) return;
      const an = now.value * 1.9 + i * 2.094;
      g.mesh.position.set(
        centre.x + Math.cos(an) * 0.62,
        centre.y + 0.1 + 0.14 * Math.sin(an * 1.7 + i),
        centre.z + Math.sin(an) * 0.62,
      );
      g.mesh.scale.setScalar(0.13);
      g.mesh.rotation.z = an;
      fadeOf(g.mesh).value = strength * 0.9;
    });
  }

  const x = new V(),
    y = new V(),
    z = new V(),
    basis = new T.Matrix4();
  function update(real: number, camera: T.Camera) {
    for (const t of trails) {
      if (t.life <= 0) continue;
      if (!t.open) t.life -= real;
      const k = t.open ? 1 : Math.max(0, t.life / t.max);
      fadeOf(t.mesh).value = k * t.gain;
      fadeOf(t.ink!).value = k;
      if (t.life <= 0) t.mesh.visible = t.ink!.visible = false;
    }
    const live = (s: Shape) => {
      if (s.life <= 0) return -1;
      s.life -= real;
      if (s.life <= 0) {
        each(s, (m) => (m.visible = false));
        return -1;
      }
      return 1 - s.life / s.max;
    };
    for (const w of whirls) {
      const u = live(w);
      if (u < 0) continue;
      const k = Math.min(1, u * 6) * Math.min(1, (1 - u) * 2.5),
        r = w.r0 + (w.r1 - w.r0) * u;
      each(w, (m) => {
        m.scale.set(r, 1, r);
        m.rotation.y += real * 7 * w.spin;
        fadeOf(m).value = k;
      });
    }
    for (const pool of [ripples, fractures])
      for (const s of pool) {
        const u = live(s);
        if (u < 0) continue;
        const r = s.r0 + (s.r1 - s.r0) * (1 - (1 - u) ** 3),
          k = Math.min(1, u * 9) * Math.min(1, (1 - u) * 1.8);
        each(s, (m) => {
          m.scale.set(r, 1, r);
          fadeOf(m).value = m === s.ink ? Math.min(1, (1 - u) * 4) : k;
        });
      }
    for (const g of glints) {
      const u = live(g);
      if (u < 0) continue;
      g.mesh.quaternion.copy(camera.quaternion);
      g.mesh.rotateZ(0.6 + u * 0.9);
      g.mesh.scale.setScalar(
        g.r0 + (g.r1 - g.r0) * Math.sin(Math.min(1, u * 2.4) * 1.5708),
      );
      fadeOf(g.mesh).value = Math.min(1, u * 14) * (1 - u) ** 1.5 * 1.6;
    }
    for (const s of streaks) {
      const u = live(s);
      if (u < 0) continue;
      // A strip from `from` to `to`, turned about that line toward the camera.
      x.subVectors(s.to, s.from);
      const length = x.length();
      x.divideScalar(length || 1);
      z.subVectors(camera.position, s.from);
      y.crossVectors(z, x).normalize();
      z.crossVectors(x, y);
      basis.makeBasis(x, y, z);
      each(s, (m) => {
        m.position.copy(s.from);
        m.quaternion.setFromRotationMatrix(basis);
        m.scale.set(length, s.width * (m === s.ink ? 1.7 : 1), 1);
        fadeOf(m).value =
          (m === s.ink ? 1 : s.gain) * Math.min(1, u * 12) * (1 - u) ** 1.4;
      });
    }
    for (const g of glyphs)
      if (g.mesh.visible) g.mesh.quaternion.copy(camera.quaternion);
    more.update(real, camera);
  }
  /** Palette: the stroke's two tones, its white-hot birth, and the ink under it. */
  function tint(
    core: T.ColorRepresentation,
    light: T.ColorRepresentation,
    edge: T.ColorRepresentation,
    ink: T.ColorRepresentation,
  ) {
    for (const m of materials) {
      const u = m.uniforms;
      u.a.value.set(light).multiplyScalar(1.5);
      u.b.value.set(core).multiplyScalar(1.3);
      u.hot.value.set(edge).lerp(white, 0.7).multiplyScalar(2.4);
      u.dark.value.set(ink);
    }
    more.tint(core, light, edge, ink);
  }
  const white = new T.Color(1, 1, 1);
  function clear() {
    trailEnd();
    for (const pool of [trails, whirls, ripples, fractures, glints, streaks])
      for (const s of pool) {
        s.life = 0;
        each(s, (m) => (m.visible = false));
      }
    for (const t of trails) t.open = false;
    for (const g of glyphs) g.mesh.visible = false;
    more.clear();
  }
  /** Draw every shape once, faintly, so its program compiles under the loader. */
  function warm(on: boolean) {
    for (const m of all) {
      m.visible = on;
      if (on) {
        m.position.set(0, 1, 0);
        m.scale.setScalar(0.2);
        fadeOf(m).value = 0.02;
      }
    }
    for (const t of trails) t.geometry.setDrawRange(0, on ? 6 : 0);
    more.warm(on);
    if (!on) clear();
  }
  return {
    trailStart,
    trailPush,
    trailEnd,
    whirl,
    ripple,
    fracture,
    glint,
    streak,
    orbit,
    update,
    tint,
    clear,
    warm,
    ...more.shapes,
    /** ?formQA: fire one of the newer shapes alone; stretch slows their clocks. */
    demo: more.demo,
    stretch: more.stretch,
    /** Shapes on screen now, for the draw-call count. */
    get drawn() {
      return all.reduce((n, m) => n + +m.visible, 0) + more.drawn;
    },
    /** Meshes built: the pool budget is 72. */
    get built() {
      return all.length + more.built;
    },
  };
}
