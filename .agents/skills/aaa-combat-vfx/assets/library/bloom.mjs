import * as T from "three";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { shader, plane } from "../../../../../src/vfxlib/shaders.mjs";
import { random } from "../../../../../src/vfxlib/textures.mjs";
const S = T.MathUtils.smoothstep;
export const palettes = {
  fire: [0xfc4324, 0xffb432],
  water: [0x1470ff, 0x54f7ff],
  ice: [0x7554fc, 0xbcefff],
  wind: [0x09af88, 0xdbff90],
};
export function ink(canvas = document.createElement("canvas")) {
  canvas.width = 512;
  canvas.height = 256;
  const c = canvas.getContext("2d");
  c.fillStyle = "black";
  c.fillRect(0, 0, 512, 256);
  for (const [color, path] of [
    [
      "#777",
      "M0 142 Q95 7 269 64 Q382 102 512 15 Q430 162 289 173 L344 159 Q168 254 0 142Z",
    ],
    [
      "#ddd",
      "M0 142 Q107 50 205 86 L160 68 Q346 132 473 58 Q398 127 240 160 L277 138 Q130 187 0 142Z",
    ],
    [
      "white",
      "M0 142 Q120 80 239 114 Q332 130 429 89 Q301 158 175 126 Q114 119 0 142Z",
    ],
    ["#aaa", "M44 175 Q250 241 447 124 Q344 228 164 209Z"],
    ["#999", "M42 78 Q159 -4 340 61 Q157 23 42 78Z"],
    ["black", "M15 134 Q96 94 222 101 Q76 84 15 134Z"],
    ["black", "M254 171 Q403 129 458 90 Q401 144 254 171Z"],
  ]) {
    c.fillStyle = color;
    c.fill(new Path2D(path));
  }
  const tex = new T.CanvasTexture(canvas);
  tex.flipY = false;
  return tex;
}
export function mantle(map) {
  const geo = new T.PlaneGeometry(1, 1, 68, 12);
  const mat = shader(
    `
varying vec2 v;varying float id;
uniform float time,kind,open,warp;
void main(){
v=uv;
float k=float(gl_InstanceID),side=mod(k,2.)*2.-1.,j=floor(k*.5);
id=j;
float u=v.x,h=v.y-.5;
float q=sin(3.14159*u);
float reach=(3.9-.31*j)*open;
float x=.14+u*reach;
float y=1.45+(.37*j-.81)*u+.65*q;
float z=-.5-.19*j;
float w=1.09-.074*j;
if(kind<.5){
y+=warp*(.64*u+.32*sin(9.*u-4.*time+j)*q+.36*u*u);
x+=warp*.2*sin(12.*u-6.*time+j)*q;
}else if(kind<1.5){
y+=warp*(.34*sin(6.*u-time*3.+j)+.15*sin(13.*u+time*2.+j))*u;
z+=warp*1.1*sin(u*4.+j+time)*q;
}else if(kind<2.5){
y+=warp*(.45*j-1.04)*u;
x-=warp*.17*j*u;
w*=1.-.64*u;
}else{
x+=warp*.56*sin(4.*u-time*2.)*q;
y+=warp*(1.1*sin(u*5.+time*2.+j*.48)-.25)*u;
z+=warp*1.8*cos(4.*u+j+time)*q;
w*=.55;
}
vec3 p=vec3(side*(x-.26*h),y+h*w,z+.32*h+warp*q*.42);
gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`,
    `
varying vec2 v;varying float id;
uniform sampler2D mask;
uniform float time,kind,cut,open;
uniform vec3 low,high;
void main(){
float u=v.x,b=v.y;
float wave=sin(23.*u+id-6.*time)*sin(17.*b+id+2.*time);
if(kind<.5)b+=.085*wave;
if(kind>2.5)b+=.04*sin(22.*u-7.*time);
float m=texture2D(mask,vec2(u,1.-b)).r;
if(kind>1.5&&kind<2.5){
float facet=1.-abs(b-.5)*2.-abs(u-.5)*.72;
m=min(m+.22,facet)*step(.04,m);
m*=.65+.35*step(.5,b+.09*u);
}
float d=m-cut+.055*wave;
float aa=clamp(fwidth(d),.013,.09);
float cover=smoothstep(-aa,aa,d)*smoothstep(.025,.12,m);
float edge=1.-smoothstep(.0,.085+aa,abs(d));
vec3 col=mix(low*.82,high*1.35,smoothstep(.34,.92,m));
col+=high*(edge*.8+smoothstep(.94,1.,m)*.65);
gl_FragColor=vec4(col,cover*open*(.25+.34*u)*smoothstep(.01,.22,u));
`,
    {
      time: 0,
      kind: 0,
      open: 1,
      warp: 1,
      mask: map,
      cut: 0.32,
      low: new T.Color(),
      high: new T.Color(),
    },
  );
  const o = new T.InstancedMesh(geo, mat, 12);
  o.frustumCulled = false;
  o.seek = (t, name, open, cut, warp = true) => {
    const u = mat.uniforms;
    u.time.value = t;
    u.kind.value = Object.keys(palettes).indexOf(name);
    u.open.value = open;
    u.cut.value = cut;
    u.warp.value = +warp;
    u.low.value.setHex(palettes[name][0]);
    u.high.value.setHex(palettes[name][1]);
    o.visible = open > 0.002;
  };
  return o;
}
export function auraMaterial() {
  return shader(
    `
varying vec3 n,eye;varying float level;
void main(){
n=normalize(normalMatrix*normal);
vec4 pos=modelViewMatrix*vec4(position+normal*.016,1.);
eye=-pos.xyz;level=(modelMatrix*vec4(position,1.)).y;
gl_Position=projectionMatrix*pos;
}`,
    `
varying vec3 n,eye;varying float level;
uniform vec3 tint;uniform float power,front;
void main(){
float rim=pow(1.-abs(dot(normalize(n),normalize(eye))),2.);
float band=exp(-32.*(level-front)*(level-front));
gl_FragColor=vec4(tint*(rim*.74+band*.68),power);
`,
    { tint: new T.Color(), power: 0, front: 0 },
  );
}
export function fracture(seed = 155) {
  const rand = random(seed),
    n = 44,
    block = new T.DodecahedronGeometry(0.63),
    o = new T.InstancedMesh(
      block,
      new T.MeshStandardMaterial({ roughness: 0.76, flatShading: true }),
      n,
    ),
    tmp = new T.Object3D();
  o.frustumCulled = false;
  const pieces = Array.from({ length: n }, (_, i) => {
    const a = (i * 2 * Math.PI) / n;
    o.setColorAt(i, new T.Color(i % 3 ? 0x514975 : 0x93755d));
    return {
      a,
      r: 1.15 + rand() * 0.24,
      delay: 0.12 * rand(),
      speed: 0.65 + rand() * 2.45,
      height: 1.7 + rand() * 4.3,
      spin: rand() * 9 - 4.5,
      size: 0.07 + rand() * 0.16,
    };
  });
  o.seek = (age, hit) => {
    pieces.forEach(({ a, r, delay, speed, height, spin, size }, i) => {
      let t = hit ? Math.max(0, age - delay) : 0,
        flight = (2 * height) / 10,
        u = Math.min(t, flight),
        d = r + speed * u;
      tmp.position.set(
        Math.cos(a) * d,
        0.05 + height * u - 5 * u * u,
        Math.sin(a) * d,
      );
      tmp.rotation.set(u * spin, -a, spin * u);
      tmp.scale
        .set(size, 0.11, 0.135)
        .multiplyScalar(1 - S(t, flight, flight + 0.27));
      tmp.updateMatrix();
      o.setMatrixAt(i, tmp.matrix);
    });
    o.instanceMatrix.needsUpdate = true;
  };
  return o;
}
export function grade() {
  return new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      tint: { value: new T.Color() },
      weight: { value: 0.3 },
    },
    vertexShader: plane,
    fragmentShader: `
varying vec2 v;uniform sampler2D tDiffuse;uniform vec3 tint;uniform float weight;
void main(){
vec4 src=texture2D(tDiffuse,v);
float lum=dot(src.rgb,vec3(.2126,.7152,.0722));
vec3 split=mix(vec3(.64,.74,1.27),.84+.52*tint,smoothstep(.015,.54,lum));
vec3 c=mix(vec3(lum),src.rgb,1.13)*split;
c*=1.-.45*smoothstep(.1,.5,dot(v-.5,v-.5));
gl_FragColor=vec4(mix(src.rgb,max(c,vec3(0.)),weight),src.a);
}`,
  });
}
export function cue(t, hit = false) {
  const burst = hit ? S(t, 1.12, 1.29) - S(t, 1.3, 1.9) : 0;
  return {
    open: (0.64 * S(t, 0.14, 1.12) + 0.36 * burst) * (1 - S(t, 1.88, 2.8)),
    cut: 0.85 - 0.58 * S(t, 0.12, 1.08) + 0.81 * S(t, 1.78, 2.7),
    power: S(t, 0, 0.66) * (1 - S(t, 1.8, 2.56)),
    front: 3.35 * S(t, 0.03, 1.62),
    burst,
    push: S(t, 0.05, 1.1) - S(t, 1.12, 1.63),
  };
}
