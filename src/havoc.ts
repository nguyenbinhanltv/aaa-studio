// Havoc VFX building blocks: spatial tears, ground sigils and
// fissures, energy pillars, ripple spheres, crystal shards and micro-particles.
// Everything is pooled and instanced; nothing allocates or compiles after warm-up.
import * as T from "three";
import { noise } from "./world";
import { theme } from "./theme";
const V = T.Vector3;
const TAU = Math.PI * 2;
const lib =
  noise +
  `
vec2 hash2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
// x: distance to the nearest cell point, y: distance to the nearest cell border.
vec2 voro(vec2 x){vec2 n=floor(x),f=fract(x);float a=8.,b=8.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j));vec2 r=g+hash2(n+g)-f;float d=dot(r,r);
 if(d<a){b=a;a=d;}else if(d<b)b=d;}
 return vec2(sqrt(a),sqrt(b)-sqrt(a));}
`;
// Premultiplied blending: rgb is added, alpha lays down ink. One pass gives
// a dark void core under a glowing rim.
const premultiplied = {
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
  blending: T.CustomBlending,
  blendSrc: T.OneFactor,
  blendDst: T.OneMinusSrcAlphaFactor,
} as const;
const rand = (a: number, b: number) => a + Math.random() * (b - a);

class Pool<S extends { life: number }> {
  private cursor = 0;
  constructor(public slots: S[]) {}
  // Prefer a free slot; when the pool is saturated recycle the oldest request.
  take() {
    const n = this.slots.length;
    for (let i = 0; i < n; i++) {
      const s = this.slots[(this.cursor + i) % n];
      if (s.life <= 0) {
        this.cursor = (this.cursor + i + 1) % n;
        return s;
      }
    }
    return this.slots[this.cursor++ % n];
  }
}
// vfx-r39: upload only the live slots (the first k, packed this frame) of each attribute, not the whole pool.
function upload(k: number, attrs: readonly T.BufferAttribute[]) {
  for (const a of attrs) {
    a.clearUpdateRanges();
    a.addUpdateRange(0, k * a.itemSize);
    a.needsUpdate = true;
  }
}
function attribute(g: T.BufferGeometry, name: string, n: number, size: number) {
  const a = new T.InstancedBufferAttribute(new Float32Array(n * size), size);
  a.setUsage(T.DynamicDrawUsage);
  g.setAttribute(name, a);
  return a;
}

// ---- Cuts: camera-facing light-lines and jagged spatial tears -----------------
const cutVertex = `attribute vec3 iA,iD,iC;attribute vec4 iP;attribute float iS;
varying vec2 v;varying vec4 q;varying vec3 c;varying float seed,asp;
void main(){v=position.xy;q=iP;c=iC;seed=iS;asp=length(iD)/iP.x;
 vec3 w=iA+iD*position.x;
 vec3 side=normalize(cross(iD,cameraPosition-w));
 w+=side*position.y*iP.x;
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
const cutFragment =
  lib +
  `varying vec2 v;varying vec4 q;varying vec3 c;varying float seed,asp;
float saw(float k,float s){return mix(hash(vec2(floor(k),s)),hash(vec2(floor(k)+1.,s)),fract(k))-.5;}
void main(){
 float age=q.y,jag=q.z,vd=q.w;
 if(v.x*.5+.5>smoothstep(0.,.1,age)*1.03)discard;
 float k=v.x*5.+seed*31.;
 float zig=(saw(k,seed*7.)+saw(k*3.7,seed*3.)*.32)*jag;
 float lens=pow(max(0.,1.-v.x*v.x),.6);
 float open=lens*(1.-smoothstep(.5,1.,age))*(.35+.65*smoothstep(0.,.16,age));
 float d=abs(v.y-zig)/max(open,.002);
 if(d>1.)discard;
 float n=fb(vec2(v.x*9.+seed*5.,v.y*4.+age*2.));
 float keep=smoothstep(0.,.14,n+.25-smoothstep(.55,1.,age)*1.2);
 // Keep the rim a few centimetres thick however wide the tear opens.
 float sharp=max(6.,q.x*open/.035);
 float rim=exp(-pow((d-vd)*sharp,2.));
 float core=smoothstep(1./sharp,.0,abs(d-vd));
 vec3 g=c*(rim*2.4+(1.-d)*(1.-d)*.5)+vec3(3.2)*core*core;
 float hole=vd>0.?smoothstep(vd,vd-1.5/sharp,d):0.;
 vec2 sp=vec2(v.x*asp,v.y)*2.6+seed*5.;
 vec3 deep=vec3(.012,.0,.03)+c*(1.6*smoothstep(.07,.0,voro(sp).x)+.1*fb(sp*.7+age));
 gl_FragColor=vec4((g*(1.-hole*.85)+deep*hole)*keep,hole*.96*keep);}`;

// ---- Ground and sky decals ----------------------------------------------------
const decalVertex = `attribute vec4 iP;attribute vec3 iC;varying vec2 v;varying vec4 q;varying vec3 c;
void main(){v=position.xz;q=iP;c=iC;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`;
const decalFragment =
  lib +
  `uniform float time;varying vec2 v;varying vec4 q;varying vec3 c;
float dash(float a,float n,float s){return step(.5,hash(vec2(floor(a*n),s)))*step(.22,fract(a*n));}
float tri(float a,float r){return cos(floor(.5+a*3./6.2832)*6.2832/3.-a)*r;}
void main(){
 float age=q.x,kind=q.y,seed=q.z,spin=q.w;
 float r=length(v),a0=atan(v.y,v.x);
 vec3 glow=vec3(0.);float dark=0.;
 float keep=smoothstep(0.,.12,fb(v*3.+seed*9.)+.22-smoothstep(.6,1.,age)*1.25)*(1.-smoothstep(.85,1.,age));
 if(kind<.5){
  // Tacet frequency sigil.
  float R=r/max(smoothstep(0.,.18,age),.001);
  if(R>1.)discard;
  float a=a0+spin*time+seed,a2=a0-spin*time*1.7;
  float g=smoothstep(.012,.0,abs(R-.94))+smoothstep(.007,.0,abs(R-.86))*.8+smoothstep(.008,.0,abs(R-.5));
  float wave=.69+.035*sin(a*9.+time*5.)*sin(a*3.-time*2.)+.018*sin(a*31.+time*9.);
  g+=smoothstep(.014,.0,abs(R-wave));
  g+=step(.885,R)*step(R,.915)*dash(a/6.2832,48.,seed)*.55;
  g+=smoothstep(.03,.02,abs(R-.585))*dash(a2/6.2832,18.,seed+3.);
  g+=(smoothstep(.012,.0,abs(tri(a,R)-.25))+smoothstep(.012,.0,abs(tri(a+1.0472,R)-.25)))*step(R,.5);
  g+=exp(-R*R*14.)*.5;
  glow=c*g*2.+vec3(g*g*.3);
  dark=.45*smoothstep(1.,.3,R);
 }else if(kind<1.5){
  // Radial floor fracture.
  float reach=smoothstep(0.,.14,age)*1.05;
  vec2 vo=voro(v*3.2+seed*7.+(vec2(fb(v*5.+seed),fb(v*5.-seed+7.3))-.5)*1.1);
  float part=smoothstep(.3,.52,fb(v*1.9+seed*2.)+.4*(1.-r));
  float crack=smoothstep(.012+.06*fb(v*4.-seed*3.),.0,vo.y)*part*(1.-smoothstep(reach-.25,reach,r))*(1.-smoothstep(.75,1.,r));
  float heat=1.-smoothstep(0.,.55,age);
  glow=c*crack*(.55+2.6*heat)+vec3(2.2)*crack*heat*heat*smoothstep(.02,.0,vo.y);
  dark=(crack*.9+.42*(1.-smoothstep(.1,max(reach,.11),r))*smoothstep(0.,.1,age))*(1.-smoothstep(.85,1.,r));
 }else if(kind<2.5){
  // Linear ground split, opening from -x to +x.
  float x=v.x*.5+.5;
  if(x>smoothstep(0.,.12,age)*1.05)discard;
  float k=v.x*9.+seed*13.;
  float zig=(mix(hash(vec2(floor(k),seed)),hash(vec2(floor(k)+1.,seed)),fract(k))-.5)*.5;
  float taper=pow(max(0.,1.-x),.5)*smoothstep(0.,.06,x);
  zig+=(mix(hash(vec2(floor(k*3.3),seed+2.)),hash(vec2(floor(k*3.3)+1.,seed+2.)),fract(k*3.3))-.5)*.16;
  float d=abs(v.y-zig*taper)/max(taper*.15,.003);
  float crack=smoothstep(1.,.7,d);
  float lips=exp(-pow((d-1.)*2.6,2.));
  float branch=smoothstep(.045,.0,voro(v*vec2(7.,4.)+seed).y)*smoothstep(6.,2.,d)*taper;
  float heat=1.-smoothstep(.05,.5,age);
  glow=c*(lips*(.7+2.4*heat)+crack*heat*2.+branch*(.35+heat))+vec3(3.)*smoothstep(.6,.0,d)*heat*heat;
  dark=clamp(crack+branch*.7+smoothstep(6.,1.,d)*.3*taper,0.,1.)*.92;
 }else if(kind<3.5){
  // Sound-wave halo.
  float R=r/max(smoothstep(0.,.25,age),.001);
  if(R>1.)discard;
  float a=a0+spin*time+seed,g=0.;
  for(int i=0;i<4;i++){float fi=float(i),rr=.95-fi*.17;
   float wv=rr+(.018+.01*fi)*sin(a*(7.+fi*5.)+time*(3.+fi)*(mod(fi,2.)<.5?1.:-1.))*sin(a*2.+fi);
   g+=smoothstep(.011,.0,abs(R-wv))*(1.-fi*.15);}
  g+=step(.9,R)*step(R,.985)*step(.82,fract(a/6.2832*72.))*.6;
  glow=c*g*2.2;
 }else{
  if(r>1.)discard;
  glow=c*exp(-r*r*5.)*2.*(1.-age);
 }
 gl_FragColor=vec4(glow*keep,clamp(dark,0.,1.)*keep);}`;

// ---- Energy pillars -----------------------------------------------------------
const pillarVertex = `attribute vec4 iP;attribute vec3 iC;varying vec2 v;varying vec4 q;varying vec3 c,vN,vV;
void main(){v=uv;q=iP;c=iC;vec3 p=position;float h=uv.y,kind=iP.y;
 float prof=kind<.5?1.+.55*exp(-h*7.)-.35*h:kind<1.5?1.+.8*exp(-h*9.):mix(.3,1.7,h*h);
 p.xz*=prof;
 vec4 mv=modelViewMatrix*instanceMatrix*vec4(p,1.);
 vN=normalize(normalMatrix*mat3(instanceMatrix)*vec3(normal.x,0.,normal.z));vV=-mv.xyz;
 gl_Position=projectionMatrix*mv;}`;
const pillarFragment =
  lib +
  `varying vec2 v;varying vec4 q;varying vec3 c,vN,vV;
void main(){
 float age=q.x,kind=q.y,seed=q.z,twist=q.w,h=v.y;
 float rise=smoothstep(0.,.22,age)*1.2;
 float gone=smoothstep(.45,1.,age);
 float m=(1.-smoothstep(rise-.3,rise,h))*smoothstep(gone*1.3-.3,gone*1.3,h+.001);
 if(m<.004)discard;
 float u=v.x+twist*(h*1.5-age*4.);
 float st=fb(vec2(u*18.+seed*9.,h*2.5-age*9.));
 float st2=fb(vec2(u*7.-seed,h*6.-age*5.));
 float f=1.-abs(dot(normalize(vN),normalize(vV)));
 // Thin torn streaks of light racing up a mostly dark column.
 float body=smoothstep(.5,.72,st)*(.35+.65*st2);
 float edgeGlow=pow(f,2.2);
 vec3 glow=c*(body*2.2+edgeGlow*1.3)+vec3(2.8)*smoothstep(.7,.9,st)*st2;
 if(kind>.5&&kind<1.5)glow+=c*1.2+vec3(2.)*pow(1.-f,3.);
 float inkA=(1.-body)*smoothstep(.25,.6,st2)*(kind<.5?.8:.35)*(1.-edgeGlow);
 gl_FragColor=vec4(glow*m*(.3+.7*(1.-gone)),inkA*m);}`;

// ---- Ripple spheres -----------------------------------------------------------
const sphereVertex = `attribute vec4 iP;attribute vec3 iC;varying vec2 v;varying vec4 q;varying vec3 c,vN,vV;
void main(){v=uv;q=iP;c=iC;vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.);
 vN=normalize(normalMatrix*mat3(instanceMatrix)*normal);vV=-mv.xyz;gl_Position=projectionMatrix*mv;}`;
const sphereFragment =
  lib +
  `varying vec2 v;varying vec4 q;varying vec3 c,vN,vV;
void main(){
 float age=q.x,kind=q.y,seed=q.z;
 float f=1.-abs(dot(normalize(vN),normalize(vV)));
 if(kind<.5){
  // Time-dilation lens: dark violet body with travelling rings.
  float rings=pow(.5+.5*sin(f*26.-age*30.),6.);
  vec3 g=c*(pow(f,3.)*2.2+rings*f*.9)*(1.-age);
  gl_FragColor=vec4(g,(.3*(1.-f*.5)+pow(f,3.)*.2)*(1.-age)*(1.-age));
 }else{
  // Aura burst: crimson-black flame shell.
  float n=fb(vec2(v.x*18.+seed,v.y*8.-age*4.));
  float keep=smoothstep(age*1.1-.1,age*1.1+.1,n+.1)*smoothstep(.4,1.6,1./gl_FragCoord.w);
  float rim=pow(f,2.4);
  gl_FragColor=vec4(c*rim*(1.4+pow(n,3.)*5.)*keep*(1.-age),rim*(1.-rim)*.9*keep*(1.-age));
 }}`;

// ---- Crystal shards -----------------------------------------------------------
const shardVertex = `attribute vec2 iP;attribute vec3 iC;varying vec2 q;varying vec3 c,vN,vV;
void main(){q=iP;c=iC;vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.);
 vN=normalize(normalMatrix*mat3(instanceMatrix)*normal);vV=-mv.xyz;gl_Position=projectionMatrix*mv;}`;
const shardFragment = `varying vec2 q;varying vec3 c,vN,vV;
void main(){vec3 n=normalize(vN),e=normalize(vV);
 float f=pow(1.-abs(dot(n,e)),2.);
 float spec=pow(max(0.,dot(n,normalize(e+vec3(.3,.8,.4)))),24.);
 gl_FragColor=vec4((c*(f*2.6+.14)+vec3(1.,.8,1.)*spec*2.)*q.x,.86*q.x);}`;

// ---- Micro-particles: sparks, embers, ink droplets, petals --------------------
const moteVertex = `attribute vec3 iA,iV,iC;attribute vec4 iP;uniform float time;
varying vec2 v;varying vec3 c;varying vec4 q;varying float lit;
void main(){v=position.xy;q=iP;c=iC;lit=1.;
 vec3 w=iA;vec3 view=normalize(cameraPosition-w);
 float size=iP.x*(iP.z<.5?.45+.55*iP.y:1.),kind=iP.z; // vfx-r41: sparks shrink over their life
 if(kind<.5||(kind>1.5&&kind<2.5)){
  float len=length(iV);vec3 ax=iV/max(len,1e-4);vec3 side=normalize(cross(ax,view));
  float stretch=kind<.5?max(size*1.5,len*.045):size*(1.+len*.06);
  w+=ax*position.x*stretch+side*position.y*size;
 }else if(kind<1.5){
  vec3 rt=normalize(cross(vec3(0.,1.,0.),view)),up=cross(view,rt);
  w+=(rt*position.x+up*position.y)*size;
 }else{
  float a=iP.w*40.+time*(2.+fract(iP.w*7.)*5.),b=iP.w*17.+time*1.7;
  vec3 e1=vec3(cos(a),sin(a)*cos(b),sin(a)*sin(b));
  vec3 e2=normalize(cross(e1,vec3(sin(b),cos(b),.31)));
  w+=(e1*position.x+e2*position.y)*size;
  lit=abs(dot(cross(e1,e2),normalize(vec3(-.2,.8,-.5))));
 }
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
const moteFragment = `varying vec2 v;varying vec3 c;varying vec4 q;varying float lit;
void main(){
 float kind=q.z,life=q.y,r=length(v);
 if(kind<.5){
  float a=smoothstep(1.,.0,abs(v.y))*smoothstep(1.,.2,abs(v.x));a*=a;
  gl_FragColor=vec4((c*2.+vec3(1.8)*a*a)*a*smoothstep(0.,.4,life),0.); // vfx-r41: core 1.8 (was 2.5), eased fade
 }else if(kind<1.5){
  float a=exp(-r*r*5.)*(.8+.2*sin(q.w*90.+life*10.)); // vfx-r41: a slow, light flicker (was a strobe)
  gl_FragColor=vec4(c*a*2.4*smoothstep(0.,.45,life),0.); // vfx-r41: eased fade
 }else if(kind<2.5){
  float a=smoothstep(1.,.55,r)*min(1.,life*4.);
  gl_FragColor=vec4(vec3(.012,.002,.02)*a+c*.25*smoothstep(.75,1.,r)*a,a*.92);
 }else{
  float ang=atan(v.y,v.x);
  float lobes=.42+.3*pow(abs(cos(ang*2.5+1.5708)),.7)+.16*pow(abs(cos(ang*5.)),3.);
  float m=smoothstep(lobes,lobes-.08,r);
  if(m<.02)discard;
  float a=m*min(1.,life*3.);
  gl_FragColor=vec4(c*(.4+.8*lit)*(1.-smoothstep(.05,.0,abs(v.x))*.35)*a,a);
 }}`;

export const SPARK = 0,
  EMBER = 1,
  INK = 2,
  PETAL = 3;
type Range = [number, number];
export type Emit = {
  dir?: T.Vector3;
  cone?: number;
  speed?: Range;
  life?: Range;
  size?: Range;
  color?: T.ColorRepresentation;
  alt?: T.ColorRepresentation;
  drag?: number;
  gravity?: number;
  pull?: number;
  swirl?: number;
  radius?: number;
  ring?: number;
  up?: number;
};
const kinds: Required<
  Pick<Emit, "speed" | "life" | "size" | "drag" | "gravity">
>[] = [
  {
    speed: [4, 13],
    life: [0.18, 0.5],
    size: [0.012, 0.02],
    drag: 1.6,
    gravity: 13,
  },
  {
    speed: [0.3, 1.6],
    life: [0.7, 1.8],
    size: [0.025, 0.06],
    drag: 1.4,
    gravity: -0.9,
  },
  {
    speed: [2, 7],
    life: [0.35, 0.8],
    size: [0.03, 0.075],
    drag: 0.8,
    gravity: 11,
  },
  {
    speed: [1, 4.5],
    life: [1.2, 2.6],
    size: [0.06, 0.11],
    drag: 2.2,
    gravity: 1.6,
  },
];

export type Havoc = ReturnType<typeof havoc>;
export function havoc(scene: T.Scene) {
  const time = { value: 0 };
  const color = new T.Color(),
    obj = new T.Object3D(),
    a3 = new V();
  const shader = (
    vertexShader: string,
    fragmentShader: string,
    uniforms: Record<string, T.IUniform> = {},
  ) =>
    new T.ShaderMaterial({
      ...premultiplied,
      uniforms,
      vertexShader,
      fragmentShader,
    });
  const add = <M extends T.Object3D>(m: M, order = 4) => {
    m.frustumCulled = false;
    m.renderOrder = order;
    m.visible = false;
    scene.add(m);
    return m;
  };

  // -- cuts
  const CUTS = 40;
  const cutGeo = new T.InstancedBufferGeometry().copy(
    new T.PlaneGeometry(2, 2, 28, 1) as unknown as T.InstancedBufferGeometry,
  );
  const cutA = attribute(cutGeo, "iA", CUTS, 3),
    cutD = attribute(cutGeo, "iD", CUTS, 3),
    cutC = attribute(cutGeo, "iC", CUTS, 3),
    cutP = attribute(cutGeo, "iP", CUTS, 4),
    cutS = attribute(cutGeo, "iS", CUTS, 1);
  const cutLive = [cutA, cutD, cutC, cutP, cutS]; // vfx-r39
  const cutMesh = add(new T.Mesh(cutGeo, shader(cutVertex, cutFragment)), 6);
  const cuts = new Pool(
    Array.from({ length: CUTS }, () => ({
      life: 0,
      max: 1,
      a: new V(),
      d: new V(),
      c: new T.Color(),
      width: 0.1,
      jag: 0,
      hole: 0,
      seed: 0,
    })),
  );
  /** Camera-facing cut through space. hole>0 opens a dark void inside a glowing rim. */
  function cut(
    center: T.Vector3,
    dir: T.Vector3,
    length: number,
    width: number,
    life: number,
    tint: T.ColorRepresentation = theme.core,
    jag = 0,
    hole = 0,
  ) {
    const s = cuts.take();
    s.a.copy(center);
    s.d.copy(dir).setLength(length / 2);
    s.c.set(tint);
    s.width = width;
    s.jag = jag;
    s.hole = hole;
    s.seed = Math.random();
    s.life = s.max = life;
  }

  // -- decals
  const DECALS = 24;
  const decalGeo = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const decalP = attribute(decalGeo, "iP", DECALS, 4),
    decalC = attribute(decalGeo, "iC", DECALS, 3);
  const decalMat = shader(decalVertex, decalFragment, { time });
  decalMat.polygonOffset = true;
  decalMat.polygonOffsetFactor = -2;
  decalMat.polygonOffsetUnits = -2;
  const decalMesh = add(new T.InstancedMesh(decalGeo, decalMat, DECALS), 2);
  decalMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const decals = new Pool(
    Array.from({ length: DECALS }, () => ({
      life: 0,
      max: 1,
      m: new T.Matrix4(),
      c: new T.Color(),
      kind: 0,
      seed: 0,
      spin: 0,
    })),
  );
  const flat = new T.Quaternion(),
    quat = new T.Quaternion(),
    up = new V(0, 1, 0);
  function decal(
    kind: number,
    pos: T.Vector3,
    q: T.Quaternion,
    sx: number,
    sz: number,
    life: number,
    tint: T.ColorRepresentation,
    spin = 0,
  ) {
    const s = decals.take();
    obj.position.copy(pos);
    obj.quaternion.copy(q);
    obj.scale.set(sx, 1, sz);
    obj.updateMatrix();
    s.m.copy(obj.matrix);
    s.c.set(tint);
    s.kind = kind;
    s.spin = spin;
    s.seed = Math.random() * 6;
    s.life = s.max = life;
  }
  const lifted = (pos: T.Vector3, y: number) => a3.set(pos.x, y, pos.z);
  /** Tacet frequency sigil on the floor, or standing as a portal when `normal` is given. */
  function rune(
    pos: T.Vector3,
    radius: number,
    life: number,
    tint: T.ColorRepresentation = theme.core,
    spin = 0.6,
    normal?: T.Vector3,
  ) {
    if (normal)
      decal(
        0,
        pos,
        quat.setFromUnitVectors(up, normal),
        radius,
        radius,
        life,
        tint,
        spin,
      );
    else decal(0, lifted(pos, 0.045), flat, radius, radius, life, tint, spin);
  }
  /** Radial floor fracture that glows hot, cools and dissolves. */
  const fissure = (
    pos: T.Vector3,
    radius: number,
    life: number,
    tint: T.ColorRepresentation = theme.core,
  ) => decal(1, lifted(pos, 0.035), flat, radius, radius, life, tint);
  /** Straight ground split running `length` metres from `from` along `dir`. */
  function split(
    from: T.Vector3,
    dir: T.Vector3,
    length: number,
    width: number,
    life: number,
    tint: T.ColorRepresentation = theme.core,
  ) {
    quat.setFromAxisAngle(up, Math.atan2(-dir.z, dir.x));
    a3.copy(from).addScaledVector(dir, length / 2).y = 0.04;
    decal(2, a3, quat, length / 2, width / 2, life, tint);
  }
  /** Rotating sound-wave halo, usually hung in the sky. */
  const halo = (
    pos: T.Vector3,
    radius: number,
    life: number,
    tint: T.ColorRepresentation,
    spin: number,
    q: T.Quaternion = flat,
  ) => decal(3, pos, q, radius, radius, life, tint, spin);
  const glowPool = (
    pos: T.Vector3,
    radius: number,
    life: number,
    tint: T.ColorRepresentation = theme.core,
  ) => decal(4, lifted(pos, 0.05), flat, radius, radius, life, tint);

  // -- pillars
  const PILLARS = 14;
  const pillarGeo = new T.CylinderGeometry(1, 1, 1, 32, 12, true).translate(
    0,
    0.5,
    0,
  );
  const pillarP = attribute(pillarGeo, "iP", PILLARS, 4),
    pillarC = attribute(pillarGeo, "iC", PILLARS, 3);
  const pillarMesh = add(
    new T.InstancedMesh(
      pillarGeo,
      shader(pillarVertex, pillarFragment),
      PILLARS,
    ),
    5,
  );
  pillarMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const pillars = new Pool(
    Array.from({ length: PILLARS }, () => ({
      life: 0,
      max: 1,
      m: new T.Matrix4(),
      c: new T.Color(),
      kind: 0,
      seed: 0,
      twist: 0,
    })),
  );
  /** kind 0 = rising Havoc column, 1 = summoning beam, 2 = plunging vortex funnel. */
  function pillar(
    pos: T.Vector3,
    radius: number,
    height: number,
    life: number,
    tint: T.ColorRepresentation = theme.core,
    kind = 0,
    twist = 0,
  ) {
    const s = pillars.take();
    obj.position.set(pos.x, 0.02, pos.z);
    obj.quaternion.identity();
    obj.scale.set(radius, height, radius);
    obj.updateMatrix();
    s.m.copy(obj.matrix);
    s.c.set(tint);
    s.kind = kind;
    s.twist = twist;
    s.seed = Math.random() * 6;
    s.life = s.max = life;
  }

  // -- spheres
  const SPHERES = 4;
  const sphereGeo = new T.SphereGeometry(1, 40, 24);
  const sphereP = attribute(sphereGeo, "iP", SPHERES, 4),
    sphereC = attribute(sphereGeo, "iC", SPHERES, 3);
  const sphereMesh = add(
    new T.InstancedMesh(
      sphereGeo,
      shader(sphereVertex, sphereFragment),
      SPHERES,
    ),
    5,
  );
  sphereMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const spheres = new Pool(
    Array.from({ length: SPHERES }, () => ({
      life: 0,
      max: 1,
      p: new V(),
      c: new T.Color(),
      r0: 0,
      r1: 1,
      kind: 0,
      seed: 0,
    })),
  );
  /** kind 0 = time-dilation ripple, 1 = aura burst. Expands from r0 to r1. */
  function sphere(
    pos: T.Vector3,
    r0: number,
    r1: number,
    life: number,
    tint: T.ColorRepresentation,
    kind = 0,
  ) {
    const s = spheres.take();
    s.p.copy(pos);
    s.c.set(tint);
    s.r0 = r0;
    s.r1 = r1;
    s.kind = kind;
    s.seed = Math.random() * 6;
    s.life = s.max = life;
  }

  // -- shards (the first WINGS slots are Rin's Forte wings)
  const WINGS = 8,
    SHARDS = 56;
  const shardGeo = new T.OctahedronGeometry(1, 0);
  const shardP = attribute(shardGeo, "iP", SHARDS, 2),
    shardC = attribute(shardGeo, "iC", SHARDS, 3);
  const shardMesh = add(
    new T.InstancedMesh(shardGeo, shader(shardVertex, shardFragment), SHARDS),
    5,
  );
  shardMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const shardLive = [shardMesh.instanceMatrix, shardC, shardP]; // vfx-r39
  const shards = new Pool(
    Array.from({ length: SHARDS - WINGS }, () => ({
      life: 0,
      max: 1,
      p: new V(),
      v: new V(),
      r: new T.Euler(),
      spin: new V(),
      size: new V(),
      c: new T.Color(),
    })),
  );
  /** Obsidian splinters thrown out of a tear. */
  function shatter(
    pos: T.Vector3,
    n: number,
    tint: T.ColorRepresentation = theme.edge,
    speed = 5,
    size = 0.16,
  ) {
    for (let i = 0; i < n; i++) {
      const s = shards.take();
      s.p.copy(pos);
      s.v.randomDirection().multiplyScalar(rand(0.3, 1) * speed);
      s.v.y = Math.abs(s.v.y) * 0.8 + 0.6;
      s.r.set(rand(0, 6), rand(0, 6), rand(0, 6));
      s.spin.set(rand(-7, 7), rand(-7, 7), rand(-7, 7));
      const k = rand(0.5, 1.3) * size;
      s.size.set(k * rand(0.18, 0.4), k, k * rand(0.12, 0.3));
      s.c.set(tint);
      s.life = s.max = rand(0.5, 1.1);
    }
  }
  let wingAmount = 0,
    wingShown = 0;
  const wingAt = new V(),
    wingQ = new T.Quaternion(),
    wingE = new T.Euler();
  /** Forte-ready wings: amount 0..1, anchored to Rin's upper back. */
  function wings(amount: number, anchor: T.Vector3, facing: T.Quaternion) {
    wingAmount = amount;
    wingAt.copy(anchor);
    wingQ.copy(facing);
  }

  // -- particles
  const MOTES = 1200;
  const moteGeo = new T.InstancedBufferGeometry().copy(
    new T.PlaneGeometry(2, 2) as unknown as T.InstancedBufferGeometry,
  );
  const moteA = attribute(moteGeo, "iA", MOTES, 3),
    moteV = attribute(moteGeo, "iV", MOTES, 3),
    moteC = attribute(moteGeo, "iC", MOTES, 3),
    moteP = attribute(moteGeo, "iP", MOTES, 4);
  const moteLive = [moteA, moteV, moteC, moteP]; // vfx-r39
  const moteMesh = add(
    new T.Mesh(moteGeo, shader(moteVertex, moteFragment, { time })),
    7,
  );
  const motes = Array.from({ length: MOTES }, () => ({
    life: 0,
    max: 1,
    p: new V(),
    v: new V(),
    c: new T.Color(),
    size: 0.02,
    kind: 0,
    drag: 1,
    gravity: 0,
    pull: 0,
    swirl: 0,
    seed: 0,
  }));
  let moteAt = 0;
  const attractor = new V();
  const alt = new T.Color();
  /** Spawn n particles of a kind (SPARK, EMBER, INK, PETAL) at a point. */
  function emit(kind: number, n: number, at: T.Vector3, o: Emit = {}) {
    const k = kinds[kind],
      speed = o.speed ?? k.speed,
      life = o.life ?? k.life,
      size = o.size ?? k.size;
    color.set(o.color ?? theme.core);
    alt.set(o.alt ?? o.color ?? theme.light);
    for (let i = 0; i < n; i++) {
      const a = motes[moteAt++ % MOTES];
      a.p.copy(at);
      if (o.ring) {
        const ang = Math.random() * TAU;
        a.p.x += Math.cos(ang) * o.ring;
        a.p.z += Math.sin(ang) * o.ring;
        a.p.y += rand(-0.3, 1) * (o.up ?? 1);
      } else if (o.radius)
        a.p.addScaledVector(a3.randomDirection(), Math.random() * o.radius);
      a.v.randomDirection();
      if (o.dir)
        a.v
          .multiplyScalar(o.cone ?? 0.4)
          .add(o.dir)
          .normalize();
      a.v.multiplyScalar(rand(speed[0], speed[1]));
      if (o.up && !o.ring) a.v.y += o.up;
      a.life = a.max = rand(life[0], life[1]);
      a.size = rand(size[0], size[1]);
      a.kind = kind;
      a.drag = o.drag ?? k.drag;
      a.gravity = o.gravity ?? k.gravity;
      a.pull = o.pull ?? 0;
      a.swirl = o.swirl ?? 0;
      a.seed = Math.random();
      a.c.copy(i % 3 ? color : alt);
    }
  }
  /** Point that particles spawned with `pull` or `swirl` are drawn to. */
  const attract = (p: T.Vector3) => attractor.copy(p);

  // -- timing, screen-space shockwaves and the impact light
  const queue: { t: number; fn: () => void }[] = [];
  /** Run fn after a delay in game time (hitstop and slow motion stretch it). */
  const after = (t: number, fn: () => void) => queue.push({ t, fn });
  const waves = [0, 1].map(() => ({ p: new V(), life: 0, max: 1, power: 0 }));
  let waveAt = 0;
  /** Radial screen distortion spreading from a world point. */
  function shock(pos: T.Vector3, power = 1, seconds = 0.55) {
    const w = waves[waveAt++ % 2];
    w.p.copy(pos);
    w.power = power;
    w.life = w.max = seconds;
  }
  // xy = centre in uv, z = radius, w = strength; consumed by the post pass.
  function distortion(camera: T.Camera, out: T.Vector4[]) {
    waves.forEach((w, i) => {
      if (w.life <= 0) return out[i].set(0, 0, 0, 0);
      a3.copy(w.p).project(camera);
      const t = 1 - w.life / w.max;
      out[i].set(
        a3.x * 0.5 + 0.5,
        a3.y * 0.5 + 0.5,
        t * 0.95,
        a3.z < 1 ? w.power * (1 - t) * (1 - t) : 0,
      );
    });
  }
  const light = new T.PointLight(0xffffff, 0, 16, 1.6);
  scene.add(light);
  let lightPower = 0;
  function flare(pos: T.Vector3, tint: T.ColorRepresentation, power: number) {
    light.position.copy(pos);
    light.color.set(tint);
    lightPower = power;
  }

  function update(dt: number) {
    time.value += dt;
    for (let i = queue.length - 1; i >= 0; i--)
      if ((queue[i].t -= dt) <= 0) queue.splice(i, 1)[0].fn();
    for (const w of waves) w.life -= dt;
    lightPower *= Math.exp(-dt * 9);
    light.intensity = lightPower < 0.05 ? 0 : lightPower;
    let k = 0;
    for (const s of cuts.slots)
      if (s.life > 0 && (s.life -= dt) > 0) {
        cutA.setXYZ(k, s.a.x, s.a.y, s.a.z);
        cutD.setXYZ(k, s.d.x, s.d.y, s.d.z);
        cutC.setXYZ(k, s.c.r, s.c.g, s.c.b);
        cutP.setXYZW(k, s.width, 1 - s.life / s.max, s.jag, s.hole);
        cutS.setX(k++, s.seed);
      }
    cutGeo.instanceCount = k;
    if ((cutMesh.visible = k > 0)) upload(k, cutLive); // vfx-r39
    k = 0;
    for (const s of decals.slots)
      if (s.life > 0 && (s.life -= dt) > 0) {
        decalMesh.setMatrixAt(k, s.m);
        decalC.setXYZ(k, s.c.r, s.c.g, s.c.b);
        decalP.setXYZW(k++, 1 - s.life / s.max, s.kind, s.seed, s.spin);
      }
    decalMesh.count = k;
    if ((decalMesh.visible = k > 0))
      decalMesh.instanceMatrix.needsUpdate =
        decalC.needsUpdate =
        decalP.needsUpdate =
          true;
    k = 0;
    for (const s of pillars.slots)
      if (s.life > 0 && (s.life -= dt) > 0) {
        pillarMesh.setMatrixAt(k, s.m);
        pillarC.setXYZ(k, s.c.r, s.c.g, s.c.b);
        pillarP.setXYZW(k++, 1 - s.life / s.max, s.kind, s.seed, s.twist);
      }
    pillarMesh.count = k;
    if ((pillarMesh.visible = k > 0))
      pillarMesh.instanceMatrix.needsUpdate =
        pillarC.needsUpdate =
        pillarP.needsUpdate =
          true;
    k = 0;
    for (const s of spheres.slots)
      if (s.life > 0 && (s.life -= dt) > 0) {
        const t = 1 - s.life / s.max;
        obj.position.copy(s.p);
        obj.quaternion.identity();
        obj.scale.setScalar(s.r0 + (s.r1 - s.r0) * (1 - (1 - t) ** 3));
        obj.updateMatrix();
        sphereMesh.setMatrixAt(k, obj.matrix);
        sphereC.setXYZ(k, s.c.r, s.c.g, s.c.b);
        sphereP.setXYZW(k++, t, s.kind, s.seed, 0);
      }
    sphereMesh.count = k;
    if ((sphereMesh.visible = k > 0))
      sphereMesh.instanceMatrix.needsUpdate =
        sphereC.needsUpdate =
        sphereP.needsUpdate =
          true;
    // Wings fan out behind the shoulders and breathe while Forte is charged.
    k = 0;
    wingShown += (wingAmount - wingShown) * (1 - Math.exp(-dt * 7));
    if (wingShown > 0.02) {
      color.set(theme.edge);
      for (let i = 0; i < WINGS; i++) {
        const side = i % 2 ? 1 : -1,
          j = i >> 1,
          bob = Math.sin(time.value * 2.3 + i * 1.3) * 0.035;
        a3.set(
          side * (0.26 + j * 0.17),
          0.2 + j * 0.2 + bob - (j === 3 ? 0.5 : 0),
          -0.3 - j * 0.06,
        ).applyQuaternion(wingQ);
        obj.position.copy(wingAt).add(a3);
        obj.quaternion
          .copy(wingQ)
          .multiply(
            quat.setFromEuler(
              wingE.set(-0.35, 0, -side * (0.5 + j * 0.33) + bob * 2),
            ),
          );
        const len = (0.3 + j * 0.09 - (j === 3 ? 0.14 : 0)) * wingShown;
        obj.scale.set(len * 0.16, len, len * 0.07);
        obj.updateMatrix();
        shardMesh.setMatrixAt(k, obj.matrix);
        shardC.setXYZ(k, color.r, color.g, color.b);
        shardP.setXY(k++, wingShown, i);
      }
      if (dt > 0 && Math.random() < dt * 26 * wingShown) {
        a3.set(rand(-0.6, 0.6), rand(0.2, 0.8), -0.4)
          .applyQuaternion(wingQ)
          .add(wingAt);
        emit(EMBER, 1, a3, {
          color: theme.edge,
          life: [0.5, 1],
          speed: [0.1, 0.5],
        });
      }
    }
    for (const s of shards.slots)
      if (s.life > 0 && (s.life -= dt) > 0) {
        s.v.multiplyScalar(Math.exp(-dt * 2.2));
        s.v.y -= 1.5 * dt;
        s.p.addScaledVector(s.v, dt);
        s.r.x += s.spin.x * dt;
        s.r.y += s.spin.y * dt;
        s.r.z += s.spin.z * dt;
        const f = Math.min(1, (s.life / s.max) * 2.5);
        obj.position.copy(s.p);
        obj.quaternion.setFromEuler(s.r);
        obj.scale.copy(s.size).multiplyScalar(0.4 + 0.6 * f);
        obj.updateMatrix();
        shardMesh.setMatrixAt(k, obj.matrix);
        shardC.setXYZ(k, s.c.r, s.c.g, s.c.b);
        shardP.setXY(k++, f, 0);
      }
    shardMesh.count = k;
    if ((shardMesh.visible = k > 0)) upload(k, shardLive); // vfx-r39
    k = 0;
    const flutter = time.value * 5;
    for (let i = 0; i < MOTES; i++) {
      const a = motes[i];
      if (a.life <= 0 || (a.life -= dt) <= 0) continue;
      if (a.pull || a.swirl) {
        a3.subVectors(attractor, a.p);
        const d = a3.length();
        if (a.pull && d < 0.2) {
          a.life = 0;
          continue;
        }
        a3.multiplyScalar(1 / Math.max(d, 0.001));
        a.v.addScaledVector(a3, a.pull * dt);
        a.v.x += -a3.z * a.swirl * dt;
        a.v.z += a3.x * a.swirl * dt;
      }
      a.v.multiplyScalar(Math.exp(-dt * a.drag));
      a.v.y -= a.gravity * dt;
      if (a.kind === PETAL) {
        a.v.x += Math.sin(flutter + i) * 1.4 * dt;
        a.v.z += Math.cos(flutter * 0.86 + i * 1.7) * 1.4 * dt;
      }
      a.p.addScaledVector(a.v, dt);
      if (a.p.y < 0.02) {
        if (a.kind === INK || a.kind === SPARK) {
          a.life = 0;
          continue;
        }
        a.p.y = 0.02;
        a.v.multiplyScalar(Math.exp(-dt * 9));
      }
      moteA.setXYZ(k, a.p.x, a.p.y, a.p.z);
      moteV.setXYZ(k, a.v.x, a.v.y, a.v.z);
      moteC.setXYZ(k, a.c.r, a.c.g, a.c.b);
      moteP.setXYZW(k++, a.size, a.life / a.max, a.kind, a.seed);
    }
    moteGeo.instanceCount = k;
    if ((moteMesh.visible = k > 0)) upload(k, moteLive); // vfx-r39
  }
  function clear() {
    queue.length = 0;
    for (const pool of [cuts, decals, pillars, spheres, shards])
      for (const s of pool.slots) s.life = 0;

    for (const a of motes) a.life = 0;
    for (const w of waves) w.life = 0;
    wingAmount = wingShown = lightPower = 0;
    update(0);
  }
  // Put one of everything on screen so every program is compiled and linked
  // before the first fight.
  function warm(on: boolean) {
    if (!on) return clear();
    const at = new V(0, 1, 2),
      x = new V(1, 0, 0);

    cut(at, x, 2, 0.2, 1, theme.core, 0.5, 0.5);
    cut(at, up, 2, 0.1, 1);
    for (let kind = 0; kind < 5; kind++)
      decal(kind, at, flat, 1, 1, 1, theme.core, 1);
    for (let kind = 0; kind < 3; kind++)
      pillar(at, 0.5, 2, 1, theme.core, kind);
    sphere(at, 0.5, 1, 1, theme.edge, 0);
    sphere(at, 0.5, 1, 1, theme.core, 1);
    shatter(at, 4);
    wings(1, at, flat);
    wingShown = 1;
    for (let kind = 0; kind < 4; kind++) emit(kind, 8, at);
    shock(at);
    flare(at, theme.core, 1);
    update(0.05);
  }
  return {
    cut,
    rune,
    fissure,
    split,
    halo,
    glowPool,
    pillar,
    sphere,
    shatter,
    wings,
    emit,
    attract,
    after,
    shock,
    distortion,
    flare,
    update,
    clear,
    warm,
  };
}
