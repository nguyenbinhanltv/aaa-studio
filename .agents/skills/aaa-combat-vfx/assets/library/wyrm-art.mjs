import * as T from "three";
import { shader, plane } from "../../../../../src/vfxlib/shaders.mjs";
const S = T.MathUtils.smoothstep;
export const levels = {
  low: [0.8, 32, 92],
  medium: [1.15, 60, 250],
  high: [1.55, 96, 520],
};
export function timing(t, hit = false) {
  t = T.MathUtils.clamp(t, 0, 4);
  const fade = 1 - S(t, 2.9, 3.92),
    age = t - 2.25;
  return {
    t,
    age,
    world: S(t, 0.32, 1.56) * fade,
    call: S(t, 0.52, 1.83) * fade,
    cut: S(t, 1.76, 2.25),
    alpha: S(t, 1.76, 2.1) * (1 - S(t, 2.36, 2.91)),
    energy: S(t, 0.05, 1.84) * (1 - S(t, 2.25, 2.76)),
    frame: hit && age >= 0 && age < 0.5 ? Math.floor(age * 12) : -1,
    impact: hit && age >= 0 ? 1 - S(age, 0.025, 0.14) : 0,
  };
}
export function frames() {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 128;
  const ctx = c.getContext("2d");
  const paths = [
    "M64 32 L69 60 L87 64 L68 67 L64 92 L60 67 L43 64 L61 61Z",
    "M22 18 L60 53 L66 6 L69 52 L110 20 L76 57 L121 65 L75 70 L99 113 L69 77 L57 121 L55 76 L12 96 L48 69 L4 58 L51 57Z",
    "M6 9 L57 45 L75 3 L74 45 L116 13 L84 52 L127 54 L88 72 L121 114 L72 87 L48 127 L53 87 L3 108 L41 70 L0 49 L44 50Z M48 57 L74 49 L86 68 L62 82 L44 68Z",
    "M0 5 L50 39 L55 57Z M78 48 L126 6 L93 47Z M86 65 L128 57 L99 72Z M76 85 L124 118 L84 81Z M46 90 L13 128 L54 85Z M0 92 L44 66 L28 84Z M14 32 Q70 -18 111 39 Q66 0 14 32Z M19 98 Q78 133 115 91 Q70 145 19 98Z",
    "M0 4 L37 29 L41 41Z M92 38 L126 9 L104 34Z M78 91 L125 125 L103 100Z M2 115 L24 91 L43 84Z M15 27 Q55 -7 89 11 Q59 2 15 27Z M118 81 Q98 123 59 123 Q96 127 118 81Z",
    "M0 2 L24 21 L17 12Z M106 21 L127 4 L118 15Z M95 105 L127 125 L118 117Z M0 115 L22 100 L12 110Z",
  ];
  paths.forEach((d, i) => {
    ctx.save();
    ctx.translate(128 * i, 0);
    ctx.fillStyle = "white";
    ctx.fill(new Path2D(d), "evenodd");
    ctx.restore();
  });
  const tex = new T.CanvasTexture(c);
  tex.flipY = false;
  tex.generateMipmaps = false;
  tex.minFilter = T.LinearFilter;
  return tex;
}
export function cel(map) {
  const o = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    shader(
      plane,
      `uniform sampler2D sheet;uniform float frame;varying vec2 v;
void main(){vec2 st=(vec2(frame*128.,0.)+.5+127.*vec2(v.x,1.-v.y))/vec2(768.,128.);
gl_FragColor=vec4(2.,1.45,.5,texture2D(sheet,st).a);`,
      { sheet: map, frame: 0 },
    ),
  );
  o.seek = (f) => {
    o.visible = f >= 0;
    o.material.uniforms.frame.value = f;
  };
  return o;
}
export function crescent() {
  const o = new T.Mesh(
    new T.PlaneGeometry(1, 1, 128, 8),
    shader(
      `
varying vec2 v;uniform float progress;
void main(){v=uv;float f=uv.x*progress,a=-2.99+2.57*f;
float w=(v.y-.5)*(.12+.93*sin(f*2.76));
vec3 p=vec3(-.45+(3.25+w)*cos(a),1.66+(1.65+w)*sin(a)+.54*f,.65+.56*sin(f*3.14159));
gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      `
varying vec2 v;uniform float opacity;
void main(){
float u=v.x,d=v.y+.044*sin(11.*u)+.021*sin(33.*u);
float band=smoothstep(.29,.38,d)*(1.-smoothstep(.61,.63,d));
float hair=1.-smoothstep(.009,.022,abs(d-.76-.09*sin(8.*u)));
float edge=1.-smoothstep(.015,.062,abs(d-.39));
float split=step(.67,sin(24.*u))*step(d,.47)*step(.44,d);
vec3 c=vec3(.055,.76,.59)*band*(1.-split)+vec3(1.9,1.06,.35)*hair+vec3(1.3,1.82,1.5)*edge;
gl_FragColor=vec4(c,opacity*smoothstep(.0,.45,u));`,
      { opacity: 1, progress: 1 },
    ),
  );
  o.frustumCulled = false;
  o.seek = (q) => {
    o.visible = q.alpha > 0;
    o.material.uniforms.opacity.value = q.alpha;
    o.material.uniforms.progress.value = q.cut;
  };
  return o;
}
export const graphDefault = {
  source: "veins",
  second: "rings",
  blend: "solo",
  curve: "smooth",
  color: "#51ffd0",
  power: 1.3,
};
export function compileGraph(g) {
  const sources = {
    veins: "abs(sin(12.*p.y+3.*sin(p.x*6.+time*3.)+time*4.))",
    rings: "abs(sin(16.*length(p.xy)-time*5.))",
    storm: "abs(sin(atan(p.y,p.x)*5.+p.z*8.+time*4.))",
  };
  const curves = {
    smooth: "smoothstep(.15,.86,x)",
    steps: "floor(x*4.)/4.",
    inverse: "1.-x",
  };
  const ops = {
    solo: "a",
    product: "a*b",
    add: "min(1.,a+.48*b)",
    difference: "abs(a-b)",
  };
  if (
    !Object.hasOwn(ops, g.blend) ||
    !Object.hasOwn(sources, g.second) ||
    !Object.hasOwn(sources, g.source) ||
    !Object.hasOwn(curves, g.curve) ||
    !/^#[0-9a-f]{6}$/i.test(g.color) ||
    !Number.isFinite(g.power) ||
    g.power < 0 ||
    g.power > 4
  )
    throw Error("Invalid graph");
  return shader(
    `varying vec3 p,n,e;void main(){p=position;n=normalMatrix*normal;vec4 a=modelViewMatrix*vec4(p,1.);e=-a.xyz;gl_Position=projectionMatrix*a;}`,
    `
varying vec3 p,n,e;uniform float time,power;uniform vec3 tint;
void main(){float a=${sources[g.source]};float b=${sources[g.second]};float x=${ops[g.blend]};float y=${curves[g.curve]};
float rim=pow(1.-abs(dot(normalize(n),normalize(e))),2.);
gl_FragColor=vec4((.04+.88*y)*tint*power+rim*vec3(1.6,1.22,.72),1.);`,
    { time: 0, power: g.power, tint: new T.Color(g.color) },
    false,
  );
}
export function landscape() {
  const sky = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    shader(
      `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}`,
      `
varying vec2 v;uniform float time,world,aspect;
void main(){
vec2 p=(v-.5)*vec2(aspect,1.);
float r=length(p-vec2(.02,.13));
float m=1.-smoothstep(world*1.8-.19,world*1.8+.02,length(p)+.038*sin(p.x*17.+p.y*8.));
if(world<=0.)m=0.;
vec3 a=mix(vec3(.018,.105,.18),vec3(.001,.009,.046),v.y);
vec3 b=mix(vec3(.58,.16,.063),vec3(.024,.009,.049),smoothstep(.0,.89,v.y));
b+=vec3(1.37,.42,.13)*(1.-smoothstep(.26,.263,r))+.37*vec3(.83,.18,.04)*exp(-5.*r);
b+=vec3(.98,.56,.16)*(1.-smoothstep(.0006,.0021,abs(r-.295)));
vec3 c=mix(a,b,m);
for(int i=0;i<5;i++){
float k=float(i),x=p.x+k*4.+.009*time*(k+1.);
float h=-.11-.067*k+.16*abs(p.x)+.075*sin(11.*x)+.038*sin(27.*x)+.009*sin(92.*x);
if(p.y<h)c=mix(vec3(.01,.07,.106),vec3(.187,.046,.042),m)*exp(-.74*k)+vec3(.002,.005,.015);
}
gl_FragColor=vec4(c,1.);`,
      { time: 0, world: 0, aspect: 1 },
      false,
    ),
  );
  sky.frustumCulled = false;
  sky.material.depthWrite = false;
  sky.renderOrder = -100;
  sky.seek = (q, aspect) => {
    let u = sky.material.uniforms;
    u.time.value = q.t;
    u.world.value = q.world;
    u.aspect.value = aspect;
  };
  return sky;
}
export function impactPass() {
  const o = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    shader(
      `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      `
varying vec2 v;uniform float strength;
void main(){vec2 p=v-.5;float d=length(p);float a=atan(p.y,p.x);
float ink=step(.5,sin(a*63.+2.*sin(a*49.)))*smoothstep(.25,.61,d);
gl_FragColor=vec4(vec3(.86,.72,.43),ink*strength*.47);`,
      { strength: 0 },
    ),
  );
  o.material.depthTest = false;
  o.frustumCulled = false;
  o.renderOrder = 100;
  return o;
}
