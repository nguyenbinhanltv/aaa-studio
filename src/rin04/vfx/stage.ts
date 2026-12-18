// @ts-nocheck
// Rin04 VFX in the game (milestone 7). The approved stages (work/rin-kit04/vfx for A1-A5 and F, vfxw/m4, m5, m6) draw every
// effect as a pure function of the frame from the clip's key points; this is the same toolbox, branch rules, V2 lift and R
// layer, driven by the game's take and clip time instead of a strip frame.
//
// Space. vfxdata.py stores each clip's key points in the clip's own frame C (origin = root at clip frame 0, three axes, FLIP
// clips turned 180 degrees). At clip frame t the model space is  local = Ry(-turn(t)) * (C - P(t)),  so with the model's world
// matrix one matrix W = model.matrixWorld * Ry(-turn(t)) * T(-P(t)) puts every sampled point (any frame) in the world, rigid with
// her as she is now. All effect math runs in world space under a group that cancels its parents (world matrix = identity).
import * as T from "three";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
import META from "./data/meta.json";
import { createRinFX } from "./rinfx";
import { createV2World } from "./v2world";
import { MOVES as MA } from "./moves-a";
import { MOVES as M4 } from "./moves-m4";   // E, P and IN have no V2 data (vfxdata.py leaves them out)
import { makeUlt } from "./ult";
import type { StageCtx, StageView } from "../presentation";

const GHOST_PARTS = 10, SUB = 4, MISS_R = 1.3, CANCEL_FADE = 6, FADE = 8;
const sat = (x) => Math.min(1, Math.max(0, x));
const sm = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const env = (t, rise, hold, fall) => t < -rise ? 0 : t < 0 ? sm(-rise, 0, t) : t < hold ? 1 : t < hold + fall ? 1 - sm(hold, hold + fall, t) : 0;
const PREMUL = { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor, transparent: true, depthWrite: false };
const KEY = META.KEY, IX = Object.fromEntries(KEY.map((k, i) => [k, i])), REC = META.REC, NK = KEY.length;
const SP = META.scale.pos, ST = META.scale.turn, SH = META.scale.held, SL = META.scale.lens;
const O_PATH = NK * 3, O_TURN = O_PATH + 3, O_HELD = O_TURN + 1, O_CAM = O_HELD + 17;
// moves per take: the approved hand-made layer (A-chain toolbox, m4 hybrid, R's cinematic layer)
const HAND = { ...MA, ...M4 };

export function createRin04VFX(stage: { effects: T.Group; add: (fn: any) => void }, model: T.Object3D, animations: T.AnimationClip[]) {
  // ---------- data ----------
  let DATA: Int16Array | null = null, V2: any = null, failed = false;
  Promise.all([
    fetch(new URL("./data/keys.bin", import.meta.url).href).then((r) => { if (!r.ok) throw Error("keys.bin " + r.status); return r.arrayBuffer(); }),
    fetch(new URL("./data/v2.json", import.meta.url).href).then((r) => { if (!r.ok) throw Error("v2.json " + r.status); return r.json(); }),
  ]).then(([b, v]) => { DATA = new Int16Array(b); V2 = v; }, (e) => { failed = true; console.warn("Rin04 VFX data", e); });

  // ---------- world group (its parents cancelled each frame) ----------
  const world = new T.Group(); world.name = "Rin04 VFX world"; world.matrixAutoUpdate = false; stage.effects.add(world);
  const fxGroup = new T.Group(); world.add(fxGroup);
  const camR = new T.Vector3(), camU = new T.Vector3(), camF = new T.Vector3();
  const CAM = { position: new T.Vector3(), quaternion: new T.Quaternion(), matrixWorld: new T.Matrix4(), fov: 50 };
  const _s = new T.Vector3();

  // ---------- primitives (vfxw stage.js, unchanged shaders) ----------
  const NOISE = "float hs(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}";
  const RIBBON = `varying vec2 v;uniform vec3 core,edge;uniform float gain,dark,coreW,seed,tail;${NOISE}
void main(){float age=v.x,a=v.y;float life=pow(max(0.,1.-age),tail)*(1.-smoothstep(.88,1.,age));
 float fib=vn(vec2(age*2.5+seed,a*34.))*.65+vn(vec2(age*7.+seed,a*90.))*.35;
 float n=vn(vec2(age*12.+seed,a*4.));
 float hot=exp(-pow((a-.9)/(.035+.3*coreW),2.))*smoothstep(1.,.955,a);
 float body=smoothstep(.02,.8,a)*smoothstep(1.,.93,a)*(.25+.75*fib);
 float rim=exp(-pow((a-.975)/.018,2.));
 vec3 col=core*hot*(.65+.35*fib)+edge*(body*.55*(1.-.6*hot)+rim*1.2);
 col*=life*gain*(.8+.2*n);
 float d=dark*smoothstep(.0,.25,a)*(1.-smoothstep(.25,.7,a))*smoothstep(.08,.45,age)*(1.-age)*(.5+.5*fib);
 gl_FragColor=vec4(col,clamp(d*life*1.5,0.,.9));}`;
  class Ribbon {
    constructor(max = 96, frag?) {
      this.max = max;
      const g = new T.BufferGeometry();
      this.pos = new T.BufferAttribute(new Float32Array(max * 2 * 3), 3).setUsage(T.DynamicDrawUsage);
      this.q = new T.BufferAttribute(new Float32Array(max * 2 * 2), 2).setUsage(T.DynamicDrawUsage);
      const idx = [];
      for (let i = 0; i < max - 1; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
      g.setAttribute("position", this.pos); g.setAttribute("q", this.q); g.setIndex(idx);
      this.u = { core: { value: new T.Vector3() }, edge: { value: new T.Vector3() }, gain: { value: 1 }, dark: { value: 0 }, coreW: { value: 0.3 }, seed: { value: 0 }, tail: { value: 1.6 } };
      this.mesh = new T.Mesh(g, new T.ShaderMaterial({ ...PREMUL, side: T.DoubleSide, uniforms: this.u,
        vertexShader: "attribute vec2 q;varying vec2 v;void main(){v=q;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: frag || RIBBON }));
      this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
      fxGroup.add(this.mesh);
      this.off();
    }
    off() { this.mesh.visible = false; this.n = 0; }
    set(A, B, ages, o) {
      const n = Math.min(this.max, A.length);
      if (n < 2) return this.off();
      for (let i = 0; i < n; i++) {
        this.pos.setXYZ(2 * i, A[i].x, A[i].y, A[i].z); this.pos.setXYZ(2 * i + 1, B[i].x, B[i].y, B[i].z);
        this.q.setXY(2 * i, ages[i], 0); this.q.setXY(2 * i + 1, ages[i], 1);
      }
      this.pos.needsUpdate = this.q.needsUpdate = true;
      this.mesh.geometry.setDrawRange(0, (n - 1) * 6);
      this.u.core.value.fromArray(o.core); this.u.edge.value.fromArray(o.edge);
      this.u.gain.value = o.gain; this.u.dark.value = o.dark ?? 0; this.u.coreW.value = o.coreW ?? (this.max === 64 ? 0.08 : 0.3); this.u.seed.value = o.seed ?? 0; this.u.tail.value = o.tail ?? 1.6;
      this.mesh.visible = o.gain > 0.002;
    }
  }
  class Thread extends Ribbon {
    constructor() { super(64, `varying vec2 v;uniform vec3 core,edge;uniform float gain,coreW,dark,seed;${NOISE}void main(){float s=v.y*2.-1.,x=abs(s);float fib=vn(vec2(v.x*3.+seed,s*14.))*.5+.5;
    float c=1.-smoothstep(coreW,coreW+.25,x);vec3 col=core*c*(.8+.2*fib)+edge*exp(-pow((x-coreW-.12)/.09,2.))*1.2+edge*exp(-x*x*4.)*.12;
    float d=dark*smoothstep(.55,.85,-s)*(1.-smoothstep(.85,1.,-s));gl_FragColor=vec4(col*gain*(1.-smoothstep(.85,1.,x)),d);}`); }
    through(P, width, o, closed = false) {
      const pts = closed ? [...P, P[0]] : P, A = [], B = [], ages = [];
      for (let i = 0; i < pts.length; i++) {
        const d = new T.Vector3().subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]);
        const side = new T.Vector3().crossVectors(d, camF).normalize().multiplyScalar((Array.isArray(width) ? width[i] : width) / 2);
        A.push(pts[i].clone().sub(side)); B.push(pts[i].clone().add(side)); ages.push(0);
      }
      this.set(A, B, ages, o);
    }
  }
  const BURST = `varying vec2 p;uniform vec3 cA,cB;uniform float gain,rays,seed,coreR,rayLen,ring,ringW,sharp,stretch;${NOISE}
void main(){vec2 q=p;float r=length(q),a=atan(q.y,q.x);
 float k=floor((a/6.2831853+.5)*rays);float n=hs(vec2(k,seed));
 float ray=pow(abs(cos((a/6.2831853+.5)*rays*3.1415926-(n-.5)*1.2)),sharp)*(.35+.65*n);
 float along=1.-smoothstep(.0,rayLen*(.45+.55*hs(vec2(k+7.,seed))),r);
 float core=exp(-r*r/(coreR*coreR));float halo=exp(-r*r/(coreR*coreR*9.));
 float rg=exp(-pow((r-ring)/max(ringW,.002),2.));float fade=1.-smoothstep(.75,1.,r);
 vec3 col=cA*(core*3.+halo*.5)+mix(cA,cB,smoothstep(.08,.7,r))*(ray*along*1.5+rg*1.2);
 gl_FragColor=vec4(col*gain*fade,0.);}`;
  class Burst {
    constructor() {
      this.u = { cA: { value: new T.Vector3() }, cB: { value: new T.Vector3() }, gain: { value: 1 }, rays: { value: 24 }, seed: { value: 0 }, coreR: { value: 0.15 }, rayLen: { value: 0.9 }, ring: { value: 0.5 }, ringW: { value: 0.03 }, sharp: { value: 30 }, stretch: { value: 1 } };
      this.mesh = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ ...PREMUL, uniforms: this.u,
        vertexShader: "varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: BURST }));
      this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; fxGroup.add(this.mesh); this.mesh.visible = false;
    }
    set(pos, sx, sy, roll, o) {
      const m = this.mesh; m.position.copy(pos); m.quaternion.copy(CAM.quaternion); m.rotateZ(roll); m.scale.set(sx, sy, 1);
      m.material.depthTest = !o.noDepth;
      for (const k of ["cA", "cB"]) this.u[k].value.fromArray(o[k]);
      for (const k of ["gain", "rays", "seed", "coreR", "rayLen", "ring", "ringW", "sharp"]) if (o[k] !== undefined) this.u[k].value = o[k];
      m.visible = o.gain > 0.002;
    }
  }
  const DISC = `varying vec2 p;uniform vec3 cA,cB;uniform float gain,ring,ringW,fill,cracks,grow,seed,dark,split;${NOISE}
void main(){float r=length(p),a=atan(p.y,p.x);float fade=1.-smoothstep(.85,1.,r);
 float fib=vn(vec2(a*8.+seed,r*30.))*.5+.5;
 float rg=exp(-pow((r-ring)/max(ringW,.002),2.))*(split>0.?(.6+.4*fib):1.);
 float fl=fill*exp(-r*r*5.);
 vec3 ringC=split>0.?mix(cB,cA,smoothstep(-.12,.12,p.y)):cA;
 vec3 col=(ringC*rg+cB*fl*(split>0.?0.:1.))*gain;float al=0.;
 if(cracks>0.){float nn=vn(vec2(a*3.,r*6.)+seed);
  float best=1.;for(int i=0;i<13;i++){float an=6.2831853*(float(i)+hs(vec2(float(i),seed))*.6)/13.;
   float w=sin(r*9.+float(i))*.08*r+(vn(vec2(r*5.,float(i)+seed))-.5)*.25*r;
   float d=abs(sin(a-an-w))*r;float len=.45+.55*hs(vec2(float(i)+3.,seed));best=min(best,d/(.012+.02*(1.-r))+step(len*grow,r)*9.);}
  float ringc=abs(fract(r*4.+nn*.6)-.5);float c=(1.-smoothstep(.6,1.4,best))+ (1.-smoothstep(.0,.03,ringc))*step(.18,r)*step(r,grow*.9)*.6*nn;
  c*=step(r,grow)*cracks;al=max(al,c*.92+dark*exp(-r*r*3.)*step(r,grow));col+=vec3(1.4,.05,.12)*(1.-smoothstep(.3,1.,best))*cracks*gain*.6*step(r,grow);}
 gl_FragColor=vec4(col*fade,clamp(al*fade,0.,.95));}`;
  const _m4 = new T.Matrix4(), _xA = new T.Vector3(), _zA = new T.Vector3(), _up = new T.Vector3(0, 1, 0);
  class Disc {
    constructor() {
      this.u = { cA: { value: new T.Vector3() }, cB: { value: new T.Vector3() }, gain: { value: 1 }, ring: { value: 0.5 }, ringW: { value: 0.03 }, fill: { value: 0 }, cracks: { value: 0 }, grow: { value: 1 }, seed: { value: 0 }, dark: { value: 0 }, split: { value: 0 } };
      this.mesh = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new T.ShaderMaterial({ ...PREMUL, uniforms: this.u,
        vertexShader: "varying vec2 p;void main(){p=vec2(position.x,-position.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: DISC }));
      this.mesh.frustumCulled = false; this.mesh.renderOrder = -1; fxGroup.add(this.mesh); this.mesh.visible = false;
    }
    set(pos, R, o) {
      if (o.stand) { const n = _s.copy(o.stand).normalize(); _xA.copy(_up).cross(n).normalize(); _zA.copy(_xA).cross(n); this.mesh.position.copy(pos); this.mesh.quaternion.setFromRotationMatrix(_m4.makeBasis(_xA, n, _zA)); }
      else { this.mesh.position.set(pos.x, FLOOR + 0.012 + (o.lift ?? 0), pos.z); this.mesh.quaternion.identity(); }
      this.mesh.scale.set(R, 1, R * (o.sy ?? 1)); this.mesh.material.depthTest = !o.stand;
      for (const k of ["cA", "cB"]) this.u[k].value.fromArray(o[k] ?? [0, 0, 0]);
      for (const k of ["gain", "ring", "ringW", "fill", "cracks", "grow", "seed", "dark", "split"]) this.u[k].value = o[k] ?? (k === "gain" || k === "grow" ? 1 : 0);
      this.mesh.visible = this.u.gain.value > 0.002;
    }
  }
  class Column {
    constructor() {
      this.u = { c: { value: new T.Vector3() }, gain: { value: 1 } };
      this.mesh = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 32, 1, true).translate(0, 0.5, 0), new T.ShaderMaterial({ ...PREMUL, side: T.DoubleSide, uniforms: this.u,
        vertexShader: "varying vec3 n,vw;varying float y;void main(){y=position.y;vec4 q=modelViewMatrix*vec4(position,1.);vw=normalize(-q.xyz);n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*q;}",
        fragmentShader: "varying vec3 n,vw;varying float y;uniform vec3 c;uniform float gain;void main(){float f=pow(abs(dot(n,vw)),2.2);float t=(1.-smoothstep(.2,1.,y))*smoothstep(0.,.04,y);vec3 col=c*f*t*(1.+2.*f*f);gl_FragColor=vec4(col*gain,0.);}" }));
      this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; fxGroup.add(this.mesh); this.mesh.visible = false;
    }
    set(pos, r, h, c, gain) { this.mesh.position.set(pos.x, FLOOR, pos.z); this.mesh.scale.set(r, h, r); this.u.c.value.fromArray(c); this.u.gain.value = gain; this.mesh.visible = gain > 0.002; }
  }
  class Spikes {
    constructor(max = 160) {
      const g = new T.ConeGeometry(1, 1, 4, 1).translate(0, 0.5, 0);
      this.mesh = new T.InstancedMesh(g, new T.ShaderMaterial({ transparent: false,
        vertexShader: `varying float y;varying vec3 d,n,vw;void main(){y=position.y;d=instanceColor;vec4 q=modelViewMatrix*instanceMatrix*vec4(position,1.);vw=normalize(-q.xyz);n=normalize(normalMatrix*mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*q;}`,
        fragmentShader: `varying float y;varying vec3 d,n,vw;void main(){float f=1.-abs(dot(n,vw));vec3 c;
       if(d.z<.5){c=vec3(.42,.27,.08)+vec3(2.6,1.7,.6)*d.x*(.35+.9*y)+vec3(3.,2.8,2.4)*d.y*(1.-y*.5)+vec3(1.8,1.,.3)*pow(f,3.)*d.x;}
       else{c=vec3(.02,.01,.016)+vec3(2.0,.04,.16)*pow(f,4.)*d.x+vec3(.5,.02,.06)*(1.-y)*d.x*.4+vec3(1.4,.1,.2)*d.y*(1.-y);}
       gl_FragColor=vec4(c,1.);}` }), max);
      this.mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3);
      this.mesh.frustumCulled = false; fxGroup.add(this.mesh); this.o = new T.Object3D(); this.n = 0; this.max = max; this.mesh.count = 0; this.mesh.visible = false;
    }
    begin() { this.n = 0; }
    add(base, dir, w, h, glow, flash, mode) {
      if (this.n >= this.max || h < 0.005) return;
      const o = this.o; o.position.copy(base); o.quaternion.setFromUnitVectors(_up, _s.copy(dir).normalize()); o.scale.set(w, h, w); o.updateMatrix();
      this.mesh.setMatrixAt(this.n, o.matrix); this.mesh.instanceColor.setXYZ(this.n, glow, flash, mode); this.n++;
    }
    end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; this.mesh.visible = this.n > 0; }
  }
  class Sprites {
    constructor(max, mode) {
      const g = new T.PlaneGeometry(1, 1);
      const frag = mode === "spark"
        ? "varying vec2 p;varying vec3 d;void main(){float x=abs(p.x)*2.,y=p.y+.5;float s=exp(-x*x*6.)*smoothstep(0.,.25,y)*(1.-smoothstep(.6,1.,y));gl_FragColor=vec4(d*s,0.);}"
        : "varying vec2 p;varying vec3 d;" + NOISE + "void main(){float r=length(p)*2.;float n=vn(p*4.+d.y*17.)*.6+vn(p*9.+d.y*5.)*.4;float a=(1.-smoothstep(.2,1.,r))*n*d.x;gl_FragColor=vec4(vec3(.02,.012,.016)*a,a);}";
      this.mesh = new T.InstancedMesh(g, new T.ShaderMaterial({ ...PREMUL, side: T.DoubleSide,
        uniforms: { cr: { value: camR }, cu: { value: camU } },
        vertexShader: `uniform vec3 cr,cu;varying vec2 p;varying vec3 d;void main(){p=position.xy;d=instanceColor;
        vec3 c=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;vec3 ax=(modelMatrix*instanceMatrix*vec4(0.,1.,0.,0.)).xyz;float w=length((instanceMatrix*vec4(1.,0.,0.,0.)).xyz);
        vec3 up=ax;vec3 vd=normalize(cameraPosition-c);vec3 side=normalize(cross(up,vd))*w;
        ${mode === "spark" ? "vec3 wp=c+side*position.x+up*position.y;" : "vec3 wp=c+(cr*position.x+cu*position.y)*w;"}
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`, fragmentShader: frag }), max);
      this.mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3);
      this.mesh.frustumCulled = false; this.mesh.renderOrder = mode === "spark" ? 3 : 2; fxGroup.add(this.mesh); this.o = new T.Object3D(); this.max = max; this.n = 0; this.mesh.count = 0; this.mesh.visible = false;
    }
    begin() { this.n = 0; }
    add(pos, axis, w, data) {
      if (this.n >= this.max) return;
      const o = this.o, len = axis.length(); if (len < 1e-5) return;
      o.position.copy(pos); o.quaternion.setFromUnitVectors(_up, _s.copy(axis).divideScalar(len)); o.scale.set(w, len, w); o.updateMatrix();
      this.mesh.setMatrixAt(this.n, o.matrix); this.mesh.instanceColor.setXYZ(this.n, data[0], data[1], data[2]); this.n++;
    }
    end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; this.mesh.visible = this.n > 0; }
  }

  // ---------- the clip being drawn: key points from keys.bin, mapped to the world by W ----------
  let FLOOR = 0;
  const CX = { run: null, clip: null, id: "", g: null, W: new T.Matrix4(), Wi3: new T.Matrix3(), foe: new T.Vector3(), H: 1.7 };
  const p0 = new T.Vector3(), p1 = new T.Vector3(), p2 = new T.Vector3(), p3 = new T.Vector3();
  function raw(k, i, out) {
    const c = CX.clip, j = Math.max(0, Math.min(c.n - 1, i)), b = (c.o + j) * REC + k * 3;
    return out.set(DATA[b] / SP, DATA[b + 1] / SP, DATA[b + 2] / SP);
  }
  // clip-frame point of key k at fractional frame f (Catmull-Rom through the 60 fps samples; the stage sampled the clip at 240)
  function sampleC(k, f, out) {
    const n = CX.clip.n, x = Math.max(0, Math.min(n - 1, f)), i = Math.floor(x), u = x - i;
    raw(k, i, p1); if (u < 1e-4) return out.copy(p1);
    raw(k, i - 1, p0); raw(k, i + 1, p2); raw(k, i + 2, p3);
    const u2 = u * u, u3 = u2 * u;
    const a = -0.5 * u3 + u2 - 0.5 * u, b = 1.5 * u3 - 2.5 * u2 + 1, c = -1.5 * u3 + 2 * u2 + 0.5 * u, d = 0.5 * u3 - 0.5 * u2;
    return out.set(p0.x * a + p1.x * b + p2.x * c + p3.x * d, p0.y * a + p1.y * b + p2.y * c + p3.y * d, p0.z * a + p1.z * b + p2.z * c + p3.z * d);
  }
  function sample(name, f, out = new T.Vector3()) { return sampleC(IX[name], f, out).applyMatrix4(CX.W); }
  const core = (i, f, out?) => sample(KEY[3 + i], f, out);
  function chain(f) { const P = [sample("Socket_Weapon_Base", f)]; for (let i = 0; i < 16; i++) P.push(core(i, f)); P.push(sample("A03 • Terminus", f), sample("Socket_Weapon_Tip", f)); return P; }
  function along(P, s) {
    let L = 0; const d = []; for (let i = 1; i < P.length; i++) { d.push(P[i].distanceTo(P[i - 1])); L += d.at(-1); }
    let t = s * L; for (let i = 0; i < d.length; i++) { if (t <= d[i] || i === d.length - 1) return P[i].clone().lerp(P[i + 1], d[i] ? Math.min(1, t / d[i]) : 0); t -= d[i]; }
  }
  const held = (i, f) => { const c = CX.clip, j = Math.max(0, Math.min(c.n - 1, Math.round(f))); return DATA[(c.o + j) * REC + O_HELD + i] / SH; };
  // the model-space matrix of clip frame f: Ry(-turn) T(-P)
  const _rot = new T.Matrix4(), _tr = new T.Matrix4();
  function frameMatrix(clip, f, out) {
    const n = clip.n, x = Math.max(0, Math.min(n - 1, f)), i = Math.floor(x), u = x - i, j = Math.min(n - 1, i + 1), A = (clip.o + i) * REC, B = (clip.o + j) * REC;
    const L = (o, s) => (DATA[A + o] * (1 - u) + DATA[B + o] * u) / s;
    _rot.makeRotationY(-L(O_TURN, ST)); _tr.makeTranslation(-L(O_PATH, SP), -L(O_PATH + 1, SP), -L(O_PATH + 2, SP));
    return out.multiplyMatrices(_rot, _tr);
  }
  // design camera of clip frame f in the world: [px, py, pz, tx, ty, tz, lens]
  const camOut = [0, 0, 0, 0, 0, 0, 0];
  function cams(f) {
    const c = CX.clip, j = Math.max(0, Math.min(c.n - 1, Math.round(f))), b = (c.o + j) * REC + O_CAM;
    _s.set(DATA[b] / SP, DATA[b + 1] / SP, DATA[b + 2] / SP).applyMatrix4(CX.W); camOut[0] = _s.x; camOut[1] = _s.y; camOut[2] = _s.z;
    _s.set(DATA[b + 3] / SP, DATA[b + 4] / SP, DATA[b + 5] / SP).applyMatrix4(CX.W); camOut[3] = _s.x; camOut[4] = _s.y; camOut[5] = _s.z;
    camOut[6] = DATA[b + 6] / SL; return camOut.slice();
  }

  // ---------- ghosts: copies of Rin posed at an earlier frame of the take ----------
  const ghosts = []; let ghostUsed = 0;
  const clipByName = Object.fromEntries(animations.map((a) => [a.name, a]));
  const _gm = new T.Matrix4(), _mir = new T.Matrix4(), _off = new T.Vector3(), _c = new T.Vector3();
  function addGhost() {
    const g = cloneSkinned(model), mat = new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false, side: T.DoubleSide });
    // a faint dark copy: the 10 largest meshes (body, dress, hair, W04) carry the silhouette; the small parts would cost
    // 25 more draw calls per ghost
    const parts = []; g.traverse((q) => { if (q.isMesh) { q.material = mat; q.frustumCulled = false; q.renderOrder = 2; q.castShadow = q.receiveShadow = false; parts.push(q); } });
    parts.sort((a, b) => b.geometry.attributes.position.count - a.geometry.attributes.position.count).slice(GHOST_PARTS).forEach((q) => (q.visible = false));
    g.matrixAutoUpdate = false; const mx = new T.AnimationMixer(g); world.add(g); ghosts.push({ g, mat, mx, anim: null, act: null });
    return g;
  }
  // One ghost exists from the start, hidden, so the game's warm-up compiles its program (see the pools below).
  addGhost().visible = false;
  function ghost(t, o = {}) {
    const anim = clipByName[CX.id]; if (!anim) return;
    if (ghostUsed >= ghosts.length) {
      if (ghosts.length >= 4) return;
      addGhost();
    }
    const G = ghosts[ghostUsed++];
    if (G.anim !== anim) { G.mx.stopAllAction(); G.act = G.mx.clipAction(anim); G.act.play(); G.anim = anim; }
    const tt = Math.max(0, Math.min(CX.clip.n - 1, t));
    G.act.time = tt / 60; G.mx.update(0); G.g.visible = true;
    G.mat.color.fromArray(o.color ?? [0, 0, 0]); G.mat.opacity = o.alpha ?? 0.5; G.mat.blending = o.add ? T.AdditiveBlending : T.NormalBlending;
    // world = W * [offset * mirror] * inverse(frameMatrix(t)): the pose of frame t back in the clip frame, then into the world
    frameMatrix(CX.clip, tt, _gm).invert();
    if (o.mirror) { sampleC(IX.Socket_Ground_Center, tt, _c); _mir.makeScale(-1, 1, 1).setPosition(2 * _c.x, 0, 0); _gm.premultiply(_mir); }
    if (o.offset) { _off.copy(o.offset).applyMatrix3(CX.Wi3); _gm.premultiply(_tr.makeTranslation(_off.x, _off.y, _off.z)); }
    G.g.matrix.multiplyMatrices(CX.W, _gm); G.g.matrixWorldNeedsUpdate = true;
  }

  // ---------- the toolbox the moves use (stage.js FX) ----------
  const pools = { ribbon: [], thread: [], burst: [], disc: [], column: [] };
  const make = { ribbon: () => new Ribbon(), thread: () => new Thread(), burst: () => new Burst(), disc: () => new Disc(), column: () => new Column() };
  const used = { ribbon: 0, thread: 0, burst: 0, disc: 0, column: 0 };
  const CAP = { ribbon: 40, thread: 16, burst: 40, disc: 16, column: 8 };
  const DUMMY = { set() {}, through() {} };
  function take(kind) { const p = pools[kind]; if (used[kind] >= p.length) { if (p.length >= CAP[kind]) return DUMMY; p.push(make[kind]()); } return p[used[kind]++]; }
  // Nothing compiles mid-fight (docs/architecture.md): one of each kind is made now, hidden, so the game's warm-up
  // (render.ts warmup(), which compiles hidden objects too) builds its program; the rest of a pool reuses it.
  for (const k in pools) pools[k].push(make[k]());
  const spikes = new Spikes(220), sparks = new Sprites(900, "spark"), smoke = new Sprites(120, "smoke");
  const FX = {
    H: () => CX.H, sample, core, chain, along, held, env, hash, sm, sat, foe: () => new T.Vector3(CX.foe.x, FLOOR, CX.foe.z), camera: CAM, V: (x, y, z) => new T.Vector3(x, y, z),
    sweep(f, t0, t1, life, s0, s1, o) {
      const a = Math.max(t0, f - life), b = Math.min(f, t1);
      if (b - a < 0.25) return;
      const A = [], B = [], ages = [];
      for (let t = a; t <= b + 1e-6; t += 1 / SUB) {
        const P = chain(t), age = sat((f - t) / life); let q0 = along(P, s0), q1 = along(P, s1);
        if (o.ext) q1 = q1.clone().addScaledVector(q1.clone().sub(q0), o.ext);
        q0 = q0.clone().lerp(q1, (o.taper ?? 0.8) * Math.pow(age, 1.1)); A.push(q0); B.push(q1); ages.push(age);
      }
      take("ribbon").set(A, B, ages, o);
    },
    track(f, t0, t1, life, fn, width, o) {
      const a = Math.max(t0, f - life), b = Math.min(f, t1);
      if (b - a < 0.25) return;
      let A = [], B = [], ages = [];
      const flush = () => { if (A.length > 1) take("ribbon").set(A, B, ages, o); A = []; B = []; ages = []; };
      for (let t = a; t <= b + 1e-6; t += 1 / SUB) {
        if (o.keep && !o.keep(t)) { flush(); continue; }
        const p = fn(t), q2 = fn(t + 0.25), d = q2.clone().sub(p); const side = new T.Vector3().crossVectors(d, o.flat ? _up : camF).normalize();
        const age = sat((f - t) / life), w = width * (o.taper === false ? 1 : 1 - 0.7 * age);
        A.push(p.clone().addScaledVector(side, -w)); B.push(p.clone().addScaledVector(side, w * 0.25)); ages.push(age);
      }
      flush();
    },
    thread(P, w, o, closed) { take("thread").through(P, w, o, closed); },
    burst(pos, sx, sy, roll, o) { take("burst").set(pos, sx, sy, roll, o); },
    disc(pos, R, o) { take("disc").set(pos, R, o); },
    column(pos, r, h, c, g) { take("column").set(pos, r, h, c, g); },
    ghost,
    spike: (...a) => spikes.add(...a),
    spark: (...a) => sparks.add(...a),
    smoke: (...a) => smoke.add(...a),
  };
  // branches (stage.js): miss drops what sits at the contact, cancel fades what is on screen over CANCEL_FADE frames
  function branchFX(k, missAt, foe) {
    const near = (p, o) => missAt && ((o && o.onHit) || (p && p.distanceTo && p.distanceTo(foe) < MISS_R));
    const g = (o) => ({ ...(o || {}), gain: (o && o.gain !== undefined ? o.gain : 1) * k });
    return {
      ...FX,
      track: (f, t0, t1, life, fn, w, o) => FX.track(f, t0, t1, life, fn, w, g(o)),
      sweep: (f, t0, t1, life, s0, s1, o) => FX.sweep(f, t0, t1, life, s0, s1, g(o)),
      thread: (P, w, o, c) => FX.thread(P, w, g(o), c),
      burst: (pos, sx, sy, roll, o) => near(pos, o) || FX.burst(pos, sx, sy, roll, g(o)),
      disc: (pos, R, o) => near(pos) || FX.disc(pos, R, g(o)),
      column: (pos, r, h, c, gg) => near(pos) || FX.column(pos, r, h, c, (gg ?? 1) * k),
      ghost: (t, o = {}) => FX.ghost(t, { ...o, alpha: (o.alpha ?? 0.5) * k }),
      spike: (base, dir, w, h, glow, flash, mode) => near(base) || FX.spike(base, dir, w, h, glow * k, flash * k, mode),
      spark: (p, len, w, c) => near(p) || FX.spark(p, len, w, c.map((x) => x * k)),
      smoke: (p, up, size, d) => near(p) || FX.smoke(p, up, size, [d[0] * k, d[1], d[2]]),
    };
  }
  const _foe = new T.Vector3();
  function runMove(fn, f, m, opts, view) {
    const c = opts.cancelAt, cut = c !== undefined && c !== null && m.start <= c && f > c;
    const k = cut ? Math.max(0, 1 - (f - c) / CANCEL_FADE) : 1;
    if (cut && k <= 0) return;
    const missAt = opts.miss && m.hits.length ? f >= m.hits[0] - 1 : false;
    if (k === 1 && !missAt && !(c !== undefined && c !== null && m.start <= c)) return fn(f, m, FX, view);
    const mm = c !== undefined && c !== null && m.start <= c ? { ...m, hits: m.hits.map((h) => (h > c ? 1e6 : h)) } : m;
    _foe.copy(CX.foe); _foe.y = FLOOR + 1.0;
    const before = { dim: view.dim, flash: view.flash, blur: view.blur, shake: view.shake, invert: view.invert };
    fn(f, mm, branchFX(k, missAt, _foe), view);
    if (missAt) { view.flash = before.flash; view.blur = before.blur; view.shake = before.shake; view.invert = before.invert; }
    else if (k < 1) for (const x of ["flash", "blur", "shake", "invert"]) view[x] = before[x] + (view[x] - before[x]) * k;
    if (k < 1) view.dim = before.dim - (before.dim - view.dim) * k;
  }

  // ---------- R's cinematic layer and V2 in the world ----------
  // R was staged for its storyboard camera. The game has no such camera yet, so (api.storyboard false) the shot that places
  // each scene's sky (eclipse, the rim behind her hand) is the game camera as it was at that scene's first frame, and V2's
  // cinematic screen layer is laid on the game camera; with a storyboard camera in the game set api.storyboard = true.
  function shot(f0) {
    if (api.storyboard || !CX.run) return cams(f0);
    const memo = (CX.run.shots ||= {});
    if (!memo[f0]) { const fw = new T.Vector3().setFromMatrixColumn(CAM.matrixWorld, 2).negate(); memo[f0] = [CAM.position.x, CAM.position.y, CAM.position.z, CAM.position.x + fw.x, CAM.position.y + fw.y, CAM.position.z + fw.z, 10.125 / Math.tan((CAM.fov * Math.PI) / 360)]; }
    return memo[f0];
  }
  const ULT = makeUlt({ T, scene: fxGroup, PREMUL, cams: (f) => cams(f), cal: META.groups.m6?.cal, shot });
  // Rin 033: R short (Held_Burst) draws ULT.S; like R it is a cinematic, kept whole on a miss
  const MOVES = { ...HAND, R: ULT.R, Held_Burst: ULT.S };
  const RX = createRinFX(fxGroup, CAM, { cap: 120000, brushes: 1024, crystals: 192, ribbon: 8000 }), VW = createV2World(RX);
  const dcam = new T.PerspectiveCamera();
  function designAt(f, mv, cal) {
    const c = cams(f); dcam.position.set(c[0], c[1], c[2]); dcam.lookAt(c[3], c[4], c[5]); dcam.updateMatrixWorld();
    if (mv.char == null && !api.storyboard) dcam.matrixWorld.copy(CAM.matrixWorld);   // cinematic scene: on the game's shot
    const R = new T.Vector3().setFromMatrixColumn(dcam.matrixWorld, 0), U = new T.Vector3().setFromMatrixColumn(dcam.matrixWorld, 1), F = new T.Vector3().setFromMatrixColumn(dcam.matrixWorld, 2).negate();
    const head = sample("Socket_Head", f), G = sample("Socket_Ground_Center", f);
    const low = Math.min(sample("Socket_Foot_L", f).y, sample("Socket_Foot_R", f).y) - 0.06;
    const B = new T.Vector3(G.x, (head.y + 0.13 + low) / 2, G.z);
    if (mv.char == null) {
      const cp = CAM.position.clone(), d = Math.max(0.3, B.clone().sub(cp).dot(F)), m = (2 * d * Math.tan((CAM.fov * Math.PI) / 360)) / 900;
      return { B: cp.addScaledVector(F, d), R, U, F, sx: cal.sx ?? 1, sy: cal.sy ?? 1, m, sinE: Math.max(0.15, -F.y), G: G.setY(FLOOR) };
    }
    return { B, R, U, F, sx: cal.sx ?? cal.size ?? 1, sy: cal.sy ?? cal.size ?? 1, m: CX.H / (mv.char * 9), sinE: Math.max(0.15, -F.y), G: G.setY(FLOOR) };
  }
  const v2For = {};
  function v2moves(id, g) {
    if (v2For[id]) return v2For[id];
    const list = []; for (const k in V2) if (k.startsWith(g + ":") && V2[k].clip === id) list.push({ id: k.slice(g.length + 1), ...V2[k] });
    return (v2For[id] = list);
  }
  function playV2(f, opts) {
    let n = 0; const g = CX.g, CAL = g.cal || {};
    for (const mv of v2moves(CX.id, CX.gid)) {
      const vt = mv.t_ref + ((f - mv.hit) / 60) * (mv.rate ?? 1);
      if (mv.cut && (f < mv.start || f >= mv.next)) continue;
      if (!mv.cut && (vt < mv.t0 - 0.3 || vt > mv.t1 + 0.3 || f < mv.start - FADE || f > (mv.next ?? 1e9) + FADE)) continue;
      let k = mv.cut ? 1 : Math.min(1, (vt - mv.t0 + 0.3) * 60 / FADE, (mv.t1 + 0.3 - vt) * 60 / FADE, (f - mv.start + FADE) / FADE, ((mv.next ?? 1e9) + FADE - f) / FADE);
      const c = opts.cancelAt; if (c !== undefined && c !== null && mv.start <= c && f > c) k *= Math.max(0, 1 - (f - c) / 6);
      const cal = CAL[mv.id] || {};
      k *= cal.mul ?? 1;
      if (k <= 0) continue;
      const miss = opts.miss && f >= mv.hit - 1, cut = c !== undefined && c !== null && mv.start <= c && c < mv.hit;
      const D = designAt(f, mv, cal);
      // game camera: the layout was fitted to the design camera (Rin small, grey stage, no bloom); scale it down round her body
      const gk = api.storyboard ? null : api.game[mv.id];
      if (gk) { D.m *= gk.size ?? 1; k *= gk.expo ?? 1; }
      const w = mv.win, peak = mv.hit + (w.peak_t - mv.t_ref) * 60;
      const we = env(f - peak, w.rise, Math.max(0, w.hold - 1), w.fall) * (miss || cut ? 0.15 : 1), hot = (cal.hot ?? 0) * we * opts.core;
      const fp = _foe.copy(CX.foe).setY(FLOOR + 1.0);
      VW.play(mv, vt, D, { cloud: gk?.cloud ?? 1, mul: k, expo: cal.expo ?? 1, tail: cal.tail ?? 1, hot, wenv: (cal.cap ?? 0.8) + (1 - (cal.cap ?? 0.8)) * we, all: V2._all, contact: !(miss || cut), miss: miss ? { foe: fp.clone(), r: MISS_R } : null });
      if (cal.flash && !(miss || cut)) { const at = fp.distanceTo(D.B) < 2.5 ? fp.clone() : D.B;
        VW.flash(D, at, 150 * Math.sqrt(w.white) * (gk?.size ?? 1), cal.flash * (gk?.flash ?? 1) * we * k * opts.core, (cal.fhot ?? 1) * we * k * opts.core); }
      n++;
    }
    return n;
  }

  // ---------- runs: the take now, and takes that just ended (fading over CANCEL_FADE frames) ----------
  const runs = []; let cur = null, clock = 0, lastF = 0, lastTake = "", lastRun = -1;
  const stats = { ms: 0, live: 0, v2: 0, ghosts: 0, verts: 0, brushes: 0, crystals: 0, ribbon: 0, take: "", f: 0, ready: false };
  const _W = new T.Matrix4();
  function enter(run, f, opts, view) {
    CX.run = run; CX.clip = run.clip; CX.id = run.id; CX.gid = run.clip.g; CX.g = META.groups[run.clip.g]; CX.H = CX.g.H; CX.W.copy(run.W); CX.Wi3.setFromMatrix4(_W.copy(run.W).invert());
    const m = run.m, fn = MOVES[run.id];
    // Rin 040: Clash_Finisher reuses Held_Burst inside the clash cutscene, which stages its own effects
    if (fn && !opts.staged && f >= m.start - 2 && f <= (m.next ?? m.start + 200) + CANCEL_FADE + 2) runMove(fn, f, m, opts, view);
    stats.v2 += playV2(f, opts);
  }

  function hook(camera: T.Camera, take: string, time: number, ctx: StageCtx, view: StageView, run = 0) {
    const t0 = performance.now();
    stats.ready = !!DATA;
    world.visible = api.enabled;
    if (!DATA || failed || !api.enabled) return;
    // world group: cancel the parents so children are in world space
    stage.effects.updateWorldMatrix(true, false); world.matrix.copy(stage.effects.matrixWorld).invert(); world.matrixWorldNeedsUpdate = true;
    camera.updateMatrixWorld();
    CAM.matrixWorld.copy(camera.matrixWorld); CAM.matrixWorld.decompose(CAM.position, CAM.quaternion, _s); CAM.fov = camera.fov ?? 50;
    camR.setFromMatrixColumn(camera.matrixWorld, 0); camU.setFromMatrixColumn(camera.matrixWorld, 1); camF.setFromMatrixColumn(camera.matrixWorld, 2).negate();
    model.updateWorldMatrix(true, false);
    FLOOR = 0;
    const f = time * 60;
    // the clock that ages fading runs: frames of whatever take is playing
    const fresh = take !== lastTake || run !== lastRun || f < lastF - 0.5;
    clock += fresh ? Math.max(0, f) : Math.max(0, f - lastF);
    if (fresh) {
      if (cur) { cur.cancelAt = cur.f; cur.since = clock - Math.max(0, f); runs.push(cur); }
      const clip = META.clips[take];
      cur = clip ? { id: take, clip, W: new T.Matrix4(), m: { id: take, start: 0, hits: clip.hits, next: clip.next }, f, landed: false, cancelAt: null } : null;
    }
    lastTake = take; lastRun = run; lastF = f;
    // reset the pools
    for (const k in used) used[k] = 0;
    spikes.begin(); sparks.begin(); smoke.begin(); ghostUsed = 0; stats.v2 = 0;
    ULT.reset();
    RX.begin(f / 60, camera);
    const core = ctx.reduceFlash ? 0.5 : 1;
    // runs that ended: frozen where they were, their clock running on, fading
    for (let i = runs.length - 1; i >= 0; i--) {
      const r = runs[i], fr = r.cancelAt + (clock - r.since);
      if (fr - r.cancelAt > Math.max(CANCEL_FADE, FADE) + 1) { runs.splice(i, 1); continue; }
      CX.foe.copy(ctx.foe);
      enter(r, fr, { cancelAt: r.cancelAt, miss: r.id !== "R" && r.id !== "Held_Burst" && !r.landed, core, staged: ctx.staged }, view);
    }
    if (cur) {
      cur.f = f; cur.landed = ctx.landed;
      frameMatrix(cur.clip, f, cur.W).premultiply(model.matrixWorld);
      CX.foe.copy(ctx.foe);
      // R's layer plays whether the hits land or not (the m6 stage dropped it on a miss)
      enter(cur, f, { cancelAt: null, miss: cur.id !== "R" && cur.id !== "Held_Burst" && !ctx.landed, core, staged: ctx.staged }, view);
    }
    const rs = RX.end();
    for (const k in pools) pools[k].forEach((e, i) => { if (i >= used[k]) e.mesh.visible = false; });
    spikes.end(); sparks.end(); smoke.end(); ghosts.forEach((G, i) => { if (i >= ghostUsed) G.g.visible = false; });
    stats.ms = performance.now() - t0; stats.live = Object.values(used).reduce((a, n) => a + n, 0); stats.ghosts = ghostUsed; Object.assign(stats, rs); stats.take = take; stats.f = f;
  }
  stage.add(hook);
  // what a test can read (tests/rin04-vfx.mjs, through the group's userData): the draw time of the last frame, live pieces,
  // and the clip-frame mapping for a check against the bones; `enabled` switches the layer off for a cost baseline
  const api = {
    enabled: true, storyboard: false, world, stats,
    /** per V2 move, for the game camera only: size (layout scale round her body), expo, cloud (soft stamps), flash */
    // Fitted 18/12/2026 (work/rin-kit04/game/fit7.mjs): the design camera framed Rin 30 px tall on a grey stage, so at the
    // game camera K, B4 and N flooded the screen and hid her. Smaller round her body, fewer soft clouds, a little dimmer.
    game: {
      K: { size: 0.6, cloud: 0.5, expo: 0.8, flash: 0.6 },
      B4: { size: 0.7, cloud: 0.3, expo: 0.85, flash: 0.6 },
      N: { size: 0.8, cloud: 0.5, expo: 0.85, flash: 0.7 },
    } as Record<string, { size?: number; expo?: number; cloud?: number; flash?: number }>,
    probe(take: string, f: number, name: string) {
      const clip = META.clips[take]; if (!clip || !DATA) return null;
      const keep = CX.clip; CX.clip = clip; const W = frameMatrix(clip, f, new T.Matrix4()).premultiply(model.matrixWorld);
      const p = sampleC(IX[name], f, new T.Vector3()).applyMatrix4(W); CX.clip = keep; return p.toArray();
    },
    visible() { let n = 0; world.traverseVisible((o) => { if (o.isMesh) n++; }); return n; },
  };
  world.userData.vfx = api;
  return api;
}
